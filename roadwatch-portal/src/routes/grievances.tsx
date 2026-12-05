import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  ImagePlus,
  MapPin,
  MessageSquare,
  Plus,
  Shield,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useRole } from "@/lib/role-context";
import {
  useComplaints,
  type Complaint,
  type ComplaintStatus,
} from "@/lib/complaint-store";
import { formatDate } from "@/lib/patiala-data";

export const Route = createFileRoute("/grievances")({
  head: () => ({
    meta: [
      { title: "Grievances & Complaint Tracking | RoadWatch" },
      {
        name: "description",
        content:
          "Track road complaints filed in Patiala. Citizens follow their grievance status; officials upload repair photos and mark complaints resolved.",
      },
      { property: "og:title", content: "Grievances — RoadWatch" },
      {
        property: "og:description",
        content:
          "Citizen road grievances for Patiala with repair evidence and resolution status maintained by municipal officials.",
      },
    ],
  }),
  component: GrievancesPage,
});

const STATUS_TONE: Record<ComplaintStatus, string> = {
  Submitted: "border-info/40 bg-info-bg text-info",
  "Under Review": "border-sev-medium/40 bg-sev-medium-bg text-sev-medium",
  "In Progress": "border-sev-high/40 bg-sev-high-bg text-sev-high",
  Resolved: "border-sev-low/40 bg-sev-low-bg text-sev-low",
};

const STATUS_FLOW: ComplaintStatus[] = ["Submitted", "Under Review", "In Progress", "Resolved"];

function StatusPill({ status }: { status: ComplaintStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold",
        STATUS_TONE[status],
      )}
    >
      {status}
    </span>
  );
}

function Track({ status }: { status: ComplaintStatus }) {
  const current = STATUS_FLOW.indexOf(status);
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1.5">
      {STATUS_FLOW.map((s, i) => (
        <li key={s} className="text-[10px]">
          <span
            className={cn(
              "block h-1.5 rounded-full",
              i <= current ? "bg-primary" : "bg-border",
            )}
          />
          <span
            className={cn(
              "mt-1 block",
              i <= current ? "font-semibold text-foreground" : "text-muted-foreground",
            )}
          >
            {s}
          </span>
        </li>
      ))}
    </ol>
  );
}

