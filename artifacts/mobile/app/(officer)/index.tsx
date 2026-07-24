import React, { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Image,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Dimensions,
  RefreshControl,
  DimensionValue,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RobotIcon } from "@/components/RobotIcon";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useNews } from "@/lib/news-context";
import { useNotifications } from "@/lib/notification-context";
import Colors from "@/constants/colors";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";
import LaoPDRMap, { MapCategory, PROVINCES, CONCESSION_DATA, getCount, COLOR_BANDS, LAO_PROVINCE_NAME_TO_ID, type ConcessionData } from "@/components/LaoPDRMap";
import { apiRequest } from "@/lib/query-client";
import { useDashboardStats, useRecentActivity } from "@/lib/use-dashboard-stats";
import { usePendingCounts } from "@/lib/use-pending-approvals";
import { useQueryClient } from "@tanstack/react-query";
import { TaxFeeOverviewChart } from "@/components/TaxFeeOverviewChart";
import { TaxesByCompanyChart } from "@/components/TaxesByCompanyChart";
import { RevenueOverviewSection } from "@/components/RevenueOverviewSection";
import { PeriodFilterButton } from "@/components/PeriodFilterButton";
import { PeriodFilterProvider } from "@/lib/period-filter-context";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const GOLD = "#D4A017";
const GOLD_LIGHT = "#F5C842";
const SCREEN_WIDTH = Dimensions.get("window").width;

type PeriodKey = "week" | "month" | "quarter" | "year";


interface RevCat {
  id: string; lo: string; en: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string; bg: string;
  amounts: Record<PeriodKey, string>;
  rawAmounts: Record<PeriodKey, number>;
  growth: string; companies: number;
}

const REVENUE_CATEGORIES: RevCat[] = [
  { id: "customs",   lo: "ພາສີ",               en: "Customs",       icon: "boat",          color: "#2563eb", bg: "#eff6ff",
    amounts: { week: "₭ 735M",  month: "₭ 3.18B", quarter: "₭ 9.55B",  year: "₭ 38.2B" },
    rawAmounts: { week: 735, month: 3180, quarter: 9550, year: 38200 }, growth: "+14.2%", companies: 284 },
  { id: "tax",       lo: "ອາກອນ",              en: "Tax",           icon: "receipt",       color: "#0f766e", bg: "#f0fdfa",
    amounts: { week: "₭ 550M",  month: "₭ 2.38B", quarter: "₭ 7.15B",  year: "₭ 28.6B" },
    rawAmounts: { week: 550, month: 2380, quarter: 7150, year: 28600 }, growth: "+11.8%", companies: 1240 },
  { id: "royalty",   lo: "ຄ່າຊັບພະຍາກອນ",       en: "Royalty",       icon: "diamond",       color: "#059669", bg: "#ecfdf5",
    amounts: { week: "₭ 304M",  month: "₭ 1.32B", quarter: "₭ 3.95B",  year: "₭ 15.8B" },
    rawAmounts: { week: 304, month: 1320, quarter: 3950, year: 15800 }, growth: "+22.5%", companies: 96 },
  { id: "fees",      lo: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ",en: "Fees & Services",icon: "document-text",color: "#d97706", bg: "#fffbeb",
    amounts: { week: "₭ 162M",  month: "₭ 700M",  quarter: "₭ 2.1B",   year: "₭ 8.4B" },
    rawAmounts: { week: 162, month: 700, quarter: 2100, year: 8400 },   growth: "+8.4%",  companies: 3180 },
  { id: "concession",lo: "ຄ່າສຳປະທານ",           en: "Concession",    icon: "contract",      color: "#0891b2", bg: "#ecfeff",
    amounts: { week: "₭ 94M",   month: "₭ 408M",  quarter: "₭ 1.23B",  year: "₭ 4.9B" },
    rawAmounts: { week: 94, month: 408, quarter: 1230, year: 4900 },    growth: "+31.6%", companies: 42 },
  { id: "fines",     lo: "ຄ່າປັບໄໝ & ອື່ນໆ",     en: "Fines & Others",icon: "warning",       color: "#dc2626", bg: "#fef2f2",
    amounts: { week: "₭ 50M",   month: "₭ 217M",  quarter: "₭ 650M",   year: "₭ 2.6B" },
    rawAmounts: { week: 50, month: 217, quarter: 650, year: 2600 },     growth: "+5.1%",  companies: 620 },
];

const REV_TOTAL_AMOUNTS: Record<PeriodKey, string> = {
  week: "₭ 1.895B", month: "₭ 8.205B", quarter: "₭ 24.63B", year: "₭ 98.5B",
};
const REV_TOTAL_GROWTH: Record<PeriodKey, string> = {
  week: "+12.8%", month: "+14.6%", quarter: "+18.2%", year: "+24.8%",
};

interface ChatMessage { role: "user" | "ai"; text: string; }

const AI_RESPONSES: Record<string, string> = {
  default: "ລາຍຮັບພາກລັດລວມ (ປີນີ້) ₭ 98.5B ເພີ່ມ +24.8%. ໝວດໃຫຍ່ສຸດ: ພາສີ (₭ 38.2B), ອາກອນ (₭ 28.6B). ເຕີບໂຕໄວສຸດ: ສຳປະທານ (+31.6%).",
  customs:  "ລາຍຮັບພາສີ ₭ 38.2B ເພີ່ມ +14.2%. ມີ 284 ບໍລິສັດ. ຄິດເປັນ 38.8% ຂອງລາຍຮັບທັງໝົດ.",
  tax:      "ລາຍຮັບອາກອນ ₭ 28.6B ເພີ່ມ +11.8%. ມີ 1,240 ລາຍ — ໃຫຍ່ສຸດໃນດ້ານຈຳນວນ.",
  royalty:  "ຄ່າຊັບພະຍາກອນ ₭ 15.8B ເຕີບໂຕ +22.5%. ສ່ວນໃຫຍ່ມາຈາກຂະແໜງຄ່ໍາ ແລະ ຝາຍໄຟຟ້າ.",
};

const DEPT_COLORS: Record<string, string> = {
  building_control: "#0035BD",
  water_authority: "#06b6d4",
  waste_management: "#10b981",
  road_dept: "#f59e0b",
  urban_planning: "#0891b2",
  finance: "#ef4444",
  transport: "#0ea5e9",
};

const DEPT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  building_control: "business",
  water_authority: "water",
  waste_management: "trash",
  road_dept: "car",
  urban_planning: "map",
  finance: "cash",
  transport: "bus",
};

const DEPT_MODULES: Record<string, string[]> = {
  building_control: ["constructionPermit"],
  water_authority: ["waterUtility"],
  waste_management: ["garbageManagement"],
  road_dept: ["roadInfra"],
  urban_planning: ["zoningCompliance"],
  finance: ["paymentFee"],
  transport: ["vehicleVerification"],
};

// Palette assigned by rank when EXPORT_PRODUCTS is filled from /api/customs/by-mineral.
const EXPORT_PRODUCT_PALETTE = [
  "#1a56db", "#0f766e", "#047857", "#065f46", "#92400e", "#b45309",
  "#0f766e", "#d97706", "#c05621", "#6b7280", "#10b981", "#f59e0b",
  "#dc2626", "#0891b2", "#84cc16", "#0891b2",
];

type ExportProduct = { lo: string; usd: number; pct: number; color: string };

function ExportPieChart({ size, products }: { size: number; products: ExportProduct[] }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 8;
  let startAngle = -Math.PI / 2;

  const slices = products.map((p) => {
    const angle = (p.pct / 100) * 2 * Math.PI;
    const endAngle = startAngle + angle;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    const midAngle = startAngle + angle / 2;
    const labelR = r * 0.68;
    const lx = cx + labelR * Math.cos(midAngle);
    const ly = cy + labelR * Math.sin(midAngle);
    const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    const slice = { d, color: p.color, pct: p.pct, lx, ly, midAngle };
    startAngle = endAngle;
    return slice;
  });

  return (
    <Svg width={size} height={size}>
      {slices.map((s, i) => (
        <Path key={i} d={s.d} fill={s.color} stroke="#fff" strokeWidth={1} />
      ))}
      {slices.map((s, i) =>
        s.pct >= 2 ? (
          <SvgText key={i} x={s.lx} y={s.ly} fontSize={s.pct >= 10 ? 13 : 10} fill="#fff" fontWeight="700" textAnchor="middle" alignmentBaseline="middle">
            {s.pct.toFixed(1)}%
          </SvgText>
        ) : null
      )}
    </Svg>
  );
}

const WORKFLOW_STEPS = [
  {
    step: 1,
    lao: "ຮັບ ແລະ ກວດກາເອກະສານ",
    en: "Document Reception & Verification",
    role: "doc_receiver",
    icon: "document-text" as const,
    color: "#3b82f6",
  },
  {
    step: 2,
    lao: "ຫົວໜ້າຂະແໜງ ອະນຸມັດ/ມອບໝາຍ",
    en: "Dept. Head Approval / Assignment",
    role: "dept_head",
    icon: "person" as const,
    color: "#0891b2",
  },
  {
    step: 3,
    lao: "ວິຊາການ ຄົ້ນຄວ້າ ແລະ ມີຄຳເຫັນ",
    en: "Technical Review & Assessment",
    role: "technician",
    icon: "construct" as const,
    color: "#f59e0b",
  },
  {
    step: 4,
    lao: "ຮອງຫົວໜ້າຂະແໜງ ອະນຸມັດ",
    en: "Deputy Head Approval",
    role: "deputy_dept_head",
    icon: "shield-checkmark" as const,
    color: "#10b981",
  },
  {
    step: 5,
    lao: "ຫົວໜ້າຂະແໜງ ອະນຸມັດ (ຂັ້ນສຸດທ້າຍ)",
    en: "Dept. Head Final Approval",
    role: "dept_head",
    icon: "checkmark-circle" as const,
    color: "#06b6d4",
  },
  {
    step: 6,
    lao: "ຫົວໜ້າພະແນກ ອອກໃບອະນຸຍາດ",
    en: "Director Issues Permit",
    role: "director",
    icon: "ribbon" as const,
    color: PRIMARY,
  },
];

const DISTRICTS = [
  { lo: "ໄຊທານີ", en: "Xaythany", total: 12, approved: 5, inProgress: 7 },
  { lo: "ໄຊເສດຖາ", en: "Xaysetha", total: 10, approved: 4, inProgress: 6 },
  { lo: "ຈັນທະບູລີ", en: "Chanthabuly", total: 8, approved: 5, inProgress: 3 },
  { lo: "ສີໂຄດຕະບອງ", en: "Sikhottabong", total: 11, approved: 6, inProgress: 5 },
  { lo: "ສີສັດຕະນາກ", en: "Sisattanak", total: 9, approved: 3, inProgress: 6 },
  { lo: "ຫາດຊາຍຟອງ", en: "Hadxaifong", total: 14, approved: 8, inProgress: 6 },
  { lo: "ນາຊາຍທອງ", en: "Naxauthong", total: 7, approved: 3, inProgress: 4 },
  { lo: "ປາກງຶ່ມ", en: "Pak Ngum", total: 6, approved: 2, inProgress: 4 },
  { lo: "ສັງທອງ", en: "Sangthong", total: 9, approved: 4, inProgress: 5 },
];


const PERIOD_OPTIONS_LO = ["ທ.ວ 2025", "ມ.ກ 2026", "ກ.ພ 2026", "ມ.ນ 2026"];
const PERIOD_OPTIONS_EN = ["Dec 2025", "Jan 2026", "Feb 2026", "Mar 2026"];

interface SalesSummaryItem {
  loLabel: string;
  enLabel: string;
  kipAmount: string;
  usdAmount: string;
  changePercent: number;
  bgColor: string;
  accentColor: string;
}

interface SalesSummaryPeriod {
  today: SalesSummaryItem[];
  ytd: SalesSummaryItem[];
}

const SALES_SUMMARY_DATA: SalesSummaryPeriod = {
  today: [
    {
      loLabel: "ຍອດລາຍລວມ",
      enLabel: "Total Revenue",
      kipAmount: "373.55 ຕີ້",
      usdAmount: "≈ $20.3M",
      changePercent: 8.4,
      bgColor: "#ecfeff",
      accentColor: "#0f766e",
    },
    {
      loLabel: "ການສໍ່ວອກ",
      enLabel: "Tax Collection",
      kipAmount: "298.84 ຕີ້",
      usdAmount: "≈ $16.2M",
      changePercent: 6.1,
      bgColor: "#dbeafe",
      accentColor: "#2563eb",
    },
    {
      loLabel: "ລາຍພາຍໃນ",
      enLabel: "Domestic Revenue",
      kipAmount: "74.71 ຕີ້",
      usdAmount: "≈ $4.1M",
      changePercent: -2.3,
      bgColor: "#fef9c3",
      accentColor: "#d97706",
    },
  ],
  ytd: [
    {
      loLabel: "ຍອດລາຍລວມ",
      enLabel: "Total Revenue",
      kipAmount: "4,245.6 ຕີ້",
      usdAmount: "≈ $230.8M",
      changePercent: 14.6,
      bgColor: "#ecfeff",
      accentColor: "#0f766e",
    },
    {
      loLabel: "ການສໍ່ວອກ",
      enLabel: "Tax Collection",
      kipAmount: "3,396.5 ຕີ້",
      usdAmount: "≈ $184.6M",
      changePercent: 11.8,
      bgColor: "#dbeafe",
      accentColor: "#2563eb",
    },
    {
      loLabel: "ລາຍພາຍໃນ",
      enLabel: "Domestic Revenue",
      kipAmount: "849.1 ຕີ້",
      usdAmount: "≈ $46.2M",
      changePercent: 3.7,
      bgColor: "#fef9c3",
      accentColor: "#d97706",
    },
  ],
};

type ProductFilter = "all" | "mining" | "energy" | "agriculture";

const CONCESSION_FEE_STATS = [
  {
    labelLo: "ຄ່າທໍາປະທານ",
    labelEn: "Concession Fee",
    amountLo: "4,820 ພັນຕຶ້ກິບ",
    amountEn: "4,820 Thousand LAK",
    usdLo: "≈ USD 228,000",
    usdEn: "≈ USD 228,000",
    bg: "#0f766e",
    iconBg: "rgba(15,118,110,0.2)",
  },
  {
    labelLo: "ຄ່າອຸ້ນພະຍາກອນ",
    labelEn: "Resource Royalty",
    amountLo: "3,150 ຕຶ້ກິບ",
    amountEn: "3,150 LAK",
    usdLo: "≈ USD 149,500",
    usdEn: "≈ USD 149,500",
    bg: "#059669",
    iconBg: "rgba(5,150,105,0.2)",
  },
  {
    labelLo: "ອາກອນ",
    labelEn: "Tax",
    amountLo: "2,640 ພັນຕຶ້ກິບ",
    amountEn: "2,640 Thousand LAK",
    usdLo: "≈ USD 125,200",
    usdEn: "≈ USD 125,200",
    bg: "#64748b",
    iconBg: "rgba(100,116,139,0.2)",
  },
];

