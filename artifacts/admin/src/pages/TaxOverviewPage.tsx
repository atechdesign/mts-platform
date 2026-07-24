import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatNumber } from "@/lib/utils";
import { useBcelRate } from "@/hooks/useBcelRate";
import {
  fmtLAKShort,
  fmtLAKFull,
  fmtUSDShort,
  fmtUSDFull,
  usdToLak,
} from "@/lib/currencyFormat";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ReceiptIcon,
  ClipboardListIcon,
  AlertCircleIcon,
  PercentIcon,
  FileTextIcon,
  SearchIcon,
  FilterIcon,
  DownloadIcon,
  CalendarIcon,
  XIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";

import { useTaxData } from "@/hooks/api/useTaxData";
import { normalizeSearchText } from "@/lib/searchText";

function SemiGauge({
  value,
  max,
  label,
  color = "#4f46e5",
}: {
  value: number;
  max: number;
  label: string;
  color?: string;
}) {
  const pct = Math.min(value / max, 1);
  const R = 70;
  const cx = 90;
  const cy = 90;
  const startAngle = Math.PI;
  const endAngle = 0;
  const angle = startAngle + pct * (endAngle - startAngle);
  const arcX = (a: number) => cx + R * Math.cos(a);
  const arcY = (a: number) => cy + R * Math.sin(a);
  const largeArc = pct > 0.5 ? 1 : 0;
  const trackPath = `M ${arcX(startAngle)} ${arcY(startAngle)} A ${R} ${R} 0 1 1 ${arcX(endAngle)} ${arcY(endAngle)}`;
  const valuePath =
    pct > 0
      ? `M ${arcX(startAngle)} ${arcY(startAngle)} A ${R} ${R} 0 ${largeArc} 1 ${arcX(angle)} ${arcY(angle)}`
      : "";
  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="100" viewBox="0 0 180 100">
        <path
          d={trackPath}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {pct > 0 && (
          <path
            d={valuePath}
            fill="none"
            stroke={color}
            strokeWidth="14"
            strokeLinecap="round"
          />
        )}
        <text
          x={cx}
          y={cy - 10}
          textAnchor="middle"
          fontSize="22"
          fontWeight="800"
          fill={color}
          fontFamily="Inter"
        >
          {Math.round(pct * 100)}%
        </text>
        <text
          x={cx}
          y={cy + 8}
          textAnchor="middle"
          fontSize="10"
          fill="#94a3b8"
          fontFamily="Inter"
        >
          ຄວາມຄືບໜ້າ
        </text>
      </svg>
      <p className="text-[11px] text-[#64748b] -mt-1">{label}</p>
    </div>
  );
}

function TaxCurrencyCell({
  usd,
  usdToLakRate,
  colorClass = "text-[#1e293b] dark:text-white",
}: {
  usd: number;
  usdToLakRate: number;
  colorClass?: string;
}) {
  const lak = usdToLak(usd, usdToLakRate);
  return (
    <div className="text-right">
      <p
        className={` text-xs font-bold tabular-nums ${colorClass}`}
        title={fmtLAKFull(lak)}
      >
        {fmtLAKShort(lak)}
      </p>
      <p className="text-[10px] text-[#94a3b8] tabular-nums">
        {fmtUSDFull(usd)}
      </p>
    </div>
  );
}

