import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  TreesIcon,
  FileTextIcon,
  PercentIcon,
  ClipboardCheckIcon,
  AlertTriangleIcon,
  BuildingIcon,
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  ChevronDownIcon,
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

const KPI_CARDS = [
  {
    id: "total-fees",
    labelLo: "ຄ່າທຳນຽມລວມ",
    labelEn: "Total Fees",
    value: 24500000,
    change: "+7.8%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "concession-fees",
    labelLo: "ຄ່າສຳປະທານ",
    labelEn: "Concession Fees",
    value: 12800000,
    change: "+5.2%",
    up: true,
    icon: FileTextIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "environmental-fees",
    labelLo: "ຄ່າທຳນຽມສິ່ງແວດລ້ອມ",
    labelEn: "Environmental Fees",
    value: 8500000,
    change: "+6.2%",
    up: true,
    icon: TreesIcon,
    color: "bg-[#ecfdf5]",
    iconColor: "text-[#059669]",
  },
  {
    id: "service-fees",
    labelLo: "ຄ່າບໍລິການ/ໃບອະນຸຍາດ",
    labelEn: "Service/License Fees",
    value: 3200000,
    change: "+3.1%",
    up: true,
    icon: ClipboardCheckIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "fee-collection-rate",
    labelLo: "ອັດຕາການເກັບຄ່າທຳນຽມ",
    labelEn: "Fee Collection Rate",
    value: "87.4%",
    change: "+2.1%",
    up: true,
    icon: PercentIcon,
    color: "bg-[#f0f9ff]",
    iconColor: "text-[#0284c7]",
  },
  {
    id: "active-assessments",
    labelLo: "ການປະເມີນທີ່ໃຊ້ງານ",
    labelEn: "Active Assessments",
    value: 342,
    change: "+12",
    up: true,
    icon: ClipboardCheckIcon,
    color: "bg-[#faf5ff]",
    iconColor: "text-[#7c3aed]",
  },
  {
    id: "overdue-fees",
    labelLo: "ຄ່າທຳນຽມຄ້າງ",
    labelEn: "Overdue Fees",
    value: 2100000,
    change: "-8.5%",
    up: false,
    icon: AlertTriangleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
  {
    id: "companies-assessed",
    labelLo: "ບໍລິສັດທີ່ປະເມີນ",
    labelEn: "Companies Assessed",
    value: 189,
    change: "+15",
    up: true,
    icon: BuildingIcon,
    color: "bg-[#fff7ed]",
    iconColor: "text-[#ea580c]",
  },
];

const MONTHLY_FEE_DATA = [
  { month: "Jan", concession: 980000, environmental: 650000, service: 240000 },
  { month: "Feb", concession: 1050000, environmental: 700000, service: 260000 },
  { month: "Mar", concession: 1120000, environmental: 720000, service: 280000 },
  { month: "Apr", concession: 1080000, environmental: 680000, service: 250000 },
  { month: "May", concession: 1150000, environmental: 750000, service: 290000 },
  { month: "Jun", concession: 1100000, environmental: 710000, service: 270000 },
  { month: "Jul", concession: 1200000, environmental: 780000, service: 300000 },
  { month: "Aug", concession: 1080000, environmental: 690000, service: 260000 },
  { month: "Sep", concession: 1050000, environmental: 720000, service: 280000 },
  { month: "Oct", concession: 1100000, environmental: 740000, service: 270000 },
  { month: "Nov", concession: 1000000, environmental: 680000, service: 250000 },
  { month: "Dec", concession: 890000, environmental: 580000, service: 250000 },
];

const FEE_BY_TYPE = [
  { name: "Concession", nameLo: "ສຳປະທານ", value: 12800000, color: "#4f46e5" },
  {
    name: "Environmental",
    nameLo: "ສິ່ງແວດລ້ອມ",
    value: 8500000,
    color: "#16a34a",
  },
  {
    name: "Service/License",
    nameLo: "ບໍລິການ/ໃບອະນຸຍາດ",
    value: 3200000,
    color: "#d97706",
  },
];

const QUARTERLY_TREND = [
  { quarter: "Q1 2023", total: 5200000 },
  { quarter: "Q2 2023", total: 5600000 },
  { quarter: "Q3 2023", total: 5400000 },
  { quarter: "Q4 2023", total: 5800000 },
  { quarter: "Q1 2024", total: 5900000 },
  { quarter: "Q2 2024", total: 6200000 },
  { quarter: "Q3 2024", total: 6100000 },
  { quarter: "Q4 2024", total: 6300000 },
];

const FEE_ASSESSMENT_RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    feeType: "Concession",
    feeTypeLo: "ສຳປະທານ",
    assessed: 1200000,
    paid: 1200000,
    balance: 0,
    dueDate: "2024-03-15",
    status: "paid",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    feeType: "Environmental",
    feeTypeLo: "ສິ່ງແວດລ້ອມ",
    assessed: 850000,
    paid: 850000,
    balance: 0,
    dueDate: "2024-03-20",
    status: "paid",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    feeType: "Concession",
    feeTypeLo: "ສຳປະທານ",
    assessed: 950000,
    paid: 600000,
    balance: 350000,
    dueDate: "2024-04-01",
    status: "partial",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    feeType: "Service",
    feeTypeLo: "ບໍລິການ",
    assessed: 420000,
    paid: 420000,
    balance: 0,
    dueDate: "2024-03-25",
    status: "paid",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    feeType: "Environmental",
    feeTypeLo: "ສິ່ງແວດລ້ອມ",
    assessed: 680000,
    paid: 0,
    balance: 680000,
    dueDate: "2024-02-28",
    status: "overdue",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    feeType: "Concession",
    feeTypeLo: "ສຳປະທານ",
    assessed: 780000,
    paid: 780000,
    balance: 0,
    dueDate: "2024-04-10",
    status: "paid",
  },
  {
    id: 7,
    company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ",
    feeType: "Service",
    feeTypeLo: "ບໍລິການ",
    assessed: 350000,
    paid: 200000,
    balance: 150000,
    dueDate: "2024-03-30",
    status: "partial",
  },
  {
    id: 8,
    company: "ບໍລິສັດ ບົວລະພາ ໂກນ",
    feeType: "Environmental",
    feeTypeLo: "ສິ່ງແວດລ້ອມ",
    assessed: 520000,
    paid: 0,
    balance: 520000,
    dueDate: "2024-02-15",
    status: "overdue",
  },
];

