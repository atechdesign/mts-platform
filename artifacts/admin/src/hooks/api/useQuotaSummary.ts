import { useQuery } from "@tanstack/react-query";
import type { QuotaSummaryRow } from "@/types/quotaSummary";

const API_BASE = import.meta.env.VITE_MTS_API_BASE || "/api";

export function useQuotaSummary() {
  return useQuery<QuotaSummaryRow[]>({
    queryKey: ["/api/quota-summary"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/quota-summary`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load quota summary");
      const json = await res.json();
      return json.data || [];
    },
    // Always refetch on mount — the summary aggregates calcs, permits,
    // manifests, declarations, and quota plans. Any of those mutating on
    // other pages should be reflected next time the user lands here.
    staleTime: 0,
    refetchOnMount: "always",
  });
}
