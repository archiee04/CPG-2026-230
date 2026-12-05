"""YOLOv8 vision detector (Stage 3b) - the production detector.

Drop-in replacement for the heuristic. Requires `ultralytics` and a trained
weights file (see config.YOLO_WEIGHTS). Train on the project's labelled dataset
(the ~9.4k-image YOLO-format set) and point ROADWATCH_YOLO_WEIGHTS at the .pt.

    pip install ultralytics
    ROADWATCH_DETECTOR=yolo ROADWATCH_YOLO_WEIGHTS=models/pothole_yolov8.pt

Nothing else in the pipeline changes - fusion, severity, clustering and the API
all consume the same VisionResult.
"""
from __future__ import annotations

from pathlib import Path

from app import config
from app.detectors.base import Detection, VisionResult


class YoloDetector:
    name = "yolov8"

    def __init__(self, weights: str | None = None):
        from ultralytics import YOLO  # imported lazily so the dep is optional

        self.weights = weights or config.YOLO_WEIGHTS
        if not Path(self.weights).exists():
            raise FileNotFoundError(
                f"YOLO weights not found at {self.weights}. Train a model or set "
                f"ROADWATCH_YOLO_WEIGHTS."
            )
        self.model = YOLO(self.weights)

    def detect(self, frames: list[Path]) -> VisionResult:
        if not frames:
            return VisionResult(False, 0.0, None, [], [], self.name, 0)

        results = self.model.predict(
            [str(f) for f in frames],
            verbose=False,
            conf=max(0.05, config.VISION_CONFIDENCE_THRESHOLD * 0.5),
        )

        per_frame: list[tuple[Path, float, list[float]]] = []
        for fp, res in zip(frames, results):
            boxes = getattr(res, "boxes", None)
            best_c = 0.0
            best_b: list[float] = []
            if boxes is not None and len(boxes) > 0:
                w, h = (res.orig_shape[1], res.orig_shape[0])
                for b in boxes:
                    c = float(b.conf[0])
                    if c > best_c:
                        x1, y1, x2, y2 = (float(v) for v in b.xyxy[0])
                        best_c = c
                        best_b = [
                            round(x1 / w, 3), round(y1 / h, 3),
                            round((x2 - x1) / w, 3), round((y2 - y1) / h, 3),
                        ]
            per_frame.append((fp, best_c, best_b))

        per_frame.sort(key=lambda t: t[1], reverse=True)
        best_fp, best_conf, best_bbox = per_frame[0]
        hits = [
            Detection(frame=fp.name, confidence=round(c, 4), bbox=b)
            for fp, c, b in per_frame
            if c >= config.VISION_CONFIDENCE_THRESHOLD
        ]
        return VisionResult(
            detected=best_conf >= config.VISION_CONFIDENCE_THRESHOLD,
            confidence=round(best_conf, 4),
            best_frame=best_fp.name,
            bbox=best_bbox,
            detections=hits,
            detector=self.name,
            frames_scored=len(frames),
        )


def get_detector():
    """Factory: returns the configured detector, falling back to heuristic."""
    from app.detectors.heuristic import HeuristicDetector

    if config.DETECTOR == "yolo":
        try:
            return YoloDetector()
        except Exception as exc:  # pragma: no cover - surfaced at startup
            print(f"[detector] YOLO unavailable ({exc}); using heuristic.")
    return HeuristicDetector()
