import { useState, useMemo } from "react";
import { useLanguage } from "@admin/lib/useLanguage";
import { formatNumber } from "@admin/lib/utils";
import { Card } from "@admin/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  ComposedChart,
  Area,
  Line,
} from "recharts";
import {
  DollarSignIcon,
  ShipIcon,
  PackageIcon,
  FilterIcon,
  CalendarIcon,
  MapPinIcon,
  BuildingIcon,
  RefreshCwIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  TruckIcon,
  VideoIcon,
  FileTextIcon,
  SatelliteIcon,
  AlertTriangleIcon,
  TargetIcon,
  BanknoteIcon,
  CrownIcon,
  GlobeIcon,
} from "lucide-react";

/* ─── Palette & static data ─── */
const PALETTE = [
  "#4f46e5",
  "#06b6d4",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#64748b",
];

const PROVINCES = [
  "ທັງໝົດ",
  "ວຽງຈັນນະຄອນ",
  "ວຽງຈັນ",
  "ສາວັນນະເຂດ",
  "ຄຳມ່ວນ",
  "ຜົ້ງສາລີ",
  "ບໍ່ລິຄຳໄຊ",
  "ຫຼວງພະບາງ",
  "ຫຼວງນ້ຳທາ",
  "ຊຽງຂວາງ",
  "ອຸດົມໄຊ",
  "ສາລະວັນ",
  "ເຊກອງ",
  "ອັດຕະປື",
  "ໄຊສົມບູນ",
  "ໄຊຍະບູລີ",
  "ຫົວພັນ",
];
const MINERALS = [
  "ທັງໝົດ",
  "ຄຳ",
  "ທອງແດງ",
  "ໂປຕັດ",
  "ເງິນ",
  "ຖ່ານຫີນ",
  "ທາດເຫຼັກ",
];
const COMPANIES = [
  "ທັງໝົດ",
  "MMG Sepon",
  "ຟ໌ອສ ລາວ",
  "ດຳລົງ ໂລຫະ",
  "ຄຳໂລຫະ ລາວ",
  "Phosy Gold",
  "ອຸດົມ ໂລຫະ",
  "ບໍ່ລິຄັນ Mining",
  "ຊຽງທອງ Minerals",
];
const DATE_RANGES = ["ມື້ນີ້", "ເດືອນນີ້", "ໄຕມາດນີ້", "ປີນີ້", "ເລືອກວັນທີ"];

const REVENUE_CARDS_BASE = [
  {
    lo: "ລາຍຮັບລວມ",
    en: "Total Revenue",
    val: 14820,
    unit: "BLAK",
    trend: +10.4,
    icon: DollarSignIcon,
    color: "#4f46e5",
  },
  {
    lo: "ມູນຄ່າສົ່ງອອກ",
    en: "Export Value",
    val: 4.12,
    unit: "B$",
    trend: +9.0,
    icon: ShipIcon,
    color: "#06b6d4",
  },
  {
    lo: "ຂາຍພາຍໃນ",
    en: "Domestic Sales",
    val: 2850,
    unit: "BLAK",
    trend: +7.2,
    icon: PackageIcon,
    color: "#22c55e",
  },
];

const REVENUE_MIX = [
  { lo: "ອາກອນ", en: "Tax", pct: 48, color: "#4f46e5" },
  { lo: "ຄ່າຊັບພະຍາກອນ", en: "Royalty", pct: 31, color: "#06b6d4" },
  { lo: "ຄ່າທຳນຽມ", en: "Fees", pct: 12, color: "#22c55e" },
  { lo: "ອື່ນໆ", en: "Others", pct: 9, color: "#f59e0b" },
];

const EXPORT_VS_REV = [
  { m: "ມ.ກ", ex: 298, rev: 1180 },
  { m: "ກ.ພ", ex: 278, rev: 1050 },
  { m: "ມີ.ນ", ex: 342, rev: 1320 },
  { m: "ເມ.ສ", ex: 315, rev: 1210 },
  { m: "ພ.ພ", ex: 368, rev: 1450 },
  { m: "ມ.ຖ", ex: 391, rev: 1520 },
  { m: "ກ.ລ", ex: 355, rev: 1380 },
  { m: "ສ.ຫ", ex: 420, rev: 1640 },
  { m: "ກ.ຍ", ex: 408, rev: 1590 },
  { m: "ຕ.ລ", ex: 445, rev: 1720 },
  { m: "ພ.ຈ", ex: 462, rev: 1810 },
  { m: "ທ.ວ", ex: 418, rev: 1650 },
];

