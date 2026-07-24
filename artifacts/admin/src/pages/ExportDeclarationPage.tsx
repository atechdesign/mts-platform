import { useState, useMemo, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import {
  FileTextIcon,
  CheckCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  PlusIcon,
  XCircleIcon,
  SlidersHorizontalIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

const ED_PAGE_SIZE = 10;
function buildEDPages(total: number, current: number): (number | string)[] {
  const p: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) p.push(i);
  } else {
    p.push(1);
    if (current > 3) p.push("...");
    for (
      let i = Math.max(2, current - 1);
      i <= Math.min(total - 1, current + 1);
      i++
    )
      p.push(i);
    if (current < total - 2) p.push("...");
    p.push(total);
  }
  return p;
}
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ໃບແຈ້ງທັງໝົດ",
    labelEn: "Total Declarations",
    value: "1,856",
    change: "+145",
    up: true,
    icon: FileTextIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "cleared",
    labelLo: "ຜ່ານດ່ານ",
    labelEn: "Cleared",
    value: "1,712",
    change: "92.2%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າ NSW",
    labelEn: "Pending NSW",
    value: "98",
    change: "+15",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "rejected",
    labelLo: "ຖືກປະຕິເສດ",
    labelEn: "Rejected",
    value: "46",
    change: "-8",
    up: true,
    icon: XCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const CHART = [
  { m: "ມ.ກ.", mEn: "Jan", v: 280 },
  { m: "ກ.ພ.", mEn: "Feb", v: 310 },
  { m: "ມີ.ນ.", mEn: "Mar", v: 345 },
  { m: "ເມ.ສ.", mEn: "Apr", v: 298 },
  { m: "ພ.ພ.", mEn: "May", v: 362 },
  { m: "ມິ.ຖ.", mEn: "Jun", v: 335 },
];
const ROWS = [
  {
    id: 1,
    decId: "DEC-2026-1856",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "12.5 MT",
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    nsw: "SYNC",
    status: "cleared",
    date: "2026-03-14",
  },
  {
    id: 2,
    decId: "DEC-2026-1855",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "8,500 MT",
    gate: "ວັງຕາວ",
    gateEn: "Vangtao",
    nsw: "SYNC",
    status: "pending",
    date: "2026-03-13",
  },
  {
    id: 3,
    decId: "DEC-2026-1854",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "5,800 MT",
    gate: "ລາວບາວ",
    gateEn: "Lao Bao",
    nsw: "SYNC",
    status: "cleared",
    date: "2026-03-13",
  },
  {
    id: 4,
    decId: "DEC-2026-1853",
    company: "ລ້ານຊ້າງ",
    companyEn: "Lane Xang",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    qty: "2,200 MT",
    gate: "ນາພາວ",
    gateEn: "Naphao",
    nsw: "PENDING",
    status: "pending",
    date: "2026-03-12",
  },
  {
    id: 5,
    decId: "DEC-2026-1852",
    company: "ແຮ່ທາດລາວ",
    companyEn: "Lao Mineral",
    mineral: "ຊັ້ນລ່າງ",
    mineralEn: "Bauxite",
    qty: "15,000 MT",
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    nsw: "SYNC",
    status: "rejected",
    date: "2026-03-11",
  },
  {
    id: 6,
    decId: "DEC-2026-1851",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "8.2 MT",
    gate: "ທ່ານາແລ້ງ",
    gateEn: "Thanaleng",
    nsw: "SYNC",
    status: "cleared",
    date: "2026-03-10",
  },
];
const SB: Record<string, string> = {
  cleared: "bg-[#dcfce7] text-[#16a34a]",
  pending: "bg-[#fef3c7] text-[#d97706]",
  rejected: "bg-[#fef2f2] text-[#dc2626]",
};

