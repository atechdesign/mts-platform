import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import {
  UsersIcon,
  UserCheckIcon,
  UserXIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  PlusIcon,
  HardHatIcon,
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
    labelLo: "ພະນັກງານທັງໝົດ",
    labelEn: "Total Employees",
    value: "4,825",
    change: "+128",
    up: true,
    icon: UsersIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "lao",
    labelLo: "ຊາວລາວ",
    labelEn: "Lao Nationals",
    value: "3,642",
    change: "75.5%",
    up: true,
    icon: UserCheckIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "foreign",
    labelLo: "ຕ່າງຊາດ",
    labelEn: "Foreign Workers",
    value: "1,183",
    change: "24.5%",
    up: false,
    icon: UserXIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "skilled",
    labelLo: "ຜູ້ຊ່ຽວຊານ",
    labelEn: "Skilled Workers",
    value: "1,240",
    change: "+45",
    up: true,
    icon: HardHatIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];
const CHART = [
  { m: "ພູເບ້ຍ", mEn: "Phu Bia", lao: 820, foreign: 380 },
  { m: "ລາວ ໂກນ", mEn: "Lao Gold", lao: 560, foreign: 210 },
  { m: "ລ້ານຊ້າງ", mEn: "Lane Xang", lao: 480, foreign: 120 },
  { m: "ຊີໂນ ລາວ", mEn: "Sino Lao", lao: 340, foreign: 280 },
  { m: "ແຮ່ທາດລາວ", mEn: "Lao Min.", lao: 290, foreign: 80 },
  { m: "ອື່ນໆ", mEn: "Others", lao: 1152, foreign: 113 },
];
const ROWS = [
  {
    id: 1,
    empId: "EMP-2026-0001",
    name: "ທ. ສົມສັກ ວິໄລ",
    nameEn: "Mr. Somsak Vilai",
    dept: "ວິສະວະກຳ",
    deptEn: "Engineering",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    nationality: "ລາວ",
    nationalityEn: "Lao",
    role: "ວິສະວະກອນ",
    roleEn: "Engineer",
    status: "active",
    joined: "2022-03-15",
  },
  {
    id: 2,
    empId: "EMP-2026-0002",
    name: "ນ. ຄຳລ້ວນ ຈັນທະ",
    nameEn: "Ms. Khamluan Jantha",
    dept: "ການເງິນ",
    deptEn: "Finance",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    nationality: "ລາວ",
    nationalityEn: "Lao",
    role: "ນັກບັນຊີ",
    roleEn: "Accountant",
    status: "active",
    joined: "2021-06-01",
  },
  {
    id: 3,
    empId: "EMP-2026-0003",
    name: "Mr. Zhang Wei",
    nameEn: "Mr. Zhang Wei",
    dept: "ຂຸດຄົ້ນ",
    deptEn: "Mining Ops",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    nationality: "ຈີນ",
    nationalityEn: "Chinese",
    role: "ຜູ້ຊ່ຽວຊານ",
    roleEn: "Specialist",
    status: "active",
    joined: "2023-01-10",
  },
  {
    id: 4,
    empId: "EMP-2026-0004",
    name: "ທ. ບຸນທອງ ສີດາ",
    nameEn: "Mr. Boontong Sida",
    dept: "ຄວາມປອດໄພ",
    deptEn: "Safety",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    nationality: "ລາວ",
    nationalityEn: "Lao",
    role: "ຫົວໜ້າຄວາມປອດໄພ",
    roleEn: "Safety Lead",
    status: "active",
    joined: "2020-09-01",
  },
  {
    id: 5,
    empId: "EMP-2026-0005",
    name: "Mr. Nguyen Van An",
    nameEn: "Mr. Nguyen Van An",
    dept: "ກົນຈັກໜັກ",
    deptEn: "Machinery",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    nationality: "ຫວຽດນາມ",
    nationalityEn: "Vietnamese",
    role: "ຊ່າງເຄື່ອງ",
    roleEn: "Mechanic",
    status: "active",
    joined: "2023-04-20",
  },
  {
    id: 6,
    empId: "EMP-2026-0006",
    name: "ນ. ສຸດາ ພົມມະ",
    nameEn: "Ms. Souda Phomma",
    dept: "HR",
    deptEn: "HR",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    nationality: "ລາວ",
    nationalityEn: "Lao",
    role: "ຈັດການ HR",
    roleEn: "HR Manager",
    status: "on-leave",
    joined: "2019-11-15",
  },
];

const EMP_PAGE_SIZE = 8;

