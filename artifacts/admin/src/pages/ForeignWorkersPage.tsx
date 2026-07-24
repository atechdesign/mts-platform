import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  UserIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  ClockIcon,
  SlidersHorizontalIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";

const FW_PAGE_SIZE = 10;
function buildFWPages(total: number, current: number): (number | string)[] {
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
import { useLanguage } from "@/lib/useLanguage";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { useForeignWorkersData } from "@/hooks/api/useHRData";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ແຮງງານຕ່າງຊາດທັງໝົດ",
    labelEn: "Total Foreign Workers",
    value: "1,183",
    change: "+42",
    up: true,
    icon: UserIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "valid",
    labelLo: "ໃບ Permit ໃຊ້ງານ",
    labelEn: "Valid Permits",
    value: "1,121",
    change: "94.8%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "expiring",
    labelLo: "ໃກ້ໝົດກຳໜົດ",
    labelEn: "Expiring Soon (90d)",
    value: "48",
    change: "+8",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "expired",
    labelLo: "ໝົດກຳໜົດ",
    labelEn: "Expired",
    value: "14",
    change: "-5",
    up: true,
    icon: AlertTriangleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];


const SB: Record<string, string> = {
  valid: "bg-[#dcfce7] text-[#16a34a]",
  expiring: "bg-[#fef3c7] text-[#d97706]",
  expired: "bg-[#fef2f2] text-[#dc2626]",
};

