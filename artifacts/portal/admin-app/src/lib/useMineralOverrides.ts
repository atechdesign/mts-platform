import { useQuery } from "@tanstack/react-query";
import {
  apiToResourceMineral,
  type MineralWithStatus,
} from "@admin/hooks/useMineralRates";
import { RESOURCE_MINERALS, type ResourceMineral } from "@admin/lib/resourceFormula";

// Per-mineral fields the admin can edit from master-data and have the
// override applied across all consumers (calc form, letter, etc.).
// Surface kept identical so call sites in MasterDataPage and
// CreateResourceCalculationPage don't change.
export type MineralOverride = {
  value: string;
  rate?: number;
  baseUnit?: string;
  allowedUnits?: string[];
  unit?: string;
};

/** Mutating helper — formerly a sync localStorage upsert; now PATCHes the DB.
 *
 * Resolves the canonical `code` by fetching the live rates list once and
 * matching on `legacyCode` (when set) or `code.toLowerCase()` to the
 * supplied `value`. Only `rate` and `unit` are persisted to the DB;
 * `baseUnit` / `allowedUnits` are frontend-only concepts.
 *
 * Returns `Promise<void>` — callers that don't await are fine (fire-and-forget).
 */
export async function upsertMineralOverride(next: MineralOverride): Promise<void> {
  const ratesRes = await fetch("/assets/api/mineral-calculation/rates", {
    credentials: "include",
  });
  if (!ratesRes.ok) {
    console.warn("[useMineralOverrides] could not load rates list — skip PATCH");
    return;
  }
  const ratesJson = await ratesRes.json();
  const rows: Array<{ code: string; legacyCode?: string }> = ratesJson.data ?? [];
  const row = rows.find(
    (r) => r.legacyCode === next.value || r.code.toLowerCase() === next.value,
  );
  if (!row) {
    console.warn(`[useMineralOverrides] mineral not found for value="${next.value}" — skip PATCH`);
    return;
  }

  const body: Record<string, unknown> = {};
  if (next.rate !== undefined) body.rate = next.rate;
  if (next.unit !== undefined) body.quantityUnit = next.unit;
  // baseUnit / allowedUnits are frontend-only; not persisted.
  if (Object.keys(body).length === 0) return;

  const res = await fetch(
    `/api/mineral-calculation/rates/${encodeURIComponent(row.code)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    console.warn(
      `[useMineralOverrides] PATCH ${row.code} failed: ${res.status}`,
    );
  }
}

/** Hook returning RESOURCE_MINERALS merged with live API rates.
 *
 * Falls back to the static RESOURCE_MINERALS list while the query is
 * loading or when the API is unavailable.
 */
export function useMineralRecords(): ResourceMineral[] {
  const { data } = useQuery<MineralWithStatus[]>({
    queryKey: ["/assets/api/mineral-calculation/rates", { includeInactive: true }],
    queryFn: async () => {
      const res = await fetch(
        "/assets/api/mineral-calculation/rates?includeInactive=true",
        { credentials: "include" },
      );
      if (!res.ok) return [];
      const json = await res.json();
      return (json.data ?? []).map(apiToResourceMineral);
    },
    staleTime: 60_000,
  });

  if (!data || data.length === 0) return RESOURCE_MINERALS;
  const byValue = new Map(data.map((m) => [m.value, m]));
  return RESOURCE_MINERALS.map((base) => {
    const live = byValue.get(base.value);
    if (!live) return base;
    return { ...base, rate: live.rate, unit: live.unit };
  });
}

/** Non-hook reader kept for compatibility with non-React call sites.
 *
 * Returns the static RESOURCE_MINERALS entry only — live rate overrides
 * are not available outside of React's render cycle. Callers that need
 * live data should migrate to `useMineralRecords`.
 */
export function getMineralRecord(value: string): ResourceMineral | undefined {
  return RESOURCE_MINERALS.find((m) => m.value === value);
}

// One-time cleanup of the legacy localStorage key.  No-op after first run.
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("mts_master_minerals"); // allowed: one-time legacy cleanup
  } catch {
    // ignore — SSR or private browsing
  }
}
