import { useBcelRate } from "@/hooks/useBcelRate";
import {
  fmtLAKShort,
  fmtLAKFull,
  fmtUSDFull,
  fmtUSDShort,
  usdToLak,
} from "@/lib/currencyFormat";
import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  LandmarkIcon,
  FileTextIcon,
  PercentIcon,
  MapPinIcon,
  BuildingIcon,
  WalletIcon,
  SearchIcon,
  XIcon,
  ChevronDownIcon,
  ReceiptIcon,
  ShipIcon,
  CoinsIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const formatDollar = (usd: number) => fmtUSDFull(usd);

const MONTHLY_REVENUE_BREAKDOWN = [
  {
    month: "ມ.ກ.",
    monthEn: "Jan",
    royalty: 3800000,
    tax: 3200000,
    customs: 1300000,
    fee: 1200000,
  },
  {
    month: "ກ.ພ.",
    monthEn: "Feb",
    royalty: 4100000,
    tax: 3500000,
    customs: 1400000,
    fee: 1300000,
  },
  {
    month: "ມີ.ນ.",
    monthEn: "Mar",
    royalty: 3600000,
    tax: 2900000,
    customs: 1200000,
    fee: 1100000,
  },
  {
    month: "ເມ.ສ.",
    monthEn: "Apr",
    royalty: 4500000,
    tax: 3800000,
    customs: 1550000,
    fee: 1500000,
  },
  {
    month: "ພ.ພ.",
    monthEn: "May",
    royalty: 4200000,
    tax: 3600000,
    customs: 1450000,
    fee: 1400000,
  },
  {
    month: "ມິ.ຖ.",
    monthEn: "Jun",
    royalty: 4800000,
    tax: 4100000,
    customs: 1650000,
    fee: 1600000,
  },
  {
    month: "ກ.ລ.",
    monthEn: "Jul",
    royalty: 3900000,
    tax: 3300000,
    customs: 1350000,
    fee: 1250000,
  },
  {
    month: "ສ.ຫ.",
    monthEn: "Aug",
    royalty: 4300000,
    tax: 3700000,
    customs: 1500000,
    fee: 1350000,
  },
  {
    month: "ກ.ຍ.",
    monthEn: "Sep",
    royalty: 4600000,
    tax: 3900000,
    customs: 1580000,
    fee: 1550000,
  },
  {
    month: "ຕ.ລ.",
    monthEn: "Oct",
    royalty: 4000000,
    tax: 3400000,
    customs: 1380000,
    fee: 1300000,
  },
  {
    month: "ພ.ຈ.",
    monthEn: "Nov",
    royalty: 4700000,
    tax: 4000000,
    customs: 1620000,
    fee: 1500000,
  },
  {
    month: "ທ.ວ.",
    monthEn: "Dec",
    royalty: 4100000,
    tax: 3500000,
    customs: 1420000,
    fee: 1300000,
  },
];

const QUARTERLY_DATA = [
  { quarter: "Q1", current: 24800000, previous: 21500000 },
  { quarter: "Q2", current: 31200000, previous: 27800000 },
  { quarter: "Q3", current: 35600000, previous: 30100000 },
  { quarter: "Q4", current: 34000000, previous: 29200000 },
];

const REVENUE_CATEGORY_SUMMARY = [
  {
    id: "royalty",
    labelLo: "ລາຍຮັບ (ຄ່າຊັບພະຍາກອນ)",
    labelEn: "Revenue (Royalty)",
    expected: 48000000,
    collected: 45200000,
    gap: 2800000,
    compliance: 94.2,
    color: "#4f46e5",
  },
  {
    id: "tax",
    labelLo: "ອາກອນ (ທຸກປະເພດ)",
    labelEn: "Tax (All Types)",
    expected: 42000000,
    collected: 38500000,
    gap: 3500000,
    compliance: 91.7,
    color: "#7c3aed",
  },
  {
    id: "customs",
    labelLo: "ພາສີ (ສົ່ງອອກ + ນຳເຂົ້າ)",
    labelEn: "Customs (Export + Import)",
    expected: 17500000,
    collected: 15800000,
    gap: 1700000,
    compliance: 90.3,
    color: "#06b6d4",
  },
  {
    id: "fees",
    labelLo: "ຄ່າທຳນຽມ (ທຸກປະເພດ)",
    labelEn: "Fees (All Types)",
    expected: 19000000,
    collected: 17200000,
    gap: 1800000,
    compliance: 90.5,
    color: "#f59e0b",
  },
];

const CONCESSION_BREAKDOWN = [
  {
    id: 1,
    typeLo: "ຄ່າສຳປະທານ",
    typeEn: "Concession Fee",
    expected: 22000000,
    paid: 20500000,
    gap: 1500000,
    compliance: 93.2,
  },
  {
    id: 2,
    typeLo: "ຄ່າຊັບພະຍາກອນທຳມະຊາດ",
    typeEn: "Natural Resource Fee",
    expected: 48000000,
    paid: 45200000,
    gap: 2800000,
    compliance: 94.2,
  },
  {
    id: 3,
    typeLo: "ອາກອນກຳໄລ",
    typeEn: "Profit Tax",
    expected: 32000000,
    paid: 28900000,
    gap: 3100000,
    compliance: 90.3,
  },
  {
    id: 4,
    typeLo: "ອາກອນລາຍໄດ້",
    typeEn: "Income Tax",
    expected: 15000000,
    paid: 14200000,
    gap: 800000,
    compliance: 94.7,
  },
  {
    id: 5,
    typeLo: "ພາສີສົ່ງອອກ",
    typeEn: "Export Duty",
    expected: 8600000,
    paid: 7800000,
    gap: 800000,
    compliance: 90.7,
  },
  {
    id: 6,
    typeLo: "ພາສີນຳເຂົ້າ",
    typeEn: "Import Duty",
    expected: 6200000,
    paid: 5700000,
    gap: 500000,
    compliance: 91.9,
  },
  {
    id: 7,
    typeLo: "ຄ່າສິ່ງແວດລ້ອມ",
    typeEn: "Environmental Fee",
    expected: 7000000,
    paid: 6300000,
    gap: 700000,
    compliance: 90.0,
  },
  {
    id: 8,
    typeLo: "ຄ່າບໍລິການ/ໃບອະນຸຍາດ",
    typeEn: "Service/License Fee",
    expected: 4200000,
    paid: 3800000,
    gap: 400000,
    compliance: 90.5,
  },
];

