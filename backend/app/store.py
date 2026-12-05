"""Record operations: clustering/merge, pothole & complaint persistence.

Implements Stage 5 (GPS-proximity clustering) and the Stage 9 complaint merge on
top of the SQLite schema in db.py.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone

from app import config
from app.geo import haversine_m, nearest_road
from app.pipeline.severity import score_record


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def next_pothole_id(conn: sqlite3.Connection) -> str:
    cur = conn.execute("SELECT id FROM potholes WHERE id LIKE 'PTL-%'")
    mx = 0
    for (pid,) in cur.fetchall():
        tail = pid.rsplit("-", 1)[-1]
        if tail.isdigit():
            mx = max(mx, int(tail))
    return f"PTL-{mx + 1:03d}"


def next_complaint_id(conn: sqlite3.Connection) -> str:
    cur = conn.execute("SELECT COUNT(*) FROM complaints")
    n = cur.fetchone()[0]
    return f"PTL-2026-{1245 + n:06d}"


def find_nearby_pothole(conn: sqlite3.Connection, lat: float, lng: float,
                        radius_m: float | None = None):
    """Nearest existing pothole within the clustering radius, or None."""
    radius = radius_m if radius_m is not None else config.CLUSTER_RADIUS_M
    # Pre-filter by a bounding box (~ radius) then refine with haversine.
    dlat = radius / 111_320.0
    import math
    dlng = radius / (111_320.0 * max(0.1, math.cos(math.radians(lat))))
    cur = conn.execute(
        "SELECT * FROM potholes WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?",
        (lat - dlat, lat + dlat, lng - dlng, lng + dlng),
    )
    best, best_d = None, None
    for row in cur.fetchall():
        d = haversine_m(lat, lng, row["lat"], row["lng"])
        if d <= radius and (best_d is None or d < best_d):
            best, best_d = row, d
    return best


def add_observation(conn, pothole_id, *, kind, event_id=None, lat=None, lng=None,
                    impact_g=0.0, confidence=0.0, vib_magnitude=0.0,
                    best_frame=None, bbox=None, observed_at=None, detail=None):
    conn.execute(
        """INSERT INTO observations
           (pothole_id,event_id,kind,lat,lng,impact_g,confidence,vib_magnitude,
            best_frame,bbox,observed_at,detail)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
        (pothole_id, event_id, kind, lat, lng, impact_g, confidence, vib_magnitude,
         best_frame, json.dumps(bbox) if bbox else None, observed_at,
         json.dumps(detail) if detail else None),
    )


def _recompute(conn, pothole_id) -> None:
    """Recompute passes + severity for a record from all its observations.

    passes = number of observations; severity uses the strongest observed
    vibration magnitude and the best confidence, plus the repetition count."""
    rows = conn.execute(
        "SELECT * FROM observations WHERE pothole_id=?", (pothole_id,)
    ).fetchall()
    passes = len(rows) or 1
    vib = max((r["vib_magnitude"] or 0.0) for r in rows) if rows else 0.0
    conf = max((r["confidence"] or 0.0) for r in rows) if rows else 0.0
    impact = max((r["impact_g"] or 0.0) for r in rows) if rows else 0.0
    sev = score_record(vib, conf, passes)
    conn.execute(
        """UPDATE potholes SET passes=?, score=?, severity=?, confidence=?,
           impact_g=?, vib_magnitude=?, last_updated=?, updated_at=? WHERE id=?""",
        (passes, sev["score"], sev["severity"], round(conf, 4), round(impact, 4),
         round(vib, 4), _today(), _now(), pothole_id),
    )


