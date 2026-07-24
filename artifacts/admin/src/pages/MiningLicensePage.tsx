import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileTextIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
  SearchIcon,
  PlusIcon,
  PickaxeIcon,
  TruckIcon,
  XCircleIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  XIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  InfoIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  BotIcon,
  GitBranchIcon,
  DownloadIcon,
} from "lucide-react";

const ML_PAGE_SIZE = 10;
function buildMLPages(total: number, current: number): (number | string)[] {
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
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { useToast } from "@/hooks/use-toast";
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
  pageTitle: { lo: "ໃບອະນຸຍາດຂຸດຄົ້ນ", en: "Mining Licenses" },
  pageDesc: {
    lo: "ຄຸ້ມຄອງໃບອະນຸຍາດການຂຸດຄົ້ນ ທົບທວນ ແລະ ຕິດຕາມສະຖານະຂອງທຸກໃບອະນຸຍາດ",
    en: "Manage mining licenses and review their validity and current status",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbLicense: { lo: "ໃບອະນຸຍາດຂຸດຄົ້ນ", en: "Mining Licenses" },
  totalLicenses: { lo: "ໃບອະນຸຍາດທັງໝົດ", en: "Total Licenses" },
  active: { lo: "ມີຜົນບັງຄັບ", en: "Active" },
  inactive: { lo: "ບໍ່ເຄື່ອນໄຫວ", en: "Inactive" },
  expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
  pendingRenewal: { lo: "ລໍຖ້າຕໍ່ອາຍຸ", en: "Pending Renewal" },
  suspended: { lo: "ຖືກໂຈະ", en: "Suspended" },
  licenseByType: { lo: "ໃບອະນຸຍາດຕາມປະເພດ", en: "Licenses by Type" },
  licenseByProvince: { lo: "ໃບອະນຸຍາດຕາມແຂວງ", en: "Licenses by Province" },
  licenseList: { lo: "ລາຍການໃບອະນຸຍາດ", en: "License List" },
  licenseNo: { lo: "ເລກທີ", en: "License No." },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  type: { lo: "ປະເພດ", en: "Type" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  province: { lo: "ແຂວງ", en: "Province" },
  issueDate: { lo: "ວັນທີອອກ", en: "Issue Date" },
  expiryDate: { lo: "ວັນໝົດອາຍຸ", en: "Expiry Date" },
  status: { lo: "ສະຖານະ", en: "Status" },
  miningStatus: { lo: "ສະຖານະການຂຸດຄົ້ນ", en: "Mining Status" },
  salesStatus: { lo: "ສະຖານະການສົ່ງຂາຍ", en: "Sales Status" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  addNew: { lo: "ເພີ່ມໃໝ່", en: "Add New" },
  miningStarted: { lo: "ເລີ່ມຂຸດຄົ້ນແລ້ວ", en: "Mining Started" },
  miningNotStarted: { lo: "ຍັງບໍ່ເລີ່ມຂຸດຄົ້ນ", en: "Not Started" },
  miningInProgress: { lo: "ກຳລັງຂຸດຄົ້ນ", en: "In Progress" },
  miningStopped: { lo: "ຢຸດຂຸດຄົ້ນ", en: "Stopped" },
  miningCompleted: { lo: "ຂຸດຄົ້ນສຳເລັດ", en: "Completed" },
  salesStarted: { lo: "ມີການສົ່ງຂາຍແລ້ວ", en: "Sales Active" },
  salesNotStarted: { lo: "ຍັງບໍ່ມີການສົ່ງຂາຍ", en: "No Sales Yet" },
  salesDomestic: { lo: "ຂາຍພາຍໃນ", en: "Domestic Sales" },
  salesExport: { lo: "ສົ່ງອອກ", en: "Export" },
  salesBoth: { lo: "ພາຍໃນ + ສົ່ງອອກ", en: "Domestic + Export" },
  miningDetail: { lo: "ລາຍລະອຽດການຂຸດຄົ້ນ", en: "Mining Detail" },
  salesDetail: { lo: "ລາຍລະອຽດການສົ່ງຂາຍ", en: "Sales Detail" },
  totalMined: { lo: "ຂຸດຄົ້ນແລ້ວ", en: "Total Mined" },
  totalSold: { lo: "ສົ່ງຂາຍແລ້ວ", en: "Total Sold" },
  exploration: { lo: "ສຳຫຼວດ", en: "Exploration" },
  mining: { lo: "ຂຸດຄົ້ນ", en: "Mining" },
  processing: { lo: "ແປຮູບ", en: "Processing" },
  trading: { lo: "ຄ້າຂາຍ", en: "Trading" },
  filterAll: { lo: "ທັງໝົດ", en: "All" },
  clear: { lo: "ລ້າງ", en: "Clear" },
  searchBtn: { lo: "ຄົ້ນຫາ", en: "Search" },
  filterByStatus: { lo: "ກັ່ນຕອງຕາມສະຖານະ", en: "Filter by Status" },
  area: { lo: "ເນື້ອທີ່", en: "Area" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const typeNameMap: Record<string, { lo: string; en: string }> = {
  Exploration: { lo: "ສຳຫຼວດ", en: "Exploration" },
  Mining: { lo: "ຂຸດຄົ້ນ", en: "Mining" },
  Processing: { lo: "ແປຮູບ", en: "Processing" },
  Trading: { lo: "ຄ້າຂາຍ", en: "Trading" },
};

const licenseTypeData = [
  { name: "Exploration", lo: "ສຳຫຼວດ", value: 45, color: "#4f46e5" },
  { name: "Mining", lo: "ຂຸດຄົ້ນ", value: 32, color: "#7c3aed" },
  { name: "Processing", lo: "ແປຮູບ", value: 18, color: "#06b6d4" },
  { name: "Trading", lo: "ຄ້າຂາຍ", value: 12, color: "#f59e0b" },
];

const provinceData = [
  { province: "ນະຄອນຫຼວງ", count: 28 },
  { province: "ສະຫວັນນະເຂດ", count: 22 },
  { province: "ຫຼວງພະບາງ", count: 18 },
  { province: "ຈຳປາສັກ", count: 15 },
  { province: "ຄຳມ່ວນ", count: 12 },
  { province: "ວຽງຈັນ", count: 10 },
  { province: "ຊຽງຂວາງ", count: 9 },
  { province: "ອັດຕະປື", count: 8 },
];

type MiningStatusType = "in-progress" | "not-started" | "stopped" | "completed";
type SalesStatusType = "both" | "domestic" | "export" | "none";
type LicenseStatusType =
  | "active"
  | "inactive"
  | "expired"
  | "expiring"
  | "suspended";

interface LicenseRow {
  id: number;
  licenseNo: string;
  company: string;
  type: string;
  mineral: string;
  province: string;
  area: string;
  issueDate: string;
  expiryDate: string;
  status: LicenseStatusType;
  miningStatus: MiningStatusType;
  miningDetail: { lo: string; en: string };
  totalMined: string;
  salesStatus: SalesStatusType;
  salesDetail: { lo: string; en: string };
  totalSold: string;
}

const licenses: LicenseRow[] = [
  {
    id: 1,
    licenseNo: "ML-2024-0042",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    type: "Mining",
    mineral: "ທອງຄຳ",
    province: "ສະຫວັນນະເຂດ",
    area: "1,250 ha",
    issueDate: "2024-01-15",
    expiryDate: "2029-01-14",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ເປີດບໍ່ 3 ຈຸດ, ກຳລັງຜະລິດ 850 ໂຕນ/ເດືອນ, ກົນຈັກໜັກ 12 ລຳ",
      en: "Mining active — 3 pits open, producing 850 T/month, 12 machines deployed",
    },
    totalMined: "18,500 T",
    salesStatus: "both",
    salesDetail: {
      lo: "ສົ່ງອອກ 14,200 ໂຕນ ໄປຈີນ + ຂາຍພາຍໃນ 2,800 ໂຕນ ໃຫ້ 3 ໂຮງງານ",
      en: "Exported 14,200 T to China + Domestic 2,800 T to 3 factories",
    },
    totalSold: "17,000 T",
  },
  {
    id: 2,
    licenseNo: "EX-2023-0128",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    type: "Exploration",
    mineral: "ທອງແດງ",
    province: "ຫຼວງພະບາງ",
    area: "3,800 ha",
    issueDate: "2023-06-01",
    expiryDate: "2025-05-31",
    status: "expiring",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ຢູ່ໃນຂັ້ນຕອນສຳຫຼວດ — ສຳເລັດການເຈາະສຳຫຼວດ 65%, ຍັງບໍ່ໄດ້ຮັບອະນຸຍາດຂຸດຄົ້ນ",
      en: "Exploration phase — 65% drilling complete, mining permit not yet granted",
    },
    totalMined: "0 T",
    salesStatus: "none",
    salesDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ຢູ່ໃນໄລຍະສຳຫຼວດ, ບໍ່ທັນມີຜະລິດຕະພັນ",
      en: "No sales — still in exploration phase, no product available",
    },
    totalSold: "0 T",
  },
  {
    id: 3,
    licenseNo: "ML-2022-0085",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    type: "Mining",
    mineral: "ທອງຄຳ",
    province: "ຄຳມ່ວນ",
    area: "2,100 ha",
    issueDate: "2022-03-20",
    expiryDate: "2027-03-19",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ເປີດ 5 ຈຸດ, ກຳລັງຜະລິດ 1,200 ໂຕນ/ເດືອນ, ລະບົບອັດຕະໂນມັດ",
      en: "Mining active — 5 pits open, producing 1,200 T/month, automated systems",
    },
    totalMined: "42,000 T",
    salesStatus: "export",
    salesDetail: {
      lo: "ສົ່ງອອກ 38,500 ໂຕນ ໄປຫວຽດນາມ ແລະ ເກົາຫຼີໃຕ້ — ສັນຍາລະຍະຍາວ",
      en: "Exported 38,500 T to Vietnam & South Korea — long-term contracts",
    },
    totalSold: "38,500 T",
  },
  {
    id: 4,
    licenseNo: "PR-2024-0015",
    company: "ບໍລິສັດ ເອໄອດີຊີ",
    type: "Processing",
    mineral: "ແຮ່ດີບຸກ",
    province: "ນະຄອນຫຼວງ",
    area: "150 ha",
    issueDate: "2024-08-10",
    expiryDate: "2024-08-09",
    status: "expired",
    miningStatus: "stopped",
    miningDetail: {
      lo: "ຢຸດດຳເນີນງານ — ໃບອະນຸຍາດໝົດອາຍຸ ຕັ້ງແຕ່ 09/08/2024, ກົນຈັກໜັກຖືກລັອກ, ກຳລັງຂໍຕໍ່ໃບອະນຸຍາດ",
      en: "Operations halted — License expired 09/08/2024, machinery locked, renewal application pending",
    },
    totalMined: "3,200 T",
    salesStatus: "domestic",
    salesDetail: {
      lo: "ຂາຍພາຍໃນ 2,850 ໂຕນ ໃຫ້ 2 ໂຮງງານໃນວຽງຈັນ — ຫຼັງໝົດອາຍຸບໍ່ອະນຸຍາດຂາຍ",
      en: "Domestic 2,850 T to 2 factories in Vientiane — sales prohibited after expiry",
    },
    totalSold: "2,850 T",
  },
  {
    id: 5,
    licenseNo: "TR-2025-0033",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ",
    type: "Trading",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ສະຫວັນນະເຂດ",
    area: "800 ha",
    issueDate: "2025-02-01",
    expiryDate: "2026-01-31",
    status: "active",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ໃບອະນຸຍາດຄ້າຂາຍ — ບໍ່ມີການຂຸດຄົ້ນ, ຊື້ແຮ່ຈາກຜູ້ຜະລິດ ແລະ ສົ່ງຂາຍຕໍ່",
      en: "Trading license — No mining, purchases ore from producers and resells",
    },
    totalMined: "0 T",
    salesStatus: "both",
    salesDetail: {
      lo: "ຊື້-ຂາຍ 12,500 ໂຕນ: ສົ່ງອອກ 9,200 ໂຕນ ໄປໄທ + ພາຍໃນ 3,300 ໂຕນ",
      en: "Traded 12,500 T: Exported 9,200 T to Thailand + Domestic 3,300 T",
    },
    totalSold: "12,500 T",
  },
  {
    id: 6,
    licenseNo: "ML-2023-0067",
    company: "ບໍລິສັດ ວິຈິດ ມາຍນິ້ງ",
    type: "Mining",
    mineral: "ຖ່ານຫີນ",
    province: "ຊຽງຂວາງ",
    area: "4,500 ha",
    issueDate: "2023-04-12",
    expiryDate: "2028-04-11",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ເປີດ 2 ຈຸດ, ຜະລິດ 2,800 ໂຕນ/ເດືອນ, ແຮງງານ 145 ຄົນ",
      en: "Mining active — 2 pits, producing 2,800 T/month, 145 workers",
    },
    totalMined: "67,200 T",
    salesStatus: "both",
    salesDetail: {
      lo: "ສົ່ງອອກ 45,000 ໂຕນ ໄປຫວຽດນາມ + ຂາຍພາຍໃນ 18,500 ໂຕນ ໃຫ້ 5 ໂຮງງານໄຟຟ້າ",
      en: "Exported 45,000 T to Vietnam + Domestic 18,500 T to 5 power plants",
    },
    totalSold: "63,500 T",
  },
  {
    id: 7,
    licenseNo: "ML-2021-0019",
    company: "ບໍລິສັດ ສີສະຫວ່າງ ແຮ່ທາດ",
    type: "Mining",
    mineral: "ທອງແດງ",
    province: "ຈຳປາສັກ",
    area: "1,800 ha",
    issueDate: "2021-09-05",
    expiryDate: "2026-09-04",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 1 ຈຸດ, ຜະລິດ 450 ໂຕນ/ເດືອນ, ເລີ່ມດຳເນີນງານ ຕ.ລ. 2022",
      en: "Mining active — 1 pit, producing 450 T/month, operations started Oct 2022",
    },
    totalMined: "12,600 T",
    salesStatus: "export",
    salesDetail: {
      lo: "ສົ່ງອອກ 11,200 ໂຕນ ໄປໄທ ຜ່ານດ່ານວັງເຕົ່າ — ສັນຍາ 3 ປີ",
      en: "Exported 11,200 T to Thailand via Vangtao checkpoint — 3-year contract",
    },
    totalSold: "11,200 T",
  },
  {
    id: 8,
    licenseNo: "ML-2024-0098",
    company: "ບໍລິສັດ ຄຳລາວ ມາຍນິ້ງ",
    type: "Mining",
    mineral: "ທອງຄຳ",
    province: "ອັດຕະປື",
    area: "950 ha",
    issueDate: "2024-06-20",
    expiryDate: "2029-06-19",
    status: "active",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ກຳລັງກະກຽມ — ສຳເລັດ EIA ແລ້ວ, ກຳລັງສ້າງເສັ້ນທາງເຂົ້າບໍ່ ແລະ ຕິດຕັ້ງກົນຈັກໜັກ, ຄາດເລີ່ມ Q2/2025",
      en: "Preparation — EIA completed, building access road & installing equipment, expected start Q2/2025",
    },
    totalMined: "0 T",
    salesStatus: "none",
    salesDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ຍັງບໍ່ມີຜະລິດຕະພັນ, ກຳລັງກະກຽມການຂຸດຄົ້ນ",
      en: "No sales — no product yet, preparing mining operations",
    },
    totalSold: "0 T",
  },
  {
    id: 9,
    licenseNo: "ML-2020-0055",
    company: "ບໍລິສັດ ພູຄຳ ແຮ່ທາດ",
    type: "Mining",
    mineral: "ບ໋ອກໄຊ",
    province: "ສະຫວັນນະເຂດ",
    area: "6,200 ha",
    issueDate: "2020-11-01",
    expiryDate: "2025-10-31",
    status: "expiring",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 4 ຈຸດ, ຜະລິດ 5,500 ໂຕນ/ເດືອນ, ແຮງງານ 280 ຄົນ, ໃບອະນຸຍາດໃກ້ໝົດອາຍຸ",
      en: "Mining active — 4 pits, 5,500 T/month, 280 workers, license expiring soon",
    },
    totalMined: "264,000 T",
    salesStatus: "both",
    salesDetail: {
      lo: "ສົ່ງອອກ 220,000 ໂຕນ ໄປຈີນ + ພາຍໃນ 35,000 ໂຕນ ໃຫ້ 4 ໂຮງງານ",
      en: "Exported 220,000 T to China + Domestic 35,000 T to 4 factories",
    },
    totalSold: "255,000 T",
  },
  {
    id: 10,
    licenseNo: "ML-2022-0041",
    company: "ບໍລິສັດ ເຊກອງ ມາຍນິ້ງ",
    type: "Mining",
    mineral: "ຫີນກາວ",
    province: "ຄຳມ່ວນ",
    area: "2,400 ha",
    issueDate: "2022-07-15",
    expiryDate: "2027-07-14",
    status: "suspended",
    miningStatus: "stopped",
    miningDetail: {
      lo: "ຖືກໂຈະ — ພົບການລະເມີດມາດຕະການສິ່ງແວດລ້ອມ, ຄຳສັ່ງໂຈະ ເລກທີ 245/2024, ລໍຖ້າແກ້ໄຂ",
      en: "Suspended — Environmental violations detected, Order #245/2024, awaiting remediation",
    },
    totalMined: "28,400 T",
    salesStatus: "domestic",
    salesDetail: {
      lo: "ຂາຍພາຍໃນ 25,600 ໂຕນ ໃຫ້ ໂຮງງານຊີມັງ 3 ແຫ່ງ — ຫຼັງໂຈະບໍ່ອະນຸຍາດຂາຍ",
      en: "Domestic 25,600 T to 3 cement factories — sales halted after suspension",
    },
    totalSold: "25,600 T",
  },
  {
    id: 11,
    licenseNo: "EX-2024-0155",
    company: "ບໍລິສັດ ຫຼວງພະບາງ ແຮ່ທາດ",
    type: "Exploration",
    mineral: "ແຮ່ສັງກະສີ",
    province: "ຫຼວງພະບາງ",
    area: "5,100 ha",
    issueDate: "2024-02-10",
    expiryDate: "2026-02-09",
    status: "active",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ຢູ່ໃນຂັ້ນຕອນສຳຫຼວດ — ສຳເລັດການເກັບຕົວຢ່າງ 40%, ທົດສອບທາງທໍລະນີ, ຍັງບໍ່ຮູ້ປະລິມານແຮ່",
      en: "Exploration phase — 40% sampling complete, geological testing, ore volume unknown",
    },
    totalMined: "0 T",
    salesStatus: "none",
    salesDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ຢູ່ໃນຂັ້ນຕອນສຳຫຼວດ, ບໍ່ມີຜະລິດຕະພັນ",
      en: "No sales — exploration phase, no product available",
    },
    totalSold: "0 T",
  },
  {
    id: 12,
    licenseNo: "ML-2019-0012",
    company: "ບໍລິສັດ ລາວ ມິນີງ ກຣຸບ",
    type: "Mining",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ນະຄອນຫຼວງ",
    area: "3,200 ha",
    issueDate: "2019-05-20",
    expiryDate: "2024-05-19",
    status: "expired",
    miningStatus: "completed",
    miningDetail: {
      lo: "ສຳເລັດການຂຸດຄົ້ນ — ປິດບໍ່ ແລະ ຟື້ນຟູພື້ນທີ່ຕາມແຜນ, ແຮ່ທາດໝົດ ຕາມການປະເມີນ",
      en: "Mining completed — Pit closed & land rehabilitation per plan, ore depleted",
    },
    totalMined: "185,000 T",
    salesStatus: "both",
    salesDetail: {
      lo: "ສົ່ງອອກ 152,000 ໂຕນ ໄປຈີນ ແລະ ຫວຽດນາມ + ພາຍໃນ 28,000 ໂຕນ",
      en: "Exported 152,000 T to China & Vietnam + Domestic 28,000 T",
    },
    totalSold: "180,000 T",
  },
  {
    id: 13,
    licenseNo: "ML-2023-0102",
    company: "ບໍລິສັດ ຊຽງຂວາງ ແຮ່ທາດ",
    type: "Mining",
    mineral: "ແຮ່ເຫຼັກ",
    province: "ຊຽງຂວາງ",
    area: "1,600 ha",
    issueDate: "2023-08-01",
    expiryDate: "2028-07-31",
    status: "inactive",
    miningStatus: "not-started",
    miningDetail: {
      lo: "ບໍ່ເຄື່ອນໄຫວ — ໄດ້ຮັບໃບອະນຸຍາດ 1 ປີ ແຕ່ບໍ່ມີກິດຈະກຳໃດໆ, ບໍ່ສ້າງໂຄງສ້າງພື້ນຖານ",
      en: "Inactive — License granted 1 year ago but no activity, no infrastructure built",
    },
    totalMined: "0 T",
    salesStatus: "none",
    salesDetail: {
      lo: "ຍັງບໍ່ມີການຂາຍ — ບໍ່ມີກິດຈະກຳການຂຸດຄົ້ນ ຫຼື ການຜະລິດ",
      en: "No sales — no mining or production activity",
    },
    totalSold: "0 T",
  },
  {
    id: 14,
    licenseNo: "PR-2023-0044",
    company: "ບໍລິສັດ ອັດຕະປື ມາຍນິ້ງ",
    type: "Processing",
    mineral: "ໂພແທດ",
    province: "ອັດຕະປື",
    area: "320 ha",
    issueDate: "2023-11-15",
    expiryDate: "2028-11-14",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງແປຮູບ — ໂຮງງານແປຮູບ KCl ເປີດດຳເນີນງານ, ກຳລັງຜະລິດ 3,000 ໂຕນ/ເດືອນ",
      en: "Processing active — KCl plant operational, producing 3,000 T/month",
    },
    totalMined: "54,000 T",
    salesStatus: "export",
    salesDetail: {
      lo: "ສົ່ງອອກ 48,000 ໂຕນ ໄປໄທ ແລະ ຫວຽດນາມ — ສັນຍາສົ່ງມອບປະຈຳ",
      en: "Exported 48,000 T to Thailand & Vietnam — regular delivery contracts",
    },
    totalSold: "48,000 T",
  },
  {
    id: 15,
    licenseNo: "ML-2024-0112",
    company: "ບໍລິສັດ ສະຫວັນນະເຂດ ແຮ່ທາດ",
    type: "Mining",
    mineral: "ຖ່ານຫີນ",
    province: "ສະຫວັນນະເຂດ",
    area: "3,800 ha",
    issueDate: "2024-03-01",
    expiryDate: "2029-02-28",
    status: "active",
    miningStatus: "in-progress",
    miningDetail: {
      lo: "ກຳລັງຂຸດຄົ້ນ — ບໍ່ 2 ຈຸດ, ຜະລິດ 1,800 ໂຕນ/ເດືອນ, ເລີ່ມດຳເນີນງານ ກ.ລ. 2024",
      en: "Mining active — 2 pits, producing 1,800 T/month, operations started Jul 2024",
    },
    totalMined: "14,400 T",
    salesStatus: "domestic",
    salesDetail: {
      lo: "ຂາຍພາຍໃນ 12,000 ໂຕນ ໃຫ້ 2 ໂຮງງານໄຟຟ້າໃນ ສະຫວັນນະເຂດ ແລະ ຄຳມ່ວນ",
      en: "Domestic 12,000 T to 2 power plants in Savannakhet & Khammouane",
    },
    totalSold: "12,000 T",
  },
];