export default function ExportDeclarationPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [showColSet, setShowColSet] = useState(false);
  const [colVis, setColVis] = useState({
    mineral: true,
    qty: true,
    gate: true,
    nsw: true,
    status: true,
    date: true,
  });
  const colSetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const rows = useMemo(
    () =>
      ROWS.filter(
        (r) =>
          !q.trim() ||
          normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
          r.decId.includes(q),
      ),
    [q],
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / ED_PAGE_SIZE));
  const pagedRows = rows.slice((page - 1) * ED_PAGE_SIZE, page * ED_PAGE_SIZE);
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-export-declaration"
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
            {isEn ? "Export Declaration" : "ໃບແຈ້ງ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Export Declaration Management" : "ການຈັດການໃບແຈ້ງສົ່ງອອກ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            98 {isEn ? "Pending" : "ລໍຖ້າ"}
          </Badge>
          <Button className="ml-auto gap-2 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white">
            <PlusIcon className="size-4" />
            {isEn ? "New Declaration" : "ໃໝ່"}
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
            {isEn ? "Monthly Declarations" : "ໃບແຈ້ງລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={CHART}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="v"
                name={isEn ? "Declarations" : "ໃບແຈ້ງ"}
                fill="#4f46e5"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Declaration Records" : "ລາຍການໃບແຈ້ງ"} ({rows.length})
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none "
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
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
                <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    ["mineral", "qty", "gate", "nsw", "status", "date"] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {isEn
                          ? {
                              mineral: "Mineral",
                              qty: "Qty",
                              gate: "Gate",
                              nsw: "NSW",
                              status: "Status",
                              date: "Date",
                            }[key]
                          : {
                              mineral: "ແຮ່ທາດ",
                              qty: "ປະລິມານ",
                              gate: "ດ່ານ",
                              nsw: "NSW",
                              status: "ສະຖານະ",
                              date: "ວັນທີ",
                            }[key]}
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
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f] text-[#64748b]">
                  <th className="text-left py-3 px-3 font-medium text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-3 font-medium text-xs">
                    ID
                  </th>
                  <th className="text-left py-3 px-3 font-medium text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Mineral" : "ແຮ່"}
                    </th>
                  )}
                  {colVis.qty && (
                    <th className="text-right py-3 px-3 font-medium text-xs">
                      {isEn ? "Qty" : "ປະລິມານ"}
                    </th>
                  )}
                  {colVis.gate && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Gate" : "ດ່ານ"}
                    </th>
                  )}
                  {colVis.nsw && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      NSW
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  {colVis.date && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Date" : "ວັນທີ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-3 font-medium text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((r, idx) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                  >
                    <td className="py-3 px-3 text-xs text-[#94a3b8]">
                      {(page - 1) * ED_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#64748b]">
                      {r.decId}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white text-xs">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    {colVis.mineral && (
                      <td className="py-3 px-3 text-center">
                        <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#92400e] text-[10px] px-2 py-0.5 rounded-full">
                          {isEn ? r.mineralEn : r.mineral}
                        </Badge>
                      </td>
                    )}
                    {colVis.qty && (
                      <td className="py-3 px-3 text-right text-xs text-[#64748b]">
                        {formatNumber(r.qty)}
                      </td>
                    )}
                    {colVis.gate && (
                      <td className="py-3 px-3 text-center text-xs text-[#64748b]">
                        {isEn ? r.gateEn : r.gate}
                      </td>
                    )}
                    {colVis.nsw && (
                      <td className="py-3 px-3 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${r.nsw === "SYNC" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fef3c7] text-[#d97706]"}`}
                        >
                          {r.nsw}
                        </Badge>
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-3 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${SB[r.status]}`}
                        >
                          {r.status === "cleared"
                            ? isEn
                              ? "Cleared"
                              : "ຜ່ານ"
                            : r.status === "pending"
                              ? isEn
                                ? "Pending"
                                : "ລໍຖ້າ"
                              : isEn
                                ? "Rejected"
                                : "ປະຕິເສດ"}
                        </Badge>
                      </td>
                    )}
                    {colVis.date && (
                      <td className="py-3 px-3 text-center text-xs text-[#64748b]">
                        {r.date}
                      </td>
                    )}
                    <td className="py-3 px-3">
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
            <span className="text-sm text-[#64748b]">
              {isEn
                ? `Showing ${rows.length > 0 ? (page - 1) * ED_PAGE_SIZE + 1 : 0}–${Math.min(page * ED_PAGE_SIZE, rows.length)} of ${rows.length}`
                : `ສະແດງ ${rows.length > 0 ? (page - 1) * ED_PAGE_SIZE + 1 : 0}–${Math.min(page * ED_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}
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
              {buildEDPages(totalPages, page).map((pg, i) =>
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
