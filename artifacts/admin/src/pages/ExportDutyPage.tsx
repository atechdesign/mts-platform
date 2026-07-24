import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  PackageIcon,
  ShipIcon,
  AlertCircleIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ReceiptIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const LAK_RATE = 21000;

const formatLAKAbbr = (val: number | string): string => {
  const n = Number(String(val).replace(/,/g, ""));
  if (!Number.isFinite(n)) return "—";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)} ຕື້ກີບ`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} ລ້ານກີບ`;
  return `${n.toLocaleString("en-US")} ກີບ`;
};

const formatLAKFull = (val: number | string): string => {
  const n = Number(String(val).replace(/,/g, ""));
  return Number.isFinite(n) ? n.toLocaleString("en-US") + " ກີບ" : "—";
};

const formatUSD = (val: number | string): string => {
  const n = Number(String(val).replace(/,/g, ""));
  return Number.isFinite(n) ? "$" + n.toLocaleString("en-US") : "—";
};

const EXPORT_DUTY_USD = 7_800_000;
const IMPORT_DUTY_USD = 4_200_000;
const TOTAL_TAX_USD = EXPORT_DUTY_USD + IMPORT_DUTY_USD;
const EXPORT_DUTY_LAK = EXPORT_DUTY_USD * LAK_RATE;
const IMPORT_DUTY_LAK = IMPORT_DUTY_USD * LAK_RATE;
const TOTAL_TAX_LAK = TOTAL_TAX_USD * LAK_RATE;

const KPI_CARDS = [
  {
    id: "total-tax",
    labelLo: "ຍອດລວມພາສີທັງໝົດ",
    labelEn: "Total Tax (Customs)",
    lakValue: TOTAL_TAX_LAK,
    usdValue: formatUSD(TOTAL_TAX_USD),
    change: "+5.8%",
    up: true,
    icon: ReceiptIcon,
    color: "bg-[#eff6ff]",
    iconColor: "text-[#2563eb]",
    textColor: "text-[#2563eb]",
    borderColor: "border-[#2563eb]",
  },
  {
    id: "export-duty",
    labelLo: "ພາສີສົ່ງອອກ",
    labelEn: "Export Duty",
    lakValue: EXPORT_DUTY_LAK,
    usdValue: formatUSD(EXPORT_DUTY_USD),
    change: "+6.8%",
    up: true,
    icon: ArrowUpRightIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
    textColor: "text-[#16a34a]",
    borderColor: "border-[#16a34a]",
  },
  {
    id: "import-duty",
    labelLo: "ພາສີນຳເຂົ້າ",
    labelEn: "Import Duty",
    lakValue: IMPORT_DUTY_LAK,
    usdValue: formatUSD(IMPORT_DUTY_USD),
    change: "+3.9%",
    up: true,
    icon: ArrowDownRightIcon,
    color: "bg-[#ecfdf5]",
    iconColor: "text-[#059669]",
    textColor: "text-[#059669]",
    borderColor: "border-[#059669]",
  },
];

