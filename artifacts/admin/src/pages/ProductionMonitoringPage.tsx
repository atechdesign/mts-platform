import { useState, useRef, useMemo } from "react";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { NumberInput } from "@/components/NumberInput";
import { useLanguage } from "@/lib/useLanguage";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  PickaxeIcon,
  CalendarIcon,
  SearchIcon,
  FilterIcon,
  PlusIcon,
  FactoryIcon,
  MountainIcon,
  BarChart3Icon,
  GlobeIcon,
  TruckIcon,
  ArrowUpIcon,
  InfoIcon,
  BotIcon,
  GitBranchIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  AlertTriangleIcon,
  DownloadIcon,
  XIcon,
  CheckCircle2Icon,
  XCircleIcon,
} from "lucide-react";
import { DropdownFilter } from "@/components/DropdownFilter";
import { PageSizeSelect } from "@/components/PageSizeSelect";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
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
} from "recharts";
import goldImg from "@assets/minerals/gold.png";
import copperImg from "@assets/minerals/copper.png";
import ironImg from "@assets/minerals/iron.png";
import coalImg from "@assets/minerals/coal.png";
import tinImg from "@assets/minerals/tin.png";
import bauxiteImg from "@assets/minerals/bauxite.png";
import zincImg from "@assets/minerals/zinc.png";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


const mineralImageMap: Record<string, string> = {
  ທອງຄຳ: goldImg,
  Gold: goldImg,
  ທອງແດງ: copperImg,
  Copper: copperImg,
  ແຮ່ເຫຼັກ: ironImg,
  "Iron Ore": ironImg,
  ຖ່ານຫີນ: coalImg,
  Coal: coalImg,
  ແຮ່ດີບຸກ: tinImg,
  Tin: tinImg,
  ສັງກະສີ: zincImg,
  Zinc: zincImg,
  ບ໋ອກໄຊ: bauxiteImg,
  Bauxite: bauxiteImg,
  ຫີນກາວ: ironImg,
  Gypsum: ironImg,
  ຊີມັງ: ironImg,
  ໂພແທດ: goldImg,
  Potash: goldImg,
};

