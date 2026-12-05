import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Route as RouteIcon,
  TriangleAlert,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PotholeMap } from "@/components/portal/PotholeMap";
import { ScoreBar, SeverityBadge, SeverityLegend, StatusBadge } from "@/components/portal/badges";
import { RecordDetailDialog } from "@/components/portal/RecordDialogs";
import { CitizenHome } from "@/components/portal/CitizenHome";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePotholes } from "@/lib/pothole-store";
import { useAnalytics } from "@/lib/analytics-store";
import {
  LAST_UPDATED,
  ROADS,
  SEVERITY_OPTIONS,
  STATUS_OPTIONS,
  formatDate,
  type Pothole,
} from "@/lib/patiala-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Patiala Road Condition Dashboard | RoadWatch" },
      {
        name: "description",
        content:
          "Live AI-powered pothole detection and road condition monitoring dashboard for Patiala, Punjab — severity map, KPIs and recent detections.",
      },
      { property: "og:title", content: "Patiala Road Condition Dashboard" },
      {
        property: "og:description",
        content:
          "Municipal road condition monitoring for Patiala: pothole severity map, repair status and detection analytics.",
      },
    ],
  }),
  component: Dashboard,
});

function Kpi({
  label,
  value,
  trend,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number;
  trend: string;
  tone: "primary" | "critical" | "low" | "medium" | "info";
  icon: typeof Activity;
}) {
  const toneMap = {
    primary: "bg-primary-soft text-primary",
    critical: "bg-sev-critical-bg text-sev-critical",
    low: "bg-sev-low-bg text-sev-low",
    medium: "bg-sev-medium-bg text-sev-medium",
    info: "bg-info-bg text-info",
  } as const;
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded ${toneMap[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="num-tabular mt-3 text-3xl font-bold text-foreground">{value}</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowUpRight className="h-3 w-3" />
        {trend}
      </p>
    </div>
  );
}

function Dashboard() {
  const { isAdmin } = useRole();
  const { potholes, updateStatus } = usePotholes();
  const { data: analytics } = useAnalytics();
  const [severity, setSeverity] = useState("all");
  const [road, setRoad] = useState("all");
  const [status, setStatus] = useState("all");
  const [since, setSince] = useState("");
  const [selected, setSelected] = useState<Pothole | null>(null);
  const [openDetail, setOpenDetail] = useState(false);

  const filtered = useMemo(
    () =>
      potholes.filter(
        (p) =>
          (severity === "all" || p.severity === severity) &&
          (road === "all" || p.road === road) &&
          (status === "all" || p.status === status) &&
          (!since || p.detectedOn >= since),
      ),
    [potholes, severity, road, status, since],
  );

  if (!isAdmin) {
    return <CitizenHome />;
  }

  const kpis = {
    total: potholes.length,
    critical: potholes.filter((p) => p.severity === "Critical").length,
    roads: new Set(potholes.map((p) => p.road)).size,
    repaired: potholes.filter((p) => p.status === "Repaired" || p.status === "Verified").length,
    complaints: potholes.filter(
      (p) => p.source === "Citizen Complaint" && p.status !== "Verified",
    ).length,
  };

  const recent = [...filtered]
    .sort((a, b) => b.detectedOn.localeCompare(a.detectedOn))
    .slice(0, 8);

  const open = (p: Pothole) => {
    setSelected(p);
    setOpenDetail(true);
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
      <div className="grid gap-3 border-b border-border pb-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground lg:text-[26px]">
            Patiala Road Condition Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            AI-powered road condition monitoring and pothole management
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-sev-low/30 bg-sev-low-bg px-2.5 py-1.5 text-xs font-semibold text-sev-low">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sev-low opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sev-low" />
            </span>
            Live Monitoring
          </span>
          <span className="num-tabular rounded border border-border bg-surface px-2.5 py-1.5 text-xs text-muted-foreground">
            Last updated: {LAST_UPDATED}
          </span>
        </div>
      </div>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Total Potholes Detected" value={kpis.total} trend="Merged unique defects" tone="primary" icon={Activity} />
        <Kpi label="Critical Potholes" value={kpis.critical} trend="Needing urgent action" tone="critical" icon={TriangleAlert} />
        <Kpi label="Roads Monitored" value={kpis.roads} trend="Corridors under survey" tone="info" icon={RouteIcon} />
        <Kpi label="Potholes Repaired" value={kpis.repaired} trend="Repaired or verified" tone="low" icon={CheckCircle2} />
        <Kpi label="Pending Complaints" value={kpis.complaints} trend="Avg. response 3.4 days" tone="medium" icon={ClipboardList} />
      </section>

      <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="grid gap-3 border-b border-border bg-surface/60 p-3 lg:grid-cols-[repeat(4,minmax(0,180px))_minmax(0,1fr)] lg:items-center">
          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger className="bg-card">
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
          <Select value={road} onValueChange={setRoad}>
            <SelectTrigger className="bg-card">
              <SelectValue>{road === "all" ? "All roads" : road}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roads</SelectItem>
              {ROADS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="bg-card">
              <SelectValue>{status === "all" ? "All statuses" : status}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="date"
            value={since}
            onChange={(e) => setSince(e.target.value)}
            className="bg-card"
            aria-label="Detected on or after"
          />
          <p className="num-tabular text-xs text-muted-foreground lg:text-right">
            Showing {filtered.length} of {potholes.length} pothole records in Patiala
          </p>
        </div>

        <div className="grid lg:min-h-[580px] lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="h-[420px] border-b border-border lg:h-auto lg:border-b-0 lg:border-r">
            <PotholeMap potholes={filtered} selectedId={selected?.id ?? null} onSelect={open} />
          </div>
          <aside className="flex flex-col">
            <div className="border-b border-border p-4">
              <h2 className="text-sm font-semibold">Severity legend</h2>
              <SeverityLegend className="mt-2.5" />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Markers cluster automatically when zoomed out. Repeated observations of the same
                defect are merged into a single record with a detection-pass count.
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <h2 className="text-sm font-semibold">
                {selected ? "Selected pothole" : "Highest priority queue"}
              </h2>
              {selected ? (
                <div className="mt-3 space-y-2 rounded border border-border bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold">{selected.id}</span>
                    <SeverityBadge severity={selected.severity} score={selected.score} />
                  </div>
                  <p className="text-sm font-semibold">{selected.road}</p>
                  <p className="num-tabular text-xs text-muted-foreground">
                    {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
                  </p>
                  <ScoreBar score={selected.score} />
                  <p className="text-xs text-muted-foreground">
                    Detected {formatDate(selected.detectedOn)} · {selected.passes} passes ·{" "}
                    {selected.source}
                  </p>
                  <StatusBadge status={selected.status} />
                  <Button size="sm" className="w-full" onClick={() => setOpenDetail(true)}>
                    View full record
                  </Button>
                </div>
              ) : (
                <ul className="mt-3 space-y-2">
                  {[...filtered]
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 6)
                    .map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => open(p)}
                          className="w-full rounded border border-border bg-card p-2.5 text-left hover:border-border-strong hover:bg-accent/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold">{p.id}</span>
                            <SeverityBadge severity={p.severity} score={p.score} />
                          </div>
                          <p className="mt-1 truncate text-xs font-medium">{p.road}</p>
                          <ScoreBar score={p.score} className="mt-2" />
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4 shadow-card">
          <h2 className="text-sm font-semibold">Severity distribution</h2>
          <p className="text-xs text-muted-foreground">Share of active pothole records by category</p>
          <div className="mt-2 h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics.severityDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} strokeWidth={2}>
                  {analytics.severityDistribution.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <SeverityLegend className="justify-center" />
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-card">
          <h2 className="text-sm font-semibold">Repair status pipeline</h2>
          <p className="text-xs text-muted-foreground">Records at each stage of redressal</p>
          <div className="mt-2 h-[248px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.statusDistribution} layout="vertical" margin={{ left: 8, right: 16 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 3, 3, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Recent detections</h2>
            <p className="text-xs text-muted-foreground">
              Latest defects captured across Patiala survey vehicles and citizen reports
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/records">Open full records</Link>
          </Button>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-surface/70">
                <TableHead className="w-28">Pothole ID</TableHead>
                <TableHead>Road</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Coordinates</TableHead>
                <TableHead>Detected On</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((p) => (
                <TableRow key={p.id} className="text-sm">
                  <TableCell className="font-mono text-xs font-semibold">{p.id}</TableCell>
                  <TableCell>
                    <span className="font-medium">{p.road}</span>
                    <span className="block text-xs text-muted-foreground">{p.area}</span>
                  </TableCell>
                  <TableCell>
                    <SeverityBadge severity={p.severity} score={p.score} />
                  </TableCell>
                  <TableCell className="num-tabular text-xs text-muted-foreground">
                    {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </TableCell>
                  <TableCell className="num-tabular text-xs">{formatDate(p.detectedOn)}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => open(p)}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {recent.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    <AlertTriangle className="mx-auto mb-2 h-5 w-5" />
                    No detections match the current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <RecordDetailDialog
        pothole={selected}
        open={openDetail}
        onOpenChange={setOpenDetail}
        onStatusChange={updateStatus}
      />
    </div>
  );
}
