import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { useQuotaSummary } from "@/hooks/api/useQuotaSummary";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart3Icon,
  TrendingUpIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  PackageIcon,
  ActivityIcon,
  SearchIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  XIcon,
  ChevronDownIcon,
  BuildingIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import goldImg from "@assets/minerals/gold.png";
import copperImg from "@assets/minerals/copper.png";
import ironImg from "@assets/minerals/iron.png";
import coalImg from "@assets/minerals/coal.png";
import tinImg from "@assets/minerals/tin.png";
import bauxiteImg from "@assets/minerals/bauxite.png";
import zincImg from "@assets/minerals/zinc.png";

const mineralImageMap: Record<string, string> = {
  ທອງຄຳ: goldImg,
  Gold: goldImg,
  ທອງແດງ: copperImg,
  Copper: copperImg,
  ແຮ່ເຫຼັກ: ironImg,
  "Iron Ore": ironImg,
  ຖ່ານຫີນ: coalImg,
  Coal: coalImg,
  ແຮ່ດີບຸກ: tinImg,
  ດີບຸກ: tinImg,
  Tin: tinImg,
  ແຮ່ສັງກະສີ: zincImg,
  ສັງກະສີ: zincImg,
  Zinc: zincImg,
  ບ໋ອກໄຊ: bauxiteImg,
  ບັອກໄຊ: bauxiteImg,
  Bauxite: bauxiteImg,
};

function parseQuotaNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const parsed = Number(raw.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function MineralImage({ name, size = 28 }: { name: string; size?: number }) {
  const src = mineralImageMap[name];
  if (!src)
    return (
      <div
        className="rounded-full bg-[#e2e8f0] dark:bg-[#334155] shrink-0 flex items-center justify-center text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8]"
        style={{ width: size, height: size }}
      >
        {name.charAt(0)}
      </div>
    );
  return (
    <img
      src={src}
      alt={name}
      className="rounded-full object-cover shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

const labels = {
  pageTitle: { lo: "ແດສບອດໂຄຕ້າ", en: "Quota Dashboard" },
  pageDesc: {
    lo: "ພາບລວມໂຄຕ້າ ແລະ ອັດຕາການໃຊ້ງານຂອງທຸກບໍລິສັດ ແລະ ທຸກຊະນິດແຮ່ທາດ",
    en: "Quota overview and usage rates across all companies and mineral types",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbQuota: { lo: "ໂຄຕ້າ", en: "Quota" },
  totalQuota: { lo: "ໂຄຕ້າທັງໝົດ", en: "Total Quota" },
  utilized: { lo: "ໃຊ້ແລ້ວ", en: "Utilized" },
  remaining: { lo: "ຍັງເຫຼືອ", en: "Remaining" },
  overQuota: { lo: "ເກີນໂຄຕ້າ", en: "Over Quota" },
  activeQuotas: { lo: "ໂຄຕ້າທີ່ໃຊ້ງານ", en: "Active Quotas" },
  utilizationRate: { lo: "ອັດຕາການໃຊ້", en: "Utilization Rate" },
  quotaByMineral: { lo: "ໂຄຕ້າຕາມແຮ່ທາດ", en: "Quota by Mineral" },
  quotaUtilization: { lo: "ການນຳໃຊ້ໂຄຕ້າ", en: "Quota Utilization" },
  companyQuotaStatus: { lo: "ສະຖານະໂຄຕ້າບໍລິສັດ", en: "Company Quota Status" },
  tons: { lo: "ໂຕນ", en: "Tons" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  approved: { lo: "ອະນຸມັດ", en: "Approved" },
  used: { lo: "ໃຊ້ແລ້ວ", en: "Used" },
  status: { lo: "ສະຖານະ", en: "Status" },
  top20Products: {
    lo: "ຜະລິດຕະພັນ 20 ອັນດັບທຳອິດໃນໂຄຕ້າອະນຸມັດ",
    en: "Top 20 Products in Approved Quota",
  },
  no: { lo: "ລຳດັບ", en: "No" },
  product: { lo: "ຜະລິດຕະພັນ", en: "Product" },
  approvedQuota: { lo: "ໂຄຕ້າອະນຸມັດ (KG)", en: "Approved Quota (KG)" },
  approvedSale: { lo: "ອະນຸມັດຈຳໜ່າຍ (KG)", en: "Approved for Sale (KG)" },
  remainingPct: { lo: "% ເຫຼືອ", en: "% Remaining" },
  overQuotaAlerts: { lo: "ແຈ້ງເຕືອນເກີນໂຄຕ້າ", en: "Over-Quota Alerts" },
  unusedQuotas: { lo: "ໂຄຕ້າທີ່ບໍ່ໄດ້ໃຊ້", en: "Unused Quotas" },
  quotaAllocationTrend: {
    lo: "ແນວໂນ້ມການຈັດສັນໂຄຕ້າ",
    en: "Quota Allocation Trend",
  },
  searchCompany: { lo: "ຄົ້ນຫາບໍລິສັດ...", en: "Search company..." },
  filterByMineral: { lo: "ກັ່ນຕອງຕາມແຮ່ທາດ", en: "Filter by Mineral" },
  all: { lo: "ທັງໝົດ", en: "All" },
  severity: { lo: "ລະດັບ", en: "Severity" },
  exceededBy: { lo: "ເກີນ", en: "Exceeded By" },
  allocated: { lo: "ຈັດສັນ", en: "Allocated" },
  utilizationPct: { lo: "ການນຳໃຊ້ %", en: "Utilization %" },
  lastActivity: { lo: "ກິດຈະກຳລ່າສຸດ", en: "Last Activity" },
  monthly: { lo: "ລາຍເດືອນ", en: "Monthly" },
  newAllocations: { lo: "ການຈັດສັນໃໝ່", en: "New Allocations" },
  totalAllocated: { lo: "ຈັດສັນທັງໝົດ", en: "Total Allocated" },
  upFromLastMonth: { lo: "ເພີ່ມຂຶ້ນຈາກເດືອນກ່ອນ", en: "up from last month" },
  downFromLastMonth: { lo: "ຫຼຸດລົງຈາກເດືອນກ່ອນ", en: "down from last month" },
  companies: { lo: "ບໍລິສັດ", en: "companies" },
  quotaDistribution: { lo: "ການແບ່ງໂຄຕ້າ", en: "Quota Distribution" },
  statusOver: { lo: "ເກີນ", en: "Over" },
  statusWarning: { lo: "ເຕືອນ", en: "Warning" },
  statusNormal: { lo: "ປົກກະຕິ", en: "Normal" },
  severityHigh: { lo: "ສູງ", en: "High" },
  severityMedium: { lo: "ກາງ", en: "Medium" },
  severityLow: { lo: "ຕ່ຳ", en: "Low" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const PIE_COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#06b6d4",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
  "#6366f1",
];

export function QuotaDashboardPage() {
  const { data: plansResponse } = useQuery<any>({
    queryKey: ["/api/quota-plans"],
  });
  const { data: quotaSummaryRows = [] } = useQuotaSummary();

  const plansData = plansResponse?.data || [];

  const {
    quotaData,
    companyQuota,
    top20Products,
    overQuotaAlerts,
    unusedQuotas,
    monthlyTrendDataRaw,
  } = useMemo(() => {
    const mineralMap: Record<
      string,
      { approved: number; used: number; approvedSale: number }
    > = {};
    const companyMap: Record<
      string,
      {
        company: string;
        mineral: string;
        approved: number;
        used: number;
        unit: string;
      }
    > = {};
    const monthlyPlanTotals = new Array(12).fill(0);

    plansData.forEach((plan: any) => {
      const planMonth = new Date(plan.createdAt || Date.now()).getMonth();
      if (!Number.isNaN(planMonth) && planMonth >= 0 && planMonth < 12) {
        monthlyPlanTotals[planMonth] += parseQuotaNumber(plan.planAmount);
      }
    });

    quotaSummaryRows.forEach((row) => {
      const mineral = row.mineral || "Unknown";
      if (!mineralMap[mineral]) {
        mineralMap[mineral] = { approved: 0, used: 0, approvedSale: 0 };
      }
      mineralMap[mineral].approved += row.annual || 0;
      mineralMap[mineral].used += row.used || 0;
      mineralMap[mineral].approvedSale += row.salesPlanQty || 0;

      const compKey = `${row.company}-${mineral}`;
      if (!companyMap[compKey]) {
        companyMap[compKey] = {
          company: row.company || "Unknown",
          mineral,
          approved: 0,
          used: 0,
          unit: row.unit || "ໂຕນ",
        };
      }
      companyMap[compKey].approved += row.annual || 0;
      companyMap[compKey].used += row.used || 0;
    });

    const cQuotaData = Object.entries(mineralMap).map(([mineral, data], idx) => ({
      mineral,
      mineralEn: mineral,
      approved: data.approved,
      used: data.used,
      color: PIE_COLORS[idx % PIE_COLORS.length],
    }));

    const cCompanyQuota = Object.values(companyMap).map((cq, idx) => {
      const ratio = cq.approved > 0 ? cq.used / cq.approved : 0;
      let status = "normal";
      if (ratio > 1) status = "over";
      else if (ratio >= 0.8) status = "warning";

      return {
        id: idx + 1,
        company: cq.company,
        mineral: cq.mineral,
        mineralEn: cq.mineral,
        approved: cq.approved,
        used: cq.used,
        unit: cq.unit,
        status,
      };
    });

    const cTop20Products = cQuotaData
      .map((q, idx) => ({
        id: idx + 1,
        product: q.mineral,
        approved: q.approved,
        approvedSale: mineralMap[q.mineral]?.approvedSale || 0,
        used: q.used,
        unit: "ໂຕນ",
      }))
      .sort((a, b) => b.approved - a.approved)
      .slice(0, 20);

    const cOverQuotaAlerts = cCompanyQuota
      .filter((c) => c.status === "over")
      .map((c, idx) => ({
        id: idx + 1,
        company: c.company,
        mineral: c.mineral,
        mineralEn: c.mineralEn,
        severity: c.approved > 0 && c.used / c.approved > 1.2 ? "high" : "medium",
        exceededBy: `${((c.used / Math.max(c.approved, 1)) * 100 - 100).toFixed(1)}%`,
        date: new Date().toISOString().split("T")[0],
        used: c.used,
        approved: c.approved,
      }));

    const cUnusedQuotas = cCompanyQuota
      .filter((c) => c.used === 0)
      .map((c, idx) => ({
        id: idx + 1,
        company: c.company,
        mineral: c.mineral,
        mineralEn: c.mineralEn,
        allocated: c.approved,
        used: c.used,
        lastActivity: "-",
      }));

    const monthsLo = ["ມ.ກ.", "ກ.ພ.", "ມ.ນ.", "ມ.ສ.", "ພ.ພ.", "ມ.ຖ.", "ກ.ລ.", "ສ.ຫ.", "ກ.ຍ.", "ຕ.ລ.", "ພ.ຈ.", "ທ.ວ."];
    const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    let cumulative = 0;
    const cTrend = monthsLo.map((m, i) => {
      const allocations = monthlyPlanTotals[i] || 0;
      cumulative += allocations;
      return {
        monthLo: m,
        monthEn: monthsEn[i],
        newAllocations: allocations,
        totalAllocated: cumulative,
      };
    });

    return {
      quotaData: cQuotaData,
      companyQuota: cCompanyQuota,
      top20Products: cTop20Products,
      overQuotaAlerts: cOverQuotaAlerts,
      unusedQuotas: cUnusedQuotas,
      monthlyTrendDataRaw: cTrend,
    };
  }, [plansData, quotaSummaryRows]);

  const { language } = useLanguage();
  const isLo = language === "lo";
  const [companySearch, setCompanySearch] = useState("");
  const [mineralFilter, setMineralFilter] = useState("all");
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
  const [pg3, setPg3] = useState(1);
  const [colVis2, setColVis2] = useState({
    mineral: true,
    approved: true,
    used: true,
    pct: true,
    status: true,
  });
  const [showColSet2, setShowColSet2] = useState(false);
  const colSet2Ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSet2Ref.current && !colSet2Ref.current.contains(e.target as Node))
        setShowColSet2(false);
    };
    if (showColSet2) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet2]);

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

  const totalApproved = quotaData.reduce((s, d) => s + d.approved, 0);
  const totalUsed = quotaData.reduce((s, d) => s + d.used, 0);
  const overCount = companyQuota.filter((c) => c.status === "over").length;
  const activeCount = companyQuota.filter((c) => c.status !== "over").length;
  const utilizationRate = ((totalUsed / totalApproved) * 100).toFixed(1);

  const filteredCompanyQuota = useMemo(() => {
    return companyQuota.filter((c) => {
      const matchesSearch =
        companySearch === "" || c.company.includes(companySearch);
      const matchesMineral =
        mineralFilter === "all" || c.mineral === mineralFilter;
      return matchesSearch && matchesMineral;
    });
    // Include companyQuota: it's derived from a useMemo over query data
    // (plansData / quotaSummaryRows). Without it, the filtered list freezes
    // at the initial empty snapshot and the table never updates after load.
  }, [companyQuota, companySearch, mineralFilter]);

  const uniqueMinerals = Array.from(
    new Set(companyQuota.map((c) => c.mineral)),
  );

  const pieData = quotaData.map((d) => ({
    name: language === "en" ? d.mineralEn : d.mineral,
    value: d.approved,
  }));

  const statCards = [
    {
      id: "total-quota",
      label: t(labels.totalQuota, language),
      value: totalApproved.toLocaleString(),
      sub: t(labels.tons, language),
      icon: BarChart3Icon,
      color: "bg-[#eef2ff] dark:bg-[#1e1b4b]",
      iconColor: "text-[#4f46e5]",
      trend: null,
    },
    {
      id: "utilized",
      label: t(labels.utilized, language),
      value: totalUsed.toLocaleString(),
      sub: `${utilizationRate}%`,
      icon: TrendingUpIcon,
      color: "bg-[#f0fdf4] dark:bg-[#052e16]",
      iconColor: "text-[#16a34a]",
      trend: { up: true, value: "3.2%" },
    },
    {
      id: "remaining",
      label: t(labels.remaining, language),
      value: (totalApproved - totalUsed).toLocaleString(),
      sub: t(labels.tons, language),
      icon: CheckCircleIcon,
      color: "bg-[#fff7ed] dark:bg-[#431407]",
      iconColor: "text-[#d97706]",
      trend: null,
    },
    {
      id: "over-quota",
      label: t(labels.overQuota, language),
      value: String(overCount),
      sub: `${overCount} ${t(labels.companies, language)}`,
      icon: AlertTriangleIcon,
      color: "bg-[#fef2f2] dark:bg-[#450a0a]",
      iconColor: "text-[#dc2626]",
      trend: { up: true, value: "1" },
    },
    {
      id: "active-quotas",
      label: t(labels.activeQuotas, language),
      value: String(activeCount),
      sub: `${activeCount} ${t(labels.companies, language)}`,
      icon: PackageIcon,
      color: "bg-[#faf5ff] dark:bg-[#2e1065]",
      iconColor: "text-[#7c3aed]",
      trend: { up: false, value: "2" },
    },
    {
      id: "utilization-rate",
      label: t(labels.utilizationRate, language),
      value: `${utilizationRate}%`,
      sub: t(labels.upFromLastMonth, language),
      icon: ActivityIcon,
      color: "bg-[#ecfdf5] dark:bg-[#022c22]",
      iconColor: "text-[#059669]",
      trend: { up: true, value: "1.5%" },
    },
  ];

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="quota-dashboard-page"
    >
      <div className="sticky top-[64px] z-10 backdrop-blur-sm flex flex-col gap-1 pt-[18px] pb-2 px-3 sm:px-6 w-full bg-[#f8faff]/95 dark:bg-[#0f111a]/95">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-quota"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbQuota, language)}
          </span>
        </nav>
        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9]"
          data-testid="text-page-title"
        >
          {t(labels.pageTitle, language)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(labels.pageDesc, language)}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div
          className="bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 "
          data-testid="filter-card"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end gap-3 sm:gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                  {t({ lo: "ຄົ້ນຫາ", en: "Search" }, language)}
                </label>
                <div className="relative">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    type="text"
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    placeholder={t(
                      { lo: "ຄົ້ນຫາ...", en: "Search..." },
                      language,
                    )}
                    className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-search"
                  />
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                  {t({ lo: "ບໍລິສັດ", en: "Company" }, language)}
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
                    className="w-full flex items-center justify-between gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="dropdown-company-button"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <SearchIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                      <span
                        className={`truncate ${filterCompany ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                      >
                        {filterCompany
                          ? companyOptions.find(
                              (o) => o.value === filterCompany,
                            )?.label
                          : t({ lo: "ທັງໝົດ", en: "All" }, language)}
                      </span>
                    </div>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                  </button>
                  {showCompanyDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCompanyDropdown(false)}
                      />
                      <div className="absolute z-40 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-60 overflow-y-auto">
                        {companyOptions.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => {
                              setFilterCompany(option.value);
                              setShowCompanyDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCompany === option.value ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5]" : "text-[#1e293b] dark:text-[#f1f5f9]"}`}
                            data-testid={`dropdown-company-option-${option.value || "all"}`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                  {t({ lo: "ດ່ານ", en: "Checkpoint" }, language)}
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setShowCheckpointDropdown(!showCheckpointDropdown)
                    }
                    className="w-full flex items-center justify-between gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="dropdown-checkpoint-button"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <SearchIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                      <span
                        className={`truncate ${filterCheckpoint ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                      >
                        {filterCheckpoint
                          ? checkpointOptions.find(
                              (o) => o.value === filterCheckpoint,
                            )?.label
                          : t({ lo: "ທັງໝົດ", en: "All" }, language)}
                      </span>
                    </div>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                  </button>
                  {showCheckpointDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCheckpointDropdown(false)}
                      />
                      <div className="absolute z-40 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-60 overflow-y-auto">
                        {checkpointOptions.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => {
                              setFilterCheckpoint(option.value);
                              setShowCheckpointDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCheckpoint === option.value ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5]" : "text-[#1e293b] dark:text-[#f1f5f9]"}`}
                            data-testid={`dropdown-checkpoint-option-${option.value || "all"}`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                  {t({ lo: "ຊ່ວງວັນທີ", en: "Date Range" }, language)}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-date-from"
                  />
                  <span className="text-[#94a3b8]">-</span>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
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
                {t({ lo: "ຄົ້ນຫາ", en: "Search" }, language)}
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
                  <XIcon className="w-4 h-4" />
                  {t({ lo: "ລ້າງ", en: "Clear" }, language)}
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {statCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-stat-${card.id}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-[#64748b] dark:text-[#94a3b8] truncate">
                    {card.label}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-[#f1f5f9]">
                    {card.value}
                  </p>
                  <div className="flex items-center gap-1 flex-wrap">
                    {card.trend && (
                      <span
                        className={`flex items-center gap-0.5 text-xs font-medium ${card.trend.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                      >
                        {card.trend.up ? (
                          <ArrowUpIcon className="w-3 h-3" />
                        ) : (
                          <ArrowDownIcon className="w-3 h-3" />
                        )}
                        {card.trend.value}
                      </span>
                    )}
                    <p className="text-xs text-[#94a3b8] dark:text-[#64748b]">
                      {card.sub}
                    </p>
                  </div>
                </div>
                <div className={`p-2.5 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-top20-products"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
            {t(labels.top20Products, language)}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium w-12">
                    {t(labels.no, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.product, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.approvedQuota, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.approvedSale, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.used, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.remaining, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium w-48">
                    {t(labels.remainingPct, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {top20Products.slice((pg1 - 1) * 10, pg1 * 10).map((row) => {
                  const remaining = row.approved - row.used;
                  const remainingPct = (
                    (remaining / row.approved) *
                    100
                  ).toFixed(1);
                  const pctNum = Number(remainingPct);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                      data-testid={`row-product-${row.id}`}
                    >
                      <td className="py-2 px-3 text-[#64748b] dark:text-[#94a3b8]">
                        {row.id}
                      </td>
                      <td className="py-2 px-3 text-[#1e293b] dark:text-[#f1f5f9] font-medium">
                        {row.product}
                      </td>
                      <td className="py-2 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9]">
                        {row.approved.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-[#4f46e5] dark:text-[#818cf8] font-medium">
                        {row.approvedSale.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9]">
                        {row.used.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9]">
                        {remaining.toLocaleString()}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2 justify-end">
                          <span
                            className={`text-sm font-medium ${pctNum < 15 ? "text-[#dc2626]" : pctNum < 30 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                          >
                            {remainingPct}%
                          </span>
                          <div className="w-20 h-2 bg-[#f1f5f9] dark:bg-[#1e293b] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100 - pctNum, 100)}%`,
                                backgroundColor:
                                  pctNum < 15
                                    ? "#dc2626"
                                    : pctNum < 30
                                      ? "#d97706"
                                      : "#16a34a",
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                          >
                            <EyeIcon className="w-3 h-3" />
                            <span>{isLo ? "ເບິ່ງ" : "View"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                          >
                            <PencilIcon className="w-3 h-3" />
                            <span>{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                          >
                            <Trash2Icon className="w-3 h-3" />
                            <span>{isLo ? "ລຶບ" : "Delete"}</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-quota-by-mineral"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.quotaByMineral, language)}
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={quotaData.map((d) => ({
                  ...d,
                  name: language === "en" ? d.mineralEn : d.mineral,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  angle={-30}
                  textAnchor="end"
                  height={60}
                />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="approved"
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.approved, language)}
                />
                <Bar
                  dataKey="used"
                  fill="#7c3aed"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.used, language)}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-quota-distribution"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.quotaDistribution, language)}
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={110}
                  dataKey="value"
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                >
                  {pieData.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={PIE_COLORS[index % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => value.toLocaleString()}
                />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-quota-utilization"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
            {t(labels.quotaUtilization, language)}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            {quotaData.map((item) => {
              const pct = ((item.used / item.approved) * 100).toFixed(1);
              return (
                <div
                  key={item.mineral}
                  data-testid={`quota-progress-${item.mineral}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                    <div className="flex items-center gap-2">
                      <MineralImage name={item.mineral} size={22} />
                      <span className="text-sm text-[#1e293b] dark:text-[#f1f5f9]">
                        {language === "en" ? item.mineralEn : item.mineral}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#94a3b8] dark:text-[#64748b]">
                        {item.used.toLocaleString()} /{" "}
                        {item.approved.toLocaleString()}
                      </span>
                      <span className="text-sm font-medium text-[#4f46e5]">
                        {pct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-[#f1f5f9] dark:bg-[#1e293b] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(Number(pct), 100)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl overflow-hidden"
          data-testid="table-company-quota"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#334155] flex items-center gap-3 flex-wrap">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9] mr-auto">
              {t(labels.companyQuotaStatus, language)}
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <Input
                className="pl-8 w-48 h-9"
                placeholder={t(labels.searchCompany, language)}
                value={companySearch}
                onChange={(e) => {
                  setCompanySearch(e.target.value);
                  setPg2(1);
                }}
                data-testid="input-search-company"
              />
            </div>
            <Select
              value={mineralFilter}
              onValueChange={(v) => {
                setMineralFilter(v);
                setPg2(1);
              }}
            >
              <SelectTrigger
                className="w-40 h-9"
                data-testid="select-mineral-filter"
              >
                <SelectValue
                  placeholder={t(labels.filterByMineral, language)}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(labels.all, language)}</SelectItem>
                {uniqueMinerals.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative" ref={colSet2Ref}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] h-9"
                onClick={() => setShowColSet2((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline text-xs">{isLo ? "ຖັນ" : "Columns"}</span>
              </Button>
              {showColSet2 && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    ["mineral", "approved", "used", "pct", "status"] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis2((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white">
                        {
                          {
                            mineral: "ແຮ່ທາດ",
                            approved: "ອະນຸມັດ",
                            used: "ໃຊ້ແລ້ວ",
                            pct: "ເປີເຊັນ",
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
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                    {t(labels.company, language)}
                  </th>
                  {colVis2.mineral && (
                    <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(labels.mineral, language)}
                    </th>
                  )}
                  {colVis2.approved && (
                    <th className="text-right py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(labels.approved, language)}
                    </th>
                  )}
                  {colVis2.used && (
                    <th className="text-right py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(labels.used, language)}
                    </th>
                  )}
                  {colVis2.pct && (
                    <th className="text-right py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(labels.utilizationPct, language)}
                    </th>
                  )}
                  {colVis2.status && (
                    <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(labels.status, language)}
                    </th>
                  )}
                  <th className="text-center py-2 px-3 text-[#64748b] font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredCompanyQuota
                  .slice((pg2 - 1) * 10, pg2 * 10)
                  .map((row, ri) => {
                    const usagePct = ((row.used / row.approved) * 100).toFixed(
                      1,
                    );
                    return (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                        data-testid={`row-quota-${row.id}`}
                      >
                        <td className="py-2 px-3 text-[#94a3b8] text-xs">
                          {(pg2 - 1) * 10 + ri + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <CompanyAvatar name={row.company} size={32} />
                            <span className="text-[#1e293b] dark:text-[#f1f5f9] font-medium">
                              {row.company}
                            </span>
                          </div>
                        </td>
                        {colVis2.mineral && (
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <MineralImage name={row.mineral} size={22} />
                              <span className="text-[#64748b]">
                                {row.mineral}
                              </span>
                            </div>
                          </td>
                        )}
                        {colVis2.approved && (
                          <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9]">
                            {row.approved.toLocaleString()}
                          </td>
                        )}
                        {colVis2.used && (
                          <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9]">
                            {row.used.toLocaleString()}
                          </td>
                        )}
                        {colVis2.pct && (
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`font-medium ${Number(usagePct) > 100 ? "text-[#dc2626]" : Number(usagePct) > 90 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                            >
                              {usagePct}%
                            </span>
                          </td>
                        )}
                        {colVis2.status && (
                          <td className="py-2.5 px-3">
                            <Badge
                              variant={
                                row.status === "over"
                                  ? "destructive"
                                  : row.status === "warning"
                                    ? "secondary"
                                    : "default"
                              }
                              data-testid={`badge-status-${row.id}`}
                            >
                              {row.status === "over"
                                ? t(labels.statusOver, language)
                                : row.status === "warning"
                                  ? t(labels.statusWarning, language)
                                  : t(labels.statusNormal, language)}
                            </Badge>
                          </td>
                        )}
                        <td className="py-2 px-3">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                            >
                              <EyeIcon className="w-3 h-3" />
                              <span>{isLo ? "ເບິ່ງ" : "View"}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                            >
                              <PencilIcon className="w-3 h-3" />
                              <span>{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                            >
                              <Trash2Icon className="w-3 h-3" />
                              <span>{isLo ? "ລຶບ" : "Delete"}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#334155] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredCompanyQuota.length > 0 ? (pg2 - 1) * 10 + 1 : 0}–${Math.min(pg2 * 10, filteredCompanyQuota.length)} ຈາກ ${formatNumber(filteredCompanyQuota.length)} ລາຍການ`}</span>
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
                    Math.ceil(filteredCompanyQuota.length / 10),
                  ),
                },
                (_, i) => i + 1,
              ).map((p) => (
                <Button
                  key={p}
                  variant={p === pg2 ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${p === pg2 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPg2(p)}
                >
                  {p}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={pg2 >= Math.ceil(filteredCompanyQuota.length / 10)}
                onClick={() =>
                  setPg2((p) =>
                    Math.min(
                      Math.ceil(filteredCompanyQuota.length / 10),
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {overQuotaAlerts.length > 0 && (
            <Card
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid="table-over-quota-alerts"
            >
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <AlertTriangleIcon className="w-5 h-5 text-[#dc2626]" />
                <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
                  {t(labels.overQuotaAlerts, language)}
                </h3>
              </div>
              <div className="space-y-3">
                {overQuotaAlerts.map((alert) => {
                  const exceeded = alert.used - alert.approved;
                  const exceededPct = ((exceeded / alert.approved) * 100).toFixed(
                    1,
                  );
                  return (
                    <div
                      key={alert.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-md bg-[#fef2f2] dark:bg-[#450a0a]/30 flex-wrap"
                      data-testid={`alert-over-quota-${alert.id}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CompanyAvatar name={alert.company} size={34} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] truncate">
                            {alert.company}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <MineralImage name={alert.mineral} size={16} />
                            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                              {alert.mineral}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm text-[#dc2626] font-medium">
                          +{exceeded.toLocaleString()} ({exceededPct}%)
                        </span>
                        <Badge
                          variant="destructive"
                          className={
                            alert.severity === "high"
                              ? ""
                              : alert.severity === "medium"
                                ? "bg-[#d97706] hover:bg-[#b45309]"
                                : "bg-[#64748b] hover:bg-[#475569]"
                          }
                          data-testid={`badge-severity-${alert.id}`}
                        >
                          {alert.severity === "high"
                            ? t(labels.severityHigh, language)
                            : alert.severity === "medium"
                              ? t(labels.severityMedium, language)
                              : t(labels.severityLow, language)}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="table-unused-quotas"
          >
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <PackageIcon className="w-5 h-5 text-[#d97706]" />
              <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
                {t(labels.unusedQuotas, language)}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium w-10">
                      ລຳດັບ
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.company, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.mineral, language)}
                    </th>
                    <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.allocated, language)}
                    </th>
                    <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.utilizationPct, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.lastActivity, language)}
                    </th>
                    <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {unusedQuotas
                    .slice((pg3 - 1) * 10, pg3 * 10)
                    .map((row, ri) => {
                      const usagePct = (
                        (row.used / row.allocated) *
                        100
                      ).toFixed(1);
                      return (
                        <tr
                          key={row.id}
                          className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                          data-testid={`row-unused-${row.id}`}
                        >
                          <td className="py-2 px-3 text-[#94a3b8] text-xs">
                            {(pg3 - 1) * 10 + ri + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <CompanyAvatar name={row.company} size={28} />
                              <span className="text-[#1e293b] dark:text-[#f1f5f9]">
                                {row.company}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <MineralImage name={row.mineral} size={20} />
                              <span className="text-[#64748b] dark:text-[#94a3b8]">
                                {row.mineral}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9]">
                            {row.allocated.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="text-[#dc2626] font-medium">
                              {usagePct}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                            {row.lastActivity}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                              >
                                <EyeIcon className="w-3 h-3" />
                                <span>{isLo ? "ເບິ່ງ" : "View"}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                              >
                                <PencilIcon className="w-3 h-3" />
                                <span>{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                              >
                                <Trash2Icon className="w-3 h-3" />
                                <span>{isLo ? "ລຶບ" : "Delete"}</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-quota-allocation-trend"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
            {t(labels.quotaAllocationTrend, language)}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart
              data={monthlyTrendDataRaw.map((d) => ({
                ...d,
                month: language === "en" ? d.monthEn : d.monthLo,
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} />
              <YAxis yAxisId="left" tick={{ fontSize: 12, fill: "#64748b" }} />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 12, fill: "#64748b" }}
              />
              <Tooltip />
              <Legend />
              <Bar
                yAxisId="left"
                dataKey="newAllocations"
                fill="#7c3aed"
                radius={[4, 4, 0, 0]}
                name={t(labels.newAllocations, language)}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="totalAllocated"
                stroke="#4f46e5"
                strokeWidth={2}
                dot={{ fill: "#4f46e5" }}
                name={t(labels.totalAllocated, language)}
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
