// Transport layer for live node badges. One entry per reusable endpoint —
// nodes share a source via LiveStatDef.source, so a flow makes at most one
// request per source regardless of how many nodes it feeds.
// Response-shape quirks (flat array vs .data wrapper vs count object) are
// normalized HERE so flow data files never deal with them.

import type { StatSourceId } from "../types";

const API_BASE = import.meta.env.VITE_MTS_API_BASE || "/api";

type Rows = Record<string, unknown>[];

async function fetchJson(path: string): Promise<unknown> {
  const res = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

function asRows(json: unknown): Rows {
  if (Array.isArray(json)) return json as Rows;
  if (json && typeof json === "object") {
    const data = (json as Record<string, unknown>).data;
    if (Array.isArray(data)) return data as Rows;
  }
  return [];
}

export const STAT_SOURCES: Record<
  StatSourceId,
  { queryKey: [string]; fetchRows: () => Promise<Rows> }
> = {
  calculations: {
    queryKey: ["/api/calculations"],
    fetchRows: async () => asRows(await fetchJson("/calculations")),
  },
  permits: {
    queryKey: ["/api/permits"],
    fetchRows: async () => asRows(await fetchJson("/permits")),
  },
  quotaInbox: {
    queryKey: ["/api/quota-requests/inbox"],
    fetchRows: async () => asRows(await fetchJson("/quota-requests/inbox")),
  },
  // Purpose-built count endpoint — normalized into a single pseudo-row so
  // LiveStatDef.count keeps its uniform (rows) => number signature:
  // count: (rows) => Number(rows[0]?.count ?? 0)
  regisPendingCount: {
    queryKey: ["/api/admin/regis-requests/pending-count"],
    fetchRows: async () => {
      const json = await fetchJson("/admin/regis-requests/pending-count");
      const obj = (json ?? {}) as Record<string, unknown>;
      const inner = (obj.data ?? obj) as Record<string, unknown>;
      return [{ count: Number(inner.count ?? 0) }];
    },
  },
  paymentCerts: {
    queryKey: ["/api/e-permit/payment-certificates"],
    fetchRows: async () => asRows(await fetchJson("/e-permit/payment-certificates")),
  },
};