function MineralImage({ name, size = 20 }: { name: string; size?: number }) {
  const src = mineralImageMap[name];
  if (!src)
    return (
      <div
        className="rounded-full bg-[#e2e8f0] dark:bg-[#334155] shrink-0 flex items-center justify-center text-[9px] font-bold text-[#64748b]"
        style={{ width: size, height: size }}
      >
        {name.charAt(0)}
      </div>
    );
  return (
    <img
      src={src}
      alt={name}
      className="rounded-full object-cover shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

const labels = {
  pageTitle: { lo: "ການຕິດຕາມການຜະລິດ", en: "Production Monitoring" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ກວດສອບປະລິມານ ແລະ ຄຸນນະພາບການຜະລິດໃນໂຄງການສຳປະທານ",
    en: "Monitor and verify production volume and quality across concession projects",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbOps: { lo: "ຄຸ້ມຄອງແຮ່ທາດ ແລະ ການຂຸດຄົ້ນ", en: "Mineral & Mining" },
  breadcrumbProd: { lo: "ການຕິດຕາມການຜະລິດ", en: "Production Monitoring" },
  addReport: { lo: "ເພີ່ມລາຍງານ", en: "Add Report" },
  productionToday: { lo: "ການຜະລິດມື້ນີ້", en: "Production Today" },
  productionMonth: { lo: "ການຜະລິດເດືອນນີ້", en: "Production This Month" },
  productionYear: { lo: "ປະລິມານລວມປີ", en: "Total Year Production" },
  activeMines: { lo: "ຈຳນວນບໍ່ທີ່ເຄື່ອນໄຫວ", en: "Active Mines" },
  avgExportMonth: { lo: "ສະເລ່ຍສົ່ງອອກ/ເດືອນ", en: "Avg Export/Month" },
  totalCompanies: { lo: "ບໍລິສັດທີ່ຜະລິດ", en: "Producing Companies" },
  searchPlaceholder: {
    lo: "ຄົ້ນຫາບໍລິສັດ, ແຮ່ທາດ...",
    en: "Search company, mineral...",
  },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  quantity: { lo: "ປະລິມານ (ໂຕນ)", en: "Quantity (Tons)" },
  quality: { lo: "ຄຸນນະພາບ (%)", en: "Quality (%)" },
  moisture: { lo: "ຄວາມຊຸ່ມ (%)", en: "Moisture (%)" },
  location: { lo: "ສະຖານທີ່", en: "Location" },
  date: { lo: "ວັນທີ", en: "Date" },
  productionType: { lo: "ປະເພດການຜະລິດ", en: "Production Type" },
  exportStatus: { lo: "ສະຖານະສົ່ງອອກ", en: "Export Status" },
  noData: { lo: "ບໍ່ພົບຂໍ້ມູນ", en: "No data found" },
  items: { lo: "ລາຍການ", en: "items" },
  avgMiningByMineral: {
    lo: "ສະເລ່ຍການຂຸດຄົ້ນຕາມແຮ່ທາດ (ໂຕນ/ເດືອນ)",
    en: "Average Mining by Mineral (Tons/Month)",
  },
  avgExportByMineral: {
    lo: "ສະເລ່ຍການສົ່ງອອກຕາມແຮ່ທາດ (ໂຕນ/ເດືອນ)",
    en: "Average Export by Mineral (Tons/Month)",
  },
  productionByType: { lo: "ການຜະລິດຕາມປະເພດ", en: "Production by Type" },
  mineralType: { lo: "ປະເພດແຮ່", en: "Mineral Type" },
  avgMining: { lo: "ສະເລ່ຍຂຸດຄົ້ນ", en: "Avg Mining" },
  avgExport: { lo: "ສະເລ່ຍສົ່ງອອກ", en: "Avg Export" },
  exportRatio: { lo: "ອັດຕາສົ່ງອອກ", en: "Export Rate" },
  companies: { lo: "ບໍລິສັດ", en: "Companies" },
  allMinerals: { lo: "ທັງໝົດ", en: "All" },
  allProvinces: { lo: "ທັງໝົດ", en: "All" },
  ton: { lo: "ໂຕນ", en: "T" },
  mine: { lo: "ບໍ່", en: "mines" },
  openPit: { lo: "ຂຸດເປີດ (Open Pit)", en: "Open Pit Mining" },
  underground: { lo: "ຂຸດໃຕ້ດິນ (Underground)", en: "Underground Mining" },
  processing: { lo: "ແປຮູບ (Processing)", en: "Processing" },
  quarry: { lo: "ຂຸດຫີນ (Quarry)", en: "Quarry" },
  alluvial: { lo: "ຂຸດລ່ອງ (Alluvial)", en: "Alluvial Mining" },
  exported: { lo: "ສົ່ງອອກແລ້ວ", en: "Exported" },
  domesticSold: { lo: "ຂາຍພາຍໃນ", en: "Domestic" },
  notSold: { lo: "ຍັງບໍ່ໄດ້ຂາຍ", en: "Not Sold" },
  excellentQuality: { lo: "ດີເລີດ", en: "Excellent" },
  goodQuality: { lo: "ດີ", en: "Good" },
  averageQuality: { lo: "ປານກາງ", en: "Average" },
  lowQuality: { lo: "ຕ່ຳ", en: "Low" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

type ProductionTypeKey =
  | "open-pit"
  | "underground"
  | "processing"
  | "quarry"
  | "alluvial";
type ExportStatusKey = "exported" | "domestic" | "both" | "not-sold";

const MINERAL_OPTIONS = [
  { key: "all", lo: "ທັງໝົດ", en: "All" },
  { key: "gold", lo: "ທອງຄຳ", en: "Gold" },
  { key: "copper", lo: "ທອງແດງ", en: "Copper" },
  { key: "iron", lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
  { key: "coal", lo: "ຖ່ານຫີນ", en: "Coal" },
  { key: "tin", lo: "ແຮ່ດີບຸກ", en: "Tin" },
  { key: "gypsum", lo: "ຫີນກາວ", en: "Gypsum" },
  { key: "bauxite", lo: "ບ໋ອກໄຊ", en: "Bauxite" },
  { key: "potash", lo: "ໂພແທດ", en: "Potash" },
  { key: "cement", lo: "ຊີມັງ", en: "Cement" },
];
const mineralLoToEn: Record<string, string> = {};
MINERAL_OPTIONS.forEach((m) => {
  mineralLoToEn[m.lo] = m.en;
});

const PROVINCES = [
  "ທັງໝົດ",
  "ນະຄອນຫຼວງ",
  "ຫຼວງພະບາງ",
  "ສະຫວັນນະເຂດ",
  "ຈຳປາສັກ",
  "ຄຳມ່ວນ",
  "ວຽງຈັນ",
  "ບໍລິຄຳໄຊ",
  "ຊຽງຂວາງ",
  "ຫົວພັນ",
  "ເຊກອງ",
  "ອັດຕະປື",
];

interface ProductionRow {
  id: number;
  company: string;
  mineral: string;
  quantity: number;
  quality: number;
  moisture: number;
  location: string;
  date: string;
  productionType: ProductionTypeKey;
  exportStatus: ExportStatusKey;
  exportDetail: { lo: string; en: string };
  avgDailyTons: number;
  totalExported: number;
}

interface ProductionActualApiRow {
  id: number;
  companyId?: number | null;
  concessionProjectId?: number | null;
  companyName?: string | null;
  companyProvince?: string | null;
  mineralType?: string | null;
  month?: number | null;
  actualVolume?: string | number | null;
  actual_volume?: string | number | null;
  recordedAt?: string | null;
  recorded_at?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
}

async function fetchProductionActualRows(): Promise<ProductionActualApiRow[]> {
  const res = await fetch("/api/production/actuals", { credentials: "include" });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  const rows = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
  return rows;
}

function mapProductionActualRows(rows: ProductionActualApiRow[]): ProductionRow[] {
  return rows.map((row) => {
    const qty = Number(row.actualVolume ?? row.actual_volume ?? 0) || 0;
    const date = String(row.recordedAt ?? row.recorded_at ?? "").slice(0, 10);
    return {
      id: Number(row.id),
      company:
        row.companyName ||
        (row.companyId != null ? `Company #${row.companyId}` : "—"),
      mineral: row.mineralType || "—",
      quantity: qty,
      quality: 0,
      moisture: 0,
      location: row.companyProvince || "—",
      date: date || "—",
      productionType: "open-pit",
      exportStatus: "not-sold",
      exportDetail: {
        lo: "ຂໍ້ມູນຈາກລາຍງານ production actual",
        en: "From production actual report",
      },
      avgDailyTons: qty,
      totalExported: 0,
    };
  });
}

const dailyProductionData: ProductionRow[] = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantity: 85,
    quality: 92.5,
    moisture: 3.2,
    location: "ແຂວງ ສະຫວັນນະເຂດ",
    date: "2025-03-04",
    productionType: "open-pit",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 62 ໂຕນ ໄປຈີນ + ພາຍໃນ 15 ໂຕນ",
      en: "Exported 62 T to China + Domestic 15 T",
    },
    avgDailyTons: 28,
    totalExported: 62,
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    quantity: 1250,
    quality: 88.3,
    moisture: 4.1,
    location: "ແຂວງ ສະຫວັນນະເຂດ",
    date: "2025-03-04",
    productionType: "open-pit",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 1,180 ໂຕນ ໄປຫວຽດນາມ",
      en: "Exported 1,180 T to Vietnam",
    },
    avgDailyTons: 42,
    totalExported: 1180,
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ",
    quantity: 120,
    quality: 95.1,
    moisture: 2.8,
    location: "ແຂວງ ຄຳມ່ວນ",
    date: "2025-03-04",
    productionType: "underground",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 115 ໂຕນ ໄປເກົາຫຼີໃຕ້",
      en: "Exported 115 T to South Korea",
    },
    avgDailyTons: 40,
    totalExported: 115,
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: 450,
    quality: 78.6,
    moisture: 5.3,
    location: "ແຂວງ ຄຳມ່ວນ",
    date: "2025-03-04",
    productionType: "underground",
    exportStatus: "domestic",
    exportDetail: {
      lo: "ຂາຍພາຍໃນ 420 ໂຕນ ໃຫ້ 2 ໂຮງງານ ວຽງຈັນ",
      en: "Domestic 420 T to 2 factories in Vientiane",
    },
    avgDailyTons: 15,
    totalExported: 0,
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: 3200,
    quality: 65.2,
    moisture: 6.7,
    location: "ແຂວງ ຊຽງຂວາງ",
    date: "2025-03-03",
    productionType: "open-pit",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 2,400 ໂຕນ ໄປຈີນ + ພາຍໃນ 650 ໂຕນ",
      en: "Exported 2,400 T to China + Domestic 650 T",
    },
    avgDailyTons: 107,
    totalExported: 2400,
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຄຳເຟືອງ",
    mineral: "ທອງຄຳ",
    quantity: 65,
    quality: 93.8,
    moisture: 2.5,
    location: "ແຂວງ ບໍລິຄຳໄຊ",
    date: "2025-03-03",
    productionType: "alluvial",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 60 ໂຕນ ໄປໄທ",
      en: "Exported 60 T to Thailand",
    },
    avgDailyTons: 22,
    totalExported: 60,
  },
  {
    id: 7,
    company: "ບໍລິສັດ ທອງຄຳລາວ",
    mineral: "ທອງຄຳ",
    quantity: 78,
    quality: 91.2,
    moisture: 3.0,
    location: "ແຂວງ ຈຳປາສັກ",
    date: "2025-03-03",
    productionType: "alluvial",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 50 ໂຕນ ໄປໄທ + ພາຍໃນ 20 ໂຕນ",
      en: "Exported 50 T to Thailand + Domestic 20 T",
    },
    avgDailyTons: 26,
    totalExported: 50,
  },
  {
    id: 8,
    company: "ລາວ ມິເນີລາວ ກຣຸບ",
    mineral: "ຖ່ານຫີນ",
    quantity: 2800,
    quality: 72.4,
    moisture: 8.2,
    location: "ແຂວງ ຫົວພັນ",
    date: "2025-03-02",
    productionType: "open-pit",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 1,800 ໂຕນ ໄປຫວຽດນາມ + ພາຍໃນ 800 ໂຕນ",
      en: "Exported 1,800 T to Vietnam + Domestic 800 T",
    },
    avgDailyTons: 93,
    totalExported: 1800,
  },
  {
    id: 9,
    company: "ບໍລິສັດ ຊັບພະຍາກອນ",
    mineral: "ຫີນກາວ",
    quantity: 1560,
    quality: 85.7,
    moisture: 4.5,
    location: "ແຂວງ ນະຄອນຫຼວງ",
    date: "2025-03-02",
    productionType: "quarry",
    exportStatus: "domestic",
    exportDetail: {
      lo: "ຂາຍພາຍໃນ 1,500 ໂຕນ ໃຫ້ 4 ໂຮງງານຊີມັງ",
      en: "Domestic 1,500 T to 4 cement factories",
    },
    avgDailyTons: 52,
    totalExported: 0,
  },
  {
    id: 10,
    company: "ບໍລິສັດ ແຮ່ທາດສະອາດ",
    mineral: "ຊີມັງ",
    quantity: 2200,
    quality: 80.3,
    moisture: 5.1,
    location: "ແຂວງ ວຽງຈັນ",
    date: "2025-03-02",
    productionType: "processing",
    exportStatus: "domestic",
    exportDetail: {
      lo: "ຂາຍພາຍໃນ 2,100 ໂຕນ ໃຫ້ 6 ບໍລິສັດກໍ່ສ້າງ",
      en: "Domestic 2,100 T to 6 construction companies",
    },
    avgDailyTons: 73,
    totalExported: 0,
  },
  {
    id: 11,
    company: "ບໍລິສັດ ສະໂນໂກລ ລາວ",
    mineral: "ທອງແດງ",
    quantity: 980,
    quality: 86.9,
    moisture: 3.8,
    location: "ແຂວງ ເຊກອງ",
    date: "2025-03-01",
    productionType: "open-pit",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 950 ໂຕນ ໄປຈີນ",
      en: "Exported 950 T to China",
    },
    avgDailyTons: 33,
    totalExported: 950,
  },
  {
    id: 12,
    company: "ບໍລິສັດ ພູຄຳ ມາຍນິ້ງ",
    mineral: "ບ໋ອກໄຊ",
    quantity: 4100,
    quality: 68.5,
    moisture: 7.0,
    location: "ແຂວງ ສະຫວັນນະເຂດ",
    date: "2025-03-01",
    productionType: "open-pit",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 3,800 ໂຕນ ໄປຈີນ",
      en: "Exported 3,800 T to China",
    },
    avgDailyTons: 137,
    totalExported: 3800,
  },
  {
    id: 13,
    company: "ບໍລິສັດ ວຽງຈັນ ມິເນີລາວ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: 320,
    quality: 81.4,
    moisture: 4.9,
    location: "ແຂວງ ຄຳມ່ວນ",
    date: "2025-03-01",
    productionType: "underground",
    exportStatus: "not-sold",
    exportDetail: {
      lo: "ຍັງບໍ່ໄດ້ຂາຍ — ລໍຖ້າຜົນກວດຫ້ອງທົດລອງ",
      en: "Not sold — awaiting lab test results",
    },
    avgDailyTons: 11,
    totalExported: 0,
  },
  {
    id: 14,
    company: "ບໍລິສັດ ນ້ຳງຽບ ໂກນ",
    mineral: "ຖ່ານຫີນ",
    quantity: 1850,
    quality: 74.1,
    moisture: 7.5,
    location: "ແຂວງ ບໍລິຄຳໄຊ",
    date: "2025-02-28",
    productionType: "open-pit",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 1,200 ໂຕນ ໄປຫວຽດນາມ + ພາຍໃນ 500 ໂຕນ",
      en: "Exported 1,200 T to Vietnam + Domestic 500 T",
    },
    avgDailyTons: 62,
    totalExported: 1200,
  },
  {
    id: 15,
    company: "ບໍລິສັດ ອັດຕະປື ມາຍນິ້ງ",
    mineral: "ໂພແທດ",
    quantity: 3000,
    quality: 82.0,
    moisture: 4.0,
    location: "ແຂວງ ອັດຕະປື",
    date: "2025-03-04",
    productionType: "processing",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 2,800 ໂຕນ ໄປໄທ ແລະ ຫວຽດນາມ",
      en: "Exported 2,800 T to Thailand & Vietnam",
    },
    avgDailyTons: 100,
    totalExported: 2800,
  },
  {
    id: 16,
    company: "ບໍລິສັດ ນ້ຳຊ້ອນ ແຮ່ທາດ",
    mineral: "ທອງແດງ",
    quantity: 680,
    quality: 84.2,
    moisture: 4.3,
    location: "ແຂວງ ຫຼວງພະບາງ",
    date: "2025-03-03",
    productionType: "open-pit",
    exportStatus: "exported",
    exportDetail: {
      lo: "ສົ່ງອອກ 650 ໂຕນ ໄປຈີນ ຜ່ານບໍ່ແຕນ",
      en: "Exported 650 T to China via Boten",
    },
    avgDailyTons: 23,
    totalExported: 650,
  },
];

