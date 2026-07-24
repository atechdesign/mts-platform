import { CompanyAvatar } from "@/components/CompanyAvatar";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DollarSignIcon,
  GlobeIcon,
  ActivityIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ClockIcon,
  BuildingIcon,
  FlagIcon,
  ShoppingCartIcon,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import goldImg from "@assets/minerals/gold.png";
import copperImg from "@assets/minerals/copper.png";
import ironImg from "@assets/minerals/iron.png";
import coalImg from "@assets/minerals/coal.png";
import tinImg from "@assets/minerals/tin.png";
import bauxiteImg from "@assets/minerals/bauxite.png";
import zincImg from "@assets/minerals/zinc.png";

const mineralImageMap: Record<string, string> = {
  ຄຳ: goldImg,
  Gold: goldImg,
  ທອງແດງ: copperImg,
  Copper: copperImg,
  ແຮ່ເຫຼັກ: ironImg,
  "Iron Ore": ironImg,
  ຖ່ານຫີນ: coalImg,
  Coal: coalImg,
  ດີບຸກ: tinImg,
  Tin: tinImg,
  ສັງກະສີ: zincImg,
  Zinc: zincImg,
  ບ໋ອກໄຊ: bauxiteImg,
  Bauxite: bauxiteImg,
  ໂພແທສ: goldImg,
  Potash: goldImg,
  ຢິບຊຽມ: ironImg,
  Gypsum: ironImg,
};

