import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchAnalytics, type Analytics } from "./api";

const EMPTY: Analytics = {
  kpis: { total: 0, critical: 0, roads: 0, repaired: 0, complaints: 0 },
  severityDistribution: [],
  statusDistribution: [],
  monthlyTrend: [],
  repairTime: [],
  topRoads: [],
};

/** Aggregate analytics (KPIs, distributions, trends) computed by the backend. */
export function useAnalytics(): { data: Analytics; isLoading: boolean } {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const query = useQuery({
    queryKey: ["analytics"],
    queryFn: fetchAnalytics,
    enabled: mounted,
    staleTime: 15_000,
  });
  return { data: query.data ?? EMPTY, isLoading: query.isLoading };
}