def _today() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def upsert_detection(conn, *, lat, lng, detected_on, impact_g, confidence,
                     vib_magnitude, best_frame, bbox, event_id, detail,
                     source="IMU + Vision"):
    """Insert a confirmed detection, merging into a nearby record if one exists
    (Stage 5). Returns (pothole_id, merged: bool)."""
    existing = find_nearby_pothole(conn, lat, lng)
    if existing is not None:
        pid = existing["id"]
        ev_ids = json.loads(existing["event_ids"] or "[]")
        if event_id and event_id not in ev_ids:
            ev_ids.append(event_id)
        # Keep the strongest visual evidence as the record's headline frame.
        new_best_frame = existing["best_frame"]
        new_bbox = existing["bbox"]
        if (confidence or 0) > (existing["confidence"] or 0):
            new_best_frame, new_bbox = best_frame, json.dumps(bbox) if bbox else None
        conn.execute(
            "UPDATE potholes SET event_ids=?, best_frame=?, bbox=?, updated_at=? WHERE id=?",
            (json.dumps(ev_ids), new_best_frame, new_bbox, _now(), pid),
        )
        add_observation(conn, pid, kind="detection", event_id=event_id, lat=lat,
                        lng=lng, impact_g=impact_g, confidence=confidence,
                        vib_magnitude=vib_magnitude, best_frame=best_frame,
                        bbox=bbox, observed_at=detected_on, detail=detail)
        _recompute(conn, pid)
        conn.commit()
        return pid, True

    # New record.
    pid = next_pothole_id(conn)
    rm = nearest_road(lat, lng)
    sev = score_record(vib_magnitude, confidence, 1)
    conn.execute(
        """INSERT INTO potholes
           (id,lat,lng,road,area,score,severity,passes,detected_on,last_updated,
            status,source,confidence,impact_g,vib_magnitude,best_frame,bbox,
            event_ids,created_at,updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (pid, lat, lng, rm.road, rm.area, sev["score"], sev["severity"], 1,
         detected_on, _today(), "Detected", source, round(confidence, 4),
         round(impact_g, 4), round(vib_magnitude, 4), best_frame,
         json.dumps(bbox) if bbox else None, json.dumps([event_id] if event_id else []),
         _now(), _now()),
    )
    add_observation(conn, pid, kind="detection", event_id=event_id, lat=lat,
                    lng=lng, impact_g=impact_g, confidence=confidence,
                    vib_magnitude=vib_magnitude, best_frame=best_frame, bbox=bbox,
                    observed_at=detected_on, detail=detail)
    conn.commit()
    return pid, False


def record_rejected(conn, *, event_id, lat, lng, reason, vibration, vision):
    conn.execute(
        """INSERT OR REPLACE INTO rejected_events
           (event_id,lat,lng,reason,vibration,vision,created_at)
           VALUES (?,?,?,?,?,?,?)""",
        (event_id, lat, lng, reason, json.dumps(vibration), json.dumps(vision), _now()),
    )
    conn.commit()


# --- Complaints (Stage 9) --------------------------------------------------
def add_complaint(conn, *, road, area, problem, severity, description, lat, lng,
                  images, reporter):
    """Register a citizen complaint and merge by GPS proximity (Stage 9).

    If it matches an existing record, it increments that record's pass count
    and links to it; otherwise it seeds a new record. Either way it enters the
    grievance queue. Returns the complaint id."""
    cid = next_complaint_id(conn)
    nearby = find_nearby_pothole(conn, lat, lng)
    linked_pid = None

    if nearby is not None:
        linked_pid = nearby["id"]
        add_observation(conn, linked_pid, kind="complaint", lat=lat, lng=lng,
                        confidence=0.0, vib_magnitude=0.0, observed_at=_today(),
                        detail={"complaint_id": cid, "problem": problem})
        _recompute(conn, linked_pid)
    else:
        # Seed a new record from the complaint (source = Citizen Complaint).
        linked_pid = next_pothole_id(conn)
        rm = nearest_road(lat, lng)
        # Map perceived severity to an initial score midpoint.
        sev_map = {"Low": 20, "Medium": 45, "High": 70,
                   "Critical": 90, "Emergency/Critical": 90}
        score = sev_map.get(severity, 45)
        from app.pipeline.severity import severity_from_score
        conn.execute(
            """INSERT INTO potholes
               (id,lat,lng,road,area,score,severity,passes,detected_on,last_updated,
                status,source,confidence,impact_g,vib_magnitude,event_ids,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (linked_pid, lat, lng, road or rm.road, area or rm.area, score,
             severity_from_score(score), 1, _today(), _today(), "Detected",
             "Citizen Complaint", 0.0, 0.0, 0.0, json.dumps([]), _now(), _now()),
        )
        add_observation(conn, linked_pid, kind="complaint", lat=lat, lng=lng,
                        observed_at=_today(), detail={"complaint_id": cid})

    conn.execute(
        """INSERT INTO complaints
           (id,road,area,problem,severity,description,lat,lng,images,reporter,
            submitted_on,status,repair_images,pothole_id,created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (cid, road, area, problem, severity, description, lat, lng,
         json.dumps(images or []), reporter, _today(), "Submitted",
         json.dumps([]), linked_pid, _now()),
    )
    conn.commit()
    return cid, linked_pid, (nearby is not None)


def set_pothole_status(conn, pothole_id, status, *, contractor=None, remarks=None,
                       repair_date=None):
    repaired = status in ("Repaired", "Verified",
                          "Repair Completed - Awaiting Verification",
                          "Repair Completed – Awaiting Verification")
    sets = ["status=?", "last_updated=?", "updated_at=?"]
    vals = [status, _today(), _now()]
    if contractor is not None:
        sets.append("contractor=?"); vals.append(contractor)
    if remarks is not None:
        sets.append("remarks=?"); vals.append(remarks)
    if repaired:
        sets.append("repair_date=COALESCE(repair_date,?)"); vals.append(repair_date or _today())
    vals.append(pothole_id)
    conn.execute(f"UPDATE potholes SET {', '.join(sets)} WHERE id=?", vals)
    conn.commit()


def set_complaint_status(conn, complaint_id, status, note=None):
    resolved = _today() if status == "Resolved" else None
    conn.execute(
        """UPDATE complaints SET status=?,
           officer_note=COALESCE(?,officer_note),
           resolved_on=COALESCE(?,resolved_on) WHERE id=?""",
        (status, note, resolved, complaint_id),
    )
    conn.commit()
