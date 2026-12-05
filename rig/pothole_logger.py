#!/usr/bin/env python3
"""Integrated Raspberry Pi 3B+ pothole data logger.

Reads MPU-6050 (I2C), NEO-6M (UART/NMEA), and USB webcam concurrently.
When a vibration event occurs, snapshots recent sensor data into a timestamped
folder containing JPEG frames, imu.csv, and gps.json.

This script is the hardware/data-collection stage. YOLO, CNN-LSTM, sensor
fusion, and dashboard processing run later on the Mac in the proposed hybrid
workflow.
"""

import csv
import json
import logging
import os
import queue
import signal
import threading
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

import cv2
import pynmea2
import serial
from smbus2 import SMBus

# ---------------------------------------------------------------------------
# CONFIGURATION - change these only if your working individual tests used
# different device paths, I2C address, or camera index.
# ---------------------------------------------------------------------------
I2C_BUS_NUMBER = 1
MPU_ADDRESS = 0x68
GPS_PORT = "/dev/ttyAMA0"
GPS_BAUD = 115200
CAMERA_INDEX = 0                    # /dev/video0

IMU_RATE_HZ = 100
CAMERA_RATE_FPS = 5
CAMERA_WIDTH = 640
CAMERA_HEIGHT = 480
JPEG_QUALITY = 85

IMU_BUFFER_SECONDS = 3              # 300 samples at 100 Hz
CAMERA_BUFFER_SECONDS = 5           # 25 frames at 5 FPS
IMPACT_THRESHOLD_G = 0.55           # STARTING value for deviation from baseline; calibrate
COOLDOWN_SECONDS = 4.0
ENABLE_SPEED_GATE = False           # False for bench test; set True for road test
MIN_SPEED_KMH = 5.0                 # use 10.0 if following the later hardware-guide setting
GPS_STALE_SECONDS = 5.0

EVENTS_DIR = Path.home() / "pothole_events"

# MPU-6050 register setup. Accelerometer range ±8 g = 4096 LSB/g.
PWR_MGMT_1 = 0x6B
SMPLRT_DIV = 0x19
CONFIG = 0x1A
ACCEL_CONFIG = 0x1C
ACCEL_XOUT_H = 0x3B
ACCEL_LSB_PER_G = 4096.0

# ---------------------------------------------------------------------------
# SHARED STATE
# ---------------------------------------------------------------------------
stop_event = threading.Event()
imu_buffer = deque(maxlen=IMU_RATE_HZ * IMU_BUFFER_SECONDS)
frame_buffer = deque(maxlen=CAMERA_RATE_FPS * CAMERA_BUFFER_SECONDS)
imu_lock = threading.Lock()
frame_lock = threading.Lock()
gps_lock = threading.Lock()
trigger_lock = threading.Lock()

save_queue = queue.Queue(maxsize=50)
latest_state = {
    "lat": None,
    "lon": None,
    "speed_kmh": None,
    "utc_time": None,
    "satellites": None,
    "fix_quality": 0,
    "has_fix": False,
    "received_at_utc": None,
    "_updated_mono": None,
}
latest_az_g = None
latest_impact_g = None
cooldown_until = 0.0


def utc_now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def signed_16(high, low):
    value = (high << 8) | low
    return value - 65536 if value >= 32768 else value


def setup_mpu(bus):
    """Wake MPU-6050 and configure its accelerometer for ±8 g, 100 Hz."""
    bus.write_byte_data(MPU_ADDRESS, PWR_MGMT_1, 0x00)
    time.sleep(0.1)
    bus.write_byte_data(MPU_ADDRESS, CONFIG, 0x03)       # modest low-pass filtering
    bus.write_byte_data(MPU_ADDRESS, SMPLRT_DIV, 0x09)  # approx. 100 Hz from 1 kHz base
    bus.write_byte_data(MPU_ADDRESS, ACCEL_CONFIG, 0x10)  # ±8 g
    time.sleep(0.1)


def read_acceleration_g(bus):
    data = bus.read_i2c_block_data(MPU_ADDRESS, ACCEL_XOUT_H, 6)
    ax = signed_16(data[0], data[1]) / ACCEL_LSB_PER_G
    ay = signed_16(data[2], data[3]) / ACCEL_LSB_PER_G
    az = signed_16(data[4], data[5]) / ACCEL_LSB_PER_G
    return ax, ay, az


