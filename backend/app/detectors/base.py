"""Vision detector interface (Stage 3b).

Any detector returns a VisionResult for an event's frames. This keeps the
pipeline decoupled from the model: the heuristic detector runs today with no
weights, and a trained YOLOv8 detector drops in behind the same interface with
no change to fusion / severity / storage.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict, field
from pathlib import Path
from typing import Protocol


@dataclass
class Detection:
    frame: str                      # frame filename, e.g. "frame_012.jpg"
    confidence: float               # 0-1
    bbox: list[float] = field(default_factory=list)  # [x, y, w, h] normalised


@dataclass
class VisionResult:
    detected: bool                  # any frame cleared the confidence threshold?
    confidence: float               # best confidence across frames (0-1)
    best_frame: str | None          # filename of the most confident frame
    bbox: list[float]               # normalised [x,y,w,h] on best frame
    detections: list[Detection]     # per-frame hits (above threshold)
    detector: str                   # which detector produced this
    frames_scored: int

    def to_dict(self) -> dict:
        d = asdict(self)
        return d


class Detector(Protocol):
    name: str

    def detect(self, frames: list[Path]) -> VisionResult: ...
