import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileSignatureIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
  PlusIcon,
  SearchIcon,
  PickaxeIcon,
  TruckIcon,
  XCircleIcon,
  XIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  InfoIcon,
  BuildingIcon,
  GlobeIcon,
  ArrowUpIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  BotIcon,
  GitBranchIcon,
  DownloadIcon,
} from "lucide-react";

const CM_PAGE_SIZE = 10;
function buildCMPages(total: number, current: number): (number | string)[] {
  const p: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) p.push(i);
  } else {
    p.push(1);
    if (current > 3) p.push("...");
    for (
      let i = Math.max(2, current - 1);
      i <= Math.min(total - 1, current + 1);
      i++
    )
      p.push(i);
    if (current < total - 2) p.push("...");
    p.push(total);
  }
  return p;
}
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
import { CompanyPicker } from "@/components/CompanyPicker";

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
  ດີບຸກ: tinImg,
  ແຮ່ສັງກະສີ: zincImg,
  Zinc: zincImg,
  ສັງກະສີ: zincImg,
  ບ໋ອກໄຊ: bauxiteImg,
  Bauxite: bauxiteImg,
  ຫີນກາວ: ironImg,
  Gypsum: ironImg,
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
  pageTitle: { lo: "ການຈັດການສັນຍາ", en: "Contract Management" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ຄຸ້ມຄອງສັນຍາທັງໝົດລະຫວ່າງລັດ ແລະ ບໍລິສັດຂຸດຄົ້ນ",
    en: "Manage and track all contracts between the state and mining companies",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbCompany: { lo: "ການຈັດການບໍລິສັດ", en: "Company Management" },
  breadcrumbContract: { lo: "ການຈັດການສັນຍາ", en: "Contract Management" },
  totalContracts: { lo: "ສັນຍາທັງໝົດ", en: "Total Contracts" },
  activeContracts: { lo: "ສັນຍາທີ່ມີຜົນ", en: "Active Contracts" },
  expiringContracts: { lo: "ໃກ້ໝົດອາຍຸ", en: "Expiring Soon" },
  expiredContracts: { lo: "ໝົດອາຍຸ", en: "Expired" },
  companiesMining: { lo: "ບໍລິສັດທີ່ຂຸດຄົ້ນ", en: "Companies Mining" },
  companiesExporting: { lo: "ບໍລິສັດທີ່ສົ່ງອອກ", en: "Companies Exporting" },
  contractByType: { lo: "ສັນຍາຕາມປະເພດ", en: "Contracts by Type" },
  contractTimeline: { lo: "ໄລຍະເວລາສັນຍາ", en: "Contract Timeline" },
  contractList: { lo: "ລາຍການສັນຍາ", en: "Contract List" },
  contractNo: { lo: "ເລກທີສັນຍາ", en: "Contract No." },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  province: { lo: "ແຂວງ", en: "Province" },
  type: { lo: "ປະເພດ", en: "Type" },
  startDate: { lo: "ວັນເລີ່ມ", en: "Start Date" },
  endDate: { lo: "ວັນສິ້ນສຸດ", en: "End Date" },
  contractAge: { lo: "ອາຍຸສັນຍາ", en: "Age" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  status: { lo: "ສະຖານະ", en: "Status" },
  miningStatus: { lo: "ສະຖານະການຂຸດຄົ້ນ", en: "Mining Status" },
  exportStatus: { lo: "ສະຖານະການສົ່ງອອກ/ຂາຍ", en: "Export / Sales Status" },
  addContract: { lo: "ເພີ່ມສັນຍາ", en: "Add Contract" },
  active: { lo: "ມີຜົນ", en: "Active" },
  expiring: { lo: "ໃກ້ໝົດ", en: "Expiring" },
  expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
  terminated: { lo: "ຖືກຍົກເລີກ", en: "Terminated" },
  suspended: { lo: "ຖືກໂຈະ", en: "Suspended" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  searchBtn: { lo: "ຄົ້ນຫາ", en: "Search" },
  clear: { lo: "ລ້າງ", en: "Clear" },
  filterAll: { lo: "ທັງໝົດ", en: "All" },
  filterByStatus: { lo: "ກັ່ນຕອງຕາມສະຖານະ", en: "Filter by Status" },
  miningInProgress: { lo: "ກຳລັງຂຸດຄົ້ນ", en: "Mining Active" },
  miningNotStarted: { lo: "ຍັງບໍ່ເລີ່ມຂຸດຄົ້ນ", en: "Not Started" },
  miningStopped: { lo: "ຢຸດຂຸດຄົ້ນ", en: "Stopped" },
  miningCompleted: { lo: "ຂຸດຄົ້ນສຳເລັດ", en: "Completed" },
  miningExploration: { lo: "ສຳຫຼວດ", en: "Exploration" },
  exportBoth: { lo: "ພາຍໃນ + ສົ່ງອອກ", en: "Domestic + Export" },
  exportOnly: { lo: "ສົ່ງອອກເທົ່ານັ້ນ", en: "Export Only" },
  domesticOnly: { lo: "ພາຍໃນເທົ່ານັ້ນ", en: "Domestic Only" },
  noSales: { lo: "ຍັງບໍ່ມີການຂາຍ", en: "No Sales Yet" },
  salesHalted: { lo: "ຢຸດການຂາຍ", en: "Sales Halted" },
  totalMined: { lo: "ຂຸດຄົ້ນແລ້ວ", en: "Mined" },
  totalSold: { lo: "ສົ່ງຂາຍແລ້ວ", en: "Sold" },
  concession: { lo: "ສຳປະທານ", en: "Concession" },
  jointVenture: { lo: "ຮ່ວມທຶນ", en: "Joint Venture" },
  service: { lo: "ບໍລິການ", en: "Service" },
  supply: { lo: "ສະໜອງ", en: "Supply" },
  exploration: { lo: "ສຳຫຼວດ", en: "Exploration" },
  newContracts: { lo: "ສັນຍາໃໝ່", en: "New" },
  renewedContracts: { lo: "ຕໍ່ສັນຍາ", en: "Renewed" },
  expiredContracts2: { lo: "ໝົດອາຍຸ", en: "Expired" },
  area: { lo: "ເນື້ອທີ່", en: "Area" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

type ContractStatusType =
  | "active"
  | "expiring"
  | "expired"
  | "terminated"
  | "suspended";
type MiningStatusType =
  | "in-progress"
  | "not-started"
  | "stopped"
  | "completed"
  | "exploration";
type ExportStatusType = "both" | "export" | "domestic" | "none" | "halted";

const typeNameMap: Record<string, { lo: string; en: string }> = {
  Concession: { lo: "ສຳປະທານ", en: "Concession" },
  "Joint Venture": { lo: "ຮ່ວມທຶນ", en: "Joint Venture" },
  Service: { lo: "ບໍລິການ", en: "Service" },
  Supply: { lo: "ສະໜອງ", en: "Supply" },
  Exploration: { lo: "ສຳຫຼວດ", en: "Exploration" },
};

const contractTypeData = [
  { name: "Concession", lo: "ສຳປະທານ", value: 38, color: "#4f46e5" },
  { name: "Joint Venture", lo: "ຮ່ວມທຶນ", value: 24, color: "#7c3aed" },
  { name: "Service", lo: "ບໍລິການ", value: 18, color: "#06b6d4" },
  { name: "Supply", lo: "ສະໜອງ", value: 12, color: "#f59e0b" },
  { name: "Exploration", lo: "ສຳຫຼວດ", value: 8, color: "#10b981" },
];

const yearlyContracts = [
  { year: "2021", new: 12, renewed: 8, expired: 5 },
  { year: "2022", new: 15, renewed: 10, expired: 7 },
  { year: "2023", new: 18, renewed: 12, expired: 6 },
  { year: "2024", new: 22, renewed: 14, expired: 4 },
  { year: "2025", new: 16, renewed: 9, expired: 8 },
];

interface ContractRow {
  id: number;
  contractNo: string;
  company: string;
  type: string;
  mineral: string;
  province: string;
  area: string;
  startDate: string;
  endDate: string;
  value: string;
  status: ContractStatusType;
  miningStatus: MiningStatusType;
  miningDetail: { lo: string; en: string };
  totalMined: string;
  exportStatus: ExportStatusType;
  exportDetail: { lo: string; en: string };
  totalSold: string;
}

const contracts: ContractRow[] = [
  {
    id: 1,
    contractNo: "CON-2024-001",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    type: "Concession",
    mineral: "ທອງຄຳ",
    province: "ສະຫວັນນະເຂດ",
    area: "1,250 ha",
    startDate: "2024-01-15",
    endDate: "2034-01-14",
    value: "$5,200,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 3 ຈຸດ, ກຳລັງຜະລິດ 850 ໂຕນ/ເດືອນ, ກົນຈັກໜັກ 12 ລຳ",
      en: "Mining active — 3 pits, 850 T/month, 12 machines",
    },
    totalMined: "18,500 T",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 14,200 ໂຕນ ໄປຈີນ + ພາຍໃນ 2,800 ໂຕນ ໃຫ້ 3 ໂຮງງານ",
      en: "Exported 14,200 T to China + Domestic 2,800 T to 3 factories",
    },
    totalSold: "17,000 T",
  },
  {
    id: 2,
    contractNo: "CON-2023-045",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    type: "Exploration",
    mineral: "ທອງແດງ",
    province: "ຫຼວງພະບາງ",
    area: "3,800 ha",
    startDate: "2023-06-01",
    endDate: "2025-05-31",
    value: "$3,800,000",
    status: "expiring",
    miningStatus: "exploration",
    miningDetail: {
      lo: "ສຳຫຼວດ — ສຳເລັດ 65% ການເຈາະສຳຫຼວດ, ຍັງບໍ່ອະນຸຍາດຂຸດຄົ້ນ",
      en: "Exploration — 65% drilling done, mining not yet permitted",
    },
    totalMined: "0 T",
    exportStatus: "none",
    exportDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ຢູ່ໃນຂັ້ນຕອນສຳຫຼວດ, ບໍ່ມີຜະລິດຕະພັນ",
      en: "No sales — exploration phase, no product available",
    },
    totalSold: "0 T",
  },
  {
    id: 3,
    contractNo: "CON-2022-082",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    type: "Concession",
    mineral: "ທອງຄຳ",
    province: "ຄຳມ່ວນ",
    area: "2,100 ha",
    startDate: "2022-03-20",
    endDate: "2032-03-19",
    value: "$8,500,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 5 ຈຸດ, ຜະລິດ 1,200 ໂຕນ/ເດືອນ, ລະບົບອັດຕະໂນມັດ",
      en: "Mining active — 5 pits, 1,200 T/month, automated systems",
    },
    totalMined: "42,000 T",
    exportStatus: "export",
    exportDetail: {
      lo: "ສົ່ງອອກ 38,500 ໂຕນ ໄປຫວຽດນາມ ແລະ ເກົາຫຼີ — ສັນຍາລະຍະຍາວ",
      en: "Exported 38,500 T to Vietnam & South Korea — long-term contracts",
    },
    totalSold: "38,500 T",
  },
  {
    id: 4,
    contractNo: "CON-2020-015",
    company: "ບໍລິສັດ ເອໄອດີຊີ",
    type: "Service",
    mineral: "ແຮ່ດີບຸກ",
    province: "ນະຄອນຫຼວງ",
    area: "150 ha",
    startDate: "2020-08-10",
    endDate: "2025-08-09",
    value: "$1,200,000",
    status: "expiring",
    miningStatus: "stopped",
    miningDetail: {
      lo: "ຢຸດຊົ່ວຄາວ — ລໍຖ້າການຕໍ່ສັນຍາ, ກົນຈັກໜັກຢຸດ, ແຜນກັບມາເລີ່ມ Q3/2025",
      en: "Temporarily halted — awaiting renewal, machinery idle, restart Q3/2025",
    },
    totalMined: "3,200 T",
    exportStatus: "domestic",
    exportDetail: {
      lo: "ຂາຍພາຍໃນ 2,850 ໂຕນ ໃຫ້ 2 ໂຮງງານໃນວຽງຈັນ — ກ່ອນຢຸດ",
      en: "Domestic 2,850 T to 2 factories in Vientiane — before halt",
    },
    totalSold: "2,850 T",
  },
  {
    id: 5,
    contractNo: "CON-2019-033",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ",
    type: "Supply",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ສະຫວັນນະເຂດ",
    area: "800 ha",
    startDate: "2019-02-01",
    endDate: "2024-01-31",
    value: "$950,000",
    status: "expired",
    miningStatus: "completed",
    miningDetail: {
      lo: "ຂຸດຄົ້ນສຳເລັດ — ແຮ່ທາດໝົດ, ປິດບໍ່ ແລະ ຟື້ນຟູພື້ນທີ່ຕາມແຜນ",
      en: "Mining completed — ore depleted, pit closed & land rehabilitated",
    },
    totalMined: "85,000 T",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 65,000 ໂຕນ ໄປໄທ + ພາຍໃນ 18,000 ໂຕນ — ສັນຍາຈົບແລ້ວ",
      en: "Exported 65,000 T to Thailand + Domestic 18,000 T — contract concluded",
    },
    totalSold: "83,000 T",
  },
  {
    id: 6,
    contractNo: "CON-2023-067",
    company: "ບໍລິສັດ ວິຈິດ ມາຍນິ້ງ",
    type: "Concession",
    mineral: "ຖ່ານຫີນ",
    province: "ຊຽງຂວາງ",
    area: "4,500 ha",
    startDate: "2023-04-12",
    endDate: "2033-04-11",
    value: "$6,800,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 2 ຈຸດ, ຜະລິດ 2,800 ໂຕນ/ເດືອນ, ແຮງງານ 145 ຄົນ",
      en: "Mining active — 2 pits, 2,800 T/month, 145 workers",
    },
    totalMined: "67,200 T",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 45,000 ໂຕນ ໄປຫວຽດນາມ + ພາຍໃນ 18,500 ໂຕນ ໃຫ້ 5 ໂຮງງານໄຟຟ້າ",
      en: "Exported 45,000 T to Vietnam + Domestic 18,500 T to 5 power plants",
    },
    totalSold: "63,500 T",
  },
  {
    id: 7,
    contractNo: "CON-2021-019",
    company: "ບໍລິສັດ ສີສະຫວ່າງ ແຮ່ທາດ",
    type: "Joint Venture",
    mineral: "ທອງແດງ",
    province: "ຈຳປາສັກ",
    area: "1,800 ha",
    startDate: "2021-09-05",
    endDate: "2031-09-04",
    value: "$4,200,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 1 ຈຸດ, 450 ໂຕນ/ເດືອນ, ຮ່ວມທຶນກັບ Thai Mining Corp",
      en: "Mining active — 1 pit, 450 T/month, JV with Thai Mining Corp",
    },
    totalMined: "12,600 T",
    exportStatus: "export",
    exportDetail: {
      lo: "ສົ່ງອອກ 11,200 ໂຕນ ໄປໄທ ຜ່ານດ່ານວັງເຕົ່າ — ສັນຍາ 3 ປີ",
      en: "Exported 11,200 T to Thailand via Vangtao — 3-year contract",
    },
    totalSold: "11,200 T",
  },
  {
    id: 8,
    contractNo: "CON-2024-098",
    company: "ບໍລິສັດ ຄຳລາວ ມາຍນິ້ງ",
    type: "Concession",
    mineral: "ທອງຄຳ",
    province: "ອັດຕະປື",
    area: "950 ha",
    startDate: "2024-06-20",
    endDate: "2034-06-19",
    value: "$3,500,000",
    status: "active",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ກະກຽມ — EIA ສຳເລັດ, ກຳລັງສ້າງເສັ້ນທາງ ແລະ ຕິດຕັ້ງກົນຈັກໜັກ, ຄາດເລີ່ມ Q2/2025",
      en: "Preparing — EIA done, building road & installing equipment, start Q2/2025",
    },
    totalMined: "0 T",
    exportStatus: "none",
    exportDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ກຳລັງກະກຽມ, ບໍ່ມີຜະລິດຕະພັນ",
      en: "No sales — preparing, no product yet",
    },
    totalSold: "0 T",
  },
  {
    id: 9,
    contractNo: "CON-2020-055",
    company: "ບໍລິສັດ ພູຄຳ ແຮ່ທາດ",
    type: "Concession",
    mineral: "ບ໋ອກໄຊ",
    province: "ສະຫວັນນະເຂດ",
    area: "6,200 ha",
    startDate: "2020-11-01",
    endDate: "2030-10-31",
    value: "$12,000,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 4 ຈຸດ, 5,500 ໂຕນ/ເດືອນ, ແຮງງານ 280 ຄົນ, ໂຄງການໃຫຍ່",
      en: "Mining active — 4 pits, 5,500 T/month, 280 workers, large-scale",
    },
    totalMined: "264,000 T",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 220,000 ໂຕນ ໄປຈີນ + ພາຍໃນ 35,000 ໂຕນ ໃຫ້ 4 ໂຮງງານ",
      en: "Exported 220,000 T to China + Domestic 35,000 T to 4 factories",
    },
    totalSold: "255,000 T",
  },
  {
    id: 10,
    contractNo: "CON-2022-041",
    company: "ບໍລິສັດ ເຊກອງ ມາຍນິ້ງ",
    type: "Concession",
    mineral: "ຫີນກາວ",
    province: "ຄຳມ່ວນ",
    area: "2,400 ha",
    startDate: "2022-07-15",
    endDate: "2032-07-14",
    value: "$2,800,000",
    status: "suspended",
    miningStatus: "stopped",
    miningDetail: {
      lo: "ຖືກໂຈະ — ລະເມີດສິ່ງແວດລ້ອມ, ຄຳສັ່ງ 245/2024, ລໍຖ້າແກ້ໄຂ",
      en: "Suspended — Environmental violations, Order #245/2024, pending remediation",
    },
    totalMined: "28,400 T",
    exportStatus: "halted",
    exportDetail: {
      lo: "ຢຸດການຂາຍ — ຫຼັງຖືກໂຈະ, ເຄີຍຂາຍພາຍໃນ 25,600 ໂຕນ ໃຫ້ 3 ໂຮງງານຊີມັງ",
      en: "Sales halted — after suspension, prev. sold 25,600 T to 3 cement factories",
    },
    totalSold: "25,600 T",
  },
  {
    id: 11,
    contractNo: "CON-2024-155",
    company: "ບໍລິສັດ ຫຼວງພະບາງ ແຮ່ທາດ",
    type: "Exploration",
    mineral: "ແຮ່ສັງກະສີ",
    province: "ຫຼວງພະບາງ",
    area: "5,100 ha",
    startDate: "2024-02-10",
    endDate: "2026-02-09",
    value: "$1,500,000",
    status: "active",
    miningStatus: "exploration",
    miningDetail: {
      lo: "ສຳຫຼວດ — ເກັບຕົວຢ່າງ 40%, ທົດສອບທາງທໍລະນີ, ບໍ່ຮູ້ປະລິມານແຮ່",
      en: "Exploration — 40% sampling, geological testing, volume unknown",
    },
    totalMined: "0 T",
    exportStatus: "none",
    exportDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ຢູ່ໃນຂັ້ນຕອນສຳຫຼວດ",
      en: "No sales — exploration phase",
    },
    totalSold: "0 T",
  },
  {
    id: 12,
    contractNo: "CON-2019-012",
    company: "ບໍລິສັດ ລາວ ມິນີງ ກຣຸບ",
    type: "Concession",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ນະຄອນຫຼວງ",
    area: "3,200 ha",
    startDate: "2019-05-20",
    endDate: "2024-05-19",
    value: "$7,200,000",
    status: "expired",
    miningStatus: "completed",
    miningDetail: {
      lo: "ສຳເລັດ — ປິດບໍ່, ຟື້ນຟູພື້ນທີ່ 85%, ແຮ່ໝົດຕາມປະເມີນ",
      en: "Completed — pit closed, 85% land rehabilitated, ore depleted",
    },
    totalMined: "185,000 T",
    exportStatus: "both",
    exportDetail: {
      lo: "ສົ່ງອອກ 152,000 ໂຕນ ໄປຈີນ ແລະ ຫວຽດນາມ + ພາຍໃນ 28,000 ໂຕນ",
      en: "Exported 152,000 T to China & Vietnam + Domestic 28,000 T",
    },
    totalSold: "180,000 T",
  },
  {
    id: 13,
    contractNo: "CON-2023-102",
    company: "ບໍລິສັດ ຊຽງຂວາງ ແຮ່ທາດ",
    type: "Joint Venture",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ຊຽງຂວາງ",
    area: "1,600 ha",
    startDate: "2023-08-01",
    endDate: "2033-07-31",
    value: "$4,500,000",
    status: "active",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ຍັງບໍ່ເລີ່ມ — ໄດ້ຮັບສັນຍາ 1 ປີກ່ອນ, ບໍ່ມີກິດຈະກຳ, ບໍ່ມີໂຄງສ້າງພື້ນຖານ",
      en: "Not started — contract 1yr ago, no activity, no infrastructure",
    },
    totalMined: "0 T",
    exportStatus: "none",
    exportDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ບໍ່ມີການຂຸດຄົ້ນ ຫຼື ການຜະລິດ",
      en: "No sales — no mining or production",
    },
    totalSold: "0 T",
  },
  {
    id: 14,
    contractNo: "CON-2023-044",
    company: "ບໍລິສັດ ອັດຕະປື ມາຍນິ້ງ",
    type: "Concession",
    mineral: "ໂພແທດ",
    province: "ອັດຕະປື",
    area: "320 ha",
    startDate: "2023-11-15",
    endDate: "2033-11-14",
    value: "$5,600,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງແປຮູບ — ໂຮງງານ KCl, ຜະລິດ 3,000 ໂຕນ/ເດືອນ, ສົ່ງມອບຕາມສັນຍາ",
      en: "Processing active — KCl plant, 3,000 T/month, regular deliveries",
    },
    totalMined: "54,000 T",
    exportStatus: "export",
    exportDetail: {
      lo: "ສົ່ງອອກ 48,000 ໂຕນ ໄປໄທ ແລະ ຫວຽດນາມ — ສັນຍາສົ່ງມອບປະຈຳ",
      en: "Exported 48,000 T to Thailand & Vietnam — regular delivery contracts",
    },
    totalSold: "48,000 T",
  },
  {
    id: 15,
    contractNo: "CON-2024-112",
    company: "ບໍລິສັດ ສະຫວັນນະເຂດ ແຮ່ທາດ",
    type: "Concession",
    mineral: "ຖ່ານຫີນ",
    province: "ສະຫວັນນະເຂດ",
    area: "3,800 ha",
    startDate: "2024-03-01",
    endDate: "2034-02-28",
    value: "$4,100,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 2 ຈຸດ, 1,800 ໂຕນ/ເດືອນ, ເລີ່ມ ກ.ລ. 2024",
      en: "Mining active — 2 pits, 1,800 T/month, started Jul 2024",
    },
    totalMined: "14,400 T",
    exportStatus: "domestic",
    exportDetail: {
      lo: "ຂາຍພາຍໃນ 12,000 ໂຕນ ໃຫ້ 2 ໂຮງງານໄຟຟ້າ ສະຫວັນນະເຂດ ແລະ ຄຳມ່ວນ",
      en: "Domestic 12,000 T to 2 power plants in Savannakhet & Khammouane",
    },
    totalSold: "12,000 T",
  },
  {
    id: 16,
    contractNo: "CON-2021-078",
    company: "ບໍລິສັດ ນ້ຳຊ້ອນ ແຮ່ທາດ",
    type: "Joint Venture",
    mineral: "ທອງແດງ",
    province: "ຫຼວງນ້ຳທາ",
    area: "2,900 ha",
    startDate: "2021-04-01",
    endDate: "2026-03-31",
    value: "$3,200,000",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 2 ຈຸດ, 680 ໂຕນ/ເດືອນ, ຮ່ວມທຶນກັບ China Copper Group",
      en: "Mining active — 2 pits, 680 T/month, JV with China Copper Group",
    },
    totalMined: "32,640 T",
    exportStatus: "export",
    exportDetail: {
      lo: "ສົ່ງອອກ 30,000 ໂຕນ ໄປຈີນ ຜ່ານດ່ານບໍ່ແຕນ — ສັນຍາ 5 ປີ",
      en: "Exported 30,000 T to China via Boten — 5-year contract",
    },
    totalSold: "30,000 T",
  },
  {
    id: 17,
    contractNo: "CON-2022-091",
    company: "ບໍລິສັດ ບໍລິຄຳໄຊ ມາຍນິ້ງ",
    type: "Concession",
    mineral: "ທອງຄຳ",
    province: "ບໍລິຄຳໄຊ",
    area: "1,100 ha",
    startDate: "2022-01-10",
    endDate: "2024-12-31",
    value: "$2,100,000",
    status: "terminated",
    miningStatus: "stopped",
    miningDetail: {
      lo: "ຖືກຍົກເລີກ — ບໍ່ປະຕິບັດຕາມເງື່ອນໄຂສັນຍາ, ບໍ່ຊຳລະຄ່າສຳປະທານ 2 ປີ",
      en: "Terminated — breached contract terms, unpaid concession fees for 2 years",
    },
    totalMined: "8,200 T",
    exportStatus: "halted",
    exportDetail: {
      lo: "ຢຸດການຂາຍ — ຫຼັງຖືກຍົກເລີກ, ເຄີຍສົ່ງອອກ 6,500 ໂຕນ ໄປຈີນ",
      en: "Sales halted — after termination, prev. exported 6,500 T to China",
    },
    totalSold: "6,500 T",
  },
  {
    id: 18,
    contractNo: "CON-2024-180",
    company: "ບໍລິສັດ ຜ້ົງສາລີ ແຮ່ທາດ",
    type: "Exploration",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ຜ້ົງສາລີ",
    area: "7,500 ha",
    startDate: "2024-09-01",
    endDate: "2026-08-31",
    value: "$800,000",
    status: "active",
    miningStatus: "exploration",
    miningDetail: {
      lo: "ສຳຫຼວດ — ເລີ່ມເກັບຕົວຢ່າງ 15%, ການສຳຫຼວດທາງອາກາດ ແລະ ພາກສະໜາມ",
      en: "Exploration — 15% sampling started, aerial & field surveys",
    },
    totalMined: "0 T",
    exportStatus: "none",
    exportDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ຂັ້ນຕອນສຳຫຼວດເບື້ອງຕົ້ນ",
      en: "No sales — early exploration stage",
    },
    totalSold: "0 T",
  },
];

