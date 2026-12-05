"""Read-only pipeline walkthrough for a single event folder.

Runs every stage (vibration -> vision -> fusion -> severity -> road lookup) and
prints what each one decided, WITHOUT writing to the database. Useful for seeing
exactly how one hardware event is turned into a scored pothole record.

    python -m app.main explain pothole_events/<event_folder>
"""
from __future__ import annotations

import json
from pathlib import Path

from app import config
from app.detectors.yolo import get_detector
from app.geo import nearest_road
from app.pipeline.fusion import fuse
from app.pipeline.imu_analysis import analyse_imu
from app.pipeline.severity import score_record


def _rule(title: str) -> None:
    print("\n" + "=" * 68)
    print(f"  {title}")
    print("=" * 68)


def explain_event(folder: Path) -> None:
    folder = Path(folder)
    gps_path = folder / "gps.json"
    gps = json.loads(gps_path.read_text()) if gps_path.exists() else {}
    event_id = gps.get("event_id") or folder.name
    lat = gps.get("lat")
    lng = gps.get("lon", gps.get("lng"))
    frames = sorted(folder.glob("frame_*.jpg"))

    _rule(f"EVENT  {event_id}")
    print(f"  folder          : {folder}")
    print(f"  GPS             : lat {lat}, lon {lng}  "
          f"(satellites {gps.get('satellites')}, fix {gps.get('fix_quality')})")
    print(f"  trigger time    : {gps.get('trigger_time_utc')}")
    print(f"  trigger impact  : {gps.get('trigger_impact_g')} g")
    print(f"  frames on disk  : {len(frames)}   imu samples: {gps.get('imu_sample_count')}")

    # --- Stage 3a: vibration ------------------------------------------------
    _rule("STAGE 3a  VIBRATION ANALYSIS  (imu.csv)")
    vib = analyse_imu(folder / "imu.csv", trigger_impact_g=gps.get("trigger_impact_g"))
    print(f"  peak impact     : {vib.peak_impact_g} g")
    print(f"  confirm threshold: {config.IMU_IMPACT_CONFIRM_G} g")
    print(f"  rms energy      : {vib.rms_impact_g} g   duration: {vib.duration_ms} ms")
    print(f"  dominant axis   : {vib.dominant_axis}   samples: {vib.sample_count}")
    print(f"  normalised mag  : {vib.magnitude}  (0-1, used in severity)")
    print(f"  --> vibration {'CONFIRMED' if vib.confirmed else 'NOT confirmed'} "
          f"(peak {'>=' if vib.confirmed else '<'} {config.IMU_IMPACT_CONFIRM_G} g)")

    # --- Stage 3b: vision ---------------------------------------------------
    _rule(f"STAGE 3b  VISION DETECTION  ({config.DETECTOR} detector, {len(frames)} frames)")
    vis = get_detector().detect(frames)
    print(f"  detector        : {vis.detector}")
    print(f"  best frame      : {vis.best_frame}")
    print(f"  best confidence : {vis.confidence}")
    print(f"  threshold       : {config.VISION_CONFIDENCE_THRESHOLD}")
    print(f"  bounding box    : {vis.bbox}  (normalised x,y,w,h)")
    print(f"  frames above thr: {len(vis.detections)} / {vis.frames_scored}")
    print(f"  --> vision {'DETECTED' if vis.detected else 'NOT detected'} "
          f"(best {'>=' if vis.detected else '<'} {config.VISION_CONFIDENCE_THRESHOLD})")

    # --- Stage 4: fusion ----------------------------------------------------
    _rule("STAGE 4  DECISION-LEVEL FUSION  (vibration AND vision)")
    fusion = fuse(vib, vis)
    print(f"  vibration confirmed : {fusion.vibration_confirmed}")
    print(f"  vision confirmed    : {fusion.vision_confirmed}")
    print(f"  require both        : {config.FUSION_REQUIRE_BOTH}")
    print(f"  --> {'CONFIRMED POTHOLE' if fusion.confirmed else 'REJECTED'}")
    print(f"      {fusion.reason}")

    if not fusion.confirmed:
        _rule("RESULT")
        print("  This event would be stored as a REJECTED event (audit only).")
        print("  No pothole record is created.")
        return

    # --- Stage 5: road attribution -----------------------------------------
    _rule("STAGE 5  LOCATION  (nearest Patiala road)")
    rm = nearest_road(lat, lng)
    print(f"  nearest road    : {rm.road}  ({rm.area})")
    print(f"  distance        : {rm.distance_m:.0f} m from the known corridor point")
    print(f"  (a new record is created here, or merged into an existing one")
    print(f"   within {config.CLUSTER_RADIUS_M:.0f} m -> increments its pass count)")

    # --- Stage 6: severity --------------------------------------------------
    _rule("STAGE 6  SEVERITY SCORING  (0-100, three factors)")
    sev = score_record(vib.magnitude, vis.confidence, passes=1)
    f = sev["factors"]
    print(f"  vibration factor : {f['vibration']}  x weight {config.SEV_W_VIBRATION}")
    print(f"  confidence factor: {f['confidence']}  x weight {config.SEV_W_CONFIDENCE}")
    print(f"  repetition factor: {f['repetition']}  x weight {config.SEV_W_REPETITION}  (1 pass)")
    print(f"  --> SCORE {sev['score']}/100   SEVERITY: {sev['severity']}")
    print("      bands: <=30 Low | <=60 Medium | <=80 High | else Critical")

    _rule("RESULT")
    print(f"  CONFIRMED pothole on {rm.road} ({rm.area})")
    print(f"  score {sev['score']}/100  ({sev['severity']}), source 'IMU + Vision'")
    print(f"  best evidence frame: {vis.best_frame}")
    print("\n  (This is what the 'process' command writes to the database and")
    print("   what the dashboard then shows. 'explain' changed nothing.)")
