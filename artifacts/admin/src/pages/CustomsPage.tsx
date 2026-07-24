import { useState, useRef, useEffect, useMemo } from "react";
import { Link } from "wouter";
import type { LucideIcon } from "lucide-react";
import {
  SearchIcon,
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
  FileTextIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ReceiptIcon,
  ArrowUpRightIcon,
  ArrowDownLeftIcon,
  BuildingIcon,
  FilterIcon,
  BrainCircuitIcon,
  AlertTriangleIcon,
  AlertCircleIcon,
  InfoIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ShieldCheckIcon,
  XIcon,
  DatabaseIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { useBcelRate } from "@/hooks/useBcelRate";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import { fmtLAKShort } from "@/lib/currencyFormat";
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
import { useQuery } from "@tanstack/react-query";
import {
  DateRangeFilter,
  computePreset,
  dateRangeToQueryParams,
  dateRangeFullYear,
  type DateRange,
} from "@/components/DateRangeFilter";
import { formatNumber } from "@/lib/utils";


/* ── Constants ────────────────────────────────────────────────────────────── */
const font = "";
const fmtUsd = (usd: number | string) => {
  const x = Number(String(usd).replace(/,/g, ""));
  if (!Number.isFinite(x)) return "$0";
  return "$" + x.toLocaleString("en-US", { minimumFractionDigits: x % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 });
};

const fmtLakFull = (lak: number | string): string => {
  const x = Number(String(lak).replace(/,/g, ""));
  return (Number.isFinite(x) ? x.toLocaleString("en-US") : "0") + " ກີບ";
};

const fmtLakBillionTick = (value: number | string): string => {
  const x = Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(x)) return "0ຕ";
  return `${x.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: x < 10 ? 1 : 0,
  })}ຕ`;
};

const normalizeChartLabel = (value: string | number | null | undefined): string =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

const truncateChartLabel = (
  value: string | number | null | undefined,
  maxLength = 18,
): string => {
  const normalized = normalizeChartLabel(value);
  if (!normalized) return "-";
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1)}…`;
};

const resolveCustomsCompanyName = (row: any): string =>
  String(
    row.nameLao ||
    row.companyName ||
    row.importerName ||
    row.exporterName ||
    row.tin ||
    "-",
  ).trim() || "-";

const resolveCustomsTaxAmount = (row: any): number => {
  const invoiceAmountNmu =
    row.invoice_amount_nmu ??
    row.invoiceAmountNmu ??
    row.rawData?.invoice_amount_nmu ??
    row.rawData?.invoiceAmountNmu ??
    row.rawData?.vitInvAmtNmu;

  if (
    invoiceAmountNmu !== null &&
    invoiceAmountNmu !== undefined &&
    invoiceAmountNmu !== ""
  ) {
    const normalizedInvoiceAmountNmu = Number(invoiceAmountNmu);
    return Number.isFinite(normalizedInvoiceAmountNmu)
      ? normalizedInvoiceAmountNmu
      : 0;
  }

  const directTax = Number(
    row.totalTax ??
    row.total_tax ??
    row.rawData?.totalTax ??
    row.rawData?.total_tax ??
    row.rawData?.totaltax ??
    row.rawData?.total ??
    0,
  );
  const componentTax =
    Number(row.cdAmount ?? row.cd ?? row.rawData?.cd ?? 0) +
    Number(row.vatAmount ?? row.vat ?? row.rawData?.vat ?? 0) +
    Number(row.excAmount ?? row.exc ?? row.rawData?.exc ?? 0) +
    Number(row.exdAmount ?? row.exd ?? row.rawData?.exd ?? 0) +
    Number(row.btAmount ?? row.bt ?? row.rawData?.bt ?? 0) +
    Number(row.edrAmount ?? row.edr ?? row.rawData?.edr ?? 0);

  if (Number.isFinite(directTax) && directTax > 0) {
    return directTax;
  }

  if (Number.isFinite(componentTax) && componentTax > 0) {
    return componentTax;
  }

  return 0;
};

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
const CUSTOMS_DONUT_COLORS = ["#059669", "#f59e0b", "#4f46e5", "#8b5cf6"];

/* ── Types ────────────────────────────────────────────────────────────────── */
type DeclStatus = "cleared" | "pending" | "overdue";

interface ExportRecord {
  id: string;
  date: string;
  declNo: string;
  company: string;
  mineral: string;
  quantityTons: number;
  checkpoint: string;
  dutyUsd: number;
  status: DeclStatus;
}

interface ImportRecord {
  id: string;
  date: string;
  declNo: string;
  company: string;
  items: string;
  cifUsd: number;
  dutyUsd: number;
  status: DeclStatus;
}

/* ── Checkpoints ──────────────────────────────────────────────────────────── */
const CHECKPOINTS = [
  "ທັງໝົດ",
  "ດ່ານບໍ່ເຕັນ",
  "ດ່ານຂົວມິດຕະພາບ",
  "ດ່ານນໍ້າຮ້ອນ",
  "ດ່ານວັງເຕົ່າ",
  "ດ່ານແດນສະຫວັນ",
];

const MINERALS = [
  "ທອງຄຳ",
  "ທອງແດງ",
  "ເຫຼັກ",
  "ຊີ່ງ (Zinc)",
  "ຕາ (Tin)",
  "ໄຕໂນ (Titanium)",
];

/* ── Static Export Data ───────────────────────────────────────────────────── */
const EXPORT_RECORDS: ExportRecord[] = [
  {
    id: "EX-2025-0001",
    date: "2025-11-05",
    declNo: "LAO-EX-25-001847",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantityTons: 12.5,
    checkpoint: "ດ່ານບໍ່ເຕັນ",
    dutyUsd: 187_500,
    status: "cleared",
  },
  {
    id: "EX-2025-0002",
    date: "2025-11-08",
    declNo: "LAO-EX-25-001902",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    quantityTons: 480.0,
    checkpoint: "ດ່ານຂົວມິດຕະພາບ",
    dutyUsd: 144_000,
    status: "cleared",
  },
  {
    id: "EX-2025-0003",
    date: "2025-11-12",
    declNo: "LAO-EX-25-001955",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ເຫຼັກ",
    quantityTons: 2_100,
    checkpoint: "ດ່ານແດນສະຫວັນ",
    dutyUsd: 105_000,
    status: "pending",
  },
  {
    id: "EX-2025-0004",
    date: "2025-11-15",
    declNo: "LAO-EX-25-002014",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    mineral: "ຊີ່ງ (Zinc)",
    quantityTons: 650.0,
    checkpoint: "ດ່ານນໍ້າຮ້ອນ",
    dutyUsd: 97_500,
    status: "cleared",
  },
  {
    id: "EX-2025-0005",
    date: "2025-11-20",
    declNo: "LAO-EX-25-002087",
    company: "ບໍລິສັດ ມິດ ສາມັກຄີ ຈຳກັດ",
    mineral: "ຕາ (Tin)",
    quantityTons: 88.0,
    checkpoint: "ດ່ານບໍ່ເຕັນ",
    dutyUsd: 66_000,
    status: "overdue",
  },
  {
    id: "EX-2025-0006",
    date: "2025-11-22",
    declNo: "LAO-EX-25-002134",
    company: "ບໍລິສັດ ສຸວັນນະເຂດ ຄ້ຳ",
    mineral: "ທອງຄຳ",
    quantityTons: 8.2,
    checkpoint: "ດ່ານວັງເຕົ່າ",
    dutyUsd: 123_000,
    status: "cleared",
  },
  {
    id: "EX-2025-0007",
    date: "2025-11-25",
    declNo: "LAO-EX-25-002201",
    company: "ບໍລິສັດ ອາສຽນ ລາວ ຈຳກັດ",
    mineral: "ທອງແດງ",
    quantityTons: 310.0,
    checkpoint: "ດ່ານຂົວມິດຕະພາບ",
    dutyUsd: 93_000,
    status: "pending",
  },
  {
    id: "EX-2025-0008",
    date: "2025-11-28",
    declNo: "LAO-EX-25-002278",
    company: "ບໍລິສັດ ຟີນິກ ມາຍນິ້ງ ລາວ",
    mineral: "ໄຕໂນ (Ti)",
    quantityTons: 420.0,
    checkpoint: "ດ່ານແດນສະຫວັນ",
    dutyUsd: 84_000,
    status: "cleared",
  },
  {
    id: "EX-2025-0009",
    date: "2025-12-03",
    declNo: "LAO-EX-25-002355",
    company: "ບໍລິສັດ ທ້ອງຟ້າ ມາຍນິ້ງ",
    mineral: "ເຫຼັກ",
    quantityTons: 1_850,
    checkpoint: "ດ່ານນໍ້າຮ້ອນ",
    dutyUsd: 92_500,
    status: "pending",
  },
  {
    id: "EX-2025-0010",
    date: "2025-12-07",
    declNo: "LAO-EX-25-002422",
    company: "ບໍລິສັດ ຣີໂຊສ ລາວ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantityTons: 15.0,
    checkpoint: "ດ່ານບໍ່ເຕັນ",
    dutyUsd: 225_000,
    status: "cleared",
  },
  {
    id: "EX-2025-0011",
    date: "2025-12-10",
    declNo: "LAO-EX-25-002498",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ຊີ່ງ (Zinc)",
    quantityTons: 520.0,
    checkpoint: "ດ່ານວັງເຕົ່າ",
    dutyUsd: 78_000,
    status: "cleared",
  },
  {
    id: "EX-2025-0012",
    date: "2025-12-14",
    declNo: "LAO-EX-25-002571",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ຕາ (Tin)",
    quantityTons: 112.0,
    checkpoint: "ດ່ານຂົວມິດຕະພາບ",
    dutyUsd: 84_000,
    status: "overdue",
  },
];

/* ── Static Import Data ───────────────────────────────────────────────────── */
const IMPORT_RECORDS: ImportRecord[] = [
  {
    id: "IM-2025-0001",
    date: "2025-11-04",
    declNo: "LAO-IM-25-004312",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    items: "ລົດຂຸດດິນ (Excavator) × 3",
    cifUsd: 1_800_000,
    dutyUsd: 90_000,
    status: "cleared",
  },
  {
    id: "IM-2025-0002",
    date: "2025-11-07",
    declNo: "LAO-IM-25-004389",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    items: "ອາໄຫຼ່ລົດໂຕນ × 200 ລາຍການ",
    cifUsd: 420_000,
    dutyUsd: 21_000,
    status: "cleared",
  },
  {
    id: "IM-2025-0003",
    date: "2025-11-11",
    declNo: "LAO-IM-25-004456",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    items: "ລົດໂຕນ 100T × 5",
    cifUsd: 2_500_000,
    dutyUsd: 125_000,
    status: "pending",
  },
  {
    id: "IM-2025-0004",
    date: "2025-11-14",
    declNo: "LAO-IM-25-004523",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    items: "ເຄື່ອງບົດແຮ່ (Crusher) × 2",
    cifUsd: 950_000,
    dutyUsd: 47_500,
    status: "cleared",
  },
  {
    id: "IM-2025-0005",
    date: "2025-11-18",
    declNo: "LAO-IM-25-004590",
    company: "ບໍລິສັດ ມິດ ສາມັກຄີ ຈຳກັດ",
    items: "ລະບົບ Conveyor Belt 500m",
    cifUsd: 680_000,
    dutyUsd: 34_000,
    status: "overdue",
  },
  {
    id: "IM-2025-0006",
    date: "2025-11-21",
    declNo: "LAO-IM-25-004657",
    company: "ບໍລິສັດ ສຸວັນນະເຂດ ຄ້ຳ",
    items: "ລົດຂຸດດິນ (Bulldozer) × 2",
    cifUsd: 1_200_000,
    dutyUsd: 60_000,
    status: "cleared",
  },
  {
    id: "IM-2025-0007",
    date: "2025-11-25",
    declNo: "LAO-IM-25-004724",
    company: "ບໍລິສັດ ອາສຽນ ລາວ ຈຳກັດ",
    items: "ອຸປະກອນ Drilling × 1 ຊຸດ",
    cifUsd: 3_200_000,
    dutyUsd: 160_000,
    status: "cleared",
  },
  {
    id: "IM-2025-0008",
    date: "2025-11-29",
    declNo: "LAO-IM-25-004801",
    company: "ບໍລິສັດ ຟີນິກ ມາຍນິ້ງ ລາວ",
    items: "ອາໄຫຼ່ Crusher & Mill × 85 ລາຍການ",
    cifUsd: 310_000,
    dutyUsd: 15_500,
    status: "pending",
  },
  {
    id: "IM-2025-0009",
    date: "2025-12-02",
    declNo: "LAO-IM-25-004878",
    company: "ບໍລິສັດ ທ້ອງຟ້າ ມາຍນິ້ງ",
    items: "ລົດໂຕນ 60T × 8",
    cifUsd: 1_600_000,
    dutyUsd: 80_000,
    status: "cleared",
  },
  {
    id: "IM-2025-0010",
    date: "2025-12-06",
    declNo: "LAO-IM-25-004955",
    company: "ບໍລິສັດ ຣີໂຊສ ລາວ ຈຳກັດ",
    items: "ລະບົບ Flotation Plant (ຊຸດໃຫຍ່)",
    cifUsd: 4_800_000,
    dutyUsd: 240_000,
    status: "pending",
  },
];

/* ── Status Badge ─────────────────────────────────────────────────────────── */
function StatusBadge({ status }: { status: DeclStatus }) {
  const cfg = {
    cleared: { label: "ສຳເລັດ", cls: "bg-[#dcfce7] text-[#15803d]" },
    pending: { label: "ລໍຖ້າກວດກາ", cls: "bg-[#fef9c3] text-[#a16207]" },
    overdue: { label: "ຄ້າງຊຳລະ", cls: "bg-[#fee2e2] text-[#dc2626]" },
  }[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${font} ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

/* ── Three-dot Action Menu ────────────────────────────────────────────────── */
function ActionMenu({ rowId }: { rowId: string }) {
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
        <div
          className="absolute right-0 top-9 z-50 w-48 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl overflow-hidden"
          data-testid={`action-menu-${rowId}`}
        >
          {[
            { icon: PencilIcon, label: "ແກ້ໄຂ", cls: "text-[#4f46e5]" },
            { icon: Trash2Icon, label: "ລຶບ", cls: "text-[#dc2626]" },
            {
              icon: FileTextIcon,
              label: "ເບິ່ງໃບແຈ້ງພາສີ (PDF)",
              cls: "text-[#059669]",
            },
          ].map(({ icon: Icon, label, cls }) => (
            <button
              key={label}
              onClick={() => setOpen(false)}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors ${font} ${cls}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Summary Card ─────────────────────────────────────────────────────────── */
function SummaryCard({
  title,
  lakValue,
  icon: Icon,
  color,
  sub,
  period,
}: {
  title: string;
  lakValue: number;
  icon: React.ElementType;
  color: string;
  sub?: string;
  period?: string;
}) {
  const USD_TO_LAK = useBcelRate();
  const usdValue = USD_TO_LAK > 0 ? lakValue / USD_TO_LAK : 0;
  const compactLakValue = fmtLAKShort(lakValue, lakValue >= 1_000_000_000 ? 2 : 0);
  const fullLakValue = fmtLakFull(lakValue);
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex flex-col gap-1 min-w-0">
          <p className={`text-xs text-[#64748b] dark:text-[#94a3b8] ${font}`}>
            {title}
          </p>
          {period && (
            <span
              className={`inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${font}`}
              style={{ background: color + "18", color }}
            >
              <CalendarIcon className="w-3 h-3 shrink-0" />
              {period}
            </span>
          )}
        </div>
        <div
          className="p-1.5 rounded-lg shrink-0"
          style={{ background: color + "22" }}
        >
          <Icon className="w-4 h-4" style={{ color }} />
        </div>
      </div>
      <p
        className="text-xl font-extrabold tracking-tight leading-none cursor-help tabular-nums"
        style={{ color }}
        title={fullLakValue}
      >
        {compactLakValue}
      </p>
      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1">
        {fullLakValue}
      </p>
      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
        ≈ {fmtUsd(usdValue)}
        {sub && <span className={`ml-2 ${font}`}>{sub}</span>}
      </p>
    </div>
  );
}

