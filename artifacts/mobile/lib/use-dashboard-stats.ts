import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./auth-context";

/**
 * Live stats for Admin / Officer dashboards.
 *
 * Reads from real mts-api-v3 endpoints and normalizes the responses to the
 * `{ counts, pending }` shape that screen-level components already render.
 * Auto-refetches every 30s for a "live" feel without spamming the API.
 */

interface DashboardSummaryResponse {
  status: "ok";
  data: {
    taxes: number;
    concessions: number;
    resources: number;
    fees: number;
    fines: number;
    customs: number;
    quotas: { domestic: number; export: number };
  };
}

interface FinancialSummaryResponse {
  royaltyTotal: number;
  concessionTotal: number;
  grandTotal: number;
  royaltyCompanies: number;
  concessionCompanies: number;
  totalCompanies: number;
}

interface AuditLogResponse {
  items: Array<{
    id: string;
    action: string;
    user_name?: string;
    module_name?: string;
    module_label?: string;
    record_id?: string;
    // The /api/audit-logs mapper (fromDb) emits the timestamp as `timestamp`
    // + `createdAt` (camelCase), NOT `created_at`. Declare all three so
    // consumers reading any of them are type-correct (the snake_case alias
    // stays for back-compat but is never actually sent by the API).
    timestamp?: string;
    createdAt?: string;
    created_at?: string;
  }>;
  total: number;
}

interface PermitRow {
  id: string;
  status: string;
}

export interface DashboardStats {
  /** Number of records per category — used for KPI cards. */
  counts: {
    companies: number;
    concession_projects: number;
    permits_total: number;
  };
  /** Pending action counts — drives the "Pending" KPI + badge dots. */
  pending: {
    permit_requests: number;
    movement_requests: number;
    billing_notices: number;
  };
  /** Revenue totals from gov-revenue summary (LAK). */
  revenue: {
    taxes: number;
    concessions: number;
    resources: number;
    fees: number;
    fines: number;
    customs: number;
  };
  /** Quota usage (tons). */
  quotas: { domestic: number; export: number };
  /** Loading state — true until at least the primary endpoints respond. */
  isLoading: boolean;
}

export function useDashboardStats(year: number = new Date().getFullYear()): DashboardStats {
  const { user } = useAuth();

  const summary = useQuery<DashboardSummaryResponse>({
    queryKey: ["/api/dashboard-v2/summary", `?year=${year}`],
    refetchInterval: 30_000,
    enabled: !!user,
  });

  const financial = useQuery<FinancialSummaryResponse>({
    queryKey: ["/api/financial-dashboard/summary"],
    refetchInterval: 30_000,
    enabled: !!user,
  });

  const permits = useQuery<PermitRow[]>({
    queryKey: ["/api/permits"],
    refetchInterval: 30_000,
    enabled: !!user,
  });

  return useMemo(() => {
    const sumData = summary.data?.data;
    const fin = financial.data;
    const permitRows: PermitRow[] = Array.isArray(permits.data) ? permits.data : [];
    const pendingPermits = permitRows.filter(
      (p) => p.status === "pending_review" || p.status === "pending_permit",
    ).length;

    return {
      counts: {
        companies: fin?.totalCompanies ?? 0,
        concession_projects: fin?.concessionCompanies ?? 0,
        permits_total: permitRows.length,
      },
      pending: {
        permit_requests: pendingPermits,
        movement_requests: 0,
        billing_notices: 0,
      },
      revenue: {
        taxes: sumData?.taxes ?? 0,
        concessions: sumData?.concessions ?? 0,
        resources: sumData?.resources ?? 0,
        fees: sumData?.fees ?? 0,
        fines: sumData?.fines ?? 0,
        customs: sumData?.customs ?? 0,
      },
      quotas: sumData?.quotas ?? { domestic: 0, export: 0 },
      isLoading: summary.isLoading || financial.isLoading || permits.isLoading,
    };
  }, [summary.data, financial.data, permits.data, summary.isLoading, financial.isLoading, permits.isLoading]);
}

export interface RecentActivityEntry {
  id: string;
  action: string;
  module_name?: string;
  module_label?: string;
  record_id?: string;
  user_name?: string;
  // /api/audit-logs (fromDb) emits the timestamp as `timestamp` + `createdAt`
  // (camelCase). Read those first; `created_at` is a legacy alias the API does
  // NOT actually send (reading it alone yields undefined → blank "time ago").
  timestamp?: string;
  createdAt?: string;
  created_at?: string;
}

export function useRecentActivity(limit: number = 10) {
  const { user } = useAuth();
  return useQuery<AuditLogResponse, Error, RecentActivityEntry[]>({
    queryKey: ["/api/audit-logs", `?limit=${limit}&sort=-created_at`],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => (Array.isArray(raw?.items) ? raw.items : []),
  });
}
