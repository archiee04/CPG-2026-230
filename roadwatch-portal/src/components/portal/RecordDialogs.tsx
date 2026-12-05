import { useState } from "react";
import {
  Building2,
  Camera,
  Check,
  CircleDot,
  Clock,
  FileText,
  MapPin,
  Upload,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ScoreBar, SeverityBadge, StatusBadge } from "./badges";
import { formatDate, type Pothole, type RepairStatus } from "@/lib/patiala-data";
import { useRole } from "@/lib/role-context";
import detectionImg from "@/assets/pothole-detection.jpg";
import repairedImg from "@/assets/pothole-repaired.jpg";

export function ImageModal({
  pothole,
  open,
  onOpenChange,
}: {
  pothole: Pothole | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  if (!pothole) return null;
  const detSrc = pothole.detectionImage || detectionImg;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-mono text-base">{pothole.id}</DialogTitle>
          <DialogDescription>
            {pothole.road}, {pothole.area} · Detected {formatDate(pothole.detectedOn)}
          </DialogDescription>
        </DialogHeader>
        <img
          src={detSrc}
          alt={`Pothole ${pothole.id} on ${pothole.road}`}
          width={1024}
          height={768}
          loading="lazy"
          className="w-full rounded border border-border object-cover"
        />
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Field label="Latitude" value={pothole.lat.toFixed(5)} />
          <Field label="Longitude" value={pothole.lng.toFixed(5)} />
          <Field label="Severity score" value={`${pothole.score}/100`} />
          <Field label="Detection passes" value={String(pothole.passes)} />
        </dl>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="num-tabular text-sm font-semibold text-foreground">{value}</dd>
    </div>
  );
}