/* ── Period Badge ─────────────────────────────────────────────────────────── */
/* Small pill showing the active filter period. Reused on every chart card
 * header so each visual is self-documenting about which year / range it
 * covers — matches the period chip on the summary cards. */
function PeriodBadge({
  label,
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  if (!label) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] dark:text-[#a5b4fc] ${font} ${className}`}
    >
      <CalendarIcon className="w-3 h-3 shrink-0" />
      {label}
    </span>
  );
}

/* ── AI Data ──────────────────────────────────────────────────────────────── */
type AiInsight = {
  lo: string;
  type: "positive" | "negative" | "neutral";
  metric?: string;
};
type AiWarning = {
  id: string;
  severity: "critical" | "warning" | "info";
  lo: string;
  company: string;
  detailLo: string;
  amount?: string;
  date: string;
};

const CUSTOMS_INSIGHTS: Record<"export" | "import", AiInsight[]> = {
  export: [
    {
      lo: "ພາສີສົ່ງອອກ Q1 ເພີ່ມ 18.4% — ຄວາມຕ້ອງການຕ່າງປະເທດສູງ",
      type: "positive",
      metric: "+18.4%",
    },
    {
      lo: "AI ກວດພົບ 5 ບໍລິສັດ ປະກາດນ້ຳໜັກຕ່ຳກວ່າຕົວຈິງ 15%+ — ຕ້ອງກວດ",
      type: "negative",
      metric: "5 ບໍລິສັດ",
    },
    {
      lo: "ດ່ານນາເພົ້າ ສົ່ງອອກ +31% — ຄວນເພີ່ມກຳລັງກວດ",
      type: "neutral",
      metric: "+31%",
    },
    {
      lo: "ອັດຕາຄ້າງຊຳລະພາສີ 4.2% ສູງກວ່າ Q4 2025 (2.8%)",
      type: "negative",
      metric: "4.2%",
    },
  ],
  import: [
    {
      lo: "ພາສີນຳເຂົ້າກົນຈັກໜັກ ຫຼຸດ 7.1% — ໂຄງການຂະຫຍາຍຕົວໜ້ອຍລົງ",
      type: "negative",
      metric: "-7.1%",
    },
    {
      lo: "AI ກວດ CIF ຕ່ຳກວ່າລາຄາຕະຫຼາດ 20%+ ໃນ 3 ໃບແຈ້ງ",
      type: "negative",
      metric: "3 ໃບ",
    },
    {
      lo: "ການນຳເຂົ້ານ້ຳມັນດີເຊລ ເພີ່ມ 12% — ສ່ວນໃຫຍ່ຈາກໂຄງການທອງ",
      type: "positive",
      metric: "+12%",
    },
  ],
};

const CUSTOMS_WARNINGS: AiWarning[] = [
  {
    id: "cw1",
    severity: "critical",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    lo: "ປະກາດນ້ຳໜັກຕ່ຳກວ່າຕົວຈິງ",
    detailLo: "ການກວດວັດ 3 ຄັ້ງ ພົບນ້ຳໜັກຕ່ຳກວ່າ 18% — ສ່ຽງສູນເສຍພາສີ $340,000",
    amount: "$340,000",
    date: "2026-03-18",
  },
  {
    id: "cw2",
    severity: "critical",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    lo: "CIF ຕ່ຳກວ່າລາຄາຕະຫຼາດ",
    detailLo: "CIF ສິນຄ້ານຳເຂົ້າ ຕ່ຳກວ່າລາຄາ FOB ສາກົນ 24% — ຄວນກວດ",
    amount: "$182,000",
    date: "2026-03-15",
  },
  {
    id: "cw3",
    severity: "warning",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    lo: "ຄ້າງຊຳລະພາສີ",
    detailLo: "ຍອດພາສີ $95,000 ຄ້າງ 47 ວັນ — ເກີນກຳໜົດ 30 ວັນ",
    amount: "$95,000",
    date: "2026-03-10",
  },
  {
    id: "cw4",
    severity: "warning",
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    lo: "ໃບອະນຸຍາດສົ່ງອອກໃກ້ໝົດ",
    detailLo: "ໃບອະນຸຍາດສົ່ງອອກ PoE-2025-118 ຈະໝົດ 15 ມື້",
    amount: "15 ມື້",
    date: "2026-03-20",
  },
  {
    id: "cw5",
    severity: "info",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    lo: "ດ່ານປ່ຽນເສັ້ນທາງ",
    detailLo: "ສົ່ງອອກຜ່ານດ່ານໃໝ່ 4 ຄັ້ງ — ຄວນອັບເດດເອກະສານໂຄງການ",
    amount: "4 ໃບ",
    date: "2026-03-12",
  },
];

