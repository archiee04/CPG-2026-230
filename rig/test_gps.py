#!/usr/bin/env python3
"""Read NEO-6M NMEA data and print valid location/speed at 115200 baud."""
import time
import serial
import pynmea2

GPS_PORT = "/dev/ttyAMA0"
GPS_BAUD = 115200  # empirically detected on this unit; earlier 9600 scan gave no NMEA


def main() -> None:
    print(f"Opening {GPS_PORT} at {GPS_BAUD} baud. Place antenna/module with open sky view.")
    last_print = 0.0
    try:
        with serial.Serial(GPS_PORT, baudrate=GPS_BAUD, timeout=1) as ser:
            while True:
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

                if msg.sentence_type == "GGA":
                    try:
                        quality = int(getattr(msg, "gps_qual", 0) or 0)
                    except (TypeError, ValueError):
                        quality = 0
                    sats = getattr(msg, "num_sats", "?")
                    if quality > 0 and getattr(msg, "latitude", None) is not None:
                        print(f"GGA fix={quality} sats={sats} lat={msg.latitude:.6f} "
                              f"lon={msg.longitude:.6f} altitude={msg.altitude}m")
                    else:
                        print(f"Waiting for fix (GGA quality={quality}, satellites={sats})")

                elif msg.sentence_type == "RMC":
                    now = time.monotonic()
                    if now - last_print < 1.0:
                        continue
                    last_print = now
                    if getattr(msg, "status", "V") == "A":
                        knots = getattr(msg, "spd_over_grnd", None)
                        speed_kmh = float(knots or 0.0) * 1.852
                        print(f"RMC UTC={msg.timestamp} lat={msg.latitude:.6f} "
                              f"lon={msg.longitude:.6f} speed={speed_kmh:.2f} km/h")
                    else:
                        print(f"RMC has no valid fix; UTC={msg.timestamp}")
    except KeyboardInterrupt:
        print("\nStopped.")
    except serial.SerialException as exc:
        raise SystemExit(f"Could not open GPS serial port: {exc}") from exc


if __name__ == "__main__":
    main()
