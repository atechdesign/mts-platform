import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
  LineChart,
  Line,
  ComposedChart,
  Area,
} from "recharts";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  DollarSignIcon,
  TruckIcon,
  ShipIcon,
  AlertTriangleIcon,
  ShieldCheckIcon,
  TargetIcon,
  MapPinIcon,
  ActivityIcon,
  BuildingIcon,
  CrownIcon,
  FilterIcon,
  CalendarIcon,
  ChevronDownIcon,
  BarChart3Icon,
  ShieldAlertIcon,
  ZapIcon,
  AlertCircleIcon,
  BanknoteIcon,
  CoinsIcon,
  VideoIcon,
  SatelliteIcon,
  FileTextIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  SearchIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  RefreshCwIcon,
  GlobeIcon,
  PackageIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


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
  "ຄາຍ",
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





const EXPORT_VS_REVENUE = [
  { m: "ມ.ກ", export: 298, revenue: 1180 },
  { m: "ກ.ພ", export: 278, revenue: 1050 },
  { m: "ມີ.ນ", export: 342, revenue: 1320 },
  { m: "ເມ.ສ", export: 315, revenue: 1210 },
  { m: "ພ.ພ", export: 368, revenue: 1450 },
  { m: "ມິ.ຖ", export: 391, revenue: 1520 },
  { m: "ກ.ລ", export: 355, revenue: 1380 },
  { m: "ສ.ຫ", export: 420, revenue: 1640 },
  { m: "ກ.ຍ", export: 408, revenue: 1590 },
  { m: "ຕ.ລ", export: 445, revenue: 1720 },
  { m: "ພ.ຈ", export: 462, revenue: 1810 },
  { m: "ທ.ວ", export: 418, revenue: 1650 },
];

const TOP10_MINERALS = [
  { name: "ທອງແດງ", value: 38 },
  { name: "ໂປຕັດ", value: 27 },
  { name: "ຄຳ", value: 18 },
  { name: "ຖ່ານຫີນ", value: 7 },
  { name: "ເງິນ", value: 5 },
  { name: "ທາດເຫຼັກ", value: 3 },
  { name: "ອື່ນໆ", value: 2 },
];

const PROVINCE_MAP_DATA = [
  {
    id: "VT",
    name: "ວຽງຈັນນະຄອນ",
    revenue: 3420,
    projects: 12,
    intensity: 0.95,
  },
  { id: "VI", name: "ວຽງຈັນ", revenue: 1840, projects: 8, intensity: 0.72 },
  { id: "SV", name: "ສາວັນນະເຂດ", revenue: 4250, projects: 18, intensity: 1.0 },
  { id: "KM", name: "ຄຳມ່ວນ", revenue: 2980, projects: 14, intensity: 0.88 },
  { id: "PH", name: "ຜົ້ງສາລີ", revenue: 2100, projects: 10, intensity: 0.78 },
  { id: "BL", name: "ບໍ່ລິຄຳໄຊ", revenue: 1650, projects: 9, intensity: 0.68 },
  { id: "LP", name: "ຫຼວງພະບາງ", revenue: 980, projects: 5, intensity: 0.52 },
  { id: "LN", name: "ຫຼວງນ້ຳທາ", revenue: 720, projects: 4, intensity: 0.44 },
  { id: "XK", name: "ຊຽງຂວາງ", revenue: 850, projects: 6, intensity: 0.48 },
  { id: "UD", name: "ອຸດົມໄຊ", revenue: 540, projects: 3, intensity: 0.38 },
  { id: "SL", name: "ສາລະວັນ", revenue: 420, projects: 3, intensity: 0.32 },
  { id: "SE", name: "ເຊກອງ", revenue: 380, projects: 2, intensity: 0.28 },
  { id: "AT", name: "ອັດຕະປື", revenue: 290, projects: 2, intensity: 0.22 },
  { id: "XB", name: "ໄຊສົມບູນ", revenue: 180, projects: 1, intensity: 0.15 },
  { id: "XY", name: "ໄຊຍະບູລີ", revenue: 160, projects: 1, intensity: 0.12 },
  { id: "HN", name: "ຫົວພັນ", revenue: 140, projects: 1, intensity: 0.1 },
];

