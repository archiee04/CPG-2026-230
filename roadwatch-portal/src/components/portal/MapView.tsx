import { useEffect, useMemo, useState } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap, useMapEvents } from "react-leaflet";
import { PATIALA_CENTER, SEVERITY_HEX, formatDate, type Pothole } from "@/lib/patiala-data";
import potholeImg from "@/assets/pothole-detection.jpg";

function markerIcon(p: Pothole, selected: boolean) {
  const color = SEVERITY_HEX[p.severity];
  const size = selected ? 34 : 22;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${
      selected ? 4 : 2
    }px solid #fff;box-shadow:0 0 0 ${selected ? 4 : 1}px ${color}55, 0 1px 3px rgba(0,0,0,.35)"></span>`,
  });
}

function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) });
  return null;
}

function FlyTo({ target }: { target: Pothole | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lng], 16, { duration: 0.6 });
  }, [target, map]);
  return null;
}

function LocateButton() {
  const map = useMap();
  return (
    <button
      type="button"
      onClick={() => map.flyTo(PATIALA_CENTER, 13, { duration: 0.6 })}
      className="absolute top-3 right-3 z-[500] rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium shadow-card hover:bg-accent"
    >
      Recentre Patiala
    </button>
  );
}

interface Cluster {
  key: string;
  lat: number;
  lng: number;
  items: Pothole[];
}

function cluster(points: Pothole[], precision: number): Cluster[] {
  const map = new Map<string, Cluster>();
  for (const p of points) {
    const key = `${p.lat.toFixed(precision)}:${p.lng.toFixed(precision)}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(p);
      existing.lat = existing.items.reduce((s, i) => s + i.lat, 0) / existing.items.length;
      existing.lng = existing.items.reduce((s, i) => s + i.lng, 0) / existing.items.length;
    } else {
      map.set(key, { key, lat: p.lat, lng: p.lng, items: [p] });
    }
  }
  return [...map.values()];
}

export default function MapView({
  potholes,
  selectedId,
  onSelect,
  height = "100%",
}: {
  potholes: Pothole[];
  selectedId?: string | null;
  onSelect?: (p: Pothole) => void;
  height?: string;
}) {
  const [zoom, setZoom] = useState(13);
  const selected = potholes.find((p) => p.id === selectedId);

  const { clusters, singles } = useMemo(() => {
    if (zoom >= 14) return { clusters: [] as Cluster[], singles: potholes };
    const groups = cluster(potholes, zoom >= 13 ? 2 : 1);
    return {
      clusters: groups.filter((g) => g.items.length > 1),
      singles: groups.filter((g) => g.items.length === 1).flatMap((g) => g.items),
    };
  }, [potholes, zoom]);

  return (
    <div className="relative h-full w-full" style={{ height }}>
      <MapContainer
        center={PATIALA_CENTER}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full"
        zoomControl
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          subdomains={["a", "b", "c"]}
          maxZoom={19}
        />
        <ZoomWatcher onZoom={setZoom} />
        <FlyTo target={selected} />
        <LocateButton />

        {clusters.map((c) => {
          const worst = Math.max(...c.items.map((i) => i.score));
          const color =
            worst > 80 ? SEVERITY_HEX.Critical : worst > 60 ? SEVERITY_HEX.High : worst > 30 ? SEVERITY_HEX.Medium : SEVERITY_HEX.Low;
          return (
            <CircleMarker
              key={c.key}
              center={[c.lat, c.lng]}
              radius={13 + Math.min(12, c.items.length)}
              pathOptions={{ color: "#fff", weight: 2, fillColor: color, fillOpacity: 0.85 }}
            >
              <Popup>
                <div className="p-3 text-xs">
                  <p className="font-semibold">{c.items.length} potholes in this zone</p>
                  <p className="mt-1 text-muted-foreground">
                    Highest severity score {worst}/100. Zoom in to inspect individual records.
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {singles.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={markerIcon(p, p.id === selectedId)}
            eventHandlers={{ click: () => onSelect?.(p) }}
          >
            <Popup>
              <div className="w-[244px]">
                <img
                  src={potholeImg}
                  alt={`Detected pothole on ${p.road}`}
                  loading="lazy"
                  className="h-24 w-full rounded-t-[5px] object-cover"
                />
                <div className="space-y-1.5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground">{p.id}</span>
                    <span
                      className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-white"
                      style={{ background: SEVERITY_HEX[p.severity] }}
                    >
                      {p.severity} · {p.score}
                    </span>
                  </div>
                  <p className="text-[13px] font-semibold text-foreground">{p.road}</p>
                  <p className="num-tabular text-[11px] text-muted-foreground">
                    {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Detected {formatDate(p.detectedOn)} · {p.passes} passes
                  </p>
                  <p className="text-[11px] font-medium text-foreground">Status: {p.status}</p>
                  <button
                    type="button"
                    onClick={() => onSelect?.(p)}
                    className="mt-1 w-full rounded bg-primary px-2 py-1.5 text-[11px] font-semibold text-primary-foreground"
                  >
                    View Details
                  </button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
