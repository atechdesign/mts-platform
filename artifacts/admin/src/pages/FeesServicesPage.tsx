import { useState, useRef, useEffect, useMemo } from "react";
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
import { useBcelRate } from "@/hooks/useBcelRate";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import { useQuery } from "@tanstack/react-query";
import {
  SearchIcon,
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
  PrinterIcon,
  ReceiptIcon,
  WrenchIcon,
  MonitorIcon,
  DollarSignIcon,
  CheckCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  XIcon,
  CalendarIcon,
  FilterIcon,
  LayersIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { fmtLAKShort, fmtLAKFull } from "@/lib/currencyFormat";
import { isGovRevenueServiceRow } from "@/lib/govRevenueCategoryFilters";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";

/* ── Constants ────────────────────────────────────────────────────────────── */
const font = "";
const PAGE_SIZE = 10;
const fmtLak = (kip: number) => fmtLAKShort(kip).replace(/\s*ກີບ$/, "");
const fmtLakFull = (kip: number) => fmtLAKFull(kip);
const fmtUsd = (kip: number, rate: number) => {
  const usd = kip / rate;
  return `${usd.toLocaleString("en-US", { minimumFractionDigits: usd % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

/* ── Types ────────────────────────────────────────────────────────────────── */
const TAB_TYPE_LABELS: Record<
  "admin" | "technical" | "digital",
  { lo: string; color: string; bg: string }
> = {
  admin: { lo: "ຄ່າທຳນຽມ", color: "#4f46e5", bg: "#eef2ff" },
  technical: { lo: "ຄ່າບໍລິການ", color: "#059669", bg: "#dcfce7" },
  digital: { lo: "ດິຈິຕອລ", color: "#0ea5e9", bg: "#e0f2fe" },
};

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

type FeeStatus = "paid" | "pending" | "overdue";
type FeeTab = "all" | "admin" | "technical" | "digital";

/* ── Helper Components ────────────────────────────────────────────────────── */
function StatusBadge({ status }: { status: FeeStatus }) {
  const cfg: Record<FeeStatus, { label: string; cls: string }> = {
    paid: { label: "ຊຳລະແລ້ວ", cls: "bg-[#dcfce7] text-[#15803d]" },
    pending: { label: "ລໍຖ້າກວດສອບ", cls: "bg-[#fef9c3] text-[#a16207]" },
    overdue: { label: "ຄ້າງຊຳລະ", cls: "bg-[#fee2e2] text-[#dc2626]" },
  };
  const { label, cls } = cfg[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${font} ${cls}`}
    >
      {label}
    </span>
  );
}

