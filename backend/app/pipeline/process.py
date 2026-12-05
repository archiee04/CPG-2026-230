"""Event-folder processing: ties stages 3a-7 together for one event.

An event folder (as produced by the rig) contains:
    gps.json        - trigger metadata + lat/lon
    imu.csv         - ~300 IMU samples @100 Hz around the trigger
    frame_000.jpg .. frame_024.jpg  - camera buffer

process_event():
  1. parse gps.json / imu.csv
  2. Stage 3a  vibration analysis
  3. Stage 3b  vision detection (pluggable detector)
  4. Stage 4   decision-level fusion
  5. copy frames into the media store
  6. Stage 5-7 cluster + score + persist   (or record a rejection)
"""
from __future__ import annotations

import json
import shutil
from dataclasses import dataclass
from pathlib import Path

from app import config
from app.db import connect
from app.detectors.yolo import get_detector
from app.pipeline.fusion import fuse
from app.pipeline.imu_analysis import analyse_imu
from app import store

_DETECTOR = None


def _detector():
    global _DETECTOR
    if _DETECTOR is None:
        _DETECTOR = get_detector()
    return _DETECTOR


@dataclass
class ProcessOutcome:
    event_id: str
    confirmed: bool
    reason: str
    pothole_id: str | None = None
    merged: bool = False
    score: int | None = None
    severity: str | None = None
    confidence: float | None = None
    peak_impact_g: float | None = None


def _already_processed(conn, event_id: str) -> bool:
    if conn.execute("SELECT 1 FROM observations WHERE event_id=? LIMIT 1",
                    (event_id,)).fetchone():
        return True
    if conn.execute("SELECT 1 FROM rejected_events WHERE event_id=? LIMIT 1",
                    (event_id,)).fetchone():
        return True
    return False


def _read_gps(folder: Path) -> dict:
    gp = folder / "gps.json"
    if gp.exists():
        try:
            return json.loads(gp.read_text())
        except Exception:
            return {}
    return {}


def _frames(folder: Path) -> list[Path]:
    return sorted(folder.glob("frame_*.jpg"))


def _copy_media(folder: Path, event_id: str, frames: list[Path]) -> None:
    dest = config.MEDIA_DIR / event_id
    dest.mkdir(parents=True, exist_ok=True)
    for f in frames:
        target = dest / f.name
        if not target.exists():
            try:
                shutil.copy2(f, target)
            except Exception:
                pass
    for extra in ("gps.json", "imu.csv"):
        src = folder / extra
        if src.exists() and not (dest / extra).exists():
            try:
                shutil.copy2(src, dest / extra)
            except Exception:
                pass


def process_event(folder: Path, conn=None) -> ProcessOutcome:
    folder = Path(folder)
    gps = _read_gps(folder)
    event_id = gps.get("event_id") or folder.name
    lat = gps.get("lat")
    lng = gps.get("lon", gps.get("lng"))
    detected_on = (gps.get("trigger_time_utc") or gps.get("utc_time") or "")[:10] or None

    own_conn = conn is None
    if own_conn:
        conn = connect()

    try:
        # Idempotency: skip events already ingested (confirmed or rejected) so
        # re-runs and the watcher never double-count a pass.
        if _already_processed(conn, event_id):
            return ProcessOutcome(event_id, False, "Skipped: already processed")

        if lat is None or lng is None:
            return ProcessOutcome(event_id, False, "Rejected: no GPS fix in event")

        # Stage 3a - vibration
        vib = analyse_imu(folder / "imu.csv", trigger_impact_g=gps.get("trigger_impact_g"))
        # Stage 3b - vision
        frames = _frames(folder)
        vis = _detector().detect(frames)
        # Stage 4 - fusion
        fusion = fuse(vib, vis)

        # Persist media regardless (evidence), so rejections are auditable too.
        _copy_media(folder, event_id, frames)

        if not fusion.confirmed:
            store.record_rejected(conn, event_id=event_id, lat=lat, lng=lng,
                                  reason=fusion.reason, vibration=vib.to_dict(),
                                  vision=vis.to_dict())
            return ProcessOutcome(event_id, False, fusion.reason,
                                  confidence=vis.confidence,
                                  peak_impact_g=vib.peak_impact_g)

        best_frame_rel = f"{event_id}/{vis.best_frame}" if vis.best_frame else None
        detail = {"vibration": vib.to_dict(), "vision": vis.to_dict(),
                  "fusion": fusion.reason, "gps": gps}

        pid, merged = store.upsert_detection(
            conn, lat=lat, lng=lng, detected_on=detected_on or store._today(),
            impact_g=vib.peak_impact_g, confidence=vis.confidence,
            vib_magnitude=vib.magnitude, best_frame=best_frame_rel, bbox=vis.bbox,
            event_id=event_id, detail=detail,
        )
        row = conn.execute("SELECT score, severity FROM potholes WHERE id=?", (pid,)).fetchone()
        return ProcessOutcome(
            event_id, True, fusion.reason, pothole_id=pid, merged=merged,
            score=row["score"], severity=row["severity"],
            confidence=vis.confidence, peak_impact_g=vib.peak_impact_g,
        )
    finally:
        if own_conn:
            conn.close()