export default function ForeignWorkersPage() {
  const { data: hrResponse, isLoading, isError } = useForeignWorkersData();

  const PIE_DATA_DB: any[] = hrResponse?.data?.PIE_DATA || [];
  const BAR_DATA_DB: any[] = hrResponse?.data?.BAR_DATA || [];
  const ROWS_DB: any[] = hrResponse?.data?.ROWS || [];


  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [showColSet, setShowColSet] = useState(false);
  const [colVis, setColVis] = useState({
    nationality: true,
    company: true,
    role: true,
    permit: true,
    expires: true,
    status: true,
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
      ROWS_DB.filter(
        (r) =>
          !q.trim() ||
          normalizeSearchText(r.name).includes(normalizeSearchText(q)) ||
          r.wId.includes(q) ||
          normalizeSearchText(r.company).includes(normalizeSearchText(q)),
      ),
    [q],
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / FW_PAGE_SIZE));
  const pagedRows = rows.slice((page - 1) * FW_PAGE_SIZE, page * FW_PAGE_SIZE);

  if (isLoading) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6">
        <div className="h-8 w-64 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mb-6"></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-24 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <div className="h-64 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>
          <div className="h-64 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>
        </div>
        <div className="h-96 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6 flex items-center justify-center">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
          <AlertTriangleIcon className="w-6 h-6" />
          <div>
            <p className="font-bold">{isEn ? "Error Loading Data!" : "ເກີດຂໍ້ຜິດພາດ!"}</p>
            <p className="text-sm">{isEn ? "Could not fetch foreign workers data, please try again later." : "ບໍ່ສາມາດດຶງຂໍ້ມູນແຮງງານຕ່າງຊາດໄດ້, ກະລຸນາລອງໃໝ່ພາຍຫຼັງ."}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-foreign-workers"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Workforce" : "ບຸກຄະລາກອນ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Foreign Workers" : "ຕ່າງຊາດ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Foreign Worker Registry" : "ທະບຽນແຮງງານຕ່າງຊາດ"}
          </h1>
          <Badge className="bg-[#fef2f2] hover:bg-[#fef2f2] text-[#dc2626] px-3 py-1 rounded-full text-xs">
            14 {isEn ? "Expired" : "ໝົດ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            {isEn ? "Export" : "ສົ່ງອອກ"}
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
                    className={`w-4 h-4 ${c.up ? "text-[#16a34a]" : "text-[#d97706]"}`}
                  />
                  <span
                    className={`text-sm font-medium ${c.up ? "text-[#16a34a]" : "text-[#d97706]"}`}
                  >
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
              {isEn ? "By Nationality" : "ຕາມສັນຊາດ"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={PIE_DATA_DB}
                  dataKey="value"
                  nameKey={isEn ? "nameEn" : "name"}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, percent }) =>
                    `${(percent * 100).toFixed(0)}%`
                  }
                >
                  {PIE_DATA_DB.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend
                  formatter={(_, e: any) =>
                    isEn ? e.payload.nameEn : e.payload.name
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "By Company" : "ຕາມບໍລິສັດ"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={BAR_DATA_DB}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="v"
                  name={isEn ? "Workers" : "ຄົນ"}
                  fill="#4f46e5"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Worker List" : "ລາຍຊື່ແຮງງານ"} ({rows.length})
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search name / ID..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-56 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none "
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
                    [
                      "nationality",
                      "company",
                      "role",
                      "permit",
                      "expires",
                      "status",
                    ] as const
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
                              nationality: "Nationality",
                              company: "Company",
                              role: "Role",
                              permit: "Permit",
                              expires: "Expires",
                              status: "Status",
                            }[key]
                          : {
                              nationality: "ສັນຊາດ",
                              company: "ບໍລິສັດ",
                              role: "ຕຳແໜ່ງ",
                              permit: "ໃບອະນຸຍາດ",
                              expires: "ໝົດ",
                              status: "ສະຖານະ",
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
                    {isEn ? "Name" : "ຊື່"}
                  </th>
                  {colVis.nationality && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Nationality" : "ສັນຊາດ"}
                    </th>
                  )}
                  {colVis.company && (
                    <th className="text-left py-3 px-3 font-medium text-xs">
                      {isEn ? "Company" : "ບໍລິສັດ"}
                    </th>
                  )}
                  {colVis.role && (
                    <th className="text-left py-3 px-3 font-medium text-xs">
                      {isEn ? "Role" : "ຕຳແໜ່ງ"}
                    </th>
                  )}
                  {colVis.permit && (
                    <th className="text-left py-3 px-3 font-medium text-xs">
                      {isEn ? "Permit" : "ໃບ"}
                    </th>
                  )}
                  {colVis.expires && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Expires" : "ໝົດ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-3 font-medium text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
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
                      {(page - 1) * FW_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#64748b]">
                      {r.wId}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white text-xs">
                      {r.name}
                    </td>
                    {colVis.nationality && (
                      <td className="py-3 px-3 text-center">
                        <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] text-[10px] px-2 py-0.5 rounded-full">
                          {isEn ? r.nationalityEn : r.nationality}
                        </Badge>
                      </td>
                    )}
                    {colVis.company && (
                      <td className="py-3 px-3 text-[#64748b] text-xs">
                        {isEn ? r.companyEn : r.company}
                      </td>
                    )}
                    {colVis.role && (
                      <td className="py-3 px-3 text-[#64748b] text-xs">
                        {isEn ? r.roleEn : r.role}
                      </td>
                    )}
                    {colVis.permit && (
                      <td className="py-3 px-3 font-mono text-xs text-[#64748b]">
                        {r.permit}
                      </td>
                    )}
                    {colVis.expires && (
                      <td className="py-3 px-3 text-center text-[#64748b] text-xs">
                        {r.expires}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-3 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${SB[r.status]}`}
                        >
                          {r.status === "valid"
                            ? isEn
                              ? "Valid"
                              : "ໃຊ້ງານ"
                            : r.status === "expiring"
                              ? isEn
                                ? "Expiring"
                                : "ໃກ້ໝົດ"
                              : isEn
                                ? "Expired"
                                : "ໝົດ"}
                        </Badge>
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
                ? `Showing ${rows.length > 0 ? (page - 1) * FW_PAGE_SIZE + 1 : 0}–${Math.min(page * FW_PAGE_SIZE, rows.length)} of ${rows.length}`
                : `ສະແດງ ${rows.length > 0 ? (page - 1) * FW_PAGE_SIZE + 1 : 0}–${Math.min(page * FW_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}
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
              {buildFWPages(totalPages, page).map((pg, i) =>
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