export function RepairEvidenceDialog({
  pothole,
  open,
  onOpenChange,
  onSubmit,
}: {
  pothole: Pothole | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (id: string, status: RepairStatus) => void;
}) {
  const [file, setFile] = useState<string | null>(null);
  if (!pothole) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload Repair Evidence</DialogTitle>
          <DialogDescription>
            {pothole.id} · {pothole.road} — evidence is attached to the existing record.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-xs">Repaired road image</Label>
            <label className="mt-1.5 flex cursor-pointer flex-col items-center gap-1.5 rounded border border-dashed border-border-strong bg-surface px-4 py-6 text-center hover:bg-accent">
              <Upload className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium">
                {file ?? "Click to upload after-repair photograph"}
              </span>
              <span className="text-[11px] text-muted-foreground">JPG or PNG · max 10 MB</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs" htmlFor="repair-date">
                Repair date
              </Label>
              <Input id="repair-date" type="date" defaultValue="2026-08-11" className="mt-1.5" />
            </div>
            <div>
              <Label className="text-xs" htmlFor="contractor">
                Contractor / Department
              </Label>
              <Input
                id="contractor"
                defaultValue="PWD (B&R) Patiala Division"
                className="mt-1.5"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs" htmlFor="remarks">
              Repair remarks
            </Label>
            <Textarea
              id="remarks"
              rows={3}
              placeholder="Material used, area patched, machinery deployed…"
              className="mt-1.5"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSubmit(pothole.id, "Repair Completed – Awaiting Verification");
              onOpenChange(false);
              toast.success(`Repair evidence recorded for ${pothole.id}`, {
                description: "Status set to Repair Completed – Awaiting Verification.",
              });
            }}
          >
            Submit evidence
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RecordDetailDialog({
  pothole,
  open,
  onOpenChange,
  onStatusChange,
}: {
  pothole: Pothole | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onStatusChange?: (id: string, status: RepairStatus) => void;
}) {
  const { isAdmin } = useRole();
  if (!pothole) return null;
  const repaired = ["Repaired", "Verified", "Repair Completed – Awaiting Verification"].includes(
    pothole.status,
  );
  const detSrc = pothole.detectionImage || detectionImg;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <DialogTitle className="flex items-center gap-2 font-mono text-base">
                {pothole.id}
                <SeverityBadge severity={pothole.severity} score={pothole.score} />
              </DialogTitle>
              <DialogDescription className="truncate">
                {pothole.road} · {pothole.area}, Patiala
              </DialogDescription>
            </div>
            <StatusBadge status={pothole.status} />
          </div>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-4">
            <div className="rounded border border-border bg-card p-4">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label="Latitude" value={pothole.lat.toFixed(5)} />
                <Field label="Longitude" value={pothole.lng.toFixed(5)} />
                <Field label="Severity score" value={`${pothole.score}/100`} />
                <Field label="Category" value={pothole.severity} />
                <Field label="Vehicle passes" value={`${pothole.passes} observations`} />
                <Field label="Detection source" value={pothole.source} />
                <Field label="Detected on" value={formatDate(pothole.detectedOn)} />
                <Field label="Last updated" value={formatDate(pothole.lastUpdated)} />
                <Field label="Repair date" value={pothole.repairDate ? formatDate(pothole.repairDate) : "Not repaired"} />
              </dl>
              <ScoreBar score={pothole.score} className="mt-4" />
            </div>

            <Tabs defaultValue="detection">
              <TabsList>
                <TabsTrigger value="detection">Detection image</TabsTrigger>
                <TabsTrigger value="repair">Repair image</TabsTrigger>
                <TabsTrigger value="compare">Before / After</TabsTrigger>
              </TabsList>
              <TabsContent value="detection">
                <img src={detSrc} alt={`Detection image for ${pothole.id}`} width={1024} height={768} loading="lazy" className="w-full rounded border border-border" />
              </TabsContent>
              <TabsContent value="repair">
                {repaired ? (
                  <img src={repairedImg} alt={`Repair evidence for ${pothole.id}`} width={1024} height={768} loading="lazy" className="w-full rounded border border-border" />
                ) : (
                  <p className="rounded border border-dashed border-border-strong bg-surface p-6 text-center text-sm text-muted-foreground">
                    No repair evidence uploaded yet.
                  </p>
                )}
              </TabsContent>
              <TabsContent value="compare">
                <div className="grid gap-3 sm:grid-cols-2">
                  <figure>
                    <img src={detSrc} alt="Before repair" width={1024} height={768} loading="lazy" className="w-full rounded border border-border" />
                    <figcaption className="mt-1 text-xs text-muted-foreground">
                      Before repair · {formatDate(pothole.detectedOn)}
                    </figcaption>
                  </figure>
                  <figure>
                    {repaired ? (
                      <img src={repairedImg} alt="After repair" width={1024} height={768} loading="lazy" className="w-full rounded border border-border" />
                    ) : (
                      <div className="grid h-full min-h-32 place-items-center rounded border border-dashed border-border-strong bg-surface text-xs text-muted-foreground">
                        Pending
                      </div>
                    )}
                    <figcaption className="mt-1 text-xs text-muted-foreground">
                      After repair {pothole.repairDate ? `· ${formatDate(pothole.repairDate)}` : ""}
                    </figcaption>
                  </figure>
                </div>
              </TabsContent>
            </Tabs>

            {pothole.remarks && (
              <div className="rounded border border-border bg-surface p-3 text-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <FileText className="h-3.5 w-3.5" /> Repair remarks
                </p>
                <p className="mt-1 text-muted-foreground">{pothole.remarks}</p>
                {pothole.contractor && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-foreground">
                    <Building2 className="h-3.5 w-3.5" /> {pothole.contractor}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded border border-border bg-card p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <Clock className="h-4 w-4 text-primary" /> Activity timeline
              </h3>
              <ol className="mt-3 space-y-0">
                {pothole.timeline.map((t, i) => (
                  <li key={t.label} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={
                          t.done
                            ? "grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground"
                            : "grid h-5 w-5 place-items-center rounded-full border border-border-strong bg-card text-muted-foreground"
                        }
                      >
                        {t.done ? <Check className="h-3 w-3" /> : <CircleDot className="h-3 w-3" />}
                      </span>
                      {i < pothole.timeline.length - 1 && (
                        <span className={t.done ? "w-px flex-1 bg-primary/40" : "w-px flex-1 bg-border"} />
                      )}
                    </div>
                    <div className="pb-4">
                      <p className={t.done ? "text-sm font-semibold" : "text-sm text-muted-foreground"}>
                        {t.label}
                      </p>
                      <p className="num-tabular text-[11px] text-muted-foreground">
                        {t.date === "—" ? "Pending" : formatDate(t.date)}
                        {t.note ? ` · ${t.note}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded border border-border bg-card p-4 text-sm">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <MapPin className="h-4 w-4 text-primary" /> Complaint history
              </h3>
              {pothole.source === "Citizen Complaint" ? (
                <p className="mt-2 text-muted-foreground">
                  1 citizen complaint linked (PTL-2026-00{pothole.id.slice(-3)}) filed on{" "}
                  {formatDate(pothole.detectedOn)}, merged into this record.
                </p>
              ) : (
                <p className="mt-2 text-muted-foreground">
                  No citizen complaints linked. Record originated from {pothole.source}.
                </p>
              )}
            </div>

            {isAdmin && (
              <div className="space-y-2">
                <Button
                  className="w-full"
                  onClick={() => {
                    onStatusChange?.(pothole.id, "Verified");
                    toast.success(`${pothole.id} marked Verified`, {
                      description: "Record closed and moved to historical data.",
                    });
                  }}
                >
                  <Check className="mr-2 h-4 w-4" /> Mark verified &amp; close
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    onStatusChange?.(pothole.id, "Repair Scheduled");
                    toast.success(`${pothole.id} status updated to Repair Scheduled`);
                  }}
                >
                  <Camera className="mr-2 h-4 w-4" /> Assign repair work
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
