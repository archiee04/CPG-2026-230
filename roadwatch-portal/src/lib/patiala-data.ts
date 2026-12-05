export type Severity = "Low" | "Medium" | "High" | "Critical";

export type RepairStatus =
  | "Detected"
  | "Under Review"
  | "Repair Scheduled"
  | "Repair Completed – Awaiting Verification"
  | "Repaired"
  | "Verified";

export type DetectionSource =
  | "AI Detection"
  | "IMU + Vision"
  | "Citizen Complaint"
  | "Manual Inspection";

export interface TimelineEvent {
  label: string;
  date: string;
  note?: string | undefined;
  done: boolean;
}

export interface Pothole {
  id: string;
  road: string;
  area: string;
  lat: number;
  lng: number;
  score: number;
  severity: Severity;
  passes: number;
  detectedOn: string;
  lastUpdated: string;
  status: RepairStatus;
  source: DetectionSource;
  repairDate?: string | undefined;
  remarks?: string | undefined;
  contractor?: string | undefined;
  timeline: TimelineEvent[];
  // --- additive fields supplied by the detection backend (optional) ---
  detectionImage?: string | null; // URL of the best (most confident) frame
  images?: string[]; // all event frames for this record (best first)
  confidence?: number | null; // best vision confidence 0-1
  impactG?: number | null; // peak vibration impact (g)
  eventIds?: string[]; // source event folder id(s)
  bbox?: number[] | null; // normalised [x,y,w,h] on the best frame
  complaints?: { id: string; problem: string; submitted_on: string; reporter: string; status: string }[];
}

export const PATIALA_CENTER: [number, number] = [30.3398, 76.3869];

export const ROADS = [
  "Rajpura Road",
  "Bhadson Road",
  "Sirhind Road",
  "Nabha Road",
  "Sangrur Road",
  "Leela Bhawan Chowk",
  "Mall Road",
  "Lower Mall",
  "The Mall (Baradari)",
  "Urban Estate Phase 1",
  "Urban Estate Phase 2",
  "Tripuri Main Road",
  "Anardana Chowk Road",
  "Passey Road",
  "Bhupindra Road",
  "Model Town Road",
  "Dukhniwaran Sahib Road",
  "Patiala–Devigarh Road",
] as const;

const AREA_BY_ROAD: Record<string, string> = {
  "Rajpura Road": "Rajpura Colony",
  "Bhadson Road": "Bhadson",
  "Sirhind Road": "Sirhind Gate",
  "Nabha Road": "Nabha Side",
  "Sangrur Road": "Sanauri Adda",
  "Leela Bhawan Chowk": "Leela Bhawan",
  "Mall Road": "Mall Road",
  "Lower Mall": "Lower Mall",
  "The Mall (Baradari)": "Baradari",
  "Urban Estate Phase 1": "Urban Estate",
  "Urban Estate Phase 2": "Urban Estate",
  "Tripuri Main Road": "Tripuri",
  "Anardana Chowk Road": "Anardana Chowk",
  "Passey Road": "Passey Road",
  "Bhupindra Road": "Bhupindra Nagar",
  "Model Town Road": "Model Town",
  "Dukhniwaran Sahib Road": "Dukhniwaran",
  "Patiala–Devigarh Road": "Devigarh Side",
};

export function severityFromScore(score: number): Severity {
  if (score <= 30) return "Low";
  if (score <= 60) return "Medium";
  if (score <= 80) return "High";
  return "Critical";
}

export const SEVERITY_HEX: Record<Severity, string> = {
  Low: "#15803d",
  Medium: "#b45309",
  High: "#dc2626",
  Critical: "#991b1b",
};

const STATUSES: RepairStatus[] = [
  "Detected",
  "Under Review",
  "Repair Scheduled",
  "Repair Completed – Awaiting Verification",
  "Repaired",
  "Verified",
];

const SOURCES: DetectionSource[] = [
  "AI Detection",
  "IMU + Vision",
  "Citizen Complaint",
  "Manual Inspection",
];

const CONTRACTORS = [
  "PWD (B&R) Patiala Division",
  "Municipal Corporation Patiala",
  "M/s Gill Infra Works",
  "M/s Sandhu Constructions",
];

// Deterministic pseudo-random so server and client render identically.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function isoDate(daysAgo: number) {
  const base = Date.UTC(2026, 7, 11);
  return new Date(base - daysAgo * 86400000).toISOString().slice(0, 10);
}

