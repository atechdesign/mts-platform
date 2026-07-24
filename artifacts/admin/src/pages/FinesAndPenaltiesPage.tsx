import { useState, useMemo, useEffect } from "react";
import { Link } from "wouter";
import { DropdownFilter } from "@/components/DropdownFilter";
import {
  DateRangeFilter,
  computePreset,
  dateRangeToQueryParams,
  formatPeriodLabel,
  PeriodBadge,
  type DateRange,
} from "@/components/DateRangeFilter";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { useQuery } from "@tanstack/react-query";
import { fmtLAKShort, fmtLAKFull, OFFICIAL_USD_LAK_RATE } from "@/lib/currencyFormat";
import {
  isGovRevenueFineRow,
  isGovRevenueOtherRevenueRow,
} from "@/lib/govRevenueCategoryFilters";
import {
  AlertTriangleIcon,
  SearchIcon,
  CalendarIcon,
  FilterIcon,
  XIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Building2Icon,
  BadgeAlertIcon,
  HeartHandshakeIcon,
  HelpCircleIcon,
  TrendingUpIcon,
  ClockIcon,
  CheckCircle2Icon,
  InfoIcon,
  DollarSignIcon,
  ShieldAlertIcon,
  BarChart2Icon,
  PieChartIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

/* ═══════════════════════════════════════════════════════════════════════════
   Constants & Config
══════════════════════════════════════════════════════════════════════════ */
const font = "";
const PAGE_SIZE = 8;

type FineType = "ຄ່າປັບໃໝ" | "ຄ່າຊ່ວຍເຫຼືອ" | "ອື່ນໆ";
type FineStatus = "ຊຳລະແລ້ວ" | "ລໍຖ້າ" | "ຄ້າງຊຳລະ";

const TYPE_CFG: Record<
  FineType,
  { color: string; bg: string; icon: React.ElementType; badgeBg: string }
> = {
  ຄ່າປັບໃໝ: {
    color: "#dc2626",
    bg: "#fef2f2",
    icon: BadgeAlertIcon,
    badgeBg: "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]",
  },
  ຄ່າຊ່ວຍເຫຼືອ: {
    color: "#d97706",
    bg: "#fffbeb",
    icon: HeartHandshakeIcon,
    badgeBg: "bg-[#fffbeb] text-[#d97706] border border-[#fde68a]",
  },
  ອື່ນໆ: {
    color: "#64748b",
    bg: "#f1f5f9",
    icon: HelpCircleIcon,
    badgeBg: "bg-[#f1f5f9] text-[#64748b] border border-[#e2e8f0] dark:border-[#2d3348]",
  },
};

const STATUS_CFG: Record<FineStatus, { cls: string }> = {
  ຊຳລະແລ້ວ: { cls: "bg-[#ecfdf5] text-[#059669] border border-[#a7f3d0]" },
  ລໍຖ້າ: { cls: "bg-[#eff6ff] text-[#2563eb] border border-[#bfdbfe]" },
  ຄ້າງຊຳລະ: { cls: "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]" },
};

const FINE_DONUT_COLORS = [
  "#ef4444",
  "#dc2626",
  "#f97316",
  "#fb923c",
  "#fbbf24",
  "#f59e0b",
  "#e11d48",
];

/* ── Format helpers ───────────────────────────────────────────────────── */
const fmtLak = (n: number) => fmtLAKShort(n).replace(/\s*ກີບ$/, "");
const fmtLakFull = (n: number) => fmtLAKFull(n);
// Full-precision LAK with the trailing unit stripped, so the records-table
// cell can append a localized ກີບ/LAK label. Unlike fmtLak (abbreviated, for
// KPI cards) this keeps every digit, so the amount reconciles exactly with the
// USD figure shown beneath it.
const fmtLakFullNum = (n: number) => fmtLAKFull(n).replace(/\s*ກີບ$/, "");

const fmtUsd = (lak: number) => {
  const usd = lak / OFFICIAL_USD_LAK_RATE;
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: usd % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

/* ── API types ────────────────────────────────────────────────────────── */
interface FilingRow {
  id: number | string;
  barcd?: string;
  tin: string;
  nameLao?: string;
  payAmt: number;
  paymentDate?: string;
  filingType?: string;
  paymentRef?: string;
  accCdNm?: string;
  taxCode?: string;
  detail?: string;
}

interface FilingTypeSummary {
  filingType: string;
  records: number;
  totalAmount: number;
}

/* ── Split-module config (Fines vs Other Revenue) ─────────────────────────
   LaoFIDA routes true fines to /gov-revenue/fines, while 873 "other revenue"
   rows live in the fees bucket. Locked pages derive KPIs / breakdown /
   monthly-trend from scoped rows on the client so the modules stay separate
   without changing the API contract. */
const FINES_CATEGORY = "ຄ່າປັບໄຫມ";
const OTHER_REVENUE_CATEGORY = "ລາຍຮັບອື່ນໆ";
const LOCKED_TITLES: Record<string, { lo: string; en: string }> = {
  [FINES_CATEGORY]: { lo: "ຄ່າປັບໃໝ", en: "Fines" },
  [OTHER_REVENUE_CATEGORY]: { lo: "ລາຍຮັບອື່ນໆ", en: "Other Revenue" },
};
// paymentDate arrives as "YYYYMMDD" (occasionally ISO "YYYY-MM-DD").
function monthFromPaymentDate(d?: string): number | null {
  if (!d) return null;
  const s = String(d).trim();
  const mm = /^\d{8}$/.test(s)
    ? parseInt(s.slice(4, 6), 10)
    : parseInt(s.slice(5, 7), 10);
  return mm >= 1 && mm <= 12 ? mm : null;
}
// Comparable YYYYMMDD integer for client-side date filtering. The API's own
// date filter compares the stored "YYYYMMDD" string against an ISO
// "YYYY-MM-DD" query param and drops everything, so locked pages filter by
// date on the client instead.
function ymdInt(d?: string): number | null {
  if (!d) return null;
  const s = String(d).replace(/-/g, "").trim();
  return /^\d{8}$/.test(s) ? parseInt(s, 10) : null;
}
function dateToYmdInt(date?: Date | null): number | null {
  if (!date) return null;
  return (
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main Component
══════════════════════════════════════════════════════════════════════════ */
export function FinesAndPenaltiesPage({
  lockedCategory,
}: {
  lockedCategory?: string;
} = {}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const isOtherRevenuePage = lockedCategory === OTHER_REVENUE_CATEGORY;
  const revenueApiGroup = isOtherRevenuePage ? "fees" : "fines";

  const [search, setSearch] = useState("");
  // Date range filter — the single source of truth for the period. We send
  // real ?startDate/?endDate (day precision) to the API instead of just a year,
  // so a single-day / partial-month selection actually narrows the data.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const { startDate, endDate } = dateRangeToQueryParams(dateRange);
  const periodLabel = formatPeriodLabel(dateRange, isLo);
  const [typeFilter, setTypeFilter] = useState("");
  const [taxCodeFilter, setTaxCodeFilter] = useState("");
  const [page, setPage] = useState(1);

  /* ── Real API data ── */
  const [filingRows, setFilingRows] = useState<FilingRow[]>([]);
  const [filingMeta, setFilingMeta] = useState<{
    total: number;
    pages: number;
    page: number;
  }>({ total: 0, pages: 1, page: 1 });
  const MONTH_LABELS: Record<number, string> = {
    1: "ມ.ກ.",
    2: "ກ.ພ.",
    3: "ມີ.ນ.",
    4: "ເມ.ສ.",
    5: "ພ.ພ.",
    6: "ມິ.ຖ.",
    7: "ກ.ລ.",
    8: "ສ.ຫ.",
    9: "ກ.ຍ.",
    10: "ຕ.ລ.",
    11: "ພ.ຈ.",
    12: "ທ.ວ.",
  };

  const { data: aggSummary } = useQuery<any>({
    queryKey: [`/api/gov-revenue/${revenueApiGroup}/summary`, startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams();
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/${revenueApiGroup}/summary?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: rawFines = [], isLoading: loading } = useQuery<any[]>({
    // Locked pages fetch the full bucket once and filter by account/category +
    // date on the client, so date changes don't refetch.
    queryKey: lockedCategory
      ? [`/api/gov-revenue/${revenueApiGroup}`, "locked", search]
      : [`/api/gov-revenue/${revenueApiGroup}`, search, startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams({ limit: lockedCategory ? "10000" : "500" });
      if (search.trim()) q.set("search", search.trim());
      if (!lockedCategory) {
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);
      }
      const res = await fetch(`/api/gov-revenue/${revenueApiGroup}?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    }
  });

  /* ── Category-scoped rows (split modules) ──
     When the page is locked to one revenue category, everything is derived
     from just that category's rows (server /summary is combined). */
  const scopedRows = useMemo(() => {
    if (!lockedCategory) return rawFines;
    const startInt =
      dateRange.preset === "all_time" ? null : dateToYmdInt(dateRange.start);
    const endInt =
      dateRange.preset === "all_time" ? null : dateToYmdInt(dateRange.end);
    return rawFines.filter((r: any) => {
      const matchesLockedCategory = isOtherRevenuePage
        ? isGovRevenueOtherRevenueRow(r)
        : isGovRevenueFineRow(r);
      if (!matchesLockedCategory) return false;
      const d = ymdInt(r.paymentDate);
      if (d != null) {
        if (startInt != null && d < startInt) return false;
        if (endInt != null && d > endInt) return false;
      }
      return true;
    });
  }, [rawFines, lockedCategory, isOtherRevenuePage, dateRange]);
  const lockedDerived = useMemo(() => {
    if (!lockedCategory) return null;
    let amount = 0;
    const tins = new Set<string>();
    const byTax = new Map<string, { records: number; totalAmount: number }>();
    const byMonth = new Map<number, { records: number; amount: number }>();
    for (const r of scopedRows as any[]) {
      const amt = Number(r.amount ?? r.payAmt ?? 0);
      amount += amt;
      if (r.tin) tins.add(String(r.tin));
      const tc =
        String(r.taxCode || "").trim() || (isLo ? "(ບໍ່ລະບຸ)" : "(N/A)");
      const ct = byTax.get(tc) || { records: 0, totalAmount: 0 };
      ct.records += 1;
      ct.totalAmount += amt;
      byTax.set(tc, ct);
      const mn = monthFromPaymentDate(r.paymentDate);
      if (mn) {
        const cm = byMonth.get(mn) || { records: 0, amount: 0 };
        cm.records += 1;
        cm.amount += amt;
        byMonth.set(mn, cm);
      }
    }
    return { amount, count: scopedRows.length, companies: tins.size, byTax, byMonth };
  }, [lockedCategory, scopedRows, isLo]);

  const filingTypes = useMemo<FilingTypeSummary[]>(
    () =>
      lockedDerived
        ? Array.from(lockedDerived.byTax.entries())
            .map(([tc, v]) => ({
              filingType: tc,
              records: v.records,
              totalAmount: v.totalAmount,
            }))
            .sort((a, b) => b.totalAmount - a.totalAmount)
        : ((aggSummary?.byCategory ?? []) as { category: string; amount: number; count: number }[])
            .map((c) => ({ filingType: c.category, records: c.count, totalAmount: c.amount })),
    [aggSummary, lockedDerived],
  );
  const apiTotals = useMemo(
    () =>
      lockedDerived
        ? {
            totalAmountKip: lockedDerived.amount,
            totalRecords: lockedDerived.count,
            companies: lockedDerived.companies,
          }
        : {
            totalAmountKip: Number(aggSummary?.totals?.amount ?? 0),
            totalRecords: Number(aggSummary?.totals?.count ?? 0),
            companies: Number(aggSummary?.totals?.companies ?? 0),
          },
    [aggSummary, lockedDerived],
  );
  const monthlyData = useMemo(() => {
    const m = new Map<number, { records: number; amount: number }>();
    if (lockedDerived) {
      for (const [mn, v] of lockedDerived.byMonth.entries()) m.set(mn, { ...v });
    } else {
      for (const r of (aggSummary?.byMonth ?? []) as { month: string; amount: number; count: number }[]) {
        const mn = parseInt(r.month.slice(5, 7), 10);
        if (!mn) continue;
        const cur = m.get(mn) || { records: 0, amount: 0 };
        cur.records += r.count;
        cur.amount += r.amount;
        m.set(mn, cur);
      }
    }
    return Array.from(m.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([mn, v]) => ({ month: MONTH_LABELS[mn] ?? String(mn), records: v.records, amount: v.amount }));
  }, [aggSummary, lockedDerived]);

  const typeOptions = useMemo(() => {
    const values = ((aggSummary?.byCategory ?? []) as { category: string }[])
      .map((c) => c.category)
      .filter((v) => v && v !== "(ບໍ່ລະບຸ)")
      .sort((a, b) => a.localeCompare(b));
    return [
      { value: "", label: isLo ? "ທັງໝົດ" : "All" },
      ...values.map((value) => ({ value, label: value })),
    ];
  }, [aggSummary, isLo]);

  const taxCodeOptions = useMemo(() => {
    const values = Array.from(
      new Set(
        scopedRows
          .map((r: any) => r.taxCode)
          .filter((value: string | undefined): value is string => !!value),
      ),
    ).sort((a, b) => a.localeCompare(b));

    return [
      { value: "", label: isLo ? "ທຸກ Tax Code" : "All Tax Codes" },
      ...values.map((value) => ({ value, label: value })),
    ];
  }, [scopedRows, isLo]);

  const filteredFines = useMemo(() => {
    return scopedRows.filter((row: any) => {
      const matchesType =
        !typeFilter || (row.filingType || row.categoryName || "") === typeFilter;
      const matchesTaxCode = !taxCodeFilter || (row.taxCode || "") === taxCodeFilter;
      return matchesType && matchesTaxCode;
    });
  }, [scopedRows, typeFilter, taxCodeFilter]);

  useEffect(() => {
    setFilingRows(
      filteredFines.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r: any) => ({
        id: r.id,
        barcd: r.barcode,
        tin: r.tin,
        nameLao: r.companyName || r.nameLao,
        payAmt: Number(r.amount || r.payAmt || 0),
        paymentDate: r.paymentDate,
        filingType: r.filingType || r.categoryName,
        paymentRef: r.paymentRef,
        accCdNm: r.accCdNm,
        taxCode: r.taxCode,
        detail: r.detail
      }))
    );
    setFilingMeta({
      total: filteredFines.length,
      pages: Math.max(1, Math.ceil(filteredFines.length / PAGE_SIZE)),
      page,
    });
  }, [filteredFines, page]);

  // (charts/donut/totals now derived from the server summary above)

  /* ── Derived totals from real API ── */
  const totalAmountKip = useMemo(
    () =>
      apiTotals.totalAmountKip ||
      filingTypes.reduce((s, r) => s + r.totalAmount, 0),
    [apiTotals, filingTypes],
  );
  const totalRecordsAll = useMemo(
    () =>
      apiTotals.totalRecords || filingTypes.reduce((s, r) => s + r.records, 0),
    [apiTotals, filingTypes],
  );

  const totalPages = Math.max(1, Math.ceil(filingMeta.pages || 1));
  const hasFilter = !!(search || dateRange.preset !== "this_year" || typeFilter || taxCodeFilter);

  // Page title reflects the locked revenue category (split module) or the
  // combined default.
  const lockedTitle = lockedCategory ? LOCKED_TITLES[lockedCategory] : null;
  const pageLabel = lockedTitle
    ? isLo
      ? lockedTitle.lo
      : lockedTitle.en
    : isLo
      ? "ຄ່າປັບໃໝ & ລາຍຮັບອື່ນໆ"
      : "Fines & Other Revenue";

  /* ── KPI from real API data ── */
  const allFinesLak = totalAmountKip;
  const totalCompanies = apiTotals.companies;
  const settlementRate =
    filingMeta.total > 0
      ? Math.min(
        100,
        Math.round((filingMeta.total / Math.max(totalRecordsAll, 1)) * 100),
      )
      : 0;

  const clearFilters = () => {
    setSearch("");
    const def = computePreset("this_year");
    setDateRange(def);
    setTypeFilter("");
    setTaxCodeFilter("");
    setPage(1);
  };

  return (
    <div
      className={`min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}
    >
      {/* ── Sticky Toolbar ── */}
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center justify-between gap-3 px-3 sm:px-6 py-3">
          <div>
            <nav
              className={`flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#94a3b8] mb-0.5 ${font}`}
            >
              <span>{isLo ? "ລາຍຮັບພາກລັດ" : "Government Revenue"}</span>
              <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                &gt;
              </span>
              <span className="text-[#dc2626] font-semibold">
                {pageLabel}
              </span>
            </nav>
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-5 h-5 text-[#dc2626]" />
              <h1
                className={`text-xl font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {pageLabel}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <BcelRateWidget />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-3 sm:p-6">
        {/* ── Search & Filter — toolbar sits at the top, above the KPI
             cards. Title block restored per user request to match the
             layout used by /tax-collection (search icon + title + hint
             above the controls). ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-0.5">
              <SearchIcon className="w-4 h-4 text-[#dc2626]" />
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo ? "ຄົ້ນຫາຂໍ້ມູນ" : "Search Data"}
              </h3>
            </div>
            <p
              className={`text-xs text-[#64748b] dark:text-[#94a3b8] pl-6 ${font}`}
            >
              {isLo
                ? "ຄົ້ນຫາ ບໍລິສັດ, ເລກໃບ ຫລື ປະເພດຄ່າປັບໃໝ ໄດ້ທັນທີ"
                : "Search company, invoice number, or fine type instantly"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  isLo
                    ? "ຄົ້ນຫາ ບໍລິສັດ, ເລກໃບ, ລາຍລະອຽດ..."
                    : "Search company, invoice, details..."
                }
                className={`w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#dc2626] focus:ring-2 focus:ring-[#dc2626]/10 transition-all ${font}`}
              />
            </div>
            <DateRangeFilter
              value={dateRange}
              onChange={(r) => {
                setDateRange(r);
                setPage(1);
              }}
              lo={isLo}
            />
            {!lockedCategory && (
              <DropdownFilter
                value={typeFilter}
                options={typeOptions}
                onChange={(v) => {
                  setTypeFilter(v);
                  setPage(1);
                }}
                icon={FilterIcon}
                accentColor="#dc2626"
              />
            )}
            <DropdownFilter
              value={taxCodeFilter}
              options={taxCodeOptions}
              onChange={(v) => {
                setTaxCodeFilter(v);
                setPage(1);
              }}
              icon={InfoIcon}
              accentColor="#dc2626"
            />
            {hasFilter && (
              <button
                onClick={clearFilters}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#ef4444] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#2a0a0a] hover:bg-[#fee2e2] transition-colors ${font}`}
              >
                <XIcon className="w-3.5 h-3.5" />
                {isLo ? "ລ້າງ Filter" : "Clear Filter"}
              </button>
            )}
          </div>
        </div>

        {/* ── 4 KPI Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Revenue — gradient orange-red */}
          <div
            className="col-span-2 sm:col-span-1 bg-gradient-to-br from-[#dc2626] to-[#f97316] rounded-2xl px-5 py-4 text-white"
            data-testid="card-kpi-total-fines"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <span className={`text-xs text-red-100 ${font}`}>
                  {isLo ? "ຍອດລວມ (Total Revenue)" : "Total Revenue"}
                </span>
                <p className="font-extrabold text-2xl mt-1 tabular-nums  leading-tight">
                  {fmtLak(allFinesLak)} {isLo ? "ກີບ" : "LAK"}
                </p>
                <p className="text-xs text-red-200  mt-0.5">
                  {fmtUsd(allFinesLak)}
                </p>
                <div className="mt-1.5">
                  <PeriodBadge label={periodLabel} />
                </div>
              </div>
              <div className="p-2 bg-white/20 rounded-xl shrink-0">
                <BadgeAlertIcon className="w-5 h-5 text-white" />
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-white/20 flex items-center gap-1.5">
              <TrendingUpIcon className="w-3.5 h-3.5 text-red-200 shrink-0" />
              <span className={`text-xs text-red-200 ${font}`}>
                {totalRecordsAll.toLocaleString()}{" "}
                {isLo ? "ລາຍ" : "records"} · {filingTypes.length}{" "}
                {isLo ? "ປະເພດ" : "types"}
              </span>
            </div>
          </div>

          {/* Card 2: Companies (real) */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border-2 border-[#dc2626]/40 rounded-2xl px-5 py-4"
            data-testid="card-kpi-pending"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#fee2e2] flex items-center justify-center shrink-0">
                <ShieldAlertIcon className="w-4 h-4 text-[#dc2626]" />
              </div>
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
              >
                {isLo ? "ຈຳນວນວິສາຫະກິດ" : "Number of Enterprises"}
              </span>
            </div>
            <p className="font-extrabold text-2xl text-[#dc2626] tabular-nums ">
              {totalCompanies.toLocaleString()}
            </p>
            <p className={`text-xs text-[#dc2626] mt-1 ${font}`}>
              {isLo
                ? "ວິສາຫະກິດຖືກປັບ (Companies fined)"
                : "Companies fined"}
            </p>
            <div className="mt-2">
              <PeriodBadge label={periodLabel} />
            </div>
          </div>

          {/* Card 3: Records count (real) */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border-2 border-[#d97706]/30 rounded-2xl px-5 py-4"
            data-testid="card-kpi-misc"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#fef3c7] flex items-center justify-center shrink-0">
                <DollarSignIcon className="w-4 h-4 text-[#d97706]" />
              </div>
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
              >
                {isLo ? "ຈຳນວນລາຍ (Records)" : "Number of Records"}
              </span>
            </div>
            <p className="font-extrabold text-2xl text-[#d97706] tabular-nums ">
              {totalRecordsAll.toLocaleString()}
            </p>
            <p className={`text-xs text-[#d97706] mt-1 ${font}`}>
              {filingTypes.length > 0
                ? filingTypes[0]?.filingType
                : isLo
                  ? "ປັບໄຫມ"
                  : "Fines"}{" "}
              · {isLo ? "ທັງໝົດ" : "All"}
            </p>
            <div className="mt-2">
              <PeriodBadge label={periodLabel} />
            </div>
          </div>

          {/* Card 4: Average fine per company (real) */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border-2 border-[#16a34a]/30 rounded-2xl px-5 py-4"
            data-testid="card-kpi-settlement"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#dcfce7] flex items-center justify-center shrink-0">
                <CheckCircle2Icon className="w-4 h-4 text-[#16a34a]" />
              </div>
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
              >
                {isLo ? "ສະເລ່ຍ/ວິສາຫະກິດ (Avg/Co.)" : "Avg per Company"}
              </span>
            </div>
            <p className="font-extrabold text-xl text-[#16a34a] tabular-nums  leading-none">
              {fmtLak(
                totalCompanies > 0
                  ? Math.round(allFinesLak / totalCompanies)
                  : 0,
              )}
            </p>
            <p className={`text-xs text-[#16a34a] mt-1 ${font}`}>
              {isLo ? "ກີບ ຕໍ່ ວິສາຫະກິດ" : "LAK per company"}
            </p>
            <div className="mt-2">
              <PeriodBadge label={periodLabel} />
            </div>
          </div>
        </div>

        {/* ── 3 Charts ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Chart 1: Reason for Fines Donut */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#fee2e2] flex items-center justify-center">
                  <PieChartIcon className="w-4 h-4 text-[#dc2626]" />
                </div>
                <h3
                  className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
                >
                  {lockedCategory
                    ? isLo
                      ? "ຈຳແນກຕາມ Tax Code"
                      : "By Tax Code"
                    : isLo
                      ? "ສາເຫດການປັບໃໝ"
                      : "Fine Reasons"}
                </h3>
              </div>
              <PeriodBadge label={periodLabel} />
            </div>
            {filingTypes.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie
                      data={filingTypes
                        .slice(0, 7)
                        .map((t, i) => ({
                          name: t.filingType,
                          value: t.records,
                          color:
                            FINE_DONUT_COLORS[i % FINE_DONUT_COLORS.length],
                        }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={68}
                      dataKey="value"
                      paddingAngle={3}
                    >
                      {filingTypes.slice(0, 7).map((_, i) => (
                        <Cell
                          key={i}
                          fill={FINE_DONUT_COLORS[i % FINE_DONUT_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number, name: string) => [
                        `${v} ${isLo ? "ລາຍ" : "records"}`,
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 space-y-1.5">
                  {filingTypes.slice(0, 5).map((t, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0 mr-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            background:
                              FINE_DONUT_COLORS[i % FINE_DONUT_COLORS.length],
                          }}
                        />
                        <span
                          className={`text-xs text-[#475569] dark:text-[#94a3b8] ${font} truncate w-full`}
                          title={t.filingType}
                        >
                          {t.filingType}
                        </span>
                      </div>
                      <span className="text-xs font-bold  shrink-0 text-[#1e293b] dark:text-white">
                        {t.records}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-[#94a3b8] text-xs">
                {loading
                  ? isLo
                    ? "ກຳລັງດຶງຂໍ້ມູນ..."
                    : "Loading..."
                  : isLo
                    ? "ບໍ່ມີຂໍ້ມູນ"
                    : "No data"}
              </div>
            )}
          </div>

          {/* Chart 2: Monthly Fine Trend Bar (Real Data) */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#fff7ed] flex items-center justify-center">
                  <BarChart2Icon className="w-4 h-4 text-[#f97316]" />
                </div>
                <h3
                  className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
                >
                  {isLo ? `${pageLabel} ລາຍເດືອນ` : `Monthly ${pageLabel}`}
                </h3>
              </div>
              <PeriodBadge label={periodLabel} />
            </div>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart
                data={monthlyData}
                margin={{ top: 4, right: 4, left: -28, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f0f0f0"
                  vertical={false}
                />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis
                  tick={{ fontSize: 10 }}
                  allowDecimals={false}
                  tickFormatter={(v) =>
                    v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(0)}M`
                      : String(v)
                  }
                />
                <Tooltip
                  formatter={(v: number, name: string) => [
                    name === "records"
                      ? `${v} ${isLo ? "ກໍລະນີ" : "cases"}`
                      : fmtLakFull(v),
                    name === "records"
                      ? isLo
                        ? "ຈຳນວນ"
                        : "Count"
                      : isLo
                        ? "ຍອດ"
                        : "Amount",
                  ]}
                />
                <Bar
                  dataKey="amount"
                  name="amount"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                >
                  {monthlyData.map((_, i) => (
                    <Cell key={i} fill={i % 2 === 0 ? "#dc2626" : "#ef4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Chart 3: Filing Type Distribution (Real Data) */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#fef3c7] flex items-center justify-center">
                  <PieChartIcon className="w-4 h-4 text-[#d97706]" />
                </div>
                <h3
                  className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
                >
                  {isLo ? "ສັດສ່ວນລາຍຮັບ" : "Revenue Distribution"}
                </h3>
              </div>
              <PeriodBadge label={periodLabel} />
            </div>
            {filingTypes.length > 0 ? (
              (() => {
                const colors = [
                  "#dc2626",
                  "#d97706",
                  "#94a3b8",
                  "#4f46e5",
                  "#0d9488",
                ];
                const data = filingTypes.map((t, i) => ({
                  name: t.filingType,
                  value: t.totalAmount,
                  color: colors[i % colors.length],
                }));
                const total = data.reduce((s, x) => s + x.value, 0);
                return (
                  <>
                    <ResponsiveContainer width="100%" height={160}>
                      <PieChart>
                        <Pie
                          data={data}
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={68}
                          dataKey="value"
                          paddingAngle={3}
                        >
                          {data.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(v: number) => [fmtLakFull(v), ""]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-2 space-y-2">
                      {data.map((r, i) => {
                        const pct =
                          total > 0 ? Math.round((r.value / total) * 100) : 0;
                        return (
                          <div key={i}>
                            <div className="flex items-center justify-between mb-0.5">
                              <div className="flex items-center gap-1.5 min-w-0 mr-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ background: r.color }}
                                />
                                <span
                                  className={`text-xs text-[#475569] dark:text-[#94a3b8] truncate w-full ${font}`}
                                  title={r.name}
                                >
                                  {r.name}
                                </span>
                              </div>
                              <span className="text-xs font-bold  shrink-0 text-[#1e293b] dark:text-white">
                                {pct}%
                              </span>
                            </div>
                            <div className="w-full bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full h-1 overflow-hidden">
                              <div
                                className="h-1 rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  background: r.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="h-[160px] flex flex-col items-center justify-center text-[#94a3b8] text-xs gap-2">
                <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-50" />
                <span>{isLo ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..." : "Loading from database..."}</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Real Filing Records Table ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#fee2e2] flex items-center justify-center shrink-0">
                <AlertTriangleIcon className="w-4 h-4 text-[#dc2626]" />
              </div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo ? "ລາຍການຊຳລະ (Filing Records)" : "Filing Records"}
              </h3>
            </div>
            <span
              className={`px-2.5 py-1 bg-[#fef2f2] text-[#dc2626] text-[10px] font-bold rounded-full  border border-[#fecaca]`}
            >
              {filingMeta.total.toLocaleString()}{" "}
              {isLo ? "ລາຍ" : "records"}
              {rawFines.length >= 10000 &&
                Number(aggSummary?.totals?.count ?? 0) > rawFines.length && (
                  <span className="text-[#f59e0b]">
                    {" "}
                    ·{" "}
                    {isLo
                      ? "ສະແດງ 10,000 ທຳອິດ — ແຄບຊ່ວງວັນທີ"
                      : "showing first 10,000 — narrow the date range"}
                  </span>
                )}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="bg-[#f8faff] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {(isLo
                    ? [
                        "#",
                        "TIN",
                        "ຊື່ບໍລິສັດ",
                        "Barcode",
                        "ປະເພດພົມ/ໝວດ",
                        "ລະຫັດອາກອນ",
                        "ຕົວເລກອ້າງອີງ",
                        "ຍອດ (ກີບ/USD)",
                        "ວັນທີ",
                        "ໝາຍເຫດ",
                      ]
                    : [
                        "#",
                        "TIN",
                        "Company",
                        "Barcode",
                        "Type/Category",
                        "Tax Code",
                        "Reference",
                        "Amount (LAK/USD)",
                        "Date",
                        "Note",
                      ]
                  ).map((h, i) => (
                    <th
                      key={h}
                      // The amount column (ຍอด ກີບ/USD = index 7) aligns right so
                      // the header sits above the right-aligned numbers.
                      className={`px-3 py-3 ${
                        i === 7 ? "text-right" : "text-left"
                      } text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap ${font}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#2d3348]">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-16">
                      <div
                        className={`flex flex-col items-center justify-center text-[#64748b] dark:text-[#94a3b8] ${font}`}
                      >
                        <div className="w-8 h-8 mb-3 rounded-full border-2 border-[#4f46e5]/20 border-t-[#4f46e5] animate-spin"></div>
                        <p className="text-sm font-semibold">
                          {isLo ? "ກຳລັງໂຫຼດຂໍ້ມູນ..." : "Loading data..."}
                        </p>
                        <p className="text-xs mt-1">
                          {isLo
                            ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ"
                            : "Fetching from database"}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : filingRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className={`py-16 text-center text-sm text-[#94a3b8] ${font}`}
                    >
                      {isLo ? "ບໍ່ພົບຂໍ້ມູນ" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  filingRows.map((r, idx) => (
                    <tr
                      key={r.id}
                      className="transition-colors hover:bg-[#fef2f2]/50 dark:hover:bg-[#2a0a0a]/30"
                    >
                      <td className="px-3 py-3 text-[#94a3b8] text-xs">
                        {(page - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#64748b] whitespace-nowrap">
                        {r.tin}
                      </td>
                      <td className={`px-3 py-3 max-w-[260px] ${font}`}>
                        <Link href={`/company-management/${r.tin}`}>
                          <p className="text-xs font-medium text-[#4f46e5] dark:text-[#818cf8] truncate hover:underline cursor-pointer">
                            {r.nameLao || r.tin}
                          </p>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-xs font-bold text-[#4f46e5] ">
                        {r.barcd ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#eef2ff] rounded-lg text-[11px]">
                            {r.barcd}
                          </span>
                        ) : (
                          <span className="text-[#94a3b8]">-</span>
                        )}
                      </td>
                      <td className={`px-3 py-3 ${font}`}>
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#fef2f2] text-[#dc2626] border border-[#fecaca] whitespace-nowrap"
                          title={r.filingType || r.accCdNm || "-"}
                        >
                          {r.filingType || r.accCdNm || "-"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ">
                        {r.taxCode || "-"}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ">
                        {r.paymentRef || "-"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-right">
                        <p className="text-xs font-bold text-[#1e293b] dark:text-white ">
                          {fmtLakFullNum(r.payAmt)} {isLo ? "ກີບ" : "LAK"}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] ">
                          {fmtUsd(r.payAmt)}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#64748b]  whitespace-nowrap">
                        {formatLaoDate(r.paymentDate) || "-"}
                      </td>
                      <td
                        className={`px-3 py-3 text-xs text-[#94a3b8] ${font} max-w-[180px]`}
                      >
                        <span className="truncate block" title={r.detail}>
                          {r.detail || "-"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
            <span className={`text-xs text-[#64748b] ${font}`}>
              {isLo ? "ໜ້າ" : "Page"} {page} / {filingMeta.pages} ·{" "}
              {filingMeta.total.toLocaleString()}{" "}
              {isLo ? "ລາຍ" : "records"}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] disabled:opacity-40 transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
              {Array.from(
                { length: Math.min(filingMeta.pages, 5) },
                (_, i) => i + 1,
              ).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg border text-xs font-semibold transition-colors ${p === page ? "bg-[#dc2626] border-[#dc2626] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#fef2f2]"}`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() =>
                  setPage((p) => Math.min(filingMeta.pages, p + 1))
                }
                disabled={page === filingMeta.pages}
                className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] disabled:opacity-40 transition-colors"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
