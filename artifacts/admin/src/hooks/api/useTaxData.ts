import { useQuery } from "@tanstack/react-query";


const API_BASE = import.meta.env.VITE_MTS_API_BASE || "/api";

export function useTaxData() {
  return useQuery({
    queryKey: ["/api/tax/overview"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/tax/overview`, { credentials: "include" });
      if (!res.ok) throw new Error("Network response was not ok");
      return res.json();
    },
  });
}
