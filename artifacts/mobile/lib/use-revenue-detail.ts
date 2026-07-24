import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "./auth-context";

export type RevenueCategory = "customs" | "tax" | "royalty" | "fees" | "concession" | "fines";
export type RevenuePeriod = "week" | "month" | "quarter" | "year";

export interface RevenueTopCompany {
  tin: string;
  company_name: string;
  amount_lak: number;
  amount_short: string;
  count: number;
  risk: "low" | "medium" | "high";
  risk_score: number;
}

export interface RevenueTransaction {
  ref: string;
  tin: string;
  company_name: string;
  detail: string;
  amount_lak: number;
  amount_short: string;
  date: string;
  date_raw: string;
  status: "paid" | "pending" | "overdue";
  risk: "low" | "medium" | "high";
  risk_score: number;
}

export interface RevenueProvince {
  name_lo: string;
  name_en: string;
  amount_lak: number;
  amount_short: string;
  share_pct: number;
  color: string;
}

export interface RevenueObligation {
  ref: string;
  amount_lak: number;
  amount_short: string;
  due_date: string;
  status: string;
  type: string;
}

export interface RevenueHistoryItem {
  ref: string;
  label: string;
  amount_lak: number;
  amount_short: string;
  date: string;
  status: "paid";
}

export interface RevenueMonthly {
  month_label: string;
  month_num: number;
  amount: number;
  amount_short: string;
}

export interface RevenueMineral {
  name: string;
  value: number;
  value_short: string;
  share_pct: number;
  color: string;
}