const TOP10_MINERALS = [
  { name: "ທອງແດງ", val: 38 },
  { name: "ໂປຕັດ", val: 27 },
  { name: "ຄຳ", val: 18 },
  { name: "ຖ່ານຫີນ", val: 7 },
  { name: "ເງິນ", val: 5 },
  { name: "ທາດເຫຼັກ", val: 3 },
  { name: "ອື່ນໆ", val: 2 },
];

const PROVINCE_MAP = [
  { id: "SV", name: "ສາວັນນະເຂດ", rev: 4250, proj: 18, heat: 1.0 },
  { id: "VT", name: "ວຽງຈັນນະຄອນ", rev: 3420, proj: 12, heat: 0.95 },
  { id: "KM", name: "ຄຳມ່ວນ", rev: 2980, proj: 14, heat: 0.88 },
  { id: "VI", name: "ວຽງຈັນ", rev: 1840, proj: 8, heat: 0.72 },
  { id: "PH", name: "ຜົ້ງສາລີ", rev: 2100, proj: 10, heat: 0.78 },
  { id: "BL", name: "ບໍ່ລິຄຳໄຊ", rev: 1650, proj: 9, heat: 0.68 },
  { id: "LP", name: "ຫຼວງພະບາງ", rev: 980, proj: 5, heat: 0.52 },
  { id: "LN", name: "ຫຼວງນ້ຳທາ", rev: 720, proj: 4, heat: 0.44 },
  { id: "XK", name: "ຊຽງຂວາງ", rev: 850, proj: 6, heat: 0.48 },
  { id: "UD", name: "ອຸດົມໄຊ", rev: 540, proj: 3, heat: 0.38 },
  { id: "SL", name: "ສາລະວັນ", rev: 420, proj: 3, heat: 0.32 },
  { id: "SE", name: "ເຊກອງ", rev: 380, proj: 2, heat: 0.28 },
  { id: "AT", name: "ອັດຕະປື", rev: 290, proj: 2, heat: 0.22 },
  { id: "XB", name: "ໄຊສົມບູນ", rev: 180, proj: 1, heat: 0.15 },
  { id: "XY", name: "ໄຊຍະບູລີ", rev: 160, proj: 1, heat: 0.12 },
  { id: "HN", name: "ຫົວພັນ", rev: 140, proj: 1, heat: 0.1 },
];

const QUOTA_DATA = [
  { mineral: "ທອງແດງ (MT)", company: "MMG Sepon", quota: 200000, used: 185000 },
  { mineral: "ໂປຕັດ (MT)", company: "ຟ໌ອສ ລາວ", quota: 600000, used: 520000 },
  { mineral: "ຄຳ (kg)", company: "ດຳລົງ ໂລຫະ", quota: 50000, used: 42500 },
  {
    mineral: "ຖ່ານຫີນ (MT)",
    company: "ບໍ່ລິຄັນ Mining",
    quota: 450000,
    used: 380000,
  },
  { mineral: "ເງິນ (kg)", company: "ຄຳໂລຫະ ລາວ", quota: 15000, used: 12800 },
  { mineral: "ທອງແດງ (MT)", company: "ອຸດົມ ໂລຫະ", quota: 80000, used: 73500 },
  { mineral: "ຄຳ (kg)", company: "Phosy Gold", quota: 22000, used: 19800 },
  {
    mineral: "ໂປຕັດ (MT)",
    company: "ຊຽງທອງ Minerals",
    quota: 120000,
    used: 102000,
  },
  {
    mineral: "ຖ່ານຫີນ (MT)",
    company: "ຄຳຊາວ Mining",
    quota: 200000,
    used: 158000,
  },
  {
    mineral: "ທາດເຫຼັກ (MT)",
    company: "ດ່ານ ຜົ້ງສາລີ",
    quota: 80000,
    used: 78400,
  },
  { mineral: "ຄຳ (kg)", company: "MMG Sepon", quota: 18000, used: 15200 },
  { mineral: "ທອງແດງ (MT)", company: "ດຳລົງ ໂລຫະ", quota: 45000, used: 36200 },
  { mineral: "ເງິນ (kg)", company: "ອຸດົມ ໂລຫະ", quota: 6000, used: 4400 },
  { mineral: "ໂປຕັດ (MT)", company: "ຄຳໂລຫະ ລາວ", quota: 90000, used: 63000 },
  { mineral: "ຄຳ (kg)", company: "ບໍ່ລິຄັນ Mining", quota: 12000, used: 7800 },
  {
    mineral: "ທາດເຫຼັກ (MT)",
    company: "ຊຽງທອງ Minerals",
    quota: 50000,
    used: 29500,
  },
  { mineral: "ຖ່ານຫີນ (MT)", company: "ຟ໌ອສ ລາວ", quota: 180000, used: 98000 },
  {
    mineral: "ທອງແດງ (MT)",
    company: "ຄຳຊາວ Mining",
    quota: 30000,
    used: 14700,
  },
  { mineral: "ຄຳ (kg)", company: "ໄຊຍະບູລີ Gold", quota: 8000, used: 3600 },
  { mineral: "ໂປຕັດ (MT)", company: "ອຸດົມ ໂລຫະ", quota: 60000, used: 24600 },
];

