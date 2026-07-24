import { useState, useMemo, useEffect } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  CalculatorIcon,
  SearchIcon,
  FilterIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  CoinsIcon,
  BarChart3Icon,
  SlidersHorizontalIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
  CalendarIcon,
  XIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
  Sector,
} from "recharts";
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
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { useQuery } from "@tanstack/react-query";
import { fmtLAKShort } from "@/lib/currencyFormat";

/* ── Constants ── */
const font = "";
const fmtUSD = (v: number | string | null | undefined) => {
  const x = Number(String(v).replace(/,/g, ""));
  return v == null || !Number.isFinite(x)
    ? "-"
    : `$${x.toLocaleString("en-US", { minimumFractionDigits: x % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}`;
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

const DONUT_COLORS = [
  "#f59e0b",
  "#0ea5e9",
  "#6366f1",
  "#10b981",
  "#94a3b8",
  "#e11d48",
  "#8b5cf6",
];

const PAGE_SIZE = 10;

function parsePaymentDate(value: string | null | undefined): Date | null {
  if (!value) return null;

  const raw = String(value).trim();
  if (!raw) return null;

  const buildDate = (year: number, month: number, day: number) => {
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  };

  if (/^\d{8}$/.test(raw)) {
    return buildDate(
      Number(raw.slice(0, 4)),
      Number(raw.slice(4, 6)),
      Number(raw.slice(6, 8)),
    );
  }

  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    return buildDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
    );
  }

  const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return buildDate(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]),
      Number(dmyMatch[1]),
    );
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const formatPaymentDate = (
  value: string | null | undefined,
  _locale?: string,
): string => {
  return formatLaoDate(value) || "-";
};

// active shape removed to match standard donut style

/* ── Types ── */
interface RoyaltyRow {
  id: number;
  tin: string;
  year: number;
  filingType: string;
  payAmt: number;
  paymentDate: string | null;
  detail: string | null;
  paymentRef: string | null;
  barcd: string | null;
  nameLao: string | null;
  minerals: string | null;
  province: string | null;
  stage: string | null;
}

interface MrfSummaryRow {
  mineral_type: string;
  total_amount?: number;
  rate?: number;
  total_fee: number;
  year?: number;
}

