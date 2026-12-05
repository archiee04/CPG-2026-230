#!/usr/bin/env python3
"""Capture one USB webcam frame, requesting MJPEG 1920x1080."""
import cv2

CAMERA_INDEX = 0  # /dev/video0
OUTPUT_FILE = "test_frame.jpg"


def main() -> None:
    cap = cv2.VideoCapture(CAMERA_INDEX, cv2.CAP_V4L2)
    if not cap.isOpened():
        raise SystemExit("Cannot open /dev/video0. Check ls /dev/video* and camera connection.")

    # Some USB webcams provide 1080p only when using MJPEG.
    cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1920)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 1080)

    frame = None
    for _ in range(6):  # allow auto-exposure and format selection to settle
        ok, frame = cap.read()
    cap.release()

    if not ok or frame is None:
        raise SystemExit("Camera was detected but frame capture failed.")

    height, width = frame.shape[:2]
    print(f"Requested: 1920x1080; captured: {width}x{height}")
    if not cv2.imwrite(OUTPUT_FILE, frame):
        raise SystemExit(f"Could not write {OUTPUT_FILE}")
    print(f"Saved {OUTPUT_FILE}")
    if (width, height) != (1920, 1080):
        print("The webcam did not provide 1080p in this mode. Check: "
              "v4l2-ctl --list-formats-ext -d /dev/video0")


if __name__ == "__main__":
    main()
