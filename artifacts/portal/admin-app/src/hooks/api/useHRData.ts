import { useQuery } from "@tanstack/react-query";

import { HRDashboardData, ForeignWorkersDashboardData } from "../../types/hr";

const API_BASE = process.env.NEXT_PUBLIC_MTS_API_BASE || "/api";

export function useLaborManagementData() {
  return useQuery<{ data: HRDashboardData }>({
    queryKey: ["/api/hr/labor-management"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/hr/labor-management`, { credentials: "include" });
      if (!res.ok) throw new Error("Network response was not ok");
      return res.json();
    },
  });
}

export function useForeignWorkersData() {
  return useQuery<{ data: ForeignWorkersDashboardData }>({
    queryKey: ["/api/hr/foreign-workers"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/hr/foreign-workers`, { credentials: "include" });
      if (!res.ok) throw new Error("Network response was not ok");
      return res.json();
    },
  });
}
