import { cn } from "@/lib/utils";
import type { RepairStatus, Severity } from "@/lib/patiala-data";

const sevClass: Record<Severity, string> = {
  Low: "bg-sev-low-bg text-sev-low border-sev-low/25",
  Medium: "bg-sev-medium-bg text-sev-medium border-sev-medium/25",
  High: "bg-sev-high-bg text-sev-high border-sev-high/25",
  Critical: "bg-sev-critical-bg text-sev-critical border-sev-critical/30",
};

const sevDot: Record<Severity, string> = {
  Low: "bg-sev-low",
  Medium: "bg-sev-medium",
  High: "bg-sev-high",
  Critical: "bg-sev-critical",
};

export function SeverityBadge({
  severity,
  score,
  className,
}: {
  severity: Severity;
  score?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        sevClass[severity],
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", sevDot[severity])} />
      {severity}
      {score !== undefined && <span className="num-tabular opacity-70">{score}</span>}
    </span>
  );
}

const statusClass: Record<RepairStatus, string> = {
  Detected: "bg-muted text-muted-foreground border-border-strong",
  "Under Review": "bg-info-bg text-info border-info/25",
  "Repair Scheduled": "bg-sev-medium-bg text-sev-medium border-sev-medium/25",
  "Repair Completed – Awaiting Verification":
    "bg-primary-soft text-primary border-primary/25",
  Repaired: "bg-sev-low-bg text-sev-low border-sev-low/25",
  Verified: "bg-sev-low-bg text-sev-low border-sev-low/40",
};

export function StatusBadge({
  status,
  className,
}: {
  status: RepairStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        statusClass[status],
        className,
      )}
    >
      {status.replace(" – Awaiting Verification", " · Awaiting Verif.")}
    </span>
  );
}

export function ScoreBar({ score, className }: { score: number; className?: string }) {
  const tone =
    score <= 30
      ? "bg-sev-low"
      : score <= 60
        ? "bg-sev-medium"
        : score <= 80
          ? "bg-sev-high"
          : "bg-sev-critical";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full", tone)} style={{ width: `${score}%` }} />
    </div>
  );
}

export function SeverityLegend({ className }: { className?: string }) {
  const items: { s: Severity; range: string }[] = [
    { s: "Low", range: "0–30" },
    { s: "Medium", range: "31–60" },
    { s: "High", range: "61–80" },
    { s: "Critical", range: "81–100" },
  ];
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5", className)}>
      {items.map((i) => (
        <span key={i.s} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn("h-2.5 w-2.5 rounded-full", sevDot[i.s])} />
          <span className="font-medium text-foreground">{i.s}</span>
          <span className="num-tabular">{i.range}</span>
        </span>
      ))}
    </div>
  );
}
