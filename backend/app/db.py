"""SQLite storage (Stage 7).

One file DB, zero-setup. GPS-proximity clustering is done in Python (haversine)
over candidate rows, which is fine at prototype scale and keeps the schema
portable. Migrating to PostgreSQL + PostGIS later means swapping this module and
the proximity query for a spatial index - the API contract is unchanged.
"""
from __future__ import annotations

import sqlite3
from pathlib import Path

from app import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS potholes (
    id            TEXT PRIMARY KEY,
    lat           REAL NOT NULL,
    lng           REAL NOT NULL,
    road          TEXT NOT NULL,
    area          TEXT NOT NULL,
    score         INTEGER NOT NULL,
    severity      TEXT NOT NULL,
    passes        INTEGER NOT NULL DEFAULT 1,
    detected_on   TEXT NOT NULL,
    last_updated  TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'Detected',
    source        TEXT NOT NULL,
    repair_date   TEXT,
    remarks       TEXT,
    contractor    TEXT,
    confidence    REAL NOT NULL DEFAULT 0,
    impact_g      REAL NOT NULL DEFAULT 0,
    vib_magnitude REAL NOT NULL DEFAULT 0,
    best_frame    TEXT,
    bbox          TEXT,              -- json [x,y,w,h]
    event_ids     TEXT,             -- json [event_id,...]
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS observations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    pothole_id  TEXT NOT NULL REFERENCES potholes(id) ON DELETE CASCADE,
    event_id    TEXT,
    kind        TEXT NOT NULL,       -- 'detection' | 'complaint'
    lat         REAL, lng REAL,
    impact_g    REAL, confidence REAL, vib_magnitude REAL,
    best_frame  TEXT, bbox TEXT,
    observed_at TEXT,
    detail      TEXT                 -- json blob (full pipeline output)
);

CREATE TABLE IF NOT EXISTS complaints (
    id           TEXT PRIMARY KEY,
    road         TEXT, area TEXT, problem TEXT, severity TEXT,
    description  TEXT,
    lat          REAL, lng REAL,
    images       TEXT,               -- json [url,...]
    reporter     TEXT,
    submitted_on TEXT,
    status       TEXT NOT NULL DEFAULT 'Submitted',
    officer_note TEXT,
    repair_images TEXT,              -- json
    resolved_on  TEXT,
    pothole_id   TEXT,               -- linked record if merged
    created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rejected_events (
    event_id   TEXT PRIMARY KEY,
    lat REAL, lng REAL,
    reason     TEXT,
    vibration  TEXT, vision TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_potholes_latlng ON potholes(lat, lng);
CREATE INDEX IF NOT EXISTS idx_obs_pothole ON observations(pothole_id);
CREATE INDEX IF NOT EXISTS idx_complaints_pothole ON complaints(pothole_id);
"""


def connect(db_path: Path | None = None) -> sqlite3.Connection:
    path = Path(db_path or config.DB_PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_db(db_path: Path | None = None) -> None:
    conn = connect(db_path)
    try:
        conn.executescript(SCHEMA)
        conn.commit()
    finally:
        conn.close()
