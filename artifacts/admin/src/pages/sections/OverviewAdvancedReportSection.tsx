import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  PieChart,
  Pie,
  Cell,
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
import {
  TrendingUpIcon,
  TrendingDownIcon,
  AwardIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  ArrowUpRightIcon,
  TruckIcon,
  PackageIcon,
  BarChart3Icon,
  UsersIcon,
  GaugeIcon,
  MedalIcon,
  ShoppingBagIcon,
  GlobeIcon,
  ArrowDownRightIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


// ─── Colour Palette ───────────────────────────────────────────────
const PURPLE = "#4f46e5";
const AMBER = "#f59e0b";
const GREEN = "#16a34a";
const RED = "#dc2626";
const TEAL = "#0d9488";
const INDIGO = "#6366f1";
const MINERAL_COLORS = [
  "#4f46e5",
  "#f59e0b",
  "#16a34a",
  "#dc2626",
  "#0d9488",
  "#6366f1",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
];

// ─── Provinces & Filters ─────────────────────────────────────────
const PROVINCES = [
  "ທັງໝົດ",
  "ວຽງຈັນ",
  "ຫຼວງພະບາງ",
  "ສາລະວັນ",
  "ເຊກອງ",
  "ແຂວງຄຳມ່ວນ",
  "ສະຫວັນນະເຂດ",
  "ບໍ່ແກ້ວ",
  "ໄຊຍະບູລີ",
  "ຫຼວງນ້ຳທາ",
  "ໂພນສາລີ",
  "ຍອດອຸ",
  "ໄຊສົມບູນ",
  "ອັດຕະປື",
  "ວຽງຈັນ (ແຂວງ)",
  "ຂວາງ",
];
const FISCAL_YEARS = ["2025-2026", "2024-2025", "2023-2024", "2022-2023"];
const MINERALS_LIST = [
  "ທັງໝົດ",
  "ທອງຄຳ",
  "ທອງແດງ",
  "ຖ່ານຫີນ",
  "ແຮ່ເຫຼັກ",
  "ແຮ່ດີບຸກ",
  "ສັງກະສີ",
  "ບ໋ອກໄຊ",
  "ເກືອໂປຕາສ",
  "ແຮ່ຫາຍາກ",
];

// ─── Mock Data ───────────────────────────────────────────────────
const TOP10_PERFORMERS = [
  {
    rank: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    province: "ຫຼວງພະບາງ",
    obligation: 28500000,
    paid: 28500000,
    compliance: 100,
  },
  {
    rank: 2,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງແດງ",
    province: "ສາລະວັນ",
    obligation: 24700000,
    paid: 24700000,
    compliance: 100,
  },
  {
    rank: 3,
    company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    mineral: "ທອງຄຳ",
    province: "ສາລະວັນ",
    obligation: 22100000,
    paid: 21500000,
    compliance: 97,
  },
  {
    rank: 4,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    province: "ເຊກອງ",
    obligation: 18400000,
    paid: 17800000,
    compliance: 97,
  },
  {
    rank: 5,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    mineral: "ຖ່ານຫີນ",
    province: "ວຽງຈັນ",
    obligation: 14600000,
    paid: 14200000,
    compliance: 97,
  },
  {
    rank: 6,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ໄຊຍະບູລີ",
    obligation: 11200000,
    paid: 10500000,
    compliance: 94,
  },
  {
    rank: 7,
    company: "ບໍລິສັດ ລາວ ຈິນ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ",
    province: "ຫຼວງນ້ຳທາ",
    obligation: 9700000,
    paid: 9700000,
    compliance: 100,
  },
  {
    rank: 8,
    company: "ບໍລິສັດ ໂພນສາລີ ມາຍນິ້ງ",
    mineral: "ເກືອໂປຕາສ",
    province: "ໂພນສາລີ",
    obligation: 8400000,
    paid: 7600000,
    compliance: 90,
  },
  {
    rank: 9,
    company: "ບໍລິສັດ ອາວີ ພູຊ້ວນ",
    mineral: "ທອງໜ້ອຍ",
    province: "ສາລະວັນ",
    obligation: 7200000,
    paid: 7200000,
    compliance: 100,
  },
  {
    rank: 10,
    company: "ບໍລິສັດ ລາວ ໂພທາດ ຈຳກັດ",
    mineral: "ສັງກະສີ",
    province: "ຄຳມ່ວນ",
    obligation: 6500000,
    paid: 5900000,
    compliance: 91,
  },
];

const TOP_VIOLATIONS = [
  { issue: "ລາຍງານຊ້າ / ບໍ່ຄົບ", count: 47, severity: "high" },
  { issue: "ຂຸດຂຸ້ຍເກີນເຂດ", count: 23, severity: "critical" },
  { issue: "ບໍ່ມີໃບຢັ້ງຢືນທາງສິ່ງແວດລ້ອມ", count: 19, severity: "high" },
  { issue: "ຄ່າສຳປະທານຄ້າງຊຳລະ", count: 14, severity: "high" },
  { issue: "ຂາດບົດລາຍງານສິ່ງແວດລ້ອມ", count: 11, severity: "medium" },
  { issue: "ບໍ່ມີໃບອະນຸຍາດສົ່ງອອກ", count: 9, severity: "medium" },
];

const TOP_PENALTIES = [
  {
    rank: 1,
    company: "ບໍລິສັດ ຮ. ຄ. ຊ. ລາວ",
    penalty: 4200000,
    issue: "ຂຸດຂຸ້ຍເກີນເຂດ",
  },
  {
    rank: 2,
    company: "ບໍລິສັດ ທ. ລ. ທ. ດ",
    penalty: 2800000,
    issue: "ລາຍງານຊ້ອນ",
  },
  {
    rank: 3,
    company: "ບໍລິສັດ ລາວ ຕ. ທ. ອ",
    penalty: 1900000,
    issue: "ບໍ່ມີໃບອະນຸຍາດ",
  },
  {
    rank: 4,
    company: "ບໍລິສັດ ຊ. ລ. ດ. ສ ຈຳກັດ",
    penalty: 1500000,
    issue: "ຄ່ານ້ຳລ້ຳ",
  },
  {
    rank: 5,
    company: "ບໍລິສັດ ທ. ຫ. ຄ. ລ. ດ",
    penalty: 1200000,
    issue: "ຂໍ້ ຂ. ສ.",
  },
];

const MINERAL_SHARE = [
  { name: "ທອງຄຳ", value: 38, volume: 12400 },
  { name: "ທອງແດງ", value: 24, volume: 85000 },
  { name: "ຖ່ານຫີນ", value: 14, volume: 280000 },
  { name: "ແຮ່ເຫຼັກ", value: 10, volume: 145000 },
  { name: "ເກືອໂປຕາສ", value: 7, volume: 62000 },
  { name: "ສັງກະສີ", value: 4, volume: 18000 },
  { name: "ອື່ນໆ", value: 3, volume: 9200 },
];

const EXPORT_VS_DOMESTIC = [
  { mineral: "ທອງຄຳ", export: 285000000, domestic: 12000000 },
  { mineral: "ທອງແດງ", export: 198000000, domestic: 45000000 },
  { mineral: "ຖ່ານຫີນ", export: 142000000, domestic: 86000000 },
  { mineral: "ແຮ່ເຫຼັກ", export: 98000000, domestic: 38000000 },
  { mineral: "ໂປຕາສ", export: 72000000, domestic: 8000000 },
  { mineral: "ສັງກະສີ", export: 44000000, domestic: 22000000 },
];

const REVENUE_TREND = [
  { month: "ຕ.ລ.", export: 82, revenue: 41 },
  { month: "ພ.ຈ.", export: 91, revenue: 46 },
  { month: "ທ.ວ.", export: 88, revenue: 44 },
  { month: "ມ.ກ.", export: 94, revenue: 47 },
  { month: "ກ.ພ.", export: 103, revenue: 52 },
  { month: "ມີ.ນ.", export: 98, revenue: 49 },
  { month: "ເມ.ສ.", export: 107, revenue: 54 },
  { month: "ພ.ພ.", export: 112, revenue: 56 },
  { month: "ມິ.ຖ.", export: 118, revenue: 59 },
  { month: "ກ.ລ.", export: 124, revenue: 62 },
  { month: "ສ.ຫ.", export: 131, revenue: 66 },
  { month: "ກ.ຍ.", export: 138, revenue: 69 },
];

const BORDER_LOGISTICS = [
  { name: "ດ່ານໜາທໍ່", exportUSD: 185000000, vol: 98000 },
  { name: "ດ່ານສາວັດ", exportUSD: 142000000, vol: 76000 },
  { name: "ດ່ານວັງເຕົ່າ", exportUSD: 98000000, vol: 54000 },
  { name: "ດ່ານ ນ.ທ. ທ", exportUSD: 74000000, vol: 39000 },
  { name: "ດ່ານຄານ", exportUSD: 62000000, vol: 32000 },
  { name: "ດ່ານໂພນທ", exportUSD: 48000000, vol: 25000 },
  { name: "ດ່ານ ຫ. ຊ", exportUSD: 31000000, vol: 17000 },
];

const QUOTA_PRODUCTS = [
  {
    rank: 1,
    product: "ທອງຄຳ (Gold Dore)",
    company: "ບ. ລ. ໂກນ",
    quotaUSD: 280000000,
    actualUSD: 271000000,
    gap: 3.2,
  },
  {
    rank: 2,
    product: "ທອງແດງ (Copper Concentrate)",
    company: "ບ. ພ. ມ.",
    quotaUSD: 210000000,
    actualUSD: 198000000,
    gap: 5.7,
  },
  {
    rank: 3,
    product: "ຖ່ານຫີນ (Thermal Coal)",
    company: "ຫຼາຍບ.",
    quotaUSD: 155000000,
    actualUSD: 142000000,
    gap: 8.4,
  },
  {
    rank: 4,
    product: "ແຮ່ເຫຼັກ (Iron Ore)",
    company: "ຫຼາຍບ.",
    quotaUSD: 112000000,
    actualUSD: 98000000,
    gap: 12.5,
  },
  {
    rank: 5,
    product: "ເກືອໂປຕາສ (Potash)",
    company: "ບ. ລ. ໂພ",
    quotaUSD: 88000000,
    actualUSD: 72000000,
    gap: 18.2,
  },
  {
    rank: 6,
    product: "ສັງກະສີ (Zinc Concentrate)",
    company: "ຫຼາຍບ.",
    quotaUSD: 62000000,
    actualUSD: 44000000,
    gap: 29.0,
  },
  {
    rank: 7,
    product: "ແຮ່ດີບຸກ (Tin Ore)",
    company: "ບ. ດ. ລ.",
    quotaUSD: 48000000,
    actualUSD: 41000000,
    gap: 14.6,
  },
  {
    rank: 8,
    product: "ທອງຄຳ/ເງິນ (Au/Ag Mix)",
    company: "ບ. ທ. ເ.",
    quotaUSD: 42000000,
    actualUSD: 38000000,
    gap: 9.5,
  },
  {
    rank: 9,
    product: "ຫີນກ໋ວ (Quartz)",
    company: "ບ. ຮ. ກ.",
    quotaUSD: 38000000,
    actualUSD: 28000000,
    gap: 26.3,
  },
  {
    rank: 10,
    product: "ດິນຂາວ (Kaolin)",
    company: "ຫຼາຍບ.",
    quotaUSD: 32000000,
    actualUSD: 22000000,
    gap: 31.3,
  },
  {
    rank: 11,
    product: "ຊ. ບ. ອ (Cobalt)",
    company: "ບ. ຊ. ລ.",
    quotaUSD: 29000000,
    actualUSD: 27000000,
    gap: 6.9,
  },
  {
    rank: 12,
    product: "ຫີນ ປ. ຄ (Limestone)",
    company: "ຫຼາຍບ.",
    quotaUSD: 26000000,
    actualUSD: 24000000,
    gap: 7.7,
  },
  {
    rank: 13,
    product: "ເງິນ (Silver)",
    company: "ບ. ທ. ກ.",
    quotaUSD: 24000000,
    actualUSD: 19000000,
    gap: 20.8,
  },
  {
    rank: 14,
    product: "ທ. ດ. ລ (Antimony)",
    company: "ບ. ທ. ດ.",
    quotaUSD: 21000000,
    actualUSD: 18000000,
    gap: 14.3,
  },
  {
    rank: 15,
    product: "ໂຣ. ສ (Rhodium/Rare)",
    company: "ບ. ໂ. ລ.",
    quotaUSD: 18000000,
    actualUSD: 12000000,
    gap: 33.3,
  },
  {
    rank: 16,
    product: "ທ. ໜ. ຄ (Nickel Sulphide)",
    company: "ບ. ນ. ລ.",
    quotaUSD: 16000000,
    actualUSD: 15000000,
    gap: 6.3,
  },
  {
    rank: 17,
    product: "ຫ. ຊ. ລ (Fluorite)",
    company: "ຫຼາຍບ.",
    quotaUSD: 14000000,
    actualUSD: 11000000,
    gap: 21.4,
  },
  {
    rank: 18,
    product: "ບ. ໄ. ດ (Bauxite)",
    company: "ຫຼາຍບ.",
    quotaUSD: 12000000,
    actualUSD: 9000000,
    gap: 25.0,
  },
  {
    rank: 19,
    product: "ທ. ຕ. ຊ (Chromite)",
    company: "ບ. ທ. ຊ.",
    quotaUSD: 10000000,
    actualUSD: 8000000,
    gap: 20.0,
  },
  {
    rank: 20,
    product: "ດ. ຊ. ລ (Graphite)",
    company: "ຫຼາຍບ.",
    quotaUSD: 8000000,
    actualUSD: 5000000,
    gap: 37.5,
  },
];

const TOP_EXPORTERS = [
  { rank: 1, company: "ບ. ລາວ ໂກນ ຈຳກັດ", value: 271000000, declarations: 14 },
  { rank: 2, company: "ບ. ພູເບ້ຍ ມາຍນິ້ງ", value: 198000000, declarations: 22 },
  { rank: 3, company: "ບ. ທອງຄຳ ເຊໂປນ", value: 142000000, declarations: 18 },
  { rank: 4, company: "ບ. ລ້ານຊ້າງ ມ.", value: 98000000, declarations: 11 },
  { rank: 5, company: "ບ. ຊີໂນ ລາວ", value: 72000000, declarations: 28 },
];

const TOP_IMPORTERS = [
  { rank: 1, company: "ບ. ລາວ ໂລຫະ ຈຳກັດ", value: 84000000, declarations: 31 },
  { rank: 2, company: "ບ. ລາວ ເ. ດ", value: 62000000, declarations: 19 },
  { rank: 3, company: "ບ. ແ. ທ. ດ. ລາວ", value: 47000000, declarations: 14 },
  { rank: 4, company: "ບ. ຊ. ລ. ອ ຈຳກັດ", value: 38000000, declarations: 22 },
  { rank: 5, company: "ບ. ອ. ພ. ລ ຈຳກັດ", value: 29000000, declarations: 9 },
];

const DOMESTIC_BY_PRODUCT = [
  { product: "ທອງຄຳ", value: 12000000 },
  { product: "ທອງແດງ", value: 45000000 },
  { product: "ຖ່ານຫີນ", value: 86000000 },
  { product: "ແຮ່ເຫຼັກ", value: 38000000 },
  { product: "ໂປຕາສ", value: 8000000 },
  { product: "ສັງກະສີ", value: 22000000 },
  { product: "ດິນຂາວ", value: 5400000 },
];

// ─── Helpers ─────────────────────────────────────────────────────
const fmtM = (v: number) => `$${(v / 1e6).toFixed(1)}M`;
const fmtPct = (v: number) => `${v}%`;
const severityColor = (s: string) =>
  s === "critical"
    ? "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]"
    : s === "high"
      ? "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]"
      : "bg-[#fef9c3] text-[#ca8a04] border-[#fde68a]";

// ─── Main Component ──────────────────────────────────────────────
export function OverviewAdvancedReportSection() {
  const [province, setProvince] = useState("ທັງໝົດ");
  const [fiscalYear, setFiscalYear] = useState("2025-2026");
  const [mineral, setMineral] = useState("ທັງໝົດ");

  // Active/Total donut data
  const donutData = [
    { name: "ດຳເນີນການ", value: 82 },
    { name: "ໝົດສັນຍາ", value: 18 },
    { name: "ຢຸດຊົ່ວຄາວ", value: 12 },
    { name: "ລໍຖ້າ", value: 8 },
  ];
  const donutColors = [GREEN, "#94a3b8", AMBER, INDIGO];
  const totalProjects = donutData.reduce((s, d) => s + d.value, 0);
  const activeProjects = donutData[0].value;

  // KPIs
  const totalSaleUSD = EXPORT_VS_DOMESTIC.reduce(
    (s, r) => s + r.export + r.domestic,
    0,
  );
  const totalExportUSD = EXPORT_VS_DOMESTIC.reduce((s, r) => s + r.export, 0);
  const totalDomesticUSD = EXPORT_VS_DOMESTIC.reduce(
    (s, r) => s + r.domestic,
    0,
  );

  // Filter top10 by province/mineral (demo: just shows all unless specific filter)
  const top10 = useMemo(() => {
    return TOP10_PERFORMERS.filter(
      (p) =>
        (province === "ທັງໝົດ" || p.province === province) &&
        (mineral === "ທັງໝົດ" || p.mineral === mineral),
    );
  }, [province, mineral]);

  // Quota products visible (show 10 or expand)
  const [showAllQuota, setShowAllQuota] = useState(false);
  const visibleQuota = showAllQuota
    ? QUOTA_PRODUCTS
    : QUOTA_PRODUCTS.slice(0, 10);

  const SectionTitle = ({
    icon,
    title,
    sub,
  }: {
    icon: React.ReactNode;
    title: string;
    sub?: string;
  }) => (
    <div className="flex items-center gap-2 mb-4">
      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <h2 className="font-bold text-[15px] text-[#1e293b] dark:text-white leading-tight">
          {title}
        </h2>
        {sub && <p className="text-[11px] text-[#94a3b8] ">{sub}</p>}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 " data-testid="overview-advanced-report">
      {/* ═══════════════════════════════════════════════════════════
     SECTION A – CORE STATS & RANKINGS
   ═══════════════════════════════════════════════════════════ */}
      <div data-testid="section-stats-rankings">
        <SectionTitle
          icon={<GaugeIcon className="w-4 h-4 text-[#4f46e5]" />}
          title="ສະຖິຕິ ແລະ ພັນທະ (Core Stats & Rankings)"
          sub={`ປີງົບ ${fiscalYear} · ${province} · ${mineral}`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          {/* Mining Activity Donut */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-mining-activity"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ການເຄື່ອນໄຫວຂຸດຄົ້ນ
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Active vs Total Projects
            </p>
            <div className="relative">
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={72}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {donutData.map((_, i) => (
                      <Cell key={i} fill={donutColors[i]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => [`${v} ໂຄງ`, ""]}
                    contentStyle={{ fontSize: 11 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold text-[#1e293b] dark:text-white">
                  {activeProjects}
                </span>
                <span className="text-[10px] text-[#94a3b8] ">
                  / {formatNumber(totalProjects)} ໂຄງ
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-2">
              {donutData.map((d, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: donutColors[i] }}
                  />
                  <span className="text-[11px] text-[#475569] ">
                    {d.name}: <b>{d.value}</b>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-[#f1f5f9] flex justify-between text-[11px]">
              <span className="text-[#94a3b8] ">ອັດຕາດຳເນີນການ</span>
              <span className="font-bold text-[#16a34a]">
                {((activeProjects / totalProjects) * 100).toFixed(0)}%
              </span>
            </div>
          </Card>

          {/* KPI strip: Total Sale, Export, Domestic */}
          <div className="flex flex-col gap-3">
            <Card
              className="p-4 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] text-white"
              data-testid="kpi-total-sale"
            >
              <div className="flex items-center gap-2 mb-2">
                <BarChart3Icon className="w-4 h-4 opacity-80" />
                <span className="text-[11px] opacity-80 ">ຍອດຂາຍລວມທັງໝົດ</span>
              </div>
              <p className="text-2xl font-bold">{fmtM(totalSaleUSD)}</p>
              <div className="flex items-center gap-1 mt-1 text-[10px] opacity-70">
                <TrendingUpIcon className="w-3 h-3" />
                <span>+14.2% ທຽບກັບປີກ່ອນ</span>
              </div>
            </Card>
            <Card
              className="p-4 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
              data-testid="kpi-export-mini"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-[#94a3b8] ">ສົ່ງອອກ</span>
                <TruckIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
              </div>
              <p className="text-lg font-bold text-[#1e293b] dark:text-white">
                {fmtM(totalExportUSD)}
              </p>
              <div className="h-1.5 mt-2 bg-[#f1f5f9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#4f46e5] rounded-full"
                  style={{
                    width: `${Math.round((totalExportUSD / (totalExportUSD + totalDomesticUSD)) * 100)}%`,
                  }}
                />
              </div>
            </Card>
            <Card
              className="p-4 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
              data-testid="kpi-domestic-mini"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-[#94a3b8] ">ຂາຍພາຍໃນ</span>
                <ShoppingBagIcon className="w-3.5 h-3.5 text-[#16a34a]" />
              </div>
              <p className="text-lg font-bold text-[#1e293b] dark:text-white">
                {fmtM(totalDomesticUSD)}
              </p>
              <div className="h-1.5 mt-2 bg-[#f1f5f9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#16a34a] rounded-full"
                  style={{
                    width: `${Math.round((totalDomesticUSD / (totalExportUSD + totalDomesticUSD)) * 100)}%`,
                  }}
                />
              </div>
            </Card>
          </div>

          {/* Compliance rate + violation summary */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="card-compliance-summary"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ສະຫຼຸບການລະເມີດ
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Top Violation Issues
            </p>
            <div className="flex flex-col gap-2">
              {TOP_VIOLATIONS.map((v, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 border ${severityColor(v.severity)}`}
                  data-testid={`violation-${i}`}
                >
                  <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[11px] flex-1 truncate">{v.issue}</span>
                  <Badge
                    className={`text-[10px] border-0 ml-1 ${severityColor(v.severity)}`}
                  >
                    {formatNumber(v.count)} ລາຍ
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Top 10 Performers Table */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden"
            data-testid="table-top10-performers"
          >
            <div className="px-5 py-4 border-b border-[#f1f5f9] flex items-center gap-2">
              <MedalIcon className="w-4 h-4 text-[#f59e0b]" />
              <h3 className="font-bold text-[13px] text-[#1e293b] dark:text-white ">
                Top 10 ຜູ້ດຳເນີນການດີເດັ່ນ
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="bg-[#f8faff]">
                    <th className="px-3 py-2.5 text-[#94a3b8] font-semibold text-left">
                      #
                    </th>
                    <th className="px-3 py-2.5 text-[#94a3b8] font-semibold text-left ">
                      ບໍລິສັດ
                    </th>
                    <th className="px-3 py-2.5 text-[#94a3b8] font-semibold text-left ">
                      ແຮ່
                    </th>
                    <th className="px-3 py-2.5 text-[#94a3b8] font-semibold text-right ">
                      ພັນທະ
                    </th>
                    <th className="px-3 py-2.5 text-[#94a3b8] font-semibold text-right ">
                      ຊຳລະ
                    </th>
                    <th className="px-3 py-2.5 text-[#94a3b8] font-semibold text-right">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(top10.length > 0 ? top10 : TOP10_PERFORMERS).map((p, i) => (
                    <tr
                      key={i}
                      className={`border-t border-[#f1f5f9] hover:bg-[#f8faff] ${i % 2 === 1 ? "bg-[#fafbff]" : ""}`}
                      data-testid={`top10-row-${i}`}
                    >
                      <td className="px-3 py-2.5">
                        {p.rank <= 3 ? (
                          <span className="text-base">
                            {["🥇", "🥈", "🥉"][p.rank - 1]}
                          </span>
                        ) : (
                          <span className="text-[#94a3b8] ">{p.rank}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 max-w-[140px] truncate text-[#1e293b] dark:text-white">
                        {p.company}
                      </td>
                      <td className="px-3 py-2.5 text-[#475569]">
                        {p.mineral}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#1e293b] dark:text-white">
                        {fmtM(p.obligation)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-[#16a34a]">
                        {fmtM(p.paid)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Badge
                          className={`text-[10px] border-0 ${p.compliance === 100 ? "bg-[#dcfce7] text-[#16a34a]" : p.compliance >= 95 ? "bg-[#fef3c7] text-[#d97706]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                        >
                          {p.compliance}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Top Paid Penalties */}
          <Card
            className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden"
            data-testid="table-top-penalties"
          >
            <div className="px-5 py-4 border-b border-[#f1f5f9] flex items-center gap-2">
              <ShieldAlertIcon className="w-4 h-4 text-[#dc2626]" />
              <h3 className="font-bold text-[13px] text-[#1e293b] dark:text-white ">
                ບໍລິສັດທີ່ຖືກຄ່າປັບໃໝສູງສຸດ
              </h3>
            </div>
            <div className="p-5 flex flex-col gap-3">
              {TOP_PENALTIES.map((p, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3"
                  data-testid={`penalty-row-${i}`}
                >
                  <span className="w-5 text-[11px] text-[#94a3b8] text-right shrink-0 ">
                    {p.rank}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white truncate">
                      {p.company}
                    </p>
                    <p className="text-[10px] text-[#94a3b8] ">{p.issue}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[12px] font-bold text-[#dc2626] ">
                      {fmtM(p.penalty)}
                    </p>
                  </div>
                  <div className="w-20 h-5 bg-[#f1f5f9] rounded-full overflow-hidden shrink-0">
                    <div
                      className="h-full bg-[#dc2626] rounded-full"
                      style={{
                        width: `${Math.round((p.penalty / 4200000) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
     SECTION B – MINERAL & MARKET ANALYSIS
   ═══════════════════════════════════════════════════════════ */}
      <div data-testid="section-mineral-market">
        <SectionTitle
          icon={<PackageIcon className="w-4 h-4 text-[#d97706]" />}
          title="ການວິເຄາະແຮ່ທາດ ແລະ ການຕະຫຼາດ"
          sub="Mineral & Market Analysis"
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Mineral Share Pie */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-mineral-share"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ສັດສ່ວນປະເພດແຮ່ທາດ
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-2 ">
              Mineral Share by Value
            </p>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={MINERAL_SHARE}
                  cx="50%"
                  cy="50%"
                  outerRadius={72}
                  dataKey="value"
                  label={({ name, value }) => `${name} ${value}%`}
                  labelLine={false}
                >
                  {MINERAL_SHARE.map((_, i) => (
                    <Cell key={i} fill={MINERAL_COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => [`${v}%`, ""]}
                  contentStyle={{ fontSize: 11 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-1 mt-1">
              {MINERAL_SHARE.map((m, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: MINERAL_COLORS[i] }}
                  />
                  <span className="text-[10px] text-[#475569] truncate">
                    {m.name} {m.value}%
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Export Minerals list */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="list-top-export-minerals"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ແຮ່ທາດສົ່ງອອກສູງສຸດ
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Top Export Minerals (USD)
            </p>
            <div className="flex flex-col gap-3">
              {EXPORT_VS_DOMESTIC.map((r, i) => {
                const maxVal = EXPORT_VS_DOMESTIC[0].export;
                return (
                  <div
                    key={i}
                    className="flex flex-col gap-1"
                    data-testid={`mineral-export-row-${i}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#374151]">
                        {i + 1}. {r.mineral}
                      </span>
                      <span className="text-[11px] font-bold text-[#1e293b] dark:text-white">
                        {fmtM(r.export)}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.round((r.export / maxVal) * 100)}%`,
                          background: MINERAL_COLORS[i],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Export vs Domestic Bar */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-export-vs-domestic"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ສົ່ງອອກ vs ຂາຍພາຍໃນ
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Export vs Domestic Value (USD)
            </p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={EXPORT_VS_DOMESTIC}
                layout="vertical"
                margin={{ top: 0, right: 10, left: 4, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `$${(v / 1e6).toFixed(0)}M`}
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                />
                <YAxis
                  type="category"
                  dataKey="mineral"
                  width={68}
                  tick={{ fontSize: 9, fill: "#374151" }}
                />
                <Tooltip
                  formatter={(v: number) => [fmtM(v), ""]}
                  contentStyle={{ fontSize: 11 }}
                />
                <Bar
                  dataKey="export"
                  name="ສົ່ງອອກ"
                  fill={PURPLE}
                  radius={[0, 4, 4, 0]}
                />
                <Bar
                  dataKey="domestic"
                  name="ຂາຍໃນ"
                  fill={GREEN}
                  radius={[0, 4, 4, 0]}
                />
                <Legend wrapperStyle={{ fontSize: 10 }} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
     SECTION C – EXPORT & QUOTA TRACKING
   ═══════════════════════════════════════════════════════════ */}
      <div data-testid="section-export-quota">
        <SectionTitle
          icon={<GlobeIcon className="w-4 h-4 text-[#0d9488]" />}
          title="ການສົ່ງອອກ ແລະ ໂຄຕ້າ"
          sub="Export & Quota Tracking"
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          {/* Revenue Trend Line Chart */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-revenue-trend"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ແນວໂນ້ມ Export vs ລາຍຮັບ
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Export vs Revenue Trend (ລ້ານ USD)
            </p>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={REVENUE_TREND}
                margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                />
                <YAxis
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                  tickFormatter={(v) => `$${v}M`}
                />
                <Tooltip
                  formatter={(v: number) => [`$${v}M`, ""]}
                  contentStyle={{ fontSize: 11 }}
                />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Line
                  type="monotone"
                  dataKey="export"
                  name="ສົ່ງອອກ"
                  stroke={PURPLE}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: PURPLE }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="ລາຍຮັບ"
                  stroke={GREEN}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: GREEN }}
                  activeDot={{ r: 5 }}
                  strokeDasharray="5 3"
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          {/* Border Logistics */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-border-logistics"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              ສົ່ງອອກຕາມດ່ານ (ມູນຄ່າ + ປ ລ ທ)
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Border Logistics by Checkpoint
            </p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={BORDER_LOGISTICS}
                layout="vertical"
                margin={{ top: 0, right: 10, left: 4, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `$${(v / 1e6).toFixed(0)}M`}
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={88}
                  tick={{ fontSize: 9, fill: "#374151" }}
                />
                <Tooltip
                  formatter={(v: number) => [fmtM(v), ""]}
                  contentStyle={{ fontSize: 11 }}
                />
                <Bar
                  dataKey="exportUSD"
                  name="ມູນຄ່າ USD"
                  fill={TEAL}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* Quota Gap + Top 20 Quota Products */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Quota Gap visual (3 cols) */}
          <Card
            className="lg:col-span-2 p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-quota-gap"
          >
            <h3 className="font-semibold text-[13px] text-[#1e293b] dark:text-white mb-1 ">
              Quota Gap Analysis
            </h3>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              ໂຄຕ້າທີ່ອະນຸມັດ vs ຕົວຈິງ (Top 8)
            </p>
            <div className="flex flex-col gap-3">
              {QUOTA_PRODUCTS.slice(0, 8).map((q, i) => (
                <div
                  key={i}
                  className="flex flex-col gap-1"
                  data-testid={`quota-gap-row-${i}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[#374151] truncate max-w-[150px]">
                      {q.product}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${q.gap > 20 ? "text-[#dc2626]" : q.gap > 10 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                    >
                      {q.gap > 0 ? "-" : "+"}
                      {q.gap}%
                    </span>
                  </div>
                  <div className="relative h-4 bg-[#f1f5f9] rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#4f46e5]/20 rounded-full"
                      style={{ width: "100%" }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 rounded-full flex items-center justify-end pr-1"
                      style={{
                        width: `${Math.round((q.actualUSD / q.quotaUSD) * 100)}%`,
                        background:
                          q.gap > 20 ? RED : q.gap > 10 ? AMBER : GREEN,
                      }}
                    >
                      <span className="text-[8px] text-white font-bold whitespace-nowrap">
                        {Math.round((q.actualUSD / q.quotaUSD) * 100)}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top 20 Quota Products Table (3 cols) */}
          <Card
            className="lg:col-span-3 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden"
            data-testid="table-top20-quota"
          >
            <div className="px-5 py-4 border-b border-[#f1f5f9] flex items-center justify-between">
              <h3 className="font-bold text-[13px] text-[#1e293b] dark:text-white ">
                Top 20 ຜະລິດຕະພັນທີ່ຂໍໂຄຕ້າ
              </h3>
              <Button
                size="sm"
                variant="ghost"
                className="text-[11px] text-[#4f46e5] h-7 rounded-lg "
                onClick={() => setShowAllQuota(!showAllQuota)}
              >
                {showAllQuota ? "ສະແດງໜ້ອຍລົງ" : "ສະແດງທັງໝົດ"}
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="bg-[#f8faff]">
                    <th className="px-3 py-2.5 text-left text-[#94a3b8] font-semibold">
                      #
                    </th>
                    <th className="px-3 py-2.5 text-left text-[#94a3b8] font-semibold ">
                      ຜະລິດຕະພັນ
                    </th>
                    <th className="px-3 py-2.5 text-right text-[#94a3b8] font-semibold ">
                      ໂຄຕ້າ
                    </th>
                    <th className="px-3 py-2.5 text-right text-[#94a3b8] font-semibold ">
                      ຕົວຈິງ
                    </th>
                    <th className="px-3 py-2.5 text-right text-[#94a3b8] font-semibold">
                      Gap
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleQuota.map((q, i) => (
                    <tr
                      key={i}
                      className={`border-t border-[#f1f5f9] hover:bg-[#f8faff] ${i % 2 === 1 ? "bg-[#fafbff]" : ""}`}
                      data-testid={`quota-row-${i}`}
                    >
                      <td className="px-3 py-2 text-[#94a3b8]">{q.rank}</td>
                      <td className="px-3 py-2 max-w-[160px]">
                        <p className="text-[#1e293b] dark:text-white truncate">{q.product}</p>
                        <p className="text-[9px] text-[#94a3b8] truncate ">
                          {q.company}
                        </p>
                      </td>
                      <td className="px-3 py-2 text-right text-[#475569]">
                        {fmtM(q.quotaUSD)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {fmtM(q.actualUSD)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div
                          className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${q.gap > 20 ? "text-[#dc2626]" : q.gap > 10 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                        >
                          <ArrowDownRightIcon className="w-3 h-3" />
                          {q.gap}%
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
     SECTION D – TOP PLAYERS
   ═══════════════════════════════════════════════════════════ */}
      <div data-testid="section-top-players">
        <SectionTitle
          icon={<UsersIcon className="w-4 h-4 text-[#6366f1]" />}
          title="ຜູ້ຫຼິ້ນຫຼັກໃນລະບົບ"
          sub="Top Exporters, Importers & Domestic Sales"
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Top Exporters */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="list-top-exporters"
          >
            <div className="flex items-center gap-2 mb-4">
              <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
              <h3 className="font-bold text-[13px] text-[#1e293b] dark:text-white ">
                Top Exporters
              </h3>
            </div>
            <div className="flex flex-col gap-3">
              {TOP_EXPORTERS.map((e, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3"
                  data-testid={`exporter-${i}`}
                >
                  <span className="text-[11px] text-[#94a3b8] w-4 text-right shrink-0">
                    {e.rank}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white truncate">
                      {e.company}
                    </p>
                    <p className="text-[10px] text-[#94a3b8]">
                      {e.declarations} declarations
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[12px] font-bold text-[#4f46e5] ">
                      {fmtM(e.value)}
                    </p>
                    <div className="flex items-center gap-0.5 text-[9px] text-[#16a34a] justify-end">
                      <TrendingUpIcon className="w-2.5 h-2.5" />+
                      {(5 + i * 2).toFixed(1)}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Importers */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="list-top-importers"
          >
            <div className="flex items-center gap-2 mb-4">
              <ArrowUpRightIcon className="w-4 h-4 text-[#0d9488] rotate-180" />
              <h3 className="font-bold text-[13px] text-[#1e293b] dark:text-white ">
                Top Importers
              </h3>
            </div>
            <div className="flex flex-col gap-3">
              {TOP_IMPORTERS.map((e, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3"
                  data-testid={`importer-${i}`}
                >
                  <span className="text-[11px] text-[#94a3b8] w-4 text-right shrink-0">
                    {e.rank}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white truncate">
                      {e.company}
                    </p>
                    <p className="text-[10px] text-[#94a3b8]">
                      {e.declarations} declarations
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[12px] font-bold text-[#0d9488] ">
                      {fmtM(e.value)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Domestic by Product bar */}
          <Card
            className="p-5 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-domestic-by-product"
          >
            <div className="flex items-center gap-2 mb-2">
              <ShoppingBagIcon className="w-4 h-4 text-[#16a34a]" />
              <h3 className="font-bold text-[13px] text-[#1e293b] dark:text-white ">
                ຂາຍພາຍໃນຕາມຜະລິດຕະພັນ
              </h3>
            </div>
            <p className="text-[11px] text-[#94a3b8] mb-3 ">
              Top Domestic Sale by Product (USD)
            </p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={DOMESTIC_BY_PRODUCT}
                layout="vertical"
                margin={{ top: 0, right: 10, left: 4, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `$${(v / 1e6).toFixed(0)}M`}
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                />
                <YAxis
                  type="category"
                  dataKey="product"
                  width={64}
                  tick={{ fontSize: 9, fill: "#374151" }}
                />
                <Tooltip
                  formatter={(v: number) => [fmtM(v), ""]}
                  contentStyle={{ fontSize: 11 }}
                />
                <Bar dataKey="value" fill={GREEN} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
    </div>
  );
}
