import { useState, useEffect, useCallback } from "react";

export interface MasterCompany {
  tin: string;
  co_nm: string;
  hp_no: string;
  nat_tp: string;
  road_nm: string;
  taxr_fam_nm: string;
  taxr_gv_nm: string;
  busn_opr_stat_tp: string;
  business_type: string;
  years: number[];
  total_paid: number;
  filing_count: number;
  category_summary: Array<{
    code: string;
    name: string;
    total: number;
    count: number;
  }>;
}

export interface MasterSummary {
  total_paid: number;
  unique_companies: number;
  filing_count: number;
  customs_count: number;
  by_category: Array<{
    code: string;
    name: string;
    total: number;
    count: number;
  }>;
  top_companies: Array<{
    tin: string;
    co_nm: string;
    total_paid: number;
    filing_count: number;
  }>;
}

interface UseMasterDataOptions {
  year?: string;
  search?: string;
  tin?: string;
  enabled?: boolean;
}

interface UseMasterDataReturn {
  companies: MasterCompany[];
  summary: MasterSummary | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const DEFAULT_SUMMARY: MasterSummary = {
  total_paid: 0,
  unique_companies: 0,
  filing_count: 0,
  customs_count: 0,
  by_category: [],
  top_companies: [],
};

export function useMasterData(
  opts: UseMasterDataOptions = {},
): UseMasterDataReturn {
  const { year, search, tin, enabled = true } = opts;

  const [companies, setCompanies] = useState<MasterCompany[]>([]);
  const [summary, setSummary] = useState<MasterSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    const companiesQ = new URLSearchParams();
    if (year) companiesQ.set("year", year);
    if (search) companiesQ.set("search", search);
    if (tin) companiesQ.set("tin", tin);

    const summaryQ = new URLSearchParams();
    if (year) summaryQ.set("year", year);

    Promise.all([
      fetch(`/api/master-data/companies?${companiesQ}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`/api/master-data/summary?${summaryQ}`, { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([companiesResp, summaryResp]) => {
        if (cancelled) return;
        const companiesData = Array.isArray(companiesResp)
          ? companiesResp
          : (companiesResp?.data ?? []);
        setCompanies(Array.isArray(companiesData) ? companiesData : []);
        const raw = summaryResp?.data ?? summaryResp ?? {};
        setSummary({
          total_paid: raw.total_paid ?? 0,
          unique_companies: raw.unique_companies ?? raw.total_companies ?? 0,
          filing_count: raw.filing_count ?? raw.total_filings ?? 0,
          customs_count: raw.customs_count ?? raw.total_customs ?? 0,
          by_category: raw.by_category ?? [],
          top_companies: raw.top_companies ?? [],
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Failed to load master data");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [year, search, tin, enabled, tick]);

  return { companies, summary, loading, error, refresh };
}

export function useMasterCompany(tinValue: string | undefined): {
  company: MasterCompany | null;
  loading: boolean;
} {
  const { companies, loading } = useMasterData({
    tin: tinValue,
    enabled: !!tinValue,
  });
  return { company: companies[0] ?? null, loading };
}
