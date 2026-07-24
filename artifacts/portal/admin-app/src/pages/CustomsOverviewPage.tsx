import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@admin/components/ui/card";
import { Badge } from "@admin/components/ui/badge";
import { Button } from "@admin/components/ui/button";
import { Progress } from "@admin/components/ui/progress";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ShipIcon,
  PackageIcon,
  FileTextIcon,
  MapPinIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  SearchIcon,
  ArrowUpRightIcon,
  ArrowDownLeftIcon,
  XIcon,
  ChevronDownIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { normalizeSearchText } from "@admin/lib/searchText";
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
  Legend,
  AreaChart,
  Area,
} from "recharts";

const KPI_CARDS = [
  {
    id: "total-customs",
    labelLo: "ລາຍຮັບພາສີລວມ",
    labelEn: "Total Customs Revenue",
    value: 18600000,
    change: "+9.2%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
    format: "dollar",
  },
  {
    id: "export-duty",
    labelLo: "ພາສີສົ່ງອອກ",
    labelEn: "Export Duty",
    value: 12400000,
    change: "+11.5%",
    up: true,
    icon: ArrowUpRightIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
    format: "dollar",
  },
  {
    id: "import-duty",
    labelLo: "ພາສີນຳເຂົ້າ",
    labelEn: "Import Duty",
    value: 6200000,
    change: "+4.8%",
    up: true,
    icon: ArrowDownLeftIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    format: "dollar",
  },
  {
    id: "declarations",
    labelLo: "ໃບແຈ້ງພາສີ",
    labelEn: "Customs Declarations",
    value: 1284,
    change: "+156",
    up: true,
    icon: FileTextIcon,
    color: "bg-[#f0f9ff]",
    iconColor: "text-[#0284c7]",
    format: "number",
  },
  {
    id: "border-posts",
    labelLo: "ດ່ານຊາຍແດນ",
    labelEn: "Active Border Posts",
    value: 12,
    change: "+2",
    up: true,
    icon: MapPinIcon,
    color: "bg-[#faf5ff]",
    iconColor: "text-[#9333ea]",
    format: "number",
  },
  {
    id: "compliance-rate",
    labelLo: "ອັດຕາປະຕິບັດ",
    labelEn: "Compliance Rate",
    value: 94.3,
    change: "+1.8%",
    up: true,
    icon: ShieldCheckIcon,
    color: "bg-[#ecfdf5]",
    iconColor: "text-[#059669]",
    format: "percent",
  },
  {
    id: "overdue-duties",
    labelLo: "ພາສີຄ້າງຊຳລະ",
    labelEn: "Overdue Duties",
    value: 2100000,
    change: "-12.4%",
    up: false,
    icon: AlertTriangleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
    format: "dollar",
  },
  {
    id: "yoy-growth",
    labelLo: "ເຕີບໂຕປີຕໍ່ປີ",
    labelEn: "YoY Growth",
    value: 13.7,
    change: "+3.2%",
    up: true,
    icon: TrendingUpIcon,
    color: "bg-[#fff7ed]",
    iconColor: "text-[#ea580c]",
    format: "percent",
  },
];

const MONTHLY_CUSTOMS = [
  { month: "ມ.ກ.", monthEn: "Jan", export: 950000, import: 480000 },
  { month: "ກ.ພ.", monthEn: "Feb", export: 1020000, import: 510000 },
  { month: "ມີ.ນ.", monthEn: "Mar", export: 880000, import: 460000 },
  { month: "ເມ.ສ.", monthEn: "Apr", export: 1150000, import: 580000 },
  { month: "ພ.ພ.", monthEn: "May", export: 1080000, import: 540000 },
  { month: "ມິ.ຖ.", monthEn: "Jun", export: 1220000, import: 620000 },
  { month: "ກ.ລ.", monthEn: "Jul", export: 980000, import: 500000 },
  { month: "ສ.ຫ.", monthEn: "Aug", export: 1100000, import: 560000 },
  { month: "ກ.ຍ.", monthEn: "Sep", export: 1180000, import: 590000 },
  { month: "ຕ.ລ.", monthEn: "Oct", export: 1050000, import: 520000 },
  { month: "ພ.ຈ.", monthEn: "Nov", export: 1200000, import: 600000 },
  { month: "ທ.ວ.", monthEn: "Dec", export: 1060000, import: 530000 },
];

