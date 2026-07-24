import { useQuery } from "@tanstack/react-query";
import type { QuotaSummaryRow } from "@admin/types/quotaSummary";

const API_BASE = process.env.NEXT_PUBLIC_MTS_API_BASE || "/api";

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
  });
}
