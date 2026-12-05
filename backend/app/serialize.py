"""Turn DB rows into the exact JSON shapes the RoadWatch dashboard expects.

The Pothole shape mirrors the dashboard's `Pothole` TS interface, plus a few
additive fields (images, confidence, impactG, eventIds) the UI uses when present
and ignores otherwise. The timeline is rebuilt here, porting the dashboard's own
buildTimeline logic so the activity timeline renders identically.
"""
from __future__ import annotations

import json
import sqlite3

from app import config

# Exact status vocabulary (note the en-dash in the 4th entry).
STATUSES = [
    "Detected",
    "Under Review",
    "Repair Scheduled",
    "Repair Completed – Awaiting Verification",
    "Repaired",
    "Verified",
]
# statusIndex -> number of timeline steps reached (ported from the dashboard).
_REACHED = [0, 1, 3, 5, 6, 7]


def _media_url(rel: str | None) -> str | None:
    if not rel:
        return None
    return f"/media/{rel.lstrip('/')}"


def build_timeline(row: sqlite3.Row) -> list[dict]:
    source = row["source"]
    passes = row["passes"]
    contractor = row["contractor"] or "PWD (B&R) Patiala Division"
    remarks = row["remarks"] or "Bituminous patch work"
    detected_on = row["detected_on"]
    last_updated = row["last_updated"]
    repair_date = row["repair_date"]

    steps = [
        {"label": "Detected", "note": f"{source} · pass 1 of {passes}"},
        {"label": "Verified", "note": f"Confirmed across {passes} observation passes"},
        {"label": "Repair Assigned", "note": contractor},
        {"label": "Repair Completed", "note": remarks},
        {"label": "Repair Evidence Uploaded", "note": "After-repair photograph attached"},
        {"label": "Inspection / Verification", "note": "Junior Engineer field verification"},
        {"label": "Closed", "note": "Record archived to historical data"},
    ]
    try:
        idx = STATUSES.index(row["status"])
    except ValueError:
        idx = 0
    reached = _REACHED[idx] if idx < len(_REACHED) else 0

    # Approximate per-step dates: earlier steps carry detected_on, the last
    # reached ones carry repair/last-updated dates.
    out = []
    for i, s in enumerate(steps):
        done = i < reached
        if not done:
            date = "—"
        elif i == 0:
            date = detected_on
        elif repair_date and i >= 3:
            date = repair_date
        else:
            date = last_updated or detected_on
        out.append({"label": s["label"], "date": date, "note": s["note"], "done": done})
    return out


def _gallery(conn: sqlite3.Connection, row: sqlite3.Row) -> list[str]:
    """All media-served frames for this record's events (best frame first)."""
    event_ids = json.loads(row["event_ids"] or "[]")
    urls: list[str] = []
    best = _media_url(row["best_frame"])
    if best:
        urls.append(best)
    for ev in event_ids:
        d = config.MEDIA_DIR / ev
        if d.is_dir():
            for f in sorted(d.glob("frame_*.jpg")):
                u = f"/media/{ev}/{f.name}"
                if u not in urls:
                    urls.append(u)
    return urls


def pothole_to_json(conn: sqlite3.Connection, row: sqlite3.Row, *, full: bool = False) -> dict:
    data = {
        "id": row["id"],
        "road": row["road"],
        "area": row["area"],
        "lat": round(row["lat"], 5),
        "lng": round(row["lng"], 5),
        "score": row["score"],
        "severity": row["severity"],
        "passes": row["passes"],
        "detectedOn": row["detected_on"],
        "lastUpdated": row["last_updated"],
        "status": row["status"],
        "source": row["source"],
        "repairDate": row["repair_date"],
        "remarks": row["remarks"],
        "contractor": row["contractor"],
        "timeline": build_timeline(row),
        # --- additive fields (real detection evidence) ---
        "detectionImage": _media_url(row["best_frame"]),
        "confidence": round(row["confidence"], 4) if row["confidence"] is not None else None,
        "impactG": round(row["impact_g"], 4) if row["impact_g"] is not None else None,
        "eventIds": json.loads(row["event_ids"] or "[]"),
        "bbox": json.loads(row["bbox"]) if row["bbox"] else None,
    }
    if full:
        data["images"] = _gallery(conn, row)
        linked = conn.execute(
            "SELECT id, problem, submitted_on, reporter, status FROM complaints WHERE pothole_id=?",
            (row["id"],),
        ).fetchall()
        data["complaints"] = [dict(c) for c in linked]
    else:
        best = _media_url(row["best_frame"])
        data["images"] = [best] if best else []
    return data


def complaint_to_json(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "road": row["road"],
        "area": row["area"],
        "problem": row["problem"],
        "severity": row["severity"],
        "description": row["description"],
        "lat": row["lat"],
        "lng": row["lng"],
        "images": json.loads(row["images"] or "[]"),
        "reporter": row["reporter"],
        "submittedOn": row["submitted_on"],
        "status": row["status"],
        "officerNote": row["officer_note"],
        "repairImages": json.loads(row["repair_images"] or "[]"),
        "resolvedOn": row["resolved_on"],
        "potholeId": row["pothole_id"],
    }
