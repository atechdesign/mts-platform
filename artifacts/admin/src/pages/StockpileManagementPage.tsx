import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { NumberInput } from "@/components/NumberInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  WarehouseIcon,
  SearchIcon,
  FilterIcon,
  PlusIcon,
  PackageIcon,
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  CalendarIcon,
  SlidersHorizontalIcon,
  BotIcon,
  GitBranchIcon,
  ChevronDownIcon,
  AlertTriangleIcon,
  UserIcon,
  CameraIcon,
  TruckIcon,
  ArrowLeftIcon,
  LayoutGridIcon,
  ActivityIcon,
  MapPinIcon,
  ShieldAlertIcon,
  CheckCircle2Icon,
  XCircleIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


/* ─── Types ─── */
type ZoneStatus = "ເຕັມ" | "ປົກກະຕິ" | "ຕ່ຳ" | "ປິດ";
interface Zone {
  id: string;
  mineral: string;
  grade: number;
  capacity: number;
  current: number;
  status: ZoneStatus;
}
interface TruckLog {
  id: string;
  plate: string;
  zone: string;
  qty: number;
  time: string;
  action: "ເຂົ້າ" | "ອອກ";
}
interface Stockpile {
  id: string;
  name: string;
  location: string;
  alert: boolean;
  staff: string;
  cctvId: string;
  zones: Zone[];
  trucks: TruckLog[];
  company: string;
  logoUrl?: string;
}

/* ─── Mineral Colors ─── */
const MINERAL_COLOR: Record<string, string> = {
  ທອງຄຳ: "#f59e0b",
  ທອງແດງ: "#f97316",
  ແຮ່ເຫຼັກ: "#6b7280",
  ຖ່ານຫີນ: "#374151",
  ແຮ່ດີບຸກ: "#8b5cf6",
  ຫີນກາວ: "#06b6d4",
  ຊີມັງ: "#64748b",
};

const ZONE_STATUS_STYLE: Record<
  ZoneStatus,
  { bg: string; text: string; label_lo: string }
> = {
  ເຕັມ: { bg: "#fef2f2", text: "#dc2626", label_lo: "ເຕັມ" },
  ປົກກະຕິ: { bg: "#f0fdf4", text: "#16a34a", label_lo: "ປົກກະຕິ" },
  ຕ່ຳ: { bg: "#fff7ed", text: "#ea580c", label_lo: "ຕ່ຳ" },
  ປິດ: { bg: "#f1f5f9", text: "#94a3b8", label_lo: "ປິດ" },
};

/* ─── Data ─── */
const DEFAULT_STOCKPILES = [];


const FISCAL_YEARS = [
  "2023 - 2024",
  "2024 - 2025",
  "2025 - 2026",
  "2026 - 2027",
];
const MINERAL_OPTIONS = [
  "ທັງໝົດ",
  "ທອງຄຳ",
  "ທອງແດງ",
  "ແຮ່ເຫຼັກ",
  "ຖ່ານຫີນ",
  "ແຮ່ດີບຸກ",
  "ຫີນກາວ",
  "ຊີມັງ",
];

const statusColorMap: Record<string, string> = {
  ປົກກະຕິ: "bg-[#dcfce7] text-[#16a34a]",
  ໃກ້ເຕັມ: "bg-[#fff7ed] text-[#ea580c]",
  ຕ່ຳ: "bg-[#fef2f2] text-[#dc2626]",
  ຮັບແລ້ວ: "bg-[#dcfce7] text-[#16a34a]",
  ກຳລັງຂົນສົ່ງ: "bg-[#dbeafe] text-[#2563eb]",
  ລໍຖ້າກວດ: "bg-[#fff7ed] text-[#ea580c]",
  ສົ່ງແລ້ວ: "bg-[#dcfce7] text-[#16a34a]",
  ລໍຖ້າອະນຸມັດ: "bg-[#fef3c7] text-[#d97706]",
};

const balanceData = [
  {
    id: 1,
    location: "ລານພັກ ວຽງຈັນ",
    mineral: "ທອງຄຳ",
    quantity: 1250,
    quality: 98.5,
    date: "2025-03-01",
    status: "ປົກກະຕິ",
  },
  {
    id: 2,
    location: "ລານພັກ ສະຫວັນນະເຂດ",
    mineral: "ທອງແດງ",
    quantity: 28500,
    quality: 94.2,
    date: "2025-03-01",
    status: "ປົກກະຕິ",
  },
  {
    id: 3,
    location: "ລານພັກ ຄຳມ່ວນ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: 65000,
    quality: 88.7,
    date: "2025-02-28",
    status: "ໃກ້ເຕັມ",
  },
  {
    id: 4,
    location: "ລານພັກ ຫຼວງພະບາງ",
    mineral: "ຖ່ານຫີນ",
    quantity: 42000,
    quality: 91.3,
    date: "2025-02-28",
    status: "ປົກກະຕິ",
  },
  {
    id: 5,
    location: "ລານພັກ ຊຽງຂວາງ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: 5600,
    quality: 96.1,
    date: "2025-02-27",
    status: "ປົກກະຕິ",
  },
  {
    id: 6,
    location: "ລານພັກ ບໍລິຄຳໄຊ",
    mineral: "ຫີນກາວ",
    quantity: 18900,
    quality: 85.4,
    date: "2025-02-27",
    status: "ຕ່ຳ",
  },
  {
    id: 7,
    location: "ລານພັກ ຈຳປາສັກ",
    mineral: "ຊີມັງ",
    quantity: 22000,
    quality: 92.8,
    date: "2025-02-26",
    status: "ປົກກະຕິ",
  },
  {
    id: 8,
    location: "ລານພັກ ອັດຕະປື",
    mineral: "ທອງຄຳ",
    quantity: 890,
    quality: 97.6,
    date: "2025-02-26",
    status: "ປົກກະຕິ",
  },
];
const incomingData = [
  {
    id: 1,
    location: "ລານພັກ ວຽງຈັນ",
    mineral: "ທອງຄຳ",
    quantity: 320,
    quality: 98.1,
    date: "2025-03-01",
    status: "ຮັບແລ້ວ",
  },
  {
    id: 2,
    location: "ລານພັກ ສະຫວັນນະເຂດ",
    mineral: "ທອງແດງ",
    quantity: 5800,
    quality: 93.8,
    date: "2025-03-01",
    status: "ຮັບແລ້ວ",
  },
  {
    id: 3,
    location: "ລານພັກ ຄຳມ່ວນ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: 12500,
    quality: 87.5,
    date: "2025-02-28",
    status: "ກຳລັງຂົນສົ່ງ",
  },
  {
    id: 4,
    location: "ລານພັກ ຫຼວງພະບາງ",
    mineral: "ຖ່ານຫີນ",
    quantity: 8200,
    quality: 90.1,
    date: "2025-02-28",
    status: "ຮັບແລ້ວ",
  },
  {
    id: 5,
    location: "ລານພັກ ຊຽງຂວາງ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: 1400,
    quality: 95.7,
    date: "2025-02-27",
    status: "ຮັບແລ້ວ",
  },
  {
    id: 6,
    location: "ລານພັກ ບໍລິຄຳໄຊ",
    mineral: "ຫີນກາວ",
    quantity: 3600,
    quality: 84.9,
    date: "2025-02-27",
    status: "ລໍຖ້າກວດ",
  },
];
const outgoingData = [
  {
    id: 1,
    location: "ລານພັກ ວຽງຈັນ",
    mineral: "ທອງຄຳ",
    quantity: 280,
    quality: 98.3,
    date: "2025-03-01",
    status: "ສົ່ງແລ້ວ",
  },
  {
    id: 2,
    location: "ລານພັກ ສະຫວັນນະເຂດ",
    mineral: "ທອງແດງ",
    quantity: 4200,
    quality: 94.0,
    date: "2025-03-01",
    status: "ສົ່ງແລ້ວ",
  },
  {
    id: 3,
    location: "ລານພັກ ຄຳມ່ວນ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: 9800,
    quality: 88.2,
    date: "2025-02-28",
    status: "ກຳລັງຂົນສົ່ງ",
  },
  {
    id: 4,
    location: "ລານພັກ ຫຼວງພະບາງ",
    mineral: "ຖ່ານຫີນ",
    quantity: 6500,
    quality: 90.5,
    date: "2025-02-28",
    status: "ສົ່ງແລ້ວ",
  },
  {
    id: 5,
    location: "ລານພັກ ຊຽງຂວາງ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: 1100,
    quality: 95.3,
    date: "2025-02-27",
    status: "ສົ່ງແລ້ວ",
  },
  {
    id: 6,
    location: "ລານພັກ ບໍລິຄຳໄຊ",
    mineral: "ຫີນກາວ",
    quantity: 2800,
    quality: 85.1,
    date: "2025-02-27",
    status: "ລໍຖ້າອະນຸມັດ",
  },
];

