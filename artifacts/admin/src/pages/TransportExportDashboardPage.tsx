import { useState, useMemo, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import {
  TruckIcon,
  FileCheckIcon,
  PackageIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  MapPinIcon,
  GaugeIcon,
  NavigationIcon,
  CircleCheckIcon,
  CircleXIcon,
  WifiOffIcon,
  ParkingCircleIcon,
  WeightIcon,
  SatelliteDishIcon,
  SearchIcon,
  ShipIcon,
  ClockIcon,
  AnchorIcon,
  TrainFrontIcon,
  ArrowRightLeftIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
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
  LineChart,
  Line,
  Legend,
  AreaChart,
  Area,
} from "recharts";

const t = (lang: "lo" | "en", lo: string, en: string) =>
  lang === "lo" ? lo : en;

const KPI_CARDS = [
  {
    id: "total-shipments",
    lo: "ຈຳນວນການຂົນສົ່ງ",
    en: "Total Shipments",
    value: 2148,
    change: "+8.2%",
    up: true,
    icon: ShipIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "active-transports",
    lo: "ການຂົນສົ່ງກຳລັງດຳເນີນ",
    en: "Active Transports",
    value: 342,
    change: "+5.4%",
    up: true,
    icon: TruckIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "export-volume",
    lo: "ປະລິມານສົ່ງອອກ",
    en: "Export Volume",
    value: 245800,
    change: "+9.7%",
    up: true,
    icon: PackageIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    unit: { lo: "ໂຕນ", en: "tons" },
  },
  {
    id: "import-volume",
    lo: "ປະລິມານນຳເຂົ້າ",
    en: "Import Volume",
    value: 58200,
    change: "+3.1%",
    up: true,
    icon: ArrowRightLeftIcon,
    color: "bg-[#faf5ff]",
    iconColor: "text-[#7c3aed]",
    unit: { lo: "ໂຕນ", en: "tons" },
  },
  {
    id: "border-crossings",
    lo: "ຈຳນວນຜ່ານດ່ານ",
    en: "Border Crossings",
    value: 4856,
    change: "+6.3%",
    up: true,
    icon: FileCheckIcon,
    color: "bg-[#ecfdf5]",
    iconColor: "text-[#059669]",
  },
  {
    id: "avg-transit-time",
    lo: "ເວລາຂົນສົ່ງສະເລ່ຍ",
    en: "Avg Transit Time",
    value: 4.2,
    change: "-8.5%",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
    unit: { lo: "ຊົ່ວໂມງ", en: "hours" },
  },
];

const MONTHLY_SHIPMENT_DATA = [
  { month: "Jan", lo: "ມ.ກ.", export: 18500, import: 4200 },
  { month: "Feb", lo: "ກ.ພ.", export: 21200, import: 4800 },
  { month: "Mar", lo: "ມີ.ນ.", export: 19800, import: 5100 },
  { month: "Apr", lo: "ເມ.ສ.", export: 24300, import: 5600 },
  { month: "May", lo: "ພ.ພ.", export: 22100, import: 4900 },
  { month: "Jun", lo: "ມິ.ຖ.", export: 26500, import: 5300 },
  { month: "Jul", lo: "ກ.ລ.", export: 20400, import: 4500 },
  { month: "Aug", lo: "ສ.ຫ.", export: 23800, import: 5200 },
  { month: "Sep", lo: "ກ.ຍ.", export: 25100, import: 4700 },
  { month: "Oct", lo: "ຕ.ລ.", export: 21900, import: 5000 },
  { month: "Nov", lo: "ພ.ຈ.", export: 24700, import: 4600 },
  { month: "Dec", lo: "ທ.ວ.", export: 22500, import: 4300 },
];

const EXPORT_BY_COUNTRY = [
  {
    country: { lo: "ຈີນ", en: "China" },
    value: 145000,
    pct: 59,
    color: "#4f46e5",
  },
  {
    country: { lo: "ຫວຽດນາມ", en: "Vietnam" },
    value: 62000,
    pct: 25,
    color: "#7c3aed",
  },
  {
    country: { lo: "ໄທ", en: "Thailand" },
    value: 38800,
    pct: 16,
    color: "#06b6d4",
  },
];

const EXPORT_BY_MINERAL = [
  { mineral: { lo: "ທອງຄຳ", en: "Gold" }, value: 35, color: "#4f46e5" },
  { mineral: { lo: "ທອງແດງ", en: "Copper" }, value: 28, color: "#7c3aed" },
  { mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" }, value: 20, color: "#06b6d4" },
  { mineral: { lo: "ຖ່ານຫີນ", en: "Coal" }, value: 12, color: "#f59e0b" },
  { mineral: { lo: "ແຮ່ດີບຸກ", en: "Tin" }, value: 5, color: "#10b981" },
];

const TRANSPORT_MODE_DATA = [
  {
    mode: { lo: "ທາງບົກ", en: "Land" },
    value: 68,
    count: 1461,
    color: "#4f46e5",
  },
  {
    mode: { lo: "ທາງນ້ຳ", en: "Water" },
    value: 22,
    count: 473,
    color: "#06b6d4",
  },
  {
    mode: { lo: "ທາງລົດໄຟ", en: "Rail" },
    value: 10,
    count: 214,
    color: "#10b981",
  },
];

const BORDER_CHECKPOINT_DATA = [
  {
    name: { lo: "ດ່ານສະຫວັນ", en: "Savannakhet Checkpoint" },
    vehicles: 1245,
    volume: { lo: "85,400 ໂຕນ", en: "85,400 tons" },
    status: "active",
  },
  {
    name: { lo: "ດ່ານບໍ່ແຕນ", en: "Boten Checkpoint" },
    vehicles: 986,
    volume: { lo: "68,200 ໂຕນ", en: "68,200 tons" },
    status: "active",
  },
  {
    name: { lo: "ດ່ານລາວບາວ", en: "Lao Bao Checkpoint" },
    vehicles: 742,
    volume: { lo: "45,600 ໂຕນ", en: "45,600 tons" },
    status: "active",
  },
  {
    name: { lo: "ດ່ານນາແພງ", en: "Na Pheng Checkpoint" },
    vehicles: 568,
    volume: { lo: "32,100 ໂຕນ", en: "32,100 tons" },
    status: "active",
  },
  {
    name: { lo: "ດ່ານແດນສະຫວັນ", en: "Densavanh Checkpoint" },
    vehicles: 423,
    volume: { lo: "24,800 ໂຕນ", en: "24,800 tons" },
    status: "maintenance",
  },
  {
    name: { lo: "ດ່ານວັງເຕົາ", en: "Vang Tao Checkpoint" },
    vehicles: 312,
    volume: { lo: "18,500 ໂຕນ", en: "18,500 tons" },
    status: "active",
  },
];

const IMPORT_EXPORT_COMPARISON = [
  { month: "Jan", lo: "ມ.ກ.", export: 18500, import: 4200 },
  { month: "Feb", lo: "ກ.ພ.", export: 21200, import: 4800 },
  { month: "Mar", lo: "ມີ.ນ.", export: 19800, import: 5100 },
  { month: "Apr", lo: "ເມ.ສ.", export: 24300, import: 5600 },
  { month: "May", lo: "ພ.ພ.", export: 22100, import: 4900 },
  { month: "Jun", lo: "ມິ.ຖ.", export: 26500, import: 5300 },
  { month: "Jul", lo: "ກ.ລ.", export: 20400, import: 4500 },
  { month: "Aug", lo: "ສ.ຫ.", export: 23800, import: 5200 },
  { month: "Sep", lo: "ກ.ຍ.", export: 25100, import: 4700 },
  { month: "Oct", lo: "ຕ.ລ.", export: 21900, import: 5000 },
  { month: "Nov", lo: "ພ.ຈ.", export: 24700, import: 4600 },
  { month: "Dec", lo: "ທ.ວ.", export: 22500, import: 4300 },
];

const RECENT_SHIPMENTS = [
  {
    id: "SH001",
    company: { lo: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", en: "Lao Gon Co., Ltd" },
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    quantity: "4,500 kg",
    destination: { lo: "ຈີນ", en: "China" },
    date: "2025-12-15",
    mode: { lo: "ທາງບົກ", en: "Land" },
    status: "in-transit",
  },
  {
    id: "SH002",
    company: { lo: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", en: "Lanxang Mineral Lao" },
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    quantity: "12,500 tons",
    destination: { lo: "ຫວຽດນາມ", en: "Vietnam" },
    date: "2025-12-14",
    mode: { lo: "ທາງບົກ", en: "Land" },
    status: "delivered",
  },
  {
    id: "SH003",
    company: { lo: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", en: "Phu Bia Mining" },
    mineral: { lo: "ທອງຄຳ/ທອງແດງ", en: "Gold/Copper" },
    quantity: "8,200 tons",
    destination: { lo: "ຈີນ", en: "China" },
    date: "2025-12-13",
    mode: { lo: "ທາງລົດໄຟ", en: "Rail" },
    status: "delivered",
  },
  {
    id: "SH004",
    company: { lo: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ", en: "AIDC Technology" },
    mineral: { lo: "ແຮ່ດີບຸກ", en: "Tin" },
    quantity: "3,800 tons",
    destination: { lo: "ໄທ", en: "Thailand" },
    date: "2025-12-12",
    mode: { lo: "ທາງນ້ຳ", en: "Water" },
    status: "pending",
  },
  {
    id: "SH005",
    company: { lo: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", en: "Lao Minerals Ltd" },
    mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
    quantity: "45,000 tons",
    destination: { lo: "ຈີນ", en: "China" },
    date: "2025-12-11",
    mode: { lo: "ທາງບົກ", en: "Land" },
    status: "delivered",
  },
  {
    id: "SH006",
    company: { lo: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", en: "Sino Lao Mining" },
    mineral: { lo: "ຖ່ານຫີນ", en: "Coal" },
    quantity: "28,000 tons",
    destination: { lo: "ຫວຽດນາມ", en: "Vietnam" },
    date: "2025-12-10",
    mode: { lo: "ທາງບົກ", en: "Land" },
    status: "in-transit",
  },
  {
    id: "SH007",
    company: { lo: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ", en: "Sepon Gold" },
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    quantity: "2,100 kg",
    destination: { lo: "ໄທ", en: "Thailand" },
    date: "2025-12-09",
    mode: { lo: "ທາງນ້ຳ", en: "Water" },
    status: "pending",
  },
  {
    id: "SH008",
    company: { lo: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ", en: "Savannakhet Mine Co." },
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    quantity: "9,600 tons",
    destination: { lo: "ຈີນ", en: "China" },
    date: "2025-12-08",
    mode: { lo: "ທາງລົດໄຟ", en: "Rail" },
    status: "delivered",
  },
  {
    id: "SH009",
    company: { lo: "ບໍລິສັດ ຄຳເຟືອງ ມາຍນິ້ງ", en: "Khamfeuang Mining" },
    mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
    quantity: "15,400 tons",
    destination: { lo: "ຈີນ", en: "China" },
    date: "2025-12-07",
    mode: { lo: "ທາງບົກ", en: "Land" },
    status: "delivered",
  },
  {
    id: "SH010",
    company: { lo: "ບໍລິສັດ ແຮ່ທາດສະອາດ", en: "Clean Minerals Co." },
    mineral: { lo: "ແຮ່ດີບຸກ", en: "Tin" },
    quantity: "5,200 tons",
    destination: { lo: "ໄທ", en: "Thailand" },
    date: "2025-12-06",
    mode: { lo: "ທາງນ້ຳ", en: "Water" },
    status: "in-transit",
  },
];

const RANKING_TRANSPORT_VOLUME = [
  {
    rank: 1,
    name: { lo: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", en: "Lao Gon Co., Ltd" },
    value: "45,200",
  },
  {
    rank: 2,
    name: { lo: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", en: "Lanxang Mineral Lao" },
    value: "38,900",
  },
  {
    rank: 3,
    name: { lo: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", en: "Phu Bia Mining" },
    value: "32,100",
  },
  {
    rank: 4,
    name: { lo: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", en: "Lao Minerals Ltd" },
    value: "28,500",
  },
  {
    rank: 5,
    name: { lo: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", en: "Sino Lao Mining" },
    value: "25,800",
  },
  {
    rank: 6,
    name: { lo: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ", en: "Sepon Gold" },
    value: "22,300",
  },
  {
    rank: 7,
    name: { lo: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ", en: "Savannakhet Mine" },
    value: "18,600",
  },
  {
    rank: 8,
    name: { lo: "ບໍລິສັດ ຄຳເຟືອງ ມາຍນິ້ງ", en: "Khamfeuang Mining" },
    value: "15,400",
  },
];

const SAFETY_ALERTS = [
  {
    id: "A001",
    type: "gps-removed",
    vehicle: "ນວ 6789",
    company: { lo: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ", en: "Savannakhet Mine" },
    time: "14:32",
    date: "2025-12-15",
    severity: "high",
  },
  {
    id: "A002",
    type: "overweight",
    vehicle: "ຈປ 3456",
    company: { lo: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", en: "Lao Minerals Ltd" },
    time: "09:15",
    date: "2025-12-15",
    severity: "high",
  },
  {
    id: "A003",
    type: "long-parking",
    vehicle: "ສວ 8901",
    company: { lo: "ບໍລິສັດ ແຮ່ທາດສະອາດ", en: "Clean Minerals Co." },
    time: "11:48",
    date: "2025-12-14",
    severity: "medium",
  },
  {
    id: "A004",
    type: "gps-removed",
    vehicle: "ນວ 4567",
    company: { lo: "ບໍລິສັດ ຄຳເຟືອງ ມາຍນິ້ງ", en: "Khamfeuang Mining" },
    time: "16:05",
    date: "2025-12-14",
    severity: "high",
  },
  {
    id: "A005",
    type: "overweight",
    vehicle: "ນວ 1234",
    company: { lo: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", en: "Lao Gon Co., Ltd" },
    time: "08:22",
    date: "2025-12-14",
    severity: "high",
  },
  {
    id: "A006",
    type: "long-parking",
    vehicle: "ຈປ 9012",
    company: { lo: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", en: "Phu Bia Mining" },
    time: "22:30",
    date: "2025-12-13",
    severity: "medium",
  },
];

const createFormatVolume = (lang: "lo" | "en") => (val: number) => {
  if (val >= 1000000)
    return `${(val / 1000000).toFixed(1)}${lang === "lo" ? "ລ" : "M"}`;
  if (val >= 1000)
    return `${(val / 1000).toFixed(0)}${lang === "lo" ? "ພ" : "K"}`;
  return val.toLocaleString();
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-lg p-3">
        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mb-1">
          {label}
        </p>
        {payload.map((p: any, i: number) => (
          <p
            key={i}
            className="text-sm font-semibold"
            style={{ color: p.color }}
          >
            {p.name}:{" "}
            {(() => {
              const x = Number(String(p.value).replace(/,/g, ""));
              return String(p.value).trim() !== "" && Number.isFinite(x)
                ? x.toLocaleString()
                : p.value;
            })()}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export const TransportExportDashboardPage = (): JSX.Element => {
  const { language } = useLanguage();
  const [shipmentPage, setShipmentPage] = useState(0);
  const [shipmentFilter, setShipmentFilter] = useState("");
  const [colVis, setColVis] = useState({
    mineral: true,
    destination: true,
    mode: true,
    date: true,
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
  const formatVolume = useMemo(() => createFormatVolume(language), [language]);
  const pageSize = 8;

  const filteredShipments = useMemo(() => {
    if (!shipmentFilter) return RECENT_SHIPMENTS;
    const lower = normalizeSearchText(shipmentFilter);
    return RECENT_SHIPMENTS.filter(
      (s) =>
        normalizeSearchText(s.company[language]).includes(lower) ||
        normalizeSearchText(s.mineral[language]).includes(lower) ||
        normalizeSearchText(s.id).includes(lower),
    );
  }, [shipmentFilter, language]);

  const pagedShipments = useMemo(() => {
    const start = shipmentPage * pageSize;
    return filteredShipments.slice(start, start + pageSize);
  }, [shipmentPage, filteredShipments]);

  const totalShipmentPages = Math.ceil(filteredShipments.length / pageSize);
  const totalExportVolume = EXPORT_BY_COUNTRY.reduce((s, d) => s + d.value, 0);

  const statusConfig: Record<string, { lo: string; en: string; cls: string }> =
    {
      delivered: {
        lo: "ສົ່ງແລ້ວ",
        en: "Delivered",
        cls: "bg-[#dcfce7] text-[#16a34a]",
      },
      "in-transit": {
        lo: "ກຳລັງສົ່ງ",
        en: "In Transit",
        cls: "bg-[#eef2ff] text-[#4f46e5]",
      },
      pending: {
        lo: "ລໍຖ້າ",
        en: "Pending",
        cls: "bg-[#fff7ed] text-[#ea580c]",
      },
    };

  const alertTypeConfig: Record<
    string,
    {
      lo: string;
      en: string;
      icon: typeof WifiOffIcon;
      color: string;
      bgColor: string;
    }
  > = {
    "gps-removed": {
      lo: "GPS ຖືກຖອດ",
      en: "GPS Removed",
      icon: WifiOffIcon,
      color: "text-[#dc2626]",
      bgColor: "bg-[#fef2f2]",
    },
    "long-parking": {
      lo: "ຈອດດົນເກີນ",
      en: "Extended Parking",
      icon: ParkingCircleIcon,
      color: "text-[#d97706]",
      bgColor: "bg-[#fef3c7]",
    },
    overweight: {
      lo: "ນ້ຳໜັກເກີນ",
      en: "Overweight",
      icon: WeightIcon,
      color: "text-[#dc2626]",
      bgColor: "bg-[#fef2f2]",
    },
  };

  const checkpointStatusConfig: Record<
    string,
    { lo: string; en: string; cls: string }
  > = {
    active: {
      lo: "ເປີດໃຊ້ງານ",
      en: "Active",
      cls: "bg-[#dcfce7] text-[#16a34a]",
    },
    maintenance: {
      lo: "ປິດປັບປຸງ",
      en: "Maintenance",
      cls: "bg-[#fff7ed] text-[#ea580c]",
    },
  };

  return (
    <div className="pt-[64px] bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-transport"
        >
          <span>{t(language, "ໜ້າຫຼັກ", "Home")}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] dark:text-[#818cf8] font-medium">
            {t(language, "ການຂົນສົ່ງ ແລະ ການສົ່ງອອກ", "Transport & Export")}
          </span>
        </nav>
        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9]"
          data-testid="text-page-title"
        >
          {t(language, "ການຂົນສົ່ງ ແລະ ການສົ່ງອອກ", "Transport & Export")}
        </h1>
        <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
          {t(
            language,
            "ພາບລວມການຂົນສົ່ງ ແລະ ການສົ່ງອອກແຮ່ທາດ ລາຍໂຄງການ",
            "Overview of mineral transport and export operations by project",
          )}
        </p>
      </div>

      <main className="flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col gap-6 p-6 pt-1 pb-4">
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
            data-testid="kpi-cards-transport"
          >
            {KPI_CARDS.map((card) => (
              <Card
                key={card.id}
                className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className={`${card.color} rounded-lg p-2.5`}>
                    <card.icon className={`size-5 ${card.iconColor}`} />
                  </div>
                  <div
                    className={`flex items-center gap-1 text-xs font-semibold ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.up ? (
                      <TrendingUpIcon className="size-3.5" />
                    ) : (
                      <TrendingDownIcon className="size-3.5" />
                    )}
                    {card.change}
                  </div>
                </div>
                <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-2xl">
                  {card.value.toLocaleString()}
                  {card.unit && (
                    <span className="text-sm font-normal text-[#64748b] dark:text-[#94a3b8] ml-1">
                      {card.unit[language]}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {card[language]}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="chart-monthly-shipment"
            >
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  {t(
                    language,
                    "ປະລິມານການຂົນສົ່ງລາຍເດືອນ",
                    "Monthly Shipment Volume",
                  )}
                </h3>
              </div>
              <div className="flex items-center gap-4 mb-3 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <div className="size-2.5 rounded-full bg-[#4f46e5]" />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(language, "ສົ່ງອອກ", "Export")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="size-2.5 rounded-full bg-[#06b6d4]" />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(language, "ນຳເຂົ້າ", "Import")}
                  </span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={MONTHLY_SHIPMENT_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey={language === "lo" ? "lo" : "month"}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    tickFormatter={formatVolume}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="export"
                    fill="#4f46e580"
                    stroke="#4f46e5"
                    name={t(language, "ສົ່ງອອກ", "Export")}
                  />
                  <Area
                    type="monotone"
                    dataKey="import"
                    fill="#06b6d480"
                    stroke="#06b6d4"
                    name={t(language, "ນຳເຂົ້າ", "Import")}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="chart-import-export-comparison"
            >
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  {t(
                    language,
                    "ປຽບທຽບນຳເຂົ້າ ແລະ ສົ່ງອອກ",
                    "Import vs Export Comparison",
                  )}
                </h3>
              </div>
              <div className="flex items-center gap-4 mb-3 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <div className="size-2.5 rounded-full bg-[#4f46e5]" />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(language, "ສົ່ງອອກ", "Export")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="size-2.5 rounded-full bg-[#f59e0b]" />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(language, "ນຳເຂົ້າ", "Import")}
                  </span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={IMPORT_EXPORT_COMPARISON}
                  barSize={14}
                  barGap={2}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey={language === "lo" ? "lo" : "month"}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    tickFormatter={formatVolume}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="export"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                    name={t(language, "ສົ່ງອອກ", "Export")}
                  />
                  <Bar
                    dataKey="import"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                    name={t(language, "ນຳເຂົ້າ", "Import")}
                  />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="chart-export-by-country"
            >
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  {t(language, "ສົ່ງອອກຕາມປະເທດ", "Export by Destination")}
                </h3>
                <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                  {totalExportVolume.toLocaleString()}{" "}
                  {t(language, "ໂຕນ", "tons")}
                </Badge>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={EXPORT_BY_COUNTRY} barSize={40}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey={`country.${language}`}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <YAxis
                    tickFormatter={formatVolume}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="value"
                    name={t(language, "ປະລິມານ", "Volume")}
                    radius={[4, 4, 0, 0]}
                  >
                    {EXPORT_BY_COUNTRY.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 mt-3">
                {EXPORT_BY_COUNTRY.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm text-[#202020] dark:text-[#e2e8f0]">
                        {item.country[language]}
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                      {item.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="chart-export-by-mineral"
            >
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  {t(language, "ແຮ່ທາດສົ່ງອອກຫຼັກ", "Top Export Minerals")}
                </h3>
              </div>
              <div className="flex justify-center">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={EXPORT_BY_MINERAL}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={85}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {EXPORT_BY_MINERAL.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                {EXPORT_BY_MINERAL.map((item, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {item.mineral[language]}
                    </span>
                    <span className="text-xs font-semibold text-[#202020] dark:text-[#e2e8f0] ml-auto">
                      {item.value}%
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="chart-transport-mode"
            >
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  {t(
                    language,
                    "ການຂົນສົ່ງຕາມປະເພດ",
                    "Transport Mode Breakdown",
                  )}
                </h3>
              </div>
              <div className="flex justify-center">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={TRANSPORT_MODE_DATA}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={85}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {TRANSPORT_MODE_DATA.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col gap-3 mt-3">
                {TRANSPORT_MODE_DATA.map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div
                      className="size-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-[#202020] dark:text-[#e2e8f0] min-w-0">
                      {item.mode[language]}
                    </span>
                    <div className="flex-1 h-2 bg-[#f1f5f9] dark:bg-[#2a2d45] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${item.value}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#202020] dark:text-[#e2e8f0] whitespace-nowrap">
                      {item.value}% ({formatNumber(item.count)})
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div
            className="flex flex-col gap-2"
            data-testid="section-border-checkpoints"
          >
            <h2 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg">
              {t(language, "ກິດຈະກຳດ່ານຊາຍແດນ", "Border Checkpoint Activity")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {BORDER_CHECKPOINT_DATA.map((cp, i) => (
                <Card
                  key={i}
                  className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                  data-testid={`card-checkpoint-${i}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="bg-[#eef2ff] rounded-lg p-2">
                        <MapPinIcon className="size-4 text-[#4f46e5]" />
                      </div>
                      <h4 className="font-semibold text-[#202020] dark:text-[#e2e8f0] text-sm">
                        {cp.name[language]}
                      </h4>
                    </div>
                    <Badge
                      className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${checkpointStatusConfig[cp.status]?.cls}`}
                    >
                      {checkpointStatusConfig[cp.status][language]}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {t(language, "ຈຳນວນລົດ", "Vehicles")}
                      </p>
                      <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg">
                        {cp.vehicles.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {t(language, "ປະລິມານ", "Volume")}
                      </p>
                      <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg">
                        {cp.volume[language]}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <div
            className="flex flex-col gap-2"
            data-testid="section-company-rankings"
          >
            <h2 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg">
              {t(
                language,
                "ອັນດັບບໍລິສັດ - ປະລິມານຂົນສົ່ງ",
                "Company Rankings - Transport Volume",
              )}
            </h2>
            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="card-ranking-transport-volume"
            >
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-sm">
                  {t(
                    language,
                    "ບໍລິສັດທີ່ຂົນສົ່ງແຮ່ທາດໄດ້ຫຼາຍທີ່ສຸດ",
                    "Top Companies by Transport Volume",
                  )}
                </h3>
                <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                  {t(
                    language,
                    `ອັນດັບ ${RANKING_TRANSPORT_VOLUME.length}`,
                    `Top ${RANKING_TRANSPORT_VOLUME.length}`,
                  )}
                </Badge>
              </div>
              <div className="flex flex-col gap-0">
                {RANKING_TRANSPORT_VOLUME.map((item) => {
                  const maxVal = 45200;
                  const numVal = parseInt(item.value.replace(/,/g, ""));
                  const pct = (numVal / maxVal) * 100;
                  return (
                    <div
                      key={item.rank}
                      className="flex items-center gap-3 py-2.5 border-b border-[#f1f5f9] dark:border-[#2a2d45] last:border-b-0"
                      data-testid={`row-ranking-${item.rank}`}
                    >
                      <span
                        className={`flex items-center justify-center size-6 rounded-full text-xs font-bold shrink-0 ${
                          item.rank <= 3
                            ? "bg-[#4f46e5] text-white"
                            : "bg-[#f1f5f9] dark:bg-[#2a2d45] text-[#64748b] dark:text-[#94a3b8]"
                        }`}
                      >
                        {item.rank}
                      </span>
                      <span className="text-sm text-[#202020] dark:text-[#e2e8f0] min-w-0 w-48 shrink-0 truncate">
                        {item.name[language]}
                      </span>
                      <div className="flex-1 h-2 bg-[#f1f5f9] dark:bg-[#2a2d45] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#4f46e5] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-semibold px-2 py-0.5 no-default-hover-elevate no-default-active-elevate whitespace-nowrap">
                        {item.value} {t(language, "ໂຕນ", "tons")}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div
            className="flex flex-col gap-2"
            data-testid="section-recent-shipments"
          >
            <h2 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg">
              {t(
                language,
                "ການຕິດຕາມການຂົນສົ່ງຫຼ້າສຸດ",
                "Recent Shipment Tracking",
              )}
            </h2>
            <div className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d45] flex items-center gap-3 flex-wrap">
                <span className="text-xs text-[#94a3b8]">
                  {formatNumber(filteredShipments.length)} {t(language, "ລາຍການ", "items")}
                </span>
                <div className="flex items-center gap-2 bg-[#f8fafc] dark:bg-[#161829] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-lg px-3 py-1.5 flex-1 min-w-[180px] max-w-[300px]">
                  <SearchIcon className="size-4 text-[#64748b] dark:text-[#94a3b8]" />
                  <input
                    type="text"
                    placeholder={t(
                      language,
                      "ຄົ້ນຫາ ບໍລິສັດ / ແຮ່ທາດ...",
                      "Search company / mineral...",
                    )}
                    className="bg-transparent text-sm text-[#202020] dark:text-[#e2e8f0] outline-none w-full"
                    value={shipmentFilter}
                    onChange={(e) => {
                      setShipmentFilter(e.target.value);
                      setShipmentPage(0);
                    }}
                    data-testid="input-shipment-filter"
                  />
                </div>
                <div className="relative" ref={colSetRef}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b]"
                    onClick={() => setShowColSet((p) => !p)}
                  >
                    <SlidersHorizontalIcon className="size-4" />
                    <span className="hidden sm:inline text-xs">ຖັນ</span>
                  </Button>
                  {showColSet && (
                    <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl z-50 py-2 shadow-lg">
                      {(
                        [
                          "mineral",
                          "destination",
                          "mode",
                          "date",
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
                          <span className="text-sm text-[#1e293b] dark:text-white">
                            {
                              {
                                mineral: "ແຮ່ທາດ",
                                destination: "ປາຍທາງ",
                                mode: "ວິທີ",
                                date: "ວັນທີ",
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
                <table className="w-full" data-testid="table-recent-shipments">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45] bg-[#f8fafc] dark:bg-[#141625]">
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs w-10">
                        ລຳດັບ
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                        ID
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                        {t(language, "ບໍລິສັດ", "Company")}
                      </th>
                      {colVis.mineral && (
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                          {t(language, "ແຮ່ທາດ", "Mineral")}
                        </th>
                      )}
                      <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                        {t(language, "ປະລິມານ", "Quantity")}
                      </th>
                      {colVis.destination && (
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                          {t(language, "ປາຍທາງ", "Destination")}
                        </th>
                      )}
                      {colVis.mode && (
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                          {t(language, "ວິທີຂົນສົ່ງ", "Mode")}
                        </th>
                      )}
                      {colVis.date && (
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                          {t(language, "ວັນທີ", "Date")}
                        </th>
                      )}
                      {colVis.status && (
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                          {t(language, "ສະຖານະ", "Status")}
                        </th>
                      )}
                      <th className="px-4 py-3 text-center font-normal text-[#64748b] text-xs">
                        ຈັດການ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedShipments.map((row, idx) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2033] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                        data-testid={`row-shipment-${row.id}`}
                      >
                        <td className="px-4 py-3 text-[#94a3b8] text-xs">
                          {shipmentPage * pageSize + idx + 1}
                        </td>
                        <td className="px-4 py-3 text-sm text-[#4f46e5] font-semibold">
                          {row.id}
                        </td>
                        <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                          {row.company[language]}
                        </td>
                        {colVis.mineral && (
                          <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.mineral[language]}
                          </td>
                        )}
                        <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                          {formatNumber(row.quantity)}
                        </td>
                        {colVis.destination && (
                          <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.destination[language]}
                          </td>
                        )}
                        {colVis.mode && (
                          <td className="px-4 py-3">
                            <Badge className="bg-[#f1f5f9] dark:bg-[#2a2d45] text-[#64748b] text-xs font-normal px-2 py-0.5">
                              {row.mode[language]}
                            </Badge>
                          </td>
                        )}
                        {colVis.date && (
                          <td className="px-4 py-3 text-sm text-[#64748b]">
                            {row.date}
                          </td>
                        )}
                        {colVis.status && (
                          <td className="px-4 py-3">
                            <Badge
                              className={`text-xs font-normal px-2 py-0.5 ${statusConfig[row.status]?.cls}`}
                              data-testid={`badge-shipment-status-${row.id}`}
                            >
                              {statusConfig[row.status][language]}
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
                              <span>ເບິ່ງ</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                            >
                              <PencilIcon className="w-3 h-3" />
                              <span>ແກ້ໄຂ</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                            >
                              <Trash2Icon className="w-3 h-3" />
                              <span>ລຶບ</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2a2d45] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredShipments.length > 0 ? shipmentPage * pageSize + 1 : 0}–${Math.min((shipmentPage + 1) * pageSize, filteredShipments.length)} ຈາກ ${formatNumber(filteredShipments.length)} ລາຍການ`}</span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    disabled={shipmentPage === 0}
                    onClick={() => setShipmentPage((p) => Math.max(0, p - 1))}
                    data-testid="button-shipment-prev-page"
                  >
                    <ChevronLeftIcon className="size-4" />
                  </Button>
                  {Array.from(
                    { length: Math.max(1, totalShipmentPages) },
                    (_, i) => i,
                  ).map((p) => (
                    <Button
                      key={p}
                      variant={p === shipmentPage ? "default" : "outline"}
                      size="icon"
                      className={`size-8 rounded-lg text-xs ${p === shipmentPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                      onClick={() => setShipmentPage(p)}
                    >
                      {p + 1}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    disabled={shipmentPage >= totalShipmentPages - 1}
                    onClick={() =>
                      setShipmentPage((p) =>
                        Math.min(totalShipmentPages - 1, p + 1),
                      )
                    }
                    data-testid="button-shipment-next-page"
                  >
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div
            className="flex flex-col gap-2"
            data-testid="section-safety-alerts"
          >
            <h2 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg">
              {t(
                language,
                "ມາດຕະການຄວາມປອດໄພ ແລະ ການແຈ້ງເຕືອນ",
                "Safety Measures & Alerts",
              )}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-2">
              <Card
                className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                data-testid="card-gps-active"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-[#f0fdf4] rounded-lg p-2.5">
                    <SatelliteDishIcon className="size-5 text-[#16a34a]" />
                  </div>
                  <div>
                    <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-xl">
                      8
                    </p>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {t(language, "GPS ເຄື່ອງປົກກະຕິ", "GPS Active")}
                    </p>
                  </div>
                </div>
              </Card>
              <Card
                className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                data-testid="card-gps-inactive"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-[#fef2f2] rounded-lg p-2.5">
                    <WifiOffIcon className="size-5 text-[#dc2626]" />
                  </div>
                  <div>
                    <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-xl">
                      2
                    </p>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {t(language, "GPS ຜິດປົກກະຕິ", "GPS Inactive")}
                    </p>
                  </div>
                </div>
              </Card>
              <Card
                className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                data-testid="card-total-alerts"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-[#fff7ed] rounded-lg p-2.5">
                    <ShieldAlertIcon className="size-5 text-[#ea580c]" />
                  </div>
                  <div>
                    <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-xl">
                      {SAFETY_ALERTS.length}
                    </p>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {t(language, "ການແຈ້ງເຕືອນທັງໝົດ", "Total Alerts")}
                    </p>
                  </div>
                </div>
              </Card>
            </div>

            <Card className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none">
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  {t(language, "ລາຍການແຈ້ງເຕືອນ", "Alert List")}
                </h3>
                <Badge className="bg-[#fff7ed] text-[#ea580c] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                  {formatNumber(SAFETY_ALERTS.length)} {t(language, "ລາຍການ", "items")}
                </Badge>
              </div>
              <div className="flex flex-col gap-3">
                {SAFETY_ALERTS.map((alert) => {
                  const config = alertTypeConfig[alert.type];
                  const AlertIcon = config.icon;
                  return (
                    <div
                      key={alert.id}
                      className="flex items-center gap-3 p-3 rounded-lg border border-[#f1f5f9] dark:border-[#2a2d45] bg-[#f8faff] dark:bg-[#161829]"
                      data-testid={`alert-item-${alert.id}`}
                    >
                      <div
                        className={`${config.bgColor} rounded-lg p-2 shrink-0`}
                      >
                        <AlertIcon className={`size-4 ${config.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            className={`${config.bgColor} ${config.color} text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate`}
                          >
                            {config[language]}
                          </Badge>
                          <Badge
                            className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${
                              alert.severity === "high"
                                ? "bg-[#fef2f2] text-[#dc2626]"
                                : "bg-[#fef3c7] text-[#d97706]"
                            }`}
                          >
                            {alert.severity === "high"
                              ? t(language, "ສູງ", "High")
                              : t(language, "ປານກາງ", "Medium")}
                          </Badge>
                        </div>
                        <p className="text-sm text-[#202020] dark:text-[#e2e8f0] mt-1">
                          {t(language, "ລົດ", "Vehicle")}{" "}
                          <span className="font-semibold">{alert.vehicle}</span>{" "}
                          — {alert.company[language]}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          {alert.date}
                        </p>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          {alert.time}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};