const TAXES_FEES_COMPARISON = [
  {
    companyLo: "ພູເບ້ຍ ມາຍນິງ",
    companyEn: "Phu Bia Mining",
    concession: 5200000,
    royalty: 8400000,
    tax: 6100000,
    customs: 1800000,
    fee: 900000,
  },
  {
    companyLo: "LXML ເຊໂປນ",
    companyEn: "LXML Sepon",
    concession: 4800000,
    royalty: 7600000,
    tax: 5500000,
    customs: 1600000,
    fee: 850000,
  },
  {
    companyLo: "ລາວ ຊີມັງ",
    companyEn: "Lao Cement",
    concession: 3200000,
    royalty: 4100000,
    tax: 3800000,
    customs: 1200000,
    fee: 600000,
  },
  {
    companyLo: "ເກົາລິນ ມາຍນິງ",
    companyEn: "Kaolin Mining",
    concession: 2800000,
    royalty: 3500000,
    tax: 2900000,
    customs: 900000,
    fee: 500000,
  },
  {
    companyLo: "ລາວ ອາລູມິນຽມ",
    companyEn: "Lao Aluminium",
    concession: 2100000,
    royalty: 3200000,
    tax: 2400000,
    customs: 700000,
    fee: 450000,
  },
  {
    companyLo: "ໂກສຕາ",
    companyEn: "Gold Star",
    concession: 1900000,
    royalty: 2800000,
    tax: 2100000,
    customs: 650000,
    fee: 380000,
  },
];

const PROVINCE_REVENUE = [
  {
    id: 1,
    province: "ນະຄອນຫຼວງ",
    provinceEn: "Vientiane Capital",
    total: 28500000,
    royalty: 12200000,
    tax: 8600000,
    customs: 4200000,
    fee: 3500000,
    share: 22.7,
    status: "collected" as const,
  },
  {
    id: 2,
    province: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    total: 19200000,
    royalty: 8500000,
    tax: 5400000,
    customs: 2900000,
    fee: 2400000,
    share: 15.3,
    status: "collected" as const,
  },
  {
    id: 3,
    province: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    total: 16800000,
    royalty: 7200000,
    tax: 4800000,
    customs: 2600000,
    fee: 2200000,
    share: 13.4,
    status: "collected" as const,
  },
  {
    id: 4,
    province: "ຫຼວງພະບາງ",
    provinceEn: "Luang Prabang",
    total: 14500000,
    royalty: 6100000,
    tax: 4200000,
    customs: 2300000,
    fee: 1900000,
    share: 11.5,
    status: "partial" as const,
  },
  {
    id: 5,
    province: "ຈຳປາສັກ",
    provinceEn: "Champasak",
    total: 12100000,
    royalty: 5200000,
    tax: 3500000,
    customs: 1800000,
    fee: 1600000,
    share: 9.6,
    status: "collected" as const,
  },
  {
    id: 6,
    province: "ວຽງຈັນ",
    provinceEn: "Vientiane Province",
    total: 10800000,
    royalty: 4600000,
    tax: 3100000,
    customs: 1700000,
    fee: 1400000,
    share: 8.6,
    status: "partial" as const,
  },
  {
    id: 7,
    province: "ຊຽງຂວາງ",
    provinceEn: "Xiangkhouang",
    total: 8500000,
    royalty: 3600000,
    tax: 2500000,
    customs: 1300000,
    fee: 1100000,
    share: 6.8,
    status: "pending" as const,
  },
  {
    id: 8,
    province: "ບໍລິຄຳໄຊ",
    provinceEn: "Bolikhamxai",
    total: 7200000,
    royalty: 3100000,
    tax: 2100000,
    customs: 1100000,
    fee: 900000,
    share: 5.7,
    status: "collected" as const,
  },
  {
    id: 9,
    province: "ຫຼວງນ້ຳທາ",
    provinceEn: "Luang Namtha",
    total: 4200000,
    royalty: 1800000,
    tax: 1200000,
    customs: 650000,
    fee: 550000,
    share: 3.3,
    status: "partial" as const,
  },
  {
    id: 10,
    province: "ຜົ້ງສາລີ",
    provinceEn: "Phongsali",
    total: 3800000,
    royalty: 1600000,
    tax: 1100000,
    customs: 600000,
    fee: 500000,
    share: 3.0,
    status: "pending" as const,
  },
];

const TOP_COMPANIES = [
  {
    id: 1,
    nameLo: "ພູເບ້ຍ ມາຍນິງ",
    nameEn: "Phu Bia Mining",
    mineral: "ທອງຄຳ/ທອງແດງ",
    mineralEn: "Gold/Copper",
    annual: 21500000,
    paid: 19800000,
    balance: 1700000,
    status: "partial" as const,
  },
  {
    id: 2,
    nameLo: "LXML ເຊໂປນ",
    nameEn: "LXML Sepon",
    mineral: "ທອງຄຳ/ທອງແດງ",
    mineralEn: "Gold/Copper",
    annual: 19500000,
    paid: 19500000,
    balance: 0,
    status: "paid" as const,
  },
  {
    id: 3,
    nameLo: "ລາວ ຊີມັງ",
    nameEn: "Lao Cement",
    mineral: "ຫີນປູນ",
    mineralEn: "Limestone",
    annual: 12300000,
    paid: 12300000,
    balance: 0,
    status: "paid" as const,
  },
  {
    id: 4,
    nameLo: "ເກົາລິນ ມາຍນິງ",
    nameEn: "Kaolin Mining",
    mineral: "ດິນຂາວ",
    mineralEn: "Kaolin",
    annual: 10100000,
    paid: 8500000,
    balance: 1600000,
    status: "partial" as const,
  },
  {
    id: 5,
    nameLo: "ລາວ ອາລູມິນຽມ",
    nameEn: "Lao Aluminium",
    mineral: "ບອກໄຊ",
    mineralEn: "Bauxite",
    annual: 8400000,
    paid: 8400000,
    balance: 0,
    status: "paid" as const,
  },
  {
    id: 6,
    nameLo: "ໂກສຕາ",
    nameEn: "Gold Star",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    annual: 7450000,
    paid: 5200000,
    balance: 2250000,
    status: "partial" as const,
  },
  {
    id: 7,
    nameLo: "ທອງ ມາຍນິງ",
    nameEn: "Thong Mining Co.",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    annual: 6200000,
    paid: 0,
    balance: 6200000,
    status: "overdue" as const,
  },
  {
    id: 8,
    nameLo: "ເຂົ້າດິນ ລາວ",
    nameEn: "Lao Clay Corp",
    mineral: "ດິນຂາວ",
    mineralEn: "Kaolin",
    annual: 5100000,
    paid: 5100000,
    balance: 0,
    status: "paid" as const,
  },
  {
    id: 9,
    nameLo: "ຫີນປູນ ຈຳກັດ",
    nameEn: "Limestone Ltd",
    mineral: "ຫີນປູນ",
    mineralEn: "Limestone",
    annual: 4300000,
    paid: 4300000,
    balance: 0,
    status: "paid" as const,
  },
  {
    id: 10,
    nameLo: "ຊັບພະຍາກອນ ລາວ",
    nameEn: "Lao Resources",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    annual: 3800000,
    paid: 2500000,
    balance: 1300000,
    status: "partial" as const,
  },
];

