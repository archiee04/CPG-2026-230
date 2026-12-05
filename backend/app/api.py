"""FastAPI application - serves the processed records to the RoadWatch dashboard
and accepts citizen complaints + event uploads.

Run:  uvicorn app.api:app --reload --port 8000   (from the backend/ directory)
"""
from __future__ import annotations

import io
import json
import tempfile
import zipfile
from pathlib import Path

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app import config, store
from app.db import connect, init_db
from app.serialize import pothole_to_json, complaint_to_json
from app.analytics import compute_analytics
from app.pipeline.process import process_event

app = FastAPI(title="RoadWatch Detection Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # dashboard dev server; tighten for production
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup():
    init_db()
    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)


# Serve event images/evidence.
app.mount("/media", StaticFiles(directory=str(config.MEDIA_DIR)), name="media")


# --- request models --------------------------------------------------------
class StatusUpdate(BaseModel):
    status: str
    contractor: str | None = None
    remarks: str | None = None
    repairDate: str | None = None


class ComplaintIn(BaseModel):
    road: str = ""
    area: str = ""
    problem: str = "Pothole"
    severity: str = "Medium"
    description: str = ""
    lat: float
    lng: float
    images: list[str] = []
    reporter: str = "Anonymous citizen"


class ComplaintStatusUpdate(BaseModel):
    status: str
    note: str | None = None


# --- potholes --------------------------------------------------------------
@app.get("/api/health")
def health():
    return {"ok": True, "detector": config.DETECTOR}


@app.get("/api/potholes")
def list_potholes(road: str | None = None, severity: str | None = None,
                  status: str | None = None, source: str | None = None,
                  since: str | None = None):
    conn = connect()
    try:
        rows = conn.execute("SELECT * FROM potholes ORDER BY detected_on DESC").fetchall()
        out = []
        for r in rows:
            if road and r["road"] != road:
                continue
            if severity and r["severity"] != severity:
                continue
            if status and r["status"] != status:
                continue
            if source and r["source"] != source:
                continue
            if since and r["detected_on"] < since:
                continue
            out.append(pothole_to_json(conn, r))
        return out
    finally:
        conn.close()


@app.get("/api/potholes/{pothole_id}")
def get_pothole(pothole_id: str):
    conn = connect()
    try:
        row = conn.execute("SELECT * FROM potholes WHERE id=?", (pothole_id,)).fetchone()
        if row is None:
            raise HTTPException(404, "Pothole not found")
        return pothole_to_json(conn, row, full=True)
    finally:
        conn.close()


@app.patch("/api/potholes/{pothole_id}/status")
def update_pothole_status(pothole_id: str, body: StatusUpdate):
    conn = connect()
    try:
        row = conn.execute("SELECT id FROM potholes WHERE id=?", (pothole_id,)).fetchone()
        if row is None:
            raise HTTPException(404, "Pothole not found")
        store.set_pothole_status(conn, pothole_id, body.status,
                                 contractor=body.contractor, remarks=body.remarks,
                                 repair_date=body.repairDate)
        row = conn.execute("SELECT * FROM potholes WHERE id=?", (pothole_id,)).fetchone()
        return pothole_to_json(conn, row, full=True)
    finally:
        conn.close()


# --- complaints ------------------------------------------------------------
@app.get("/api/complaints")
def list_complaints():
    conn = connect()
    try:
        rows = conn.execute("SELECT * FROM complaints ORDER BY created_at DESC").fetchall()
        return [complaint_to_json(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/complaints")
def create_complaint(body: ComplaintIn):
    conn = connect()
    try:
        cid, pid, merged = store.add_complaint(
            conn, road=body.road, area=body.area, problem=body.problem,
            severity=body.severity, description=body.description, lat=body.lat,
            lng=body.lng, images=body.images, reporter=body.reporter,
        )
        return {"id": cid, "potholeId": pid, "merged": merged}
    finally:
        conn.close()


@app.patch("/api/complaints/{complaint_id}")
def update_complaint(complaint_id: str, body: ComplaintStatusUpdate):
    conn = connect()
    try:
        row = conn.execute("SELECT id FROM complaints WHERE id=?", (complaint_id,)).fetchone()
        if row is None:
            raise HTTPException(404, "Complaint not found")
        store.set_complaint_status(conn, complaint_id, body.status, body.note)
        row = conn.execute("SELECT * FROM complaints WHERE id=?", (complaint_id,)).fetchone()
        return complaint_to_json(row)
    finally:
        conn.close()


# --- analytics -------------------------------------------------------------
@app.get("/api/analytics")
def analytics():
    conn = connect()
    try:
        return compute_analytics(conn)
    finally:
        conn.close()


# --- event ingestion -------------------------------------------------------
@app.post("/api/events/upload")
async def upload_event(file: UploadFile = File(...)):
    """Accept a zipped event folder (the rig's batch-sync format) and process it."""
    data = await file.read()
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise HTTPException(400, "Upload must be a .zip of the event folder")

    outcomes = []
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        zf.extractall(tmp_path)
        # An event folder is any dir containing gps.json.
        for gps_file in tmp_path.rglob("gps.json"):
            outcomes.append(process_event(gps_file.parent).__dict__)
        if not outcomes and (tmp_path / "imu.csv").exists():
            outcomes.append(process_event(tmp_path).__dict__)
    if not outcomes:
        raise HTTPException(400, "No event folder (with gps.json) found in the upload")
    return {"processed": len(outcomes), "outcomes": outcomes}
