import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { normalizePlateKey } from "@admin/lib/plateCountries";

type FleetRow = {
  plateNumber?: string | null;
  plate_number?: string | null;
  plateCountry?: string | null;
  plate_country?: string | null;
};

/**
 * Returns a resolver `(plate) => ISO2 code | undefined` built from every fleet
 * vehicle that carries an explicit plate country. Surfaces that show plates
 * pulled from other tables (manifests, permits, checkpoints) use this so a
 * vehicle tagged as e.g. Thai in the company-vehicle form shows a Thai flag
 * wherever its plate appears. One shared, cached request across all callers.
 */
export function usePlateCountryLookup() {
  const { data } = useQuery({
    queryKey: ["plate-country-lookup"],
    queryFn: async (): Promise<Record<string, string>> => {
      const res = await fetch("/api/company-vehicles", {
        credentials: "include",
      });
      if (!res.ok) return {};
      const json = await res.json();
      const rows: FleetRow[] = Array.isArray(json) ? json : (json?.data ?? []);
      const map: Record<string, string> = {};
      for (const row of rows) {
        const code = String(row.plateCountry ?? row.plate_country ?? "")
          .trim()
          .toUpperCase();
        const key = normalizePlateKey(row.plateNumber ?? row.plate_number);
        if (code && key) map[key] = code;
      }
      return map;
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  return useMemo(() => {
    const map = data ?? {};
    return (plate: string | null | undefined): string | undefined =>
      map[normalizePlateKey(plate)];
  }, [data]);
}
