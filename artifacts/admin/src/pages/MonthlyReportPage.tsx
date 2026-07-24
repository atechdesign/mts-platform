import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  FileTextIcon,
  CalendarIcon,
  DownloadIcon,
  CheckCircleIcon,
  ClockIcon,
  SearchIcon,
  FilterIcon,
} from "lucide-react";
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
import { formatNumber } from "@/lib/utils";


const i18n = {
  pageTitle: {
    lo: "ລາຍງານການເກັບແຮ່ທາດປະຈຳເດືອນ",
    en: "Monthly Mineral Collection Report",
  },
  pageDesc: {
    lo: "ລາຍງານການເກັບ ແລະ ປະລິມານຂຸດຄົ້ນແຮ່ທາດ ສຳລັບແຕ່ລະເດືອນ",
    en: "Monthly collection and extraction volume reports for all mineral types",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbCalc: { lo: "ການຄຳນວນ", en: "Calculation" },
  breadcrumbCurrent: { lo: "ລາຍງານປະຈຳເດືອນ", en: "Monthly Report" },
  totalReports: { lo: "ລາຍງານທັງໝົດ", en: "Total Reports" },
  submitted: { lo: "ສົ່ງແລ້ວ", en: "Submitted" },
  pendingReview: { lo: "ລໍຖ້າກວດສອບ", en: "Pending Review" },
  overdue: { lo: "ເກີນກຳນົດ", en: "Overdue" },
  searchPlaceholder: { lo: "ຄົ້ນຫາລາຍງານ...", en: "Search reports..." },
  reportList: { lo: "ລາຍການລາຍງານ", en: "Report List" },
  collectionTrend: { lo: "ແນວໂນ້ມການເກັບແຮ່ທາດ", en: "Collection Trend" },
  month: { lo: "ເດືອນ", en: "Month" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  period: { lo: "ໄລຍະ", en: "Period" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  quantity: { lo: "ປະລິມານ", en: "Quantity" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  status: { lo: "ສະຖານະ", en: "Status" },
  submittedDate: { lo: "ວັນທີສົ່ງ", en: "Submitted Date" },
  approvedStatus: { lo: "ອະນຸມັດ", en: "Approved" },
  pendingStatus: { lo: "ລໍຖ້າ", en: "Pending" },
  overdueStatus: { lo: "ເກີນກຳນົດ", en: "Overdue" },
  download: { lo: "ດາວໂຫຼດ", en: "Download" },
  target: { lo: "ເປົ້າໝາຍ", en: "Target" },
  actual: { lo: "ຕົວຈິງ", en: "Actual" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const reportData = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    period: "ທ.ວ. 2025",
    mineral: "ທອງຄຳ",
    quantity: "450 kg",
    value: "$28,552,500",
    status: "approved",
    submittedDate: "2025-12-05",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    period: "ທ.ວ. 2025",
    mineral: "ທອງແດງ",
    quantity: "12,500 ໂຕນ",
    value: "$105,375,000",
    status: "approved",
    submittedDate: "2025-12-04",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    period: "ທ.ວ. 2025",
    mineral: "ທອງຄຳ/ທອງແດງ",
    quantity: "8,200 ໂຕນ",
    value: "$78,500,000",
    status: "pending",
    submittedDate: "2025-12-06",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    period: "ທ.ວ. 2025",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "45,000 ໂຕນ",
    value: "$5,085,000",
    status: "approved",
    submittedDate: "2025-12-03",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    period: "ພ.ຈ. 2025",
    mineral: "ຖ່ານຫີນ",
    quantity: "28,000 ໂຕນ",
    value: "$3,780,000",
    status: "overdue",
    submittedDate: "",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    period: "ທ.ວ. 2025",
    mineral: "ທອງຄຳ",
    quantity: "2,100 kg",
    value: "$133,350,000",
    status: "pending",
    submittedDate: "2025-12-07",
  },
];

const trendData = [
  { month: "ມ.ກ.", target: 85000, actual: 78500 },
  { month: "ກ.ພ.", target: 85000, actual: 82200 },
  { month: "ມີ.ນ.", target: 85000, actual: 71800 },
  { month: "ເມ.ສ.", target: 85000, actual: 92500 },
  { month: "ພ.ພ.", target: 85000, actual: 88100 },
  { month: "ມິ.ຖ.", target: 85000, actual: 95200 },
  { month: "ກ.ລ.", target: 85000, actual: 79800 },
  { month: "ສ.ຫ.", target: 85000, actual: 91500 },
  { month: "ກ.ຍ.", target: 85000, actual: 87200 },
  { month: "ຕ.ລ.", target: 85000, actual: 82800 },
  { month: "ພ.ຈ.", target: 85000, actual: 90500 },
  { month: "ທ.ວ.", target: 85000, actual: 86200 },
];

const kpiCards = [
  {
    id: "total",
    labelKey: "totalReports" as const,
    value: "156",
    icon: FileTextIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "submitted",
    labelKey: "submitted" as const,
    value: "142",
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
    labelKey: "pendingReview" as const,
    value: "11",
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "overdue",
    labelKey: "overdue" as const,
    value: "3",
    icon: CalendarIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

export default function MonthlyReportPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [search, setSearch] = useState("");

  const filtered = reportData.filter(
    (r) =>
      normalizeSearchText(r.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.mineral).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.period).includes(normalizeSearchText(search)),
  );

  const statusLabel = (s: string) => {
    if (s === "approved") return t(i18n.approvedStatus, language);
    if (s === "pending") return t(i18n.pendingStatus, language);
    return t(i18n.overdueStatus, language);
  };

  const statusVariant = (
    s: string,
  ): "default" | "secondary" | "destructive" => {
    if (s === "approved") return "default";
    if (s === "pending") return "secondary";
    return "destructive";
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-monthly-report"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-monthly-report"
        >
          <span>{t(i18n.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(i18n.breadcrumbCalc, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(i18n.breadcrumbCurrent, language)}
          </span>
        </div>

        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="text-page-title"
        >
          {t(i18n.pageTitle, language)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(i18n.pageDesc, language)}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-kpi-${card.id}`}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
                <div>
                  <p className="text-xs text-[#64748b]">
                    {t(i18n[card.labelKey], language)}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {card.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="card-trend-chart"
        >
          <h2 className="font-semibold text-[#1e293b] dark:text-white mb-4">
            {t(i18n.collectionTrend, language)}
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
              />
              <Tooltip formatter={(v: number) => v.toLocaleString()} />
              <Legend />
              <Bar
                dataKey="target"
                name={t(i18n.target, language)}
                fill="#e2e8f0"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="actual"
                name={t(i18n.actual, language)}
                fill="#4f46e5"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 space-y-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="card-report-list"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-semibold text-[#1e293b] dark:text-white">
              {t(i18n.reportList, language)}
            </h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  className="pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#2d3348] rounded-md text-sm bg-white dark:bg-[#1a1d2e] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                  placeholder={t(i18n.searchPlaceholder, language)}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  data-testid="input-search"
                />
              </div>
              <Button variant="outline" size="icon" data-testid="button-filter">
                <FilterIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.company, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.period, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.mineral, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.quantity, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.value, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.status, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9]"
                    data-testid={`row-report-${r.id}`}
                  >
                    <td className="py-2.5 px-3 text-[#1e293b] dark:text-white">{r.company}</td>
                    <td className="py-2.5 px-3 text-[#64748b]">{r.period}</td>
                    <td className="py-2.5 px-3 text-[#64748b]">{r.mineral}</td>
                    <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-white">
                      {formatNumber(r.quantity)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-white font-medium">
                      {r.value}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <Badge
                        variant={statusVariant(r.status)}
                        className="text-xs"
                      >
                        {statusLabel(r.status)}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {r.submittedDate && (
                        <Button
                          variant="ghost"
                          size="icon"
                          data-testid={`button-download-${r.id}`}
                        >
                          <DownloadIcon className="w-4 h-4" />
                        </Button>
                      )}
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