const TOP_EXPORT = [
  {
    rank: 1,
    name: "MMG Sepon Mining",
    min: "ທອງແດງ/ຄຳ",
    val: "$245M",
    g: +8.2,
  },
  { rank: 2, name: "ຟ໌ອສ ລາວ Mining", min: "ໂປຕັດ", val: "$198M", g: +12.1 },
  { rank: 3, name: "ດຳລົງ ໂລຫະ", min: "ຄຳ", val: "$142M", g: -2.4 },
  { rank: 4, name: "ຄຳໂລຫະ ລາວ", min: "ຄຳ/ເງິນ", val: "$108M", g: +5.8 },
  { rank: 5, name: "Phosy Gold Mining", min: "ຄຳ", val: "$86M", g: +15.3 },
];

const TOP_TAX = [
  {
    rank: 1,
    name: "MMG Sepon Mining",
    paid: "2,684 BLAK",
    rate: "9.2%",
    g: +6.1,
  },
  {
    rank: 2,
    name: "ຟ໌ອສ ລາວ Mining",
    paid: "1,980 BLAK",
    rate: "8.8%",
    g: +9.4,
  },
  { rank: 3, name: "ຄຳໂລຫະ ລາວ", paid: "1,350 BLAK", rate: "8.5%", g: +3.2 },
  {
    rank: 4,
    name: "Phosy Gold Mining",
    paid: "1,080 BLAK",
    rate: "8.1%",
    g: +14.8,
  },
  { rank: 5, name: "ດຳລົງ ໂລຫະ", paid: "920 BLAK", rate: "7.8%", g: -1.2 },
];

const ALERTS = [
  {
    id: 1,
    type: "quota",
    sev: "high",
    lo: "ດ່ານ ຜົ້ງສາລີ ໃຊ້ໂຄຕ້າ 98% — ເກີນ 2 ເດືອນ",
    en: "Phongsali border quota at 98% — 2 months early",
    time: "10 ນ",
  },
  {
    id: 2,
    type: "transport",
    sev: "high",
    lo: "ລົດ LAO-4521-X ຂົນສົ່ງໂດຍບໍ່ມີໃບອະນຸຍາດ ທາງ 13ໃຕ້",
    en: "Truck LAO-4521-X moving without permit on Route 13S",
    time: "25 ນ",
  },
  {
    id: 3,
    type: "payment",
    sev: "high",
    lo: "ຊຽງທອງ Minerals — ຄ້າງຊຳລະ 620 BLAK ຄົບກຳນົດ 2 ວັນ",
    en: "Chiang Thong — 620 BLAK overdue in 2 days",
    time: "1 ຊ",
  },
  {
    id: 4,
    type: "quota",
    sev: "medium",
    lo: "ດຳລົງ ໂລຫະ ສົ່ງອອກເກີນໂຄຕ້າ 12%",
    en: "Damlong Metals exceeded export quota by 12%",
    time: "3 ຊ",
  },
  {
    id: 5,
    type: "transport",
    sev: "medium",
    lo: "ພົບລົດ 3 ຄັນ ນອກເສັ້ນທາງທີ່ລົງທະບຽນ",
    en: "3 trucks detected off registered route",
    time: "5 ຊ",
  },
  {
    id: 6,
    type: "payment",
    sev: "low",
    lo: "ອຸດົມ ໂລຫະ — ເອກະສານຊ້ຳ QE-2025-1823",
    en: "Udom Metals — Duplicate doc QE-2025-1823",
    time: "1 ວ",
  },
];

/* ─── Helpers ─── */
function heatColor(h: number): string {
  if (h >= 0.9) return "#312e81";
  if (h >= 0.7) return "#4338ca";
  if (h >= 0.5) return "#6366f1";
  if (h >= 0.3) return "#818cf8";
  return "#c7d2fe";
}
function safeNum(n: number, m: number): number {
  const v = n * m;
  return isFinite(v) ? v : 0;
}

const TT_STYLE = {
  background: "#1a1d2e",
  border: "1px solid #2d3348",
  borderRadius: 8,
  fontSize: 12,
  color: "#e2e8f0",
};

interface Filters {
  date: string;
  province: string;
  mineral: string;
  company: string;
}

