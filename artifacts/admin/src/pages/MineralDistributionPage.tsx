import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  PackageIcon,
  DollarSignIcon,
  Building2Icon,
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  MapPinIcon,
  CalendarIcon,
  ScaleIcon,
  GlobeIcon,
  EyeIcon,
  XIcon,
  DownloadIcon,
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
} from "recharts";

type Lang = "lo" | "en";
const t = (entry: { lo: string; en: string }, lang: Lang) => entry[lang];

const i18n = {
  pageTitle: { lo: "ການຈັດຈຳໜ່າຍແຮ່ທາດ", en: "Mineral Distribution" },
  pageDesc: {
    lo: "ຈັດການ ແລະ ຕິດຕາມການຈັດຈຳໜ່າຍ ແລະ ການຂົນສົ່ງແຮ່ທາດ",
    en: "Manage and track mineral distribution and delivery operations",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbSales: { lo: "ການຂາຍ", en: "Sales" },
  breadcrumbCurrent: { lo: "ການຈັດຈຳໜ່າຍ", en: "Distribution" },
  totalDistributions: { lo: "ລາຍການຈຳໜ່າຍທັງໝົດ", en: "Total Distributions" },
  totalVolume: { lo: "ປະລິມານລວມ", en: "Total Volume" },
  totalValue: { lo: "ມູນຄ່າລວມ", en: "Total Value" },
  activeCompanies: { lo: "ບໍລິສັດທີ່ດຳເນີນ", en: "Active Companies" },
  searchPlaceholder: {
    lo: "ຄົ້ນຫາບໍລິສັດ, ແຮ່ທາດ...",
    en: "Search company, mineral...",
  },
  filterAll: { lo: "ທັງໝົດ", en: "All" },
  filterByStatus: { lo: "ກັ່ນຕອງສະຖານະ", en: "Filter by Status" },
  filterByMineral: { lo: "ກັ່ນຕອງແຮ່ທາດ", en: "Filter by Mineral" },
  distributionList: { lo: "ລາຍການຈັດຈຳໜ່າຍ", en: "Distribution List" },
  documentNo: { lo: "ເລກທີເອກະສານ", en: "Document No." },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  mineralType: { lo: "ປະເພດຜະລິດຕະພັນ", en: "Product Type" },
  hsCode: { lo: "HS Code", en: "HS Code" },
  specification: { lo: "ຄຸນນະພາບ/ລະອຽດ", en: "Specification" },
  quantity: { lo: "ປະລິມານ", en: "Quantity" },
  size: { lo: "ຂະໜາດ", en: "Size" },
  destination: { lo: "ປະເທດປາຍທາງ", en: "Destination" },
  buyer: { lo: "ຜູ້ຊື້", en: "Buyer" },
  borderGate: { lo: "ດ່ານ", en: "Border Gate" },
  exitPoint: { lo: "ດ່ານທາງອອກ", en: "Exit Point" },
  date: { lo: "ວັນທີ", en: "Date" },
  receiveDate: { lo: "ວັນທີຮັບ-ສົ່ງ", en: "Receive Date" },
  status: { lo: "ສະຖານະ", en: "Status" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  inTransit: { lo: "ກຳລັງຂົນສົ່ງ", en: "In Transit" },
  completed: { lo: "ສຳເລັດ", en: "Completed" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  viewDetail: { lo: "ເບິ່ງລາຍລະອຽດ", en: "View Detail" },
  distributionByMineral: {
    lo: "ການຈຳໜ່າຍຕາມແຮ່ທາດ",
    en: "Distribution by Mineral",
  },
  monthlyDistribution: { lo: "ການຈຳໜ່າຍລາຍເດືອນ", en: "Monthly Distribution" },
  tons: { lo: "ໂຕນ", en: "Tons" },
  kg: { lo: "ກິໂລ", en: "KG" },
  showing: { lo: "ສະແດງ", en: "Showing" },
  of: { lo: "ຈາກ", en: "of" },
  records: { lo: "ລາຍການ", en: "records" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  domestic: { lo: "ພາຍໃນ", en: "Domestic" },
  typeLabel: { lo: "ປະເພດ", en: "Type" },
  close: { lo: "ປິດ", en: "Close" },
  documentDetail: {
    lo: "ລາຍລະອຽດເອກະສານຈຳໜ່າຍ",
    en: "Distribution Document Detail",
  },
  transportRef: { lo: "ເລກທີໃບອະນຸຍາດ", en: "Transport Ref" },
  truckPlate: { lo: "ປ້າຍລົດ", en: "Truck Plate" },
  approvalStatus: { lo: "ສະຖານະການຂໍອະນຸມັດ", en: "Approval Status" },
  paymentStatus: { lo: "ສະຖານະການຊຳລະເງິນ", en: "Payment Status" },
  approvalSubmitted: { lo: "ສົ່ງແລ້ວ", en: "Submitted" },
  approvalUnderReview: { lo: "ກຳລັງພິຈາລະນາ", en: "Under Review" },
  approvalApproved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  approvalRejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  approvalDraft: { lo: "ຮ່າງ", en: "Draft" },
  paymentPaid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  paymentPartial: { lo: "ຊຳລະບາງສ່ວນ", en: "Partial" },
  paymentUnpaid: { lo: "ຍັງບໍ່ຊຳລະ", en: "Unpaid" },
  paymentOverdue: { lo: "ເກີນກຳນົດ", en: "Overdue" },
  filterByApproval: { lo: "ກັ່ນຕອງອະນຸມັດ", en: "Filter Approval" },
  filterByPayment: { lo: "ກັ່ນຕອງການຊຳລະ", en: "Filter Payment" },
  approvalDate: { lo: "ວັນທີອະນຸມັດ", en: "Approval Date" },
  paymentDate: { lo: "ວັນທີຊຳລະ", en: "Payment Date" },
  paymentAmount: { lo: "ຈຳນວນຊຳລະ", en: "Payment Amount" },
  approvedBy: { lo: "ຜູ້ອະນຸມັດ", en: "Approved By" },
  approvalNote: { lo: "ໝາຍເຫດ", en: "Note" },
  balance: { lo: "ຍອດຄ້າງ", en: "Balance" },
};

const distributionData = [
  {
    id: "SL001/DQ",
    company: "ບໍລິສັດ ໄທເຮີ ກຳນ່ວນ ຈຳກັດ (ໂຄງການທີ່ເຈດ)",
    companyEn: "Thai Her Kam Nuon Co., Ltd",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron ore",
    productType: "ແຮ່ເຫຼັກຜະລິດຕະພັນບົດ",
    productTypeEn: "Iron ore crushed",
    hsCode: "26.01",
    specification: "Fe@56.04%",
    size: "≤ 15 Cm",
    quantity: 20000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຈີນ",
    destinationEn: "China",
    buyer: "ບໍລິສັດ Fangchenggang dodge trading co. LTD",
    borderGate: "ກຳມ່ວນ",
    exitPoint: "ດ່ານກັນຕະບາກ-ທາແຂກ",
    date: "2023-12-29",
    status: "completed",
    value: 1420000,
    type: "export",
    transportRef: "sL001/DQ",
    truckPlate: "ລລ ຂວງນານ",
    province: "ນະຄອນຫຼວງ, ເມືອງນະຄະນາ, ແຂວງກັນຕະນະ",
    approvalStatus: "approved" as const,
    approvalDate: "2023-12-20",
    approvedBy: "ທ່ານ ສົມພອນ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-01-05",
    paidAmount: 1420000,
  },
  {
    id: "SL002/VT",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gone Co., Ltd",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    productType: "ທອງແດງຫົວແຮ່",
    productTypeEn: "Copper ore concentrate",
    hsCode: "26.03",
    specification: "Cu@28.5%",
    size: "≤ 5 Cm",
    quantity: 5000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຫວຽດນາມ",
    destinationEn: "Vietnam",
    buyer: "Vietnam Minerals Trading JSC",
    borderGate: "ສະຫວັນນະເຂດ",
    exitPoint: "ດ່ານລາວບາວ",
    date: "2024-01-15",
    status: "approved",
    value: 3250000,
    type: "export",
    transportRef: "SL002/VT",
    truckPlate: "ສຂ 4521",
    province: "ແຂວງສະຫວັນນະເຂດ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-01-10",
    approvedBy: "ທ່ານ ບຸນມີ",
    approvalNote: "",
    paymentStatus: "partial" as const,
    paymentDate: "2024-01-20",
    paidAmount: 1625000,
  },
  {
    id: "SL003/LP",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phoubia Mining Co., Ltd",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    productType: "ທອງຄຳແທ່ງ",
    productTypeEn: "Gold bar",
    hsCode: "71.08",
    specification: "Au@99.5%",
    size: "-",
    quantity: 850,
    unit: "ກິໂລ",
    unitEn: "KG",
    destination: "ສວິດເຊີແລນ",
    destinationEn: "Switzerland",
    buyer: "MKS PAMP SA",
    borderGate: "ນະຄອນຫຼວງ",
    exitPoint: "ສະໜາມບິນວັດໄຕ",
    date: "2024-02-08",
    status: "completed",
    value: 52700000,
    type: "export",
    transportRef: "SL003/LP",
    truckPlate: "ນວ 1234",
    province: "ແຂວງໄຊຍະບູລີ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-02-01",
    approvedBy: "ທ່ານ ວິໄລ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-02-15",
    paidAmount: 52700000,
  },
  {
    id: "SL004/KM",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Mining Co., Ltd",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron ore",
    productType: "ແຮ່ເຫຼັກກ້ອນ",
    productTypeEn: "Iron ore lump",
    hsCode: "26.01",
    specification: "Fe@62.1%",
    size: "≤ 30 Cm",
    quantity: 35000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຈີນ",
    destinationEn: "China",
    buyer: "China Steel Group Ltd.",
    borderGate: "ຫຼວງນ້ຳທາ",
    exitPoint: "ດ່ານບໍ່ເຕັນ",
    date: "2024-01-20",
    status: "in-transit",
    value: 2980000,
    type: "export",
    transportRef: "SL004/KM",
    truckPlate: "ລນ 8877",
    province: "ແຂວງຫຼວງນ້ຳທາ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-01-15",
    approvedBy: "ທ່ານ ສົມພອນ",
    approvalNote: "",
    paymentStatus: "unpaid" as const,
    paymentDate: "",
    paidAmount: 0,
  },
  {
    id: "SL005/VT",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining Co., Ltd",
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    productType: "ຖ່ານຫີນລິກໄນ",
    productTypeEn: "Lignite coal",
    hsCode: "27.02",
    specification: "CV 4,200 kcal",
    size: "≤ 50 mm",
    quantity: 15000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ລາວ",
    destinationEn: "Laos",
    buyer: "ໂຮງງານ ໄຟຟ້າ ລາວ",
    borderGate: "-",
    exitPoint: "-",
    date: "2024-03-05",
    status: "completed",
    value: 1875000,
    type: "domestic",
    transportRef: "SL005/VT",
    truckPlate: "ນວ 5566",
    province: "ນະຄອນຫຼວງວຽງຈັນ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-02-28",
    approvedBy: "ທ່ານ ບຸນມີ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-03-10",
    paidAmount: 1875000,
  },
  {
    id: "SL006/XK",
    company: "ບໍລິສັດ ຊຽງຂວາງ ແຮ່ທາດ",
    companyEn: "Xieng Khouang Mining",
    mineral: "ບ໋ອກໄຊ",
    mineralEn: "Bauxite",
    productType: "ບ໋ອກໄຊດິບ",
    productTypeEn: "Raw bauxite",
    hsCode: "26.06",
    specification: "Al2O3@48%",
    size: "≤ 20 Cm",
    quantity: 28000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຈີນ",
    destinationEn: "China",
    buyer: "Chalco Trading Co., Ltd.",
    borderGate: "ຫຼວງນ້ຳທາ",
    exitPoint: "ດ່ານບໍ່ເຕັນ",
    date: "2024-02-22",
    status: "pending",
    value: 1680000,
    type: "export",
    transportRef: "SL006/XK",
    truckPlate: "ຊຂ 3344",
    province: "ແຂວງຊຽງຂວາງ",
    approvalStatus: "under-review" as const,
    approvalDate: "",
    approvedBy: "",
    approvalNote: "ລໍຖ້າກວດສອບເອກະສານ",
    paymentStatus: "unpaid" as const,
    paymentDate: "",
    paidAmount: 0,
  },
  {
    id: "SL007/AT",
    company: "ບໍລິສັດ ອັດຕະປື ມາຍນິ້ງ",
    companyEn: "Attapeu Mining Co., Ltd",
    mineral: "ແຮ່ໂພແທດ",
    mineralEn: "Potash",
    productType: "ແຮ່ໂພແທດ KCl",
    productTypeEn: "Potash KCl",
    hsCode: "31.04",
    specification: "K2O@60%",
    size: "ລະອຽດ",
    quantity: 8000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ໄທ",
    destinationEn: "Thailand",
    buyer: "Thai Potash Co., Ltd.",
    borderGate: "ຈຳປາສັກ",
    exitPoint: "ດ່ານວັງເຕົ່າ",
    date: "2024-03-12",
    status: "approved",
    value: 4160000,
    type: "export",
    transportRef: "SL007/AT",
    truckPlate: "ອຕ 7788",
    province: "ແຂວງອັດຕະປື",
    approvalStatus: "approved" as const,
    approvalDate: "2024-03-08",
    approvedBy: "ທ່ານ ວິໄລ",
    approvalNote: "",
    paymentStatus: "overdue" as const,
    paymentDate: "",
    paidAmount: 0,
  },
  {
    id: "SL008/SV",
    company: "ບໍລິສັດ ສະຫວັນນະເຂດ ແຮ່ທາດ",
    companyEn: "Savannakhet Mining",
    mineral: "ຫີນກາວ",
    mineralEn: "Gypsum",
    productType: "ຫີນກາວບົດ",
    productTypeEn: "Gypsum powder",
    hsCode: "25.20",
    specification: "CaSO4@92%",
    size: "≤ 2 mm",
    quantity: 12000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ລາວ",
    destinationEn: "Laos",
    buyer: "ໂຮງງານ ຊີມັງ ລາວ",
    borderGate: "-",
    exitPoint: "-",
    date: "2024-02-18",
    status: "completed",
    value: 480000,
    type: "domestic",
    transportRef: "SL008/SV",
    truckPlate: "ສຂ 9901",
    province: "ແຂວງສະຫວັນນະເຂດ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-02-12",
    approvedBy: "ທ່ານ ສົมພອນ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-02-25",
    paidAmount: 480000,
  },
  {
    id: "SL009/LN",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals Ltd",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    productType: "ທອງແດງແຜ່ນ",
    productTypeEn: "Copper cathode",
    hsCode: "74.03",
    specification: "Cu@99.99%",
    size: "-",
    quantity: 2200,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ໄທ",
    destinationEn: "Thailand",
    buyer: "Thai Copper Smelting Co., Ltd.",
    borderGate: "ສະຫວັນນະເຂດ",
    exitPoint: "ດ່ານສະຫວັນ-ລາວບາວ",
    date: "2024-03-01",
    status: "completed",
    value: 18920000,
    type: "export",
    transportRef: "SL009/LN",
    truckPlate: "ສຂ 2233",
    province: "ແຂວງສະຫວັນນະເຂດ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-02-25",
    approvedBy: "ທ່ານ ບຸນມີ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-03-08",
    paidAmount: 18920000,
  },
  {
    id: "SL010/KM",
    company: "ບໍລິສັດ ເອໄອດີຊີ",
    companyEn: "AIDC Co., Ltd",
    mineral: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    productType: "ແຮ່ດີບຸກຫົວແຮ່",
    productTypeEn: "Tin ore concentrate",
    hsCode: "26.09",
    specification: "Sn@65%",
    size: "ລະອຽດ",
    quantity: 450,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ມາເລເຊຍ",
    destinationEn: "Malaysia",
    buyer: "MSC Smelting Corp.",
    borderGate: "ນະຄອນຫຼວງ",
    exitPoint: "ສະໜາມບິນວັດໄຕ",
    date: "2024-01-28",
    status: "rejected",
    value: 8775000,
    type: "export",
    transportRef: "SL010/KM",
    truckPlate: "ກມ 4455",
    province: "ແຂວງຄຳມ່ວນ",
    approvalStatus: "rejected" as const,
    approvalDate: "2024-01-25",
    approvedBy: "ທ່ານ ວິໄລ",
    approvalNote: "ເອກະສານບໍ່ຄົບ, ຕ້ອງສົ່ງໃໝ່",
    paymentStatus: "unpaid" as const,
    paymentDate: "",
    paidAmount: 0,
  },
];

type DistributionRow = (typeof distributionData)[number];

const PIE_COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#06b6d4",
  "#f59e0b",
  "#10b981",
  "#ef4444",
  "#ec4899",
];

const mineralPieData = [
  { name: "ແຮ່ເຫຼັກ", nameEn: "Iron ore", value: 35, color: "#4f46e5" },
  { name: "ທອງແດງ", nameEn: "Copper", value: 22, color: "#7c3aed" },
  { name: "ຖ່ານຫີນ", nameEn: "Coal", value: 18, color: "#06b6d4" },
  { name: "ບ໋ອກໄຊ", nameEn: "Bauxite", value: 12, color: "#f59e0b" },
  { name: "ທອງຄຳ", nameEn: "Gold", value: 8, color: "#10b981" },
  { name: "ອື່ນໆ", nameEn: "Others", value: 5, color: "#94a3b8" },
];

const monthlyData = [
  { month: "ມ.ກ.", monthEn: "Jan", volume: 42000, value: 8500000 },
  { month: "ກ.ພ.", monthEn: "Feb", volume: 38000, value: 7200000 },
  { month: "ມີ.ນ.", monthEn: "Mar", volume: 51000, value: 9800000 },
  { month: "ເມ.ສ.", monthEn: "Apr", volume: 46000, value: 8900000 },
  { month: "ພ.ພ.", monthEn: "May", volume: 55000, value: 10200000 },
  { month: "ມິ.ຖ.", monthEn: "Jun", volume: 49000, value: 9100000 },
  { month: "ກ.ລ.", monthEn: "Jul", volume: 39000, value: 7600000 },
  { month: "ສ.ຫ.", monthEn: "Aug", volume: 58000, value: 11400000 },
  { month: "ກ.ຍ.", monthEn: "Sep", volume: 52000, value: 10000000 },
  { month: "ຕ.ລ.", monthEn: "Oct", volume: 47000, value: 9300000 },
  { month: "ພ.ຈ.", monthEn: "Nov", volume: 54000, value: 10500000 },
  { month: "ທ.ວ.", monthEn: "Dec", volume: 48000, value: 9200000 },
];

const PAGE_SIZE = 5;

export default function MineralDistributionPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [mineralFilter, setMineralFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [approvalFilter, setApprovalFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedRow, setSelectedRow] = useState<DistributionRow | null>(null);

  const uniqueMinerals = [
    ...new Map(
      distributionData.map((d) => [
        d.mineral,
        { lo: d.mineral, en: d.mineralEn },
      ]),
    ).entries(),
  ];

  const filtered = distributionData.filter((row) => {
    if (search) {
      const q = normalizeSearchText(search);
      const fields = [
        row.company,
        row.companyEn,
        row.mineral,
        row.mineralEn,
        row.id,
        row.buyer,
        row.destination,
        row.destinationEn,
        row.hsCode,
      ];
      if (!fields.some((f) => normalizeSearchText(f).includes(q))) return false;
    }
    if (statusFilter !== "all" && row.status !== statusFilter) return false;
    if (mineralFilter !== "all" && row.mineral !== mineralFilter) return false;
    if (typeFilter !== "all" && row.type !== typeFilter) return false;
    if (approvalFilter !== "all" && row.approvalStatus !== approvalFilter)
      return false;
    if (paymentFilter !== "all" && row.paymentStatus !== paymentFilter)
      return false;
    return true;
  });

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const statusCls = (s: string) => {
    switch (s) {
      case "completed":
        return "bg-[#f0fdf4] text-[#16a34a]";
      case "approved":
        return "bg-[#eef2ff] text-[#4f46e5]";
      case "pending":
        return "bg-[#fef3c7] text-[#d97706]";
      case "in-transit":
        return "bg-[#eff6ff] text-[#2563eb]";
      case "rejected":
        return "bg-[#fef2f2] text-[#dc2626]";
      default:
        return "bg-[#f1f5f9] text-[#64748b]";
    }
  };

  const statusLabel = (s: string) => {
    const map: Record<string, { lo: string; en: string }> = {
      completed: i18n.completed,
      approved: i18n.approved,
      pending: i18n.pending,
      "in-transit": i18n.inTransit,
      rejected: i18n.rejected,
    };
    return t(map[s] || { lo: s, en: s }, lang);
  };

  const approvalStatusCls = (s: string) => {
    switch (s) {
      case "approved":
        return "bg-[#f0fdf4] text-[#16a34a] dark:bg-[#0a2615] dark:text-[#4ade80]";
      case "under-review":
        return "bg-[#fef3c7] text-[#d97706] dark:bg-[#2a1f04] dark:text-[#fbbf24]";
      case "submitted":
        return "bg-[#eff6ff] text-[#2563eb] dark:bg-[#0c1e3b] dark:text-[#60a5fa]";
      case "rejected":
        return "bg-[#fef2f2] text-[#dc2626] dark:bg-[#2a0a0a] dark:text-[#f87171]";
      case "draft":
        return "bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]";
      default:
        return "bg-[#f1f5f9] text-[#64748b]";
    }
  };

  const approvalStatusLabel = (s: string) => {
    const map: Record<string, { lo: string; en: string }> = {
      approved: i18n.approvalApproved,
      "under-review": i18n.approvalUnderReview,
      submitted: i18n.approvalSubmitted,
      rejected: i18n.approvalRejected,
      draft: i18n.approvalDraft,
    };
    return t(map[s] || { lo: s, en: s }, lang);
  };

  const paymentStatusCls = (s: string) => {
    switch (s) {
      case "paid":
        return "bg-[#f0fdf4] text-[#16a34a] dark:bg-[#0a2615] dark:text-[#4ade80]";
      case "partial":
        return "bg-[#fef3c7] text-[#d97706] dark:bg-[#2a1f04] dark:text-[#fbbf24]";
      case "unpaid":
        return "bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]";
      case "overdue":
        return "bg-[#fef2f2] text-[#dc2626] dark:bg-[#2a0a0a] dark:text-[#f87171]";
      default:
        return "bg-[#f1f5f9] text-[#64748b]";
    }
  };

  const paymentStatusLabel = (s: string) => {
    const map: Record<string, { lo: string; en: string }> = {
      paid: i18n.paymentPaid,
      partial: i18n.paymentPartial,
      unpaid: i18n.paymentUnpaid,
      overdue: i18n.paymentOverdue,
    };
    return t(map[s] || { lo: s, en: s }, lang);
  };

  const kpiCards = [
    {
      label: i18n.totalDistributions,
      value: distributionData.length.toString(),
      icon: PackageIcon,
      color: "bg-[#eef2ff]",
      iconColor: "text-[#4f46e5]",
      gradient: "from-[#4f46e5] to-[#6366f1]",
    },
    {
      label: i18n.totalVolume,
      value: `${(distributionData.reduce((s, d) => s + d.quantity, 0) / 1000).toFixed(0)}K ${t(i18n.tons, lang)}`,
      icon: ScaleIcon,
      color: "bg-[#f0fdf4]",
      iconColor: "text-[#16a34a]",
      gradient: "from-[#16a34a] to-[#22c55e]",
    },
    {
      label: i18n.totalValue,
      value: `$${(distributionData.reduce((s, d) => s + d.value, 0) / 1_000_000).toFixed(1)}M`,
      icon: DollarSignIcon,
      color: "bg-[#fef3c7]",
      iconColor: "text-[#d97706]",
      gradient: "from-[#d97706] to-[#f59e0b]",
    },
    {
      label: i18n.activeCompanies,
      value: new Set(distributionData.map((d) => d.company)).size.toString(),
      icon: Building2Icon,
      color: "bg-[#fef2f2]",
      iconColor: "text-[#dc2626]",
      gradient: "from-[#dc2626] to-[#ef4444]",
    },
  ];

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mineral-distribution"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-mineral-distribution"
        >
          <span>{t(i18n.breadcrumbHome, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(i18n.breadcrumbSales, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(i18n.breadcrumbCurrent, lang)}
          </span>
        </div>

        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9]"
          data-testid="text-page-title"
        >
          {t(i18n.pageTitle, lang)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(i18n.pageDesc, lang)}
        </p>
      </div>

      <div className="flex flex-col gap-5 p-3 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((kpi, i) => {
            const Icon = kpi.icon;
            return (
              <div
                key={i}
                className={`bg-gradient-to-br ${kpi.gradient} rounded-2xl p-5 text-white relative overflow-hidden`}
                data-testid={`kpi-${i}`}
              >
                <div className="absolute top-0 right-0 w-20 h-20 opacity-10">
                  <Icon className="w-full h-full" />
                </div>
                <p className="text-xs opacity-90 font-medium">
                  {t(kpi.label, lang)}
                </p>
                <p className="font-bold text-2xl mt-1.5">{kpi.value}</p>
              </div>
            );
          })}
        </div>

        <Card
          className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
          data-testid="card-distribution-list"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                <PackageIcon className="size-4.5 text-[#4f46e5]" />
              </div>
              <h2 className="font-bold text-[#202020] dark:text-[#f1f5f9] text-base">
                {t(i18n.distributionList, lang)}
              </h2>
              <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] text-xs px-2">
                {filtered.length}
              </Badge>
            </div>
            <Button
              variant="outline"
              className="border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] rounded-xl text-xs h-9 px-3 gap-1.5"
              data-testid="btn-export-csv"
            >
              <DownloadIcon className="size-3.5" />
              CSV
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 mb-5">
            <div className="relative flex-1 min-w-[200px] max-w-[320px]">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              <Input
                className="pl-9 bg-white dark:bg-[#16192a] border-[#e2e8f0] dark:border-[#2d3348] rounded-xl h-10 text-sm "
                placeholder={t(i18n.searchPlaceholder, lang)}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                data-testid="input-search-distribution"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-[150px] h-10 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                data-testid="select-status-filter"
              >
                <SelectValue placeholder={t(i18n.filterByStatus, lang)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(i18n.filterAll, lang)}</SelectItem>
                <SelectItem value="completed">
                  {t(i18n.completed, lang)}
                </SelectItem>
                <SelectItem value="approved">
                  {t(i18n.approved, lang)}
                </SelectItem>
                <SelectItem value="pending">{t(i18n.pending, lang)}</SelectItem>
                <SelectItem value="in-transit">
                  {t(i18n.inTransit, lang)}
                </SelectItem>
                <SelectItem value="rejected">
                  {t(i18n.rejected, lang)}
                </SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={mineralFilter}
              onValueChange={(v) => {
                setMineralFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-[150px] h-10 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                data-testid="select-mineral-filter"
              >
                <SelectValue placeholder={t(i18n.filterByMineral, lang)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(i18n.filterAll, lang)}</SelectItem>
                {uniqueMinerals.map(([key, labels]) => (
                  <SelectItem key={key} value={key}>
                    {lang === "lo" ? labels.lo : labels.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-[140px] h-10 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                data-testid="select-type-filter"
              >
                <SelectValue placeholder={t(i18n.typeLabel, lang)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(i18n.filterAll, lang)}</SelectItem>
                <SelectItem value="export">{t(i18n.export, lang)}</SelectItem>
                <SelectItem value="domestic">
                  {t(i18n.domestic, lang)}
                </SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={approvalFilter}
              onValueChange={(v) => {
                setApprovalFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-[170px] h-10 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                data-testid="select-approval-filter"
              >
                <SelectValue placeholder={t(i18n.filterByApproval, lang)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(i18n.filterAll, lang)}</SelectItem>
                <SelectItem value="approved">
                  {t(i18n.approvalApproved, lang)}
                </SelectItem>
                <SelectItem value="under-review">
                  {t(i18n.approvalUnderReview, lang)}
                </SelectItem>
                <SelectItem value="submitted">
                  {t(i18n.approvalSubmitted, lang)}
                </SelectItem>
                <SelectItem value="rejected">
                  {t(i18n.approvalRejected, lang)}
                </SelectItem>
                <SelectItem value="draft">
                  {t(i18n.approvalDraft, lang)}
                </SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={paymentFilter}
              onValueChange={(v) => {
                setPaymentFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-[170px] h-10 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                data-testid="select-payment-filter"
              >
                <SelectValue placeholder={t(i18n.filterByPayment, lang)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(i18n.filterAll, lang)}</SelectItem>
                <SelectItem value="paid">
                  {t(i18n.paymentPaid, lang)}
                </SelectItem>
                <SelectItem value="partial">
                  {t(i18n.paymentPartial, lang)}
                </SelectItem>
                <SelectItem value="unpaid">
                  {t(i18n.paymentUnpaid, lang)}
                </SelectItem>
                <SelectItem value="overdue">
                  {t(i18n.paymentOverdue, lang)}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto -mx-5">
            <table
              className="w-full text-sm min-w-[1200px]"
              data-testid="table-distribution"
            >
              <thead>
                <tr className="border-y border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#16192a]">
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.documentNo, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.company, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.mineral, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    HS Code
                  </th>
                  <th className="text-right py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.quantity, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.destination, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.borderGate, lang)}
                  </th>
                  <th className="text-right py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.value, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.status, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.approvalStatus, lang)}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] text-xs">
                    {t(i18n.paymentStatus, lang)}
                  </th>
                  <th className="text-center py-3 px-4 font-semibold text-[#64748b] text-xs"></th>
                </tr>
              </thead>
              <tbody>
                {paged.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 transition-colors cursor-pointer group"
                    onClick={() => setSelectedRow(row)}
                    data-testid={`row-dist-${row.id}`}
                  >
                    <td className="py-3 px-4">
                      <span className="text-[#4f46e5] font-semibold text-xs">
                        {row.id}
                      </span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <CalendarIcon className="size-3 text-[#94a3b8]" />
                        <span className="text-[10px] text-[#94a3b8]">
                          {row.date}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#202020] dark:text-[#f1f5f9] text-xs font-medium truncate max-w-[180px]">
                        {row.company}
                      </p>
                      <p className="text-[10px] text-[#94a3b8] truncate max-w-[180px]">
                        {row.companyEn}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] px-2 py-0.5 rounded-lg text-[11px] font-medium ">
                        {lang === "lo" ? row.mineral : row.mineralEn}
                      </span>
                      <p className="text-[10px] text-[#94a3b8] mt-0.5 truncate max-w-[120px]">
                        {lang === "lo" ? row.productType : row.productTypeEn}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-[#374151] dark:text-[#94a3b8] text-xs">
                      {row.hsCode}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="text-[#202020] dark:text-[#f1f5f9] text-xs font-semibold">
                        {row.quantity.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-[#94a3b8] ml-1">
                        {lang === "lo" ? row.unit : row.unitEn}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <GlobeIcon className="size-3 text-[#94a3b8] shrink-0" />
                        <span className="text-xs text-[#374151] dark:text-[#94a3b8]">
                          {lang === "lo" ? row.destination : row.destinationEn}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#94a3b8] mt-0.5 truncate max-w-[120px]">
                        {row.buyer}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <MapPinIcon className="size-3 text-[#94a3b8] shrink-0" />
                        <span className="text-xs text-[#374151] dark:text-[#94a3b8]">
                          {row.borderGate}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-[#202020] dark:text-[#f1f5f9] text-xs font-semibold">
                      $
                      {row.value >= 1_000_000
                        ? `${(row.value / 1_000_000).toFixed(1)}M`
                        : row.value.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`${statusCls(row.status)} text-[10px] font-medium px-2 py-0.5 rounded-lg border-0`}
                        data-testid={`badge-status-${row.id}`}
                      >
                        {statusLabel(row.status)}
                      </Badge>
                      <div className="mt-0.5">
                        <Badge
                          className={`${row.type === "export" ? "bg-[#eff6ff] text-[#2563eb]" : "bg-[#f0fdf4] text-[#16a34a]"} text-[9px] font-medium px-1.5 py-0 rounded border-0`}
                        >
                          {t(
                            row.type === "export" ? i18n.export : i18n.domestic,
                            lang,
                          )}
                        </Badge>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`${approvalStatusCls(row.approvalStatus)} text-[10px] font-medium px-2 py-0.5 rounded-lg border-0`}
                        data-testid={`badge-approval-${row.id}`}
                      >
                        {approvalStatusLabel(row.approvalStatus)}
                      </Badge>
                      {row.approvalDate && (
                        <p className="text-[9px] text-[#94a3b8] mt-0.5">
                          {row.approvalDate}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`${paymentStatusCls(row.paymentStatus)} text-[10px] font-medium px-2 py-0.5 rounded-lg border-0`}
                        data-testid={`badge-payment-${row.id}`}
                      >
                        {paymentStatusLabel(row.paymentStatus)}
                      </Badge>
                      {row.paidAmount > 0 && (
                        <p className="text-[9px] text-[#94a3b8] mt-0.5">
                          $
                          {row.paidAmount >= 1_000_000
                            ? `${(row.paidAmount / 1_000_000).toFixed(1)}M`
                            : row.paidAmount.toLocaleString()}
                          {row.paymentStatus === "partial" &&
                            `/ $${row.value >= 1_000_000 ? `${(row.value / 1_000_000).toFixed(1)}M` : row.value.toLocaleString()}`}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center" data-testid={`btn-view-${row.id}`}>
                        <ChevronRightIcon className="size-4 text-[#4f46e5] opacity-30 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#f1f5f9] dark:border-[#1e293b]">
              <p className="text-xs text-[#94a3b8]">
                {t(i18n.showing, lang)} {(page - 1) * PAGE_SIZE + 1}-
                {Math.min(page * PAGE_SIZE, filtered.length)} {t(i18n.of, lang)}{" "}
                {filtered.length} {t(i18n.records, lang)}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="size-8 p-0 rounded-lg"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  data-testid="btn-prev-page"
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    key={i}
                    onClick={() => setPage(i + 1)}
                    className={`size-8 rounded-lg text-xs font-medium transition-colors ${page === i + 1 ? "bg-[#4f46e5] text-white" : "text-[#64748b] hover:bg-[#f1f5f9]"}`}
                    data-testid={`btn-page-${i + 1}`}
                  >
                    {i + 1}
                  </button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="size-8 p-0 rounded-lg"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  data-testid="btn-next-page"
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card
            className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="chart-distribution-pie"
          >
            <h3 className="font-semibold text-[#202020] dark:text-[#f1f5f9] text-[15px] mb-4">
              {t(i18n.distributionByMineral, lang)}
            </h3>
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={mineralPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={120}
                    dataKey="value"
                    nameKey={lang === "lo" ? "name" : "nameEn"}
                    stroke="#fff"
                    strokeWidth={2}
                    labelLine={false}
                    label={({
                      percent,
                      cx,
                      cy,
                      midAngle,
                      outerRadius: oR,
                    }: any) => {
                      if (percent < 0.05) return null;
                      const RADIAN = Math.PI / 180;
                      const r = oR * 0.75;
                      const x = cx + r * Math.cos(-midAngle * RADIAN);
                      const y = cy + r * Math.sin(-midAngle * RADIAN);
                      return (
                        <text
                          x={x}
                          y={y}
                          fill="#fff"
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={12}
                          fontWeight={700}
                          fontFamily="Inter"
                        >
                          {(percent * 100).toFixed(0)}%
                        </text>
                      );
                    }}
                  >
                    {mineralPieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [`${value}%`, ""]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap items-center justify-center gap-4 mt-2">
                {mineralPieData.map((entry, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-xs text-[#64748b]">
                      {lang === "lo" ? entry.name : entry.nameEn}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card
            className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="chart-monthly-distribution"
          >
            <h3 className="font-semibold text-[#202020] dark:text-[#f1f5f9] text-[15px] mb-4">
              {t(i18n.monthlyDistribution, lang)}
            </h3>
            <div className="flex items-center gap-4 mb-3">
              <div className="flex items-center gap-1.5">
                <div className="size-2.5 rounded-sm bg-[#4f46e5]" />
                <span className="text-xs text-[#64748b]">
                  {t(i18n.totalVolume, lang)} ({t(i18n.tons, lang)})
                </span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={monthlyData.map((d) => ({
                  ...d,
                  name: lang === "lo" ? d.month : d.monthEn,
                }))}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`}
                />
                <Tooltip
                  formatter={(value: number) => [
                    `${value.toLocaleString()} ${t(i18n.tons, lang)}`,
                    t(i18n.totalVolume, lang),
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="volume" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>

      {selectedRow && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setSelectedRow(null)}
          data-testid="modal-detail"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-[680px] mx-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-2">
                <div className="size-9 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                  <FileTextIcon className="size-4 text-[#4f46e5]" />
                </div>
                <div>
                  <h3 className="font-bold text-[#202020] dark:text-[#f1f5f9] text-base">
                    {t(i18n.documentDetail, lang)}
                  </h3>
                  <p className="text-xs text-[#4f46e5] font-semibold">
                    {selectedRow.id}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="size-8 p-0 rounded-lg"
                onClick={() => setSelectedRow(null)}
                data-testid="btn-close-modal"
              >
                <XIcon className="size-4" />
              </Button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  className={`${statusCls(selectedRow.status)} text-xs font-medium px-2.5 py-1 rounded-lg border-0`}
                >
                  {statusLabel(selectedRow.status)}
                </Badge>
                <Badge
                  className={`${selectedRow.type === "export" ? "bg-[#eff6ff] text-[#2563eb]" : "bg-[#f0fdf4] text-[#16a34a]"} text-xs font-medium px-2.5 py-1 rounded-lg border-0`}
                >
                  {t(
                    selectedRow.type === "export" ? i18n.export : i18n.domestic,
                    lang,
                  )}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <DetailField
                  label={t(i18n.mineral, lang)}
                  value={
                    lang === "lo" ? selectedRow.mineral : selectedRow.mineralEn
                  }
                />
                <DetailField
                  label={t(i18n.mineralType, lang)}
                  value={
                    lang === "lo"
                      ? selectedRow.productType
                      : selectedRow.productTypeEn
                  }
                />
                <DetailField label="HS Code" value={selectedRow.hsCode} />
                <DetailField
                  label={t(i18n.specification, lang)}
                  value={selectedRow.specification}
                />
                <DetailField
                  label={t(i18n.size, lang)}
                  value={selectedRow.size}
                />
                <DetailField
                  label={t(i18n.quantity, lang)}
                  value={`${selectedRow.quantity.toLocaleString()} ${lang === "lo" ? selectedRow.unit : selectedRow.unitEn}`}
                />
              </div>

              <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] pt-4">
                <p className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3">
                  {t(i18n.company, lang)}
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <DetailField
                    label={t(i18n.company, lang)}
                    value={selectedRow.company}
                    sub={selectedRow.companyEn}
                  />
                  <DetailField
                    label={t(i18n.buyer, lang)}
                    value={selectedRow.buyer}
                  />
                </div>
              </div>

              <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] pt-4">
                <p className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3">
                  {t(i18n.exitPoint, lang)}
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <DetailField
                    label={t(i18n.destination, lang)}
                    value={
                      lang === "lo"
                        ? selectedRow.destination
                        : selectedRow.destinationEn
                    }
                  />
                  <DetailField
                    label={t(i18n.borderGate, lang)}
                    value={selectedRow.borderGate}
                  />
                  <DetailField
                    label={t(i18n.exitPoint, lang)}
                    value={selectedRow.exitPoint}
                  />
                  <DetailField
                    label={t(i18n.truckPlate, lang)}
                    value={selectedRow.truckPlate}
                  />
                  <DetailField
                    label={t(i18n.transportRef, lang)}
                    value={selectedRow.transportRef}
                  />
                  <DetailField
                    label={t(i18n.date, lang)}
                    value={selectedRow.date}
                  />
                </div>
              </div>

              <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] pt-4">
                <p className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3">
                  {t(i18n.approvalStatus, lang)}
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-[#94a3b8] mb-1">
                      {t(i18n.approvalStatus, lang)}
                    </p>
                    <Badge
                      className={`${approvalStatusCls(selectedRow.approvalStatus)} text-xs font-medium px-2.5 py-1 rounded-lg border-0`}
                      data-testid="modal-badge-approval"
                    >
                      {approvalStatusLabel(selectedRow.approvalStatus)}
                    </Badge>
                  </div>
                  {selectedRow.approvalDate && (
                    <DetailField
                      label={t(i18n.approvalDate, lang)}
                      value={selectedRow.approvalDate}
                    />
                  )}
                  {selectedRow.approvedBy && (
                    <DetailField
                      label={t(i18n.approvedBy, lang)}
                      value={selectedRow.approvedBy}
                    />
                  )}
                  {selectedRow.approvalNote && (
                    <DetailField
                      label={t(i18n.approvalNote, lang)}
                      value={selectedRow.approvalNote}
                    />
                  )}
                </div>
              </div>

              <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] pt-4">
                <p className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3">
                  {t(i18n.paymentStatus, lang)}
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-[#94a3b8] mb-1">
                      {t(i18n.paymentStatus, lang)}
                    </p>
                    <Badge
                      className={`${paymentStatusCls(selectedRow.paymentStatus)} text-xs font-medium px-2.5 py-1 rounded-lg border-0`}
                      data-testid="modal-badge-payment"
                    >
                      {paymentStatusLabel(selectedRow.paymentStatus)}
                    </Badge>
                  </div>
                  {selectedRow.paymentDate && (
                    <DetailField
                      label={t(i18n.paymentDate, lang)}
                      value={selectedRow.paymentDate}
                    />
                  )}
                  <DetailField
                    label={t(i18n.paymentAmount, lang)}
                    value={`$${selectedRow.paidAmount.toLocaleString()}`}
                  />
                  {selectedRow.paymentStatus === "partial" && (
                    <DetailField
                      label={t(i18n.balance, lang)}
                      value={`$${(selectedRow.value - selectedRow.paidAmount).toLocaleString()}`}
                    />
                  )}
                </div>
                {selectedRow.paymentStatus === "partial" && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1 ">
                      <span>
                        {(
                          (selectedRow.paidAmount / selectedRow.value) *
                          100
                        ).toFixed(0)}
                        %
                      </span>
                      <span>${selectedRow.value.toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-[#e2e8f0] dark:bg-[#334155] rounded-full h-2">
                      <div
                        className="h-full rounded-full bg-[#f59e0b] transition-all"
                        style={{
                          width: `${(selectedRow.paidAmount / selectedRow.value) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] pt-4">
                <div className="flex items-center justify-between bg-[#f8fafc] dark:bg-[#16192a] rounded-xl p-4">
                  <span className="text-sm font-medium text-[#64748b]">
                    {t(i18n.totalValue, lang)}
                  </span>
                  <span className="text-xl font-bold text-[#4f46e5]">
                    ${selectedRow.value.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailField({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div>
      <p className="text-[11px] text-[#94a3b8] mb-0.5">{label}</p>
      <p className="text-sm text-[#202020] dark:text-[#f1f5f9] font-medium">
        {value}
      </p>
      {sub && <p className="text-[10px] text-[#94a3b8]">{sub}</p>}
    </div>
  );
}
