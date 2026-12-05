import { ClientOnly } from "@tanstack/react-router";
import { Suspense, lazy } from "react";
import type { Pothole } from "@/lib/patiala-data";

const MapView = lazy(() => import("./MapView"));

function MapSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-surface text-xs text-muted-foreground">
      Loading Patiala base map…
    </div>
  );
}

export function PotholeMap(props: {
  potholes: Pothole[];
  selectedId?: string | null;
  onSelect?: (p: Pothole) => void;
}) {
  return (
    <ClientOnly fallback={<MapSkeleton />}>
      <Suspense fallback={<MapSkeleton />}>
        <MapView {...props} />
      </Suspense>
    </ClientOnly>
  );
}