/* ─── Sub-components ─── */
function FilterBar({
  f,
  setF,
  isLo,
}: {
  f: Filters;
  setF: (x: Filters) => void;
  isLo: boolean;
}) {
  const sel =
    "appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#202020] dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30";
  return (
    <div className="sticky top-[64px] z-30 bg-white/96 dark:bg-[#0f111a]/96 backdrop-blur border-b border-[#e2e8f0] dark:border-[#1e2235] px-4 py-2.5 shadow-sm -mx-4 sm:-mx-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 mr-1">
          <FilterIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
          <span className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] ">
            {isLo ? "ກັ່ນຕອງ:" : "Filter:"}
          </span>
        </div>

        <div className="relative">
          <select
            className={sel}
            value={f.date}
            onChange={(e) => setF({ ...f, date: e.target.value })}
          >
            {DATE_RANGES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <CalendarIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>

        <div className="relative">
          <select
            className={sel}
            value={f.province}
            onChange={(e) => setF({ ...f, province: e.target.value })}
          >
            {PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <MapPinIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>

        <div className="relative">
          <select
            className={sel}
            value={f.mineral}
            onChange={(e) => setF({ ...f, mineral: e.target.value })}
          >
            {MINERALS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <PackageIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>

        <div className="relative">
          <select
            className={sel}
            value={f.company}
            onChange={(e) => setF({ ...f, company: e.target.value })}
          >
            {COMPANIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <BuildingIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>

        <button
          onClick={() =>
            setF({
              date: "ປີນີ້",
              province: "ທັງໝົດ",
              mineral: "ທັງໝົດ",
              company: "ທັງໝົດ",
            })
          }
          className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] "
        >
          <RefreshCwIcon className="w-3 h-3" />
          {isLo ? "ລ້າງ" : "Reset"}
        </button>

        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#4f46e5]/10 border border-[#4f46e5]/20 ml-auto">
          <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
          <span className="text-xs text-[#4f46e5] font-semibold ">
            {isLo ? "Real-time" : "Live"}
          </span>
        </div>
      </div>
    </div>
  );
}

function SectionHead({
  icon: Icon,
  title,
  color = "#4f46e5",
}: {
  icon: React.ElementType;
  title: string;
  color?: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: color + "20" }}
      >
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
      <h2 className="text-sm font-bold text-[#202020] dark:text-white ">
        {title}
      </h2>
      <div className="flex-1 h-px bg-gradient-to-r from-[#e2e8f0] dark:from-[#1e2235] to-transparent" />
    </div>
  );
}

