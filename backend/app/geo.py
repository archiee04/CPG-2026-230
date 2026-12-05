"""Geospatial helpers: haversine distance and offline reverse geocoding to the
Patiala road network used by the RoadWatch dashboard.

The road list mirrors ROADS in the dashboard's patiala-data.ts. Representative
coordinates are approximate points on each corridor; a detection is attributed
to the nearest one. This keeps road/area attribution deterministic and offline
(no external geocoding API, matching the report's offline-first constraint).
"""
from __future__ import annotations

import math
from typing import NamedTuple

# (road, area, lat, lng) — area strings match AREA_BY_ROAD in the dashboard.
ROAD_POINTS: list[tuple[str, str, float, float]] = [
    ("Rajpura Road", "Rajpura Colony", 30.35480, 76.36410),
    ("Bhadson Road", "Bhadson", 30.35120, 76.35020),
    ("Sirhind Road", "Sirhind Gate", 30.33760, 76.38230),
    ("Nabha Road", "Nabha Side", 30.31850, 76.35900),
    ("Sangrur Road", "Sanauri Adda", 30.31200, 76.39600),
    ("Leela Bhawan Chowk", "Leela Bhawan", 30.33980, 76.39850),
    ("Mall Road", "Mall Road", 30.33600, 76.39300),
    ("Lower Mall", "Lower Mall", 30.33400, 76.39050),
    ("The Mall (Baradari)", "Baradari", 30.33150, 76.38600),
    ("Urban Estate Phase 1", "Urban Estate", 30.35300, 76.40800),
    ("Urban Estate Phase 2", "Urban Estate", 30.35800, 76.41400),
    ("Tripuri Main Road", "Tripuri", 30.32710, 76.40140),
    ("Anardana Chowk Road", "Anardana Chowk", 30.33050, 76.37900),
    ("Passey Road", "Passey Road", 30.34300, 76.38900),
    ("Bhupindra Road", "Bhupindra Nagar", 30.33900, 76.40200),
    ("Model Town Road", "Model Town", 30.34600, 76.40500),
    ("Dukhniwaran Sahib Road", "Dukhniwaran", 30.32500, 76.38300),
    ("Patiala-Devigarh Road", "Devigarh Side", 30.30800, 76.37000),
]

EARTH_RADIUS_M = 6_371_000.0


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS84 points, in metres."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


class RoadMatch(NamedTuple):
    road: str
    area: str
    distance_m: float


def nearest_road(lat: float, lng: float) -> RoadMatch:
    """Attribute a coordinate to the nearest known Patiala corridor."""
    best: RoadMatch | None = None
    for road, area, rlat, rlng in ROAD_POINTS:
        d = haversine_m(lat, lng, rlat, rlng)
        if best is None or d < best.distance_m:
            best = RoadMatch(road, area, d)
    assert best is not None
    return best
