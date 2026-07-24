import { useState, useRef, useEffect } from "react";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  PackageIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  BarChart3Icon,
  ArrowUpIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
  Legend,
  BarChart,
  Bar,
} from "recharts";

const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ລວມສົ່ງອອກ (ໂຕນ)",
    labelEn: "Total Export Volume (MT)",
    value: "1,842,500",
    change: "+12.1%",
    up: true,
    icon: PackageIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "gold",
    labelLo: "ຄຳ (ໂຕນ)",
    labelEn: "Gold (MT)",
    value: "128.4",
    change: "+8.5%",
    up: true,
    icon: TrendingUpIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "copper",
    labelLo: "ທອງແດງ (ໂຕນ)",
    labelEn: "Copper (MT)",
    value: "1,240,800",
    change: "+15.2%",
    up: true,
    icon: BarChart3Icon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "tin",
    labelLo: "ດີບຸກ (ໂຕນ)",
    labelEn: "Tin (MT)",
    value: "48,200",
    change: "+6.8%",
    up: true,
    icon: ArrowUpIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];
const TREND = [
  { m: "ມ.ກ.", mEn: "Jan", gold: 18.2, copper: 182, tin: 6.8 },
  { m: "ກ.ພ.", mEn: "Feb", gold: 19.5, copper: 196, tin: 7.2 },
  { m: "ມີ.ນ.", mEn: "Mar", gold: 22.4, copper: 215, tin: 8.1 },
  { m: "ເມ.ສ.", mEn: "Apr", gold: 20.1, copper: 198, tin: 7.5 },
  { m: "ພ.ພ.", mEn: "May", gold: 24.8, copper: 228, tin: 9.2 },
  { m: "ມິ.ຖ.", mEn: "Jun", gold: 23.4, copper: 222, tin: 8.8 },
];
const BY_COMPANY = [
  { c: "ພູເບ້ຍ", cEn: "Phu Bia", v: 845200 },
  { c: "ຊີໂນ ລາວ", cEn: "Sino Lao", v: 582000 },
  { c: "ລາວ ໂກນ", cEn: "Lao Gold", v: 285600 },
  { c: "ລ້ານຊ້າງ", cEn: "Lane Xang", v: 182400 },
  { c: "ອື່ນໆ", cEn: "Others", v: 147300 },
];
const ROWS = [
  {
    id: 1,
    month: "2026-03",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    volume: "215,000 MT",
    value: "$1,978,000,000",
    dest: "ໄທ",
    destEn: "Thailand",
    yoy: "+15.2%",
  },
  {
    id: 2,
    month: "2026-03",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    volume: "22.4 MT",
    value: "$1,303,680,000",
    dest: "ຮ່ອງກົງ",
    destEn: "Hong Kong",
    yoy: "+8.5%",
  },
  {
    id: 3,
    month: "2026-03",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    volume: "145,000 MT",
    value: "$1,321,000,000",
    dest: "ຈີນ",
    destEn: "China",
    yoy: "+18.4%",
  },
  {
    id: 4,
    month: "2026-03",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    volume: "8,100 MT",
    value: "$208,980,000",
    dest: "ມາເລເຊຍ",
    destEn: "Malaysia",
    yoy: "+6.8%",
  },
  {
    id: 5,
    month: "2026-02",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    volume: "196,000 MT",
    value: "$1,803,200,000",
    dest: "ໄທ",
    destEn: "Thailand",
    yoy: "+12.0%",
  },
];

const SV_PAGE_SIZE = 8;

export default function SalesVolumePage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    mineral: true,
    volume: true,
    value: true,
    dest: true,
    yoy: true,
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
  const rows = ROWS.filter(
    (r) => !q.trim() || normalizeSearchText(r.company).includes(normalizeSearchText(q)),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / SV_PAGE_SIZE));
  const paged = rows.slice((page - 1) * SV_PAGE_SIZE, page * SV_PAGE_SIZE);
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-sales-volume"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Sales Mgmt" : "ການຂາຍ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Sales Volume" : "ປະລິມານ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Mineral Sales Volume Records" : "ບັນທຶກປະລິມານຂາຍ"}
          </h1>
          <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] px-3 py-1 rounded-full text-xs">
            1,842,500 MT {isEn ? "YTD" : "ສະສົມ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            {isEn ? "Export CSV" : "ດາວໂຫຼດ"}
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Monthly Volume Trend (000 MT)"
                : "Trend ປະລິມານ (000 ໂຕນ)"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={TREND}>
                <defs>
                  <linearGradient id="vgr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="copper"
                  name={isEn ? "Copper(000T)" : "ທອງແດງ"}
                  stroke="#0891b2"
                  fill="url(#vgr)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "YTD by Company (000 MT)" : "ສະສົມຕາມບໍລິສັດ"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={BY_COMPANY} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis
                  dataKey={isEn ? "cEn" : "c"}
                  type="category"
                  tick={{ fontSize: 10 }}
                  width={70}
                />
                <Tooltip />
                <Bar
                  dataKey="v"
                  name="MT"
                  fill="#4f46e5"
                  radius={[0, 3, 3, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Volume Records" : "ລາຍການ"} ({rows.length})
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search company..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">ຖັນ</span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(["mineral", "volume", "value", "dest", "yoy"] as const).map(
                    (key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVis((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              mineral: "ແຮ່ທາດ",
                              volume: "ປະລິມານ",
                              value: "ມູນຄ່າ",
                              dest: "ປາຍທາງ",
                              yoy: "YoY",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVis[key] && (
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
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Month" : "ເດືອນ"}
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Mineral" : "ແຮ່"}
                    </th>
                  )}
                  {colVis.volume && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Volume" : "ປະລິມານ"}
                    </th>
                  )}
                  {colVis.value && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Value" : "ມູນຄ່າ"}
                    </th>
                  )}
                  {colVis.dest && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Dest" : "ປາຍທາງ"}
                    </th>
                  )}
                  {colVis.yoy && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      YoY
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r, idx) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(page - 1) * SV_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {r.month}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    {colVis.mineral && (
                      <td className="py-3 px-2 text-center">
                        <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#92400e] text-[10px] px-2 py-0.5 rounded-full">
                          {isEn ? r.mineralEn : r.mineral}
                        </Badge>
                      </td>
                    )}
                    {colVis.volume && (
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {formatNumber(r.volume)}
                      </td>
                    )}
                    {colVis.value && (
                      <td className="py-3 px-2 text-right font-semibold text-[#16a34a]">
                        {r.value}
                      </td>
                    )}
                    {colVis.dest && (
                      <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                        {isEn ? r.destEn : r.dest}
                      </td>
                    )}
                    {colVis.yoy && (
                      <td className="py-3 px-2 text-center">
                        <Badge className="bg-[#dcfce7] hover:bg-[#dcfce7] text-[#16a34a] text-[10px] px-2 py-0.5 rounded-full">
                          {r.yoy}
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * SV_PAGE_SIZE + 1 : 0}–${Math.min(page * SV_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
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
                  className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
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
