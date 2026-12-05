import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { fetchPotholes, patchPotholeStatus } from "./api";
import type { Pothole, RepairStatus } from "./patiala-data";

/**
 * Pothole data now comes from the detection backend instead of in-memory mock
 * data. The hook shape ({ potholes, updateStatus }) is unchanged, so every
 * consumer keeps working; only the data source moved from a static array to a
 * live API query. Fetching is client-only (after mount) to avoid SSR fetches.
 */
interface StoreCtx {
  potholes: Pothole[];
  updateStatus: (id: string, status: RepairStatus) => void;
  isLoading: boolean;
  error: unknown;
}

// Kept as a Provider for API compatibility with __root.tsx; it holds no state
// now (TanStack Query owns the cache), so it simply renders its children.
export function PotholeProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function usePotholes(): StoreCtx {
  const qc = useQueryClient();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const query = useQuery({
    queryKey: ["potholes"],
    queryFn: fetchPotholes,
    enabled: mounted,
    staleTime: 15_000,
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: RepairStatus }) =>
      patchPotholeStatus(id, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["potholes"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
    },
  });

  return useMemo(
    () => ({
      potholes: query.data ?? [],
      updateStatus: (id, status) => mutation.mutate({ id, status }),
      isLoading: query.isLoading,
      error: query.error,
    }),
    [query.data, query.isLoading, query.error, mutation],
  );
}