const MONTHLY_DATA = [
  {
    month: "ມ.ກ.",
    monthEn: "Jan",
    duty: 620_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ກ.ພ.",
    monthEn: "Feb",
    duty: 680_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ມີ.ນ.",
    monthEn: "Mar",
    duty: 590_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ເມ.ສ.",
    monthEn: "Apr",
    duty: 720_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ພ.ພ.",
    monthEn: "May",
    duty: 650_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ມິ.ຖ.",
    monthEn: "Jun",
    duty: 740_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ກ.ລ.",
    monthEn: "Jul",
    duty: 580_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ສ.ຫ.",
    monthEn: "Aug",
    duty: 660_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ກ.ຍ.",
    monthEn: "Sep",
    duty: 710_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ຕ.ລ.",
    monthEn: "Oct",
    duty: 630_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ພ.ຈ.",
    monthEn: "Nov",
    duty: 700_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
  {
    month: "ທ.ວ.",
    monthEn: "Dec",
    duty: 620_000 * LAK_RATE,
    target: 650_000 * LAK_RATE,
  },
];

const RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    exportValueLAK: 88_200_000_000,
    exportValueUSD: 4_200_000,
    dutyRate: "6%",
    dutyLAK: 5_292_000_000,
    dutyUSD: 252_000,
    borderPost: "ທ່ານາແລ້ງ",
    borderPostEn: "Thanaleng",
    status: "paid",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    exportValueLAK: 79_800_000_000,
    exportValueUSD: 3_800_000,
    dutyRate: "6%",
    dutyLAK: 4_788_000_000,
    dutyUSD: 228_000,
    borderPost: "ທ່ານາແລ້ງ",
    borderPostEn: "Thanaleng",
    status: "paid",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining",
    mineral: "ເຫຼັກ",
    mineralEn: "Iron",
    exportValueLAK: 31_500_000_000,
    exportValueUSD: 1_500_000,
    dutyRate: "6%",
    dutyLAK: 1_890_000_000,
    dutyUSD: 90_000,
    borderPost: "ບໍ່ແຕນ",
    borderPostEn: "Boten",
    status: "pending",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Minerals Ltd",
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    exportValueLAK: 44_100_000_000,
    exportValueUSD: 2_100_000,
    dutyRate: "6%",
    dutyLAK: 2_646_000_000,
    dutyUSD: 126_000,
    borderPost: "ລາວບາວ",
    borderPostEn: "Lao Bao",
    status: "overdue",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    exportValueLAK: 37_800_000_000,
    exportValueUSD: 1_800_000,
    dutyRate: "6%",
    dutyLAK: 2_268_000_000,
    dutyUSD: 108_000,
    borderPost: "ທ່ານາແລ້ງ",
    borderPostEn: "Thanaleng",
    status: "paid",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    companyEn: "AIDC Technology",
    mineral: "ສັງກະສີ",
    mineralEn: "Zinc",
    exportValueLAK: 25_200_000_000,
    exportValueUSD: 1_200_000,
    dutyRate: "6%",
    dutyLAK: 1_512_000_000,
    dutyUSD: 72_000,
    borderPost: "ວັງເຕົ່າ",
    borderPostEn: "Vangtao",
    status: "paid",
  },
];

const TOTAL_EXPORT_VALUE_LAK = RECORDS.reduce(
  (s, r) => s + r.exportValueLAK,
  0,
);
const TOTAL_EXPORT_VALUE_USD = RECORDS.reduce(
  (s, r) => s + r.exportValueUSD,
  0,
);
const TOTAL_DUTY_LAK = RECORDS.reduce((s, r) => s + r.dutyLAK, 0);
const TOTAL_DUTY_USD = RECORDS.reduce((s, r) => s + r.dutyUSD, 0);

const ED2_PAGE_SIZE = 8;