def gps_snapshot():
    with gps_lock:
        state = dict(latest_state)
    updated = state.pop("_updated_mono", None)
    age = None if updated is None else max(0.0, time.monotonic() - updated)
    state["gps_age_seconds"] = None if age is None else round(age, 2)
    if age is None or age > GPS_STALE_SECONDS:
        state["has_fix"] = False
    return state


def queue_event(trigger_time_utc, trigger_az, impact_g):
    """Take quick snapshots only; disk writes happen in the save-worker thread."""
    global cooldown_until
    now_mono = time.monotonic()
    with trigger_lock:
        if now_mono < cooldown_until:
            return
        cooldown_until = now_mono + COOLDOWN_SECONDS

    with imu_lock:
        imu_copy = list(imu_buffer)
    with frame_lock:
        frames_copy = list(frame_buffer)
    gps_copy = gps_snapshot()

    event = {
        "event_id": datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f"),
        "trigger_time_utc": trigger_time_utc,
        "trigger_az_g": trigger_az,
        "trigger_impact_g": impact_g,
        "imu": imu_copy,
        "frames": frames_copy,
        "gps": gps_copy,
    }
    try:
        save_queue.put_nowait(event)
        logging.info("Event queued: %s | IMU=%d | frames=%d | GPS fix=%s",
                     event["event_id"], len(imu_copy), len(frames_copy), gps_copy["has_fix"])
    except queue.Full:
        logging.error("Save queue is full; event %s was not queued", event["event_id"])


def imu_reader():
    global latest_az_g, latest_impact_g
    bus = None
    baseline_az = None
    baseline_samples = 0
    baseline_total = 0.0
    interval = 1.0 / IMU_RATE_HZ

    while not stop_event.is_set():
        try:
            if bus is None:
                bus = SMBus(I2C_BUS_NUMBER)
                setup_mpu(bus)
                logging.info("MPU-6050 ready at I2C address 0x%02X", MPU_ADDRESS)

            loop_start = time.monotonic()
            ax, ay, az = read_acceleration_g(bus)
            sample_utc = utc_now_iso()
            sample_mono = time.monotonic()

            # Initialise the gravity baseline over the first ~1 second.
            if baseline_az is None:
                baseline_total += az
                baseline_samples += 1
                if baseline_samples >= IMU_RATE_HZ:
                    baseline_az = baseline_total / baseline_samples
                impact_g = 0.0
            else:
                impact_g = abs(az - baseline_az)
                # Slowly follow ordinary tilt/drift, but do not absorb sharp impacts.
                if impact_g < IMPACT_THRESHOLD_G * 0.7:
                    baseline_az += 0.002 * (az - baseline_az)

            row = (sample_utc, ax, ay, az, sample_mono, impact_g)
            with imu_lock:
                imu_buffer.append(row)
            latest_az_g = az
            latest_impact_g = impact_g

            speed_ok = True
            if ENABLE_SPEED_GATE:
                gps = gps_snapshot()
                speed_ok = (gps["has_fix"] and gps["speed_kmh"] is not None
                            and gps["speed_kmh"] >= MIN_SPEED_KMH)

            if baseline_az is not None and impact_g >= IMPACT_THRESHOLD_G and speed_ok:
                queue_event(sample_utc, az, impact_g)

            elapsed = time.monotonic() - loop_start
            time.sleep(max(0.0, interval - elapsed))

        except OSError as exc:
            logging.exception("IMU/I2C read failed: %s. Retrying in 2 seconds.", exc)
            if bus is not None:
                try:
                    bus.close()
                except Exception:
                    pass
                bus = None
            time.sleep(2)
        except Exception:
            logging.exception("Unexpected IMU reader error; retrying in 1 second")
            time.sleep(1)

    if bus is not None:
        bus.close()