const DUTY_BY_MINERAL = [
  { name: "ຄຳ", nameEn: "Gold", value: 32, color: "#4f46e5" },
  { name: "ທອງແດງ", nameEn: "Copper", value: 24, color: "#7c3aed" },
  { name: "ດີບຸກ", nameEn: "Tin", value: 16, color: "#06b6d4" },
  { name: "ຫີນປູນ", nameEn: "Limestone", value: 12, color: "#f59e0b" },
  { name: "ເຫຼັກ", nameEn: "Iron Ore", value: 10, color: "#10b981" },
  { name: "ອື່ນໆ", nameEn: "Others", value: 6, color: "#94a3b8" },
];

const EXPORT_IMPORT_TREND = [
  { month: "ມ.ກ.", monthEn: "Jan", exportDuty: 950000, importDuty: 480000 },
  { month: "ກ.ພ.", monthEn: "Feb", exportDuty: 1020000, importDuty: 510000 },
  { month: "ມີ.ນ.", monthEn: "Mar", exportDuty: 880000, importDuty: 460000 },
  { month: "ເມ.ສ.", monthEn: "Apr", exportDuty: 1150000, importDuty: 580000 },
  { month: "ພ.ພ.", monthEn: "May", exportDuty: 1080000, importDuty: 540000 },
  { month: "ມິ.ຖ.", monthEn: "Jun", exportDuty: 1220000, importDuty: 620000 },
  { month: "ກ.ລ.", monthEn: "Jul", exportDuty: 980000, importDuty: 500000 },
  { month: "ສ.ຫ.", monthEn: "Aug", exportDuty: 1100000, importDuty: 560000 },
  { month: "ກ.ຍ.", monthEn: "Sep", exportDuty: 1180000, importDuty: 590000 },
  { month: "ຕ.ລ.", monthEn: "Oct", exportDuty: 1050000, importDuty: 520000 },
  { month: "ພ.ຈ.", monthEn: "Nov", exportDuty: 1200000, importDuty: 600000 },
  { month: "ທ.ວ.", monthEn: "Dec", exportDuty: 1060000, importDuty: 530000 },
];

type CustomsStatus =
  | "cleared"
  | "pending_approval"
  | "pending_payment"
  | "pending_inspection"
  | "pending_release"
  | "overdue";