function getContractAge(startDate: string): string {
  const start = new Date(startDate);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  const totalMonths = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.44));
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years > 0) return `${years}y ${months}m`;
  return `${months}m`;
}

export function ContractManagementPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [localContracts, setLocalContracts] = useState<ContractRow[]>(contracts);
  const [addForm, setAddForm] = useState({
    contractNo: "",
    company: "",
    type: "Concession",
    mineral: "ທອງຄຳ",
    province: "ວຽງຈັນ",
    area: "",
    startDate: "",
    endDate: "",
    value: "",
  });
  const handleAddContract = useCallback(() => {
    if (!addForm.contractNo || !addForm.company || !addForm.startDate) return;
    const newRow: ContractRow = {
      id: Date.now(),
      contractNo: addForm.contractNo,
      company: addForm.company,
      type: addForm.type,
      mineral: addForm.mineral,
      province: addForm.province,
      area: addForm.area || "N/A",
      startDate: addForm.startDate,
      endDate: addForm.endDate,
      value: addForm.value || "$0",
      status: "active",
      miningStatus: "not-started",
      miningDetail: { lo: "ຫາກໍ່ເວຼານີ້ອອກສັນຍາ", en: "Newly signed" },
      totalMined: "0 T",
      exportStatus: "none",
      exportDetail: { lo: "ຍັງບໍ່ມີການຂາຍ", en: "No sales yet" },
      totalSold: "0 T",
    };
    setLocalContracts((prev) => [newRow, ...prev]);
    setAddForm({ contractNo: "", company: "", type: "Concession", mineral: "ທອງຄຳ", province: "ວຽງຈັນ", area: "", startDate: "", endDate: "", value: "" });
    setAddOpen(false);
  }, [addForm]);
  const [showColSet, setShowColSet] = useState(false);
  const [colVis, setColVis] = useState({
    mineral: true,
    type: true,
    endDate: true,
    value: true,
    status: true,
    miningStatus: true,
    exportStatus: true,
  });
  const colSetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const statusOptions = [
    { value: "", label: t(labels.filterAll, language) },
    { value: "active", label: t(labels.active, language) },
    { value: "expiring", label: t(labels.expiring, language) },
    { value: "expired", label: t(labels.expired, language) },
    { value: "suspended", label: t(labels.suspended, language) },
    { value: "terminated", label: t(labels.terminated, language) },
  ];

  const filteredContracts = useMemo(
    () =>
      localContracts.filter((c) => {
        const matchSearch =
          searchTerm === "" ||
          normalizeSearchText(c.company).includes(normalizeSearchText(searchTerm)) ||
          normalizeSearchText(c.contractNo).includes(normalizeSearchText(searchTerm)) ||
          c.mineral.includes(searchTerm);
        const matchStatus = statusFilter === "" || c.status === statusFilter;
        return matchSearch && matchStatus;
      }),
    [localContracts, searchTerm, statusFilter],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredContracts.length / CM_PAGE_SIZE),
  );
  const pagedContracts = filteredContracts.slice(
    (page - 1) * CM_PAGE_SIZE,
    page * CM_PAGE_SIZE,
  );

  const activeCount = localContracts.filter((c) => c.status === "active").length;
  const expiringCount = localContracts.filter((c) => c.status === "expiring").length;
  const expiredCount = localContracts.filter((c) => c.status === "expired").length;
  const miningCount = localContracts.filter(
    (c) => c.miningStatus === "in-progress",
  ).length;
  const exportingCount = localContracts.filter(
    (c) =>
      ["both", "export", "domestic"].includes(c.exportStatus) &&
      c.status !== "expired" &&
      c.status !== "terminated",
  ).length;

  const statCards = [
    {
      id: "total",
      label: t(labels.totalContracts, language),
      value: String(contracts.length),
      sub: `+8 2024`,
      icon: FileSignatureIcon,
      color: "bg-[#eef2ff] dark:bg-[#312e81]/30",
      iconColor: "text-[#4f46e5]",
    },
    {
      id: "active",
      label: t(labels.activeContracts, language),
      value: String(activeCount),
      sub: `${((activeCount / contracts.length) * 100).toFixed(0)}%`,
      icon: CheckCircleIcon,
      color: "bg-[#f0fdf4] dark:bg-[#064e3b]/30",
      iconColor: "text-[#16a34a]",
    },
    {
      id: "mining",
      label: t(labels.companiesMining, language),
      value: `${formatNumber(miningCount)} ${language === "lo" ? "ບໍລິສັດ" : "companies"}`,
      sub: `${((miningCount / contracts.length) * 100).toFixed(0)}%`,
      icon: PickaxeIcon,
      color: "bg-[#faf5ff] dark:bg-[#581c87]/30",
      iconColor: "text-[#7c3aed]",
    },
    {
      id: "exporting",
      label: t(labels.companiesExporting, language),
      value: `${formatNumber(exportingCount)} ${language === "lo" ? "ບໍລິສັດ" : "companies"}`,
      sub: `${((exportingCount / contracts.length) * 100).toFixed(0)}%`,
      icon: GlobeIcon,
      color: "bg-[#fff7ed] dark:bg-[#78350f]/30",
      iconColor: "text-[#d97706]",
    },
    {
      id: "expiring",
      label: t(labels.expiringContracts, language),
      value: String(expiringCount),
      sub: language === "lo" ? "6 ເດືອນ" : "Next 6 months",
      icon: ClockIcon,
      color: "bg-[#fef2f2] dark:bg-[#7f1d1d]/30",
      iconColor: "text-[#dc2626]",
    },
    {
      id: "expired",
      label: t(labels.expiredContracts, language),
      value: String(expiredCount),
      sub: `${((expiredCount / contracts.length) * 100).toFixed(0)}%`,
      icon: AlertTriangleIcon,
      color: "bg-[#f1f5f9] dark:bg-[#1e293b]/30",
      iconColor: "text-[#64748b]",
    },
  ];

  const getStatusBadge = (status: ContractStatusType) => {
    const map: Record<
      ContractStatusType,
      {
        label: { lo: string; en: string };
        variant: "default" | "destructive" | "secondary" | "outline";
      }
    > = {
      active: { label: labels.active, variant: "default" },
      expiring: { label: labels.expiring, variant: "secondary" },
      expired: { label: labels.expired, variant: "destructive" },
      terminated: { label: labels.terminated, variant: "destructive" },
      suspended: { label: labels.suspended, variant: "outline" },
    };
    const entry = map[status];
    return (
      <Badge
        variant={entry.variant}
        data-testid={`badge-contract-status-${status}`}
      >
        {t(entry.label, language)}
      </Badge>
    );
  };

  const getMiningBadge = (status: MiningStatusType) => {
    const colorMap: Record<MiningStatusType, string> = {
      "in-progress": "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]",
      "not-started": "bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348]",
      stopped: "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]",
      completed: "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]",
      exploration: "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]",
    };
    const labelMap: Record<MiningStatusType, { lo: string; en: string }> = {
      "in-progress": labels.miningInProgress,
      "not-started": labels.miningNotStarted,
      stopped: labels.miningStopped,
      completed: labels.miningCompleted,
      exploration: labels.miningExploration,
    };
    const iconMap: Record<MiningStatusType, typeof PickaxeIcon> = {
      "in-progress": PickaxeIcon,
      "not-started": ClockIcon,
      stopped: XCircleIcon,
      completed: CheckCircleIcon,
      exploration: SearchIcon,
    };
    const Icon = iconMap[status];
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${colorMap[status]}`}
      >
        <Icon className="w-3 h-3" />
        {t(labelMap[status], language)}
      </span>
    );
  };

  const getExportBadge = (status: ExportStatusType) => {
    const colorMap: Record<ExportStatusType, string> = {
      both: "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]",
      export: "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]",
      domestic: "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]",
      none: "bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348]",
      halted: "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]",
    };
    const labelMap: Record<ExportStatusType, { lo: string; en: string }> = {
      both: labels.exportBoth,
      export: labels.exportOnly,
      domestic: labels.domesticOnly,
      none: labels.noSales,
      halted: labels.salesHalted,
    };
    const iconMap: Record<ExportStatusType, typeof TruckIcon> = {
      both: TruckIcon,
      export: GlobeIcon,
      domestic: BuildingIcon,
      none: ClockIcon,
      halted: XCircleIcon,
    };
    const Icon = iconMap[status];
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${colorMap[status]}`}
      >
        <Icon className="w-3 h-3" />
        {t(labelMap[status], language)}
      </span>
    );
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="contract-management-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-1.5 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-contract"
        >
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
            {t(labels.breadcrumbHome, language)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbContract, language)}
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
              data-testid="button-add-contract"
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>{language === "lo" ? "ເພີ່ມສັນຍາ" : "+ Add New"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div
          className="bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl p-5 "
          data-testid="filter-card"
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                {t(labels.search, language)}
              </label>
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t(labels.search, language)}
                  className="w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#1e293b] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  data-testid="input-search-contract"
                />
              </div>
            </div>
            <div className="w-full sm:w-[200px]">
              <label className="block text-sm font-medium text-[#1e293b] dark:text-[#f1f5f9] mb-1.5">
                {t(labels.filterByStatus, language)}
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                  className="w-full flex items-center justify-between gap-2 bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  data-testid="dropdown-status-button"
                >
                  <span
                    className={`truncate ${statusFilter ? "text-[#1e293b] dark:text-white" : "text-[#94a3b8]"}`}
                  >
                    {statusFilter
                      ? statusOptions.find((o) => o.value === statusFilter)
                          ?.label
                      : t(labels.filterAll, language)}
                  </span>
                  <ChevronDownIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
                </button>
                {showStatusDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowStatusDropdown(false)}
                    />
                    <div className="absolute z-40 mt-1 w-full bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-xl max-h-60 overflow-y-auto">
                      {statusOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            setStatusFilter(option.value);
                            setShowStatusDropdown(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#334155] ${statusFilter === option.value ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5]" : "text-[#1e293b] dark:text-[#f1f5f9]"}`}
                          data-testid={`dropdown-status-option-${option.value || "all"}`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-6 py-2.5 h-[42px] flex items-center gap-2 text-sm font-medium"
              data-testid="button-search"
            >
              <SearchIcon className="w-4 h-4" />
              {t(labels.searchBtn, language)}
            </button>
            {(searchTerm || statusFilter) && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("");
                }}
                className="border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] rounded-xl px-4 py-2.5 h-[42px]"
                data-testid="button-clear"
              >
                <XIcon className="w-4 h-4" />
                {t(labels.clear, language)}
              </Button>
            )}
          </div>
        </div>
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
                    <ArrowUpIcon className="w-3 h-3 text-[#16a34a]" />
                    <span className="text-xs text-[#16a34a]">{card.sub}</span>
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
            data-testid="chart-contract-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.contractByType, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={contractTypeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  dataKey="value"
                  nameKey={language === "lo" ? "lo" : "name"}
                  label
                >
                  {contractTypeData.map((entry, idx) => (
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
            data-testid="chart-contract-timeline"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.contractTimeline, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={yearlyContracts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="new"
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.newContracts, language)}
                />
                <Bar
                  dataKey="renewed"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.renewedContracts, language)}
                />
                <Bar
                  dataKey="expired"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                  name={t(labels.expiredContracts2, language)}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
          data-testid="table-contracts"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9]">
              {t(labels.contractList, language)}
            </h3>
            <div className="flex items-center gap-2">
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="w-4 h-4" />
                <span className="hidden sm:inline ">
                  {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                </span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "mineral",
                      "type",
                      "endDate",
                      "value",
                      "status",
                      "miningStatus",
                      "exportStatus",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {isEn
                          ? {
                              mineral: "Mineral",
                              type: "Type",
                              endDate: "End Date",
                              value: "Value",
                              status: "Status",
                              miningStatus: "Mining",
                              exportStatus: "Export",
                            }[key]
                          : {
                              mineral: "ແຮ່ທາດ",
                              type: "ປະເພດ",
                              endDate: "ໝົດສັນຍາ",
                              value: "ມູນຄ່າ",
                              status: "ສະຖານະ",
                              miningStatus: "ການຂຸດ",
                              exportStatus: "ການສົ່ງອອກ",
                            }[key]}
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
            <button
              onClick={() => {
                const headers = ["#", t(labels.contractNo, language)];
                const csv = headers.join(",") + "\n";
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "contracts.csv";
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
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.contractNo, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                    {t(labels.company, language)}
                  </th>
                  {colVis.mineral && (
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.mineral, language)}
                    </th>
                  )}
                  {colVis.type && (
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.type, language)}
                    </th>
                  )}
                  {colVis.endDate && (
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.endDate, language)}
                    </th>
                  )}
                  {colVis.value && (
                    <th className="text-right py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.value, language)}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.status, language)}
                    </th>
                  )}
                  {colVis.miningStatus && (
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.miningStatus, language)}
                    </th>
                  )}
                  {colVis.exportStatus && (
                    <th className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs">
                      {t(labels.exportStatus, language)}
                    </th>
                  )}
                  <th className="text-center py-2 px-3 text-[#64748b] font-medium text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedContracts.length === 0 && (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-10 text-center text-sm text-[#94a3b8] "
                    >
                      {isEn ? "No contracts found" : "ບໍ່ພົບຂໍ້ມູນ"}
                    </td>
                  </tr>
                )}
                {pagedContracts.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] align-top hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                    data-testid={`row-contract-${row.id}`}
                  >
                    <td className="py-3 px-3 text-xs text-[#94a3b8]">
                      {(page - 1) * CM_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[#4f46e5] font-mono text-xs font-medium">
                        {row.contractNo}
                      </span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-[10px] text-[#94a3b8]">
                          {row.province}
                        </span>
                        <span className="text-[10px] text-[#c7d2fe]">|</span>
                        <span className="text-[10px] text-[#94a3b8]">
                          {formatNumber(row.area)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <CompanyAvatar name={row.company} size={28} />
                        <span className="text-[#1e293b] dark:text-[#f1f5f9] text-xs font-medium">
                          {row.company}
                        </span>
                      </div>
                    </td>
                    {colVis.mineral && (
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <MineralImage name={row.mineral} size={20} />
                          <span className="text-[#1e293b] dark:text-[#f1f5f9] text-xs">
                            {row.mineral}
                          </span>
                        </div>
                      </td>
                    )}
                    {colVis.type && (
                      <td className="py-3 px-3 text-xs">
                        <span className="text-[#64748b] dark:text-[#94a3b8]">
                          {typeNameMap[row.type]?.[language] || row.type}
                        </span>
                        <div className="flex items-center gap-1 mt-0.5">
                          <CalendarIcon className="w-3 h-3 text-[#c7d2fe]" />
                          <span className="text-[10px] text-[#94a3b8] font-mono">
                            {getContractAge(row.startDate)}
                          </span>
                        </div>
                      </td>
                    )}
                    {colVis.endDate && (
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <CalendarIcon className="w-3 h-3 text-[#94a3b8]" />
                          <span className="text-[#64748b] dark:text-[#94a3b8] text-xs">
                            {row.endDate}
                          </span>
                        </div>
                      </td>
                    )}
                    {colVis.value && (
                      <td className="py-3 px-3 text-right font-medium text-[#4f46e5] text-xs">
                        {row.value}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-3 text-center">
                        {getStatusBadge(row.status)}
                      </td>
                    )}
                    {colVis.miningStatus && (
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          {getMiningBadge(row.miningStatus)}
                          <div className="flex items-start gap-1 mt-1">
                            <InfoIcon className="w-3 h-3 text-[#94a3b8] shrink-0 mt-0.5" />
                            <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-tight max-w-[200px]">
                              {t(row.miningDetail, language)}
                            </span>
                          </div>
                          {row.totalMined !== "0 T" && (
                            <div className="flex items-center gap-1 mt-0.5">
                              <PickaxeIcon className="w-3 h-3 text-[#4f46e5]" />
                              <span className="text-[10px] font-medium text-[#4f46e5]">
                                {t(labels.totalMined, language)}:{" "}
                                {formatNumber(row.totalMined)}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                    {colVis.exportStatus && (
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          {getExportBadge(row.exportStatus)}
                          <div className="flex items-start gap-1 mt-1">
                            <InfoIcon className="w-3 h-3 text-[#94a3b8] shrink-0 mt-0.5" />
                            <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-tight max-w-[200px]">
                              {t(row.exportDetail, language)}
                            </span>
                          </div>
                          {row.totalSold !== "0 T" && (
                            <div className="flex items-center gap-1 mt-0.5">
                              <TruckIcon className="w-3 h-3 text-[#16a34a]" />
                              <span className="text-[10px] font-medium text-[#16a34a]">
                                {t(labels.totalSold, language)}: {formatNumber(row.totalSold)}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                    <td className="py-3 px-3">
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
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">{isEn ? "Edit" : "ແກ້ໄຂ"}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span className="">ລຶບ</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">
              {isEn
                ? `Showing ${filteredContracts.length > 0 ? (page - 1) * CM_PAGE_SIZE + 1 : 0}–${Math.min(page * CM_PAGE_SIZE, filteredContracts.length)} of ${filteredContracts.length}`
                : `ສະແດງ ${filteredContracts.length > 0 ? (page - 1) * CM_PAGE_SIZE + 1 : 0}–${Math.min(page * CM_PAGE_SIZE, filteredContracts.length)} ຈາກ ${formatNumber(filteredContracts.length)} ລາຍການ`}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {buildCMPages(totalPages, page).map((pg, i) =>
                typeof pg === "string" ? (
                  <span key={`d${i}`} className="px-1 text-[#94a3b8] text-xs">
                    ...
                  </span>
                ) : (
                  <Button
                    key={pg}
                    variant={pg === page ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                    onClick={() => setPage(pg)}
                  >
                    {pg}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ====== Add Contract Dialog ====== */}
      {addOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setAddOpen(false)}>
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-lg mx-4 p-6 border border-[#e2e8f0] dark:border-[#2d3348]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                {isEn ? "Add New Contract" : "ເພີ່ມສັນຍາໃຫມ່"}
              </h2>
              <button onClick={() => setAddOpen(false)} className="text-[#94a3b8] hover:text-[#1e293b] dark:text-white dark:hover:text-white">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-[#64748b] mb-1 block">
                  {isEn ? "Contract No. *" : "ເລກທີສັນຍາ *"}
                </label>
                <input
                  type="text"
                  value={(addForm as any).contractNo}
                  onChange={(e) => setAddForm({ ...addForm, contractNo: e.target.value })}
                  placeholder="CON-2026-XXX"
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                />
              </div>
              <div>
                <label className="text-xs text-[#64748b] mb-1 block">
                  {isEn ? "Company Name *" : "ຊື່ບໍລິສັດ *"}
                </label>
                <CompanyPicker
                  data-testid="picker-contract-company"
                  value={(addForm as any).company}
                  onChange={(v) => setAddForm({ ...addForm, company: v })}
                  lang={isEn ? "en" : "lo"}
                />
              </div>
              {[
                { key: "area", lo: "ເນື້ອທີ່ (ha)", en: "Area (ha)", type: "text", placeholder: "e.g. 1,000 ha" },
                { key: "value", lo: "ມູນຄ່າສັນຍາ", en: "Contract Value", type: "text", placeholder: "e.g. $1,000,000" },
                { key: "startDate", lo: "ວັນເລີ່ມ *", en: "Start Date *", type: "date", placeholder: "" },
                { key: "endDate", lo: "ວັນສິ້ນສຸດ", en: "End Date", type: "date", placeholder: "" },
              ].map(({ key, lo, en, type, placeholder }) => (
                <div key={key}>
                  <label className="text-xs text-[#64748b] mb-1 block">{isEn ? en : lo}</label>
                  <input
                    type={type}
                    value={(addForm as any)[key]}
                    onChange={(e) => setAddForm({ ...addForm, [key]: e.target.value })}
                    placeholder={placeholder}
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                  />
                </div>
              ))}
              <div>
                <label className="text-xs text-[#64748b] mb-1 block">{isEn ? "Type" : "ປະເພດ"}</label>
                <select value={addForm.type} onChange={(e) => setAddForm({ ...addForm, type: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white">
                  {Object.entries(typeNameMap).map(([k, v]) => <option key={k} value={k}>{isEn ? v.en : v.lo}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#64748b] mb-1 block">{isEn ? "Mineral" : "ແຮ່ທາດ"}</label>
                <select value={addForm.mineral} onChange={(e) => setAddForm({ ...addForm, mineral: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white">
                  {["ທອງຄຳ", "ທອງແດງ", "ແຮ່ເຫຼັກ", "ຖ່ານຫີນ", "ແຮ່ດີບຸກ", "ບ໡ຝໄຊ", "ແຮ່ສັງກະສີ"].map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-xs text-[#64748b] mb-1 block">{isEn ? "Province" : "ແຂວງ"}</label>
                <select value={addForm.province} onChange={(e) => setAddForm({ ...addForm, province: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white">
                  {["ວຽງຈັນ", "ຫຼວງພະບາງ", "ສະຫວັນນະເຂດ", "ຜຳມ່ວນ", "ຈຳປາສັກ", "ຊຽງຂວາງ", "ອັດຕະປື", "ນະຄອນຫຼວງ"].map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-3 justify-end mt-6">
              <button onClick={() => setAddOpen(false)} className="px-5 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b]">{isEn ? "Cancel" : "ຍົກເລີກ"}</button>
              <button onClick={handleAddContract} className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold flex items-center gap-2">
                <PlusIcon className="w-4 h-4" />
                {isEn ? "Save Contract" : "ບັນທຶກ"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