function RankBadge({ n }: { n: number }) {
  const cls =
    n === 1
      ? "bg-yellow-400/20 text-yellow-600"
      : n === 2
        ? "bg-[#94a3b8]/20 text-[#94a3b8]"
        : n === 3
          ? "bg-orange-400/20 text-orange-600"
          : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]";
  return (
    <div
      className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${cls}`}
    >
      {n}
    </div>
  );
}

/* ══════════════════════════════
  MAIN COMPONENT
══════════════════════════════ */
export function ExecutiveDashboardSection() {
  const { language } = useLanguage();
  const isLo = language === "lo";

  const [f, setF] = useState<Filters>({
    date: "ປີນີ້",
    province: "ທັງໝົດ",
    mineral: "ທັງໝົດ",
    company: "ທັງໝົດ",
  });
  const [hovProv, setHovProv] = useState<string | null>(null);

  /* Global filter multiplier — all widgets react to this */
  const mult = useMemo(() => {
    let m = 1.0;
    if (f.date === "ມື້ນີ້") m *= 0.003;
    else if (f.date === "ເດືອນນີ້") m *= 0.085;
    else if (f.date === "ໄຕມາດນີ້") m *= 0.25;
    if (f.province !== "ທັງໝົດ") m *= 0.18;
    if (f.mineral !== "ທັງໝົດ") m *= 0.35;
    if (f.company !== "ທັງໝົດ") m *= 0.22;
    return m;
  }, [f]);

  const filteredProvinces = useMemo(
    () =>
      f.province === "ທັງໝົດ"
        ? PROVINCE_MAP
        : PROVINCE_MAP.filter((p) => p.name === f.province),
    [f.province],
  );

  const filteredQuota = useMemo(
    () =>
      QUOTA_DATA.filter(
        (q) =>
          (f.mineral === "ທັງໝົດ" || q.mineral.includes(f.mineral)) &&
          (f.company === "ທັງໝົດ" || q.company === f.company),
      ),
    [f.mineral, f.company],
  );

  const filteredAlerts = ALERTS;

  return (
    <div className="space-y-8 ">
      {/* ── HEADER ── */}
      <div className="bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#1e1b4b] -mx-4 sm:-mx-6 px-6 py-5 rounded-b-2xl border-b border-[#4f46e5]/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
            <CrownIcon className="w-5 h-5 text-yellow-300" />
          </div>
          <div>
            <h1 className="text-white font-bold text-base leading-tight">
              {isLo
                ? "ພາບລວມທັງໝົດ — ສູນກາງ Analytics"
                : "Executive Analytics Dashboard"}
            </h1>
            <p className="text-[#a5b4fc] text-xs">
              {isLo ? "ລະບົບຕິດຕາມແຮ່ທາດ · ຂໍ້ມູນ:" : "MTS · Data:"} {f.date}
              {f.province !== "ທັງໝົດ" && ` · ${f.province}`}
              {f.mineral !== "ທັງໝົດ" && ` · ${f.mineral}`}
              {f.company !== "ທັງໝົດ" && ` · ${f.company}`}
            </p>
          </div>
        </div>
        {/* KPI strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          {[
            {
              lo: "ລາຍຮັບທັງໝົດ 2025",
              en: "Total Revenue 2025",
              val: `${formatNumber(14820 * mult, { maxDecimals: mult < 0.1 ? 1 : 0 })} BLAK`,
              icon: DollarSignIcon,
            },
            {
              lo: "ມູນຄ່າສົ່ງອອກ",
              en: "Export Value",
              val: `$${formatNumber(4.12 * mult, { maxDecimals: 2 })}B`,
              icon: ShipIcon,
            },
            {
              lo: "ລົດ GPS Active",
              en: "GPS Trucks Active",
              val: "892 / 1,245",
              icon: TruckIcon,
            },
            {
              lo: "ແຈ້ງເຕືອນ",
              en: "Active Alerts",
              val: `${filteredAlerts.filter((a) => a.sev === "high").length} ສູງ`,
              icon: AlertTriangleIcon,
            },
          ].map((k, i) => {
            const Icon = k.icon;
            return (
              <div
                key={i}
                className="bg-white/10 rounded-xl px-4 py-3 border border-white/10"
              >
                <p className="text-[#a5b4fc] text-xs">{isLo ? k.lo : k.en}</p>
                <p className="text-white font-bold text-base mt-0.5">{k.val}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── FILTER BAR ── */}
      <FilterBar f={f} setF={setF} isLo={isLo} />

      {/* ══════════════════════════════════════════
     SECTION 1: FINANCIAL & TRENDS
   ══════════════════════════════════════════ */}
      <section>
        <SectionHead
          icon={DollarSignIcon}
          title={isLo ? "ການເງິນ ແລະ ທ່າອ່ຽງ" : "Financial & Trends"}
        />

        {/* Revenue Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          {REVENUE_CARDS_BASE.map((c, i) => {
            const Icon = c.icon;
            const raw = safeNum(c.val, mult);
            const display =
              raw >= 1
                ? raw.toFixed(raw < 10 ? 2 : 0)
                : (raw * 1000).toFixed(0);
            return (
              <Card
                key={i}
                className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: c.color + "20" }}
                  >
                    <Icon className="w-5 h-5" style={{ color: c.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#94a3b8]">
                      {isLo ? c.lo : c.en}
                    </p>
                    <p className="text-xl font-bold text-[#202020] dark:text-white mt-0.5">
                      {formatNumber(display)}{" "}
                      <span className="text-xs font-normal text-[#94a3b8]">
                        {c.unit}
                      </span>
                    </p>
                    <div
                      className={`flex items-center gap-1 mt-1 text-xs font-semibold ${c.trend >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}
                    >
                      {c.trend >= 0 ? (
                        <ArrowUpIcon className="w-3 h-3" />
                      ) : (
                        <ArrowDownIcon className="w-3 h-3" />
                      )}
                      {Math.abs(c.trend)}% {isLo ? "ທຽບປີກ່ອນ" : "vs last year"}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Donut - Revenue Mix */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
              {isLo ? "ສ່ວນຜະສົມລາຍຮັບ" : "Revenue Mix"}
            </p>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={REVENUE_MIX}
                  dataKey="pct"
                  cx="50%"
                  cy="50%"
                  innerRadius={46}
                  outerRadius={72}
                  paddingAngle={3}
                >
                  {REVENUE_MIX.map((r, i) => (
                    <Cell key={i} fill={r.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={TT_STYLE}
                  formatter={(v: any) => [`${v}%`, ""]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-1 mt-1">
              {REVENUE_MIX.map((r, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: r.color }}
                  />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                    {isLo ? r.lo : r.en}
                  </span>
                  <span className="text-xs font-semibold text-[#202020] dark:text-white ml-auto">
                    {r.pct}%
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Area+Line - Export vs Revenue */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-2">
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
              {isLo
                ? "ສົ່ງອອກ ກັບ ລາຍຮັບລັດ (M$)"
                : "Export Value vs State Revenue (M$)"}
            </p>
            <ResponsiveContainer width="100%" height={180}>
              <ComposedChart data={EXPORT_VS_REV} margin={{ left: -10 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  strokeOpacity={0.3}
                />
                <XAxis dataKey="m" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                <Tooltip contentStyle={TT_STYLE} />
                <Area
                  type="monotone"
                  dataKey="rev"
                  fill="#4f46e5"
                  fillOpacity={0.12}
                  stroke="#4f46e5"
                  strokeWidth={2}
                  name={isLo ? "ລາຍຮັບ" : "Revenue"}
                />
                <Line
                  type="monotone"
                  dataKey="ex"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  dot={{ r: 2, fill: "#06b6d4" }}
                  name={isLo ? "ສົ່ງອອກ" : "Export"}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>

          {/* Bar - Top 10 minerals (Pie/Bar) */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-3">
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
              {isLo
                ? "ສ່ວນແບ່ງມູນຄ່າແຮ່ທາດສົ່ງອອກ Top 10"
                : "Mineral Export Value Share — Top 10"}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ResponsiveContainer width="100%" height={150}>
                <PieChart>
                  <Pie
                    data={TOP10_MINERALS}
                    dataKey="val"
                    cx="50%"
                    cy="50%"
                    outerRadius={65}
                    paddingAngle={2}
                  >
                    {TOP10_MINERALS.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={TT_STYLE}
                    formatter={(v: any) => [`${v}%`, ""]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col justify-center gap-1.5">
                {TOP10_MINERALS.map((m, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ background: PALETTE[i % PALETTE.length] }}
                    />
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8] flex-1">
                      {m.name}
                    </span>
                    <div className="flex-1 max-w-[80px] bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full"
                        style={{
                          width: `${m.val}%`,
                          background: PALETTE[i % PALETTE.length],
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#202020] dark:text-white w-8 text-right">
                      {m.val}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* ══════════════════════════════════════════
     SECTION 2: MAP & PROJECT STATUS
   ══════════════════════════════════════════ */}
      <section>
        <SectionHead
          icon={GlobeIcon}
          title={isLo ? "ແຜນທີ່ ແລະ ສະຖານະໂຄງການ" : "Map & Project Status"}
          color="#06b6d4"
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Choropleth Map */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-[#202020] dark:text-white">
                {isLo
                  ? "ແຜນທີ່ຄວາມຮ້ອນ — ລາຍຮັບຕາມແຂວງ"
                  : "Province Revenue Heat Map"}
              </p>
              <div className="flex items-center gap-1 text-xs text-[#94a3b8]">
                {["#c7d2fe", "#818cf8", "#6366f1", "#4338ca", "#312e81"].map(
                  (c) => (
                    <div
                      key={c}
                      className="w-3.5 h-2.5 rounded-sm"
                      style={{ background: c }}
                    />
                  ),
                )}
                <span className="ml-1">{isLo ? "ຕ່ຳ→ສູງ" : "Low→High"}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {filteredProvinces.map((p) => (
                <button
                  key={p.id}
                  onMouseEnter={() => setHovProv(p.name)}
                  onMouseLeave={() => setHovProv(null)}
                  className={`relative rounded-xl p-2.5 text-left transition-all border-2 ${hovProv === p.name ? "border-white/60 scale-105 shadow-xl" : "border-transparent"}`}
                  style={{ background: heatColor(p.heat) }}
                >
                  <p className="text-white text-xs font-semibold leading-tight truncate">
                    {p.name}
                  </p>
                  <p className="text-white/80 text-xs mt-0.5 ">
                    {formatNumber(p.rev * mult, { maxDecimals: 0 })} BLAK
                  </p>
                  <p className="text-white/60 text-xs">
                    {formatNumber(p.proj)} {isLo ? "ໂຄງການ" : "proj."}
                  </p>
                  {p.heat >= 0.85 && (
                    <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                  )}
                </button>
              ))}
            </div>
            {hovProv && (
              <div className="mt-2 px-3 py-2 rounded-xl bg-[#4f46e5]/10 border border-[#4f46e5]/20 text-xs text-[#4f46e5] font-semibold">
                📍 {hovProv}
              </div>
            )}
          </Card>

          {/* Right column: Project summary + Real-time */}
          <div className="space-y-4">
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
              <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                {isLo ? "ສ່ວນສະຫຼຸບໂຄງການ" : "Project Summary"}
              </p>
              {[
                {
                  lo: "ກຳລັງດຳເນີນການ",
                  en: "Active",
                  n: 68,
                  color: "#22c55e",
                  Icon: CheckCircleIcon,
                },
                {
                  lo: "ຢຸດຊົ່ວຄາວ",
                  en: "Suspended",
                  n: 14,
                  color: "#f59e0b",
                  Icon: ClockIcon,
                },
                {
                  lo: "ໝົດອາຍຸ",
                  en: "Expired",
                  n: 7,
                  color: "#ef4444",
                  Icon: XCircleIcon,
                },
              ].map((s) => (
                <div
                  key={s.lo}
                  className="flex items-center gap-3 p-2.5 rounded-xl mb-2 last:mb-0"
                  style={{ background: s.color + "10" }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: s.color + "20" }}
                  >
                    <s.Icon className="w-4 h-4" style={{ color: s.color }} />
                  </div>
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8] flex-1">
                    {isLo ? s.lo : s.en}
                  </span>
                  <span
                    className="text-xl font-bold "
                    style={{ color: s.color }}
                  >
                    {formatNumber(s.n)}
                  </span>
                </div>
              ))}
            </Card>

            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
              <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                {isLo ? "Real-time Monitoring" : "Real-time Monitoring"}
              </p>
              {[
                {
                  lo: "ລົດ GPS Active",
                  en: "GPS Trucks Active",
                  val: "892/1,245",
                  Icon: TruckIcon,
                  color: "#4f46e5",
                },
                {
                  lo: "ກ້ອງ CCTV Online",
                  en: "CCTV Online",
                  val: "147/162",
                  Icon: VideoIcon,
                  color: "#06b6d4",
                },
                {
                  lo: "ໃບອະນຸຍາດ Active",
                  en: "Active Permits",
                  val: "68/89",
                  Icon: FileTextIcon,
                  color: "#22c55e",
                },
                {
                  lo: "ດ່ານ GPS Online",
                  en: "Borders Online",
                  val: "12/14",
                  Icon: SatelliteIcon,
                  color: "#f59e0b",
                },
              ].map((w) => (
                <div
                  key={w.lo}
                  className="flex items-center gap-2.5 mb-2 last:mb-0"
                >
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: w.color + "15" }}
                  >
                    <w.Icon
                      className="w-3.5 h-3.5"
                      style={{ color: w.color }}
                    />
                  </div>
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8] flex-1">
                    {isLo ? w.lo : w.en}
                  </span>
                  <span className="text-xs font-bold text-[#202020] dark:text-white ">
                    {w.val}
                  </span>
                </div>
              ))}
            </Card>
          </div>

          {/* Quota Progress Table */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-3">
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
              {isLo
                ? "ການນຳໃຊ້ໂຄຕ້າ Top 20 ຜະລິດຕະພັນ"
                : "Top 20 Quota Utilization"}
              <span className="text-xs font-normal text-[#94a3b8] ml-2">
                ({formatNumber(filteredQuota.length)} {isLo ? "ລາຍການ" : "items"})
              </span>
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    {[
                      "#",
                      isLo ? "ແຮ່ທາດ" : "Mineral",
                      isLo ? "ບໍລິສັດ" : "Company",
                      isLo ? "ໃຊ້ແລ້ວ (ໂຕນ)" : "Used (t)",
                      isLo ? "ໂຄຕ້າ (ໂຕນ)" : "Quota (t)",
                      "%",
                      isLo ? "ສະຖານະ" : "Status",
                    ].map((h) => (
                      <th
                        key={h}
                        className="text-left py-2 pr-3 text-[#94a3b8] font-semibold"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredQuota.map((q, i) => {
                    const pct = Math.round((q.used / q.quota) * 100);
                    const sc =
                      pct >= 90 ? "#ef4444" : pct >= 70 ? "#f59e0b" : "#22c55e";
                    return (
                      <tr
                        key={i}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                      >
                        <td className="py-2 pr-3 text-[#94a3b8]">{i + 1}</td>
                        <td className="py-2 pr-3 font-medium text-[#202020] dark:text-white">
                          {q.mineral}
                        </td>
                        <td className="py-2 pr-3 text-[#64748b] dark:text-[#94a3b8]">
                          {q.company}
                        </td>
                        <td className="py-2 pr-3 text-[#202020] dark:text-white">
                          {q.used.toLocaleString()}
                        </td>
                        <td className="py-2 pr-3 text-[#94a3b8]">
                          {q.quota.toLocaleString()}
                        </td>
                        <td className="py-2 pr-3 min-w-[110px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full h-1.5">
                              <div
                                className="h-1.5 rounded-full"
                                style={{
                                  width: `${Math.min(pct, 100)}%`,
                                  background: sc,
                                }}
                              />
                            </div>
                            <span
                              className="w-8 text-right text-xs font-semibold "
                              style={{ color: sc }}
                            >
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="py-2">
                          <span
                            className="px-1.5 py-0.5 rounded text-xs font-semibold"
                            style={{ background: sc + "20", color: sc }}
                          >
                            {pct >= 90
                              ? isLo
                                ? "ໃກ້ ໝົດ"
                                : "Critical"
                              : pct >= 70
                                ? isLo
                                  ? "ສົມຄວນ"
                                  : "Moderate"
                                : isLo
                                  ? "ປົກກະຕິ"
                                  : "Normal"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredQuota.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-6 text-center text-[#94a3b8] text-xs"
                      >
                        {isLo ? "ບໍ່ພົບຂໍ້ມູນ" : "No data found"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </section>

      {/* ══════════════════════════════════════════
     SECTION 3: RANKINGS & MONITORING
   ══════════════════════════════════════════ */}
      <section>
        <SectionHead
          icon={CrownIcon}
          title={isLo ? "ການຈັດລຳດັບ ແລະ ການຕິດຕາມ" : "Rankings & Monitoring"}
          color="#f59e0b"
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Top Export Companies */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
            <div className="flex items-center gap-2 mb-3">
              <ShipIcon className="w-4 h-4 text-[#06b6d4]" />
              <p className="text-sm font-semibold text-[#202020] dark:text-white">
                {isLo ? "ສົ່ງອອກສູງສຸດ" : "Top Exporters"}
              </p>
            </div>
            <div className="space-y-2.5">
              {TOP_EXPORT.map((co) => (
                <div key={co.rank} className="flex items-center gap-2.5">
                  <RankBadge n={co.rank} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#202020] dark:text-white truncate">
                      {co.name}
                    </p>
                    <p className="text-xs text-[#94a3b8] truncate">{co.min}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-[#202020] dark:text-white ">
                      {co.val}
                    </p>
                    <p
                      className={`text-xs font-semibold ${co.g >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}
                    >
                      {co.g >= 0 ? "+" : ""}
                      {co.g}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Tax Payers */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
            <div className="flex items-center gap-2 mb-3">
              <BanknoteIcon className="w-4 h-4 text-[#4f46e5]" />
              <p className="text-sm font-semibold text-[#202020] dark:text-white">
                {isLo ? "ພັນທະອາກອນສູງສຸດ" : "Top Tax Payers"}
              </p>
            </div>
            <div className="space-y-2.5">
              {TOP_TAX.map((co) => (
                <div key={co.rank} className="flex items-center gap-2.5">
                  <RankBadge n={co.rank} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#202020] dark:text-white truncate">
                      {co.name}
                    </p>
                    <p className="text-xs text-[#94a3b8]">
                      {isLo ? "ອັດຕາ:" : "Rate:"} {co.rate}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-[#4f46e5] ">
                      {formatNumber(co.paid)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${co.g >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}
                    >
                      {co.g >= 0 ? "+" : ""}
                      {co.g}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Smart Alert Feed */}
          <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon className="w-4 h-4 text-[#ef4444]" />
                <p className="text-sm font-semibold text-[#202020] dark:text-white">
                  {isLo ? "ແຈ້ງເຕືອນ Smart AI" : "Smart Alerts"}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[#ef4444] animate-pulse" />
                <span className="text-xs text-[#ef4444] font-semibold">
                  {filteredAlerts.filter((a) => a.sev === "high").length}{" "}
                  {isLo ? "ສູງ" : "High"}
                </span>
              </div>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-0.5">
              {filteredAlerts.map((alert) => {
                const cfg = {
                  high: {
                    bg: "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800/30",
                    dot: "bg-[#ef4444]",
                    badge:
                      "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
                  },
                  medium: {
                    bg: "bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-800/30",
                    dot: "bg-[#f59e0b]",
                    badge:
                      "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
                  },
                  low: {
                    bg: "bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800/30",
                    dot: "bg-[#eab308]",
                    badge:
                      "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
                  },
                }[alert.sev as "high" | "medium" | "low"];
                const TypeIcon =
                  alert.type === "quota"
                    ? TargetIcon
                    : alert.type === "transport"
                      ? TruckIcon
                      : BanknoteIcon;
                return (
                  <div
                    key={alert.id}
                    className={`p-2.5 rounded-xl border flex gap-2 ${cfg.bg}`}
                  >
                    <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${cfg.dot} animate-pulse`}
                      />
                      <TypeIcon className="w-3 h-3 text-[#94a3b8]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#202020] dark:text-[#e2e8f0] leading-snug">
                        {isLo ? alert.lo : alert.en}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-xs px-1.5 py-0.5 rounded font-semibold ${cfg.badge}`}
                        >
                          {alert.sev === "high"
                            ? isLo
                              ? "ສູງ"
                              : "High"
                            : alert.sev === "medium"
                              ? isLo
                                ? "ປານກາງ"
                                : "Medium"
                              : isLo
                                ? "ຕ່ຳ"
                                : "Low"}
                        </span>
                        <span className="text-xs text-[#94a3b8]">
                          {alert.time} {isLo ? "ກ່ອນ" : "ago"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </section>

      <div className="h-4" />
    </div>
  );
}
