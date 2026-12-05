import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ImageIcon,
  MapPin,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScoreBar, SeverityBadge, StatusBadge } from "@/components/portal/badges";
import {
  ImageModal,
  RecordDetailDialog,
  RepairEvidenceDialog,
} from "@/components/portal/RecordDialogs";
import { PotholeMap } from "@/components/portal/PotholeMap";
import { usePotholes } from "@/lib/pothole-store";
import { useRole } from "@/lib/role-context";
import {
  ROADS,
  SEVERITY_OPTIONS,
  STATUS_OPTIONS,
  formatDate,
  type Pothole,
} from "@/lib/patiala-data";
import detectionImg from "@/assets/pothole-detection.jpg";

export const Route = createFileRoute("/road-search")({
  head: () => ({
    meta: [
      { title: "Road Search & Pothole Details | RoadWatch" },
      {
        name: "description",
        content:
          "Search any road, locality or area in Patiala to view detected potholes, severity scores, detection passes and repair status.",
      },
      { property: "og:title", content: "Road Search & Pothole Details — RoadWatch" },
      {
        property: "og:description",
        content:
          "Look up Rajpura Road, Leela Bhawan, Urban Estate, Tripuri and more for pothole records and repair progress.",
      },
    ],
  }),
  component: RoadSearch,
});

const SUGGESTIONS = ["Rajpura Road", "Leela Bhawan", "Urban Estate", "Tripuri", "Bhadson Road"];

