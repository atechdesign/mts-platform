import { useState, useMemo, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ShieldAlertIcon,
  XCircleIcon,
  CheckCircleIcon,
  SearchIcon,
  DownloadIcon,
  TruckIcon,
  UserIcon,
  ClockIcon,
  TrendingUpIcon,
  AlertTriangleIcon,
  FileTextIcon,
  SlidersHorizontalIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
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

const KPI_CARDS = [
  {
    id: "total-logs",
    labelLo: "ບັນທຶກທັງໝົດ",
    labelEn: "Total Enforcement Logs",
    value: 2458,
    change: "+84",
    up: true,
    icon: FileTextIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "rejections",
    labelLo: "ຕີກັບ",
    labelEn: "Rejections (Sent Back)",
    value: 186,
    change: "+12",
    up: true,
    icon: XCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
  {
    id: "cleared",
    labelLo: "ຜ່ານແລ້ວ",
    labelEn: "Cleared",
    value: 2272,
    change: "+72",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "avg-time",
    labelLo: "ເວລາສະເລ່ຍ",
    labelEn: "Avg. Processing Time",
    value: 0,
    change: "12.4 min",
    up: true,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
];

const MONTHLY_DATA = [
  { month: "ມ.ກ.", monthEn: "Jan", cleared: 360, rejected: 28 },
  { month: "ກ.ພ.", monthEn: "Feb", cleared: 380, rejected: 25 },
  { month: "ມີ.ນ.", monthEn: "Mar", cleared: 395, rejected: 32 },
  { month: "ເມ.ສ.", monthEn: "Apr", cleared: 370, rejected: 30 },
  { month: "ພ.ພ.", monthEn: "May", cleared: 400, rejected: 35 },
  { month: "ມິ.ຖ.", monthEn: "Jun", cleared: 367, rejected: 36 },
];

const RECORDS = [
  {
    id: 1,
    logNo: "ENF-2026-0892",
    truck: "ທ 4521 ນຄ",
    truckEn: "T-4521-NK",
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    action: "rejected",
    reason: "ນ້ຳໜັກເກີນ 3.2 ໂຕນ",
    reasonEn: "Overweight by 3.2 tons",
    officer: "ສົມສັກ ພ.",
    officerEn: "Somsak P.",
    time: "09:45:12",
    date: "2026-03-14",
  },
  {
    id: 2,
    logNo: "ENF-2026-0891",
    truck: "ທ 8834 ວທ",
    truckEn: "T-8834-VT",
    gate: "ລາວບາວ",
    gateEn: "Lao Bao",
    action: "cleared",
    reason: "-",
    reasonEn: "-",
    officer: "ບຸນມີ ດ.",
    officerEn: "Bounmi D.",
    time: "09:32:08",
    date: "2026-03-14",
  },
  {
    id: 3,
    logNo: "ENF-2026-0890",
    truck: "ທ 2201 ສວ",
    truckEn: "T-2201-SV",
    gate: "ວັງຕາວ",
    gateEn: "Vangtao",
    action: "rejected",
    reason: "ໃບຊຳລະບໍ່ຖືກຕ້ອງ",
    reasonEn: "Invalid payment receipt",
    officer: "ຄຳຜົນ ສ.",
    officerEn: "Khampone S.",
    time: "09:18:55",
    date: "2026-03-14",
  },
  {
    id: 4,
    logNo: "ENF-2026-0889",
    truck: "ທ 5567 ຂມ",
    truckEn: "T-5567-KM",
    gate: "ນາພາວ",
    gateEn: "Naphao",
    action: "cleared",
    reason: "-",
    reasonEn: "-",
    officer: "ວິໄລ ພ.",
    officerEn: "Vilai P.",
    time: "09:05:30",
    date: "2026-03-14",
  },
  {
    id: 5,
    logNo: "ENF-2026-0888",
    truck: "ທ 9912 ຈປ",
    truckEn: "T-9912-CP",
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    action: "rejected",
    reason: "ເອກະສານໝົດອາຍຸ",
    reasonEn: "Expired documentation",
    officer: "ສົມສັກ ພ.",
    officerEn: "Somsak P.",
    time: "08:48:22",
    date: "2026-03-14",
  },
  {
    id: 6,
    logNo: "ENF-2026-0887",
    truck: "ທ 3345 ສວ",
    truckEn: "T-3345-SV",
    gate: "ລາວບາວ",
    gateEn: "Lao Bao",
    action: "cleared",
    reason: "-",
    reasonEn: "-",
    officer: "ບຸນມີ ດ.",
    officerEn: "Bounmi D.",
    time: "08:35:10",
    date: "2026-03-14",
  },
];

const COLS = [
  { key: "logNo", label: "ເລກບັນທຶກ", labelEn: "Log No." },
  { key: "truck", label: "ລົດ", labelEn: "Truck" },
  { key: "gate", label: "ດ່ານ", labelEn: "Gate" },
  { key: "action", label: "ການດຳເນີນ", labelEn: "Action" },
  { key: "reason", label: "ເຫດຜົນ", labelEn: "Reason" },
  { key: "officer", label: "ເຈົ້າໜ້າທີ່", labelEn: "Officer" },
  { key: "time", label: "ເວລາ", labelEn: "Time" },
];

const PAGE_SIZE = 10;

function initColVis(cols: { key: string }[]) {
  const r: Record<string, boolean> = {};
  cols.forEach((c) => {
    r[c.key] = true;
  });
  return r;
}

function buildPageNumbers(total: number, current: number): (number | string)[] {
  const pages: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (current > 3) pages.push("...");
    for (
      let i = Math.max(2, current - 1);
      i <= Math.min(total - 1, current + 1);
      i++
    )
      pages.push(i);
    if (current < total - 2) pages.push("...");
    pages.push(total);
  }
  return pages;
}

export function EnforcementLogPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState<Record<string, boolean>>(
    initColVis(COLS),
  );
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

  const filtered = useMemo(() => {
    let data = RECORDS;
    if (actionFilter !== "all")
      data = data.filter((r) => r.action === actionFilter);
    if (search.trim()) {
      const q = normalizeSearchText(search);
      data = data.filter(
        (r) =>
          normalizeSearchText(r.truck).includes(q) ||
          normalizeSearchText(r.truckEn).includes(q) ||
          normalizeSearchText(r.logNo).includes(q) ||
          normalizeSearchText(r.gate).includes(q) ||
          normalizeSearchText(r.gateEn).includes(q),
      );
    }
    return data;
  }, [search, actionFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageNumbers = useMemo(
    () => buildPageNumbers(totalPages, page),
    [totalPages, page],
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-enforcement-log"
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
            {isEn ? "Enforcement Log" : "ບັນທຶກການບັງຄັບໃຊ້"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1
            className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]"
            data-testid="heading"
          >
            {isEn ? "Gate Enforcement Log" : "ບັນທຶກການບັງຄັບໃຊ້ປະຈຳດ່ານ"}
          </h1>
          <Badge className="bg-[#fef2f2] hover:bg-[#fef2f2] text-[#dc2626] px-3 py-1 rounded-full text-xs">
            {formatNumber(KPI_CARDS[1].value)} {isEn ? "Rejections" : "ຕີກັບ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            <span>{isEn ? "Export" : "ສົ່ງອອກ"}</span>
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
                      {c.id === "avg-time"
                        ? isEn
                          ? "12.4 min"
                          : "12.4 ນາທີ"
                        : c.value.toLocaleString()}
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
            {isEn ? "Monthly Clearance vs Rejection" : "ຜ່ານ vs ຕີກັບ ລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={MONTHLY_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "monthEn" : "month"}
                tick={{ fontSize: 12 }}
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="cleared"
                name={isEn ? "Cleared" : "ຜ່ານ"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="rejected"
                name={isEn ? "Rejected" : "ຕີກັບ"}
                fill="#dc2626"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
          data-testid="table-logs"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  isEn
                    ? "Search truck, log, gate..."
                    : "ຄົ້ນຫາລົດ, ບັນທຶກ, ດ່ານ..."
                }
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                data-testid="input-search"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] dark:text-[#94a3b8] focus:outline-none cursor-pointer"
              >
                <option value="all">{isEn ? "All Actions" : "ທັງໝົດ"}</option>
                <option value="cleared">{isEn ? "Cleared" : "ຜ່ານ"}</option>
                <option value="rejected">{isEn ? "Rejected" : "ຕີກັບ"}</option>
              </select>
              <div className="relative" ref={colSetRef}>
                <Button
                  variant="outline"
                  className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColSet((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">
                    {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                  </span>
                </Button>
                {showColSet && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                    <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                        {isEn ? "Column Settings" : "ຕັ້ງຄ່າຖັນ"}
                      </p>
                    </div>
                    <div className="py-1">
                      {COLS.map((col) => (
                        <button
                          key={col.key}
                          onClick={() =>
                            setColVis((prev) => ({
                              ...prev,
                              [col.key]: !prev[col.key],
                            }))
                          }
                          className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <span className="text-sm text-[#1e293b] dark:text-white ">
                            {isEn ? col.labelEn : col.label}
                          </span>
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[col.key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                          >
                            {colVis[col.key] && (
                              <span className="text-white text-[10px] font-bold">
                                ✓
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm ">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#12141f]">
                  <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs w-10">
                    ລຳດັບ
                  </th>
                  {colVis.logNo && (
                    <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Log No." : "ເລກບັນທຶກ"}
                    </th>
                  )}
                  {colVis.truck && (
                    <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Truck" : "ລົດ"}
                    </th>
                  )}
                  {colVis.gate && (
                    <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Gate" : "ດ່ານ"}
                    </th>
                  )}
                  {colVis.action && (
                    <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Action" : "ການດຳເນີນ"}
                    </th>
                  )}
                  {colVis.reason && (
                    <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Reason" : "ເຫດຜົນ"}
                    </th>
                  )}
                  {colVis.officer && (
                    <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Officer" : "ເຈົ້າໜ້າທີ່"}
                    </th>
                  )}
                  {colVis.time && (
                    <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Time" : "ເວລາ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 text-center text-sm text-[#94a3b8] "
                    >
                      {isEn ? "No records found" : "ບໍ່ພົບຂໍ້ມູນ"}
                    </td>
                  </tr>
                )}
                {paged.map((r, index) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors`}
                    data-testid={`row-${r.id}`}
                  >
                    <td className="py-3 px-2 text-xs text-[#94a3b8]">
                      {(page - 1) * PAGE_SIZE + index + 1}
                    </td>
                    {colVis.logNo && (
                      <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                        {r.logNo}
                      </td>
                    )}
                    {colVis.truck && (
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        <div className="flex items-center gap-1">
                          <TruckIcon className="size-3.5 text-[#64748b] shrink-0" />
                          {isEn ? r.truckEn : r.truck}
                        </div>
                      </td>
                    )}
                    {colVis.gate && (
                      <td className="py-3 px-2 text-[#64748b]">
                        {isEn ? r.gateEn : r.gate}
                      </td>
                    )}
                    {colVis.action && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${r.action === "cleared" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                        >
                          {r.action === "cleared"
                            ? isEn
                              ? "Cleared"
                              : "ຜ່ານ"
                            : isEn
                              ? "Rejected"
                              : "ຕີກັບ"}
                        </Badge>
                      </td>
                    )}
                    {colVis.reason && (
                      <td className="py-3 px-2 text-[#64748b] text-xs">
                        {isEn ? r.reasonEn : r.reason}
                      </td>
                    )}
                    {colVis.officer && (
                      <td className="py-3 px-2 text-[#64748b]">
                        <div className="flex items-center gap-1">
                          <UserIcon className="size-3.5 shrink-0" />
                          {isEn ? r.officerEn : r.officer}
                        </div>
                      </td>
                    )}
                    {colVis.time && (
                      <td className="py-3 px-2 text-center text-[#64748b] text-xs">
                        {r.time}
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
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">ແກ້ໄຂ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 rounded-lg text-xs"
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
            <span className="text-sm text-[#64748b] ">
              {isEn
                ? `Showing ${filtered.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–${Math.min(page * PAGE_SIZE, filtered.length)} of ${filtered.length}`
                : `ສະແດງ ${filtered.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–${Math.min(page * PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {pageNumbers.map((pg, i) =>
                typeof pg === "string" ? (
                  <span key={`d${i}`} className="px-1 text-[#94a3b8] text-xs">
                    ...
                  </span>
                ) : (
                  <Button
                    key={pg}
                    variant={pg === page ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                    onClick={() => setPage(pg)}
                  >
                    {pg}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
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