export function ExportDutyPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    mineral: true,
    exportValue: true,
    dutyRate: true,
    duty: true,
    borderPost: true,
    status: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const totalPages = Math.max(1, Math.ceil(RECORDS.length / ED2_PAGE_SIZE));
  const paged = RECORDS.slice((page - 1) * ED2_PAGE_SIZE, page * ED2_PAGE_SIZE);

  const statusCls = (s: string) =>
    s === "paid"
      ? "bg-[#dcfce7] text-[#16a34a]"
      : s === "pending"
        ? "bg-[#fef3c7] text-[#d97706]"
        : "bg-[#fef2f2] text-[#dc2626]";
  const statusLabel = (s: string) =>
    s === "paid"
      ? isEn
        ? "Paid"
        : "ຊຳລະແລ້ວ"
      : s === "pending"
        ? isEn
          ? "Pending"
          : "ລໍຖ້າ"
        : isEn
          ? "Overdue"
          : "ຄ້າງ";

  const LAO_FONT = {};

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      style={LAO_FONT}
      data-testid="page-export-duty"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-export-duty"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Customs" : "ພາສີ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#16a34a] font-semibold">
            {isEn ? "Export Duty" : "ພາສີສົ່ງອອກ"}
          </span>
        </div>
        <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
          {isEn ? "Export Duty" : "ພາສີສົ່ງອອກ"}
        </h1>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        {/* 3 Main KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.id}
                className={`p-4 shadow-none bg-white dark:bg-[#1a1d2e] border-l-4 ${card.borderColor}`}
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-sm text-[#64748b] dark:text-[#94a3b8] mb-1"
                      style={LAO_FONT}
                    >
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p
                      className={`text-xl font-bold ${card.textColor} mt-1 cursor-help leading-tight`}
                      title={formatLAKFull(card.lakValue)}
                      style={LAO_FONT}
                    >
                      {formatLAKAbbr(card.lakValue)}
                    </p>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      {card.usdValue}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${card.color} shrink-0`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  {card.up ? (
                    <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                  ) : (
                    <TrendingDownIcon className="w-4 h-4 text-[#dc2626]" />
                  )}
                  <span
                    className={`text-sm font-medium ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                    style={LAO_FONT}
                  >
                    {card.change} {isEn ? "vs last year" : "ທຽບປີກ່ອນ"}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Sub KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-3 shadow-none bg-white dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]" style={LAO_FONT}>
              {isEn ? "Collected" : "ເກັບໄດ້ແລ້ວ"}
            </p>
            <p
              className="text-base font-bold text-[#16a34a] mt-0.5"
              style={LAO_FONT}
            >
              {formatLAKAbbr(7_100_000 * LAK_RATE)}
            </p>
            <p className="text-[11px] text-[#94a3b8]">{formatUSD(7_100_000)}</p>
          </Card>
          <Card className="p-3 shadow-none bg-white dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]" style={LAO_FONT}>
              {isEn ? "Shipments" : "ການສົ່ງອອກ"}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <ShipIcon className="w-4 h-4 text-[#d97706]" />
              <p className="text-base font-bold text-[#1e293b] dark:text-white">
                234
              </p>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <TrendingUpIcon className="w-3 h-3 text-[#16a34a]" />
              <span className="text-[11px] text-[#16a34a]">+12</span>
            </div>
          </Card>
          <Card className="p-3 shadow-none bg-white dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]" style={LAO_FONT}>
              {isEn ? "Overdue" : "ຄ້າງຊຳລະ"}
            </p>
            <p
              className="text-base font-bold text-[#dc2626] mt-0.5"
              style={LAO_FONT}
            >
              {formatLAKAbbr(700_000 * LAK_RATE)}
            </p>
            <p className="text-[11px] text-[#94a3b8]">{formatUSD(700_000)}</p>
          </Card>
          <Card className="p-3 shadow-none bg-white dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]" style={LAO_FONT}>
              {isEn ? "Collection Rate" : "ອັດຕາເກັບໄດ້"}
            </p>
            <p className="text-base font-bold text-[#2563eb] mt-0.5">91.0%</p>
            <div className="flex items-center gap-1 mt-0.5">
              <TrendingUpIcon className="w-3 h-3 text-[#16a34a]" />
              <span className="text-[11px] text-[#16a34a]">+1.5%</span>
            </div>
          </Card>
        </div>

        {/* Chart */}
        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-monthly-export-duty"
        >
          <h3
            className="text-base font-semibold text-[#1e293b] dark:text-white mb-4"
            style={LAO_FONT}
          >
            {isEn
              ? "Monthly Export Duty vs Target"
              : "ພາສີສົ່ງອອກລາຍເດືອນ ທຽບເປົ້າໝາຍ"}
          </h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={MONTHLY_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "monthEn" : "month"}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                tickFormatter={(v) => formatLAKAbbr(v)}
                tick={{ fontSize: 10 }}
                width={90}
              />
              <Tooltip
                formatter={(v: number) => [formatLAKFull(v)]}
                labelStyle={{}}
                contentStyle={{ fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="target"
                name={isEn ? "Target" : "ເປົ້າໝາຍ"}
                fill="#e2e8f0"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="duty"
                name={isEn ? "Collected" : "ເກັບໄດ້"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Detailed Table */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-export-duty-records"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <h3
                className="text-base font-semibold text-[#1e293b] dark:text-white"
                style={LAO_FONT}
              >
                {isEn ? "Export Duty Records" : "ບັນທຶກພາສີສົ່ງອອກ"} (
                {RECORDS.length})
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5" style={LAO_FONT}>
                {isEn ? "Full amounts in LAK / USD" : "ຈຳນວນເຕັມ ກີບ / ໂດລາ"}
              </p>
            </div>
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="w-4 h-4" />
                <span className="hidden sm:inline" style={LAO_FONT}>
                  ຕັ້ງຄ່າຖັນ
                </span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "mineral",
                      "exportValue",
                      "dutyRate",
                      "duty",
                      "borderPost",
                      "status",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                    >
                      <span
                        className="text-sm text-[#1e293b] dark:text-white"
                        style={LAO_FONT}
                      >
                        {
                          {
                            mineral: "ແຮ່ທາດ",
                            exportValue: "ມູນຄ່າ",
                            dutyRate: "ອັດຕາ",
                            duty: "ຄ່າພາສີ",
                            borderPost: "ດ່ານ",
                            status: "ສະຖານະ",
                          }[key]
                        }
                      </span>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#16a34a] border-[#16a34a]" : "border-[#d1d5db]"}`}
                      >
                        {colVis[key] && (
                          <span className="text-white text-[10px] font-bold">
                            ✓
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm" style={LAO_FONT}>
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#12141f] text-[#64748b]">
                  <th className="text-left py-3 px-3 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-3 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-left py-3 px-3 font-normal text-xs">
                      {isEn ? "Mineral" : "ແຮ່ທາດ"}
                    </th>
                  )}
                  {colVis.exportValue && (
                    <th className="text-right py-3 px-3 font-normal text-xs">
                      {isEn ? "Export Value" : "ມູນຄ່າສົ່ງອອກ"}
                    </th>
                  )}
                  {colVis.dutyRate && (
                    <th className="text-center py-3 px-3 font-normal text-xs">
                      {isEn ? "Rate" : "ອັດຕາ"}
                    </th>
                  )}
                  {colVis.duty && (
                    <th className="text-right py-3 px-3 font-normal text-xs">
                      {isEn ? "Duty (LAK/USD)" : "ຄ່າພາສີ (ກີບ/ໂດລາ)"}
                    </th>
                  )}
                  {colVis.borderPost && (
                    <th className="text-left py-3 px-3 font-normal text-xs">
                      {isEn ? "Border Post" : "ດ່ານ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-3 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-3 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f0fdf4] dark:hover:bg-[#0d2a1a] transition-colors"
                    data-testid={`row-export-duty-${row.id}`}
                  >
                    <td className="py-3 px-3 text-[#94a3b8] text-xs">
                      {(page - 1) * ED2_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#1e293b] dark:text-white text-sm">
                      {isEn ? row.companyEn : row.company}
                    </td>
                    {colVis.mineral && (
                      <td className="py-3 px-3 text-[#64748b] text-sm">
                        {isEn ? row.mineralEn : row.mineral}
                      </td>
                    )}
                    {colVis.exportValue && (
                      <td className="py-3 px-3 text-right">
                        <span className="block font-bold text-[#1e293b] dark:text-white text-sm">
                          {row.exportValueLAK.toLocaleString("en-US")}{" "}
                          <span className="text-[10px] font-normal text-[#64748b]">
                            ກີບ
                          </span>
                        </span>
                        <span className="block text-[#94a3b8] text-xs">
                          {formatUSD(row.exportValueUSD)}
                        </span>
                      </td>
                    )}
                    {colVis.dutyRate && (
                      <td className="py-3 px-3 text-center text-[#64748b] text-sm">
                        {row.dutyRate}
                      </td>
                    )}
                    {colVis.duty && (
                      <td className="py-3 px-3 text-right">
                        <span className="block font-bold text-[#16a34a] text-sm">
                          {row.dutyLAK.toLocaleString("en-US")}{" "}
                          <span className="text-[10px] font-normal text-[#64748b]">
                            ກີບ
                          </span>
                        </span>
                        <span className="block text-[#94a3b8] text-xs">
                          {formatUSD(row.dutyUSD)}
                        </span>
                      </td>
                    )}
                    {colVis.borderPost && (
                      <td className="py-3 px-3 text-[#64748b] text-sm">
                        {isEn ? row.borderPostEn : row.borderPost}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-3 text-center">
                        <Badge
                          className={`${statusCls(row.status)} text-[10px] px-2 py-0.5 rounded-lg border-0`}
                        >
                          {statusLabel(row.status)}
                        </Badge>
                      </td>
                    )}
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#2563eb] hover:bg-[#eff6ff] rounded-lg text-xs"
                        >
                          <EyeIcon className="w-3 h-3" />
                          <span style={LAO_FONT}>ເບິ່ງ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span style={LAO_FONT}>ແກ້ໄຂ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span style={LAO_FONT}>ລຶບ</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>

              {/* Grand Total Footer */}
              <tfoot>
                <tr className="bg-[#f0fdf4] dark:bg-[#0a2018] border-t-2 border-[#16a34a]">
                  <td className="py-3 px-3" />
                  <td
                    className="py-3 px-3 font-bold text-[#16a34a] text-sm"
                    style={LAO_FONT}
                  >
                    {isEn ? "Grand Total" : "ລວມທັງໝົດ"}
                  </td>
                  {colVis.mineral && <td className="py-3 px-3" />}
                  {colVis.exportValue && (
                    <td className="py-3 px-3 text-right">
                      <span className="block font-bold text-[#1e293b] dark:text-white text-sm">
                        {TOTAL_EXPORT_VALUE_LAK.toLocaleString("en-US")}{" "}
                        <span className="text-[10px] font-normal text-[#64748b]">
                          ກີບ
                        </span>
                      </span>
                      <span className="block text-[#94a3b8] text-xs">
                        {formatUSD(TOTAL_EXPORT_VALUE_USD)}
                      </span>
                    </td>
                  )}
                  {colVis.dutyRate && <td className="py-3 px-3" />}
                  {colVis.duty && (
                    <td className="py-3 px-3 text-right">
                      <span className="block font-bold text-[#16a34a] text-sm">
                        {TOTAL_DUTY_LAK.toLocaleString("en-US")}{" "}
                        <span className="text-[10px] font-normal text-[#64748b]">
                          ກີບ
                        </span>
                      </span>
                      <span className="block text-[#94a3b8] text-xs">
                        {formatUSD(TOTAL_DUTY_USD)}
                      </span>
                    </td>
                  )}
                  {colVis.borderPost && <td className="py-3 px-3" />}
                  {colVis.status && <td className="py-3 px-3" />}
                  <td className="py-3 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]" style={LAO_FONT}>
              {`ສະແດງ ${formatNumber(RECORDS.length > 0 ? (page - 1) * ED2_PAGE_SIZE + 1 : 0)}–${formatNumber(Math.min(page * ED2_PAGE_SIZE, RECORDS.length))} ຈາກ ${formatNumber(RECORDS.length)} ລາຍການ`}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === page ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#16a34a] hover:bg-[#15803d] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPage(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