const MINERAL_TYPES_DATA = [
  {
    mineral: "ທອງຄຳ",
    en: "Gold",
    unit: "ກຣາມ",
    density: "19.3 g/cm³",
    grade: "≥ 95%",
    storage: "ຫ້ອງນ໋ອງ",
    maxTemp: "25°C",
    capacity: 5000,
    current: 2140,
  },
  {
    mineral: "ທອງແດງ",
    en: "Copper",
    unit: "ໂຕນ",
    density: "8.9 g/cm³",
    grade: "≥ 85%",
    storage: "ສາງເປີດ",
    maxTemp: "40°C",
    capacity: 60000,
    current: 43700,
  },
  {
    mineral: "ແຮ່ເຫຼັກ",
    en: "Iron Ore",
    unit: "ໂຕນ",
    density: "5.2 g/cm³",
    grade: "≥ 62%",
    storage: "ລານກາງແຈ້ງ",
    maxTemp: "—",
    capacity: 150000,
    current: 99500,
  },
  {
    mineral: "ຖ່ານຫີນ",
    en: "Coal",
    unit: "ໂຕນ",
    density: "1.3 g/cm³",
    grade: "≥ 60%",
    storage: "ສາງປິດ",
    maxTemp: "35°C",
    capacity: 80000,
    current: 50700,
  },
  {
    mineral: "ແຮ່ດີບຸກ",
    en: "Tin",
    unit: "ໂຕນ",
    density: "7.3 g/cm³",
    grade: "≥ 70%",
    storage: "ສາງເປີດ",
    maxTemp: "40°C",
    capacity: 20000,
    current: 8900,
  },
  {
    mineral: "ຫີນກາວ",
    en: "Gypsum",
    unit: "ໂຕນ",
    density: "2.3 g/cm³",
    grade: "≥ 80%",
    storage: "ລານກາງແຈ້ງ",
    maxTemp: "—",
    capacity: 40000,
    current: 18900,
  },
  {
    mineral: "ຊີມັງ",
    en: "Cement",
    unit: "ໂຕນ",
    density: "1.5 g/cm³",
    grade: "≥ 75%",
    storage: "ສາງປິດ",
    maxTemp: "30°C",
    capacity: 50000,
    current: 22000,
  },
];

const MOVEMENT_DATA = [
  {
    id: 1,
    from: "ລານ ສະຫວັນນະເຂດ",
    to: "ລານ ວຽງຈັນ",
    mineral: "ທອງຄຳ",
    qty: 420,
    date: "2025-03-04",
    reason: "ຈັດສັນຕາມຄຳຮ້ອງຂໍ",
    status: "ສຳເລັດ",
  },
  {
    id: 2,
    from: "ລານ ຄຳມ່ວນ",
    to: "ທ່າເຮືອ ສະຫວັນ",
    mineral: "ແຮ່ເຫຼັກ",
    qty: 9800,
    date: "2025-03-03",
    reason: "ສົ່ງອອກ",
    status: "ກຳລັງຂົນ",
  },
  {
    id: 3,
    from: "ລານ ຊຽງຂວາງ",
    to: "ໂຮງງານ ວຽງຈັນ",
    mineral: "ແຮ່ດີບຸກ",
    qty: 1100,
    date: "2025-03-02",
    reason: "ຜ່ານການຜະລິດ",
    status: "ສຳເລັດ",
  },
  {
    id: 4,
    from: "ລານ ຫຼວງພະບາງ",
    to: "ລານ ວຽງຈັນ",
    mineral: "ຖ່ານຫີນ",
    qty: 5200,
    date: "2025-03-02",
    reason: "ດຸ່ນດ່ຽງ Stock",
    status: "ລໍຖ້າ",
  },
  {
    id: 5,
    from: "ລານ ອັດຕະປື",
    to: "ທ່າເຮືອ ປາກເຊ",
    mineral: "ທອງຄຳ",
    qty: 150,
    date: "2025-03-01",
    reason: "ສົ່ງອອກ",
    status: "ສຳເລັດ",
  },
  {
    id: 6,
    from: "ລານ ເຊກອງ",
    to: "ລານ ສະຫວັນນະເຂດ",
    mineral: "ທອງແດງ",
    qty: 3400,
    date: "2025-02-28",
    reason: "ດຸ່ນດ່ຽງ Stock",
    status: "ສຳເລັດ",
  },
  {
    id: 7,
    from: "ລານ ໄຊຍະບູລີ",
    to: "ໂຮງຫຼອມ ວຽງຈັນ",
    mineral: "ແຮ່ເຫຼັກ",
    qty: 12000,
    date: "2025-02-27",
    reason: "ຜ່ານການຜະລິດ",
    status: "ສຳເລັດ",
  },
  {
    id: 8,
    from: "ລານ ຜົ້ງສາລີ",
    to: "ທ່າ ບໍ່ແຕນ",
    mineral: "ຖ່ານຫີນ",
    qty: 2800,
    date: "2025-02-27",
    reason: "ສົ່ງອອກ ຈີນ",
    status: "ກຳລັງຂົນ",
  },
];