const SEV_CFG = {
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

/* ── AI Panels ────────────────────────────────────────────────────────────── */
function AiInsightsPanel({ tab }: { tab: "export" | "import" | "smarttax" }) {
  const insights = CUSTOMS_INSIGHTS[tab as "export" | "import"] || [];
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
            AI ວິເຄາະຂໍ້ມູນ
          </span>
          <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
            ອັດຕະໂນມັດ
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

function AiWarningPanel() {
  const [expanded, setExpanded] = useState(true);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [filterSev, setFilterSev] = useState("all");
  const warnings = CUSTOMS_WARNINGS.filter(
    (w) => !dismissed.includes(w.id),
  ).filter((w) => filterSev === "all" || w.severity === filterSev);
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
            AI ແຈ້ງເຕືອນ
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
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${filterSev === sev ? (sev === "all" ? "bg-[#4f46e5] text-white" : SEV_CFG[sev]?.badge) : "bg-[#f1f5f9] dark:bg-[#1e2235] text-[#64748b]"}`}
              >
                {sev === "all" ? "ທັງໝົດ" : SEV_CFG[sev]?.lo}
              </button>
            ))}
          </div>
          {warnings.length === 0 ? (
            <div className="text-center py-8">
              <ShieldCheckIcon className="w-8 h-8 text-[#16a34a] mx-auto mb-2" />
              <p className={`text-sm text-[#64748b] ${font}`}>
                ບໍ່ມີການແຈ້ງເຕືອນ
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {warnings.map((w) => {
                const sev = SEV_CFG[w.severity];
                const SevIcon = sev.Icon;
                return (
                  <div
                    key={w.id}
                    className={`${sev.bg} border ${sev.border} rounded-lg p-3.5 relative group`}
                  >
                    <button
                      onClick={() => setDismissed((p) => [...p, w.id])}
                      className="absolute top-2.5 right-2.5 p-1 rounded opacity-0 group-hover:opacity-100 bg-white/50 dark:bg-black/30"
                    >
                      <XIcon className="w-3 h-3 text-[#64748b]" />
                    </button>
                    <div className="flex items-start gap-3">
                      <SevIcon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${sev.text}`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <Badge
                            className={`${sev.badge} px-1.5 py-0 text-[9px] font-bold`}
                          >
                            {sev.lo}
                          </Badge>
                          <span className="text-[10px] text-[#94a3b8]">
                            {w.date}
                          </span>
                        </div>
                        <p
                          className={`text-xs font-semibold text-[#1e293b] dark:text-white mb-0.5 ${font}`}
                        >
                          {w.company} — {w.lo}
                        </p>
                        <p
                          className={`text-[11px] text-[#64748b] leading-relaxed ${font}`}
                        >
                          {w.detailLo}
                        </p>
                        {w.amount && (
                          <div className="mt-1.5 inline-flex px-2 py-0.5 bg-white/60 dark:bg-black/20 rounded">
                            <span
                              className={`text-[10px] font-bold ${sev.text}`}
                            >
                              {formatNumber(w.amount)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AiToolbarButton({ tab }: { tab: "export" | "import" | "smarttax" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const insightsCount =
    CUSTOMS_INSIGHTS[tab as "export" | "import"]?.length ?? 0;
  const warningsCount = CUSTOMS_WARNINGS.length;
  const totalCount = insightsCount + warningsCount;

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
        data-testid="ai-customs-btn"
      >
        <BrainCircuitIcon className="w-4 h-4 shrink-0" />
        <span
          className={`hidden md:inline text-sm font-semibold whitespace-nowrap ${font}`}
        >
          AI ກວດສອບ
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
              <AiInsightsPanel tab={tab} />
              <AiWarningPanel />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── SmartTax row type ────────────────────────────────────────────────────── */
interface SmartTaxRow {
  id: number;
  tin: string;
  type: string;
  cuoCod: string;
  cuoNam: string | null;
  regDat: string | null;
  rcpNbr: string | null;
  rcpDat: string | null;
  gdsDsc: string | null;
  total: number;
  totalTax: number;
  nameLao: string | null;
  destCountry: string | null;
  srcCountry: string | null;
  /* --- new enriched fields --- */
  tarHsc: string | null;
  grossWeight: number;
  netWeight: number;
  weightUnit: string;
  currency: string;
  exchangeRate: number;
  invoiceAmtFcx: number;
  status: string | null;
  vehicleType: string | null;
  vehiclePlate: string | null;
  exd: number;
  vat: number;
  cd: number;
  exc: number;
}

function normalizeCustomsRow(row: any): SmartTaxRow {
  const declarationType = String(row.declarationType || "");
  const normalizedType = declarationType.startsWith("EX")
    ? "EX"
    : declarationType.startsWith("IM")
      ? "IM"
      : declarationType || "-";
  const totalTax = resolveCustomsTaxAmount(row);

  return {
    id: row.id,
    tin: row.tin,
    type: normalizedType,
    cuoCod: row.customsOffice || row.instanceId || "-",
    cuoNam: row.customsOffice || null,
    regDat: row.regDate || null,
    rcpNbr: row.receiptNumber || row.regNumber || null,
    rcpDat: row.receiptDate || null,
    gdsDsc: row.goodsDescription || null,
    total: Number(
      row.invoice_amount_nmu ??
      row.invoiceAmountNmu ??
      row.invoiceAmountFcx ??
      0,
    ),
    totalTax,
    nameLao: resolveCustomsCompanyName(row),
    destCountry: row.destinationCountry || null,
    srcCountry: row.originCountry || null,
    tarHsc: row.hsCode || null,
    grossWeight: Number(row.grossWeight || 0),
    netWeight: Number(row.netWeight || 0),
    weightUnit: row.quantityUnit || "kg",
    currency: row.currencyCode || "USD",
    exchangeRate: Number(row.currencyRate || 0),
    invoiceAmtFcx: Number(row.invoiceAmountFcx || 0),
    status: row.status || null,
    vehicleType: row.vehicleType || null,
    vehiclePlate: row.vehiclePlate || null,
    exd: Number(row.exdAmount || 0),
    vat: Number(row.vatAmount || 0),
    cd: Number(row.cdAmount || 0),
    exc: Number(row.excAmount || 0),
  };
}

/* ── Main Page ────────────────────────────────────────────────────────────── */
export function CustomsPage() {
  const USD_TO_LAK = useBcelRate();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [activeTab, setActiveTab] = useState<"export" | "import" | "smarttax">(
    "smarttax",
  );
  const [search, setSearch] = useState("");
  const [checkpointFilter, setCheckpointFilter] = useState("ທັງໝົດ");

  /* SmartTax real-data state */
  const [stRows, setStRows] = useState<SmartTaxRow[]>([]);
  const [stMeta, setStMeta] = useState<{
    total: number;
    pages: number;
    page: number;
  }>({ total: 0, pages: 1, page: 1 });
  const [stPage, setStPage] = useState(1);
  const [stLoading, setStLoading] = useState(false);
  const [stTypeFilter, setStTypeFilter] = useState<"" | "EX">("EX");
  const [stOverview, setStOverview] = useState<
    { type: string; records: number; totalValue: number; totalTax: number }[]
  >([]);
  const [monthlyData, setMonthlyData] = useState<
    { month: number; records: number; totalTax: number }[]
  >([]);
  const [top10Data, setTop10Data] = useState<
    { tin: string; nameLao: string; records: number; totalPaid: number }[]
  >([]);
  const [checkpointData, setCheckpointData] = useState<
    {
      cuoCod: string;
      cuoNam: string;
      records: number;
      totalValue: number;
      totalTax: number;
    }[]
  >([]);
  const [productData, setProductData] = useState<
    {
      hsCode: string;
      name: string;
      records: number;
      totalValue: number;
      totalTax: number;
    }[]
  >([]);
  // Default to the current calendar year — "All Years" is still selectable
  // from the dropdown, but the page should open on the most-recent year so
  // the KPIs are immediately meaningful instead of pulling all-time totals.
  // Date range filter — the single source of truth for the period. Sends real
  // ?startDate/?endDate (day precision) to /api/customs instead of just a year.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const { startDate, endDate } = dateRangeToQueryParams(dateRange);

  // Human-readable label for the active filter period — shown on each
  // summary card so the KPI numbers are unambiguous about which year /
  // range they cover. Full calendar years collapse to "ປີ 2026",
  // All Time reads as "ທຸກປີ", and everything else shows the day range.
  const periodLabel = useMemo(() => {
    const fullYear = dateRangeFullYear(dateRange);
    if (fullYear !== null) return isLo ? `ປີ ${fullYear}` : `Year ${fullYear}`;
    if (dateRange.preset === "all_time") return isLo ? "ທຸກປີ" : "All Time";
    const fmt = (d: Date | null) =>
      d
        ? `${String(d.getDate()).padStart(2, "0")}/${String(
            d.getMonth() + 1,
          ).padStart(2, "0")}/${d.getFullYear()}`
        : "—";
    if (dateRange.start && dateRange.end) {
      return dateRange.start.getTime() === dateRange.end.getTime()
        ? fmt(dateRange.start)
        : `${fmt(dateRange.start)} – ${fmt(dateRange.end)}`;
    }
    return "";
  }, [dateRange, isLo]);

  // Import declarations are temporarily hidden from this page. Keeping the
  // visible dataset export-only prevents stale IM rows from appearing in the
  // overview table, KPIs, and charts while the backend API remains unchanged.
  const activeType: "EX" | null =
    activeTab === "export" || stTypeFilter === "EX" ? "EX" : null;

  const [openDropdown, setOpenDropdown] = useState<"year" | "type" | null>(
    null,
  );
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const yearDropRef = useRef<HTMLDivElement>(null);
  const typeDropRef = useRef<HTMLDivElement>(null);

  /* Close dropdowns on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        yearDropRef.current &&
        !yearDropRef.current.contains(e.target as Node) &&
        typeDropRef.current &&
        !typeDropRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const { data: rawCustoms = [], isLoading: stLoadingStatus } = useQuery<any[]>(
    {
      queryKey: ["/api/customs", search, activeTab, stTypeFilter, startDate, endDate],
      queryFn: async () => {
        const q = new URLSearchParams({ limit: "10000" });
        if (search.trim()) q.set("search", search.trim());
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);
        q.set("type", "EX");
        const res = await fetch(`/api/customs?${q}`, { credentials: "include" });
        if (!res.ok) throw new Error("Failed");
        const json = await res.json();
        return json.data || [];
      },
    },
  );

  useEffect(() => {
    setStLoading(stLoadingStatus);
  }, [stLoadingStatus]);

  useEffect(() => {
    setStRows(
      rawCustoms
        .slice((stPage - 1) * 50, stPage * 50)
        .map((row: any) => normalizeCustomsRow(row)),
    );
    setStMeta({
      total: rawCustoms.length,
      pages: Math.ceil(rawCustoms.length / 50),
      page: stPage,
    });
  }, [rawCustoms, stPage]);

  // Derive charts and summaries locally
  useEffect(() => {
    const rows: any[] = rawCustoms;

    // Overview (EX vs IM) — DB stores 3-letter codes: EXP, IMP, TRA
    let exRecords = 0,
      exValue = 0,
      exTax = 0;
    let imRecords = 0,
      imValue = 0,
      imTax = 0;
    rows.forEach((r) => {
      const dtype: string = r.declarationType || "";
      // Use invoiceAmountFcx as the monetary value (no "total" column in DB)
      const val = Number(r.invoiceAmountFcx || 0);
      const tax = resolveCustomsTaxAmount(r);
      if (dtype.startsWith("EX")) {
        exRecords++;
        exValue += val;
        exTax += tax;
      } else if (dtype.startsWith("IM")) {
        imRecords++;
        imValue += val;
        imTax += tax;
      }
    });
    setStOverview([
      { type: "EX", records: exRecords, totalValue: exValue, totalTax: exTax },
      { type: "IM", records: imRecords, totalValue: imValue, totalTax: imTax },
    ]);

    // Monthly Data — DB fields: receiptDate, regDate (camelCase)
    const byMonthMap = new Map<
      number,
      { records: number; totalTax: number }
    >();
    rows.forEach((r) => {
      if (!r.receiptDate && !r.regDate) return;
      const d = new Date(r.receiptDate || r.regDate);
      const m = d.getMonth() + 1;
      const current = byMonthMap.get(m) || { records: 0, totalTax: 0 };
      current.records++;
      current.totalTax += resolveCustomsTaxAmount(r);
      byMonthMap.set(m, current);
    });
    setMonthlyData(
      Array.from(byMonthMap.entries())
        .map(([month, v]) => ({ month, ...v }))
        .sort((a, b) => a.month - b.month),
    );

    // Top 10 Companies
    const topMap = new Map<
      string,
      { totalPaid: number; records: number; nameLao: string }
    >();
    rows.forEach((r) => {
      if (!r.tin) return;
      const current = topMap.get(r.tin) || {
        totalPaid: 0,
        records: 0,
        nameLao: resolveCustomsCompanyName(r),
      };
      current.records++;
      current.totalPaid += resolveCustomsTaxAmount(r);
      topMap.set(r.tin, current);
    });
    setTop10Data(
      Array.from(topMap.entries())
        .map(([tin, v]) => ({
          tin,
          nameLao: v.nameLao,
          records: v.records,
          totalPaid: v.totalPaid,
        }))
        .sort((a, b) => b.totalPaid - a.totalPaid)
        .slice(0, 10),
    );

    // Custom Offices (Checkpoints) — DB field: customsOffice (single text, no separate code)
    const officeMap = new Map<
      string,
      { cuoNam: string; records: number; totalValue: number; totalTax: number }
    >();
    rows.forEach((r) => {
      const officeKey = r.customsOffice || r.cuoCod;
      if (!officeKey) return;
      const current = officeMap.get(officeKey) || {
        cuoNam: officeKey,
        records: 0,
        totalValue: 0,
        totalTax: 0,
      };
      current.records++;
      current.totalValue += Number(r.invoiceAmountFcx || 0);
      current.totalTax += resolveCustomsTaxAmount(r);
      officeMap.set(officeKey, current);
    });
    setCheckpointData(
      Array.from(officeMap.entries())
        .map(([cuoCod, v]) => ({ cuoCod, ...v }))
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, 10),
    );

    // Top Products — DB field: hsCode, goodsDescription
    const productMap = new Map<
      string,
      { name: string; records: number; totalValue: number; totalTax: number }
    >();
    rows.forEach((r) => {
      const hsKey = r.hsCode || r.tarHsc;
      if (!hsKey) return;
      const current = productMap.get(hsKey) || {
        name: r.goodsDescription || r.gdsDsc || hsKey,
        records: 0,
        totalValue: 0,
        totalTax: 0,
      };
      current.records++;
      current.totalValue += Number(r.invoiceAmountFcx || 0);
      current.totalTax += resolveCustomsTaxAmount(r);
      productMap.set(hsKey, current);
    });
    setProductData(
      Array.from(productMap.entries())
        .map(([hsCode, v]) => ({ hsCode, ...v }))
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, 10),
    );
  }, [rawCustoms]);

  /* Filtered export */
  const filteredExport = useMemo(() => {
    return EXPORT_RECORDS.filter((r) => {
      const matchCP =
        checkpointFilter === "ທັງໝົດ" || r.checkpoint === checkpointFilter;
      const matchText =
        !search.trim() ||
        r.company.includes(search) ||
        r.declNo.includes(search) ||
        r.mineral.includes(search) ||
        r.checkpoint.includes(search);
      return matchCP && matchText;
    });
  }, [search, checkpointFilter]);

  /* Filtered import */
  const filteredImport = useMemo(() => {
    return IMPORT_RECORDS.filter(
      (r) =>
        !search.trim() ||
        r.company.includes(search) ||
        r.declNo.includes(search) ||
        r.items.includes(search),
    );
  }, [search]);

  /* Derived overview values from real SmartTax data */
  const exOv = stOverview.find((r) => r.type === "EX");
  const imOv = stOverview.find((r) => r.type === "IM");
  const totalRecordsOv = stOverview.reduce((s, r) => s + r.records, 0);
  const totalTaxOv = stOverview.reduce((s, r) => s + r.totalTax, 0);

  const TABS: {
    id: "export" | "import" | "smarttax";
    label: string;
    icon: LucideIcon;
    count: number;
  }[] = [
      {
        id: "smarttax",
        label: isLo ? "ພາບລວມພາສີ" : "Customs Overview",
        icon: DatabaseIcon,
        count: totalRecordsOv,
      },
      {
        id: "export",
        label: isLo ? "ພາສີສົ່ງອອກ" : "Export Duty",
        icon: ArrowUpRightIcon,
        count: exOv?.records ?? 0,
      },
    ];

  return (
    <div className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}>
      {/* ── Sticky header ── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                <ReceiptIcon className="w-4 h-4 text-[#4f46e5]" />
              </div>
              <h1
                className={`text-xl font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo ? "ພາບລວມພາສີ" : "Customs Overview"}
              </h1>
            </div>
            <p className={`text-sm text-[#64748b] dark:text-[#94a3b8] ${font}`}>
              {isLo
                ? "ຕິດຕາມ ແລະ ກວດສອບການຊຳລະພາສີສົ່ງອອກ"
                : "Track and audit export customs payments"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <BcelRateWidget />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-5 p-3 sm:p-6">
        {/* ── Search & Filter Card (top) ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
          {/* Header */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-0.5">
              <SearchIcon className="w-4 h-4 text-[#4f46e5]" />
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
                ? "ຄົ້ນຫາບໍລິສັດ, ເລກ TIN ຫຼື ດ່ານພາສີ ໄດ້ທັນທີ"
                : "Instantly search by company, TIN, or border checkpoint"}
            </p>
          </div>
          {/* Controls row */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Search input */}
            <div className="relative flex-1 min-w-[200px]">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setStPage(1);
                }}
                placeholder={isLo ? "ຄົ້ນຫາບໍລິສັດ, ເລກ TIN, ຫຼື ດ່ານພາສີ..." : "Search company, TIN, or checkpoint..."}
                className={`w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10 transition-all ${font}`}
                data-testid="customs-search"
              />
            </div>

            {/* ── Date range filter (shared component, replaces year dropdown) ── */}
            <DateRangeFilter
              value={dateRange}
              onChange={(r) => {
                setDateRange(r);
                setStPage(1);
              }}
              lo={isLo}
            />

            {/* ── Declaration type (imports hidden for now) ── */}
            <div
              className={`flex items-center gap-2 px-3 py-2.5 text-sm rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5] font-semibold dark:bg-[#1e1b4b] ${font}`}
              data-testid="type-export-only"
            >
              <FilterIcon className="w-4 h-4 shrink-0 text-[#4f46e5]" />
              <span>{isLo ? "ສົ່ງອອກ (EX)" : "Export (EX)"}</span>
            </div>

            {/* Clear filters button */}
            {(search || dateRange.preset !== "this_year") && (
              <button
                onClick={() => {
                  setSearch("");
                  setDateRange(computePreset("this_year"));
                  setStTypeFilter("EX");
                  setStPage(1);
                  setOpenDropdown(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#ef4444] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#2a0a0a] hover:bg-[#fee2e2] transition-colors ${font}`}
                data-testid="clear-filters"
              >
                <XIcon className="w-3.5 h-3.5" />
                {isLo ? "ລ້າງ Filter" : "Clear Filter"}
              </button>
            )}
          </div>
        </div>

        {/* ── Summary Cards (real SmartTax data) ──
            When a single type is filtered we drop the redundant Total card
            (= the single-type total) and the opposite-type card (= 0), so the
            grid holds only the cards that still carry meaning. */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {activeType === null && (
            <SummaryCard
              title={isLo ? "ຍອດລວມພາສີທັງໝົດ" : "Total Customs"}
              lakValue={totalTaxOv}
              icon={ReceiptIcon}
              color="#2563eb"
              period={periodLabel}
              sub={
                totalRecordsOv > 0
                  ? `(${totalRecordsOv.toLocaleString()} ${isLo ? "ລາຍການ" : "records"})`
                  : undefined
              }
            />
          )}
          {(activeType === null || activeType === "EX") && (
            <SummaryCard
              title={isLo ? "ພາສີສົ່ງອອກ" : "Export Duty"}
              lakValue={exOv?.totalTax ?? 0}
              icon={TrendingUpIcon}
              color="#16a34a"
              period={periodLabel}
              sub={exOv ? `(${exOv.records.toLocaleString()} ${isLo ? "ລາຍການ" : "records"})` : undefined}
            />
          )}
        </div>

        {/* ══ Visual Analytics: Donut + Stacked Bar ══ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Donut Chart: Export vs Import Composition — hidden when a single
              type is filtered (it would collapse to one 100% slice). */}
          {activeType === null && (
          <div className="lg:col-span-4 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo ? "ສັດສ່ວນພາສີ (Donut)" : "Customs Composition (Donut)"}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {isLo ? "ພາສີຂາອອກ vs ຂາເຂົ້າ" : "Export vs Import"}
            </p>
            {stOverview.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={stOverview}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    dataKey="records"
                    nameKey="type"
                    paddingAngle={2}
                  >
                    {stOverview.map((e, i) => {
                      const color =
                        e.type === "EX"
                          ? "#059669"
                          : e.type === "IM"
                            ? "#f59e0b"
                            : CUSTOMS_DONUT_COLORS[
                            i % CUSTOMS_DONUT_COLORS.length
                            ];
                      return <Cell key={i} fill={color} />;
                    })}
                  </Pie>
                  <Tooltip
                    formatter={(v: number, name: string) => [
                      `${v.toLocaleString()} ${isLo ? "ລາຍການ" : "records"}`,
                      name === "EX"
                        ? isLo ? "ສົ່ງອອກ (EX)" : "Export (EX)"
                        : name === "IM"
                          ? isLo ? "ນຳເຂົ້າ (IM)" : "Import (IM)"
                          : name,
                    ]}
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  />
                  <Legend
                    iconSize={8}
                    formatter={(value) => {
                      const label =
                        value === "EX"
                          ? isLo ? "ສົ່ງອອກ (EX)" : "Export (EX)"
                          : value === "IM"
                            ? isLo ? "ນຳເຂົ້າ (IM)" : "Import (IM)"
                            : value;
                      return (
                        <span className={`text-[10px] ${font}`}>{label}</span>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col h-48 items-center justify-center text-sm text-[#94a3b8] dark:text-[#64748b] gap-2">
                <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-50" />
                <span>{isLo ? "ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ..." : "Loading from database..."}</span>
              </div>
            )}
          </div>
          )}

          {/* Bar Chart: Monthly Filings — spans full width when the donut is
              hidden under a single-type filter. */}
          <div className={`${activeType === null ? "lg:col-span-8" : "lg:col-span-12"} bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4`}>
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
                ? "ຈຳນວນລາຍການ ແລະ ຍອດເງິນ (ພາສີລວມ) ລາຍເດືອນ"
                : "Records and customs amount per month"}
            </p>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={monthlyData.map((d) => ({
                  month: LAO_MONTHS[d.month - 1] ?? String(d.month),
                  taxLak: d.totalTax,
                  ລາຍການ: d.records,
                  ຍອດ: d.totalTax / 1_000_000_000,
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
                  tickFormatter={(v) => fmtLakBillionTick(Number(v))}
                />
                <Tooltip
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(v: number, name: string, item: any) =>
                    name === "ຍອດ"
                      ? [fmtLakFull(Number(item?.payload?.taxLak || 0)), name]
                      : [`${v.toLocaleString()} ${isLo ? "ລາຍການ" : "records"}`, name]
                  }
                />
                <Legend
                  iconSize={8}
                  formatter={(value) => (
                    <span className={`text-[10px] ${font}`}>{value}</span>
                  )}
                />
                <Bar
                  yAxisId="left"
                  dataKey="ລາຍການ"
                  fill="#4f46e5"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey="ຍອດ"
                  fill="#10b981"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ══ Extra Analytics Visualizations ══ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Chart 1: Checkpoints */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "ຍອດພາສີແຍກຕາມດ່ານ (Top 10)"
                  : "Customs by Checkpoint (Top 10)"}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {isLo
                ? "ຍອດອາກອນລວມ (ຕື້ກີບ) ແຍກຕາມດ່ານ"
                : "Total tax (billion LAK) by checkpoint"}
            </p>
            <ResponsiveContainer width="100%" height={450}>
              <BarChart
                data={checkpointData.map((d) => ({
                  label: d.cuoNam || d.cuoCod,
                  name: truncateChartLabel(d.cuoNam || d.cuoCod, 20),
                  taxLak: d.totalTax,
                  ຍອດອາກອນ: d.totalTax / 1_000_000_000,
                }))}
                layout="vertical"
                margin={{ top: 5, right: 8, left: 8, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v) => fmtLakBillionTick(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  labelFormatter={(label, payload) =>
                    String(payload?.[0]?.payload?.label ?? label ?? "-")
                  }
                  formatter={(_v: number, _name: string, item: any) => [
                    fmtLakFull(Number(item?.payload?.taxLak || 0)),
                    "ຍອດອາກອນ",
                  ]}
                />
                <Bar
                  dataKey="ຍອດອາກອນ"
                  fill="#8b5cf6"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Chart 2: Top 10 Taxpayers */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo
                  ? "Top 10 ບໍລິສັດມອບພາສີສູງສຸດ"
                  : "Top 10 Customs Payers"}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {isLo ? "ຍອດມອບພາສີ (ຕື້ກີບ)" : "Customs paid (billion LAK)"}
            </p>
            <ResponsiveContainer width="100%" height={450}>
              <BarChart
                data={top10Data.slice(0, 10).map((d) => ({
                  label: d.nameLao || d.tin,
                  name: truncateChartLabel(d.nameLao || d.tin, 20),
                  taxLak: d.totalPaid,
                  ມອບພາສີ: d.totalPaid / 1_000_000_000,
                }))}
                layout="vertical"
                margin={{ top: 5, right: 8, left: 8, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v) => fmtLakBillionTick(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  labelFormatter={(label, payload) =>
                    String(payload?.[0]?.payload?.label ?? label ?? "-")
                  }
                  formatter={(_v: number, _name: string, item: any) => [
                    fmtLakFull(Number(item?.payload?.taxLak || 0)),
                    "ມອບພາສີ",
                  ]}
                />
                <Bar
                  dataKey="ມອບພາສີ"
                  fill="#f59e0b"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Chart 3: Export by Product */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo ? "ການສົ່ງອອກຕາມປະເພດສິນຄ້າ" : "Export by Product Type"}
              </h3>
              <PeriodBadge label={periodLabel} />
            </div>
            <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
              {isLo
                ? "ຍອດມູນຄ່າລວມ (ຕື້ກີບ) ແຍກຕາມສິນຄ້າ (EX)"
                : "Total value (billion LAK) by product (EX)"}
            </p>
            <ResponsiveContainer width="100%" height={450}>
              <BarChart
                data={productData.map((d) => ({
                  label: d.name || d.hsCode,
                  name: d.hsCode
                    ? `HS ${truncateChartLabel(d.hsCode, 10)}`
                    : truncateChartLabel(d.name || d.hsCode, 16),
                  lakValue: Math.round(d.totalValue * USD_TO_LAK),
                  ມູນຄ່າ: Number(
                    ((d.totalValue * USD_TO_LAK) / 1_000_000_000).toFixed(2),
                  ),
                }))}
                layout="vertical"
                margin={{ top: 5, right: 8, left: 8, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v) => fmtLakBillionTick(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  labelFormatter={(label, payload) =>
                    String(payload?.[0]?.payload?.label ?? label ?? "-")
                  }
                  formatter={(_v: number, _name: string, item: any) => [
                    fmtLakFull(Number(item?.payload?.lakValue || 0)),
                    isLo ? "ມູນຄ່າ (ກີບ)" : "Value (LAK)",
                  ]}
                />
                <Bar
                  dataKey="ມູນຄ່າ"
                  fill="#14b8a6"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ══ Top 10 Taxpayers Table ══ */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {isLo ? "10 ບໍລິສັດ ມອບພາສີຫຼາຍທີ່ສຸດ" : "Top 10 Customs Payers"}
              </h3>
              <p className={`text-xs text-[#94a3b8] ${font}`}>
                {isLo ? "ຈັດລຽງຕາມຍອດພາສີລາຍປີ" : "Sorted by annual customs"}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <PeriodBadge label={periodLabel} />
              <span className="px-2.5 py-1 bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white text-[10px] font-bold rounded-full">
                TOP 10
              </span>
            </div>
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
                          {fmtLakFull(row.totalPaid)}
                        </p>
                        <p className="text-[10px] text-[#94a3b8]  tabular-nums mt-0.5">
                          {fmtUsd(row.totalPaid / 21000)}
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

        {/* ── Tab Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          {/* ── Tab bar (inside card, above table) ── */}
          <div className="flex items-center gap-2 overflow-x-auto px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearch("");
                    setCheckpointFilter(isLo ? "ທັງໝົດ" : "All");
                    setStTypeFilter("EX");
                    setStPage(1);
                    setExpandedRow(null);
                  }}
                  className={`flex items-center gap-1.5 shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all duration-150 ${font} ${active
                    ? "bg-[#4f46e5] text-white shadow-sm shadow-[#4f46e5]/30"
                    : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f0eeff] dark:hover:bg-[#252840] hover:text-[#4f46e5]"
                    }`}
                  data-testid={`tab-customs-${tab.id}`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-bold min-w-[18px] text-center px-1 py-0.5 rounded-full ${active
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

          {/* ── EXPORT / IMPORT real SmartTax tables ── */}
          {(activeTab === "export" || activeTab === "import") && (
            <>
              {/* Inline summary bar */}
              {stOverview.length > 0 && (
                <div
                  className={`px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-4 text-xs`}
                  style={{
                    borderLeftWidth: 4,
                    borderLeftColor:
                      activeTab === "export" ? "#059669" : "#f59e0b",
                  }}
                >
                  {activeTab === "export" ? (
                    <>
                      <span className={`font-semibold text-[#059669] ${font}`}>
                        {isLo
                          ? "ພາສີສົ່ງອອກ (EX) — SmartTax ຕົວຈິງ"
                          : "Export Duty (EX) — SmartTax Real Data"}
                      </span>
                      <span className=" text-[#64748b]">
                        {(exOv?.records ?? 0).toLocaleString()}{" "}
                        {isLo ? "ລາຍການ" : "records"}
                      </span>
                      <span className=" font-bold text-[#059669]">
                        {(exOv?.totalValue ?? 0).toLocaleString()}{" "}
                        {isLo ? "ກີບ" : "LAK"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className={`font-semibold text-[#f59e0b] ${font}`}>
                        {isLo
                          ? "ພາສີນຳເຂົ້າ (IM) — SmartTax ຕົວຈິງ"
                          : "Import Duty (IM) — SmartTax Real Data"}
                      </span>
                      <span className=" text-[#64748b]">
                        {(imOv?.records ?? 0).toLocaleString()}{" "}
                        {isLo ? "ລາຍການ" : "records"}
                      </span>
                      <span className=" font-bold text-[#f59e0b]">
                        {(imOv?.totalTax ?? 0).toLocaleString()}{" "}
                        {isLo ? "ກີບ (ອາກອນ)" : "LAK (tax)"}
                      </span>
                    </>
                  )}
                  <button
                    onClick={() => {
                      setActiveTab("smarttax");
                      setStTypeFilter("");
                      setStPage(1);
                    }}
                    className={`ml-auto text-xs px-2.5 py-1 rounded-full bg-[#eef2ff] text-[#4f46e5] hover:bg-[#e0e7ff] transition-colors ${font}`}
                  >
                    {isLo ? "← ພາບລວມ" : "← Overview"}
                  </button>
                </div>
              )}
              {/* SmartTax table for EX or IM */}
              {stLoading ? (
                <div
                  className={`py-16 flex flex-col items-center justify-center text-[#64748b] dark:text-[#94a3b8] ${font}`}
                >
                  <div className="w-8 h-8 mb-3 rounded-full border-2 border-[#4f46e5]/20 border-t-[#4f46e5] animate-spin"></div>
                  <p className="text-sm font-semibold">ກຳລັງໂຫຼດຂໍ້ມູນ...</p>
                  <p className="text-xs mt-1">
                    ກຳລັງດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table
                    className="w-full text-sm"
                    data-testid={`table-${activeTab}`}
                  >
                    <thead>
                      <tr
                        className={`text-[#64748b] dark:text-[#94a3b8] text-xs uppercase ${font} ${activeTab === "export" ? "bg-[#f0fdf4] dark:bg-[#0a1a10]" : "bg-[#fffbeb] dark:bg-[#1a1500]"}`}
                      >
                        <th className="text-left px-4 py-3 font-medium w-10">
                          ລຳດັບ
                        </th>
                        <th className="text-left px-4 py-3 font-medium w-[140px]">
                          TIN
                        </th>
                        <th className="text-left px-4 py-3 font-medium">
                          {isLo ? "ຊື່ບໍລິສັດ" : "Company"}
                        </th>
                        <th className="text-left px-4 py-3 font-medium">
                          {isLo ? "ດ່ານ / HS Code" : "Checkpoint / HS Code"}
                        </th>
                        <th className="text-center px-4 py-3 font-medium">
                          {isLo
                            ? `ປທ ${activeTab === "export" ? "ປາຍທາງ" : "ຕົ້ນທາງ"}`
                            : `${activeTab === "export" ? "Destination" : "Origin"} Country`}
                        </th>
                        <th className="text-center px-4 py-3 font-medium">
                          {isLo ? "ວັນທີ" : "Date"}
                        </th>
                        <th className="text-right px-4 py-3 font-medium">
                          {isLo ? "ນ.ໜ. (ໂຕນ)" : "Weight (tons)"}
                        </th>
                        <th className="text-right px-4 py-3 font-medium">
                          {isLo ? "ມູນຄ່າ (FCX)" : "Value (FCX)"}
                        </th>
                        <th className="text-right px-4 py-3 font-medium">
                          {isLo ? "ອາກອນ (ກີບ)" : "Tax (LAK)"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
                      {stRows.length === 0 && (
                        <tr>
                          <td
                            colSpan={9}
                            className={`py-10 text-center text-[#94a3b8] text-sm ${font}`}
                          >
                            {isLo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                          </td>
                        </tr>
                      )}
                      {stRows.map((r, idx) => (
                        <>
                          <tr
                            key={r.id}
                            onClick={() =>
                              setExpandedRow(expandedRow === r.id ? null : r.id)
                            }
                            className={`transition-colors cursor-pointer select-none ${activeTab === "export" ? "hover:bg-[#f0fdf4]/70" : "hover:bg-[#fffbeb]/70"} dark:hover:bg-[#1e2235] ${expandedRow === r.id ? (activeTab === "export" ? "bg-[#f0fdf4]" : "bg-[#fffbeb]") + " dark:bg-[#1e2235]" : ""}`}
                          >
                            <td
                              className={`px-4 py-2.5 text-[#94a3b8] text-xs ${font}`}
                            >
                              {(stPage - 1) * 50 + idx + 1}
                            </td>
                            <td className="px-4 py-2.5 text-[#64748b] text-xs whitespace-nowrap">
                              {r.tin}
                            </td>
                            <td className={`px-4 py-2.5 ${font} max-w-[260px]`}>
                              <Link href={`/company-management/${r.tin}`}>
                                <p className="truncate text-[#4f46e5] dark:text-[#818cf8] hover:underline cursor-pointer font-medium text-xs">
                                  {r.nameLao || "—"}
                                </p>
                              </Link>
                            </td>
                            <td className={`px-4 py-2.5 text-xs ${font}`}>
                              <p className="text-[#475569] dark:text-[#94a3b8]">
                                {r.cuoNam || r.cuoCod || "—"}
                              </p>
                              {r.tarHsc && (
                                <p className="text-[10px]  text-[#4f46e5] mt-0.5">
                                  HS: {r.tarHsc}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              {(
                                activeTab === "export"
                                  ? r.destCountry
                                  : r.srcCountry
                              ) ? (
                                <span className="inline-flex items-center gap-1 text-xs  text-[#475569]">
                                  🌏{" "}
                                  {activeTab === "export"
                                    ? r.destCountry
                                    : r.srcCountry}
                                </span>
                              ) : (
                                <span className="text-[#94a3b8] text-xs">
                                  —
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-center text-[#64748b] text-xs ${font}`}
                            >
                              <p>{formatLaoDate(r.regDat) || "—"}</p>
                              {r.rcpNbr && (
                                <p className="text-[10px] text-[#94a3b8]  mt-0.5">
                                  {r.rcpNbr}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {r.netWeight > 0 ? (
                                <>
                                  <div className="font-semibold text-xs text-[#1e293b] dark:text-white ">
                                    {(r.netWeight / 1000).toLocaleString(
                                      "en-US",
                                      { maximumFractionDigits: 2 },
                                    )}{" "}
                                    {isLo ? "ໂຕນ" : "tons"}
                                  </div>
                                  <div className="text-[10px] text-[#94a3b8]">
                                    {r.netWeight.toLocaleString("en-US")}{" "}
                                    {r.weightUnit}
                                  </div>
                                </>
                              ) : (
                                <span className="text-[#94a3b8] text-xs">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {r.invoiceAmtFcx > 0 ? (
                                <>
                                  <div className="font-bold text-xs text-[#1e293b] dark:text-white ">
                                    {r.invoiceAmtFcx.toLocaleString("en-US", {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}{" "}
                                    {r.currency}
                                  </div>
                                  {r.exchangeRate > 0 && (
                                    <div className="text-[10px] text-[#94a3b8] ">
                                      @{r.exchangeRate.toLocaleString("en-US")}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span className="text-[#94a3b8] text-xs">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {r.totalTax !== 0 ? (
                                <>
                                  <div
                                    className="font-bold text-xs "
                                    style={{
                                      color:
                                        activeTab === "export"
                                          ? "#16a34a"
                                          : "#d97706",
                                    }}
                                  >
                                    {r.totalTax.toLocaleString("en-US", {
                                      minimumFractionDigits: r.totalTax % 1 !== 0 ? 2 : 0,
                                      maximumFractionDigits: 2,
                                    })}{" "}
                                    {isLo ? "ກີບ" : "LAK"}
                                  </div>
                                  <div className="text-[10px] text-[#94a3b8] ">
                                    $
                                    {(r.totalTax / USD_TO_LAK).toLocaleString(
                                      "en-US",
                                      { minimumFractionDigits: (r.totalTax / USD_TO_LAK) % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 },
                                    )}
                                  </div>
                                </>
                              ) : (
                                <span className="text-[#94a3b8] text-xs">
                                  0
                                </span>
                              )}
                            </td>
                          </tr>
                          {expandedRow === r.id && (
                            <tr
                              key={`${r.id}-exp`}
                              className={`${activeTab === "export" ? "bg-[#f0fdf4]" : "bg-[#fffbeb]"} dark:bg-[#1e2235]`}
                            >
                              <td colSpan={9} className="px-6 py-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {r.gdsDsc && (
                                    <div className="col-span-full">
                                      <p
                                        className={`text-[10px] font-semibold text-[#64748b] uppercase mb-1 ${font}`}
                                      >
                                        {isLo ? "ລາຍລະອຽດສິນຄ້າ" : "Goods Description"}
                                      </p>
                                      <p
                                        className={`text-xs text-[#1e293b] dark:text-white leading-relaxed whitespace-pre-wrap ${font}`}
                                      >
                                        {r.gdsDsc}
                                      </p>
                                    </div>
                                  )}
                                  <div className="flex flex-wrap gap-3">
                                    {r.vehicleType && (
                                      <div>
                                        <p
                                          className={`text-[10px] text-[#94a3b8] ${font}`}
                                        >
                                          {isLo ? "ປະເພດລົດ" : "Vehicle Type"}
                                        </p>
                                        <p
                                          className={`text-xs text-[#475569] dark:text-[#cbd5e1] ${font}`}
                                        >
                                          {r.vehicleType}
                                        </p>
                                      </div>
                                    )}
                                    {r.vehiclePlate && (
                                      <div>
                                        <p
                                          className={`text-[10px] text-[#94a3b8] ${font}`}
                                        >
                                          {isLo ? "ທະບຽນ" : "Plate No."}
                                        </p>
                                        <p className="text-xs text-[#475569] dark:text-[#cbd5e1] ">
                                          {r.vehiclePlate}
                                        </p>
                                      </div>
                                    )}
                                    {r.status && (
                                      <div>
                                        <p
                                          className={`text-[10px] text-[#94a3b8] ${font}`}
                                        >
                                          {isLo ? "ສະຖານະ" : "Status"}
                                        </p>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#065f46]">
                                          {r.status}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-4 text-xs">
                                    {r.cd > 0 && (
                                      <span className={font}>
                                        {isLo ? "ອາ.ຂາເຂົ້າ:" : "Import Duty:"}{" "}
                                        <strong className="">
                                          {r.cd.toLocaleString()}{" "}
                                          {isLo ? "ກີບ" : "LAK"}
                                        </strong>
                                      </span>
                                    )}
                                    {r.vat > 0 && (
                                      <span className={font}>
                                        VAT:{" "}
                                        <strong className="">
                                          {r.vat.toLocaleString()}{" "}
                                          {isLo ? "ກີບ" : "LAK"}
                                        </strong>
                                      </span>
                                    )}
                                    {r.exc > 0 && (
                                      <span className={font}>
                                        Excise:{" "}
                                        <strong className="">
                                          {r.exc.toLocaleString()}{" "}
                                          {isLo ? "ກີບ" : "LAK"}
                                        </strong>
                                      </span>
                                    )}
                                    {r.exd > 0 && (
                                      <span className={font}>
                                        {isLo ? "ອ.ສົ່ງອອກ:" : "Export Duty:"}{" "}
                                        <strong className="">
                                          {r.exd.toLocaleString()}{" "}
                                          {isLo ? "ກີບ" : "LAK"}
                                        </strong>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </>
                      ))}
                    </tbody>
                    {stRows.length > 0 && (
                      <tfoot>
                        <tr
                          className={`font-bold text-xs border-t-2 ${activeTab === "export" ? "bg-[#f0fdf4] dark:bg-[#0a1a10] border-[#16a34a]" : "bg-[#fffbeb] dark:bg-[#1a1500] border-[#d97706]"}`}
                        >
                          <td
                            colSpan={6}
                            className={`px-4 py-3 ${font}`}
                            style={{
                              color:
                                activeTab === "export" ? "#16a34a" : "#d97706",
                            }}
                          >
                            {isLo ? "ຍອດລວມທັງໝົດ (Grand Total)" : "Grand Total"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="font-bold text-xs  text-[#1e293b] dark:text-white">
                              {(
                                stRows.reduce((s, r) => s + r.netWeight, 0) /
                                1000
                              ).toLocaleString("en-US", {
                                maximumFractionDigits: 2,
                              })}{" "}
                              {isLo ? "ໂຕນ" : "tons"}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="font-bold text-xs  text-[#1e293b] dark:text-white">
                              {stRows
                                .reduce((s, r) => s + r.invoiceAmtFcx, 0)
                                .toLocaleString("en-US", {
                                  maximumFractionDigits: 2,
                                })}{" "}
                              USD
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div
                              className="font-bold text-xs "
                              style={{
                                color:
                                  activeTab === "export"
                                    ? "#16a34a"
                                    : "#d97706",
                              }}
                            >
                              {(() => {
                                const sum = stRows.reduce((s, r) => s + r.totalTax, 0);
                                return sum.toLocaleString("en-US", {
                                  minimumFractionDigits: sum % 1 !== 0 ? 2 : 0,
                                  maximumFractionDigits: 2,
                                });
                              })()}{" "}
                              {isLo ? "ກີບ" : "LAK"}
                            </div>
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
              {/* Pagination */}
              {stMeta.pages > 1 && (
                <div
                  className={`px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 text-xs text-[#64748b] ${font}`}
                >
                  <span>
                    {isLo ? "ທັງໝົດ" : "Total"}{" "}
                    {stMeta.total.toLocaleString()}{" "}
                    {isLo ? "ລາຍການ · ໜ້າ" : "records · Page"} {stPage}/
                    {stMeta.pages}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setStPage((p) => Math.max(1, p - 1))}
                      disabled={stPage <= 1}
                      className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] disabled:opacity-40 hover:bg-[#f0eeff] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        setStPage((p) => Math.min(stMeta.pages, p + 1))
                      }
                      disabled={stPage >= stMeta.pages}
                      className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] disabled:opacity-40 hover:bg-[#f0eeff] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
                    >
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── SMARTTAX REAL-DATA TABLE ── */}
          {activeTab === "smarttax" && (
            <>
              {/* ── SmartTax table ── */}
              {stLoading ? (
                <div
                  className={`py-16 flex flex-col items-center justify-center text-[#64748b] dark:text-[#94a3b8] ${font}`}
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
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table
                      className="w-full text-sm"
                      data-testid="table-smarttax"
                    >
                      <thead>
                        <tr
                          className={`bg-[#eef2ff] dark:bg-[#1a1b3a] text-[#64748b] dark:text-[#94a3b8] text-xs uppercase ${font}`}
                        >
                          <th className="text-left px-4 py-3 font-medium w-10">
                            ລຳດັບ
                          </th>
                          <th className="text-left px-4 py-3 font-medium w-[140px]">
                            TIN
                          </th>
                          <th className="text-left px-4 py-3 font-medium">
                            {isLo ? "ຊື່ບໍລິສັດ" : "Company"}
                          </th>
                          <th className="text-center px-4 py-3 font-medium">
                            {isLo ? "ປະເພດ" : "Type"}
                          </th>
                          <th className="text-left px-4 py-3 font-medium">
                            {isLo ? "ດ່ານ / HS Code" : "Checkpoint / HS Code"}
                          </th>
                          <th className="text-center px-4 py-3 font-medium">
                            {isLo ? "ປທ" : "Country"}
                          </th>
                          <th className="text-center px-4 py-3 font-medium">
                            {isLo ? "ວັນທີ" : "Date"}
                          </th>
                          <th className="text-right px-4 py-3 font-medium">
                            {isLo ? "ນ.ໜ. (ໂຕນ)" : "Weight (tons)"}
                          </th>
                          <th className="text-right px-4 py-3 font-medium">
                            {isLo ? "ມູນຄ່າ (FCX)" : "Value (FCX)"}
                          </th>
                          <th className="text-right px-4 py-3 font-medium">
                            {isLo ? "ອາກອນ (ກີບ)" : "Tax (LAK)"}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
                        {stRows.length === 0 && (
                          <tr>
                            <td
                              colSpan={10}
                              className={`py-10 text-center text-[#94a3b8] text-sm ${font}`}
                            >
                              {isLo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                            </td>
                          </tr>
                        )}
                        {stRows.map((r, idx) => (
                          <>
                            <tr
                              key={r.id}
                              onClick={() =>
                                setExpandedRow(
                                  expandedRow === r.id ? null : r.id,
                                )
                              }
                              className={`hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]/40 dark:hover:bg-[#1e2235] transition-colors cursor-pointer select-none ${expandedRow === r.id ? "bg-[#eef2ff] dark:bg-[#1e2235]" : ""}`}
                            >
                              <td
                                className={`px-4 py-2.5 text-[#94a3b8] text-xs ${font}`}
                              >
                                {(stPage - 1) * 50 + idx + 1}
                              </td>
                              <td className="px-4 py-2.5 text-[#64748b] text-xs whitespace-nowrap">
                                {r.tin}
                              </td>
                              <td
                                className={`px-4 py-2.5 ${font} max-w-[260px]`}
                              >
                                <Link href={`/company-management/${r.tin}`}>
                                  <p className="truncate text-[#4f46e5] dark:text-[#818cf8] hover:underline cursor-pointer font-medium text-xs">
                                    {r.nameLao || "—"}
                                  </p>
                                </Link>
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.type === "EX" ? "bg-[#d1fae5] text-[#065f46]" : "bg-[#fef3c7] text-[#92400e]"}`}
                                >
                                  {r.type === "EX"
                                    ? isLo
                                      ? "ສົ່ງອອກ"
                                      : "Export"
                                    : isLo
                                      ? "ນຳເຂົ້າ"
                                      : "Import"}
                                </span>
                              </td>
                              <td className={`px-4 py-2.5 text-xs ${font}`}>
                                <p className="text-[#475569] dark:text-[#94a3b8]">
                                  {r.cuoNam || r.cuoCod || "—"}
                                </p>
                                {r.tarHsc && (
                                  <p className="text-[10px]  text-[#4f46e5] mt-0.5">
                                    HS: {r.tarHsc}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                {(
                                  r.type === "EX" ? r.destCountry : r.srcCountry
                                ) ? (
                                  <span className="text-xs  text-[#475569]">
                                    🌏{" "}
                                    {r.type === "EX"
                                      ? r.destCountry
                                      : r.srcCountry}
                                  </span>
                                ) : (
                                  <span className="text-[#94a3b8] text-xs">
                                    —
                                  </span>
                                )}
                              </td>
                              <td
                                className={`px-4 py-2.5 text-center text-[#64748b] text-xs ${font}`}
                              >
                                <p>
                                  {formatLaoDate(r.regDat) || "—"}
                                </p>
                                {r.rcpNbr && (
                                  <p className="text-[10px] text-[#94a3b8]  mt-0.5">
                                    {r.rcpNbr}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                {r.netWeight > 0 ? (
                                  <>
                                    <div className="font-semibold text-xs text-[#1e293b] dark:text-white ">
                                      {(r.netWeight / 1000).toLocaleString(
                                        "en-US",
                                        { maximumFractionDigits: 2 },
                                      )}{" "}
                                      {isLo ? "ໂຕນ" : "tons"}
                                    </div>
                                    <div className="text-[10px] text-[#94a3b8]">
                                      {r.netWeight.toLocaleString("en-US")}{" "}
                                      {r.weightUnit}
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-[#94a3b8] text-xs">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                {r.invoiceAmtFcx > 0 ? (
                                  <>
                                    <div className="font-bold text-xs text-[#1e293b] dark:text-white ">
                                      {r.invoiceAmtFcx.toLocaleString("en-US", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}{" "}
                                      {r.currency}
                                    </div>
                                    {r.exchangeRate > 0 && (
                                      <div className="text-[10px] text-[#94a3b8] ">
                                        @
                                        {r.exchangeRate.toLocaleString("en-US")}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-[#94a3b8] text-xs">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                {r.totalTax !== 0 ? (
                                  <>
                                    <div className="font-bold text-xs text-[#2563eb] ">
                                      {r.totalTax.toLocaleString("en-US", {
                                        minimumFractionDigits: r.totalTax % 1 !== 0 ? 2 : 0,
                                        maximumFractionDigits: 2,
                                      })}{" "}
                                      {isLo ? "ກີບ" : "LAK"}
                                    </div>
                                    {/* <div className="text-[10px] text-[#94a3b8] ">${(r.totalTax / USD_TO_LAK).toLocaleString("en-US", { maximumFractionDigits: 0 })}</div> */}
                                  </>
                                ) : (
                                  <span className="text-[#94a3b8] text-xs">
                                    0
                                  </span>
                                )}
                              </td>
                            </tr>
                            {expandedRow === r.id && (
                              <tr
                                key={`${r.id}-exp`}
                                className="bg-[#eef2ff]/60 dark:bg-[#1a1b3a]"
                              >
                                <td colSpan={10} className="px-6 py-3">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {r.gdsDsc && (
                                      <div className="col-span-full">
                                        <p
                                          className={`text-[10px] font-semibold text-[#64748b] uppercase mb-1 ${font}`}
                                        >
                                          {isLo ? "ລາຍລະອຽດສິນຄ້າ" : "Goods Description"}
                                        </p>
                                        <p
                                          className={`text-xs text-[#1e293b] dark:text-white leading-relaxed whitespace-pre-wrap ${font}`}
                                        >
                                          {r.gdsDsc}
                                        </p>
                                      </div>
                                    )}
                                    <div className="flex flex-wrap gap-3">
                                      {r.vehicleType && (
                                        <div>
                                          <p
                                            className={`text-[10px] text-[#94a3b8] ${font}`}
                                          >
                                            {isLo ? "ປະເພດລົດ" : "Vehicle Type"}
                                          </p>
                                          <p
                                            className={`text-xs text-[#475569] dark:text-[#cbd5e1] ${font}`}
                                          >
                                            {r.vehicleType}
                                          </p>
                                        </div>
                                      )}
                                      {r.status && (
                                        <div>
                                          <p
                                            className={`text-[10px] text-[#94a3b8] ${font}`}
                                          >
                                            {isLo ? "ສະຖານະ" : "Status"}
                                          </p>
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#065f46]">
                                            {r.status}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap gap-4 text-xs">
                                      {r.cd > 0 && (
                                        <span className={font}>
                                          {isLo ? "ອາ.ຂາເຂົ້າ:" : "Import Duty:"}{" "}
                                          <strong className="">
                                            {r.cd.toLocaleString()}{" "}
                                            {isLo ? "ກີບ" : "LAK"}
                                          </strong>
                                        </span>
                                      )}
                                      {r.vat > 0 && (
                                        <span className={font}>
                                          VAT:{" "}
                                          <strong className="">
                                            {r.vat.toLocaleString()}{" "}
                                            {isLo ? "ກີບ" : "LAK"}
                                          </strong>
                                        </span>
                                      )}
                                      {r.exc > 0 && (
                                        <span className={font}>
                                          Excise:{" "}
                                          <strong className="">
                                            {r.exc.toLocaleString()}{" "}
                                            {isLo ? "ກີບ" : "LAK"}
                                          </strong>
                                        </span>
                                      )}
                                      {r.exd > 0 && (
                                        <span className={font}>
                                          {isLo ? "ອ.ສົ່ງອອກ:" : "Export Duty:"}{" "}
                                          <strong className="">
                                            {r.exd.toLocaleString()}{" "}
                                            {isLo ? "ກີບ" : "LAK"}
                                          </strong>
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </>
                        ))}
                      </tbody>
                      {stRows.length > 0 && (
                        <tfoot>
                          <tr className="font-bold text-xs bg-[#eef2ff] dark:bg-[#1a1b3a] border-t-2 border-[#2563eb]">
                            <td
                              colSpan={7}
                              className={`px-4 py-3 text-[#2563eb] ${font}`}
                            >
                              {isLo ? "ຍອດລວມທັງໝົດ (Grand Total)" : "Grand Total"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-bold text-xs  text-[#1e293b] dark:text-white">
                                {(
                                  stRows.reduce((s, r) => s + r.netWeight, 0) /
                                  1000
                                ).toLocaleString("en-US", {
                                  maximumFractionDigits: 2,
                                })}{" "}
                                {isLo ? "ໂຕນ" : "tons"}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-bold text-xs  text-[#1e293b] dark:text-white">
                                {stRows
                                  .reduce((s, r) => s + r.invoiceAmtFcx, 0)
                                  .toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                  })}{" "}
                                USD
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-bold text-xs text-[#2563eb] ">
                                {(() => {
                                  const sum = stRows.reduce((s, r) => s + r.totalTax, 0);
                                  return sum.toLocaleString("en-US", {
                                    minimumFractionDigits: sum % 1 !== 0 ? 2 : 0,
                                    maximumFractionDigits: 2,
                                  });
                                })()}{" "}
                                {isLo ? "ກີບ" : "LAK"}
                              </div>
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                  {/* Pagination */}
                  {stMeta.pages > 1 && (
                    <div
                      className={`px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 text-xs text-[#64748b] ${font}`}
                    >
                      <span>
                        {isLo ? "ທັງໝົດ" : "Total"}{" "}
                        {stMeta.total.toLocaleString()}{" "}
                        {isLo ? "ລາຍການ · ໜ້າ" : "records · Page"} {stPage}/
                        {stMeta.pages}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setStPage((p) => Math.max(1, p - 1))}
                          disabled={stPage <= 1}
                          className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] disabled:opacity-40 hover:bg-[#f0eeff] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
                        >
                          <ChevronLeftIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            setStPage((p) => Math.min(stMeta.pages, p + 1))
                          }
                          disabled={stPage >= stMeta.pages}
                          className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] disabled:opacity-40 hover:bg-[#f0eeff] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
                        >
                          <ChevronRightIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Footer summary — shows real SmartTax totals from JSON API */}
          {activeTab !== "smarttax" && stRows.length > 0 && (
            <div
              className={`px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748b] ${font}`}
            >
              <span>
                {isLo ? "ທັງໝົດ" : "Total"}{" "}
                <strong className="text-[#1e293b] dark:text-white ">
                  {stMeta.total.toLocaleString()}
                </strong>{" "}
                {isLo ? "ລາຍການ" : "records"}
                {" · "}
                {isLo ? "ໜ້ານີ້" : "this page"} {stRows.length}{" "}
                {isLo ? "ລາຍການ" : "records"}
              </span>
              <div className="flex flex-wrap gap-4">
                <span>
                  {isLo ? "ນ.ໜ. ສຸດທິ:" : "Net Weight:"}{" "}
                  <strong
                    className=""
                    style={{
                      color: activeTab === "export" ? "#059669" : "#f59e0b",
                    }}
                  >
                    {(
                      stRows.reduce((s, r) => s + r.netWeight, 0) / 1000
                    ).toLocaleString("en-US", {
                      maximumFractionDigits: 2,
                    })}{" "}
                    {isLo ? "ໂຕນ" : "tons"}
                  </strong>
                </span>
                <span>
                  {isLo ? "ມູນຄ່າ:" : "Value:"}{" "}
                  <strong
                    className=""
                    style={{
                      color: activeTab === "export" ? "#059669" : "#f59e0b",
                    }}
                  >
                    {stRows
                      .reduce((s, r) => s + r.invoiceAmtFcx, 0)
                      .toLocaleString("en-US", {
                        maximumFractionDigits: 2,
                      })}{" "}
                    USD
                  </strong>
                </span>
                <span>
                  {isLo ? "ອາກອນ:" : "Tax:"}{" "}
                  <strong
                    className=""
                    style={{
                      color: activeTab === "export" ? "#16a34a" : "#d97706",
                    }}
                  >
                    {(() => {
                      const sum = stRows.reduce((s, r) => s + r.totalTax, 0);
                      return sum.toLocaleString("en-US", {
                        minimumFractionDigits: sum % 1 !== 0 ? 2 : 0,
                        maximumFractionDigits: 2,
                      });
                    })()}{" "}
                    {isLo ? "ກີບ" : "LAK"}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
