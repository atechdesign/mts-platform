import { useQuery } from "@tanstack/react-query";
import {
  fmtLAKShort,
  fmtLAKFull,
  fmtUSDFull,
  fmtUSDShort,
  usdToLak,
  OFFICIAL_USD_LAK_RATE,
} from "@/lib/currencyFormat";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import {
  ScrollTextIcon,
  DollarSignIcon,
  BuildingIcon,
  AlertCircleIcon,
  TrendingUpIcon,
  LandPlotIcon,
  ClockIcon,
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  TriangleAlertIcon,
  BrainCircuitIcon,
  ChevronDownIcon,
  AlertTriangleIcon,
  InfoIcon,
  FilterIcon,
  XIcon,
  BarChart2Icon,
  PieChartIcon,
  LineChartIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { formatNumber } from "@/lib/utils";


/* ── Constants ──────────────────────────────────────────────────────────── */
const font = "";

type Lang = "lo" | "en";
const t = (obj: { lo: string; en: string }, lang: Lang) => obj[lang];

const lb = {
  pageTitle: { lo: "ຄ່າສຳປະທານ (Concession Fee)", en: "Concession Fee" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ຄຸ້ມຄອງຄ່າສຳປະທານດິນ ຕາມສັນຍາໂຄງການ",
    en: "Track and manage land concession fees per project contract",
  },
  kpiTotal: { lo: "ຍອດຄ່າສຳປະທານລວມ", en: "Total Concession Fee" },
  kpiCollected: { lo: "ເກັບໄດ້ແລ້ວ", en: "Collected" },
  kpiActive: { lo: "ໂຄງການທີ່ເຄື່ອນໄຫວ", en: "Active Concessions" },
  kpiOverdue: { lo: "ຄ້າງຊຳລະ", en: "Overdue" },
  tabTracking: { lo: "ຕິດຕາມໂຄງການ", en: "Project Tracking" },
  tabAnnual: { lo: "ສະຖານະປະຈຳປີ", en: "Annual Status" },
  tabDocs: { lo: "ເອກະສານ", en: "Documents" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  contractNo: { lo: "ເລກສັນຍາ", en: "Contract No." },
  areaHa: { lo: "ເນື້ອທີ່ (ha)", en: "Area (ha)" },
  leaseRate: { lo: "ອັດຕາ (USD/ha/ປີ)", en: "Rate (USD/ha/yr)" },
  annualFee: { lo: "ຄ່າເຊົ່າ/ປີ", en: "Annual Fee" },
  dueMonth: { lo: "ກຳນົດຊຳລະ", en: "Due Month" },
  payStatus: { lo: "ສະຖານະ", en: "Status" },
  alertDue: { lo: "ໃກ້ຮອດກຳນົດຊຳລະ", en: "Payment due soon" },
  statusPaid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  statusPending: { lo: "ລໍຖ້າ", en: "Pending" },
  statusOverdue: { lo: "ຄ້າງ", en: "Overdue" },
  searchPh: {
    lo: "ຄົ້ນຫາ ບໍລິສັດ / ສັນຍາ...",
    en: "Search company / contract...",
  },
  editFee: { lo: "ແກ້ໄຂຂໍ້ມູນ", en: "Edit Record" },
  printNotice: { lo: "ພິມໜັງສືແຈ້ງ", en: "Print Notice" },
  sendNotice: { lo: "ສົ່ງໜັງສືແຈ້ງ", en: "Send Notice" },
  annualGrid: {
    lo: "ສະຖານະການຈ່າຍຄ່າສຳປະທານ (ລາຍປີ)",
    en: "Annual Concession Fee Payment Status",
  },
  docType: { lo: "ປະເພດ", en: "Type" },
  docNo: { lo: "ເລກທີ", en: "Doc No." },
  issuedDate: { lo: "ວັນທີ່ອອກ", en: "Issued Date" },
  amount: { lo: "ຈຳນວນ", en: "Amount" },
  docStatus: { lo: "ສະຖານະ", en: "Status" },
  notification: { lo: "ໜັງສືແຈ້ງ", en: "Notification" },
  payOrder: { lo: "ໃບສັ່ງຈ່າຍ", en: "Payment Order" },
  quarterlyChart: {
    lo: "ຍອດຄ່າສຳປະທານລາຍໄຕມາດ",
    en: "Quarterly Concession Fee",
  },
};

const EARTH_BAR_COLORS = [
  "#1b4332",
  "#2d6a4f",
  "#40916c",
  "#52b788",
  "#74c69d",
  "#95d5b2",
];

const PAGE_SIZE = 20;

function ConcessCurrencyCell({
  usd,
  colorClass = "text-[#1e293b] dark:text-white",
}: {
  usd: number;
  colorClass?: string;
}) {
  const USD_TO_LAK = OFFICIAL_USD_LAK_RATE;
  const lak = usdToLak(usd, USD_TO_LAK);
  return (
    <div className="text-right">
      <p className={" text-xs font-bold tabular-nums " + colorClass}>
        {fmtLAKFull(lak)}
      </p>
      <p className=" text-[10px] text-[#94a3b8] tabular-nums mt-0.5">
        {fmtUSDFull(usd)}
      </p>
    </div>
  );
}

const monthNames: Record<number, string> = {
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

/* ── AI Toolbar Button ───────────────────────────────────────────────────── */
function AiToolbarButton() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const totalCount = 4;

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const insights = [
    {
      lo: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ: ຄ່າສຳປະທານ $7.7M ຄ້າງ 30 ວັນ — ຈຳເປັນຕ້ອງອອກໃບສັ່ງຈ່າຍດ່ວນ",
      type: "negative" as const,
      metric: "$7.7M",
    },
    {
      lo: "ບໍລິສັດ ຊີໂນ ລາວ: ຄ້າງທັງ 2024 ແລະ 2025 — ມູນຄ່າລວມ $4.8M",
      type: "negative" as const,
      metric: "$4.8M",
    },
    {
      lo: "ລ້ານຊ້າງ ມິເນີລາວ: ກຳນົດຊຳລະ ພ.ຈ. 2025 — ເຫຼືອ 55 ວັນ ຄວນສົ່ງໜັງສືແຈ້ງ",
      type: "neutral" as const,
      metric: "55 ວັນ",
    },
    {
      lo: "ຍອດລວມຈາກ 4 ໂຄງການ ($22.8M) ຈະຖືກສະແດງໃນພາບລວມໂດຍອັດຕະໂນມັດ",
      type: "positive" as const,
      metric: "$22.8M",
    },
  ];
  const colorMap = {
    positive: "text-[#16a34a]",
    negative: "text-[#dc2626]",
    neutral: "text-[#f59e0b]",
  };
  const bgMap = {
    positive: "bg-[#f0fdf4] dark:bg-[#0a2615]",
    negative: "bg-[#fef2f2] dark:bg-[#2a0a0a]",
    neutral: "bg-[#fffbeb] dark:bg-[#2a1f04]",
  };
  const iconMap = {
    positive: TrendingUpIcon,
    negative: AlertTriangleIcon,
    neutral: InfoIcon,
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-[12px] bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white shadow-sm hover:opacity-90 transition-opacity ${font}`}
        data-testid="ai-concession-btn"
      >
        <BrainCircuitIcon className="w-4 h-4 shrink-0" />
        <span className="hidden md:inline text-sm font-semibold whitespace-nowrap">
          {isLo ? "AI ກວດສອບ" : "AI Audit"}
        </span>
        <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#f59e0b] text-white text-[10px] font-bold ">
          {formatNumber(totalCount)}
        </span>
        <ChevronDownIcon
          className={`hidden md:block w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[360px] max-w-[460px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl shadow-xl overflow-hidden">
          <div className="max-h-[70vh] overflow-y-auto">
            <div className="p-3">
              <div className="bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden">
                <div className="flex items-center gap-2.5 px-5 py-3.5">
                  <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                    <BrainCircuitIcon className="w-4 h-4 text-white" />
                  </div>
                  <span
                    className={`font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ${font}`}
                  >
                    {isLo ? "AI ວິເຄາະຄ່າສຳປະທານ" : "AI Concession Analysis"}
                  </span>
                  <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                    {isLo ? "ອັດຕະໂນມັດ" : "Automatic"}
                  </span>
                </div>
                <div className="px-5 pb-4 space-y-2.5">
                  {insights.map((ins, i) => {
                    const IIcon = iconMap[ins.type];
                    return (
                      <div
                        key={i}
                        className={`flex items-start gap-3 p-3 rounded-lg ${bgMap[ins.type]}`}
                      >
                        <IIcon
                          className={`w-4 h-4 mt-0.5 flex-shrink-0 ${colorMap[ins.type]}`}
                        />
                        <p
                          className={`flex-1 text-xs text-[#1e293b] dark:text-[#e2e8f0] leading-relaxed ${font}`}
                        >
                          {ins.lo}
                        </p>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold  ${colorMap[ins.type]} bg-white/60 dark:bg-black/20`}
                        >
                          {ins.metric}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── API concession row type ─────────────────────────────────────────────── */
interface ConcessionRow {
  id: number | string;
  tin: string;
  companyName?: string;
  nameLao?: string;
  payAmt?: number;
  paymentRef?: string;
  paymentPeriod?: string;
  contractUsd?: number;
  contractLak?: number;
  centralUsd?: number;
  centralLak?: number;
  provincialUsd?: number;
  provincialLak?: number;
  province?: string;
  note?: string;
  exchangeRate?: number;
  monthGroup?: string;
  minerals?: string;
  stage?: string;
  area?: string;
  filingType?: string;
  categoryName?: string;
  paymentDate?: string;
  barcode?: string;
  taxCode?: string;
  detail?: string;
}

/* ── Main Page ───────────────────────────────────────────────────────────── */
export function ConcessionFeePage() {
  const USD_TO_LAK = OFFICIAL_USD_LAK_RATE;

  const { language } = useLanguage();
  const lang = language as Lang;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // Date range filter — the single source of truth for the period. We send
  // real ?startDate/?endDate (day precision) to the API instead of just a year,
  // so a single-day / partial-month selection actually narrows the data.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const { startDate, endDate } = dateRangeToQueryParams(dateRange);
  const periodLabel = formatPeriodLabel(dateRange, lang === "lo");
  const [provinceFilter, setProvinceFilter] = useState("");

  /* ── Real API data ── */
  const [apiRows, setApiRows] = useState<ConcessionRow[]>([]);
  const [apiMeta, setApiMeta] = useState<{
    total: number;
    pages: number;
    page: number;
  }>({ total: 0, pages: 1, page: 1 });
  const { data: aggSummary } = useQuery<any>({
    queryKey: ["/api/gov-revenue/concession-fees/summary", startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams();
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/concession-fees/summary?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: rawConcessionFees = [], isLoading: apiLoading } = useQuery<any[]>({
    queryKey: ["/api/gov-revenue/concession-fees", search, startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams({ limit: "500" });
      if (search.trim()) q.set("search", search.trim());
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/concession-fees?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    }
  });

  const apiTotals = useMemo(
    () => ({
      totalUsd: Number(aggSummary?.totals?.amount ?? 0) / USD_TO_LAK,
      totalLak: Number(aggSummary?.totals?.amount ?? 0),
      companies: Number(aggSummary?.totals?.companies ?? 0),
    }),
    [aggSummary, USD_TO_LAK],
  );

  const summaryData = useMemo(() => {
    if (!aggSummary) return null;
    const totalLak = Number(aggSummary.totals?.amount ?? 0);
    const mm = new Map<number, number>();
    for (const r of (aggSummary.byMonth ?? []) as { month: string; amount: number }[]) {
      const mn = parseInt(r.month.slice(5, 7), 10);
      if (!mn) continue;
      mm.set(mn, (mm.get(mn) ?? 0) + r.amount);
    }
    return {
      byProvince: ((aggSummary.byProvince ?? []) as { province: string; amount: number; companies: number }[])
        .slice(0, 10)
        .map((p) => ({ province: p.province, totalLak: p.amount, totalUsd: p.amount / USD_TO_LAK, companies: p.companies })),
      byMineral: ((aggSummary.byMineral ?? []) as { mineral: string; amount: number; companies: number }[])
        .slice(0, 10)
        .map((m) => ({ mineral: m.mineral, totalUsd: m.amount / USD_TO_LAK, companies: m.companies })),
      totals: {
        totalUsd: totalLak / USD_TO_LAK,
        totalLak,
        centralUsd: totalLak / USD_TO_LAK,
        provincialUsd: 0,
        companies: Number(aggSummary.totals?.companies ?? 0),
        records: Number(aggSummary.totals?.count ?? 0),
      },
      byMonth: Array.from(mm.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([month, lak]) => ({
          month,
          year: startDate
            ? Number(startDate.slice(0, 4))
            : new Date().getFullYear(),
          totalUsd: lak / USD_TO_LAK,
        })),
    };
  }, [aggSummary, USD_TO_LAK, startDate]);

  const provinceOptions = useMemo(() => {
    const provinces = ((aggSummary?.byProvince ?? []) as { province: string }[])
      .map((p) => p.province)
      .filter((v) => v && v !== "(ບໍ່ລະບຸ)")
      .sort((a, b) => a.localeCompare(b));
    return [
      { value: "", label: lang === "lo" ? "ທຸກແຂວງ" : "All Provinces" },
      ...provinces.map((value) => ({ value, label: value })),
    ];
  }, [lang, aggSummary]);

  const filteredConcessionFees = useMemo(() => {
    if (!provinceFilter) return rawConcessionFees;
    return rawConcessionFees.filter((row: any) => row.province === provinceFilter);
  }, [provinceFilter, rawConcessionFees]);

  useEffect(() => {
    setApiRows(
      filteredConcessionFees.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r: any) => ({
        id: r.id,
        tin: r.tin,
        companyName: r.companyName,
        nameLao: r.companyName || r.nameLao,
        payAmt: Number(r.amount || r.payAmt || 0),
        paymentDate: r.paymentDate,
        filingType: r.filingType || r.categoryName,
        categoryName: r.categoryName,
        paymentRef: r.paymentRef,
        minerals: r.minerals,
        province: r.province,
        barcode: r.barcode,
        taxCode: r.taxCode,
        detail: r.detail,
      }))
    );
    setApiMeta({
      total: filteredConcessionFees.length,
      pages: Math.max(1, Math.ceil(filteredConcessionFees.length / PAGE_SIZE)),
      page,
    });
  }, [filteredConcessionFees, page]);

  // (province/mineral/month/totals now derived from the server summary above)

  /* KPI from real API summary */
  const totalFee = summaryData?.totals?.totalUsd ?? apiTotals.totalUsd;
  const totalLak = summaryData?.totals?.totalLak ?? apiTotals.totalLak;
  const realCompanies = summaryData?.totals?.companies ?? apiTotals.companies;
  const realRecords = summaryData?.totals?.records ?? apiMeta.total;
  const provinceCount = summaryData?.byProvince.length ?? 0;
  const mineralCount = summaryData?.byMineral.length ?? 0;
  const averagePerCompanyLak = realCompanies > 0 ? totalLak / realCompanies : 0;
  const latestPaymentDate = useMemo(() => {
    return filteredConcessionFees.reduce((latest: string, row: any) => {
      const paymentDate = row.paymentDate || "";
      return paymentDate > latest ? paymentDate : latest;
    }, "");
  }, [filteredConcessionFees]);
  const topConcessionCompanies = useMemo(() => {
    const companyMap = new Map<
      string,
      {
        tin: string;
        nameLao: string;
        province: string;
        minerals: string;
        totalLak: number;
        totalUsd: number;
        records: number;
        latestPaymentDate: string;
      }
    >();

    filteredConcessionFees.forEach((row: any) => {
      const key = row.tin || String(row.id);
      const current = companyMap.get(key) || {
        tin: row.tin,
        nameLao: row.companyName || row.nameLao || row.tin,
        province: row.province || "-",
        minerals: row.minerals || "-",
        totalLak: 0,
        totalUsd: 0,
        records: 0,
        latestPaymentDate: row.paymentDate || "",
      };

      current.totalLak += Number(row.amount || row.payAmt || 0);
      current.totalUsd = current.totalLak / USD_TO_LAK;
      current.records += 1;

      if ((row.paymentDate || "") > current.latestPaymentDate) {
        current.latestPaymentDate = row.paymentDate || "";
      }

      companyMap.set(key, current);
    });

    return Array.from(companyMap.values())
      .sort((a, b) => b.totalLak - a.totalLak)
      .slice(0, 5);
  }, [filteredConcessionFees, USD_TO_LAK]);

  return (
    <div
      className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}
      data-testid="page-concession-fee"
    >
      {/* ── Sticky header ── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-[#fef3c7] flex items-center justify-center">
                <ScrollTextIcon className="w-4 h-4 text-[#d97706]" />
              </div>
              <h1
                className={`text-xl font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {t(lb.pageTitle, lang)}
              </h1>
            </div>
            <p className={`text-sm text-[#64748b] dark:text-[#94a3b8] ${font}`}>
              {t(lb.pageDesc, lang)}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <BcelRateWidget />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-3 sm:p-6">
        {/* ── Search & Filter Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-0.5">
              <SearchIcon className="w-4 h-4 text-[#d97706]" />
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {lang === "lo" ? "ຄົ້ນຫາຂໍ້ມູນ" : "Search"}
              </h3>
            </div>
            <p
              className={`text-xs text-[#64748b] dark:text-[#94a3b8] pl-6 ${font}`}
            >
              {lang === "lo"
                ? "ຄົ້ນຫາ ບໍລິສັດ, TIN, barcode ຫຼື ເລກອ້າງອີງ ໄດ້ທັນທີ"
                : "Search company, TIN, barcode or payment reference"}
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
                  lang === "lo"
                    ? "ຄົ້ນຫາ ບໍລິສັດ, TIN, barcode..."
                    : "Search company, TIN, barcode..."
                }
                className={`w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10 transition-all ${font}`}
              />
            </div>
            <DateRangeFilter
              value={dateRange}
              onChange={(r) => {
                setDateRange(r);
                setPage(1);
              }}
              lo={lang === "lo"}
            />
            <DropdownFilter
              value={provinceFilter}
              options={provinceOptions}
              onChange={(v) => {
                setProvinceFilter(v);
                setPage(1);
              }}
              icon={FilterIcon}
            />
            {(search || dateRange.preset !== "this_year" || provinceFilter) && (
              <button
                onClick={() => {
                  setSearch("");
                  const def = computePreset("this_year");
                  setDateRange(def);
                  setProvinceFilter("");
                  setPage(1);
                }}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#ef4444] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#2a0a0a] hover:bg-[#fee2e2] transition-colors ${font}`}
              >
                <XIcon className="w-3.5 h-3.5" />
                {lang === "lo" ? "ລ້າງ Filter" : "Clear"}
              </button>
            )}
          </div>
        </div>

        {/* ── 4 KPI Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Concession Revenue (gradient Earth) */}
          <div
            className="col-span-2 sm:col-span-1 bg-gradient-to-br from-[#1b4332] to-[#2d6a4f] rounded-2xl px-5 py-4 text-white"
            data-testid="card-kpi-total-revenue"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <span className={`text-xs text-[#95d5b2] ${font}`}>
                  {lang === "lo"
                    ? "ຍອດລວມຄ່າສຳປະທານ (Total Revenue)"
                    : "Total Concession Revenue"}
                </span>
                <div className="mt-1">
                  <PeriodBadge label={periodLabel} />
                </div>
                <p
                  className="font-extrabold text-2xl mt-1 tabular-nums  leading-tight"
                  title={fmtLAKFull(totalLak)}
                >
                  {fmtLAKShort(totalLak)}
                </p>
                <p className="text-xs text-[#95d5b2]  mt-0.5">
                  ≈ {fmtUSDShort(totalFee)}
                </p>
              </div>
              <div className="p-2 bg-white/20 rounded-xl shrink-0">
                <DollarSignIcon className="w-5 h-5 text-white" />
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-white/20 flex items-center gap-1.5">
              <ScrollTextIcon className="w-3.5 h-3.5 text-[#95d5b2] shrink-0" />
              <span className={`text-xs text-[#95d5b2] ${font}`}>
                {realRecords.toLocaleString()}{" "}
                {lang === "lo" ? "ລາຍການ" : "records"}
              </span>
            </div>
          </div>
          {/* Card 2: Companies */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border-2 border-[#40916c]/30 rounded-2xl px-5 py-4"
            data-testid="card-kpi-land-area"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#d8f3dc] flex items-center justify-center shrink-0">
                <LandPlotIcon className="w-4 h-4 text-[#2d6a4f]" />
              </div>
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
              >
                {lang === "lo" ? "ບໍລິສັດທັງໝົດ (Companies)" : "Total Companies"}
              </span>
            </div>
            <div className="mb-2">
              <PeriodBadge label={periodLabel} />
            </div>
            <p className="font-extrabold text-2xl text-[#1b4332] dark:text-[#95d5b2] tabular-nums ">
              {realCompanies.toLocaleString()}
            </p>
            <p
              className={`text-xs text-[#2d6a4f] dark:text-[#52b788] mt-1 ${font}`}
            >
              {provinceCount.toLocaleString()}{" "}
              {lang === "lo" ? "ແຂວງ" : "provinces"} ·{" "}
              {realRecords.toLocaleString()} {lang === "lo" ? "ລາຍ" : "records"}
            </p>
          </div>
          {/* Card 3: Province / Mineral Coverage */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border-2 border-[#dc2626]/30 rounded-2xl px-5 py-4"
            data-testid="card-kpi-overdue"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#fee2e2] flex items-center justify-center shrink-0">
                <AlertCircleIcon className="w-4 h-4 text-[#dc2626]" />
              </div>
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
              >
                {lang === "lo" ? "ການກະຈາຍຂໍ້ມູນ" : "Data Coverage"}
              </span>
            </div>
            <div className="mb-2">
              <PeriodBadge label={periodLabel} />
            </div>
            <p className="font-extrabold text-2xl text-[#dc2626] tabular-nums ">
              {provinceCount} {lang === "lo" ? "ແຂວງ" : "provinces"}
            </p>
            <p className={`text-xs text-[#dc2626] mt-1 ${font}`}>
              {mineralCount} {lang === "lo" ? "ໝວດແຮ່/ປະເພດ" : "mineral types"}
            </p>
          </div>
          {/* Card 4: Average Per Company */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border-2 border-[#d97706]/30 rounded-2xl px-5 py-4"
            data-testid="card-kpi-expiring"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#fef3c7] flex items-center justify-center shrink-0">
                <ClockIcon className="w-4 h-4 text-[#d97706]" />
              </div>
              <span
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
              >
                {lang === "lo" ? "ສະເລ່ຍຕໍ່ບໍລິສັດ" : "Avg per Company"}
              </span>
            </div>
            <div className="mb-2">
              <PeriodBadge label={periodLabel} />
            </div>
            <p className="font-extrabold text-2xl text-[#d97706] tabular-nums ">
              {averagePerCompanyLak > 0 ? fmtLAKShort(averagePerCompanyLak) : "—"}
            </p>
            <p className={`text-xs text-[#d97706] mt-1 ${font}`}>
              {latestPaymentDate
                ? `${lang === "lo" ? "ຈ່າຍຫຼ້າສຸດ" : "Latest payment"} ${formatLaoDate(latestPaymentDate)}`
                : lang === "lo"
                  ? "ບໍ່ມີວັນທີຈ່າຍ"
                  : "No payment date"}
            </p>
          </div>
        </div>

        {/* ── 3 Analytics Charts ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Chart 1: Revenue by Province Bar (Real Data) */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#d8f3dc] flex items-center justify-center">
                  <BarChart2Icon className="w-4 h-4 text-[#2d6a4f]" />
                </div>
                <h3
                  className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
                >
                  {lang === "lo" ? "ລາຍຮັບຕາມແຂວງ" : "Revenue by Province"}
                </h3>
              </div>
              <PeriodBadge label={periodLabel} />
            </div>
            {summaryData?.byProvince && summaryData.byProvince.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={summaryData.byProvince.map((p) => ({
                    province: p.province,
                    revenueM: p.totalUsd / 1_000_000,
                  }))}
                  layout="vertical"
                  margin={{ top: 0, right: 10, left: 60, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f0f0f0"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => `$${v.toFixed(1)}M`}
                  />
                  <YAxis
                    type="category"
                    dataKey="province"
                    tick={{ fontSize: 10 }}
                    width={58}
                  />
                  <Tooltip
                    formatter={(v: number) => [
                      `$${v.toFixed(2)}M`,
                      lang === "lo" ? "ລາຍຮັບ" : "Revenue",
                    ]}
                  />
                  <Bar dataKey="revenueM" radius={[0, 4, 4, 0]}>
                    {summaryData.byProvince.map((_, i) => (
                      <Cell
                        key={i}
                        fill={EARTH_BAR_COLORS[i % EARTH_BAR_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex flex-col items-center justify-center text-[#94a3b8] text-xs gap-2">
                <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-50" />
                <span>
                  {lang === "lo"
                    ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..."
                    : "Loading from database..."}
                </span>
              </div>
            )}
          </div>

          {/* Chart 2: Mineral Type Distribution Pie (Real Data) */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#fef3c7] flex items-center justify-center">
                  <PieChartIcon className="w-4 h-4 text-[#d97706]" />
                </div>
                <h3
                  className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
                >
                  {lang === "lo" ? "ສັດສ່ວນຕາມປະເພດແຮ່" : "Share by Mineral Type"}
                </h3>
              </div>
              <PeriodBadge label={periodLabel} />
            </div>
            {summaryData?.byMineral && summaryData.byMineral.length > 0 ? (
              (() => {
                const mineralColors = [
                  "#1b4332",
                  "#2d6a4f",
                  "#40916c",
                  "#52b788",
                  "#74c69d",
                  "#d97706",
                  "#dc2626",
                ];
                const total = summaryData.byMineral.reduce(
                  (s, m) => s + m.totalUsd,
                  0,
                );
                const data = summaryData.byMineral.map((m, i) => ({
                  name: m.mineral,
                  value: m.totalUsd,
                  color: mineralColors[i % mineralColors.length],
                }));
                return (
                  <>
                    <ResponsiveContainer width="100%" height={150}>
                      <PieChart>
                        <Pie
                          data={data}
                          cx="50%"
                          cy="50%"
                          innerRadius={38}
                          outerRadius={65}
                          dataKey="value"
                          paddingAngle={3}
                        >
                          {data.map((_, i) => (
                            <Cell key={i} fill={data[i].color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(v: number) => [
                            `$${(v / 1_000_000).toFixed(1)}M`,
                            "",
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-2 space-y-1.5">
                      {data.map((m, i) => {
                        const pct =
                          total > 0 ? Math.round((m.value / total) * 100) : 0;
                        return (
                          <div
                            key={i}
                            className="flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2 min-w-0 mr-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ background: m.color }}
                              />
                              <span
                                className={`text-xs text-[#475569] dark:text-[#94a3b8] truncate ${font}`}
                                title={m.name}
                              >
                                {m.name}
                              </span>
                            </div>
                            <span className="text-xs font-bold  shrink-0 text-[#1e293b] dark:text-white">
                              {pct}%
                            </span>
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
                <span>
                  {lang === "lo"
                    ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..."
                    : "Loading from database..."}
                </span>
              </div>
            )}
          </div>

          {/* Chart 3: Monthly Revenue Trend (Real Data) */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#dbeafe] flex items-center justify-center">
                  <LineChartIcon className="w-4 h-4 text-[#1e40af]" />
                </div>
                <h3
                  className={`text-sm font-semibold text-[#1e293b] dark:text-white ${font}`}
                >
                  {lang === "lo"
                    ? "ທ່ວງໂນ້ມລາຍຮັບ ລາຍເດືອນ"
                    : "Monthly Revenue Trend"}
                </h3>
              </div>
              <PeriodBadge label={periodLabel} />
            </div>
            {summaryData?.byMonth && summaryData.byMonth.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart
                  data={summaryData.byMonth.map((d) => ({
                    month: `${monthNames[d.month] || d.month}/${d.year}`,
                    usd: d.totalUsd / 1_000_000,
                  }))}
                  margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 8 }} />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => `$${v.toFixed(1)}M`}
                  />
                  <Tooltip
                    formatter={(v: number) => [
                      `$${v.toFixed(2)}M`,
                      lang === "lo" ? "ຄ່າສຳປະທານ" : "Concession Fee",
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="usd"
                    name={lang === "lo" ? "ຕົວຈິງ" : "Actual"}
                    stroke="#2d6a4f"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex flex-col items-center justify-center text-[#94a3b8] text-xs gap-2">
                <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-50" />
                <span>
                  {lang === "lo"
                    ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..."
                    : "Loading from database..."}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ── Top Concessions by Revenue (Real Data) ── */}
        {topConcessionCompanies.length > 0 &&
          (() => {
            const top5 = topConcessionCompanies;
            return (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
                <div className="flex items-center gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="w-8 h-8 rounded-xl bg-[#d8f3dc] flex items-center justify-center shrink-0">
                    <LandPlotIcon className="w-4 h-4 text-[#1b4332]" />
                  </div>
                  <h3
                    className={`text-sm font-bold text-[#1e293b] dark:text-white flex-1 ${font}`}
                  >
                    {lang === "lo"
                      ? "TOP 5 ໂຄງການສຳປະທານ​ທີ່​ໃຫຍ່​ທີ່​ສຸດ"
                      : "TOP 5 Largest Concession Projects"}
                  </h3>
                  <span className="px-2.5 py-1 bg-[#1b4332] text-white text-[10px] font-bold rounded-full ">
                    TOP 5
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[#f8faff] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        {(lang === "lo"
                          ? ["#", "TIN", "ບໍລິສັດ", "ແຂວງ", "ແຮ່ທາດ", "ລາຍການ", "ຍອດຊຳລະ"]
                          : ["#", "TIN", "Company", "Province", "Mineral", "Records", "Amount"]
                        ).map((h) => (
                          <th
                            key={h}
                            className={`text-left px-4 py-2.5 text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap ${font}`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {top5.map((row, i) => (
                        <tr
                          key={row.tin}
                          className={`border-b border-[#f1f5f9] dark:border-[#2d3348] transition-colors hover:bg-[#f0fdf4] dark:hover:bg-[#0a2615]/50`}
                        >
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold  ${
                                i === 0
                                  ? "bg-[#1b4332] text-white"
                                  : i === 1
                                    ? "bg-[#2d6a4f] text-white"
                                    : i === 2
                                      ? "bg-[#40916c] text-white"
                                      : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b] dark:text-[#94a3b8]"
                              }`}
                            >
                              {i + 1}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] whitespace-nowrap">
                            {row.tin}
                          </td>
                          <td className="px-4 py-3 max-w-[260px]">
                            <Link href={`/company-management/${row.tin}`}>
                              <p
                                className={`text-xs font-semibold text-[#4f46e5] dark:text-[#818cf8] hover:underline cursor-pointer truncate ${font}`}
                              >
                                {row.nameLao || row.tin}
                              </p>
                            </Link>
                          </td>
                          <td
                            className={`px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] ${font}`}
                          >
                            {row.province || "-"}
                          </td>
                          <td
                            className={`px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] ${font}`}
                          >
                            {row.minerals || "-"}
                          </td>
                          <td
                            className={`px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] `}
                          >
                            {row.records.toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-xs tabular-nums  text-[#1e293b] dark:text-white">
                              {fmtLAKFull(row.totalLak)}
                            </p>
                            <p className="text-[10px] text-[#94a3b8] tabular-nums  mt-0.5">
                              {fmtUSDFull(row.totalUsd)}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#f8faff] dark:bg-[#0f111a] border-t-2 border-[#e2e8f0] dark:border-[#2d3348]">
                        <td
                          colSpan={5}
                          className={`px-4 py-3 text-right text-xs font-bold text-[#1e293b] dark:text-white ${font}`}
                        >
                          {lang === "lo" ? "ລວມທັງໝົດ" : "Grand Total"}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-[#1e293b] dark:text-white tabular-nums">
                          {realRecords.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-xs tabular-nums text-[#1b4332] dark:text-[#95d5b2]">
                            {fmtLAKFull(totalLak)}
                          </p>
                          <p className="text-[10px] text-[#94a3b8] tabular-nums mt-0.5">
                            {fmtUSDFull(totalFee)}
                          </p>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })()}

        {/* ── Tracking Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {lang === "lo"
                  ? "ຂໍ້ມູນຕົວຈິງ — ຄ່າສຳປະທານ (Real Concession Data)"
                  : "Real Concession Data"}
              </h3>
              <p className={`text-xs text-[#64748b] ${font}`}>
                {apiMeta.total.toLocaleString()}{" "}
                {lang === "lo" ? "ລາຍ ທັງໝົດ" : "total records"}
              </p>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-bold text-[#d97706] bg-[#fef3c7] rounded-full ">
              {realCompanies} {lang === "lo" ? "ບໍລິສັດ" : "companies"} ·{" "}
              {fmtUSDShort(totalFee)}
            </span>
          </div>
          <div className="overflow-x-auto border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <table className="w-full text-xs min-w-[1000px]">
              <thead>
                <tr className="bg-[#fffbeb] dark:bg-[#1a1500]">
                  {(lang === "lo"
                    ? [
                        "TIN",
                        "ບໍລິສັດ",
                        "ແຂວງ",
                        "ແຮ່ທາດ",
                        "ປະເພດຄ່າສຳປະທານ",
                        "ບາໂຄດ",
                        "ຈຳນວນ (ກີບ)",
                        "ຈຳນວນ (ໂດລາ)",
                        "ວັນຊຳລະ",
                        "ອ້າງອີງ/ໝາຍເຫດ",
                      ]
                    : [
                        "TIN",
                        "Company",
                        "Province",
                        "Mineral",
                        "Concession Type",
                        "Barcode",
                        "Amount (LAK)",
                        "Amount (USD)",
                        "Payment Date",
                        "Reference/Note",
                      ]
                  ).map((h, i) => (
                    <th
                      key={h}
                      // Amount columns (ກີບ = index 6, ໂດລາ = index 7) align
                      // right so the header sits above the right-aligned numbers.
                      className={`${
                        i === 6 || i === 7 ? "text-right" : "text-left"
                      } px-4 py-2.5 text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap ${font}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {apiLoading ? (
                  <tr>
                    <td colSpan={9} className="py-16">
                      <div
                        className={`flex flex-col items-center justify-center text-[#64748b] dark:text-[#94a3b8] ${font}`}
                      >
                        <div className="w-8 h-8 mb-3 rounded-full border-2 border-[#4f46e5]/20 border-t-[#4f46e5] animate-spin"></div>
                        <p className="text-sm font-semibold">
                          {lang === "lo"
                            ? "ກຳລັງໂຫຼດຂໍ້ມູນ..."
                            : "Loading data..."}
                        </p>
                        <p className="text-xs mt-1">
                          {lang === "lo"
                            ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ"
                            : "Fetching from database"}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : apiRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className={`py-8 text-center text-[#94a3b8] text-sm ${font}`}
                    >
                      {lang === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                    </td>
                  </tr>
                ) : (
                  apiRows.map((r, i) => (
                    <tr
                      key={r.id}
                      className={`border-b border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#fffbeb]/60 dark:hover:bg-[#1a1500]/30 ${i % 2 === 1 ? "bg-[#fafbff] dark:bg-[#181b2a]" : ""}`}
                    >
                      <td className="px-4 py-3 text-[#64748b] ">{r.tin}</td>
                      <td className={`px-4 py-3 max-w-[200px] ${font}`}>
                        <Link href={`/company-management/${r.tin}`}>
                          <p className="font-semibold text-[#4f46e5] dark:text-[#818cf8] truncate hover:underline cursor-pointer">
                            {r.nameLao || r.companyName || r.tin}
                          </p>
                        </Link>
                        {r.minerals && (
                          <p className="text-[10px] text-[#94a3b8]">
                            {r.minerals}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-[#64748b] dark:text-[#94a3b8] ${font}`}
                      >
                        {r.province || "-"}
                      </td>
                      <td
                        className={`px-4 py-3 text-[#64748b] dark:text-[#94a3b8] ${font}`}
                      >
                        {r.minerals || "-"}
                      </td>
                      <td
                        className={`px-4 py-3 text-[#64748b] dark:text-[#94a3b8] ${font}`}
                      >
                        <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#2d3348] text-[#475569] dark:text-[#94a3b8] text-[10px] font-bold">
                          {r.categoryName || r.filingType || "-"}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-[#d97706]  text-[11px]`}
                      >
                        {r.barcode || "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#1b4332] dark:text-[#95d5b2]  whitespace-nowrap">
                        {r.payAmt != null ? fmtLAKFull(r.payAmt) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#d97706] ">
                        {r.payAmt != null ? fmtUSDFull(r.payAmt / USD_TO_LAK) : "-"}
                      </td>
                      <td
                        className={`px-4 py-3 text-[#64748b] dark:text-[#94a3b8]  whitespace-nowrap`}
                      >
                        {formatLaoDate(r.paymentDate) || "-"}
                      </td>
                      <td
                        className={`px-4 py-3 text-[#94a3b8] ${font} max-w-[160px]`}
                      >
                        <p
                          className="truncate"
                          title={r.paymentRef || r.detail || r.note || ""}
                        >
                          {r.paymentRef || r.detail || r.note || "-"}
                        </p>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <span className={`text-xs text-[#94a3b8] ${font}`}>
              {lang === "lo" ? "ໜ້າ" : "Page"} {page} / {apiMeta.pages} ·{" "}
              {apiMeta.total.toLocaleString()} {lang === "lo" ? "ລາຍ" : "records"}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-lg"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              <span className="text-xs px-2 text-[#475569]">
                {page}/{apiMeta.pages}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-lg"
                onClick={() =>
                  setPage((p) => Math.min(apiMeta.pages, p + 1))
                }
                disabled={page === apiMeta.pages}
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