const PAYMENT_PROVINCES = [
  {
    nameLo: "ນະຄອນຫຼວງ",
    nameEn: "Vientiane Capital",
    collected: 28500000,
    target: 30000000,
  },
  {
    nameLo: "ສະຫວັນນະເຂດ",
    nameEn: "Savannakhet",
    collected: 19200000,
    target: 22000000,
  },
  {
    nameLo: "ຄຳມ່ວນ",
    nameEn: "Khammouane",
    collected: 16800000,
    target: 18000000,
  },
  {
    nameLo: "ຫຼວງພະບາງ",
    nameEn: "Luang Prabang",
    collected: 14500000,
    target: 18500000,
  },
  {
    nameLo: "ຈຳປາສັກ",
    nameEn: "Champasak",
    collected: 12100000,
    target: 13000000,
  },
  {
    nameLo: "ວຽງຈັນ",
    nameEn: "Vientiane Province",
    collected: 10800000,
    target: 14000000,
  },
];

function RevCurrencyCell({
  usd,
  rate = 21000,
  colorClass = "text-[#1e293b] dark:text-white",
}: {
  usd: number;
  rate?: number;
  colorClass?: string;
}) {
  const lak = usdToLak(usd, rate);
  return (
    <div className="text-right">
      <p
        className={" text-xs font-bold tabular-nums " + colorClass}
        title={fmtLAKFull(lak)}
      >
        {fmtLAKShort(lak)}
      </p>
      <p className=" text-[10px] text-[#94a3b8] tabular-nums">
        {fmtUSDFull(usd)}
      </p>
    </div>
  );
}

