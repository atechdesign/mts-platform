import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  UsersIcon,
  TargetIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  CheckSquareIcon,
  ClockIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
  LineChart,
  Line,
} from "recharts";

const KPI_CARDS = [
  {
    id: "required",
    labelLo: "ຈຳນວນທີ່ຕ້ອງການ",
    labelEn: "Required Headcount",
    value: "5,200",
    change: "+150",
    up: true,
    icon: TargetIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "filled",
    labelLo: "ຕຳແໜ່ງທີ່ຕື່ມ",
    labelEn: "Positions Filled",
    value: "4,825",
    change: "92.8%",
    up: true,
    icon: CheckSquareIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "vacant",
    labelLo: "ຕຳແໜ່ງຫວ່າງ",
    labelEn: "Vacancies",
    value: "375",
    change: "-28",
    up: true,
    icon: UsersIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "turnover",
    labelLo: "ອັດຕາລາອອກ",
    labelEn: "Turnover Rate",
    value: "4.2%",
    change: "-0.8%",
    up: true,
    icon: ClockIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
];
const TREND = [
  { m: "ມ.ກ.", mEn: "Jan", actual: 4620, required: 4900 },
  { m: "ກ.ພ.", mEn: "Feb", actual: 4680, required: 4950 },
  { m: "ມີ.ນ.", mEn: "Mar", actual: 4750, required: 5000 },
  { m: "ເມ.ສ.", mEn: "Apr", actual: 4790, required: 5050 },
  { m: "ພ.ພ.", mEn: "May", actual: 4810, required: 5150 },
  { m: "ມິ.ຖ.", mEn: "Jun", actual: 4825, required: 5200 },
];
const DEPT_DATA = [
  { dept: "ຂຸດຄົ້ນ", deptEn: "Mining Ops", filled: 1240, vacant: 110 },
  { dept: "ວິສະວະກຳ", deptEn: "Engineering", filled: 680, vacant: 45 },
  { dept: "ຄວາມປອດໄພ", deptEn: "Safety", filled: 420, vacant: 30 },
  { dept: "ການຂົນສົ່ງ", deptEn: "Transport", filled: 560, vacant: 80 },
  { dept: "ການເງິນ/HR", deptEn: "Finance/HR", filled: 380, vacant: 20 },
  { dept: "ອື່ນໆ", deptEn: "Others", filled: 1545, vacant: 90 },
];
const PLANS = [
  {
    id: 1,
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    dept: "ວິສະວະກຳ",
    deptEn: "Engineering",
    need: 25,
    deadline: "2026-Q2",
    status: "approved",
  },
  {
    id: 2,
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    dept: "ຂຸດຄົ້ນ",
    deptEn: "Mining Ops",
    need: 40,
    deadline: "2026-Q2",
    status: "pending",
  },
  {
    id: 3,
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    dept: "ຄວາມປອດໄພ",
    deptEn: "Safety",
    need: 12,
    deadline: "2026-Q3",
    status: "approved",
  },
  {
    id: 4,
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    dept: "ການຂົນສົ່ງ",
    deptEn: "Transport",
    need: 30,
    deadline: "2026-Q2",
    status: "pending",
  },
  {
    id: 5,
    company: "ແຮ່ທາດລາວ",
    companyEn: "Lao Mineral",
    dept: "ການເງິນ",
    deptEn: "Finance",
    need: 5,
    deadline: "2026-Q3",
    status: "approved",
  },
];

const WP_PAGE_SIZE = 8;

export default function WorkforcePlanningPage() {
  const { data: hrResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/hr/workforce-planning"],
  });

  const TREND_DATA: typeof TREND = hrResponse?.data?.TREND || TREND;
  const DEPT_STATS: typeof DEPT_DATA = hrResponse?.data?.DEPT_DATA || DEPT_DATA;
  const PLANS_DATA: typeof PLANS = hrResponse?.data?.PLANS || PLANS;


  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    dept: true,
    need: true,
    deadline: true,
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

  const rows = PLANS_DATA.filter(
    (r) => !q.trim() || normalizeSearchText(r.company).includes(normalizeSearchText(q)),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / WP_PAGE_SIZE));
  const paged = rows.slice((page - 1) * WP_PAGE_SIZE, page * WP_PAGE_SIZE);
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-workforce-planning"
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
            {isEn ? "Planning" : "ວາງແຜນ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Workforce Planning" : "ແຜນກຳລັງແຮງງານ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            375 {isEn ? "Vacancies" : "ຕຳແໜ່ງຫວ່າງ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            {isEn ? "Report" : "ລາຍງານ"}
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
              {isEn ? "Headcount Trend" : "Trend ກຳລັງແຮງງານ"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={TREND_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[4500, 5300]} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name={isEn ? "Actual" : "ຕົວຈິງ"}
                  stroke="#4f46e5"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="required"
                  name={isEn ? "Required" : "ຕ້ອງການ"}
                  stroke="#d97706"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "By Department" : "ຕາມພະແນກ"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={DEPT_STATS} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis
                  dataKey={isEn ? "deptEn" : "dept"}
                  type="category"
                  tick={{ fontSize: 10 }}
                  width={80}
                />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="filled"
                  name={isEn ? "Filled" : "ຕື່ມ"}
                  fill="#4f46e5"
                  stackId="a"
                />
                <Bar
                  dataKey="vacant"
                  name={isEn ? "Vacant" : "ຫວ່າງ"}
                  fill="#fbbf24"
                  stackId="a"
                  radius={[0, 2, 2, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Hiring Plans" : "ແຜນຮັບພະນັກງານ"} ({formatNumber(rows.length)})
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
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
                  {(["dept", "need", "deadline", "status"] as const).map(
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
                              dept: "ພະແນກ",
                              need: "ຕ້ອງການ",
                              deadline: "ກຳໜົດ",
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
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.dept && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Department" : "ພະແນກ"}
                    </th>
                  )}
                  {colVis.need && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Needed" : "ຕ້ອງການ"}
                    </th>
                  )}
                  {colVis.deadline && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Deadline" : "ກຳໜົດ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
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
                      {(page - 1) * WP_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    {colVis.dept && (
                      <td className="py-3 px-2 text-[#64748b] text-xs">
                        {isEn ? r.deptEn : r.dept}
                      </td>
                    )}
                    {colVis.need && (
                      <td className="py-3 px-2 text-center font-bold text-[#4f46e5]">
                        {formatNumber(r.need)}
                      </td>
                    )}
                    {colVis.deadline && (
                      <td className="py-3 px-2 text-center text-[#64748b] text-xs">
                        {r.deadline}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${r.status === "approved" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fef3c7] text-[#d97706]"}`}
                        >
                          {r.status === "approved"
                            ? isEn
                              ? "Approved"
                              : "ອະນຸມັດ"
                            : isEn
                              ? "Pending"
                              : "ລໍຖ້າ"}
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * WP_PAGE_SIZE + 1 : 0}–${Math.min(page * WP_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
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