export function MiningLicensePage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  // showStatusDropdown removed — SearchableDropdown now handles its own
  // open/close state for the status filter overlay.
  const [filterActive, setFilterActive] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [localLicenses, setLocalLicenses] = useState<LicenseRow[]>(licenses);
  const [addForm, setAddForm] = useState({
    licenseNo: "",
    company: "",
    type: "Mining",
    mineral: "ທອງຄຳ",
    province: "ວຽງຈັນ",
    area: "",
    issueDate: "",
    expiryDate: "",
  });
  const handleAddLicense = useCallback(() => {
    if (!addForm.licenseNo || !addForm.company || !addForm.issueDate) return;
    const newRow: LicenseRow = {
      id: Date.now(),
      licenseNo: addForm.licenseNo,
      company: addForm.company,
      type: addForm.type,
      mineral: addForm.mineral,
      province: addForm.province,
      area: addForm.area || "N/A",
      issueDate: addForm.issueDate,
      expiryDate: addForm.expiryDate,
      status: "active",
      miningStatus: "not-started",
      miningDetail: { lo: "ຫາກໍ່ອອກໃບອະນຸຍາດ", en: "Newly issued" },
      totalMined: "0 T",
      salesStatus: "none",
      salesDetail: { lo: "ຍັງບໍ່ມີການຂາຍ", en: "No sales yet" },
      totalSold: "0 T",
    };
    setLocalLicenses((prev) => [newRow, ...prev]);
    setAddForm({ licenseNo: "", company: "", type: "Mining", mineral: "ທອງຄຳ", province: "ວຽງຈັນ", area: "", issueDate: "", expiryDate: "" });
    setAddOpen(false);
  }, [addForm]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(ML_PAGE_SIZE);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLButtonElement>(null);
  const [showColSet, setShowColSet] = useState(false);
  const [colVis, setColVis] = useState({
    mineral: true,
    province: true,
    type: true,
    expiryDate: true,
    status: true,
    miningStatus: true,
    salesStatus: true,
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
    { value: "inactive", label: t(labels.inactive, language) },
    { value: "expired", label: t(labels.expired, language) },
    { value: "expiring", label: t(labels.pendingRenewal, language) },
    { value: "suspended", label: t(labels.suspended, language) },
  ];

  const filteredLicenses = useMemo(
    () =>
      localLicenses.filter((lic) => {
        const matchSearch =
          searchTerm === "" ||
          normalizeSearchText(lic.company).includes(normalizeSearchText(searchTerm)) ||
          normalizeSearchText(lic.licenseNo).includes(normalizeSearchText(searchTerm)) ||
          lic.mineral.includes(searchTerm);
        const matchStatus = statusFilter === "" || lic.status === statusFilter;
        return matchSearch && matchStatus;
      }),
    [localLicenses, searchTerm, statusFilter],
  );

  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filteredLicenses.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);
  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter, pageSize]);
  const pagedLicenses = isShowAll
    ? filteredLicenses
    : filteredLicenses.slice((page - 1) * pageSize, page * pageSize);
  const pagedIds = pagedLicenses.map((l) => l.id);
  const bulkSel = useBulkSelection<number>();
  const allVisibleSelected =
    pagedIds.length > 0 && pagedIds.every((id) => bulkSel.selected.has(id));
  const someVisibleSelected =
    pagedIds.some((id) => bulkSel.selected.has(id)) && !allVisibleSelected;
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const { toast: mlToast } = useToast();
  const hasActiveFilters = searchTerm.trim().length > 0 || statusFilter !== "";

  const activeCount = localLicenses.filter((l) => l.status === "active").length;
  const inactiveCount = localLicenses.filter(
    (l) => l.status === "inactive" || l.status === "suspended",
  ).length;
  const expiredCount = localLicenses.filter((l) => l.status === "expired").length;
  const expiringCount = localLicenses.filter((l) => l.status === "expiring").length;

  const statCards = [
    {
      id: "total",
      label: t(labels.totalLicenses, language),
      value: String(licenses.length),
      sub: `+5 Q4`,
      icon: FileTextIcon,
      color: "bg-[#eef2ff] dark:bg-[#312e81]/30",
      iconColor: "text-[#4f46e5]",
    },
    {
      id: "active",
      label: t(labels.active, language),
      value: String(activeCount),
      sub: `${((activeCount / licenses.length) * 100).toFixed(0)}%`,
      icon: CheckCircleIcon,
      color: "bg-[#f0fdf4] dark:bg-[#064e3b]/30",
      iconColor: "text-[#16a34a]",
    },
    {
      id: "expired",
      label: t(labels.expired, language),
      value: String(expiredCount),
      sub: `${((expiredCount / licenses.length) * 100).toFixed(0)}%`,
      icon: AlertTriangleIcon,
      color: "bg-[#fef2f2] dark:bg-[#7f1d1d]/30",
      iconColor: "text-[#dc2626]",
    },
    {
      id: "pending",
      label: t(labels.pendingRenewal, language),
      value: String(expiringCount),
      sub: `${((expiringCount / licenses.length) * 100).toFixed(0)}%`,
      icon: ClockIcon,
      color: "bg-[#fff7ed] dark:bg-[#78350f]/30",
      iconColor: "text-[#d97706]",
    },
  ];

  const getStatusBadge = (status: LicenseStatusType) => {
    const map: Record<
      LicenseStatusType,
      {
        label: { lo: string; en: string };
        variant: "default" | "destructive" | "secondary" | "outline";
      }
    > = {
      active: { label: labels.active, variant: "default" },
      inactive: { label: labels.inactive, variant: "outline" },
      expired: { label: labels.expired, variant: "destructive" },
      expiring: { label: labels.pendingRenewal, variant: "secondary" },
      suspended: { label: labels.suspended, variant: "destructive" },
    };
    const entry = map[status];
    return (
      <Badge
        variant={entry.variant}
        data-testid={`badge-license-status-${status}`}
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
    };
    const labelMap: Record<MiningStatusType, { lo: string; en: string }> = {
      "in-progress": labels.miningInProgress,
      "not-started": labels.miningNotStarted,
      stopped: labels.miningStopped,
      completed: labels.miningCompleted,
    };
    const iconMap: Record<MiningStatusType, typeof PickaxeIcon> = {
      "in-progress": PickaxeIcon,
      "not-started": ClockIcon,
      stopped: XCircleIcon,
      completed: CheckCircleIcon,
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

  const getSalesBadge = (status: SalesStatusType) => {
    const colorMap: Record<SalesStatusType, string> = {
      both: "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]",
      domestic: "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]",
      export: "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]",
      none: "bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348]",
    };
    const labelMap: Record<SalesStatusType, { lo: string; en: string }> = {
      both: labels.salesBoth,
      domestic: labels.salesDomestic,
      export: labels.salesExport,
      none: labels.salesNotStarted,
    };
    const iconMap: Record<SalesStatusType, typeof TruckIcon> = {
      both: TruckIcon,
      domestic: TruckIcon,
      export: TruckIcon,
      none: ClockIcon,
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
      data-testid="mining-license-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-license"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbLicense, language)}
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
              data-testid="button-add-license"
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>{language === "lo" ? "ເພີ່ມໃບອະນຸຍາດ" : "+ Add New"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-stat-${card.id}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {card.label}
                  </p>
                  <p className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9]">
                    {card.value}
                  </p>
                  <p className="text-xs text-[#94a3b8]">{card.sub}</p>
                </div>
                <div className={`p-3 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-license-by-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.licenseByType, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={licenseTypeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  dataKey="value"
                  nameKey={language === "lo" ? "lo" : "name"}
                  label
                >
                  {licenseTypeData.map((entry, idx) => (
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
            data-testid="chart-license-by-province"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.licenseByProvince, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={provinceData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis
                  dataKey="province"
                  type="category"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  width={110}
                />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
          data-testid="table-licenses"
        >
          {/* Toolbar — matches /master-data activities tab: search + status overlay
              + clear, with bulk-action-bar swap when rows are selected. Columns
              toggle + CSV download sit on the right. */}
          {bulkSel.selected.size > 0 ? (
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <BulkActionBar
                count={bulkSel.selected.size}
                onCancel={() => bulkSel.clear()}
                onDelete={() => setShowBulkDeleteConfirm(true)}
                itemLabelLao="ໃບອະນຸຍາດ"
                itemLabelEn="licenses"
              />
            </div>
          ) : (
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap flex-1">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setFilterActive(true);
                    }}
                    placeholder={t(labels.search, language)}
                    className="w-full bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg pl-9 pr-3 h-9 text-xs text-[#1e293b] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    data-testid="input-search-license"
                  />
                </div>
                <div className="w-[200px]">
                  <SearchableDropdown
                    value={statusFilter}
                    onChange={(v) => {
                      setStatusFilter(v);
                      setFilterActive(true);
                    }}
                    options={statusOptions.map((o) => ({
                      value: o.value,
                      label: o.label,
                    }))}
                    placeholder={t(labels.filterByStatus, language)}
                    data-testid="dropdown-status-button"
                  />
                </div>
                {(searchTerm || statusFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("");
                      setFilterActive(false);
                    }}
                    className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] hover:border-[#fecaca] text-xs transition-colors"
                    data-testid="button-clear"
                  >
                    <XIcon className="w-3.5 h-3.5" />
                    {t(labels.clear, language)}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative" ref={colSetRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                    onClick={() => setShowColSet((p) => !p)}
                  >
                    <SlidersHorizontalIcon className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                    </span>
                  </Button>
                  {showColSet && (
                    <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                      {(
                        [
                          "mineral",
                          "province",
                          "type",
                          "expiryDate",
                          "status",
                          "miningStatus",
                          "salesStatus",
                        ] as const
                      ).map((key) => (
                        <button
                          key={key}
                          onClick={() =>
                            setColVis((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <span className="text-sm text-[#1e293b] dark:text-white">
                            {isEn
                              ? {
                                  mineral: "Mineral",
                                  province: "Province",
                                  type: "Type",
                                  expiryDate: "Expiry",
                                  status: "Status",
                                  miningStatus: "Mining",
                                  salesStatus: "Sales",
                                }[key]
                              : {
                                  mineral: "ແຮ່ທາດ",
                                  province: "ແຂວງ",
                                  type: "ປະເພດ",
                                  expiryDate: "ໝົດອາຍຸ",
                                  status: "ສະຖານະ",
                                  miningStatus: "ການຂຸດຄົ້ນ",
                                  salesStatus: "ການຂາຍ",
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
                    const headers = ["#", t(labels.licenseNo, language)];
                    const csv = headers.join(",") + "\n";
                    const blob = new Blob([csv], {
                      type: "text/csv;charset=utf-8;",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "mining_licenses.csv";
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
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead>
                <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                  <th className="py-3 px-3 w-10">
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      ariaLabel={isEn ? "Select all" : "ເລືອກທັງໝົດ"}
                      onChange={() => {
                        if (allVisibleSelected) {
                          pagedIds.forEach((id) => bulkSel.toggle(id));
                        } else {
                          pagedIds.forEach((id) => {
                            if (!bulkSel.selected.has(id)) bulkSel.toggle(id);
                          });
                        }
                      }}
                    />
                  </th>
                  <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                    {t(labels.licenseNo, language)}
                  </th>
                  <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                    {t(labels.company, language)}
                  </th>
                  {colVis.mineral && (
                    <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.mineral, language)}
                    </th>
                  )}
                  {colVis.province && (
                    <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.province, language)}
                    </th>
                  )}
                  {colVis.type && (
                    <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.type, language)}
                    </th>
                  )}
                  {colVis.expiryDate && (
                    <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.expiryDate, language)}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.status, language)}
                    </th>
                  )}
                  {colVis.miningStatus && (
                    <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.miningStatus, language)}
                    </th>
                  )}
                  {colVis.salesStatus && (
                    <th className="text-left py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                      {t(labels.salesStatus, language)}
                    </th>
                  )}
                  <th className="text-center py-3 px-3 text-[#374151] dark:text-[#94a3b8] font-semibold text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedLicenses.length === 0 && (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-10 text-center text-sm text-[#94a3b8] "
                    >
                      {isEn ? "No licenses found" : "ບໍ່ພົບຂໍ້ມູນ"}
                    </td>
                  </tr>
                )}
                {pagedLicenses.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={`border-t border-[#f1f5f9] dark:border-[#1e293b] align-top transition-colors ${bulkSel.selected.has(row.id) ? "bg-[#eef2ff] dark:bg-[#1e1b4b]" : "hover:bg-[#faf5ff] dark:hover:bg-[#16192a]"}`}
                    data-testid={`row-license-${row.id}`}
                  >
                    <td className="py-3 px-3 w-10">
                      <BulkCheckbox
                        checked={bulkSel.selected.has(row.id)}
                        onChange={() => bulkSel.toggle(row.id)}
                        ariaLabel={`Select ${row.licenseNo}`}
                      />
                    </td>
                    <td className="py-3 px-3 text-xs text-[#94a3b8]">
                      {isShowAll ? idx + 1 : (page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[#4f46e5] font-mono text-xs font-medium">
                        {row.licenseNo}
                      </span>
                      <div className="text-[10px] text-[#94a3b8] mt-0.5">
                        {formatNumber(row.area)}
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
                    {colVis.province && (
                      <td className="py-3 px-3 text-[#64748b] dark:text-[#94a3b8] text-xs">
                        {row.province}
                      </td>
                    )}
                    {colVis.type && (
                      <td className="py-3 px-3 text-xs">
                        <span className="text-[#64748b] dark:text-[#94a3b8]">
                          {typeNameMap[row.type]?.[language] || row.type}
                        </span>
                      </td>
                    )}
                    {colVis.expiryDate && (
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <CalendarIcon className="w-3 h-3 text-[#94a3b8]" />
                          <span className="text-[#64748b] dark:text-[#94a3b8] text-xs">
                            {row.expiryDate}
                          </span>
                        </div>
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
                            <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-tight max-w-[220px]">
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
                    {colVis.salesStatus && (
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          {getSalesBadge(row.salesStatus)}
                          <div className="flex items-start gap-1 mt-1">
                            <InfoIcon className="w-3 h-3 text-[#94a3b8] shrink-0 mt-0.5" />
                            <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-tight max-w-[220px]">
                              {t(row.salesDetail, language)}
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
                          <span className="">ເບິ່ງ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">ແກ້ໄຂ</span>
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
          {/* MTS standard pagination footer */}
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
              <span>
                {isEn
                  ? `Showing ${filteredLicenses.length === 0 ? 0 : isShowAll ? 1 : (page - 1) * pageSize + 1}-${isShowAll ? filteredLicenses.length : Math.min(page * pageSize, filteredLicenses.length)} of ${filteredLicenses.length}`
                  : `ສະແດງ ${filteredLicenses.length === 0 ? 0 : isShowAll ? 1 : (page - 1) * pageSize + 1}-${isShowAll ? filteredLicenses.length : Math.min(page * pageSize, filteredLicenses.length)} ຈາກ ${filteredLicenses.length}`}
              </span>
              <span className="text-[#cbd5e1]">|</span>
              <div className="flex items-center gap-2">
                <span>{isEn ? "Per page" : "ຕໍ່ໜ້າ"}</span>
                <button
                  ref={pageSizeRef}
                  onClick={() => setShowPageSizeMenu((v) => !v)}
                  className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2e2e3e] bg-white dark:bg-[#1a1d2e] text-xs text-[#1e293b] dark:text-[#e2e8f0] hover:border-[#cbd5e1]"
                >
                  <span>{isShowAll ? (isEn ? "All" : "ທັງໝົດ") : pageSize}</span>
                  <ChevronDownIcon className="size-3.5 text-[#94a3b8]" />
                </button>
                <AnchoredDropdown
                  open={showPageSizeMenu}
                  anchorRef={pageSizeRef}
                  onClose={() => setShowPageSizeMenu(false)}
                  placement="up"
                >
                  <div className="min-w-[120px] py-1">
                    {[10, 30, 50, 0].map((size) => (
                      <button
                        key={size}
                        onClick={() => {
                          setPageSize(size);
                          setShowPageSizeMenu(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] text-left"
                      >
                        <span>
                          {size === 0 ? (isEn ? "All" : "ທັງໝົດ") : size}
                        </span>
                        {pageSize === size && (
                          <CheckIcon className="size-3.5 text-[#4f46e5]" />
                        )}
                      </button>
                    ))}
                  </div>
                </AnchoredDropdown>
              </div>
            </div>
            {!isShowAll && totalPages > 1 && (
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
                {buildMLPages(totalPages, page).map((pg, i) =>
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
            )}
          </div>
        </div>
      </div>

      {/* ====== Add License Dialog ====== */}
      {addOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setAddOpen(false)}>
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-lg mx-4 p-6 border border-[#e2e8f0] dark:border-[#2d3348]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                {isEn ? "Add New Mining License" : "ເພີ່ມໃບອະນຸຍາດຂຸດຄ້ນໃຫມ່"}
              </h2>
              <button onClick={() => setAddOpen(false)} className="text-[#94a3b8] hover:text-[#1e293b] dark:text-white dark:hover:text-white">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-[#64748b] mb-1 block">
                  {isEn ? "License No. *" : "ເລກທີໃບອະນຸຍາດ *"}
                </label>
                <input
                  type="text"
                  value={(addForm as any).licenseNo}
                  onChange={(e) => setAddForm({ ...addForm, licenseNo: e.target.value })}
                  placeholder="ML-2026-XXXX"
                  className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
                />
              </div>
              <div>
                <label className="text-xs text-[#64748b] mb-1 block">
                  {isEn ? "Company Name *" : "ຊື່ບໍລິສັດ *"}
                </label>
                <CompanyPicker
                  data-testid="picker-license-company"
                  value={(addForm as any).company}
                  onChange={(v) => setAddForm({ ...addForm, company: v })}
                  lang={isEn ? "en" : "lo"}
                />
              </div>
              {[
                { key: "area", lo: "ເນື້ອທີ່ (ha)", en: "Area (ha)", type: "text", placeholder: "e.g. 1,000 ha" },
                { key: "issueDate", lo: "ວັນທີອອກ *", en: "Issue Date *", type: "date", placeholder: "" },
                { key: "expiryDate", lo: "ວັນຫມົດອາຍຸ", en: "Expiry Date", type: "date", placeholder: "" },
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
              <button onClick={handleAddLicense} className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold flex items-center gap-2">
                <PlusIcon className="w-4 h-4" />
                {isEn ? "Save License" : "ບັນທຶກ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirm */}
      {showBulkDeleteConfirm && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setShowBulkDeleteConfirm(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 border border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="size-10 rounded-full bg-[#fef2f2] flex items-center justify-center shrink-0">
                <Trash2Icon className="size-5 text-[#dc2626]" />
              </div>
              <div>
                <h3 className="font-semibold text-[#1e293b] dark:text-white mb-1">
                  {isEn ? "Confirm delete" : "ຢືນຢັນການລົບ"}
                </h3>
                <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {isEn
                    ? `Delete ${bulkSel.selected.size} license(s)?`
                    : `ລົບ ${bulkSel.selected.size} ໃບອະນຸຍາດ?`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBulkDeleteConfirm(false)}
              >
                {isEn ? "Cancel" : "ຍົກເລີກ"}
              </Button>
              <Button
                className="bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                onClick={() => {
                  const ids = Array.from(bulkSel.selected);
                  setLocalLicenses((prev) =>
                    prev.filter((l) => !ids.includes(l.id)),
                  );
                  mlToast({
                    title: isEn ? "Deleted" : "ລົບແລ້ວ",
                    description: isEn
                      ? `${ids.length} license(s)`
                      : `${ids.length} ໃບອະນຸຍາດ`,
                  });
                  bulkSel.clear();
                  setShowBulkDeleteConfirm(false);
                }}
              >
                {isEn ? "Delete" : "ລົບ"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
