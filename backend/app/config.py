"""Central configuration for the RoadWatch detection backend.

All tunable thresholds live here so the pipeline is auditable and the values
reported in the capstone report map to one place.
"""
from __future__ import annotations

import os
from pathlib import Path

# --- Paths -----------------------------------------------------------------
# backend/app/config.py -> project root is three parents up.
APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent
PROJECT_ROOT = BACKEND_DIR.parent

DATA_DIR = Path(os.environ.get("ROADWATCH_DATA_DIR", PROJECT_ROOT / "data"))
DB_PATH = Path(os.environ.get("ROADWATCH_DB", DATA_DIR / "roadwatch.db"))
MEDIA_DIR = Path(os.environ.get("ROADWATCH_MEDIA_DIR", DATA_DIR / "media"))

# Folder the hardware (or a batch sync) drops event folders into.
EVENTS_DIR = Path(os.environ.get("ROADWATCH_EVENTS_DIR", PROJECT_ROOT / "pothole_events"))
# Processed event folders are moved here so the watcher does not re-ingest them.
EVENTS_PROCESSED_DIR = Path(
    os.environ.get("ROADWATCH_EVENTS_PROCESSED_DIR", PROJECT_ROOT / "pothole_events_processed")
)

# --- Stage 3a: vibration (IMU signal) analysis -----------------------------
# Baseline road noise on this rig sits near 0.01 g; a wheel strike spikes to
# 0.3-1.0 g.  A trigger is a genuine impact when the peak deviation clears this.
IMU_IMPACT_CONFIRM_G = float(os.environ.get("ROADWATCH_IMU_CONFIRM_G", 0.25))
# Magnitude normalisation window: peak impact is mapped from [confirm, sat] -> [0,1].
IMU_IMPACT_SATURATION_G = float(os.environ.get("ROADWATCH_IMU_SAT_G", 1.5))
# Band-pass band (Hz) for isolating road-induced vibration from body motion/noise.
IMU_BANDPASS_LOW_HZ = 1.5
IMU_BANDPASS_HIGH_HZ = 40.0

# --- Stage 3b: vision detection --------------------------------------------
# A frame is a visual pothole hit when the detector confidence clears this.
VISION_CONFIDENCE_THRESHOLD = float(os.environ.get("ROADWATCH_VISION_CONF", 0.45))
# Which detector to use: "heuristic" (no weights, runs today) or "yolo".
DETECTOR = os.environ.get("ROADWATCH_DETECTOR", "heuristic").lower()
# Path to a trained YOLOv8 .pt file, used only when DETECTOR == "yolo".
YOLO_WEIGHTS = os.environ.get("ROADWATCH_YOLO_WEIGHTS", str(BACKEND_DIR / "models" / "pothole_yolov8.pt"))

# --- Stage 4: decision-level fusion ----------------------------------------
# A detection is CONFIRMED only when vibration AND vision both agree.
# Set to False to also keep single-channel hits (as "unconfirmed") for recall.
FUSION_REQUIRE_BOTH = os.environ.get("ROADWATCH_FUSION_BOTH", "1") != "0"

# --- Stage 5: GPS proximity clustering -------------------------------------
# Repeated observations within this radius are merged into one physical defect.
# ~18 m covers consumer-GPS positional error without merging separate potholes.
CLUSTER_RADIUS_M = float(os.environ.get("ROADWATCH_CLUSTER_RADIUS_M", 18.0))

# --- Stage 6: severity scoring ---------------------------------------------
# Three-factor 0-100 index; weights sum to 1.0.
SEV_W_VIBRATION = 0.50   # physical-impact proxy (peak vibration magnitude)
SEV_W_CONFIDENCE = 0.35  # model certainty (vision confidence)
SEV_W_REPETITION = 0.15  # how often the defect has been observed
# Repetition saturates: factor = 1 - exp(-passes / K).
SEV_REPETITION_K = 3.0

# Severity bands (match the dashboard's severityFromScore exactly).
#   score <= 30 Low | <= 60 Medium | <= 80 High | else Critical

# --- Geo: Patiala road network (approx. representative points) -------------
PATIALA_CENTER = (30.3398, 76.3869)

for _d in (DATA_DIR, MEDIA_DIR, EVENTS_DIR, EVENTS_PROCESSED_DIR):
    _d.mkdir(parents=True, exist_ok=True)
