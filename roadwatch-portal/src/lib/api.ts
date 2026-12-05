/**
 * Client for the RoadWatch detection backend (FastAPI).
 *
 * In development, requests go to relative paths (/api, /media) which Vite proxies
 * to the Python backend on :8000 (see vite.config.ts). Set VITE_API_URL to point
 * at a deployed backend in production.
 */
import type { Complaint } from "./complaint-store";
import type { Pothole, RepairStatus } from "./patiala-data";

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`API ${res.status} ${res.statusText} for ${path}`);
  }
  return (await res.json()) as T;
}

// --- potholes --------------------------------------------------------------
export function fetchPotholes(): Promise<Pothole[]> {
  return req<Pothole[]>("/api/potholes");
}

export function fetchPothole(id: string): Promise<Pothole> {
  return req<Pothole>(`/api/potholes/${encodeURIComponent(id)}`);
}

export function patchPotholeStatus(
  id: string,
  body: { status: RepairStatus; contractor?: string; remarks?: string; repairDate?: string },
): Promise<Pothole> {
  return req<Pothole>(`/api/potholes/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

// --- complaints ------------------------------------------------------------
export function fetchComplaints(): Promise<Complaint[]> {
  return req<Complaint[]>("/api/complaints");
}

export interface NewComplaint {
  road: string;
  area: string;
  problem: string;
  severity: string;
  description: string;
  lat: number;
  lng: number;
  images: string[];
  reporter: string;
}

export function postComplaint(
  c: NewComplaint,
): Promise<{ id: string; potholeId: string; merged: boolean }> {
  return req("/api/complaints", { method: "POST", body: JSON.stringify(c) });
}

export function patchComplaint(
  id: string,
  body: { status: string; note?: string },
): Promise<Complaint> {
  return req(`/api/complaints/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

// --- analytics -------------------------------------------------------------
export interface Analytics {
  kpis: { total: number; critical: number; roads: number; repaired: number; complaints: number };
  severityDistribution: { name: string; value: number; fill: string }[];
  statusDistribution: { name: string; value: number }[];
  monthlyTrend: { month: string; detected: number; repaired: number }[];
  repairTime: { month: string; days: number }[];
  topRoads: { road: string; count: number }[];
}

export function fetchAnalytics(): Promise<Analytics> {
  return req<Analytics>("/api/analytics");
}
