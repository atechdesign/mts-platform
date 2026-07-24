import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { STAT_SOURCES } from "../data/statSources";
import type { FlowDefinition, NodeStat, StatSourceId } from "../types";

/**
 * Live pending-counts for a flow's badged nodes.
 *
 * One query per UNIQUE stat source in the flow (≤5), never per node — many
 * badges are derived client-side from the same rows. Query keys follow the
 * app convention (["/api/…"]) so the cache is shared with other pages.
 * A source that is loading or errored simply yields no badge.
 */
export function useFlowLiveStats(
  flow: FlowDefinition,
): Record<string, NodeStat | undefined> {
  const sourceIds = useMemo(
    () =>
      [...new Set(flow.nodes.flatMap((n) => (n.liveStat ? [n.liveStat.source] : [])))] as StatSourceId[],
    [flow],
  );

  const results = useQueries({
    queries: sourceIds.map((s) => ({
      queryKey: STAT_SOURCES[s].queryKey,
      queryFn: STAT_SOURCES[s].fetchRows,
      staleTime: 30_000,
      refetchInterval: 60_000,
      retry: 1,
    })),
  });

  // Stable-length dep (deps arrays must not change length between renders).
  const updatedAtKey = results.map((r) => r.dataUpdatedAt).join(",");

  return useMemo(() => {
    const bySource = new Map(sourceIds.map((s, i) => [s, results[i]]));
    const out: Record<string, NodeStat | undefined> = {};
    for (const n of flow.nodes) {
      if (!n.liveStat) continue;
      const q = bySource.get(n.liveStat.source);
      if (!q?.isSuccess || !Array.isArray(q.data)) continue;
      let count = 0;
      try {
        count = n.liveStat.count(q.data);
      } catch {
        continue; // a bad predicate must never take the diagram down
      }
      const { warnAt = 1, criticalAt = 10 } = n.liveStat.thresholds ?? {};
      out[n.id] = {
        count,
        severity:
          count >= criticalAt ? "critical" : count >= warnAt ? "warn" : "ok",
        label: n.liveStat.label,
      };
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow, sourceIds, updatedAtKey]);
}
