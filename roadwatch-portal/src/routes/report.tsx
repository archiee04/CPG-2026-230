import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Check,
  CircleDot,
  Crosshair,
  FileCheck2,
  ImagePlus,
  Info,
  MapPin,
  Send,
  X,
} from "lucide-react";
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
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PATIALA_CENTER } from "@/lib/patiala-data";
import { useComplaints } from "@/lib/complaint-store";

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Report a Road Problem in Patiala | RoadWatch" },
      {
        name: "description",
        content:
          "Citizens of Patiala can report potholes, road cracking, waterlogging or damaged roads with photos and location, and track the complaint status.",
      },
      { property: "og:title", content: "Report a Road Problem — RoadWatch" },
      {
        property: "og:description",
        content:
          "Help us identify potholes and damaged roads in Patiala. Submit a geo-tagged complaint and track its redressal.",
      },
    ],
  }),
  component: ReportPage,
});

const STEPS = [
  "Submitted",
  "Under Review",
  "Inspection",
  "Repair Scheduled",
  "Repaired",
  "Verified",
];

const SEVERITIES = [
  { value: "Low", tone: "border-sev-low/40 bg-sev-low-bg text-sev-low" },
  { value: "Medium", tone: "border-sev-medium/40 bg-sev-medium-bg text-sev-medium" },
  { value: "High", tone: "border-sev-high/40 bg-sev-high-bg text-sev-high" },
  { value: "Emergency/Critical", tone: "border-sev-critical/40 bg-sev-critical-bg text-sev-critical" },
];

function ProgressTracker({ current }: { current: number }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-6">
      {STEPS.map((s, i) => (
        <li key={s} className="relative">
          <div className="flex items-center gap-2 sm:flex-col sm:items-start">
            <span
              className={cn(
                "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                i <= current
                  ? "bg-primary text-primary-foreground"
                  : "border border-border-strong bg-card text-muted-foreground",
              )}
            >
              {i < current ? <Check className="h-3.5 w-3.5" /> : i === current ? <CircleDot className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                "text-xs",
                i <= current ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {s}
            </span>
          </div>
          <span
            className={cn(
              "absolute top-3 left-8 hidden h-px w-[calc(100%-2rem)] sm:block",
              i < current ? "bg-primary/50" : "bg-border",
              i === STEPS.length - 1 && "hidden sm:hidden",
            )}
          />
        </li>
      ))}
    </ol>
  );
}

