import { useQuery } from "@tanstack/react-query";
import type { MineralIconRecord } from "@admin/lib/mineralIcons";

function unwrapRows(payload: unknown): MineralIconRecord[] {
  if (Array.isArray(payload)) return payload as MineralIconRecord[];
  if (payload && typeof payload === "object") {
    const row = payload as { data?: unknown; items?: unknown; rows?: unknown };
    if (Array.isArray(row.data)) return row.data as MineralIconRecord[];
    if (Array.isArray(row.items)) return row.items as MineralIconRecord[];
    if (Array.isArray(row.rows)) return row.rows as MineralIconRecord[];
  }
  return [];
}

export function useMineralIconRecords() {
  return useQuery<MineralIconRecord[]>({
    queryKey: ["/api/master-data/mineral-types", "icons"],
    queryFn: async () => {
      const res = await fetch("/api/master-data/mineral-types?activeOnly=1", {
        credentials: "include",
      });
      if (!res.ok) return [];
      return unwrapRows(await res.json());
    },
    staleTime: 5 * 60_000,
  });
}
