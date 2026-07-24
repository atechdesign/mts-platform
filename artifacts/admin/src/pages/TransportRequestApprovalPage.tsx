import { useState, useRef, useEffect } from "react";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ClipboardCheckIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  UserIcon,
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
    id: "total",
    labelLo: "ຄຳຮ້ອງທັງໝົດ",
    labelEn: "Total Requests",
    value: "3,245",
    change: "+215",
    up: true,
    icon: ClipboardCheckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "approved",
    labelLo: "ອະນຸມັດ",
    labelEn: "Approved",
    value: "2,924",
    change: "90.1%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າ",
    labelEn: "Awaiting Review",
    value: "82",
    change: "+18",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "rejected",
    labelLo: "ປະຕິເສດ",
    labelEn: "Rejected",
    value: "239",
    change: "-14",
    up: true,
    icon: XCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const CHART = [
  { m: "ມ.ກ.", mEn: "Jan", approved: 412, rejected: 28 },
  { m: "ກ.ພ.", mEn: "Feb", approved: 435, rejected: 32 },
  { m: "ມີ.ນ.", mEn: "Mar", approved: 468, rejected: 38 },
  { m: "ເມ.ສ.", mEn: "Apr", approved: 445, rejected: 35 },
  { m: "ພ.ພ.", mEn: "May", approved: 512, rejected: 42 },
  { m: "ມິ.ຖ.", mEn: "Jun", approved: 488, rejected: 40 },
];
const ROWS = [
  {
    id: 1,
    reqId: "TRA-2026-0082",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    qty: "22 MT",
    trucks: 1,
    route: "ຄຳມ່ວນ → ນາພາວ",
    routeEn: "Khammouane → NP",
    requestor: "ທ. ສົມສັກ",
    requestorEn: "Somsak",
    submitted: "2026-03-14 08:20",
    status: "pending",
    urgent: true,
  },
  {
    id: 2,
    reqId: "TRA-2026-0081",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "12.5 MT",
    trucks: 2,
    route: "ວຽງຈັນ → ທ່ານາແລ້ງ",
    routeEn: "VTE → Thanaleng",
    requestor: "ນ. ວັນນາ",
    requestorEn: "Vanna",
    submitted: "2026-03-14 07:45",
    status: "approved",
    urgent: false,
  },
  {
    id: 3,
    reqId: "TRA-2026-0080",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "85 MT",
    trucks: 3,
    route: "ບໍ່ → ລາວບາວ",
    routeEn: "Mine → Lao Bao",
    requestor: "ທ. ວ.ພ.",
    requestorEn: "V.P.",
    submitted: "2026-03-13 16:30",
    status: "approved",
    urgent: false,
  },
  {
    id: 4,
    reqId: "TRA-2026-0079",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "45 MT",
    trucks: 2,
    route: "ຊຳເໜືອ → ວັງຕາວ",
    routeEn: "Xieng K → VT",
    requestor: "Mr. Li",
    requestorEn: "Mr. Li",
    submitted: "2026-03-13 14:10",
    status: "pending",
    urgent: true,
  },
  {
    id: 5,
    reqId: "TRA-2026-0078",
    company: "ແຮ່ທາດລາວ",
    companyEn: "Lao Mineral",
    mineral: "ຊັ້ນລ່າງ",
    mineralEn: "Bauxite",
    qty: "120 MT",
    trucks: 4,
    route: "ອັດຕະປື → ວັງຕາວ",
    routeEn: "Attapeu → VT",
    requestor: "ທ. ບ.ທ.",
    requestorEn: "B.T.",
    submitted: "2026-03-13 11:25",
    status: "rejected",
    urgent: false,
  },
  {
    id: 6,
    reqId: "TRA-2026-0077",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    qty: "18 MT",
    trucks: 1,
    route: "ຄຳມ່ວນ → ນາພາວ",
    routeEn: "Khammouane → NP",
    requestor: "ທ. ສົມສັກ",
    requestorEn: "Somsak",
    submitted: "2026-03-12 09:00",
    status: "approved",
    urgent: false,
  },
];
const SB: Record<string, string> = {
  approved: "bg-[#dcfce7] text-[#16a34a]",
  pending: "bg-[#fef3c7] text-[#d97706]",
  rejected: "bg-[#fef2f2] text-[#dc2626]",
};

const TRA_PAGE_SIZE = 8;

