import { useState, useRef, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import {
  ShieldCheckIcon,
  SearchIcon,
  XCircleIcon,
  ActivityIcon,
  MapPinIcon,
  UnlockIcon,
  ClockIcon,
  ScanLineIcon,
  FileCheckIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";

interface BorderGateConfig {
  gates: typeof DEFAULT_GATES;
  recentActivities: typeof RECENT_ACTIVITIES;
}

const DEFAULT_GATES = [
  {
    id: "BG-001",
    name: "ດ່ານສະຫວັນນະເຂດ",
    province: "ສະຫວັນນະເຂດ",
    country: "ລາວ-ຫວຽດນາມ",
    status: "online",
    todayPassed: 24,
    todayRejected: 2,
    todayUnlocked: 22,
    pendingUnlock: 3,
    lastCheck: "10:35",
    officers: 4,
  },
  {
    id: "BG-002",
    name: "ດ່ານທ່າແຂກ",
    province: "ຄຳມ່ວນ",
    country: "ລາວ-ຫວຽດນາມ",
    status: "online",
    todayPassed: 18,
    todayRejected: 1,
    todayUnlocked: 17,
    pendingUnlock: 1,
    lastCheck: "10:32",
    officers: 3,
  },
  {
    id: "BG-003",
    name: "ດ່ານນາເພົ້າ",
    province: "ບໍລິຄຳໄຊ",
    country: "ລາວ-ຫວຽດນາມ",
    status: "online",
    todayPassed: 12,
    todayRejected: 0,
    todayUnlocked: 12,
    pendingUnlock: 0,
    lastCheck: "10:28",
    officers: 2,
  },
  {
    id: "BG-004",
    name: "ດ່ານນ້ຳພາວ",
    province: "ຫຼວງພະບາງ",
    country: "ລາວ-ຈີນ",
    status: "offline",
    todayPassed: 0,
    todayRejected: 0,
    todayUnlocked: 0,
    pendingUnlock: 0,
    lastCheck: "08:15",
    officers: 2,
  },
  {
    id: "BG-005",
    name: "ດ່ານລາວບາວ",
    province: "ສະຫວັນນະເຂດ",
    country: "ລາວ-ຫວຽດນາມ",
    status: "online",
    todayPassed: 9,
    todayRejected: 3,
    todayUnlocked: 8,
    pendingUnlock: 2,
    lastCheck: "10:30",
    officers: 3,
  },
  {
    id: "BG-006",
    name: "ດ່ານບໍ່ເຕັນ",
    province: "ຫຼວງນ້ຳທາ",
    country: "ລາວ-ຈີນ",
    status: "online",
    todayPassed: 15,
    todayRejected: 1,
    todayUnlocked: 14,
    pendingUnlock: 1,
    lastCheck: "10:33",
    officers: 3,
  },
  {
    id: "BG-007",
    name: "ດ່ານຫ້ວຍຊາຍ",
    province: "ບໍ່ແກ້ວ",
    country: "ລາວ-ໄທ",
    status: "online",
    todayPassed: 20,
    todayRejected: 2,
    todayUnlocked: 19,
    pendingUnlock: 2,
    lastCheck: "10:31",
    officers: 4,
  },
  {
    id: "BG-008",
    name: "ດ່ານວັງເຕົ່າ",
    province: "ຈຳປາສັກ",
    country: "ລາວ-ໄທ",
    status: "online",
    todayPassed: 11,
    todayRejected: 0,
    todayUnlocked: 11,
    pendingUnlock: 0,
    lastCheck: "10:29",
    officers: 2,
  },
];

const RECENT_ACTIVITIES = [
  {
    time: "10:35",
    gate: "ດ່ານສະຫວັນນະເຂດ",
    truck: "1ກ-2345",
    action: "unlocked",
    mineral: "ທອງແດງ 28.5 ໂຕນ",
    officer: "ພະນັກງານພາສີ ນາງ ສຸວັນ",
    reason: "",
  },
  {
    time: "10:34",
    gate: "ດ່ານບໍ່ເຕັນ",
    truck: "ຫລ-5678",
    action: "unlocked",
    mineral: "ເຫຼັກ 35 ໂຕນ",
    officer: "ພະນັກງານພາສີ ທ່ານ ບຸນມີ",
    reason: "",
  },
  {
    time: "10:33",
    gate: "ດ່ານລາວບາວ",
    truck: "2ຂ-8901",
    action: "rejected",
    mineral: "ຄຳ 5 ໂຕນ",
    officer: "ພະນັກງານພາສີ ທ່ານ ຄຳພອນ",
    reason: "ໂກຕາໝົດ",
  },
  {
    time: "10:28",
    gate: "ດ່ານນາເພົ້າ",
    truck: "3ຄ-5678",
    action: "unlocked",
    mineral: "ຖ່ານຫີນ 40 ໂຕນ",
    officer: "ພະນັກງານພາສີ ທ່ານ ສົມພອນ",
    reason: "",
  },
  {
    time: "10:25",
    gate: "ດ່ານຫ້ວຍຊາຍ",
    truck: "4ງ-1234",
    action: "pending",
    mineral: "ດີບຸກ 15 ໂຕນ",
    officer: "-",
    reason: "ກຳລັງກວດເອກະສານ",
  },
];

const BG_PAGE_SIZE = 8;

export function BorderGatePage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { data: pageConfig } = useQuery<BorderGateConfig | null>({
    queryKey: ["/api/system-config", "border_gate_page"],
    queryFn: () => fetchSystemConfig<BorderGateConfig>("border_gate_page"),
    staleTime: 60_000,
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    country: true,
    status: true,
    unlocked: true,
    pending: true,
    rejected: true,
    officers: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);
  const isLao = language === "lo";
  const gates = pageConfig?.gates ?? DEFAULT_GATES;
  const recentActivities = pageConfig?.recentActivities ?? [];

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const filtered = gates.filter(
    (g) =>
      normalizeSearchText(g.name).includes(normalizeSearchText(search)) ||
      normalizeSearchText(g.province).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / BG_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * BG_PAGE_SIZE, page * BG_PAGE_SIZE);

  const totalPassed = gates.reduce((s, g) => s + g.todayPassed, 0);
  const totalRejected = gates.reduce((s, g) => s + g.todayRejected, 0);
  const totalUnlocked = gates.reduce((s, g) => s + g.todayUnlocked, 0);
  const totalPending = gates.reduce((s, g) => s + g.pendingUnlock, 0);

  const stats = [
    {
      label: isLao ? "ດ່ານທັງໝົດ" : "Total Gates",
      value: gates.length.toString(),
      icon: MapPinIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#eef2ff]",
    },
    {
      label: isLao ? "ປົດລັອກແລ້ວ" : "Unlocked Today",
      value: totalUnlocked.toString(),
      icon: UnlockIcon,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: isLao ? "ລໍຖ້າປົດລັອກ" : "Pending Unlock",
      value: totalPending.toString(),
      icon: ClockIcon,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: isLao ? "ປະຕິເສດວັນນີ້" : "Rejected Today",
      value: totalRejected.toString(),
      icon: XCircleIcon,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="max-w-[1400px] mx-auto p-6 space-y-6">
        <div>
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white"
            data-testid="text-page-title"
          >
            {isLao
              ? "ລະບົບດ່ານກວດກາ (Border Gate Keeper)"
              : "Border Gate Keeper System"}
          </h1>
          <p className="text-sm text-[#64748b] mt-0.5 ">
            {isLao
              ? "ກົມພາສີ ເປັນຜູ້ຮັບຜິດຊອບຂັ້ນຕອນສຸດທ້າຍໃນການປົດລັອກລົດຢູ່ດ່ານຊາຍແດນ — ລະບົບ Reject ທັນທີ ຖ້າໂກຕາໝົດ ຫຼື ອອກຜິດດ່ານ"
              : "Customs Department handles final step: unlock vehicles at border — auto-reject if quota depleted or wrong checkpoint"}
          </p>
        </div>

        <Card className="p-4 bg-gradient-to-r from-[#eef2ff] to-[#e0e7ff] dark:from-[#1e1b4b]/40 dark:to-[#312e81]/30 shadow-none border border-[#c7d2fe] dark:border-[#4338ca]/30 rounded-2xl">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#1a1d2e] flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#4f46e5]" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                {isLao
                  ? "ຂັ້ນຕອນການປົດລັອກຢູ່ດ່ານ (ໂດຍ ກົມພາສີ)"
                  : "Gate Unlock Process (by Customs Department)"}
              </p>
              <div className="flex flex-wrap gap-4 mt-2 text-xs text-[#475569] dark:text-[#94a3b8] ">
                <span className="flex items-center gap-1.5">
                  <ScanLineIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                  {isLao ? "1. ສະແກນ QR ລົດ" : "1. Scan vehicle QR"}
                </span>
                <span className="flex items-center gap-1.5">
                  <FileCheckIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                  {isLao ? "2. ກວດໂກຕາ ແລະ ເອກະສານ" : "2. Check quota & docs"}
                </span>
                <span className="flex items-center gap-1.5">
                  <ActivityIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                  {isLao ? "3. ກວດ GPS ເສັ້ນທາງ" : "3. Verify GPS route"}
                </span>
                <span className="flex items-center gap-1.5">
                  <UnlockIcon className="w-3.5 h-3.5 text-emerald-600" />
                  {isLao ? "4. ປົດລັອກ ຫຼື ປະຕິເສດ" : "4. Unlock or Reject"}
                </span>
              </div>
            </div>
          </div>
        </Card>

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
          <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
            {isLao
              ? "ກິດຈະກຳລ່າສຸດ (ການປົດລັອກ)"
              : "Recent Activity (Unlock Operations)"}
          </h3>
          <div className="space-y-2.5">
            {recentActivities.map((a, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3 rounded-xl bg-[#f8fafc] dark:bg-[#141625]"
                data-testid={`activity-${i}`}
              >
                {a.action === "unlocked" ? (
                  <UnlockIcon className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                ) : a.action === "rejected" ? (
                  <XCircleIcon className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                ) : (
                  <ClockIcon className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[#1e293b] dark:text-white">
                      {a.truck}
                    </span>
                    <span className="text-xs text-[#94a3b8]">—</span>
                    <span className="text-sm text-[#475569] dark:text-[#94a3b8] ">
                      {a.gate}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
                    {a.mineral}
                  </p>
                  {a.officer !== "-" && (
                    <p className="text-[11px] text-[#94a3b8] mt-0.5">
                      {a.officer}
                    </p>
                  )}
                  {a.reason && (
                    <p className="text-xs text-red-500 mt-0.5 ">{a.reason}</p>
                  )}
                </div>
                <span className="text-xs text-[#94a3b8] shrink-0">
                  {a.time}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <div className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div>
              <h2 className="text-base font-semibold text-[#1e293b] dark:text-white ">
                {isLao ? "ດ່ານກວດກາ" : "Border Gates"} ({filtered.length})
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                {isLao ? "ຄຸ້ມຄອງໂດຍ ກົມພາສີ" : "Managed by Customs Department"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-56">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <Input
                  placeholder={isLao ? "ຄົ້ນຫາ..." : "Search..."}
                  className="pl-9 rounded-xl"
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
                  className="h-10 gap-1.5 px-3 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColSet((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
                </Button>
                {showColSet && (
                  <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                    {(
                      [
                        "country",
                        "status",
                        "unlocked",
                        "pending",
                        "rejected",
                        "officers",
                      ] as const
                    ).map((key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVis((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              country: "ຊາຍແດນ",
                              status: "ສະຖານະ",
                              unlocked: "ປົດລັອກ",
                              pending: "ລໍຖ້າ",
                              rejected: "ປະຕິເສດ",
                              officers: "ເຈົ້າໜ້າທີ່",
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
                <tr className="bg-[#f8fafc] dark:bg-[#141625] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                    {isLao ? "ດ່ານ" : "Gate"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                    {isLao ? "ແຂວງ" : "Province"}
                  </th>
                  {colVis.country && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ຊາຍແດນ" : "Border"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ສະຖານະ" : "Status"}
                    </th>
                  )}
                  {colVis.unlocked && (
                    <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ປົດລັອກ" : "Unlocked"}
                    </th>
                  )}
                  {colVis.pending && (
                    <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ລໍຖ້າ" : "Pending"}
                    </th>
                  )}
                  {colVis.rejected && (
                    <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ປະຕິເສດ" : "Rejected"}
                    </th>
                  )}
                  {colVis.officers && (
                    <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ເຈົ້າໜ້າທີ່" : "Officers"}
                    </th>
                  )}
                  <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((g, idx) => (
                  <tr
                    key={g.id}
                    className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-gate-${g.id}`}
                  >
                    <td className="px-4 py-3 text-[#94a3b8] text-xs">
                      {(page - 1) * BG_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="px-4 py-3 text-[#1e293b] dark:text-white font-medium ">
                      {g.name}
                    </td>
                    <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8] ">
                      {g.province}
                    </td>
                    {colVis.country && (
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8] text-xs">
                        {g.country}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="px-4 py-3">
                        <Badge
                          className={`${g.status === "online" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"} border-0 rounded-lg text-[11px]`}
                        >
                          {g.status === "online"
                            ? isLao
                              ? "ອອນລາຍ"
                              : "Online"
                            : isLao
                              ? "ອອບລາຍ"
                              : "Offline"}
                        </Badge>
                      </td>
                    )}
                    {colVis.unlocked && (
                      <td className="px-4 py-3 text-center text-emerald-600 font-medium">
                        {g.todayUnlocked}
                      </td>
                    )}
                    {colVis.pending && (
                      <td className="px-4 py-3 text-center text-amber-600 font-medium">
                        {g.pendingUnlock}
                      </td>
                    )}
                    {colVis.rejected && (
                      <td className="px-4 py-3 text-center text-red-500 font-medium">
                        {g.todayRejected}
                      </td>
                    )}
                    {colVis.officers && (
                      <td className="px-4 py-3 text-center text-[#475569] dark:text-[#94a3b8]">
                        {g.officers}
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
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filtered.length > 0 ? (page - 1) * BG_PAGE_SIZE + 1 : 0}–${Math.min(page * BG_PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}</span>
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