type TabKey = "balance" | "incoming" | "outgoing";
type ModuleTab = "stockpiles" | "record" | "types" | "movement";

/* ─── Semi-circle Gauge SVG ─── */
function SemiGauge({ pct, color }: { pct: number; color: string }) {
  const r = 46;
  const cx = 60,
    cy = 62;
  const half = Math.PI * r;
  const offset = half * (1 - Math.min(pct, 100) / 100);
  return (
    <svg viewBox="0 0 120 72" className="w-full">
      <path
        d={`M ${cx - r},${cy} A ${r},${r} 0 0,1 ${cx + r},${cy}`}
        fill="none"
        stroke="#e2e8f0"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d={`M ${cx - r},${cy} A ${r},${r} 0 0,1 ${cx + r},${cy}`}
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={half}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
      <text
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        fontSize="20"
        fontWeight="700"
        fill="#1e293b"
      >
        {pct}%
      </text>
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize="9" fill="#94a3b8">
        ນຳໃຊ້
      </text>
    </svg>
  );
}

/* ─── Zone Mini Grid ─── */
function ZoneMiniGrid({ zones }: { zones: Zone[] }) {
  const cols = zones.length <= 2 ? zones.length : Math.ceil(zones.length / 2);
  return (
    <div
      className="grid gap-1 mt-1"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
    >
      {zones.map((z) => {
        const pct = Math.round((z.current / z.capacity) * 100);
        const color = MINERAL_COLOR[z.mineral] ?? "#64748b";
        const st = ZONE_STATUS_STYLE[z.status];
        return (
          <div
            key={z.id}
            className="rounded-lg p-1.5 text-center border"
            style={{ background: color + "12", borderColor: color + "30" }}
          >
            <div className="text-[9px] font-bold mb-0.5" style={{ color }}>
              Zone {z.id}
            </div>
            <div className="text-[8px] text-[#64748b] truncate leading-tight">
              {z.mineral}
            </div>
            <div className="text-[10px] font-bold mt-0.5" style={{ color }}>
              {pct}%
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Zone Detail Map ─── */
function ZoneMap({ sp, onBack }: { sp: Stockpile; onBack: () => void }) {
  const totalCap = sp.zones.reduce((s, z) => s + z.capacity, 0);
  const totalCur = sp.zones.reduce((s, z) => s + z.current, 0);
  const overallPct = Math.round((totalCur / totalCap) * 100);
  const gaugeColor =
    overallPct >= 85 ? "#dc2626" : overallPct >= 60 ? "#d97706" : "#16a34a";
  const font = "";

  return (
    <div className={`flex flex-col gap-6 p-6 ${font}`}>
      {/* Back + header */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f0eeff] text-[#4f46e5] text-xs font-medium transition-colors"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          ກັບຄືນ
        </button>
        <div>
          <h2 className="text-base font-bold text-[#1e293b] dark:text-white">{sp.name}</h2>
          <div className="flex items-center gap-1 text-xs text-[#64748b]">
            <MapPinIcon className="w-3 h-3" />
            {sp.location}
          </div>
        </div>
        {sp.alert && (
          <span className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-xs font-medium border border-red-200">
            <ShieldAlertIcon className="w-3.5 h-3.5" />
            Alert
          </span>
        )}
      </div>

      {/* Top stats + staff */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Gauge */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 flex flex-col items-center shadow-sm">
          <p className="text-xs font-semibold text-[#64748b] mb-2">
            ການນຳໃຊ້ລວມ
          </p>
          <div className="w-48 max-w-full">
            <SemiGauge pct={overallPct} color={gaugeColor} />
          </div>
          <div className="mt-1 text-center">
            <p className="text-sm font-bold text-[#1e293b] dark:text-white">
              {totalCur.toLocaleString()}{" "}
              <span className="text-xs font-normal text-[#94a3b8]">
                / {totalCap.toLocaleString()} T
              </span>
            </p>
          </div>
        </div>

        {/* Zone stats */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#64748b] mb-3">ສະຫຼຸບໂຊນ</p>
          <div className="flex flex-col gap-2.5">
            {sp.zones.map((z) => {
              const pct = Math.round((z.current / z.capacity) * 100);
              const color = MINERAL_COLOR[z.mineral] ?? "#64748b";
              const st = ZONE_STATUS_STYLE[z.status];
              return (
                <div key={z.id} className="flex items-center gap-3">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0 text-white"
                    style={{ background: color }}
                  >
                    {z.id}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs font-medium text-[#1e293b] dark:text-white truncate">
                        {z.mineral}
                      </span>
                      <span
                        className="text-[10px] font-bold ml-2"
                        style={{ color }}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: color }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-[9px] text-[#94a3b8]">
                        Ore grade: {z.grade}%
                      </span>
                      <span
                        className="text-[9px] font-medium px-1.5 py-0.5 rounded-full"
                        style={{ background: st.bg, color: st.text }}
                      >
                        {st.label_lo}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Staff + CCTV */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 shadow-sm flex flex-col gap-4">
          {/* Company owner */}
          <div>
            <p className="text-xs font-semibold text-[#64748b] mb-3">
              ບໍລິສັດເຈົ້າຂອງ
            </p>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348]">
              <CompanyAvatar src={sp.logoUrl} name={sp.company} size={48} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#1e293b] dark:text-white line-clamp-2 ">
                  {sp.company}
                </p>
                <p className="text-[10px] text-[#94a3b8] mt-0.5">
                  ເຈົ້າຂອງລານພັກ
                </p>
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#64748b] mb-3">
              ຂໍ້ມູນປ່ຽນຜ່ານ
            </p>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="w-9 h-9 rounded-full bg-[#eef2ff] flex items-center justify-center flex-shrink-0">
                <UserIcon className="w-4 h-4 text-[#4f46e5]" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  {sp.staff}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  ຜູ້ຮັບຜິດຊອບປ້ອງກັນ
                </p>
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#64748b] mb-2">
              ກ້ອງວົງຈອນປິດ
            </p>
            <a
              href="/cctv-center"
              className="flex items-center gap-2.5 p-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] hover:border-[#4f46e5] transition-all group"
            >
              <div className="w-9 h-9 rounded-xl bg-[#0f172a] flex items-center justify-center flex-shrink-0">
                <CameraIcon className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#1e293b] dark:text-white group-hover:text-[#4f46e5]">
                  {sp.cctvId}
                </p>
                <p className="text-[10px] text-[#94a3b8]">ກົດເບິ່ງ Feed ສົດ</p>
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse flex-shrink-0" />
            </a>
          </div>
        </div>
      </div>

      {/* Zone Map Grid (visual) */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LayoutGridIcon className="w-4 h-4 text-[#4f46e5]" />
            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
              ຜັງໂຊນ (Zone Layout)
            </h3>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-[#64748b]">
            {Object.entries(ZONE_STATUS_STYLE)
              .slice(0, 3)
              .map(([k, v]) => (
                <div key={k} className="flex items-center gap-1">
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{ background: v.text }}
                  />
                  {v.label_lo}
                </div>
              ))}
          </div>
        </div>
        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${Math.min(sp.zones.length, 4)}, 1fr)`,
          }}
        >
          {sp.zones.map((z) => {
            const pct = Math.round((z.current / z.capacity) * 100);
            const color = MINERAL_COLOR[z.mineral] ?? "#64748b";
            const st = ZONE_STATUS_STYLE[z.status];
            return (
              <div
                key={z.id}
                className="relative rounded-2xl p-4 border-2 transition-all hover:shadow-md cursor-pointer group"
                style={{ background: color + "0D", borderColor: color + "40" }}
              >
                {/* Zone label */}
                <div className="flex items-center justify-between mb-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-white shadow-sm"
                    style={{ background: color }}
                  >
                    {z.id}
                  </div>
                  <span
                    className="text-[10px] font-semibold px-2 py-1 rounded-full"
                    style={{ background: st.bg, color: st.text }}
                  >
                    {st.label_lo}
                  </span>
                </div>

                {/* Mineral */}
                <p className="text-sm font-bold text-[#1e293b] dark:text-white mb-0.5">
                  {z.mineral}
                </p>
                <p className="text-[10px] text-[#94a3b8] mb-3">
                  Ore Grade:{" "}
                  <span className="font-semibold" style={{ color }}>
                    {z.grade}%
                  </span>
                </p>

                {/* Progress bar */}
                <div className="mb-1.5">
                  <div className="flex justify-between text-[9px] text-[#94a3b8] mb-1">
                    <span>ການນຳໃຊ້</span>
                    <span className="font-bold" style={{ color }}>
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-white/60 dark:bg-[#12141f]/60 rounded-full overflow-hidden border border-white">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: color }}
                    />
                  </div>
                </div>

                {/* Volume */}
                <div className="text-[10px] text-[#64748b]">
                  <span className="font-bold text-[#1e293b] dark:text-white">
                    {z.current.toLocaleString()}
                  </span>
                  {" / "}
                  {z.capacity.toLocaleString()} T
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transaction log */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <div className="flex items-center gap-2">
            <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
              ປະຫວັດລົດຂົນສົ່ງ
            </h3>
            <span className="text-xs bg-[#eef2ff] text-[#4f46e5] px-2 py-0.5 rounded-full font-medium">
              {sp.trucks.length} ຄັນ
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f8fafc] dark:bg-[#0f111a]">
              <tr>
                {["ທະບຽນລົດ", "ໂຊນຮັບ", "ປະລິມານ (T)", "ເວລາ", "ປະເພດ"].map(
                  (h, i) => (
                    <th
                      key={i}
                      className="text-left px-5 py-3 text-[#64748b] font-semibold"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {sp.trucks.map((t, i) => {
                const zoneObj = sp.zones.find((z) => z.id === t.zone);
                const color = zoneObj
                  ? (MINERAL_COLOR[zoneObj.mineral] ?? "#64748b")
                  : "#64748b";
                return (
                  <tr
                    key={t.id}
                    className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <TruckIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                        <span className="font-mono font-semibold text-[#1e293b] dark:text-white">
                          {t.plate}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1.5">
                        <div
                          className="w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold text-white"
                          style={{ background: color }}
                        >
                          {t.zone}
                        </div>
                        <span className="text-[#64748b]">
                          {zoneObj?.mineral ?? t.zone}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-semibold text-[#1e293b] dark:text-white">
                      {t.qty.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-mono text-[#64748b]">
                      {t.time}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                          t.action === "ເຂົ້າ"
                            ? "bg-[#dcfce7] text-[#16a34a]"
                            : "bg-[#fef2f2] text-[#dc2626]"
                        }`}
                      >
                        {t.action === "ເຂົ້າ" ? (
                          <ArrowDownToLineIcon className="w-2.5 h-2.5" />
                        ) : (
                          <ArrowUpFromLineIcon className="w-2.5 h-2.5" />
                        )}
                        {t.action}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
export const StockpileManagementPage = (): JSX.Element => {
  const { data: stockpilesResponse, isLoading: isLoadingStockpiles } = useQuery<any>({
    queryKey: ["/api/stockpiles"],
  });
  const STOCKPILES: Stockpile[] = stockpilesResponse?.data || [];

  const { language } = useLanguage();
  const isLo = language === "lo";
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  const [selectedYear, setSelectedYear] = useState("2025 - 2026");
  const [activeTab, setActiveTab] = useState<TabKey>("balance");
  const [searchTerm, setSearchTerm] = useState("");
  const [mineralFilter, setMineralFilter] = useState("ທັງໝົດ");
  const [moduleTab, setModuleTab] = useState<ModuleTab>("stockpiles");
  const [recForm, setRecForm] = useState({
    location: "",
    mineral: "ທອງຄຳ",
    qty: "",
    quality: "",
    date: "",
    type: "balance",
    note: "",
  });
  const [recList, setRecList] = useState<any[]>([]);
  const [movForm, setMovForm] = useState({
    from: "",
    to: "",
    mineral: "ທອງຄຳ",
    qty: "",
    date: "",
    reason: "",
    note: "",
  });
  const [movList, setMovList] = useState<any[]>([...MOVEMENT_DATA]);
  const [selectedSP, setSelectedSP] = useState<Stockpile | null>(null);
  const [spSearch, setSpSearch] = useState("");

  const font = "";

  const MODULE_TABS: { id: ModuleTab; lo: string }[] = [
    { id: "stockpiles", lo: "ລານພັກ" },
    { id: "record", lo: "ບັນທຶກ Stock" },
    { id: "types", lo: "ປະເພດແຮ່" },
    { id: "movement", lo: "ການເຄື່ອນຍ້າຍ" },
  ];

  /* Executive Summary */
  const totalCapacity = STOCKPILES.reduce(
    (s, sp) => s + sp.zones.reduce((ss, z) => ss + z.capacity, 0),
    0,
  );
  const totalCurrent = STOCKPILES.reduce(
    (s, sp) => s + sp.zones.reduce((ss, z) => ss + z.current, 0),
    0,
  );
  const occupancyPct = Math.round((totalCurrent / totalCapacity) * 100);
  const totalZones = STOCKPILES.reduce((s, sp) => s + sp.zones.length, 0);
  const activeZones = STOCKPILES.reduce(
    (s, sp) => s + sp.zones.filter((z) => z.status !== "ປິດ").length,
    0,
  );
  const alertCount = STOCKPILES.filter((sp) => sp.alert).length;

  const execCards = [
    {
      id: "capacity",
      label: "ຄວາມຈຸລວມ",
      value: `${(totalCapacity / 1000).toFixed(0)}K T`,
      sub: `${totalCapacity.toLocaleString()} ໂຕນ`,
      icon: WarehouseIcon,
      bg: "bg-[#eef2ff]",
      iconColor: "text-[#4f46e5]",
      trend: "+2 ລານ",
      up: true,
    },
    {
      id: "occupancy",
      label: "ປ່ຽງຂຸດລຸ້ນ",
      value: `${occupancyPct}%`,
      sub: `${totalCurrent.toLocaleString()} / ${totalCapacity.toLocaleString()} T`,
      icon: ActivityIcon,
      bg: occupancyPct >= 85 ? "bg-[#fef2f2]" : "bg-[#f0fdf4]",
      iconColor: occupancyPct >= 85 ? "text-[#dc2626]" : "text-[#16a34a]",
      trend: occupancyPct >= 85 ? "⚠ ໃກ້ເຕັມ" : "ປົກກະຕິ",
      up: occupancyPct < 85,
    },
    {
      id: "zones",
      label: "ໂຊນທີ່ໃຊ້ງານ",
      value: `${activeZones} / ${totalZones}`,
      sub: "ໂຊນ",
      icon: LayoutGridIcon,
      bg: "bg-[#fef3c7]",
      iconColor: "text-[#d97706]",
      trend: `${STOCKPILES.length} ລານ`,
      up: true,
    },
    {
      id: "alerts",
      label: "Alert Status",
      value: alertCount === 0 ? "ປົກກະຕິ" : `${alertCount} ລານ`,
      sub: alertCount === 0 ? "ທຸກລານ OK" : "ຕ້ອງການດູແລ",
      icon: alertCount === 0 ? CheckCircle2Icon : ShieldAlertIcon,
      bg: alertCount === 0 ? "bg-[#f0fdf4]" : "bg-[#fef2f2]",
      iconColor: alertCount === 0 ? "text-[#16a34a]" : "text-[#dc2626]",
      trend: alertCount === 0 ? "All clear" : "ດ່ວນ!",
      up: alertCount === 0,
    },
  ];

  /* Filtered stockpiles */
  const filteredSP = useMemo(
    () =>
      STOCKPILES.filter(
        (sp) =>
          spSearch === "" ||
          sp.name.includes(spSearch) ||
          sp.location.includes(spSearch),
      ),
    [spSearch],
  );

  const movStatusColor: Record<string, string> = {
    ສຳເລັດ: "bg-[#dcfce7] text-[#16a34a]",
    ກຳລັງຂົນ: "bg-[#dbeafe] text-[#2563eb]",
    ລໍຖ້າ: "bg-[#fef3c7] text-[#d97706]",
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: "balance", label: "ຍອດສະສົມ" },
    { key: "incoming", label: "ແຮ່ເຂົ້າ" },
    { key: "outgoing", label: "ແຮ່ອອກ" },
  ];

  const currentData = useMemo(() => {
    const source =
      activeTab === "balance"
        ? balanceData
        : activeTab === "incoming"
          ? incomingData
          : outgoingData;
    return source.filter((row) => {
      const matchSearch =
        searchTerm === "" ||
        row.location.includes(searchTerm) ||
        row.mineral.includes(searchTerm);
      const matchMineral =
        mineralFilter === "ທັງໝົດ" || row.mineral === mineralFilter;
      return matchSearch && matchMineral;
    });
  }, [activeTab, searchTerm, mineralFilter]);

  return (
    <div className={`pt-[64px] bg-[#f8fafc] dark:bg-[#0f111a] ${font}`}>
      {/* ── Header ── */}
      <header className="sticky top-[64px] z-10 backdrop-blur-sm pb-3 px-6 w-full bg-[#f8fafc] dark:bg-[#0f111a]/95 dark:bg-[#0f111a]/95 border-b border-[#e2e8f0] dark:border-[#2d3348]">
        <div className="max-w-[1560px] mx-auto pt-4">
          <nav className="flex items-center mb-1.5">
            <div className="inline-flex items-center gap-1.5 text-sm">
              <span className="text-[#64748b]">ການດຳເນີນງານ</span>
              <span className="text-[#64748b]">/</span>
              <span className="text-[#4f46e5] font-medium">ລານພັກແຮ່ທາດ</span>
            </div>
          </nav>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex-1">
              <div className="flex items-center gap-2.5">
                <h1 className="font-bold text-[#1e293b] dark:text-[#e2e8f0] text-xl">
                  {isLo ? "ການຄຸ້ມຄອງລານພັກແຮ່ທາດ" : "Stockpile Management"}
                </h1>
                <span className="text-xs bg-[#4f46e5] text-white px-2.5 py-1 rounded-full font-bold">
                  {STOCKPILES.length} {isLo ? "ລານ" : "yards"}
                </span>
                {alertCount > 0 && (
                  <span className="text-xs bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
                    <ShieldAlertIcon className="w-3 h-3" />
                    {formatNumber(alertCount)} Alert
                  </span>
                )}
              </div>
              <p className="text-xs text-[#64748b] mt-0.5">
                ຕິດຕາມ ແລະ ຄຸ້ມຄອງລານພັກ, ໂຊນ ແລະ ການຂົນສົ່ງແຮ່ທາດ
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-lg px-3 py-1.5">
                <CalendarIcon className="w-4 h-4 text-[#64748b]" />
                <select
                  className="bg-transparent text-sm text-[#1e293b] dark:text-[#e2e8f0] outline-none cursor-pointer"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                >
                  {FISCAL_YEARS.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </div>

              {/* AI Checker */}
              <div className="relative" ref={aiRef}>
                <button
                  onClick={() => {
                    setAiOpen((v) => !v);
                    setTrackOpen(false);
                    setIssueOpen(false);
                  }}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] text-[#1e293b] dark:text-white"}`}
                >
                  <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                  <span>AI ກວດສອບ</span>
                  <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                    2
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {aiOpen && (
                  <div className="absolute left-0 top-full mt-2 w-[300px] z-30 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl">
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
                      <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                      <p className="font-semibold text-sm text-[#1e293b] dark:text-white">
                        AI ກວດສອບ
                      </p>
                    </div>
                    <div className="p-3 flex flex-col gap-2">
                      {[
                        {
                          label: "ຍອດ Stock",
                          sub: "ກວດຄວາມຄົບຖ້ວນ",
                          bg: "bg-[#f0fdf4]",
                          icon: "✅",
                        },
                        {
                          label: "ຄວາມສ່ຽງ",
                          sub: "ໂຊນໃກ້ເຕັມ",
                          bg: "bg-[#fef2f2]",
                          icon: "🔍",
                        },
                        {
                          label: "ເຄື່ອນໄຫວ",
                          sub: "ການນຳໃຊ້",
                          bg: "bg-[#eff6ff]",
                          icon: "📊",
                        },
                      ].map((item, i) => (
                        <div
                          key={i}
                          className={`${item.bg} rounded-xl px-3 py-2.5 flex items-center gap-3 cursor-pointer`}
                        >
                          <span>{item.icon}</span>
                          <div>
                            <p className="text-xs font-medium text-[#1e293b] dark:text-white">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#64748b]">
                              {item.sub}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors">
                <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
                <span>Workflow</span>
              </button>

              <button className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors">
                <PlusIcon className="w-4 h-4" />
                <span>+ ເພີ່ມລານ</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Module Tab Bar ── */}
      <div className="flex gap-0 border-b border-[#e2e8f0] dark:border-[#334155] px-6 bg-white dark:bg-[#1a1d2e] overflow-x-auto">
        {MODULE_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setModuleTab(tab.id);
              setSelectedSP(null);
            }}
            className={`px-5 py-3 text-xs font-medium whitespace-nowrap border-b-2 transition-all ${font} ${
              moduleTab === tab.id
                ? "border-[#4f46e5] text-[#4f46e5]"
                : "border-transparent text-[#94a3b8] hover:text-[#1e293b] dark:text-white"
            }`}
          >
            {tab.lo}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════
     TAB: ລານພັກ (Stockpiles)
   ════════════════════════════════ */}
      {moduleTab === "stockpiles" && (
        <main className="bg-[#f8fafc] dark:bg-[#0f111a]">
          {selectedSP ? (
            <ZoneMap sp={selectedSP} onBack={() => setSelectedSP(null)} />
          ) : (
            <div className="max-w-[1560px] mx-auto px-6 py-6 flex flex-col gap-6">
              {/* Executive Summary */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {execCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.id}
                      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className={`${card.bg} rounded-xl p-2.5`}>
                          <Icon className={`w-5 h-5 ${card.iconColor}`} />
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-1 rounded-full ${
                            card.up
                              ? "bg-[#dcfce7] text-[#16a34a]"
                              : "bg-[#fef2f2] text-[#dc2626]"
                          }`}
                        >
                          {card.trend}
                        </span>
                      </div>
                      <p className="text-2xl font-bold text-[#1e293b] dark:text-white mb-0.5">
                        {card.value}
                      </p>
                      <p className="text-xs text-[#64748b]">{card.label}</p>
                      <p className="text-[10px] text-[#94a3b8] mt-0.5">
                        {card.sub}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Search bar */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-3 py-2 flex-1 max-w-[400px] shadow-sm">
                  <SearchIcon className="w-4 h-4 text-[#94a3b8] flex-shrink-0" />
                  <input
                    type="text"
                    placeholder={isLo ? "ຄົ້ນຫາລານພັກ, ສະຖານທີ່..." : "Search yard, location..."}
                    className="bg-transparent text-sm text-[#1e293b] dark:text-white outline-none w-full placeholder:text-[#94a3b8]"
                    value={spSearch}
                    onChange={(e) => setSpSearch(e.target.value)}
                  />
                </div>
                <span className="text-xs text-[#64748b] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] px-3 py-2 rounded-xl shadow-sm">
                  {filteredSP.length} ລານ
                </span>
              </div>

              {/* Stockpile Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredSP.map((sp) => {
                  const totalCap = sp.zones.reduce((s, z) => s + z.capacity, 0);
                  const totalCur = sp.zones.reduce((s, z) => s + z.current, 0);
                  const pct = Math.round((totalCur / totalCap) * 100);
                  const gaugeColor =
                    pct >= 85 ? "#dc2626" : pct >= 60 ? "#d97706" : "#16a34a";

                  return (
                    <div
                      key={sp.id}
                      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer group"
                      onClick={() => setSelectedSP(sp)}
                    >
                      {/* Card header */}
                      <div className="px-5 pt-5 pb-3 border-b border-[#f1f5f9]">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white group-hover:text-[#4f46e5] transition-colors truncate">
                                {sp.name}
                              </h3>
                              {sp.alert && (
                                <ShieldAlertIcon className="w-4 h-4 text-red-500 flex-shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-[#94a3b8]">
                              <MapPinIcon className="w-3 h-3" />
                              {sp.location}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 flex-shrink-0">
                            <CompanyAvatar
                              src={sp.logoUrl}
                              name={sp.company}
                              size={48}
                            />
                            <p className="text-[10px] text-[#94a3b8]">
                              {sp.zones.length} ໂຊນ · {sp.trucks.length} ຄັນ
                            </p>
                          </div>
                        </div>
                        <p
                          className="text-[10px] text-[#64748b] mt-1.5 truncate "
                          title={sp.company}
                        >
                          {sp.company}
                        </p>
                      </div>

                      {/* Semi-circle + Zone grid */}
                      <div className="px-5 py-3 grid grid-cols-2 gap-4 items-start">
                        {/* Left: gauge */}
                        <div>
                          <p className="text-[10px] text-[#94a3b8] mb-1 text-center">
                            ການນຳໃຊ້ລວມ
                          </p>
                          <SemiGauge pct={pct} color={gaugeColor} />
                          <p className="text-center text-[10px] text-[#64748b] -mt-1">
                            <span className="font-bold text-[#1e293b] dark:text-white">
                              {(totalCur / 1000).toFixed(1)}K
                            </span>
                            {" / "}
                            {(totalCap / 1000).toFixed(0)}K T
                          </p>
                        </div>

                        {/* Right: zone mini grid */}
                        <div>
                          <p className="text-[10px] text-[#94a3b8] mb-1">
                            ສະຫຼຸບໂຊນ
                          </p>
                          <ZoneMiniGrid zones={sp.zones} />
                        </div>
                      </div>

                      {/* Card footer */}
                      <div className="px-5 pb-4 pt-2 border-t border-[#f1f5f9] flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[10px] text-[#64748b]">
                          <UserIcon className="w-3 h-3" />
                          {sp.staff}
                        </div>
                        <button
                          className="text-[11px] text-[#4f46e5] font-semibold hover:underline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSP(sp);
                          }}
                        >
                          ເບິ່ງລາຍລະອຽດ →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      )}

      {/* ════════════════════════════════
     TAB: ບັນທຶກ Stock
   ════════════════════════════════ */}
      {moduleTab === "record" && (
        <main className="bg-[#f8fafc] dark:bg-[#0f111a]">
          <div className="max-w-[1560px] mx-auto flex flex-col gap-4 p-6">
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5">
              <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white mb-4">
                ເພີ່ມບັນທຶກ Stock ໃໝ່
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ສະຖານທີ່ / ລານ *
                  </label>
                  <input
                    value={recForm.location}
                    onChange={(e) =>
                      setRecForm({ ...recForm, location: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder={isLo ? "ຊື່ລານ / ສະຖານທີ່..." : "Yard name / Location..."}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ຊະນິດແຮ່ທາດ
                  </label>
                  <select
                    value={recForm.mineral}
                    onChange={(e) =>
                      setRecForm({ ...recForm, mineral: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                  >
                    {MINERAL_OPTIONS.filter((m) => m !== "ທັງໝົດ").map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ປະລິມານ (ໂຕນ) *
                  </label>
                  <NumberInput
                    value={recForm.qty}
                    onChange={(v) => setRecForm({ ...recForm, qty: v })}
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ຄຸນນະພາບ (%)
                  </label>
                  <input
                    type="number"
                    value={recForm.quality}
                    onChange={(e) =>
                      setRecForm({ ...recForm, quality: e.target.value })
                    }
                    step="0.1"
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder="0.0"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ວັນທີ *
                  </label>
                  <input
                    type="date"
                    value={recForm.date}
                    onChange={(e) =>
                      setRecForm({ ...recForm, date: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ປະເພດ
                  </label>
                  <select
                    value={recForm.type}
                    onChange={(e) =>
                      setRecForm({ ...recForm, type: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                  >
                    <option value="balance">ຍອດສະສົມ</option>
                    <option value="incoming">ແຮ່ເຂົ້າ</option>
                    <option value="outgoing">ແຮ່ອອກ</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() =>
                    setRecForm({
                      location: "",
                      mineral: "ທອງຄຳ",
                      qty: "",
                      quality: "",
                      date: "",
                      type: "balance",
                      note: "",
                    })
                  }
                  className="px-5 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b]"
                >
                  ຍົກເລີກ
                </button>
                <button
                  onClick={() => {
                    if (!recForm.location || !recForm.qty || !recForm.date)
                      return;
                    setRecList([
                      ...recList,
                      {
                        ...recForm,
                        id: Date.now(),
                        status:
                          recForm.type === "incoming"
                            ? "ຮັບແລ້ວ"
                            : recForm.type === "outgoing"
                              ? "ສົ່ງແລ້ວ"
                              : "ປົກກະຕິ",
                      },
                    ]);
                    setRecForm({
                      location: "",
                      mineral: "ທອງຄຳ",
                      qty: "",
                      quality: "",
                      date: "",
                      type: "balance",
                      note: "",
                    });
                  }}
                  className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm flex items-center gap-2"
                >
                  <PlusIcon className="w-4 h-4" />
                  ບັນທຶກ Stock
                </button>
              </div>
            </div>
            {recList.length > 0 && (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white">
                    ລາຍການທີ່ບັນທຶກ ({recList.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#f8f9fc]">
                      <tr>
                        {[
                          "#",
                          "ສາງ",
                          "ແຮ່ທາດ",
                          "ປະລິມານ (T)",
                          "ຄຸນນະພາບ",
                          "ວັນທີ",
                          "ປະເພດ",
                          "ສະຖານະ",
                          "",
                        ].map((h, i) => (
                          <th
                            key={i}
                            className="text-left px-4 py-2.5 text-[#64748b] font-medium"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {recList.map((r, i) => (
                        <tr
                          key={r.id}
                          className="border-t border-[#f1f5f9] hover:bg-[#f8f9fc]"
                        >
                          <td className="px-4 py-2.5 text-[#94a3b8]">
                            {i + 1}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-[#1e293b] dark:text-white">
                            {r.location}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge className="bg-[#eef2ff] text-[#4f46e5] px-2 py-0.5 text-[10px] font-normal">
                              {r.mineral}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-[#1e293b] dark:text-white">
                            {Number(r.qty).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-[#16a34a]">
                            {r.quality ? `${r.quality}%` : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-[#64748b] font-mono">
                            {r.date}
                          </td>
                          <td className="px-4 py-2.5 text-[#64748b]">
                            {r.type === "balance"
                              ? "ຍອດ"
                              : r.type === "incoming"
                                ? "ເຂົ້າ"
                                : "ອອກ"}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge
                              className={`${statusColorMap[r.status] || "bg-[#f1f5f9] text-[#64748b]"} text-[10px] font-normal px-2 py-0.5`}
                            >
                              {r.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              onClick={() =>
                                setRecList(recList.filter((_, j) => j !== i))
                              }
                              className="text-[#ef4444]"
                            >
                              <PlusIcon className="w-3.5 h-3.5 rotate-45" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {recList.length === 0 && (
              <p className="text-center text-xs text-[#94a3b8] py-6">
                ຍັງບໍ່ມີລາຍການ — ກະລຸນາກອກຂໍ້ມູນໃນຟອມ
              </p>
            )}
          </div>
        </main>
      )}

      {/* ════════════════════════════════
     TAB: ປະເພດແຮ່
   ════════════════════════════════ */}
      {moduleTab === "types" && (
        <main className="bg-[#f8fafc] dark:bg-[#0f111a]">
          <div className="max-w-[1560px] mx-auto flex flex-col gap-4 p-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {MINERAL_TYPES_DATA.map((m, i) => {
                const pct = Math.round((m.current / m.capacity) * 100);
                const barColor =
                  pct >= 90 ? "#dc2626" : pct >= 70 ? "#d97706" : "#16a34a";
                return (
                  <div
                    key={i}
                    className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 shadow-sm"
                  >
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white">
                      {m.mineral}
                    </p>
                    <p className="text-[10px] text-[#94a3b8] mb-2">{m.en}</p>
                    <div className="space-y-1.5 text-[10px] text-[#64748b] mb-3">
                      <div className="flex justify-between">
                        <span>ໜ່ວຍ:</span>
                        <span>{m.unit}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>ຄວາມໜັກ:</span>
                        <span>{m.density}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>ເກຣດ:</span>
                        <span>{m.grade}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>ເກັບໃນ:</span>
                        <span>{m.storage}</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#64748b] mb-1">
                      ຄວາມຈຸ: {pct}%
                    </p>
                    <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <p className="text-[10px] text-[#94a3b8] mt-1">
                      {m.current.toLocaleString()} /{" "}
                      {m.capacity.toLocaleString()}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white">
                  ລາຍລະອຽດຂໍ້ມູນແຮ່ທາດທັງໝົດ
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#f8f9fc]">
                    <tr>
                      {[
                        "#",
                        "ຊະນິດ",
                        "ໜ່ວຍ",
                        "ຄວາມໜັກ",
                        "ເກຣດ",
                        "ການເກັບ",
                        "ຄວາມຈຸ (T)",
                        "ປັດຈຸບັນ (T)",
                        "ລະດັບ",
                      ].map((h, i) => (
                        <th
                          key={i}
                          className="text-left px-4 py-2.5 text-[#64748b] font-medium"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {MINERAL_TYPES_DATA.map((m, i) => {
                      const pct = Math.round((m.current / m.capacity) * 100);
                      return (
                        <tr
                          key={i}
                          className="border-t border-[#f1f5f9] hover:bg-[#f8f9fc]"
                        >
                          <td className="px-4 py-3 text-[#94a3b8]">{i + 1}</td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-[#1e293b] dark:text-white">
                              {m.mineral}
                            </span>{" "}
                            <span className="text-[#94a3b8]">({m.en})</span>
                          </td>
                          <td className="px-4 py-3 text-[#64748b]">{m.unit}</td>
                          <td className="px-4 py-3 text-[#64748b]">
                            {m.density}
                          </td>
                          <td className="px-4 py-3 text-[#4f46e5] font-medium">
                            {m.grade}
                          </td>
                          <td className="px-4 py-3 text-[#64748b]">
                            {m.storage}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1e293b] dark:text-white">
                            {m.capacity.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1e293b] dark:text-white">
                            {m.current.toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 bg-[#e2e8f0] rounded-full">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor:
                                      pct >= 90
                                        ? "#dc2626"
                                        : pct >= 70
                                          ? "#d97706"
                                          : "#16a34a",
                                  }}
                                />
                              </div>
                              <span
                                className={`text-[10px] font-medium ${pct >= 90 ? "text-[#dc2626]" : pct >= 70 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                              >
                                {pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ════════════════════════════════
     TAB: ການເຄື່ອນຍ້າຍ Stock
   ════════════════════════════════ */}
      {moduleTab === "movement" && (
        <main className="bg-[#f8fafc] dark:bg-[#0f111a]">
          <div className="max-w-[1560px] mx-auto flex flex-col gap-4 p-6">
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 shadow-sm">
              <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white mb-4">
                ບັນທຶກການເຄື່ອນຍ້າຍ Stock
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ຈາກ (From) *
                  </label>
                  <input
                    value={movForm.from}
                    onChange={(e) =>
                      setMovForm({ ...movForm, from: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder={isLo ? "ລານ / ສະຖານທີ່ຕົ້ນທາງ..." : "Source yard / location..."}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ໄປ (To) *
                  </label>
                  <input
                    value={movForm.to}
                    onChange={(e) =>
                      setMovForm({ ...movForm, to: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder={isLo ? "ສາງ / ໂຮງງານ / ທ່າເຮືອ..." : "Warehouse / Factory / Port..."}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ຊະນິດແຮ່ທາດ
                  </label>
                  <select
                    value={movForm.mineral}
                    onChange={(e) =>
                      setMovForm({ ...movForm, mineral: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                  >
                    {MINERAL_OPTIONS.filter((m) => m !== "ທັງໝົດ").map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ປະລິມານ (ໂຕນ) *
                  </label>
                  <NumberInput
                    value={movForm.qty}
                    onChange={(v) => setMovForm({ ...movForm, qty: v })}
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ວັນທີ *
                  </label>
                  <input
                    type="date"
                    value={movForm.date}
                    onChange={(e) =>
                      setMovForm({ ...movForm, date: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block">
                    ເຫດຜົນ
                  </label>
                  <input
                    value={movForm.reason}
                    onChange={(e) =>
                      setMovForm({ ...movForm, reason: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white"
                    placeholder={isLo ? "ສົ່ງອອກ / ດຸ່ນດ່ຽງ..." : "Export / Reconciliation..."}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() =>
                    setMovForm({
                      from: "",
                      to: "",
                      mineral: "ທອງຄຳ",
                      qty: "",
                      date: "",
                      reason: "",
                      note: "",
                    })
                  }
                  className="px-5 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b]"
                >
                  ລ້າງ
                </button>
                <button
                  onClick={() => {
                    if (
                      !movForm.from ||
                      !movForm.to ||
                      !movForm.qty ||
                      !movForm.date
                    )
                      return;
                    setMovList([
                      {
                        id: Date.now(),
                        ...movForm,
                        qty: Number(movForm.qty),
                        status: "ລໍຖ້າ",
                      },
                      ...movList,
                    ]);
                    setMovForm({
                      from: "",
                      to: "",
                      mineral: "ທອງຄຳ",
                      qty: "",
                      date: "",
                      reason: "",
                      note: "",
                    });
                  }}
                  className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm flex items-center gap-2"
                >
                  <PlusIcon className="w-4 h-4" />
                  ບັນທຶກ
                </button>
              </div>
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white">
                  ປະຫວັດການເຄື່ອນຍ້າຍ ({movList.length})
                </h3>
                <span className="text-xs text-[#94a3b8]">
                  ລວມ:{" "}
                  {movList
                    .reduce((s, r) => s + (Number(r.qty) || 0), 0)
                    .toLocaleString()}{" "}
                  T
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#f8f9fc]">
                    <tr>
                      {[
                        "#",
                        "ຈາກ",
                        "ໄປ",
                        "ແຮ່ທາດ",
                        "ປະລິມານ (T)",
                        "ວັນທີ",
                        "ເຫດຜົນ",
                        "ສະຖານະ",
                        "",
                      ].map((h, i) => (
                        <th
                          key={i}
                          className="text-left px-4 py-2.5 text-[#64748b] font-medium"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {movList.map((r, i) => (
                      <tr
                        key={r.id}
                        className="border-t border-[#f1f5f9] hover:bg-[#f8f9fc]"
                      >
                        <td className="px-4 py-2.5 text-[#94a3b8]">{i + 1}</td>
                        <td className="px-4 py-2.5 font-medium text-[#1e293b] dark:text-white">
                          {r.from}
                        </td>
                        <td className="px-4 py-2.5 text-[#4f46e5] font-medium">
                          {r.to}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge className="bg-[#eef2ff] text-[#4f46e5] px-2 py-0.5 text-[10px] font-normal">
                            {r.mineral}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-[#1e293b] dark:text-white">
                          {Number(r.qty).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b] font-mono">
                          {r.date}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b]">
                          {r.reason || "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge
                            className={`${movStatusColor[r.status] || "bg-[#f1f5f9] text-[#64748b]"} text-[10px] font-normal px-2 py-0.5`}
                          >
                            {r.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            onClick={() =>
                              setMovList(movList.filter((_, j) => j !== i))
                            }
                            className="text-[#ef4444]"
                          >
                            <PlusIcon className="w-3.5 h-3.5 rotate-45" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
