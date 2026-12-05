# RoadWatch Detection Backend

Python pipeline + FastAPI service that ingests pothole event folders from the
vehicle rig, runs the multimodal detection pipeline, and serves severity-scored
records to the RoadWatch dashboard.

## Layout

```
backend/
├── app/
│   ├── config.py          all thresholds / paths / weights (one place)
│   ├── db.py              SQLite schema + connection
│   ├── store.py           clustering/merge + persistence (stages 5, 9)
│   ├── serialize.py       DB rows -> dashboard JSON (+ timeline)
│   ├── analytics.py       KPIs / distributions / trends
│   ├── geo.py             haversine + Patiala road reverse-geocode
│   ├── api.py             FastAPI app (REST + /media static)
│   ├── watcher.py         polling folder watcher
│   ├── synth.py           synthetic event generator (demo data)
│   ├── main.py            CLI entry point
│   ├── pipeline/
│   │   ├── imu_analysis.py   stage 3a  vibration
│   │   ├── fusion.py         stage 4   decision-level fusion
│   │   ├── severity.py       stage 6   three-factor scoring
│   │   └── process.py        orchestrates one event folder
│   └── detectors/
│       ├── base.py           Detector interface + VisionResult
│       ├── heuristic.py      no-weights placeholder (runs today)
│       └── yolo.py           YOLOv8 detector (optional)
└── requirements.txt
```

## CLI

```
python -m app.main initdb                      # create the schema
python -m app.main process <event_folder>      # process one event
python -m app.main ingest                       # process all pending events once
python -m app.main watch [--interval 3]         # watch pothole_events/ continuously
python -m app.main synth --count 55             # generate + ingest demo events
python -m app.main serve [--port 8000] [--reload]
python -m app.main stats                        # row counts
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | liveness + active detector |
| GET | `/api/potholes` | all records (filters: road, severity, status, source, since) |
| GET | `/api/potholes/{id}` | one record (full: images + linked complaints) |
| PATCH | `/api/potholes/{id}/status` | update status / contractor / remarks |
| GET | `/api/complaints` | all citizen complaints |
| POST | `/api/complaints` | register a complaint (runs stage-9 merge) |
| PATCH | `/api/complaints/{id}` | update complaint status |
| GET | `/api/analytics` | KPIs, severity/status distribution, trends, top roads |
| POST | `/api/events/upload` | process a zipped event folder (rig batch sync) |
| GET | `/media/{event_id}/{frame}` | event image evidence |

The pothole JSON matches the dashboard's `Pothole` interface exactly, plus
additive fields: `detectionImage`, `images`, `confidence`, `impactG`, `eventIds`,
`bbox`.

## Tuning (environment variables, see `config.py`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `ROADWATCH_IMU_CONFIRM_G` | 0.25 | min peak impact (g) to confirm a vibration spike |
| `ROADWATCH_VISION_CONF` | 0.45 | vision confidence threshold |
| `ROADWATCH_FUSION_BOTH` | 1 | require both channels (set 0 for recall mode) |
| `ROADWATCH_CLUSTER_RADIUS_M` | 18 | GPS merge radius (metres) |
| `ROADWATCH_DETECTOR` | heuristic | `heuristic` or `yolo` |
| `ROADWATCH_YOLO_WEIGHTS` | models/pothole_yolov8.pt | YOLOv8 weights path |

Severity weights (`SEV_W_*` in `config.py`): vibration 0.50, confidence 0.35,
repetition 0.15 → 0–100, banded Low ≤30 / Medium ≤60 / High ≤80 / Critical.

## Swapping in the real YOLOv8 model

```powershell
pip install ultralytics
$env:ROADWATCH_DETECTOR="yolo"
$env:ROADWATCH_YOLO_WEIGHTS="backend\models\pothole_yolov8.pt"
```

Train on the project's labelled dataset (YOLO format, class 0 = pothole). The
heuristic and YOLO detectors both return the same `VisionResult`, so fusion,
clustering, severity, storage and the API are unchanged.