function MineralImage({ name, size = 24 }: { name: string; size?: number }) {
  const src = mineralImageMap[name];
  if (!src)
    return (
      <div
        className="rounded-full bg-[#e2e8f0] dark:bg-[#334155] shrink-0 flex items-center justify-center text-[10px] font-bold text-[#64748b]"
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
  pageTitle: { lo: "ພາບລວມການຂາຍ", en: "Sales Overview" },
  pageDesc: {
    lo: "ພາບລວມຂໍ້ມູນ ແລະ ຕົວຊີ້ວັດການຂາຍ ທັງພາຍໃນ ແລະ ພາຍນອກປະເທດ",
    en: "Sales data overview and performance indicators for domestic and export markets",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbSales: { lo: "ພາບລວມການຂາຍ", en: "Sales Overview" },
  totalSales: { lo: "ມູນຄ່າຂາຍລວມ", en: "Total Sales Value" },
  domesticSales: { lo: "ຂາຍໃນປະເທດ", en: "Domestic Sales" },
  exportSales: { lo: "ຂາຍສົ່ງອອກ", en: "Export Sales" },
  monthlyTransactions: { lo: "ທຸລະກຳລາຍເດືອນ", en: "Monthly Transactions" },
  salesTrend: {
    lo: "ແນວໂນ້ມການຂາຍລາຍເດືອນ",
    en: "Monthly Sales Trend (Domestic vs Export)",
  },
  salesByMineral: { lo: "ການຂາຍຕາມປະເພດແຮ່ທາດ", en: "Sales by Mineral Type" },
  topBuyers: { lo: "ຜູ້ຊື້ອັນດັບຕົ້ນ", en: "Top Buyers" },
  recentTransactions: { lo: "ທຸລະກຳຫຼ້າສຸດ", en: "Recent Transactions" },
  buyer: { lo: "ຜູ້ຊື້", en: "Buyer" },
  country: { lo: "ປະເທດ", en: "Country" },
  volume: { lo: "ປະລິມານ", en: "Volume" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  province: { lo: "ແຂວງ", en: "Province" },
  date: { lo: "ວັນທີ", en: "Date" },
  type: { lo: "ປະເພດ", en: "Type" },
  status: { lo: "ສະຖານະ", en: "Status" },
  domestic: { lo: "ພາຍໃນ", en: "Domestic" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  completed: { lo: "ສຳເລັດ", en: "Completed" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  inTransit: { lo: "ກຳລັງຂົນສົ່ງ", en: "In Transit" },
  rank: { lo: "ລຳດັບ", en: "Rank" },
  transactionId: { lo: "ລະຫັດທຸລະກຳ", en: "ID" },
  yoy: { lo: "ປີຕໍ່ປີ", en: "YoY" },
  foreignExporters: { lo: "ຜູ້ສົ່ງອອກຕ່າງປະເທດ", en: "Foreign Exporters" },
  domesticBuyers: { lo: "ຜູ້ຊື້ພາຍໃນ", en: "Domestic Buyers" },
  companies: { lo: "ລາຍ", en: "companies" },
  avgPriceByProduct: {
    lo: "ລາຄາສະເລ່ຍຕໍ່ສິນຄ້າ (USD/ໂຕນ)",
    en: "Average Price by Product (USD/Ton)",
  },
  product: { lo: "ສິນຄ້າ", en: "Product" },
  avgPrice: { lo: "ລາຄາສະເລ່ຍ", en: "Avg Price" },
  currentPrice: { lo: "ລາຄາປັດຈຸບັນ", en: "Current Price" },
  change: { lo: "ການປ່ຽນແປງ", en: "Change" },
  unit: { lo: "ໜ່ວຍ", en: "Unit" },
  pendingReason: { lo: "ລາຍລະອຽດສະຖານະ", en: "Status Detail" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const mineralNameMap: Record<string, { lo: string; en: string }> = {
  Gold: { lo: "ຄຳ", en: "Gold" },
  Copper: { lo: "ທອງແດງ", en: "Copper" },
  "Iron Ore": { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
  Potash: { lo: "ໂພແທສ", en: "Potash" },
  Tin: { lo: "ດີບຸກ", en: "Tin" },
  Gypsum: { lo: "ຢິບຊຽມ", en: "Gypsum" },
};

const countryNameMap: Record<string, { lo: string; en: string }> = {
  China: { lo: "ຈີນ", en: "China" },
  Vietnam: { lo: "ຫວຽດນາມ", en: "Vietnam" },
  Thailand: { lo: "ໄທ", en: "Thailand" },
  "South Korea": { lo: "ເກົາຫຼີໃຕ້", en: "South Korea" },
  Japan: { lo: "ຍີ່ປຸ່ນ", en: "Japan" },
  Laos: { lo: "ລາວ", en: "Laos" },
  Domestic: { lo: "ພາຍໃນ", en: "Domestic" },
};

const buyerNameMap: Record<string, { lo: string; en: string }> = {
  "China Mineral Corp": { lo: "ບໍລິສັດແຮ່ທາດຈີນ", en: "China Mineral Corp" },
  "Vietnam Steel Ltd": {
    lo: "ບໍລິສັດເຫຼັກກ້າຫວຽດນາມ",
    en: "Vietnam Steel Ltd",
  },
  "Thai Resources Co": { lo: "ບໍລິສັດຊັບພະຍາກອນໄທ", en: "Thai Resources Co" },
  "Lao Construction JSC": {
    lo: "ບໍລິສັດກໍ່ສ້າງລາວ",
    en: "Lao Construction JSC",
  },
  "Korea Mining Inc": { lo: "ບໍລິສັດບໍ່ແຮ່ເກົາຫຼີ", en: "Korea Mining Inc" },
  "Shanghai Metals": { lo: "ໂລຫະຊຽງໄຮ້", en: "Shanghai Metals" },
  "Hanoi Import Co": { lo: "ບໍລິສັດນຳເຂົ້າຮ່າໂນ້ຍ", en: "Hanoi Import Co" },
  "Bangkok Trading": { lo: "ການຄ້າບາງກອກ", en: "Bangkok Trading" },
};

const foreignExportersList = [
  {
    name: "China Mineral Corp",
    country: "China",
    mineral: "Gold",
    volume: "45,000 T",
    value: "$12,500,000",
  },
  {
    name: "Vietnam Steel Ltd",
    country: "Vietnam",
    mineral: "Iron Ore",
    volume: "28,000 T",
    value: "$8,200,000",
  },
  {
    name: "Thai Resources Co",
    country: "Thailand",
    mineral: "Copper",
    volume: "18,500 T",
    value: "$5,800,000",
  },
  {
    name: "Korea Mining Inc",
    country: "South Korea",
    mineral: "Potash",
    volume: "8,500 T",
    value: "$4,100,000",
  },
  {
    name: "Shanghai Metals",
    country: "China",
    mineral: "Tin",
    volume: "6,200 T",
    value: "$3,800,000",
  },
  {
    name: "Hanoi Import Co",
    country: "Vietnam",
    mineral: "Copper",
    volume: "5,800 T",
    value: "$2,900,000",
  },
  {
    name: "Bangkok Trading",
    country: "Thailand",
    mineral: "Iron Ore",
    volume: "4,500 T",
    value: "$2,200,000",
  },
  {
    name: "Japan Metal Trading",
    country: "Japan",
    mineral: "Gold",
    volume: "3,200 T",
    value: "$5,920,000",
  },
  {
    name: "Kunming Resources",
    country: "China",
    mineral: "Tin",
    volume: "2,800 T",
    value: "$1,624,000",
  },
  {
    name: "Ho Chi Minh Steel",
    country: "Vietnam",
    mineral: "Iron Ore",
    volume: "7,500 T",
    value: "$937,500",
  },
  {
    name: "Chiang Mai Mining",
    country: "Thailand",
    mineral: "Gypsum",
    volume: "9,200 T",
    value: "$414,000",
  },
  {
    name: "Seoul Minerals",
    country: "South Korea",
    mineral: "Copper",
    volume: "4,100 T",
    value: "$1,722,000",
  },
];

const domesticBuyersList = [
  {
    name: "ບໍລິສັດ ກໍ່ສ້າງ ລາວ",
    nameEn: "Lao Construction Co",
    province: "ວຽງຈັນ",
    mineral: "ແຮ່ເຫຼັກ",
    volume: "12,000 ໂຕນ",
    value: "$1,356,000",
  },
  {
    name: "ໂຮງງານ ຊີມັງ ລາວ",
    nameEn: "Lao Cement Factory",
    province: "ວຽງຈັນ",
    mineral: "ຢິບຊຽມ",
    volume: "8,200 ໂຕນ",
    value: "$369,000",
  },
  {
    name: "ບໍລິສັດ ເຫຼັກ ລາວ",
    nameEn: "Lao Iron Co",
    province: "ສະຫວັນນະເຂດ",
    mineral: "ແຮ່ເຫຼັກ",
    volume: "5,500 ໂຕນ",
    value: "$621,500",
  },
  {
    name: "ໂຮງງານ ໄຟຟ້າ ລາວ",
    nameEn: "Lao Power Plant",
    province: "ຫຼວງພະບາງ",
    mineral: "ຖ່ານຫີນ",
    volume: "15,000 ໂຕນ",
    value: "$2,025,000",
  },
  {
    name: "ບໍລິສັດ ພັດທະນາ ລາວ",
    nameEn: "Lao Development Co",
    province: "ຈຳປາສັກ",
    mineral: "ຢິບຊຽມ",
    volume: "6,800 ໂຕນ",
    value: "$306,000",
  },
  {
    name: "ໂຮງງານ ອຸດສາຫະກຳ ວຽງຈັນ",
    nameEn: "Vientiane Industrial",
    province: "ວຽງຈັນ",
    mineral: "ດີບຸກ",
    volume: "200 ໂຕນ",
    value: "$116,000",
  },
  {
    name: "ບໍລິສັດ ກໍ່ສ້າງ ສະຫວັນ",
    nameEn: "Savannakhet Construction",
    province: "ສະຫວັນນະເຂດ",
    mineral: "ແຮ່ເຫຼັກ",
    volume: "3,800 ໂຕນ",
    value: "$429,400",
  },
  {
    name: "ໂຮງງານ ແກ້ວ ລາວ",
    nameEn: "Lao Glass Factory",
    province: "ວຽງຈັນ",
    mineral: "ຢິບຊຽມ",
    volume: "4,500 ໂຕນ",
    value: "$202,500",
  },
];

const avgPriceByProduct = [
  {
    product: "Gold",
    lo: "ຄຳ (ແທ່ງ)",
    en: "Gold (Bars)",
    avgPrice: 1850,
    currentPrice: 1920,
    unit: "USD/oz",
    change: 3.8,
  },
  {
    product: "Copper",
    lo: "ທອງແດງ (ຫົວແຮ່)",
    en: "Copper (Concentrate)",
    avgPrice: 420,
    currentPrice: 445,
    unit: "USD/T",
    change: 5.9,
  },
  {
    product: "Iron Ore",
    lo: "ແຮ່ເຫຼັກ (ກ້ອນ)",
    en: "Iron Ore (Lump)",
    avgPrice: 118,
    currentPrice: 125,
    unit: "USD/T",
    change: 5.9,
  },
  {
    product: "Iron Ore Fine",
    lo: "ແຮ່ເຫຼັກ (ບົດ)",
    en: "Iron Ore (Fine)",
    avgPrice: 95,
    currentPrice: 102,
    unit: "USD/T",
    change: 7.4,
  },
  {
    product: "Potash",
    lo: "ໂພແທສ (KCl)",
    en: "Potash (KCl)",
    avgPrice: 285,
    currentPrice: 310,
    unit: "USD/T",
    change: 8.8,
  },
  {
    product: "Tin",
    lo: "ດີບຸກ (ຫົວແຮ່)",
    en: "Tin (Concentrate)",
    avgPrice: 560,
    currentPrice: 580,
    unit: "USD/T",
    change: 3.6,
  },
  {
    product: "Gypsum",
    lo: "ຢິບຊຽມ (ບົດ)",
    en: "Gypsum (Powder)",
    avgPrice: 42,
    currentPrice: 45,
    unit: "USD/T",
    change: 7.1,
  },
  {
    product: "Gypsum Raw",
    lo: "ຢິບຊຽມ (ດິບ)",
    en: "Gypsum (Raw)",
    avgPrice: 28,
    currentPrice: 30,
    unit: "USD/T",
    change: 7.1,
  },
  {
    product: "Coal Lignite",
    lo: "ຖ່ານຫີນ (ລິກໄນ)",
    en: "Coal (Lignite)",
    avgPrice: 85,
    currentPrice: 92,
    unit: "USD/T",
    change: 8.2,
  },
  {
    product: "Coal Bituminous",
    lo: "ຖ່ານຫີນ (ບິທູມິນ)",
    en: "Coal (Bituminous)",
    avgPrice: 135,
    currentPrice: 148,
    unit: "USD/T",
    change: 9.6,
  },
  {
    product: "Zinc",
    lo: "ສັງກະສີ (ຫົວແຮ່)",
    en: "Zinc (Concentrate)",
    avgPrice: 220,
    currentPrice: 235,
    unit: "USD/T",
    change: 6.8,
  },
  {
    product: "Bauxite",
    lo: "ບ໋ອກໄຊ (ດິບ)",
    en: "Bauxite (Raw)",
    avgPrice: 55,
    currentPrice: 58,
    unit: "USD/T",
    change: 5.4,
  },
];

const monthlySalesData = [
  { month: "Jan", lo: "ມ.ກ.", domestic: 1200000, export: 2800000, txns: 142 },
  { month: "Feb", lo: "ກ.ພ.", domestic: 1350000, export: 3100000, txns: 158 },
  { month: "Mar", lo: "ມີ.ນ.", domestic: 1100000, export: 2600000, txns: 131 },
  { month: "Apr", lo: "ເມ.ສ.", domestic: 1500000, export: 3400000, txns: 175 },
  { month: "May", lo: "ພ.ພ.", domestic: 1400000, export: 3200000, txns: 163 },
  { month: "Jun", lo: "ມິ.ຖ.", domestic: 1600000, export: 3600000, txns: 189 },
  { month: "Jul", lo: "ກ.ລ.", domestic: 1550000, export: 3500000, txns: 180 },
  { month: "Aug", lo: "ສ.ຫ.", domestic: 1700000, export: 3800000, txns: 195 },
  { month: "Sep", lo: "ກ.ຍ.", domestic: 1450000, export: 3300000, txns: 170 },
  { month: "Oct", lo: "ຕ.ລ.", domestic: 1800000, export: 4000000, txns: 210 },
  { month: "Nov", lo: "ພ.ຈ.", domestic: 1650000, export: 3700000, txns: 192 },
  { month: "Dec", lo: "ທ.ວ.", domestic: 1900000, export: 4200000, txns: 225 },
];

const mineralSalesData = [
  { name: "Gold", lo: "ຄຳ", value: 38, color: "#f59e0b" },
  { name: "Copper", lo: "ທອງແດງ", value: 24, color: "#d97706" },
  { name: "Iron Ore", lo: "ແຮ່ເຫຼັກ", value: 18, color: "#4f46e5" },
  { name: "Potash", lo: "ໂພແທສ", value: 10, color: "#10b981" },
  { name: "Tin", lo: "ດີບຸກ", value: 6, color: "#7c3aed" },
  { name: "Gypsum", lo: "ຢິບຊຽມ", value: 4, color: "#06b6d4" },
];

const recentTransactionsData = [
  {
    id: "TXN-2024-0892",
    date: "2024-03-15",
    buyer: "China Mineral Corp",
    mineral: "Gold",
    volume: "2,500 T",
    value: "$4,625,000",
    type: "export",
    status: "completed",
    pendingReason: { lo: "", en: "" },
  },
  {
    id: "TXN-2024-0891",
    date: "2024-03-14",
    buyer: "Vietnam Steel Ltd",
    mineral: "Iron Ore",
    volume: "3,200 T",
    value: "$400,000",
    type: "export",
    status: "in-transit",
    pendingReason: {
      lo: "ກຳລັງຂົນສົ່ງ — ຄາດວ່າຮອດດ່ານ ນາກັ້ນ ວັນທີ 18/03",
      en: "In transit — ETA Nakhan checkpoint 18/03",
    },
  },
  {
    id: "TXN-2024-0890",
    date: "2024-03-14",
    buyer: "Lao Construction JSC",
    mineral: "Gypsum",
    volume: "800 T",
    value: "$36,000",
    type: "domestic",
    status: "completed",
    pendingReason: { lo: "", en: "" },
  },
  {
    id: "TXN-2024-0889",
    date: "2024-03-13",
    buyer: "Thai Resources Co",
    mineral: "Copper",
    volume: "1,500 T",
    value: "$630,000",
    type: "export",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າອະນຸມັດໃບອະນຸຍາດສົ່ງອອກຈາກກົມບໍ່ແຮ່",
      en: "Awaiting export permit approval from Dept. of Mines",
    },
  },
  {
    id: "TXN-2024-0888",
    date: "2024-03-13",
    buyer: "Korea Mining Inc",
    mineral: "Potash",
    volume: "2,000 T",
    value: "$620,000",
    type: "export",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າຜົນກວດຫ້ອງທົດລອງ ເພື່ອຢັ້ງຢືນຄຸນນະພາບແຮ່ທາດ",
      en: "Awaiting lab test results for mineral quality certification",
    },
  },
  {
    id: "TXN-2024-0887",
    date: "2024-03-12",
    buyer: "Shanghai Metals",
    mineral: "Tin",
    volume: "450 T",
    value: "$261,000",
    type: "export",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າການຊຳລະເງິນຈາກຜູ້ຊື້ — ໃບແຈ້ງໜີ້ ຄ້າງ 5 ວັນ",
      en: "Awaiting buyer payment — invoice overdue 5 days",
    },
  },
  {
    id: "TXN-2024-0886",
    date: "2024-03-12",
    buyer: "Hanoi Import Co",
    mineral: "Copper",
    volume: "900 T",
    value: "$378,000",
    type: "export",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າການກວດກາພາສີ ແລະ ເອກະສານສົ່ງອອກ ຢູ່ດ່ານແດນສະຫວັນ",
      en: "Awaiting customs inspection & export docs at Dansavanh checkpoint",
    },
  },
  {
    id: "TXN-2024-0885",
    date: "2024-03-11",
    buyer: "Bangkok Trading",
    mineral: "Iron Ore",
    volume: "1,800 T",
    value: "$225,000",
    type: "export",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າການອະນຸມັດໂຄຕ້າສົ່ງອອກ ຈາກກະຊວງອຸດສາຫະກຳ",
      en: "Awaiting export quota approval from Ministry of Industry",
    },
  },
  {
    id: "TXN-2024-0884",
    date: "2024-03-11",
    buyer: "Japan Metal Trading",
    mineral: "Gold",
    volume: "120 T",
    value: "$222,000",
    type: "export",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າການຢັ້ງຢືນໃບຢັ້ງຢືນແຫຼ່ງກຳເນີດສິນຄ້າ (C/O)",
      en: "Awaiting Certificate of Origin (C/O) verification",
    },
  },
  {
    id: "TXN-2024-0883",
    date: "2024-03-10",
    buyer: "Lao Construction JSC",
    mineral: "Iron Ore",
    volume: "2,200 T",
    value: "$275,000",
    type: "domestic",
    status: "pending",
    pendingReason: {
      lo: "ລໍຖ້າການຈັດລົດຂົນສົ່ງ ແລະ ນັດໝາຍການສົ່ງມອບ",
      en: "Awaiting transport scheduling & delivery appointment",
    },
  },
];

function formatCurrency(val: number) {
  if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `$${(val / 1000).toFixed(0)}K`;
  return `$${val}`;
}

function CountryFlag({ country }: { country: string }) {
  const flagMap: Record<string, string> = {
    China: "CN",
    Vietnam: "VN",
    Thailand: "TH",
    "South Korea": "KR",
    Japan: "JP",
    Laos: "LA",
  };
  const code = flagMap[country];
  if (!code) return <FlagIcon className="w-4 h-4 text-[#94a3b8]" />;
  return (
    <img
      src={`https://flagcdn.com/w20/${code.toLowerCase()}.png`}
      alt={country}
      className="w-5 h-3.5 rounded-sm object-cover shrink-0"
    />
  );
}

export function SalesDashboardPage() {
  const { language } = useLanguage();

  const getBuyerName = (name: string) => buyerNameMap[name]?.[language] || name;
  const getCountryName = (name: string) =>
    countryNameMap[name]?.[language] || name;
  const getMineralName = (name: string) =>
    mineralNameMap[name]?.[language] || name;

  const statCards = [
    {
      id: "total-sales",
      label: t(labels.totalSales, language),
      value: "$45,200,000",
      sub: `+15.2% ${t(labels.yoy, language)}`,
      icon: DollarSignIcon,
      color: "bg-[#eef2ff] dark:bg-[#312e81]/30",
      iconColor: "text-[#4f46e5]",
      trendUp: true,
    },
    {
      id: "domestic-sales",
      label: t(labels.domesticSales, language),
      value: "$10,850,000",
      sub: "24.0%",
      icon: ShoppingCartIcon,
      color: "bg-[#f0fdf4] dark:bg-[#064e3b]/30",
      iconColor: "text-[#16a34a]",
      trendUp: true,
    },
    {
      id: "export-sales",
      label: t(labels.exportSales, language),
      value: "$34,350,000",
      sub: "76.0%",
      icon: GlobeIcon,
      color: "bg-[#fff7ed] dark:bg-[#78350f]/30",
      iconColor: "text-[#d97706]",
      trendUp: true,
    },
    {
      id: "foreign-exporters",
      label: t(labels.foreignExporters, language),
      value: `${foreignExportersList.length}`,
      sub: `${foreignExportersList.length} ${t(labels.companies, language)}`,
      icon: GlobeIcon,
      color: "bg-[#fef2f2] dark:bg-[#7f1d1d]/30",
      iconColor: "text-[#dc2626]",
      trendUp: true,
    },
    {
      id: "domestic-buyers",
      label: t(labels.domesticBuyers, language),
      value: `${domesticBuyersList.length}`,
      sub: `${domesticBuyersList.length} ${t(labels.companies, language)}`,
      icon: BuildingIcon,
      color: "bg-[#faf5ff] dark:bg-[#581c87]/30",
      iconColor: "text-[#7c3aed]",
      trendUp: true,
    },
    {
      id: "monthly-txns",
      label: t(labels.monthlyTransactions, language),
      value: "2,230",
      sub: "+8.5%",
      icon: ActivityIcon,
      color: "bg-[#f0f9ff] dark:bg-[#0c4a6e]/30",
      iconColor: "text-[#0284c7]",
      trendUp: true,
    },
  ];

  const statusBadge = (status: string) => {
    if (status === "completed")
      return (
        <Badge variant="default" data-testid={`badge-status-${status}`}>
          {t(labels.completed, language)}
        </Badge>
      );
    if (status === "in-transit")
      return (
        <Badge
          variant="outline"
          className="border-[#0284c7] text-[#0284c7]"
          data-testid={`badge-status-${status}`}
        >
          {t(labels.inTransit, language)}
        </Badge>
      );
    return (
      <Badge variant="secondary" data-testid={`badge-status-${status}`}>
        {t(labels.pending, language)}
      </Badge>
    );
  };

  const typeBadge = (type: string) => (
    <Badge
      variant={type === "export" ? "default" : "secondary"}
      data-testid={`badge-type-${type}`}
    >
      {t(type === "export" ? labels.export : labels.domestic, language)}
    </Badge>
  );

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="sales-dashboard-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="breadcrumb-sales"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbSales, language)}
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
        {/* ── Stat Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {statCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 bg-white dark:bg-[#1a1d2e] shadow-none"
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
                    {card.trendUp ? (
                      <ArrowUpIcon className="w-3 h-3 text-[#16a34a]" />
                    ) : (
                      <ArrowDownIcon className="w-3 h-3 text-[#dc2626]" />
                    )}
                    <span
                      className={`text-xs ${card.trendUp ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                    >
                      {card.sub}
                    </span>
                  </div>
                </div>
                <div className={`p-2 rounded-md ${card.color} shrink-0`}>
                  <card.icon className={`w-4 h-4 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* ── Foreign Exporters Table ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2e2e3e] overflow-hidden"
            data-testid="card-foreign-exporters"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2e2e3e] flex items-center gap-2">
              <GlobeIcon className="w-4 h-4 text-[#dc2626] shrink-0" />
              <span className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9] flex-1 truncate">
                {t(labels.foreignExporters, language)}
              </span>
              <span className="text-xs text-[#94a3b8] shrink-0">
                {foreignExportersList.length} {t(labels.companies, language)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625]">
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal w-10">
                      ລຳດັບ
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.buyer, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.country, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.mineral, language)}
                    </th>
                    <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.volume, language)}
                    </th>
                    <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.value, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {foreignExportersList.map((row, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-exporter-${idx}`}
                    >
                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <CompanyAvatar name={row.name} size={24} />
                          <span className="text-[#1e293b] dark:text-[#f1f5f9] font-medium text-xs">
                            {getBuyerName(row.name)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <CountryFlag country={row.country} />
                          <span className="text-[#64748b] text-xs">
                            {getCountryName(row.country)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <MineralImage
                            name={getMineralName(row.mineral)}
                            size={16}
                          />
                          <span className="text-[#64748b] text-xs">
                            {getMineralName(row.mineral)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs text-[#1e293b] dark:text-[#f1f5f9]">
                        {formatNumber(row.volume)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs font-medium text-[#4f46e5]">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Domestic Buyers Table ── */}
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2e2e3e] overflow-hidden"
            data-testid="card-domestic-buyers"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2e2e3e] flex items-center gap-2">
              <BuildingIcon className="w-4 h-4 text-[#7c3aed] shrink-0" />
              <span className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9] flex-1 truncate">
                {t(labels.domesticBuyers, language)}
              </span>
              <span className="text-xs text-[#94a3b8] shrink-0">
                {domesticBuyersList.length} {t(labels.companies, language)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625]">
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal w-10">
                      ລຳດັບ
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.buyer, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.province, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.mineral, language)}
                    </th>
                    <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.volume, language)}
                    </th>
                    <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                      {t(labels.value, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {domesticBuyersList.map((row, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-domestic-${idx}`}
                    >
                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <CompanyAvatar name={row.name} size={24} />
                          <span className="text-[#1e293b] dark:text-[#f1f5f9] font-medium text-xs">
                            {language === "en" ? row.nameEn : row.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#64748b] text-xs">
                        {row.province}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <MineralImage name={row.mineral} size={16} />
                          <span className="text-[#64748b] text-xs">
                            {row.mineral}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs text-[#1e293b] dark:text-[#f1f5f9]">
                        {formatNumber(row.volume)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs font-medium text-[#4f46e5]">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Charts ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            className="p-4 lg:col-span-2 bg-white dark:bg-[#1a1d2e] shadow-none"
            data-testid="chart-sales-trend"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.salesTrend, language)}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={monthlySalesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={language === "lo" ? "lo" : "month"}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickFormatter={(v) => formatCurrency(v)}
                />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Area
                  type="monotone"
                  dataKey="export"
                  stroke="#4f46e5"
                  fill="#eef2ff"
                  name={t(labels.exportSales, language)}
                />
                <Area
                  type="monotone"
                  dataKey="domestic"
                  stroke="#10b981"
                  fill="#f0fdf4"
                  name={t(labels.domesticSales, language)}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 bg-white dark:bg-[#1a1d2e] shadow-none"
            data-testid="chart-sales-by-mineral"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-[#f1f5f9] mb-4">
              {t(labels.salesByMineral, language)}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={mineralSalesData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  dataKey="value"
                  nameKey={language === "lo" ? "lo" : "name"}
                  label={({ name, value }) => `${name} ${value}%`}
                >
                  {mineralSalesData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* ── Average Price by Product Table ── */}
        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2e2e3e] overflow-hidden"
          data-testid="table-avg-price-by-product"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2e2e3e] flex items-center gap-2">
            <span className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9] flex-1">
              {t(labels.avgPriceByProduct, language)}
            </span>
            <span className="text-xs text-[#94a3b8]">
              {formatNumber(avgPriceByProduct.length)} ລາຍການ
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625]">
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.product, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.avgPrice, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.currentPrice, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.change, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.unit, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {avgPriceByProduct.map((row, idx) => {
                  const isUp = row.change > 0;
                  return (
                    <tr
                      key={idx}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-price-${idx}`}
                    >
                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <MineralImage
                            name={
                              language === "lo"
                                ? row.lo.split(" ")[0]
                                : row.product.split(" ")[0]
                            }
                            size={20}
                          />
                          <span className="text-[#1e293b] dark:text-[#f1f5f9] font-medium text-xs">
                            {language === "lo" ? row.lo : row.en}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#64748b] text-xs">
                        ${row.avgPrice.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#1e293b] dark:text-[#f1f5f9] text-xs">
                        ${row.currentPrice.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          {isUp ? (
                            <ArrowUpIcon className="w-3 h-3 text-[#16a34a]" />
                          ) : (
                            <ArrowDownIcon className="w-3 h-3 text-[#dc2626]" />
                          )}
                          <span
                            className={`text-xs font-medium ${isUp ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                          >
                            +{row.change}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                        {row.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Recent Transactions Table ── */}
        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2e2e3e] overflow-hidden"
          data-testid="table-recent-transactions"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2e2e3e] flex items-center gap-2">
            <span className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9] flex-1">
              {t(labels.recentTransactions, language)}
            </span>
            <span className="text-xs text-[#94a3b8]">
              {formatNumber(recentTransactionsData.length)} ລາຍການ
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625]">
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.transactionId, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.date, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.buyer, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.mineral, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.volume, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.value, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.type, language)}
                  </th>
                  <th className="text-center py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.status, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] text-xs font-normal">
                    {t(labels.pendingReason, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentTransactionsData.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-txn-${row.id}`}
                  >
                    <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 text-[#4f46e5] font-mono text-xs">
                      {row.id}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748b] text-xs">
                      {row.date}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <CompanyAvatar name={row.buyer} size={22} />
                        <span className="text-[#1e293b] dark:text-[#e2e8f0] text-xs">
                          {getBuyerName(row.buyer)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <MineralImage
                          name={getMineralName(row.mineral)}
                          size={16}
                        />
                        <span className="text-[#64748b] text-xs">
                          {getMineralName(row.mineral)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-[#e2e8f0] text-xs">
                      {formatNumber(row.volume)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[#4f46e5] text-xs">
                      {row.value}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {typeBadge(row.type)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {statusBadge(row.status)}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.status !== "completed" &&
                      row.pendingReason[language] ? (
                        <div className="flex items-start gap-1.5 max-w-[200px]">
                          <ClockIcon className="w-3.5 h-3.5 text-[#d97706] shrink-0 mt-0.5" />
                          <span className="text-xs text-[#d97706] leading-tight">
                            {row.pendingReason[language]}
                          </span>
                        </div>
                      ) : row.status === "completed" ? (
                        <span className="text-xs text-[#16a34a]">-</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
