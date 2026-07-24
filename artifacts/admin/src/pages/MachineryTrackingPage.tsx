import { useState, useRef } from "react";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CogIcon,
  CheckCircleIcon,
  WrenchIcon,
  AlertTriangleIcon,
  ShieldCheckIcon,
  FilterIcon,
  XIcon,
  ZoomInIcon,
  SearchIcon,
  ChevronDownIcon,
  DollarSignIcon,
  BanIcon,
  FileWarningIcon,
  InfoIcon,
  ArrowUpIcon,
  CalendarIcon,
  EyeIcon,
  ChevronLeftIcon,
  TruckIcon,
  ReceiptIcon,
  GavelIcon,
  ClipboardCheckIcon,
  BotIcon,
  GitBranchIcon,
  DownloadIcon,
  PlusIcon,
} from "lucide-react";
import excavatorImg from "@assets/stock_images/excavator.jpg";
import dumpTruckImg from "@assets/stock_images/dump_truck.jpg";
import crusherImg from "@assets/stock_images/crusher.jpg";
import drillImg from "@assets/stock_images/drill.jpg";
import loaderImg from "@assets/stock_images/loader.jpg";
import volvoTruckImg from "@assets/stock_images/volvo_truck.jpg";
import hitachiExcavatorImg from "@assets/stock_images/hitachi_excavator.jpg";
import komatsuLoaderImg from "@assets/stock_images/komatsu_loader.jpg";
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