export default function TransportRequestApprovalPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    mineral: true,
    qty: true,
    trucks: true,
    requestor: true,
    submitted: true,
    status: true,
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
    (r) =>
      (filter === "all" || r.status === filter) &&
      (!q.trim() ||
        normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
        r.reqId.includes(q)),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / TRA_PAGE_SIZE));
  const paged = rows.slice((page - 1) * TRA_PAGE_SIZE, page * TRA_PAGE_SIZE);
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-transport-request"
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
            {isEn ? "Approval Queue" : "ອະນຸມັດ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Transport Request Approval" : "ອະນຸມັດຄຳຮ້ອງຂົນສົ່ງ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            82 {isEn ? "Pending" : "ລໍຖ້າ"}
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
            {isEn
              ? "Monthly Approvals vs Rejections"
              : "ອະນຸມັດ vs ປະຕິເສດ ລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={CHART}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="approved"
                name={isEn ? "Approved" : "ອະນຸມັດ"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="rejected"
                name={isEn ? "Rejected" : "ປະຕິເສດ"}
                fill="#dc2626"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-approval-queue"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Approval Queue" : "ຄິວອະນຸມັດ"} ({rows.length})
            </h3>
            {["all", "pending", "approved", "rejected"].map((s) => (
              <button
                key={s}
                onClick={() => {
                  setFilter(s);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${filter === s ? "bg-[#4f46e5] text-white border-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348]"}`}
              >
                {s === "all"
                  ? isEn
                    ? "All"
                    : "ທັງໝົດ"
                  : s === "pending"
                    ? isEn
                      ? "Pending"
                      : "ລໍຖ້າ"
                    : s === "approved"
                      ? isEn
                        ? "Approved"
                        : "ອະນຸມັດ"
                      : isEn
                        ? "Rejected"
                        : "ປະຕິເສດ"}
              </button>
            ))}
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search..." : "ຄົ້ນ..."}
                className="h-9 pl-9 pr-3 w-44 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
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
                  {(
                    [
                      "mineral",
                      "qty",
                      "trucks",
                      "requestor",
                      "submitted",
                      "status",
                    ] as const
                  ).map((key) => (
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
                            qty: "ປະລິມານ",
                            trucks: "ລົດ",
                            requestor: "ຜູ້ຂໍ",
                            submitted: "ສົ່ງວັນທີ",
                            status: "ສະຖານະ",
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
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    ID
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Mineral" : "ແຮ່"}
                    </th>
                  )}
                  {colVis.qty && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Qty" : "ປລ"}
                    </th>
                  )}
                  {colVis.trucks && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Trucks" : "ລົດ"}
                    </th>
                  )}
                  {colVis.requestor && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Requestor" : "ຜູ້ຂໍ"}
                    </th>
                  )}
                  {colVis.submitted && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Submitted" : "ສົ່ງ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສ"}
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
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${r.urgent ? "bg-[#fef3c7]/10" : ""}`}
                    data-testid={`row-req-${r.id}`}
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(page - 1) * TRA_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.reqId}
                      {r.urgent && (
                        <span className="ml-1 text-[#dc2626] text-[9px]">
                          !
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white text-xs">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    {colVis.mineral && (
                      <td className="py-3 px-2 text-center">
                        <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#92400e] text-[10px] px-1.5 py-0.5 rounded-full">
                          {isEn ? r.mineralEn : r.mineral}
                        </Badge>
                      </td>
                    )}
                    {colVis.qty && (
                      <td className="py-3 px-2 text-right text-xs text-[#64748b]">
                        {formatNumber(r.qty)}
                      </td>
                    )}
                    {colVis.trucks && (
                      <td className="py-3 px-2 text-center text-[#64748b] text-xs">
                        {r.trucks}
                      </td>
                    )}
                    {colVis.requestor && (
                      <td className="py-3 px-2 text-xs text-[#64748b] flex items-center gap-1">
                        <UserIcon className="size-3" />
                        {isEn ? r.requestorEn : r.requestor}
                      </td>
                    )}
                    {colVis.submitted && (
                      <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                        {r.submitted}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-1.5 py-0.5 rounded-full ${SB[r.status]}`}
                        >
                          {r.status === "approved"
                            ? isEn
                              ? "Approved"
                              : "ອ"
                            : r.status === "pending"
                              ? isEn
                                ? "Pending"
                                : "ລໍ"
                              : isEn
                                ? "Rejected"
                                : "ປ"}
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * TRA_PAGE_SIZE + 1 : 0}–${Math.min(page * TRA_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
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