function RowActionsMenu({ rowId }: { rowId: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);
  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 flex items-center justify-center rounded-[12px] border border-[#dedcff] dark:border-[#312e5f] bg-white dark:bg-[#16192a] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
        data-testid={`action-btn-${rowId}`}
      >
        <MoreVerticalIcon className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-50 w-52 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl overflow-hidden">
          {[
            { icon: PencilIcon, label: "ແກ້ໄຂ", cls: "text-[#4f46e5]" },
            { icon: Trash2Icon, label: "ລຶບ", cls: "text-[#dc2626]" },
            {
              icon: PrinterIcon,
              label: "ພິມໃບຮັບເງິນດີຈິຕອລ",
              cls: "text-[#059669]",
            },
          ].map(({ icon: Icon, label, cls }) => (
            <button
              key={label}
              onClick={() => setOpen(false)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#f8faff] dark:hover:bg-[#22253a] transition-colors ${font} ${cls}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  usdValue,
  icon: Icon,
  color,
  sub,
  rate = 21_000,
  period,
}: {
  title: string;
  usdValue: number;
  icon: LucideIcon;
  color: string;
  sub?: string;
  rate?: number;
  period?: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-5 py-4 flex items-start gap-4">
      <div
        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
        style={{ background: color + "1a" }}
      >
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div className="flex flex-col min-w-0">
        <div className="flex flex-col gap-1 min-w-0">
          <span
            className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
          >
            {title}
          </span>
          {period && <PeriodBadge label={period} />}
        </div>
        <span className="font-extrabold text-xl text-[#1e293b] dark:text-white tabular-nums  tracking-tight leading-none mt-1">
          {fmtLak(usdValue)}
          <span className={`text-sm font-semibold text-[#94a3b8] ml-1 ${font}`}>
            ກີບ
          </span>
        </span>
        <span className={`text-xs text-[#64748b] dark:text-[#94a3b8]  mt-0.5`}>
          ≈ {fmtUsd(usdValue, rate)}
          {sub && <span className={`ml-2 ${font}`}>{sub}</span>}
        </span>
      </div>
    </div>
  );
}

/* ── API types ────────────────────────────────────────────────────────────── */
interface FilingRow {
  id: number;
  barcd?: string;
  tin: string;
  nameLao?: string;
  payAmt: number;
  paymentDate?: string;
  filingType?: string;
  paymentRef?: string;
  accCdNm?: string;
  taxCode?: string;
}

interface FilingTypeRow {
  filingType: string;
  records: number;
  totalAmount: number;
}

/* ── Main Page ────────────────────────────────────────────────────────────── */
const TABS: { id: FeeTab; label: string; icon: LucideIcon; color: string }[] = [
  { id: "all", label: "ທັງໝົດ", icon: LayersIcon, color: "#64748b" },
  { id: "admin", label: "ຄ່າທຳນຽມ", icon: ReceiptIcon, color: "#4f46e5" },
  {
    id: "technical",
    label: "ຄ່າບໍລິການເຕັກນິກ",
    icon: WrenchIcon,
    color: "#059669",
  },
  {
    id: "digital",
    label: "ບໍລິການດິຈິຕອລ",
    icon: MonitorIcon,
    color: "#0ea5e9",
  },
];

/* ── Split-module config (Fees vs Services) ──
   The fees bucket carries several account-code families. /services derives
   rows from current LaoFIDA service-like codes (832 survey/exploration and
   837 technical revenue) while /fees-services keeps the full fees bucket. */
// paymentDate is stored "YYYYMMDD"; the API's ISO date filter drops everything,
// so the split pages filter by date on the client.
function feesYmdInt(d?: string): number | null {
  if (!d) return null;
  const s = String(d).replace(/-/g, "").trim();
  return /^\d{8}$/.test(s) ? parseInt(s, 10) : null;
}
function feesDateToYmdInt(date?: Date | null): number | null {
  if (!date) return null;
  return (
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  );
}

export function FeesServicesPage({
  serviceMode = false,
}: {
  serviceMode?: boolean;
} = {}) {
  const USD_TO_LAK = useBcelRate();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  // Date range filter — the single source of truth for the period. We send
  // real ?startDate/?endDate (day precision) to the API instead of just a year,
  // so a single-day / partial-month selection actually narrows the data.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const { startDate, endDate } = dateRangeToQueryParams(dateRange);
  const periodLabel = formatPeriodLabel(dateRange, isLo);
  const [page, setPage] = useState(1);

  /* ── Real API data ── */
  const [filingRows, setFilingRows] = useState<FilingRow[]>([]);
  const [filingMeta, setFilingMeta] = useState<{
    total: number;
    pages: number;
    page: number;
  }>({ total: 0, pages: 1, page: 1 });
  const { data: aggSummary } = useQuery<any>({
    queryKey: ["/api/gov-revenue/fees/summary", startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams();
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/fees/summary?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: rawFees = [], isLoading: loading } = useQuery<any[]>({
    // The Services page derives everything from the scoped rows on the client
    // (server /summary is combined and its date filter is broken), so it pulls
    // the full set once and filters by category + date locally.
    queryKey: serviceMode
      ? ["/api/gov-revenue/fees", "service", search]
      : ["/api/gov-revenue/fees", search, startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams({ limit: serviceMode ? "10000" : "500" });
      if (search.trim()) q.set("search", search.trim());
      if (!serviceMode) {
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);
      }
      const res = await fetch(`/api/gov-revenue/fees?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    }
  });

  /* ── Service-scoped view (split module) ──
     When serviceMode is on, derive KPIs / breakdown / monthly / top-companies
     from just the service-like rows in the fees bucket. */
  const scopedFees = useMemo(() => {
    if (!serviceMode) return rawFees;
    const startInt =
      dateRange.preset === "all_time" ? null : feesDateToYmdInt(dateRange.start);
    const endInt =
      dateRange.preset === "all_time" ? null : feesDateToYmdInt(dateRange.end);
    return rawFees.filter((r: any) => {
      if (!isGovRevenueServiceRow(r)) return false;
      const d = feesYmdInt(r.paymentDate);
      if (d != null) {
        if (startInt != null && d < startInt) return false;
        if (endInt != null && d > endInt) return false;
      }
      return true;
    });
  }, [rawFees, serviceMode, dateRange]);
  const serviceDerived = useMemo(() => {
    if (!serviceMode) return null;
    let amount = 0;
    const tins = new Set<string>();
    const byCat = new Map<string, { records: number; totalAmount: number }>();
    const byMonth = new Map<number, { records: number; actual: number }>();
    const byCompany = new Map<
      string,
      { tin: string; companyName: string | null; amount: number; count: number }
    >();
    for (const r of scopedFees as any[]) {
      const amt = Number(r.amount ?? r.payAmt ?? 0);
      amount += amt;
      const tin = r.tin ? String(r.tin) : null;
      if (tin) tins.add(tin);
      const cat = String(r.categoryName ?? "").trim() || "(ບໍ່ລະບຸ)";
      const c = byCat.get(cat) || { records: 0, totalAmount: 0 };
      c.records += 1;
      c.totalAmount += amt;
      byCat.set(cat, c);
      const ymd = feesYmdInt(r.paymentDate);
      const mn = ymd ? Math.floor((ymd % 10000) / 100) : 0;
      if (mn >= 1 && mn <= 12) {
        const cm = byMonth.get(mn) || { records: 0, actual: 0 };
        cm.records += 1;
        cm.actual += amt;
        byMonth.set(mn, cm);
      }
      if (tin) {
        const cc = byCompany.get(tin) || {
          tin,
          companyName: r.companyName ?? r.nameLao ?? null,
          amount: 0,
          count: 0,
        };
        cc.amount += amt;
        cc.count += 1;
        byCompany.set(tin, cc);
      }
    }
    return {
      amount,
      count: scopedFees.length,
      companies: tins.size,
      byCat,
      byMonth,
      topCompanies: Array.from(byCompany.values()).sort(
        (a, b) => b.amount - a.amount,
      ),
    };
  }, [serviceMode, scopedFees]);

  const filingTypes = useMemo<FilingTypeRow[]>(
    () =>
      serviceDerived
        ? Array.from(serviceDerived.byCat.entries()).map(([cat, v]) => ({
            filingType: cat,
            records: v.records,
            totalAmount: v.totalAmount,
          }))
        : ((aggSummary?.byCategory ?? []) as { category: string; amount: number; count: number }[])
            .map((c) => ({ filingType: c.category, records: c.count, totalAmount: c.amount })),
    [aggSummary, serviceDerived],
  );
  const apiTotals = useMemo(
    () =>
      serviceDerived
        ? {
            totalAmountKip: serviceDerived.amount,
            totalRecords: serviceDerived.count,
            companies: serviceDerived.companies,
          }
        : {
            totalAmountKip: Number(aggSummary?.totals?.amount ?? 0),
            totalRecords: Number(aggSummary?.totals?.count ?? 0),
            companies: Number(aggSummary?.totals?.companies ?? 0),
          },
    [aggSummary, serviceDerived],
  );
  const monthlyFeeData = useMemo(() => {
    const m = new Map<number, { records: number; actual: number }>();
    if (serviceDerived) {
      for (const [mn, v] of serviceDerived.byMonth.entries()) m.set(mn, { ...v });
    } else {
      for (const r of (aggSummary?.byMonth ?? []) as { month: string; amount: number; count: number }[]) {
        const mn = parseInt(r.month.slice(5, 7), 10);
        if (!mn) continue;
        const cur = m.get(mn) || { records: 0, actual: 0 };
        cur.records += r.count;
        cur.actual += r.amount;
        m.set(mn, cur);
      }
    }
    return Array.from(m.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([mn, v]) => ({ month: MONTH_LABELS[mn] ?? String(mn), records: v.records, actual: Math.round(v.actual / 1_000_000_000) }));
  }, [aggSummary, serviceDerived]);
  const top10Data = useMemo(
    () =>
      serviceDerived
        ? serviceDerived.topCompanies
            .slice(0, 10)
            .map((c) => ({ tin: c.tin, nameLao: c.companyName ?? "-", totalPaid: c.amount, records: c.count }))
        : ((aggSummary?.topCompanies ?? []) as { tin: string; companyName: string | null; amount: number; count: number }[])
            .map((c) => ({ tin: c.tin, nameLao: c.companyName ?? "-", totalPaid: c.amount, records: c.count })),
    [aggSummary, serviceDerived],
  );

  const categoryOptions = useMemo(() => {
    const categories = ((aggSummary?.byCategory ?? []) as { category: string }[])
      .map((c) => c.category)
      .filter((v) => v && v !== "(ບໍ່ລະບຸ)")
      .sort((a, b) => a.localeCompare(b));
    return [
      { value: "", label: "ທຸກໝວດ" },
      ...categories.map((value) => ({ value, label: value })),
    ];
  }, [aggSummary]);

  const filteredFees = useMemo(() => {
    const base = serviceMode ? scopedFees : rawFees;
    if (!categoryFilter) return base;
    // The dropdown options come from byCategory (= DB category_name, btrim'd),
    // so match each row's categoryName. The fees API has no filingType field,
    // so the old `filingType || categoryName` only worked by accident via the
    // fallback — match categoryName explicitly.
    return base.filter(
      (r: any) => String(r.categoryName ?? "").trim() === categoryFilter,
    );
  }, [rawFees, scopedFees, serviceMode, categoryFilter]);

  useEffect(() => {
    setFilingRows(
      filteredFees.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r: any) => ({
        id: r.id,
        barcd: r.barcode,
        tin: r.tin,
        nameLao: r.companyName || r.nameLao,
        payAmt: Number(r.amount || r.payAmt || 0),
        paymentDate: r.paymentDate,
        filingType: r.categoryName,
        paymentRef: r.paymentRef,
        accCdNm: r.accCdNm,
        taxCode: r.taxCode,
      }))
    );
    setFilingMeta({
      total: filteredFees.length,
      pages: Math.max(1, Math.ceil(filteredFees.length / PAGE_SIZE)),
      page,
    });
  }, [filteredFees, page]);

  // (charts/donut/top-10/totals now derived from the server summary above)



  /* ── Derived from filing-by-type for KPI ── */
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
  const topTypes = useMemo(() => filingTypes.slice(0, 8), [filingTypes]);
  const donutData = useMemo(() => {
    const colors = [
      "#4f46e5",
      "#0d9488",
      "#0891b2",
      "#d97706",
      "#dc2626",
      "#8b5cf6",
      "#059669",
      "#f59e0b",
    ];
    return topTypes.map((t, i) => ({
      name: t.filingType,
      value: t.totalAmount,
      color: colors[i % colors.length],
    }));
  }, [topTypes]);

  return (
    <div
      className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[80px] px-4 pb-6 md:px-6 ${font}`}
    >
      {/* ── Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-[#eef2ff] dark:bg-[#1e1b3a] flex items-center justify-center">
              <LayersIcon className="w-4 h-4 text-[#4f46e5]" />
            </div>
            <h1
              className={`text-xl font-bold text-[#1e293b] dark:text-white ${font}`}
            >
              {serviceMode
                ? isLo
                  ? "ໂມດູນຄ່າບໍລິການ"
                  : "Services Module"
                : isLo
                  ? "ໂມດູນຄ່າທຳນຽມ"
                  : "Fees Module"}
            </h1>
          </div>
          <p className={`text-sm text-[#64748b] dark:text-[#94a3b8] ${font}`}>
            {serviceMode
              ? isLo
                ? "ຕິດຕາມຄ່າບໍລິການທັງໝົດ"
                : "Track all service charges"
              : isLo
                ? "ຕິດຕາມຄ່າທຳນຽມທັງໝົດ"
                : "Track all administrative fees"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BcelRateWidget />
        </div>
      </div>

      {/* ── Search & Filter Card ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5 mb-5">
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-0.5">
            <SearchIcon className="w-4 h-4 text-[#4f46e5]" />
            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
              {isLo ? "ຄົ້ນຫາຂໍ້ມູນ" : "Search Data"}
            </h3>
          </div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] pl-6">
            {isLo
              ? "ຄົ້ນຫາ ບໍລິສັດ ຫຼື ໝວດຄ່າທຳນຽມ ໄດ້ທັນທີ"
              : "Instantly search by company or fee category"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isLo ? "ຄົ້ນຫາ ບໍລິສັດ, ເລກໃບບິນ..." : "Search company, invoice number..."}
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10 transition-all"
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
          {!serviceMode && (
            <DropdownFilter
              value={categoryFilter}
              options={categoryOptions}
              onChange={(v) => {
                setCategoryFilter(v);
                setPage(1);
              }}
              icon={FilterIcon}
            />
          )}
          {(search || dateRange.preset !== "this_year" || categoryFilter) && (
            <button
              onClick={() => {
                setSearch("");
                setDateRange(computePreset("this_year"));
                setCategoryFilter("");
                setPage(1);
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#ef4444] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#2a0a0a] hover:bg-[#fee2e2] transition-colors"
            >
              <XIcon className="w-3.5 h-3.5" />
              {isLo ? "ລ້າງ Filter" : "Clear Filter"}
            </button>
          )}
        </div>
      </div>

      {/* ── Summary KPI Cards (Real Data) ── */}
      <p
        className={`text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3 ${font}`}
      >
        {isLo ? "ສະຫຼຸບຂໍ້ມູນຫຼັກ" : "Key Data Summary"}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {/* Card 1 — Total Revenue */}
        <div
          className="bg-gradient-to-br from-[#0d9488] to-[#0891b2] rounded-2xl px-5 py-4 text-white"
          data-testid="card-kpi-total-revenue"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <span className={`text-xs text-teal-100 ${font}`}>
                {isLo ? "ຍອດລວມທັງໝົດ (Total Revenue)" : "Total Revenue"}
              </span>
              {periodLabel && (
                <PeriodBadge label={periodLabel} className="self-start" />
              )}
              <p className="font-extrabold text-2xl mt-1 tabular-nums  leading-tight">
                {fmtLak(totalAmountKip)} {isLo ? "ກີບ" : "LAK"}
              </p>
              <p className="text-xs text-teal-200  mt-0.5">
                {fmtUsd(totalAmountKip, USD_TO_LAK)}
              </p>
            </div>
            <div className="p-2 bg-white/20 rounded-xl shrink-0">
              <DollarSignIcon className="w-5 h-5 text-white" />
            </div>
          </div>
          <div className="flex items-center gap-1 mt-3 pt-2 border-t border-white/20">
            <TrendingUpIcon className="w-4 h-4 text-teal-200" />
            <span className={`text-xs text-teal-200 ${font}`}>
              {filingTypes.length} {isLo ? "ປະເພດພາສີ" : "tax types"}
            </span>
          </div>
        </div>

        {/* Card 2 — Service Count */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-5 py-4"
          data-testid="card-kpi-service-count"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {isLo ? "ຈຳນວນໃບຊຳລະ (Records)" : "Number of Records"}
              </span>
              {periodLabel && (
                <PeriodBadge label={periodLabel} className="self-start" />
              )}
              <p className="font-extrabold text-2xl text-[#0d9488] mt-1 tabular-nums  leading-tight">
                {filingMeta.total > 0 ? filingMeta.total.toLocaleString() : "-"}
              </p>
              <p className={`text-xs text-[#94a3b8] mt-0.5 ${font}`}>
                {loading
                  ? isLo
                    ? "ກຳລັງດຶງຂໍ້ມູນ..."
                    : "Loading data..."
                  : `${isLo ? "ຈາກຖານຂໍ້ມູນ" : "From database"}`}
              </p>
            </div>
            <div className="p-2 bg-[#ccfbf1] dark:bg-[#042f2e] rounded-xl shrink-0">
              <ReceiptIcon className="w-5 h-5 text-[#0d9488]" />
            </div>
          </div>
          <div className="flex items-center gap-1 mt-3 pt-2 border-t border-[#f1f5f9] dark:border-[#2d3348]">
            <TrendingUpIcon className="w-4 h-4 text-[#0d9488]" />
            <span className={`text-xs text-[#94a3b8] ${font}`}>
              {totalRecordsAll.toLocaleString()} {isLo ? "ລາຍ ທຸກໝວດ" : "records · all categories"}
            </span>
          </div>
        </div>

        {/* Card 3 — Avg Transaction Value */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-5 py-4"
          data-testid="card-kpi-avg-transaction"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {isLo ? "ສະເລ່ຍຕໍ່ລາຍ" : "Average per Record"}
              </span>
              {periodLabel && (
                <PeriodBadge label={periodLabel} className="self-start" />
              )}
              <p className="font-extrabold text-2xl text-[#0891b2] mt-1 tabular-nums  leading-tight">
                {totalRecordsAll > 0
                  ? fmtLak(totalAmountKip / totalRecordsAll)
                  : "-"}
              </p>
              <p className={`text-xs text-[#94a3b8] mt-0.5 `}>
                {totalRecordsAll > 0
                  ? `≈ ${fmtUsd(totalAmountKip / totalRecordsAll, USD_TO_LAK)} ${isLo ? "ຕໍ່ຄັ້ງ" : "per record"}`
                  : isLo
                    ? "ກີບ / ຄັ້ງ"
                    : "LAK / record"}
              </p>
            </div>
            <div className="p-2 bg-[#e0f2fe] dark:bg-[#082f49] rounded-xl shrink-0">
              <TrendingUpIcon className="w-5 h-5 text-[#0891b2]" />
            </div>
          </div>
          <div className="flex items-center gap-1 mt-3 pt-2 border-t border-[#f1f5f9] dark:border-[#2d3348]">
            <TrendingUpIcon className="w-4 h-4 text-[#0891b2]" />
            <span className={`text-xs text-[#94a3b8] ${font}`}>
              {isLo ? "ຈາກຖານຂໍ້ມູນຕົວຈິງ" : "From actual database"}
            </span>
          </div>
        </div>

        {/* Card 4 — Filing Types */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-5 py-4"
          data-testid="card-kpi-collection-rate"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {isLo ? "ປະເພດພາສີ (Filing Types)" : "Filing Types"}
              </span>
              {periodLabel && (
                <PeriodBadge label={periodLabel} className="self-start" />
              )}
              <p className="font-extrabold text-2xl text-[#059669] mt-1 tabular-nums  leading-tight">
                {filingTypes.length}
              </p>
              <p className={`text-xs text-[#94a3b8] mt-0.5 ${font}`}>
                {isLo ? "ປະເພດ ທີ່ເກັບໄດ້" : "types collected"}
              </p>
            </div>
            <div className="p-2 bg-[#dcfce7] dark:bg-[#052e16] rounded-xl shrink-0">
              <CheckCircleIcon className="w-5 h-5 text-[#059669]" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-[#f1f5f9] dark:border-[#2d3348]">
            <div className="flex justify-between mb-1">
              <span className={`text-xs text-[#64748b] ${font}`}>
                {isLo ? "ປະເພດຫຼັກ" : "Main Types"}
              </span>
              <span className="text-xs text-[#059669] font-bold">
                {filingTypes
                  .slice(0, 3)
                  .map((t) => t.filingType?.slice(0, 8))
                  .join(", ")}
              </span>
            </div>
            <div className="h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#059669] to-[#34d399] rounded-full"
                style={{ width: `${Math.min(100, filingTypes.length * 10)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Analytics ── */}
      <p
        className={`text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3 ${font}`}
      >
        {isLo ? "ການວິເຄາະ Analytics" : "Analytics"}
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-5">
        {/* Monthly Trend ── BarChart (Dual Axis) */}
        <div className="lg:col-span-8 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3
              className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
            >
              {isLo
                ? "ລາຍການຊຳລະຕໍ່ເດືອນ (Monthly Filings)"
                : "Monthly Filings"}
            </h3>
            <PeriodBadge label={periodLabel} />
          </div>
          <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
            {isLo
              ? "ຈຳນວນລາຍການ ແລະ ຍອດເງິນ (ຄ່າທຳນຽມ/ບໍລິການ) ລາຍເດືອນ"
              : "Number of records and fees/services amount per month"}
          </p>
          {monthlyFeeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={monthlyFeeData}
                margin={{ top: 5, right: 5, left: -15, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v) => `${v}${isLo ? "ຕ" : "B"}`}
                />
                <Tooltip
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(v: number, name: string) => [
                    name === "actual"
                      ? `${v.toLocaleString()} ${isLo ? "ຕື້ກີບ" : "billion LAK"}`
                      : `${v.toLocaleString()} ${isLo ? "ລາຍການ" : "records"}`,
                    name === "actual"
                      ? isLo
                        ? "ຍອດ"
                        : "Amount"
                      : isLo
                        ? "ລາຍການ"
                        : "Records",
                  ]}
                />
                <Legend
                  iconSize={8}
                  formatter={(value: string) => (
                    <span className={`text-[10px] ${font}`}>
                      {value === "actual"
                        ? isLo
                          ? "ຍອດ"
                          : "Amount"
                        : isLo
                          ? "ລາຍການ"
                          : "Records"}
                    </span>
                  )}
                />
                <Bar
                  yAxisId="left"
                  dataKey="records"
                  fill="#4f46e5"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey="actual"
                  fill="#10b981"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[240px] flex items-center justify-center text-[#94a3b8] text-sm">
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

        {/* Donut — Revenue by Filing Type */}
        <div className="lg:col-span-4 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 text-center">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3
              className={`text-sm font-bold text-[#1e293b] dark:text-white text-left ${font}`}
            >
              {isLo
                ? "ສັດສ່ວນລາຍຮັບຕາມໝວດ"
                : "Revenue by Category"}
            </h3>
            <PeriodBadge label={periodLabel} />
          </div>
          <p className={`text-xs text-[#94a3b8] mb-3 text-left ${font}`}>
            Filing Type Composition
          </p>
          {donutData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  dataKey="value"
                  nameKey="name"
                  paddingAngle={2}
                >
                  {donutData.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number, name: string) => [
                    fmtLakFull(v),
                    name,
                  ]}
                  contentStyle={{ fontSize: 11, borderRadius: 10 }}
                />
                <Legend
                  iconSize={8}
                  formatter={(value: string) => (
                    <span className={`text-[10px] ${font}`}>{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col h-48 items-center justify-center text-sm text-[#94a3b8] dark:text-[#64748b] gap-2">
              <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-50" />
              <span>
                {isLo
                  ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..."
                  : "Loading from database..."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Top Filing Types Table & Top 10 Companies Table Stacked ── */}
      <div className="space-y-5 mb-5">
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-top-services"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#0d9488]" />
              <h2
                className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "ລາຍຮັບຕາມປະເພດ (Revenue by Filing Type)"
                  : "Revenue by Filing Type"}
              </h2>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-bold text-[#0d9488] bg-[#ccfbf1] rounded-full ">
              TOP 10
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[#f0fdfa] dark:bg-[#042f2e] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {[
                    "ລຳດັບ",
                    "ປະເພດພາສີ",
                    "ຈຳນວນລາຍ",
                    "ຍອດລວມ (ກີບ)",
                    "ສັດສ່ວນ %",
                  ].map((h, i) => (
                    <th
                      key={h}
                      // Amount column (ຍອດລວມ ກີບ = index 3) right-aligned to match its right-aligned cell.
                      className={`px-4 py-3 ${i === 3 ? "text-right" : "text-left"} text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] ${font}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0fdfa] dark:divide-[#1e293b]">
                {filingTypes.slice(0, 10).map((ft, idx) => {
                  const total = filingTypes.reduce(
                    (s, x) => s + x.totalAmount,
                    0,
                  );
                  const pct =
                    total > 0 ? Math.round((ft.totalAmount / total) * 100) : 0;
                  const colors = [
                    "#0d9488",
                    "#0891b2",
                    "#4f46e5",
                    "#d97706",
                    "#dc2626",
                    "#8b5cf6",
                    "#059669",
                    "#f59e0b",
                    "#6366f1",
                    "#0ea5e9",
                  ];
                  const color = colors[idx % colors.length];
                  return (
                    <tr
                      key={ft.filingType}
                      className="hover:bg-[#f0fdfa] dark:hover:bg-[#0a2922] transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold  text-white"
                          style={{
                            backgroundColor: idx < 3 ? color : "#94a3b8",
                          }}
                        >
                          {idx + 1}
                        </div>
                      </td>
                      <td
                        className={`px-4 py-3 text-sm text-[#1e293b] dark:text-white font-medium ${font} max-w-[220px]`}
                      >
                        {ft.filingType}
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-[#0d9488] ">
                        {ft.records.toLocaleString()} {isLo ? "ລາຍ" : "records"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="text-xs font-bold text-[#1e293b] dark:text-white  tabular-nums">
                          {fmtLak(ft.totalAmount)} {isLo ? "ກີບ" : "LAK"}
                        </p>
                        <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                          {fmtUsd(ft.totalAmount, USD_TO_LAK)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: color,
                              }}
                            />
                          </div>
                          <span className="text-xs font-bold  text-[#64748b]">
                            {pct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filingTypes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10">
                      {loading ? (
                        <div
                          className={`flex flex-col items-center justify-center text-[#64748b] dark:text-[#94a3b8] ${font}`}
                        >
                          <div className="w-6 h-6 mb-2 rounded-full border-2 border-[#4f46e5]/20 border-t-[#4f46e5] animate-spin"></div>
                          <p className="text-sm font-semibold">
                            {isLo
                              ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..."
                              : "Loading from database..."}
                          </p>
                        </div>
                      ) : (
                        <div
                          className={`text-center text-[#94a3b8] text-sm ${font}`}
                        >
                          {isLo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Top 10 Companies Table ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "10 ບໍລິສັດ ຊຳລະຫຼາຍທີ່ສຸດ (Top 10 Contributors)"
                  : "Top 10 Contributors"}
              </h3>
              <p className={`text-xs text-[#94a3b8] ${font}`}>
                {isLo
                  ? "ຈັດລຽງຕາມຍອດຊຳລະລາຍປີ"
                  : "Sorted by annual payment amount"}
              </p>
            </div>
            <span className="px-2.5 py-1 bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white text-[10px] font-bold rounded-full">
              TOP 10
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr
                  className={`bg-[#eef2ff] dark:bg-[#1a1b3a] text-[#64748b] dark:text-[#94a3b8] text-xs ${font}`}
                >
                  <th className="text-center px-3 py-2.5 font-medium w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left px-3 py-2.5 font-medium hidden sm:table-cell w-[140px]">
                    TIN
                  </th>
                  <th className="text-left px-3 py-2.5 font-medium">
                    {isLo ? "ຊື່ບໍລິສັດ" : "Company"}
                  </th>
                  <th className="text-right px-3 py-2.5 font-medium hidden md:table-cell">
                    {isLo ? "ລາຍການ" : "Records"}
                  </th>
                  <th className="text-right px-3 py-2.5 font-medium">
                    {isLo ? "ຍອດ (ກີບ)" : "Amount (LAK)"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
                {top10Data.map((row, idx) => {
                  const rank = idx + 1;
                  return (
                    <tr
                      key={row.tin}
                      className="hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]/30 dark:hover:bg-[#1e2235] transition-colors"
                    >
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold ${rank <= 3 ? "bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] text-white" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"}`}
                        >
                          {rank}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[#64748b] text-xs hidden sm:table-cell whitespace-nowrap">
                        {row.tin}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-semibold text-[#1e293b] dark:text-white max-w-[260px] ${font}`}
                      >
                        <Link
                          href={`/company-management/${row.tin}`}
                          className="truncate text-xs hover:text-[#4f46e5] hover:underline block"
                        >
                          {row.nameLao || row.tin}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#64748b] text-xs  hidden md:table-cell tabular-nums">
                        {row.records.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <p className="font-bold text-[#1e293b] dark:text-white text-xs  tabular-nums">
                          {fmtLak(row.totalPaid)}
                        </p>
                        <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                          {fmtUsd(row.totalPaid, USD_TO_LAK)}
                        </p>
                      </td>
                    </tr>
                  );
                })}
                {top10Data.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className={`text-center py-8 text-xs text-[#94a3b8] ${font}`}
                    >
                      {isLo ? "ກຳລັງໂຫລດ…" : "Loading…"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Filing Records Table (Real Data) ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <div>
            <h3
              className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
            >
              {isLo ? "ລາຍການຊຳລະ (Filing Records)" : "Filing Records"}
            </h3>
            <p className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}>
              {filingMeta.total.toLocaleString()}{" "}
              {isLo ? "ລາຍການທັງໝົດ" : "total records"}
            </p>
          </div>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={isLo ? "ຄົ້ນຫາ TIN, ບໍລິສັດ..." : "Search TIN, company..."}
              className={`pl-8 pr-3 py-1.5 text-sm border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] rounded-xl outline-none focus:ring-2 focus:ring-[#4f46e5]/30 w-52 ${font}`}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a]">
                {(isLo
                  ? [
                    { label: "#", nowrap: false },
                    { label: "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)", nowrap: true },
                    { label: "ຊື່ບໍລິສັດ (ລາວ/ອັງກິດ)", nowrap: false },
                    { label: "Barcode", nowrap: false },
                    { label: "Tax Code", nowrap: false },
                    { label: "ປະເພດພາສີ", nowrap: false },
                    { label: "ຕົວເລກອ້າງອີງ", nowrap: false },
                    { label: "ຍອດຊຳລະ (ກີບ)", nowrap: false },
                    { label: "ວັນທີ", nowrap: false },
                  ]
                  : [
                    { label: "#", nowrap: false },
                    { label: "TIN", nowrap: true },
                    { label: "Company (LO/EN)", nowrap: false },
                    { label: "Barcode", nowrap: false },
                    { label: "Tax Code", nowrap: false },
                    { label: "Filing Type", nowrap: false },
                    { label: "Reference", nowrap: false },
                    { label: "Amount (LAK)", nowrap: false },
                    { label: "Date", nowrap: false },
                  ]
                ).map((h, i) => (
                  <th
                    key={h.label}
                    // Amount column (ຍອດຊຳລະ ກີບ = index 7) right-aligned to match its right-aligned cell.
                    className={`px-3 py-3 ${i === 7 ? "text-right" : "text-left"} text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide ${h.nowrap ? "whitespace-nowrap" : ""} ${font}`}
                  >
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#2d3348]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-16">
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
                    colSpan={9}
                    className={`py-10 text-center text-[#94a3b8] text-sm ${font}`}
                  >
                    {isLo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                  </td>
                </tr>
              ) : (
                filingRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                    data-testid={`row-filing-${row.id}`}
                  >
                    <td className={`px-3 py-3 text-[#94a3b8] text-xs ${font}`}>
                      {(page - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                      {row.tin}
                    </td>
                    <td
                      className={`px-3 py-3 text-xs font-medium ${font} max-w-[260px]`}
                    >
                      <Link href={`/company-management/${row.tin}`}>
                        <p className="truncate text-[#4f46e5] dark:text-[#818cf8] hover:underline cursor-pointer">
                          {row.nameLao || row.tin}
                        </p>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-xs text-[#4f46e5] font-bold ">
                      {row.barcd ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#eef2ff] rounded-lg text-[11px]">
                          {row.barcd}
                        </span>
                      ) : (
                        <span className="text-[#94a3b8]">-</span>
                      )}
                    </td>
                    <td
                      className={`px-3 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ${font} max-w-[120px]`}
                    >
                      <span className="truncate block">
                        {row.taxCode || row.accCdNm || "-"}
                      </span>
                    </td>
                    <td className={`px-3 py-3 ${font}`}>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#eef2ff] text-[#4f46e5]">
                        {row.filingType || "-"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ">
                      {row.paymentRef || "-"}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <p className="font-bold text-[#1e293b] dark:text-white  text-xs tabular-nums">
                        {fmtLak(row.payAmt)} {isLo ? "ກີບ" : "LAK"}
                      </p>
                      <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                        {fmtUsd(row.payAmt, USD_TO_LAK)}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-[#64748b] text-xs  whitespace-nowrap">
                      {formatLaoDate(row.paymentDate) || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div
          className={`flex items-center justify-between gap-3 px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
        >
          <span>
            {isLo ? "ໜ້າ" : "Page"} {page} / {filingMeta.pages} ·{" "}
            {filingMeta.total.toLocaleString()} {isLo ? "ລາຍການ" : "records"}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center text-[#64748b] hover:bg-[#f8faff] disabled:opacity-40 transition-colors"
            >
              <ChevronLeftIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(filingMeta.pages, p + 1))}
              disabled={page === filingMeta.pages}
              className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center text-[#64748b] hover:bg-[#f8faff] disabled:opacity-40 transition-colors"
            >
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
