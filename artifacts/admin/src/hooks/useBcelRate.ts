import { useQuery } from "@tanstack/react-query";

interface BcelRate {
  success: boolean;
  buy: number;
  sell: number;
  source: string;
  cached: boolean;
  fetchedAt: string;
}

/**
 * Hook to share the cached BCEL exchange rate across the application.
 * Matches BcelRateWidget fetching logic to prevent redundant network requests.
 * Uses the Sell rate by default for conversions, with a fallback of 21,000 LAK.
 */
export function useBcelRate() {
  const { data } = useQuery<BcelRate>({
    queryKey: ["bcel-rate"],
    queryFn: async () => {
      const res = await fetch("/api/bcel/exchange-rate", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch BCEL rate");
      return res.json();
    },
    refetchInterval: 15 * 60 * 1000,
    staleTime: 14 * 60 * 1000,
    retry: 2,
  });

  return data?.sell ?? 21000;
}