const QUOTA_TOP20 = [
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

const TOP_EXPORT_COS = [
  {
    rank: 1,
    name: "MMG Sepon Mining",
    mineral: "ທອງແດງ/ຄຳ",
    value: "$245M",
    growth: 8.2,
  },
  {
    rank: 2,
    name: "ຟ໌ອສ ລາວ Mining",
    mineral: "ໂປຕັດ",
    value: "$198M",
    growth: 12.1,
  },
  { rank: 3, name: "ດຳລົງ ໂລຫະ", mineral: "ຄຳ", value: "$142M", growth: -2.4 },
  {
    rank: 4,
    name: "ຄຳໂລຫະ ລາວ",
    mineral: "ຄຳ/ເງິນ",
    value: "$108M",
    growth: 5.8,
  },
  {
    rank: 5,
    name: "Phosy Gold Mining",
    mineral: "ຄຳ",
    value: "$86M",
    growth: 15.3,
  },
];

const TOP_TAX_COS = [
  {
    rank: 1,
    name: "MMG Sepon Mining",
    taxPaid: "2,684 BLAK",
    rate: "9.2%",
    growth: 6.1,
  },
  {
    rank: 2,
    name: "ຟ໌ອສ ລາວ Mining",
    taxPaid: "1,980 BLAK",
    rate: "8.8%",
    growth: 9.4,
  },
  {
    rank: 3,
    name: "ຄຳໂລຫະ ລາວ",
    taxPaid: "1,350 BLAK",
    rate: "8.5%",
    growth: 3.2,
  },
  {
    rank: 4,
    name: "Phosy Gold Mining",
    taxPaid: "1,080 BLAK",
    rate: "8.1%",
    growth: 14.8,
  },
  {
    rank: 5,
    name: "ດຳລົງ ໂລຫະ",
    taxPaid: "920 BLAK",
    rate: "7.8%",
    growth: -1.2,
  },
];

const ALERTS = [
  {
    id: 1,
    type: "quota",
    severity: "high",
    msgLo: "ດ່ານ ຜົ້ງສາລີ ໃຊ້ໂຄຕ້າ 98% — ເກີນ 2 ເດືອນ",
    msgEn: "Phongsali border quota at 98% — 2 months early",
    time: "10 ນາທີ",
  },
  {
    id: 2,
    type: "transport",
    severity: "high",
    msgLo: "ລົດ LAO-4521-X ຂົນສົ່ງໂດຍບໍ່ມີໃບອະນຸຍາດ ທາງ 13ໃຕ້",
    msgEn: "Truck LAO-4521-X moving without permit on Route 13 South",
    time: "25 ນາທີ",
  },
  {
    id: 3,
    type: "payment",
    severity: "high",
    msgLo: "ຊຽງທອງ Minerals — ຄ້າງຊຳລະ 620 BLAK ຄົບກຳນົດ 2 ວັນ",
    msgEn: "Chiang Thong Minerals — 620 BLAK overdue in 2 days",
    time: "1 ຊ.ໂມ",
  },
  {
    id: 4,
    type: "quota",
    severity: "medium",
    msgLo: "ດຳລົງ ໂລຫະ ສົ່ງອອກເກີນໂຄຕ້າ 12%",
    msgEn: "Damlong Metals exceeded export quota by 12%",
    time: "3 ຊ.ໂມ",
  },
  {
    id: 5,
    type: "transport",
    severity: "medium",
    msgLo: "ພົບລົດ 3 ຄັນ ນອກເສັ້ນທາງທີ່ລົງທະບຽນ",
    msgEn: "3 trucks detected off registered route",
    time: "5 ຊ.ໂມ",
  },
  {
    id: 6,
    type: "payment",
    severity: "low",
    msgLo: "ອຸດົມ ໂລຫະ — ເອກະສານຊ້ຳ QE-2025-1823",
    msgEn: "Udom Metals — Duplicate doc QE-2025-1823",
    time: "1 ວັນ",
  },
];

function getIntensityColor(intensity: number): string {
  if (intensity >= 0.9) return "#312e81";
  if (intensity >= 0.7) return "#4338ca";
  if (intensity >= 0.5) return "#6366f1";
  if (intensity >= 0.3) return "#818cf8";
  return "#c7d2fe";
}

function fmt(n: number): string {
  if (isNaN(n) || n === undefined || n === null) return "0";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return n.toLocaleString();
}

interface FilterState {
  dateRange: string;
  province: string;
  mineral: string;
  company: string;
}

function FilterBar({
  filters,
  onChange,
  language,
}: {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  language: string;
}) {
  const isLo = language === "lo";
  return (
    <div className="sticky top-[64px] z-30 bg-white/95 dark:bg-[#0f111a]/95 backdrop-blur border-b border-[#e2e8f0] dark:border-[#1e2235] px-4 py-2.5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 max-w-[1600px] mx-auto">
        <div className="flex items-center gap-1.5 text-[#4f46e5] mr-1">
          <FilterIcon className="w-4 h-4" />
          <span className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
            {isLo ? "ກັ່ນຕອງ:" : "Filter:"}
          </span>
        </div>
        {/* Date Range */}
        <div className="relative">
          <select
            value={filters.dateRange}
            onChange={(e) =>
              onChange({ ...filters, dateRange: e.target.value })
            }
            className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#202020] dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
          >
            {DATE_RANGES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <CalendarIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>
        {/* Province */}
        <div className="relative">
          <select
            value={filters.province}
            onChange={(e) => onChange({ ...filters, province: e.target.value })}
            className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#202020] dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
          >
            {PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <MapPinIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>
        {/* Mineral */}
        <div className="relative">
          <select
            value={filters.mineral}
            onChange={(e) => onChange({ ...filters, mineral: e.target.value })}
            className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#202020] dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
          >
            {MINERALS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <PackageIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>
        {/* Company */}
        <div className="relative">
          <select
            value={filters.company}
            onChange={(e) => onChange({ ...filters, company: e.target.value })}
            className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#202020] dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
          >
            {COMPANIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <BuildingIcon className="w-3 h-3 absolute right-2 top-2 text-[#94a3b8] pointer-events-none" />
        </div>

        <button
          onClick={() =>
            onChange({
              dateRange: "ປີນີ້",
              province: "ທັງໝົດ",
              mineral: "ທັງໝົດ",
              company: "ທັງໝົດ",
            })
          }
          className="ml-auto flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] "
        >
          <RefreshCwIcon className="w-3 h-3" />
          {isLo ? "ລ້າງ" : "Reset"}
        </button>

        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#4f46e5]/10 border border-[#4f46e5]/20">
          <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
          <span className="text-xs text-[#4f46e5] font-semibold">
            {isLo ? "ຂໍ້ມູນ Real-time" : "Live Data"}
          </span>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({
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
        className="w-8 h-8 rounded-lg flex items-center justify-center"
        style={{ background: color + "20" }}
      >
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
      <h2 className="text-base font-bold text-[#202020] dark:text-white ">
        {title}
      </h2>
      <div className="flex-1 h-px bg-gradient-to-r from-[#e2e8f0] dark:from-[#1e2235] to-transparent" />
    </div>
  );
}

const CUSTOM_TOOLTIP_STYLE = {
  background: "#1a1d2e",
  border: "1px solid #2d3348",
  borderRadius: 8,
  fontSize: 12,
  color: "#e2e8f0",
};

export const ExecDashboardPage = (): JSX.Element => {
  const { data: summaryResponse } = useQuery<any>({
    queryKey: ["/api/dashboard-v2/summary"],
  });

  const summaryData = summaryResponse?.data || {
    taxes: 0, concessions: 0, resources: 0, fees: 0, fines: 0, customs: 0, quotas: { domestic: 0, export: 0 }
  };

  const { BASE_REVENUE_CARDS, REVENUE_MIX } = useMemo(() => {
    const totalRev = summaryData.taxes + summaryData.concessions + summaryData.resources + summaryData.fees + summaryData.fines;
    
    // Convert to Billions LAK approximately for display (divide by 1 billion)
    const toBillion = (val: number) => val / 1_000_000_000;

    const cards = [
      {
        labelLo: "ລາຍຮັບລວມ 2025",
        labelEn: "Total Revenue 2025",
        value: toBillion(totalRev),
        unit: "BLAK",
        trend: 10.4, // mock trend
        icon: DollarSignIcon,
        color: "#4f46e5",
      },
      {
        labelLo: "ມູນຄ່າສົ່ງອອກ",
        labelEn: "Export Value",
        value: toBillion(summaryData.customs),
        unit: "BLAK",
        trend: 9.0, // mock trend
        icon: ShipIcon,
        color: "#06b6d4",
      },
      {
        labelLo: "ຂາຍພາຍໃນ (ໂຄຕ້າ)",
        labelEn: "Domestic Quota",
        value: summaryData.quotas.domestic / 1000, // convert kg to tons approx
        unit: "Tons",
        trend: 7.2, // mock trend
        icon: PackageIcon,
        color: "#22c55e",
      },
    ];

    const mix = [
      { name: "ອາກອນ", nameEn: "Tax", value: summaryData.taxes, color: "#4f46e5" },
      { name: "ຄ່າຊັບພະຍາກອນ", nameEn: "Royalty", value: summaryData.resources + summaryData.concessions, color: "#06b6d4" },
      { name: "ຄ່າທຳນຽມ", nameEn: "Fees", value: summaryData.fees, color: "#22c55e" },
      { name: "ອື່ນໆ", nameEn: "Others", value: summaryData.fines, color: "#f59e0b" },
    ];
    
    // Convert to percentages
    const totalMix = mix.reduce((s, m) => s + m.value, 0) || 1;
    const mixPct = mix.map(m => ({
      ...m,
      value: Math.round((m.value / totalMix) * 100)
    }));

    return { BASE_REVENUE_CARDS: cards, REVENUE_MIX: mixPct };
  }, [summaryData]);


  const { language } = useLanguage();
  const isLo = language === "lo";

  const [filters, setFilters] = useState<FilterState>({
    dateRange: "ປີນີ້",
    province: "ທັງໝົດ",
    mineral: "ທັງໝົດ",
    company: "ທັງໝົດ",
  });

  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);

  const filterMultiplier = useMemo(() => {
    let m = 1.0;
    if (filters.dateRange === "ມື້ນີ້") m *= 0.003;
    else if (filters.dateRange === "ເດືອນນີ້") m *= 0.085;
    else if (filters.dateRange === "ໄຕມາດນີ້") m *= 0.25;
    if (filters.province !== "ທັງໝົດ") m *= 0.18;
    if (filters.mineral !== "ທັງໝົດ") m *= 0.35;
    if (filters.company !== "ທັງໝົດ") m *= 0.22;
    return m;
  }, [filters]);

  const fmtRevenue = (base: number) => {
    const v = base * filterMultiplier;
    if (isNaN(v)) return "0";
    if (v < 1) return (v * 1000).toFixed(0) + " LAK B";
    return v.toFixed(v < 10 ? 2 : 0) + "";
  };

  const filteredProvinces = useMemo(() => {
    if (filters.province === "ທັງໝົດ") return PROVINCE_MAP_DATA;
    return PROVINCE_MAP_DATA.filter((p) => p.name === filters.province);
  }, [filters.province]);

  const filteredQuota = useMemo(() => {
    return QUOTA_TOP20.filter((q) => {
      if (filters.mineral !== "ທັງໝົດ" && !q.mineral.includes(filters.mineral))
        return false;
      if (filters.company !== "ທັງໝົດ" && q.company !== filters.company)
        return false;
      return true;
    });
  }, [filters.mineral, filters.company]);

  const filteredAlerts = useMemo(() => {
    return ALERTS;
  }, []);

  const authUser = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored) return JSON.parse(stored) as { name: string; role: string };
    } catch (err) { console.warn("[Ignored Error]", err); }
    return { name: "ລັດຖະມົນຕີ", role: "ລັດຖະມົນຕີ" };
  })();

  return (
    <div className="pt-[64px] min-h-screen bg-[#f8faff] dark:bg-[#0f111a] ">
      {/* ── HERO BANNER ── */}
      <div className="bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#1e1b4b] px-6 py-4 border-b border-[#4f46e5]/30">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
              <CrownIcon className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">
                {isLo
                  ? "ພາບລວມທັງໝົດ — ສູນກາງ Analytics"
                  : "Executive Analytics Dashboard"}
              </h1>
              <p className="text-[#a5b4fc] text-xs">
                {isLo
                  ? "ກະຊວງການເງິນ · ຂໍ້ມູນ :"
                  : "Ministry of Finance · Data:"}{" "}
                {filters.dateRange}
                {filters.province !== "ທັງໝົດ" && ` · ${filters.province}`}
                {filters.mineral !== "ທັງໝົດ" && ` · ${filters.mineral}`}
                {filters.company !== "ທັງໝົດ" && ` · ${filters.company}`}
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <Badge className="bg-yellow-400/20 text-yellow-300 border-yellow-400/30 text-xs">
              {authUser.role}
            </Badge>
            <span className="text-[#c7d2fe] text-xs">{authUser.name}</span>
          </div>
        </div>
      </div>

      {/* ── FILTER BAR ── */}
      <FilterBar filters={filters} onChange={setFilters} language={language} />

      <div className="max-w-[1600px] mx-auto p-4 sm:p-6 space-y-8">
        {/* ══════════════════════════════════════════════════
      SECTION 1: FINANCIAL & TRENDS
    ══════════════════════════════════════════════════ */}
        <section>
          <SectionTitle
            icon={DollarSignIcon}
            title={
              isLo
                ? "ສ່ວນທີ 1 — ການເງິນ ແລະ ທ່າອ່ຽງ"
                : "Section 1 — Financial & Trends"
            }
          />

          {/* Revenue Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
            {BASE_REVENUE_CARDS.map((card, i) => {
              const Icon = card.icon;
              const raw = card.value * filterMultiplier;
              const display = isNaN(raw)
                ? "0"
                : raw >= 1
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
                      style={{ background: card.color + "20" }}
                    >
                      <Icon className="w-5 h-5" style={{ color: card.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#94a3b8]">
                        {isLo ? card.labelLo : card.labelEn}
                      </p>
                      <p className="text-xl font-bold text-[#202020] dark:text-white mt-0.5">
                        {display}{" "}
                        <span className="text-xs font-normal text-[#94a3b8]">
                          {card.unit}
                        </span>
                      </p>
                      <div
                        className={`flex items-center gap-1 mt-1 text-xs font-semibold ${card.trend >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}
                      >
                        {card.trend >= 0 ? (
                          <ArrowUpIcon className="w-3 h-3" />
                        ) : (
                          <ArrowDownIcon className="w-3 h-3" />
                        )}
                        {Math.abs(card.trend)}%{" "}
                        {isLo ? "ທຽບປີກ່ອນ" : "vs last year"}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Revenue Mix Donut */}
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
              <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                {isLo ? "ສ່ວນຜະສົມລາຍຮັບ" : "Revenue Mix"}
              </p>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={REVENUE_MIX}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {REVENUE_MIX.map((r, i) => (
                      <Cell key={i} fill={r.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={CUSTOM_TOOLTIP_STYLE}
                    formatter={(v: any) => [`${v}%`, ""]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-1.5 mt-1">
                {REVENUE_MIX.map((r, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: r.color }}
                    />
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                      {isLo ? r.name : r.nameEn}
                    </span>
                    <span className="text-xs font-semibold text-[#202020] dark:text-white ml-auto">
                      {r.value}%
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Export vs Revenue Line */}
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-2">
              <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                {isLo
                  ? "ມູນຄ່າສົ່ງອອກ ກັບ ລາຍຮັບລັດ (M$)"
                  : "Export Value vs State Revenue (M$)"}
              </p>
              <ResponsiveContainer width="100%" height={200}>
                <ComposedChart data={EXPORT_VS_REVENUE} margin={{ left: -10 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    strokeOpacity={0.3}
                  />
                  <XAxis dataKey="m" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <Tooltip contentStyle={CUSTOM_TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    fill="#4f46e5"
                    fillOpacity={0.15}
                    stroke="#4f46e5"
                    strokeWidth={2}
                    name={isLo ? "ລາຍຮັບ" : "Revenue"}
                  />
                  <Line
                    type="monotone"
                    dataKey="export"
                    stroke="#06b6d4"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#06b6d4" }}
                    name={isLo ? "ສົ່ງອອກ" : "Export"}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: "#94a3b8" }} />
                </ComposedChart>
              </ResponsiveContainer>
            </Card>

            {/* Top 10 Minerals Pie */}
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-3">
              <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                {isLo
                  ? "ສ່ວນແບ່ງມູນຄ່າແຮ່ທາດທີ່ສົ່ງອອກ (Top 10)"
                  : "Mineral Export Value Share (Top 10)"}
              </p>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={TOP10_MINERALS} margin={{ left: -10 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    strokeOpacity={0.3}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} unit="%" />
                  <Tooltip
                    contentStyle={CUSTOM_TOOLTIP_STYLE}
                    formatter={(v: any) => [`${v}%`, ""]}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {TOP10_MINERALS.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
      SECTION 2: MAP & PROJECT STATUS
    ══════════════════════════════════════════════════ */}
        <section>
          <SectionTitle
            icon={GlobeIcon}
            title={
              isLo
                ? "ສ່ວນທີ 2 — ແຜນທີ່ ແລະ ສະຖານະໂຄງການ"
                : "Section 2 — Map & Project Status"
            }
            color="#06b6d4"
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Choropleth Heat Map */}
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-[#202020] dark:text-white">
                  {isLo
                    ? "ແຜນທີ່ຄວາມຮ້ອນ — ລາຍຮັບຕາມແຂວງ"
                    : "Revenue Heat Map by Province"}
                </p>
                <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                  <div className="flex gap-1">
                    {[
                      "#c7d2fe",
                      "#818cf8",
                      "#6366f1",
                      "#4338ca",
                      "#312e81",
                    ].map((c) => (
                      <div
                        key={c}
                        className="w-4 h-3 rounded-sm"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                  <span>{isLo ? "ຕ່ຳ → ສູງ" : "Low → High"}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {filteredProvinces.map((prov) => (
                  <button
                    key={prov.id}
                    onClick={() =>
                      setSelectedProvince(
                        selectedProvince === prov.name ? null : prov.name,
                      )
                    }
                    className={`relative rounded-xl p-3 text-left transition-all border-2 ${
                      selectedProvince === prov.name
                        ? "border-[#4f46e5] shadow-lg shadow-[#4f46e5]/20"
                        : "border-transparent hover:border-[#4f46e5]/30"
                    }`}
                    style={{ background: getIntensityColor(prov.intensity) }}
                  >
                    <p className="text-white text-xs font-semibold leading-tight truncate">
                      {prov.name}
                    </p>
                    <p className="text-white/80 text-xs mt-0.5 ">
                      {(prov.revenue * filterMultiplier).toFixed(0)} BLAK
                    </p>
                    <p className="text-white/60 text-xs">
                      {prov.projects} {isLo ? "ໂຄງການ" : "projects"}
                    </p>
                    {prov.intensity >= 0.85 && (
                      <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                    )}
                  </button>
                ))}
              </div>
              {selectedProvince && (
                <div className="mt-3 p-3 rounded-xl bg-[#4f46e5]/10 border border-[#4f46e5]/20">
                  <p className="text-xs font-semibold text-[#4f46e5]">
                    📍 {selectedProvince}
                  </p>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                    {isLo
                      ? "ກົດຄັ້ງດຽວ = ເລືອກ, ກົດອີກ = ຍົກເລີກ"
                      : "Click again to deselect"}
                  </p>
                </div>
              )}
            </Card>

            {/* Operational Summary + Project Cards */}
            <div className="space-y-4">
              {/* Project Status Cards */}
              <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
                <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                  {isLo ? "ສ່ວນສະຫຼຸບໂຄງການ" : "Project Summary"}
                </p>
                <div className="space-y-2">
                  {[
                    {
                      label: isLo ? "ກຳລັງດຳເນີນການ" : "Active",
                      count: 68,
                      color: "#22c55e",
                      icon: CheckCircleIcon,
                    },
                    {
                      label: isLo ? "ຢຸດຊົ່ວຄາວ" : "Suspended",
                      count: 14,
                      color: "#f59e0b",
                      icon: ClockIcon,
                    },
                    {
                      label: isLo ? "ໝົດອາຍຸ" : "Expired",
                      count: 7,
                      color: "#ef4444",
                      icon: XCircleIcon,
                    },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <div
                        key={s.label}
                        className="flex items-center gap-3 p-2.5 rounded-xl"
                        style={{ background: s.color + "10" }}
                      >
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center"
                          style={{ background: s.color + "20" }}
                        >
                          <Icon
                            className="w-4 h-4"
                            style={{ color: s.color }}
                          />
                        </div>
                        <span className="text-xs text-[#64748b] dark:text-[#94a3b8] flex-1">
                          {s.label}
                        </span>
                        <span
                          className="text-lg font-bold "
                          style={{ color: s.color }}
                        >
                          {s.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Real-time Monitoring */}
              <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
                <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3">
                  {isLo ? "ການຕິດຕາມ Real-time" : "Real-time Monitoring"}
                </p>
                <div className="space-y-2">
                  {[
                    {
                      label: isLo ? "ລົດ GPS Active" : "GPS Trucks Active",
                      value: "892 / 1,245",
                      icon: TruckIcon,
                      color: "#4f46e5",
                    },
                    {
                      label: isLo ? "ກ້ອງ CCTV Online" : "CCTV Online",
                      value: "147 / 162",
                      icon: VideoIcon,
                      color: "#06b6d4",
                    },
                    {
                      label: isLo ? "ໃບອະນຸຍາດ Active" : "Active Permits",
                      value: "68 / 89",
                      icon: FileTextIcon,
                      color: "#22c55e",
                    },
                    {
                      label: isLo ? "ດ່ານ GPS Online" : "Border Gates Online",
                      value: "12 / 14",
                      icon: SatelliteIcon,
                      color: "#f59e0b",
                    },
                  ].map((w) => {
                    const Icon = w.icon;
                    return (
                      <div key={w.label} className="flex items-center gap-2.5">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: w.color + "15" }}
                        >
                          <Icon
                            className="w-3.5 h-3.5"
                            style={{ color: w.color }}
                          />
                        </div>
                        <span className="text-xs text-[#64748b] dark:text-[#94a3b8] flex-1">
                          {w.label}
                        </span>
                        <span className="text-xs font-bold text-[#202020] dark:text-white">
                          {w.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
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
                        isLo ? "ໃຊ້ແລ້ວ" : "Used",
                        isLo ? "ໂຄຕ້າ" : "Quota",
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
                      const statusColor =
                        pct >= 90
                          ? "#ef4444"
                          : pct >= 70
                            ? "#f59e0b"
                            : "#22c55e";
                      return (
                        <tr
                          key={i}
                          className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                        >
                          <td className="py-2 pr-3 text-[#94a3b8]">{i + 1}</td>
                          <td className="py-2 pr-3 text-[#202020] dark:text-white font-medium">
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
                          <td className="py-2 pr-3 min-w-[120px]">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full h-1.5">
                                <div
                                  className="h-1.5 rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(pct, 100)}%`,
                                    background: statusColor,
                                  }}
                                />
                              </div>
                              <span
                                className="font-semibold text-xs w-8 text-right"
                                style={{ color: statusColor }}
                              >
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2">
                            <span
                              className="px-2 py-0.5 rounded-full text-xs font-semibold"
                              style={{
                                background: statusColor + "20",
                                color: statusColor,
                              }}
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

        {/* ══════════════════════════════════════════════════
      SECTION 3: RANKINGS & MONITORING
    ══════════════════════════════════════════════════ */}
        <section>
          <SectionTitle
            icon={CrownIcon}
            title={
              isLo
                ? "ສ່ວນທີ 3 — ການຈັດລຳດັບ ແລະ ການຕິດຕາມ"
                : "Section 3 — Rankings & Monitoring"
            }
            color="#f59e0b"
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Top Export Companies */}
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
              <div className="flex items-center gap-2 mb-3">
                <ShipIcon className="w-4 h-4 text-[#06b6d4]" />
                <p className="text-sm font-semibold text-[#202020] dark:text-white">
                  {isLo ? "ສົ່ງອອກສູງສຸດ" : "Top Export Companies"}
                </p>
              </div>
              <div className="space-y-2.5">
                {TOP_EXPORT_COS.map((co) => (
                  <div key={co.rank} className="flex items-center gap-2.5">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        co.rank === 1
                          ? "bg-yellow-400/20 text-yellow-600"
                          : co.rank === 2
                            ? "bg-[#94a3b8]/20 text-[#94a3b8]"
                            : co.rank === 3
                              ? "bg-orange-400/20 text-orange-600"
                              : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"
                      }`}
                    >
                      {co.rank}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#202020] dark:text-white truncate">
                        {co.name}
                      </p>
                      <p className="text-xs text-[#94a3b8] truncate">
                        {co.mineral}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-[#202020] dark:text-white ">
                        {co.value}
                      </p>
                      <p
                        className={`text-xs font-semibold ${co.growth >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}
                      >
                        {co.growth >= 0 ? "+" : ""}
                        {co.growth}%
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Top Tax Companies */}
            <Card className="p-4 border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]">
              <div className="flex items-center gap-2 mb-3">
                <BanknoteIcon className="w-4 h-4 text-[#4f46e5]" />
                <p className="text-sm font-semibold text-[#202020] dark:text-white">
                  {isLo ? "ພັນທະອາກອນສູງສຸດ" : "Top Tax Payers"}
                </p>
              </div>
              <div className="space-y-2.5">
                {TOP_TAX_COS.map((co) => (
                  <div key={co.rank} className="flex items-center gap-2.5">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        co.rank === 1
                          ? "bg-yellow-400/20 text-yellow-600"
                          : co.rank === 2
                            ? "bg-[#94a3b8]/20 text-[#94a3b8]"
                            : co.rank === 3
                              ? "bg-orange-400/20 text-orange-600"
                              : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"
                      }`}
                    >
                      {co.rank}
                    </div>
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
                        {formatNumber(co.taxPaid)}
                      </p>
                      <p
                        className={`text-xs font-semibold ${co.growth >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}
                      >
                        {co.growth >= 0 ? "+" : ""}
                        {co.growth}%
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
                    {isLo ? "ແຈ້ງເຕືອນ AI" : "Smart Alerts"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#ef4444] animate-pulse" />
                  <span className="text-xs text-[#ef4444] font-semibold">
                    {filteredAlerts.filter((a) => a.severity === "high").length}{" "}
                    {isLo ? "ສູງ" : "High"}
                  </span>
                </div>
              </div>
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {filteredAlerts.map((alert) => {
                  const sConfig =
                    {
                    high: {
                      bg: "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-900/30",
                      dot: "bg-[#ef4444]",
                      badge:
                        "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
                    },
                    medium: {
                      bg: "bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-900/30",
                      dot: "bg-[#f59e0b]",
                      badge:
                        "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
                    },
                    low: {
                      bg: "bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-900/30",
                      dot: "bg-[#eab308]",
                      badge:
                        "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
                    },
                    }[alert.severity] ?? {
                      bg: "bg-slate-50 dark:bg-slate-900/10 border-slate-200 dark:border-slate-900/30",
                      dot: "bg-slate-400",
                      badge:
                        "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400",
                    };
                  const typeIcon =
                    alert.type === "quota"
                      ? TargetIcon
                      : alert.type === "transport"
                        ? TruckIcon
                        : BanknoteIcon;
                  const TypeIcon = typeIcon;
                  return (
                    <div
                      key={alert.id}
                      className={`p-2.5 rounded-xl border ${sConfig.bg} flex gap-2.5`}
                    >
                      <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                        <div
                          className={`w-2 h-2 rounded-full ${sConfig.dot} animate-pulse`}
                        />
                        <TypeIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-[#202020] dark:text-[#e2e8f0] leading-snug">
                          {isLo ? alert.msgLo : alert.msgEn}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded font-semibold ${sConfig.badge}`}
                          >
                            {alert.severity === "high"
                              ? isLo
                                ? "ສູງ"
                                : "High"
                              : alert.severity === "medium"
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

        {/* Footer spacer */}
        <div className="h-6" />
      </div>
    </div>
  );
};
