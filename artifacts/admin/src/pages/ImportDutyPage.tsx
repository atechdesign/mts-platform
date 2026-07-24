import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  PackageIcon,
  ContainerIcon,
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

const formatLAKAbbr = (input: number | string | null | undefined): string => {
  const val = Number(String(input).replace(/,/g, ""));
  if (!Number.isFinite(val)) return "—";
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)} ຕື້ກີບ`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)} ລ້ານກີບ`;
  return `${val.toLocaleString("en-US")} ກີບ`;
};

const formatLAKFull = (input: number | string | null | undefined): string => {
  const val = Number(String(input).replace(/,/g, ""));
  return Number.isFinite(val) ? val.toLocaleString("en-US") + " ກີບ" : "—";
};

const formatUSD = (input: number | string | null | undefined): string => {
  const val = Number(String(input).replace(/,/g, ""));
  return Number.isFinite(val) ? "$" + val.toLocaleString("en-US") : "—";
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
    duty: 350_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ກ.ພ.",
    monthEn: "Feb",
    duty: 380_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ມີ.ນ.",
    monthEn: "Mar",
    duty: 320_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ເມ.ສ.",
    monthEn: "Apr",
    duty: 400_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ພ.ພ.",
    monthEn: "May",
    duty: 360_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ມິ.ຖ.",
    monthEn: "Jun",
    duty: 410_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ກ.ລ.",
    monthEn: "Jul",
    duty: 310_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ສ.ຫ.",
    monthEn: "Aug",
    duty: 370_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ກ.ຍ.",
    monthEn: "Sep",
    duty: 390_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ຕ.ລ.",
    monthEn: "Oct",
    duty: 340_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ພ.ຈ.",
    monthEn: "Nov",
    duty: 380_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
  {
    month: "ທ.ວ.",
    monthEn: "Dec",
    duty: 330_000 * LAK_RATE,
    target: 350_000 * LAK_RATE,
  },
];

const RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    item: "ກົນຈັກໜັກ",
    itemEn: "Machinery",
    importValueLAK: 25_200_000_000,
    importValueUSD: 1_200_000,
    dutyRate: "5%",
    dutyLAK: 1_260_000_000,
    dutyUSD: 60_000,
    borderPost: "ທ່ານາແລ້ງ",
    borderPostEn: "Thanaleng",
    status: "paid",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    item: "ອຸປະກອນ",
    itemEn: "Equipment",
    importValueLAK: 52_500_000_000,
    importValueUSD: 2_500_000,
    dutyRate: "5%",
    dutyLAK: 2_625_000_000,
    dutyUSD: 125_000,
    borderPost: "ທ່ານາແລ້ງ",
    borderPostEn: "Thanaleng",
    status: "paid",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining",
    item: "ສານເຄມີ",
    itemEn: "Chemicals",
    importValueLAK: 16_800_000_000,
    importValueUSD: 800_000,
    dutyRate: "7%",
    dutyLAK: 1_176_000_000,
    dutyUSD: 56_000,
    borderPost: "ບໍ່ແຕນ",
    borderPostEn: "Boten",
    status: "pending",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Minerals Ltd",
    item: "ກົນຈັກໜັກ",
    itemEn: "Machinery",
    importValueLAK: 19_950_000_000,
    importValueUSD: 950_000,
    dutyRate: "5%",
    dutyLAK: 997_500_000,
    dutyUSD: 47_500,
    borderPost: "ລາວບາວ",
    borderPostEn: "Lao Bao",
    status: "overdue",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    item: "ອະໄຫຼ່",
    itemEn: "Spare Parts",
    importValueLAK: 13_650_000_000,
    importValueUSD: 650_000,
    dutyRate: "5%",
    dutyLAK: 682_500_000,
    dutyUSD: 32_500,
    borderPost: "ທ່ານາແລ້ງ",
    borderPostEn: "Thanaleng",
    status: "paid",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    companyEn: "AIDC Technology",
    item: "ອຸປະກອນ",
    itemEn: "Equipment",
    importValueLAK: 23_100_000_000,
    importValueUSD: 1_100_000,
    dutyRate: "5%",
    dutyLAK: 1_155_000_000,
    dutyUSD: 55_000,
    borderPost: "ວັງເຕົ່າ",
    borderPostEn: "Vangtao",
    status: "paid",
  },
];

const TOTAL_IMPORT_VALUE_LAK = RECORDS.reduce(
  (s, r) => s + r.importValueLAK,
  0,
);
const TOTAL_IMPORT_VALUE_USD = RECORDS.reduce(
  (s, r) => s + r.importValueUSD,
  0,
);
const TOTAL_DUTY_LAK = RECORDS.reduce((s, r) => s + r.dutyLAK, 0);
const TOTAL_DUTY_USD = RECORDS.reduce((s, r) => s + r.dutyUSD, 0);

const ID2_PAGE_SIZE = 8;