const COMPANY_FEE_SUMMARY = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    concession: 1200000,
    environmental: 850000,
    service: 320000,
    total: 2370000,
    status: "current",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    concession: 980000,
    environmental: 720000,
    service: 280000,
    total: 1980000,
    status: "current",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    concession: 950000,
    environmental: 580000,
    service: 250000,
    total: 1780000,
    status: "partial",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    concession: 860000,
    environmental: 450000,
    service: 420000,
    total: 1730000,
    status: "current",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    concession: 780000,
    environmental: 680000,
    service: 180000,
    total: 1640000,
    status: "overdue",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    concession: 720000,
    environmental: 520000,
    service: 210000,
    total: 1450000,
    status: "current",
  },
];

const formatCurrency = (val: number) => `$${(val / 1000000).toFixed(1)}M`;
const formatCurrencyFull = (val: number | string) => {
  const n = Number(String(val).replace(/,/g, ""));
  return Number.isFinite(n) ? `$${n.toLocaleString()}` : "—";
};

export function FeesOverviewPage() {
  const { data: feesResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/gov-revenue/fees-overview"],
  });

  const MONTHLY_FEE_DATA_DB: typeof MONTHLY_FEE_DATA =
    feesResponse?.data?.MONTHLY_FEE_DATA || MONTHLY_FEE_DATA;
  const FEE_BY_TYPE_DB: typeof FEE_BY_TYPE = feesResponse?.data?.FEE_BY_TYPE || FEE_BY_TYPE;
  const QUARTERLY_TREND_DB: typeof QUARTERLY_TREND =
    feesResponse?.data?.QUARTERLY_TREND || QUARTERLY_TREND;
  const FEE_ASSESSMENT_RECORDS_DB: typeof FEE_ASSESSMENT_RECORDS =
    feesResponse?.data?.FEE_ASSESSMENT_RECORDS || FEE_ASSESSMENT_RECORDS;
  const COMPANY_FEE_SUMMARY_DB: typeof COMPANY_FEE_SUMMARY =
    feesResponse?.data?.COMPANY_FEE_SUMMARY || COMPANY_FEE_SUMMARY;

  const { language } = useLanguage();
  const isEn = language === "en";
  const [assessmentPage, setAssessmentPage] = useState(1);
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

  const companyOptions = [
    { value: "", label: "ທັງໝົດ" },
    { value: "ບໍລິສັດ ລາວ ໂກລ ໄມນິງ", label: "ບໍລິສັດ ລາວ ໂກລ ໄມນິງ" },
    { value: "ບໍລິສັດ ພູເບ້ຍ ໄມນິງ", label: "ບໍລິສັດ ພູເບ້ຍ ໄມນິງ" },
    { value: "ບໍລິສັດ LXML ໄມນິງ", label: "ບໍລິສັດ LXML ໄມນິງ" },
    { value: "ບໍລິສັດ ເຊໂປນ ໂກລ", label: "ບໍລິສັດ ເຊໂປນ ໂກລ" },
    { value: "ບໍລິສັດ ລາວ ຄອບເປີ ຣີຊອສ", label: "ບໍລິສັດ ລາວ ຄອບເປີ ຣີຊອສ" },
    { value: "ບໍລິສັດ ຫົງສາ ລິກໄນ", label: "ບໍລິສັດ ຫົງສາ ລິກໄນ" },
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

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-fees-overview"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-fees-overview"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Government Revenue" : "ລາຍຮັບລັດ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Fees Overview" : "ພາບລວມຄ່າທຳນຽມ"}
          </span>
        </div>

        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="heading-fees-overview"
        >
          {isEn ? "Fees Overview" : "ພາບລວມຄ່າທຳນຽມ"}
        </h1>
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
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    placeholder={isEn ? "Search fees..." : "ຄົ້ນຫາຄ່າທຳນຽມ..."}
                    className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#202020] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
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
                    onClick={() => {
                      setShowCompanyDropdown(!showCompanyDropdown);
                      setShowCheckpointDropdown(false);
                    }}
                    className="w-full flex items-center gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="button-filter-company"
                  >
                    <SearchIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                    <span
                      className={`truncate flex-1 ${filterCompany ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                    >
                      {filterCompany
                        ? companyOptions.find((o) => o.value === filterCompany)
                            ?.label
                        : isEn
                          ? "All"
                          : "ທັງໝົດ"}
                    </span>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                  </button>
                  {showCompanyDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCompanyDropdown(false)}
                      />
                      <div
                        className="absolute z-40 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-[240px] overflow-y-auto"
                        data-testid="dropdown-company-options"
                      >
                        {companyOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFilterCompany(opt.value);
                              setShowCompanyDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCompany === opt.value ? "bg-[#eef2ff] dark:bg-[#334155] text-[#4f46e5] font-medium" : "text-[#202020] dark:text-white"}`}
                            data-testid={`option-company-${opt.value || "all"}`}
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
                    onClick={() => {
                      setShowCheckpointDropdown(!showCheckpointDropdown);
                      setShowCompanyDropdown(false);
                    }}
                    className="w-full flex items-center gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="button-filter-checkpoint"
                  >
                    <SearchIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                    <span
                      className={`truncate flex-1 ${filterCheckpoint ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                    >
                      {filterCheckpoint
                        ? checkpointOptions.find(
                            (o) => o.value === filterCheckpoint,
                          )?.label
                        : isEn
                          ? "All"
                          : "ທັງໝົດ"}
                    </span>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                  </button>
                  {showCheckpointDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCheckpointDropdown(false)}
                      />
                      <div
                        className="absolute z-40 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-[240px] overflow-y-auto"
                        data-testid="dropdown-checkpoint-options"
                      >
                        {checkpointOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFilterCheckpoint(opt.value);
                              setShowCheckpointDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCheckpoint === opt.value ? "bg-[#eef2ff] dark:bg-[#334155] text-[#4f46e5] font-medium" : "text-[#202020] dark:text-white"}`}
                            data-testid={`option-checkpoint-${opt.value || "all"}`}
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
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-date-from"
                  />
                  <span className="text-[#94a3b8]">-</span>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-date-to"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFilterActive(true)}
                className="flex items-center gap-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-6 py-2.5 h-[42px] text-sm font-medium"
                data-testid="button-filter-search"
              >
                <SearchIcon className="w-4 h-4" />
                {isEn ? "Search" : "ຄົ້ນຫາ"}
              </button>

              {filterActive && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilterSearch("");
                    setFilterCompany("");
                    setFilterCheckpoint("");
                    setFilterDateFrom("");
                    setFilterDateTo("");
                    setFilterActive(false);
                  }}
                  className="border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] rounded-xl px-4 py-2.5 h-[42px]"
                  data-testid="button-filter-clear"
                >
                  <XIcon className="w-4 h-4 mr-1" />
                  {isEn ? "Clear" : "ລ້າງ"}
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm text-[#64748b]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {typeof card.value === "number" && card.value > 1000
                        ? formatCurrencyFull(card.value)
                        : card.value}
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-monthly-fee-collection"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Monthly Fee Collection" : "ການເກັບຄ່າທຳນຽມລາຍເດືອນ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={MONTHLY_FEE_DATA_DB}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => formatCurrencyFull(v)} />
                <Legend />
                <Bar
                  dataKey="concession"
                  name={isEn ? "Concession" : "ສຳປະທານ"}
                  stackId="a"
                  fill="#4f46e5"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="environmental"
                  name={isEn ? "Environmental" : "ສິ່ງແວດລ້ອມ"}
                  stackId="a"
                  fill="#16a34a"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="service"
                  name={isEn ? "Service" : "ບໍລິການ"}
                  stackId="a"
                  fill="#d97706"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-fee-by-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Fee by Type" : "ຄ່າທຳນຽມຕາມປະເພດ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={FEE_BY_TYPE_DB}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey={isEn ? "name" : "nameLo"}
                  label={({
                    name,
                    nameLo,
                    percent,
                  }: {
                    name: string;
                    nameLo: string;
                    percent: number;
                  }) =>
                    `${isEn ? name : nameLo} ${(percent * 100).toFixed(0)}%`
                  }
                >
                  {FEE_BY_TYPE_DB.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatCurrencyFull(v)} />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-quarterly-fee-trend"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Quarterly Fee Trend" : "ແນວໂນ້ມຄ່າທຳນຽມລາຍໄຕມາດ"}
          </h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={QUARTERLY_TREND_DB}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => formatCurrencyFull(v)} />
              <Area
                type="monotone"
                dataKey="total"
                name={isEn ? "Total Fees" : "ຄ່າທຳນຽມລວມ"}
                stroke="#4f46e5"
                fill="#4f46e5"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-fee-assessment-records"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Fee Assessment Records" : "ບັນທຶກການປະເມີນຄ່າທຳນຽມ"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">#</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Fee Type" : "ປະເພດຄ່າທຳນຽມ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Assessed" : "ປະເມີນ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Paid" : "ຊຳລະ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Balance" : "ຍອດຄ້າງ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Due Date" : "ວັນກຳນົດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສະຖານະ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {FEE_ASSESSMENT_RECORDS_DB.slice((pg1 - 1) * 10, pg1 * 10).map(
                  (row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9]"
                      data-testid={`row-fee-assessment-${row.id}`}
                    >
                      <td className="py-3 px-2 text-[#64748b]">{row.id}</td>
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        {row.company}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <Badge variant="outline">
                          {isEn ? row.feeType : row.feeTypeLo}
                        </Badge>
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {formatCurrencyFull(row.assessed)}
                      </td>
                      <td className="py-3 px-2 text-right text-[#16a34a]">
                        {formatCurrencyFull(row.paid)}
                      </td>
                      <td className="py-3 px-2 text-right text-[#dc2626]">
                        {row.balance > 0
                          ? formatCurrencyFull(row.balance)
                          : "-"}
                      </td>
                      <td className="py-3 px-2 text-center text-[#64748b]">
                        {row.dueDate}
                      </td>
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
                              : "ຊຳລະແລ້ວ"
                            : row.status === "partial"
                              ? isEn
                                ? "Partial"
                                : "ບາງສ່ວນ"
                              : isEn
                                ? "Overdue"
                                : "ເກີນກຳນົດ"}
                        </Badge>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-company-fee-summary"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Company Fee Summary" : "ສະຫຼຸບຄ່າທຳນຽມບໍລິສັດ"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">#</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Concession Fee" : "ຄ່າສຳປະທານ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Environmental Fee" : "ຄ່າສິ່ງແວດລ້ອມ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Service Fee" : "ຄ່າບໍລິການ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Total" : "ລວມ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສະຖານະ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPANY_FEE_SUMMARY.slice((pg2 - 1) * 10, pg2 * 10).map(
                  (row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9]"
                      data-testid={`row-company-fee-${row.id}`}
                    >
                      <td className="py-3 px-2 text-[#64748b]">{row.id}</td>
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        {row.company}
                      </td>
                      <td className="py-3 px-2 text-right text-[#1e293b] dark:text-white">
                        {formatCurrencyFull(row.concession)}
                      </td>
                      <td className="py-3 px-2 text-right text-[#1e293b] dark:text-white">
                        {formatCurrencyFull(row.environmental)}
                      </td>
                      <td className="py-3 px-2 text-right text-[#1e293b] dark:text-white">
                        {formatCurrencyFull(row.service)}
                      </td>
                      <td className="py-3 px-2 text-right font-bold text-[#1e293b] dark:text-white">
                        {formatCurrencyFull(row.total)}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <Badge
                          variant={
                            row.status === "current"
                              ? "default"
                              : row.status === "partial"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {row.status === "current"
                            ? isEn
                              ? "Current"
                              : "ປັດຈຸບັນ"
                            : row.status === "partial"
                              ? isEn
                                ? "Partial"
                                : "ບາງສ່ວນ"
                              : isEn
                                ? "Overdue"
                                : "ເກີນກຳນົດ"}
                        </Badge>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
