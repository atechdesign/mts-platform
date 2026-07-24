import { useState, useMemo, useCallback, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { useQuery } from "@tanstack/react-query";
import { type CompanyData } from "@/lib/companyData";
import type { SavedCalculation } from "@/lib/calculationStore";
import { ResourceCalcSummaryReport } from "@/pages/reports/ResourceCalcSummaryReport";
import { ObligationCollectionSummaryReport } from "@/pages/reports/ObligationCollectionSummaryReport";
import { MachineryContractRenewalReport } from "@/pages/reports/MachineryContractRenewalReport";
import {
  SearchIcon,
  StarIcon,
  MoreVerticalIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ArrowLeftIcon,
  FileTextIcon,
  DownloadIcon,
  PrinterIcon,
  CalendarIcon,
  FilterIcon,
  FileBarChart2Icon,
  BuildingIcon,
  PickaxeIcon,
  TruckIcon,
  ShieldCheckIcon,
  DollarSignIcon,
  BarChart3Icon,
  ClipboardListIcon,
  LandmarkIcon,
  MapPinIcon,
  PackageIcon,
  ScaleIcon,
  AlertTriangleIcon,
  UsersIcon,
  GlobeIcon,
  TrendingUpIcon,
  WalletIcon,
  ReceiptIcon,
  PlusIcon,
  Trash2Icon,
  EditIcon,
  EyeIcon,
  SaveIcon,
  FileSpreadsheetIcon,
  CheckIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { normalizeSearchText } from "@/lib/searchText";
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
import { formatNumber } from "@/lib/utils";


type Lang = "lo" | "en";
type I18nEntry = { lo: string; en: string };
const t = (entry: I18nEntry, lang: Lang) => entry[lang];

const i18n = {
  pageTitle: { lo: "ລາຍງານ", en: "Reports" },
  pageDesc: {
    lo: "ລາຍງານສະຫຼຸບ ແລະ ວິເຄາະຂໍ້ມູນລະອຽດຈາກທຸກໂມດູນ",
    en: "Summary and detailed analytical reports across all system modules",
  },
  tabStandard: { lo: "ລາຍງານມາດຕະຖານ", en: "Standard Reports" },
  tabCustom: { lo: "ລາຍງານກຳນົດເອງ", en: "Custom Reports" },
  searchPlaceholder: { lo: "ພິມຊື່ລາຍງານ...", en: "Type report name here..." },
  favorites: { lo: "ລາຍການທີ່ມັກ", en: "Favourites" },
  noFavorites: { lo: "ຍັງບໍ່ມີລາຍງານທີ່ມັກ", en: "No favourite reports yet" },
  noFavoritesHint: {
    lo: "ກົດໄອຄອນດາວ ☆ ເພື່ອເພີ່ມລາຍງານທີ່ມັກ",
    en: "Click the star icon ☆ to add favourite reports",
  },
  back: { lo: "ກັບຄືນ", en: "Back" },
  print: { lo: "ພິມ", en: "Print" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  period: { lo: "ໄລຍະເວລາ", en: "Period" },
  monthly: { lo: "ລາຍເດືອນ", en: "Monthly" },
  yearly: { lo: "ລາຍປີ", en: "Yearly" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  allCompanies: { lo: "ທຸກບໍລິສັດ", en: "All Companies" },
  noResults: { lo: "ບໍ່ພົບລາຍງານ", en: "No reports found" },
  noResultsHint: {
    lo: "ລອງຄົ້ນຫາດ້ວຍຄຳອື່ນ",
    en: "Try a different search term",
  },
  customEmpty: { lo: "ຍັງບໍ່ມີລາຍງານກຳນົດເອງ", en: "No custom reports yet" },
  customEmptyHint: {
    lo: "ທ່ານສາມາດສ້າງລາຍງານກຳນົດເອງໂດຍກົດ 'ສ້າງລາຍງານ' ຈາກລາຍງານມາດຕະຖານ",
    en: "You can create custom reports by clicking 'Create Report' from standard reports",
  },
  reportsCount: { lo: "ລາຍງານ", en: "reports" },
  total: { lo: "ລວມ", en: "Total" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  quantity: { lo: "ປະລິມານ", en: "Quantity" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  status: { lo: "ສະຖານະ", en: "Status" },
  date: { lo: "ວັນທີ", en: "Date" },
  province: { lo: "ແຂວງ", en: "Province" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  pending: { lo: "ລໍຖ້າອະນຸມັດ", en: "Pending" },
  rejected: { lo: "ຖືກປະຕິເສດ", en: "Rejected" },
  draft: { lo: "ຮ່າງ", en: "Draft" },
  revenue: { lo: "ລາຍຮັບ", en: "Revenue" },
  royalty: { lo: "ຄ່າພາກຫຼວງ", en: "Royalty" },
  fee: { lo: "ຄ່າທຳນຽມ", en: "Fee" },
  ton: { lo: "ໂຕນ", en: "Tons" },
  usd: { lo: "ໂດລາ", en: "USD" },
};

type ReportCategory = {
  id: string;
  name: I18nEntry;
  icon: any;
  audience: I18nEntry;
  reports: ReportItem[];
};

type ReportItem = {
  id: string;
  name: I18nEntry;
  description?: I18nEntry;
  audience?: I18nEntry;
  purpose?: I18nEntry;
  reportType: string;
};

const REPORT_CATEGORIES: ReportCategory[] = [
  {
    id: "summary_reports",
    name: { lo: "ລາຍງານລວມ", en: "Summary Reports" },
    icon: FileBarChart2Icon,
    audience: {
      lo: "ສຳລັບຜູ້ບໍລິຫານ ແລະ ກະຊວງການເງິນ",
      en: "For executives & Ministry of Finance",
    },
    reports: [
      {
        id: "resource_calc_summary",
        name: {
          lo: "ສັງລວມການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
          en: "Resource Calculation Summary",
        },
        purpose: {
          lo: "ສະຫຼຸບການເກັບຄ່າຊັບພະຍາກອນແຮ່ທາດ ປະຈຳເດືອນ ຫຼື ປະຈຳປີ",
          en: "Monthly/annual resource fee collection summary",
        },
        reportType: "resource_calc_summary",
      },
      {
        id: "obligation_collection_summary",
        name: {
          lo: "ສັງລວມພັນທະຕ່າງໆ ທີ່ເກັບໄດ້ຈາກບັນດາໂຄງການຂຸດຄົ້ນແຮ່ທາດ",
          en: "Summary of Obligations Collected from Mining Projects",
        },
        purpose: {
          lo: "ສະຫຼຸບລາຍຮັບທີ່ເກັບໄດ້ ປະຈຳເດືອນ ຫຼື ປະຈຳປີ ພ້ອມຍອດສະສົມ",
          en: "Monthly/annual obligation collection with running totals",
        },
        reportType: "obligation_collection_summary",
      },
      {
        id: "machinery_contract_renewal",
        name: {
          lo: "ລາຍງານການຕໍ່ສັນຍາກົນຈັກໜັກ",
          en: "Machinery Contract Renewal Report",
        },
        purpose: {
          lo: "ຕິດຕາມໄລຍະສັນຍາລາຍປີ, ລາຍການໃກ້ໝົດອາຍຸ, ແລະ ລາຍການທີ່ຍັງບໍ່ມີສັນຍາ",
          en: "Track yearly machinery contracts, expiring renewals, and rows missing contracts",
        },
        reportType: "machinery_contract_renewal",
      },
    ],
  },
];

const CHART_COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#06b6d4",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
  "#f97316",
  "#14b8a6",
  "#ef4444",
];

const months = {
  lo: [
    "ມັງກອນ",
    "ກຸມພາ",
    "ມີນາ",
    "ເມສາ",
    "ພຶດສະພາ",
    "ມິຖຸນາ",
    "ກໍລະກົດ",
    "ສິງຫາ",
    "ກັນຍາ",
    "ຕຸລາ",
    "ພະຈິກ",
    "ທັນວາ",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

const demoData: SavedCalculation[] = [
  {
    id: "#MTS-001",
    company: "ບໍລິສັດ ລາວ ມາຍນິ້ງ ຈຳກັດ",
    companyTin: "1000123555",
    companyAddress: "ນະຄອນຫຼວງວຽງຈັນ",
    companyPhone: "021555666",
    companyNameEn: "Lao Mining Co., Ltd",
    mineral: "ທອງແດງ (Copper)",
    quantity: "850.00 ໂຕນ",
    totalValue: "$1,975,610.50",
    grandTotalNumeric: 177804.95,
    dueDate: "25/02/2026",
    status: "approved",
    statusLabel: "ອະນຸມັດແລ້ວ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-01-15T08:00:00.000Z",
    documentNumber: "1001",
    items: [
      {
        mineralType: "copper",
        mineralLabel: "ທອງແດງ",
        quantity: "850",
        moisture: "2",
        quality: "95",
        marketPrice: "8430.13",
        contractNumber: "CTR-2026-001",
        date: "15/01/2026",
        totalValue: 177804.95,
        unitPrice: 8009.62,
        salesValue: 6808177.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-002",
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ ຈຳກັດຜູ້ດຽວ",
    companyTin: "2000234666",
    companyAddress: "ນະຄອນຫຼວງວຽງຈັນ",
    companyPhone: "021777888",
    companyNameEn: "AIDC Technology Sole Co., Ltd",
    mineral: "ແຮ່ກົ່ວ (Tin Ore)",
    quantity: "1,250.00 ໂຕນ",
    totalValue: "$36,022,500.00",
    grandTotalNumeric: 3242025.0,
    dueDate: "18/02/2026",
    status: "approved",
    statusLabel: "ອະນຸມັດແລ້ວ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-01-20T08:00:00.000Z",
    documentNumber: "1002",
    items: [
      {
        mineralType: "tin",
        mineralLabel: "ແຮ່ກົ່ວ",
        quantity: "1250",
        moisture: "1",
        quality: "98",
        marketPrice: "28818",
        contractNumber: "CTR-2026-002",
        date: "20/01/2026",
        totalValue: 3242025.0,
        unitPrice: 28233.64,
        salesValue: 35292050.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-003",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyTin: "3000345777",
    companyAddress: "ແຂວງສະຫວັນນະເຂດ",
    companyPhone: "041333444",
    companyNameEn: "Lao Minerals Co., Ltd",
    mineral: "ທອງຄຳ (Gold)",
    quantity: "120.00 ໂຕນ",
    totalValue: "$279,060.00",
    grandTotalNumeric: 25115.4,
    dueDate: "10/03/2026",
    status: "pending",
    statusLabel: "ລໍຖ້າອະນຸມັດ",
    risk: "Medium Risk",
    riskColor: "text-[#f59e0b]",
    riskBg: "bg-[#fffbeb]",
    riskBorder: "border-[#fde68a]",
    riskDot: "bg-[#f59e0b]",
    createdAt: "2026-02-05T08:00:00.000Z",
    documentNumber: "1003",
    items: [
      {
        mineralType: "gold",
        mineralLabel: "ທອງຄຳ",
        quantity: "120",
        moisture: "0",
        quality: "100",
        marketPrice: "2325.50",
        contractNumber: "CTR-2026-003",
        date: "05/02/2026",
        totalValue: 25115.4,
        unitPrice: 2325.5,
        salesValue: 279060.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-004",
    company: "ບໍລິສັດ ຄຳຂຸດຄົ້ນ ຈຳກັດ",
    companyTin: "4000456888",
    companyAddress: "ແຂວງຫຼວງພະບາງ",
    companyPhone: "071222333",
    companyNameEn: "Gold Mining Co., Ltd",
    mineral: "ຖ່ານຫີນ (Coal)",
    quantity: "5,000.00 ໂຕນ",
    totalValue: "$677,000.00",
    grandTotalNumeric: 60930.0,
    dueDate: "20/03/2026",
    status: "pending",
    statusLabel: "ລໍຖ້າອະນຸມັດ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-02-10T08:00:00.000Z",
    documentNumber: "1004",
    items: [
      {
        mineralType: "coal",
        mineralLabel: "ຖ່ານຫີນ",
        quantity: "5000",
        moisture: "3",
        quality: "100",
        marketPrice: "135.40",
        contractNumber: "CTR-2026-004",
        date: "10/02/2026",
        totalValue: 60930.0,
        unitPrice: 133.37,
        salesValue: 666850.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-005",
    company: "ບໍລິສັດ ລາວ ມາຍນິ້ງ ຈຳກັດ",
    companyTin: "1000123555",
    companyAddress: "ນະຄອນຫຼວງວຽງຈັນ",
    companyPhone: "021555666",
    companyNameEn: "Lao Mining Co., Ltd",
    mineral: "ເຫຼັກ (Iron Ore)",
    quantity: "3,200.00 ໂຕນ",
    totalValue: "$360,800.00",
    grandTotalNumeric: 32472.0,
    dueDate: "15/03/2026",
    status: "rejected",
    statusLabel: "ຖືກປະຕິເສດ",
    risk: "High Risk",
    riskColor: "text-[#dc2626]",
    riskBg: "bg-[#fef2f2]",
    riskBorder: "border-[#fecaca]",
    riskDot: "bg-[#dc2626]",
    createdAt: "2026-02-12T08:00:00.000Z",
    documentNumber: "1005",
    items: [
      {
        mineralType: "iron",
        mineralLabel: "ເຫຼັກ",
        quantity: "3200",
        moisture: "0",
        quality: "100",
        marketPrice: "112.75",
        contractNumber: "CTR-2026-005",
        date: "12/02/2026",
        totalValue: 32472.0,
        unitPrice: 112.75,
        salesValue: 360800.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-006",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ ຈຳກັດ",
    companyTin: "5000567999",
    companyAddress: "ແຂວງຄຳມ່ວນ",
    companyPhone: "051444555",
    companyNameEn: "Phu Bia Mining Co., Ltd",
    mineral: "ທອງຄຳ (Gold)",
    quantity: "75.50 ໂຕນ",
    totalValue: "$4,520,000.00",
    grandTotalNumeric: 406800.0,
    dueDate: "05/04/2026",
    status: "approved",
    statusLabel: "ອະນຸມັດແລ້ວ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-03-01T08:00:00.000Z",
    documentNumber: "1006",
    items: [
      {
        mineralType: "gold",
        mineralLabel: "ທອງຄຳ",
        quantity: "75.5",
        moisture: "0",
        quality: "99.9",
        marketPrice: "59867.55",
        contractNumber: "CTR-2026-006",
        date: "01/03/2026",
        totalValue: 406800.0,
        unitPrice: 59867.55,
        salesValue: 4520000.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-007",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ ຈຳກັດ",
    companyTin: "6000678000",
    companyAddress: "ແຂວງວຽງຈັນ",
    companyPhone: "023111222",
    companyNameEn: "Lane Xang Minerals Co., Ltd",
    mineral: "ທອງແດງ (Copper)",
    quantity: "2,100.00 ໂຕນ",
    totalValue: "$17,640,000.00",
    grandTotalNumeric: 1587600.0,
    dueDate: "12/04/2026",
    status: "approved",
    statusLabel: "ອະນຸມັດແລ້ວ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-03-05T08:00:00.000Z",
    documentNumber: "1007",
    items: [
      {
        mineralType: "copper",
        mineralLabel: "ທອງແດງ",
        quantity: "2100",
        moisture: "1.5",
        quality: "96",
        marketPrice: "8400",
        contractNumber: "CTR-2026-007",
        date: "05/03/2026",
        totalValue: 1587600.0,
        unitPrice: 8232.0,
        salesValue: 17287200.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-008",
    company: "ບໍລິສັດ ບໍ່ແຮ່ ສີລາມະນີ ຈຳກັດ",
    companyTin: "7000789111",
    companyAddress: "ແຂວງຜົ້ງສາລີ",
    companyPhone: "088222333",
    companyNameEn: "Silamani Mining Co., Ltd",
    mineral: "ບາຣິດ (Barite)",
    quantity: "4,500.00 ໂຕນ",
    totalValue: "$1,125,000.00",
    grandTotalNumeric: 101250.0,
    dueDate: "22/04/2026",
    status: "pending",
    statusLabel: "ລໍຖ້າອະນຸມັດ",
    risk: "Medium Risk",
    riskColor: "text-[#f59e0b]",
    riskBg: "bg-[#fffbeb]",
    riskBorder: "border-[#fde68a]",
    riskDot: "bg-[#f59e0b]",
    createdAt: "2026-03-10T08:00:00.000Z",
    documentNumber: "1008",
    items: [
      {
        mineralType: "barite",
        mineralLabel: "ບາຣິດ",
        quantity: "4500",
        moisture: "2",
        quality: "90",
        marketPrice: "250",
        contractNumber: "CTR-2026-008",
        date: "10/03/2026",
        totalValue: 101250.0,
        unitPrice: 245.0,
        salesValue: 1102500.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-009",
    company: "ບໍລິສັດ ຈະເລີນຊັບ ມາຍນິ້ງ ຈຳກັດ",
    companyTin: "8000890222",
    companyAddress: "ນະຄອນຫຼວງວຽງຈັນ",
    companyPhone: "021888999",
    companyNameEn: "Chalernsap Mining Co., Ltd",
    mineral: "ຖ່ານຫີນ (Coal)",
    quantity: "8,000.00 ໂຕນ",
    totalValue: "$1,080,000.00",
    grandTotalNumeric: 97200.0,
    dueDate: "30/04/2026",
    status: "approved",
    statusLabel: "ອະນຸມັດແລ້ວ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-03-15T08:00:00.000Z",
    documentNumber: "1009",
    items: [
      {
        mineralType: "coal",
        mineralLabel: "ຖ່ານຫີນ",
        quantity: "8000",
        moisture: "3",
        quality: "100",
        marketPrice: "135.0",
        contractNumber: "CTR-2026-009",
        date: "15/03/2026",
        totalValue: 97200.0,
        unitPrice: 130.95,
        salesValue: 1047600.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-010",
    company: "ບໍລິສັດ ວັນເວ ພະລັງງານ ຈຳກັດ",
    companyTin: "9000901333",
    companyAddress: "ແຂວງຜົ້ງສາລີ",
    companyPhone: "088333444",
    companyNameEn: "Wanwei Energy Co., Ltd",
    mineral: "ຖ່ານຫີນ (Coal)",
    quantity: "6,500.00 ໂຕນ",
    totalValue: "$877,500.00",
    grandTotalNumeric: 78975.0,
    dueDate: "08/05/2026",
    status: "draft",
    statusLabel: "ຮ່າງ",
    risk: "Medium Risk",
    riskColor: "text-[#f59e0b]",
    riskBg: "bg-[#fffbeb]",
    riskBorder: "border-[#fde68a]",
    riskDot: "bg-[#f59e0b]",
    createdAt: "2026-03-20T08:00:00.000Z",
    documentNumber: "1010",
    items: [
      {
        mineralType: "coal",
        mineralLabel: "ຖ່ານຫີນ",
        quantity: "6500",
        moisture: "2.5",
        quality: "100",
        marketPrice: "135.0",
        contractNumber: "CTR-2026-010",
        date: "20/03/2026",
        totalValue: 78975.0,
        unitPrice: 131.63,
        salesValue: 855562.5,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-011",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyTin: "3000345777",
    companyAddress: "ແຂວງສະຫວັນນະເຂດ",
    companyPhone: "041333444",
    companyNameEn: "Lao Minerals Co., Ltd",
    mineral: "ແຮ່ສັງກະສີ (Zinc)",
    quantity: "1,800.00 ໂຕນ",
    totalValue: "$4,500,000.00",
    grandTotalNumeric: 405000.0,
    dueDate: "15/05/2026",
    status: "approved",
    statusLabel: "ອະນຸມັດແລ້ວ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-04-01T08:00:00.000Z",
    documentNumber: "1011",
    items: [
      {
        mineralType: "zinc",
        mineralLabel: "ແຮ່ສັງກະສີ",
        quantity: "1800",
        moisture: "1",
        quality: "97",
        marketPrice: "2500",
        contractNumber: "CTR-2026-011",
        date: "01/04/2026",
        totalValue: 405000.0,
        unitPrice: 2425.0,
        salesValue: 4365000.0,
        rate: 9,
      },
    ],
  },
  {
    id: "#MTS-012",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ ຈຳກັດ",
    companyTin: "5000567999",
    companyAddress: "ແຂວງຄຳມ່ວນ",
    companyPhone: "051444555",
    companyNameEn: "Phu Bia Mining Co., Ltd",
    mineral: "ເງິນ (Silver)",
    quantity: "45.00 ໂຕນ",
    totalValue: "$1,350,000.00",
    grandTotalNumeric: 121500.0,
    dueDate: "20/05/2026",
    status: "pending",
    statusLabel: "ລໍຖ້າອະນຸມັດ",
    risk: "Low Risk",
    riskColor: "text-[#047857]",
    riskBg: "bg-[#d1fae5]",
    riskBorder: "border-[#a7f3d0]",
    riskDot: "bg-[#10b981]",
    createdAt: "2026-04-05T08:00:00.000Z",
    documentNumber: "1012",
    items: [
      {
        mineralType: "silver",
        mineralLabel: "ເງິນ",
        quantity: "45",
        moisture: "0",
        quality: "99.5",
        marketPrice: "30000",
        contractNumber: "CTR-2026-012",
        date: "05/04/2026",
        totalValue: 121500.0,
        unitPrice: 29850.0,
        salesValue: 1343250.0,
        rate: 9,
      },
    ],
  },
];

const FAVORITES_KEY = "mts_report_favorites";

function getFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY); // allowed: usePreference fast-paint cache (report favorites)
    return raw
      ? JSON.parse(raw)
      : ["total_revenue_summary", "revenue_by_mineral", "production_volume"];
  } catch {
    return [];
  }
}

function setFavorites(ids: string[]) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids)); // allowed: usePreference fast-paint cache (report favorites)
}

const ChartTooltipContent = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg p-3">
        <p className="text-xs text-[#64748b] mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p
            key={i}
            className="text-sm font-semibold"
            style={{ color: p.color }}
          >
            {p.name}: ${Number(p.value).toLocaleString()}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

function ReportDetailView(props: {
  report: ReportItem;
  language: Lang;
  onBack: () => void;
  data: SavedCalculation[];
  initialPeriod?: "yearly" | "monthly";
  initialYear?: number;
  initialMonth?: number;
}) {
  if (props.report.reportType === "machinery_contract_renewal") {
    return (
      <MachineryContractRenewalReport
        language={props.language}
        onBack={props.onBack}
      />
    );
  }

  if (props.data.length === 0) {
    return (
      <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
        <div className="sticky top-[64px] z-10 bg-[#f8faff]/95 dark:bg-[#0f111a]/95 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#2a2d3e] px-3 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={props.onBack}
              className="rounded-xl border-[#e2e8f0] dark:border-[#2a2d3e]"
            >
              <ArrowLeftIcon className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-lg font-bold text-[#1e293b] dark:text-white">
                {t(props.report.name, props.language)}
              </h1>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                {props.language === "lo"
                  ? "ລາຍງານນີ້ໃຊ້ຂໍ້ມູນຈາກ /api/calculations"
                  : "This report uses /api/calculations data"}
              </p>
            </div>
          </div>
        </div>
        <div className="px-3 sm:px-6 py-8">
          <div className="bg-white dark:bg-[#1a1d2e] border border-dashed border-[#cbd5e1] dark:border-[#2a2d3e] rounded-2xl p-10 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eef2ff] dark:bg-[#1e1b4b]/40 flex items-center justify-center mb-4">
              <FileTextIcon className="w-6 h-6 text-[#4f46e5]" />
            </div>
            <p className="text-sm font-bold text-[#1e293b] dark:text-white">
              {props.language === "lo"
                ? "ຍັງບໍ່ມີຂໍ້ມູນຄິດໄລ່ຈິງສຳລັບລາຍງານນີ້"
                : "No live calculation data is available for this report"}
            </p>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-2 max-w-xl mx-auto">
              {props.language === "lo"
                ? "ລະບົບຈະບໍ່ດຶງ demoData ມາສະແດງແທນຂໍ້ມູນຈິງ. ເມື່ອມີ calculation ຈາກ API ແລ້ວ ລາຍງານຈະສະແດງອັດຕະໂນມັດ."
                : "The page no longer substitutes demoData for live records. Once calculations exist in the API, this report will render automatically."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Custom report types render their own detail view.
  if (props.report.reportType === "resource_calc_summary") {
    return (
      <ResourceCalcSummaryReport
        language={props.language}
        data={props.data}
        initialYear={props.initialYear}
        initialMonth={props.initialMonth}
        onBack={props.onBack}
        title={props.report.name}
      />
    );
  }
  if (props.report.reportType === "obligation_collection_summary") {
    return (
      <ObligationCollectionSummaryReport
        language={props.language}
        data={props.data}
        initialYear={props.initialYear}
        initialMonth={props.initialMonth}
        onBack={props.onBack}
        title={props.report.name}
      />
    );
  }
  return <GenericReportDetailView {...props} />;
}

function GenericReportDetailView({
  report,
  language,
  onBack,
  data,
  initialPeriod = "yearly",
  initialYear = 2026,
  initialMonth,
}: {
  report: ReportItem;
  language: Lang;
  onBack: () => void;
  data: SavedCalculation[];
  initialPeriod?: "yearly" | "monthly";
  initialYear?: number;
  initialMonth?: number;
}) {
  const [periodType, setPeriodType] = useState<"monthly" | "yearly">(
    initialPeriod,
  );
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedMonth, setSelectedMonth] = useState(
    initialMonth ?? new Date().getMonth(),
  );

  const filteredData = useMemo(() => {
    return data.filter((c) => {
      if (!c.createdAt) return true;
      try {
        const d = new Date(c.createdAt);
        if (isNaN(d.getTime())) return true;
        if (periodType === "monthly")
          return (
            d.getMonth() === selectedMonth && d.getFullYear() === selectedYear
          );
        return d.getFullYear() === selectedYear;
      } catch {
        return true;
      }
    });
  }, [data, periodType, selectedMonth, selectedYear]);

  const mineralBreakdown = useMemo(() => {
    const map: Record<
      string,
      { revenue: number; quantity: number; count: number }
    > = {};
    filteredData.forEach((c) => {
      const label = c.mineral.split(" (")[0];
      if (!map[label]) map[label] = { revenue: 0, quantity: 0, count: 0 };
      map[label].revenue += c.grandTotalNumeric;
      const qty = parseFloat(c.quantity.replace(/[^0-9.]/g, "")) || 0;
      map[label].quantity += qty;
      map[label].count++;
    });
    return Object.entries(map)
      .map(([name, v], i) => ({
        name,
        ...v,
        color: CHART_COLORS[i % CHART_COLORS.length],
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredData]);

  const companyBreakdown = useMemo(() => {
    const map: Record<string, { revenue: number; count: number }> = {};
    filteredData.forEach((c) => {
      if (!map[c.company]) map[c.company] = { revenue: 0, count: 0 };
      map[c.company].revenue += c.grandTotalNumeric;
      map[c.company].count++;
    });
    return Object.entries(map)
      .map(([name, v], i) => ({
        name,
        ...v,
        color: CHART_COLORS[i % CHART_COLORS.length],
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredData]);

  const monthlyBreakdown = useMemo(() => {
    const arr = months[language].map((m, i) => ({
      name: m,
      revenue: 0,
      count: 0,
      month: i,
    }));
    filteredData.forEach((c) => {
      if (!c.createdAt) return;
      try {
        const d = new Date(c.createdAt);
        if (!isNaN(d.getTime())) {
          arr[d.getMonth()].revenue += c.grandTotalNumeric;
          arr[d.getMonth()].count++;
        }
      } catch (err) { console.warn("[Ignored Error]", err); }
    });
    return arr;
  }, [filteredData, language]);

  const provinceBreakdown = useMemo(() => {
    const map: Record<string, { revenue: number; count: number }> = {};
    filteredData.forEach((c) => {
      const prov =
        c.companyAddress || (language === "lo" ? "ບໍ່ລະບຸ" : "Unknown");
      if (!map[prov]) map[prov] = { revenue: 0, count: 0 };
      map[prov].revenue += c.grandTotalNumeric;
      map[prov].count++;
    });
    return Object.entries(map)
      .map(([name, v], i) => ({
        name,
        ...v,
        color: CHART_COLORS[i % CHART_COLORS.length],
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredData, language]);

  const totalRevenue = filteredData.reduce(
    (s, c) => s + c.grandTotalNumeric,
    0,
  );

  const statusBreakdown = useMemo(() => {
    const approved = filteredData.filter((c) => c.status === "approved").length;
    const pending = filteredData.filter((c) => c.status === "pending").length;
    const rejected = filteredData.filter((c) => c.status === "rejected").length;
    const draft = filteredData.filter((c) => c.status === "draft").length;
    return [
      { name: t(i18n.approved, language), value: approved, color: "#10b981" },
      { name: t(i18n.pending, language), value: pending, color: "#f59e0b" },
      { name: t(i18n.rejected, language), value: rejected, color: "#ef4444" },
      { name: t(i18n.draft, language), value: draft, color: "#94a3b8" },
    ].filter((d) => d.value > 0);
  }, [filteredData, language]);

  const renderContent = () => {
    switch (report.reportType) {
      case "revenue_summary":
      case "revenue_analytics":
      case "financial_overview":
      case "executive_dashboard":
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard
                label={
                  t(i18n.total, language) + " " + t(i18n.revenue, language)
                }
                value={`$${totalRevenue.toLocaleString()}`}
                color="#4f46e5"
              />
              <StatCard
                label={t({ lo: "ຈຳນວນລາຍການ", en: "Total Items" }, language)}
                value={filteredData.length.toString()}
                color="#06b6d4"
              />
              <StatCard
                label={t(i18n.approved, language)}
                value={filteredData
                  .filter((c) => c.status === "approved")
                  .length.toString()}
                color="#10b981"
              />
              <StatCard
                label={t(i18n.pending, language)}
                value={filteredData
                  .filter((c) => c.status === "pending")
                  .length.toString()}
                color="#f59e0b"
              />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ChartCard
                title={t(
                  { lo: "ລາຍຮັບຕາມເດືອນ", en: "Revenue by Month" },
                  language,
                )}
              >
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={monthlyBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`}
                    />
                    <Tooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="revenue"
                      name={t(i18n.revenue, language)}
                      fill="#4f46e5"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard
                title={t({ lo: "ສະຖານະ", en: "Status Distribution" }, language)}
              >
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {statusBreakdown.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
            <TableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      #
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.company, language)}
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.mineral, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.quantity, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.revenue, language)}
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.status, language)}
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.date, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((c, i) => (
                    <tr
                      key={c.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                      data-testid={`row-report-${i}`}
                    >
                      <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                      <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#e2e8f0] font-medium">
                        {c.company}
                      </td>
                      <td className="py-2.5 px-3 text-[#475569] dark:text-[#94a3b8]">
                        {c.mineral.split(" (")[0]}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {formatNumber(c.quantity)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                        ${c.grandTotalNumeric.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge status={c.status} label={c.statusLabel} />
                      </td>
                      <td className="py-2.5 px-3 text-[#64748b]">
                        {c.dueDate}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#4f46e5]/20">
                    <td
                      colSpan={4}
                      className="py-3 px-3 font-bold text-[#1e293b] dark:text-white"
                    >
                      {t(i18n.total, language)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#4f46e5] text-base">
                      ${totalRevenue.toLocaleString()}
                    </td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </TableCard>
          </div>
        );

      case "revenue_by_mineral":
      case "royalty_by_mineral":
      case "production_by_mineral":
      case "concessions_by_mineral":
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ChartCard
                title={t(
                  { lo: "ລາຍຮັບຕາມແຮ່ທາດ", en: "Revenue by Mineral" },
                  language,
                )}
              >
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={mineralBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      dataKey="revenue"
                      nameKey="name"
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {mineralBreakdown.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltipContent />} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard
                title={t(
                  { lo: "ປະລິມານຕາມແຮ່ທາດ", en: "Volume by Mineral" },
                  language,
                )}
              >
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={mineralBreakdown} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fontSize: 11 }}
                      width={100}
                    />
                    <Tooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="revenue"
                      name={t(i18n.revenue, language)}
                      radius={[0, 4, 4, 0]}
                    >
                      {mineralBreakdown.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
            <TableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      #
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.mineral, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t({ lo: "ຈຳນວນລາຍການ", en: "Items" }, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.quantity, language)} ({t(i18n.ton, language)})
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.revenue, language)} ({t(i18n.usd, language)})
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {mineralBreakdown.map((m, i) => (
                    <tr
                      key={m.name}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                    >
                      <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full mr-2"
                          style={{ backgroundColor: m.color }}
                        />
                        <span className="font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                          {m.name}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {formatNumber(m.count)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {m.quantity.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                        ${m.revenue.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4f46e5] font-medium">
                        {totalRevenue > 0
                          ? ((m.revenue / totalRevenue) * 100).toFixed(1)
                          : 0}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#4f46e5]/20">
                    <td
                      colSpan={2}
                      className="py-3 px-3 font-bold text-[#1e293b] dark:text-white"
                    >
                      {t(i18n.total, language)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      {mineralBreakdown.reduce((s, m) => s + m.count, 0)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      {mineralBreakdown
                        .reduce((s, m) => s + m.quantity, 0)
                        .toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#4f46e5]">
                      ${totalRevenue.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">100%</td>
                  </tr>
                </tfoot>
              </table>
            </TableCard>
          </div>
        );

      case "revenue_by_company":
      case "royalty_by_company":
      case "production_by_company":
      case "company_directory":
      case "company_rankings":
      case "payment_history":
      case "outstanding_payments":
        return (
          <div className="space-y-5">
            <ChartCard
              title={t(
                { lo: "ລາຍຮັບຕາມບໍລິສັດ", en: "Revenue by Company" },
                language,
              )}
            >
              <ResponsiveContainer
                width="100%"
                height={Math.max(250, companyBreakdown.length * 38)}
              >
                <BarChart data={companyBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    width={200}
                  />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="revenue"
                    name={t(i18n.revenue, language)}
                    radius={[0, 4, 4, 0]}
                  >
                    {companyBreakdown.map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <TableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      #
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.company, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t({ lo: "ຈຳນວນ", en: "Count" }, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.revenue, language)} ({t(i18n.usd, language)})
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {companyBreakdown.map((c, i) => (
                    <tr
                      key={c.name}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                    >
                      <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                      <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                        {c.name}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {formatNumber(c.count)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                        ${c.revenue.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4f46e5] font-medium">
                        {totalRevenue > 0
                          ? ((c.revenue / totalRevenue) * 100).toFixed(1)
                          : 0}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#4f46e5]/20">
                    <td
                      colSpan={2}
                      className="py-3 px-3 font-bold text-[#1e293b] dark:text-white"
                    >
                      {t(i18n.total, language)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      {companyBreakdown.reduce((s, c) => s + c.count, 0)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#4f46e5]">
                      ${totalRevenue.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">100%</td>
                  </tr>
                </tfoot>
              </table>
            </TableCard>
          </div>
        );

      case "monthly_revenue":
      case "monthly_production":
      case "quarterly_summary":
      case "mof_monthly":
        return (
          <div className="space-y-5">
            <ChartCard
              title={t(
                { lo: "ລາຍຮັບລາຍເດືອນ", en: "Monthly Revenue" },
                language,
              )}
            >
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={monthlyBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`}
                  />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="revenue"
                    name={t(i18n.revenue, language)}
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <TableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t({ lo: "ເດືອນ", en: "Month" }, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t({ lo: "ຈຳນວນ", en: "Count" }, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.revenue, language)} ({t(i18n.usd, language)})
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyBreakdown.map((m) => (
                    <tr
                      key={m.name}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                    >
                      <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                        {m.name}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {formatNumber(m.count)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                        ${m.revenue.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#4f46e5]/20">
                    <td className="py-3 px-3 font-bold text-[#1e293b] dark:text-white">
                      {t(i18n.total, language)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      {monthlyBreakdown.reduce((s, m) => s + m.count, 0)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#4f46e5]">
                      ${totalRevenue.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </TableCard>
          </div>
        );

      case "revenue_by_province":
      case "concessions_by_province":
      case "companies_by_province":
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ChartCard
                title={t(
                  { lo: "ລາຍຮັບຕາມແຂວງ", en: "Revenue by Province" },
                  language,
                )}
              >
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={provinceBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={95}
                      dataKey="revenue"
                      nameKey="name"
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {provinceBreakdown.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltipContent />} />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard
                title={t(
                  { lo: "ຈຳນວນຕາມແຂວງ", en: "Count by Province" },
                  language,
                )}
              >
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={provinceBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="revenue"
                      name={t(i18n.revenue, language)}
                      radius={[4, 4, 0, 0]}
                    >
                      {provinceBreakdown.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
            <TableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      #
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.province, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t({ lo: "ຈຳນວນ", en: "Count" }, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.revenue, language)} ({t(i18n.usd, language)})
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {provinceBreakdown.map((p, i) => (
                    <tr
                      key={p.name}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                    >
                      <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                      <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                        {p.name}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {formatNumber(p.count)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                        ${p.revenue.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4f46e5] font-medium">
                        {totalRevenue > 0
                          ? ((p.revenue / totalRevenue) * 100).toFixed(1)
                          : 0}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#4f46e5]/20">
                    <td
                      colSpan={2}
                      className="py-3 px-3 font-bold text-[#1e293b] dark:text-white"
                    >
                      {t(i18n.total, language)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      {provinceBreakdown.reduce((s, p) => s + p.count, 0)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#4f46e5]">
                      ${totalRevenue.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">100%</td>
                  </tr>
                </tfoot>
              </table>
            </TableCard>
          </div>
        );

      default:
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard
                label={
                  t(i18n.total, language) + " " + t(i18n.revenue, language)
                }
                value={`$${totalRevenue.toLocaleString()}`}
                color="#4f46e5"
              />
              <StatCard
                label={t({ lo: "ຈຳນວນລາຍການ", en: "Total Items" }, language)}
                value={filteredData.length.toString()}
                color="#06b6d4"
              />
              <StatCard
                label={t(i18n.approved, language)}
                value={filteredData
                  .filter((c) => c.status === "approved")
                  .length.toString()}
                color="#10b981"
              />
              <StatCard
                label={t(i18n.pending, language)}
                value={filteredData
                  .filter((c) => c.status === "pending")
                  .length.toString()}
                color="#f59e0b"
              />
            </div>
            <TableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      #
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.company, language)}
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.mineral, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.quantity, language)}
                    </th>
                    <th className="text-right py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.revenue, language)}
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.status, language)}
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      {t(i18n.date, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((c, i) => (
                    <tr
                      key={c.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                    >
                      <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                      <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                        {c.company}
                      </td>
                      <td className="py-2.5 px-3 text-[#475569]">
                        {c.mineral.split(" (")[0]}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#475569]">
                        {formatNumber(c.quantity)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                        ${c.grandTotalNumeric.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge status={c.status} label={c.statusLabel} />
                      </td>
                      <td className="py-2.5 px-3 text-[#64748b]">
                        {c.dueDate}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#4f46e5]/20">
                    <td
                      colSpan={4}
                      className="py-3 px-3 font-bold text-[#1e293b] dark:text-white"
                    >
                      {t(i18n.total, language)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#4f46e5] text-base">
                      ${totalRevenue.toLocaleString()}
                    </td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </TableCard>
          </div>
        );
    }
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-report-detail"
    >
      <div className="px-3 sm:px-6 pb-6">
        <div className="flex items-center gap-3 mt-4 mb-4">
          <Button
            variant="ghost"
            className="gap-1.5 text-[#4f46e5] px-2 py-1.5 h-auto text-sm no-default-hover-elevate"
            onClick={onBack}
            data-testid="button-back"
          >
            <ArrowLeftIcon className="size-4" />
            {t(i18n.back, language)}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1
              className="text-xl sm:text-2xl font-bold text-[#1e293b] dark:text-white "
              data-testid="text-report-title"
            >
              {t(report.name, language)}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {selectedYear}{" "}
              {periodType === "monthly"
                ? `- ${months[language][selectedMonth]}`
                : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              className="h-9 px-3 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-sm bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] "
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as any)}
              data-testid="select-period"
            >
              <option value="yearly">{t(i18n.yearly, language)}</option>
              <option value="monthly">{t(i18n.monthly, language)}</option>
            </select>
            <select
              className="h-9 px-3 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-sm bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] "
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              data-testid="select-year"
            >
              {[2024, 2025, 2026].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            {periodType === "monthly" && (
              <select
                className="h-9 px-3 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-sm bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] "
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                data-testid="select-month"
              >
                {months[language].map((m, i) => (
                  <option key={i} value={i}>
                    {m}
                  </option>
                ))}
              </select>
            )}
            <Button
              variant="outline"
              className="h-9 gap-1.5 text-sm no-default-hover-elevate"
              onClick={() => window.print()}
              data-testid="button-print"
            >
              <PrinterIcon className="size-4" />
              {t(i18n.print, language)}
            </Button>
            <Button
              className="h-9 gap-1.5 text-sm bg-[#4f46e5] text-white no-default-hover-elevate"
              onClick={async () => {
                const headers = [
                  t(i18n.company, language),
                  t(i18n.mineral, language),
                  t(i18n.quantity, language),
                  t(i18n.revenue, language) + ` (${t(i18n.usd, language)})`,
                  t(i18n.status, language),
                  t(i18n.date, language),
                ];
                const rows = filteredData.map((c) => [
                  c.company,
                  c.mineral.split(" (")[0],
                  String(c.quantity),
                  String(c.grandTotalNumeric),
                  c.statusLabel || c.status,
                  c.dueDate || "",
                ]);
                await exportToExcel(headers, rows, t(report.name, language));
              }}
              data-testid="button-export"
            >
              <DownloadIcon className="size-4" />
              {t(i18n.export, language)}
            </Button>
          </div>
        </div>

        {renderContent()}
      </div>
    </div>
  );
}

type CustomReportConfig = {
  id: string;
  name: string;
  dataSource: "calculations" | "companies";
  columns: string[];
  filters: { field: string; operator: string; value: string }[];
  createdAt: string;
};

const CUSTOM_REPORTS_KEY = "mts_custom_reports";
function getSavedCustomReports(): CustomReportConfig[] {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_REPORTS_KEY) || "[]"); // allowed: usePreference fast-paint cache (custom report configs)
  } catch {
    return [];
  }
}
function saveCustomReports(reports: CustomReportConfig[]) {
  localStorage.setItem(CUSTOM_REPORTS_KEY, JSON.stringify(reports)); // allowed: usePreference fast-paint cache (custom report configs)
}

const CALC_COLUMNS: { key: string; lo: string; en: string }[] = [
  { key: "id", lo: "ລະຫັດ", en: "ID" },
  { key: "company", lo: "ບໍລິສັດ", en: "Company" },
  { key: "mineral", lo: "ແຮ່ທາດ", en: "Mineral" },
  { key: "quantity", lo: "ປະລິມານ", en: "Quantity" },
  { key: "totalValue", lo: "ມູນຄ່າລວມ", en: "Total Value" },
  { key: "grandTotalNumeric", lo: "ມູນຄ່າ (ຕົວເລກ)", en: "Value (Numeric)" },
  { key: "status", lo: "ສະຖານະ", en: "Status" },
  { key: "statusLabel", lo: "ປ້າຍສະຖານະ", en: "Status Label" },
  { key: "dueDate", lo: "ວັນກຳນົດ", en: "Due Date" },
  { key: "companyAddress", lo: "ທີ່ຢູ່", en: "Address" },
  { key: "companyTin", lo: "TIN", en: "TIN" },
  { key: "risk", lo: "ຄວາມສ່ຽງ", en: "Risk" },
  { key: "documentNumber", lo: "ເລກທີເອກະສານ", en: "Document No." },
];

const COMP_COLUMNS: { key: string; lo: string; en: string }[] = [
  { key: "id", lo: "ລະຫັດ", en: "ID" },
  { key: "concessionName", lo: "ຊື່ສຳປະທານ", en: "Concession Name" },
  { key: "tin", lo: "TIN", en: "TIN" },
  { key: "mineralTypes", lo: "ປະເພດແຮ່ທາດ", en: "Mineral Types" },
  { key: "province", lo: "ແຂວງ", en: "Province" },
  { key: "district", lo: "ເມືອງ", en: "District" },
  { key: "stage", lo: "ຂັ້ນຕອນ", en: "Stage" },
  { key: "status", lo: "ສະຖານະ", en: "Status" },
  { key: "area", lo: "ເນື້ອທີ່", en: "Area" },
  { key: "contractStartDate", lo: "ວັນເລີ່ມສັນຍາ", en: "Contract Start" },
  { key: "contractEndDate", lo: "ວັນສິ້ນສຸດ", en: "Contract End" },
  { key: "resourceFee", lo: "ຄ່າຊັບພະຍາກອນ", en: "Resource Fee" },
  { key: "resourceFeePaid", lo: "ຊຳລະແລ້ວ", en: "Fee Paid" },
];

const customI18n = {
  createReport: { lo: "ສ້າງລາຍງານ", en: "Create Report" },
  reportName: { lo: "ຊື່ລາຍງານ", en: "Report Name" },
  dataSource: { lo: "ແຫຼ່ງຂໍ້ມູນ", en: "Data Source" },
  calcData: {
    lo: "ຂໍ້ມູນການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    en: "Resource Calculation Data",
  },
  compData: { lo: "ຂໍ້ມູນບໍລິສັດ / ສຳປະທານ", en: "Company / Concession Data" },
  selectColumns: { lo: "ເລືອກຄໍລຳ", en: "Select Columns" },
  selectAll: { lo: "ເລືອກທັງໝົດ", en: "Select All" },
  deselectAll: { lo: "ລ້າງທັງໝົດ", en: "Deselect All" },
  filters: { lo: "ຕົວກອງ", en: "Filters" },
  addFilter: { lo: "ເພີ່ມຕົວກອງ", en: "Add Filter" },
  field: { lo: "ຟິວ", en: "Field" },
  contains: { lo: "ມີ", en: "Contains" },
  equals: { lo: "ເທົ່າກັບ", en: "Equals" },
  greaterThan: { lo: "ຫຼາຍກວ່າ", en: "Greater Than" },
  lessThan: { lo: "ໜ້ອຍກວ່າ", en: "Less Than" },
  filterValue: { lo: "ຄ່າ", en: "Value" },
  preview: { lo: "ສະແດງຕົວຢ່າງ", en: "Preview" },
  save: { lo: "ບັນທຶກ", en: "Save" },
  cancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  savedReports: { lo: "ລາຍງານທີ່ບັນທຶກແລ້ວ", en: "Saved Reports" },
  noSaved: { lo: "ຍັງບໍ່ມີລາຍງານກຳນົດເອງ", en: "No custom reports yet" },
  noSavedHint: {
    lo: "ກົດ 'ສ້າງລາຍງານ' ເພື່ອເລີ່ມຕົ້ນ",
    en: "Click 'Create Report' to get started",
  },
  downloadPdf: { lo: "ດາວໂຫຼດ PDF", en: "Download PDF" },
  downloadExcel: { lo: "ດາວໂຫຼດ Excel", en: "Download Excel" },
  rows: { lo: "ແຖວ", en: "rows" },
  createdOn: { lo: "ສ້າງເມື່ອ", en: "Created" },
  delete: { lo: "ລຶບ", en: "Delete" },
  view: { lo: "ເບິ່ງ", en: "View" },
  reportNamePlaceholder: {
    lo: "ຕົວຢ່າງ: ລາຍງານລາຍຮັບປະຈຳເດືອນ",
    en: "e.g. Monthly Revenue Report",
  },
  generating: { lo: "ກຳລັງສ້າງ...", en: "Generating..." },
  totalRows: { lo: "ຈຳນວນແຖວທັງໝົດ", en: "Total Rows" },
  editReport: { lo: "ແກ້ໄຂ", en: "Edit" },
};

function getRowValue(row: any, key: string): string {
  const val = row[key];
  if (val === undefined || val === null) return "";
  if (typeof val === "number") return val.toLocaleString();
  return String(val);
}

function applyFilters(
  data: any[],
  filters: { field: string; operator: string; value: string }[],
): any[] {
  return data.filter((row) => {
    return filters.every((f) => {
      if (!f.field || !f.value) return true;
      const cellVal = normalizeSearchText(getRowValue(row, f.field));
      const filterVal = normalizeSearchText(f.value);
      switch (f.operator) {
        case "contains":
          return cellVal.includes(filterVal);
        case "equals":
          return cellVal === filterVal;
        case "greaterThan":
          return (
            parseFloat(cellVal.replace(/[^0-9.-]/g, "")) > parseFloat(filterVal)
          );
        case "lessThan":
          return (
            parseFloat(cellVal.replace(/[^0-9.-]/g, "")) < parseFloat(filterVal)
          );
        default:
          return true;
      }
    });
  });
}

async function exportToExcel(
  headers: string[],
  rows: string[][],
  reportName: string,
) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(reportName.substring(0, 31));
  const colWidths = headers.map((h, i) => {
    let maxLen = h.length;
    rows.forEach((r) => {
      if (r[i] && r[i].length > maxLen) maxLen = r[i].length;
    });
    return Math.min(maxLen + 4, 40);
  });
  ws.columns = headers.map((h, i) => ({ header: h, key: h, width: colWidths[i] }));
  rows.forEach((row) => ws.addRow(row));
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${reportName}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

async function exportToPdf(
  headers: string[],
  rows: string[][],
  reportName: string,
) {
  const jsPDFModule = await import("jspdf");
  const jsPDF = jsPDFModule.default || jsPDFModule.jsPDF;
  await import("jspdf-autotable");
  const doc = new jsPDF({
    orientation: headers.length > 6 ? "landscape" : "portrait",
  });
  doc.setFontSize(16);
  doc.text(reportName, 14, 20);
  doc.setFontSize(9);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 28);
  (doc as any).autoTable({
    head: [headers],
    body: rows,
    startY: 34,
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [248, 250, 255] },
    margin: { left: 14, right: 14 },
  });
  doc.save(`${reportName}.pdf`);
}

function CustomReportTab({
  language,
  reportData,
}: {
  language: Lang;
  reportData: SavedCalculation[];
}) {
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies"],
  });
  const [savedReports, setSavedReports] = useState<CustomReportConfig[]>(
    getSavedCustomReports,
  );
  const [mode, setMode] = useState<"list" | "create" | "preview">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reportName, setReportName] = useState("");
  const [dataSource, setDataSource] = useState<"calculations" | "companies">(
    "calculations",
  );
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [filters, setFilters] = useState<
    { field: string; operator: string; value: string }[]
  >([]);
  const [previewConfig, setPreviewConfig] = useState<CustomReportConfig | null>(
    null,
  );
  const [exporting, setExporting] = useState<string | null>(null);

  const columns = dataSource === "calculations" ? CALC_COLUMNS : COMP_COLUMNS;
  const rawData = dataSource === "calculations" ? reportData : companies;

  const resetForm = useCallback(() => {
    setReportName("");
    setDataSource("calculations");
    setSelectedCols([]);
    setFilters([]);
    setEditingId(null);
  }, []);

  const openCreate = useCallback(() => {
    resetForm();
    setSelectedCols(CALC_COLUMNS.slice(0, 6).map((c) => c.key));
    setMode("create");
  }, [resetForm]);

  const openEdit = useCallback((cfg: CustomReportConfig) => {
    setReportName(cfg.name);
    setDataSource(cfg.dataSource);
    setSelectedCols(cfg.columns);
    setFilters(cfg.filters);
    setEditingId(cfg.id);
    setMode("create");
  }, []);

  const openPreview = useCallback((cfg: CustomReportConfig) => {
    setPreviewConfig(cfg);
    setMode("preview");
  }, []);

  const handleSave = useCallback(() => {
    if (!reportName.trim() || selectedCols.length === 0) return;
    const cfg: CustomReportConfig = {
      id: editingId || `custom_${Date.now()}`,
      name: reportName.trim(),
      dataSource,
      columns: selectedCols,
      filters: filters.filter((f) => f.field && f.value),
      createdAt: new Date().toISOString(),
    };
    const updated = editingId
      ? savedReports.map((r) => (r.id === editingId ? cfg : r))
      : [...savedReports, cfg];
    saveCustomReports(updated);
    setSavedReports(updated);
    setMode("list");
    resetForm();
  }, [
    reportName,
    dataSource,
    selectedCols,
    filters,
    editingId,
    savedReports,
    resetForm,
  ]);

  const handleDelete = useCallback(
    (id: string) => {
      const updated = savedReports.filter((r) => r.id !== id);
      saveCustomReports(updated);
      setSavedReports(updated);
    },
    [savedReports],
  );

  const toggleCol = useCallback((key: string) => {
    setSelectedCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }, []);

  const getPreviewData = useCallback(
    (cfg: CustomReportConfig) => {
      const src = cfg.dataSource === "calculations" ? reportData : companies;
      const cols =
        cfg.dataSource === "calculations" ? CALC_COLUMNS : COMP_COLUMNS;
      const activeCols = cols.filter((c) => cfg.columns.includes(c.key));
      const filtered = applyFilters(src, cfg.filters);
      return { activeCols, filtered };
    },
    [reportData, companies],
  );

  const handleExport = useCallback(
    async (cfg: CustomReportConfig, format: "pdf" | "excel") => {
      setExporting(format);
      try {
        const { activeCols, filtered } = getPreviewData(cfg);
        const headers = activeCols.map((c) => c[language]);
        const rows = filtered.map((row) =>
          activeCols.map((c) => getRowValue(row, c.key)),
        );
        if (format === "pdf") await exportToPdf(headers, rows, cfg.name);
        else await exportToExcel(headers, rows, cfg.name);
      } catch (e) {
        console.error(e);
      }
      setExporting(null);
    },
    [getPreviewData, language],
  );

  if (mode === "preview" && previewConfig) {
    const { activeCols, filtered } = getPreviewData(previewConfig);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              className="gap-1.5 text-[#4f46e5] px-2 py-1.5 h-auto text-sm no-default-hover-elevate"
              onClick={() => setMode("list")}
              data-testid="button-back-custom"
            >
              <ArrowLeftIcon className="size-4" />
              {t(customI18n.cancel, language)}
            </Button>
            <h2 className="text-lg font-bold text-[#1e293b] dark:text-white ">
              {previewConfig.name}
            </h2>
            <span className="text-xs text-[#94a3b8]">
              {filtered.length} {t(customI18n.rows, language)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="h-9 gap-1.5 text-sm bg-[#dc2626] text-white no-default-hover-elevate"
              onClick={() => handleExport(previewConfig, "pdf")}
              disabled={!!exporting}
              data-testid="button-export-pdf"
            >
              <FileTextIcon className="size-4" />
              {exporting === "pdf"
                ? t(customI18n.generating, language)
                : t(customI18n.downloadPdf, language)}
            </Button>
            <Button
              className="h-9 gap-1.5 text-sm bg-[#16a34a] text-white no-default-hover-elevate"
              onClick={() => handleExport(previewConfig, "excel")}
              disabled={!!exporting}
              data-testid="button-export-excel"
            >
              <FileSpreadsheetIcon className="size-4" />
              {exporting === "excel"
                ? t(customI18n.generating, language)
                : t(customI18n.downloadExcel, language)}
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-1.5 text-sm no-default-hover-elevate"
              onClick={() => window.print()}
              data-testid="button-print-custom"
            >
              <PrinterIcon className="size-4" />
              {t(i18n.print, language)}
            </Button>
          </div>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] overflow-x-auto ">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                  #
                </th>
                {activeCols.map((c) => (
                  <th
                    key={c.key}
                    className="text-left py-2.5 px-3 font-medium text-[#64748b]"
                  >
                    {c[language]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                  data-testid={`row-custom-${i}`}
                >
                  <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                  {activeCols.map((c) => (
                    <td
                      key={c.key}
                      className="py-2.5 px-3 text-[#1e293b] dark:text-[#e2e8f0]"
                    >
                      {getRowValue(row, c.key)}
                    </td>
                  ))}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={activeCols.length + 1}
                    className="py-8 text-center text-[#94a3b8]"
                  >
                    {t(i18n.noResults, language)}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#4f46e5]/20">
                <td
                  colSpan={activeCols.length + 1}
                  className="py-3 px-3 font-semibold text-[#1e293b] dark:text-white"
                >
                  {t(customI18n.totalRows, language)}: {filtered.length}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    );
  }

  if (mode === "create") {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <Button
            variant="ghost"
            className="gap-1.5 text-[#4f46e5] px-2 py-1.5 h-auto text-sm no-default-hover-elevate"
            onClick={() => {
              setMode("list");
              resetForm();
            }}
            data-testid="button-cancel-create"
          >
            <ArrowLeftIcon className="size-4" />
            {t(customI18n.cancel, language)}
          </Button>
          <h2 className="text-lg font-bold text-[#1e293b] dark:text-white ">
            {editingId
              ? t(customI18n.editReport, language)
              : t(customI18n.createReport, language)}
          </h2>
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] p-5 space-y-5">
          <div>
            <label className="block text-sm font-medium text-[#1e293b] dark:text-[#e2e8f0] mb-1.5 ">
              {t(customI18n.reportName, language)}
            </label>
            <input
              className="w-full max-w-md px-3 py-2.5 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-sm bg-white dark:bg-[#161929] text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
              placeholder={t(customI18n.reportNamePlaceholder, language)}
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              data-testid="input-report-name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1e293b] dark:text-[#e2e8f0] mb-1.5 ">
              {t(customI18n.dataSource, language)}
            </label>
            <div className="flex gap-3">
              {(["calculations", "companies"] as const).map((ds) => (
                <button
                  key={ds}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                    dataSource === ds
                      ? "border-[#4f46e5] bg-[#4f46e5]/5 text-[#4f46e5] dark:bg-[#4f46e5]/10"
                      : "border-[#e2e8f0] dark:border-[#2a2d3e] text-[#64748b]"
                  }`}
                  onClick={() => {
                    setDataSource(ds);
                    setSelectedCols(
                      (ds === "calculations" ? CALC_COLUMNS : COMP_COLUMNS)
                        .slice(0, 6)
                        .map((c) => c.key),
                    );
                    setFilters([]);
                  }}
                  data-testid={`button-source-${ds}`}
                >
                  {ds === "calculations" ? (
                    <BarChart3Icon className="size-4" />
                  ) : (
                    <BuildingIcon className="size-4" />
                  )}
                  {t(
                    ds === "calculations"
                      ? customI18n.calcData
                      : customI18n.compData,
                    language,
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#1e293b] dark:text-[#e2e8f0] ">
                {t(customI18n.selectColumns, language)}
              </label>
              <div className="flex gap-2">
                <button
                  className="text-xs text-[#4f46e5] "
                  onClick={() => setSelectedCols(columns.map((c) => c.key))}
                  data-testid="button-select-all"
                >
                  {t(customI18n.selectAll, language)}
                </button>
                <span className="text-[#cbd5e1]">|</span>
                <button
                  className="text-xs text-[#94a3b8] "
                  onClick={() => setSelectedCols([])}
                  data-testid="button-deselect-all"
                >
                  {t(customI18n.deselectAll, language)}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {columns.map((col) => (
                <button
                  key={col.key}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-colors ${
                    selectedCols.includes(col.key)
                      ? "border-[#4f46e5] bg-[#4f46e5]/5 text-[#4f46e5]"
                      : "border-[#e2e8f0] dark:border-[#2a2d3e] text-[#64748b]"
                  }`}
                  onClick={() => toggleCol(col.key)}
                  data-testid={`col-toggle-${col.key}`}
                >
                  <div
                    className={`w-4 h-4 rounded border flex items-center justify-center ${selectedCols.includes(col.key) ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#cbd5e1]"}`}
                  >
                    {selectedCols.includes(col.key) && (
                      <CheckIcon className="size-3 text-white" />
                    )}
                  </div>
                  {col[language]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#1e293b] dark:text-[#e2e8f0] ">
                {t(customI18n.filters, language)}
              </label>
              <Button
                variant="outline"
                className="h-7 text-xs gap-1 no-default-hover-elevate"
                onClick={() =>
                  setFilters((prev) => [
                    ...prev,
                    { field: "", operator: "contains", value: "" },
                  ])
                }
                data-testid="button-add-filter"
              >
                <PlusIcon className="size-3" />
                {t(customI18n.addFilter, language)}
              </Button>
            </div>
            {filters.length === 0 && (
              <p className="text-xs text-[#94a3b8] ">
                {language === "lo"
                  ? "ບໍ່ມີຕົວກອງ — ຈະສະແດງຂໍ້ມູນທັງໝົດ"
                  : "No filters — all data will be shown"}
              </p>
            )}
            <div className="space-y-2">
              {filters.map((f, i) => (
                <div key={i} className="flex items-center gap-2 flex-wrap">
                  <select
                    className="h-8 px-2 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-xs bg-white dark:bg-[#161929] text-[#1e293b] dark:text-[#e2e8f0] "
                    value={f.field}
                    onChange={(e) => {
                      const nf = [...filters];
                      nf[i] = { ...nf[i], field: e.target.value };
                      setFilters(nf);
                    }}
                    data-testid={`filter-field-${i}`}
                  >
                    <option value="">{t(customI18n.field, language)}</option>
                    {columns
                      .filter((c) => selectedCols.includes(c.key))
                      .map((c) => (
                        <option key={c.key} value={c.key}>
                          {c[language]}
                        </option>
                      ))}
                  </select>
                  <select
                    className="h-8 px-2 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-xs bg-white dark:bg-[#161929] text-[#1e293b] dark:text-[#e2e8f0] "
                    value={f.operator}
                    onChange={(e) => {
                      const nf = [...filters];
                      nf[i] = { ...nf[i], operator: e.target.value };
                      setFilters(nf);
                    }}
                    data-testid={`filter-op-${i}`}
                  >
                    <option value="contains">
                      {t(customI18n.contains, language)}
                    </option>
                    <option value="equals">
                      {t(customI18n.equals, language)}
                    </option>
                    <option value="greaterThan">
                      {t(customI18n.greaterThan, language)}
                    </option>
                    <option value="lessThan">
                      {t(customI18n.lessThan, language)}
                    </option>
                  </select>
                  <input
                    className="h-8 px-2 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-xs bg-white dark:bg-[#161929] text-[#1e293b] dark:text-[#e2e8f0] flex-1 min-w-[120px] max-w-[200px]"
                    placeholder={t(customI18n.filterValue, language)}
                    value={f.value}
                    onChange={(e) => {
                      const nf = [...filters];
                      nf[i] = { ...nf[i], value: e.target.value };
                      setFilters(nf);
                    }}
                    data-testid={`filter-value-${i}`}
                  />
                  <button
                    className="p-1.5 text-[#ef4444] rounded"
                    onClick={() =>
                      setFilters((prev) => prev.filter((_, j) => j !== i))
                    }
                    data-testid={`filter-remove-${i}`}
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 justify-end">
          <Button
            variant="outline"
            className="h-9 gap-1.5 text-sm no-default-hover-elevate"
            onClick={() => {
              setMode("list");
              resetForm();
            }}
            data-testid="button-cancel"
          >
            {t(customI18n.cancel, language)}
          </Button>
          <Button
            className="h-9 gap-1.5 text-sm bg-[#4f46e5] text-white no-default-hover-elevate"
            onClick={handleSave}
            disabled={!reportName.trim() || selectedCols.length === 0}
            data-testid="button-save-report"
          >
            <SaveIcon className="size-4" />
            {t(customI18n.save, language)}
          </Button>
        </div>

        {selectedCols.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-[#e2e8f0] mb-2 ">
              {t(customI18n.preview, language)}
            </h3>
            <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] overflow-x-auto ">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                    <th className="text-left py-2.5 px-3 font-medium text-[#64748b]">
                      #
                    </th>
                    {columns
                      .filter((c) => selectedCols.includes(c.key))
                      .map((c) => (
                        <th
                          key={c.key}
                          className="text-left py-2.5 px-3 font-medium text-[#64748b]"
                        >
                          {c[language]}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {applyFilters(rawData, filters)
                    .slice(0, 5)
                    .map((row, i) => (
                      <tr
                        key={i}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                      >
                        <td className="py-2.5 px-3 text-[#64748b]">{i + 1}</td>
                        {columns
                          .filter((c) => selectedCols.includes(c.key))
                          .map((c) => (
                            <td
                              key={c.key}
                              className="py-2.5 px-3 text-[#1e293b] dark:text-[#e2e8f0]"
                            >
                              {getRowValue(row, c.key)}
                            </td>
                          ))}
                      </tr>
                    ))}
                </tbody>
              </table>
              <div className="px-3 py-2 text-xs text-[#94a3b8] border-t border-[#f1f5f9] dark:border-[#1e2235]">
                {language === "lo"
                  ? "ສະແດງ 5 ແຖວທຳອິດຈາກ"
                  : "Showing first 5 rows of"}{" "}
                {applyFilters(rawData, filters).length}{" "}
                {t(customI18n.rows, language)}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
          {t(customI18n.savedReports, language)}
        </h2>
        <Button
          className="h-9 gap-1.5 text-sm bg-[#4f46e5] text-white no-default-hover-elevate"
          onClick={openCreate}
          data-testid="button-create-report"
        >
          <PlusIcon className="size-4" />
          {t(customI18n.createReport, language)}
        </Button>
      </div>

      {savedReports.length === 0 ? (
        <div className="text-center py-16 border border-[#e8ecf1] dark:border-[#232840] rounded-xl bg-white dark:bg-[#161929]">
          <ClipboardListIcon className="size-12 text-[#cbd5e1] mx-auto mb-3" />
          <p className="text-base text-[#64748b] font-medium">
            {t(customI18n.noSaved, language)}
          </p>
          <p className="text-sm text-[#94a3b8] mt-1.5 max-w-md mx-auto">
            {t(customI18n.noSavedHint, language)}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {savedReports.map((r) => {
            const src =
              r.dataSource === "calculations" ? reportData : companies;
            const filteredCount = applyFilters(src, r.filters).length;
            return (
              <div
                key={r.id}
                className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] p-4 flex flex-col gap-3"
                data-testid={`card-report-${r.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#1e293b] dark:text-[#e2e8f0] truncate">
                      {r.name}
                    </h3>
                    <p className="text-xs text-[#94a3b8] mt-0.5 ">
                      {t(
                        r.dataSource === "calculations"
                          ? customI18n.calcData
                          : customI18n.compData,
                        language,
                      )}
                    </p>
                  </div>
                  <Badge className="bg-[#f0eeff] text-[#4f46e5] px-2 py-0.5 text-xs no-default-hover-elevate shrink-0">
                    {formatNumber(filteredCount)} {t(customI18n.rows, language)}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1">
                  {r.columns.slice(0, 4).map((colKey) => {
                    const colDef = (
                      r.dataSource === "calculations"
                        ? CALC_COLUMNS
                        : COMP_COLUMNS
                    ).find((c) => c.key === colKey);
                    return colDef ? (
                      <span
                        key={colKey}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#232840] text-[#64748b] "
                      >
                        {colDef[language]}
                      </span>
                    ) : null;
                  })}
                  {r.columns.length > 4 && (
                    <span className="text-[10px] px-1.5 py-0.5 text-[#94a3b8]">
                      +{r.columns.length - 4}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#94a3b8] ">
                  {t(customI18n.createdOn, language)}:{" "}
                  {new Date(r.createdAt).toLocaleDateString()}
                </p>
                <div className="flex items-center gap-1.5 mt-auto pt-1 border-t border-[#f1f5f9] dark:border-[#1e2235]">
                  <Button
                    variant="ghost"
                    className="h-7 text-xs gap-1 text-[#4f46e5] px-2 no-default-hover-elevate"
                    onClick={() => openPreview(r)}
                    data-testid={`button-view-${r.id}`}
                  >
                    <EyeIcon className="size-3" />{" "}
                    {t(customI18n.view, language)}
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-7 text-xs gap-1 text-[#64748b] px-2 no-default-hover-elevate"
                    onClick={() => openEdit(r)}
                    data-testid={`button-edit-${r.id}`}
                  >
                    <EditIcon className="size-3" />{" "}
                    {t(customI18n.editReport, language)}
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-7 text-xs gap-1 text-[#dc2626] px-2 no-default-hover-elevate"
                    onClick={() => handleExport(r, "pdf")}
                    disabled={!!exporting}
                    data-testid={`button-pdf-${r.id}`}
                  >
                    <FileTextIcon className="size-3" /> PDF
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-7 text-xs gap-1 text-[#16a34a] px-2 no-default-hover-elevate"
                    onClick={() => handleExport(r, "excel")}
                    disabled={!!exporting}
                    data-testid={`button-excel-${r.id}`}
                  >
                    <FileSpreadsheetIcon className="size-3" /> Excel
                  </Button>
                  <div className="flex-1" />
                  <Button
                    variant="ghost"
                    className="h-7 w-7 p-0 text-[#ef4444] no-default-hover-elevate"
                    onClick={() => handleDelete(r.id)}
                    data-testid={`button-delete-${r.id}`}
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] p-4">
      <p className="text-xs text-[#64748b] mb-1">{label}</p>
      <p className="text-xl sm:text-2xl font-bold " style={{ color }}>
        {value}
      </p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: any }) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] p-4">
      <p className="text-sm font-semibold text-[#1e293b] dark:text-[#e2e8f0] mb-3">
        {title}
      </p>
      {children}
    </div>
  );
}

function TableCard({ children }: { children: any }) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] overflow-x-auto ">
      {children}
    </div>
  );
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const styles: Record<string, string> = {
    approved: "bg-[#eefff5] text-[#00c853]",
    pending: "bg-[#fff3e1] text-[#f90]",
    rejected: "bg-[#fef2f2] text-[#fc4242]",
    draft: "bg-[#f1f5f9] text-[#475569]",
  };
  return (
    <Badge
      className={`${styles[status] || styles.draft} px-2 py-0.5 rounded-md font-normal text-xs no-default-hover-elevate`}
    >
      {label}
    </Badge>
  );
}

function CategorySection({
  category,
  language,
  favorites,
  onToggleFavorite,
  onSelectReport,
  isExpanded,
  onToggle,
  searchQuery,
}: {
  category: ReportCategory;
  language: Lang;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onSelectReport: (report: ReportItem) => void;
  isExpanded: boolean;
  onToggle: () => void;
  searchQuery: string;
}) {
  const Icon = category.icon;
  const filteredReports = searchQuery
    ? category.reports.filter(
        (r) =>
          normalizeSearchText(t(r.name, "lo")).includes(normalizeSearchText(searchQuery)) ||
          normalizeSearchText(t(r.name, "en")).includes(normalizeSearchText(searchQuery)),
      )
    : category.reports;

  if (searchQuery && filteredReports.length === 0) return null;

  return (
    <div
      className="border border-[#e8ecf1] dark:border-[#232840] rounded-xl bg-white dark:bg-[#161929] overflow-hidden"
      data-testid={`section-${category.id}`}
    >
      <button
        className="w-full flex items-center gap-2.5 px-4 py-3 text-left"
        onClick={onToggle}
        data-testid={`button-toggle-${category.id}`}
      >
        {isExpanded ? (
          <ChevronDownIcon className="size-4 text-[#64748b] shrink-0" />
        ) : (
          <ChevronRightIcon className="size-4 text-[#64748b] shrink-0" />
        )}
        <Icon className="size-4 text-[#4f46e5] shrink-0" />
        <span className="font-semibold text-sm text-[#1e293b] dark:text-[#e2e8f0] ">
          {t(category.name, language)}
        </span>
        <span className="text-xs text-[#94a3b8] ml-1">
          ({filteredReports.length})
        </span>
        {/* Category audience tag hidden — keeps the header line clean. */}
      </button>

      {isExpanded && (
        <div className="px-4 pb-3">
          <div className="space-y-0">
            {filteredReports.map((report) => (
              <ReportRow
                key={report.id}
                report={report}
                language={language}
                isFav={favorites.includes(report.id)}
                onToggleFav={() => onToggleFavorite(report.id)}
                onSelect={() => onSelectReport(report)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportRow({
  report,
  language,
  isFav,
  onToggleFav,
  onSelect,
}: {
  report: ReportItem;
  language: Lang;
  isFav: boolean;
  onToggleFav: () => void;
  onSelect: () => void;
}) {
  return (
    <div
      className="flex items-center gap-2 group py-2 border-b border-[#f4f6f8] dark:border-[#1e2235] last:border-b-0"
      data-testid={`report-row-${report.id}`}
    >
      <button
        className="flex-1 text-left cursor-pointer transition-colors duration-150 min-w-0"
        onClick={onSelect}
        data-testid={`button-open-${report.id}`}
      >
        <span className="block text-sm text-[#334155] dark:text-[#cbd5e1] group-hover:text-[#4f46e5] transition-colors duration-150">
          {t(report.name, language)}
        </span>
        {report.purpose && (
          <span className="block text-[10px] text-[#94a3b8] mt-0.5 truncate">
            {t(report.purpose, language)}
          </span>
        )}
      </button>
      {/* Audience tag intentionally hidden — the report list reads
         cleaner without per-row role chips. The `audience` field stays
         in the data model in case a future filter needs it. */}
      <button
        className="shrink-0 p-1 rounded transition-colors duration-150"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFav();
        }}
        data-testid={`button-fav-${report.id}`}
      >
        <StarIcon
          className={`size-4 ${isFav ? "fill-[#4f46e5] text-[#4f46e5]" : "text-[#cbd5e1] dark:text-[#475569]"}`}
        />
      </button>
      <button
        className="shrink-0 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150"
        data-testid={`button-menu-${report.id}`}
      >
        <MoreVerticalIcon className="size-4 text-[#94a3b8]" />
      </button>
    </div>
  );
}

export const ReportsPage = (): JSX.Element => {
  const { language } = useLanguage();
  const lang = language as Lang;
  const [activeTab, setActiveTab] = useState<"standard" | "custom">("standard");
  const [searchQuery, setSearchQuery] = useState("");
  const [favorites, setFavoritesState] = useState<string[]>(getFavorites);
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >(() => {
    const init: Record<string, boolean> = {};
    REPORT_CATEGORIES.forEach((c) => {
      init[c.id] = true;
    });
    return init;
  });
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [globalPeriod, setGlobalPeriod] = useState<"yearly" | "monthly">(
    "yearly",
  );
  const [globalYear, setGlobalYear] = useState(2026);
  const [globalMonth, setGlobalMonth] = useState(new Date().getMonth());

  const { data: savedCalculations = [] } = useQuery<SavedCalculation[]>({
    queryKey: ["/api/calculations"],
  });
  const reportData = savedCalculations;

  const toggleFavorite = useCallback((id: string) => {
    setFavoritesState((prev) => {
      const next = prev.includes(id)
        ? prev.filter((f) => f !== id)
        : [...prev, id];
      setFavorites(next);
      return next;
    });
  }, []);

  const toggleSection = useCallback((id: string) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const allReports = useMemo(() => {
    const all: ReportItem[] = [];
    REPORT_CATEGORIES.forEach((c) => c.reports.forEach((r) => all.push(r)));
    return all;
  }, []);

  const favoriteReports = useMemo(
    () => allReports.filter((r) => favorites.includes(r.id)),
    [allReports, favorites],
  );

  const hasSearchResults = useMemo(() => {
    if (!searchQuery) return true;
    const q = normalizeSearchText(searchQuery);
    return allReports.some(
      (r) =>
        normalizeSearchText(t(r.name, "lo")).includes(q) ||
        normalizeSearchText(t(r.name, "en")).includes(q),
    );
  }, [searchQuery, allReports]);

  const totalReportCount = useMemo(() => {
    return REPORT_CATEGORIES.reduce((s, c) => s + c.reports.length, 0);
  }, []);

  if (selectedReport) {
    return (
      <ReportDetailView
        report={selectedReport}
        language={lang}
        onBack={() => setSelectedReport(null)}
        data={reportData}
        initialPeriod={globalPeriod}
        initialYear={globalYear}
        initialMonth={globalMonth}
      />
    );
  }

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen"
      data-testid="page-reports"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm bg-[#f8faff]/95 dark:bg-[#0f111a]/95 px-3 sm:px-6 py-4">
        <h1
          className="text-2xl sm:text-[28px] font-bold text-[#1e293b] dark:text-white "
          data-testid="text-page-title"
        >
          {t(i18n.pageTitle, lang)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(i18n.pageDesc, lang)}
        </p>
      </div>
      <div className="px-3 sm:px-6 pb-8">

        <div className="flex flex-wrap items-center gap-3 mb-5">
          <div className="relative flex-1 min-w-[200px] max-w-[340px]">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            <input
              className="w-full pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg text-sm bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
              placeholder={t(i18n.searchPlaceholder, lang)}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search-reports"
            />
          </div>
        </div>

        {activeTab === "standard" && (
          <div className="space-y-3">
            {favoriteReports.length > 0 && !searchQuery && (
              <div
                className="border border-[#e8ecf1] dark:border-[#232840] rounded-xl bg-white dark:bg-[#161929] overflow-hidden"
                data-testid="section-favorites"
              >
                <button
                  className="w-full flex items-center gap-2.5 px-4 py-3 text-left"
                  onClick={() => toggleSection("favorites")}
                  data-testid="button-toggle-favorites"
                >
                  {expandedSections["favorites"] !== false ? (
                    <ChevronDownIcon className="size-4 text-[#64748b] shrink-0" />
                  ) : (
                    <ChevronRightIcon className="size-4 text-[#64748b] shrink-0" />
                  )}
                  <StarIcon className="size-4 text-[#4f46e5] fill-[#4f46e5] shrink-0" />
                  <span className="font-semibold text-sm text-[#1e293b] dark:text-[#e2e8f0] ">
                    {t(i18n.favorites, lang)}
                  </span>
                  <span className="text-xs text-[#94a3b8] ml-1">
                    ({favoriteReports.length})
                  </span>
                </button>
                {expandedSections["favorites"] !== false && (
                  <div className="px-4 pb-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                      <div>
                        {favoriteReports
                          .slice(0, Math.ceil(favoriteReports.length / 2))
                          .map((report) => (
                            <ReportRow
                              key={report.id}
                              report={report}
                              language={lang}
                              isFav={true}
                              onToggleFav={() => toggleFavorite(report.id)}
                              onSelect={() => setSelectedReport(report)}
                            />
                          ))}
                      </div>
                      <div>
                        {favoriteReports
                          .slice(Math.ceil(favoriteReports.length / 2))
                          .map((report) => (
                            <ReportRow
                              key={report.id}
                              report={report}
                              language={lang}
                              isFav={true}
                              onToggleFav={() => toggleFavorite(report.id)}
                              onSelect={() => setSelectedReport(report)}
                            />
                          ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {!searchQuery && favoriteReports.length === 0 && (
              <div className="border border-[#e8ecf1] dark:border-[#232840] rounded-xl bg-white dark:bg-[#161929] p-5 text-center">
                <StarIcon className="size-8 text-[#cbd5e1] mx-auto mb-2" />
                <p className="text-sm text-[#64748b] ">
                  {t(i18n.noFavorites, lang)}
                </p>
                <p className="text-xs text-[#94a3b8] mt-1 ">
                  {t(i18n.noFavoritesHint, lang)}
                </p>
              </div>
            )}

            {REPORT_CATEGORIES.map((category) => (
              <CategorySection
                key={category.id}
                category={category}
                language={lang}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onSelectReport={setSelectedReport}
                isExpanded={expandedSections[category.id] !== false}
                onToggle={() => toggleSection(category.id)}
                searchQuery={searchQuery}
              />
            ))}

            {!hasSearchResults && (
              <div className="text-center py-12">
                <SearchIcon className="size-10 text-[#cbd5e1] mx-auto mb-3" />
                <p className="text-sm text-[#64748b] ">
                  {t(i18n.noResults, lang)}
                </p>
                <p className="text-xs text-[#94a3b8] mt-1 ">
                  {t(i18n.noResultsHint, lang)}
                </p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default ReportsPage;
