import { useState, useRef, useEffect } from "react";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TruckIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  MapPinIcon,
  XCircleIcon,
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

const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ລົດທັງໝົດ",
    labelEn: "Total Vehicles",
    value: "1,248",
    change: "+58",
    up: true,
    icon: TruckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "verified",
    labelLo: "ກວດສອບແລ້ວ",
    labelEn: "Verified",
    value: "1,102",
    change: "88.3%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າກວດ",
    labelEn: "Pending Verification",
    value: "98",
    change: "+12",
    up: false,
    icon: AlertTriangleIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "suspended",
    labelLo: "ຖືກລຶບ/ຢຸດ",
    labelEn: "Suspended",
    value: "48",
    change: "-8",
    up: true,
    icon: XCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const PIE_DATA = [
  {
    name: "ລົດບັນທຸກ / Dump Truck",
    nameEn: "Dump Truck",
    value: 480,
    color: "#4f46e5",
  },
  {
    name: "ລົດໃຫຍ່ / Semi-truck",
    nameEn: "Semi-truck",
    value: 320,
    color: "#0891b2",
  },
  {
    name: "ລົດຊ່ວຍ / Support Truck",
    nameEn: "Support Truck",
    value: 248,
    color: "#d97706",
  },
  { name: "ລົດບ່ອຍ / Pickup", nameEn: "Pickup", value: 200, color: "#16a34a" },
];
const COMPANY_DATA = [
  { c: "ພູເບ້ຍ", cEn: "Phu Bia", v: 380 },
  { c: "ຊີໂນ ລາວ", cEn: "Sino Lao", v: 285 },
  { c: "ລາວ ໂກນ", cEn: "Lao Gold", v: 210 },
  { c: "ລ້ານຊ້າງ", cEn: "Lane Xang", v: 168 },
  { c: "ອື່ນໆ", cEn: "Others", v: 205 },
];
const ROWS = [
  {
    id: 1,
    plate: "ທ 4521 ນຄ",
    type: "ລົດບັນທຸກ",
    typeEn: "Dump Truck",
    company: "ພູເບ້ຍ",
    companyEn: "Phu Bia",
    driver: "ທ. ສົມສັກ",
    driverEn: "Somsak",
    gps: "ໃຊ້ງານ",
    gpsEn: "Active",
    permit: "MTP-5842",
    lastInsp: "2026-03-10",
    status: "verified",
  },
  {
    id: 2,
    plate: "ທ 8834 ວທ",
    type: "ລົດບັນທຸກ",
    typeEn: "Dump Truck",
    company: "ພູເບ້ຍ",
    companyEn: "Phu Bia",
    driver: "ທ. ຄຳ",
    driverEn: "Kham",
    gps: "ໃຊ້ງານ",
    gpsEn: "Active",
    permit: "MTP-5841",
    lastInsp: "2026-03-08",
    status: "verified",
  },
  {
    id: 3,
    plate: "ທ 2201 ສວ",
    type: "ລົດໃຫຍ່",
    typeEn: "Semi-truck",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao",
    driver: "Mr. Zhang",
    driverEn: "Mr. Zhang",
    gps: "ໃຊ້ງານ",
    gpsEn: "Active",
    permit: "MTP-5840",
    lastInsp: "2026-03-05",
    status: "pending",
  },
  {
    id: 4,
    plate: "ທ 5567 ຂມ",
    type: "ລົດໃຫຍ່",
    typeEn: "Semi-truck",
    company: "ລ້ານຊ້າງ",
    companyEn: "Lane Xang",
    driver: "ທ. ໂພ",
    driverEn: "Pho",
    gps: "ຂາດ",
    gpsEn: "Missing",
    permit: "MTP-5839",
    lastInsp: "2026-02-28",
    status: "suspended",
  },
  {
    id: 5,
    plate: "ທ 9912 ຈປ",
    type: "ລົດບ່ອຍ",
    typeEn: "Pickup",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold",
    driver: "ນ. ວັນ",
    driverEn: "Van",
    gps: "ໃຊ້ງານ",
    gpsEn: "Active",
    permit: "MTP-5838",
    lastInsp: "2026-03-12",
    status: "pending",
  },
  {
    id: 6,
    plate: "ທ 3345 ສວ",
    type: "ລົດຊ່ວຍ",
    typeEn: "Support Truck",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold",
    driver: "ທ. ບຸນ",
    driverEn: "Boun",
    gps: "ໃຊ້ງານ",
    gpsEn: "Active",
    permit: "MTP-5836",
    lastInsp: "2026-03-11",
    status: "verified",
  },
];
const SB: Record<string, string> = {
  verified: "bg-[#dcfce7] text-[#16a34a]",
  pending: "bg-[#fef3c7] text-[#d97706]",
  suspended: "bg-[#fef2f2] text-[#dc2626]",
};

