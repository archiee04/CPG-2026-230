import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  LogIn,
  MapPinned,
  Route as RouteIcon,
  Search,
  Wrench,
} from "lucide-react";
import { PotholeMap } from "@/components/portal/PotholeMap";
import { SeverityLegend } from "@/components/portal/badges";
import { RecordDetailDialog } from "@/components/portal/RecordDialogs";
import { Button } from "@/components/ui/button";
import { usePotholes } from "@/lib/pothole-store";
import { LAST_UPDATED, type Pothole } from "@/lib/patiala-data";

function StatTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  icon: typeof Activity;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded bg-primary-soft text-primary">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="num-tabular mt-3 text-3xl font-bold text-foreground">{value}</p>
    </div>
  );
}

const STEPS = [
  { icon: Camera, title: "Report", desc: "Share the location, photos and details of the problem." },
  { icon: Search, title: "Under review", desc: "Municipal Corporation Patiala verifies your report." },
  { icon: Wrench, title: "Repair scheduled", desc: "Work is assigned to a contractor or PWD crew." },
  { icon: ClipboardCheck, title: "Repaired & verified", desc: "Fix is inspected and your complaint is closed." },
];

export function CitizenHome() {
  const { potholes } = usePotholes();
  const [selected, setSelected] = useState<Pothole | null>(null);
  const [openDetail, setOpenDetail] = useState(false);

  const stats = {
    total: potholes.length,
    repaired: potholes.filter((p) => p.status === "Repaired" || p.status === "Verified").length,
    roads: new Set(potholes.map((p) => p.road)).size,
  };

  const open = (p: Pothole) => {
    setSelected(p);
    setOpenDetail(true);
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:p-8">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded border border-sev-low/30 bg-sev-low-bg px-2.5 py-1 text-xs font-semibold text-sev-low">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sev-low opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-sev-low" />
              </span>
              Live monitoring · Patiala, Punjab
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground lg:text-[28px]">
              Help us keep Patiala&rsquo;s roads safe
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              RoadWatch tracks potholes and road damage across the city using AI detection,
              vehicle sensors and reports from citizens like you. Report a problem in minutes and
              follow it through to repair.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button asChild size="lg">
                <Link to="/report">
                  <Camera className="mr-1.5 h-4 w-4" /> Report a road problem
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/grievances">
                  <ClipboardCheck className="mr-1.5 h-4 w-4" /> Track my complaint
                </Link>
              </Button>
            </div>
          </div>
          <p className="num-tabular text-xs text-muted-foreground lg:text-right">
            Data updated: {LAST_UPDATED}
          </p>
        </div>
      </section>

      <section className="mt-5 grid gap-3 sm:grid-cols-3">
        <StatTile label="Potholes tracked" value={stats.total} icon={Activity} />
        <StatTile label="Repaired or verified" value={stats.repaired} icon={CheckCircle2} />
        <StatTile label="Roads monitored" value={stats.roads} icon={RouteIcon} />
      </section>

      <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 p-3">
          <div className="flex items-center gap-2 px-1">
            <MapPinned className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Road condition map</h2>
          </div>
          <SeverityLegend />
        </div>
        <div className="h-[420px]">
          <PotholeMap potholes={potholes} selectedId={selected?.id ?? null} onSelect={open} />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-sm font-semibold">How your report gets resolved</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="relative rounded-lg border border-border bg-card p-4 shadow-card">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-soft text-primary">
                <s.icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-xs font-semibold text-muted-foreground">Step {i + 1}</p>
              <p className="text-sm font-semibold">{s.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-4 py-3 text-xs text-muted-foreground">
        <span>Municipal Corporation Patiala / PWD (B&amp;R) official? Detailed records, analytics and repair tools are available to authorised staff.</span>
        <Button asChild variant="ghost" size="sm">
          <Link to="/login">
            <LogIn className="mr-1.5 h-4 w-4" /> Log in as official
          </Link>
        </Button>
      </section>

      <RecordDetailDialog pothole={selected} open={openDetail} onOpenChange={setOpenDetail} />
    </div>
  );
}
