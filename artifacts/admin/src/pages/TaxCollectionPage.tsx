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
import {
  SearchIcon,
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
  PrinterIcon,
  DollarSignIcon,
  TrendingUpIcon,
  AlertCircleIcon,
  ReceiptIcon,
  LayoutGridIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
  PercentIcon,
  BrainCircuitIcon,
  AlertTriangleIcon,
  InfoIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  XIcon,
  DownloadIcon,
  DatabaseIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  FilterIcon,
  TrendingDownIcon,
  BuildingIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import translations, { t } from "@/lib/translations";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { fmtLAKShort, fmtLAKFull, fmtUSDFull } from "@/lib/currencyFormat";
import { useBcelRate } from "@/hooks/useBcelRate";
import { useQuery } from "@tanstack/react-query";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { formatNumber } from "@/lib/utils";


/* ── Constants ─────────────────────────────────────────────────────────────── */
const font = "";

const fmtKip = (kip: number): string =>
  fmtLAKShort(kip).replace(/\s*ກີບ$/, "");
const fmtKipFull = (kip: number): string => fmtLAKFull(kip);

const getPaymentMonth = (raw: unknown): number | null => {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.getMonth() + 1;
  }

  const value = String(raw ?? "").trim();
  if (!value) return null;

  if (/^\d{8}$/.test(value)) {
    const iso = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date.getMonth() + 1;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getMonth() + 1;
};

/* typeCategory=tax is used for all tax-collection API calls; the backend
   positively matches only "ອາກອນ%" filing types (category codes 01-03),
   excluding fines, service fees, royalty, and withholding-from-services. */

const ANNUAL_TARGET_KIP = 8_500_000_000_000;

const LAO_MONTHS = [
  "ມ.ກ.",
  "ກ.ພ.",
  "ມີ.ນ.",
  "ເມ.ສ.",
  "ພ.ພ.",
  "ມິ.ຖ.",
  "ກ.ລ.",
  "ສ.ຫ.",
  "ກ.ຍ.",
  "ຕ.ລ.",
  "ພ.ຈ.",
  "ທ.ວ.",
];

const EN_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const TAX_DONUT_COLORS = [
  "#4f46e5",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#0ea5e9",
  "#e11d48",
  "#64748b",
];

const PAGE_SIZE = 50;

const normalizeTaxType = (value: unknown): string => {
  const normalized = String(value ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();

  return normalized || "Unknown";
};

const getTaxType = (row: { filingType?: unknown; categoryName?: unknown }) =>
  normalizeTaxType(row.filingType ?? row.categoryName);

/* ── Filing type colour + icon config — 7 mineral-sector tax types ─────── */
const FILING_CFG: Record<
  string,
  { color: string; icon: LucideIcon; short: string; full: string }
> = {
  ອາກອນລາຍຮັບ: {
    color: "#3b82f6",
    icon: DollarSignIcon,
    short: "ລາຍຮັບ",
    full: "ອາກອນລາຍຮັບ (Revenue Tax)",
  },
  ອາກອນກຳໄລ: {
    color: "#10b981",
    icon: TrendingUpIcon,
    short: "ກຳໄລ",
    full: "ອາກອນກຳໄລ (Profit Tax)",
  },
  ອາກອນມູນຄ່າເພີ່ມ: {
    color: "#f59e0b",
    icon: PercentIcon,
    short: "VAT",
    full: "ອາກອນມູນຄ່າເພີ່ມ (VAT)",
  },
  ອາກອນແຮງງານ: {
    color: "#8b5cf6",
    icon: UsersIcon,
    short: "ແຮງງານ",
    full: "ອາກອນແຮງງານ (Labour Tax)",
  },
  ອາກອນເງິນເດືອນ: {
    color: "#e11d48",
    icon: WalletIcon,
    short: "ເງິນເດືອນ",
    full: "ອາກອນເງິນເດືອນ (Income Tax)",
  },
  /* ── ຊື່ຕົວຈິງຈາກ LaoFida JSON ── */
  "ອາກອນເງິນເດືອນ ແລະ ແຮງງານທົ່ວໄປ": {
    color: "#e11d48",
    icon: WalletIcon,
    short: "ເງິນເດືອນ+ແຮງງານ",
    full: "ອາກອນເງິນເດືອນ ແລະ ແຮງງານທົ່ວໄປ (Payroll & Labour Tax)",
  },
  ອາກອນມອບເຫມົາ: {
    color: "#8b5cf6",
    icon: ReceiptIcon,
    short: "ມອບເໝົາ",
    full: "ອາກອນມອບເຫມົາ (Lump-sum Tax)",
  },
  ອາກອນຂົນສົ່ງ: {
    color: "#0ea5e9",
    icon: TruckIcon,
    short: "ຂົນສົ່ງ",
    full: "ອາກອນຂົນສົ່ງ (Transport Tax)",
  },
  ອາກອນອື່ນໆ: {
    color: "#64748b",
    icon: DatabaseIcon,
    short: "ອື່ນໆ",
    full: "ອາກອນອື່ນໆ (Miscellaneous)",
  },
  /* Legacy LaoFida names — mapped to nearest category */
  ອາກອນປະເພດຕ່າງໆ: {
    color: "#4f46e5",
    icon: LayoutGridIcon,
    short: "ປະເພດຕ່າງໆ",
    full: "ອາກອນປະເພດຕ່າງໆ",
  },
};

/* ── Dropdown and Tab mapping utility ─────────────────────────────────────── */

const DEFAULT_CFG = {
  color: "#64748b",
  icon: DatabaseIcon,
  short: "ອື່ນໆ",
  full: "ອາກອນອື່ນໆ",
};
const getCfg = (t: string) => FILING_CFG[t] ?? DEFAULT_CFG;

/* ── Types ──────────────────────────────────────────────────────────────────── */
interface LaoFilingRow {
  id: number | string;
  tin: string;
  year: number;
  filingType: string;
  payAmt: number;
  paymentDate: string | null;
  nameLao: string | null;
  province?: string | null;
  minerals?: string | null;
}
interface FilingTypeSummary {
  filingType: string;
  records: number;
  totalAmount: number;
}

/* ── AI data ────────────────────────────────────────────────────────────────── */
type TaxAiInsight = {
  lo: string;
  type: "positive" | "negative" | "neutral";
  metric?: string;
};
type TaxAiWarning = {
  id: string;
  severity: "critical" | "warning" | "info";
  lo: string;
  company: string;
  detailLo: string;
  amount?: string;
  date: string;
};

const TAX_INSIGHTS: Record<string, TaxAiInsight[]> = {
  all: [
    {
      lo: "ຍອດຊຳລະອາກອນທັງໝົດ 7 ປະເພດ — ຕິດຕາມຕາມເວລາຈິງ",
      type: "positive",
      metric: "7 ປະເພດ",
    },
    {
      lo: "ອາກອນເງິນເດືອນ ຫຼາຍໃບທີ່ສຸດ — ຜ່ານ LaoFida ຕົວຈິງ",
      type: "positive",
      metric: "3,782",
    },
    {
      lo: "AI ຄາດ: ຍອດຊຳລະ Q2 ຈະເພີ່ມ 5-8% ຖ້ານະໂຍບາຍຄົງຕົວ",
      type: "neutral",
      metric: "+5~8%",
    },
    {
      lo: "ອາກອນກຳໄລ vs VAT: ສັດສ່ວນ ຄວນ ຕ້ານ 2:1 ໃນຂະແໜງບໍ່ແຮ່",
      type: "negative",
      metric: "ກວດ",
    },
  ],
  ອາກອນລາຍຮັບ: [
    {
      lo: "ອາກອນລາຍຮັບ — ຄຳນວນ 2% ຂອງລາຍຮັບຂົ່ວໜ້າ",
      type: "neutral",
      metric: "2%",
    },
    {
      lo: "AI ກວດ 5 ບໍລິສັດ ລາຍຮັບ ຕ່ຳກວ່າ ການສົ່ງອອກ",
      type: "negative",
      metric: "5 ບໍລິສັດ",
    },
  ],
  ອາກອນກຳໄລ: [
    {
      lo: "98 ໃບ ຍອດລວມ 211 ຕື້ — ໜ້ອຍທີ່ສຸດໃນທຸກປະເພດ",
      type: "neutral",
      metric: "98",
    },
    {
      lo: "AI ກວດ 4 ບໍລິສັດ ແຈ້ງຂາດທຶນ ທັງທີ່ກຳໄລ",
      type: "negative",
      metric: "4 ບໍລິສັດ",
    },
    {
      lo: "ອາກອນກຳໄລ 24% — ອ້າງອີງ ກົດໝາຍ ອາກອນ ມາດຕາ 48",
      type: "neutral",
      metric: "24%",
    },
  ],
  ອາກອນມູນຄ່າເພີ່ມ: [
    { lo: "VAT 497 ໃບ ຍອດລວມ 103 ຕື້ກີບ", type: "positive", metric: "497" },
    {
      lo: "AI ກວດ 3 ໃບ VAT ຍັງລໍຖ້າ reconcile",
      type: "neutral",
      metric: "3 ໃບ",
    },
    { lo: "VAT 10% ທຸກສິນຄ້າ/ບໍລິການ ໃນລາວ", type: "neutral", metric: "10%" },
  ],
  ອາກອນແຮງງານ: [
    {
      lo: "ອາກອນແຮງງານ ຈ່າຍ employer 5% + employee 6% = 11%",
      type: "neutral",
      metric: "11%",
    },
    {
      lo: "AI ກວດ 3 ບໍລິສັດ ລາຍງານ ພະນັກງານ ຕ່ຳກວ່າ work permit",
      type: "negative",
      metric: "3 ບໍລິສັດ",
    },
  ],
  ອາກອນເງິນເດືອນ: [
    {
      lo: "3,782 ໃບ — ຫຼາຍທີ່ສຸດ ໃນທຸກປະເພດ",
      type: "positive",
      metric: "3,782",
    },
    {
      lo: "ຍອດລວມ 383 ຕື້ກີບ — ສ່ວນໃຫຍ່ຈາກອຸດສາຫະກຳແຮ່ທາດ",
      type: "neutral",
      metric: "383ຕ",
    },
    {
      lo: "AI ກວດ 3 ບໍລິສັດ ອາກອນ/ເງິນເດືອນ ຕ່ຳກວ່າ 5%",
      type: "negative",
      metric: "3 ບໍລິສັດ",
    },
  ],
  ອາກອນຂົນສົ່ງ: [
    {
      lo: "ອາກອນຂົນສົ່ງ — 0.5% ຂອງມູນຄ່າສິນຄ້າ/ໄລຍະທາງ",
      type: "neutral",
      metric: "0.5%",
    },
    {
      lo: "ຄວນ sync ກັບ ໃບ ດ່ານ ຜ່ານ ທາງ ທ ຸ ກ ໃ ບ",
      type: "negative",
      metric: "sync",
    },
  ],
  ອາກອນອື່ນໆ: [
    {
      lo: "ລາຍການທີ່ບໍ່ຈັດໜ່າຍ — ຕ້ອງກວດ ແລະ ຈຳແນກ",
      type: "negative",
      metric: "ກວດ",
    },
  ],
  ອາກອນປະເພດຕ່າງໆ: [
    {
      lo: "ຍອດລວມ 7.6 ລ້ານຕື້ — 97% ຂອງຍອດທັງໝົດ",
      type: "positive",
      metric: "97%",
    },
    { lo: "1,810 ໃບ — ລາຍການລວມຫຼາຍປະເພດ", type: "neutral", metric: "1,810" },
    {
      lo: "ຄວນກວດ ຂໍ້ຕົກລົງ ແລະ ອ້າງອີງ ເພື່ອຄວາມຖືກຕ້ອງ",
      type: "negative",
      metric: "ກວດ",
    },
  ],
};

const TAX_WARNINGS: TaxAiWarning[] = [];

const TAX_SEV_CFG = {
  critical: {
    lo: "ດ່ວນ",
    bg: "bg-[#fef2f2] dark:bg-[#2a0a0a]",
    border: "border-[#fecaca]",
    text: "text-[#dc2626]",
    badge: "bg-[#dc2626] text-white",
    Icon: AlertCircleIcon,
  },
  warning: {
    lo: "ເຕືອນ",
    bg: "bg-[#fffbeb] dark:bg-[#2a1f04]",
    border: "border-[#fcd34d]",
    text: "text-[#d97706]",
    badge: "bg-[#f59e0b] text-white",
    Icon: AlertTriangleIcon,
  },
  info: {
    lo: "ຂໍ້ມູນ",
    bg: "bg-[#eff6ff] dark:bg-[#0c1e3b]",
    border: "border-[#bfdbfe]",
    text: "text-[#2563eb]",
    badge: "bg-[#2563eb] text-white",
    Icon: InfoIcon,
  },
};

/* ── AI Insights Panel ──────────────────────────────────────────────────────── */
function TaxAiInsightsPanel({ tab }: { tab: string }) {
  const { language } = useLanguage();
  const s = translations.taxCollection;
  const insights = TAX_INSIGHTS[tab] || TAX_INSIGHTS["all"];
  const [expanded, setExpanded] = useState(true);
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
    <div className="bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3.5"
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
            <BrainCircuitIcon className="w-4 h-4 text-white" />
          </div>
          <span
            className={`font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ${font}`}
          >
            {t(s.aiInsightsTitle, language)}
          </span>
          <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
            {t(s.aiAuto, language)}
          </span>
        </div>
        {expanded ? (
          <ChevronUpIcon className="w-4 h-4 text-[#4f46e5]" />
        ) : (
          <ChevronDownIcon className="w-4 h-4 text-[#4f46e5]" />
        )}
      </button>
      {expanded && (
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
                {ins.metric && (
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold  ${colorMap[ins.type]} bg-white/60 dark:bg-black/20`}
                  >
                    {ins.metric}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── AI Warning Panel ───────────────────────────────────────────────────────── */
function TaxAiWarningPanel() {
  const { language } = useLanguage();
  const s = translations.taxCollection;
  const sevLabel: Record<string, string> = {
    critical: t(s.aiSevCritical, language),
    warning: t(s.aiSevWarning, language),
    info: t(s.aiSevInfo, language),
  };
  const [expanded, setExpanded] = useState(true);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [filterSev, setFilterSev] = useState("all");
  const warnings = TAX_WARNINGS.filter((w) => !dismissed.includes(w.id)).filter(
    (w) => filterSev === "all" || w.severity === filterSev,
  );
  const counts = {
    critical: warnings.filter((w) => w.severity === "critical").length,
    warning: warnings.filter((w) => w.severity === "warning").length,
    info: warnings.filter((w) => w.severity === "info").length,
  };
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#2a2d3e]"
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-gradient-to-br from-[#f59e0b] to-[#dc2626] rounded-lg">
            <AlertTriangleIcon className="w-4 h-4 text-white" />
          </div>
          <span
            className={`font-semibold text-sm text-[#1e293b] dark:text-white ${font}`}
          >
            {t(s.aiWarningsTitle, language)}
          </span>
          <div className="flex gap-1">
            {counts.critical > 0 && (
              <span className="px-1.5 py-0.5 bg-[#dc2626] text-white text-[10px] font-bold rounded-full">
                {formatNumber(counts.critical)}
              </span>
            )}
            {counts.warning > 0 && (
              <span className="px-1.5 py-0.5 bg-[#f59e0b] text-white text-[10px] font-bold rounded-full">
                {formatNumber(counts.warning)}
              </span>
            )}
            {counts.info > 0 && (
              <span className="px-1.5 py-0.5 bg-[#2563eb] text-white text-[10px] font-bold rounded-full">
                {formatNumber(counts.info)}
              </span>
            )}
          </div>
        </div>
        {expanded ? (
          <ChevronUpIcon className="w-4 h-4 text-[#64748b]" />
        ) : (
          <ChevronDownIcon className="w-4 h-4 text-[#64748b]" />
        )}
      </button>
      {expanded && (
        <div className="p-4">
          <div className="flex gap-1.5 mb-3 flex-wrap">
            {(["all", "critical", "warning", "info"] as const).map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSev(sev)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${font} ${
                  filterSev === sev
                    ? sev === "all"
                      ? "bg-[#1e293b] text-white"
                      : (TAX_SEV_CFG[sev]?.badge ?? "bg-[#1e293b] text-white")
                    : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#e2e8f0]"
                }`}
              >
                {sev === "all" ? t(s.aiAll, language) : sevLabel[sev]}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {warnings.length === 0 && (
              <p className={`text-center text-sm text-[#94a3b8] py-4 ${font}`}>
                {t(s.aiNoWarnings, language)}
              </p>
            )}
            {warnings.map((w) => {
              const sev = TAX_SEV_CFG[w.severity];
              return (
                <div
                  key={w.id}
                  className={`relative flex items-start gap-3 p-3 rounded-xl border ${sev.bg} ${sev.border}`}
                >
                  <sev.Icon
                    className={`w-4 h-4 mt-0.5 flex-shrink-0 ${sev.text}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${sev.badge}`}
                      >
                        {sevLabel[w.severity]}
                      </span>
                      <span
                        className={`text-xs font-semibold text-[#1e293b] dark:text-white truncate ${font}`}
                      >
                        {w.company}
                      </span>
                    </div>
                    <p className={`text-xs font-semibold ${sev.text} ${font}`}>
                      {w.lo}
                    </p>
                    <p
                      className={`text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-relaxed mt-0.5 ${font}`}
                    >
                      {w.detailLo}
                    </p>
                    {w.amount && (
                      <div className="mt-1.5 inline-flex px-2 py-0.5 bg-white/60 dark:bg-black/20 rounded">
                        <span className={`text-[10px] font-bold ${sev.text}`}>
                          {formatNumber(w.amount)}
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => setDismissed((d) => [...d, w.id])}
                    className="shrink-0 p-0.5 rounded-full hover:bg-black/10 transition-colors"
                  >
                    <XIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── AI toolbar button ───────────────────────────────────────────────────────── */
function TaxAiToolbarButton({ tab }: { tab: string }) {
  const { language } = useLanguage();
  const s = translations.taxCollection;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const insightsCount = (TAX_INSIGHTS[tab] || TAX_INSIGHTS["all"]).length;
  const totalCount = insightsCount + TAX_WARNINGS.length;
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
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-[12px] bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white shadow-sm hover:opacity-90 transition-opacity"
        data-testid="ai-tax-btn"
      >
        <BrainCircuitIcon className="w-4 h-4 shrink-0" />
        <span
          className={`hidden md:inline text-sm font-semibold whitespace-nowrap ${font}`}
        >
          {t(s.aiAudit, language)}
        </span>
        <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#f59e0b] text-white text-[10px] font-bold ">
          {formatNumber(totalCount)}
        </span>
        <ChevronDownIcon
          className={`hidden md:block w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[380px] max-w-[480px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl shadow-xl overflow-hidden">
          <div className="max-h-[70vh] overflow-y-auto">
            <div className="p-3 space-y-3">
              <TaxAiInsightsPanel tab={tab} />
              <TaxAiWarningPanel />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   Main Page Component
══════════════════════════════════════════════════════════════════════════════ */
export function TaxCollectionPage() {
  const USD_TO_LAK = useBcelRate();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const s = translations.taxCollection;
  const [activeTab, setActiveTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  // Date range filter — the single source of truth for the period. We send
  // real ?startDate/?endDate (day precision) to the API instead of just a year,
  // so a single-day / partial-month selection actually narrows the data.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const { startDate, endDate } = dateRangeToQueryParams(dateRange);
  const periodLabel = formatPeriodLabel(dateRange, isLo);
  const [provinceFilter, setProvinceFilter] = useState("");
  const [laoPage, setLaoPage] = useState(1);
  // Server-side aggregates (correct over ALL rows, tiny payload) drive the
  // KPIs, charts, top-10 and type tabs. The table fetches a paginated slice.
  const { data: summary } = useQuery<any>({
    queryKey: ["/api/gov-revenue/taxes/summary", startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams();
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/taxes/summary?${q}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: rawTaxes = [], isLoading: laoLoadingStatus } = useQuery<any[]>({
    queryKey: ["/api/gov-revenue/taxes", search, startDate, endDate],
    queryFn: async () => {
      const q = new URLSearchParams({ limit: "500" });
      if (search.trim()) q.set("search", search.trim());
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      const res = await fetch(`/api/gov-revenue/taxes?${q}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    }
  });

  // ── Aggregates derived from the server summary (replaces client-side scans) ──
  const byType = useMemo<FilingTypeSummary[]>(() => {
    const m = new Map<string, { records: number; totalAmount: number }>();
    for (const r of (summary?.byType ?? []) as {
      type: string;
      amount: number;
      count: number;
    }[]) {
      const k = normalizeTaxType(r.type);
      const cur = m.get(k) || { records: 0, totalAmount: 0 };
      cur.records += r.count;
      cur.totalAmount += r.amount;
      m.set(k, cur);
    }
    return Array.from(m.entries())
      .map(([filingType, v]) => ({
        filingType,
        records: v.records,
        totalAmount: v.totalAmount,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);
  }, [summary]);

  const monthlyData = useMemo(() => {
    const m = new Map<number, { records: number; totalAmount: number }>();
    for (const r of (summary?.byMonth ?? []) as {
      month: string;
      amount: number;
      count: number;
    }[]) {
      const mn = parseInt(r.month.slice(5, 7), 10);
      if (!mn) continue;
      const cur = m.get(mn) || { records: 0, totalAmount: 0 };
      cur.records += r.count;
      cur.totalAmount += r.amount;
      m.set(mn, cur);
    }
    return Array.from(m.entries())
      .map(([month, v]) => ({ month, ...v }))
      .sort((a, b) => a.month - b.month);
  }, [summary]);

  const top10Data = useMemo(
    () =>
      ((summary?.topCompanies ?? []) as {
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
    [summary],
  );

  const provinceOptions = useMemo(() => {
    const provinces = ((summary?.byProvince ?? []) as { province: string }[])
      .map((p) => p.province)
      .filter((v) => v && v !== "(ບໍ່ລະບຸ)")
      .sort((a, b) => a.localeCompare(b));
    return [
      { value: "", label: t(s.allProvinces, language) },
      ...provinces.map((value) => ({ value, label: value })),
    ];
  }, [summary, language, s.allProvinces]);

  const provinceFilteredTaxes = useMemo(() => {
    if (!provinceFilter) return rawTaxes;
    return rawTaxes.filter((row: any) => row.province === provinceFilter);
  }, [rawTaxes, provinceFilter]);

  const visibleTaxes = useMemo(() => {
    if (activeTab === "all") return provinceFilteredTaxes;
    return provinceFilteredTaxes.filter(
      (row: any) => getTaxType(row) === activeTab,
    );
  }, [provinceFilteredTaxes, activeTab]);

  const laoPages = useMemo(
    () => Math.max(1, Math.ceil(visibleTaxes.length / PAGE_SIZE)),
    [visibleTaxes.length],
  );

  useEffect(() => {
    if (laoPage > laoPages) {
      setLaoPage(laoPages);
    }
  }, [laoPage, laoPages]);

  const currentLaoPage = Math.min(laoPage, laoPages);

  const laoRows = useMemo<LaoFilingRow[]>(() => {
    return visibleTaxes
      .slice((currentLaoPage - 1) * PAGE_SIZE, currentLaoPage * PAGE_SIZE)
      .map((row: any) => ({
        ...row,
        filingType: getTaxType(row),
        payAmt: Number(row.amount ?? row.payAmt ?? 0),
        nameLao: row.companyName ?? row.nameLao ?? null,
        province: row.province ?? null,
        minerals: row.minerals ?? null,
      }));
  }, [visibleTaxes, currentLaoPage]);

  const laoMeta = useMemo(
    () => ({
      total: visibleTaxes.length,
      pages: laoPages,
      page: currentLaoPage,
    }),
    [visibleTaxes.length, laoPages, currentLaoPage],
  );

  /* ── KPI derived values (from server summary) ── */
  const totalRecords = useMemo(
    () => Number(summary?.totals?.count ?? 0),
    [summary],
  );
  const totalAmountKip = useMemo(
    () => Number(summary?.totals?.amount ?? 0),
    [summary],
  );
  const totalCompanies = useMemo(
    () => Number(summary?.totals?.companies ?? 0),
    [summary],
  );
  const totalProvinces = useMemo(
    () => (summary?.byProvince?.length ?? 0) as number,
    [summary],
  );
  const top10Total = useMemo(
    () => top10Data.reduce((sum, row) => sum + row.totalPaid, 0),
    [top10Data],
  );
  const topContributor = top10Data[0] ?? null;
  const topByCount = useMemo(
    () => byType.slice().sort((a, b) => b.records - a.records)[0],
    [byType],
  );
  const topByAmount = useMemo(
    () => byType.slice().sort((a, b) => b.totalAmount - a.totalAmount)[0],
    [byType],
  );

  /* ── Active type data (drives dynamic KPI cards) ── */
  const activeTypeData = useMemo(
    () =>
      activeTab === "all"
        ? null
        : (byType.find((r) => r.filingType === activeTab) ?? null),
    [activeTab, byType],
  );
  const displayRecords = activeTypeData ? activeTypeData.records : totalRecords;
  const displayAmount = activeTypeData
    ? activeTypeData.totalAmount
    : totalAmountKip;

  /* ── Dynamic tabs derived from API data ── */
  const TABS = useMemo(() => {
    const dynamicTabs = byType.map((r) => ({
      id: r.filingType,
      label: r.filingType,
      icon: getCfg(r.filingType).icon,
      count: r.records,
    }));
    return [
      {
        id: "all",
        label: t(s.allTaxes, language),
        icon: LayoutGridIcon,
        count: totalRecords,
      },
      ...dynamicTabs,
    ];
  }, [byType, totalRecords, language, s.allTaxes]);

  /* ── Dynamic dropdown options derived from API data ── */
  const dynamicTaxTypeOptions = useMemo(() => {
    return [
      { value: "all", label: t(s.allTaxes, language) },
      ...byType.map((r) => ({ value: r.filingType, label: r.filingType })),
    ];
  }, [byType, language, s.allTaxes]);

  /* ── Active type summary (for inline card below tabs) ── */
  const activeTypeSummary =
    activeTab === "all" ? null : byType.find((r) => r.filingType === activeTab);

  return (
    <div
      className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}
      data-testid="page-tax-collection"
    >
      {/* ── Sticky header ── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-[#eef2ff] dark:bg-[#1e1b3a] flex items-center justify-center">
                <ReceiptIcon className="w-4 h-4 text-[#4f46e5]" />
              </div>
              <h1
                className={`text-xl font-bold text-[#1e293b] dark:text-white ${font}`}
                data-testid="heading-tax-collection"
              >
                {t(s.pageTitle, language)}
              </h1>
            </div>
            <p className={`text-sm text-[#64748b] dark:text-[#94a3b8] ${font}`}>
              {t(s.pageSubtitlePrefix, language)}{" "}
              {totalRecords.toLocaleString()} {t(s.pageSubtitleSuffix, language)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <BcelRateWidget />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-3 sm:p-6">
        {/* ── Search & Filter Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-0.5">
              <SearchIcon className="w-4 h-4 text-[#4f46e5]" />
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {t(s.searchData, language)}
              </h3>
            </div>
            <p
              className={`text-xs text-[#64748b] dark:text-[#94a3b8] pl-6 ${font}`}
            >
              {t(s.searchHint, language)}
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
                  setLaoPage(1);
                }}
                placeholder={t(s.searchPlaceholder, language)}
                className={`w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10 transition-all ${font}`}
              />
            </div>
            <DateRangeFilter
              value={dateRange}
              onChange={(r) => {
                setDateRange(r);
                setLaoPage(1);
              }}
              lo={language === "lo"}
            />
            <DropdownFilter
              value={activeTab}
              options={dynamicTaxTypeOptions}
              onChange={(v) => {
                setActiveTab(v);
                setLaoPage(1);
              }}
              icon={FilterIcon}
            />
            <DropdownFilter
              value={provinceFilter}
              options={provinceOptions}
              onChange={(v) => {
                setProvinceFilter(v);
                setLaoPage(1);
              }}
              icon={BuildingIcon}
            />
            {(search || dateRange.preset !== "this_year" || activeTab !== "all" || provinceFilter) && (
              <button
                onClick={() => {
                  setSearch("");
                  const def = computePreset("this_year");
                  setDateRange(def);
                  setActiveTab("all");
                  setProvinceFilter("");
                  setLaoPage(1);
                }}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#ef4444] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#2a0a0a] hover:bg-[#fee2e2] transition-colors ${font}`}
              >
                <XIcon className="w-3.5 h-3.5" />
                {t(s.clearFilter, language)}
              </button>
            )}
          </div>
        </div>

        {/* ══ KPI Cards (4 ຫຼັກ) ══ */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 gap-3"
          data-testid="section-kpi"
        >
          {/* Card 1: ຍອດອາກອນລວມ */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-2xl p-4 text-white shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <p className={`text-xs text-white/80 ${font}`}>{t(s.totalTax, language)}</p>
              <div className="p-1.5 rounded-lg bg-white/15">
                <DollarSignIcon className="w-4 h-4 text-white" />
              </div>
            </div>
            <div className="mb-3">
              <PeriodBadge label={periodLabel} />
            </div>
            <div className="flex flex-col">
              <p className="text-2xl font-bold  tabular-nums leading-tight">
                {totalAmountKip > 0 ? fmtKip(totalAmountKip) : "—"}
              </p>
              {totalAmountKip > 0 && (
                <p className={`text-[11px] text-white/90  mt-0.5 font-bold`}>
                  ≈ {fmtUSDFull(totalAmountKip / USD_TO_LAK)}
                </p>
              )}
            </div>
            <p className={`text-[11px] text-white/70 mt-0.5 ${font}`}>
              {t(s.kipUnit, language)} · {totalRecords.toLocaleString()} {t(s.itemsUnit, language)}
            </p>
            <div className="flex items-center gap-1 mt-2">
              <ReceiptIcon className="w-3.5 h-3.5 text-emerald-300" />
              <span
                className={`text-xs font-semibold text-emerald-300 ${font}`}
              >
                {activeTab === "all" ? t(s.allTaxTypes, language) : activeTab}
              </span>
            </div>
            <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-white/8" />
          </div>

          {/* Card 2: ຈຳນວນລາຍການ */}
          <div className="relative overflow-hidden bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <p
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {t(s.recordsCount, language)}
              </p>
              <div className="p-1.5 rounded-lg bg-[#f0fdf4]">
                <ReceiptIcon className="w-4 h-4 text-[#16a34a]" />
              </div>
            </div>
            <div className="mb-3">
              <PeriodBadge label={periodLabel} />
            </div>
            <p className="text-2xl font-bold  tabular-nums text-[#16a34a]">
              {totalRecords.toLocaleString()}
            </p>
            <div className="mt-2 h-1.5 bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all bg-[#16a34a]"
                style={{
                  width: `${Math.min(100, totalRecords === 0 ? 0 : (totalCompanies / totalRecords) * 100)}%`,
                }}
              />
            </div>
            <p
              className={`text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1 ${font}`}
            >
              {totalCompanies.toLocaleString()} {t(s.payingCompanies, language)}
            </p>
            <div className="flex items-center gap-1 mt-1.5">
              <UsersIcon className="w-3.5 h-3.5 text-[#16a34a]" />
              <span className={`text-xs font-semibold text-[#16a34a] ${font}`}>
                {totalProvinces.toLocaleString()} {t(s.provincesUnit, language)}
              </span>
            </div>
          </div>

          {/* Card 3: ຍອດ Top 10 */}
          <div className="relative overflow-hidden bg-white dark:bg-[#1a1d2e] border border-[#fecaca] dark:border-[#7f1d1d] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <p
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {t(s.top10Total, language)}
              </p>
              <div className="p-1.5 rounded-lg bg-[#fef2f2]">
                <BuildingIcon className="w-4 h-4 text-[#dc2626]" />
              </div>
            </div>
            <div className="mb-3">
              <PeriodBadge label={periodLabel} />
            </div>
            <div className="flex flex-col">
              <p className="text-2xl font-bold  tabular-nums text-[#dc2626]">
                {top10Data.length > 0 ? fmtKip(top10Total) : "—"}
              </p>
              {top10Data.length > 0 && (
                <p className="text-[11px] text-[#dc2626]/80  mt-0.5 font-bold">
                  ≈ {fmtUSDFull(top10Total / USD_TO_LAK)}
                </p>
              )}
            </div>
            <p
              className={`text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5 ${font}`}
            >
              {t(s.kipUnit, language)} · {t(s.top10CompaniesSuffix, language)}
            </p>
            <div className="flex items-center gap-1 mt-2">
              <BuildingIcon className="w-3.5 h-3.5 text-[#16a34a]" />
              <span className={`text-xs font-semibold text-[#16a34a] ${font}`}>
                {top10Data.length} {t(s.companiesUnit, language)}
              </span>
            </div>
          </div>

          {/* Card 4: ຍອດ TOP ບໍລິສັດ */}
          <div className="relative overflow-hidden bg-white dark:bg-[#1a1d2e] border border-[#fcd34d] dark:border-[#78350f] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <p
                className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {t(s.top1Company, language)}
              </p>
              <div className="p-1.5 rounded-lg bg-[#fffbeb]">
                <WalletIcon className="w-4 h-4 text-[#d97706]" />
              </div>
            </div>
            <div className="mb-3">
              <PeriodBadge label={periodLabel} />
            </div>
            <div className="flex flex-col">
              <p className="text-2xl font-bold  tabular-nums text-[#d97706]">
                {topContributor ? fmtKip(topContributor.totalPaid) : "—"}
              </p>
              {topContributor && (
                <p className="text-[11px] text-[#d97706]/80  mt-0.5 font-bold">
                  ≈ {fmtUSDFull(topContributor.totalPaid / USD_TO_LAK)}
                </p>
              )}
            </div>
            <p
              className={`text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5 truncate ${font}`}
            >
              {topContributor?.nameLao || t(s.noData, language)}
            </p>
            <div className="flex items-center gap-1 mt-2">
              <TrendingUpIcon className="w-3.5 h-3.5 text-[#d97706]" />
              <span className={`text-xs font-semibold text-[#d97706] ${font}`}>
                {topContributor
                  ? `${topContributor.records.toLocaleString()} ${t(s.itemsUnit, language)}`
                  : ""}
              </span>
            </div>
          </div>
        </div>

        {/* ══ Visual Analytics: Donut + Stacked Bar + Top10 Table ══ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Donut Chart: Tax Composition */}
          <div
            className="lg:col-span-4 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4"
            data-testid="chart-tax-composition"
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {t(s.donutTitle, language)}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {t(s.donutSubtitle, language)}
            </p>
            {byType.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={byType}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    dataKey="totalAmount"
                    nameKey="filingType"
                    paddingAngle={2}
                  >
                    {byType.map((_, i) => (
                      <Cell
                        key={i}
                        fill={TAX_DONUT_COLORS[i % TAX_DONUT_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number, name: string) => [
                      fmtKipFull(v),
                      name,
                    ]}
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  />
                  <Legend
                    iconSize={8}
                    formatter={(value) => (
                      <span className={`text-[10px] ${font}`}>{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              /* Fallback state when API not loaded or no data */
              <div className="flex flex-col h-48 items-center justify-center text-sm text-[#94a3b8] dark:text-[#64748b] gap-2">
                <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-50" />
                <span>{t(s.loadingFromDb, language)}</span>
              </div>
            )}
          </div>

          {/* Bar Chart: Monthly Filing Count (real data) */}
          <div
            className="lg:col-span-8 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4"
            data-testid="chart-compliance-status"
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {t(s.monthlyFilingsTitle, language)}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {t(s.monthlyFilingsSubtitle, language)}
            </p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={monthlyData.map((d) => ({
                  month:
                    (language === "lo" ? LAO_MONTHS : EN_MONTHS)[d.month - 1] ??
                    String(d.month),
                  [t(s.chartItems, language)]: d.records,
                  [t(s.chartAmount, language)]: Math.round(
                    d.totalAmount / 1_000_000_000,
                  ),
                }))}
                margin={{ top: 5, right: 5, left: -15, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v) => `${v}ຕ`}
                />
                <Tooltip
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(v: number, name: string) => [
                    name === t(s.chartAmount, language)
                      ? `${v.toLocaleString()} ${t(s.billionUnit, language)}`
                      : `${v.toLocaleString()} ${t(s.itemsUnit, language)}`,
                    name,
                  ]}
                />
                <Legend
                  iconSize={8}
                  formatter={(value) => (
                    <span className={`text-[10px] ${font}`}>{value}</span>
                  )}
                />
                <Bar
                  yAxisId="left"
                  dataKey={t(s.chartItems, language)}
                  fill="#4f46e5"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey={t(s.chartAmount, language)}
                  fill="#10b981"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ══ Top 10 Taxpayers Table ══ */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-top10-taxpayers"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {t(s.top10TableTitle, language)}
              </h3>
              <p className={`text-xs text-[#94a3b8] ${font}`}>
                {t(s.top10TableSubtitle, language)}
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
                    {t(s.companyCol, language)}
                  </th>
                  <th className="text-left px-3 py-2.5 font-medium hidden sm:table-cell">
                    TIN
                  </th>
                  <th className="text-right px-3 py-2.5 font-medium hidden md:table-cell">
                    {t(s.recordsCol, language)}
                  </th>
                  <th className="text-right px-3 py-2.5 font-medium">
                    {t(s.amountKipCol, language)}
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
                          {fmtLAKFull(row.totalPaid)}
                        </p>
                        <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                          {fmtUSDFull(row.totalPaid / USD_TO_LAK)}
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
                      {t(s.noData, language)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 3. Tabs + LaoFida Table ── */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="section-tab-table"
        >
          {/* ── Tab bar (ປະເພດອາກອນ) ── */}
          <div
            className="flex items-center gap-2 overflow-x-auto px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]"
            data-testid="tabs-tax-strip"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              const cfg =
                tab.id === "all" ? { color: "#4f46e5" } : getCfg(tab.id);
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearch("");
                    setLaoPage(1);
                  }}
                  data-testid={`tab-${tab.id}`}
                  className={`flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-150 ${font} ${
                    active
                      ? "text-white shadow-sm"
                      : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f0eeff] dark:hover:bg-[#252840] hover:text-[#4f46e5]"
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: cfg.color,
                          boxShadow: `0 2px 6px ${cfg.color}40`,
                        }
                      : {}
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-bold min-w-[18px] text-center px-1 py-0.5 rounded-full ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b] dark:text-[#94a3b8]"
                    }`}
                  >
                    {tab.count.toLocaleString()}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search bar */}
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLaoPage(1);
                }}
                placeholder={t(s.tablePlaceholder, language)}
                className={`w-full pl-8 pr-3 py-2 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#131520] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] ${font}`}
                data-testid="search-tax"
              />
            </div>
            <button
              className={`ml-auto flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#94a3b8] text-sm hover:bg-[#f0eeff] hover:text-[#4f46e5] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors shrink-0 ${font}`}
              data-testid="btn-download-tax"
            >
              <DownloadIcon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline font-medium">{t(s.download, language)}</span>
            </button>
          </div>

          {/* Active type inline summary bar */}
          {activeTypeSummary && (
            <div
              className="px-4 py-2.5 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-4 text-xs"
              style={{
                borderLeftWidth: 4,
                borderLeftColor: getCfg(activeTypeSummary.filingType).color,
              }}
            >
              <span
                className={`font-semibold text-[#1e293b] dark:text-white ${font}`}
              >
                {activeTypeSummary.filingType}
              </span>
              <span className=" text-[#64748b]">
                {activeTypeSummary.records.toLocaleString()} {t(s.filingsUnit, language)}
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={` font-bold`}
                  style={{ color: getCfg(activeTypeSummary.filingType).color }}
                >
                  {fmtKipFull(activeTypeSummary.totalAmount)}
                </span>
                <span className=" text-[#94a3b8] text-[11px]">
                  (≈ {fmtUSDFull(activeTypeSummary.totalAmount / USD_TO_LAK)})
                </span>
              </div>
              <button
                onClick={() => {
                  setActiveTab("all");
                  setLaoPage(1);
                }}
                className={`ml-auto flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b] hover:bg-[#e0e7ff] hover:text-[#4f46e5] transition-colors text-xs ${font}`}
              >
                <XIcon className="w-3 h-3" /> {t(s.clearFilterShort, language)}
              </button>
            </div>
          )}

          {/* LaoFida Filing Table */}
          <div className="overflow-x-auto">
            {laoLoadingStatus ? (
              <div
                className={`py-16 flex flex-col items-center justify-center text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                <div className="w-8 h-8 mb-3 rounded-full border-2 border-[#4f46e5]/20 border-t-[#4f46e5] animate-spin"></div>
                <p className="text-sm font-semibold">{t(s.loadingData, language)}</p>
                <p className="text-xs mt-1">{t(s.fetchingDb, language)}</p>
              </div>
            ) : (
              <table
                className="w-full text-sm"
                data-testid="table-laofida-filing"
              >
                <thead>
                  <tr
                    className={`bg-[#eef2ff] dark:bg-[#1a1b3a] text-[#64748b] dark:text-[#94a3b8] text-xs uppercase ${font}`}
                  >
                    <th className="text-left px-4 py-3 font-medium w-10">ລຳດັບ</th>
                    <th className="text-left px-4 py-3 font-medium w-[140px]">TIN</th>
                    <th className="text-left px-4 py-3 font-medium">
                      {t(s.companyCol, language)}
                    </th>
                    <th className="text-left px-4 py-3 font-medium">{t(s.provinceCol, language)}</th>
                    <th className="text-center px-4 py-3 font-medium">{t(s.yearCol, language)}</th>
                    <th className="text-left px-4 py-3 font-medium">
                      {t(s.taxTypeCol, language)}
                    </th>
                    <th className="text-right px-4 py-3 font-medium">
                      {t(s.amountKipCol2, language)}
                    </th>
                    <th className="text-center px-4 py-3 font-medium">
                      {t(s.payDateCol, language)}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
                  {laoRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className={`py-10 text-center text-[#94a3b8] text-sm ${font}`}
                      >
                        {t(s.noData, language)}
                      </td>
                    </tr>
                  )}
                  {laoRows.map((r, idx) => {
                    const cfg = getCfg(r.filingType);
                    return (
                      <tr
                        key={`${activeTab}-${currentLaoPage}-${r.id}-${idx}`}
                        className="hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]/40 dark:hover:bg-[#1e2235] transition-colors"
                      >
                        <td
                          className={`px-4 py-2.5 text-[#94a3b8] text-xs ${font}`}
                        >
                          {(currentLaoPage - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b] text-xs whitespace-nowrap">
                          {r.tin}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-medium ${font} max-w-[260px]`}
                        >
                          <Link href={`/company-management/${r.tin}`}>
                            <p className="truncate text-[#4f46e5] dark:text-[#818cf8] hover:underline cursor-pointer">
                              {r.nameLao || "—"}
                            </p>
                          </Link>
                        </td>
                        <td
                          className={`px-4 py-2.5 text-[#475569] dark:text-[#94a3b8] text-xs ${font}`}
                        >
                          {r.province || "—"}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-center text-[#64748b] text-xs ${font}`}
                        >
                          {r.year || "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${font}`}
                            style={{
                              background: cfg.color + "18",
                              color: cfg.color,
                            }}
                          >
                            {r.filingType || cfg.short}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {r.payAmt ? (
                            <>
                              <p className="font-bold text-[#4f46e5]  text-xs tabular-nums">
                                {fmtLAKFull(r.payAmt)}
                              </p>
                              <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                                {fmtUSDFull(r.payAmt / USD_TO_LAK)}
                              </p>
                            </>
                          ) : (
                            <span className="text-[#94a3b8] text-xs">—</span>
                          )}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-center text-[#64748b] text-xs ${font}`}
                        >
                          {formatLaoDate(r.paymentDate) || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          <div
            className={`px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 text-xs text-[#64748b] ${font}`}
          >
            <span>
              {t(s.paginationTotal, language)} {laoMeta.total.toLocaleString()} {t(s.itemsUnit, language)} · {t(s.paginationPage, language)} {laoMeta.page}/
              {laoMeta.pages}
              {rawTaxes.length >= 10000 && Number(summary?.totals?.count ?? 0) > rawTaxes.length && (
                <span className="text-[#f59e0b]"> · {language === "lo" ? "ສະແດງ 10,000 ທຳອິດ — ແຄບຊ່ວງວັນທີ" : "showing first 10,000 — narrow the date range"}</span>
              )}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setLaoPage((p) => Math.max(1, p - 1))}
                disabled={currentLaoPage <= 1}
                className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] disabled:opacity-40 hover:bg-[#f0eeff] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
              >
                <ChevronLeftIcon className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() =>
                  setLaoPage((p) => Math.min(laoMeta.pages, p + 1))
                }
                disabled={currentLaoPage >= laoMeta.pages}
                className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] disabled:opacity-40 hover:bg-[#f0eeff] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
              >
                <ChevronRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