export function TaxOverviewPage() {
  const { data: taxData, isLoading, isError } = useTaxData();
  const { toast } = useToast();
  const USD_TO_LAK = useBcelRate();

  const KPI_CARDS: any[] = taxData?.data?.KPI_CARDS || [];
  const TAX_BY_TYPE: any[] = taxData?.data?.TAX_BY_TYPE || [];
  const MONTHLY_COLLECTION: any[] = taxData?.data?.MONTHLY_COLLECTION || [];
  const TAX_TREND: any[] = taxData?.data?.TAX_TREND || [];
  const TAX_ASSESSMENT_RECORDS: any[] = taxData?.data?.TAX_ASSESSMENT_RECORDS || [];
  const TOP_TAXPAYERS: any[] = taxData?.data?.TOP_TAXPAYERS || [];
  const MINERAL_TAX_DATA: any[] = taxData?.data?.MINERAL_TAX_DATA || [];
  const RECENT_TRANSACTIONS: any[] = taxData?.data?.RECENT_TRANSACTIONS || [];

  const iconsMap: Record<string, any> = {
    DollarSignIcon,
    ReceiptIcon,
    FileTextIcon,
    ClipboardListIcon,
    PercentIcon,
    AlertCircleIcon,
  };

  const { language } = useLanguage();
  const isEn = language === "en";
  const [searchTerm, setSearchTerm] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [filterCompany, setFilterCompany] = useState("");
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [filterCheckpoint, setFilterCheckpoint] = useState("");
  const [showCheckpointDropdown, setShowCheckpointDropdown] = useState(false);
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterActive, setFilterActive] = useState(false);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const TO_PAGE_SIZE = 8;
  const [colVis1, setColVis1] = useState({
    taxType: true,
    assessed: true,
    paid: true,
    balance: true,
    dueDate: true,
    status: true,
  });
  const [showColSet1, setShowColSet1] = useState(false);
  const colSet1Ref = useRef<HTMLDivElement>(null);
  const [colVis2, setColVis2] = useState({
    mineral: true,
    taxType: true,
    annualTax: true,
    status: true,
  });
  const [showColSet2, setShowColSet2] = useState(false);
  const colSet2Ref = useRef<HTMLDivElement>(null);
  const [dateRange, setDateRange] = useState<"month" | "quarter" | "year">(
    "year",
  );
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h1 = (e: MouseEvent) => {
      if (colSet1Ref.current && !colSet1Ref.current.contains(e.target as Node))
        setShowColSet1(false);
    };
    if (showColSet1) document.addEventListener("mousedown", h1);
    return () => document.removeEventListener("mousedown", h1);
  }, [showColSet1]);
  useEffect(() => {
    const hEx = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      )
        setShowExportMenu(false);
    };
    if (showExportMenu) document.addEventListener("mousedown", hEx);
    return () => document.removeEventListener("mousedown", hEx);
  }, [showExportMenu]);
  useEffect(() => {
    const h2 = (e: MouseEvent) => {
      if (colSet2Ref.current && !colSet2Ref.current.contains(e.target as Node))
        setShowColSet2(false);
    };
    if (showColSet2) document.addEventListener("mousedown", h2);
    return () => document.removeEventListener("mousedown", h2);
  }, [showColSet2]);

  if (isLoading) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6">
        <div className="h-8 w-64 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mb-6"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => <div key={i} className="h-24 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>)}
        </div>
        <div className="h-96 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6 flex items-center justify-center">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
          <div>
            <p className="font-bold">{isEn ? "Error Loading Data!" : "ເກີດຂໍ້ຜິດພາດ!"}</p>
            <p className="text-sm">{isEn ? "Could not fetch tax data, please try again later." : "ບໍ່ສາມາດດຶງຂໍ້ມູນໄດ້, ກະລຸນາລອງໃໝ່ພາຍຫຼັງ."}</p>
          </div>
        </div>
      </div>
    );
  }
  const companyOptions = [
    { value: "", label: "ທັງໝົດ" },
    { value: "ບໍລິສັດ ລາວ ໂກລ ໄມນິງ", label: "ບໍລິສັດ ລາວ ໂກລ ໄມນິງ" },
    { value: "ບໍລິສັດ ພູເບ້ຍ ໄມນິງ", label: "ບໍລິສັດ ພູເບ້ຍ ໄມນິງ" },
    { value: "ບໍລິສັດ LXML ໄມນິງ", label: "ບໍລິສັດ LXML ໄມນິງ" },
    { value: "ບໍລິສັດ ເຊໂປນ ໂກລ", label: "ບໍລິສັດ ເຊໂປນ ໂກລ" },
    { value: "ບໍລິສັດ ລາວ ຄອບເປີ ຣີຊອສ", label: "ບໍລິສັດ ລາວ ຄອບເປີ ຣີຊອສ" },
    { value: "ບໍລິສັດ ຫົງສາ ລິກໄນ", label: "ບໍລິສັດ ຫົງສາ ລິກໄນ" },
    { value: "ບໍລິສັດ ວິລະບູລີ ດີບຸກ", label: "ບໍລິສັດ ວິລະບູລີ ດີບຸກ" },
  ];

  const checkpointOptions = [
    { value: "", label: "ທັງໝົດ" },
    { value: "ດ່ານພາສີກອນສະໝອນບົ້ນ", label: "ດ່ານພາສີກອນສະໝອນບົ້ນ" },
    { value: "ດ່ານທ່ານັກທ່ານແຂວງ", label: "ດ່ານທ່ານັກທ່ານແຂວງ" },
    { value: "ດ່ານພາສີກອນບ້ເດີ້ນ", label: "ດ່ານພາສີກອນບ້ເດີ້ນ" },
    { value: "ດ່ານພາສີກອນນ້ຳພາວ", label: "ດ່ານພາສີກອນນ້ຳພາວ" },
    { value: "ດ່ານພາສີກອນແດນສະຫວັນ", label: "ດ່ານພາສີກອນແດນສະຫວັນ" },
    { value: "ດ່ານພາສີກອນນ້ຳກັ້ນ", label: "ດ່ານພາສີກອນນ້ຳກັ້ນ" },
    { value: "ດ່ານພາສີກອນນາແກ້", label: "ດ່ານພາສີກອນນາແກ້" },
  ];

  const filteredRecords = TAX_ASSESSMENT_RECORDS.filter((r) => {
    const name = isEn ? r.companyEn : r.company;
    return normalizeSearchText(name).includes(normalizeSearchText(searchTerm));
  });

  const filteredMonthlyData = useMemo(() => {
    if (dateRange === "month") return MONTHLY_COLLECTION.slice(-1);
    if (dateRange === "quarter") return MONTHLY_COLLECTION.slice(-3);
    return MONTHLY_COLLECTION;
  }, [dateRange]);

  const filteredTrendData = useMemo(() => {
    if (dateRange === "month") return TAX_TREND.slice(-1);
    if (dateRange === "quarter") return TAX_TREND.slice(-3);
    return TAX_TREND;
  }, [dateRange]);

  const totalCollected = useMemo(
    () => filteredMonthlyData.reduce((s, r) => s + r.collected, 0),
    [filteredMonthlyData],
  );
  const totalTarget = useMemo(
    () => filteredMonthlyData.reduce((s, r) => s + r.target, 0),
    [filteredMonthlyData],
  );

  const handleExportPrint = () => {
    setShowExportMenu(false);
    window.print();
  };
  const handleExportImage = () => {
    setShowExportMenu(false);
    import("html2canvas")
      .then((m) => {
        m.default(
          document.querySelector(
            "[data-testid='page-tax-overview']",
          ) as HTMLElement,
        ).then((canvas) => {
          const link = document.createElement("a");
          link.download = "tax-dashboard.png";
          link.href = canvas.toDataURL();
          link.click();
        });
      })
      .catch(() =>
        toast({
          variant: "destructive",
          description: "ກະລຸນາລອງໃໝ່: ຕ້ອງການ html2canvas",
        }),
      );
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-tax-overview"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-tax-overview"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Tax" : "ອາກອນ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Tax Overview" : "ພາບລວມອາກອນ"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white"
            data-testid="heading-tax-overview"
          >
            {isEn ? "Tax Overview" : "ພາບລວມອາກອນ"}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Date Range Quick Select */}
            <div className="flex items-center gap-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-xl p-1">
              {(
                [
                  ["month", "ເດືອນນີ້", "This Month"],
                  ["quarter", "ໄຕມາດນີ້", "This Quarter"],
                  ["year", "ປີນີ້", "This Year"],
                ] as const
              ).map(([v, lo, en]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setDateRange(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${dateRange === v ? "bg-[#4f46e5] text-white shadow-sm" : "text-[#64748b] hover:text-[#1e293b] dark:text-white hover:bg-[#f1f5f9] dark:hover:bg-[#334155]"}`}
                  data-testid={`btn-daterange-${v}`}
                >
                  {isEn ? en : lo}
                </button>
              ))}
            </div>
            {/* Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowExportMenu((p) => !p)}
                data-testid="button-export-tax"
                className="gap-1.5 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] rounded-xl"
              >
                <DownloadIcon className="w-4 h-4" />
                <span className="">{isEn ? "Export" : "ສົ່ງອອກ"}</span>
                <ChevronDownIcon className="w-3 h-3" />
              </Button>
              {showExportMenu && (
                <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 shadow-lg py-1">
                  <button
                    type="button"
                    onClick={handleExportPrint}
                    className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#334155] "
                  >
                    <FileTextIcon className="w-4 h-4 text-[#ef4444]" />{" "}
                    {isEn ? "Export PDF" : "ສົ່ງອອກ PDF"}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportImage}
                    className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#334155] "
                  >
                    <DownloadIcon className="w-4 h-4 text-[#4f46e5]" />{" "}
                    {isEn ? "Export Image" : "ສົ່ງອອກຮູບ"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div
          className="bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 "
          data-testid="filter-card"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end gap-3 sm:gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Search" : "ຄົ້ນຫາ"}
                </label>
                <div className="relative">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    type="text"
                    placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    data-testid="input-filter-search"
                  />
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Company" : "ບໍລິສັດ"}
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    data-testid="dropdown-button-company"
                  >
                    <span
                      className={`truncate ${filterCompany ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                    >
                      {filterCompany
                        ? companyOptions.find((o) => o.value === filterCompany)
                            ?.label
                        : isEn
                          ? "All"
                          : "ທັງໝົດ"}
                    </span>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                  </button>
                  {showCompanyDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCompanyDropdown(false)}
                      />
                      <div
                        className="absolute top-full left-0 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl z-40 max-h-[240px] overflow-y-auto"
                        data-testid="dropdown-panel-company"
                      >
                        {companyOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFilterCompany(opt.value);
                              setShowCompanyDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCompany === opt.value ? "bg-[#eef2ff] dark:bg-[#334155] text-[#4f46e5] font-medium" : "text-[#1e293b] dark:text-white"}`}
                            data-testid={`dropdown-option-company-${opt.value || "all"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Checkpoint" : "ດ່ານ"}
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setShowCheckpointDropdown(!showCheckpointDropdown)
                    }
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    data-testid="dropdown-button-checkpoint"
                  >
                    <span
                      className={`truncate ${filterCheckpoint ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                    >
                      {filterCheckpoint
                        ? checkpointOptions.find(
                            (o) => o.value === filterCheckpoint,
                          )?.label
                        : isEn
                          ? "All"
                          : "ທັງໝົດ"}
                    </span>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                  </button>
                  {showCheckpointDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCheckpointDropdown(false)}
                      />
                      <div
                        className="absolute top-full left-0 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl z-40 max-h-[240px] overflow-y-auto"
                        data-testid="dropdown-panel-checkpoint"
                      >
                        {checkpointOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFilterCheckpoint(opt.value);
                              setShowCheckpointDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCheckpoint === opt.value ? "bg-[#eef2ff] dark:bg-[#334155] text-[#4f46e5] font-medium" : "text-[#1e293b] dark:text-white"}`}
                            data-testid={`dropdown-option-checkpoint-${opt.value || "all"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Date Range" : "ຊ່ວງວັນທີ"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    data-testid="input-filter-date-from"
                  />
                  <span className="text-[#94a3b8]">-</span>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    data-testid="input-filter-date-to"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFilterActive(true)}
                className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-6 py-2.5 h-[42px] flex items-center gap-2 text-sm font-medium"
                data-testid="button-filter-search"
              >
                <SearchIcon className="w-4 h-4" />
                {isEn ? "Search" : "ຄົ້ນຫາ"}
              </button>

              {filterActive && (
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    setFilterSearch("");
                    setFilterCompany("");
                    setFilterCheckpoint("");
                    setFilterDateFrom("");
                    setFilterDateTo("");
                    setFilterActive(false);
                  }}
                  className="border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] rounded-xl px-4 py-2.5 h-[42px] flex items-center gap-2 text-sm"
                  data-testid="button-filter-clear"
                >
                  <XIcon className="w-4 h-4" />
                  {isEn ? "Clear" : "ລ້າງ"}
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = iconsMap[card.icon] || DollarSignIcon;
            const isPercent = "isPercent" in card && card.isPercent;
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {isPercent
                        ? `${card.value}%`
                        : card.value > 100000
                          ? fmtLAKShort(usdToLak(card.value, USD_TO_LAK))
                          : card.value.toLocaleString()}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${card.color}`}>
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
                  >
                    {card.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        {/* ═══ ANALYTICS ROW: Gauge + Revenue Trend Area + Recent Transactions ═══ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Gauge + Mineral Bar on left */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            {/* Target Gauge */}
            <Card
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] flex flex-col items-center"
              data-testid="card-gauge-target"
            >
              <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-2 self-start">
                {isEn ? "Tax Collection Target" : "ເປົ້າໝາຍການເກັບອາກອນ"}
              </h3>
              <SemiGauge
                value={totalCollected}
                max={totalTarget}
                label={`${fmtLAKShort(usdToLak(totalCollected, USD_TO_LAK))} / ${fmtLAKShort(usdToLak(totalTarget, USD_TO_LAK))}`}
                color={
                  totalCollected / totalTarget >= 0.9
                    ? "#16a34a"
                    : totalCollected / totalTarget >= 0.7
                      ? "#f59e0b"
                      : "#dc2626"
                }
              />
              <div className="grid grid-cols-2 gap-2 w-full mt-2">
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-lg p-2.5 text-center">
                  <p className="text-[10px] text-[#94a3b8] ">
                    {isEn ? "Collected" : "ເກັບໄດ້"}
                  </p>
                  <p className="text-xs font-bold text-[#16a34a] ">
                    {fmtLAKShort(usdToLak(totalCollected, USD_TO_LAK))}
                  </p>
                </div>
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-lg p-2.5 text-center">
                  <p className="text-[10px] text-[#94a3b8] ">
                    {isEn ? "Target" : "ເປົ້າໝາຍ"}
                  </p>
                  <p className="text-xs font-bold text-[#4f46e5] ">
                    {fmtLAKShort(usdToLak(totalTarget, USD_TO_LAK))}
                  </p>
                </div>
              </div>
            </Card>

            {/* Mineral Breakdown Horizontal Bar */}
            <Card
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] flex-1"
              data-testid="chart-mineral-breakdown"
            >
              <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3">
                {isEn ? "Top 5 Minerals by Tax" : "5 ອັນດັບແຮ່ທາດ (ອາກອນ)"}
              </h3>
              <div className="flex flex-col gap-2.5">
                {MINERAL_TAX_DATA.map((m, i) => {
                  const maxTax = MINERAL_TAX_DATA[0].tax;
                  const pct = (m.tax / maxTax) * 100;
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[#1e293b] dark:text-white ">
                          {isEn ? m.mineralEn : m.mineral}
                        </span>
                        <span className="text-xs text-[#64748b] tabular-nums">
                          {fmtLAKShort(usdToLak(m.tax, USD_TO_LAK))}
                        </span>
                      </div>
                      <div className="h-2 bg-[#f1f5f9] dark:bg-[#1e293b] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${pct}%`, backgroundColor: m.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Revenue Trend Area Chart (middle) */}
          <Card
            className="lg:col-span-5 p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-revenue-trend-area"
          >
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Revenue Trend (12 months)" : "ແນວໂນ້ມລາຍຮັບອາກອນ"}
              <span className="ml-2 text-xs font-normal text-[#94a3b8] ">
                {dateRange === "month"
                  ? isEn
                    ? "This Month"
                    : "ເດືອນນີ້"
                  : dateRange === "quarter"
                    ? isEn
                      ? "This Quarter"
                      : "ໄຕມາດນີ້"
                    : isEn
                      ? "This Year"
                      : "ປີນີ້"}
              </span>
            </h3>
            <ResponsiveContainer width="100%" height={340}>
              <AreaChart
                data={filteredTrendData}
                margin={{ top: 5, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.35} />
                    <stop
                      offset="100%"
                      stopColor="#4f46e5"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                  <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.25} />
                    <stop
                      offset="100%"
                      stopColor="#7c3aed"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                  <linearGradient id="gradVat" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.2} />
                    <stop
                      offset="100%"
                      stopColor="#06b6d4"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isEn ? "monthEn" : "month"}
                  tick={{ fontSize: 11 }}
                />
                <YAxis tickFormatter={fmtUSDShort} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => [
                    fmtUSDFull(v) +
                      ` ≈ ${fmtLAKShort(usdToLak(v, USD_TO_LAK))}`,
                  ]}
                />
                <Legend iconSize={10} />
                <Area
                  type="monotone"
                  dataKey="profitTax"
                  name={isEn ? "Profit Tax" : "ອາກອນກຳໄລ"}
                  stroke="#4f46e5"
                  fill="url(#gradProfit)"
                  strokeWidth={2}
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="incomeTax"
                  name={isEn ? "Income Tax" : "ອາກອນລາຍໄດ້"}
                  stroke="#7c3aed"
                  fill="url(#gradIncome)"
                  strokeWidth={2}
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="vat"
                  name={isEn ? "VAT" : "ອາກອນMVA"}
                  stroke="#06b6d4"
                  fill="url(#gradVat)"
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          {/* Recent Transactions Panel */}
          <Card
            className="lg:col-span-4 p-0 shadow-none bg-white dark:bg-[#1a1d2e] overflow-hidden"
            data-testid="panel-recent-transactions"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                {isEn ? "Recent Transactions" : "ລາຍການພາສີລ່າສຸດ"}
              </h3>
              <span className="text-[10px] bg-[#eef2ff] text-[#4f46e5] font-bold px-2 py-0.5 rounded-full">
                {RECENT_TRANSACTIONS.length}
              </span>
            </div>
            <div className="flex flex-col divide-y divide-[#f1f5f9] dark:divide-[#1e293b] overflow-y-auto max-h-[380px]">
              {RECENT_TRANSACTIONS.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-start gap-3 px-4 py-3 hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${tx.status === "paid" ? "bg-[#f0fdf4]" : tx.status === "partial" ? "bg-[#fef3c7]" : "bg-[#fef2f2]"}`}
                  >
                    <span className="text-base">
                      {tx.mineral === "ທອງຄຳ"
                        ? "🥇"
                        : tx.mineral === "ທອງແດງ"
                          ? "🟤"
                          : tx.mineral === "ຖ່ານຫີນ"
                            ? "🪨"
                            : tx.mineral === "ເຫຼັກ"
                              ? "⚙️"
                              : "🔮"}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#1e293b] dark:text-white truncate ">
                      {tx.company}
                    </p>
                    <p className="text-[10px] text-[#94a3b8] ">
                      {tx.taxType} · {tx.time}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold tabular-nums text-[#1e293b] dark:text-white">
                      {fmtLAKShort(usdToLak(tx.amount, USD_TO_LAK))}
                    </p>
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${tx.status === "paid" ? "bg-[#f0fdf4] text-[#16a34a]" : tx.status === "partial" ? "bg-[#fef3c7] text-[#d97706]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                    >
                      {tx.status === "paid"
                        ? isEn
                          ? "Paid"
                          : "ຊຳລະ"
                        : tx.status === "partial"
                          ? isEn
                            ? "Partial"
                            : "ບາງສ່ວນ"
                          : isEn
                            ? "Overdue"
                            : "ຄ້າງ"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-monthly-tax-collection"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Monthly Tax Collection vs Target"
                : "ການເກັບອາກອນລາຍເດືອນ ທຽບເປົ້າໝາຍ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={filteredMonthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isEn ? "monthEn" : "month"}
                  tick={{ fontSize: 12 }}
                />
                <YAxis tickFormatter={fmtUSDShort} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(v: number) => [
                    fmtUSDFull(v) +
                      ` (≈ ${fmtLAKShort(usdToLak(v, USD_TO_LAK))})`,
                  ]}
                />
                <Legend />
                <Bar
                  dataKey="target"
                  name={isEn ? "Target" : "ເປົ້າໝາຍ"}
                  fill="#e2e8f0"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="collected"
                  name={isEn ? "Collected" : "ເກັບໄດ້"}
                  fill="#4f46e5"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-tax-by-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Tax by Type" : "ອາກອນຕາມປະເພດ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={TAX_BY_TYPE}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  dataKey="value"
                  label={({ value }) => `${value}%`}
                >
                  {TAX_BY_TYPE.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Legend
                  formatter={(value) =>
                    isEn
                      ? TAX_BY_TYPE.find((t) => t.name === value)?.nameEn ||
                        value
                      : value
                  }
                />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-tax-trend"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Tax Revenue Trend by Type" : "ແນວໂນ້ມລາຍຮັບອາກອນຕາມປະເພດ"}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={filteredTrendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "monthEn" : "month"}
                tick={{ fontSize: 12 }}
              />
              <YAxis tickFormatter={fmtUSDShort} tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(v: number) => [
                  fmtUSDFull(v) +
                    ` (≈ ${fmtLAKShort(usdToLak(v, USD_TO_LAK))})`,
                ]}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="profitTax"
                name={isEn ? "Profit Tax" : "ອາກອນກຳໄລ"}
                stroke="#4f46e5"
                fill="#4f46e5"
                fillOpacity={0.15}
              />
              <Area
                type="monotone"
                dataKey="incomeTax"
                name={isEn ? "Income Tax" : "ອາກອນລາຍໄດ້"}
                stroke="#7c3aed"
                fill="#7c3aed"
                fillOpacity={0.15}
              />
              <Area
                type="monotone"
                dataKey="vat"
                name={isEn ? "VAT" : "ອາກອນມູນຄ່າເພີ່ມ"}
                stroke="#06b6d4"
                fill="#06b6d4"
                fillOpacity={0.15}
              />
              <Area
                type="monotone"
                dataKey="exportTax"
                name={isEn ? "Export Tax" : "ອາກອນສົ່ງອອກ"}
                stroke="#f59e0b"
                fill="#f59e0b"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-tax-assessments"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Tax Assessment Records" : "ບັນທຶກການປະເມີນອາກອນ"} (
              {filteredRecords.length})
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                type="text"
                placeholder={isEn ? "Search company..." : "ຊອກຫາ..."}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPg1(1);
                }}
                className="pl-9 pr-3 h-9 w-52 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-white dark:bg-[#1e293b] dark:border-[#334155] dark:text-white focus:outline-none"
                data-testid="input-search-tax-assessment"
              />
            </div>
            <div className="relative" ref={colSet1Ref}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet1((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">ຖັນ</span>
              </Button>
              {showColSet1 && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "taxType",
                      "assessed",
                      "paid",
                      "balance",
                      "dueDate",
                      "status",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis1((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {
                          {
                            taxType: "ປະເພດ",
                            assessed: "ປະເມີນ",
                            paid: "ຊຳລະ",
                            balance: "ຍອດຄ້າງ",
                            dueDate: "ກຳນົດ",
                            status: "ສະຖານະ",
                          }[key]
                        }
                      </span>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${colVis1[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                      >
                        {colVis1[key] && (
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
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis1.taxType && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Tax Type" : "ປະເພດ"}
                    </th>
                  )}
                  {colVis1.assessed && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Assessed" : "ປະເມີນ"}
                    </th>
                  )}
                  {colVis1.paid && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Paid" : "ຊຳລະ"}
                    </th>
                  )}
                  {colVis1.balance && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Balance" : "ຍອດຄ້າງ"}
                    </th>
                  )}
                  {colVis1.dueDate && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Due Date" : "ກຳນົດ"}
                    </th>
                  )}
                  {colVis1.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords
                  .slice((pg1 - 1) * TO_PAGE_SIZE, pg1 * TO_PAGE_SIZE)
                  .map((row, idx) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-tax-assessment-${row.id}`}
                    >
                      <td className="py-3 px-2 text-[#94a3b8] text-xs">
                        {(pg1 - 1) * TO_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        {isEn ? row.companyEn : row.company}
                      </td>
                      {colVis1.taxType && (
                        <td className="py-3 px-2 text-[#64748b] dark:text-[#94a3b8]">
                          {isEn ? row.taxTypeEn : row.taxType}
                        </td>
                      )}
                      {colVis1.assessed && (
                        <td className="py-3 px-2">
                          <TaxCurrencyCell
                            usd={row.assessed}
                            usdToLakRate={USD_TO_LAK}
                          />
                        </td>
                      )}
                      {colVis1.paid && (
                        <td className="py-3 px-2">
                          <TaxCurrencyCell
                            usd={row.paid}
                            usdToLakRate={USD_TO_LAK}
                            colorClass="text-[#16a34a]"
                          />
                        </td>
                      )}
                      {colVis1.balance && (
                        <td className="py-3 px-2">
                          {row.balance > 0 ? (
                            <TaxCurrencyCell
                              usd={row.balance}
                              usdToLakRate={USD_TO_LAK}
                              colorClass="text-[#dc2626]"
                            />
                          ) : (
                            <p className="text-right text-xs text-[#94a3b8]">
                              -
                            </p>
                          )}
                        </td>
                      )}
                      {colVis1.dueDate && (
                        <td className="py-3 px-2 text-center text-[#64748b] dark:text-[#94a3b8]">
                          {row.dueDate}
                        </td>
                      )}
                      {colVis1.status && (
                        <td className="py-3 px-2 text-center">
                          <Badge
                            variant={
                              row.status === "paid"
                                ? "default"
                                : row.status === "partial"
                                  ? "secondary"
                                  : "destructive"
                            }
                          >
                            {row.status === "paid"
                              ? isEn
                                ? "Paid"
                                : "ຊຳລະ"
                              : row.status === "partial"
                                ? isEn
                                  ? "Partial"
                                  : "ບາງສ່ວນ"
                                : isEn
                                  ? "Overdue"
                                  : "ຄ້າງ"}
                          </Badge>
                        </td>
                      )}
                      <td className="py-3 px-2">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                          >
                            <EyeIcon className="w-3 h-3" />
                            <span className="">ເບິ່ງ</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                          >
                            <PencilIcon className="w-3 h-3" />
                            <span className="">ແກ້ໄຂ</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                          >
                            <Trash2Icon className="w-3 h-3" />
                            <span className="">ລຶບ</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredRecords.length > 0 ? (pg1 - 1) * TO_PAGE_SIZE + 1 : 0}–${Math.min(pg1 * TO_PAGE_SIZE, filteredRecords.length)} ຈາກ ${formatNumber(filteredRecords.length)} ລາຍການ`}</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={pg1 === 1}
                onClick={() => setPg1((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from(
                {
                  length: Math.max(
                    1,
                    Math.ceil(filteredRecords.length / TO_PAGE_SIZE),
                  ),
                },
                (_, i) => i + 1,
              ).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === pg1 ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === pg1 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPg1(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={
                  pg1 ===
                  Math.max(1, Math.ceil(filteredRecords.length / TO_PAGE_SIZE))
                }
                onClick={() =>
                  setPg1((p) =>
                    Math.min(
                      Math.max(
                        1,
                        Math.ceil(filteredRecords.length / TO_PAGE_SIZE),
                      ),
                      p + 1,
                    ),
                  )
                }
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-top-taxpayers"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Top Taxpayers" : "ຜູ້ເສຍອາກອນສູງສຸດ"} (
              {TOP_TAXPAYERS.length})
            </h3>
            <div className="relative" ref={colSet2Ref}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet2((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">ຖັນ</span>
              </Button>
              {showColSet2 && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(["mineral", "taxType", "annualTax", "status"] as const).map(
                    (key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVis2((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              mineral: "ແຮ່ທາດ",
                              taxType: "ປະເພດ",
                              annualTax: "ອາກອນ",
                              status: "ສະຖານະ",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVis2[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVis2[key] && (
                            <span className="text-white text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-center py-3 px-2 font-normal text-xs w-16">
                    {isEn ? "Rank" : "ລຳດັບ"}
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis2.mineral && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Mineral" : "ແຮ່ທາດ"}
                    </th>
                  )}
                  {colVis2.taxType && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Tax Type" : "ປະເພດ"}
                    </th>
                  )}
                  {colVis2.annualTax && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Annual Tax" : "ອາກອນ"}
                    </th>
                  )}
                  {colVis2.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {TOP_TAXPAYERS.slice(
                  (pg2 - 1) * TO_PAGE_SIZE,
                  pg2 * TO_PAGE_SIZE,
                ).map((row) => (
                  <tr
                    key={row.rank}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-top-taxpayer-${row.rank}`}
                  >
                    <td className="py-3 px-2 text-center">
                      <span
                        className={`inline-flex items-center justify-center size-7 rounded-full text-xs font-bold ${row.rank <= 3 ? "bg-[#eef2ff] text-[#4f46e5]" : "bg-[#f1f5f9] text-[#64748b]"}`}
                      >
                        {row.rank}
                      </span>
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? row.companyEn : row.company}
                    </td>
                    {colVis2.mineral && (
                      <td className="py-3 px-2 text-[#64748b] dark:text-[#94a3b8]">
                        {isEn ? row.mineralEn : row.mineral}
                      </td>
                    )}
                    {colVis2.taxType && (
                      <td className="py-3 px-2 text-[#64748b] dark:text-[#94a3b8]">
                        {isEn ? row.taxTypeEn : row.taxType}
                      </td>
                    )}
                    {colVis2.annualTax && (
                      <td className="py-3 px-2">
                        <TaxCurrencyCell
                          usd={row.annualTax}
                          usdToLakRate={USD_TO_LAK}
                        />
                      </td>
                    )}
                    {colVis2.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          variant={
                            row.status === "excellent"
                              ? "default"
                              : row.status === "good"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {row.status === "excellent"
                            ? isEn
                              ? "Excellent"
                              : "ດີເລີດ"
                            : row.status === "good"
                              ? isEn
                                ? "Good"
                                : "ດີ"
                              : isEn
                                ? "Warning"
                                : "ເຕືອນ"}
                        </Badge>
                      </td>
                    )}
                    <td className="py-3 px-2">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                        >
                          <EyeIcon className="w-3 h-3" />
                          <span className="">ເບິ່ງ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">ແກ້ໄຂ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span className="">ລຶບ</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${TOP_TAXPAYERS.length > 0 ? (pg2 - 1) * TO_PAGE_SIZE + 1 : 0}–${Math.min(pg2 * TO_PAGE_SIZE, TOP_TAXPAYERS.length)} ຈາກ ${formatNumber(TOP_TAXPAYERS.length)} ລາຍການ`}</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={pg2 === 1}
                onClick={() => setPg2((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from(
                {
                  length: Math.max(
                    1,
                    Math.ceil(TOP_TAXPAYERS.length / TO_PAGE_SIZE),
                  ),
                },
                (_, i) => i + 1,
              ).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === pg2 ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === pg2 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPg2(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={
                  pg2 ===
                  Math.max(1, Math.ceil(TOP_TAXPAYERS.length / TO_PAGE_SIZE))
                }
                onClick={() =>
                  setPg2((p) =>
                    Math.min(
                      Math.max(
                        1,
                        Math.ceil(TOP_TAXPAYERS.length / TO_PAGE_SIZE),
                      ),
                      p + 1,
                    ),
                  )
                }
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