def gps_reader():
    """Read NMEA sentences; RMC provides coordinates/speed and GGA fix quality."""
    while not stop_event.is_set():
        ser = None
        try:
            ser = serial.Serial(GPS_PORT, baudrate=GPS_BAUD, timeout=1)
            logging.info("GPS serial port open: %s at %d baud", GPS_PORT, GPS_BAUD)
            while not stop_event.is_set():
                raw = ser.readline()
                if not raw:
                    continue
                line = raw.decode("ascii", errors="replace").strip()
                if not line.startswith("$"):
                    continue
                try:
                    msg = pynmea2.parse(line)
                except pynmea2.ParseError:
                    continue

                with gps_lock:
                    if msg.sentence_type == "RMC":
                        valid = getattr(msg, "status", "V") == "A"
                        latest_state["has_fix"] = bool(valid)
                        if valid:
                            latest_state["lat"] = float(msg.latitude)
                            latest_state["lon"] = float(msg.longitude)
                            knots = getattr(msg, "spd_over_grnd", None)
                            latest_state["speed_kmh"] = (float(knots) * 1.852) if knots not in (None, "") else 0.0
                            date_part = getattr(msg, "datestamp", None)
                            time_part = getattr(msg, "timestamp", None)
                            latest_state["utc_time"] = (
                                f"{date_part.isoformat()}T{time_part.isoformat()}Z"
                                if date_part and time_part else (str(time_part) if time_part else None)
                            )
                    elif msg.sentence_type == "GGA":
                        quality = getattr(msg, "gps_qual", 0)
                        satellites = getattr(msg, "num_sats", None)
                        try:
                            quality = int(quality or 0)
                        except (TypeError, ValueError):
                            quality = 0
                        try:
                            satellites = int(satellites) if satellites not in (None, "") else None
                        except (TypeError, ValueError):
                            satellites = None
                        latest_state["fix_quality"] = quality
                        latest_state["satellites"] = satellites
                        if quality == 0:
                            latest_state["has_fix"] = False
                        elif latest_state["lat"] is None:
                            latest_state["lat"] = float(msg.latitude)
                            latest_state["lon"] = float(msg.longitude)
                            latest_state["has_fix"] = True
                    if msg.sentence_type in ("RMC", "GGA"):
                        latest_state["received_at_utc"] = utc_now_iso()
                        latest_state["_updated_mono"] = time.monotonic()

        except (serial.SerialException, OSError) as exc:
            logging.error("GPS unavailable (%s); retrying in 3 seconds", exc)
            time.sleep(3)
        except Exception:
            logging.exception("Unexpected GPS reader error; retrying in 2 seconds")
            time.sleep(2)
        finally:
            if ser is not None:
                try:
                    ser.close()
                except Exception:
                    pass


def camera_reader():
    interval = 1.0 / CAMERA_RATE_FPS
    cap = None
    while not stop_event.is_set():
        try:
            if cap is None or not cap.isOpened():
                cap = cv2.VideoCapture(CAMERA_INDEX, cv2.CAP_V4L2)
                cap.set(cv2.CAP_PROP_FRAME_WIDTH, CAMERA_WIDTH)
                cap.set(cv2.CAP_PROP_FRAME_HEIGHT, CAMERA_HEIGHT)
                if not cap.isOpened():
                    logging.error("Could not open camera index %d (/dev/video%d); retrying", CAMERA_INDEX, CAMERA_INDEX)
                    cap.release()
                    cap = None
                    time.sleep(3)
                    continue
                logging.info("Camera ready on /dev/video%d", CAMERA_INDEX)

            loop_start = time.monotonic()
            ok, frame = cap.read()
            if not ok or frame is None:
                logging.warning("Camera frame read failed; reopening camera")
                cap.release()
                cap = None
                time.sleep(1)
                continue

            encoded_ok, encoded = cv2.imencode(
                ".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), JPEG_QUALITY]
            )
            if encoded_ok:
                item = (utc_now_iso(), time.monotonic(), encoded.tobytes())
                with frame_lock:
                    frame_buffer.append(item)

            elapsed = time.monotonic() - loop_start
            time.sleep(max(0.0, interval - elapsed))

        except Exception:
            logging.exception("Camera reader error; reopening in 2 seconds")
            if cap is not None:
                cap.release()
            cap = None
            time.sleep(2)

    if cap is not None:
        cap.release()