const CUSTOMS_DECLARATIONS = [
  {
    id: 1,
    companyLo: "ພູເບ້ຍ ມາຍນິງ",
    companyEn: "Phu Bia Mining",
    mineralLo: "ຄຳ",
    mineralEn: "Gold",
    exportValue: 8500000,
    dutyRate: 5.0,
    dutyAmount: 425000,
    borderPostLo: "ດ່ານລາວບາວ",
    borderPostEn: "Lao Bao",
    date: "2025-01-15",
    status: "cleared" as CustomsStatus,
  },
  {
    id: 2,
    companyLo: "LXML ເຊໂປນ",
    companyEn: "LXML Sepon",
    mineralLo: "ທອງແດງ",
    mineralEn: "Copper",
    exportValue: 6200000,
    dutyRate: 4.5,
    dutyAmount: 279000,
    borderPostLo: "ດ່ານເດນສະຫວັນ",
    borderPostEn: "Densavanh",
    date: "2025-01-18",
    status: "cleared" as CustomsStatus,
  },
  {
    id: 3,
    companyLo: "ລາວ ຊີມັງ",
    companyEn: "Lao Cement",
    mineralLo: "ຫີນປູນ",
    mineralEn: "Limestone",
    exportValue: 3800000,
    dutyRate: 3.0,
    dutyAmount: 114000,
    borderPostLo: "ດ່ານທ່າແຂກ",
    borderPostEn: "Thakhek",
    date: "2025-01-22",
    status: "pending_approval" as CustomsStatus,
  },
  {
    id: 4,
    companyLo: "ເກົາລິນ ມາຍນິງ",
    companyEn: "Kaolin Mining",
    mineralLo: "ດີບຸກ",
    mineralEn: "Tin",
    exportValue: 4100000,
    dutyRate: 4.0,
    dutyAmount: 164000,
    borderPostLo: "ດ່ານນາເພົ້າ",
    borderPostEn: "Na Phao",
    date: "2025-02-03",
    status: "cleared" as CustomsStatus,
  },
  {
    id: 5,
    companyLo: "ລາວ ອາລູມິນຽມ",
    companyEn: "Lao Aluminium",
    mineralLo: "ບົກໄຊ",
    mineralEn: "Bauxite",
    exportValue: 5600000,
    dutyRate: 4.5,
    dutyAmount: 252000,
    borderPostLo: "ດ່ານວັງເຕົາ",
    borderPostEn: "Vangtao",
    date: "2025-02-10",
    status: "overdue" as CustomsStatus,
  },
  {
    id: 6,
    companyLo: "ໂກສຕາ",
    companyEn: "Gold Star",
    mineralLo: "ຄຳ",
    mineralEn: "Gold",
    exportValue: 7200000,
    dutyRate: 5.0,
    dutyAmount: 360000,
    borderPostLo: "ດ່ານລາວບາວ",
    borderPostEn: "Lao Bao",
    date: "2025-02-14",
    status: "cleared" as CustomsStatus,
  },
  {
    id: 7,
    companyLo: "ທອງ ມາຍນິງ",
    companyEn: "Thong Mining Co.",
    mineralLo: "ເຫຼັກ",
    mineralEn: "Iron Ore",
    exportValue: 2900000,
    dutyRate: 3.5,
    dutyAmount: 101500,
    borderPostLo: "ດ່ານເດນສະຫວັນ",
    borderPostEn: "Densavanh",
    date: "2025-02-20",
    status: "pending_payment" as CustomsStatus,
  },
  {
    id: 8,
    companyLo: "ຊັບພະຍາກອນ ລາວ",
    companyEn: "Lao Resources",
    mineralLo: "ທອງແດງ",
    mineralEn: "Copper",
    exportValue: 3400000,
    dutyRate: 4.5,
    dutyAmount: 153000,
    borderPostLo: "ດ່ານນາເພົ້າ",
    borderPostEn: "Na Phao",
    date: "2025-03-01",
    status: "cleared" as CustomsStatus,
  },
];

const BORDER_POSTS = [
  {
    id: 1,
    nameLo: "ດ່ານລາວບາວ",
    nameEn: "Lao Bao",
    totalDeclarations: 342,
    totalDuty: 5800000,
    complianceRate: 96.5,
  },
  {
    id: 2,
    nameLo: "ດ່ານເດນສະຫວັນ",
    nameEn: "Densavanh",
    totalDeclarations: 278,
    totalDuty: 4200000,
    complianceRate: 94.1,
  },
  {
    id: 3,
    nameLo: "ດ່ານທ່າແຂກ",
    nameEn: "Thakhek",
    totalDeclarations: 196,
    totalDuty: 2900000,
    complianceRate: 92.8,
  },
  {
    id: 4,
    nameLo: "ດ່ານນາເພົ້າ",
    nameEn: "Na Phao",
    totalDeclarations: 164,
    totalDuty: 2400000,
    complianceRate: 95.3,
  },
  {
    id: 5,
    nameLo: "ດ່ານວັງເຕົາ",
    nameEn: "Vangtao",
    totalDeclarations: 148,
    totalDuty: 1800000,
    complianceRate: 91.6,
  },
  {
    id: 6,
    nameLo: "ດ່ານບໍ່ເຕັນ",
    nameEn: "Boten",
    totalDeclarations: 156,
    totalDuty: 1500000,
    complianceRate: 93.2,
  },
];

const formatCurrency = (val: number) => `$${(val / 1000000).toFixed(1)}M`;
const formatDollar = (val: number | string) => {
  const x = Number(String(val).replace(/,/g, ""));
  return `$${Number.isFinite(x) ? x.toLocaleString() : "0"}`;
};

