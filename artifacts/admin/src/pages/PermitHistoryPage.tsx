import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  HistoryIcon,
  FileCheckIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  CalendarIcon,
  FilterIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ໃບ Permit ທັງໝົດ",
    labelEn: "All-Time Permits",
    value: "58,420",
    change: "+5.2%",
    up: true,
    icon: HistoryIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "ytd",
    labelLo: "ສະສົມປີນີ້",
    labelEn: "YTD (2026)",
    value: "5,842",
    change: "+18.4%",
    up: true,
    icon: FileCheckIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "avg-month",
    labelLo: "ສະເລ່ຍ/ເດືອນ",
    labelEn: "Avg Per Month",
    value: "486",
    change: "+32",
    up: true,
    icon: CalendarIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "companies",
    labelLo: "ບໍລິສັດ",
    labelEn: "Companies",
    value: "38",
    change: "+3",
    up: true,
    icon: FilterIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];
type ChartData = { m: string; mEn: string; v: number };

type RowData = {
  id: number;
  pId: string;
  company: string;
  companyEn: string;
  mineral: string;
  mineralEn: string;
  route: string;
  routeEn: string;
  issued: string;
  expired: string;
  status: string;
  outcome: string;
  outcomeEn: string;
};

const CHART: ChartData[] = [];
const ROWS: RowData[] = [];

export default function PermitHistoryPage() {
  const { data: historyResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/transport/permit-history"],
  });

  const CHART_DB: typeof CHART = historyResponse?.data?.CHART || CHART;
  const ROWS_DB: typeof ROWS = historyResponse?.data?.ROWS || ROWS;

  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const rows = ROWS_DB.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
      r.pId.includes(q),
  );
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-permit-history"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Movement Auth" : "ອະນຸຍາດ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Permit History" : "ປະຫວັດ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Transport Permit History" : "ປະຫວັດໃບ Permit ຂົນສົ່ງ"}
          </h1>
          <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] px-3 py-1 rounded-full text-xs">
            58,420 {isEn ? "All-time" : "ທັງໝົດ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            {isEn ? "Export" : "ດາວໂຫຼດ"}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((c) => {
            const I = c.icon;
            return (
              <Card
                key={c.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-[#64748b]">
                      {isEn ? c.labelEn : c.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {c.value}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <I className={`w-5 h-5 ${c.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                  <span className="text-sm font-medium text-[#16a34a]">
                    {c.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "2026 Monthly Permit Trend" : "Trend ໃບ Permit ປີ 2026"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={CHART_DB}>
              <defs>
                <linearGradient id="pgr2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="v"
                name={isEn ? "Permits" : "ໃບ"}
                stroke="#4f46e5"
                strokeWidth={2}
                fill="url(#pgr2)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Permit Records" : "ລາຍການ"}
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={isEn ? "Search permit / company..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-56 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">ID</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Mineral" : "ແຮ່"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Route" : "ເສັ້ນທາງ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Issued" : "ອອກ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Expired" : "ໝົດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Outcome" : "ຜົນ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                  >
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.pId}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white text-xs">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#92400e] text-[10px] px-1.5 py-0.5 rounded-full">
                        {isEn ? r.mineralEn : r.mineral}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.routeEn : r.route}
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                      {r.issued}
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                      {r.expired}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${r.outcome === "ຜ່ານ" || r.outcome === "Cleared" ? "bg-[#dcfce7] text-[#16a34a]" : r.outcome === "-" ? "bg-[#eef2ff] text-[#4f46e5]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                      >
                        {isEn ? r.outcomeEn : r.outcome}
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