export function ImportDutyPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    item: true,
    importValue: true,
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

  const totalPages = Math.max(1, Math.ceil(RECORDS.length / ID2_PAGE_SIZE));
  const paged = RECORDS.slice((page - 1) * ID2_PAGE_SIZE, page * ID2_PAGE_SIZE);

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
      data-testid="page-import-duty"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-import-duty"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Customs" : "ພາສີ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#059669] font-semibold">
            {isEn ? "Import Duty" : "ພາສີນຳເຂົ້າ"}
          </span>
        </div>
        <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
          {isEn ? "Import Duty" : "ພາສີນຳເຂົ້າ"}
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
              className="text-base font-bold text-[#059669] mt-0.5"
              style={LAO_FONT}
            >
              {formatLAKAbbr(3_800_000 * LAK_RATE)}
            </p>
            <p className="text-[11px] text-[#94a3b8]">{formatUSD(3_800_000)}</p>
          </Card>
          <Card className="p-3 shadow-none bg-white dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]" style={LAO_FONT}>
              {isEn ? "Declarations" : "ໃບແຈ້ງນຳເຂົ້າ"}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <ContainerIcon className="w-4 h-4 text-[#d97706]" />
              <p className="text-base font-bold text-[#1e293b] dark:text-white">
                156
              </p>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <TrendingUpIcon className="w-3 h-3 text-[#16a34a]" />
              <span className="text-[11px] text-[#16a34a]">+8</span>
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
              {formatLAKAbbr(400_000 * LAK_RATE)}
            </p>
            <p className="text-[11px] text-[#94a3b8]">{formatUSD(400_000)}</p>
          </Card>
          <Card className="p-3 shadow-none bg-white dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]" style={LAO_FONT}>
              {isEn ? "Collection Rate" : "ອັດຕາເກັບໄດ້"}
            </p>
            <p className="text-base font-bold text-[#2563eb] mt-0.5">90.5%</p>
            <div className="flex items-center gap-1 mt-0.5">
              <TrendingUpIcon className="w-3 h-3 text-[#16a34a]" />
              <span className="text-[11px] text-[#16a34a]">+2.1%</span>
            </div>
          </Card>
        </div>

        {/* Chart */}
        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-monthly-import-duty"
        >
          <h3
            className="text-base font-semibold text-[#1e293b] dark:text-white mb-4"
            style={LAO_FONT}
          >
            {isEn
              ? "Monthly Import Duty vs Target"
              : "ພາສີນຳເຂົ້າລາຍເດືອນ ທຽບເປົ້າໝາຍ"}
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
                fill="#059669"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Detailed Table */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-import-duty-records"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <h3
                className="text-base font-semibold text-[#1e293b] dark:text-white"
                style={LAO_FONT}
              >
                {isEn ? "Import Duty Records" : "ບັນທຶກພາສີນຳເຂົ້າ"} (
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
                      "item",
                      "importValue",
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
                            item: "ສິນຄ້າ",
                            importValue: "ມູນຄ່າ",
                            dutyRate: "ອັດຕາ",
                            duty: "ຄ່າພາສີ",
                            borderPost: "ດ່ານ",
                            status: "ສະຖານະ",
                          }[key]
                        }
                      </span>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#059669] border-[#059669]" : "border-[#d1d5db]"}`}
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
                  {colVis.item && (
                    <th className="text-left py-3 px-3 font-normal text-xs">
                      {isEn ? "Item" : "ສິນຄ້າ"}
                    </th>
                  )}
                  {colVis.importValue && (
                    <th className="text-right py-3 px-3 font-normal text-xs">
                      {isEn ? "Import Value" : "ມູນຄ່ານຳເຂົ້າ"}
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
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#ecfdf5] dark:hover:bg-[#0a2018] transition-colors"
                    data-testid={`row-import-duty-${row.id}`}
                  >
                    <td className="py-3 px-3 text-[#94a3b8] text-xs">
                      {(page - 1) * ID2_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#1e293b] dark:text-white text-sm">
                      {isEn ? row.companyEn : row.company}
                    </td>
                    {colVis.item && (
                      <td className="py-3 px-3 text-[#64748b] text-sm">
                        {isEn ? row.itemEn : row.item}
                      </td>
                    )}
                    {colVis.importValue && (
                      <td className="py-3 px-3 text-right">
                        <span className="block font-bold text-[#1e293b] dark:text-white text-sm">
                          {row.importValueLAK.toLocaleString("en-US")}{" "}
                          <span className="text-[10px] font-normal text-[#64748b]">
                            ກີບ
                          </span>
                        </span>
                        <span className="block text-[#94a3b8] text-xs">
                          {formatUSD(row.importValueUSD)}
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
                        <span className="block font-bold text-[#059669] text-sm">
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
                <tr className="bg-[#ecfdf5] dark:bg-[#0a2018] border-t-2 border-[#059669]">
                  <td className="py-3 px-3" />
                  <td
                    className="py-3 px-3 font-bold text-[#059669] text-sm"
                    style={LAO_FONT}
                  >
                    {isEn ? "Grand Total" : "ລວມທັງໝົດ"}
                  </td>
                  {colVis.item && <td className="py-3 px-3" />}
                  {colVis.importValue && (
                    <td className="py-3 px-3 text-right">
                      <span className="block font-bold text-[#1e293b] dark:text-white text-sm">
                        {TOTAL_IMPORT_VALUE_LAK.toLocaleString("en-US")}{" "}
                        <span className="text-[10px] font-normal text-[#64748b]">
                          ກີບ
                        </span>
                      </span>
                      <span className="block text-[#94a3b8] text-xs">
                        {formatUSD(TOTAL_IMPORT_VALUE_USD)}
                      </span>
                    </td>
                  )}
                  {colVis.dutyRate && <td className="py-3 px-3" />}
                  {colVis.duty && (
                    <td className="py-3 px-3 text-right">
                      <span className="block font-bold text-[#059669] text-sm">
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
              {`ສະແດງ ${formatNumber(RECORDS.length > 0 ? (page - 1) * ID2_PAGE_SIZE + 1 : 0)}–${formatNumber(Math.min(page * ID2_PAGE_SIZE, RECORDS.length))} ຈາກ ${formatNumber(RECORDS.length)} ລາຍການ`}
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
                  className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#059669] hover:bg-[#047857] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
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