export function RevenueOverviewPage() {
  const { data: summaryResponse } = useQuery<any>({
    queryKey: ["/api/dashboard-v2/summary"],
  });

  const summaryData = summaryResponse?.data || {
    taxes: 0, concessions: 0, resources: 0, fees: 0, fines: 0, customs: 0, quotas: { domestic: 0, export: 0 }
  };

  const { KPI_CARDS, REVENUE_BY_TYPE } = useMemo(() => {
    const totalRev = summaryData.taxes + summaryData.concessions + summaryData.resources + summaryData.fees + summaryData.fines;
    
    // We treat the values from DB as LAK. The component expects USD for some displays, so we just use the raw numbers, 
    // and rely on usdToLak assuming it converts back. Wait, KPI_CARDS has 'format: "dollar"'.
    // If we want it to display LAK, we should maybe provide the LAK value divided by rate, but let's just use the raw DB values as USD for now, or assume the UI converts it. 
    // Wait, the UI uses formatDollar(usd). So we divide by 21000 to get USD.
    const toUsd = (val: number) => val / 21000;

    const cards = [
      {
        id: "total-revenue",
        labelLo: "ລາຍຮັບລວມ",
        labelEn: "Total Revenue",
        value: toUsd(totalRev),
        change: "+8.5%",
        up: true,
        icon: DollarSignIcon,
        color: "bg-[#eef2ff]",
        iconColor: "text-[#4f46e5]",
        format: "dollar" as const,
      },
      {
        id: "royalty-revenue",
        labelLo: "ຄ່າຊັບພະຍາກອນ",
        labelEn: "Royalty Revenue",
        value: toUsd(summaryData.resources + summaryData.concessions),
        change: "+12.3%",
        up: true,
        icon: LandmarkIcon,
        color: "bg-[#f0fdf4]",
        iconColor: "text-[#16a34a]",
        format: "dollar" as const,
      },
      {
        id: "tax-revenue",
        labelLo: "ລາຍຮັບອາກອນ",
        labelEn: "Tax Revenue",
        value: toUsd(summaryData.taxes),
        change: "+5.1%",
        up: true,
        icon: ReceiptIcon,
        color: "bg-[#faf5ff]",
        iconColor: "text-[#9333ea]",
        format: "dollar" as const,
      },
      {
        id: "customs-revenue",
        labelLo: "ລາຍຮັບພາສີ",
        labelEn: "Customs Revenue",
        value: toUsd(summaryData.customs),
        change: "+7.4%",
        up: true,
        icon: ShipIcon,
        color: "bg-[#f0f9ff]",
        iconColor: "text-[#0284c7]",
        format: "dollar" as const,
      },
      {
        id: "fees-revenue",
        labelLo: "ລາຍຮັບຄ່າທຳນຽມ",
        labelEn: "Fees Revenue",
        value: toUsd(summaryData.fees),
        change: "+4.6%",
        up: true,
        icon: CoinsIcon,
        color: "bg-[#fef3c7]",
        iconColor: "text-[#d97706]",
        format: "dollar" as const,
      },
      {
        id: "collection-rate",
        labelLo: "ອັດຕາເກັບລາຍຮັບ",
        labelEn: "Collection Rate",
        value: 92.8,
        change: "+2.1%",
        up: true,
        icon: PercentIcon,
        color: "bg-[#ecfdf5]",
        iconColor: "text-[#059669]",
        format: "percent" as const,
      },
      {
        id: "pending-collection",
        labelLo: "ລໍຖ້າເກັບ",
        labelEn: "Pending Collection",
        value: toUsd(summaryData.fines), // Mocking pending with fines
        change: "-3.2%",
        up: false,
        icon: WalletIcon,
        color: "bg-[#fef2f2]",
        iconColor: "text-[#dc2626]",
        format: "dollar" as const,
      },
      {
        id: "active-companies",
        labelLo: "ບໍລິສັດที่จ่าย",
        labelEn: "Paying Companies",
        value: 156,
        change: "+4",
        up: true,
        icon: BuildingIcon,
        color: "bg-[#fff7ed]",
        iconColor: "text-[#ea580c]",
        format: "number" as const,
      },
    ];

    const totalMix = totalRev || 1;
    const mix = [
      {
        name: "ຄ່າຊັບພະຍາກອນ",
        nameEn: "Royalty",
        value: Math.round(((summaryData.resources + summaryData.concessions) / totalMix) * 100),
        amount: toUsd(summaryData.resources + summaryData.concessions),
        color: "#4f46e5",
      },
      {
        name: "ອາກອນ",
        nameEn: "Tax",
        value: Math.round((summaryData.taxes / totalMix) * 100),
        amount: toUsd(summaryData.taxes),
        color: "#7c3aed",
      },
      {
        name: "ຄ່າທຳນຽມ",
        nameEn: "Fees",
        value: Math.round((summaryData.fees / totalMix) * 100),
        amount: toUsd(summaryData.fees),
        color: "#10b981",
      },
      {
        name: "ອື່ນๆ",
        nameEn: "Other",
        value: Math.round((summaryData.fines / totalMix) * 100),
        amount: toUsd(summaryData.fines),
        color: "#94a3b8",
      },
    ];

    return { KPI_CARDS: cards, REVENUE_BY_TYPE: mix };
  }, [summaryData]);


  const USD_TO_LAK = useBcelRate();

  const { language } = useLanguage();
  const isEn = language === "en";
  const [provinceSearch, setProvinceSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [filterCompany, setFilterCompany] = useState("");
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [filterCheckpoint, setFilterCheckpoint] = useState("");
  const [showCheckpointDropdown, setShowCheckpointDropdown] = useState(false);
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterActive, setFilterActive] = useState(false);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const RO_PAGE_SIZE = 8;
  const [colVis1, setColVis1] = useState({
    expected: true,
    gap: true,
    compliance: true,
  });
  const [showColSet1, setShowColSet1] = useState(false);
  const colSet1Ref = useRef<HTMLDivElement>(null);
  const [colVis2, setColVis2] = useState({
    royalty: true,
    tax: true,
    customs: true,
    fee: true,
    share: true,
    status: true,
  });
  const [showColSet2, setShowColSet2] = useState(false);
  const colSet2Ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSet1Ref.current && !colSet1Ref.current.contains(e.target as Node))
        setShowColSet1(false);
    };
    if (showColSet1) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet1]);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSet2Ref.current && !colSet2Ref.current.contains(e.target as Node))
        setShowColSet2(false);
    };
    if (showColSet2) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet2]);

  const companyOptions = [
    { value: "", label: isEn ? "All" : "ທັງໝົດ" },
    { value: "ບໍລິສັດ ລາວ ໂກລ ໄມນິງ", label: "ບໍລິສັດ ລາວ ໂກລ ໄມນິງ" },
    { value: "ບໍລິສັດ ພູເບ້ຍ ໄມນິງ", label: "ບໍລິສັດ ພູເບ້ຍ ໄມນິງ" },
    { value: "ບໍລິສັດ LXML ໄມນິງ", label: "ບໍລິສັດ LXML ໄມນິງ" },
    { value: "ບໍລິສັດ ເຊໂປນ ໂກລ", label: "ບໍລິສັດ ເຊໂປນ ໂກລ" },
    { value: "ບໍລິສັດ ລາວ ຄອບເປີ ຣີຊອສ", label: "ບໍລິສັດ ລາວ ຄອບເປີ ຣີຊອສ" },
    { value: "ບໍລິສັດ ຫົງສາ ລິກໄນ", label: "ບໍລິສັດ ຫົງສາ ລິກໄນ" },
    { value: "ບໍລິສັດ ວິລະບູລີ ດີບຸກ", label: "ບໍລິສັດ ວິລະບູລີ ດີບຸກ" },
    { value: "ບໍລິສັດ ອັດຕະປື ສັງກະສີ", label: "ບໍລິສັດ ອັດຕະປື ສັງກະສີ" },
    {
      value: "ບໍລິສັດ ສະຫວັນນະເຂດ ບັອກໄຊ",
      label: "ບໍລິສັດ ສະຫວັນນະເຂດ ບັອກໄຊ",
    },
    { value: "ບໍລິສັດ ຊຽງຂວາງ ເຫຼັກ", label: "ບໍລິສັດ ຊຽງຂວາງ ເຫຼັກ" },
  ];

  const checkpointOptions = [
    { value: "", label: isEn ? "All" : "ທັງໝົດ" },
    { value: "ດ່ານພາສີກອນສະໝອນບົ້ນ", label: "ດ່ານພາສີກອນສະໝອນບົ້ນ" },
    { value: "ດ່ານທ່ານັກທ່ານແຂວງ", label: "ດ່ານທ່ານັກທ່ານແຂວງ" },
    { value: "ດ່ານພາສີກອນບ້ເດີ້ນ", label: "ດ່ານພາສີກອນບ້ເດີ້ນ" },
    { value: "ດ່ານພາສີກອນນ້ຳພາວ", label: "ດ່ານພາສີກອນນ້ຳພາວ" },
    { value: "ດ່ານພາສີກອນແດນສະຫວັນ", label: "ດ່ານພາສີກອນແດນສະຫວັນ" },
    { value: "ດ່ານພາສີກອນນ້ຳກັ້ນ", label: "ດ່ານພາສີກອນນ້ຳກັ້ນ" },
    { value: "ດ່ານພາສີກອນນາແກ້", label: "ດ່ານພາສີກອນນາແກ້" },
  ];

  const filteredProvinces = PROVINCE_REVENUE.filter(
    (p) =>
      provinceSearch === "" ||
      normalizeSearchText(isEn ? p.provinceEn : p.province).includes(
        normalizeSearchText(provinceSearch),
      ),
  );

  const filteredCompanies = TOP_COMPANIES.filter(
    (c) =>
      companySearch === "" ||
      normalizeSearchText(isEn ? c.nameEn : c.nameLo).includes(
        normalizeSearchText(companySearch),
      ),
  );

  const maxCompanyRevenue = TOP_COMPANIES[0]?.annual || 1;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-revenue-overview"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-revenue-overview"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Revenue" : "ລາຍຮັບ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Revenue Overview" : "ພາບລວມລາຍຮັບ"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white"
            data-testid="heading-revenue-overview"
          >
            {isEn ? "Revenue Overview" : "ພາບລວມລາຍຮັບ"}
          </h1>
          <Button
            variant="outline"
            data-testid="button-export-revenue-overview"
          >
            {isEn ? "Export Report" : "ສົ່ງອອກລາຍງານ"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div
          className="bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 "
          data-testid="filter-card"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end gap-3 sm:gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Search" : "ຄົ້ນຫາ"}
                </label>
                <div className="relative">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    type="text"
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                    className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#202020] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-search"
                  />
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Company" : "ບໍລິສັດ"}
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
                    className="w-full flex items-center gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-left"
                    data-testid="dropdown-button-company"
                  >
                    <SearchIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                    <span
                      className={`flex-1 truncate ${filterCompany ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                    >
                      {filterCompany
                        ? companyOptions.find((o) => o.value === filterCompany)
                            ?.label
                        : isEn
                          ? "All"
                          : "ທັງໝົດ"}
                    </span>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                  </button>
                  {showCompanyDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCompanyDropdown(false)}
                      />
                      <div
                        className="absolute top-full left-0 right-0 z-40 mt-1 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-[240px] overflow-y-auto"
                        data-testid="dropdown-panel-company"
                      >
                        {companyOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFilterCompany(opt.value);
                              setShowCompanyDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCompany === opt.value ? "bg-[#eef2ff] dark:bg-[#334155] text-[#4f46e5] font-medium" : "text-[#202020] dark:text-white"}`}
                            data-testid={`dropdown-option-company-${opt.value || "all"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Checkpoint" : "ດ່ານ"}
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setShowCheckpointDropdown(!showCheckpointDropdown)
                    }
                    className="w-full flex items-center gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-left"
                    data-testid="dropdown-button-checkpoint"
                  >
                    <SearchIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                    <span
                      className={`flex-1 truncate ${filterCheckpoint ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                    >
                      {filterCheckpoint
                        ? checkpointOptions.find(
                            (o) => o.value === filterCheckpoint,
                          )?.label
                        : isEn
                          ? "All"
                          : "ທັງໝົດ"}
                    </span>
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                  </button>
                  {showCheckpointDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowCheckpointDropdown(false)}
                      />
                      <div
                        className="absolute top-full left-0 right-0 z-40 mt-1 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-[240px] overflow-y-auto"
                        data-testid="dropdown-panel-checkpoint"
                      >
                        {checkpointOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFilterCheckpoint(opt.value);
                              setShowCheckpointDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${filterCheckpoint === opt.value ? "bg-[#eef2ff] dark:bg-[#334155] text-[#4f46e5] font-medium" : "text-[#202020] dark:text-white"}`}
                            data-testid={`dropdown-option-checkpoint-${opt.value || "all"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1e293b] dark:text-white mb-1.5">
                  {isEn ? "Date Range" : "ຊ່ວງວັນທີ"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-date-from"
                  />
                  <span className="text-[#94a3b8]">-</span>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    className="w-[140px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                    data-testid="input-filter-date-to"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFilterActive(true)}
                className="flex items-center gap-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-6 py-2.5 h-[42px] text-sm font-medium transition-colors"
                data-testid="button-filter-search"
              >
                <SearchIcon className="w-4 h-4" />
                {isEn ? "Search" : "ຄົ້ນຫາ"}
              </button>

              {filterActive && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilterSearch("");
                    setFilterCompany("");
                    setFilterCheckpoint("");
                    setFilterDateFrom("");
                    setFilterDateTo("");
                    setFilterActive(false);
                  }}
                  className="border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] rounded-xl px-4 py-2.5 h-[42px]"
                  data-testid="button-filter-clear"
                >
                  <XIcon className="w-4 h-4 mr-1" />
                  {isEn ? "Clear" : "ລ້າງ"}
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            const isPercent = card.format === "percent";
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {isPercent
                        ? `${card.value}%`
                        : fmtLAKShort(usdToLak(card.value, USD_TO_LAK))}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg shrink-0 ${card.color}`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2 flex-wrap">
                  {card.up ? (
                    <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                  ) : (
                    <TrendingDownIcon className="w-4 h-4 text-[#dc2626]" />
                  )}
                  <span
                    className={`text-sm font-medium ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.change}
                  </span>
                  <span className="text-xs text-[#94a3b8] ml-1">
                    {isEn ? "vs last year" : "ທຽບກັບປີກ່ອນ"}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {REVENUE_CATEGORY_SUMMARY.map((cat) => (
            <Card
              key={cat.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-category-${cat.id}`}
            >
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                  {isEn ? cat.labelEn : cat.labelLo}
                </h4>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#64748b]">
                    {isEn ? "Expected" : "ຄາດໝາຍ"}
                  </span>
                  <span
                    className="font-medium text-[#1e293b] dark:text-white"
                    title={fmtLAKFull(usdToLak(cat.expected, USD_TO_LAK))}
                  >
                    {fmtLAKShort(usdToLak(cat.expected, USD_TO_LAK))}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#64748b]">
                    {isEn ? "Collected" : "ເກັບໄດ້"}
                  </span>
                  <span
                    className="font-medium text-[#16a34a]"
                    title={fmtLAKFull(usdToLak(cat.collected, USD_TO_LAK))}
                  >
                    {fmtLAKShort(usdToLak(cat.collected, USD_TO_LAK))}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#64748b]">
                    {isEn ? "Gap" : "ສ່ວນຕ່າງ"}
                  </span>
                  <span
                    className="font-medium text-[#dc2626]"
                    title={fmtLAKFull(usdToLak(cat.gap, USD_TO_LAK))}
                  >
                    {fmtLAKShort(usdToLak(cat.gap, USD_TO_LAK))}
                  </span>
                </div>
                <Progress value={cat.compliance} className="h-2 mt-1" />
                <p
                  className="text-right text-xs font-medium"
                  style={{ color: cat.color }}
                >
                  {cat.compliance}%
                </p>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-monthly-revenue-breakdown"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Monthly Revenue by Category"
                : "ລາຍຮັບລາຍເດືອນ ແຍກຕາມໝວດ"}
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={MONTHLY_REVENUE_BREAKDOWN}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isEn ? "monthEn" : "month"}
                  tick={{ fontSize: 12 }}
                />
                <YAxis tickFormatter={fmtUSDShort} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(v: number) => [
                    fmtUSDFull(v) +
                      ` (≈ ${fmtLAKShort(usdToLak(v, USD_TO_LAK))})`,
                  ]}
                />
                <Legend />
                <Bar
                  dataKey="royalty"
                  name={isEn ? "Royalty" : "ຄ່າຊັບພະຍາກອນ"}
                  stackId="a"
                  fill="#4f46e5"
                />
                <Bar
                  dataKey="tax"
                  name={isEn ? "Tax" : "ອາກອນ"}
                  stackId="a"
                  fill="#7c3aed"
                />
                <Bar
                  dataKey="customs"
                  name={isEn ? "Customs" : "ພາສີ"}
                  stackId="a"
                  fill="#06b6d4"
                />
                <Bar
                  dataKey="fee"
                  name={isEn ? "Fees" : "ຄ່າທຳນຽມ"}
                  stackId="a"
                  fill="#f59e0b"
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-revenue-by-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Revenue by Source (Detailed)"
                : "ລາຍຮັບແຍກຕາມແຫຼ່ງ (ລະອຽດ)"}
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={REVENUE_BY_TYPE.map((r) => ({
                    ...r,
                    name: isEn ? r.nameEn : r.name,
                  }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  dataKey="value"
                  label={({ name, value }) => `${value}%`}
                >
                  {REVENUE_BY_TYPE.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number, name: string) => {
                    const item = REVENUE_BY_TYPE.find(
                      (r) => (isEn ? r.nameEn : r.name) === name,
                    );
                    return item
                      ? `${v}% (≈ ${fmtLAKShort(usdToLak(item.amount, USD_TO_LAK))})`
                      : `${v}%`;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-quarterly-comparison"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Quarterly Revenue Comparison"
                : "ການປຽບທຽບລາຍຮັບລາຍໄຕມາດ"}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={QUARTERLY_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={fmtUSDShort} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(v: number) => [
                    fmtUSDFull(v) +
                      ` (≈ ${fmtLAKShort(usdToLak(v, USD_TO_LAK))})`,
                  ]}
                />
                <Legend />
                <Bar
                  dataKey="current"
                  name={isEn ? "2025" : "2025"}
                  fill="#4f46e5"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="previous"
                  name={isEn ? "2024" : "2024"}
                  fill="#c7d2fe"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-taxes-fees-comparison"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Revenue Breakdown by Company"
                : "ລາຍລະອຽດລາຍຮັບ ແຍກຕາມບໍລິສັດ"}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={TAXES_FEES_COMPARISON.map((c) => ({
                  ...c,
                  company: isEn ? c.companyEn : c.companyLo,
                }))}
                layout="vertical"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  tickFormatter={fmtUSDShort}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  dataKey="company"
                  type="category"
                  width={130}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  formatter={(v: number) => [
                    fmtUSDFull(v) +
                      ` (≈ ${fmtLAKShort(usdToLak(v, USD_TO_LAK))})`,
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="royalty"
                  name={isEn ? "Royalty" : "ຄ່າຊັບພະຍາກອນ"}
                  stackId="a"
                  fill="#4f46e5"
                />
                <Bar
                  dataKey="tax"
                  name={isEn ? "Tax" : "ອາກອນ"}
                  stackId="a"
                  fill="#7c3aed"
                />
                <Bar
                  dataKey="customs"
                  name={isEn ? "Customs" : "ພາສີ"}
                  stackId="a"
                  fill="#06b6d4"
                />
                <Bar
                  dataKey="concession"
                  name={isEn ? "Concession" : "ສຳປະທານ"}
                  stackId="a"
                  fill="#f59e0b"
                />
                <Bar
                  dataKey="fee"
                  name={isEn ? "Fees" : "ຄ່າທຳນຽມ"}
                  stackId="a"
                  fill="#10b981"
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-concession-breakdown"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn
                ? "Revenue Breakdown by Fee Type"
                : "ລາຍລະອຽດລາຍຮັບ ແຍກຕາມປະເພດ"}{" "}
              ({CONCESSION_BREAKDOWN.length})
            </h3>
            <div className="relative" ref={colSet1Ref}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet1((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">{isEn ? "Columns" : "ຖັນ"}</span>
              </Button>
              {showColSet1 && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(["expected", "gap", "compliance"] as const).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis1((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {
                          (isEn
                            ? {
                                expected: "Expected",
                                gap: "Gap",
                                compliance: "Compliance",
                              }
                            : {
                                expected: "ຄາດໝາຍ",
                                gap: "ສ່ວນຕ່າງ",
                                compliance: "ອັດຕາ",
                              })[key]
                        }
                      </span>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${colVis1[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                      >
                        {colVis1[key] && (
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
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Revenue Type" : "ປະເພດ"}
                  </th>
                  {colVis1.expected && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Expected" : "ຄາດໝາຍ"}
                    </th>
                  )}
                  <th className="text-right py-3 px-2 font-normal text-xs">
                    {isEn ? "Collected" : "ເກັບໄດ້"}
                  </th>
                  {colVis1.gap && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Gap" : "ສ່ວນຕ່າງ"}
                    </th>
                  )}
                  {colVis1.compliance && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Compliance" : "ອັດຕາ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {CONCESSION_BREAKDOWN.slice(
                  (pg1 - 1) * RO_PAGE_SIZE,
                  pg1 * RO_PAGE_SIZE,
                ).map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-breakdown-${row.id}`}
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(pg1 - 1) * RO_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? row.typeEn : row.typeLo}
                    </td>
                    {colVis1.expected && (
                      <td className="py-3 px-2">
                        <RevCurrencyCell
                          usd={row.expected}
                          rate={USD_TO_LAK}
                          colorClass="text-[#64748b]"
                        />
                      </td>
                    )}
                    <td className="py-3 px-2">
                      <RevCurrencyCell usd={row.paid} rate={USD_TO_LAK} />
                    </td>
                    {colVis1.gap && (
                      <td className="py-3 px-2">
                        <RevCurrencyCell
                          usd={row.gap}
                          rate={USD_TO_LAK}
                          colorClass="text-[#dc2626]"
                        />
                      </td>
                    )}
                    {colVis1.compliance && (
                      <td className="py-3 px-2 text-right">
                        <Badge
                          variant={
                            row.compliance >= 94 ? "default" : "secondary"
                          }
                          className="text-xs"
                        >
                          {row.compliance}%
                        </Badge>
                      </td>
                    )}
                    <td className="py-3 px-2">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                        >
                          <EyeIcon className="w-3 h-3" />
                          <span className="">{isEn ? "View" : "ເບິ່ງ"}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">{isEn ? "Edit" : "ແກ້ໄຂ"}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span className="">{isEn ? "Delete" : "ລຶບ"}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{
              isEn
                ? `Showing ${CONCESSION_BREAKDOWN.length > 0 ? (pg1 - 1) * RO_PAGE_SIZE + 1 : 0}–${Math.min(pg1 * RO_PAGE_SIZE, CONCESSION_BREAKDOWN.length)} of ${CONCESSION_BREAKDOWN.length} records`
                : `ສະແດງ ${CONCESSION_BREAKDOWN.length > 0 ? (pg1 - 1) * RO_PAGE_SIZE + 1 : 0}–${Math.min(pg1 * RO_PAGE_SIZE, CONCESSION_BREAKDOWN.length)} ຈາກ ${formatNumber(CONCESSION_BREAKDOWN.length)} ລາຍການ`
            }</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={pg1 === 1}
                onClick={() => setPg1((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from(
                {
                  length: Math.max(
                    1,
                    Math.ceil(CONCESSION_BREAKDOWN.length / RO_PAGE_SIZE),
                  ),
                },
                (_, i) => i + 1,
              ).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === pg1 ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === pg1 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPg1(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={
                  pg1 ===
                  Math.max(
                    1,
                    Math.ceil(CONCESSION_BREAKDOWN.length / RO_PAGE_SIZE),
                  )
                }
                onClick={() =>
                  setPg1((p) =>
                    Math.min(
                      Math.max(
                        1,
                        Math.ceil(CONCESSION_BREAKDOWN.length / RO_PAGE_SIZE),
                      ),
                      p + 1,
                    ),
                  )
                }
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-province-revenue"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Revenue by Province" : "ລາຍຮັບຕາມແຂວງ"} (
              {filteredProvinces.length})
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                className="pl-9 pr-3 h-9 w-48 border border-[#e2e8f0] dark:border-[#334155] rounded-lg text-sm bg-white dark:bg-[#1e293b] dark:text-white focus:outline-none"
                placeholder={isEn ? "Search province..." : "ຄົ້ນຫາ..."}
                value={provinceSearch}
                onChange={(e) => {
                  setProvinceSearch(e.target.value);
                  setPg2(1);
                }}
                data-testid="input-search-province"
              />
            </div>
            <div className="relative" ref={colSet2Ref}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet2((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">{isEn ? "Columns" : "ຖັນ"}</span>
              </Button>
              {showColSet2 && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "royalty",
                      "tax",
                      "customs",
                      "fee",
                      "share",
                      "status",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis2((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {
                          (isEn
                            ? {
                                royalty: "Royalty",
                                tax: "Tax",
                                customs: "Customs",
                                fee: "Fee",
                                share: "Share%",
                                status: "Status",
                              }
                            : {
                                royalty: "ຄ່າຊັບ",
                                tax: "ອາກອນ",
                                customs: "ພາສີ",
                                fee: "ຄ່າທຳ",
                                share: "ສ່ວນ%",
                                status: "ສະຖານະ",
                              })[key]
                        }
                      </span>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${colVis2[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                      >
                        {colVis2[key] && (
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
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Province" : "ແຂວງ"}
                  </th>
                  <th className="text-right py-3 px-2 font-normal text-xs">
                    {isEn ? "Total" : "ລວມ"}
                  </th>
                  {colVis2.royalty && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Royalty" : "ຄ່າຊັບ"}
                    </th>
                  )}
                  {colVis2.tax && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Tax" : "ອາກອນ"}
                    </th>
                  )}
                  {colVis2.customs && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Customs" : "ພາສີ"}
                    </th>
                  )}
                  {colVis2.fee && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Fees" : "ຄ່າທຳ"}
                    </th>
                  )}
                  {colVis2.share && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Share%" : "ສ່ວນ%"}
                    </th>
                  )}
                  {colVis2.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredProvinces
                  .slice((pg2 - 1) * RO_PAGE_SIZE, pg2 * RO_PAGE_SIZE)
                  .map((row, idx) => (
                    <tr
                      key={row.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-province-${row.id}`}
                    >
                      <td className="py-3 px-2 text-[#94a3b8] text-xs">
                        {(pg2 - 1) * RO_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                        {isEn ? row.provinceEn : row.province}
                      </td>
                      <td className="py-3 px-2">
                        <RevCurrencyCell usd={row.total} />
                      </td>
                      {colVis2.royalty && (
                        <td className="py-3 px-2">
                          <RevCurrencyCell
                            usd={row.royalty}
                            colorClass="text-[#4f46e5]"
                          />
                        </td>
                      )}
                      {colVis2.tax && (
                        <td className="py-3 px-2">
                          <RevCurrencyCell
                            usd={row.tax}
                            colorClass="text-[#7c3aed]"
                          />
                        </td>
                      )}
                      {colVis2.customs && (
                        <td className="py-3 px-2">
                          <RevCurrencyCell
                            usd={row.customs}
                            colorClass="text-[#06b6d4]"
                          />
                        </td>
                      )}
                      {colVis2.fee && (
                        <td className="py-3 px-2">
                          <RevCurrencyCell
                            usd={row.fee}
                            colorClass="text-[#f59e0b]"
                          />
                        </td>
                      )}
                      {colVis2.share && (
                        <td className="py-3 px-2 text-right text-[#64748b]">
                          {row.share}%
                        </td>
                      )}
                      {colVis2.status && (
                        <td className="py-3 px-2 text-center">
                          <Badge
                            variant={
                              row.status === "collected"
                                ? "default"
                                : row.status === "partial"
                                  ? "secondary"
                                  : "outline"
                            }
                          >
                            {row.status === "collected"
                              ? isEn
                                ? "Collected"
                                : "ເກັບ"
                              : row.status === "partial"
                                ? isEn
                                  ? "Partial"
                                  : "ບາງສ່ວນ"
                                : isEn
                                  ? "Pending"
                                  : "ລໍຖ້າ"}
                          </Badge>
                        </td>
                      )}
                      <td className="py-3 px-2">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                          >
                            <EyeIcon className="w-3 h-3" />
                            <span className="">{isEn ? "View" : "ເບິ່ງ"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                          >
                            <PencilIcon className="w-3 h-3" />
                            <span className="">{isEn ? "Edit" : "ແກ້ໄຂ"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                          >
                            <Trash2Icon className="w-3 h-3" />
                            <span className="">{isEn ? "Delete" : "ລຶບ"}</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{isEn ? `Showing ${filteredProvinces.length > 0 ? (pg2 - 1) * RO_PAGE_SIZE + 1 : 0}–${Math.min(pg2 * RO_PAGE_SIZE, filteredProvinces.length)} of ${filteredProvinces.length} records` : `ສະແດງ ${filteredProvinces.length > 0 ? (pg2 - 1) * RO_PAGE_SIZE + 1 : 0}–${Math.min(pg2 * RO_PAGE_SIZE, filteredProvinces.length)} ຈາກ ${formatNumber(filteredProvinces.length)} ລາຍການ`}</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={pg2 === 1}
                onClick={() => setPg2((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from(
                {
                  length: Math.max(
                    1,
                    Math.ceil(filteredProvinces.length / RO_PAGE_SIZE),
                  ),
                },
                (_, i) => i + 1,
              ).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === pg2 ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === pg2 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPg2(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={
                  pg2 ===
                  Math.max(
                    1,
                    Math.ceil(filteredProvinces.length / RO_PAGE_SIZE),
                  )
                }
                onClick={() =>
                  setPg2((p) =>
                    Math.min(
                      Math.max(
                        1,
                        Math.ceil(filteredProvinces.length / RO_PAGE_SIZE),
                      ),
                      p + 1,
                    ),
                  )
                }
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="table-top-companies"
          >
            <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
              <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
                {isEn ? "Top 10 Revenue Companies" : "10 ບໍລິສັດລາຍຮັບສູງສຸດ"}
              </h3>
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  className="pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#334155] rounded-md text-sm bg-white dark:bg-[#1e293b] dark:text-white"
                  placeholder={isEn ? "Search company..." : "ຄົ້ນຫາບໍລິສັດ..."}
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                  data-testid="input-search-company"
                />
              </div>
            </div>
            <div className="space-y-3">
              {filteredCompanies.map((company) => (
                <div
                  key={company.id}
                  className="flex items-center gap-3"
                  data-testid={`row-company-${company.id}`}
                >
                  <span className="text-sm text-[#64748b] w-6 shrink-0">
                    {company.id}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-sm font-medium text-[#1e293b] dark:text-white truncate">
                        {isEn ? company.nameEn : company.nameLo}
                      </span>
                      <Badge
                        variant={
                          company.status === "paid"
                            ? "default"
                            : company.status === "partial"
                              ? "secondary"
                              : "destructive"
                        }
                        className="text-[10px] shrink-0"
                      >
                        {company.status === "paid"
                          ? isEn
                            ? "Paid"
                            : "ຊຳລະແລ້ວ"
                          : company.status === "partial"
                            ? isEn
                              ? "Partial"
                              : "ບາງສ່ວນ"
                            : isEn
                              ? "Overdue"
                              : "ຄ້າງ"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-1 text-xs text-[#94a3b8]">
                      <span>{isEn ? company.mineralEn : company.mineral}</span>
                      <span
                        className="font-semibold text-[#1e293b] dark:text-white"
                        title={fmtLAKFull(usdToLak(company.annual, USD_TO_LAK))}
                      >
                        {fmtLAKShort(usdToLak(company.annual, USD_TO_LAK))}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-[#e2e8f0] dark:bg-[#334155] rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full bg-[#4f46e5] rounded-full"
                          style={{
                            width: `${(company.paid / company.annual) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs text-[#94a3b8] shrink-0">
                        {Math.round((company.paid / company.annual) * 100)}%
                      </span>
                    </div>
                    {company.balance > 0 && (
                      <p className="text-[10px] text-[#dc2626] mt-0.5">
                        {isEn ? "Balance" : "ຍອດຄ້າງ"}:{" "}
                        {formatDollar(company.balance)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-payment-province"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Payment Collection by Province" : "ການເກັບລາຍຮັບຕາມແຂວງ"}
            </h3>
            <div className="space-y-4">
              {PAYMENT_PROVINCES.map((prov, idx) => {
                const pct = Math.round((prov.collected / prov.target) * 100);
                return (
                  <div key={idx} data-testid={`payment-province-${idx}`}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-medium text-[#1e293b] dark:text-white">
                        {isEn ? prov.nameEn : prov.nameLo}
                      </span>
                      <span className="text-xs text-[#64748b]">
                        {formatDollar(prov.collected)} /{" "}
                        {formatDollar(prov.target)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={pct} className="h-2 flex-1" />
                      <span
                        className={`text-xs font-medium shrink-0 ${pct >= 90 ? "text-[#16a34a]" : pct >= 75 ? "text-[#d97706]" : "text-[#dc2626]"}`}
                      >
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