const avgMiningByMineral = [
  {
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    avgMining: 2850,
    avgExport: 2420,
    exportRate: 85,
    companies: 4,
    color: "#f59e0b",
  },
  {
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    avgMining: 4200,
    avgExport: 3780,
    exportRate: 90,
    companies: 3,
    color: "#d97706",
  },
  {
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    avgMining: 12500,
    avgExport: 9500,
    exportRate: 76,
    companies: 2,
    color: "#4f46e5",
  },
  {
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    avgMining: 8400,
    avgExport: 5200,
    exportRate: 62,
    companies: 2,
    color: "#64748b",
  },
  {
    mineral: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    avgMining: 1350,
    avgExport: 420,
    exportRate: 31,
    companies: 2,
    color: "#7c3aed",
  },
  {
    mineral: "ບ໋ອກໄຊ",
    mineralEn: "Bauxite",
    avgMining: 5500,
    avgExport: 5200,
    exportRate: 95,
    companies: 1,
    color: "#dc2626",
  },
  {
    mineral: "ໂພແທດ",
    mineralEn: "Potash",
    avgMining: 3000,
    avgExport: 2800,
    exportRate: 93,
    companies: 1,
    color: "#16a34a",
  },
  {
    mineral: "ຫີນກາວ",
    mineralEn: "Gypsum",
    avgMining: 4680,
    avgExport: 0,
    exportRate: 0,
    companies: 1,
    color: "#06b6d4",
  },
  {
    mineral: "ຊີມັງ",
    mineralEn: "Cement",
    avgMining: 6600,
    avgExport: 0,
    exportRate: 0,
    companies: 1,
    color: "#94a3b8",
  },
];

const productionByType = [
  {
    type: "open-pit",
    lo: "ຂຸດເປີດ (Open Pit)",
    en: "Open Pit Mining",
    value: 42,
    color: "#4f46e5",
    tonMonth: 28500,
    companies: 8,
  },
  {
    type: "underground",
    lo: "ຂຸດໃຕ້ດິນ (Underground)",
    en: "Underground Mining",
    value: 18,
    color: "#7c3aed",
    tonMonth: 6200,
    companies: 3,
  },
  {
    type: "processing",
    lo: "ແປຮູບ (Processing)",
    en: "Processing Plant",
    value: 22,
    color: "#06b6d4",
    tonMonth: 9600,
    companies: 2,
  },
  {
    type: "quarry",
    lo: "ຂຸດຫີນ (Quarry)",
    en: "Quarry",
    value: 12,
    color: "#f59e0b",
    tonMonth: 4680,
    companies: 1,
  },
  {
    type: "alluvial",
    lo: "ຂຸດລ່ອງ (Alluvial)",
    en: "Alluvial Mining",
    value: 6,
    color: "#10b981",
    tonMonth: 1430,
    companies: 2,
  },
];

function getQualityBadge(quality: number, lang: "lo" | "en") {
  if (quality >= 90)
    return {
      label: t(labels.excellentQuality, lang),
      className: "bg-[#dcfce7] text-[#16a34a]",
    };
  if (quality >= 80)
    return {
      label: t(labels.goodQuality, lang),
      className: "bg-[#dbeafe] text-[#2563eb]",
    };
  if (quality >= 70)
    return {
      label: t(labels.averageQuality, lang),
      className: "bg-[#fef3c7] text-[#d97706]",
    };
  return {
    label: t(labels.lowQuality, lang),
    className: "bg-[#fef2f2] text-[#dc2626]",
  };
}

