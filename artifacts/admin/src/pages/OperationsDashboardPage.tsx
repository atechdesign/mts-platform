import { useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ActivityIcon,
  AlertTriangleIcon,
  ClockIcon,
  MapPinIcon,
  UsersIcon,
  WrenchIcon,
  ShieldCheckIcon,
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
  Legend,
} from "recharts";

const labels = {
  pageTitle: { lo: "ແດສບອດການດຳເນີນງານ", en: "Operations Dashboard" },
  pageDesc: {
    lo: "ພາບລວມຂອງການດຳເນີນງານປະຈຳວັນ ແລະ ຕົວຊີ້ວັດຄວາມສຳເລັດ",
    en: "Overview of daily operations and key performance indicators",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbOps: { lo: "ການດຳເນີນງານ", en: "Operations" },
  totalOperations: { lo: "ການດຳເນີນງານທັງໝົດ", en: "Total Operations" },
  activeSites: { lo: "ບ່ອນຂຸດຄົ້ນທີ່ເຄື່ອນໄຫວ", en: "Active Sites" },
  inspectionsDone: { lo: "ການກວດສອບສຳເລັດ", en: "Inspections Done" },
  complianceRate: { lo: "ອັດຕາການປະຕິບັດຕາມ", en: "Compliance Rate" },
  workforceCount: { lo: "ຈຳນວນແຮງງານ", en: "Workforce Count" },
  equipmentCount: { lo: "ຈຳນວນກົນຈັກໜັກ", en: "Equipment Count" },
  productionByMineral: {
    lo: "ການຜະລິດຕາມແຮ່ທາດ",
    en: "Production Output by Mineral Type",
  },
  activeMinesTable: {
    lo: "ບ່ອນຂຸດຄົ້ນທີ່ເຄື່ອນໄຫວ",
    en: "Active Mining Sites",
  },
  recentInspections: {
    lo: "ຜົນການກວດສອບລ່າສຸດ",
    en: "Recent Inspection Results",
  },
  equipmentUtilization: {
    lo: "ການນຳໃຊ້ກົນຈັກໜັກ",
    en: "Equipment Utilization",
  },
  workforceDistribution: {
    lo: "ການແບ່ງແຮງງານຕາມແຂວງ",
    en: "Workforce Distribution by Province",
  },
  safetyIncidents: {
    lo: "ສະຫຼຸບເຫດການຄວາມປອດໄພ",
    en: "Safety Incidents Summary",
  },
  siteName: { lo: "ຊື່ບ່ອນ", en: "Site Name" },
  location: { lo: "ສະຖານທີ່", en: "Location" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  status: { lo: "ສະຖານະ", en: "Status" },
  dailyOutput: { lo: "ຜົນຜະລິດປະຈຳວັນ", en: "Daily Output (tons)" },
  inspector: { lo: "ຜູ້ກວດສອບ", en: "Inspector" },
  date: { lo: "ວັນທີ", en: "Date" },
  result: { lo: "ຜົນ", en: "Result" },
  findings: { lo: "ຂໍ້ຄົ້ນພົບ", en: "Findings" },
  tons: { lo: "ໂຕນ", en: "Tons" },
  province: { lo: "ແຂວງ", en: "Province" },
  workers: { lo: "ແຮງງານ", en: "Workers" },
  incidentType: { lo: "ປະເພດເຫດການ", en: "Incident Type" },
  severity: { lo: "ຄວາມຮ້າຍແຮງ", en: "Severity" },
  incidentDate: { lo: "ວັນທີເກີດ", en: "Date" },
  incidentSite: { lo: "ສະຖານທີ່", en: "Site" },
  resolved: { lo: "ແກ້ໄຂແລ້ວ", en: "Resolved" },
  thisMonth: { lo: "ເດືອນນີ້", en: "this month" },
  thisQuarter: { lo: "ໄຕມາດນີ້", en: "this quarter" },
  active: { lo: "ເຄື່ອນໄຫວ", en: "Active" },
  suspended: { lo: "ຢຸດຊົ່ວຄາວ", en: "Suspended" },
  underMaintenance: { lo: "ບຳລຸງຮັກສາ", en: "Under Maintenance" },
  equipmentType: { lo: "ປະເພດກົນຈັກໜັກ", en: "Equipment Type" },
  totalUnits: { lo: "ຈຳນວນທັງໝົດ", en: "Total Units" },
  inUse: { lo: "ກຳລັງໃຊ້", en: "In Use" },
  utilization: { lo: "ອັດຕາການໃຊ້", en: "Utilization %" },
  operationsCount: {
    lo: "ຈຳນວນການດຳເນີນງານ",
    en: "operations across all sites",
  },
  personnel: { lo: "ບຸກຄະລາກອນ", en: "personnel" },
  units: { lo: "ໜ່ວຍ", en: "units" },
  pass: { lo: "ຜ່ານ", en: "Pass" },
  fail: { lo: "ບໍ່ຜ່ານ", en: "Fail" },
  warning: { lo: "ເຕືອນ", en: "Warning" },
  yes: { lo: "ແມ່ນ", en: "Yes" },
  no: { lo: "ບໍ່", en: "No" },
  high: { lo: "ສູງ", en: "High" },
  medium: { lo: "ປານກາງ", en: "Medium" },
  low: { lo: "ຕ່ຳ", en: "Low" },
  unresolved: { lo: "ຍັງບໍ່ໄດ້ແກ້ໄຂ", en: "unresolved" },
  inUseLabel: { lo: "ກຳລັງໃຊ້", en: "In Use" },
  idle: { lo: "ວ່າງ", en: "Idle" },
  maintenanceLabel: { lo: "ບຳລຸງຮັກສາ", en: "Maintenance" },
  output: { lo: "ຜົນຜະລິດ", en: "Output" },
  yoy: { lo: "+1.8% ປີຕໍ່ປີ", en: "+1.8% YoY" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const productionByMineralData = [
  { mineral: "Gold", mineralLo: "ທອງຄຳ", output: 4500 },
  { mineral: "Copper", mineralLo: "ທອງແດງ", output: 12500 },
  { mineral: "Iron Ore", mineralLo: "ແຮ່ເຫຼັກ", output: 89000 },
  { mineral: "Coal", mineralLo: "ຖ່ານຫີນ", output: 52000 },
  { mineral: "Tin", mineralLo: "ແຮ່ດີບຸກ", output: 8500 },
  { mineral: "Bauxite", mineralLo: "ແຮ່ບົກໄຊ", output: 34000 },
  { mineral: "Potash", mineralLo: "ແຮ່ໂປແຕດ", output: 28000 },
  { mineral: "Gypsum", mineralLo: "ແຮ່ຍິບຊຳ", output: 15000 },
  { mineral: "Limestone", mineralLo: "ຫີນປູນ", output: 62000 },
];

const activeMines = [
  {
    id: 1,
    name: "Phu Bia Mining",
    nameLo: "ບໍ່ແຮ່ພູເບ້ຍ",
    location: "Xiangkhouang",
    locationLo: "ຊຽງຂວາງ",
    mineral: "Gold/Copper",
    mineralLo: "ທອງຄຳ/ທອງແດງ",
    status: "active",
    dailyOutput: 850,
  },
  {
    id: 2,
    name: "Sepon Mine",
    nameLo: "ບໍ່ແຮ່ເຊໂປນ",
    location: "Savannakhet",
    locationLo: "ສະຫວັນນະເຂດ",
    mineral: "Copper/Gold",
    mineralLo: "ທອງແດງ/ທອງຄຳ",
    status: "active",
    dailyOutput: 1200,
  },
  {
    id: 3,
    name: "Phu Kham",
    nameLo: "ພູຄຳ",
    location: "Xiangkhouang",
    locationLo: "ຊຽງຂວາງ",
    mineral: "Copper",
    mineralLo: "ທອງແດງ",
    status: "active",
    dailyOutput: 920,
  },
  {
    id: 4,
    name: "Ban Houayxai",
    nameLo: "ບ້ານຫ້ວຍຊາຍ",
    location: "Vientiane Prov.",
    locationLo: "ແຂວງວຽງຈັນ",
    mineral: "Gold/Silver",
    mineralLo: "ທອງຄຳ/ເງິນ",
    status: "active",
    dailyOutput: 380,
  },
  {
    id: 5,
    name: "Lao Aluminum",
    nameLo: "ລາວອາລູມິນຽມ",
    location: "Champasak",
    locationLo: "ຈຳປາສັກ",
    mineral: "Bauxite",
    mineralLo: "ແຮ່ບົກໄຊ",
    status: "maintenance",
    dailyOutput: 0,
  },
  {
    id: 6,
    name: "Hongsa Lignite",
    nameLo: "ຫົງສາລິກໄນ",
    location: "Xayaboury",
    locationLo: "ໄຊຍະບູລີ",
    mineral: "Coal",
    mineralLo: "ຖ່ານຫີນ",
    status: "active",
    dailyOutput: 2800,
  },
  {
    id: 7,
    name: "Thakhaek Potash",
    nameLo: "ທ່າແຂກໂປແຕດ",
    location: "Khammuane",
    locationLo: "ຄຳມ່ວນ",
    mineral: "Potash",
    mineralLo: "ແຮ່ໂປແຕດ",
    status: "active",
    dailyOutput: 1500,
  },
  {
    id: 8,
    name: "Luang Namtha Iron",
    nameLo: "ຫຼວງນ້ຳທາເຫຼັກ",
    location: "Luang Namtha",
    locationLo: "ຫຼວງນ້ຳທາ",
    mineral: "Iron Ore",
    mineralLo: "ແຮ່ເຫຼັກ",
    status: "suspended",
    dailyOutput: 0,
  },
  {
    id: 9,
    name: "Attapeu Tin",
    nameLo: "ອັດຕະປືດີບຸກ",
    location: "Attapeu",
    locationLo: "ອັດຕະປື",
    mineral: "Tin",
    mineralLo: "ແຮ່ດີບຸກ",
    status: "active",
    dailyOutput: 450,
  },
  {
    id: 10,
    name: "Phongsali Gold",
    nameLo: "ຜົ້ງສາລີທອງຄຳ",
    location: "Phongsali",
    locationLo: "ຜົ້ງສາລີ",
    mineral: "Gold",
    mineralLo: "ທອງຄຳ",
    status: "active",
    dailyOutput: 220,
  },
];

const inspectionResults = [
  {
    id: 1,
    site: "Phu Bia Mining",
    siteLo: "ບໍ່ແຮ່ພູເບ້ຍ",
    inspector: "Dr. Kham Phong",
    inspectorLo: "ດຣ. ຄຳພອງ",
    date: "2025-01-15",
    result: "pass",
    findings: "All standards met",
    findingsLo: "ໄດ້ມາດຕະຖານທັງໝົດ",
  },
  {
    id: 2,
    site: "Sepon Mine",
    siteLo: "ບໍ່ແຮ່ເຊໂປນ",
    inspector: "Mr. Bounmy",
    inspectorLo: "ທ. ບຸນມີ",
    date: "2025-01-14",
    result: "pass",
    findings: "Minor dust control noted",
    findingsLo: "ສັງເກດການຄວບຄຸມຝຸ່ນເລັກນ້ອຍ",
  },
  {
    id: 3,
    site: "Hongsa Lignite",
    siteLo: "ຫົງສາລິກໄນ",
    inspector: "Ms. Vilay",
    inspectorLo: "ນ. ວິໄລ",
    date: "2025-01-13",
    result: "warning",
    findings: "Emissions near limit",
    findingsLo: "ການປ່ອຍມົນລະພິດໃກ້ຂີດຈຳກັດ",
  },
  {
    id: 4,
    site: "Lao Aluminum",
    siteLo: "ລາວອາລູມິນຽມ",
    inspector: "Dr. Somphone",
    inspectorLo: "ດຣ. ສົມພອນ",
    date: "2025-01-12",
    result: "fail",
    findings: "Wastewater treatment non-compliant",
    findingsLo: "ການບຳບັດນ້ຳເສຍບໍ່ໄດ້ມາດຕະຖານ",
  },
  {
    id: 5,
    site: "Thakhaek Potash",
    siteLo: "ທ່າແຂກໂປແຕດ",
    inspector: "Mr. Phetsavang",
    inspectorLo: "ທ. ເພັດສະຫວັງ",
    date: "2025-01-11",
    result: "pass",
    findings: "Compliant with all regulations",
    findingsLo: "ປະຕິບັດຕາມລະບຽບທັງໝົດ",
  },
  {
    id: 6,
    site: "Phu Kham",
    siteLo: "ພູຄຳ",
    inspector: "Ms. Chansouk",
    inspectorLo: "ນ. ຈັນສຸກ",
    date: "2025-01-10",
    result: "pass",
    findings: "Good operational standards",
    findingsLo: "ມາດຕະຖານການດຳເນີນງານດີ",
  },
  {
    id: 7,
    site: "Ban Houayxai",
    siteLo: "ບ້ານຫ້ວຍຊາຍ",
    inspector: "Dr. Kham Phong",
    inspectorLo: "ດຣ. ຄຳພອງ",
    date: "2025-01-09",
    result: "warning",
    findings: "Safety signage incomplete",
    findingsLo: "ປ້າຍເຕືອນຄວາມປອດໄພບໍ່ຄົບ",
  },
];

const equipmentData = [
  {
    type: "Excavators",
    typeLo: "ລົດຂຸດ",
    total: 85,
    inUse: 72,
    utilization: 85,
  },
  {
    type: "Dump Trucks",
    typeLo: "ລົດບັນທຸກ",
    total: 120,
    inUse: 98,
    utilization: 82,
  },
  { type: "Loaders", typeLo: "ລົດຕັກ", total: 45, inUse: 38, utilization: 84 },
  {
    type: "Crushers",
    typeLo: "ເຄື່ອງບົດ",
    total: 28,
    inUse: 25,
    utilization: 89,
  },
  {
    type: "Drills",
    typeLo: "ເຄື່ອງເຈາະ",
    total: 35,
    inUse: 28,
    utilization: 80,
  },
  {
    type: "Conveyors",
    typeLo: "ສາຍພານ",
    total: 52,
    inUse: 48,
    utilization: 92,
  },
];

const workforceData = [
  { province: "Xiangkhouang", provinceLo: "ຊຽງຂວາງ", workers: 2800 },
  { province: "Savannakhet", provinceLo: "ສະຫວັນນະເຂດ", workers: 2200 },
  { province: "Khammuane", provinceLo: "ຄຳມ່ວນ", workers: 1600 },
  { province: "Champasak", provinceLo: "ຈຳປາສັກ", workers: 950 },
  { province: "Xayaboury", provinceLo: "ໄຊຍະບູລີ", workers: 1400 },
  { province: "Vientiane Prov.", provinceLo: "ແຂວງວຽງຈັນ", workers: 1100 },
  { province: "Attapeu", provinceLo: "ອັດຕະປື", workers: 680 },
  { province: "Luang Namtha", provinceLo: "ຫຼວງນ້ຳທາ", workers: 520 },
  { province: "Phongsali", provinceLo: "ຜົ້ງສາລີ", workers: 350 },
];

const safetyIncidents = [
  {
    id: 1,
    type: "Equipment Malfunction",
    typeLo: "ກົນຈັກໜັກຂັດຂ້ອງ",
    severity: "medium",
    date: "2025-01-14",
    site: "Sepon Mine",
    siteLo: "ບໍ່ແຮ່ເຊໂປນ",
    resolved: true,
  },
  {
    id: 2,
    type: "Minor Injury",
    typeLo: "ບາດເຈັບເລັກນ້ອຍ",
    severity: "low",
    date: "2025-01-13",
    site: "Hongsa Lignite",
    siteLo: "ຫົງສາລິກໄນ",
    resolved: true,
  },
  {
    id: 3,
    type: "Chemical Spill",
    typeLo: "ສານເຄມີຮົ່ວ",
    severity: "high",
    date: "2025-01-12",
    site: "Lao Aluminum",
    siteLo: "ລາວອາລູມິນຽມ",
    resolved: false,
  },
  {
    id: 4,
    type: "Slope Instability",
    typeLo: "ດິນເຈື່ອນ",
    severity: "high",
    date: "2025-01-10",
    site: "Phu Kham",
    siteLo: "ພູຄຳ",
    resolved: true,
  },
  {
    id: 5,
    type: "Dust Exposure",
    typeLo: "ສຳຜັດຝຸ່ນ",
    severity: "medium",
    date: "2025-01-09",
    site: "Thakhaek Potash",
    siteLo: "ທ່າແຂກໂປແຕດ",
    resolved: true,
  },
  {
    id: 6,
    type: "Vehicle Collision",
    typeLo: "ອຸບັດຕິເຫດລົດ",
    severity: "low",
    date: "2025-01-08",
    site: "Phu Bia Mining",
    siteLo: "ບໍ່ແຮ່ພູເບ້ຍ",
    resolved: true,
  },
];

const equipmentPieDataBase = [
  { name: "In Use", nameLo: "ກຳລັງໃຊ້", value: 309, color: "#4f46e5" },
  { name: "Idle", nameLo: "ວ່າງ", value: 42, color: "#94a3b8" },
  { name: "Maintenance", nameLo: "ບຳລຸງຮັກສາ", value: 14, color: "#f59e0b" },
];

export function OperationsDashboardPage() {
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const [pg3, setPg3] = useState(1);

  const { language } = useLanguage();

  const equipmentPieData = equipmentPieDataBase.map((item) => ({
    ...item,
    name: language === "lo" ? item.nameLo : item.name,
  }));

  const statCards = [
    {
      id: "total-operations",
      label: t(labels.totalOperations, language),
      value: "142",
      sub: `+8 ${t(labels.thisMonth, language)}`,
      icon: ActivityIcon,
      color: "bg-[#eef2ff] dark:bg-[#312e81]",
      iconColor: "text-[#4f46e5] dark:text-[#818cf8]",
    },
    {
      id: "active-sites",
      label: t(labels.activeSites, language),
      value: "55",
      sub: `47 ${t(labels.active, language)}`,
      icon: MapPinIcon,
      color: "bg-[#f0fdf4] dark:bg-[#14532d]",
      iconColor: "text-[#16a34a] dark:text-[#4ade80]",
    },
    {
      id: "inspections-done",
      label: t(labels.inspectionsDone, language),
      value: "38",
      sub: t(labels.thisQuarter, language),
      icon: ShieldCheckIcon,
      color: "bg-[#eff6ff] dark:bg-[#1e3a5f]",
      iconColor: "text-[#2563eb] dark:text-[#60a5fa]",
    },
    {
      id: "compliance-rate",
      label: t(labels.complianceRate, language),
      value: "94.2%",
      sub: t(labels.yoy, language),
      icon: ClockIcon,
      color: "bg-[#ecfdf5] dark:bg-[#064e3b]",
      iconColor: "text-[#059669] dark:text-[#34d399]",
    },
    {
      id: "workforce",
      label: t(labels.workforceCount, language),
      value: "11,600",
      sub: t(labels.personnel, language),
      icon: UsersIcon,
      color: "bg-[#faf5ff] dark:bg-[#4c1d95]",
      iconColor: "text-[#7c3aed] dark:text-[#a78bfa]",
    },
    {
      id: "equipment",
      label: t(labels.equipmentCount, language),
      value: "365",
      sub: t(labels.units, language),
      icon: WrenchIcon,
      color: "bg-[#fff7ed] dark:bg-[#78350f]",
      iconColor: "text-[#d97706] dark:text-[#fbbf24]",
    },
  ];

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="operations-dashboard-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-operations"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] dark:text-[#818cf8] font-medium">
            {t(labels.breadcrumbOps, language)}
          </span>
        </nav>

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

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {statCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-stat-${card.id}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {card.label}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-[#f1f5f9]">
                    {card.value}
                  </p>
                  <p className="text-xs text-[#94a3b8] dark:text-[#64748b]">
                    {card.sub}
                  </p>
                </div>
                <div className={`p-2.5 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-production-by-mineral"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.productionByMineral, language)}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={productionByMineralData}
                layout="vertical"
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis
                  type="category"
                  dataKey={language === "lo" ? "mineralLo" : "mineral"}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  width={80}
                />
                <Tooltip
                  formatter={(value: number) => [
                    `${value.toLocaleString()} ${t(labels.tons, language).toLowerCase()}`,
                    t(labels.output, language),
                  ]}
                />
                <Bar dataKey="output" fill="#4f46e5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-equipment-utilization"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.equipmentUtilization, language)}
            </h3>
            <div className="grid grid-cols-1 gap-2 mb-4">
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={equipmentPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    dataKey="value"
                    nameKey="name"
                    label
                  >
                    {equipmentPieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2">
              {equipmentData.map((eq, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3"
                  data-testid={`equipment-row-${idx}`}
                >
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8] w-20 shrink-0">
                    {language === "lo" ? eq.typeLo : eq.type}
                  </span>
                  <Progress value={eq.utilization} className="flex-1 h-2" />
                  <span className="text-xs font-medium text-[#1e293b] dark:text-[#f1f5f9] w-10 text-right">
                    {eq.utilization}%
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-active-mines"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
            {t(labels.activeMinesTable, language)}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    #
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.siteName, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.location, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.mineral, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.status, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.dailyOutput, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {activeMines.slice((pg1 - 1) * 10, pg1 * 10).map((mine) => (
                  <tr
                    key={mine.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                    data-testid={`row-mine-${mine.id}`}
                  >
                    <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                      {mine.id}
                    </td>
                    <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#f1f5f9] font-medium">
                      {language === "lo" ? mine.nameLo : mine.name}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                      {language === "lo" ? mine.locationLo : mine.location}
                    </td>
                    <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#f1f5f9]">
                      {language === "lo" ? mine.mineralLo : mine.mineral}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge
                        variant={
                          mine.status === "active"
                            ? "default"
                            : mine.status === "suspended"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {mine.status === "active"
                          ? t(labels.active, language)
                          : mine.status === "suspended"
                            ? t(labels.suspended, language)
                            : t(labels.underMaintenance, language)}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-[#f1f5f9] font-medium">
                      {mine.dailyOutput > 0
                        ? mine.dailyOutput.toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="table-recent-inspections"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.recentInspections, language)}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.siteName, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.inspector, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.date, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                      {t(labels.result, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {inspectionResults
                    .slice((pg2 - 1) * 10, pg2 * 10)
                    .map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                        data-testid={`row-inspection-${item.id}`}
                      >
                        <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#f1f5f9] font-medium">
                          {language === "lo" ? item.siteLo : item.site}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo"
                            ? item.inspectorLo
                            : item.inspector}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                          {item.date}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant={
                              item.result === "pass"
                                ? "default"
                                : item.result === "fail"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {item.result === "pass"
                              ? t(labels.pass, language)
                              : item.result === "fail"
                                ? t(labels.fail, language)
                                : t(labels.warning, language)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-workforce-distribution"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.workforceDistribution, language)}
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={workforceData}
                layout="vertical"
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis
                  type="category"
                  dataKey={language === "lo" ? "provinceLo" : "province"}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  width={100}
                />
                <Tooltip
                  formatter={(value: number) => [
                    `${value.toLocaleString()}`,
                    t(labels.workers, language),
                  ]}
                />
                <Bar dataKey="workers" fill="#7c3aed" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-safety-incidents"
        >
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <AlertTriangleIcon className="w-5 h-5 text-[#dc2626]" />
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
              {t(labels.safetyIncidents, language)}
            </h3>
            <Badge variant="destructive" className="ml-auto">
              {safetyIncidents.filter((s) => !s.resolved).length}{" "}
              {t(labels.unresolved, language)}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.incidentType, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.severity, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.incidentDate, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.incidentSite, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium">
                    {t(labels.resolved, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {safetyIncidents
                  .slice((pg3 - 1) * 10, pg3 * 10)
                  .map((incident) => (
                    <tr
                      key={incident.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                      data-testid={`row-incident-${incident.id}`}
                    >
                      <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#f1f5f9] font-medium">
                        {language === "lo" ? incident.typeLo : incident.type}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            incident.severity === "high"
                              ? "destructive"
                              : incident.severity === "medium"
                                ? "secondary"
                                : "default"
                          }
                        >
                          {incident.severity === "high"
                            ? t(labels.high, language)
                            : incident.severity === "medium"
                              ? t(labels.medium, language)
                              : t(labels.low, language)}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                        {incident.date}
                      </td>
                      <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                        {language === "lo" ? incident.siteLo : incident.site}
                      </td>
                      <td className="py-2.5 px-3">
                        {incident.resolved ? (
                          <Badge variant="default">
                            {t(labels.yes, language)}
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            {t(labels.no, language)}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