const labels = {
  pageTitle: { lo: "ຄຸ້ມຄອງຍານພາຫະນະ", en: "Fleet Management" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ຄຸ້ມຄອງກົນຈັກໜັກ ແລະ ອຸປະກອນໜັກ ໃນໂຄງການຂຸດຄົ້ນທຸກແຫ່ງ",
    en: "Track and manage heavy machinery and equipment across all mining projects",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbProduction: {
    lo: "ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ",
    en: "Logistics & Transport",
  },
  breadcrumbMachinery: { lo: "ຄຸ້ມຄອງຍານພາຫະນະ", en: "Fleet Management" },
  totalMachinery: { lo: "ກົນຈັກໜັກທັງໝົດ", en: "Total Machinery" },
  operational: { lo: "ໃຊ້ງານໄດ້", en: "Operational" },
  underMaintenance: { lo: "ກຳລັງບຳລຸງ", en: "Maintenance" },
  outOfService: { lo: "ເສຍ", en: "Out of Service" },
  taxPaid: { lo: "ເສຍພາສີແລ້ວ", en: "Tax Paid" },
  taxUnpaid: { lo: "ບໍ່ໄດ້ເສຍພາສີ", en: "Tax Unpaid" },
  hasFines: { lo: "ມີຄ່າປັບໄໝ", en: "Has Fines" },
  totalFinesCollected: { lo: "ຄ່າປັບໄໝລວມ", en: "Total Fines" },
  machineryByType: { lo: "ກົນຈັກໜັກຕາມປະເພດ", en: "Machinery by Type" },
  maintenanceSchedule: { lo: "ຕາລາງບຳລຸງຮັກສາ", en: "Maintenance Schedule" },
  machineryList: { lo: "ລາຍການກົນຈັກໜັກ", en: "Machinery List" },
  equipmentId: { lo: "ລະຫັດ", en: "ID" },
  name: { lo: "ຊື່", en: "Name" },
  type: { lo: "ປະເພດ", en: "Type" },
  licensePlate: { lo: "ປ້າຍທະບຽນ", en: "License Plate" },
  site: { lo: "ສະຖານທີ", en: "Site" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  lastMaintenance: { lo: "ບຳລຸງຄັ້ງລ່າສຸດ", en: "Last Maintenance" },
  nextMaintenance: { lo: "ບຳລຸງຄັ້ງຕໍ່ໄປ", en: "Next Maintenance" },
  status: { lo: "ສະຖານະ", en: "Status" },
  taxStatus: { lo: "ສະຖານະພາສີ", en: "Tax Status" },
  fees: { lo: "ຄ່າທຳນຽມ", en: "Fees" },
  fines: { lo: "ຄ່າປັບໄໝ", en: "Fines" },
  actions: { lo: "ຈັດການ", en: "Actions" },
  units: { lo: "ໜ່ວຍ", en: "Units" },
  all: { lo: "ທັງໝົດ", en: "All" },
  active: { lo: "ໃຊ້ງານ", en: "Active" },
  inactive: { lo: "ບໍ່ໃຊ້ງານ", en: "Inactive" },
  vehicleCountByType: {
    lo: "ຈຳນວນຍານພາຫະນະຕາມປະເພດ",
    en: "Vehicle Count by Type",
  },
  statusFilter: { lo: "ກັ່ນຕອງສະຖານະ", en: "Status Filter" },
  taxFilter: { lo: "ກັ່ນຕອງພາສີ", en: "Tax Filter" },
  allTax: { lo: "ທັງໝົດ", en: "All" },
  paidOnly: { lo: "ເສຍພາສີແລ້ວ", en: "Paid Only" },
  unpaidOnly: { lo: "ບໍ່ໄດ້ເສຍພາສີ", en: "Unpaid Only" },
  finesOnly: { lo: "ມີຄ່າປັບໄໝ", en: "Has Fines" },
  searchPlaceholder: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  viewDetail: { lo: "ເບິ່ງລາຍລະອຽດ", en: "View Detail" },
  backToList: { lo: "ກັບຄືນ", en: "Back to List" },
  machineryDetail: { lo: "ລາຍລະອຽດກົນຈັກໜັກ", en: "Machinery Detail" },
  generalInfo: { lo: "ຂໍ້ມູນທົ່ວໄປ", en: "General Information" },
  taxAndFees: { lo: "ພາສີ ແລະ ຄ່າທຳນຽມ", en: "Tax & Fees" },
  finesPenalties: { lo: "ຄ່າປັບໄໝ / ບົດລົງໂທດ", en: "Fines & Penalties" },
  maintenanceHistory: { lo: "ປະຫວັດການບຳລຸງ", en: "Maintenance History" },
  registrationFee: { lo: "ຄ່າທະບຽນ", en: "Registration Fee" },
  annualInspection: { lo: "ຄ່າກວດກາປະຈຳປີ", en: "Annual Inspection Fee" },
  importDuty: { lo: "ພາສີນຳເຂົ້າ", en: "Import Duty" },
  roadTax: { lo: "ພາສີທາງ", en: "Road Tax" },
  environmentalFee: { lo: "ຄ່າທຳນຽມສິ່ງແວດລ້ອມ", en: "Environmental Fee" },
  totalFeePaid: { lo: "ຄ່າທຳນຽມລວມທີ່ຊຳລະ", en: "Total Fees Paid" },
  totalFeeOutstanding: { lo: "ຄ່າທຳນຽມຄ້າງຊຳລະ", en: "Outstanding Fees" },
  fineDate: { lo: "ວັນທີ", en: "Date" },
  fineReason: { lo: "ເຫດຜົນ", en: "Reason" },
  fineAmount: { lo: "ຈຳນວນເງິນ", en: "Amount" },
  fineStatus: { lo: "ສະຖານະ", en: "Status" },
  finePaid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  fineUnpaid: { lo: "ຍັງບໍ່ຊຳລະ", en: "Unpaid" },
  finePartial: { lo: "ຊຳລະບາງສ່ວນ", en: "Partial" },
  noFines: { lo: "ບໍ່ມີຄ່າປັບໄໝ", en: "No Fines" },
  completed: { lo: "ສຳເລັດ", en: "Completed" },
  overdue: { lo: "ເກີນກຳນົດ", en: "Overdue" },
  photo: { lo: "ຮູບພາບ", en: "Photo" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

type MachineStatus = "operational" | "maintenance" | "outofservice";
type TaxStatusType = "paid" | "unpaid" | "partial";
type FineStatusType = "paid" | "unpaid" | "partial";

interface FineRecord {
  date: string;
  reason: { lo: string; en: string };
  amount: string;
  status: FineStatusType;
}

interface FeeInfo {
  registrationFee: { amount: string; paid: boolean };
  annualInspection: { amount: string; paid: boolean };
  importDuty: { amount: string; paid: boolean };
  roadTax: { amount: string; paid: boolean };
  environmentalFee: { amount: string; paid: boolean };
  totalPaid: string;
  totalOutstanding: string;
}

interface MaintenanceRecord {
  date: string;
  description: { lo: string; en: string };
  status: "completed" | "overdue";
}

interface MachineryItem {
  id: number;
  equipmentId: string;
  name: string;
  type: string;
  licensePlate: string;
  site: string;
  company: string;
  lastMaintenance: string;
  nextMaintenance: string;
  status: MachineStatus;
  image: string;
  taxStatus: TaxStatusType;
  taxDetail: { lo: string; en: string };
  fees: FeeInfo;
  fines: FineRecord[];
  maintenanceHistory: MaintenanceRecord[];
}

const machineryList: MachineryItem[] = [
  {
    id: 1,
    equipmentId: "EXC-001",
    name: "CAT 390F Excavator",
    type: "Excavator",
    licensePlate: "LA-4521",
    site: "Phu Bia Mine",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    lastMaintenance: "2026-02-15",
    nextMaintenance: "2026-05-15",
    status: "operational",
    image: excavatorImg,
    taxStatus: "paid",
    taxDetail: {
      lo: "ເສຍພາສີຄົບ — ພາສີນຳເຂົ້າ, ທະບຽນ, ກວດກາປະຈຳປີ ຊຳລະຄົບ 2026",
      en: "Fully paid — Import duty, registration, annual inspection paid for 2026",
    },
    fees: {
      registrationFee: { amount: "$450", paid: true },
      annualInspection: { amount: "$320", paid: true },
      importDuty: { amount: "$12,500", paid: true },
      roadTax: { amount: "$180", paid: true },
      environmentalFee: { amount: "$250", paid: true },
      totalPaid: "$13,700",
      totalOutstanding: "$0",
    },
    fines: [],
    maintenanceHistory: [
      {
        date: "2026-02-15",
        description: {
          lo: "ປ່ຽນນ້ຳມັນ ແລະ ກວດກາລະບົບໄຮໂດລິກ",
          en: "Oil change & hydraulic system inspection",
        },
        status: "completed",
      },
      {
        date: "2025-11-10",
        description: {
          lo: "ປ່ຽນສາຍພານ ແລະ ກວດກາທົ່ວໄປ",
          en: "Belt replacement & general inspection",
        },
        status: "completed",
      },
    ],
  },
  {
    id: 2,
    equipmentId: "DT-015",
    name: "Komatsu HD785 Truck",
    type: "Dump Truck",
    licensePlate: "LA-7832",
    site: "Sepon Mine",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    lastMaintenance: "2026-01-20",
    nextMaintenance: "2026-04-20",
    status: "operational",
    image: dumpTruckImg,
    taxStatus: "paid",
    taxDetail: {
      lo: "ເສຍພາສີຄົບ — ທຸກລາຍການຊຳລະແລ້ວ, ໃບທະບຽນໝົດ 12/2026",
      en: "Fully paid — All items paid, license valid until 12/2026",
    },
    fees: {
      registrationFee: { amount: "$380", paid: true },
      annualInspection: { amount: "$280", paid: true },
      importDuty: { amount: "$18,200", paid: true },
      roadTax: { amount: "$220", paid: true },
      environmentalFee: { amount: "$200", paid: true },
      totalPaid: "$19,280",
      totalOutstanding: "$0",
    },
    fines: [
      {
        date: "2025-08-12",
        reason: {
          lo: "ນ້ຳໜັກເກີນ — ບັນທຸກເກີນກຳນົດ 15 ໂຕນ, ດ່ານຊັ່ງເຊໂປນ",
          en: "Overweight — exceeded limit by 15 tons, Sepon weigh station",
        },
        amount: "$1,200",
        status: "paid",
      },
    ],
    maintenanceHistory: [
      {
        date: "2026-01-20",
        description: {
          lo: "ປ່ຽນຢາງລົດ 4 ເສັ້ນ ແລະ ກວດກາເບຣກ",
          en: "4 tire replacement & brake inspection",
        },
        status: "completed",
      },
    ],
  },
  {
    id: 3,
    equipmentId: "CR-008",
    name: "Metso C160 Crusher",
    type: "Crusher",
    licensePlate: "LA-1190",
    site: "Ban Houayxai",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    lastMaintenance: "2026-03-01",
    nextMaintenance: "2026-03-15",
    status: "maintenance",
    image: crusherImg,
    taxStatus: "unpaid",
    taxDetail: {
      lo: "ບໍ່ໄດ້ເສຍພາສີ — ຄ້າງຊຳລະ ຄ່າກວດກາປະຈຳປີ ແລະ ພາສີທາງ ຕັ້ງແຕ່ 01/2026",
      en: "Unpaid — Annual inspection & road tax outstanding since 01/2026",
    },
    fees: {
      registrationFee: { amount: "$300", paid: true },
      annualInspection: { amount: "$280", paid: false },
      importDuty: { amount: "$8,500", paid: true },
      roadTax: { amount: "$180", paid: false },
      environmentalFee: { amount: "$200", paid: true },
      totalPaid: "$9,000",
      totalOutstanding: "$460",
    },
    fines: [
      {
        date: "2026-02-15",
        reason: {
          lo: "ບໍ່ເສຍພາສີ — ບໍ່ຊຳລະຄ່າກວດກາປະຈຳປີ, ເກີນ 45 ວັນ",
          en: "Tax evasion — Annual inspection fee unpaid, 45 days overdue",
        },
        amount: "$500",
        status: "unpaid",
      },
      {
        date: "2025-09-20",
        reason: {
          lo: "ລະເມີດສິ່ງແວດລ້ອມ — ການປ່ອຍຝຸ່ນເກີນມາດຕະຖານ",
          en: "Environmental violation — Dust emissions exceeded standards",
        },
        amount: "$800",
        status: "paid",
      },
    ],
    maintenanceHistory: [
      {
        date: "2026-03-01",
        description: {
          lo: "ແກ້ໄຂ jaw plate ແລະ ລະບົບຂັບເຄື່ອນ",
          en: "Jaw plate repair & drive system",
        },
        status: "completed",
      },
      {
        date: "2025-12-05",
        description: {
          lo: "ກວດກາທົ່ວໄປ — ພົບບັນຫາ bearing",
          en: "General inspection — bearing issues found",
        },
        status: "completed",
      },
    ],
  },
  {
    id: 4,
    equipmentId: "DR-022",
    name: "Atlas Copco D65",
    type: "Drill",
    licensePlate: "LA-3344",
    site: "Phu Kham",
    company: "ບໍລິສັດ ສີສະຫວ່າງ ແຮ່ທາດ",
    lastMaintenance: "2025-12-10",
    nextMaintenance: "2026-03-10",
    status: "outofservice",
    image: drillImg,
    taxStatus: "unpaid",
    taxDetail: {
      lo: "ບໍ່ໄດ້ເສຍພາສີ — ຄ້າງ 3 ລາຍການ: ທະບຽນ, ກວດກາ, ສິ່ງແວດລ້ອມ ຕັ້ງແຕ່ 10/2025",
      en: "Unpaid — 3 items overdue: Registration, inspection, environmental since 10/2025",
    },
    fees: {
      registrationFee: { amount: "$350", paid: false },
      annualInspection: { amount: "$280", paid: false },
      importDuty: { amount: "$6,800", paid: true },
      roadTax: { amount: "$150", paid: true },
      environmentalFee: { amount: "$200", paid: false },
      totalPaid: "$6,950",
      totalOutstanding: "$830",
    },
    fines: [
      {
        date: "2026-01-10",
        reason: {
          lo: "ບໍ່ເສຍພາສີ — ຄ້າງ 3 ເດືອນ, ຄ່າທຳນຽມທະບຽນ ແລະ ກວດກາ",
          en: "Tax evasion — 3 months overdue, registration & inspection fees",
        },
        amount: "$750",
        status: "unpaid",
      },
      {
        date: "2025-11-05",
        reason: {
          lo: "ນຳໃຊ້ໂດຍບໍ່ມີໃບອະນຸຍາດ — ດຳເນີນງານຂຸດຄົ້ນໂດຍບໍ່ມີໃບຢັ້ງຢືນ",
          en: "Operating without permit — Mining operations without valid certification",
        },
        amount: "$2,000",
        status: "partial",
      },
      {
        date: "2025-07-20",
        reason: {
          lo: "ເສຍງດັງເກີນມາດຕະຖານ — ວັດສຽງເກີນ 85 dB ໃນເຂດຊຸມຊົນ",
          en: "Noise violation — Sound levels exceeded 85 dB in residential area",
        },
        amount: "$400",
        status: "paid",
      },
    ],
    maintenanceHistory: [
      {
        date: "2025-12-10",
        description: {
          lo: "ປ່ຽນຫົວເຈາະ — ຫົວເຈາະ HSS ເສື່ອມ",
          en: "Drill bit replacement — HSS bit worn",
        },
        status: "completed",
      },
      {
        date: "2026-03-10",
        description: {
          lo: "ບຳລຸງຮັກສາ compressor — ກຳນົດເກີນແລ້ວ",
          en: "Compressor maintenance — overdue",
        },
        status: "overdue",
      },
    ],
  },
  {
    id: 5,
    equipmentId: "LD-011",
    name: "CAT 992K Loader",
    type: "Loader",
    licensePlate: "LA-5567",
    site: "Phu Bia Mine",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    lastMaintenance: "2026-02-28",
    nextMaintenance: "2026-05-28",
    status: "operational",
    image: loaderImg,
    taxStatus: "paid",
    taxDetail: {
      lo: "ເສຍພາສີຄົບ — ຊຳລະຄົບທຸກລາຍການ, ໃບທະບຽນ valid",
      en: "Fully paid — All items paid, registration valid",
    },
    fees: {
      registrationFee: { amount: "$420", paid: true },
      annualInspection: { amount: "$300", paid: true },
      importDuty: { amount: "$15,000", paid: true },
      roadTax: { amount: "$200", paid: true },
      environmentalFee: { amount: "$250", paid: true },
      totalPaid: "$16,170",
      totalOutstanding: "$0",
    },
    fines: [],
    maintenanceHistory: [
      {
        date: "2026-02-28",
        description: {
          lo: "ປ່ຽນນ້ຳມັນໄຮໂດລິກ ແລະ ກວດກາ bucket",
          en: "Hydraulic oil change & bucket inspection",
        },
        status: "completed",
      },
    ],
  },
  {
    id: 6,
    equipmentId: "DT-018",
    name: "Volvo A40G Truck",
    type: "Dump Truck",
    licensePlate: "LA-9012",
    site: "Sepon Mine",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    lastMaintenance: "2026-01-05",
    nextMaintenance: "2026-04-05",
    status: "operational",
    image: volvoTruckImg,
    taxStatus: "partial",
    taxDetail: {
      lo: "ເສຍພາສີບາງສ່ວນ — ຄ້າງ ພາສີທາງ ແລະ ຄ່າທຳນຽມສິ່ງແວດລ້ອມ",
      en: "Partially paid — Road tax & environmental fee outstanding",
    },
    fees: {
      registrationFee: { amount: "$380", paid: true },
      annualInspection: { amount: "$280", paid: true },
      importDuty: { amount: "$16,500", paid: true },
      roadTax: { amount: "$220", paid: false },
      environmentalFee: { amount: "$200", paid: false },
      totalPaid: "$17,160",
      totalOutstanding: "$420",
    },
    fines: [
      {
        date: "2026-02-01",
        reason: {
          lo: "ຄ້າງຊຳລະ — ພາສີທາງ ເກີນ 30 ວັນ, ຕ້ອງເສຍພາຍໃນ 15 ວັນ",
          en: "Late payment — Road tax 30 days overdue, must pay within 15 days",
        },
        amount: "$300",
        status: "unpaid",
      },
    ],
    maintenanceHistory: [
      {
        date: "2026-01-05",
        description: {
          lo: "ປ່ຽນນ້ຳມັນເຄື່ອງ, ກວດກາ transmission",
          en: "Engine oil change, transmission check",
        },
        status: "completed",
      },
    ],
  },
  {
    id: 7,
    equipmentId: "EXC-005",
    name: "Hitachi ZX890 Excavator",
    type: "Excavator",
    licensePlate: "LA-2278",
    site: "Phu Kham",
    company: "ບໍລິສັດ ສີສະຫວ່າງ ແຮ່ທາດ",
    lastMaintenance: "2025-11-20",
    nextMaintenance: "2026-02-20",
    status: "outofservice",
    image: hitachiExcavatorImg,
    taxStatus: "unpaid",
    taxDetail: {
      lo: "ບໍ່ໄດ້ເສຍພາສີ — ຄ້າງທຸກລາຍການ ຕັ້ງແຕ່ 08/2025, ຖືກໂຈະການນຳໃຊ້",
      en: "Unpaid — All items overdue since 08/2025, usage suspended",
    },
    fees: {
      registrationFee: { amount: "$450", paid: false },
      annualInspection: { amount: "$320", paid: false },
      importDuty: { amount: "$22,000", paid: true },
      roadTax: { amount: "$200", paid: false },
      environmentalFee: { amount: "$250", paid: false },
      totalPaid: "$22,000",
      totalOutstanding: "$1,220",
    },
    fines: [
      {
        date: "2026-01-15",
        reason: {
          lo: "ບໍ່ເສຍພາສີ — ຄ້າງ 5 ເດືອນ, ທຸກລາຍການ",
          en: "Tax evasion — 5 months overdue, all items",
        },
        amount: "$1,500",
        status: "unpaid",
      },
      {
        date: "2025-10-10",
        reason: {
          lo: "ໃຊ້ງານໂດຍບໍ່ມີໃບອະນຸຍາດ — ຂຸດຄົ້ນໃນເຂດຫ້າມ",
          en: "Unauthorized use — Mining in restricted area",
        },
        amount: "$3,000",
        status: "unpaid",
      },
    ],
    maintenanceHistory: [
      {
        date: "2025-11-20",
        description: {
          lo: "ກວດກາ boom cylinder — ຮົ່ວນ້ຳມັນ",
          en: "Boom cylinder inspection — oil leak",
        },
        status: "completed",
      },
      {
        date: "2026-02-20",
        description: {
          lo: "ບຳລຸງຮັກສາລະບົບໄຮໂດລິກ — ເກີນກຳນົດ",
          en: "Hydraulic system maintenance — overdue",
        },
        status: "overdue",
      },
    ],
  },
  {
    id: 8,
    equipmentId: "LD-014",
    name: "Komatsu WA800 Loader",
    type: "Loader",
    licensePlate: "LA-6643",
    site: "Ban Houayxai",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    lastMaintenance: "2026-02-10",
    nextMaintenance: "2026-05-10",
    status: "operational",
    image: komatsuLoaderImg,
    taxStatus: "paid",
    taxDetail: {
      lo: "ເສຍພາສີຄົບ — ຊຳລະຄົບທຸກລາຍການ",
      en: "Fully paid — All items settled",
    },
    fees: {
      registrationFee: { amount: "$400", paid: true },
      annualInspection: { amount: "$300", paid: true },
      importDuty: { amount: "$14,800", paid: true },
      roadTax: { amount: "$190", paid: true },
      environmentalFee: { amount: "$230", paid: true },
      totalPaid: "$15,920",
      totalOutstanding: "$0",
    },
    fines: [
      {
        date: "2025-06-15",
        reason: {
          lo: "ນ້ຳໜັກເກີນ — ບັນທຸກ 5 ໂຕນ ເກີນກຳນົດ, ດ່ານຊັ່ງ",
          en: "Overweight — 5 tons over limit at weigh station",
        },
        amount: "$600",
        status: "paid",
      },
    ],
    maintenanceHistory: [
      {
        date: "2026-02-10",
        description: {
          lo: "ກວດກາທົ່ວໄປ — ທຸກລະບົບປົກກະຕິ",
          en: "General inspection — all systems normal",
        },
        status: "completed",
      },
    ],
  },
];

const machineryTypeData = [
  { name: "Excavators", lo: "ລົດຂຸດ", value: 45, color: "#4f46e5" },
  { name: "Dump Trucks", lo: "ລົດຂົນ", value: 62, color: "#7c3aed" },
  { name: "Crushers", lo: "ເຄື່ອງບົດ", value: 18, color: "#06b6d4" },
  { name: "Drills", lo: "ເຄື່ອງເຈາະ", value: 28, color: "#f59e0b" },
  { name: "Loaders", lo: "ລົດຕັກ", value: 35, color: "#10b981" },
];

const maintenanceData = [
  { month: "ມ.ກ.", scheduled: 12, completed: 11, overdue: 1 },
  { month: "ກ.ພ.", scheduled: 15, completed: 14, overdue: 2 },
  { month: "ມີ.ນ.", scheduled: 10, completed: 10, overdue: 0 },
  { month: "ເມ.ສ.", scheduled: 18, completed: 16, overdue: 3 },
  { month: "ພ.ພ.", scheduled: 14, completed: 12, overdue: 2 },
  { month: "ມິ.ຖ.", scheduled: 16, completed: 15, overdue: 1 },
];

export function MachineryTrackingPage() {
  const { language } = useLanguage();
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [taxFilter, setTaxFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [viewingImage, setViewingImage] = useState<{
    src: string;
    name: string;
  } | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<MachineryItem | null>(
    null,
  );
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);

  const filteredMachinery = machineryList.filter((item) => {
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && item.status === "operational") ||
      (statusFilter === "inactive" && item.status !== "operational");
    const matchTax =
      taxFilter === "all" ||
      (taxFilter === "paid" && item.taxStatus === "paid") ||
      (taxFilter === "unpaid" &&
        (item.taxStatus === "unpaid" || item.taxStatus === "partial")) ||
      (taxFilter === "fines" && item.fines.length > 0);
    const matchSearch =
      searchQuery === "" ||
      normalizeSearchText(item.name).includes(normalizeSearchText(searchQuery)) ||
      normalizeSearchText(item.equipmentId).includes(normalizeSearchText(searchQuery)) ||
      item.company.includes(searchQuery) ||
      normalizeSearchText(item.licensePlate).includes(normalizeSearchText(searchQuery));
    return matchStatus && matchTax && matchSearch;
  });

  const taxPaidCount = machineryList.filter(
    (m) => m.taxStatus === "paid",
  ).length;
  const taxUnpaidCount = machineryList.filter(
    (m) => m.taxStatus === "unpaid" || m.taxStatus === "partial",
  ).length;
  const hasFinesCount = machineryList.filter((m) =>
    m.fines.some((f) => f.status !== "paid"),
  ).length;
  const totalFinesAmount = machineryList.reduce(
    (sum, m) =>
      sum +
      m.fines.reduce(
        (s, f) => s + parseFloat(f.amount.replace(/[$,]/g, "")),
        0,
      ),
    0,
  );

  const statCards = [
    {
      id: "total",
      label: t(labels.totalMachinery, language),
      value: String(machineryList.length),
      sub: t(labels.units, language),
      icon: CogIcon,
      color: "bg-[#eef2ff] dark:bg-[#312e81]/30",
      iconColor: "text-[#4f46e5]",
    },
    {
      id: "operational",
      label: t(labels.operational, language),
      value: String(
        machineryList.filter((m) => m.status === "operational").length,
      ),
      sub: `${((machineryList.filter((m) => m.status === "operational").length / machineryList.length) * 100).toFixed(0)}%`,
      icon: CheckCircleIcon,
      color: "bg-[#f0fdf4] dark:bg-[#064e3b]/30",
      iconColor: "text-[#16a34a]",
    },
    {
      id: "tax-paid",
      label: t(labels.taxPaid, language),
      value: String(taxPaidCount),
      sub: `${((taxPaidCount / machineryList.length) * 100).toFixed(0)}%`,
      icon: ShieldCheckIcon,
      color: "bg-[#f0f9ff] dark:bg-[#0c4a6e]/30",
      iconColor: "text-[#0284c7]",
    },
    {
      id: "tax-unpaid",
      label: t(labels.taxUnpaid, language),
      value: String(taxUnpaidCount),
      sub: `${((taxUnpaidCount / machineryList.length) * 100).toFixed(0)}%`,
      icon: BanIcon,
      color: "bg-[#fef2f2] dark:bg-[#7f1d1d]/30",
      iconColor: "text-[#dc2626]",
    },
    {
      id: "has-fines",
      label: t(labels.hasFines, language),
      value: String(hasFinesCount),
      sub: `${hasFinesCount} ${language === "lo" ? "ໜ່ວຍ" : "units"}`,
      icon: FileWarningIcon,
      color: "bg-[#fff7ed] dark:bg-[#78350f]/30",
      iconColor: "text-[#d97706]",
    },
    {
      id: "total-fines",
      label: t(labels.totalFinesCollected, language),
      value: `$${totalFinesAmount.toLocaleString()}`,
      sub: `${machineryList.reduce((sum, m) => sum + m.fines.length, 0)} ${language === "lo" ? "ລາຍການ" : "records"}`,
      icon: GavelIcon,
      color: "bg-[#faf5ff] dark:bg-[#581c87]/30",
      iconColor: "text-[#7c3aed]",
    },
  ];

  if (selectedMachine) {
    return (
      <div
        className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
        data-testid="machinery-detail-page"
      >
        <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
          <nav
            className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
            data-testid="breadcrumb-detail"
          >
            <span>{t(labels.breadcrumbHome, language)}</span>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <button
              onClick={() => setSelectedMachine(null)}
              className="text-[#4f46e5]"
            >
              {t(labels.pageTitle, language)}
            </button>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span className="text-[#4f46e5] font-medium">
              {selectedMachine.equipmentId}
            </span>
          </nav>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedMachine(null)}
              data-testid="button-back"
            >
              <ChevronLeftIcon className="w-4 h-4 mr-1" />
              {t(labels.backToList, language)}
            </Button>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9]"
              data-testid="text-detail-title"
            >
              {t(labels.machineryDetail, language)} — {selectedMachine.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-col gap-4 p-3 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card
              className="p-4 lg:col-span-1 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid="card-detail-photo"
            >
              <div className="rounded-xl overflow-hidden border border-[#e2e8f0] dark:border-[#334155] mb-4">
                <img
                  src={selectedMachine.image}
                  alt={selectedMachine.name}
                  className="w-full h-48 object-cover"
                  data-testid="img-detail-machine"
                />
              </div>
              <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-3">
                {t(labels.generalInfo, language)}
              </h3>
              <div className="space-y-2.5">
                {[
                  {
                    label: t(labels.equipmentId, language),
                    value: selectedMachine.equipmentId,
                  },
                  {
                    label: t(labels.name, language),
                    value: selectedMachine.name,
                  },
                  {
                    label: t(labels.type, language),
                    value: selectedMachine.type,
                  },
                  {
                    label: t(labels.licensePlate, language),
                    value: selectedMachine.licensePlate,
                  },
                  {
                    label: t(labels.site, language),
                    value: selectedMachine.site,
                  },
                  {
                    label: t(labels.company, language),
                    value: selectedMachine.company,
                  },
                  {
                    label: t(labels.lastMaintenance, language),
                    value: selectedMachine.lastMaintenance,
                  },
                  {
                    label: t(labels.nextMaintenance, language),
                    value: selectedMachine.nextMaintenance,
                  },
                ].map((row, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {row.label}
                    </span>
                    <span className="text-xs font-medium text-[#1e293b] dark:text-[#f1f5f9] text-right">
                      {row.value}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(labels.status, language)}
                  </span>
                  <Badge
                    variant={
                      selectedMachine.status === "operational"
                        ? "default"
                        : selectedMachine.status === "maintenance"
                          ? "secondary"
                          : "destructive"
                    }
                  >
                    {selectedMachine.status === "operational"
                      ? t(labels.operational, language)
                      : selectedMachine.status === "maintenance"
                        ? t(labels.underMaintenance, language)
                        : t(labels.outOfService, language)}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(labels.taxStatus, language)}
                  </span>
                  {getTaxBadge(selectedMachine.taxStatus, language)}
                </div>
              </div>
            </Card>

            <div className="lg:col-span-2 flex flex-col gap-4">
              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid="card-detail-tax"
              >
                <div className="flex items-center gap-2 mb-3">
                  <ReceiptIcon className="w-5 h-5 text-[#4f46e5]" />
                  <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
                    {t(labels.taxAndFees, language)}
                  </h3>
                </div>
                <div className="flex items-start gap-2 mb-4 p-3 rounded-xl bg-[#f8faff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155]">
                  <InfoIcon className="w-4 h-4 text-[#94a3b8] shrink-0 mt-0.5" />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {t(selectedMachine.taxDetail, language)}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                        <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                          {t(labels.fees, language)}
                        </th>
                        <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                          {t(labels.fineAmount, language)}
                        </th>
                        <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                          {t(labels.status, language)}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        {
                          label: t(labels.registrationFee, language),
                          ...selectedMachine.fees.registrationFee,
                        },
                        {
                          label: t(labels.annualInspection, language),
                          ...selectedMachine.fees.annualInspection,
                        },
                        {
                          label: t(labels.importDuty, language),
                          ...selectedMachine.fees.importDuty,
                        },
                        {
                          label: t(labels.roadTax, language),
                          ...selectedMachine.fees.roadTax,
                        },
                        {
                          label: t(labels.environmentalFee, language),
                          ...selectedMachine.fees.environmentalFee,
                        },
                      ].map((fee, i) => (
                        <tr
                          key={i}
                          className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                        >
                          <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#f1f5f9] text-xs">
                            {fee.label}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-[#1e293b] dark:text-[#f1f5f9] text-xs">
                            {formatNumber(fee.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {fee.paid ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#f0fdf4] text-[#16a34a] border border-[#bbf7d0]">
                                <CheckCircleIcon className="w-3 h-3" />
                                {t(labels.finePaid, language)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]">
                                <BanIcon className="w-3 h-3" />
                                {t(labels.fineUnpaid, language)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[#e2e8f0] dark:border-[#334155]">
                        <td className="py-2.5 px-3 text-xs font-semibold text-[#16a34a]">
                          {t(labels.totalFeePaid, language)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#16a34a] text-xs">
                          {selectedMachine.fees.totalPaid}
                        </td>
                        <td></td>
                      </tr>
                      {selectedMachine.fees.totalOutstanding !== "$0" && (
                        <tr>
                          <td className="py-2.5 px-3 text-xs font-semibold text-[#dc2626]">
                            {t(labels.totalFeeOutstanding, language)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#dc2626] text-xs">
                            {selectedMachine.fees.totalOutstanding}
                          </td>
                          <td></td>
                        </tr>
                      )}
                    </tfoot>
                  </table>
                </div>
              </Card>

              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid="card-detail-fines"
              >
                <div className="flex items-center gap-2 mb-3">
                  <GavelIcon className="w-5 h-5 text-[#d97706]" />
                  <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
                    {t(labels.finesPenalties, language)}
                  </h3>
                  {selectedMachine.fines.length > 0 && (
                    <Badge variant="destructive" className="ml-auto">
                      {selectedMachine.fines.length}
                    </Badge>
                  )}
                </div>
                {selectedMachine.fines.length === 0 ? (
                  <div className="text-center py-6 text-[#94a3b8] text-sm">
                    <CheckCircleIcon className="w-8 h-8 mx-auto mb-2 text-[#16a34a]" />
                    {t(labels.noFines, language)}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                          <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                            {t(labels.fineDate, language)}
                          </th>
                          <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                            {t(labels.fineReason, language)}
                          </th>
                          <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                            {t(labels.fineAmount, language)}
                          </th>
                          <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                            {t(labels.fineStatus, language)}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedMachine.fines
                          .slice((pg1 - 1) * 10, pg1 * 10)
                          .map((fine, i) => (
                            <tr
                              key={i}
                              className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                              data-testid={`row-fine-${i}`}
                            >
                              <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8] text-xs font-mono">
                                {fine.date}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-start gap-1.5">
                                  <FileWarningIcon className="w-3.5 h-3.5 text-[#d97706] shrink-0 mt-0.5" />
                                  <span className="text-xs text-[#1e293b] dark:text-[#f1f5f9] leading-tight max-w-[300px]">
                                    {t(fine.reason, language)}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#dc2626] text-xs">
                                {formatNumber(fine.amount)}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                {getFineBadge(fine.status, language)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid="card-detail-maintenance"
              >
                <div className="flex items-center gap-2 mb-3">
                  <WrenchIcon className="w-5 h-5 text-[#4f46e5]" />
                  <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
                    {t(labels.maintenanceHistory, language)}
                  </h3>
                </div>
                <div className="space-y-2">
                  {selectedMachine.maintenanceHistory.map((maint, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 p-3 rounded-xl bg-[#f8faff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155]"
                      data-testid={`maintenance-record-${i}`}
                    >
                      <CalendarIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                      <span className="text-xs text-[#64748b] dark:text-[#94a3b8] font-mono shrink-0">
                        {maint.date}
                      </span>
                      <span className="text-xs text-[#1e293b] dark:text-[#f1f5f9] flex-1">
                        {t(maint.description, language)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${maint.status === "completed" ? "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]" : "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]"}`}
                      >
                        {maint.status === "completed"
                          ? t(labels.completed, language)
                          : t(labels.overdue, language)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="machinery-tracking-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-machinery"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(labels.breadcrumbProduction, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbMachinery, language)}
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
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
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
            <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors">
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
                className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors"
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
            {/* + CTA */}
            <button
              data-testid="button-add-machinery"
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>{language === "lo" ? "ລົງທະບຽນໃໝ່" : "+ Add New"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {statCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-stat-${card.id}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                    {card.label}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-[#f1f5f9] mt-1">
                    {card.value}
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-xs text-[#94a3b8]">{card.sub}</span>
                  </div>
                </div>
                <div className={`p-2 rounded-md ${card.color} shrink-0`}>
                  <card.icon className={`w-4 h-4 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-machinery-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.machineryByType, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={machineryTypeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  dataKey="value"
                  nameKey={language === "lo" ? "lo" : "name"}
                  label
                >
                  {machineryTypeData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-maintenance-schedule"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.maintenanceSchedule, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={maintenanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="completed"
                  fill="#16a34a"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.completed, language)}
                />
                <Bar
                  dataKey="overdue"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.overdue, language)}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div
          className="bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5 "
          data-testid="filter-card"
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                {t(labels.searchPlaceholder, language)}
              </label>
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(labels.searchPlaceholder, language)}
                  className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  data-testid="input-search"
                />
              </div>
            </div>
            <div className="w-full sm:w-[180px]">
              <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                {t(labels.statusFilter, language)}
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                data-testid="select-status-filter"
              >
                <option value="all">{t(labels.all, language)}</option>
                <option value="active">{t(labels.active, language)}</option>
                <option value="inactive">{t(labels.inactive, language)}</option>
              </select>
            </div>
            <div className="w-full sm:w-[200px]">
              <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                {t(labels.taxFilter, language)}
              </label>
              <select
                value={taxFilter}
                onChange={(e) => setTaxFilter(e.target.value)}
                className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                data-testid="select-tax-filter"
              >
                <option value="all">{t(labels.allTax, language)}</option>
                <option value="paid">{t(labels.paidOnly, language)}</option>
                <option value="unpaid">{t(labels.unpaidOnly, language)}</option>
                <option value="fines">{t(labels.finesOnly, language)}</option>
              </select>
            </div>
            {(searchQuery || statusFilter !== "all" || taxFilter !== "all") && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setTaxFilter("all");
                }}
                className="border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] rounded-xl px-4 py-2.5 h-[42px]"
                data-testid="button-clear-filter"
              >
                <XIcon className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-machinery"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
              {t(labels.machineryList, language)}
            </h3>
            <button
              onClick={() => {
                const headers = [t(labels.equipmentId, language), t(labels.name, language)];
                const csv = headers.join(",") + "\n";
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "machinery_tracking.csv";
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
              data-testid="button-download-csv"
            >
              <DownloadIcon className="size-4" />
              <span>ດາວໂຫຼດ</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.photo, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.equipmentId, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.name, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.company, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.site, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.status, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.taxStatus, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.fees, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.fines, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.actions, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredMachinery
                  .slice((pg2 - 1) * 10, pg2 * 10)
                  .map((row) => {
                    const unpaidFines = row.fines.filter(
                      (f) => f.status !== "paid",
                    );
                    const totalFineAmt = row.fines.reduce(
                      (s, f) => s + parseFloat(f.amount.replace(/[$,]/g, "")),
                      0,
                    );
                    return (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] align-top"
                        data-testid={`row-machinery-${row.id}`}
                      >
                        <td className="py-2.5 px-3">
                          <div
                            className="relative w-14 h-10 rounded-lg overflow-hidden border border-[#e2e8f0] dark:border-[#334155] cursor-pointer group"
                            onClick={() =>
                              setViewingImage({
                                src: row.image,
                                name: row.name,
                              })
                            }
                            data-testid={`img-machinery-${row.id}`}
                          >
                            <img
                              src={row.image}
                              alt={row.name}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center">
                              <ZoomInIcon className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-[#4f46e5] font-mono text-xs font-medium">
                            {row.equipmentId}
                          </span>
                          <div className="text-[10px] text-[#94a3b8] mt-0.5">
                            {row.licensePlate}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-[#1e293b] dark:text-[#f1f5f9] text-xs font-medium">
                            {row.name}
                          </span>
                          <div className="text-[10px] text-[#94a3b8] mt-0.5">
                            {row.type}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <CompanyAvatar name={row.company} size={22} />
                            <span className="text-[#1e293b] dark:text-[#f1f5f9] text-[11px]">
                              {row.company}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#64748b] dark:text-[#94a3b8] text-xs">
                          {row.site}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Badge
                            variant={
                              row.status === "operational"
                                ? "default"
                                : row.status === "maintenance"
                                  ? "secondary"
                                  : "destructive"
                            }
                          >
                            {row.status === "operational"
                              ? t(labels.operational, language)
                              : row.status === "maintenance"
                                ? t(labels.underMaintenance, language)
                                : t(labels.outOfService, language)}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            {getTaxBadge(row.taxStatus, language)}
                            <div className="flex items-start gap-1 mt-0.5">
                              <InfoIcon className="w-3 h-3 text-[#94a3b8] shrink-0 mt-0.5" />
                              <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-tight max-w-[160px] text-left">
                                {t(row.taxDetail, language)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="text-xs font-medium text-[#16a34a]">
                            {formatNumber(row.fees.totalPaid)}
                          </div>
                          {row.fees.totalOutstanding !== "$0" && (
                            <div className="text-[10px] font-medium text-[#dc2626] mt-0.5">
                              {language === "lo" ? "ຄ້າງ" : "Due"}:{" "}
                              {formatNumber(row.fees.totalOutstanding)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {row.fines.length === 0 ? (
                            <span className="text-[10px] text-[#94a3b8]">
                              —
                            </span>
                          ) : (
                            <div className="flex flex-col items-center gap-1">
                              <Badge
                                variant={
                                  unpaidFines.length > 0
                                    ? "destructive"
                                    : "secondary"
                                }
                              >
                                {row.fines.length}{" "}
                                {language === "lo" ? "ລາຍການ" : "records"}
                              </Badge>
                              <span className="text-[10px] font-medium text-[#dc2626]">
                                ${totalFineAmt.toLocaleString()}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedMachine(row)}
                            className="text-[11px] px-2 py-1 h-7"
                            data-testid={`button-view-detail-${row.id}`}
                          >
                            <EyeIcon className="w-3 h-3 mr-1" />
                            {t(labels.viewDetail, language)}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {viewingImage && (
        <div
          className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setViewingImage(null)}
          data-testid="modal-machinery-image"
        >
          <div
            className="relative bg-white dark:bg-[#1e2033] rounded-2xl max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#334155]">
              <h3 className="font-semibold text-[#1e293b] dark:text-[#e2e8f0] text-sm">
                {viewingImage.name}
              </h3>
              <button
                onClick={() => setViewingImage(null)}
                className="rounded-full p-1.5 hover:bg-[#f1f5f9] dark:hover:bg-[#334155] transition-colors"
                data-testid="button-close-image-modal"
              >
                <XIcon className="w-5 h-5 text-[#64748b]" />
              </button>
            </div>
            <div className="p-4">
              <img
                src={viewingImage.src}
                alt={viewingImage.name}
                className="w-full h-auto max-h-[70vh] object-contain rounded-lg"
                data-testid="img-machinery-fullview"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getTaxBadge(status: TaxStatusType, lang: "lo" | "en") {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#f0fdf4] text-[#16a34a] border border-[#bbf7d0]">
        <CheckCircleIcon className="w-3 h-3" />
        {lang === "lo" ? "ເສຍພາສີແລ້ວ" : "Tax Paid"}
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#fff7ed] text-[#d97706] border border-[#fed7aa]">
        <AlertTriangleIcon className="w-3 h-3" />
        {lang === "lo" ? "ບາງສ່ວນ" : "Partial"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]">
      <BanIcon className="w-3 h-3" />
      {lang === "lo" ? "ບໍ່ໄດ້ເສຍພາສີ" : "Tax Unpaid"}
    </span>
  );
}

function getFineBadge(status: FineStatusType, lang: "lo" | "en") {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#f0fdf4] text-[#16a34a] border border-[#bbf7d0]">
        <CheckCircleIcon className="w-3 h-3" />
        {lang === "lo" ? "ຊຳລະແລ້ວ" : "Paid"}
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#fff7ed] text-[#d97706] border border-[#fed7aa]">
        <AlertTriangleIcon className="w-3 h-3" />
        {lang === "lo" ? "ບາງສ່ວນ" : "Partial"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]">
      <BanIcon className="w-3 h-3" />
      {lang === "lo" ? "ຍັງບໍ່ຊຳລະ" : "Unpaid"}
    </span>
  );
}