export const ProductionMonitoringPage = (): JSX.Element => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: apiProductionActuals = [] } = useQuery({
    queryKey: ["/api/production/actuals", "production-monitoring"],
    queryFn: fetchProductionActualRows,
    staleTime: 30_000,
  });
  // Annual plans — used for the real "plan achievement" KPI.
  const { data: apiProductionPlans = [] } = useQuery<
    { plannedVolume?: string | number | null }[]
  >({
    queryKey: ["/api/production/plans", "production-monitoring"],
    queryFn: async () => {
      const res = await fetch("/api/production/plans", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json().catch(() => null);
      return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
    },
    staleTime: 30_000,
  });
  const decideProductionActualMutation = useMutation({
    mutationFn: async ({
      id,
      decision,
    }: {
      id: number;
      decision: "approve" | "reject";
    }) => {
      const res = await fetch(`/api/production/actuals/${id}/decision`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || json?.error || res.statusText);
      }
      return res.json();
    },
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({
        queryKey: ["/api/production/actuals"],
      });
      toast({
        title:
          vars.decision === "approve"
            ? language === "lo"
              ? "ອະນຸມັດລາຍງານ production ແລ້ວ"
              : "Production report approved"
            : language === "lo"
              ? "ປະຕິເສດລາຍງານ production ແລ້ວ"
              : "Production report rejected",
      });
    },
    onError: (err) =>
      toast({
        title:
          language === "lo"
            ? "ບັນທຶກຜົນກວດບໍ່ສຳເລັດ"
            : "Review decision failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive" as any,
      }),
  });
  const pendingProductionActuals = apiProductionActuals.filter(
    (row) =>
      String(row.approvalStatus ?? row.approval_status ?? "")
        .toLowerCase()
        .replace(/\s+/g, "_") === "pending_review",
  );
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  // activeTab removed with the Daily/Monthly/Quality tab strip — the
  // table now renders the daily production rows unconditionally.
  const [searchQuery, setSearchQuery] = useState("");
  const [mineralFilter, setMineralFilter] = useState("all");
  const [provinceFilter, setProvinceFilter] = useState("ທັງໝົດ");
  const [dateFilter, setDateFilter] = useState("");
  // Inline filter panel toggle — mirrors CompanyManagementPage.
  // Wraps the 3 existing filters (mineral / province / date) behind a
  // single ຕົວກອງ button + count badge so the toolbar reads cleaner.
  const [showFilters, setShowFilters] = useState(false);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  // Page-size for the main production records table (0 = show all),
  // matching the Resource Calculation table contract.
  const [prodPageSize, setProdPageSize] = useState(10);
  const [moduleTab, setModuleTab] = useState<
    "monitor" | "plan" | "update" | "quantity"
  >("monitor");
  const [planForm, setPlanForm] = useState({
    company: "",
    project: "",
    mineral: "ທອງຄຳ",
    target: "",
    period: "",
    method: "open-pit",
    province: "ວຽງຈັນ",
    note: "",
  });
  const [planList, setPlanList] = useState<any[]>([]);
  const [updForm, setUpdForm] = useState({
    company: "",
    mineral: "ທອງຄຳ",
    date: "",
    quantity: "",
    quality: "",
    moisture: "",
    prodType: "open-pit",
    note: "",
  });
  const [updList, setUpdList] = useState<any[]>([]);

  const MODULE_TABS = [
    { id: "monitor", lo: "ລາຍງານການຂຸດຄົ້ນ", en: "Mining Report" },
    { id: "plan", lo: "ສ້າງ Mining Plan", en: "Create Mining Plan" },
    { id: "update", lo: "ອັບເດດ Production", en: "Update Production" },
    { id: "quantity", lo: "ລາຍງານປະລິມານແຮ່", en: "Mineral Quantity Report" },
  ];

  const MINING_METHODS = [
    { v: "open-pit", lo: "ຂຸດເປີດ (Open Pit)", en: "Open Pit" },
    { v: "underground", lo: "ຂຸດໃຕ້ດິນ", en: "Underground" },
    { v: "processing", lo: "ແປຮູບ", en: "Processing" },
    { v: "quarry", lo: "ຂຸດຫີນ (Quarry)", en: "Quarry" },
    { v: "alluvial", lo: "ຂຸດລ່ອງ (Alluvial)", en: "Alluvial" },
  ];

  const productionRows = useMemo(() => {
    const mapped = mapProductionActualRows(apiProductionActuals);
    return mapped.length > 0 ? mapped : dailyProductionData;
  }, [apiProductionActuals]);

  const currentData = useMemo(() => {
    let data = productionRows;
    if (searchQuery.trim()) {
      const q = normalizeSearchText(searchQuery);
      data = data.filter(
        (r) =>
          normalizeSearchText(r.company).includes(q) ||
          normalizeSearchText(r.mineral).includes(q) ||
          normalizeSearchText(r.location).includes(q),
      );
    }
    if (mineralFilter !== "all") {
      const mineralOption = MINERAL_OPTIONS.find(
        (m) => m.key === mineralFilter,
      );
      if (mineralOption) {
        data = data.filter((r) => r.mineral === mineralOption.lo);
      }
    }
    if (provinceFilter !== "ທັງໝົດ") {
      data = data.filter((r) => r.location.includes(provinceFilter));
    }
    if (dateFilter) {
      data = data.filter((r) => r.date.startsWith(dateFilter));
    }
    return data;
  }, [productionRows, searchQuery, mineralFilter, provinceFilter, dateFilter]);

  // ── Pagination (mirrors Resource Calculation table) ──────────────────
  const prodTotal = currentData.length;
  const prodShowAll = prodPageSize === 0;
  const prodTotalPages = prodShowAll
    ? 1
    : Math.max(1, Math.ceil(prodTotal / prodPageSize));
  const prodSafePage = Math.min(Math.max(1, pg2), prodTotalPages);
  const prodStart = prodShowAll ? 0 : (prodSafePage - 1) * prodPageSize;
  const prodPageRows = prodShowAll
    ? currentData
    : currentData.slice(prodStart, prodStart + prodPageSize);
  const prodPageNumbers: (number | "...")[] = (() => {
    const tp = prodTotalPages;
    const cur = prodSafePage;
    const out: (number | "...")[] = [];
    if (tp <= 7) {
      for (let i = 1; i <= tp; i++) out.push(i);
    } else {
      out.push(1);
      if (cur > 3) out.push("...");
      for (
        let i = Math.max(2, cur - 1);
        i <= Math.min(tp - 1, cur + 1);
        i++
      )
        out.push(i);
      if (cur < tp - 2) out.push("...");
      out.push(tp);
    }
    return out;
  })();
  const anyProdFilter =
    searchQuery.trim() !== "" ||
    mineralFilter !== "all" ||
    provinceFilter !== "ທັງໝົດ" ||
    dateFilter !== "";
  // Count of "real" filters active (excluding search). Surfaces on the
  // ຕົວກອງ button badge to signal scoped data.
  const activeFilterCount =
    (mineralFilter !== "all" ? 1 : 0) +
    (provinceFilter !== "ທັງໝົດ" ? 1 : 0) +
    (dateFilter !== "" ? 1 : 0);
  const clearProdFilters = () => {
    setSearchQuery("");
    setMineralFilter("all");
    setProvinceFilter("ທັງໝົດ");
    setDateFilter("");
    setPg2(1);
  };

  const getProductionTypeBadge = (type: ProductionTypeKey) => {
    const colorMap: Record<ProductionTypeKey, string> = {
      "open-pit": "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]",
      underground: "bg-[#faf5ff] text-[#7c3aed] border-[#ddd6fe]",
      processing: "bg-[#ecfeff] text-[#0891b2] border-[#a5f3fc]",
      quarry: "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]",
      alluvial: "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]",
    };
    const labelMap: Record<ProductionTypeKey, { lo: string; en: string }> = {
      "open-pit": labels.openPit,
      underground: labels.underground,
      processing: labels.processing,
      quarry: labels.quarry,
      alluvial: labels.alluvial,
    };
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${colorMap[type]}`}
      >
        <PickaxeIcon className="w-2.5 h-2.5" />
        {t(labelMap[type], language)}
      </span>
    );
  };

  const getExportStatusBadge = (status: ExportStatusKey) => {
    const colorMap: Record<ExportStatusKey, string> = {
      exported: "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]",
      domestic: "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]",
      both: "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]",
      "not-sold": "bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348]",
    };
    const labelMap: Record<ExportStatusKey, { lo: string; en: string }> = {
      exported: labels.exported,
      domestic: labels.domesticSold,
      both: { lo: "ພາຍໃນ + ສົ່ງອອກ", en: "Domestic + Export" },
      "not-sold": labels.notSold,
    };
    const iconMap: Record<ExportStatusKey, typeof GlobeIcon> = {
      exported: GlobeIcon,
      domestic: TruckIcon,
      both: TruckIcon,
      "not-sold": InfoIcon,
    };
    const Icon = iconMap[status];
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${colorMap[status]}`}
      >
        <Icon className="w-2.5 h-2.5" />
        {t(labelMap[status], language)}
      </span>
    );
  };

  // ── Real KPIs + per-mineral aggregation from the live actuals/plans ──
  // Falls back to the demo constants below only when there are no actuals.
  const realStats = useMemo(() => {
    const rows = apiProductionActuals;
    if (!rows || rows.length === 0) return null;
    const fmt = (n: number) => Math.round(n).toLocaleString();
    const norm = rows.map((r) => ({
      companyId: r.companyId ?? null,
      cpId: r.concessionProjectId ?? null,
      mineral: (r.mineralType || "—").trim() || "—",
      month: Number(r.month ?? 0) || 0,
      vol: Number(r.actualVolume ?? r.actual_volume ?? 0) || 0,
    }));
    const yearTotal = norm.reduce((a, b) => a + b.vol, 0);
    const monthsSet = new Set(norm.map((r) => r.month).filter((m) => m > 0));
    const latestMonth = monthsSet.size ? Math.max(...monthsSet) : 0;
    const monthTotal = norm
      .filter((r) => r.month === latestMonth)
      .reduce((a, b) => a + b.vol, 0);
    const monthsCount = monthsSet.size || 1;
    const avgMonthly = yearTotal / monthsCount;
    const companies = new Set(norm.map((r) => r.companyId).filter(Boolean)).size;
    const mines =
      new Set(norm.map((r) => r.cpId).filter(Boolean)).size || companies;
    const plannedYear = (apiProductionPlans || []).reduce(
      (a, b) => a + (Number(b.plannedVolume) || 0),
      0,
    );
    const achievement =
      plannedYear > 0 ? Math.round((yearTotal / plannedYear) * 100) : null;

    const kpiCards = [
      { id: "avg-monthly", label: language === "lo" ? "ສະເລ່ຍ/ເດືອນ" : "Avg / Month", value: fmt(avgMonthly), unit: t(labels.ton, language), change: null as string | null, up: true, color: "bg-[#eef2ff] dark:bg-[#312e81]/30", iconColor: "text-[#4f46e5]", icon: PickaxeIcon },
      { id: "production-month", label: t(labels.productionMonth, language), value: fmt(monthTotal), unit: t(labels.ton, language), change: null as string | null, up: true, color: "bg-[#f0fdf4] dark:bg-[#064e3b]/30", iconColor: "text-[#16a34a]", icon: BarChart3Icon },
      { id: "production-year", label: t(labels.productionYear, language), value: fmt(yearTotal), unit: t(labels.ton, language), change: null as string | null, up: true, color: "bg-[#fef3c7] dark:bg-[#78350f]/30", iconColor: "text-[#d97706]", icon: FactoryIcon },
      { id: "plan-achievement", label: language === "lo" ? "ບັນລຸແຜນປີ" : "Plan Achievement", value: achievement != null ? `${achievement}%` : "—", unit: "", change: null as string | null, up: true, color: "bg-[#faf5ff] dark:bg-[#581c87]/30", iconColor: "text-[#7c3aed]", icon: GlobeIcon },
      { id: "active-mines", label: t(labels.activeMines, language), value: String(mines), unit: t(labels.mine, language), change: null as string | null, up: true, color: "bg-[#fef2f2] dark:bg-[#7f1d1d]/30", iconColor: "text-[#dc2626]", icon: MountainIcon },
      { id: "total-companies", label: t(labels.totalCompanies, language), value: String(companies), unit: t(labels.companies, language), change: null as string | null, up: true, color: "bg-[#f0f9ff] dark:bg-[#0c4a6e]/30", iconColor: "text-[#0284c7]", icon: FactoryIcon },
    ];

    const palette = ["#f59e0b", "#d97706", "#4f46e5", "#64748b", "#7c3aed", "#dc2626", "#16a34a", "#06b6d4", "#94a3b8"];
    const byMineral = new Map<string, { vol: number; companies: Set<number> }>();
    for (const r of norm) {
      const e = byMineral.get(r.mineral) ?? { vol: 0, companies: new Set<number>() };
      e.vol += r.vol;
      if (r.companyId != null) e.companies.add(r.companyId);
      byMineral.set(r.mineral, e);
    }
    const miningByMineral = [...byMineral.entries()]
      .map(([mineral, e], i) => ({
        mineral,
        mineralEn: mineral,
        avgMining: Math.round(e.vol / monthsCount),
        avgExport: 0,
        exportRate: 0,
        companies: e.companies.size,
        color: palette[i % palette.length],
      }))
      .sort((a, b) => b.avgMining - a.avgMining)
      .slice(0, 10);

    return { kpiCards, miningByMineral };
  }, [apiProductionActuals, apiProductionPlans, language]);

  const mockKpiCards = [
    {
      id: "production-today",
      label: t(labels.productionToday, language),
      value: "1,250",
      unit: t(labels.ton, language),
      change: "+8.5%",
      up: true,
      color: "bg-[#eef2ff] dark:bg-[#312e81]/30",
      iconColor: "text-[#4f46e5]",
      icon: PickaxeIcon,
    },
    {
      id: "production-month",
      label: t(labels.productionMonth, language),
      value: "38,750",
      unit: t(labels.ton, language),
      change: "+12.3%",
      up: true,
      color: "bg-[#f0fdf4] dark:bg-[#064e3b]/30",
      iconColor: "text-[#16a34a]",
      icon: BarChart3Icon,
    },
    {
      id: "production-year",
      label: t(labels.productionYear, language),
      value: "465,000",
      unit: t(labels.ton, language),
      change: "+5.7%",
      up: true,
      color: "bg-[#fef3c7] dark:bg-[#78350f]/30",
      iconColor: "text-[#d97706]",
      icon: FactoryIcon,
    },
    {
      id: "avg-export-month",
      label: t(labels.avgExportMonth, language),
      value: "29,320",
      unit: t(labels.ton, language),
      change: "+9.1%",
      up: true,
      color: "bg-[#faf5ff] dark:bg-[#581c87]/30",
      iconColor: "text-[#7c3aed]",
      icon: GlobeIcon,
    },
    {
      id: "active-mines",
      label: t(labels.activeMines, language),
      value: "47",
      unit: t(labels.mine, language),
      change: "+2",
      up: true,
      color: "bg-[#fef2f2] dark:bg-[#7f1d1d]/30",
      iconColor: "text-[#dc2626]",
      icon: MountainIcon,
    },
    {
      id: "total-companies",
      label: t(labels.totalCompanies, language),
      value: "16",
      unit: t(labels.companies, language),
      change: "+3" as string | null,
      up: true,
      color: "bg-[#f0f9ff] dark:bg-[#0c4a6e]/30",
      iconColor: "text-[#0284c7]",
      icon: FactoryIcon,
    },
  ];

  const kpiCards = realStats?.kpiCards ?? mockKpiCards;
  const miningByMineral = realStats?.miningByMineral ?? avgMiningByMineral;
  const maxMining = Math.max(...miningByMineral.map((r) => r.avgMining), 1);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="production-monitoring-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-production-monitoring"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbProd, language)}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9]"
              data-testid="text-page-title"
            >
              {t(labels.pageTitle, language)}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {t(labels.pageDesc, language)}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* AI ກວດສອບ */}
            <div className="relative" ref={aiRef}>
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setTrackOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>{language === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 ">
                  2
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              {aiOpen && (
                <div className="absolute left-0 top-full mt-2 w-[340px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
                    <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      {language === "lo" ? "AI ກວດສອບ" : "AI Analysis"}
                    </p>
                  </div>
                  <div className="p-3 flex flex-col gap-2">
                    {[
                      {
                        label:
                          language === "lo"
                            ? "ກວດຄວາມຄົບຖ້ວນ"
                            : "Completeness Check",
                        sub:
                          language === "lo"
                            ? "ກວດສອບຂໍ້ມູນ"
                            : "Data validation",
                        color: "bg-[#f0fdf4]",
                        icon: "✅",
                      },
                      {
                        label:
                          language === "lo"
                            ? "ກວດ Compliance"
                            : "Compliance Check",
                        sub: language === "lo" ? "ຕາມກົດໝາຍ" : "Regulatory",
                        color: "bg-[#fff7ed]",
                        icon: "⚠️",
                      },
                      {
                        label:
                          language === "lo"
                            ? "ວິເຄາະຄວາມສ່ຽງ"
                            : "Risk Analysis",
                        sub: language === "lo" ? "ຄວາມສ່ຽງ" : "Risk assessment",
                        color: "bg-[#fef2f2]",
                        icon: "🔍",
                      },
                      {
                        label:
                          language === "lo" ? "ສັງລວມສະຖານະ" : "Status Summary",
                        sub: language === "lo" ? "ລວມຂໍ້ມູນ" : "Overview",
                        color: "bg-[#eff6ff]",
                        icon: "📊",
                      },
                    ].map((item, i) => (
                      <div
                        key={i}
                        className={`${item.color} dark:bg-[#2d3348] rounded-xl px-3 py-2.5 flex items-center gap-3 cursor-pointer hover:opacity-90`}
                      >
                        <span className="text-base">{item.icon}</span>
                        <div>
                          <p className="text-[12px] font-medium text-[#1e293b] dark:text-white ">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                            {item.sub}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Workflow */}
            <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] text-sm text-[#1e293b] dark:text-white transition-colors">
              <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
              <span>Workflow</span>
            </button>
            {/* ຕິດຕາມ & ມອບໝາຍ */}
            <div className="relative">
              <button
                onClick={() => {
                  setTrackOpen((v) => !v);
                  setAiOpen(false);
                  setIssueOpen(false);
                }}
                className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] text-sm text-[#1e293b] dark:text-white transition-colors"
              >
                <span>
                  {language === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trackOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      {language === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                    </p>
                  </div>
                  <div className="p-3 text-center text-sm text-[#94a3b8] py-4 ">
                    {language === "lo" ? "ບໍ່ມີລາຍການ" : "No items"}
                  </div>
                </div>
              )}
            </div>
            {/* + ເພີ່ມໃໝ່ */}
            <button
              data-testid="button-add-report"
              onClick={() => setModuleTab("update")}
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>
                {language === "lo" ? "ບັນທຶກການຜະລິດແຮ່ທາດ" : "+ Add New"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Module tab bar removed — page now shows only the Mining Report
          (monitor) view. The other view blocks below remain mounted but
          are gated on `moduleTab`, which stays "monitor". */}

      {/* === TAB: ສ້າງ Mining Plan === */}
      {moduleTab === "plan" && (
        <div className="flex flex-col gap-4 p-3 sm:p-6">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5">
            <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white mb-4 ">
              {language === "lo"
                ? "ສ້າງແຜນການຂຸດຄົ້ນໃໝ່"
                : "Create New Mining Plan"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ຊື່ບໍລິສັດ *" : "Company Name *"}
                </label>
                <input
                  value={planForm.company}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, company: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder={
                    language === "lo" ? "ຊື່ບໍລິສັດ..." : "Company name..."
                  }
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ໂຄງການ / ບໍ່ *" : "Project / Mine *"}
                </label>
                <input
                  value={planForm.project}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, project: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder={
                    language === "lo" ? "ຊື່ໂຄງການ..." : "Project name..."
                  }
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ຊະນິດແຮ່ທາດ" : "Mineral Type"}
                </label>
                <select
                  value={planForm.mineral}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, mineral: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                >
                  {MINERAL_OPTIONS.filter((m) => m.key !== "all").map((m) => (
                    <option key={m.key} value={m.lo}>
                      {language === "lo" ? m.lo : m.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo"
                    ? "ເປົ້າໝາຍ (ໂຕນ/ເດືອນ) *"
                    : "Target (Tons/Month) *"}
                </label>
                <NumberInput
                  value={planForm.target}
                  onChange={(v) => setPlanForm({ ...planForm, target: v })}
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ໄລຍະເວລາ (ເດືອນ)" : "Duration (Months)"}
                </label>
                <input
                  type="number"
                  value={planForm.period}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, period: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder="12"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ວິທີການຂຸດຄົ້ນ" : "Mining Method"}
                </label>
                <select
                  value={planForm.method}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, method: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                >
                  {MINING_METHODS.map((m) => (
                    <option key={m.v} value={m.v}>
                      {language === "lo" ? m.lo : m.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ແຂວງ" : "Province"}
                </label>
                <select
                  value={planForm.province}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, province: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                >
                  {PROVINCES.filter((p) => p !== "ທັງໝົດ").map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ໝາຍເຫດ" : "Note"}
                </label>
                <input
                  value={planForm.note}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, note: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() =>
                  setPlanForm({
                    company: "",
                    project: "",
                    mineral: "ທອງຄຳ",
                    target: "",
                    period: "",
                    method: "open-pit",
                    province: "ວຽງຈັນ",
                    note: "",
                  })
                }
                className="px-5 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#334155] text-sm text-[#64748b] "
              >
                {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </button>
              <button
                onClick={() => {
                  if (!planForm.company || !planForm.project) return;
                  setPlanList([
                    ...planList,
                    { ...planForm, id: Date.now(), status: "ກຳລັງດຳເນີນ" },
                  ]);
                  setPlanForm({
                    company: "",
                    project: "",
                    mineral: "ທອງຄຳ",
                    target: "",
                    period: "",
                    method: "open-pit",
                    province: "ວຽງຈັນ",
                    note: "",
                  });
                }}
                className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm flex items-center gap-2"
              >
                <PlusIcon className="w-4 h-4" />
                {language === "lo" ? "ບັນທຶກແຜນ" : "Save Plan"}
              </button>
            </div>
          </div>
          {planList.length > 0 && (
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#334155]">
                <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                  {language === "lo" ? "ລາຍການແຜນທີ່ສ້າງແລ້ວ" : "Created Plans"}{" "}
                  ({planList.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#f8f9fc] dark:bg-[#12141f]">
                    <tr>
                      {[
                        "#",
                        language === "lo" ? "ບໍລິສັດ" : "Company",
                        language === "lo" ? "ໂຄງການ" : "Project",
                        language === "lo" ? "ແຮ່" : "Mineral",
                        language === "lo" ? "ເປົ້າ (T/ເດືອນ)" : "Target T/mo",
                        language === "lo" ? "ໄລຍະ" : "Period",
                        language === "lo" ? "ວິທີ" : "Method",
                        language === "lo" ? "ແຂວງ" : "Province",
                        language === "lo" ? "ສະຖານະ" : "Status",
                        "",
                      ].map((h, i) => (
                        <th
                          key={i}
                          className="text-left px-4 py-2 text-[#64748b] font-medium "
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {planList.map((p, i) => (
                      <tr
                        key={p.id}
                        className="border-t border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                      >
                        <td className="px-4 py-2.5 text-[#94a3b8]">{i + 1}</td>
                        <td className="px-4 py-2.5 font-medium text-[#1e293b] dark:text-white">
                          {p.company}
                        </td>
                        <td className="px-4 py-2.5 text-[#1e293b] dark:text-white">
                          {p.project}
                        </td>
                        <td className="px-4 py-2.5 text-[#4f46e5]">
                          {p.mineral}
                        </td>
                        <td className="px-4 py-2.5 font-medium">
                          {p.target ? Number(p.target).toLocaleString() : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b]">
                          {p.period
                            ? `${p.period} ${language === "lo" ? "ເດືອນ" : "mo"}`
                            : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b]">
                          {MINING_METHODS.find((m) => m.v === p.method)?.[
                            language
                          ] || p.method}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b]">
                          {p.province}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] text-[10px] font-medium">
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            onClick={() =>
                              setPlanList(planList.filter((_, j) => j !== i))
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
          {planList.length === 0 && (
            <p className="text-center text-xs text-[#94a3b8] py-6 ">
              {language === "lo"
                ? "ຍັງບໍ່ມີແຜນ — ສ້າງໄດ້ຈາກຟອມຂ້າງເທິງ"
                : "No plans yet — create from the form above"}
            </p>
          )}
        </div>
      )}

      {/* === TAB: ອັບເດດ Production === */}
      {moduleTab === "update" && (
        <div className="flex flex-col gap-4 p-3 sm:p-6">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5">
            <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white mb-4 ">
              {language === "lo"
                ? "ບັນທຶກຂໍ້ມູນການຜະລິດ"
                : "Record Production Data"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ຊື່ບໍລິສັດ *" : "Company *"}
                </label>
                <input
                  value={updForm.company}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, company: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ຊະນິດແຮ່ທາດ" : "Mineral"}
                </label>
                <select
                  value={updForm.mineral}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, mineral: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                >
                  {MINERAL_OPTIONS.filter((m) => m.key !== "all").map((m) => (
                    <option key={m.key} value={m.lo}>
                      {language === "lo" ? m.lo : m.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ວັນທີ *" : "Date *"}
                </label>
                <input
                  type="date"
                  value={updForm.date}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, date: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ປະລິມານ (ໂຕນ) *" : "Quantity (Tons) *"}
                </label>
                <NumberInput
                  value={updForm.quantity}
                  onChange={(v) => setUpdForm({ ...updForm, quantity: v })}
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ຄຸນນະພາບ (%)" : "Quality (%)"}
                </label>
                <input
                  type="number"
                  value={updForm.quality}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, quality: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder="0.0"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ຄວາມຊຸ່ມ (%)" : "Moisture (%)"}
                </label>
                <input
                  type="number"
                  value={updForm.moisture}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, moisture: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                  placeholder="0.0"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ວິທີການຜະລິດ" : "Production Method"}
                </label>
                <select
                  value={updForm.prodType}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, prodType: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                >
                  {MINING_METHODS.map((m) => (
                    <option key={m.v} value={m.v}>
                      {language === "lo" ? m.lo : m.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94a3b8] mb-1 block ">
                  {language === "lo" ? "ໝາຍເຫດ" : "Note"}
                </label>
                <input
                  value={updForm.note}
                  onChange={(e) =>
                    setUpdForm({ ...updForm, note: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() =>
                  setUpdForm({
                    company: "",
                    mineral: "ທອງຄຳ",
                    date: "",
                    quantity: "",
                    quality: "",
                    moisture: "",
                    prodType: "open-pit",
                    note: "",
                  })
                }
                className="px-5 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#334155] text-sm text-[#64748b] "
              >
                {language === "lo" ? "ລ້າງ" : "Clear"}
              </button>
              <button
                onClick={() => {
                  if (!updForm.company || !updForm.date || !updForm.quantity)
                    return;
                  setUpdList([...updList, { ...updForm, id: Date.now() }]);
                  setUpdForm({
                    company: "",
                    mineral: "ທອງຄຳ",
                    date: "",
                    quantity: "",
                    quality: "",
                    moisture: "",
                    prodType: "open-pit",
                    note: "",
                  });
                }}
                className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm flex items-center gap-2"
              >
                <PlusIcon className="w-4 h-4" />
                {language === "lo" ? "ອັບເດດ" : "Update"}
              </button>
            </div>
          </div>
          {updList.length > 0 ? (
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#334155] flex items-center justify-between">
                <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                  {language === "lo" ? "ລາຍການທີ່ບັນທຶກ" : "Recorded Entries"} (
                  {updList.length})
                </h3>
                <span className="text-xs text-[#94a3b8]">
                  {language === "lo" ? "ລວມ:" : "Total:"}{" "}
                  {updList
                    .reduce((s, r) => s + Number(r.quantity || 0), 0)
                    .toLocaleString()}{" "}
                  T
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#f8f9fc] dark:bg-[#12141f]">
                    <tr>
                      {[
                        "#",
                        language === "lo" ? "ບໍລິສັດ" : "Company",
                        language === "lo" ? "ແຮ່" : "Mineral",
                        language === "lo" ? "ວັນທີ" : "Date",
                        language === "lo" ? "ປະລິມານ (T)" : "Qty (T)",
                        language === "lo" ? "ຄຸນນະພາບ" : "Quality",
                        language === "lo" ? "ຄວາມຊຸ່ມ" : "Moisture",
                        language === "lo" ? "ວິທີ" : "Method",
                        "",
                      ].map((h, i) => (
                        <th
                          key={i}
                          className="text-left px-4 py-2 text-[#64748b] font-medium "
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {updList.map((r, i) => (
                      <tr
                        key={r.id}
                        className="border-t border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                      >
                        <td className="px-4 py-2.5 text-[#94a3b8]">{i + 1}</td>
                        <td className="px-4 py-2.5 font-medium text-[#1e293b] dark:text-white">
                          {r.company}
                        </td>
                        <td className="px-4 py-2.5 text-[#4f46e5]">
                          {r.mineral}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b] font-mono">
                          {r.date}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-[#1e293b] dark:text-white">
                          {Number(r.quantity).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-[#16a34a]">
                          {r.quality ? `${r.quality}%` : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b]">
                          {r.moisture ? `${r.moisture}%` : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748b]">
                          {MINING_METHODS.find((m) => m.v === r.prodType)?.[
                            language
                          ] || r.prodType}
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            onClick={() =>
                              setUpdList(updList.filter((_, j) => j !== i))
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
          ) : (
            <p className="text-center text-xs text-[#94a3b8] py-6 ">
              {language === "lo"
                ? "ຍັງບໍ່ມີຂໍ້ມູນ — ກະລຸນາກອກຂໍ້ມູນໃນຟອມ"
                : "No records yet — fill in the form above"}
            </p>
          )}
        </div>
      )}

      {/* === TAB: ລາຍງານປະລິມານແຮ່ === */}
      {moduleTab === "quantity" && (
        <div className="flex flex-col gap-4 p-3 sm:p-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {miningByMineral.map((row, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-xl p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <MineralImage name={row.mineral} size={22} />
                  <span className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                    {language === "lo" ? row.mineral : row.mineralEn}
                  </span>
                </div>
                <p className="text-lg font-bold text-[#4f46e5] ">
                  {row.avgMining.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-[#94a3b8]">
                    T/{language === "lo" ? "ເດືອນ" : "mo"}
                  </span>
                </p>
                {row.avgExport > 0 && (
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span className="text-[10px] text-[#16a34a] ">
                      Export: {row.avgExport.toLocaleString()} T
                    </span>
                    <span className="text-[10px] text-[#d97706] ">
                      {row.exportRate}%
                    </span>
                  </div>
                )}
                <div className="mt-1.5 w-full h-1.5 bg-[#e2e8f0] dark:bg-[#334155] rounded-full">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round((row.avgMining / maxMining) * 100)}%`,
                      backgroundColor: row.color,
                    }}
                  />
                </div>
                <p className="text-[10px] text-[#94a3b8] mt-1.5">
                  {row.companies} {language === "lo" ? "ບໍລິສັດ" : "companies"}
                </p>
              </div>
            ))}
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#334155]">
              <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                {language === "lo"
                  ? "ລາຍລະອຽດປະລິມານແຮ່ທາດ (ສະເລ່ຍ/ເດືອນ)"
                  : "Mineral Quantity Details (Average/Month)"}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#f8f9fc] dark:bg-[#12141f]">
                  <tr>
                    <th className="text-left px-5 py-3 text-[#64748b] font-medium text-xs ">
                      {language === "lo" ? "ຊະນິດແຮ່" : "Mineral"}
                    </th>
                    <th className="text-right px-5 py-3 text-[#64748b] font-medium text-xs ">
                      {language === "lo"
                        ? "ສະເລ່ຍຂຸດຄົ້ນ (T)"
                        : "Avg Mining (T)"}
                    </th>
                    <th className="text-right px-5 py-3 text-[#64748b] font-medium text-xs ">
                      {language === "lo"
                        ? "ສະເລ່ຍສົ່ງອອກ (T)"
                        : "Avg Export (T)"}
                    </th>
                    <th className="text-right px-5 py-3 text-[#64748b] font-medium text-xs ">
                      {language === "lo" ? "ອັດຕາສົ່ງອອກ" : "Export Rate"}
                    </th>
                    <th className="text-right px-5 py-3 text-[#64748b] font-medium text-xs ">
                      {language === "lo" ? "ບໍລິສັດ" : "Companies"}
                    </th>
                    <th className="px-5 py-3 w-32"></th>
                  </tr>
                </thead>
                <tbody>
                  {miningByMineral.map((row, i) => (
                    <tr
                      key={i}
                      className="border-t border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <MineralImage name={row.mineral} size={20} />
                          <span className="text-xs font-medium text-[#1e293b] dark:text-white ">
                            {language === "lo" ? row.mineral : row.mineralEn}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-[#1e293b] dark:text-white text-xs">
                        {row.avgMining.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right text-xs">
                        {row.avgExport > 0 ? (
                          <span className="text-[#d97706] font-medium">
                            {row.avgExport.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-[#94a3b8]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right text-xs">
                        <span
                          className={`font-medium ${row.exportRate >= 80 ? "text-[#16a34a]" : row.exportRate >= 50 ? "text-[#d97706]" : "text-[#64748b]"}`}
                        >
                          {row.exportRate > 0 ? `${row.exportRate}%` : "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-[#64748b]">
                        {row.companies}
                      </td>
                      <td className="px-5 py-3">
                        <div className="w-full h-2 bg-[#f1f5f9] dark:bg-[#1e293b] rounded-full">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${(row.avgMining / maxMining) * 100}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === TAB: ລາຍງານການຂຸດຄົ້ນ (existing content) === */}
      {moduleTab === "monitor" && (
        <div className="flex flex-col gap-4 p-3 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {kpiCards.map((card) => (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                      {card.label}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-[#f1f5f9] mt-1">
                      {card.value}{" "}
                      <span className="text-xs font-normal text-[#94a3b8]">
                        {card.unit}
                      </span>
                    </p>
                    {card.change && (
                      <div className="flex items-center gap-1 mt-1">
                        {card.up ? (
                          <ArrowUpIcon className="w-3 h-3 text-[#16a34a]" />
                        ) : (
                          <TrendingDownIcon className="w-3 h-3 text-[#dc2626]" />
                        )}
                        <span className="text-xs text-[#16a34a]">
                          {card.change}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className={`p-2 rounded-md ${card.color} shrink-0`}>
                    <card.icon className={`w-4 h-4 ${card.iconColor}`} />
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {pendingProductionActuals.length > 0 && (
            <Card className="p-4 shadow-none border border-[#bfdbfe] bg-[#eff6ff] dark:bg-[#172554]/40 dark:border-[#1d4ed8]">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {language === "lo"
                      ? "ລາຍງານ production ທີ່ລໍຖ້າກວດສອບ"
                      : "Production reports pending review"}
                  </h2>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                    {language === "lo"
                      ? "ລາຍການຈາກ company portal ທີ່ຜູກກັບສຳປະທານແລ້ວ"
                      : "Company portal submissions linked to approved concessions"}
                  </p>
                </div>
                <Badge className="bg-white dark:bg-[#1a1d2e] text-[#2563eb] border border-[#bfdbfe]">
                  {pendingProductionActuals.length}
                </Badge>
              </div>
              <div className="mt-3 grid gap-2">
                {pendingProductionActuals.slice(0, 5).map((row) => {
                  const qty = Number(row.actualVolume ?? row.actual_volume ?? 0) || 0;
                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#dbeafe] bg-white dark:bg-[#1a1d2e] px-3 py-2 dark:bg-[#0f172a]/60 dark:border-[#1e40af]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1e293b] dark:text-white">
                          {row.companyName ||
                            (row.companyId != null
                              ? `Company #${row.companyId}`
                              : "—")}
                        </p>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          {row.mineralType || "—"} · {qty.toLocaleString()}{" "}
                          {language === "lo" ? "ໂຕນ" : "tons"} ·{" "}
                          {String(row.recordedAt ?? row.recorded_at ?? "").slice(
                            0,
                            10,
                          ) || "—"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          disabled={decideProductionActualMutation.isPending}
                          onClick={() =>
                            decideProductionActualMutation.mutate({
                              id: Number(row.id),
                              decision: "approve",
                            })
                          }
                        >
                          <CheckCircle2Icon className="h-3.5 w-3.5" />
                          {language === "lo" ? "ອະນຸມັດ" : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 border-red-200 text-red-700 hover:bg-red-50"
                          disabled={decideProductionActualMutation.isPending}
                          onClick={() =>
                            decideProductionActualMutation.mutate({
                              id: Number(row.id),
                              decision: "reject",
                            })
                          }
                        >
                          <XCircleIcon className="h-3.5 w-3.5" />
                          {language === "lo" ? "ປະຕິເສດ" : "Reject"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card
            className="p-0 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="section-production-table"
          >
            {/* Tab strip (Daily / Monthly / Quality) removed —
                the table now always shows the daily production rows
                with the toolbar filters applied. */}
            <div className="flex flex-col p-5">
              <div className="flex items-center gap-3 flex-wrap">
                {/* Search input — matches /company-management chrome:
                    flex-1 lets it grow, but max-w-md caps the width so
                    it doesn't fill the whole toolbar row and dwarf
                    the filter + download buttons on wide screens. */}
                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <Input
                    placeholder={t(labels.searchPlaceholder, language)}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 bg-[#f8faff] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#334155] text-sm"
                    data-testid="input-search"
                  />
                </div>

                {/* ── Single Filter button ──
                    Wraps the existing 3 dropdowns (mineral / province /
                    date) behind a collapsible panel, matching the
                    company-management pattern. Count badge surfaces
                    when any of them is active. */}
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={`inline-flex items-center gap-1 h-10 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                    activeFilterCount > 0 || showFilters
                      ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                  }`}
                  data-testid="btn-filters"
                  title={language === "lo" ? "ຕົວກອງ" : "Filters"}
                >
                  <FilterIcon className="size-3.5 shrink-0" />
                  <span className="text-xs hidden sm:inline whitespace-nowrap">
                    {language === "lo" ? "ຕົວກອງ" : "Filters"}
                  </span>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                      {activeFilterCount}
                    </span>
                  )}
                  <ChevronDownIcon
                    className={`size-3 transition-transform duration-200 ${
                      showFilters ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <button
                  onClick={() => {
                    const headers = ["#", t(labels.company, language)];
                    const csv = headers.join(",") + "\n";
                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "production_monitoring.csv";
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  }}
                  className="ml-auto flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                  data-testid="button-download-csv"
                >
                  <DownloadIcon className="size-4" />
                  <span>ດາວໂຫຼດ</span>
                </button>
              </div>

              {/* ── Inline filter panel ──
                  grid-rows 0fr↔1fr animation. Holds the same 3 filters
                  that used to live inline (mineral / province / date)
                  plus the Clear-all link. */}
              <div
                className={`grid transition-all duration-300 ease-out ${
                  showFilters
                    ? "grid-rows-[1fr] opacity-100 mt-3"
                    : "grid-rows-[0fr] opacity-0 mt-0"
                }`}
                aria-hidden={!showFilters}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <DropdownFilter
                      value={mineralFilter}
                      onChange={(v) => {
                        setMineralFilter(v);
                        setPg2(1);
                      }}
                      options={MINERAL_OPTIONS.map((m) => ({
                        value: m.key,
                        label: m[language],
                      }))}
                      icon={FilterIcon}
                    />
                    <DropdownFilter
                      value={provinceFilter}
                      onChange={(v) => {
                        setProvinceFilter(v);
                        setPg2(1);
                      }}
                      options={PROVINCES.map((p) => ({ value: p, label: p }))}
                      icon={FilterIcon}
                    />
                    <div className="flex items-center gap-1.5 bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#334155] rounded-lg px-3 py-1.5">
                      <CalendarIcon className="w-4 h-4 text-[#64748b] dark:text-[#94a3b8]" />
                      <input
                        type="date"
                        className="bg-transparent text-sm text-[#202020] dark:text-[#e2e8f0] outline-none cursor-pointer"
                        value={dateFilter}
                        onChange={(e) => {
                          setDateFilter(e.target.value);
                          setPg2(1);
                        }}
                        data-testid="input-date-filter"
                      />
                    </div>
                    {anyProdFilter && (
                      <button
                        onClick={clearProdFilters}
                        className="flex items-center gap-1.5 h-9 px-3 rounded-lg text-[#dc2626] dark:text-[#f87171] text-xs font-semibold transition-colors hover:underline shrink-0"
                        data-testid="button-clear-filters"
                      >
                        <XIcon className="w-3.5 h-3.5" />
                        {language === "lo" ? "ລ້າງທັງໝົດ" : "Clear all"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Table wrapper — match /company-management chrome:
                no horizontal padding so the sticky-right Action
                column actually anchors to the card edge instead of
                getting clipped by an inner gutter. */}
            <div className="w-full overflow-x-auto">
              <table
                className="w-full text-sm"
                data-testid="table-production-monitoring"
              >
                <thead>
                  {/* divide-x adds 1px vertical dividers between
                      columns, whitespace-nowrap keeps multi-syllable
                      Lao headers single-line. The trailing Action <th>
                      is sticky-right with an inset shadow so the
                      column stays pinned while the body scrolls
                      horizontally. */}
                  <tr className="bg-[#f8faff] dark:bg-[#0f111a] border-t border-b border-[#e2e8f0] dark:border-[#334155] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] whitespace-nowrap">
                    <th className="px-3 py-2.5 text-left text-[#64748b] dark:text-[#94a3b8] font-semibold text-[11px] uppercase tracking-wide">
                      #
                    </th>
                    <th className="px-3 py-2 text-left text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.company, language)}
                    </th>
                    <th className="px-3 py-2 text-left text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.mineral, language)}
                    </th>
                    <th className="px-3 py-2 text-right text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.quantity, language)}
                    </th>
                    <th className="px-3 py-2 text-right text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.quality, language)}
                    </th>
                    <th className="px-3 py-2 text-left text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.productionType, language)}
                    </th>
                    <th className="px-3 py-2 text-left text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.exportStatus, language)}
                    </th>
                    <th className="px-3 py-2 text-left text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.location, language)}
                    </th>
                    <th className="px-3 py-2 text-right text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.date, language)}
                    </th>
                    <th className="sticky right-0 z-[2] px-3 py-2 text-center text-[#64748b] dark:text-[#94a3b8] font-medium text-xs w-20 bg-[#f8faff] dark:bg-[#0f111a] shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]">
                      {language === "lo" ? "ຈັດການ" : "Action"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {prodPageRows.map((row, i) => {
                    const qBadge = getQualityBadge(row.quality, language);
                    return (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] last:border-b-0 divide-x divide-[#f1f5f9] dark:divide-[#1e293b] whitespace-nowrap align-middle bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#16192a] transition-colors"
                        data-testid={`row-production-${i}`}
                      >
                        <td className="px-3 py-3 text-[#94a3b8] text-xs">
                          {prodStart + i + 1}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <CompanyAvatar name={row.company} size={26} />
                            <span className="text-[#1e293b] dark:text-[#f1f5f9] text-xs font-medium">
                              {row.company}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5">
                            <MineralImage name={row.mineral} size={18} />
                            <span className="text-[#1e293b] dark:text-[#f1f5f9] text-xs">
                              {language === "lo"
                                ? row.mineral
                                : mineralLoToEn[row.mineral] || row.mineral}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <span className="font-semibold text-[#1e293b] dark:text-[#f1f5f9] text-xs">
                            {row.quantity.toLocaleString()}
                          </span>
                          <span className="text-[10px] text-[#94a3b8] ml-1">
                            (~{row.avgDailyTons} T/
                            {language === "lo" ? "ວັນ" : "day"})
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-xs text-[#1e293b] dark:text-[#f1f5f9]">
                              {row.quality.toFixed(1)}
                            </span>
                            <Badge
                              className={`${qBadge.className} text-[10px] font-normal px-1.5 py-0`}
                            >
                              {qBadge.label}
                            </Badge>
                            <span className="text-[10px] text-[#94a3b8] ml-1">
                              · {t(labels.moisture, language)}:{" "}
                              {row.moisture.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {getProductionTypeBadge(row.productionType)}
                        </td>
                        <td className="px-3 py-3">
                          {/* Export status — chip + tooltip-style
                              detail inline so the row stays single-
                              line. The full detail text moves to a
                              hover title since we can no longer wrap
                              it onto a second line. */}
                          <div className="flex items-center gap-1.5">
                            {getExportStatusBadge(row.exportStatus)}
                            <span
                              className="inline-flex items-center gap-1 text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate max-w-[160px]"
                              title={t(row.exportDetail, language)}
                            >
                              <InfoIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
                              {t(row.exportDetail, language)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-[#64748b] dark:text-[#94a3b8] text-xs">
                          {row.location}
                        </td>
                        <td className="px-3 py-3 text-right text-[#64748b] dark:text-[#94a3b8] text-xs font-mono">
                          {row.date}
                        </td>
                        {/* Sticky-right Action cell. The button uses
                            rounded-xl (12px) per the user spec, and
                            bg-inherit lets the row-level hover bg
                            paint through. */}
                        <td
                          className="sticky right-0 z-[1] px-3 py-3 bg-inherit shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center">
                            <button
                              type="button"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                              aria-label={
                                language === "lo" ? "ຈັດການ" : "Actions"
                              }
                              data-testid={`row-action-${i}`}
                            >
                              <svg
                                className="w-4 h-4"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <circle cx="12" cy="5" r="1.5" />
                                <circle cx="12" cy="12" r="1.5" />
                                <circle cx="12" cy="19" r="1.5" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {currentData.length === 0 && (
                    <tr>
                      <td
                        colSpan={10}
                        className="px-4 py-8 text-center text-sm text-[#94a3b8]"
                        data-testid="text-no-data"
                      >
                        {t(labels.noData, language)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* ── Pagination footer (mirrors Resource Calculation) ── */}
            <div className="px-5 py-3 border-t border-[#e2e8f0] dark:border-[#334155] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
                <PageSizeSelect
                  value={prodPageSize}
                  onChange={(v) => {
                    setProdPageSize(v);
                    setPg2(1);
                  }}
                  data-testid="production-page-size"
                />
                <span className="text-xs sm:text-sm text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                  {language === "lo" ? "ສະແດງ " : "Showing "}
                  {prodTotal === 0 ? 0 : prodShowAll ? 1 : prodStart + 1} -{" "}
                  {prodShowAll
                    ? prodTotal
                    : Math.min(prodStart + prodPageSize, prodTotal)}{" "}
                  {language === "lo" ? "ຈາກ" : "of"} {formatNumber(prodTotal)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPg2((p) => Math.max(1, p - 1))}
                  disabled={prodSafePage <= 1}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  data-testid="button-page-prev"
                >
                  <ChevronLeftIcon className="size-4" />
                </button>
                {prodPageNumbers.map((p, idx) =>
                  p === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      className="w-7 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-xs sm:text-sm text-[#64748b]"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPg2(p as number)}
                      className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-xs sm:text-sm transition-colors ${
                        prodSafePage === p
                          ? "bg-[#4f46e5] text-white"
                          : "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#334155] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      }`}
                      data-testid={`button-page-${p}`}
                    >
                      {p}
                    </button>
                  ),
                )}
                <button
                  onClick={() =>
                    setPg2((p) => Math.min(prodTotalPages, p + 1))
                  }
                  disabled={prodSafePage >= prodTotalPages}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  data-testid="button-page-next"
                >
                  <ChevronRightIcon className="size-4" />
                </button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