function RoadSearch() {
  const { potholes, updateStatus } = usePotholes();
  const { isAdmin } = useRole();
  const [query, setQuery] = useState("Rajpura Road");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [active, setActive] = useState<Pothole | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [repairOpen, setRepairOpen] = useState(false);
  const [mapId, setMapId] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return potholes.filter(
      (p) =>
        (!q || p.road.toLowerCase().includes(q) || p.area.toLowerCase().includes(q)) &&
        (severity === "all" || p.severity === severity) &&
        (status === "all" || p.status === status) &&
        (!from || p.detectedOn >= from) &&
        (!to || p.detectedOn <= to),
    );
  }, [potholes, query, severity, status, from, to]);

  const heading = results[0]?.road ?? query.trim();
  const repairedCount = results.filter(
    (p) => p.status === "Repaired" || p.status === "Verified",
  ).length;

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Road Search &amp; Pothole Details</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Inspect road-wise pothole inventory, severity scoring and repair evidence for Patiala.
      </p>

      <div className="mt-5 rounded-lg border border-border bg-card p-4 shadow-card">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for a road, locality or area in Patiala..."
            className="h-12 pl-9 text-base"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Try:</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium hover:bg-accent"
            >
              {s}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger>
              <SelectValue>{severity === "all" ? "All severities" : severity}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              {SEVERITY_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue>{status === "all" ? "All repair statuses" : status}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All repair statuses</SelectItem>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          <Select value="all" onValueChange={(v) => setQuery(v === "all" ? "" : v)}>
            <SelectTrigger>
              <SelectValue>Jump to road</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Patiala roads</SelectItem>
              {ROADS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <section className="mt-5 rounded-lg border border-border bg-card p-5 shadow-card">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Search result
            </p>
            <h2 className="truncate text-xl font-bold">{heading || "All Patiala roads"}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" /> {results[0]?.area ?? "Patiala"}, Patiala, Punjab
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" /> Last inspection 09 Aug 2026
          </p>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-4">
          <Stat label="Potholes detected" value={results.length} />
          <Stat
            label="Critical potholes"
            value={results.filter((p) => p.severity === "Critical").length}
            tone="text-sev-critical"
          />
          <Stat label="Repaired" value={repairedCount} tone="text-sev-low" />
          <Stat
            label="Open issues"
            value={results.length - repairedCount}
            tone="text-sev-medium"
          />
        </dl>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <ol className="space-y-3">
          {results.map((p) => (
            <li
              key={p.id}
              className="rounded-lg border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong"
            >
              <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-3 sm:grid-cols-[88px_minmax(0,1fr)]">
                <button
                  type="button"
                  onClick={() => {
                    setActive(p);
                    setImageOpen(true);
                  }}
                  className="group relative h-16 overflow-hidden rounded border border-border sm:h-20"
                  aria-label={`View image of ${p.id}`}
                >
                  <img
                    src={detectionImg}
                    alt={`Pothole on ${p.road}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-primary/60 opacity-0 transition-opacity group-hover:opacity-100">
                    <ImageIcon className="h-4 w-4 text-primary-foreground" />
                  </span>
                </button>
                <div className="min-w-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold">{p.id}</p>
                      <p className="truncate text-sm font-semibold">
                        {p.road} · {p.area}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <SeverityBadge severity={p.severity} />
                      <StatusBadge status={p.status} />
                    </div>
                  </div>

                  <div className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
                    <Meta label="Latitude" value={p.lat.toFixed(5)} />
                    <Meta label="Longitude" value={p.lng.toFixed(5)} />
                    <Meta label="Detection passes" value={`${p.passes} observations`} />
                    <Meta label="Detected on" value={formatDate(p.detectedOn)} />
                    <Meta label="Source" value={p.source} />
                    <Meta
                      label="Repair date"
                      value={p.repairDate ? formatDate(p.repairDate) : "—"}
                    />
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">Severity Score: {p.score}/100</span>
                      <span className="text-muted-foreground">{p.severity}</span>
                    </div>
                    <ScoreBar score={p.score} className="mt-1.5" />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActive(p);
                        setImageOpen(true);
                      }}
                    >
                      <ImageIcon className="mr-1.5 h-3.5 w-3.5" /> View Image
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setMapId(p.id)}>
                      <MapPin className="mr-1.5 h-3.5 w-3.5" /> View on Map
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setActive(p);
                        setDetailOpen(true);
                      }}
                    >
                      Full record
                    </Button>
                    {isAdmin &&
                      (p.status === "Repaired" || p.status === "Verified" ? (
                        <span className="inline-flex items-center gap-1.5 rounded border border-sev-low/30 bg-sev-low-bg px-2.5 py-1 text-xs font-semibold text-sev-low">
                          <Check className="h-3.5 w-3.5" /> Repair verified
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => {
                            setActive(p);
                            setRepairOpen(true);
                          }}
                        >
                          <Upload className="mr-1.5 h-3.5 w-3.5" /> Upload Repair Evidence
                        </Button>
                      ))}
                  </div>
                </div>
              </div>
            </li>
          ))}
          {results.length === 0 && (
            <li className="rounded-lg border border-dashed border-border-strong bg-card p-10 text-center text-sm text-muted-foreground">
              No pothole records found for “{query}”. Try Rajpura Road, Tripuri or Urban Estate.
            </li>
          )}
        </ol>

        <div className="lg:sticky lg:top-24 lg:h-[620px]">
          <div className="h-[360px] overflow-hidden rounded-lg border border-border bg-card shadow-card lg:h-full">
            <div className="border-b border-border px-4 py-2.5">
              <h2 className="text-sm font-semibold">Location view</h2>
              <p className="text-xs text-muted-foreground">
                {results.length} markers on {heading || "Patiala"}
              </p>
            </div>
            <div className="h-[calc(100%-58px)]">
              <PotholeMap
                potholes={results}
                selectedId={mapId}
                onSelect={(p) => {
                  setMapId(p.id);
                  setActive(p);
                  setDetailOpen(true);
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <ImageModal pothole={active} open={imageOpen} onOpenChange={setImageOpen} />
      <RecordDetailDialog
        pothole={active}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onStatusChange={updateStatus}
      />
      <RepairEvidenceDialog
        pothole={active}
        open={repairOpen}
        onOpenChange={setRepairOpen}
        onSubmit={updateStatus}
      />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded border border-border bg-surface p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`num-tabular text-2xl font-bold ${tone ?? "text-foreground"}`}>{value}</dd>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-center justify-between gap-3 border-b border-dashed border-border pb-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="num-tabular font-medium">{value}</span>
    </p>
  );
}
