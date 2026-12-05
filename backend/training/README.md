# Training the YOLOv8 pothole detector

Trains the vision detector used in the pipeline's Stage 3b on the project's
labelled dataset, producing `pothole_yolov8.pt` to drop into the backend. Until
then the pipeline runs on the heuristic detector; swapping in these weights
changes nothing else (fusion, clustering, severity, API are all unchanged).

## The dataset (`pothole.zip`)

Four subsets with different layouts, ~9,400 image/label pairs total:

| Subset | Images | Labels | Notes |
| --- | --- | --- | --- |
| `dataset1` | `images/` (png) | `text/` (YOLO) | `annotations/` is Pascal-VOC XML — ignored |
| `dataset2` | `images/` (jpg) | `labels/` | `Pothole Dataset/` is a duplicate — ignored |
| `dataset3` | `images/` (jpg) | `labels/` | **multi-class** ids (0/1/2) |
| `pothole_dataset` | `images/` (png+jpg) | `labels/` | all class 0 |

`prepare_dataset.py` merges them and, importantly:
- **de-duplicates by image content hash** — the subsets overlap heavily
  (~3,300 of 8,180 pairs are duplicates), and without this the same image would
  land in both train and val and inflate the reported mAP;
- **collapses every box to one class `pothole` (0)** — this absorbs dataset3's
  extra ids and matches the backend, which treats class 0 as pothole;
- splits deterministically into train/val (~85/15 by hash).

Result on this dataset: **4,127 train / 712 val** unique images.

## Option A — Google Colab (recommended, free GPU)

Open `train_yolov8.ipynb` in Colab, pick a **T4 GPU** runtime, and run the cells.
It is self-contained (the prep code is embedded), uploads/extracts the dataset,
trains, validates, and downloads `pothole_yolov8.pt`.

## Option B — local / own GPU

```bash
cd backend
.venv/Scripts/python.exe -m pip install ultralytics
# 1) build the merged dataset (point --src at the extracted pothole/ folder)
.venv/Scripts/python.exe training/prepare_dataset.py --src /path/to/pothole --out training/yolo_dataset
# 2) train
yolo detect train model=yolov8n.pt data=training/yolo_dataset/data.yaml epochs=80 imgsz=640 batch=16 name=pothole_yolov8
# 3) copy the best weights into place
cp runs/detect/pothole_yolov8/weights/best.pt models/pothole_yolov8.pt
```

`prepare_dataset.py --multi-class` keeps the original class ids instead of
collapsing to a single class, if you later want a multi-defect detector.

## Wiring the trained model into the backend

```powershell
cd backend
.venv\Scripts\python.exe -m pip install ultralytics
$env:ROADWATCH_DETECTOR="yolo"
$env:ROADWATCH_YOLO_WEIGHTS="models\pothole_yolov8.pt"
.venv\Scripts\python.exe -m app.main serve
# re-score existing events with the real model:
.venv\Scripts\python.exe -m app.main ingest
```

`detectors/yolo.py` loads the weights, runs inference over an event's 25 frames,
and returns the same `VisionResult` the heuristic does — so the decision-level
fusion gate (`vibration AND vision`) now uses a real pothole classifier.

## Model choice & the edge target

`yolov8n` (nano) is the default: smallest and fastest, suited to the Raspberry Pi
target in the report. Use `yolov8s` for a few more mAP points if latency allows.
The report's hardware is a Raspberry Pi 3B+, so favour the smaller model and
consider exporting to NCNN/ONNX for on-device inference.