export default function EmployeeDataPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    company: true,
    dept: true,
    nationality: true,
    role: true,
    status: true,
    joined: true,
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
      !q.trim() ||
      normalizeSearchText(r.name).includes(normalizeSearchText(q)) ||
      r.empId.includes(q) ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / EMP_PAGE_SIZE));
  const paged = rows.slice((page - 1) * EMP_PAGE_SIZE, page * EMP_PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-employee-data"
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
            {isEn ? "Employee Data" : "ຂໍ້ມູນພະນັກງານ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Employee Registry" : "ທະບຽນພະນັກງານ"}
          </h1>
          <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] px-3 py-1 rounded-full text-xs">
            4,825 {isEn ? "Employees" : "ຄົນ"}
          </Badge>
          <Button className="ml-auto gap-2 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white">
            <PlusIcon className="size-4" />
            {isEn ? "Add Employee" : "ເພີ່ມ"}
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
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Employees by Company" : "ພະນັກງານຕາມບໍລິສັດ"}
          </h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={CHART} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                dataKey={isEn ? "mEn" : "m"}
                type="category"
                tick={{ fontSize: 11 }}
                width={75}
              />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="lao"
                name={isEn ? "Lao" : "ລາວ"}
                fill="#4f46e5"
                stackId="a"
                radius={[0, 2, 2, 0]}
              />
              <Bar
                dataKey="foreign"
                name={isEn ? "Foreign" : "ຕ່າງຊາດ"}
                fill="#d97706"
                stackId="a"
                radius={[0, 2, 2, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Employee List" : "ລາຍຊື່ພະນັກງານ"} ({rows.length})
            </h3>
            <div className="flex gap-2">
              <div className="relative">
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder={
                    isEn ? "Search name / ID..." : "ຄົ້ນຫາຊື່ / ID..."
                  }
                  className="h-9 pl-9 pr-3 w-56 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
                />
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
              >
                <DownloadIcon className="size-4" />
                {isEn ? "Export" : "ສົ່ງອອກ"}
              </Button>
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
                        "company",
                        "dept",
                        "nationality",
                        "role",
                        "status",
                        "joined",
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
                          {
                            {
                              company: "ບໍລິສັດ",
                              dept: "ພະແນກ",
                              nationality: "ສັນຊາດ",
                              role: "ຕຳແໜ່ງ",
                              status: "ສະຖານະ",
                              joined: "ວັນເຂົ້າ",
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
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#12141f] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    ID
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Name" : "ຊື່"}
                  </th>
                  {colVis.company && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Company" : "ບໍລິສັດ"}
                    </th>
                  )}
                  {colVis.dept && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Dept" : "ພະແນກ"}
                    </th>
                  )}
                  {colVis.nationality && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Nationality" : "ສັນຊາດ"}
                    </th>
                  )}
                  {colVis.role && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Role" : "ຕຳແໜ່ງ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  {colVis.joined && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Joined" : "ວັນເຂົ້າ"}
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
                      {(page - 1) * EMP_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.empId}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white text-sm">
                      {isEn ? r.nameEn : r.name}
                    </td>
                    {colVis.company && (
                      <td className="py-3 px-2 text-[#64748b] text-xs">
                        {isEn ? r.companyEn : r.company}
                      </td>
                    )}
                    {colVis.dept && (
                      <td className="py-3 px-2 text-[#64748b] text-xs">
                        {isEn ? r.deptEn : r.dept}
                      </td>
                    )}
                    {colVis.nationality && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${r.nationality === "ລາວ" ? "bg-[#eef2ff] text-[#4f46e5]" : "bg-[#fef3c7] text-[#d97706]"}`}
                        >
                          {isEn ? r.nationalityEn : r.nationality}
                        </Badge>
                      </td>
                    )}
                    {colVis.role && (
                      <td className="py-3 px-2 text-[#64748b] text-xs">
                        {isEn ? r.roleEn : r.role}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${r.status === "active" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fef3c7] text-[#d97706]"}`}
                        >
                          {r.status === "active"
                            ? isEn
                              ? "Active"
                              : "ໃຊ້ງານ"
                            : isEn
                              ? "On Leave"
                              : "ລາພັກ"}
                        </Badge>
                      </td>
                    )}
                    {colVis.joined && (
                      <td className="py-3 px-2 text-[#64748b] text-xs">
                        {r.joined}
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * EMP_PAGE_SIZE + 1 : 0}–${Math.min(page * EMP_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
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
