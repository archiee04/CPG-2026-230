import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Clock3,
  Database,
  Download,
  FolderOpen,
  Search,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SeverityBadge, StatusBadge } from "@/components/portal/badges";
import { GovOnlyNotice } from "@/components/portal/GovOnly";
import {
  ImageModal,
  RecordDetailDialog,
  RepairEvidenceDialog,
} from "@/components/portal/RecordDialogs";
import { usePotholes } from "@/lib/pothole-store";
import { useAnalytics } from "@/lib/analytics-store";
import { useRole } from "@/lib/role-context";
import {
  ROADS,
  SEVERITY_OPTIONS,
  SOURCE_OPTIONS,
  STATUS_OPTIONS,
  formatDate,
  type Pothole,
} from "@/lib/patiala-data";
import { toast } from "sonner";

export const Route = createFileRoute("/records")({
  head: () => ({
    meta: [
      { title: "Road Condition Records & Historical Data | RoadWatch" },
      {
        name: "description",
        content:
          "Administrative register of Patiala pothole and complaint records: detection source, severity scores, repair status, activity timeline and trend analytics.",
      },
      { property: "og:title", content: "Road Condition Records — RoadWatch" },
      {
        property: "og:description",
        content:
          "Historical road-condition data for Patiala with filters by road, area, severity, repair status and detection source.",
      },
    ],
  }),
  component: Records,
});

function SummaryCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: typeof Database;
  tone: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-card">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded ${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="num-tabular mt-3 text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function Records() {
  const { potholes, updateStatus } = usePotholes();
  const { data: analytics } = useAnalytics();
  const { isAdmin } = useRole();
  const [q, setQ] = useState("");
  const [road, setRoad] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [active, setActive] = useState<Pothole | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [repairOpen, setRepairOpen] = useState(false);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return potholes.filter(
      (p) =>
        (!needle ||
          p.id.toLowerCase().includes(needle) ||
          p.road.toLowerCase().includes(needle) ||
          p.area.toLowerCase().includes(needle)) &&
        (road === "all" || p.road === road) &&
        (severity === "all" || p.severity === severity) &&
        (status === "all" || p.status === status) &&
        (source === "all" || p.source === source) &&
        (!from || p.detectedOn >= from) &&
        (!to || p.detectedOn <= to),
    );
  }, [potholes, q, road, severity, status, source, from, to]);

  const closed = potholes.filter((p) => p.status === "Repaired" || p.status === "Verified").length;

  if (!isAdmin) {
    return <GovOnlyNotice page="Road condition records" />;
  }

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Road Condition Records</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Historical register of detections, citizen complaints and repair actions across Patiala.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => toast.success("Export queued", { description: "CSV of filtered records will be emailed to your official ID." })}
        >
          <Download className="mr-1.5 h-4 w-4" /> Export filtered data
        </Button>
      </div>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryCard label="Total Records" value={String(potholes.length)} sub="Merged unique defects" icon={Database} tone="bg-primary-soft text-primary" />
        <SummaryCard label="Open Issues" value={String(potholes.length - closed)} sub="Awaiting repair or verification" icon={FolderOpen} tone="bg-sev-medium-bg text-sev-medium" />
        <SummaryCard label="Repairs Completed" value={String(closed)} sub="Evidence uploaded &amp; verified" icon={Wrench} tone="bg-sev-low-bg text-sev-low" />
        <SummaryCard label="Average Repair Time" value="9.4 days" sub="Down from 21 days in March" icon={Clock3} tone="bg-info-bg text-info" />
        <SummaryCard
          label="High / Critical Issues"
          value={String(potholes.filter((p) => p.severity === "High" || p.severity === "Critical").length)}
          sub="Priority corridors flagged"
          icon={TriangleAlert}
          tone="bg-sev-critical-bg text-sev-critical"
        />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4 shadow-card lg:col-span-2">
          <h2 className="text-sm font-semibold">Potholes detected vs repaired over time</h2>
          <div className="mt-3 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.monthlyTrend} margin={{ left: -18, right: 8 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="detected" stroke="var(--chart-5)" fill="var(--chart-5)" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="repaired" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground">
            <span className="mr-3 inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sev-high" /> Detected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" /> Repaired
            </span>
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-card">
          <h2 className="text-sm font-semibold">Severity distribution</h2>
          <div className="mt-3 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics.severityDistribution} dataKey="value" nameKey="name" outerRadius={80}>
                  {analytics.severityDistribution.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-card lg:col-span-2">
          <h2 className="text-sm font-semibold">Roads with highest number of potholes</h2>
          <div className="mt-3 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.topRoads} layout="vertical" margin={{ left: 10, right: 16 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="road" width={150} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--chart-2)" radius={[0, 3, 3, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-card">
          <h2 className="text-sm font-semibold">Average repair time (days)</h2>
          <div className="mt-3 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.repairTime} margin={{ left: -18, right: 8 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="days" stroke="var(--chart-4)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="grid gap-3 border-b border-border bg-surface/60 p-3 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by pothole/complaint ID, road or area…"
              className="bg-card pl-9"
            />
          </div>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="bg-card" aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="bg-card" aria-label="To date" />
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
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger className="bg-card">
              <SelectValue>{source === "all" ? "All sources" : source}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              {SOURCE_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="max-h-[640px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-surface">
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Road</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Latitude</TableHead>
                <TableHead>Longitude</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Detected</TableHead>
                <TableHead>Passes</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Repair Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id} className="text-sm">
                  <TableCell className="font-mono text-xs font-semibold">{p.id}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">{p.road}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{p.area}</TableCell>
                  <TableCell className="num-tabular text-xs">{p.lat.toFixed(5)}</TableCell>
                  <TableCell className="num-tabular text-xs">{p.lng.toFixed(5)}</TableCell>
                  <TableCell className="num-tabular text-xs font-semibold">{p.score}</TableCell>
                  <TableCell>
                    <SeverityBadge severity={p.severity} />
                  </TableCell>
                  <TableCell className="num-tabular whitespace-nowrap text-xs">{formatDate(p.detectedOn)}</TableCell>
                  <TableCell className="num-tabular text-xs">{p.passes}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{p.source}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="num-tabular whitespace-nowrap text-xs text-muted-foreground">
                    {formatDate(p.lastUpdated)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setActive(p);
                        setDetailOpen(true);
                      }}
                    >
                      Open
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setActive(p);
                        setImageOpen(true);
                      }}
                    >
                      Image
                    </Button>
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setActive(p);
                          setRepairOpen(true);
                        }}
                      >
                        Update
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={13} className="py-10 text-center text-sm text-muted-foreground">
                    No records match the applied filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="num-tabular border-t border-border bg-surface/60 px-4 py-2.5 text-xs text-muted-foreground">
          {rows.length} of {potholes.length} records · Patiala district register · updated 11 Aug 2026
        </div>
      </section>

      <RecordDetailDialog pothole={active} open={detailOpen} onOpenChange={setDetailOpen} onStatusChange={updateStatus} />
      <ImageModal pothole={active} open={imageOpen} onOpenChange={setImageOpen} />
      <RepairEvidenceDialog pothole={active} open={repairOpen} onOpenChange={setRepairOpen} onSubmit={updateStatus} />
    </div>
  );
}