function GrievancesPage() {
  const { isAdmin } = useRole();
  const { complaints } = useComplaints();
  const [filter, setFilter] = useState<"all" | ComplaintStatus>("all");

  const list = useMemo(
    () => complaints.filter((c) => filter === "all" || c.status === filter),
    [complaints, filter],
  );

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 lg:px-6">
      <div className="grid gap-3 border-b border-border pb-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isAdmin ? "Citizen Grievance Redressal" : "My Grievances"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? "Review citizen road complaints, upload repair photographs and mark them resolved."
              : "Track the road problems you have reported to Municipal Corporation Patiala."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold">
              <Shield className="h-3.5 w-3.5 text-primary" /> Official actions enabled
            </span>
          )}
          <Button asChild size="sm">
            <Link to="/report">
              <Plus className="mr-1.5 h-4 w-4" /> New complaint
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {(["all", ...STATUS_FLOW] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={cn(
              "rounded border px-2.5 py-1.5 text-xs font-semibold",
              filter === s
                ? "border-primary bg-primary-soft text-primary"
                : "border-border bg-card text-muted-foreground hover:bg-accent",
            )}
          >
            {s === "all" ? "All" : s}
            <span className="num-tabular ml-1.5">
              {s === "all"
                ? complaints.length
                : complaints.filter((c) => c.status === s).length}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {list.map((c) => (
          <ComplaintCard key={c.id} complaint={c} isAdmin={isAdmin} />
        ))}
        {list.length === 0 && (
          <div className="rounded-lg border border-dashed border-border-strong bg-card p-10 text-center lg:col-span-2">
            <ClipboardList className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              No complaints in this category yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ComplaintCard({ complaint, isAdmin }: { complaint: Complaint; isAdmin: boolean }) {
  const { setStatus, addRepairImages } = useComplaints();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(complaint.officerNote ?? "");

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    addRepairImages(
      complaint.id,
      Array.from(files).map((f) => URL.createObjectURL(f)),
    );
    toast.success("Repair photograph uploaded", { description: complaint.id });
  };

  return (
    <article className="rounded-lg border border-border bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-semibold">{complaint.id}</p>
          <p className="mt-0.5 truncate text-sm font-semibold">{complaint.road}</p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" /> {complaint.area}
          </p>
        </div>
        <StatusPill status={complaint.status} />
      </div>

      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {complaint.description}
      </p>

      <div className="num-tabular mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>{complaint.problem}</span>
        <span>Severity: {complaint.severity}</span>
        <span>Filed {formatDate(complaint.submittedOn)}</span>
        {complaint.resolvedOn && <span>Resolved {formatDate(complaint.resolvedOn)}</span>}
      </div>

      <Track status={complaint.status} />

      {(complaint.images.length > 0 || complaint.repairImages.length > 0) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {complaint.images.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground">Citizen photos</p>
              <div className="mt-1.5 flex gap-1.5 overflow-x-auto">
                {complaint.images.map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt={`Citizen photo ${i + 1} for ${complaint.id}`}
                    className="h-16 w-20 shrink-0 rounded border border-border object-cover"
                  />
                ))}
              </div>
            </div>
          )}
          {complaint.repairImages.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-sev-low">Repair evidence</p>
              <div className="mt-1.5 flex gap-1.5 overflow-x-auto">
                {complaint.repairImages.map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt={`Repair evidence ${i + 1} for ${complaint.id}`}
                    className="h-16 w-20 shrink-0 rounded border border-sev-low/40 object-cover"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {complaint.officerNote && (
        <p className="mt-3 flex gap-1.5 rounded border border-border bg-surface p-2.5 text-xs text-muted-foreground">
          <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            <span className="font-semibold text-foreground">Official note: </span>
            {complaint.officerNote}
          </span>
        </p>
      )}

      {isAdmin ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <ImagePlus className="mr-1.5 h-4 w-4" /> Update &amp; upload photo
          </Button>
          {complaint.status !== "Resolved" && (
            <Button
              size="sm"
              onClick={() => {
                setStatus(complaint.id, "Resolved", note || undefined);
                toast.success("Complaint marked resolved", { description: complaint.id });
              }}
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" /> Mark resolved
            </Button>
          )}
        </div>
      ) : (
        <p className="mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
          Status updates and repair photographs are published by the municipal road cell.
        </p>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Update complaint {complaint.id}</DialogTitle>
            <DialogDescription>
              {complaint.road} · {complaint.area}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="text-xs">Status</Label>
              <Select
                value={complaint.status}
                onValueChange={(v) => setStatus(complaint.id, v as ComplaintStatus, note || undefined)}
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_FLOW.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Official note</Label>
              <Textarea
                rows={3}
                className="mt-1.5"
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Patch work completed by Ward 12 contractor"
              />
            </div>

            <div>
              <Label className="text-xs">Repair photographs</Label>
              <label className="mt-1.5 flex cursor-pointer flex-col items-center gap-1 rounded border border-dashed border-border-strong bg-surface px-4 py-6 text-center hover:bg-accent">
                <ImagePlus className="h-5 w-5 text-primary" />
                <span className="text-sm font-medium">Upload after-repair photos</span>
                <span className="text-xs text-muted-foreground">Click to browse · multiple allowed</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => upload(e.target.files)}
                />
              </label>
              {complaint.repairImages.length > 0 && (
                <div className="mt-2 flex gap-1.5 overflow-x-auto">
                  {complaint.repairImages.map((src, i) => (
                    <img
                      key={src}
                      src={src}
                      alt={`Uploaded repair evidence ${i + 1}`}
                      className="h-16 w-20 shrink-0 rounded border border-border object-cover"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  setStatus(complaint.id, "Resolved", note || undefined);
                  setOpen(false);
                  toast.success("Complaint marked resolved", { description: complaint.id });
                }}
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" /> Mark resolved
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setStatus(complaint.id, complaint.status, note || undefined);
                  setOpen(false);
                  toast.success("Complaint updated", { description: complaint.id });
                }}
              >
                Save note
              </Button>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                <X className="mr-1.5 h-4 w-4" /> Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}
