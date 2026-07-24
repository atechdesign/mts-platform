import { useState, useRef, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  MapPinIcon,
  RouteIcon,
  ShieldCheckIcon,
  SearchIcon,
  PlusIcon,
  CheckCircleIcon,
  XCircleIcon,
  NavigationIcon,
  LocateFixedIcon,
  TruckIcon,
  Building2Icon,
  LockIcon,
  UnlockIcon,
  SatelliteIcon,
  CalculatorIcon,
  AlertTriangleIcon,
  EyeIcon,
  SlidersHorizontalIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";

interface RouteLockingConfig {
  routes: typeof DEFAULT_ROUTES;
}

const DEFAULT_ROUTES = [
  {
    id: "RT-001",
    name: "ບໍ່ຄຳ AIDC → ດ່ານສະຫວັນນະເຂດ",
    origin: "ບໍ່ຄຳ AIDC, ວຽງຈັນ",
    destination: "ດ່ານສະຫວັນນະເຂດ",
    checkpoints: 4,
    distance: "285 km",
    status: "active",
    vehicles: 12,
    managedBy: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    costFormula: "ໄລຍະທາງ × ນ້ຳໜັກ × ອັດຕາ/ກມ",
    lastGpsUpdate: "10:35",
  },
  {
    id: "RT-002",
    name: "Phu Bia → ດ່ານທ່າແຂກ",
    origin: "Phu Bia Mining, ໄຊສົມບູນ",
    destination: "ດ່ານທ່າແຂກ",
    checkpoints: 3,
    distance: "180 km",
    status: "active",
    vehicles: 8,
    managedBy: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    costFormula: "ໄລຍະທາງ × ນ້ຳໜັກ × ອັດຕາ/ກມ",
    lastGpsUpdate: "10:32",
  },
  {
    id: "RT-003",
    name: "MMG LXML → ດ່ານນາເພົ້າ",
    origin: "MMG LXML, ສະຫວັນນະເຂດ",
    destination: "ດ່ານນາເພົ້າ",
    checkpoints: 5,
    distance: "320 km",
    status: "active",
    vehicles: 15,
    managedBy: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    costFormula: "ໄລຍະທາງ × ນ້ຳໜັກ × ອັດຕາ/ກມ",
    lastGpsUpdate: "10:28",
  },
  {
    id: "RT-004",
    name: "ບໍ່ຖ່ານຫີນ → ດ່ານນ້ຳພາວ",
    origin: "ບໍ່ຖ່ານຫີນ, ຫຼວງພະບາງ",
    destination: "ດ່ານນ້ຳພາວ",
    checkpoints: 3,
    distance: "150 km",
    status: "locked",
    vehicles: 0,
    managedBy: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    costFormula: "ໄລຍະທາງ × ນ້ຳໜັກ × ອັດຕາ/ກມ",
    lastGpsUpdate: "-",
  },
  {
    id: "RT-005",
    name: "ບໍ່ເຫຼັກ → ດ່ານລາວ-ຫວຽດ",
    origin: "ບໍ່ເຫຼັກ, ຊຽງຂວາງ",
    destination: "ດ່ານລາວ-ຫວຽດ",
    checkpoints: 6,
    distance: "410 km",
    status: "active",
    vehicles: 6,
    managedBy: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    costFormula: "ໄລຍະທາງ × ນ້ຳໜັກ × ອັດຕາ/ກມ",
    lastGpsUpdate: "10:25",
  },
  {
    id: "RT-006",
    name: "ບໍ່ທອງແດງ → ດ່ານບໍ່ເຕັນ",
    origin: "ບໍ່ທອງແດງ, ຫຼວງນ້ຳທາ",
    destination: "ດ່ານບໍ່ເຕັນ",
    checkpoints: 4,
    distance: "195 km",
    status: "active",
    vehicles: 9,
    managedBy: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    costFormula: "ໄລຍະທາງ × ນ້ຳໜັກ × ອັດຕາ/ກມ",
    lastGpsUpdate: "10:22",
  },
];

const statusColors: Record<
  string,
  {
    label: string;
    labelEn: string;
    color: string;
    icon: typeof CheckCircleIcon;
  }
> = {
  active: {
    label: "ເປີດນຳໃຊ້",
    labelEn: "Active",
    color:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    icon: UnlockIcon,
  },
  locked: {
    label: "ລ໋ອກແລ້ວ",
    labelEn: "Locked",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    icon: LockIcon,
  },
};

const RL_PAGE_SIZE = 8;

export function RouteLockingPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { data: pageConfig } = useQuery<RouteLockingConfig | null>({
    queryKey: ["/api/system-config", "route_locking_page"],
    queryFn: () => fetchSystemConfig<RouteLockingConfig>("route_locking_page"),
    staleTime: 60_000,
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    checkpoints: true,
    distance: true,
    vehicles: true,
    gps: true,
    status: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);
  const isLao = language === "lo";
  const routes = pageConfig?.routes ?? [];

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const filtered = routes.filter(
    (r) =>
      normalizeSearchText(r.name).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.id).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / RL_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * RL_PAGE_SIZE, page * RL_PAGE_SIZE);

  const totalRoutes = routes.length;
  const activeRoutes = routes.filter((r) => r.status === "active").length;
  const totalCheckpoints = routes.reduce((s, r) => s + r.checkpoints, 0);
  const totalVehicles = routes.reduce((s, r) => s + r.vehicles, 0);

  const stats = [
    {
      label: isLao ? "ເສັ້ນທາງທັງໝົດ" : "Total Routes",
      value: totalRoutes.toString(),
      icon: RouteIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#eef2ff]",
    },
    {
      label: isLao ? "ເປີດນຳໃຊ້" : "Active Routes",
      value: activeRoutes.toString(),
      icon: CheckCircleIcon,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: isLao ? "ດ່ານກວດກາ" : "Checkpoints",
      value: totalCheckpoints.toString(),
      icon: MapPinIcon,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: isLao ? "ລົດ/ກົນຈັກທັງໝົດ" : "Vehicles & Machinery",
      value: totalVehicles.toString(),
      icon: TruckIcon,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
  ];

  const responsibilities = [
    {
      dept: isLao ? "ກົມອາກອນ" : "Tax Department",
      deptEn: "Tax Dept.",
      role: isLao
        ? "ຮັບຜິດຊອບການຄິດໄລ່ຄ່າໃຊ້ຈ່າຍການເຄື່ອນຍ້າຍ ແລະ ຕັ້ງສູດຄິດໄລ່"
        : "Responsible for cost calculation and formula setup",
      icon: CalculatorIcon,
      color: "bg-[#eef2ff] border-[#c7d2fe] dark:border-[#312e5f]",
      iconColor: "text-[#4f46e5]",
    },
    {
      dept: isLao ? "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ" : "State Property Dept.",
      deptEn: "State Property",
      role: isLao
        ? "ຕິດຕາມ ແລະ ຄຸ້ມຄອງການເຄື່ອນຍ້າຍພາຍໃນປະເທດ ຜ່ານ GPS"
        : "Track & manage domestic movement via GPS",
      icon: SatelliteIcon,
      color: "bg-[#ecfdf5] border-[#a7f3d0]",
      iconColor: "text-emerald-600",
    },
    {
      dept: isLao ? "ກົມພາສີ" : "Customs Department",
      deptEn: "Customs",
      role: isLao
        ? "ຮັບຜິດຊອບຂັ້ນຕອນສຸດທ້າຍ ປົດລັອກລົດຢູ່ດ່ານຊາຍແດນ"
        : "Final step: unlock vehicles at border gates",
      icon: ShieldCheckIcon,
      color: "bg-[#fff7ed] border-[#fed7aa]",
      iconColor: "text-amber-600",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="max-w-[1400px] mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white"
              data-testid="text-page-title"
            >
              {isLao
                ? "ການຕິດຕາມ ແລະ ແບ່ງຄວາມຮັບຜິດຊອບການເຄື່ອນຍ້າຍ"
                : "Movement Tracking & Responsibility Assignment"}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {isLao
                ? "ຕັ້ງສູດຄິດໄລ່ຄ່າໃຊ້ຈ່າຍ, ນຳໃຊ້ GPS ຕິດຕາມລົດ ແລະ ກົນຈັກໜັກ, ກຳນົດເສັ້ນທາງ ແລະ Geofencing"
                : "Setup cost formulas, GPS tracking for vehicles & heavy machinery, route definition & geofencing"}
            </p>
          </div>
          <Button
            className="bg-[#4f46e5] text-white rounded-xl gap-2"
            data-testid="button-create-route"
          >
            <PlusIcon className="w-4 h-4" />
            {isLao ? "ເພີ່ມເສັ້ນທາງໃໝ່" : "Add New Route"}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <Card
              key={i}
              className="p-4 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
              data-testid={`card-stat-${i}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl ${s.bg} dark:bg-opacity-20 flex items-center justify-center`}
                >
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] ">
                    {s.label}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {s.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-white mb-1 ">
            {isLao ? "ການແບ່ງຄວາມຮັບຜິດຊອບ" : "Responsibility Assignment"}
          </h3>
          <p className="text-xs text-[#94a3b8] mb-4 ">
            {isLao
              ? "ແຕ່ລະກົມມີບົດບາດຊັດເຈນໃນຂະບວນການເຄື່ອນຍ້າຍແຮ່ທາດ"
              : "Each department has a clear role in the mineral transport process"}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {responsibilities.map((r, i) => (
              <div
                key={i}
                className={`p-4 rounded-xl border ${r.color} dark:border-[#2d3348] dark:bg-[#141625]`}
                data-testid={`card-responsibility-${i}`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#1a1d2e] flex items-center justify-center ">
                    <r.icon className={`w-4 h-4 ${r.iconColor}`} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                      {r.dept}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                  {r.role}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <Card className="p-6 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
              <div className="h-[200px] rounded-xl bg-[#f0f4ff] dark:bg-[#141625] flex items-center justify-center">
                <div className="text-center">
                  <NavigationIcon className="w-12 h-12 mx-auto text-[#c7d2fe] mb-2" />
                  <p className="text-sm text-[#94a3b8]">
                    {isLao
                      ? "ແຜນທີ່ Geofencing (ເຊື່ອມຕໍ່ GIS + GPS)"
                      : "Geofencing Map (GIS + GPS Integration)"}
                  </p>
                  <p className="text-xs text-[#c7d2fe] mt-1">
                    {isLao
                      ? "ສະແດງເສັ້ນທາງ, ດ່ານກວດ ແລະ ຕຳແໜ່ງລົດ/ກົນຈັກ ແບບ Real-time"
                      : "Show routes, checkpoints & vehicle/machinery positions in real-time"}
                  </p>
                </div>
              </div>
            </Card>
          </div>
          <Card className="p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white mb-3 ">
              {isLao ? "ສູດຄິດໄລ່ຄ່າໃຊ້ຈ່າຍ" : "Cost Calculation Formula"}
            </h3>
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#f8fafc] dark:bg-[#141625] border border-[#e2e8f0] dark:border-[#2d3348]">
                <p className="text-xs font-medium text-[#4f46e5] mb-1">
                  {isLao ? "ສູດມາດຕະຖານ" : "Standard Formula"}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#94a3b8] font-mono">
                  {isLao
                    ? "ຄ່າຂົນສົ່ງ = ໄລຍະທາງ(ກມ) × ນ້ຳໜັກ(ໂຕນ) × ອັດຕາ/ກມ"
                    : "Cost = Distance(km) × Weight(ton) × Rate/km"}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#f8fafc] dark:bg-[#141625] border border-[#e2e8f0] dark:border-[#2d3348]">
                <p className="text-xs font-medium text-[#4f46e5] mb-1">
                  {isLao ? "ຜູ້ຄິດໄລ່" : "Calculated By"}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#94a3b8] ">
                  {isLao
                    ? "ກົມອາກອນ - ກະຊວງການເງິນ"
                    : "Tax Department - Ministry of Finance"}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#f8fafc] dark:bg-[#141625] border border-[#e2e8f0] dark:border-[#2d3348]">
                <p className="text-xs font-medium text-[#4f46e5] mb-1">
                  {isLao ? "ການຕິດຕາມ GPS" : "GPS Tracking"}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#94a3b8] ">
                  {isLao
                    ? "ຕິດຕາມລົດ ແລະ ກົນຈັກໜັກ Real-time ຕະຫຼອດເສັ້ນທາງ"
                    : "Real-time tracking for trucks & heavy machinery along routes"}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-routes"
        >
          <div className="px-4 py-3 flex flex-wrap items-center gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex-1">
              <h2 className="text-base font-semibold text-[#1e293b] dark:text-white ">
                {isLao ? "ເສັ້ນທາງຂົນສົ່ງ" : "Transport Routes"} (
                {filtered.length})
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                {isLao
                  ? "ຄຸ້ມຄອງໂດຍ ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ"
                  : "Managed by State Property Department"}
              </p>
            </div>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <Input
                placeholder={isLao ? "ຄົ້ນຫາ..." : "Search..."}
                className="pl-9 h-9 w-52 rounded-xl"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                data-testid="input-search"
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
                <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "checkpoints",
                      "distance",
                      "vehicles",
                      "gps",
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
                            checkpoints: "ດ່ານ",
                            distance: "ໄລຍະ",
                            vehicles: "ລົດ",
                            gps: "GPS",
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
                <tr className="bg-[#f8fafc] dark:bg-[#141625] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                    {isLao ? "ລະຫັດ" : "ID"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                    {isLao ? "ເສັ້ນທາງ" : "Route"}
                  </th>
                  {colVis.checkpoints && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ດ່ານ" : "Checkpoints"}
                    </th>
                  )}
                  {colVis.distance && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ໄລຍະທາງ" : "Distance"}
                    </th>
                  )}
                  {colVis.vehicles && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ລົດ/ກົນຈັກ" : "Vehicles"}
                    </th>
                  )}
                  {colVis.gps && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "GPS ລ່າສຸດ" : "Last GPS"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ສະຖານະ" : "Status"}
                    </th>
                  )}
                  <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r, idx) => {
                  const st = statusColors[r.status];
                  return (
                    <tr
                      key={r.id}
                      className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-route-${r.id}`}
                    >
                      <td className="px-4 py-3 text-[#94a3b8] text-xs">
                        {(page - 1) * RL_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#4f46e5] font-medium">
                        {r.id}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[#1e293b] dark:text-white font-medium">
                          {r.name}
                        </p>
                        <p className="text-[11px] text-[#94a3b8] mt-0.5">
                          {r.managedBy}
                        </p>
                      </td>
                      {colVis.checkpoints && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                          {r.checkpoints}
                        </td>
                      )}
                      {colVis.distance && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                          {r.distance}
                        </td>
                      )}
                      {colVis.vehicles && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                          {r.vehicles}
                        </td>
                      )}
                      {colVis.gps && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8] text-xs">
                          {r.lastGpsUpdate}
                        </td>
                      )}
                      {colVis.status && (
                        <td className="px-4 py-3">
                          <Badge
                            className={`${st.color} border-0 rounded-lg text-[11px] gap-1`}
                          >
                            <st.icon className="w-3 h-3" />
                            {isLao ? st.label : st.labelEn}
                          </Badge>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                          >
                            <EyeIcon className="w-3 h-3" />
                            <span className="">{isLo ? "ເບິ່ງ" : "View"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                          >
                            <PencilIcon className="w-3 h-3" />
                            <span className="">{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                          >
                            <Trash2Icon className="w-3 h-3" />
                            <span className="">{isLo ? "ລຶບ" : "Delete"}</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filtered.length > 0 ? (page - 1) * RL_PAGE_SIZE + 1 : 0}–${Math.min(page * RL_PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}</span>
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
