import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  RefreshCwIcon,
  CheckCircleIcon,
  XCircleIcon,
  AlertTriangleIcon,
  LinkIcon,
  DatabaseIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  GlobeIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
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
} from "recharts";

const KPI_CARDS = [
  {
    id: "total-records",
    labelLo: "ບັນທຶກທັງໝົດ",
    labelEn: "Total Records Synced",
    value: 15840,
    change: "+342",
    up: true,
    icon: DatabaseIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "match-rate",
    labelLo: "ອັດຕາກົງກັນ",
    labelEn: "Match Rate",
    value: 98.7,
    change: "+0.3%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "mismatches",
    labelLo: "ຂໍ້ມູນບໍ່ກົງກັນ",
    labelEn: "Mismatches",
    value: 206,
    change: "-15",
    up: false,
    icon: AlertTriangleIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "last-sync",
    labelLo: "Sync ລ່າສຸດ",
    labelEn: "Last Sync",
    value: 0,
    change: "5 min ago",
    up: true,
    icon: RefreshCwIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];

const SYNC_TREND = [
  { month: "ມ.ກ.", monthEn: "Jan", matchRate: 97.2, records: 2400 },
  { month: "ກ.ພ.", monthEn: "Feb", matchRate: 97.5, records: 2550 },
  { month: "ມີ.ນ.", monthEn: "Mar", matchRate: 97.8, records: 2680 },
  { month: "ເມ.ສ.", monthEn: "Apr", matchRate: 98.1, records: 2720 },
  { month: "ພ.ພ.", monthEn: "May", matchRate: 98.4, records: 2800 },
  { month: "ມິ.ຖ.", monthEn: "Jun", matchRate: 98.7, records: 2690 },
];

const RECORDS = [
  {
    id: 1,
    docNo: "NSW-2026-001245",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    mtsValue: "$1,250,000",
    nswValue: "$1,250,000",
    match: true,
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    syncTime: "09:15:30",
  },
  {
    id: 2,
    docNo: "NSW-2026-001246",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mtsValue: "$2,800,000",
    nswValue: "$2,800,000",
    match: true,
    gate: "ລາວບາວ",
    gateEn: "Lao Bao",
    syncTime: "09:12:45",
  },
  {
    id: 3,
    docNo: "NSW-2026-001247",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    mtsValue: "$950,000",
    nswValue: "$920,000",
    match: false,
    gate: "ວັງຕາວ",
    gateEn: "Vangtao",
    syncTime: "09:08:12",
  },
  {
    id: 4,
    docNo: "NSW-2026-001248",
    company: "ບໍລິສັດ ເອໄອດີຊີ",
    companyEn: "AIDC Technology",
    mtsValue: "$680,000",
    nswValue: "$680,000",
    match: true,
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    syncTime: "08:55:20",
  },
  {
    id: 5,
    docNo: "NSW-2026-001249",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ",
    companyEn: "Lao Minerals Ltd",
    mtsValue: "$1,100,000",
    nswValue: "$1,080,000",
    match: false,
    gate: "ນາພາວ",
    gateEn: "Naphao",
    syncTime: "08:42:55",
  },
];

export function NswSyncPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [search, setSearch] = useState("");
  const filtered = RECORDS.filter(
    (r) =>
      !search.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.companyEn).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.docNo).includes(normalizeSearchText(search)),
  );

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-nsw-sync"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Customs" : "ພາສີ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "NSW A+ Sync" : "ເຊື່ອມຕໍ່ NSW A+"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1
            className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]"
            data-testid="heading"
          >
            {isEn ? "National Single Window A+ Sync" : "ເຊື່ອມຕໍ່ລະບົບ NSW A+"}
          </h1>
          <Badge className="bg-[#dcfce7] hover:bg-[#dcfce7] text-[#16a34a] px-3 py-1 rounded-full text-xs">
            <GlobeIcon className="size-3 mr-1 inline" />
            {isEn ? "Live" : "ເຊື່ອມຕໍ່ແລ້ວ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <RefreshCwIcon className="size-4" />
            <span>{isEn ? "Force Sync" : "Sync ທັນທີ"}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((c) => {
            const I = c.icon;
            return (
              <Card
                key={c.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
                data-testid={`card-${c.id}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#64748b]">
                      {isEn ? c.labelEn : c.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {c.id === "match-rate"
                        ? `${c.value}%`
                        : c.id === "last-sync"
                          ? isEn
                            ? "5 min ago"
                            : "5 ນາທີກ່ອນ"
                          : c.value.toLocaleString()}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <I className={`w-5 h-5 ${c.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingUpIcon
                    className={`w-4 h-4 ${c.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  />
                  <span
                    className={`text-sm font-medium ${c.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {c.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Match Rate Trend" : "ແນວໂນ້ມອັດຕາກົງກັນ"}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={SYNC_TREND}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "monthEn" : "month"}
                tick={{ fontSize: 12 }}
              />
              <YAxis domain={[96, 100]} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => `${v}%`} />
              <Line
                type="monotone"
                dataKey="matchRate"
                name={isEn ? "Match Rate %" : "ອັດຕາກົງກັນ %"}
                stroke="#4f46e5"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
          data-testid="table-nsw"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn
                ? "Data Comparison: MTS vs NSW"
                : "ສົມທຽບຂໍ້ມູນ: MTS vs NSW"}
            </h3>
            <div className="relative max-w-xs w-full">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                data-testid="input-search"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Doc No." : "ເລກເອກະສານ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "MTS Value" : "ມູນຄ່າ MTS"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "NSW Value" : "ມູນຄ່າ NSW"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Match" : "ກົງກັນ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Gate" : "ດ່ານ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Time" : "ເວລາ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors ${!r.match ? "bg-[#fef2f2]/50 dark:bg-[#dc2626]/5" : ""}`}
                    data-testid={`row-${r.id}`}
                  >
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.docNo}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                      {r.mtsValue}
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                      {r.nswValue}
                    </td>
                    <td className="py-3 px-2 text-center">
                      {r.match ? (
                        <CheckCircleIcon className="size-4 text-[#16a34a] mx-auto" />
                      ) : (
                        <XCircleIcon className="size-4 text-[#dc2626] mx-auto" />
                      )}
                    </td>
                    <td className="py-3 px-2 text-[#64748b]">
                      {isEn ? r.gateEn : r.gate}
                    </td>
                    <td className="py-3 px-2 text-center text-[#64748b] text-xs">
                      {r.syncTime}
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
