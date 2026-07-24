import { useQuery } from "@tanstack/react-query";


const API_BASE = import.meta.env.VITE_MTS_API_BASE || "/api";

export function useSalesDeclarations() {
  return useQuery({
    queryKey: ["/api/production/sales-declarations"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/production/sales-declarations`, { credentials: "include" });
      if (!res.ok) throw new Error("Network response was not ok");
      return res.json();
    },
  });
}