/* ══════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════ */
export function RoyaltyRevenuePage() {
  const USD_TO_LAK = useBcelRate();
  const { language } = useLanguage();
  const isLo = language === "lo";

  const [activeDonut, setActiveDonut] = useState(0);
  const [search, setSearch] = useState("");
  // Date range filter — the single source of truth for the period. We send
  // real ?startDate/?endDate (day precision) to the API instead of just a year,
  // so a single-day / partial-month selection actually narrows the data.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const { startDate, endDate } = dateRangeToQueryParams(dateRange);
  const periodLabel = formatPeriodLabel(dateRange, isLo);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<RoyaltyRow[]>([]);
  const [rowsMeta, setRowsMeta] = useState<{
    total: number;
    pages: number;
    companies: number;
    totalAmountKip: number;
  }>({ total: 0, pages: 1, companies: 0, totalAmountKip: 0 });
  // Server aggregates (all rows, tiny payload) drive KPIs / donut / charts.
  const { data: aggSummary } = useQuery<any>({
    queryKey: ["/api/gov-revenue/resources/summary", startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams();
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/resources/summary?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: rawResources = [], isLoading: loading } = useQuery<any[]>({
    queryKey: ["/api/gov-revenue/resources", search, startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams({ limit: "500" });
      if (search.trim()) q.set("search", search.trim());
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/resources?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    }
  });

  const summary = useMemo<MrfSummaryRow[]>(
    () =>
      ((aggSummary?.byCategory ?? []) as {
        category: string;
        amount: number;
        count: number;
      }[]).map((c) => ({
        mineral_type: c.category,
        records: c.count,
        total_fee: c.amount,
      })),
    [aggSummary],
  );
  const monthlyData = useMemo(() => {
    const m = new Map<number, { records: number; actual: number }>();
    for (const r of (aggSummary?.byMonth ?? []) as {
      month: string;
      amount: number;
      count: number;
    }[]) {
      const mn = parseInt(r.month.slice(5, 7), 10);
      if (!mn) continue;
      const cur = m.get(mn) || { records: 0, actual: 0 };
      cur.records += r.count;
      cur.actual += r.amount;
      m.set(mn, cur);
    }
    return Array.from(m.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([mn, v]) => ({
        month: MONTH_LABELS[mn] ?? String(mn),
        records: v.records,
        actual: Math.round(v.actual / 1_000_000_000),
      }));
  }, [aggSummary]);
  const top10Data = useMemo(
    () =>
      ((aggSummary?.topCompanies ?? []) as {
        tin: string;
        companyName: string | null;
        amount: number;
        count: number;
      }[]).map((c) => ({
        tin: c.tin,
        nameLao: c.companyName ?? "-",
        totalPaid: c.amount,
        records: c.count,
      })),
    [aggSummary],
  );

  /* ── Category (royalty detail / mineral) filter — mirrors FeesServices ── */
  const categoryOptions = useMemo(() => {
    const cats = ((aggSummary?.byCategory ?? []) as { category: string }[])
      .map((c) => c.category)
      .filter((v) => v && v !== "(ບໍ່ລະບຸ)")
      .sort((a, b) => a.localeCompare(b));
    return [
      { value: "", label: isLo ? "ທຸກໝວດ" : "All Categories" },
      ...cats.map((v) => ({ value: v, label: v })),
    ];
  }, [aggSummary, isLo]);

  const filteredResources = useMemo(() => {
    if (!categoryFilter) return rawResources;
    // The dropdown options come from byCategory (= DB category_name, btrim'd),
    // so match each row's categoryName — NOT taxDetail. The old code compared
    // taxDetail first, which differs from category_name on every row, so any
    // selection silently emptied the table.
    return rawResources.filter(
      (r: any) => String(r.categoryName ?? "").trim() === categoryFilter,
    );
  }, [rawResources, categoryFilter]);

  useEffect(() => {
    setRows(
      filteredResources.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r: any) => ({
        id: r.id,
        barcd: r.barcode,
        tin: r.tin,
        nameLao: r.companyName || r.nameLao,
        year: parsePaymentDate(r.paymentDate)?.getFullYear() || new Date().getFullYear(),
        payAmt: Number(r.amount || r.payAmt || 0),
        paymentDate: r.paymentDate,
        filingType:
          r.taxDetail || r.detail || r.categoryName || r.minerals || "-",
        detail: r.taxDetail || r.detail || r.categoryName || r.minerals || null,
        paymentRef: r.paymentRef,
        minerals: r.minerals,
        province: r.province,
        stage: r.stage
      }))
    );
    setRowsMeta(prev => ({ ...prev, total: filteredResources.length, pages: Math.ceil(filteredResources.length / PAGE_SIZE) }));
  }, [filteredResources, page]);

  // (charts/donut/top-10 now derived from the server summary above)

  /* ── Derived: donut data from summary ── */
  const donutData = useMemo(() => {
    const total = summary.reduce((s, r) => s + Number(r.total_fee || 0), 0);
    return summary.slice(0, 7).map((r, i) => ({
      name: r.mineral_type || "-",
      value: Number(r.total_fee || 0),
      color: DONUT_COLORS[i % DONUT_COLORS.length],
      pct:
        total > 0
          ? `${Math.round((Number(r.total_fee) / total) * 100)}%`
          : "0%",
    }));
  }, [summary]);

  /* ── KPI values ── */
  const grandTotalFee = Number(aggSummary?.totals?.amount ?? 0);
  const grandTotalFeeUsd = grandTotalFee / USD_TO_LAK;
  const totalCompanies = Number(aggSummary?.totals?.companies ?? 0);
  const totalRecords = Number(aggSummary?.totals?.count ?? 0);

  const selCls = `appearance-none pl-3 pr-8 py-1.5 text-xs rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5]/50 cursor-pointer ${font}`;

  return (
    <div
      className={`pt-[64px] bg-[#f8faff] dark:bg-[#0f111a] min-h-screen ${font}`}
    >
      {/* ── STICKY HEADER ── */}
      <header className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/95 dark:bg-[#0f111a]/95 px-3 sm:px-6 py-4">
        <div>
          <nav className="flex items-center gap-1.5 mb-2">
            <span
              className={`text-sm text-[#64748b] dark:text-[#94a3b8] ${font}`}
            >
              {isLo ? "ລາຍຮັບ" : "Revenue"}
            </span>
            <span className="text-[#64748b] dark:text-[#94a3b8]">/</span>
            <span className={`text-sm text-[#4f46e5] font-medium ${font}`}>
              {isLo ? "ຄ່າຊັບພະຍາກອນ" : "Resource Royalty"}
            </span>
          </nav>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1
                className={`text-xl font-bold text-[#1e293b] dark:text-white ${font} leading-tight`}
                data-testid="heading-royalty"
              >
                {isLo
                  ? "ຄ່າຊັບພະຍາກອນ (Royalty Dashboard)"
                  : "Royalty Dashboard"}
              </h1>
              <p
                className={`text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ${font}`}
              >
                {loading
                  ? isLo
                    ? "ກຳລັງດຶງຂໍ້ມູນ..."
                    : "Loading data..."
                  : `${totalRecords.toLocaleString()} ${isLo ? "ລາຍການ ·" : "records ·"} ${totalCompanies} ${isLo ? "ບໍລິສັດ" : "companies"}`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <BcelRateWidget />
              {/* "+ ຄິດໄລ່ໃໝ່" button + /resource-calculation link removed per
                  user request — the BCEL rate widget stays. */}
            </div>
          </div>
        </div>
      </header>

      <div className="px-3 sm:px-6 pb-6 space-y-6 pt-6">
        {/* ── Search & Filter Card (mirrors Fees & Services module) ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-0.5">
              <SearchIcon className="w-4 h-4 text-[#4f46e5]" />
              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {isLo ? "ຄົ້ນຫາຂໍ້ມູນ" : "Search Data"}
              </h3>
            </div>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] pl-6">
              {isLo
                ? "ຄົ້ນຫາ ບໍລິສັດ ຫຼື ໝວດຄ່າຊັບພະຍາກອນ ໄດ້ທັນທີ"
                : "Instantly search by company or royalty category"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  isLo
                    ? "ຄົ້ນຫາ ບໍລິສັດ, ເລກໃບບິນ..."
                    : "Search company, invoice number..."
                }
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
            <DropdownFilter
              value={categoryFilter}
              options={categoryOptions}
              onChange={(v) => {
                setCategoryFilter(v);
                setPage(1);
              }}
              icon={FilterIcon}
            />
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

        {/* ── KPI CARDS ── */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          data-testid="section-kpi-royalty"
        >
          {[
            {
              label: isLo ? "ຍອດລາຍຮັບຄ່າຊັບພະຍາກອນ" : "Total Royalty Revenue",
              val: fmtLAKShort(grandTotalFee),
              sub: `≈ ${fmtUSD(grandTotalFeeUsd)}`,
              icon: CoinsIcon,
              color: "#4f46e5",
              bg: "from-[#eef2ff] to-[#f5f3ff]",
              bgDark: "dark:from-[#1e1b4b]/40 dark:to-[#2e1d69]/30",
              badge: isLo ? "ຮວມທຸກໂຄງການ" : "All Projects",
            },
            {
              label: isLo ? "ຈຳນວນໂຄງການ" : "Total Records",
              val: totalRecords.toLocaleString(),
              sub: `${totalCompanies} ${isLo ? "ບໍລິສັດ" : "companies"}`,
              icon: BarChart3Icon,
              color: "#d97706",
              bg: "from-[#fefce8] to-[#fef9c3]",
              bgDark: "dark:from-[#422006]/40 dark:to-[#451a03]/30",
              badge: isLo ? "ທັງໝົດ" : "Total",
            },
            {
              label: isLo ? "ສະເລ່ຍຕໍ່ບໍລິສັດ" : "Avg per Company",
              val:
                totalCompanies > 0
                  ? fmtLAKShort(grandTotalFee / totalCompanies)
                  : "0",
              sub: isLo ? "ກີບ" : "LAK",
              icon: DollarSignIcon,
              color: "#16a34a",
              bg: "from-[#f0fdf4] to-[#dcfce7]",
              bgDark: "dark:from-[#052e16]/40 dark:to-[#064e3b]/30",
              badge: isLo ? "ສະເລ່ຍ" : "Average",
            },
            {
              label: isLo ? "ລາຍການທັງໝົດ" : "Total Records",
              val: totalRecords.toLocaleString(),
              sub: isLo ? "ລາຍການ" : "records",
              icon: TrendingUpIcon,
              color: "#0ea5e9",
              bg: "from-[#f0f9ff] to-[#e0f2fe]",
              bgDark: "dark:from-[#0c2a40]/40 dark:to-[#0a3350]/30",
              badge: isLo ? "ທຸກລາຍການ" : "All Records",
            },
          ].map((c, i) => {
            const Icon = c.icon;
            return (
              <div
                key={i}
                className={`relative rounded-2xl p-5 bg-gradient-to-br ${c.bg} ${c.bgDark} border border-white dark:border-[#2d3348] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-default overflow-hidden`}
              >
                <div
                  className="absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-20 blur-2xl"
                  style={{ background: c.color }}
                />
                <div className="relative">
                  <div className="flex items-start justify-between mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
                      style={{ background: c.color + "18" }}
                    >
                      <Icon className="w-5 h-5" style={{ color: c.color }} />
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${font}`}
                      style={{ background: c.color + "18", color: c.color }}
                    >
                      {c.badge}
                    </span>
                  </div>
                  <p
                    className={`text-[#64748b] dark:text-[#94a3b8] text-xs mb-1 ${font}`}
                  >
                    {c.label}
                  </p>
                  <PeriodBadge label={periodLabel} className="mb-1.5" />
                  <p className="text-2xl font-bold text-[#1e293b] dark:text-white  leading-tight">
                    {c.val}
                  </p>
                  <p
                    className={`text-[11px] text-[#94a3b8] dark:text-[#64748b] mt-0.5 ${font}`}
                  >
                    {c.sub}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── CHARTS ROW ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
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
                ? "ຈຳນວນລາຍການ ແລະ ຍອດເງິນ (ຄ່າຊັບພະຍາກອນ) ລາຍເດືອນ"
                : "Number of records and royalty amount per month"}
            </p>
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={monthlyData}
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
                    formatter={(value) => (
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

          {/* Donut Chart */}
          <div className="lg:col-span-4 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "ສັດສ່ວນລາຍຮັບຕາມແຮ່"
                  : "Revenue by Mineral"}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {isLo ? "ທຸກໂຄງການ" : "All Projects"}
            </p>
            {donutData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="45%"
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
                      fmtLAKShort(v),
                      name,
                    ]}
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  />
                  <Legend
                    iconSize={10}
                    wrapperStyle={{ paddingTop: "10px" }}
                    formatter={(value) => (
                      <span
                        className={`text-[11px] text-[#475569] dark:text-[#cbd5e1] ml-1 ${font}`}
                      >
                        {value}
                      </span>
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

        {/* ══ Top 10 Taxpayers Table ══ */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "10 ບໍລິສັດ ຊຳລະຄ່າຊັບພະຍາກອນຫຼາຍທີ່ສຸດ"
                  : "Top 10 Royalty-paying Companies"}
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
                  <th className="text-left px-3 py-2.5 font-medium">
                    {isLo ? "ຊື່ບໍລິສັດ" : "Company"}
                  </th>
                  <th className="text-left px-3 py-2.5 font-medium hidden sm:table-cell">
                    TIN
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
                      <td
                        className={`px-3 py-2.5 font-semibold text-[#1e293b] dark:text-white max-w-[220px] ${font}`}
                      >
                        <Link
                          href={`/company-management/${row.tin}`}
                          className="truncate text-xs hover:text-[#4f46e5] hover:underline block"
                        >
                          {row.nameLao || row.tin}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-[#64748b] text-xs  hidden sm:table-cell">
                        {row.tin}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#64748b] text-xs  hidden md:table-cell tabular-nums">
                        {row.records.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <p className="font-bold text-[#1e293b] dark:text-white text-xs  tabular-nums">
                          {fmtLAKShort(row.totalPaid)}
                        </p>
                        <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                          {fmtUSD(row.totalPaid / USD_TO_LAK)}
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

        {/* ── SMART TABLE ── */}
        <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#f1f5f9] dark:border-[#2d3348]">
            <div>
              <h2
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "ລາຍການ ຄ່າຊັບພະຍາກອນ (Royalty)"
                  : "Royalty Filing Records"}
              </h2>
              <p
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {totalRecords.toLocaleString()} {isLo ? "ລາຍການ" : "records"}
              </p>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#f8faff] dark:bg-[#0f111a] border-b border-[#f1f5f9] dark:border-[#2d3348]">
                  {[
                    { lo: "ລຳດັບ", en: "#", w: "w-[50px]" },
                    { lo: "TIN", en: "TIN", w: "w-[140px]" },
                    { lo: "ຊື່ບໍລິສັດ", en: "Company", w: "" },
                    { lo: "ເລກ Barcode", en: "Barcode", w: "w-[130px]" },
                    { lo: "ວັນທີຊຳລະ", en: "Payment Date", w: "w-[120px]" },
                    { lo: "ປະເພດອາກອນ", en: "Detail", w: "w-[180px]" },
                    { lo: "ຍອດຊຳລະ (ກີບ)", en: "Amount (LAK)", w: "w-[160px]" },
                  ].map((h) => (
                    <th
                      key={h.en}
                      className={`px-4 py-3 text-left text-[11px] font-semibold text-[#94a3b8] dark:text-[#64748b] uppercase tracking-wide  ${h.w}`}
                    >
                      {isLo ? h.lo : h.en}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className={`px-4 py-12 text-center text-[#94a3b8] text-sm ${font}`}
                    >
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
                            : "Loading records from the database"}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className={`px-4 py-12 text-center text-[#94a3b8] text-sm ${font}`}
                    >
                      {isLo ? "ບໍ່ພົບຂໍ້ມູນ" : "No records found"}
                    </td>
                  </tr>
                ) : (
                  rows.map((row, i) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3 text-[#94a3b8] text-xs ">
                        {(page - 1) * PAGE_SIZE + i + 1}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4f46e5]  font-medium whitespace-nowrap">
                        {row.tin || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/company-management/${row.tin}`}
                          className={`text-xs text-[#1e293b] dark:text-white ${font} font-medium leading-tight hover:text-[#4f46e5] hover:underline block max-w-[260px] truncate`}
                        >
                          {row.nameLao || row.tin}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ">
                        {row.barcd || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ">
                        {formatPaymentDate(
                          row.paymentDate,
                          isLo ? "lo-LA" : "en-US",
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] ">
                        {row.detail || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-bold  text-[#4f46e5]">
                          {fmtLAKShort(row.payAmt)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-5 py-3 border-t border-[#f1f5f9] dark:border-[#2d3348] flex items-center justify-between">
            <p className={`text-xs text-[#94a3b8] ${font}`}>
              {isLo
                ? `ໜ້າ ${page} / ${rowsMeta.pages} · ${totalRecords.toLocaleString()} ລາຍການ`
                : `Page ${page} of ${rowsMeta.pages} · ${totalRecords.toLocaleString()} records`}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center text-[#64748b] hover:bg-[#f8faff] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
              {Array.from(
                { length: Math.min(rowsMeta.pages, 5) },
                (_, i) => i + 1,
              ).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg border text-xs  font-medium transition-colors ${page === p
                      ? "bg-[#4f46e5] border-[#4f46e5] text-white"
                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8faff]"
                    }`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => setPage((p) => Math.min(rowsMeta.pages, p + 1))}
                disabled={page === rowsMeta.pages}
                className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center text-[#64748b] hover:bg-[#f8faff] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="h-6" />
      </div>
    </div>
  );
}

export default RoyaltyRevenuePage;