function ReportPage() {
  const [images, setImages] = useState<string[]>([]);
  const [severity, setSeverity] = useState("Medium");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [location, setLocation] = useState("");
  const [road, setRoad] = useState("");
  const [problem, setProblem] = useState("Pothole");
  const [description, setDescription] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [complaintId, setComplaintId] = useState("");
  const { addComplaint } = useComplaints();

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    setImages((prev) => [...prev, ...Array.from(files).map((f) => URL.createObjectURL(f))]);
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 lg:px-6">
        <div className="rounded-lg border border-border bg-card p-6 shadow-card">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-sev-low-bg text-sev-low">
            <FileCheck2 className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold">Complaint Submitted Successfully</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your report has been forwarded to the Municipal Corporation Patiala road cell.
          </p>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded border border-border bg-surface p-3">
              <dt className="text-xs text-muted-foreground">Complaint ID</dt>
              <dd className="font-mono text-lg font-bold">{complaintId}</dd>
            </div>
            <div className="rounded border border-border bg-surface p-3">
              <dt className="text-xs text-muted-foreground">Submitted location</dt>
              <dd className="text-sm font-semibold">
                {location || "Rajpura Road, Patiala"}
                <span className="num-tabular block text-xs font-normal text-muted-foreground">
                  {(coords ?? { lat: PATIALA_CENTER[0], lng: PATIALA_CENTER[1] }).lat.toFixed(5)},{" "}
                  {(coords ?? { lat: PATIALA_CENTER[0], lng: PATIALA_CENTER[1] }).lng.toFixed(5)}
                </span>
              </dd>
            </div>
            <div className="rounded border border-border bg-surface p-3">
              <dt className="text-xs text-muted-foreground">Current status</dt>
              <dd className="text-sm font-semibold">Submitted · awaiting review</dd>
            </div>
            <div className="rounded border border-border bg-surface p-3">
              <dt className="text-xs text-muted-foreground">Expected next step</dt>
              <dd className="text-sm font-semibold">
                Field inspection within 5 working days
              </dd>
            </div>
          </dl>

          <div className="mt-6 rounded border border-border p-4">
            <h2 className="text-sm font-semibold">Complaint status</h2>
            <div className="mt-4">
              <ProgressTracker current={0} />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/grievances">Track Complaint</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setSubmitted(false);
                setImages([]);
                setDescription("");
                setRoad("");
                setLocation("");
              }}
            >
              Report another problem
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 lg:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Report a Road Problem</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Help us identify potholes and damaged roads in Patiala.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form
          className="space-y-5 rounded-lg border border-border bg-card p-5 shadow-card"
          onSubmit={async (e) => {
            e.preventDefault();
            const point = coords ?? { lat: PATIALA_CENTER[0], lng: PATIALA_CENTER[1] };
            try {
              const id = await addComplaint({
                road: road || "Unnamed road",
                area: location || "Patiala",
                problem,
                severity,
                description,
                lat: point.lat,
                lng: point.lng,
                images,
                reporter: [name, contact].filter(Boolean).join(" · ") || "Anonymous citizen",
              });
              setComplaintId(id);
              setSubmitted(true);
              toast.success("Complaint registered", { description: id });
            } catch (err) {
              toast.error("Could not submit complaint", {
                description: "The detection service is unreachable. Please try again.",
              });
            }
          }}
        >
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">1 · Location</legend>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Search location (e.g. near Leela Bhawan Chowk)"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const jitter = () => (Math.random() - 0.5) * 0.03;
                  setCoords({
                    lat: Number((PATIALA_CENTER[0] + jitter()).toFixed(5)),
                    lng: Number((PATIALA_CENTER[1] + jitter()).toFixed(5)),
                  });
                  toast.success("Location captured", { description: "GPS coordinates auto-filled." });
                }}
              >
                <Crosshair className="mr-1.5 h-4 w-4" /> Use my current location
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs">Latitude</Label>
                <Input readOnly className="mt-1.5 num-tabular bg-surface" value={coords?.lat ?? ""} placeholder="Auto-filled" />
              </div>
              <div>
                <Label className="text-xs">Longitude</Label>
                <Input readOnly className="mt-1.5 num-tabular bg-surface" value={coords?.lng ?? ""} placeholder="Auto-filled" />
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3 border-t border-border pt-4">
            <legend className="text-sm font-semibold">2 · Road / Area</legend>
            <Input
              required
              value={road}
              onChange={(e) => setRoad(e.target.value)}
              placeholder="Road or area name (e.g. Tripuri Main Road)"
            />
          </fieldset>

          <fieldset className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
            <legend className="text-sm font-semibold">3 · Problem details</legend>
            <div>
              <Label className="text-xs">Problem type</Label>
              <Select value={problem} onValueChange={setProblem}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Pothole", "Road Cracking", "Waterlogging", "Damaged Road", "Other"].map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Severity perceived</Label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {SEVERITIES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSeverity(s.value)}
                    className={cn(
                      "rounded border px-2.5 py-1.5 text-xs font-semibold",
                      severity === s.value
                        ? s.tone
                        : "border-border bg-card text-muted-foreground hover:bg-accent",
                    )}
                  >
                    {s.value}
                  </button>
                ))}
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-2 border-t border-border pt-4">
            <legend className="text-sm font-semibold">4 · Description</legend>
            <Textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the road problem..."
              maxLength={1000}
            />
          </fieldset>

          <fieldset className="space-y-3 border-t border-border pt-4">
            <legend className="text-sm font-semibold">5 · Upload images</legend>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded border border-dashed border-border-strong bg-surface px-4 py-8 text-center hover:bg-accent"
            >
              <ImagePlus className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium">Drag &amp; drop photographs here</span>
              <span className="text-xs text-muted-foreground">or click to browse · multiple images allowed</span>
              <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => addFiles(e.target.files)} />
            </label>
            {images.length > 0 && (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {images.map((src, i) => (
                  <li key={src} className="relative">
                    <img src={src} alt={`Upload preview ${i + 1}`} className="h-20 w-full rounded border border-border object-cover" />
                    <button
                      type="button"
                      aria-label="Remove image"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 rounded bg-card/90 p-0.5 text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>

          <fieldset className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
            <legend className="text-sm font-semibold">6 · Contact information (optional)</legend>
            <div>
              <Label className="text-xs">Name</Label>
              <Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={100} />
            </div>
            <div>
              <Label className="text-xs">Phone or email</Label>
              <Input className="mt-1.5" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="For status updates" maxLength={120} />
            </div>
          </fieldset>

          <Button type="submit" size="lg" className="w-full sm:w-auto">
            <Send className="mr-2 h-4 w-4" /> Submit Complaint
          </Button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-4 shadow-card">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <Info className="h-4 w-4 text-primary" /> How your report is used
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Citizen complaints are merged with AI vehicle detections and IMU vibration data. If the
              same defect has already been observed by survey vehicles, your report is attached to
              that record and increases its detection-pass count instead of creating a duplicate.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-card">
            <h2 className="text-sm font-semibold">Complaint journey</h2>
            <ol className="mt-3 space-y-2 text-xs">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-2 text-muted-foreground">
                  <span className="grid h-5 w-5 place-items-center rounded-full border border-border-strong bg-surface text-[10px] font-semibold">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-card">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <MapPin className="h-4 w-4 text-primary" /> Jurisdiction
            </h2>
            <p className="mt-2 text-xs text-muted-foreground">
              This prototype accepts complaints inside Patiala municipal limits and the Patiala–Rajpura,
              Patiala–Sirhind and Patiala–Devigarh corridors.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
