"""Aggregate analytics for the dashboard's charts/KPIs, computed from the DB so
the figures are real rather than hard-coded mock arrays.
"""
from __future__ import annotations

import sqlite3
from datetime import date

SEVERITY_HEX = {
    "Low": "#15803d",
    "Medium": "#b45309",
    "High": "#dc2626",
    "Critical": "#991b1b",
}
SEVERITY_ORDER = ["Low", "Medium", "High", "Critical"]
STATUS_ORDER = [
    "Detected", "Under Review", "Repair Scheduled",
    "Repair Completed – Awaiting Verification", "Repaired", "Verified",
]
REPAIRED = ("Repaired", "Verified")
_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
           "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _month_label(iso: str | None) -> str | None:
    if not iso or len(iso) < 7:
        return None
    try:
        m = int(iso[5:7])
        return f"{_MONTHS[m - 1]} {iso[0:4]}"
    except Exception:
        return None


def compute_analytics(conn: sqlite3.Connection) -> dict:
    rows = conn.execute("SELECT * FROM potholes").fetchall()
    total = len(rows)

    sev_counts = {s: 0 for s in SEVERITY_ORDER}
    status_counts = {s: 0 for s in STATUS_ORDER}
    road_counts: dict[str, int] = {}
    detected_by_month: dict[str, int] = {}
    repaired_by_month: dict[str, int] = {}
    repair_days_by_month: dict[str, list[int]] = {}

    repaired = 0
    critical = 0
    roads = set()
    complaints_open = 0

    for r in rows:
        sev_counts[r["severity"]] = sev_counts.get(r["severity"], 0) + 1
        status_counts[r["status"]] = status_counts.get(r["status"], 0) + 1
        road_counts[r["road"]] = road_counts.get(r["road"], 0) + 1
        roads.add(r["road"])
        if r["severity"] == "Critical":
            critical += 1
        dm = _month_label(r["detected_on"])
        if dm:
            detected_by_month[dm] = detected_by_month.get(dm, 0) + 1
        if r["status"] in REPAIRED:
            repaired += 1
            rm = _month_label(r["repair_date"]) or dm
            if rm:
                repaired_by_month[rm] = repaired_by_month.get(rm, 0) + 1
            if r["repair_date"] and r["detected_on"]:
                try:
                    d0 = date.fromisoformat(r["detected_on"])
                    d1 = date.fromisoformat(r["repair_date"])
                    days = max(0, (d1 - d0).days)
                    repair_days_by_month.setdefault(rm or "", []).append(days)
                except Exception:
                    pass
        if r["source"] == "Citizen Complaint" and r["status"] != "Verified":
            complaints_open += 1

    # Ordered month keys across both detected/repaired.
    month_keys = sorted(
        set(detected_by_month) | set(repaired_by_month),
        key=lambda k: (k.split()[-1], _MONTHS.index(k.split()[0]) if k.split()[0] in _MONTHS else 0),
    )
    monthly_trend = [
        {"month": k.split()[0], "detected": detected_by_month.get(k, 0),
         "repaired": repaired_by_month.get(k, 0)}
        for k in month_keys
    ]
    repair_time = [
        {"month": k.split()[0],
         "days": round(sum(v) / len(v), 1) if v else 0}
        for k, v in sorted(
            repair_days_by_month.items(),
            key=lambda kv: (kv[0].split()[-1] if kv[0] else "",
                            _MONTHS.index(kv[0].split()[0]) if kv[0] and kv[0].split()[0] in _MONTHS else 0),
        )
    ]
    top_roads = sorted(
        ({"road": k, "count": v} for k, v in road_counts.items()),
        key=lambda x: x["count"], reverse=True,
    )[:6]

    return {
        "kpis": {
            "total": total,
            "critical": critical,
            "roads": len(roads),
            "repaired": repaired,
            "complaints": complaints_open,
        },
        "severityDistribution": [
            {"name": s, "value": sev_counts.get(s, 0), "fill": SEVERITY_HEX[s]}
            for s in SEVERITY_ORDER
        ],
        "statusDistribution": [
            {"name": s.replace(" – Awaiting Verification", ""),
             "value": status_counts.get(s, 0)}
            for s in STATUS_ORDER
        ],
        "monthlyTrend": monthly_trend,
        "repairTime": repair_time,
        "topRoads": top_roads,
    }