export function CustomsOverviewPage() {
  const { data: customsResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/customs/dashboard"],
  });

  const MONTHLY_CUSTOMS_DB: typeof MONTHLY_CUSTOMS =
    customsResponse?.data?.MONTHLY_CUSTOMS || MONTHLY_CUSTOMS;
  const DUTY_BY_MINERAL_DB: typeof DUTY_BY_MINERAL =
    customsResponse?.data?.DUTY_BY_MINERAL || DUTY_BY_MINERAL;
  const EXPORT_IMPORT_TREND_DB: typeof EXPORT_IMPORT_TREND =
    customsResponse?.data?.EXPORT_IMPORT_TREND || EXPORT_IMPORT_TREND;
  const CUSTOMS_DECLARATIONS_DB: typeof CUSTOMS_DECLARATIONS =
    customsResponse?.data?.CUSTOMS_DECLARATIONS || CUSTOMS_DECLARATIONS;
  const BORDER_POSTS_DB: typeof BORDER_POSTS = customsResponse?.data?.BORDER_POSTS || BORDER_POSTS;

  const { language } = useLanguage();
  const isEn = language === "en";
  const [declarationSearch, setDeclarationSearch] = useState("");
  const [borderPostSearch, setBorderPostSearch] = useState("");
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

  const filteredDeclarations = CUSTOMS_DECLARATIONS_DB.filter(
    (d) =>
      declarationSearch === "" ||
      normalizeSearchText(isEn ? d.companyEn : d.companyLo).includes(
        normalizeSearchText(declarationSearch),
      ),
  );

  const filteredBorderPosts = BORDER_POSTS_DB.filter(
    (b) =>
      borderPostSearch === "" ||
      normalizeSearchText(isEn ? b.nameEn : b.nameLo).includes(
        normalizeSearchText(borderPostSearch),
      ),
  );

  const maxBorderDuty = BORDER_POSTS_DB[0]?.totalDuty || 1;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-customs-overview"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-customs-overview"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Customs" : "ພາສີ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Customs Overview" : "ພາບລວມພາສີ"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white"
            data-testid="heading-customs-overview"
          >
            {isEn ? "Customs Overview Dashboard" : "ແດຊບອດພາບລວມພາສີ"}
          </h1>
          <Button variant="outline" data-testid="button-export-customs">
            {isEn ? "Export Report" : "ສົ່ງອອກລາຍງານ"}
          </Button>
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
                    className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8]"
                    placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    data-testid="input-filter-search"
                  />
                </div>
              </div>

              <div className="sm:w-[220px] relative">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Company" : "ບໍລິສັດ"}
                </label>
                <button
                  type="button"
                  className="w-full flex items-center gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-left"
                  onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
                  data-testid="button-filter-company"
                >
                  <SearchIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                  <span
                    className={`flex-1 truncate ${filterCompany ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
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
                    <div className="absolute top-full left-0 right-0 mt-1 z-40 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-[240px] overflow-y-auto">
                      {companyOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] text-[#1e293b] dark:text-white"
                          onClick={() => {
                            setFilterCompany(opt.value);
                            setShowCompanyDropdown(false);
                          }}
                          data-testid={`option-company-${opt.value || "all"}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="sm:w-[220px] relative">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Checkpoint" : "ດ່ານ"}
                </label>
                <button
                  type="button"
                  className="w-full flex items-center gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-left"
                  onClick={() =>
                    setShowCheckpointDropdown(!showCheckpointDropdown)
                  }
                  data-testid="button-filter-checkpoint"
                >
                  <SearchIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                  <span
                    className={`flex-1 truncate ${filterCheckpoint ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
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
                    <div className="absolute top-full left-0 right-0 mt-1 z-40 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-[240px] overflow-y-auto">
                      {checkpointOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] text-[#1e293b] dark:text-white"
                          onClick={() => {
                            setFilterCheckpoint(opt.value);
                            setShowCheckpointDropdown(false);
                          }}
                          data-testid={`option-checkpoint-${opt.value || "all"}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Date Range" : "ຊ່ວງວັນທີ"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#1e293b] dark:text-white"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    data-testid="input-filter-date-from"
                  />
                  <span className="text-[#94a3b8]">-</span>
                  <input
                    type="date"
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#1e293b] dark:text-white"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    data-testid="input-filter-date-to"
                  />
                </div>
              </div>

              <button
                type="button"
                className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-6 py-2.5 h-[42px] flex items-center gap-2 text-sm font-medium"
                onClick={() => setFilterActive(true)}
                data-testid="button-filter-search"
              >
                <SearchIcon className="w-4 h-4" />
                {isEn ? "Search" : "ຄົ້ນຫາ"}
              </button>

              {filterActive && (
                <Button
                  variant="outline"
                  className="border-[#e2e8f0] text-[#64748b] hover:bg-[#f1f5f9] rounded-xl px-4 py-2.5 h-[42px]"
                  onClick={() => {
                    setFilterSearch("");
                    setFilterCompany("");
                    setFilterCheckpoint("");
                    setFilterDateFrom("");
                    setFilterDateTo("");
                    setFilterActive(false);
                  }}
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
            let displayValue: string;
            if (card.format === "dollar")
              displayValue = formatDollar(card.value);
            else if (card.format === "percent") displayValue = `${card.value}%`;
            else displayValue = card.value.toLocaleString();
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {displayValue}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg shrink-0 ${card.color}`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2 flex-wrap">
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
                  <span className="text-xs text-[#94a3b8] ml-1">
                    {isEn ? "vs last year" : "ທຽບກັບປີກ່ອນ"}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-monthly-customs"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Monthly Customs Revenue" : "ລາຍຮັບພາສີລາຍເດືອນ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={MONTHLY_CUSTOMS_DB}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isEn ? "monthEn" : "month"}
                  tick={{ fontSize: 12 }}
                />
                <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => formatDollar(v)} />
                <Legend />
                <Bar
                  dataKey="export"
                  name={isEn ? "Export Duty" : "ພາສີສົ່ງອອກ"}
                  fill="#4f46e5"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="import"
                  name={isEn ? "Import Duty" : "ພາສີນຳເຂົ້າ"}
                  fill="#7c3aed"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-duty-mineral"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Duty by Mineral Type" : "ພາສີຕາມປະເພດແຮ່ທາດ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={DUTY_BY_MINERAL_DB.map((r) => ({
                    ...r,
                    name: isEn ? r.nameEn : r.name,
                  }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  dataKey="value"
                  label={({ value }) => `${value}%`}
                >
                  {DUTY_BY_MINERAL_DB.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-export-import-trend"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn
              ? "Export vs Import Duty Trend"
              : "ແນວໂນ້ມພາສີສົ່ງອອກ ແລະ ນຳເຂົ້າ"}
          </h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={EXPORT_IMPORT_TREND_DB}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "monthEn" : "month"}
                tick={{ fontSize: 12 }}
              />
              <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => formatDollar(v)} />
              <Legend />
              <Area
                type="monotone"
                dataKey="exportDuty"
                name={isEn ? "Export Duty" : "ພາສີສົ່ງອອກ"}
                stroke="#4f46e5"
                fill="#4f46e5"
                fillOpacity={0.15}
              />
              <Area
                type="monotone"
                dataKey="importDuty"
                name={isEn ? "Import Duty" : "ພາສີນຳເຂົ້າ"}
                stroke="#7c3aed"
                fill="#7c3aed"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-customs-declarations"
        >
          <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Customs Declarations" : "ໃບແຈ້ງພາສີ"}
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                className="pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#334155] rounded-md text-sm bg-white dark:bg-[#1e293b] dark:text-white"
                placeholder={isEn ? "Search company..." : "ຄົ້ນຫາບໍລິສັດ..."}
                value={declarationSearch}
                onChange={(e) => setDeclarationSearch(e.target.value)}
                data-testid="input-search-declaration"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">#</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Mineral" : "ແຮ່ທາດ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Export Value" : "ມູນຄ່າສົ່ງອອກ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Duty Rate" : "ອັດຕາພາສີ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Duty Amount" : "ຈຳນວນພາສີ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Border Post" : "ດ່ານຊາຍແດນ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Date" : "ວັນທີ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສະຖານະ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDeclarations
                  .slice((pg1 - 1) * 10, pg1 * 10)
                  .map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                      data-testid={`row-declaration-${row.id}`}
                    >
                      <td className="py-3 px-2 text-[#64748b]">{row.id}</td>
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        {isEn ? row.companyEn : row.companyLo}
                      </td>
                      <td className="py-3 px-2 text-[#64748b]">
                        {isEn ? row.mineralEn : row.mineralLo}
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {formatDollar(row.exportValue)}
                      </td>
                      <td className="py-3 px-2 text-right text-[#64748b]">
                        {row.dutyRate}%
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {formatDollar(row.dutyAmount)}
                      </td>
                      <td className="py-3 px-2 text-[#64748b]">
                        {isEn ? row.borderPostEn : row.borderPostLo}
                      </td>
                      <td className="py-3 px-2 text-[#64748b]">{row.date}</td>
                      <td className="py-3 px-2 text-center">
                        <Badge
                          variant={
                            row.status === "cleared"
                              ? "default"
                              : row.status === "overdue"
                                ? "outline"
                                : "secondary"
                          }
                        >
                          {row.status === "cleared"
                            ? isEn
                              ? "Cleared"
                              : "ຜ່ານແລ້ວ"
                            : row.status === "pending_approval"
                              ? isEn
                                ? "Customs Declaration Pending Approval"
                                : "ໃບແຈ້ງພາສີ ລໍຖ້າອະນຸມັດ"
                              : row.status === "pending_payment"
                                ? isEn
                                  ? "Duty Payment Pending"
                                  : "ລໍຖ້າຊຳລະຄ່າພາສີ"
                                : row.status === "pending_inspection"
                                  ? isEn
                                    ? "Pending Customs Inspection"
                                    : "ລໍຖ້າກວດກາພາສີ"
                                  : row.status === "pending_release"
                                    ? isEn
                                      ? "Pending Cargo Release"
                                      : "ລໍຖ້າປ່ອຍສິນຄ້າ"
                                    : isEn
                                      ? "Overdue"
                                      : "ຄ້າງຊຳລະ"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-border-posts"
        >
          <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Border Post Summary" : "ສະຫຼຸບດ່ານຊາຍແດນ"}
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                className="pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#334155] rounded-md text-sm bg-white dark:bg-[#1e293b] dark:text-white"
                placeholder={isEn ? "Search border post..." : "ຄົ້ນຫາດ່ານ..."}
                value={borderPostSearch}
                onChange={(e) => setBorderPostSearch(e.target.value)}
                data-testid="input-search-border-post"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">#</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Border Post" : "ດ່ານຊາຍແດນ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Declarations" : "ໃບແຈ້ງ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Total Duty" : "ພາສີລວມ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium min-w-[120px]">
                    {isEn ? "Duty Share" : "ສ່ວນແບ່ງ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Compliance" : "ອັດຕາປະຕິບັດ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredBorderPosts
                  .slice((pg2 - 1) * 10, pg2 * 10)
                  .map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                      data-testid={`row-border-post-${row.id}`}
                    >
                      <td className="py-3 px-2 text-[#64748b]">{row.id}</td>
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        {isEn ? row.nameEn : row.nameLo}
                      </td>
                      <td className="py-3 px-2 text-right text-[#64748b]">
                        {row.totalDeclarations.toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {formatDollar(row.totalDuty)}
                      </td>
                      <td className="py-3 px-2">
                        <Progress
                          value={(row.totalDuty / maxBorderDuty) * 100}
                          className="h-2"
                        />
                      </td>
                      <td className="py-3 px-2 text-right">
                        <Badge
                          variant={
                            row.complianceRate >= 94 ? "default" : "secondary"
                          }
                          className="text-xs"
                        >
                          {row.complianceRate}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