const VV_PAGE_SIZE = 8;

export default function VehicleVerificationPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    type: true,
    company: true,
    driver: true,
    gps: true,
    permit: true,
    lastInsp: true,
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
      !q.trim() ||
      normalizeSearchText(r.plate).includes(normalizeSearchText(q)) ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / VV_PAGE_SIZE));
  const paged = rows.slice((page - 1) * VV_PAGE_SIZE, page * VV_PAGE_SIZE);
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-vehicle-verification"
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
            {isEn ? "Vehicle Verification" : "ກວດສອບລົດ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Vehicle Verification Registry" : "ທະບຽນກວດສອບລົດ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            98 {isEn ? "Pending" : "ລໍຖ້າ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <MapPinIcon className="size-4" />
            {isEn ? "GPS Map" : "ແຜນທີ່"}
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
              {isEn ? "By Vehicle Type" : "ຕາມປະເພດລົດ"}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={PIE_DATA}
                  dataKey="value"
                  nameKey={isEn ? "nameEn" : "name"}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                >
                  {PIE_DATA.map((e, i) => (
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
              <BarChart data={COMPANY_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={isEn ? "cEn" : "c"} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="v"
                  name={isEn ? "Vehicles" : "ລົດ"}
                  fill="#4f46e5"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Vehicle Registry" : "ທະບຽນລົດ"} ({rows.length})
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search plate / company..." : "ຄົ້ນຫາ..."}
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
                  {(
                    [
                      "type",
                      "company",
                      "driver",
                      "gps",
                      "permit",
                      "lastInsp",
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
                            type: "ປະເພດ",
                            company: "ບໍລິສັດ",
                            driver: "ໂຊເຟີ",
                            gps: "GPS",
                            permit: "Permit",
                            lastInsp: "ກວດ",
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
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Plate" : "ທະບຽນ"}
                  </th>
                  {colVis.type && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Type" : "ປະເພດ"}
                    </th>
                  )}
                  {colVis.company && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Company" : "ບໍລິສັດ"}
                    </th>
                  )}
                  {colVis.driver && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Driver" : "ໂຊເຟີ"}
                    </th>
                  )}
                  {colVis.gps && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      GPS
                    </th>
                  )}
                  {colVis.permit && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      Permit
                    </th>
                  )}
                  {colVis.lastInsp && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Last Insp." : "ກວດ"}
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
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${r.status === "suspended" ? "bg-[#fef2f2]/20" : ""}`}
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(page - 1) * VV_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-mono font-bold text-[#1e293b] dark:text-white text-xs">
                      {r.plate}
                    </td>
                    {colVis.type && (
                      <td className="py-3 px-2 text-xs text-[#64748b]">
                        {isEn ? r.typeEn : r.type}
                      </td>
                    )}
                    {colVis.company && (
                      <td className="py-3 px-2 text-xs text-[#64748b]">
                        {isEn ? r.companyEn : r.company}
                      </td>
                    )}
                    {colVis.driver && (
                      <td className="py-3 px-2 text-xs text-[#64748b]">
                        {isEn ? r.driverEn : r.driver}
                      </td>
                    )}
                    {colVis.gps && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-1.5 py-0.5 rounded-full ${r.gps === "ໃຊ້ງານ" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                        >
                          {isEn ? r.gpsEn : r.gps}
                        </Badge>
                      </td>
                    )}
                    {colVis.permit && (
                      <td className="py-3 px-2 font-mono text-xs text-[#4f46e5]">
                        {r.permit}
                      </td>
                    )}
                    {colVis.lastInsp && (
                      <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                        {r.lastInsp}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-1.5 py-0.5 rounded-full ${SB[r.status]}`}
                        >
                          {r.status === "verified"
                            ? isEn
                              ? "Verified"
                              : "ກວດສອບ"
                            : r.status === "pending"
                              ? isEn
                                ? "Pending"
                                : "ລໍຖ້າ"
                              : isEn
                                ? "Suspended"
                                : "ຢຸດ"}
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * VV_PAGE_SIZE + 1 : 0}–${Math.min(page * VV_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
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
