# RoadWatch — AI-Powered Multimodal Pothole Detection & Severity Mapping

Capstone CPG 230 · Thapar Institute of Engineering and Technology

This repository contains the **detection backend** and the **RoadWatch dashboard**,
wired together so that pothole events captured by the vehicle-mounted rig are
processed end-to-end and shown live on the dashboard.

```
capstone-1/
├── backend/              Python detection + analysis pipeline + REST API (FastAPI)
├── roadwatch-portal/     RoadWatch dashboard (React 19 + TanStack Start)
├── pothole_events/       Incoming event folders from the rig (watched)
├── pothole_events_processed/  Events after ingestion (auto-moved)
└── data/
    ├── roadwatch.db      SQLite store (potholes, complaints, observations)
    └── media/            Served event images (detection evidence)
```

## What the backend does (pipeline stages 3b → 9)

Each **event folder** (produced by the rig when a vibration spike triggers) holds:
`gps.json`, `imu.csv` (~300 samples @100 Hz), and `frame_000.jpg … frame_024.jpg`.

1. **Vibration analysis** (`imu.csv`) — band-pass filter, spike detection, peak
   impact magnitude. *(stage 3a)*
2. **Vision detection** (frames) — pluggable detector. A heuristic runs today;
   a trained **YOLOv8** drops in behind the same interface. *(stage 3b)*
3. **Decision-level fusion** — a pothole is CONFIRMED only when vibration **and**
   vision agree; lone spikes (speed breakers) and lone visual hits (shadows) are
   rejected. *(stage 4)*
4. **GPS-proximity clustering** — repeated observations within ~18 m merge into one
   record with a detection-pass count. *(stage 5)*
5. **Three-factor severity** — vibration magnitude + vision confidence + repetition
   → 0–100 index, banded Low / Medium / High / Critical. *(stage 6)*
6. **Storage** — SQLite; images copied to the media store. *(stage 7)*
7. **REST API** — serves records, analytics and images to the dashboard. *(stage 8)*
8. **Citizen complaint merge** — a complaint is geocoded and merged into a nearby
   record (increments its pass count) or seeds a new one. *(stage 9)*

## Quick start

### 1 · Backend (Python 3.11+)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt

# create the DB and process the bundled sample event
.venv\Scripts\python.exe -m app.main initdb
.venv\Scripts\python.exe -m app.main process ..\pothole_events\20261203_123335_566871

# (optional) generate a realistic demo dataset through the real pipeline
.venv\Scripts\python.exe -m app.main synth --count 55

# run the API
.venv\Scripts\python.exe -m app.main serve        # http://127.0.0.1:8000
```

To ingest events continuously as the rig drops them into `pothole_events/`:

```powershell
.venv\Scripts\python.exe -m app.main watch
```

### 2 · Dashboard (Node 18+)

```powershell
cd roadwatch-portal
npm install
npm run dev        # http://localhost:8080  (proxies /api and /media to :8000)
```

Open **http://localhost:8080**. Sign in as a government official to see the full
dashboard (KPIs, map, records, analytics); the citizen view shows the map, road
search and the "Report a Problem" form. Submitting a complaint runs the live
stage-9 merge on the backend.

## Using a trained YOLOv8 model

The vision detector is pluggable. Train a model on the project's labelled dataset,
then:

```powershell
pip install ultralytics
$env:ROADWATCH_DETECTOR="yolo"
$env:ROADWATCH_YOLO_WEIGHTS="backend\models\pothole_yolov8.pt"
.venv\Scripts\python.exe -m app.main serve
```

Nothing else changes — fusion, clustering, severity and the API are unaffected.

See `backend/README.md` for the full CLI, API reference and tuning knobs.
