import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { fetchComplaints, patchComplaint, postComplaint, type NewComplaint } from "./api";

export type ComplaintStatus = "Submitted" | "Under Review" | "In Progress" | "Resolved";

export interface Complaint {
  id: string;
  road: string;
  area: string;
  problem: string;
  severity: string;
  description: string;
  lat: number;
  lng: number;
  images: string[];
  reporter: string;
  submittedOn: string;
  status: ComplaintStatus;
  officerNote?: string | null | undefined;
  repairImages: string[];
  resolvedOn?: string | null | undefined;
  potholeId?: string | null;
}

/**
 * Complaints are now backed by the detection backend. addComplaint POSTs to the
 * API, which runs the Stage-9 GPS-proximity merge (attach to an existing record
 * or create a new one) and returns the complaint id. The hook shape is the same
 * as before except addComplaint is async (returns a Promise<string>).
 */
interface ComplaintCtx {
  complaints: Complaint[];
  addComplaint: (c: Omit<Complaint, "id" | "status" | "repairImages" | "submittedOn">) => Promise<string>;
  setStatus: (id: string, status: ComplaintStatus, note?: string) => void;
  addRepairImages: (id: string, images: string[]) => void;
  isLoading: boolean;
}

export function ComplaintProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useComplaints(): ComplaintCtx {
  const qc = useQueryClient();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const query = useQuery({
    queryKey: ["complaints"],
    queryFn: fetchComplaints,
    enabled: mounted,
    staleTime: 15_000,
  });

  const create = useMutation({
    mutationFn: (c: NewComplaint) => postComplaint(c),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["complaints"] });
      qc.invalidateQueries({ queryKey: ["potholes"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
    },
  });

  const status = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: ComplaintStatus; note?: string }) =>
      patchComplaint(id, { status, note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["complaints"] }),
  });

  return useMemo<ComplaintCtx>(
    () => ({
      complaints: query.data ?? [],
      isLoading: query.isLoading,
      addComplaint: async (c) => {
        const res = await create.mutateAsync({
          road: c.road,
          area: c.area,
          problem: c.problem,
          severity: c.severity,
          description: c.description,
          lat: c.lat,
          lng: c.lng,
          images: c.images ?? [],
          reporter: c.reporter,
        });
        return res.id;
      },
      setStatus: (id, s, note) => status.mutate({ id, status: s, note }),
      addRepairImages: () => {
        /* repair-image upload is handled via the pothole repair-evidence flow */
      },
    }),
    [query.data, query.isLoading, create, status],
  );
}
