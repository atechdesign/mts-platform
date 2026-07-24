import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { appendCompanyScopeToUrl } from "@admin/lib/companyScope";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";


const API_BASE = process.env.NEXT_PUBLIC_MTS_API_BASE || "/api";

export function useSalesDeclarations() {
  const myCompany = useMyCompany();
  const endpoint = useMemo(
    () =>
      appendCompanyScopeToUrl(
        `${API_BASE}/production/sales-declarations`,
        myCompany,
      ),
    [myCompany.companyId, myCompany.tin, myCompany.companyName],
  );

  return useQuery({
    queryKey: [
      "/api/production/sales-declarations",
      myCompany.companyId,
      myCompany.tin,
      myCompany.companyName,
    ],
    enabled: !myCompany.isLoading,
    queryFn: async () => {
      const res = await fetch(endpoint, {
        credentials: "include",
      });
      if (!res.ok) {
        return {
          data: {
            SALES_HISTORY: [],
            MONTHLY_CHART: [],
            MINERAL_PIE: [],
          },
        };
      }
      return res.json();
    },
  });
}