interface ConcessionPayer {
  rank: number;
  nameLo: string;
  nameEn: string;
  amount: number;
  product: ProductFilter;
}

const PRODUCT_FILTERS: { id: ProductFilter; lo: string; en: string }[] = [
  { id: "all",         lo: "ທຸກປະເພດ",   en: "All Products"  },
  { id: "mining",      lo: "ບໍ່ແຮ່",      en: "Mining"        },
  { id: "energy",      lo: "ພະລັງງານ",   en: "Energy"        },
  { id: "agriculture", lo: "ກະສິກໍາ",    en: "Agriculture"   },
];
interface MineralQuotaItem {
  id: number;
  nameLo: string;
  nameEn: string;
  approvedQuota: string;
  used: string;
  remaining: string;
  percentRemaining: number;
}

const TOP_EXPORT_CATEGORIES = [
  { lo: "ໄຟຟ້າ ແລະ ພະລັງງານ", usd: 135_600_000 },
  { lo: "ຄໍາ ແລະ ແຮ່ທາດ", usd: 112_300_000 },
  { lo: "ຢາງພາລາ ດິບ", usd: 89_700_000 },
  { lo: "ໄມ້ ແລະ ຜະລິດຕະພັນໄມ້", usd: 74_400_000 },
  { lo: "ກາເຟ ແລະ ຊາ", usd: 58_200_000 },
  { lo: "ຂ້າວ ແລະ ທັນຍາຫານ", usd: 43_800_000 },
  { lo: "ສິ່ງທໍ ແລະ ເຄື່ອງນຸ່ງ", usd: 31_500_000 },
  { lo: "ຜະລິດຕະພັນກະສິກຳ", usd: 22_700_000 },
  { lo: "ກາກຕ່າງໆ ແລະ ສັດ", usd: 14_200_000 },
  { lo: "ວັດຖຸດິບ ກໍ່ສ້າງ", usd: 7_900_000 },
  { lo: "ອື່ນໆ", usd: 481_000 },
];
function formatKip(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B ₭`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(0)}M ₭`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K ₭`;
  return `${n} ₭`;
}

function formatWithComma(n: number) {
  return n.toLocaleString("en-US");
}

interface ViolationItem { lo: string; en: string; cases: number; }
interface PenaltyItem { lo: string; en: string; amount: number; }

const TOP_VIOLATIONS: ViolationItem[] = [
  { lo: "ກໍ່ສ້າງໂດຍບໍ່ມີໃບອະນຸຍາດ", en: "Construction without permit", cases: 312 },
  { lo: "ລະເມີດຂອບເຂດທີ່ດິນ", en: "Land boundary violation", cases: 278 },
  { lo: "ກໍ່ສ້າງຜິດແຜນ", en: "Deviate from approved plan", cases: 241 },
  { lo: "ທີ່ດິນຜິດການໃຊ້", en: "Land use violation", cases: 204 },
  { lo: "ບໍ່ຍື່ນລາຍງານການກໍ່ສ້າງ", en: "Failure to file construction report", cases: 186 },
  { lo: "ລະເມີດລະດັບຄວາມສູງ", en: "Height limit violation", cases: 163 },
  { lo: "ບໍ່ຕິດຕັ້ງລັ້ວກໍ່ສ້າງ", en: "No construction fence", cases: 148 },
  { lo: "ຄ່ານ້ຳເສຍຜິດກົດ", en: "Wastewater discharge violation", cases: 127 },
  { lo: "ຂຸດດິນໂດຍບໍ່ໄດ້ຮັບອະນຸຍາດ", en: "Unauthorized excavation", cases: 109 },
  { lo: "ສ້າງທາງສາທາລະນະກີດຂວາງ", en: "Obstruction of public road", cases: 94 },
];

function formatUSD(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
}
export default function OfficerDashboard() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { user } = useAuth();
  const isMinister = user?.role === "minister";
  const { t, language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { getNewsByDepartment } = useNews();
  const [revenueTab, setRevenueTab] = useState<"chart" | "breakdown">("chart");
  const [mapCategory, setMapCategory] = useState<MapCategory>("all");
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);
  const [districtPeriod, setDistrictPeriod] = useState(PERIOD_OPTIONS_LO.length - 1);
  const [activePeriod] = useState<PeriodKey>("year");

  // Real revenue from /api/dashboard-v2/summary via useDashboardStats. Maps
  // canonical revenue keys to the screen's category IDs so the existing KPI
  // grid renders live LAK totals without changing the visual config.
  const dashboardStats = useDashboardStats();
  const pendingCounts = usePendingCounts();
  const { data: recentActivityRows } = useRecentActivity(6);
  const qc = useQueryClient();
  const realTotalsByCatId = useMemo(() => {
    const r = dashboardStats.revenue;
    return {
      customs: { total: r.customs, count: 0 },
      tax: { total: r.taxes, count: 0 },
      royalty: { total: r.resources, count: 0 },
      fees: { total: r.fees, count: 0 },
      concession: { total: r.concessions, count: 0 },
      fines: { total: r.fines, count: 0 },
    } as Record<string, { total: number; count: number }>;
  }, [dashboardStats.revenue]);
  const formatLakFromAmount = useCallback((n: number): string => {
    if (!n || !Number.isFinite(n)) return "₭ 0";
    if (n >= 1e12) return `₭ ${(n / 1e12).toFixed(1)}T`;
    if (n >= 1e9) return `₭ ${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e6) return `₭ ${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `₭ ${(n / 1e3).toFixed(0)}K`;
    return `₭ ${n.toFixed(0)}`;
  }, []);

  // /api/financial-dashboard/mineral-distribution feeds the export-products
  // donut. Each row = a mineral type with `value` (LAK fee) and `amount`
  // (gross). We use `value` for the donut share because fee size correlates
  // with export volume in practice.
  const { data: mineralDistribution } = useQuery<{ name: string; value: number; amount: number; rate: string }[]>({
    queryKey: ["/api/financial-dashboard/mineral-distribution"],
  });
  const EXPORT_PRODUCTS: ExportProduct[] = useMemo(() => {
    const rows = mineralDistribution ?? [];
    if (rows.length === 0) return [];
    const total = rows.reduce((s, r) => s + (r.value || 0), 0) || 1;
    return rows.slice(0, 8).map((p, i) => ({
      lo: (p.name || "Other").split("\n")[0].slice(0, 40),
      usd: p.value,
      pct: (p.value / total) * 100,
      color: EXPORT_PRODUCT_PALETTE[i % EXPORT_PRODUCT_PALETTE.length],
    }));
  }, [mineralDistribution]);
  const EXPORT_TOTAL_USD = useMemo(() => {
    const rows = mineralDistribution ?? [];
    return rows.reduce((s, r) => s + (r.value || 0), 0);
  }, [mineralDistribution]);

  // /api/financial-dashboard/province-breakdown feeds the LaoPDR map.
  // The endpoint returns USD-denominated concession totals per province;
  // we route the row count (number of concessions per province) into the
  // map's `active` slot, leaving pending/expired/suspended at 0 until
  // a per-status province endpoint ships.
  const { data: provinceBreakdown } = useQuery<{ province: string; total: number; count: number }[]>({
    queryKey: ["/api/financial-dashboard/province-breakdown"],
  });
  const realConcessionData: ConcessionData | undefined = useMemo(() => {
    const rows = provinceBreakdown ?? [];
    if (rows.length === 0) return undefined;
    const out: ConcessionData = {};
    for (const row of rows) {
      const id = LAO_PROVINCE_NAME_TO_ID[row.province];
      if (!id) continue;
      const existing = out[id] || { active: 0, pending: 0, expired: 0, suspended: 0 };
      out[id] = { ...existing, active: existing.active + (row.count || 0) };
    }
    return out;
  }, [provinceBreakdown]);

  // ===== LIVE: Top Exporters (GET /api/executive-dashboard) =====
  // The endpoint returns a flat object; topExporters[] carries nameLao +
  // exportLak (LAK-denominated). metrics.usdRate lets us label the bars in
  // USD to match the card's "Value in USD" subtitle without faking units.
  const { data: execDashboard } = useQuery<any>({
    queryKey: ["/api/executive-dashboard"],
  });
  const topExporters = useMemo<{ lo: string; usd: number }[]>(() => {
    const rows = execDashboard?.topExporters;
    if (!Array.isArray(rows) || rows.length === 0) return [];
    const usdRate = Number(execDashboard?.metrics?.usdRate) || 20900;
    return rows.map((r: any) => ({
      lo: r.nameLao || r.tin || "—",
      usd: (Number(r.exportLak) || 0) / usdRate,
    }));
  }, [execDashboard]);

  // ===== LIVE: Mineral Quota (GET /api/quota-plans) =====
  // Aggregate approved plans by mineralType: approved = Σ plan_amount,
  // used = Σ quantity_consumed, remaining = Σ quantity_remaining. unit is
  // taken from the first plan of each mineral (plans of one mineral share it).
  const { data: quotaPlansResp } = useQuery<any>({
    queryKey: ["/api/quota-plans", "?pageSize=1000"],
  });
  const mineralQuota = useMemo<MineralQuotaItem[]>(() => {
    const rows = Array.isArray(quotaPlansResp)
      ? quotaPlansResp
      : (quotaPlansResp?.data ?? []);
    if (!Array.isArray(rows) || rows.length === 0) return [];
    const agg = new Map<string, { plan: number; used: number; remain: number; unit: string }>();
    for (const r of rows) {
      const name = (r.mineralType || "").trim();
      if (!name) continue;
      const e = agg.get(name) ?? { plan: 0, used: 0, remain: 0, unit: r.unit || "" };
      e.plan += Number(r.planAmount) || 0;
      e.used += Number(r.quantityConsumed) || 0;
      e.remain += Number(r.quantityRemaining) || 0;
      if (!e.unit && r.unit) e.unit = r.unit;
      agg.set(name, e);
    }
    const fmtQty = (n: number, unit: string) =>
      `${Math.round(n).toLocaleString("en-US")}${unit ? " " + unit : ""}`;
    return Array.from(agg.entries())
      .sort((a, b) => b[1].plan - a[1].plan)
      .map(([name, v], i) => {
        const pctRemaining = v.plan > 0 ? (v.remain / v.plan) * 100 : 0;
        return {
          id: i + 1,
          nameLo: name,
          nameEn: name,
          approvedQuota: fmtQty(v.plan, v.unit),
          used: fmtQty(v.used, v.unit),
          remaining: fmtQty(v.remain, v.unit),
          percentRemaining: Math.max(0, Math.min(100, pctRemaining)),
        };
      });
  }, [quotaPlansResp]);

  // ===== LIVE: Top Concession Fee Payers (GET /api/gov-revenue/concession-fees) =====
  // Rows are individual payments; aggregate by tin → Σ amount, rank desc,
  // top 11. The endpoint has no product taxonomy (mining/energy/agriculture),
  // so we classify best-effort from the company `minerals` free-text and leave
  // unclassified rows under "all" only.
  const { data: concessionFeesResp } = useQuery<any>({
    queryKey: ["/api/gov-revenue/concession-fees", "?limit=5000"],
  });
  const concessionPayers = useMemo<ConcessionPayer[]>(() => {
    const rows = Array.isArray(concessionFeesResp)
      ? concessionFeesResp
      : (concessionFeesResp?.data ?? []);
    if (!Array.isArray(rows) || rows.length === 0) return [];
    const classify = (minerals: string | null | undefined): ProductFilter => {
      const m = (minerals || "").toLowerCase();
      if (/ໄຟຟ້າ|ພະລັງ|power|hydro|energy|electric/.test(m)) return "energy";
      if (/ກະສິກ|ຢາງ|ສວນ|ນ້ຳຕານ|rubber|agri|sugar|plantation|farm/.test(m)) return "agriculture";
      if (m) return "mining";
      return "mining";
    };
    const byTin = new Map<string, { name: string; amount: number; product: ProductFilter }>();
    for (const r of rows) {
      const key = r.tin || r.companyName || "—";
      const e = byTin.get(key) ?? {
        name: r.companyName || r.tin || "—",
        amount: 0,
        product: classify(r.minerals),
      };
      e.amount += Number(r.amount) || 0;
      byTin.set(key, e);
    }
    return Array.from(byTin.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 11)
      .map((p, i) => ({
        rank: i + 1,
        nameLo: p.name,
        nameEn: p.name,
        amount: Math.round(p.amount),
        product: p.product,
      }));
  }, [concessionFeesResp]);

  // ===== LIVE: Top Penalty Paid (GET /api/gov-revenue/fines) =====
  // Aggregate fines by company → Σ amount, top 10. companyName + amount are
  // real columns on each fines row.
  const { data: finesResp } = useQuery<any>({
    queryKey: ["/api/gov-revenue/fines", "?limit=5000"],
  });
  const topPenaltyPaid = useMemo<PenaltyItem[]>(() => {
    const rows = Array.isArray(finesResp) ? finesResp : (finesResp?.data ?? []);
    if (!Array.isArray(rows) || rows.length === 0) return [];
    const byTin = new Map<string, { name: string; amount: number }>();
    for (const r of rows) {
      const key = r.tin || r.companyName || "—";
      const e = byTin.get(key) ?? { name: r.companyName || r.tin || "—", amount: 0 };
      e.amount += Number(r.amount) || 0;
      byTin.set(key, e);
    }
    return Array.from(byTin.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map((p) => ({ lo: p.name, en: p.name, amount: Math.round(p.amount) }));
  }, [finesResp]);
  const [showAI, setShowAI] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [productFilter, setProductFilter] = useState<ProductFilter>("all");
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  // ===== BCEL EXCHANGE RATE =====
  interface BCELRate { buy: number; sell: number; updatedAt: string; loading: boolean }
  const [bcelRate, setBcelRate] = useState<BCELRate>({ buy: 22185, sell: 22071, updatedAt: "", loading: true });
  const bcelFetched = useRef(false);

  const fetchBCEL = useCallback(async () => {
    setBcelRate(r => ({ ...r, loading: true }));
    try {
      const res = await apiRequest("GET", "/api/bcel/exchange-rate");
      const data = await res.json();
      // API returns { buy, sell, fetchedAt } (ISO). Older field name was
      // `updatedAt` which never existed on this endpoint → time showed blank.
      setBcelRate({ buy: data.buy, sell: data.sell, updatedAt: data.fetchedAt ?? data.updatedAt ?? "", loading: false });
    } catch {
      setBcelRate(r => ({ ...r, loading: false }));
    }
  }, []);

  useEffect(() => {
    if (!bcelFetched.current) {
      bcelFetched.current = true;
      fetchBCEL();
    }
  }, [fetchBCEL]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "ai", text: language === "lo"
      ? "ສະບາຍດີ! ຂ້ອຍແມ່ນ AI Assistant. ຖາມຂໍ້ມູນລາຍຮັບໃດກໍໄດ້."
      : "Hello! I'm AI Assistant. Ask me anything about revenue data." },
  ]);

  const { unreadCount } = useNotifications();
  const dept = user?.department || "building_control";
  const deptColor = DEPT_COLORS[dept] || PRIMARY;
  const serviceType = (user as any)?.serviceType || "";

  const getDeptName = (d: string) => {
    const map: Record<string, string> = {
      building_control: t.officer.buildingControl,
      water_authority: t.officer.waterAuthority,
      waste_management: t.officer.wasteManagement,
      road_dept: t.officer.roadDept,
      urban_planning: t.officer.urbanPlanning,
      finance: t.officer.finance,
      transport: t.officer.transport,
    };
    return map[d] || d;
  };

  const getModuleName = (m: string) => {
    const map: Record<string, string> = {
      constructionPermit: t.officer.constructionPermit,
      waterUtility: t.officer.waterUtility,
      garbageManagement: t.officer.garbageManagement,
      roadInfra: t.officer.roadInfra,
      zoningCompliance: t.officer.zoningCompliance,
      paymentFee: t.officer.paymentFee,
      vehicleVerification: t.officer.vehicleVerification,
    };
    return map[m] || m;
  };

  // Stats KPI cards — driven by usePendingCounts + useDashboardStats.
  // "Approved Today" intentionally omitted (no endpoint surfaces it without
  // server-side filtering); replaced by "Companies" instead.
  const stats = useMemo(() => {
    const pendingTotal = pendingCounts.total;
    const formatLak = (n: number) => {
      if (!n) return "0 ₭";
      if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T ₭`;
      if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B ₭`;
      if (n >= 1e6) return `${(n / 1e6).toFixed(0)}M ₭`;
      return `${n.toLocaleString()} ₭`;
    };
    const totalRevenue =
      dashboardStats.revenue.taxes +
      dashboardStats.revenue.resources +
      dashboardStats.revenue.fees +
      dashboardStats.revenue.concessions +
      dashboardStats.revenue.fines +
      dashboardStats.revenue.customs;
    return [
      { icon: "document-text" as const, label: language === "lo" ? "ໃບອະນຸຍາດທັງໝົດ" : "Total Permits", value: dashboardStats.counts.permits_total.toLocaleString(), color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
      { icon: "time" as const, label: language === "lo" ? "ລໍຖ້າດຳເນີນການ" : "Pending", value: pendingTotal.toLocaleString(), color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
      { icon: "business" as const, label: language === "lo" ? "ບໍລິສັດທັງໝົດ" : "Companies", value: dashboardStats.counts.companies.toLocaleString(), color: "#10b981", bg: "rgba(16,185,129,0.12)" },
      { icon: "cash" as const, label: language === "lo" ? "ລາຍຮັບລວມ" : "Total Revenue", value: formatLak(totalRevenue), color: GOLD, bg: "rgba(212,160,23,0.12)" },
    ];
  }, [language, dashboardStats, pendingCounts.total]);

  // Recent activity — comes from /api/audit-logs.
  // We map audit `action` codes to icons + Lao/En labels.
  const recentActivities = useMemo(() => {
    const rows = recentActivityRows ?? [];
    if (rows.length === 0) {
      return [
        { icon: "information-circle" as const, text: language === "lo" ? "ບໍ່ມີກິດຈະກຳລ່າສຸດ" : "No recent activity", time: "—", color: PRIMARY },
      ];
    }
    // Human-readable action labels — DB stores raw codes like "submit_permit",
    // "CREATE" etc. We translate to Lao/En and drop empty module/record bits.
    const ACTION_MAP: Record<string, { lo: string; en: string }> = {
      APPROVE:        { lo: "ອະນຸມັດ",          en: "Approved" },
      REJECT:         { lo: "ປະຕິເສດ",          en: "Rejected" },
      CREATE:         { lo: "ສ້າງລາຍການໃໝ່",   en: "Created" },
      UPDATE:         { lo: "ແກ້ໄຂ",            en: "Updated" },
      DELETE:         { lo: "ລຶບ",              en: "Deleted" },
      submit_permit:  { lo: "ຍື່ນຄຳຂໍໃບອະນຸຍາດ", en: "Permit submitted" },
      issue_permit:   { lo: "ອອກໃບອະນຸຍາດ",    en: "Permit issued" },
      LOGIN:          { lo: "ເຂົ້າສູ່ລະບົບ",      en: "Logged in" },
      LOGOUT:         { lo: "ອອກຈາກລະບົບ",     en: "Logged out" },
      customs_decl:   { lo: "ແຈ້ງພາສີ",         en: "Customs declared" },
    };
    return rows.map((r) => {
      const a = (r.action || "").toUpperCase();
      let icon: "checkmark-circle" | "document-text" | "close-circle" | "create" | "trash" = "create";
      let color = "#3b82f6";
      if (a === "APPROVE" || a.includes("issue_permit")) { icon = "checkmark-circle"; color = "#10b981"; }
      else if (a === "REJECT") { icon = "close-circle"; color = "#ef4444"; }
      else if (a === "CREATE" || a.includes("submit")) { icon = "document-text"; color = "#3b82f6"; }
      else if (a === "DELETE") { icon = "trash"; color = "#ef4444"; }
      const rawAction = String(r.action || "");
      const label = ACTION_MAP[rawAction] ?? ACTION_MAP[a] ?? { lo: rawAction, en: rawAction };
      const recordPart = r.record_id ? ` · #${r.record_id}` : "";
      const userPart = r.user_name ? ` · ${r.user_name}` : "";
      const title = `${language === "lo" ? label.lo : label.en}${recordPart}${userPart}`;
      const ago = (() => {
        // The /api/audit-logs endpoint emits `createdAt` (camelCase) + a
        // `timestamp` alias — NOT `created_at`. Reading the wrong key left the
        // time as "—" for every row. Fall back across all three key spellings.
        const rawTs = (r as any).createdAt ?? (r as any).timestamp ?? (r as any).created_at;
        if (!rawTs) return "—";
        const d = new Date(rawTs);
        if (Number.isNaN(d.getTime())) return "—";
        const sec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
        if (sec < 60) return language === "lo" ? `${sec}ວິ` : `${sec}s`;
        if (sec < 3600) return language === "lo" ? `${Math.floor(sec / 60)}ນທ` : `${Math.floor(sec / 60)}m`;
        if (sec < 86400) return language === "lo" ? `${Math.floor(sec / 3600)}ຊມ` : `${Math.floor(sec / 3600)}h`;
        return language === "lo" ? `${Math.floor(sec / 86400)}ມຄ` : `${Math.floor(sec / 86400)}d`;
      })();
      return { icon, text: title || (r.user_name ?? "—"), time: ago, color };
    });
  }, [recentActivityRows, language]);

  // Live 6-month revenue trend from /api/financial-dashboard/monthly. Falls
  // back to the seed array when the DB has no rows.
  const { data: monthlyRows } = useQuery<{ month: string; monthNum: number; concession: number; central: number; count: number }[]>({
    queryKey: ["/api/financial-dashboard/monthly"],
  });
  const MONTHLY_REVENUE = useMemo(() => {
    const rows = monthlyRows ?? [];
    if (rows.length === 0) return [];
    return rows.slice(-6).map((m) => ({
      month: m.month,
      en: m.month,
      requests: Number(m.count ?? 0),
      revenue: Math.round((m.concession + m.central) / 1e6),
    }));
  }, [monthlyRows]);

  // Revenue breakdown — derived from useDashboardStats().revenue (live totals
  // from /api/dashboard-v2/summary). When any value is 0, fall back to seed.
  const REVENUE_BREAKDOWN = useMemo(() => {
    const r = dashboardStats.revenue;
    const total = r.taxes + r.concessions + r.resources + r.fees;
    if (total === 0) return [];
    const pct = (n: number) => Math.round((n / total) * 100);
    return [
      { lao: "ອາກອນ", en: "Tax", amount: r.taxes, percent: pct(r.taxes), color: PRIMARY },
      { lao: "ຄ່າສຳປະທານ", en: "Concession Fee", amount: r.concessions, percent: pct(r.concessions), color: "#0891b2" },
      { lao: "ຄ່າຊັບພະຍາກອນ", en: "Resource Fee", amount: r.resources, percent: pct(r.resources), color: "#10b981" },
      { lao: "ຄ່າທຳນຽມ", en: "Service Fee", amount: r.fees, percent: pct(r.fees), color: GOLD },
    ];
  }, [dashboardStats.revenue]);

  const maxRevenue = MONTHLY_REVENUE.length > 0 ? Math.max(...MONTHLY_REVENUE.map((d) => d.revenue), 1) : 1;

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["/api/dashboard-v2/summary"] }),
      qc.invalidateQueries({ queryKey: ["/api/financial-dashboard/summary"] }),
      qc.invalidateQueries({ queryKey: ["/api/permits"] }),
      qc.invalidateQueries({ queryKey: ["/api/calculations"] }),
      qc.invalidateQueries({ queryKey: ["/api/quota-plans"] }),
      qc.invalidateQueries({ queryKey: ["/api/movement-requests"] }),
      qc.invalidateQueries({ queryKey: ["/api/audit-logs"] }),
      qc.invalidateQueries({ queryKey: ["/api/executive-dashboard"] }),
      qc.invalidateQueries({ queryKey: ["/api/gov-revenue/concession-fees"] }),
      qc.invalidateQueries({ queryKey: ["/api/gov-revenue/fines"] }),
    ]);
    setRefreshing(false);
  }, [qc]);

  const handleSendAI = () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    const newMessages: ChatMessage[] = [...messages, { role: "user", text: userMsg }];
    setMessages(newMessages);
    setTimeout(() => {
      const lower = userMsg.toLowerCase();
      let reply = AI_RESPONSES.default;
      if (lower.includes("ພາສີ") || lower.includes("customs")) reply = AI_RESPONSES.customs;
      else if (lower.includes("ອາກອນ") || lower.includes("tax")) reply = AI_RESPONSES.tax;
      else if (lower.includes("ຊັບພະຍາກອນ") || lower.includes("royalty")) reply = AI_RESPONSES.royalty;
      setMessages(prev => [...prev, { role: "ai", text: reply }]);
    }, 800);
  };

  const myStep = WORKFLOW_STEPS.find((s) => s.role === serviceType);
  const modules = DEPT_MODULES[dept] || [];
  const totalRevenue = REVENUE_BREAKDOWN.reduce((s, r) => s + r.amount, 0);

  return (
    <PeriodFilterProvider initial={{ period: "month", year: 2026 }}>
    <GradientBackground>
      {/* ===== FIXED HERO PROFILE HEADER ===== */}
      <View style={[styles.fixedHeroHeader, { paddingTop: insets.top + webTopInset + 8 }]}>
        <GlassCard style={styles.heroCard}>
          {/* Brand banner — MTS logo + ministry text. Sits above the
              personal-identity row so the screen reads as an official
              ministry surface rather than a generic profile card. */}
          <View style={styles.heroBanner}>
            <View style={[styles.heroBannerBar, { backgroundColor: PRIMARY }]} />
            <Image
              source={require("@/assets/images/mts-logo.png")}
              style={styles.heroLogo}
              resizeMode="contain"
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroMinistryLao, { color: colors.text }]} numberOfLines={1}>
                {language === "lo" ? "ກະຊວງໂຍທາທິການ ແລະ ຂົນສົ່ງ" : "Ministry of Public Works & Transport"}
              </Text>
              <Text style={[styles.heroMinistryEn, { color: colors.textMuted }]} numberOfLines={1}>
                Mineral Tracking System
              </Text>
            </View>
            <Text style={[styles.heroDateText, { color: colors.textMuted }]}>
              {(() => {
                const months = language === "lo"
                  ? ["ມັງກອນ","ກຸມພາ","ມີນາ","ເມສາ","ພຶດສະພາ","ມິຖຸນາ","ກໍລະກົດ","ສິງຫາ","ກັນຍາ","ຕຸລາ","ພະຈິກ","ທັນວາ"]
                  : ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                const d = new Date();
                return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
              })()}
            </Text>
          </View>
          <View style={[styles.heroDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]} />

          <View style={styles.heroProfileRow}>
            <View style={styles.heroAvatarWrap}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={[styles.heroAvatar, { borderColor: deptColor + "80" }]} resizeMode="cover" />
              ) : (
                <View style={[styles.heroAvatar, { backgroundColor: deptColor + "18", borderColor: deptColor + "50" }]}>
                  <Ionicons name={DEPT_ICONS[dept] || "shield"} size={26} color={deptColor} />
                </View>
              )}
              <View style={[styles.heroOnlineDot, { borderColor: isDark ? colors.card : "#fff" }]} />
            </View>

            <View style={styles.heroInfo}>
              <Text style={[styles.heroName, { color: colors.text }]}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "ເຈົ້າໜ້າທີ່"}
              </Text>
              {myStep && (
                <View style={[styles.heroRoleBadge, { backgroundColor: myStep.color + "18", borderColor: myStep.color + "40" }]}>
                  <Text style={[styles.heroRoleBadgeText, { color: myStep.color }]}>
                    {language === "lo" ? `ຂັ້ນ ${myStep.step}: ${myStep.lao}` : `Step ${myStep.step}: ${myStep.en}`}
                  </Text>
                </View>
              )}
              <View style={[styles.heroDeptBadge, { backgroundColor: deptColor + "12" }]}>
                <View style={[styles.heroDeptDot, { backgroundColor: deptColor }]} />
                <Text style={[styles.heroDeptBadgeText, { color: deptColor }]}>{getDeptName(dept)}</Text>
              </View>
            </View>

            <Pressable
              style={[styles.heroNotifBtn, { borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,53,189,0.12)", backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}
              onPress={() => { haptic(); router.push("/notifications"); }}
            >
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              {unreadCount > 0 && (
                <View style={[styles.heroNotifBadge, { borderColor: isDark ? colors.card : "#fff" }]}>
                  <Text style={styles.heroNotifBadgeText}>{formatNumber(unreadCount)}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </GlassCard>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
      >
        <View style={styles.mainContent}>

          {/* ===== BCEL EXCHANGE RATE WIDGET ===== */}
          {(() => {
            const fmtNum = (n: number) => n.toLocaleString("en-US");
            const fmtTime = (iso: string) => {
              if (!iso) return "";
              const d = new Date(iso);
              const day = String(d.getDate()).padStart(2, "0");
              const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
              const mo = months[d.getMonth()];
              const yr = d.getFullYear();
              const hh = String(d.getHours()).padStart(2, "0");
              const mm = String(d.getMinutes()).padStart(2, "0");
              return `${day} ${mo} ${yr} · ${hh}:${mm}`;
            };
            return (
              <View style={[styles.bcelCard, { backgroundColor: isDark ? "rgba(30,35,60,0.95)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e8eaf6" }]}>
                {/* Left: icon + label */}
                <View style={styles.bcelLeft}>
                  <View style={[styles.bcelIconCircle, { backgroundColor: "#eef2ff" }]}>
                    <Ionicons name="trending-up" size={18} color={PRIMARY} />
                  </View>
                  <View style={{ marginLeft: 10 }}>
                    <Text style={[styles.bcelTitle, { color: colors.text }]}>ອັດຕາ BCEL</Text>
                    <Text style={[styles.bcelTime, { color: colors.textMuted }]}>
                      {bcelRate.loading ? "..." : fmtTime(bcelRate.updatedAt)}
                    </Text>
                  </View>
                </View>

                {/* Rates — left = bank sell rate (higher), right = bank buy
                    rate (lower). Labels use full Lao words instead of the
                    one-character abbreviations for readability. */}
                <View style={styles.bcelRates}>
                  <View style={styles.bcelRateCol}>
                    <Text style={[styles.bcelRateLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຂາຍ (K/$)" : "Sell (K/$)"}</Text>
                    <Text style={[styles.bcelRateVal, { color: colors.text }]}>
                      {bcelRate.loading ? "—" : fmtNum(bcelRate.sell)}
                    </Text>
                  </View>
                  <View style={[styles.bcelDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#e8eaf6" }]} />
                  <View style={styles.bcelRateCol}>
                    <Text style={[styles.bcelRateLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຊື້ (K/$)" : "Buy (K/$)"}</Text>
                    <Text style={[styles.bcelRateVal, { color: colors.text }]}>
                      {bcelRate.loading ? "—" : fmtNum(bcelRate.buy)}
                    </Text>
                  </View>
                </View>

                {/* Refresh button */}
                <Pressable
                  onPress={() => { haptic(); fetchBCEL(); }}
                  style={styles.bcelRefreshBtn}
                  hitSlop={8}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={18}
                    color={bcelRate.loading ? colors.textMuted : PRIMARY}
                  />
                </Pressable>
              </View>
            );
          })()}

          {/* ===== REVENUE OVERVIEW: 6 KPI cards + Donut + Bar =====
              horizontalPadding=0 because mainContent already supplies 16px;
              outerInset=16 so bar chart width accounts for the parent's 16px padding;
              showControls=false because PeriodFilterButton in the header is the
              page-level filter for all sections. */}
          <RevenueOverviewSection
            primaryColor={PRIMARY}
            horizontalPadding={0}
            outerInset={16}
            showControls={false}
            headerRight={<PeriodFilterButton primaryColor={PRIMARY} />}
          >
            {/* 6 Revenue Category Cards — rendered inside the section, between
                the header (title + filter button) and the donut/bar charts. */}
            <View style={styles.revCatGrid}>
              {REVENUE_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.id}
                  style={({ pressed }) => [
                    styles.revCatCard,
                    { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff", borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0", opacity: pressed ? 0.85 : 1 },
                  ]}
                  onPress={() => { haptic(); router.push({ pathname: "/(officer)/reports", params: { tab: cat.id } }); }}
                >
                  <View style={[styles.revCatIconBox, { backgroundColor: isDark ? cat.color + "22" : cat.bg }]}>
                    <Ionicons name={cat.icon} size={22} color={cat.color} />
                  </View>
                  <View style={{ flex: 1, marginTop: 10 }}>
                    <Text style={[styles.revCatName, { color: colors.text }]} numberOfLines={1}>{language === "lo" ? cat.lo : cat.en}</Text>
                    <Text style={[styles.revCatAmount, { color: colors.text }]}>
                      {realTotalsByCatId[cat.id]
                        ? formatLakFromAmount(realTotalsByCatId[cat.id].total)
                        : cat.amounts[activePeriod]}
                    </Text>
                    <View style={styles.revCatFooter}>
                      <View style={[styles.revCatGrowthBadge, { backgroundColor: "#10b981" + "18" }]}>
                        <Ionicons name="arrow-up" size={9} color="#10b981" />
                        <Text style={[styles.revCatGrowthText, { color: "#10b981" }]}>{cat.growth}</Text>
                      </View>
                      <Text style={[styles.revCatCompanies, { color: colors.textMuted }]}>
                        {(realTotalsByCatId[cat.id]?.count ?? cat.companies).toLocaleString()} {language === "lo" ? "ລາຍ" : "co."}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.revCatArrow, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f8faff" }]}>
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                  </View>
                </Pressable>
              ))}
            </View>
          </RevenueOverviewSection>

          {/* ===== STATS GRID ===== */}
          {!isMinister && (
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitleInline, { color: colors.text }]}>
                {language === "lo" ? "ສະຖິຕິພາບລວມ" : "Overview Statistics"}
              </Text>
              <Text style={[styles.periodLabel, { color: colors.textMuted }]}>
                {language === "lo" ? "ເດືອນ ທ.ວ 2025" : "Dec 2025"}
              </Text>
            </View>
          )}
          {!isMinister && (
            <View style={styles.statsGrid}>
              {stats.map((card, i) => (
                <GlassCard key={i} style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: card.bg }]}>
                    <Ionicons name={card.icon} size={20} color={card.color} />
                  </View>
                  <Text style={[styles.statValue, { color: colors.text }]}>{card.value}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={2}>{card.label}</Text>
                </GlassCard>
              ))}
            </View>
          )}

          {/* ===== QUICK ACTIONS ===== */}
          {!isMinister && (
          <View style={styles.quickGrid}>
            <Pressable style={[styles.quickCard, { backgroundColor: isDark ? "rgba(0,53,189,0.18)" : "rgba(0,53,189,0.07)" }]}
              onPress={() => { haptic(); router.push("/(officer)/requests"); }}>
              <View style={[styles.quickIcon, { backgroundColor: PRIMARY + "20" }]}>
                <Ionicons name="document-text" size={24} color={PRIMARY} />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={2}>
                {language === "lo" ? "ຄຳຂໍ\nທັງໝົດ" : "All\nRequests"}
              </Text>
              <View style={[styles.quickBadge, { backgroundColor: PRIMARY }]}>
                <Text style={styles.quickBadgeText}>23</Text>
              </View>
            </Pressable>

            <Pressable style={[styles.quickCard, { backgroundColor: isDark ? "rgba(212,160,23,0.18)" : "rgba(212,160,23,0.07)" }]}
              onPress={() => { haptic(); }}>
              <View style={[styles.quickIcon, { backgroundColor: GOLD + "25" }]}>
                <Ionicons name="cash" size={24} color={GOLD} />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={2}>
                {language === "lo" ? "ຄ່າທຳ\nນຽມ" : "Fee\nPayment"}
              </Text>
            </Pressable>

            <Pressable style={[styles.quickCard, { backgroundColor: isDark ? "rgba(16,185,129,0.18)" : "rgba(16,185,129,0.07)" }]}
              onPress={() => { haptic(); router.push({ pathname: "/officer-news", params: { dept } }); }}>
              <View style={[styles.quickIcon, { backgroundColor: "#10b98125" }]}>
                <Ionicons name="newspaper" size={24} color="#10b981" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={2}>
                {language === "lo" ? "ແຈ້ງ\nການ" : "News &\nNotices"}
              </Text>
              <View style={[styles.quickBadge, { backgroundColor: "#10b981" }]}>
                <Text style={styles.quickBadgeText}>{getNewsByDepartment(dept).length}</Text>
              </View>
            </Pressable>

            <Pressable style={[styles.quickCard, { backgroundColor: isDark ? "rgba(8,145,178,0.18)" : "rgba(8,145,178,0.07)" }]}
              onPress={() => { haptic(); router.push("/(officer)/reports"); }}>
              <View style={[styles.quickIcon, { backgroundColor: "#0891b225" }]}>
                <Ionicons name="analytics" size={24} color="#0891b2" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={2}>
                {language === "lo" ? "ສະຖິ\nຕິ" : "Stats &\nReports"}
              </Text>
            </Pressable>

            <Pressable style={[styles.quickCard, { backgroundColor: isDark ? "rgba(6,182,212,0.18)" : "rgba(6,182,212,0.07)" }]}
              onPress={() => { haptic(); }}>
              <View style={[styles.quickIcon, { backgroundColor: "#06b6d425" }]}>
                <Ionicons name="location" size={24} color="#06b6d4" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={2}>
                {language === "lo" ? "ກວດ\nສອບ" : "Site\nInspect"}
              </Text>
            </Pressable>

            <Pressable style={[styles.quickCard, { backgroundColor: isDark ? "rgba(239,68,68,0.18)" : "rgba(239,68,68,0.07)" }]}
              onPress={() => { haptic(); router.push("/field-incident"); }}>
              <View style={[styles.quickIcon, { backgroundColor: "#ef444425" }]}>
                <Ionicons name="alert-circle" size={24} color="#ef4444" />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={2}>
                {language === "lo" ? "ລາຍ\nງານ" : "Report\nIssue"}
              </Text>
            </Pressable>
          </View>
          )}


          {/* ===== CONCESSION MAP SECTION ===== */}
          {(() => {
            const lo = language === "lo";
            const MAP_CATS: { id: MapCategory; lo: string; en: string }[] = [
              { id: "all",       lo: "ທັງໝົດ",         en: "All" },
              { id: "active",    lo: "ດຳເນີນການ",      en: "Active" },
              { id: "pending",   lo: "ລໍຖ້າ",           en: "Pending" },
              { id: "expired",   lo: "ໝົດໄລຍະ",        en: "Expired" },
              { id: "suspended", lo: "ໂຈະ",             en: "Suspended" },
            ];
            const AREA_DATA: Record<MapCategory, string> = {
              all: "2,376,682", active: "1,188,341",
              pending: "594,170", expired: "356,502", suspended: "237,669",
            };
            const COMPANY_DATA: Record<MapCategory, number> = {
              all: 213, active: 113, pending: 55, expired: 32, suspended: 13,
            };
            // Prefer real data from /api/dashboard/concessions-summary when present.
            const activeMapData = realConcessionData ?? CONCESSION_DATA;
            const totalProjects = Object.values(activeMapData).reduce((sum, d) => {
              if (mapCategory === "active")    return sum + d.active;
              if (mapCategory === "pending")   return sum + d.pending;
              if (mapCategory === "expired")   return sum + d.expired;
              if (mapCategory === "suspended") return sum + d.suspended;
              return sum + d.active + d.pending + d.expired + d.suspended;
            }, 0);
            const allProvData = PROVINCES.map(p => ({
              id: p.id,
              nameLo: p.name.lo,
              nameEn: p.name.en,
              count: getCount(p.id, mapCategory, activeMapData),
            })).sort((a, b) => b.count - a.count);
            const top5 = allProvData.slice(0, 5);
            const maxTop = top5[0]?.count || 1;
            const LEGEND_BANDS = [
              { label: "0",    color: isDark ? "#1e1f3a" : "#e8eaf6" },
              { label: "1-5",  color: isDark ? "#2a2b5a" : "#c5cae9" },
              { label: "6-15", color: isDark ? "#3a3d80" : "#9fa8da" },
              { label: "16-30",color: isDark ? "#4f56b0" : "#7986cb" },
              { label: "31-50",color: isDark ? "#6170d0" : "#5c6bc0" },
              { label: "51+",  color: isDark ? "#7b87e8" : "#3949ab" },
            ];
            const selProv = selectedProvince
              ? allProvData.find(p => p.id === selectedProvince)
              : null;
            return (
              <GlassCard style={styles.concMapCard}>
                {/* Header */}
                <View style={styles.concMapHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.concMapTitle, { color: colors.text }]}>
                      {lo ? "ແຜນທີ່ສຳປະທານ ສປປ ລາວ" : "Lao PDR Concession Map"}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 1 }}>
                      {lo ? "ກົດທີ່ແຂວງເພື່ອເບິ່ງລາຍລະອຽດ" : "Tap a province for details"}
                    </Text>
                  </View>
                  <View style={styles.concMapBadge}>
                    <Ionicons name="layers" size={11} color="#fff" />
                    <Text style={styles.concMapBadgeText}>
                      {formatNumber(totalProjects)} {lo ? "ໂຄງການ" : "projects"}
                    </Text>
                  </View>
                </View>

                {/* Status Filter Tabs */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.concMapTabs, { flexDirection: "row" }]}>
                  {MAP_CATS.map(cat => (
                    <Pressable
                      key={cat.id}
                      style={[
                        styles.concMapTab,
                        mapCategory === cat.id
                          ? { backgroundColor: cat.id === "active" ? "#10b981" : cat.id === "pending" ? "#f59e0b" : cat.id === "expired" ? "#6b7280" : cat.id === "suspended" ? "#ef4444" : "#3949ab" }
                          : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" },
                      ]}
                      onPress={() => { haptic(); setMapCategory(cat.id); setSelectedProvince(null); }}
                    >
                      <Text style={[styles.concMapTabText, { color: mapCategory === cat.id ? "#fff" : colors.textSecondary }]}>
                        {lo ? cat.lo : cat.en}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                {/* Map + selected province tooltip */}
                <View style={styles.concMapBody}>
                  <LaoPDRMap
                    category={mapCategory}
                    selectedId={selectedProvince}
                    onSelectProvince={setSelectedProvince}
                    data={realConcessionData}
                  />
                  {selProv && (
                    <View style={[styles.concMapTooltip, { backgroundColor: isDark ? "rgba(57,73,171,0.95)" : "rgba(57,73,171,0.9)" }]}>
                      <Text style={styles.concMapTooltipName}>{lo ? selProv.nameLo : selProv.nameEn}</Text>
                      <Text style={styles.concMapTooltipCount}>{formatNumber(selProv.count)}</Text>
                      <Text style={styles.concMapTooltipLabel}>{lo ? "ໂຄງການ" : "projects"}</Text>
                    </View>
                  )}
                </View>

                {/* Color Legend */}
                <View style={styles.concLegendRow}>
                  {LEGEND_BANDS.map((b, i) => (
                    <View key={i} style={styles.concLegendItem}>
                      <View style={[styles.concLegendSwatch, { backgroundColor: b.color }]} />
                      <Text style={[styles.concLegendLabel, { color: colors.textMuted }]}>{b.label}</Text>
                    </View>
                  ))}
                </View>

                {/* Stats Strip */}
                <View style={[styles.concStatsRow, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
                  <View style={styles.concStatItem}>
                    <Text style={[styles.concStatVal, { color: "#3949ab" }]}>{formatNumber(totalProjects)}</Text>
                    <Text style={[styles.concStatLabel, { color: colors.textMuted }]}>{lo ? "ໂຄງການ" : "Projects"}</Text>
                  </View>
                  <View style={[styles.concStatDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]} />
                  <View style={styles.concStatItem}>
                    <Text style={[styles.concStatVal, { color: "#3949ab" }]}>{AREA_DATA[mapCategory]}</Text>
                    <Text style={[styles.concStatLabel, { color: colors.textMuted }]}>ha</Text>
                  </View>
                  <View style={[styles.concStatDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]} />
                  <View style={styles.concStatItem}>
                    <Text style={[styles.concStatVal, { color: "#3949ab" }]}>{COMPANY_DATA[mapCategory]}</Text>
                    <Text style={[styles.concStatLabel, { color: colors.textMuted }]}>{lo ? "ບໍລິສັດ" : "Companies"}</Text>
                  </View>
                </View>

                {/* Top-5 Bar Chart */}
                <View style={[styles.concBarSection, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
                  <Text style={[styles.concBarTitle, { color: colors.text }]}>
                    {lo ? "5 ແຂວງທີ່ມີໂຄງການຫຼາຍສຸດ" : "Top 5 Provinces"}
                  </Text>
                  {top5.map((prov, idx) => (
                    <View key={prov.id} style={styles.concBarRow}>
                      <Text style={[styles.concBarRank, { color: colors.textMuted }]}>#{idx + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <View style={styles.concBarLabelRow}>
                          <Text style={[styles.concBarName, { color: colors.textSecondary }]} numberOfLines={1}>
                            {lo ? prov.nameLo : prov.nameEn}
                          </Text>
                          <Text style={[styles.concBarCount, { color: "#3949ab" }]}>{formatNumber(prov.count)}</Text>
                        </View>
                        <View style={[styles.concBarTrack, {
                          backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                          flexDirection: "row",
                        }]}>
                          <View style={[styles.concBarFill, { flex: prov.count / maxTop, backgroundColor: "#3949ab" }]} />
                          <View style={{ flex: 1 - prov.count / maxTop }} />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>

                {/* Full Province List */}
                <View style={[styles.concListSection, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
                  <Text style={[styles.concBarTitle, { color: colors.text }]}>
                    {lo ? "ທຸກແຂວງ" : "All Provinces"}
                  </Text>
                  <View style={styles.concListGrid}>
                    {allProvData.map(prov => {
                      const bandColor = (() => {
                        for (const b of COLOR_BANDS) {
                          if (prov.count >= b.min && prov.count <= b.max) return isDark ? b.dark : b.fill;
                        }
                        return isDark ? "#7b87e8" : "#3949ab";
                      })();
                      return (
                        <View key={prov.id} style={styles.concListRow}>
                          <View style={[styles.concListDot, { backgroundColor: bandColor }]} />
                          <Text style={[styles.concListName, { color: colors.textSecondary }]} numberOfLines={1}>
                            {lo ? prov.nameLo : prov.nameEn}
                          </Text>
                          <Text style={[styles.concListCount, { color: colors.text }]}>{formatNumber(prov.count)}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </GlassCard>
            );
          })()}

          {/* Quick Stats Row */}
          <View style={[styles.revStatsRow, { marginBottom: 20 }]}>
            {[
              { lo: "ບໍລິສັດທັງໝົດ", en: "Total Companies", val: "5,462", icon: "business-outline" as const, color: "#0035BD" },
              { lo: "ຊຳລະແລ້ວ", en: "Paid", val: "4,218", icon: "checkmark-circle-outline" as const, color: "#10b981" },
              { lo: "ຄ້າງຊຳລະ", en: "Overdue", val: "328", icon: "alert-circle-outline" as const, color: "#ef4444" },
            ].map((s, i) => (
              <View key={i} style={[styles.revStatCard, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff", borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0" }]}>
                <Ionicons name={s.icon} size={18} color={s.color} />
                <Text style={[styles.revStatVal, { color: colors.text }]}>{s.val}</Text>
                <Text style={[styles.revStatLabel, { color: colors.textMuted }]}>{language === "lo" ? s.lo : s.en}</Text>
              </View>
            ))}
          </View>

          {/* ===== TOP CONCESSION FEE PAYERS SECTION ===== */}
          {(() => {
            const lo = language === "lo";
            const filtered = (productFilter === "all"
              ? concessionPayers
              : concessionPayers.filter(p => p.product === productFilter))
              .map((p, i) => ({ ...p, rank: i + 1 }));
            const maxAmount = filtered.length > 0 ? Math.max(...filtered.map(p => p.amount), 1) : 1;
            const totalPaid = filtered.reduce((s, p) => s + p.amount, 0);
            const selectedProductLabel = PRODUCT_FILTERS.find(f => f.id === productFilter);
            return (
              <>
                {/* Fee Breakdown Stat Cards */}
                <View style={styles.concFeeStatRow}>
                  {CONCESSION_FEE_STATS.map((stat, i) => (
                    <View key={i} style={[styles.concFeeStatCard, { backgroundColor: stat.bg }]}>
                      <Text style={styles.concFeeStatLabel} numberOfLines={1}>
                        {lo ? stat.labelLo : stat.labelEn}
                      </Text>
                      <Text style={styles.concFeeStatAmount} numberOfLines={1}>
                        {lo ? stat.amountLo : stat.amountEn}
                      </Text>
                      <Text style={styles.concFeeStatUSD} numberOfLines={1}>
                        {lo ? stat.usdLo : stat.usdEn}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Top Payers Card */}
                <GlassCard style={styles.concPayersCard}>
                  {/* Header */}
                  <View style={styles.concPayersHeader}>
                    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={[styles.concPayersTitle, { color: colors.text }]}>
                        {lo ? "ຜູ້ຈ່າຍຄ່າທໍາປະທານສູງສຸດ" : "Top Concession Fee Payers"}
                      </Text>
                      <Ionicons name="open-outline" size={15} color={colors.textMuted} />
                    </View>
                  </View>

                  {/* Product Filter Dropdown */}
                  <View style={styles.concPayersFilterRow}>
                    <Pressable
                      style={[styles.concPayersDropBtn, { backgroundColor: isDark ? "rgba(15,118,110,0.15)" : "rgba(15,118,110,0.08)", borderColor: "#0f766e30" }]}
                      onPress={() => { haptic(); setShowProductDropdown(v => !v); }}
                    >
                      <Text style={[styles.concPayersDropText, { color: "#0f766e" }]}>
                        {lo ? selectedProductLabel?.lo : selectedProductLabel?.en}
                      </Text>
                      <Ionicons name={showProductDropdown ? "chevron-up" : "chevron-down"} size={13} color="#0f766e" />
                    </Pressable>
                  </View>

                  {/* Dropdown Options */}
                  {showProductDropdown && (
                    <View style={[styles.concPayersDropMenu, { backgroundColor: isDark ? "#1e1f3a" : "#ffffff", borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0" }]}>
                      {PRODUCT_FILTERS.map(f => (
                        <Pressable
                          key={f.id}
                          style={[styles.concPayersDropOption, f.id === productFilter && { backgroundColor: "#0f766e15" }]}
                          onPress={() => { haptic(); setProductFilter(f.id); setShowProductDropdown(false); }}
                        >
                          <Text style={[styles.concPayersDropOptionText, { color: f.id === productFilter ? "#0f766e" : colors.text }]}>
                            {lo ? f.lo : f.en}
                          </Text>
                          {f.id === productFilter && <Ionicons name="checkmark" size={14} color="#0f766e" />}
                        </Pressable>
                      ))}
                    </View>
                  )}

                  {/* Total Paid Summary */}
                  <View style={[styles.concPayersTotalRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }]}>
                    <Text style={[styles.concPayersTotalLabel, { color: colors.textSecondary }]}>
                      {lo ? "ລວມທີ່ຊຳລະ:" : "Total Paid:"}
                    </Text>
                    <Text style={[styles.concPayersTotalVal, { color: "#0f766e" }]}>
                      {totalPaid.toLocaleString()} ₭
                    </Text>
                  </View>

                  {/* Ranked Bar Chart */}
                  <View style={styles.concPayersList}>
                    {filtered.length === 0 && (
                      <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 20 }}>
                        <Text style={[styles.concPayerName, { color: colors.textMuted }]}>
                          {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                        </Text>
                      </View>
                    )}
                    {filtered.map((payer, idx) => {
                      const barRatio = payer.amount / maxAmount;
                      return (
                        <View key={payer.rank} style={styles.concPayerRow}>
                          <Text style={[styles.concPayerRank, { color: idx < 3 ? "#0f766e" : colors.textMuted }]}>
                            {payer.rank}
                          </Text>
                          <View style={{ flex: 1 }}>
                            <View style={styles.concPayerLabelRow}>
                              <Text style={[styles.concPayerName, { color: colors.text }]} numberOfLines={1}>
                                {lo ? payer.nameLo : payer.nameEn}
                              </Text>
                              <Text style={[styles.concPayerAmount, { color: "#0f766e" }]}>
                                {payer.amount.toLocaleString()} ₭
                              </Text>
                            </View>
                            <View style={[styles.concPayerBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(15,118,110,0.08)" }]}>
                              <View
                                style={[
                                  styles.concPayerBarFill,
                                  {
                                    width: `${barRatio * 100}%` as any,
                                    backgroundColor: idx === 0 ? "#0f766e" : idx < 3 ? "#0891b2" : "#67e8f9",
                                  },
                                ]}
                              />
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </GlassCard>
              </>
            );
          })()}

          {/* ===== MINERAL QUOTA MOVEMENT ===== */}
          {isMinister && (
            <View style={{ marginTop: 8 }}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitleInline, { color: colors.text }]}>
                  {language === "lo" ? "ການເຄື່ອນໄຫວໂຄວ້າແຮ່ທາດ" : "Mineral Quota Movement"}
                </Text>
              </View>
              <GlassCard style={styles.mqCard}>
                <View style={styles.mqCardHeader}>
                  <View style={styles.mqCardHeaderLeft}>
                    <View style={[styles.mqCardIconBox, { backgroundColor: "#f97316" + "20" }]}>
                      <Ionicons name="diamond" size={18} color="#f97316" />
                    </View>
                    <Text style={[styles.mqCardTitle, { color: colors.text }]}>
                      {language === "lo" ? "ໂຄວ້າທີ່ອະນຸມັດ vs ໃຊ້ຈິງ" : "Approved Quota vs Used"}
                    </Text>
                  </View>
                  <Ionicons name="link-outline" size={16} color={colors.textMuted} />
                </View>

                <View style={[styles.mqTableHeader, { borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)" }]}>
                  <Text style={[styles.mqColHash, { color: colors.textMuted }]}>#</Text>
                  <Text style={[styles.mqColMineral, { color: colors.textMuted }]}>
                    {language === "lo" ? "ແຮ່ທາດ/ຜະລິດຕະພັນ" : "Mineral/Product"}
                  </Text>
                  <Text style={[styles.mqColNum, { color: colors.textMuted }]}>
                    {language === "lo" ? "ອະນຸ." : "Approved"}
                  </Text>
                  <Text style={[styles.mqColNum, { color: colors.textMuted }]}>
                    {language === "lo" ? "ໃຊ້" : "Used"}
                  </Text>
                  <Text style={[styles.mqColNum, { color: colors.textMuted }]}>
                    {language === "lo" ? "ເຫຼືອ" : "Remain"}
                  </Text>
                  <Text style={[styles.mqColPct, { color: "#f97316" }]}>%</Text>
                </View>

                {mineralQuota.length === 0 && (
                  <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 24 }}>
                    <Text style={[styles.mqMineralName, { color: colors.textMuted }]}>
                      {language === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                    </Text>
                  </View>
                )}
                {mineralQuota.map((item, i) => (
                  <View
                    key={item.id}
                    style={[
                      styles.mqRow,
                      {
                        borderBottomColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
                        borderBottomWidth: i < mineralQuota.length - 1 ? 1 : 0,
                        backgroundColor: i % 2 === 0 ? "transparent" : (isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)"),
                      },
                    ]}
                  >
                    <Text style={[styles.mqColHash, { color: colors.textMuted }]}>{item.id}</Text>
                    <View style={styles.mqColMineral}>
                      <Text style={[styles.mqMineralName, { color: colors.text }]} numberOfLines={1}>
                        {language === "lo" ? item.nameLo : item.nameEn}
                      </Text>
                      <View style={styles.mqProgressTrack}>
                        <View style={[styles.mqProgressFill, { width: `${item.percentRemaining}%` as any }]} />
                      </View>
                    </View>
                    <Text style={[styles.mqColNum, { color: colors.textSecondary }]} numberOfLines={1}>{formatNumber(item.approvedQuota)}</Text>
                    <Text style={[styles.mqColNum, { color: colors.textSecondary }]} numberOfLines={1}>{formatNumber(item.used)}</Text>
                    <Text style={[styles.mqColNum, { color: colors.text, fontWeight: "600" }]} numberOfLines={1}>{formatNumber(item.remaining)}</Text>
                    <View style={[styles.mqColPct, { alignItems: "center" }]}>
                      <Text style={[styles.mqPctText, { color: "#f97316" }]}>{item.percentRemaining.toFixed(1)}%</Text>
                    </View>
                  </View>
                ))}
              </GlassCard>
            </View>
          )}


          {/* ===== REVENUE SECTION ===== */}
          {!isMinister && (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitleInline, { color: colors.text }]}>
              {language === "lo" ? "ລາຍຮັບ ແລະ ຄ່າທຳນຽມ" : "Revenue & Fees"}
            </Text>
            <View style={styles.tabRow}>
              <Pressable
                style={[styles.tabBtn, revenueTab === "chart" && { backgroundColor: PRIMARY }]}
                onPress={() => { haptic(); setRevenueTab("chart"); }}
              >
                <Text style={[styles.tabBtnText, { color: revenueTab === "chart" ? "#fff" : colors.textMuted }]}>
                  {language === "lo" ? "ກຣາຟ" : "Chart"}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, revenueTab === "breakdown" && { backgroundColor: PRIMARY }]}
                onPress={() => { haptic(); setRevenueTab("breakdown"); }}
              >
                <Text style={[styles.tabBtnText, { color: revenueTab === "breakdown" ? "#fff" : colors.textMuted }]}>
                  {language === "lo" ? "ລາຍລະອຽດ" : "Detail"}
                </Text>
              </Pressable>
            </View>
          </View>
          )}

          {!isMinister && (
          <GlassCard style={[styles.revenueBanner, { backgroundColor: isDark ? "rgba(0,35,120,0.55)" : "rgba(0,35,189,0.07)" }]}>
            <View style={styles.revenueBannerInner}>
              <View>
                <Text style={[styles.revenueBannerLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ລາຍຮັບລວມ 6 ເດືອນ" : "Total 6-Month Revenue"}
                </Text>
                <Text style={[styles.revenueBannerAmount, { color: PRIMARY }]}>978M ₭</Text>
                <Text style={[styles.revenueBannerSub, { color: "#10b981" }]}>↑ +14.3% {language === "lo" ? "ທຽບໄຕມາດກ່ອນ" : "vs last quarter"}</Text>
              </View>
              <View style={[styles.revenueBannerIcon, { backgroundColor: PRIMARY + "15" }]}>
                <Ionicons name="trending-up" size={32} color={PRIMARY} />
              </View>
            </View>
          </GlassCard>
          )}

          {!isMinister && (revenueTab === "chart" ? (
            <GlassCard style={styles.chartCard}>
              <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>
                {language === "lo" ? "ລາຍຮັບລາຍເດືອນ (ລ້ານກີບ)" : "Monthly Revenue (Million LAK)"}
              </Text>
              <View style={styles.chartContainer}>
                {MONTHLY_REVENUE.length === 0 && (
                  <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 24 }}>
                    <Text style={[styles.barLabel, { color: colors.textMuted }]}>
                      {language === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                    </Text>
                  </View>
                )}
                {MONTHLY_REVENUE.map((d, i) => {
                  const barHeight = (d.revenue / maxRevenue) * 110;
                  const isLast = i === MONTHLY_REVENUE.length - 1;
                  return (
                    <View key={i} style={styles.barColumn}>
                      <Text style={[styles.barValue, { color: isLast ? PRIMARY : colors.textSecondary }]}>
                        {formatWithComma(d.revenue)}
                      </Text>
                      <View style={styles.barWrapper}>
                        <View
                          style={[
                            styles.bar,
                            {
                              height: barHeight,
                              backgroundColor: isLast ? PRIMARY : PRIMARY + "38",
                              borderRadius: 6,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.barLabel, { color: isLast ? PRIMARY : colors.textMuted }]}>
                        {language === "lo" ? d.month : d.en}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <View style={[styles.chartLegend, { borderTopColor: colors.divider }]}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: PRIMARY }]} />
                  <Text style={[styles.legendText, { color: colors.textMuted }]}>
                    {language === "lo" ? "ລາຍຮັບ (M ₭)" : "Revenue (M ₭)"}
                  </Text>
                </View>
                <Text style={[styles.legendText, { color: colors.textMuted }]}>
                  {language === "lo" ? "ສູງສຸດ: 219M ₭" : "Peak: 219M ₭"}
                </Text>
              </View>
            </GlassCard>
          ) : (
            <GlassCard style={styles.breakdownCard}>
              <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>
                {language === "lo" ? "ການແບ່ງປະເພດລາຍຮັບ" : "Revenue Breakdown by Type"}
              </Text>
              {REVENUE_BREAKDOWN.length === 0 && (
                <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 24 }}>
                  <Text style={[styles.breakdownPercent, { color: colors.textMuted }]}>
                    {language === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                  </Text>
                </View>
              )}
              {REVENUE_BREAKDOWN.map((item, i) => (
                <View key={i} style={[styles.breakdownRow, i < REVENUE_BREAKDOWN.length - 1 && { borderBottomColor: colors.divider, borderBottomWidth: 1 }]}>
                  <View style={[styles.breakdownColorBar, { backgroundColor: item.color }]} />
                  <View style={styles.breakdownInfo}>
                    <Text style={[styles.breakdownName, { color: colors.text }]}>
                      {language === "lo" ? item.lao : item.en}
                    </Text>
                    <View style={styles.breakdownBarTrack}>
                      <View style={[styles.breakdownBarFill, { width: `${item.percent}%` as any, backgroundColor: item.color }]} />
                    </View>
                  </View>
                  <View style={styles.breakdownRight}>
                    <Text style={[styles.breakdownAmount, { color: item.color }]}>{formatKip(item.amount)}</Text>
                    <Text style={[styles.breakdownPercent, { color: colors.textMuted }]}>{item.percent}%</Text>
                  </View>
                </View>
              ))}
              <View style={[styles.breakdownTotal, { borderTopColor: colors.divider }]}>
                <Text style={[styles.breakdownTotalLabel, { color: colors.textSecondary }]}>
                  {language === "lo" ? "ລວມທັງໝົດ" : "Grand Total"}
                </Text>
                <Text style={[styles.breakdownTotalAmount, { color: PRIMARY }]}>{formatKip(totalRevenue)}</Text>
              </View>
            </GlassCard>
          ))}

          {/* ===== DISTRICT TABLE ===== */}
          {!isMinister && (() => {
            const lo = language === "lo";
            const periodOpts = lo ? PERIOD_OPTIONS_LO : PERIOD_OPTIONS_EN;
            return (
              <GlassCard style={styles.districtCard}>
                {/* Header */}
                <View style={styles.docStatusHeader}>
                  <Text style={[styles.docStatusTitle, { color: colors.text }]}>
                    {lo ? "ຄຳຂໍອະນຸຍາດປຸກສ້າງ" : "Construction Permit Requests"}
                  </Text>
                  <Pressable
                    style={[styles.filterDropBtn, { backgroundColor: isDark ? "rgba(0,53,189,0.18)" : "rgba(0,53,189,0.08)", borderColor: PRIMARY + "30" }]}
                    onPress={() => { haptic(); setDistrictPeriod((districtPeriod + 1) % periodOpts.length); }}
                  >
                    <Text style={[styles.filterDropText, { color: PRIMARY }]}>{periodOpts[districtPeriod]}</Text>
                    <Ionicons name="chevron-down" size={12} color={PRIMARY} />
                  </Pressable>
                </View>

                {/* Table header */}
                <View style={[styles.districtTableHeader, { borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)" }]}>
                  <Text style={[styles.districtColLabel, { color: colors.textMuted, flex: 1.6 }]}>{lo ? "ເມືອງ" : "District"}</Text>
                  <Text style={[styles.districtColLabel, { color: colors.textMuted, textAlign: "center" }]}>{lo ? "ທັງໝົດ" : "Total"}</Text>
                  <Text style={[styles.districtColLabel, { color: "#10b981", textAlign: "center" }]}>{lo ? "ອະນຸຍາດ" : "Approved"}</Text>
                  <Text style={[styles.districtColLabel, { color: "#f59e0b", textAlign: "center" }]}>{lo ? "ດຳເນີນງານ" : "In Progress"}</Text>
                </View>

                {/* Table rows */}
                {DISTRICTS.map((d, i) => (
                  <View key={i} style={[styles.districtRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", borderBottomWidth: i < DISTRICTS.length - 1 ? 1 : 0 }]}>
                    <View style={{ flex: 1.6 }}>
                      <Text style={[styles.districtName, { color: colors.text }]}>{lo ? d.lo : d.en}</Text>
                      {lo && <Text style={[styles.districtNameEn, { color: colors.textMuted }]}>{d.en}</Text>}
                    </View>
                    <View style={[styles.districtBadge, { backgroundColor: isDark ? "rgba(0,53,189,0.18)" : "rgba(0,53,189,0.08)" }]}>
                      <Text style={[styles.districtBadgeText, { color: PRIMARY }]}>{formatNumber(d.total)}</Text>
                    </View>
                    <View style={[styles.districtBadge, { backgroundColor: "#10b98112" }]}>
                      <Text style={[styles.districtBadgeText, { color: "#10b981" }]}>{d.approved}</Text>
                    </View>
                    <View style={[styles.districtBadge, { backgroundColor: "#f59e0b12" }]}>
                      <Text style={[styles.districtBadgeText, { color: "#f59e0b" }]}>{d.inProgress}</Text>
                    </View>
                  </View>
                ))}
              </GlassCard>
            );
          })()}

          {/* ===== RECENT ACTIVITY ===== */}
          {!isMinister && (
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {language === "lo" ? "ກິດຈະກຳລ່າສຸດ" : "Recent Activity"}
          </Text>
          )}
          {!isMinister && (
          <GlassCard style={styles.activityCard}>
            {recentActivities.map((a, i) => (
              <View key={i} style={[styles.activityRow, i < recentActivities.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
                <View style={[styles.activityIcon, { backgroundColor: a.color + "15" }]}>
                  <Ionicons name={a.icon} size={18} color={a.color} />
                </View>
                <View style={styles.activityTextWrap}>
                  <Text style={[styles.activityText, { color: colors.text }]} numberOfLines={1}>{a.text}</Text>
                  <Text style={[styles.activityTime, { color: colors.textMuted }]}>{a.time} {language === "lo" ? "ຜ່ານມາ" : "ago"}</Text>
                </View>
                <View style={[styles.statusDot, { backgroundColor: a.color }]} />
              </View>
            ))}
          </GlassCard>
          )}

          {/* ===== SALES SUMMARY (minister only) ===== */}
          {isMinister && (
            <View style={styles.salesSummarySection}>
              {/* Section header */}
              <View style={styles.salesSummaryHeader}>
                <Text style={[styles.salesSummaryTitle, { color: colors.text }]}>
                  {language === "lo" ? "ສະຫຼຸບການຂາຍ" : "Sales Summary"}
                </Text>
                <Text style={[styles.salesSummaryDate, { color: colors.textMuted }]}>
                  {language === "lo" ? "09 ເມສາ 2026" : "09 Apr 2026"}
                </Text>
              </View>

              {/* Today sub-section */}
              <Text style={[styles.salesSubLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ມື້ນີ້" : "Today"}
              </Text>
              <View style={styles.salesCardsRow}>
                {SALES_SUMMARY_DATA.today.map((item, i) => (
                  <View
                    key={i}
                    style={[
                      styles.salesCard,
                      { backgroundColor: isDark ? item.accentColor + "22" : item.bgColor },
                    ]}
                  >
                    <Text style={[styles.salesCardLabel, { color: isDark ? item.accentColor : item.accentColor }]}>
                      {language === "lo" ? item.loLabel : item.enLabel}
                    </Text>
                    <Text style={[styles.salesCardKip, { color: colors.text }]}>{formatNumber(item.kipAmount)}</Text>
                    <Text style={[styles.salesCardUsd, { color: colors.textMuted }]}>{formatNumber(item.usdAmount)}</Text>
                    <View style={styles.salesCardChangeRow}>
                      <Ionicons
                        name={item.changePercent >= 0 ? "arrow-up" : "arrow-down"}
                        size={10}
                        color={item.changePercent >= 0 ? "#10b981" : "#ef4444"}
                      />
                      <Text
                        style={[
                          styles.salesCardChange,
                          { color: item.changePercent >= 0 ? "#10b981" : "#ef4444" },
                        ]}
                      >
                        {Math.abs(item.changePercent)}%
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* YTD sub-section */}
              <Text style={[styles.salesSubLabel, { color: colors.textSecondary, marginTop: 12 }]}>
                {language === "lo" ? "ສະສົມປີ (YTD)" : "Year-to-Date (YTD)"}
              </Text>
              <View style={styles.salesCardsRow}>
                {SALES_SUMMARY_DATA.ytd.map((item, i) => (
                  <View
                    key={i}
                    style={[
                      styles.salesCard,
                      { backgroundColor: isDark ? item.accentColor + "22" : item.bgColor },
                    ]}
                  >
                    <Text style={[styles.salesCardLabel, { color: isDark ? item.accentColor : item.accentColor }]}>
                      {language === "lo" ? item.loLabel : item.enLabel}
                    </Text>
                    <Text style={[styles.salesCardKip, { color: colors.text }]}>{formatNumber(item.kipAmount)}</Text>
                    <Text style={[styles.salesCardUsd, { color: colors.textMuted }]}>{formatNumber(item.usdAmount)}</Text>
                    <View style={styles.salesCardChangeRow}>
                      <Ionicons
                        name={item.changePercent >= 0 ? "arrow-up" : "arrow-down"}
                        size={10}
                        color={item.changePercent >= 0 ? "#10b981" : "#ef4444"}
                      />
                      <Text
                        style={[
                          styles.salesCardChange,
                          { color: item.changePercent >= 0 ? "#10b981" : "#ef4444" },
                        ]}
                      >
                        {Math.abs(item.changePercent)}%
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ===== EXPORT PRODUCTS (Minister only) ===== */}
          {isMinister && (() => {
            const chartSize = Math.min(SCREEN_WIDTH - 64, 240);
            // customs_declarations stores weight (kg), not USD value — show
            // ton-based units while we wait for a value column.
            const fmtUSD = (v: number) => {
              if (v >= 1e9) return `${(v / 1e9).toFixed(2)} Mt`;
              if (v >= 1e6) return `${(v / 1e6).toFixed(2)} kt`;
              if (v >= 1e3) return `${(v / 1e3).toFixed(1)} t`;
              return `${v.toFixed(0)} kg`;
            };
            const totalFormatted = fmtUSD(EXPORT_TOTAL_USD);
            return (
              <GlassCard style={styles.exportCard}>
                <Text style={[styles.exportTitle, { color: colors.text }]}>
                  {language === "lo" ? "ສິນຄ້າສົ່ງອອກລາຍເດັ່ນ" : "Top Export Products"}
                </Text>
                {EXPORT_PRODUCTS.length === 0 ? (
                  <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 32 }}>
                    <Text style={[styles.exportTotalLabel, { color: colors.textMuted }]}>
                      {language === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                    </Text>
                  </View>
                ) : (
                <View style={styles.exportChartWrap}>
                  <ExportPieChart size={chartSize} products={EXPORT_PRODUCTS} />
                </View>
                )}
                <View style={styles.exportTotalRow}>
                  <Text style={[styles.exportTotalLabel, { color: colors.textSecondary }]}>
                    {language === "lo" ? "ລວມທັງໝົດ" : "Total"}
                  </Text>
                  <Text style={[styles.exportTotalValue, { color: PRIMARY }]}>{totalFormatted}</Text>
                </View>
                <View style={[styles.exportLegendDivider, { borderTopColor: colors.divider }]} />
                <View style={styles.exportLegendGrid}>
                  {EXPORT_PRODUCTS.map((p, i) => (
                    <View key={i} style={styles.exportLegendRow}>
                      <Text style={[styles.exportLegendNum, { color: colors.textMuted }]}>{i + 1}.</Text>
                      <View style={[styles.exportLegendDot, { backgroundColor: p.color }]} />
                      <Text style={[styles.exportLegendName, { color: colors.text }]} numberOfLines={1}>{p.lo}</Text>
                      <View style={styles.exportLegendRight}>
                        <Text style={[styles.exportLegendUSD, { color: colors.text }]}>{fmtUSD(p.usd)}</Text>
                        <Text style={[styles.exportLegendPct, { color: colors.textMuted }]}>{p.pct > 0 ? p.pct.toFixed(2) + "%" : "< 0.01%"}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </GlassCard>
            );
          })()}

          {/* ===== TOP VIOLATIONS SECTION ===== */}
          {isMinister && (() => {
            const maxCases = Math.max(...TOP_VIOLATIONS.map(v => v.cases));
            return (
              <GlassCard style={styles.topChartCard}>
                <View style={styles.topChartHeader}>
                  <View style={styles.topChartTitleRow}>
                    <View style={[styles.topChartLegendDot, { backgroundColor: "#F59E0B" }]} />
                    <View>
                      <Text style={[styles.topChartTitle, { color: colors.text }]}>
                        {language === "lo" ? "Top 10 ການລະເມີດຫຼັກ" : "Top 10 Main Violations"}
                      </Text>
                      <Text style={[styles.topChartSubtitle, { color: colors.textMuted }]}>
                        {language === "lo" ? "ຈັດລຽງຕາມຈຳນວນຄະດີ" : "Ranked by number of cases"}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.topChartList}>
                  {TOP_VIOLATIONS.map((item, i) => (
                    <View key={i} style={styles.topChartRow}>
                      <Text style={[styles.topChartRank, { color: "#F59E0B" }]}>{i + 1}</Text>
                      <View style={styles.topChartBarWrap}>
                        <View style={styles.topChartLabelRow}>
                          <Text style={[styles.topChartName, { color: colors.text }]} numberOfLines={1}>
                            {language === "lo" ? item.lo : item.en}
                          </Text>
                          <Text style={[styles.topChartValue, { color: "#F59E0B" }]}>
                            {formatWithComma(item.cases)} {language === "lo" ? "ຄະດີ" : "cases"}
                          </Text>
                        </View>
                        <View style={[styles.topChartTrack, { backgroundColor: isDark ? "rgba(245,158,11,0.15)" : "#fef3c7" }]}>
                          <View
                            style={[
                              styles.topChartFill,
                              { width: (`${Math.round((item.cases / maxCases) * 100)}%`) as DimensionValue, backgroundColor: "#F59E0B" },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </GlassCard>
            );
          })()}

          {/* ===== TOP EXPORTERS (minister only) ===== */}
          {isMinister && (() => {
            const maxUSD = Math.max(...topExporters.map((e) => e.usd), 1);
            return (
              <GlassCard style={styles.rankCard}>
                <View style={styles.rankCardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rankCardTitle, { color: colors.text }]}>
                      {language === "lo" ? "ຜູ້ສົ່ງອອກອັນດັບຕົ້ນ" : "Top Exporters"}
                    </Text>
                    <Text style={[styles.rankCardSubtitle, { color: colors.textMuted }]}>
                      {language === "lo" ? "ມູນຄ່າ (USD)" : "Value in USD"}
                    </Text>
                  </View>
                  <View style={[styles.rankCardBadge, { backgroundColor: "#0035BD" }]}>
                    <Ionicons name="trending-up" size={12} color="#fff" />
                    <Text style={styles.rankCardBadgeText}>Top {topExporters.length || 0}</Text>
                  </View>
                </View>
                {topExporters.length === 0 && (
                  <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 24 }}>
                    <Text style={[styles.rankCardSubtitle, { color: colors.textMuted }]}>
                      {language === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                    </Text>
                  </View>
                )}
                {topExporters.map((item, idx) => (
                  <View key={idx} style={[styles.rankRow, { borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", borderTopWidth: idx === 0 ? 0 : 1 }]}>
                    <Text style={[styles.rankNum, { color: idx < 3 ? "#0035BD" : colors.textMuted }]}>
                      {String(idx + 1).padStart(2, "0")}
                    </Text>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.rankLabelRow}>
                        <Text style={[styles.rankName, { color: colors.text }]} numberOfLines={1}>{item.lo}</Text>
                        <Text style={[styles.rankValue, { color: "#0035BD" }]}>{formatUSD(item.usd)}</Text>
                      </View>
                      <View style={[styles.rankTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.08)" }]}>
                        <View style={[styles.rankFill, { width: `${(item.usd / maxUSD) * 100}%` as any, backgroundColor: idx === 0 ? "#0035BD" : idx < 3 ? "#1a5ae8" : "#a5b4fc" }]} />
                      </View>
                    </View>
                  </View>
                ))}
              </GlassCard>
            );
          })()}

          {/* ===== TOP PENALTY PAID SECTION ===== */}
          {isMinister && (() => {
            const maxAmount = Math.max(...topPenaltyPaid.map(p => p.amount), 1);
            return (
              <GlassCard style={[styles.topChartCard, { marginTop: 14 }]}>
                <View style={styles.topChartHeader}>
                  <View style={styles.topChartTitleRow}>
                    <View style={[styles.topChartLegendDot, { backgroundColor: "#EF4444" }]} />
                    <View>
                      <Text style={[styles.topChartTitle, { color: colors.text }]}>
                        {language === "lo" ? "Top 10 ຈ່າຍຄ່າປັບໄໝຫຼາຍສຸດ" : "Top 10 Most Penalty Paid"}
                      </Text>
                      <Text style={[styles.topChartSubtitle, { color: colors.textMuted }]}>
                        {language === "lo" ? "ຈັດລຽງຕາມມູນຄ່າຄ່າປັບໄໝ" : "Ranked by paid penalty value"}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.topChartList}>
                  {topPenaltyPaid.length === 0 && (
                    <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 20 }}>
                      <Text style={[styles.topChartName, { color: colors.textMuted }]}>
                        {language === "lo" ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                      </Text>
                    </View>
                  )}
                  {topPenaltyPaid.map((item, i) => (
                    <View key={i} style={styles.topChartRow}>
                      <Text style={[styles.topChartRank, { color: "#EF4444" }]}>{i + 1}</Text>
                      <View style={styles.topChartBarWrap}>
                        <View style={styles.topChartLabelRow}>
                          <Text style={[styles.topChartName, { color: colors.text }]} numberOfLines={1}>
                            {language === "lo" ? item.lo : item.en}
                          </Text>
                          <Text style={[styles.topChartValue, { color: "#EF4444" }]}>
                            ₭ {formatWithComma(item.amount)}
                          </Text>
                        </View>
                        <View style={[styles.topChartTrack, { backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "#fee2e2" }]}>
                          <View
                            style={[
                              styles.topChartFill,
                              { width: (`${Math.round((item.amount / maxAmount) * 100)}%`) as DimensionValue, backgroundColor: "#EF4444" },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </GlassCard>
            );
          })()}

          {/* ===== TOP EXPORT BY CATEGORY (minister only) ===== */}
          {isMinister && (() => {
            const maxUSD = TOP_EXPORT_CATEGORIES[0].usd;
            return (
              <GlassCard style={[styles.rankCard, { marginBottom: 20 }]}>
                <View style={styles.rankCardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rankCardTitle, { color: colors.text }]}>
                      {language === "lo" ? "ສິນຄ້າສົ່ງອອກຕາມໝວດໝູ່" : "Top Export by Category"}
                    </Text>
                    <Text style={[styles.rankCardSubtitle, { color: colors.textMuted }]}>
                      {language === "lo" ? "ມູນຄ່າ (USD)" : "Value in USD"}
                    </Text>
                  </View>
                  <View style={[styles.rankCardBadge, { backgroundColor: "#f59e0b" }]}>
                    <Ionicons name="cube" size={12} color="#fff" />
                    <Text style={styles.rankCardBadgeText}>Top 11</Text>
                  </View>
                </View>
                {TOP_EXPORT_CATEGORIES.map((item, idx) => (
                  <View key={idx} style={[styles.rankRow, { borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", borderTopWidth: idx === 0 ? 0 : 1 }]}>
                    <Text style={[styles.rankNum, { color: idx < 3 ? "#d97706" : colors.textMuted }]}>
                      {String(idx + 1).padStart(2, "0")}
                    </Text>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.rankLabelRow}>
                        <Text style={[styles.rankName, { color: colors.text }]} numberOfLines={1}>{item.lo}</Text>
                        <Text style={[styles.rankValue, { color: "#d97706" }]}>{formatUSD(item.usd)}</Text>
                      </View>
                      <View style={[styles.rankTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(245,158,11,0.08)" }]}>
                        <View style={[styles.rankFill, { width: `${(item.usd / maxUSD) * 100}%` as any, backgroundColor: idx === 0 ? "#f59e0b" : idx < 3 ? "#fbbf24" : "#fde68a" }]} />
                      </View>
                    </View>
                  </View>
                ))}
              </GlassCard>
            );
          })()}

          {/* ===== TAX & FEE CHARTS (minister only, bottom of page) ===== */}
          {isMinister && <TaxFeeOverviewChart period={activePeriod} />}
          {isMinister && (
            <TaxesByCompanyChart
              onPressLink={() => {
                haptic();
                router.push({ pathname: "/(officer)/reports", params: { tab: "tax" } });
              }}
            />
          )}

        </View>
      </ScrollView>

      {/* AI Assistant FAB */}
      <Pressable
        style={[styles.aiFab, { bottom: 96 + (Platform.OS === "web" ? 34 : 0) }]}
        onPress={() => { haptic(); setShowAI(true); }}
      >
        <View style={styles.aiFabCircle}>
          <RobotIcon size={32} color="#ffffff" bg="#2563EB" />
        </View>
        <View style={styles.aiFabOnlineDot} />
      </Pressable>

      {/* AI Assistant — full-screen modal.
          - `transparent={false}` and no backdrop ⇒ takes the whole screen.
          - `onRequestClose` wires Android hardware back ⇒ dismisses the chat.
          - Header has a chevron-back button at top-left (iOS pattern). */}
      <Modal
        visible={showAI}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setShowAI(false)}
      >
        <View style={[styles.aiChatFullScreen, { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingTop: insets.top }]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={0}
          >
            <View style={[styles.aiChatHeaderFs, { borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0" }]}>
              <Pressable
                onPress={() => setShowAI(false)}
                style={[styles.aiBackBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#f1f5f9" }]}
                hitSlop={8}
              >
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
              <View style={styles.aiChatHeaderLeft}>
                <View style={[styles.aiChatAvatarBox, { backgroundColor: "#2563EB" }]}>
                  <RobotIcon size={22} color="#ffffff" bg="#2563EB" />
                </View>
                <View>
                  <Text style={[styles.aiChatTitle, { color: colors.text }]}>AI Assistant</Text>
                  <Text style={[styles.aiChatSub, { color: "#10b981" }]}>● {language === "lo" ? "ອອນໄລ" : "Online"}</Text>
                </View>
              </View>
              {/* Right-side spacer to balance the back button so the title group stays visually centered. */}
              <View style={{ width: 36 }} />
            </View>
            <ScrollView
              style={styles.aiChatMessagesFs}
              contentContainerStyle={{ gap: 10, paddingVertical: 16, paddingHorizontal: 16 }}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((msg, i) => (
                <View key={i} style={[styles.aiMsgRow, msg.role === "user" ? styles.aiMsgRowUser : styles.aiMsgRowAI]}>
                  {msg.role === "ai" && (
                    <View style={[styles.aiMsgAvatar, { backgroundColor: "#2563EB" }]}>
                      <RobotIcon size={16} color="#ffffff" bg="#2563EB" />
                    </View>
                  )}
                  <View style={[
                    styles.aiMsgBubble,
                    msg.role === "user"
                      ? { backgroundColor: "#2563EB" }
                      : { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#eff6ff", borderColor: isDark ? "rgba(255,255,255,0.08)" : "#dbeafe", borderWidth: 1 },
                  ]}>
                    <Text style={[styles.aiMsgText, { color: msg.role === "user" ? "#fff" : colors.text }]}>{msg.text}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={[styles.aiChatInputRow, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0", paddingBottom: insets.bottom + 12 }]}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder={language === "lo" ? "ຖາມກ່ຽວກັບລາຍຮັບ..." : "Ask about revenue..."}
                placeholderTextColor={colors.textMuted}
                style={[styles.aiChatInput, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f8faff", borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0", color: colors.text }]}
                onSubmitEditing={handleSendAI}
                returnKeyType="send"
              />
              <Pressable
                style={[styles.aiChatSendBtn, { backgroundColor: chatInput.trim() ? "#2563EB" : (isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0") }]}
                onPress={handleSendAI}
              >
                <Ionicons name="send" size={16} color={chatInput.trim() ? "#fff" : colors.textMuted} />
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

    </GradientBackground>
    </PeriodFilterProvider>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  mainContent: { paddingHorizontal: 16, paddingTop: 12 },

  fixedHeroHeader: { paddingHorizontal: 16, paddingBottom: 8 },
  heroCard: { padding: 0 },
  heroBanner: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, gap: 8 },
  heroBannerBar: { width: 3, height: 24, borderRadius: 2 },
  heroLogo: { width: 26, height: 26 },
  heroMinistryLao: { fontSize: 11, fontWeight: "700" },
  heroMinistryEn: { fontSize: 8, marginTop: 0 },
  heroDateText: { fontSize: 10, fontWeight: "600" },
  heroDivider: { height: 1, marginHorizontal: 12 },
  heroProfileRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  heroAvatarWrap: { position: "relative" },
  heroAvatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  heroOnlineDot: { position: "absolute", bottom: 0, right: 0, width: 11, height: 11, borderRadius: 6, backgroundColor: "#10b981", borderWidth: 2 },
  heroInfo: { flex: 1, gap: 3 },
  heroName: { fontSize: 14, fontWeight: "700" },
  heroRoleBadge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 7, borderWidth: 1 },
  heroRoleBadgeText: { fontSize: 9, fontWeight: "600" },
  heroDeptBadge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, gap: 4 },
  heroDeptDot: { width: 5, height: 5, borderRadius: 3 },
  heroDeptBadgeText: { fontSize: 10, fontWeight: "600" },
  heroNotifBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  heroNotifBadge: { position: "absolute", top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: "#ef4444", borderWidth: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  heroNotifBadgeText: { fontSize: 8, fontWeight: "700", color: "#fff" },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, marginTop: 4 },
  sectionTitleInline: { fontSize: 16, fontWeight: "700" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12, marginTop: 14, marginLeft: 12, marginRight: 12 },
  periodLabel: { fontSize: 12, fontWeight: "500" },

  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 6 },
  statCard: { width: "47%" as any, alignItems: "center", padding: 14 },
  statIcon: { width: 40, height: 40, borderRadius: 13, justifyContent: "center", alignItems: "center", marginBottom: 8 },
  statValue: { fontSize: 22, fontWeight: "800" },
  statLabel: { fontSize: 11, marginTop: 2, textAlign: "center", lineHeight: 16 },

  tabRow: { flexDirection: "row", gap: 6 },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  tabBtnText: { fontSize: 11, fontWeight: "600" },

  revenueBanner: { marginBottom: 10, padding: 16 },
  revenueBannerInner: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  revenueBannerLabel: { fontSize: 11, marginBottom: 4 },
  revenueBannerAmount: { fontSize: 30, fontWeight: "800" },
  revenueBannerSub: { fontSize: 11, marginTop: 4, fontWeight: "600" },
  revenueBannerIcon: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },

  chartCard: { marginBottom: 8 },
  chartTitle: { fontSize: 11, fontWeight: "600", marginBottom: 12, paddingHorizontal: 14 },
  chartContainer: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 160, paddingTop: 10 },
  barColumn: { flex: 1, alignItems: "center", gap: 4 },
  barWrapper: { height: 110, justifyContent: "flex-end" },
  bar: { width: 26, minHeight: 6 },
  barValue: { fontSize: 9, fontWeight: "700" },
  barLabel: { fontSize: 9, fontWeight: "500" },
  chartLegend: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11 },

  breakdownCard: { marginBottom: 8, paddingTop: 14, paddingHorizontal: 0, overflow: "hidden" },
  breakdownRow: { flexDirection: "row", alignItems: "center", padding: 14, gap: 10 },
  breakdownColorBar: { width: 4, height: 44, borderRadius: 2 },
  breakdownInfo: { flex: 1, gap: 6 },
  breakdownName: { fontSize: 12, fontWeight: "600" },
  breakdownBarTrack: { height: 6, backgroundColor: "rgba(0,0,0,0.08)", borderRadius: 3, overflow: "hidden" },
  breakdownBarFill: { height: 6, borderRadius: 3 },
  breakdownRight: { alignItems: "flex-end", gap: 2 },
  breakdownAmount: { fontSize: 13, fontWeight: "700" },
  breakdownPercent: { fontSize: 11 },
  breakdownTotal: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14, borderTopWidth: 1 },
  breakdownTotalLabel: { fontSize: 13, fontWeight: "600" },
  breakdownTotalAmount: { fontSize: 18, fontWeight: "800" },

  workflowCard: { marginBottom: 8, padding: 16 },
  workflowRow: { flexDirection: "row", gap: 12 },
  workflowLeft: { alignItems: "center", width: 32 },
  stepNumBubble: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  stepNum: { fontSize: 13, fontWeight: "800" },
  stepLine: { width: 2, flex: 1, minHeight: 16, borderRadius: 1, marginVertical: 4 },
  workflowContent: { flex: 1, paddingBottom: 6 },
  workflowIconRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  workflowStepIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  myStepBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  myStepBadgeText: { fontSize: 9, fontWeight: "700", color: "#fff" },
  stepTitle: { fontSize: 12, fontWeight: "500", lineHeight: 18 },

  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 },
  quickCard: { width: "30.5%" as any, alignItems: "center", paddingVertical: 14, paddingHorizontal: 8, borderRadius: 16, position: "relative", gap: 6 },
  quickIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  quickLabel: { fontSize: 11, fontWeight: "600", textAlign: "center", lineHeight: 16 },
  quickBadge: { position: "absolute", top: 6, right: 6, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  quickBadgeText: { fontSize: 9, fontWeight: "700", color: "#fff" },

  activityCard: { padding: 0, overflow: "hidden", marginBottom: 8 },
  activityRow: { flexDirection: "row", alignItems: "center", padding: 13, gap: 12 },
  activityIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  activityTextWrap: { flex: 1, gap: 2 },
  activityText: { fontSize: 13, fontWeight: "500" },
  activityTime: { fontSize: 11 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },

  docStatusHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  docStatusTitle: { fontSize: 16, fontWeight: "700" },
  filterDropBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  filterDropText: { fontSize: 12, fontWeight: "600" },

  districtCard: { padding: 0, overflow: "hidden", marginBottom: 12 },
  districtTableHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, gap: 4 },
  districtColLabel: { fontSize: 11, fontWeight: "600", width: 72, textTransform: "uppercase" as const, letterSpacing: 0.3 },
  districtRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 11, gap: 4 },
  districtName: { fontSize: 13, fontWeight: "600" },
  districtNameEn: { fontSize: 10, marginTop: 1 },
  districtBadge: { width: 72, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  districtBadgeText: { fontSize: 13, fontWeight: "700" },


  revPeriodChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  revPeriodChipText: { fontSize: 12, fontWeight: "600" },

  revHeroWrapper: { borderRadius: 20, overflow: "hidden", marginBottom: 14 },
  revHeroCard: { borderRadius: 20, padding: 20 },
  revHeroTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  revHeroIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  revHeroGrowthBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(134,239,172,0.15)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: "rgba(134,239,172,0.25)" },
  revHeroGrowthText: { fontSize: 12, fontWeight: "700", color: "#86efac" },
  revHeroLabel: { fontSize: 12, color: "rgba(199,210,254,0.8)", fontWeight: "500", marginBottom: 4 },
  revHeroAmount: { fontSize: 34, fontWeight: "800", color: "#ffffff", letterSpacing: -1 },
  revHeroSub: { fontSize: 11, color: "rgba(199,210,254,0.6)", marginTop: 2, marginBottom: 16 },
  revMiniChart: { flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", gap: 2, marginBottom: 6 },
  revMiniBar: { borderRadius: 2, height: 6 },
  revMiniBarLabels: { flexDirection: "row", justifyContent: "space-between" },
  revMiniBarLabel: { fontSize: 10, color: "rgba(199,210,254,0.6)", fontWeight: "500" },

  revCatGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  revCatCard: { flexBasis: "48%", flexGrow: 1, minWidth: 150, borderRadius: 16, borderWidth: 1, padding: 14, position: "relative" },
  revCatIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  revCatName: { fontSize: 12, fontWeight: "600", marginBottom: 2 },
  revCatAmount: { fontSize: 17, fontWeight: "800", letterSpacing: -0.5, marginBottom: 8 },
  revCatFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  revCatGrowthBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 20 },
  revCatGrowthText: { fontSize: 10, fontWeight: "700" },
  revCatCompanies: { fontSize: 9, fontWeight: "500" },
  revCatArrow: { position: "absolute", top: 12, right: 12, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },

  revStatsRow: { flexDirection: "row", gap: 8 },
  revStatCard: { flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 8, alignItems: "center", gap: 4 },
  revStatVal: { fontSize: 15, fontWeight: "800" },
  revStatLabel: { fontSize: 9, fontWeight: "500", textAlign: "center" },

  concMapCard: { padding: 0, overflow: "hidden", marginBottom: 14 },
  concMapHeader: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 12 },
  concMapTitle: { fontSize: 15, fontWeight: "800" },
  concMapBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#3949ab", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  concMapBadgeText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  concMapTabs: { flexDirection: "row", paddingHorizontal: 12, gap: 6, marginBottom: 10 },
  concMapTab: { alignItems: "center", paddingVertical: 6, paddingHorizontal: 14, borderRadius: 10 },
  concMapTabText: { fontSize: 11, fontWeight: "700" },
  concMapBody: { paddingHorizontal: 20, alignItems: "center" },
  concMapTooltip: { position: "absolute", top: 8, right: 0, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, alignItems: "center" },
  concMapTooltipName: { fontSize: 11, fontWeight: "600", color: "#fff" },
  concMapTooltipCount: { fontSize: 22, fontWeight: "800", color: "#fff" },
  concMapTooltipLabel: { fontSize: 10, color: "rgba(255,255,255,0.8)" },
  concLegendRow: { flexDirection: "row", justifyContent: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  concLegendItem: { alignItems: "center", gap: 3 },
  concLegendSwatch: { width: 22, height: 12, borderRadius: 4 },
  concLegendLabel: { fontSize: 9, fontWeight: "600" },
  concStatsRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, paddingVertical: 14 },
  concStatItem: { flex: 1, alignItems: "center" },
  concStatVal: { fontSize: 14, fontWeight: "800" },
  concStatLabel: { fontSize: 10, fontWeight: "500", marginTop: 2 },
  concStatDivider: { width: 1, height: 32 },
  concBarSection: { borderTopWidth: 1, paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  concBarTitle: { fontSize: 13, fontWeight: "700", marginBottom: 4 },
  concBarRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  concBarRank: { fontSize: 11, fontWeight: "700", width: 22 },
  concBarLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  concBarName: { fontSize: 12, fontWeight: "600" },
  concBarCount: { fontSize: 12, fontWeight: "800" },
  concBarTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  concBarFill: { height: 6, borderRadius: 3 },
  concListSection: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, gap: 8 },
  concListGrid: { gap: 6 },
  concListRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  concListDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  concListName: { flex: 1, fontSize: 12, fontWeight: "500" },
  concListCount: { fontSize: 13, fontWeight: "700", minWidth: 28, textAlign: "right" },

  topChartCard: { marginTop: 14, padding: 0 },
  topChartHeader: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  topChartTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  topChartLegendDot: { width: 12, height: 12, borderRadius: 6, flexShrink: 0 },
  topChartTitle: { fontSize: 15, fontWeight: "700" },
  topChartSubtitle: { fontSize: 11, fontWeight: "500", marginTop: 2 },
  topChartList: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  topChartRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  topChartRank: { fontSize: 13, fontWeight: "800", width: 22, textAlign: "center" as const, paddingTop: 2 },
  topChartBarWrap: { flex: 1, gap: 4 },
  topChartLabelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  topChartName: { flex: 1, fontSize: 12, fontWeight: "600" },
  topChartValue: { fontSize: 12, fontWeight: "800", flexShrink: 0 },
  topChartTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  topChartFill: { height: 6, borderRadius: 3 },

  salesSummarySection: { marginTop: 14, marginBottom: 8 },
  salesSummaryHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  salesSummaryTitle: { fontSize: 16, fontWeight: "700" },
  salesSummaryDate: { fontSize: 11, fontWeight: "500" },
  salesSubLabel: { fontSize: 12, fontWeight: "700", marginBottom: 8, textTransform: "uppercase" as const, letterSpacing: 0.5 },
  salesCardsRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  salesCard: { flex: 1, borderRadius: 14, padding: 12, gap: 3 },
  salesCardLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" as const, letterSpacing: 0.3, marginBottom: 2 },
  salesCardKip: { fontSize: 14, fontWeight: "800", letterSpacing: -0.3 },
  salesCardUsd: { fontSize: 10, fontWeight: "500" },
  salesCardChangeRow: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 4 },
  salesCardChange: { fontSize: 10, fontWeight: "700" },
  exportCard: { padding: 16, marginBottom: 12 },
  exportTitle: { fontSize: 16, fontWeight: "700", marginBottom: 14 },
  exportChartWrap: { alignItems: "center", marginBottom: 10 },
  exportTotalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10 },
  exportTotalLabel: { fontSize: 13, fontWeight: "600" },
  exportTotalValue: { fontSize: 15, fontWeight: "800" },
  exportLegendDivider: { borderTopWidth: 1, marginBottom: 10 },
  exportLegendGrid: { gap: 0 },
  exportLegendRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7, gap: 6 },
  exportLegendNum: { fontSize: 11, fontWeight: "600", width: 20, textAlign: "right" },
  exportLegendDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  exportLegendName: { flex: 1, fontSize: 12, fontWeight: "500" },
  exportLegendRight: { alignItems: "flex-end", minWidth: 90 },
  exportLegendUSD: { fontSize: 12, fontWeight: "700" },
  exportLegendPct: { fontSize: 10, fontWeight: "500" },
  mqCard: { padding: 0, overflow: "hidden", marginBottom: 14 },
  mqCardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.06)" },
  mqCardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  mqCardIconBox: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  mqCardTitle: { fontSize: 14, fontWeight: "700" },
  mqTableHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1 },
  mqRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 10, gap: 4 },
  mqColHash: { width: 22, fontSize: 11, fontWeight: "600", textAlign: "center" },
  mqColMineral: { flex: 1, gap: 4 },
  mqColNum: { width: 76, fontSize: 10, fontWeight: "500", textAlign: "right" },
  mqColPct: { width: 44, textAlign: "center" },
  mqMineralName: { fontSize: 12, fontWeight: "600" },
  mqProgressTrack: { height: 5, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.08)", overflow: "hidden" },
  mqProgressFill: { height: 5, borderRadius: 3, backgroundColor: "#f97316" },
  mqPctText: { fontSize: 11, fontWeight: "700" },

  concFeeStatRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  concFeeStatCard: { flex: 1, borderRadius: 14, padding: 12, gap: 4 },
  concFeeStatLabel: { fontSize: 10, fontWeight: "700", color: "rgba(255,255,255,0.85)", lineHeight: 14 },
  concFeeStatAmount: { fontSize: 11, fontWeight: "800", color: "#ffffff", lineHeight: 16 },
  concFeeStatUSD: { fontSize: 9, color: "rgba(255,255,255,0.7)", fontWeight: "500" },

  concPayersCard: { padding: 0, overflow: "visible", marginBottom: 20 },
  concPayersHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  concPayersTitle: { fontSize: 15, fontWeight: "800" },
  concPayersFilterRow: { paddingHorizontal: 16, paddingBottom: 10 },
  concPayersDropBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  concPayersDropText: { fontSize: 12, fontWeight: "700" },
  concPayersDropMenu: { marginHorizontal: 16, marginBottom: 10, borderRadius: 12, borderWidth: 1, overflow: "hidden", elevation: 4 },
  concPayersDropOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 11 },
  concPayersDropOptionText: { fontSize: 13, fontWeight: "600" },
  concPayersTotalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, marginBottom: 4 },
  concPayersTotalLabel: { fontSize: 12, fontWeight: "600" },
  concPayersTotalVal: { fontSize: 14, fontWeight: "800" },
  concPayersList: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 10 },
  concPayerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  concPayerRank: { fontSize: 13, fontWeight: "800", width: 22, textAlign: "center" },
  concPayerLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 5 },
  concPayerName: { fontSize: 11, fontWeight: "600", flex: 1, marginRight: 8 },
  concPayerAmount: { fontSize: 11, fontWeight: "800" },
  concPayerBarTrack: { height: 7, borderRadius: 4, overflow: "hidden" },
  concPayerBarFill: { height: 7, borderRadius: 4 },
  rankCard: { padding: 0, overflow: "hidden", marginBottom: 14 },
  rankCardHeader: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 10 },
  rankCardTitle: { fontSize: 15, fontWeight: "800" },
  rankCardSubtitle: { fontSize: 11, fontWeight: "500", marginTop: 2 },
  rankCardBadge: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  rankCardBadgeText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  rankRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  rankNum: { fontSize: 12, fontWeight: "800", width: 26, textAlign: "right" as const },
  rankLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  rankName: { fontSize: 12, fontWeight: "600", flex: 1, marginRight: 8 },
  rankValue: { fontSize: 12, fontWeight: "800" },
  rankTrack: { height: 5, borderRadius: 3, overflow: "hidden" },
  rankFill: { height: 5, borderRadius: 3 },

  // Outer wrapper kept transparent so the online-dot can overflow the circle.
  aiFab: { position: "absolute", right: 20, width: 60, height: 60, alignItems: "center", justifyContent: "center" },
  aiFabCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    // Lifted shadow — gives the FAB visual weight against busy backgrounds.
    shadowColor: "#1d4ed8",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
    elevation: 8,
  },
  // Small green "online" indicator at top-right of the circle.
  aiFabOnlineDot: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#10b981",
    borderWidth: 2.5,
    borderColor: "#ffffff",
  },
  aiModalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  aiChatSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, maxHeight: "75%" },
  aiChatHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.06)" },
  aiChatHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  aiChatAvatarBox: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  aiChatTitle: { fontSize: 15, fontWeight: "700" },
  aiChatSub: { fontSize: 11, fontWeight: "600", marginTop: 1 },
  aiChatClose: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  aiChatMessages: { paddingHorizontal: 16, maxHeight: 280 },

  // Full-screen variant of the AI chat (used when triggered from FAB).
  aiChatFullScreen: { flex: 1 },
  aiChatHeaderFs: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
  },
  aiBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  aiChatMessagesFs: { flex: 1 },
  aiMsgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  aiMsgRowUser: { justifyContent: "flex-end" },
  aiMsgRowAI: { justifyContent: "flex-start" },
  aiMsgAvatar: { width: 26, height: 26, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  aiMsgBubble: { maxWidth: "78%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  aiMsgText: { fontSize: 13, lineHeight: 19 },
  aiChatInputRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1 },
  aiChatInput: { flex: 1, height: 42, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 14 },
  aiChatSendBtn: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },

  // BCEL Exchange Rate Widget
  bcelCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    shadowColor: "#0035BD",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  bcelLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  bcelIconCircle: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  bcelTitle: { fontSize: 13, fontWeight: "700" },
  bcelTime: { fontSize: 10, marginTop: 1 },
  bcelRates: { flexDirection: "row", alignItems: "center", gap: 12 },
  bcelRateCol: { alignItems: "center", minWidth: 60 },
  bcelRateLabel: { fontSize: 10, fontWeight: "500", marginBottom: 2 },
  bcelRateVal: { fontSize: 15, fontWeight: "700" },
  bcelDivider: { width: 1, height: 28 },
  bcelRefreshBtn: { marginLeft: 10, padding: 4 },

});