function buildTimeline(p: Omit<Pothole, "timeline">): TimelineEvent[] {
  const idx = STATUSES.indexOf(p.status);
  const steps: { label: string; note?: string | undefined }[] = [
    { label: "Detected", note: `${p.source} · pass 1 of ${p.passes}` },
    { label: "Verified", note: `Confirmed across ${p.passes} observation passes` },
    { label: "Repair Assigned", note: p.contractor ?? "PWD (B&R) Patiala Division" },
    { label: "Repair Completed", note: p.remarks ?? "Bituminous patch work" },
    { label: "Repair Evidence Uploaded", note: "After-repair photograph attached" },
    { label: "Inspection / Verification", note: "Junior Engineer field verification" },
    { label: "Closed", note: "Record archived to historical data" },
  ];
  const reached = [0, 1, 3, 5, 6, 7][idx] ?? 0;
  return steps.map((s, i) => ({
    ...s,
    done: i < reached,
    date: i < reached ? isoDate(Math.max(0, 40 - i * 5)) : "—",
  }));
}

function generate(): Pothole[] {
  const rand = rng(20260811);
  const list: Pothole[] = [];
  for (let i = 1; i <= 96; i++) {
    const road = ROADS[Math.floor(Math.pow(rand(), 1.7) * ROADS.length)]!;
    const score = Math.max(8, Math.min(98, Math.round(rand() * 100)));
    const severity = severityFromScore(score);
    const status =
      severity === "Critical"
        ? STATUSES[Math.floor(rand() * 4)]!
        : STATUSES[Math.floor(rand() * STATUSES.length)]!;
    const passes = 1 + Math.floor(rand() * 8);
    const detectedOn = isoDate(3 + Math.floor(rand() * 160));
    const repaired =
      status === "Repaired" ||
      status === "Verified" ||
      status === "Repair Completed – Awaiting Verification";
    const base: Omit<Pothole, "timeline"> = {
      id: `PTL-${String(i).padStart(3, "0")}`,
      road,
      area: AREA_BY_ROAD[road] ?? "Patiala",
      lat: Number((PATIALA_CENTER[0] + (rand() - 0.5) * 0.075).toFixed(5)),
      lng: Number((PATIALA_CENTER[1] + (rand() - 0.5) * 0.085).toFixed(5)),
      score,
      severity,
      passes,
      detectedOn,
      lastUpdated: isoDate(1 + Math.floor(rand() * 20)),
      status,
      source: SOURCES[Math.floor(rand() * SOURCES.length)]!,
      repairDate: repaired ? isoDate(2 + Math.floor(rand() * 30)) : undefined,
      remarks: repaired
        ? "Pothole cut, cleaned and filled with hot-mix bituminous material; surface levelled."
        : undefined,
      contractor: repaired
        ? CONTRACTORS[Math.floor(rand() * CONTRACTORS.length)]
        : undefined,
    };
    list.push({ ...base, timeline: buildTimeline(base) });
  }
  return list;
}

export const POTHOLES: Pothole[] = generate();

export const STATUS_OPTIONS = STATUSES;
export const SOURCE_OPTIONS = SOURCES;
export const SEVERITY_OPTIONS: Severity[] = ["Low", "Medium", "High", "Critical"];

export const REPAIRED_STATUSES: RepairStatus[] = ["Repaired", "Verified"];

export function isOpen(p: Pothole) {
  return !REPAIRED_STATUSES.includes(p.status);
}

export const KPIS = {
  total: POTHOLES.length,
  critical: POTHOLES.filter((p) => p.severity === "Critical").length,
  roads: new Set(POTHOLES.map((p) => p.road)).size,
  repaired: POTHOLES.filter((p) => REPAIRED_STATUSES.includes(p.status)).length,
  complaints: POTHOLES.filter((p) => p.source === "Citizen Complaint" && isOpen(p)).length,
};

export const SEVERITY_DISTRIBUTION = SEVERITY_OPTIONS.map((s) => ({
  name: s,
  value: POTHOLES.filter((p) => p.severity === s).length,
  fill: SEVERITY_HEX[s],
}));

export const STATUS_DISTRIBUTION = STATUSES.map((s) => ({
  name: s.replace(" – Awaiting Verification", ""),
  value: POTHOLES.filter((p) => p.status === s).length,
}));

export const MONTHLY_TREND = [
  { month: "Mar", detected: 34, repaired: 18 },
  { month: "Apr", detected: 41, repaired: 26 },
  { month: "May", detected: 52, repaired: 33 },
  { month: "Jun", detected: 78, repaired: 40 },
  { month: "Jul", detected: 96, repaired: 61 },
  { month: "Aug", detected: 63, repaired: 58 },
];

export const TOP_ROADS = Object.entries(
  POTHOLES.reduce<Record<string, number>>((acc, p) => {
    acc[p.road] = (acc[p.road] ?? 0) + 1;
    return acc;
  }, {}),
)
  .map(([road, count]) => ({ road, count }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 6);

export const REPAIR_TIME = [
  { month: "Mar", days: 21 },
  { month: "Apr", days: 18 },
  { month: "May", days: 16 },
  { month: "Jun", days: 14 },
  { month: "Jul", days: 11 },
  { month: "Aug", days: 9 },
];

export const LAST_UPDATED = "11 Aug 2026, 06:40 IST";

export function formatDate(d: string) {
  if (d === "—") return d;
  const dt = new Date(d + "T00:00:00Z");
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
