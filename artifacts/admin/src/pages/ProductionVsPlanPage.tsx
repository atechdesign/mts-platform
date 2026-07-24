import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TargetIcon,
  PickaxeIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  BarChart3Icon,
  AlertCircleIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useQuery } from "@tanstack/react-query";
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

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const lb = {
  pageTitle: { lo: "ປຽບທຽບແຜນກັບຄວາມຈິງ", en: "Production vs Plan" },
  pageDesc: {
    lo: "ປຽບທຽບແຜນການຜະລິດ ກັບ ປະລິມານຂຸດຄົ້ນຕົວຈິງ ແລະ ການຄວບຄຸມໂຄຕ້າ",
    en: "Compare production plans with actual extraction and quota control",
  },
  breadHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadMining: { lo: "ການຂຸດຄົ້ນ", en: "Mining Operations" },
  breadVsPlan: { lo: "ແຜນ vs ຕົວຈິງ", en: "Plan vs Actual" },
  planned: { lo: "ແຜນ", en: "Planned" },
  actual: { lo: "ຕົວຈິງ", en: "Actual" },
  remaining: { lo: "ເຫຼືອ", en: "Remaining" },
  overProduction: { lo: "ເກີນແຜນ", en: "Overproduction" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  planMT: { lo: "ແຜນ (MT)", en: "Plan (MT)" },
  actualMT: { lo: "ຕົວຈິງ (MT)", en: "Actual (MT)" },
  remainingMT: { lo: "ເຫຼືອ (MT)", en: "Remaining (MT)" },
  achievement: { lo: "ບັນລຸ", en: "Achievement" },
  status: { lo: "ສະຖານະ", en: "Status" },
  onTrack: { lo: "ຕາມແຜນ", en: "On Track" },
  behind: { lo: "ຊ້າກວ່າ", en: "Behind" },
  exceeded: { lo: "ເກີນ", en: "Exceeded" },
  quotaControl: { lo: "ການຄວບຄຸມໂຄຕ້າ", en: "Quota Control" },
  overproductionAlert: { lo: "ແຈ້ງເຕືອນເກີນແຜນ", en: "Overproduction Alert" },
  year: { lo: "ປີ", en: "Year" },
  quarterlyComparison: { lo: "ປຽບທຽບລາຍໄຕມາດ", en: "Quarterly Comparison" },
  overallProgress: { lo: "ຄວາມຄືບໜ້າລວມ", en: "Overall Progress" },
  totalPlanned: { lo: "ແຜນລວມ", en: "Total Planned" },
  totalActual: { lo: "ຕົວຈິງລວມ", en: "Total Actual" },
  totalRemaining: { lo: "ເຫຼືອລວມ", en: "Total Remaining" },
  companyAlerts: { lo: "ບໍລິສັດທີ່ມີບັນຫາ", en: "Companies with Issues" },
  noData: { lo: "ຍັງບໍ່ມີການຜະລິດ", en: "No production yet" },
};

const COMPARISON_DATA = [
  {
    company: { lo: "ລາວ ໂກນ", en: "Lao Gold" },
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    plan: 85000,
    actual: 82400,
    remaining: 2600,
    rate: 96.9,
  },
  {
    company: { lo: "ພູເບ້ຍ", en: "Phu Bia" },
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    plan: 120000,
    actual: 125600,
    remaining: -5600,
    rate: 104.7,
  },
  {
    company: { lo: "ລ້ານຊ້າງ", en: "Lane Xang" },
    mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron" },
    plan: 95000,
    actual: 48500,
    remaining: 46500,
    rate: 51.1,
  },
  {
    company: { lo: "AIDC", en: "AIDC" },
    mineral: { lo: "ຖ່ານຫີນ", en: "Coal" },
    plan: 65000,
    actual: 38300,
    remaining: 26700,
    rate: 58.9,
  },
  {
    company: { lo: "ຊີໂນ ລາວ", en: "Sino Lao" },
    mineral: { lo: "ສັງກະສີ", en: "Zinc" },
    plan: 70000,
    actual: 28000,
    remaining: 42000,
    rate: 40.0,
  },
  {
    company: { lo: "ແຮ່ທາດລາວ", en: "Lao Minerals" },
    mineral: { lo: "ແຮ່ດີບຸກ", en: "Tin" },
    plan: 50000,
    actual: 0,
    remaining: 50000,
    rate: 0,
  },
];

const QUARTERLY_CHART_DATA = [
  { quarter: "Q1", plan: 121250, actual: 118400 },
  { quarter: "Q2", plan: 121250, actual: 125600 },
  { quarter: "Q3", plan: 121250, actual: 78400 },
  { quarter: "Q4", plan: 121250, actual: 0 },
];



export function ProductionVsPlanPage() {
  const { data: response, isLoading } = useQuery<any>({
    queryKey: ["/api/production/vs-plan"],
  });

  const COMP_DATA: typeof COMPARISON_DATA = response?.data?.COMPARISON_DATA || COMPARISON_DATA;
  const Q_CHART_DATA: typeof QUARTERLY_CHART_DATA = response?.data?.QUARTERLY_CHART_DATA || QUARTERLY_CHART_DATA;

  const totalPlan = COMP_DATA.reduce((s: any, r: any) => s + r.plan, 0);
  const totalActual = COMP_DATA.reduce((s: any, r: any) => s + r.actual, 0);
  const totalRemaining = totalPlan - totalActual;
  const overallRate = ((totalActual / totalPlan) * 100).toFixed(1);

  const overproductionCompanies = COMP_DATA.filter((c: any) => c.rate > 100);
  const behindCompanies = COMP_DATA.filter(
    (c: any) => c.rate > 0 && c.rate < 50,
  );


  const { language } = useLanguage();
  const lang = language as Lang;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-production-vs-plan"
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
            {t(lb.breadVsPlan, lang)}
          </span>
        </div>
        <div>
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white "
            data-testid="heading-production-vs-plan"
          >
            {t(lb.pageTitle, lang)}
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
            {t(lb.pageDesc, lang)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-total-planned"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.totalPlanned, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  {totalPlan.toLocaleString()}
                </p>
                <p className="text-[10px] text-[#94a3b8]">MT</p>
              </div>
              <div className="p-2 rounded-lg bg-[#eef2ff]">
                <TargetIcon className="w-5 h-5 text-[#4f46e5]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-total-actual"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.totalActual, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  {totalActual.toLocaleString()}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {overallRate}% {t(lb.achievement, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#f0fdf4]">
                <PickaxeIcon className="w-5 h-5 text-[#16a34a]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-total-remaining"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.totalRemaining, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  {totalRemaining.toLocaleString()}
                </p>
                <p className="text-[10px] text-[#94a3b8]">MT</p>
              </div>
              <div className="p-2 rounded-lg bg-[#fef3c7]">
                <BarChart3Icon className="w-5 h-5 text-[#d97706]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-overproduction"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.overproductionAlert, lang)}
                </p>
                <p className="text-lg font-bold text-[#dc2626] mt-0.5">
                  {overproductionCompanies.length}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {lang === "lo" ? "ບໍລິສັດ" : "companies"}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#fef2f2]">
                <AlertTriangleIcon className="w-5 h-5 text-[#dc2626]" />
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="chart-quarterly-comparison"
          >
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
              {t(lb.quarterlyComparison, lang)}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={Q_CHART_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                <YAxis
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  formatter={(v: number) => `${v.toLocaleString()} MT`}
                />
                <Legend />
                <Bar
                  dataKey="plan"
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
            data-testid="card-company-alerts"
          >
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
              {t(lb.companyAlerts, lang)}
            </h3>
            <div className="space-y-3">
              {overproductionCompanies.map((c, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-xl bg-[#fef2f2] dark:bg-red-900/10 border border-red-200/50 dark:border-red-900/20"
                >
                  <ShieldAlertIcon className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                      {t(c.company, lang)}
                    </p>
                    <p className="text-[11px] text-red-600">
                      {t(lb.exceeded, lang)}: {c.rate.toFixed(1)}% (+
                      {Math.abs(c.remaining).toLocaleString()} MT)
                    </p>
                  </div>
                </div>
              ))}
              {behindCompanies.map((c, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-xl bg-[#fef3c7] dark:bg-amber-900/10 border border-amber-200/50 dark:border-amber-900/20"
                >
                  <AlertCircleIcon className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                      {t(c.company, lang)}
                    </p>
                    <p className="text-[11px] text-amber-700">
                      {t(lb.behind, lang)}: {c.rate.toFixed(1)}% (
                      {c.remaining.toLocaleString()} MT {t(lb.remaining, lang)})
                    </p>
                  </div>
                </div>
              ))}
              {COMP_DATA.filter((c) => c.rate === 0).map((c, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-xl bg-gray-100 dark:bg-gray-800/20 border border-gray-200/50 dark:border-gray-700/20"
                >
                  <AlertCircleIcon className="w-4 h-4 text-gray-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                      {t(c.company, lang)}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {t(lb.noData, lang)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
          data-testid="table-comparison"
        >
          <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
            {t(lb.quotaControl, lang)}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm ">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-2.5 px-3 font-medium text-xs">
                    {t(lb.company, lang)}
                  </th>
                  <th className="text-left py-2.5 px-3 font-medium text-xs">
                    {t(lb.mineral, lang)}
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium text-xs">
                    {t(lb.planMT, lang)}
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium text-xs">
                    {t(lb.actualMT, lang)}
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium text-xs">
                    {t(lb.remainingMT, lang)}
                  </th>
                  <th className="text-center py-2.5 px-3 font-medium text-xs">
                    {t(lb.achievement, lang)}
                  </th>
                  <th className="text-center py-2.5 px-3 font-medium text-xs">
                    {t(lb.status, lang)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMP_DATA.map((row, i) => (
                  <tr
                    key={i}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                    data-testid={`row-comparison-${i}`}
                  >
                    <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white">
                      {t(row.company, lang)}
                    </td>
                    <td className="py-3 px-3 text-[#64748b]">
                      {t(row.mineral, lang)}
                    </td>
                    <td className="py-3 px-3 text-right text-[#64748b]">
                      {row.plan.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-[#1e293b] dark:text-white">
                      {row.actual.toLocaleString()}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-semibold ${row.remaining < 0 ? "text-[#dc2626]" : "text-[#16a34a]"}`}
                    >
                      {row.remaining < 0
                        ? `+${Math.abs(row.remaining).toLocaleString()}`
                        : row.remaining.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#334155]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(row.rate, 100)}%`,
                              backgroundColor:
                                row.rate > 100
                                  ? "#dc2626"
                                  : row.rate >= 80
                                    ? "#16a34a"
                                    : row.rate >= 50
                                      ? "#d97706"
                                      : "#94a3b8",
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
                        className={`border-0 text-[10px] ${row.rate > 100 ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : row.rate >= 80 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : row.rate >= 50 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "bg-gray-100 text-gray-600 dark:bg-gray-800/40 dark:text-gray-400"}`}
                      >
                        {row.rate > 100
                          ? t(lb.exceeded, lang)
                          : row.rate >= 80
                            ? t(lb.onTrack, lang)
                            : row.rate >= 50
                              ? t(lb.behind, lang)
                              : row.rate === 0
                                ? t(lb.noData, lang)
                                : t(lb.behind, lang)}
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