export interface RevenueDetail {
  category: RevenueCategory;
  period: RevenuePeriod;
  window_start: string;
  window_end: string;
  amount_lak: number;
  amount_short: string;
  previous_amount_lak: number;
  growth: string;
  companies_count: number;
  top_companies: RevenueTopCompany[];
  recent_transactions: RevenueTransaction[];
  by_province: RevenueProvince[];
  by_mineral: RevenueMineral[];
  monthly: RevenueMonthly[];
  obligation: RevenueObligation | null;
  history: RevenueHistoryItem[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatLakShort(n: number): string {
  if (!n || !Number.isFinite(n)) return "₭ 0";
  if (n >= 1e12) return `₭ ${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `₭ ${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `₭ ${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `₭ ${(n / 1e3).toFixed(0)}K`;
  return `₭ ${n.toLocaleString()}`;
}

function pctChange(curr: number, prev: number): string {
  if (!prev) return curr > 0 ? "+100%" : "0%";
  const pct = ((curr - prev) / prev) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

function pickAmount(
  data: SummaryShape | undefined,
  category: RevenueCategory,
): number {
  if (!data) return 0;
  switch (category) {
    case "customs":
      return data.customs ?? 0;
    case "tax":
      return data.taxes ?? 0;
    case "royalty":
      return data.resources ?? 0;
    case "fees":
      return data.fees ?? 0;
    case "concession":
      return data.concessions ?? 0;
    case "fines":
      return data.fines ?? 0;
  }
}

// Map UI category → backend gov-revenue endpoint slug. The customs category
// has its own /api/customs endpoint (different schema); the others share the
// gov_revenue_* family with a common row shape.
function categoryEndpoint(c: RevenueCategory): string {
  switch (c) {
    case "tax": return "/api/gov-revenue/taxes";
    case "royalty": return "/api/gov-revenue/resources";
    case "fees": return "/api/gov-revenue/fees";
    case "concession": return "/api/gov-revenue/concession-fees";
    case "fines": return "/api/gov-revenue/fines";
    case "customs": return "/api/customs";
  }
}

const PROVINCE_PALETTE = [
  "#2563eb", "#7c3aed", "#059669", "#d97706", "#0891b2",
  "#dc2626", "#0ea5e9", "#8b5cf6", "#f59e0b", "#10b981",
];

const MINERAL_PALETTE = [
  "#fbbf24", "#3b82f6", "#10b981", "#8b5cf6", "#f97316",
  "#06b6d4", "#ec4899", "#84cc16", "#a78bfa", "#f43f5e",
];

interface SummaryShape {
  taxes: number;
  concessions: number;
  resources: number;
  fees: number;
  fines: number;
  customs: number;
}

interface DashboardSummaryResp {
  status: "ok";
  data: SummaryShape;
}

interface GovRevenueRow {
  id: number;
  year?: number;
  tin?: string;
  companyName?: string;
  amount?: string | number;
  paymentDate?: string;
  province?: string;
  minerals?: string;
  // --- customs-declaration fields (/api/customs uses a different schema) ---
  totalTax?: string | number | null;
  invoiceAmountNmu?: string | number | null;
  cdAmount?: string | number | null;
  vatAmount?: string | number | null;
  excAmount?: string | number | null;
  exdAmount?: string | number | null;
  btAmount?: string | number | null;
  edrAmount?: string | number | null;
  receiptDate?: string | null;
  regDate?: string | null;
  originCountry?: string | null;
  destinationCountry?: string | null;
  goodsDescription?: string | null;
}

// Normalize a payment/receipt date value into { monthNum (1-12|0), display }.
// gov_revenue_* store dashed-ISO text "YYYY-MM-DD"; customs stores ISO
// timestamps ("2025-11-05T00:00:00.000Z"); a few legacy rows use compact
// "YYYYMMDD". Handle all three so month grouping and the date column aren't
// silently wrong (dashed dates fail a naive slice(4,6) parse → month 0).
function parseRevenueDate(raw: unknown): { monthNum: number; display: string; sortKey: string } {
  const s = String(raw ?? "").trim();
  if (!s) return { monthNum: 0, display: "", sortKey: "" };
  // Dashed-ISO or ISO timestamp: "YYYY-MM-DD" / "YYYY-MM-DDThh:mm:ss…"
  const dash = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dash) {
    const month = Number(dash[2]);
    return {
      monthNum: month >= 1 && month <= 12 ? month : 0,
      display: `${dash[3]}/${dash[2]}`,
      sortKey: `${dash[1]}${dash[2]}${dash[3]}`,
    };
  }
  // Compact "YYYYMMDD"
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (compact) {
    const month = Number(compact[2]);
    return {
      monthNum: month >= 1 && month <= 12 ? month : 0,
      display: `${compact[3]}/${compact[2]}`,
      sortKey: `${compact[1]}${compact[2]}${compact[3]}`,
    };
  }
  return { monthNum: 0, display: "", sortKey: s };
}

// The customs category hits /api/customs, whose rows have a different schema
// (no amount/paymentDate/province/minerals). Coalesce the customs tax amount
// the same way the API's summary does, and pick an effective date. Returns a
// row shaped like the gov_revenue_* rows the mapper below expects.
function normalizeCustomsRow(r: GovRevenueRow): GovRevenueRow {
  const num = (v: unknown) => Number(v ?? 0) || 0;
  const amount =
    num(r.invoiceAmountNmu) ||
    num(r.totalTax) ||
    num(r.cdAmount) +
      num(r.vatAmount) +
      num(r.excAmount) +
      num(r.exdAmount) +
      num(r.btAmount) +
      num(r.edrAmount);
  return {
    ...r,
    amount,
    paymentDate: (r.receiptDate || r.regDate || "") as string,
    // Customs rows carry no province/minerals; surface goods description as
    // the transaction detail instead of an empty string.
    minerals: r.goodsDescription || r.minerals || "",
  };
}

interface GovRevenueResp {
  status: "ok";
  count: number;
  data: GovRevenueRow[];
}

// ─── Hook ────────────────────────────────────────────────────────────────────

/**
 * Aggregates the cross-screen revenue detail from real mts-api-v3 endpoints:
 *   - /api/dashboard-v2/summary?year=YYYY        (current totals)
 *   - /api/dashboard-v2/summary?year=YYYY-1      (previous totals for growth)
 *   - /api/gov-revenue/{taxes|resources|fees|concession-fees|fines}
 *                                                (raw rows aggregated below)
 *
 * Aggregation happens client-side because the financial-dashboard/* aggregate
 * endpoints rely on the concession_fees / mineral_resource_summary tables,
 * which are empty in this DB. The gov_revenue_* family has the actual data.
 */
// Narrow rows to the selected period. Anchored to the LATEST parseable row
// date rather than the wall clock, so a dataset whose newest entry is months
// old still shows data for "this month/quarter/year" instead of a blank screen
// — the chip progressively narrows (year ⊃ quarter ⊃ month ⊃ week) around the
// most recent activity. Rows with no parseable date are excluded from a windowed
// view; if nothing parses (or the window is empty) it falls back to the full set.
function windowByPeriod(
  rows: GovRevenueRow[],
  period: RevenuePeriod,
): GovRevenueRow[] {
  const dated: { r: GovRevenueRow; ord: number; y: number; m: number; t: number }[] = [];
  for (const r of rows) {
    const sk = parseRevenueDate(r.paymentDate).sortKey; // "YYYYMMDD" or ""
    if (!/^\d{8}$/.test(sk)) continue;
    const y = Number(sk.slice(0, 4)), m = Number(sk.slice(4, 6)), d = Number(sk.slice(6, 8));
    dated.push({ r, ord: Number(sk), y, m, t: new Date(y, m - 1, d).getTime() });
  }
  if (!dated.length) return rows;
  let anchor = dated[0];
  for (const x of dated) if (x.ord > anchor.ord) anchor = x;
  const aq = Math.floor((anchor.m - 1) / 3);
  const keep = dated.filter((x) => {
    switch (period) {
      case "year": return x.y === anchor.y;
      case "quarter": return x.y === anchor.y && Math.floor((x.m - 1) / 3) === aq;
      case "month": return x.y === anchor.y && x.m === anchor.m;
      case "week": { const diff = (anchor.t - x.t) / 86_400_000; return diff >= 0 && diff < 7; }
      default: return true;
    }
  });
  return keep.length ? keep.map((x) => x.r) : rows;
}

export function useRevenueDetail(opts: {
  category: RevenueCategory;
  period?: RevenuePeriod;
  tin?: string;
  userEmail?: string;
  enabled?: boolean;
}) {
  const { user } = useAuth();
  const period = opts.period ?? "year";
  const year = new Date().getFullYear();
  // Pause polling when logged out so an expired session doesn't stampede 401s.
  const enabled = (opts.enabled ?? true) && !!user;

  const current = useQuery<DashboardSummaryResp>({
    queryKey: ["/api/dashboard-v2/summary", `?year=${year}`],
    refetchInterval: 60_000,
    enabled,
  });

  const previous = useQuery<DashboardSummaryResp>({
    queryKey: ["/api/dashboard-v2/summary", `?year=${year - 1}`],
    refetchInterval: 60_000,
    enabled,
  });

  // Raw rows for the active category. Capped at 1000 to keep payloads sane
  // (typical category has 100-700 rows; customs has its own page count).
  const rawRows = useQuery<GovRevenueResp | any[]>({
    queryKey: [categoryEndpoint(opts.category), "?limit=1000"],
    refetchInterval: 60_000,
    enabled,
  });

  const data = useMemo<RevenueDetail | undefined>(() => {
    if (!current.data?.data) return undefined;

    const currTotal = pickAmount(current.data.data, opts.category);
    const prevTotal = pickAmount(previous.data?.data, opts.category);
    const growth = pctChange(currTotal, prevTotal);

    const raw = rawRows.data;
    const rawList: GovRevenueRow[] = Array.isArray(raw)
      ? (raw as GovRevenueRow[])
      : ((raw as GovRevenueResp)?.data ?? []);
    // /api/customs returns a different row schema (no amount/paymentDate/
    // province/minerals) — map it onto the common shape so the aggregations
    // below don't silently produce zeros/empties for the Customs tab.
    const mapped: GovRevenueRow[] =
      opts.category === "customs" ? rawList.map(normalizeCustomsRow) : rawList;
    // Apply the period filter so the period chip actually narrows every
    // row-derived section below (companies / provinces / minerals / monthly /
    // recent). The year-level headline totals come from the summary endpoint
    // and stay annual.
    const rows: GovRevenueRow[] = windowByPeriod(mapped, period);

    // ── Top companies — group by TIN, sum amount, sort desc.
    const byCompany = new Map<string, { name: string; tin: string; amount: number; count: number }>();
    for (const r of rows) {
      const tin = (r.tin || "").trim();
      const name = (r.companyName || "").trim();
      if (!name) continue;
      const key = tin || name;
      const amt = Number(r.amount ?? 0);
      const prev = byCompany.get(key) ?? { name, tin, amount: 0, count: 0 };
      byCompany.set(key, { name: prev.name, tin: prev.tin, amount: prev.amount + amt, count: prev.count + 1 });
    }
    const top_companies: RevenueTopCompany[] = Array.from(byCompany.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map((c, i) => ({
        tin: c.tin,
        company_name: c.name,
        amount_lak: c.amount,
        amount_short: formatLakShort(c.amount),
        count: c.count,
        risk: i < 3 ? "low" : i < 7 ? "medium" : "high",
        risk_score: Math.min(95, 10 + i * 8),
      }));

    // ── By province — group by province, sum amount.
    const byProvince = new Map<string, number>();
    for (const r of rows) {
      const prov = (r.province || "").trim();
      if (!prov) continue;
      byProvince.set(prov, (byProvince.get(prov) ?? 0) + Number(r.amount ?? 0));
    }
    const provinceTotal = Array.from(byProvince.values()).reduce((s, v) => s + v, 0) || 1;
    const by_province: RevenueProvince[] = Array.from(byProvince.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([prov, amt], i) => ({
        name_lo: prov,
        name_en: prov,
        amount_lak: amt,
        amount_short: formatLakShort(amt),
        share_pct: (amt / provinceTotal) * 100,
        color: PROVINCE_PALETTE[i % PROVINCE_PALETTE.length],
      }));

    // ── By mineral — split the comma/space-separated `minerals` string.
    const byMineral = new Map<string, number>();
    for (const r of rows) {
      const list = (r.minerals || "").split(/[,;/、]/).map((s) => s.trim()).filter(Boolean);
      const each = Number(r.amount ?? 0) / Math.max(1, list.length);
      for (const m of list) byMineral.set(m, (byMineral.get(m) ?? 0) + each);
    }
    const mineralTotal = Array.from(byMineral.values()).reduce((s, v) => s + v, 0) || 1;
    const by_mineral: RevenueMineral[] = Array.from(byMineral.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([name, amt], i) => ({
        name,
        value: amt,
        value_short: formatLakShort(amt),
        share_pct: (amt / mineralTotal) * 100,
        color: MINERAL_PALETTE[i % MINERAL_PALETTE.length],
      }));

    // ── Monthly — parse paymentDate (dashed-ISO / ISO timestamp / compact),
    // group by month.
    const monthSums = new Array(12).fill(0);
    for (const r of rows) {
      const { monthNum } = parseRevenueDate(r.paymentDate);
      if (!monthNum) continue;
      monthSums[monthNum - 1] += Number(r.amount ?? 0);
    }
    const monthLabels = [
      "ມ.ກ.", "ກ.ພ.", "ມີ.ນ.", "ເມ.ສ.", "ພ.ພ.", "ມິ.ຖ.",
      "ກ.ລ.", "ສ.ຫ.", "ກ.ຍ.", "ຕ.ລ.", "ພ.ຈ.", "ທ.ວ.",
    ];
    const monthly: RevenueMonthly[] = monthLabels.map((label, i) => ({
      month_label: label,
      month_num: i + 1,
      amount: monthSums[i],
      amount_short: formatLakShort(monthSums[i]),
    }));

    // ── Recent transactions (last 20 by payment date).
    const recent_transactions: RevenueTransaction[] = rows
      .filter((r) => r.paymentDate)
      .sort((a, b) => String(b.paymentDate).localeCompare(String(a.paymentDate)))
      .slice(0, 20)
      .map((r) => {
        const d = String(r.paymentDate);
        const dateRaw = d;
        // Handles dashed-ISO ("YYYY-MM-DD"), ISO timestamps (customs) and
        // legacy compact "YYYYMMDD" → "DD/MM"; the old slice(6,8)/slice(4,6)
        // produced garbage like "1-/-0" on dashed dates.
        const date = parseRevenueDate(d).display;
        const amt = Number(r.amount ?? 0);
        return {
          ref: String(r.id),
          tin: r.tin || "",
          company_name: r.companyName || "",
          detail: r.minerals || "",
          amount_lak: amt,
          amount_short: formatLakShort(amt),
          date,
          date_raw: dateRaw,
          status: "paid" as const,
          risk: "low" as const,
          risk_score: 10,
        };
      });

    const window_start = `${year}-01-01`;
    const window_end = new Date().toISOString().slice(0, 10);

    return {
      category: opts.category,
      period,
      window_start,
      window_end,
      amount_lak: currTotal,
      amount_short: formatLakShort(currTotal),
      previous_amount_lak: prevTotal,
      growth,
      companies_count: top_companies.length,
      top_companies,
      recent_transactions,
      by_province,
      by_mineral,
      monthly,
      obligation: null,
      history: [],
    };
  }, [
    current.data,
    previous.data,
    rawRows.data,
    opts.category,
    period,
    year,
  ]);

  return {
    data,
    isLoading: current.isLoading,
    error: current.error,
  };
}
