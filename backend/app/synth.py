"""Synthetic event generator for demos/testing.

Creates extra event folders by jittering the real sample's GPS around the
Patiala road network and rescaling its IMU impact, reusing the real camera
frames. These are written into pothole_events/ and then go through the SAME real
pipeline (vibration -> vision -> fusion -> cluster -> severity) - nothing is
inserted into the DB directly. Some events share a coordinate so the GPS
clustering / pass-count merge is exercised.

Usage:  python -m app.main synth --count 40
"""
from __future__ import annotations

import csv
import json
import random
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app import config
from app.geo import ROAD_POINTS

SAMPLE_DIR_NAME = "20261203_123335_566871"


def _find_sample() -> Path | None:
    for base in (config.EVENTS_DIR, config.EVENTS_PROCESSED_DIR, config.MEDIA_DIR):
        p = base / SAMPLE_DIR_NAME
        if p.exists() and (p / "imu.csv").exists():
            return p
    # Any processed/available event with imu.csv + frames.
    for base in (config.EVENTS_DIR, config.EVENTS_PROCESSED_DIR):
        for child in base.glob("*"):
            if (child / "imu.csv").exists() and any(child.glob("frame_*.jpg")):
                return child
    return None


def _scaled_imu(src_csv: Path, dest_csv: Path, impact_scale: float, confirm: bool) -> float:
    rows = list(csv.DictReader(open(src_csv, newline="")))
    if not rows:
        return 0.0
    peak = 0.0
    with open(dest_csv, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=rows[0].keys())
        w.writeheader()
        for r in rows:
            out = dict(r)
            try:
                imp = float(r["impact_g"]) * impact_scale
            except Exception:
                imp = 0.0
            if not confirm:
                imp *= 0.05  # suppress the spike -> vibration channel won't confirm
            out["impact_g"] = f"{imp:.6f}"
            try:
                out["az"] = f"{float(r['az']) * (impact_scale if confirm else 1.0):.6f}"
            except Exception:
                pass
            w.writerow(out)
            peak = max(peak, imp)
    return peak


def generate(count: int = 40, seed: int = 7) -> list[Path]:
    sample = _find_sample()
    if sample is None:
        raise FileNotFoundError(
            "No sample event with imu.csv + frames found; cannot synthesise."
        )
    frames = sorted(sample.glob("frame_*.jpg"))
    rng = random.Random(seed)
    created: list[Path] = []
    base_time = datetime(2026, 8, 1, tzinfo=timezone.utc)

    # A few fixed hotspots so repeated passes cluster into one record. Two are
    # flagged "severe" so they accumulate heavy impacts -> Critical records.
    hotspots = [(r[2], r[3]) for r in rng.sample(ROAD_POINTS, k=min(4, len(ROAD_POINTS)))]
    severe_hotspots = set(range(min(2, len(hotspots))))

    for i in range(count):
        # 40% of events re-observe a hotspot (tests clustering); rest are spread.
        severe_here = False
        if rng.random() < 0.40:
            hi = rng.randrange(len(hotspots))
            blat, blng = hotspots[hi]
            jit = 0.00006  # ~6-7 m -> within cluster radius
            severe_here = hi in severe_hotspots
        else:
            road = rng.choice(ROAD_POINTS)
            blat, blng = road[2], road[3]
            jit = 0.0009   # spread along the corridor
        lat = round(blat + (rng.random() - 0.5) * jit * 2, 6)
        lng = round(blng + (rng.random() - 0.5) * jit * 2, 6)

        confirm = rng.random() < 0.82  # ~18% will be rejected by fusion
        if not confirm:
            impact_scale = rng.uniform(0.3, 0.7)
        elif severe_here:
            impact_scale = rng.uniform(2.2, 3.0)   # heavy strikes -> High/Critical
        else:
            impact_scale = rng.uniform(0.4, 2.0)   # spans Low..High
        t = base_time + timedelta(days=rng.randint(0, 120),
                                  hours=rng.randint(0, 23),
                                  minutes=rng.randint(0, 59))
        event_id = t.strftime("%Y%m%d_%H%M%S_") + f"{rng.randint(100000, 999999)}"
        dest = config.EVENTS_DIR / event_id
        dest.mkdir(parents=True, exist_ok=True)

        peak = _scaled_imu(sample / "imu.csv", dest / "imu.csv", impact_scale, confirm)
        for f in frames:
            try:
                shutil.copy2(f, dest / f.name)
            except Exception:
                pass
        gps = {
            "event_id": event_id,
            "trigger_time_utc": t.isoformat(),
            "trigger_az_g": round(-peak, 4),
            "trigger_impact_g": round(peak, 4),
            "lat": lat, "lon": lng,
            "speed_kmh": round(rng.uniform(18, 55), 1),
            "satellites": rng.randint(7, 22),
            "fix_quality": 1, "has_fix": True,
            "frame_count": len(frames), "imu_sample_count": 300,
            "camera_fps_configured": 5, "imu_rate_hz_configured": 100,
            "_synthetic": True,
        }
        (dest / "gps.json").write_text(json.dumps(gps, indent=2))
        created.append(dest)
    print(f"Synthesised {len(created)} event folders into {config.EVENTS_DIR}")
    return created
