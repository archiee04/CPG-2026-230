"""Folder watcher - ingests event folders the rig drops into pothole_events/.

Polling-based (no extra dependency). A folder is ready when it contains gps.json
and an imu.csv. After processing it is moved to pothole_events_processed/ so it
is not ingested twice.
"""
from __future__ import annotations

import shutil
import time
from pathlib import Path

from app import config
from app.db import connect, init_db
from app.pipeline.process import process_event


def _ready_events(src: Path) -> list[Path]:
    out = []
    for child in sorted(src.iterdir()):
        if child.is_dir() and (child / "gps.json").exists() and (child / "imu.csv").exists():
            out.append(child)
    return out


def process_once(move: bool = True) -> list:
    init_db()
    conn = connect()
    outcomes = []
    try:
        for folder in _ready_events(config.EVENTS_DIR):
            outcome = process_event(folder, conn=conn)
            outcomes.append(outcome)
            print(f"[{outcome.event_id}] "
                  f"{'CONFIRMED' if outcome.confirmed else 'rejected'} - {outcome.reason}"
                  + (f" -> {outcome.pothole_id} "
                     f"({'merged' if outcome.merged else 'new'}, "
                     f"score {outcome.score} {outcome.severity})"
                     if outcome.confirmed else ""))
            if move:
                dest = config.EVENTS_PROCESSED_DIR / folder.name
                try:
                    if dest.exists():
                        shutil.rmtree(dest)
                    shutil.move(str(folder), str(dest))
                except Exception as exc:
                    print(f"  (could not move {folder.name}: {exc})")
    finally:
        conn.close()
    return outcomes


def watch(interval: float = 3.0, move: bool = True) -> None:
    print(f"Watching {config.EVENTS_DIR} every {interval}s (Ctrl-C to stop)...")
    while True:
        try:
            process_once(move=move)
            time.sleep(interval)
        except KeyboardInterrupt:
            print("\nStopped.")
            break