def save_worker():
    while not stop_event.is_set() or not save_queue.empty():
        try:
            event = save_queue.get(timeout=0.5)
        except queue.Empty:
            continue

        try:
            event_dir = EVENTS_DIR / event["event_id"]
            event_dir.mkdir(parents=True, exist_ok=True)

            # Save each frame and retain its capture timestamp. The AI pipeline
            # uses this manifest to relate visible potholes to nearby IMU samples.
            with open(event_dir / "frames.csv", "w", newline="") as frame_csv:
                frame_writer = csv.writer(frame_csv)
                frame_writer.writerow(["filename", "timestamp_utc", "monotonic_s"])
                for index, (frame_utc, frame_mono, jpeg_bytes) in enumerate(event["frames"]):
                    filename = f"frame_{index:03d}.jpg"
                    frame_path = event_dir / filename
                    with open(frame_path, "wb") as image_file:
                        image_file.write(jpeg_bytes)
                    frame_writer.writerow([filename, frame_utc, f"{frame_mono:.6f}"])

            with open(event_dir / "imu.csv", "w", newline="") as csv_file:
                writer = csv.writer(csv_file)
                writer.writerow(["timestamp", "ax", "ay", "az", "monotonic_s", "impact_g"])
                for row in event["imu"]:
                    writer.writerow(row)

            gps_data = event["gps"]
            metadata = {
                "event_id": event["event_id"],
                "trigger_time_utc": event["trigger_time_utc"],
                "trigger_az_g": event["trigger_az_g"],
                "trigger_impact_g": event["trigger_impact_g"],
                # Keep GPS fields at the JSON root for the later laptop pipeline.
                "lat": gps_data["lat"],
                "lon": gps_data["lon"],
                "speed_kmh": gps_data["speed_kmh"],
                "utc_time": gps_data["utc_time"],
                "satellites": gps_data["satellites"],
                "fix_quality": gps_data["fix_quality"],
                "has_fix": gps_data["has_fix"],
                "gps_received_at_utc": gps_data["received_at_utc"],
                "gps_age_seconds": gps_data["gps_age_seconds"],
                "frame_count": len(event["frames"]),
                "frame_manifest": "frames.csv",
                "imu_sample_count": len(event["imu"]),
                "camera_fps_configured": CAMERA_RATE_FPS,
                "imu_rate_hz_configured": IMU_RATE_HZ,
            }
            with open(event_dir / "gps.json", "w") as json_file:
                json.dump(metadata, json_file, indent=2)

            logging.info("Saved event: %s (%d frames + frames.csv, %d IMU samples) -> %s",
                         event["event_id"], len(event["frames"]), len(event["imu"]), event_dir)
        except Exception:
            logging.exception("Failed to save event %s", event.get("event_id", "unknown"))
        finally:
            save_queue.task_done()


def print_status():
    while not stop_event.is_set():
        with imu_lock:
            imu_count = len(imu_buffer)
        with frame_lock:
            frame_count = len(frame_buffer)
        gps = gps_snapshot()
        gps_text = (
            f"fix={gps['has_fix']} lat={gps['lat']} lon={gps['lon']} "
            f"speed={gps['speed_kmh']}km/h sats={gps['satellites']}"
        )
        logging.info("STATUS | IMU=%d/%d latest_az=%s impact=%s | CAMERA=%d/%d | GPS %s | save_queue=%d",
                     imu_count, imu_buffer.maxlen,
                     "--" if latest_az_g is None else f"{latest_az_g:+.3f}g",
                     "--" if latest_impact_g is None else f"{latest_impact_g:.3f}g",
                     frame_count, frame_buffer.maxlen, gps_text, save_queue.qsize())
        stop_event.wait(2)


def main():
    EVENTS_DIR.mkdir(parents=True, exist_ok=True)
    logging.info("Starting integrated pothole logger")
    logging.info("Events will be saved in: %s", EVENTS_DIR)
    logging.info("Trigger: impact deviation >= %.2f g | speed gate=%s (minimum %.1f km/h)",
                 IMPACT_THRESHOLD_G, ENABLE_SPEED_GATE, MIN_SPEED_KMH)
    logging.info("For desk testing keep ENABLE_SPEED_GATE=False; enable it for road testing after GPS fix.")

    workers = [
        threading.Thread(target=imu_reader, name="imu-reader", daemon=True),
        threading.Thread(target=gps_reader, name="gps-reader", daemon=True),
        threading.Thread(target=camera_reader, name="camera-reader", daemon=True),
        threading.Thread(target=save_worker, name="save-worker", daemon=True),
        threading.Thread(target=print_status, name="status", daemon=True),
    ]
    for worker in workers:
        worker.start()

    try:
        while not stop_event.is_set():
            time.sleep(0.5)
    except KeyboardInterrupt:
        logging.info("Ctrl+C received; shutting down")
    finally:
        stop_event.set()
        # Allow the save worker to flush already queued events.
        for worker in workers:
            if worker.name == "save-worker":
                worker.join(timeout=15)
            else:
                worker.join(timeout=2)
        logging.info("Logger stopped. Event folders are in %s", EVENTS_DIR)


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(threadName)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    main()
