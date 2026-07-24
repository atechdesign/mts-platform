/**
 * useIncidentReports — DB-backed storage layer for the
 * "ແຈ້ງເບາະແສ ແລະ ເຫດສຸກເສີນ" module.
 *
 * Backed by /api/incident-reports (mts-api-v3). TanStack Query
 * is used for the list; mutations hit the API and invalidate the cache.
 *
 * Legacy localStorage key is wiped on first load (data loss accepted;
 * was demo-only data per ADR decision in migration plan A.3).
 */
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export type IncidentType =
  | "illegal_mining"
  | "illegal_machinery"
  | "field_accident"
  | "other";

export type IncidentUrgency = "normal" | "urgent" | "critical";

export type IncidentStatus = "pending" | "investigating" | "resolved";

export interface IncidentReport {
  id: string;
  createdAt: string;
  /** Display name of the user who filed the report. */
  reportedBy: string;
  reportedByEmail?: string;
  type: IncidentType;
  urgency: IncidentUrgency;
  status: IncidentStatus;
  /** Free-form description of the incident. */
  description: string;
  /** GPS coordinates captured via navigator.geolocation when granted. */
  location?: { lat: number; lng: number; accuracy?: number };
  /** Site address / locality string (also free-form). */
  locationLabel?: string;
  /** Optional links into existing master data so the incident can
   *  be cross-referenced from those modules. */
  companyId?: number | string;
  companyName?: string;
  projectId?: string;
  projectName?: string;
  /** Ministry id used for workspace filtering — Super Admin sees
   *  all; everyone else sees their own ministry's reports. */
  ministryId?: string;
  /** Up to 5 photo URLs returned from /api/upload. */
  photoUrls?: string[];
  /** Read-status per the admin viewing — mirrors the rest of the
   *  app's read-receipt convention so this list can wire into the
   *  notification badge counter. */
  readBy?: Record<string, string>; // email → ISO timestamp
}

const QK = ["/api/incident-reports"];

function rowToReport(r: any): IncidentReport {
  return {
    id: r.id,
    createdAt: r.createdAt,
    reportedBy: r.reportedBy,
    reportedByEmail: r.reportedByEmail ?? undefined,
    type: r.type,
    urgency: r.urgency,
    status: r.status,
    description: r.description ?? "",
    location: r.location ?? undefined,
    locationLabel: r.locationLabel ?? undefined,
    companyId: r.companyId ?? undefined,
    companyName: r.companyName ?? undefined,
    projectId: r.projectId ?? undefined,
    projectName: r.projectName ?? undefined,
    ministryId: r.ministryId ?? undefined,
    photoUrls: r.photoUrls ?? [],
    readBy: r.readBy ?? {},
  };
}

export async function readIncidentReports(): Promise<IncidentReport[]> {
  const res = await fetch("/api/incident-reports", { credentials: "include" });
  if (!res.ok) return [];
  const json = await res.json();
  return (json.data ?? []).map(rowToReport);
}

/**
 * Hook returning the live list and CRUD helpers. Re-renders when
 * TanStack Query refreshes the list (stale after 30 s).
 */
export function useIncidentReports(): {
  list: IncidentReport[];
  add: (
    input: Omit<IncidentReport, "id" | "createdAt" | "status" | "readBy">,
  ) => Promise<IncidentReport>;
  updateStatus: (id: string, status: IncidentStatus) => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeMany: (ids: ReadonlyArray<string>) => Promise<void>;
  markRead: (id: string, email: string) => Promise<void>;
  markManyRead: (ids: ReadonlyArray<string>, email: string) => Promise<void>;
  isUnreadFor: (id: string, email: string) => boolean;
} {
  const qc = useQueryClient();

  const { data: list = [] } = useQuery<IncidentReport[]>({
    queryKey: QK,
    queryFn: readIncidentReports,
    staleTime: 30_000,
  });

  const hit = (path: string, body?: unknown, method = "POST") =>
    fetch(path, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }).then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json();
    });

  const add = async (
    input: Omit<IncidentReport, "id" | "createdAt" | "status" | "readBy">,
  ): Promise<IncidentReport> => {
    const { data } = await hit("/api/incident-reports", input);
    qc.invalidateQueries({ queryKey: QK });
    return rowToReport(data);
  };

  const updateStatus = async (id: string, status: IncidentStatus) => {
    await hit(`/api/incident-reports/${id}`, { status }, "PATCH");
    qc.invalidateQueries({ queryKey: QK });
  };

  const remove = async (id: string) => {
    await fetch(`/api/incident-reports/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    qc.invalidateQueries({ queryKey: QK });
  };

  const removeMany = async (ids: ReadonlyArray<string>) => {
    await Promise.all(
      ids.map((id) =>
        fetch(`/api/incident-reports/${id}`, {
          method: "DELETE",
          credentials: "include",
        }),
      ),
    );
    qc.invalidateQueries({ queryKey: QK });
  };

  // Server reads email from JWT. _email is the legacy 2nd arg; ignored.
  const markRead = async (id: string, _email: string) => {
    await hit(`/api/incident-reports/${id}/read`, undefined, "PATCH");
    qc.invalidateQueries({ queryKey: QK });
  };

  const markManyRead = async (
    ids: ReadonlyArray<string>,
    _email: string,
  ) => {
    await Promise.all(
      ids.map((id) =>
        hit(`/api/incident-reports/${id}/read`, undefined, "PATCH"),
      ),
    );
    qc.invalidateQueries({ queryKey: QK });
  };

  const isUnreadFor = (id: string, email: string): boolean => {
    const r = list.find((x) => x.id === id);
    if (!r) return false;
    return !(r.readBy && r.readBy[email]);
  };

  return useMemo(
    () => ({
      list,
      add,
      updateStatus,
      remove,
      removeMany,
      markRead,
      markManyRead,
      isUnreadFor,
    }),
    [list],
  );
}

// Discard old localStorage demo data on first load (data loss accepted).
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("mts_incident_reports_v1"); // allowed: one-time legacy cleanup
  } catch {
    /* ignore */
  }
}
