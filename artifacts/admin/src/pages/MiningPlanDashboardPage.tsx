import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  PickaxeIcon,
  TargetIcon,
  BarChart3Icon,
  ShipIcon,
  DollarSignIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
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
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const lb = {
  pageTitle: { lo: "ພາບລວມແຜນຂຸດຄົ້ນ", en: "Mining Plan Dashboard" },
  pageDesc: {
    lo: "ຕິດຕາມແຜນການຜະລິດ, ປະລິມານຂຸດຄົ້ນ, ການຂາຍ ແລະ ການສົ່ງອອກ",
    en: "Track production plans, extraction volumes, sales and exports",
  },
  breadHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadMining: { lo: "ການຂຸດຄົ້ນ", en: "Mining Operations" },
  breadDashboard: { lo: "ພາບລວມ", en: "Dashboard" },
  plannedProd: { lo: "ແຜນການຜະລິດ", en: "Planned Production" },
  actualProd: { lo: "ການຜະລິດຕົວຈິງ", en: "Actual Production" },
  remainingQuota: { lo: "ໂຄຕ້າທີ່ເຫຼືອ", en: "Remaining Quota" },
  mineralSales: { lo: "ການຂາຍແຮ່ທາດ", en: "Mineral Sales" },
  exportVolume: { lo: "ປະລິມານສົ່ງອອກ", en: "Export Volume" },
  quarterlyTrend: { lo: "ແນວໂນ້ມລາຍໄຕມາດ", en: "Quarterly Trend" },
  planned: { lo: "ແຜນ", en: "Planned" },
  actual: { lo: "ຕົວຈິງ", en: "Actual" },
  mineralBreakdown: { lo: "ແຍກຕາມແຮ່ທາດ", en: "By Mineral Type" },
  companyPerformance: { lo: "ຜົນງານບໍລິສັດ", en: "Company Performance" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  plan: { lo: "ແຜນ", en: "Plan" },
  achieved: { lo: "ສຳເລັດ", en: "Achieved" },
  rate: { lo: "ອັດຕາ", en: "Rate" },
  status: { lo: "ສະຖານະ", en: "Status" },
  onTrack: { lo: "ຕາມແຜນ", en: "On Track" },
  behind: { lo: "ຊ້າກວ່າ", en: "Behind" },
  exceeded: { lo: "ເກີນ", en: "Exceeded" },
  year: { lo: "ປີ", en: "Year" },
  tabOverview: { lo: "ພາບລວມ", en: "Overview" },
  tabProduction: { lo: "ການຜະລິດ", en: "Production" },
  tabSalesExport: { lo: "ການຂາຍ & ສົ່ງອອກ", en: "Sales & Export" },
  exportByDestination: { lo: "ສົ່ງອອກຕາມຈຸດໝາຍ", en: "Export by Destination" },
  salesTrend: { lo: "ແນວໂນ້ມການຂາຍ", en: "Sales Trend" },
  domestic: { lo: "ພາຍໃນ", en: "Domestic" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  pendingPlans: { lo: "ແຜນລໍຖ້າອະນຸມັດ", en: "Pending Plans" },
  approvedPlans: { lo: "ແຜນອະນຸມັດແລ້ວ", en: "Approved Plans" },
  overproduction: { lo: "ເກີນແຜນ", en: "Overproduction" },
  alerts: { lo: "ການແຈ້ງເຕືອນ", en: "Alerts" },
  viewAll: { lo: "ເບິ່ງທັງໝົດ", en: "View All" },
  tons: { lo: "ໂຕນ", en: "Tons" },
};

const KPI_CARDS = [
  {
    id: "planned-production",
    label: lb.plannedProd,
    value: "485,000",
    sub: "MT / Year",
    change: "+3.2%",
    up: true,
    icon: TargetIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "actual-production",
    label: lb.actualProd,
    value: "312,400",
    sub: "MT YTD",
    change: "+8.5%",
    up: true,
    icon: PickaxeIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "remaining-quota",
    label: lb.remainingQuota,
    value: "172,600",
    sub: "MT",
    change: "-12.3%",
    up: false,
    icon: BarChart3Icon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "mineral-sales",
    label: lb.mineralSales,
    value: "$48.2M",
    sub: "YTD Revenue",
    change: "+11.4%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#f0f9ff]",
    iconColor: "text-[#0284c7]",
  },
  {
    id: "export-volume",
    label: lb.exportVolume,
    value: "198,500",
    sub: "MT Exported",
    change: "+6.7%",
    up: true,
    icon: ShipIcon,
    color: "bg-[#faf5ff]",
    iconColor: "text-[#7c3aed]",
  },
];

const QUARTERLY_DATA = [
  {
    quarter: "Q1",
    planned: 121250,
    actual: 118400,
    sales: 12200000,
    exports: 48500,
  },
  {
    quarter: "Q2",
    planned: 121250,
    actual: 125600,
    sales: 13500000,
    exports: 52300,
  },
  {
    quarter: "Q3",
    planned: 121250,
    actual: 68400,
    sales: 11800000,
    exports: 51200,
  },
  {
    quarter: "Q4",
    planned: 121250,
    actual: 0,
    sales: 10700000,
    exports: 46500,
  },
];

const MINERAL_PIE = [
  { name: { lo: "ທອງຄຳ", en: "Gold" }, value: 28, color: "#f59e0b" },
  { name: { lo: "ທອງແດງ", en: "Copper" }, value: 22, color: "#f97316" },
  { name: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" }, value: 20, color: "#64748b" },
  { name: { lo: "ຖ່ານຫີນ", en: "Coal" }, value: 15, color: "#1e293b" },
  { name: { lo: "ສັງກະສີ", en: "Zinc" }, value: 10, color: "#6366f1" },
  { name: { lo: "ອື່ນໆ", en: "Others" }, value: 5, color: "#94a3b8" },
];

const COMPANY_PERF = [
  {
    company: { lo: "ລາວ ໂກນ ຈຳກັດ", en: "Lao Gold Ltd" },
    plan: 85000,
    actual: 82400,
    rate: 96.9,
  },
  {
    company: { lo: "ພູເບ້ຍ ມາຍນິ້ງ", en: "Phu Bia Mining" },
    plan: 120000,
    actual: 115200,
    rate: 96.0,
  },
  {
    company: { lo: "ລ້ານຊ້າງ ມິເນີລາວ", en: "Lane Xang Minerals" },
    plan: 95000,
    actual: 48500,
    rate: 51.1,
  },
  {
    company: { lo: "AIDC ເທັກໂນໂລຢີ", en: "AIDC Technology" },
    plan: 65000,
    actual: 38300,
    rate: 58.9,
  },
  {
    company: { lo: "ຊີໂນ ລາວ ມາຍນິ້ງ", en: "Sino Lao Mining" },
    plan: 70000,
    actual: 28000,
    rate: 40.0,
  },
  {
    company: { lo: "ແຮ່ທາດລາວ ຈຳກັດ", en: "Lao Minerals Ltd" },
    plan: 50000,
    actual: 0,
    rate: 0,
  },
];

const EXPORT_PIE = [
  { name: { lo: "ຈີນ", en: "China" }, value: 45, color: "#dc2626" },
  { name: { lo: "ຫວຽດນາມ", en: "Vietnam" }, value: 22, color: "#f59e0b" },
  { name: { lo: "ໄທ", en: "Thailand" }, value: 18, color: "#4f46e5" },
  { name: { lo: "ອື່ນໆ", en: "Others" }, value: 15, color: "#94a3b8" },
];

const ALERTS = [
  {
    id: 1,
    type: "overproduction",
    company: { lo: "ພູເບ້ຍ ມາຍນິ້ງ", en: "Phu Bia Mining" },
    msg: {
      lo: "ຂຸດຄົ້ນເກີນໂຄຕ້າ Q2 3.6%",
      en: "Q2 extraction exceeded quota by 3.6%",
    },
  },
  {
    id: 2,
    type: "pending",
    company: { lo: "ແຮ່ທາດລາວ ຈຳກັດ", en: "Lao Minerals Ltd" },
    msg: { lo: "ແຜນ 2026 ຍັງບໍ່ສົ່ງ", en: "2026 plan not yet submitted" },
  },
  {
    id: 3,
    type: "behind",
    company: { lo: "ຊີໂນ ລາວ ມາຍນິ້ງ", en: "Sino Lao Mining" },
    msg: { lo: "ຜະລິດໄດ້ 40% ຂອງແຜນ", en: "Only 40% of plan achieved" },
  },
];

const fmtNum = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString() : "—";
};

export function MiningPlanDashboardPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = language === "lo";
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedYear] = useState("2026");

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mining-plan-dashboard"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <div className="flex items-center gap-2 text-sm text-[#64748b] ">
          <span>{t(lb.breadHome, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(lb.breadMining, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(lb.breadDashboard, lang)}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white "
              data-testid="heading-mining-plan-dashboard"
            >
              {t(lb.pageTitle, lang)}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
              {t(lb.pageDesc, lang)}
            </p>
          </div>
          <Select value={selectedYear}>
            <SelectTrigger
              className="w-28 h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
              data-testid="select-year"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2026">2026</SelectItem>
              <SelectItem value="2025">2025</SelectItem>
              <SelectItem value="2024">2024</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#94a3b8] ">
                      {t(card.label, lang)}
                    </p>
                    <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                      {card.value}
                    </p>
                    <p className="text-[10px] text-[#94a3b8]">{card.sub}</p>
                  </div>
                  <div className={`p-2 rounded-lg ${card.color}`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  {card.up ? (
                    <TrendingUpIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                  ) : (
                    <TrendingDownIcon className="w-3.5 h-3.5 text-[#dc2626]" />
                  )}
                  <span
                    className={`text-xs font-medium ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList
            className="bg-white dark:bg-[#1a1d2e] rounded-xl p-1 gap-1 h-auto flex-wrap border border-[#e2e8f0] dark:border-[#2d3348] w-full justify-start"
            data-testid="tabs-mining-plan"
          >
            <TabsTrigger
              value="overview"
              className="rounded-lg px-4 py-2 text-sm gap-2 data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white data-[state=active]:"
              data-testid="tab-mp-overview"
            >
              <BarChart3Icon className="w-4 h-4" /> {t(lb.tabOverview, lang)}
            </TabsTrigger>
            <TabsTrigger
              value="production"
              className="rounded-lg px-4 py-2 text-sm gap-2 data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white data-[state=active]:"
              data-testid="tab-mp-production"
            >
              <PickaxeIcon className="w-4 h-4" /> {t(lb.tabProduction, lang)}
            </TabsTrigger>
            <TabsTrigger
              value="sales-export"
              className="rounded-lg px-4 py-2 text-sm gap-2 data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white data-[state=active]:"
              data-testid="tab-mp-sales-export"
            >
              <ShipIcon className="w-4 h-4" /> {t(lb.tabSalesExport, lang)}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card
                className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="chart-quarterly-trend"
              >
                <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
                  {t(lb.quarterlyTrend, lang)}
                </h3>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={QUARTERLY_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                    <YAxis
                      tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip formatter={(v: number) => `${fmtNum(v)} MT`} />
                    <Legend />
                    <Bar
                      dataKey="planned"
                      name={t(lb.planned, lang)}
                      fill="#c7d2fe"
                      radius={[3, 3, 0, 0]}
                    />
                    <Bar
                      dataKey="actual"
                      name={t(lb.actual, lang)}
                      fill="#4f46e5"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="chart-mineral-breakdown"
              >
                <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                  {t(lb.mineralBreakdown, lang)}
                </h3>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={MINERAL_PIE.map((m) => ({
                        ...m,
                        name: t(m.name, lang),
                      }))}
                      dataKey="value"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {MINERAL_PIE.map((m, i) => (
                        <Cell key={i} fill={m.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v}%`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card
                className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="table-company-performance"
              >
                <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                  {t(lb.companyPerformance, lang)}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm ">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                        <th className="text-left py-2.5 px-3 font-medium text-xs">
                          {t(lb.company, lang)}
                        </th>
                        <th className="text-right py-2.5 px-3 font-medium text-xs">
                          {t(lb.plan, lang)} (MT)
                        </th>
                        <th className="text-right py-2.5 px-3 font-medium text-xs">
                          {t(lb.achieved, lang)} (MT)
                        </th>
                        <th className="text-center py-2.5 px-3 font-medium text-xs">
                          {t(lb.rate, lang)}
                        </th>
                        <th className="text-center py-2.5 px-3 font-medium text-xs">
                          {t(lb.status, lang)}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMPANY_PERF.map((row, i) => (
                        <tr
                          key={i}
                          className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                          data-testid={`row-company-perf-${i}`}
                        >
                          <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white">
                            {t(row.company, lang)}
                          </td>
                          <td className="py-3 px-3 text-right text-[#64748b]">
                            {fmtNum(row.plan)}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-[#1e293b] dark:text-white">
                            {fmtNum(row.actual)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#334155]">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(row.rate, 100)}%`,
                                    backgroundColor:
                                      row.rate >= 90
                                        ? "#16a34a"
                                        : row.rate >= 50
                                          ? "#d97706"
                                          : "#dc2626",
                                  }}
                                />
                              </div>
                              <span className="text-xs font-medium text-[#64748b]">
                                {row.rate.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <Badge
                              className={`border-0 text-[10px] ${row.rate >= 90 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : row.rate >= 50 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}
                            >
                              {row.rate >= 90
                                ? t(lb.onTrack, lang)
                                : row.rate >= 50
                                  ? t(lb.behind, lang)
                                  : t(lb.behind, lang)}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="card-alerts"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                    {t(lb.alerts, lang)}
                  </h3>
                  <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 text-[10px]">
                    {ALERTS.length}
                  </Badge>
                </div>
                <div className="space-y-3">
                  {ALERTS.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-3 p-3 rounded-xl bg-[#fef2f2] dark:bg-red-900/10 border border-red-200/50 dark:border-red-900/20"
                      data-testid={`alert-${a.id}`}
                    >
                      <AlertTriangleIcon className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                          {t(a.company, lang)}
                        </p>
                        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] ">
                          {t(a.msg, lang)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="production" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="stat-approved-plans"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center">
                    <CheckCircle2Icon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] ">
                      {t(lb.approvedPlans, lang)}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                      5
                    </p>
                  </div>
                </div>
              </Card>
              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="stat-pending-plans"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center">
                    <ClockIcon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] ">
                      {t(lb.pendingPlans, lang)}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                      2
                    </p>
                  </div>
                </div>
              </Card>
              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="stat-overproduction"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center">
                    <AlertTriangleIcon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] ">
                      {t(lb.overproduction, lang)}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                      1
                    </p>
                  </div>
                </div>
              </Card>
            </div>

            <Card
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
              data-testid="chart-production-detail"
            >
              <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
                {t(lb.quarterlyTrend, lang)} — {t(lb.tabProduction, lang)}
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={QUARTERLY_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                  <YAxis
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip formatter={(v: number) => `${fmtNum(v)} MT`} />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="planned"
                    name={t(lb.planned, lang)}
                    stroke="#c7d2fe"
                    fill="#eef2ff"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name={t(lb.actual, lang)}
                    stroke="#4f46e5"
                    fill="#4f46e5"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>

          <TabsContent value="sales-export" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="chart-sales-trend"
              >
                <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                  {t(lb.salesTrend, lang)}
                </h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={QUARTERLY_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                    <YAxis
                      tickFormatter={(v) => `$${(v / 1000000).toFixed(0)}M`}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(v: number) => `$${(v / 1000000).toFixed(1)}M`}
                    />
                    <Bar
                      dataKey="sales"
                      name={t(lb.mineralSales, lang)}
                      fill="#4f46e5"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="chart-export-destination"
              >
                <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                  {t(lb.exportByDestination, lang)}
                </h3>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={EXPORT_PIE.map((e) => ({
                        ...e,
                        name: t(e.name, lang),
                      }))}
                      dataKey="value"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {EXPORT_PIE.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v}%`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
