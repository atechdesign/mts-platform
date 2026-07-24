import {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
  Fragment,
} from "react";
import { useLanguage } from "@/lib/useLanguage";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { NumberInput } from "@/components/NumberInput";
import { useReadStatus } from "@/lib/useReadStatus";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  ChevronRightIcon,
  ChevronLeftIcon,
  BarChart3Icon,
  PackageIcon,
  FileTextIcon,
  BotIcon,
  GitBranchIcon,
  ClipboardCheckIcon,
  FileSpreadsheetIcon,
  PlusIcon,
  UserIcon,
  Settings2Icon,
  XIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  CheckCircle2Icon,
  ClockIcon,
  XCircleIcon,
  AlertTriangleIcon,
  SaveIcon,
  ExternalLinkIcon,
  TruckIcon,
  CoinsIcon,
  BuildingIcon,
  UploadIcon,
  AlertCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  RefreshCwIcon,
  SendIcon,
  PrinterIcon,
  PenLineIcon,
  ArrowRightIcon,
  DownloadIcon,
  ArrowLeftIcon,
} from "lucide-react";
import MineralSalesLetter from "@/components/MineralSalesLetter";
import { normalizeSearchText } from "@/lib/searchText";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";

const lb = {
  pageTitle: { lo: "ແຈ້ງຈຳໜ່າຍແຮ່ທາດ", en: "Mineral Sales Declaration" },
  pageDesc: {
    lo: "ຈັດການ ແລະ ຕິດຕາມລາຍການແຈ້ງຈຳໜ່າຍແຮ່ທາດຂອງທຸກບໍລິສັດ",
    en: "Manage and track mineral sales declarations for all companies",
  },
  bcHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  bcProd: { lo: "ການດຳເນີນງານການຜະລິດ", en: "Production Operations" },
  bcPage: { lo: "ແຈ້ງຈຳໜ່າຍແຮ່ທາດ", en: "Mineral Sales Declaration" },
  btnAi: { lo: "AI ກວດສອບ", en: "AI Verify" },
  btnWorkflow: { lo: "Workflow", en: "Workflow" },
  btnTrack: { lo: "ຕິດຕາມ & ມອບໝາຍ", en: "Track & Assign" },
  btnIssue: { lo: "Issue Log", en: "Issue Log" },
  btnImport: { lo: "ນຳເຂົ້າ", en: "Import" },
  btnCreate: { lo: "ສ້າງການຈຳໜ່າຍ", en: "Create Declaration" },
  statTotal: { lo: "ທັງໝົດ", en: "Total" },
  statPending: { lo: "ລໍຖ້າພາສີ", en: "Pending Tax" },
  statPaid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  statRoyalty: { lo: "ຄ່າພາກຫຼວງທັງໝົດ", en: "Total Royalty" },
  statDraft: { lo: "ສ່າງ (Draft)", en: "Draft" },
  colNo: { lo: "ລຳດັບ", en: "No." },
  colId: { lo: "ລະຫັດ", en: "ID" },
  colCompany: { lo: "ບໍລິສັດ", en: "Company" },
  colMineral: { lo: "ປະເພດແຮ່", en: "Mineral" },
  colQty: { lo: "ຈຳນວນ (ໂຕນ)", en: "Qty (tons)" },
  colBuyer: { lo: "ຜູ້ຊື້", en: "Buyer" },
  colPrice: { lo: "ລາຄາ/ໂຕນ ($)", en: "Price/ton ($)" },
  colRoyalty: { lo: "ຄ່າພາກຫຼວງ ($)", en: "Royalty ($)" },
  colStatus: { lo: "ສະຖານະ", en: "Status" },
  colDate: { lo: "ວັນທີ່", en: "Date" },
  colActions: { lo: "ຈັດການ", en: "Actions" },
  statusDraft: { lo: "ສ່າງ", en: "Draft" },
  statusPending: { lo: "ລໍຖ້າພາສີ", en: "Pending Tax" },
  statusPaid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  statusCancelled: { lo: "ຍົກເລີກ", en: "Cancelled" },
  filterAll: { lo: "ທຸກສະຖານະ", en: "All Status" },
  searchPlaceholder: { lo: "ຄົ້ນຫາບໍລິສັດ...", en: "Search company..." },
  noData: { lo: "ບໍ່ມີຂໍ້ມູນ", en: "No data" },
  btnEpermit: { lo: "ອອກໃບ E-Permit", en: "Generate E-Permit" },
  btnView: { lo: "ເບິ່ງ", en: "View" },
  btnEdit: { lo: "ແກ້ໄຂ", en: "Edit" },
  btnSubmit: { lo: "Submit Declaration", en: "Submit Declaration" },
  btnSaveDraft: { lo: "Save Draft", en: "Save Draft" },
  formTitle: { lo: "ສ້າງລາຍການຈຳໜ່າຍໃໝ່", en: "Create New Sales Declaration" },
  step1Title: { lo: "ໂຄງການ & ໂຄຕ້າ", en: "Concession & Quota" },
  step2Title: { lo: "ປະລິມານ & ສາງ", en: "Quantity & Stockpile" },
  step3Title: { lo: "ຜູ້ຊື້ & ລາຄາ", en: "Buyer & Price" },
  step4Title: { lo: "ຄ່າພາກຫຼວງ & ຢືນຢັນ", en: "Royalty & Confirm" },
  fieldConcession: { lo: "ໂຄງການສຳປະທານ", en: "Concession Project" },
  fieldQuota: { lo: "ໂຄຕ້າ", en: "Quota" },
  fieldQty: { lo: "ປະລິມານແຮ່ (ໂຕນ)", en: "Mineral Quantity (tons)" },
  fieldStockpile: { lo: "ສາງແຮ່ / Stockpile", en: "Stockpile" },
  fieldBuyer: { lo: "ຊື່ຜູ້ຊື້", en: "Buyer Name" },
  fieldPrice: { lo: "ລາຄາຕໍ່ໂຕນ ($)", en: "Price per Ton ($)" },
  royaltyCalc: {
    lo: "ຄ່າພາກຫຼວງ = ປະລິມານ × ລາຄາ × 5%",
    en: "Royalty = Qty × Price × 5%",
  },
  errStockpile: {
    lo: "ຈຳນວນທີ່ແຈ້ງຂາຍ ຫຼາຍກວ່າແຮ່ໃນສາງ!",
    en: "Declared quantity exceeds stockpile amount!",
  },
  selectPlaceholder: { lo: "ເລືອກ...", en: "Select..." },
  chartByMineral: {
    lo: "ມູນຄ່າຈຳໜ່າຍຕາມປະເພດແຮ່",
    en: "Sales Value by Mineral",
  },
  chartByStatus: { lo: "ສັດສ່ວນສະຖານະ", en: "Status Distribution" },
  rowsPerPage: { lo: "ລາຍການຕໍ່ໜ້າ", en: "Rows per page" },
  page: { lo: "ໜ້າ", en: "Page" },
  of: { lo: "ຈາກ", en: "of" },
  totalRows: { lo: "ທັງໝົດ", en: "Total" },
  rows: { lo: "ລາຍການ", en: "rows" },
  colSettings: { lo: "ຕັ້ງຄ່າຖັນ", en: "Column Settings" },
  aiTitle: {
    lo: "AI ກວດສອບ — ການຈຳໜ່າຍແຮ່ທາດ",
    en: "AI Verify — Sales Declaration",
  },
  wfTitle: { lo: "Workflow ການຈຳໜ່າຍ", en: "Declaration Workflow" },
  trackTitle: { lo: "ຕິດຕາມ & ມອບໝາຍ", en: "Track & Assign" },
  issueTitle: { lo: "ບັນຫາທີ່ພົບ", en: "Reported Issues" },
  detailTitle: { lo: "ລາຍລະອຽດການຈຳໜ່າຍ", en: "Declaration Details" },
  wfPanel: { lo: "ຕິດຕາມ Workflow", en: "Workflow Tracking" },
  btnViewDoc: { lo: "ເບິ່ງໜັງສືແຈ້ງຈຳໜ່າຍ", en: "View Declaration Letter" },
  btnPrint: { lo: "ພິມ", en: "Print" },
  btnApprove: { lo: "ອະນຸມັດ", en: "Approve" },
  btnVerify: { lo: "ກວດສອບ ແລະ ສົ່ງຕໍ່", en: "Verify & Forward" },
  btnReceive: { lo: "ຕອບຮັບ ແລະ ສົ່ງຕໍ່", en: "Receive & Forward" },
  docDeptHeader: {
    lo: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    en: "Geology and Mining Department",
  },
  docMinistryHeader: {
    lo: "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່",
    en: "Ministry of Energy and Mines",
  },
  docGovHeader: {
    lo: "ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ",
    en: "Lao People's Democratic Republic",
  },
  docTitle: { lo: "ໜັງສືແຈ້ງ", en: "Declaration Letter" },
  docSubTitle: {
    lo: "ການຈຳໜ່າຍດິນຄວາງຂຸດຄົ້ນ ແລະ ແຮ່ທາດ",
    en: "Mineral Ore Sales Declaration",
  },
  docRefLabel: { lo: "ເລກທີ", en: "Ref. No." },
  docDateLabel: { lo: "ວັນທີ", en: "Date" },
  docSignedBy: { lo: "ທ. ວິນລະນຸກ ສຸລິໄຊ", en: "Mr. Vinlanou Souliysay" },
  docSignedTitle: { lo: "ຫົວໜ້າກົມ", en: "Director General" },
};

const t = (e: { lo: string; en: string }, l: "lo" | "en") => e[l];

function parseDeclarationNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const parsed = Number(raw.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

type SalesPlanStatus = "pending" | "approved" | "rejected";

type SalesPlanRemarkMeta = {
  source: "sales_plan";
  buyer?: string;
  salesType?: "export" | "domestic" | "mixed";
  status?: SalesPlanStatus;
  period?: string;
  dgmNote?: string;
  submittedAt?: string;
};

function parseSalesPlanMeta(value: unknown): SalesPlanRemarkMeta | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as Partial<SalesPlanRemarkMeta>;
    if (parsed?.source !== "sales_plan") return null;
    return {
      source: "sales_plan",
      buyer: typeof parsed.buyer === "string" ? parsed.buyer : "",
      salesType:
        parsed.salesType === "export" ||
        parsed.salesType === "domestic" ||
        parsed.salesType === "mixed"
          ? parsed.salesType
          : "domestic",
      status:
        parsed.status === "approved" ||
        parsed.status === "rejected" ||
        parsed.status === "pending"
          ? parsed.status
          : "pending",
      period: typeof parsed.period === "string" ? parsed.period : "",
      dgmNote: typeof parsed.dgmNote === "string" ? parsed.dgmNote : "",
      submittedAt:
        typeof parsed.submittedAt === "string" ? parsed.submittedAt : "",
    };
  } catch {
    return null;
  }
}

type DeclStatus = "draft" | "pending_tax" | "paid" | "cancelled";

interface Declaration {
  id: string;
  company: string;
  companyEn: string;
  mineral: string;
  mineralEn: string;
  qty: number;
  pricePerTon: number;
  royalty: number;
  taxValue: number;
  buyer: string;
  concession: string;
  stockpile: string;
  stockpileQty: number;
  status: DeclStatus;
  date: string;
}

const SAMPLE_DECLS: Declaration[] = [
  {
    id: "MSD-2026-001",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gon Ltd",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    qty: 120,
    pricePerTon: 58000,
    royalty: 348000,
    taxValue: 6960000,
    buyer: "China Gold Corp",
    concession: "ສຳປະທານ ບ/ກ 001",
    stockpile: "ສາງ 01 ບໍ່ທອງສະຫວັນ",
    stockpileQty: 450,
    status: "paid",
    date: "2026-03-01",
  },
  {
    id: "MSD-2026-002",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lanchang Mineral Lao",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: 2500,
    pricePerTon: 8800,
    royalty: 1100000,
    taxValue: 22000000,
    buyer: "Korea Metals Ltd",
    concession: "ສຳປະທານ ລ/ຊ 012",
    stockpile: "ສາງ A ພູເຂົາ",
    stockpileQty: 5000,
    status: "paid",
    date: "2026-03-02",
  },
  {
    id: "MSD-2026-003",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phoubia Mining",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    qty: 85,
    pricePerTon: 58500,
    royalty: 248625,
    taxValue: 4972500,
    buyer: "Tokyo Precious Metals",
    concession: "ສຳປະທານ ພ/ບ 003",
    stockpile: "ສາງ 02 ພູເບ້ຍ",
    stockpileQty: 200,
    status: "pending_tax",
    date: "2026-03-05",
  },
  {
    id: "MSD-2026-004",
    company: "ບໍລິສັດ ສະຫວັນ ມາຍນິ້ງ",
    companyEn: "Savannakhet Mining",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    qty: 60,
    pricePerTon: 59000,
    royalty: 177000,
    taxValue: 3540000,
    buyer: "Singapore Commodity",
    concession: "ສຳປະທານ ສ/ວ 010",
    stockpile: "ສາງ B ແດນ",
    stockpileQty: 180,
    status: "pending_tax",
    date: "2026-03-06",
  },
  {
    id: "MSD-2026-005",
    company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ",
    companyEn: "Vientiane Mining",
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    qty: 8000,
    pricePerTon: 120,
    royalty: 48000,
    taxValue: 960000,
    buyer: "Lao Power Plant",
    concession: "ສຳປະທານ ວ/ຈ 015",
    stockpile: "ສາງ C ຖ່ານ",
    stockpileQty: 30000,
    status: "pending_tax",
    date: "2026-03-08",
  },
  {
    id: "MSD-2026-006",
    company: "ບໍລິສັດ ເອໄອດີຊີ",
    companyEn: "AIDC Co.",
    mineral: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    qty: 300,
    pricePerTon: 26000,
    royalty: 390000,
    taxValue: 7800000,
    buyer: "Thai Smelting Ltd",
    concession: "ສຳປະທານ ອ/ດ 005",
    stockpile: "ສາງ D ດີບຸກ",
    stockpileQty: 800,
    status: "draft",
    date: "2026-03-10",
  },
  {
    id: "MSD-2026-007",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gon Ltd",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    qty: 90,
    pricePerTon: 59500,
    royalty: 267750,
    taxValue: 5355000,
    buyer: "Hong Kong Metals",
    concession: "ສຳປະທານ ບ/ກ 001",
    stockpile: "ສາງ 01 ບໍ່ທອງສະຫວັນ",
    stockpileQty: 330,
    status: "draft",
    date: "2026-03-11",
  },
  {
    id: "MSD-2026-008",
    company: "ບໍລິສັດ ຈຳປາສັກ ໂກນ",
    companyEn: "Champasak Gon",
    mineral: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    qty: 150,
    pricePerTon: 25800,
    royalty: 193500,
    taxValue: 3870000,
    buyer: "Vietnam Industry",
    concession: "ສຳປະທານ ຈ/ສ 020",
    stockpile: "ສາງ E ຈຳປາສັກ",
    stockpileQty: 600,
    status: "cancelled",
    date: "2026-02-28",
  },
  {
    id: "MSD-2026-009",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lanchang Mineral Lao",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: 1800,
    pricePerTon: 8750,
    royalty: 787500,
    taxValue: 15750000,
    buyer: "Korea Metals Ltd",
    concession: "ສຳປະທານ ລ/ຊ 012",
    stockpile: "ສາງ A ພູເຂົາ",
    stockpileQty: 2500,
    status: "paid",
    date: "2026-02-20",
  },
  {
    id: "MSD-2026-010",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ",
    companyEn: "Mineral Lao Co.",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    qty: 5000,
    pricePerTon: 180,
    royalty: 45000,
    taxValue: 900000,
    buyer: "China Steel Group",
    concession: "ສຳປະທານ ຮ/ທ 007",
    stockpile: "ສາງ F ເຫຼັກ",
    stockpileQty: 12000,
    status: "draft",
    date: "2026-03-12",
  },
];

const CONCESSIONS = [
  "ສຳປະທານ ບ/ກ 001",
  "ສຳປະທານ ລ/ຊ 012",
  "ສຳປະທານ ພ/ບ 003",
  "ສຳປະທານ ອ/ດ 005",
  "ສຳປະທານ ຮ/ທ 007",
  "ສຳປະທານ ສ/ວ 010",
  "ສຳປະທານ ວ/ຈ 015",
  "ສຳປະທານ ຈ/ສ 020",
];
const QUOTA_OPTIONS = [
  "ໂຄຕ້າ Q1/2026",
  "ໂຄຕ້າ Q2/2026",
  "ໂຄຕ້າ Q3/2026",
  "ໂຄຕ້າ Q4/2026",
];
const STOCKPILES = [
  { name: "ສາງ 01 ບໍ່ທອງສະຫວັນ", qty: 450 },
  { name: "ສາງ A ພູເຂົາ", qty: 5000 },
  { name: "ສາງ 02 ພູເບ້ຍ", qty: 200 },
  { name: "ສາງ B ແດນ", qty: 180 },
  { name: "ສາງ C ຖ່ານ", qty: 30000 },
  { name: "ສາງ D ດີບຸກ", qty: 800 },
  { name: "ສາງ E ຈຳປາສັກ", qty: 600 },
  { name: "ສາງ F ເຫຼັກ", qty: 12000 },
];

const STATUS_CFG: Record<
  DeclStatus,
  { bg: string; text: string; icon: any; lo: string; en: string }
> = {
  draft: {
    bg: "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
    text: "text-gray-600",
    icon: FileTextIcon,
    lo: "ສ່າງ",
    en: "Draft",
  },
  pending_tax: {
    bg: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    text: "text-amber-600",
    icon: ClockIcon,
    lo: "ລໍຖ້າພາສີ",
    en: "Pending Tax",
  },
  paid: {
    bg: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
    text: "text-emerald-600",
    icon: CheckCircle2Icon,
    lo: "ຊຳລະແລ້ວ",
    en: "Paid",
  },
  cancelled: {
    bg: "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400",
    text: "text-red-600",
    icon: XCircleIcon,
    lo: "ຍົກເລີກ",
    en: "Cancelled",
  },
};

const COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#059669",
  "#d97706",
];

const DECL_COLS = [
  { key: "no", label: "ລຳດັບ", alwaysVisible: true },
  { key: "id", label: "ລະຫັດ" },
  { key: "company", label: "ບໍລິສັດ", alwaysVisible: true },
  { key: "mineral", label: "ປະເພດແຮ່" },
  { key: "qty", label: "ຈຳນວນ (T)" },
  { key: "buyer", label: "ຜູ້ຊື້" },
  { key: "pricePerTon", label: "ລາຄາ/T ($)" },
  { key: "royalty", label: "ຄ່າພາກຫຼວງ" },
  { key: "status", label: "ສະຖານະ", alwaysVisible: true },
  { key: "date", label: "ວັນທີ່" },
  { key: "actions", label: "ຈັດການ", alwaysVisible: true },
];

function initColVis(cols: { key: string; alwaysVisible?: boolean }[]) {
  const r: Record<string, boolean> = {};
  cols.forEach((c) => {
    r[c.key] = true;
  });
  return r;
}

const PAGE_SIZE = 8;

const MSD_STEP_PERSONS = [
  {
    name: "ຕາງໜ້າບໍລິສັດ",
    nameEn: "Company Representative",
    position: "ຜູ້ຍື່ນຄຳຮ້ອງ",
    positionEn: "Applicant",
    dept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
    deptEn: "Company (Applicant)",
    avatar: "ບ",
    color: "#4f46e5",
    actionLo: "ສ້າງ ແລະ ສົ່ງ",
    actionEn: "Submit",
  },
  {
    name: "ນ. ດາວວັນ ສຸດທິວົງ",
    nameEn: "Ms. Daovanh Souttivong",
    position: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ",
    positionEn: "Head of Registry",
    dept: "ຂາເຂົ້າ-ຂາອອກ ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    deptEn: "Registry — Geology & Mining Dept.",
    avatar: "ດ",
    color: "#0891b2",
    actionLo: "ຕອບຮັບ ແລະ ສົ່ງຕໍ່",
    actionEn: "Receive & Forward",
  },
  {
    name: "ທ. ສົມພອນ ພົມມາ",
    nameEn: "Mr. Somphone Phomma",
    position: "ຫົວໜ້າພະແນກ",
    positionEn: "Section Head",
    dept: "ພະແນກສຳປະທານ ແລະ ຄຸ້ມຄອງສັນຍາ",
    deptEn: "Concession & Contract Management Div.",
    avatar: "ສ",
    color: "#7c3aed",
    actionLo: "ກວດສອບ ແລະ ສົ່ງຕໍ່",
    actionEn: "Verify & Forward",
  },
  {
    name: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    nameEn: "Mr. Vinlanou Souliysay",
    position: "ຫົວໜ້າກົມ",
    positionEn: "Director General",
    dept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    deptEn: "Geology and Mining Department",
    avatar: "ວ",
    color: "#059669",
    actionLo: "ອະນຸມັດ ແລະ ອອກໜັງສື",
    actionEn: "Approve & Issue Letter",
  },
];

function getMsdStepStatus(
  declStatus: DeclStatus,
  idx: number,
): "done" | "active" | "pending" | "cancelled" {
  if (declStatus === "paid") return "done";
  if (declStatus === "cancelled") return idx === 0 ? "done" : "cancelled";
  if (declStatus === "pending_tax") {
    if (idx < 2) return "done";
    if (idx === 2) return "active";
    return "pending";
  }
  if (idx === 0) return "active";
  return "pending";
}

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  sub?: string;
  icon: any;
  color: string;
}) {
  return (
    <Card className="p-4 shadow-none border border-[#deddff] dark:border-[#3730a3]/40 bg-white dark:bg-[#1a1d2e]">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-xs text-[#64748b] ">{title}</span>
          <span className="text-xl font-bold text-[#1e293b] dark:text-white ">
            {value}
          </span>
          {sub && <span className="text-xs text-[#64748b] ">{sub}</span>}
        </div>
      </div>
    </Card>
  );
}

function StatusBadge({
  status,
  lang,
}: {
  status: DeclStatus;
  lang: "lo" | "en";
}) {
  const cfg = STATUS_CFG[status];
  const Icon = cfg.icon;
  return (
    <Badge className={`gap-1 text-xs font-medium border-0 ${cfg.bg}`}>
      <Icon className="w-3 h-3" />
      {lang === "lo" ? cfg.lo : cfg.en}
    </Badge>
  );
}

function PageNumbers({
  total,
  current,
  onChange,
}: {
  total: number;
  current: number;
  onChange: (p: number) => void;
}) {
  const pages: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (current > 3) pages.push("...");
    for (
      let i = Math.max(2, current - 1);
      i <= Math.min(total - 1, current + 1);
      i++
    )
      pages.push(i);
    if (current < total - 2) pages.push("...");
    pages.push(total);
  }
  return (
    <div className="flex items-center gap-1">
      {pages.map((p, i) => (
        <Fragment key={i}>
          {p === "..." ? (
            <span className="w-8 text-center text-xs text-[#94a3b8]">…</span>
          ) : (
            <button
              onClick={() => onChange(p as number)}
              className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${current === p ? "bg-[#4f46e5] text-white" : "text-[#64748b] hover:bg-[#eef2ff] dark:hover:bg-[#1a1d2e]"}`}
            >
              {p}
            </button>
          )}
        </Fragment>
      ))}
    </div>
  );
}

export function MineralSalesDeclarationPage() {
  const { toast } = useToast();
  const { language } = useLanguage();
  const lang = language as "lo" | "en";
  const isAdmin = useMemo(() => getIsAdmin(), []);
  const queryClient = useQueryClient();
  const { data: dbQuotaSales = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-sales"],
    // `?limit=1000` was ignored by the API (only pageSize is read) and
    // collapsed to 20 rows. Walk every page so approved plans past row 20
    // stay in the dropdown.
    queryFn: () => fetchAllPages<any>("/api/quota-sales"),
  });
  const { data: dbDeclRows = [] } = useQuery<any[]>({
    queryKey: ["/api/production/sales-declarations", "rows"],
    queryFn: async () => {
      const res = await fetch("/api/production/sales-declarations/rows", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load declarations");
      const json = await res.json();
      return json.data || [];
    },
  });
  const parsedDbDecls = useMemo(
    () =>
      dbDeclRows.map((row: any) => ({
        id: `MSD-${String(row.id).padStart(6, "0")}`,
        company: row.companyName || "ບໍ່ລະບຸ",
        companyEn: row.companyNameEn || row.companyName || "Unknown",
        mineral: row.mineralType || "ບໍ່ລະບຸ",
        mineralEn: row.mineralType || "Unknown",
        qty: parseDeclarationNumber(row.volume),
        pricePerTon: parseDeclarationNumber(row.price),
        royalty:
          parseDeclarationNumber(row.totalValue) > 0
            ? parseDeclarationNumber(row.totalValue) * 0.05
            : 0,
        taxValue: parseDeclarationNumber(row.totalValue),
        buyer: row.buyerName || row.buyerType || "—",
        concession: "",
        stockpile: "",
        stockpileQty: 0,
        status: (["draft", "pending_tax", "paid", "cancelled"].includes(row.status)
          ? row.status
          : row.status === "pending"
            ? "pending_tax"
            : "draft") as DeclStatus,
        date: String(row.saleDate || row.createdAt || "").slice(0, 10),
      })),
    [dbDeclRows],
  );

  const [decls, setDecls] = useState<Declaration[]>(() => SAMPLE_DECLS.slice(0, 0));
  const salesReadStatus = useReadStatus("sales");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState<Record<string, boolean>>(
    initColVis(DECL_COLS),
  );
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);

  const [aiOpen, setAiOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [selectedWfMsdId, setSelectedWfMsdId] = useState<string>(
    decls[0]?.id ?? "",
  );
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewRow, setViewRow] = useState<Declaration | null>(null);
  const [docOpen, setDocOpen] = useState(false);

  const [step, setStep] = useState(1);
  const [fConcession, setFConcession] = useState("");
  const [fQuota, setFQuota] = useState("");
  const [fQty, setFQty] = useState("");
  const [fStockpile, setFStockpile] = useState("");
  const [fBuyer, setFBuyer] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);
  const approvedSalesPlanOptions = useMemo(
    () =>
      dbQuotaSales
        .map((row: any) => {
          const meta = parseSalesPlanMeta(row.remark);
          if (meta?.status !== "approved") return null;
          return {
            id: String(row.id),
            company: row.companyName || "ບໍ່ລະບຸ",
            companyEn: row.companyName || "Unknown",
            mineral: row.mineralType || "ບໍ່ລະບຸ",
            mineralEn: row.mineralType || "Unknown",
            buyer: meta.buyer || "",
            concession: row.concessionArea || "",
            period: meta.period || (row.year ? `${row.year} Q1` : ""),
            label: [
              row.companyName || "ບໍ່ລະບຸ",
              row.mineralType || "ບໍ່ລະບຸ",
              meta.period || "",
            ]
              .filter(Boolean)
              .join(" · "),
          };
        })
        .filter(Boolean) as Array<{
        id: string;
        company: string;
        companyEn: string;
        mineral: string;
        mineralEn: string;
        buyer: string;
        concession: string;
        period: string;
        label: string;
      }>,
    [dbQuotaSales],
  );
  const selectedApprovedSalesPlan = useMemo(
    () =>
      approvedSalesPlanOptions.find((plan) => String(plan.id) === String(fQuota)) ??
      null,
    [approvedSalesPlanOptions, fQuota],
  );

  useEffect(() => {
    setDecls(parsedDbDecls);
  }, [parsedDbDecls]);
  useEffect(() => {
    if (!selectedApprovedSalesPlan) return;
    setFConcession((prev) => prev || selectedApprovedSalesPlan.concession || "");
    setFBuyer((prev) => prev || selectedApprovedSalesPlan.buyer || "");
  }, [selectedApprovedSalesPlan]);
  useEffect(() => {
    if (!decls.length) {
      setSelectedWfMsdId("");
      return;
    }
    if (!decls.some((decl) => decl.id === selectedWfMsdId)) {
      setSelectedWfMsdId(decls[0].id);
    }
  }, [decls, selectedWfMsdId]);

  type QuotaBridge = {
    quotaId: string;
    concession: string;
    mineral: string;
    mineralEn: string;
    allocatedQty?: number;
    remainingTons?: number;
    ts: number;
  };
  const [quotaBridgeData] = useState<QuotaBridge | null>(() => {
    try {
      const raw = localStorage.getItem("mts_quota_to_sales_bridge"); // allowed: ephemeral cross-page bridge — cleared on read
      return raw ? (JSON.parse(raw) as QuotaBridge) : null;
    } catch {
      return null;
    }
  });
  const quotaAllocatedQty =
    quotaBridgeData?.allocatedQty ?? quotaBridgeData?.remainingTons ?? 0;

  function openCreateFromQuota() {
    if (quotaBridgeData) {
      setFConcession(quotaBridgeData.concession ?? "");
      setFQty(quotaAllocatedQty > 0 ? String(quotaAllocatedQty) : "");
      const matchedPlan = approvedSalesPlanOptions.find(
        (plan) =>
          plan.id === String(quotaBridgeData.quotaId) ||
          plan.period === String(quotaBridgeData.quotaId),
      );
      setFQuota(matchedPlan?.id || approvedSalesPlanOptions[0]?.id || "");
    } else if (approvedSalesPlanOptions[0]) {
      setFQuota(approvedSalesPlanOptions[0].id);
    }
    closeAllPanels();
    setCreateOpen(true);
  }

  const selectedStockpileQty =
    STOCKPILES.find((s) => s.name === fStockpile)?.qty ?? 0;
  const qtyNum = parseFloat(fQty) || 0;
  const priceNum = parseFloat(fPrice) || 0;
  const royaltyCalc = qtyNum * priceNum * 0.05;
  const stockpileError = fStockpile && qtyNum > selectedStockpileQty;

  const toggleCol = useCallback((key: string) => {
    setColVis((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const closeAllPanels = () => {
    setAiOpen(false);
    setWorkflowOpen(false);
    setTrackOpen(false);
    setIssueOpen(false);
  };

  const filtered = useMemo(() => {
    let d = decls;
    if (statusFilter !== "all") d = d.filter((r) => r.status === statusFilter);
    if (search.trim()) {
      const q = normalizeSearchText(search);
      d = d.filter(
        (r) =>
          normalizeSearchText(r.company).includes(q) ||
          normalizeSearchText(r.companyEn).includes(q) ||
          normalizeSearchText(r.id).includes(q) ||
          normalizeSearchText(r.mineral).includes(q),
      );
    }
    return d;
  }, [decls, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totalRoyalty = decls
    .filter((d) => d.status === "paid")
    .reduce((s, d) => s + d.royalty, 0);
  const paidCount = decls.filter((d) => d.status === "paid").length;
  const pendingCount = decls.filter((d) => d.status === "pending_tax").length;
  const draftCount = decls.filter((d) => d.status === "draft").length;

  const mineralChartData = useMemo(() => {
    const groups: Record<string, number> = {};
    decls.forEach((d) => {
      if (!groups[d.mineral]) groups[d.mineral] = 0;
      groups[d.mineral] += d.taxValue;
    });
    return Object.entries(groups).map(([name, value]) => ({ name, value }));
  }, [decls]);

  const statusPie = [
    {
      name: lang === "lo" ? "ສ່າງ" : "Draft",
      value: draftCount,
      color: "#94a3b8",
    },
    {
      name: lang === "lo" ? "ລໍຖ້າພາສີ" : "Pending Tax",
      value: pendingCount,
      color: "#d97706",
    },
    {
      name: lang === "lo" ? "ຊຳລະ" : "Paid",
      value: paidCount,
      color: "#059669",
    },
    {
      name: lang === "lo" ? "ຍົກເລີກ" : "Cancelled",
      value: decls.filter((d) => d.status === "cancelled").length,
      color: "#dc2626",
    },
  ].filter((d) => d.value > 0);

  function resetForm() {
    setStep(1);
    setFConcession("");
    setFQuota("");
    setFQty("");
    setFStockpile("");
    setFBuyer("");
    setFPrice("");
  }

  async function createDeclaration(status: DeclStatus) {
    if (!selectedApprovedSalesPlan) {
      toast({
        variant: "destructive",
        description:
          lang === "lo"
            ? "ກະລຸນາເລືອກແຜນການຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວ"
            : "Please choose an approved sales plan first.",
      });
      return;
    }
    if (!qtyNum || qtyNum <= 0 || !priceNum || priceNum <= 0) {
      toast({
        variant: "destructive",
        description:
          lang === "lo"
            ? "ກະລຸນາລະບຸປະລິມານ ແລະ ລາຄາໃຫ້ຖືກຕ້ອງ"
            : "Please enter valid quantity and price.",
      });
      return;
    }
    if (stockpileError) {
      toast({
        variant: "destructive",
        description:
          lang === "lo"
            ? "ປະລິມານເກີນ stockpile"
            : "Quantity exceeds stockpile balance.",
      });
      return;
    }

    const response = await fetch("/api/production/sales-declarations", { credentials: "include",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName: selectedApprovedSalesPlan.company,
        mineralType: selectedApprovedSalesPlan.mineral,
        volume: qtyNum,
        buyerType: selectedApprovedSalesPlan.buyer ? "buyer" : "",
        buyerName: fBuyer || selectedApprovedSalesPlan.buyer,
        price: priceNum,
        totalValue: qtyNum * priceNum,
        shipmentId:
          selectedApprovedSalesPlan.period ||
          fQuota ||
          `MSD-${Date.now().toString().slice(-6)}`,
        saleDate: new Date().toISOString().slice(0, 10),
        status,
      }),
    });

    if (!response.ok) {
      const message =
        (await response.json().catch(() => null))?.message ||
        "Failed to save declaration";
      throw new Error(message);
    }

    const created = (await response.json())?.data;
    await queryClient.invalidateQueries({
      queryKey: ["/api/production/sales-declarations"],
    });

    if (status === "pending_tax") {
      try {
        const bridgePayload = {
          declarationId: created?.id ? `MSD-${String(created.id).padStart(6, "0")}` : "",
          mineral: selectedApprovedSalesPlan.mineral,
          mineralEn:
            selectedApprovedSalesPlan.mineralEn ||
            selectedApprovedSalesPlan.mineral ||
            "Gold",
          qty: qtyNum,
          pricePerTon: priceNum,
          royalty: royaltyCalc,
          taxValue: qtyNum * priceNum,
          concession: fConcession,
          date: new Date().toISOString().slice(0, 10),
          ts: Date.now(),
        };
        localStorage.setItem( // allowed: ephemeral cross-page bridge — cleared on read
          "mts_sales_to_calc_bridge",
          JSON.stringify(bridgePayload),
        );
        if (bridgePayload.declarationId) {
          localStorage.setItem( // allowed: ephemeral cross-page bridge — cleared on read
            "mts_sales_declaration_ref",
            bridgePayload.declarationId,
          );
        }
      } catch (err) {
        console.error("Failed to save sales bridge", err);
      }
    }

    setCreateOpen(false);
    resetForm();
  }

  async function handleSaveDraft() {
    try {
      await createDeclaration("draft");
      toast({
        variant: "success",
        description: lang === "lo" ? "ບັນທຶກຮ່າງແລ້ວ" : "Draft saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        description:
          error instanceof Error ? error.message : "Failed to save draft",
      });
    }
  }

  async function handleSubmit() {
    try {
      await createDeclaration("pending_tax");
      toast({
        description:
          lang === "lo"
            ? "ສົ່ງການແຈ້ງຈຳໜ່າຍແລ້ວ"
            : "Declaration submitted.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        description:
          error instanceof Error ? error.message : "Failed to submit declaration",
      });
    }
  }

  const STEPS = [
    t(lb.step1Title, lang),
    t(lb.step2Title, lang),
    t(lb.step3Title, lang),
    t(lb.step4Title, lang),
  ];

  const msdStepTitles = [
    "ຮ້ອງຂໍໜັງສືແຈ້ງຈຳໜ່າຍ",
    "ຕອບຮັບໜັງສືຮ້ອງຂໍ",
    "ຄົ້ນຄວ້າ ແລະ ກວດສອບ",
    "ອະນຸມັດ ແລະ ອອກໜັງສືແຈ້ງ",
  ];
  const actionBtns = [null, "ຕອບຮັບ", "ກວດສອບ", "ອະນຸມັດ"];
  const hasSignature = [false, false, true, true];
  const hasStamp = [false, false, false, true];

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="mineral-sales-declaration-page"
    >
      {!viewRow && (
        <>
          {/* ── Sticky Header ── */}
          <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
            <nav className="flex items-center gap-1.5 text-[14px] text-[#1e293b] dark:text-white ">
              <span className="text-[#1e293b] dark:text-[#94a3b8]">
                {t(lb.bcHome, lang)}
              </span>
              <ChevronRightIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
              <span className="text-[#1e293b] dark:text-[#94a3b8]">
                {t(lb.bcProd, lang)}
              </span>
              <ChevronRightIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
              <span className="text-[#1e293b] dark:text-white font-semibold">
                {t(lb.bcPage, lang)}
              </span>
            </nav>

            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white ">
                  {t(lb.pageTitle, lang)}
                </h1>
                <p className="text-sm text-[#64748b] mt-0.5 ">
                  {t(lb.pageDesc, lang)}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* AI ກວດສອບ */}
                <div className="relative">
                  <button
                    onClick={() => {
                      aiOpen
                        ? setAiOpen(false)
                        : (closeAllPanels(), setAiOpen(true));
                    }}
                    className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
                  >
                    <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                    {t(lb.btnAi, lang)}
                    <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 ">
                      0
                    </span>
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {aiOpen && (
                    <div className="absolute right-0 top-[calc(100%+6px)] w-80 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-50 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                          {t(lb.aiTitle, lang)}
                        </span>
                        <button onClick={() => setAiOpen(false)}>
                          <XIcon className="w-4 h-4 text-[#94a3b8]" />
                        </button>
                      </div>
                      <div className="space-y-2 text-xs text-[#64748b] ">
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#f0fdf4]">
                          <CheckCircle2Icon className="w-4 h-4 text-[#059669] shrink-0" />
                          <span>ຂໍ້ມູນ 7/10 ລາຍການ ສອດຄ່ອງກັບ stockpile</span>
                        </div>
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fffbeb]">
                          <AlertTriangleIcon className="w-4 h-4 text-[#d97706] shrink-0" />
                          <span>
                            MSD-2026-004: ລາຄາ/ໂຕນ ໜ້ອຍກວ່າ FOB ສະເລ່ຍ 3%
                          </span>
                        </div>
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fef2f2]">
                          <XCircleIcon className="w-4 h-4 text-[#dc2626] shrink-0" />
                          <span>
                            MSD-2026-003: ຄ່າພາກຫຼວງຍັງບໍ່ຊຳລະ ເກີນ 7 ວັນ
                          </span>
                        </div>
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#eef2ff]">
                          <RefreshCwIcon className="w-4 h-4 text-[#4f46e5] shrink-0" />
                          <span>
                            ອັບເດດລ່າສຸດ:{" "}
                            {new Date().toLocaleDateString("lo-LA")}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Workflow */}
                <div className="relative">
                  <button
                    onClick={() => {
                      workflowOpen
                        ? setWorkflowOpen(false)
                        : (closeAllPanels(), setWorkflowOpen(true));
                    }}
                    className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${workflowOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e2055]/40 text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#1e2055]/30 text-[#1e293b] dark:text-white"}`}
                  >
                    <GitBranchIcon className="w-4 h-4" />
                    {t(lb.btnWorkflow, lang)}
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 transition-transform ${workflowOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {workflowOpen &&
                    (() => {
                      const _lo = lang === "lo";
                      const wfDoc =
                        decls.find((r) => r.id === selectedWfMsdId) ?? decls[0];
                      const msdStepTitles = [
                        _lo
                          ? "ຮ້ອງຂໍໜັງສືແຈ້ງຈຳໜ່າຍ"
                          : "Request Declaration Letter",
                        _lo ? "ຕອບຮັບໜັງສືຮ້ອງຂໍ" : "Acknowledge Request",
                        _lo ? "ຄົ້ນຄວ້າ ແລະ ກວດສອບ" : "Review & Verify",
                        _lo
                          ? "ອະນຸມັດ ແລະ ອອກໜັງສືແຈ້ງ"
                          : "Approve & Issue Letter",
                      ];
                      const totalSteps = MSD_STEP_PERSONS.length;
                      const progressPct =
                        wfDoc.status === "paid"
                          ? 100
                          : wfDoc.status === "pending_tax"
                            ? 50
                            : 0;
                      return (
                        <div className="absolute left-0 top-full mt-2 w-[500px] max-w-[90vw] z-30 shadow-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
                          {/* Header */}
                          <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-r from-[#eef2ff] dark:from-[#1e2055]/40 to-white dark:to-[#1a1d2e]">
                            <div className="flex items-center gap-2.5">
                              <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#6d63eb] rounded-lg">
                                <GitBranchIcon className="w-4 h-4 text-white" />
                              </div>
                              <span className="font-bold text-sm text-[#1e293b] dark:text-white ">
                                {_lo
                                  ? "ຂັ້ນຕອນ Workflow — ແຈ້ງຈຳໜ່າຍ"
                                  : "Sales Declaration Workflow"}
                              </span>
                              <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                                Live
                              </span>
                            </div>
                            <button
                              onClick={() => setWorkflowOpen(false)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] transition-colors"
                            >
                              <XIcon className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="overflow-y-auto max-h-[72vh] p-4 flex flex-col gap-4">
                            {/* Document selector */}
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide ">
                                {_lo ? "ເລືອກເອກະສານ" : "Select Document"}
                              </label>
                              <div className="relative">
                                <select
                                  value={selectedWfMsdId}
                                  onChange={(e) =>
                                    setSelectedWfMsdId(e.target.value)
                                  }
                                  className="w-full appearance-none pl-3 pr-7 py-2 rounded-xl bg-white dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white text-xs  focus:outline-none focus:border-[#4f46e5]"
                                >
                                  {decls.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.id} — {_lo ? r.mineral : r.mineralEn} (
                                      {_lo
                                        ? r.company.slice(0, 20)
                                        : r.companyEn.slice(0, 20)}
                                      )
                                    </option>
                                  ))}
                                </select>
                                <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] pointer-events-none" />
                              </div>
                            </div>
                            {/* Doc info card */}
                            <div className="bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
                              <div className="flex items-start justify-between gap-3 mb-3">
                                <div>
                                  <p className="font-bold text-[#1e293b] dark:text-white text-sm  line-clamp-1">
                                    {_lo ? wfDoc.company : wfDoc.companyEn}
                                  </p>
                                  <p className="text-[11px] text-[#64748b] mt-0.5 ">
                                    {_lo ? wfDoc.mineral : wfDoc.mineralEn} ·{" "}
                                    {wfDoc.qty.toLocaleString()} T
                                  </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg bg-[#eef2ff] dark:bg-[#1e2055]/50 text-[#4f46e5] text-[11px] font-bold shrink-0 ">
                                  {wfDoc.id}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden mb-1.5">
                                <div
                                  className="h-full rounded-full bg-[#4f46e5] transition-all"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-[#64748b] ">
                                  {_lo ? "ຂັ້ນຕອນ" : "Step"}{" "}
                                  {wfDoc.status === "paid"
                                    ? totalSteps
                                    : wfDoc.status === "cancelled"
                                      ? "—"
                                      : wfDoc.status === "pending_tax"
                                        ? 2
                                        : 0}
                                  /{totalSteps}
                                </span>
                                <span className="text-[11px] font-bold text-[#4f46e5]">
                                  {progressPct}%
                                </span>
                              </div>
                              {wfDoc.status === "cancelled" && (
                                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#dc2626] ">
                                  <span className="w-2 h-2 rounded-full bg-[#dc2626] shrink-0" />
                                  <span>
                                    {_lo
                                      ? "ຄຳຮ້ອງຖືກຍົກເລີກ"
                                      : "Request Cancelled"}
                                  </span>
                                </div>
                              )}
                            </div>
                            {/* Timeline */}
                            <div className="flex flex-col">
                              {MSD_STEP_PERSONS.map((person, idx) => {
                                const stepStatus = getMsdStepStatus(
                                  wfDoc.status,
                                  idx,
                                );
                                const isDone = stepStatus === "done";
                                const isActive = stepStatus === "active";
                                const isCancelled = stepStatus === "cancelled";
                                const isPending = stepStatus === "pending";
                                const isLast =
                                  idx === MSD_STEP_PERSONS.length - 1;
                                const fromDepts = [
                                  _lo ? "ບໍລິສັດ" : "Company",
                                  _lo ? "ຂາເຂົ້າ-ຂາອອກ" : "Import-Export",
                                  _lo ? "ພະແນກສຳປະທານ" : "Concession Dept.",
                                  _lo ? "ຫົວໜ້າກົມ" : "Director",
                                ];
                                const toActions = [
                                  _lo ? "ຍື່ນໃບຮ້ອງຂໍ" : "Submit Request",
                                  _lo ? "ຮັບ ແລະ ກວດ" : "Accept & Check",
                                  _lo ? "ກວດສອບ ແລະ ວິເຄາະ" : "Verify",
                                  _lo ? "ອອກໜັງສືແຈ້ງ" : "Issue Letter",
                                ];
                                const deadlines = [8, 24, 48, 16];
                                return (
                                  <div key={idx} className="flex gap-3">
                                    <div className="flex flex-col items-center">
                                      <div
                                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 ${isCancelled ? "border-[#dc2626] bg-[#fef2f2]" : isDone ? "border-[#059669] bg-[#dcfce7]" : isActive ? "border-[#4f46e5] bg-[#eef2ff]" : "border-[#cbd5e1] bg-white dark:bg-[#1a1d2e]"}`}
                                      >
                                        {isCancelled && (
                                          <XCircleIcon className="w-4 h-4 text-[#dc2626]" />
                                        )}
                                        {!isCancelled && isDone && (
                                          <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
                                        )}
                                        {!isCancelled && isActive && (
                                          <ClockIcon className="w-4 h-4 text-[#4f46e5]" />
                                        )}
                                        {!isCancelled && isPending && (
                                          <span className="text-[10px] font-bold text-[#cbd5e1]">
                                            {idx + 1}
                                          </span>
                                        )}
                                      </div>
                                      {!isLast && (
                                        <div
                                          className={`w-0.5 flex-1 min-h-[24px] mt-1 ${isDone ? "bg-[#059669]/30" : isActive ? "bg-[#4f46e5]/30" : "bg-[#e2e8f0] dark:bg-[#2d3348]"}`}
                                        />
                                      )}
                                    </div>
                                    <div
                                      className={`flex-1 mb-3 rounded-2xl border p-3.5 ${isCancelled ? "border-[#fecaca] bg-[#fef2f2]" : isDone ? "border-[#bbf7d0] bg-[#f0fdf4]" : isActive ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] dark:bg-[#1e2055]/20 dark:border-[#4f46e5]/30" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}
                                    >
                                      <p
                                        className={`text-[12px] font-bold mb-1  ${isCancelled ? "text-[#dc2626]" : isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#1e293b] dark:text-[#94a3b8]"}`}
                                      >
                                        {msdStepTitles[idx]}
                                      </p>
                                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                        <span className="text-[11px] text-[#64748b] ">
                                          {fromDepts[idx]}
                                        </span>
                                        <ArrowRightIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
                                        <span
                                          className={`text-[11px] font-semibold  ${isCancelled ? "text-[#dc2626]" : isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                        >
                                          {toActions[idx]}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 mb-1">
                                        <div
                                          className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                                          style={{ background: person.color }}
                                        >
                                          {person.avatar}
                                        </div>
                                        <span className="text-[11px] text-[#475569] dark:text-[#94a3b8] ">
                                          {_lo ? person.name : person.nameEn}
                                        </span>
                                        <span className="text-[10px] text-[#cbd5e1]">
                                          —
                                        </span>
                                        <span className="text-[10px] text-[#94a3b8] ">
                                          {_lo ? person.dept : person.deptEn}
                                        </span>
                                      </div>
                                      <div className="flex items-center mt-1">
                                        {isCancelled && (
                                          <span className="px-2 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] text-[10px] font-bold ">
                                            {_lo ? "ຍົກເລີກ" : "Cancelled"}
                                          </span>
                                        )}
                                        {!isCancelled && isDone && (
                                          <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#059669] text-[10px] font-bold ">
                                            {_lo ? "ສຳເລັດ" : "Done"}
                                          </span>
                                        )}
                                        {isActive && (
                                          <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[10px] font-bold  animate-pulse">
                                            {_lo
                                              ? "ກຳລັງດໍາເນີນ"
                                              : "In Progress"}
                                          </span>
                                        )}
                                        {isPending && !isCancelled && (
                                          <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#94a3b8] text-[10px] ">
                                            {_lo ? "ລໍຖ້າ" : "Pending"}
                                          </span>
                                        )}
                                        <span className="ml-auto text-[10px] text-[#94a3b8] ">
                                          ຂັ້ນຕອນ {idx + 1}/{totalSteps}
                                          <span className="ml-1 text-[#cbd5e1]">
                                            · {deadlines[idx]}h
                                          </span>
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          {/* Footer */}
                          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#94a3b8] ">
                              <ClockIcon className="w-3.5 h-3.5" />
                              <span>
                                {_lo ? "ອັບເດດ Real-time" : "Real-time updates"}
                              </span>
                            </div>
                            <button
                              onClick={() => setWorkflowOpen(false)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[11px] font-semibold transition-colors "
                            >
                              {_lo ? "ປິດ" : "Close"}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                </div>

                {/* ຕິດຕາມ */}
                <div className="relative">
                  <button
                    onClick={() => {
                      trackOpen
                        ? setTrackOpen(false)
                        : (closeAllPanels(), setTrackOpen(true));
                    }}
                    className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${trackOpen ? "border-[#0891b2] bg-[#e0f7fa]/50 text-[#0891b2]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#e0f7fa]/40 text-[#1e293b] dark:text-white"}`}
                  >
                    <ClipboardCheckIcon className="w-4 h-4" />
                    {t(lb.btnTrack, lang)}
                  </button>
                  {trackOpen && (
                    <div className="absolute right-0 top-[calc(100%+6px)] w-72 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-50 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                          {t(lb.trackTitle, lang)}
                        </span>
                        <button onClick={() => setTrackOpen(false)}>
                          <XIcon className="w-4 h-4 text-[#94a3b8]" />
                        </button>
                      </div>
                      <div className="space-y-2">
                        {[
                          {
                            label: "MSD-2026-003",
                            assignee: "ທ. ສົມພອນ",
                            status: "pending_tax" as DeclStatus,
                          },
                          {
                            label: "MSD-2026-004",
                            assignee: "ນ. ບຸນສວ່າງ",
                            status: "pending_tax" as DeclStatus,
                          },
                          {
                            label: "MSD-2026-006",
                            assignee: "ທ. ວິໄລ",
                            status: "draft" as DeclStatus,
                          },
                        ].map((item, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#f8fafc] dark:bg-[#0f111a]"
                          >
                            <div className="w-7 h-7 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                              <UserIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                                {item.label}
                              </p>
                              <p className="text-[10px] text-[#64748b] ">
                                {item.assignee}
                              </p>
                            </div>
                            <StatusBadge status={item.status} lang={lang} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* ນຳເຂົ້າ */}
                <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#22263a] text-[#1e293b] dark:text-white text-sm  transition-colors">
                  <UploadIcon className="w-4 h-4" />
                  {t(lb.btnImport, lang)}
                </button>

                {/* ສ້າງ */}
                <button
                  onClick={() => {
                    closeAllPanels();
                    if (!fQuota && approvedSalesPlanOptions[0]) {
                      setFQuota(approvedSalesPlanOptions[0].id);
                    }
                    setCreateOpen(true);
                  }}
                  className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold  transition-colors shadow-sm"
                >
                  <PlusIcon className="w-4 h-4" />
                  {t(lb.btnCreate, lang)}
                </button>
              </div>
            </div>
          </div>

          <div className="px-3 sm:px-6 pb-8 flex flex-col gap-5">
            {/* Quota-to-Sales bridge banner */}
            {quotaBridgeData && !quotaBannerDismissed && (
              <div className="flex items-start gap-3 bg-[#eef2ff] dark:bg-[#1e2055]/40 border border-[#c7d2fe] dark:border-[#3730a3]/50 rounded-xl px-4 py-3">
                <ArrowRightIcon className="size-5 text-[#4f46e5] mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#4f46e5] ">
                    {lang === "lo"
                      ? "ມີຂໍ້ມູນ Quota ລໍຖ້າສ້າງ Sales Declaration"
                      : "Quota data ready for Sales Declaration"}
                  </p>
                  <p className="text-xs text-[#4338ca]  mt-0.5">
                    {lang === "lo"
                      ? `ໂຄຕ້າ ${quotaBridgeData.quotaId} — ${quotaBridgeData.mineral} ${quotaAllocatedQty.toLocaleString()}T — ຈາກ ${quotaBridgeData.concession}`
                      : `Quota ${quotaBridgeData.quotaId} — ${quotaBridgeData.mineralEn ?? quotaBridgeData.mineral} ${quotaAllocatedQty.toLocaleString()}T — from ${quotaBridgeData.concession}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={openCreateFromQuota}
                    className="px-3 py-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold  transition-colors"
                  >
                    {lang === "lo" ? "ສ້າງ Declaration" : "Create Declaration"}
                  </button>
                  <button
                    onClick={() => setQuotaBannerDismissed(true)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#c7d2fe] text-[#4f46e5] transition-colors"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* ── Stat Cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                title={t(lb.statTotal, lang)}
                value={String(decls.length)}
                sub={`${t(lb.rows, lang)}`}
                icon={FileTextIcon}
                color="bg-[#4f46e5]"
              />
              <StatCard
                title={t(lb.statPending, lang)}
                value={String(pendingCount)}
                sub={lang === "lo" ? "ລໍຖ້າພາສີ" : "Awaiting tax"}
                icon={ClockIcon}
                color="bg-[#d97706]"
              />
              <StatCard
                title={t(lb.statPaid, lang)}
                value={String(paidCount)}
                sub={lang === "lo" ? "ຊຳລະແລ້ວ" : "Completed"}
                icon={CheckCircle2Icon}
                color="bg-[#059669]"
              />
              <StatCard
                title={t(lb.statRoyalty, lang)}
                value={`$${(totalRoyalty / 1000000).toFixed(2)}M`}
                sub={
                  lang === "lo" ? "ລວມຄ່າພາກຫຼວງ" : "Total royalty collected"
                }
                icon={CoinsIcon}
                color="bg-[#7c3aed]"
              />
            </div>

            {/* ── Charts ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="col-span-2 p-4 shadow-none border border-[#deddff] dark:border-[#3730a3]/40 bg-white dark:bg-[#1a1d2e]">
                <p className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                  {t(lb.chartByMineral, lang)}
                </p>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart
                    data={mineralChartData}
                    margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#f1f5f9"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `$${(v / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip
                      formatter={(v: number) => [`$${v.toLocaleString()}`, ""]}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #e2e8f0",
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {mineralChartData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card className="p-4 shadow-none border border-[#deddff] dark:border-[#3730a3]/40 bg-white dark:bg-[#1a1d2e]">
                <p className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                  {t(lb.chartByStatus, lang)}
                </p>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie
                      data={statusPie}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={68}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {statusPie.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(v) => (
                        <span style={{ fontSize: 11, color: "#64748b" }}>
                          {v}
                        </span>
                      )}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #e2e8f0",
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* ── Table Card ── */}
            <Card className="shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden">
              {/* Table toolbar */}
              <div className="flex items-center gap-2 flex-wrap px-4 pt-4 pb-3 border-b border-[#f1f5f9] dark:border-[#2d3348]">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t(lb.searchPlaceholder, lang)}
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] outline-none focus:border-[#4f46e5] "
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]  cursor-pointer"
                >
                  <option value="all">{t(lb.filterAll, lang)}</option>
                  <option value="draft">
                    {lang === "lo" ? "ສ່າງ" : "Draft"}
                  </option>
                  <option value="pending_tax">
                    {lang === "lo" ? "ລໍຖ້າພາສີ" : "Pending Tax"}
                  </option>
                  <option value="paid">
                    {lang === "lo" ? "ຊຳລະແລ້ວ" : "Paid"}
                  </option>
                  <option value="cancelled">
                    {lang === "lo" ? "ຍົກເລີກ" : "Cancelled"}
                  </option>
                </select>

                <div className="relative" ref={colSetRef}>
                  <button
                    onClick={() => setShowColSet((v) => !v)}
                    className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors  ${showColSet ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#64748b] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"}`}
                  >
                    <Settings2Icon className="w-4 h-4" />
                    {t(lb.colSettings, lang)}
                  </button>
                  {showColSet && (
                    <div className="absolute right-0 top-[calc(100%+6px)] w-52 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-50 p-3">
                      <p className="text-xs font-semibold text-[#64748b] mb-2 ">
                        {t(lb.colSettings, lang)}
                      </p>
                      {DECL_COLS.filter((c) => !c.alwaysVisible).map((c) => (
                        <label
                          key={c.key}
                          className="flex items-center gap-2 py-1.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={!!colVis[c.key]}
                            onChange={() => toggleCol(c.key)}
                            className="accent-[#4f46e5]"
                          />
                          <span className="text-xs text-[#1e293b] dark:text-white ">
                            {c.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <span className="ml-auto text-xs text-[#94a3b8] ">
                  {t(lb.totalRows, lang)}: {filtered.length} {t(lb.rows, lang)}
                </span>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#f1f5f9] dark:border-[#2d3348]">
                      {DECL_COLS.filter((c) => colVis[c.key]).map((c) => (
                        <th
                          key={c.key}
                          className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] whitespace-nowrap "
                        >
                          {c.key === "no" ? "#" : c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {paged.length === 0 ? (
                      <tr>
                        <td
                          colSpan={
                            DECL_COLS.filter((c) => colVis[c.key]).length
                          }
                          className="text-center py-12 text-[#94a3b8] text-sm "
                        >
                          {t(lb.noData, lang)}
                        </td>
                      </tr>
                    ) : (
                      paged.map((row, idx) => {
                        const isUnreadSales = !salesReadStatus.isRead(row.id);
                        return (
                        <tr
                          key={row.id}
                          className={`border-b border-[#f8fafc] dark:border-[#1e2235] transition-colors cursor-pointer ${
                            isUnreadSales
                              ? "bg-[#fffbeb] hover:bg-[#fef3c7] dark:bg-amber-950/30"
                              : "hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                          }`}
                          onClick={() => {
                            if (isUnreadSales) salesReadStatus.markRead(row.id);
                          }}
                        >
                          {colVis["no"] && (
                            <td className="px-4 py-3 text-xs text-[#94a3b8] ">
                              <div className="flex items-center gap-2">
                                {isUnreadSales && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none">
                                    NEW
                                  </span>
                                )}
                                <span>{(page - 1) * PAGE_SIZE + idx + 1}</span>
                              </div>
                            </td>
                          )}
                          {colVis["id"] && (
                            <td className="px-4 py-3 font-mono text-xs text-[#4f46e5] font-semibold whitespace-nowrap">
                              {row.id}
                            </td>
                          )}
                          {colVis["company"] && (
                            <td className="px-4 py-3 min-w-[180px]">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-[#eef2ff] flex items-center justify-center shrink-0">
                                  <BuildingIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                                </div>
                                <span className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                                  {row.company}
                                </span>
                              </div>
                            </td>
                          )}
                          {colVis["mineral"] && (
                            <td className="px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8]  whitespace-nowrap">
                              {row.mineral}
                            </td>
                          )}
                          {colVis["qty"] && (
                            <td className="px-4 py-3 text-xs font-semibold text-[#1e293b] dark:text-white  whitespace-nowrap">
                              {row.qty.toLocaleString()}
                            </td>
                          )}
                          {colVis["buyer"] && (
                            <td className="px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap ">
                              {row.buyer}
                            </td>
                          )}
                          {colVis["pricePerTon"] && (
                            <td className="px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap ">
                              ${row.pricePerTon.toLocaleString()}
                            </td>
                          )}
                          {colVis["royalty"] && (
                            <td className="px-4 py-3 text-xs font-semibold text-[#7c3aed] whitespace-nowrap ">
                              ${row.royalty.toLocaleString()}
                            </td>
                          )}
                          {colVis["status"] && (
                            <td className="px-4 py-3 whitespace-nowrap">
                              <StatusBadge status={row.status} lang={lang} />
                            </td>
                          )}
                          {colVis["date"] && (
                            <td className="px-4 py-3 text-xs text-[#94a3b8] whitespace-nowrap ">
                              {row.date}
                            </td>
                          )}
                          {colVis["actions"] && (
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <RowActionsMenu
                                  onView={() => setViewRow(row)}
                                  onEdit={() => toast({ title: "Coming Soon", description: "This feature is currently under development." })}
                                  isAdmin={isAdmin}
                                />
                                {row.status === "paid" && (
                                  <button className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#dcfce7] hover:bg-[#bbf7d0] text-[#059669] text-xs  transition-colors whitespace-nowrap">
                                    <TruckIcon className="w-3 h-3" />
                                    {t(lb.btnEpermit, lang)}
                                  </button>
                                )}
                                {(row.status === "paid" ||
                                  row.status === "pending_tax") && (
                                  <button
                                    onClick={() => {
                                      try {
                                        localStorage.setItem( // allowed: ephemeral cross-page bridge — cleared on read
                                          "mts_sales_to_calc_bridge",
                                          JSON.stringify({
                                            declarationId: row.id,
                                            mineral: row.mineral,
                                            mineralEn: row.mineralEn,
                                            qty: row.qty,
                                            pricePerTon: row.pricePerTon,
                                            royalty: row.royalty,
                                            taxValue: row.taxValue,
                                            concession: row.concession,
                                            date: row.date,
                                            ts: Date.now(),
                                          }),
                                        );
                                        localStorage.setItem( // allowed: ephemeral cross-page bridge — cleared on read
                                          "mts_sales_declaration_ref",
                                          row.id,
                                        );
                                      } catch (err) {
                                        console.error("Failed to save to localStorage", err);
                                      }
                                    }}
                                    className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-xs font-semibold  transition-colors whitespace-nowrap"
                                    title={
                                      lang === "lo"
                                        ? "ສົ່ງໄປ Resource Calculation"
                                        : "Send to Resource Calculation"
                                    }
                                  >
                                    <ArrowRightIcon className="w-3 h-3" />
                                    {lang === "lo" ? "ຄິດໄລ່" : "Calculate"}
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer Pagination */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-[#f1f5f9] dark:border-[#2d3348] flex-wrap">
                <span className="text-xs text-[#94a3b8] ">
                  {t(lb.page, lang)} {page} {t(lb.of, lang)} {totalPages} —{" "}
                  {filtered.length} {t(lb.rows, lang)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center disabled:opacity-40 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
                  >
                    <ChevronLeftIcon className="w-4 h-4 text-[#64748b]" />
                  </button>
                  <PageNumbers
                    total={totalPages}
                    current={page}
                    onChange={setPage}
                  />
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center disabled:opacity-40 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
                  >
                    <ChevronRightIcon className="w-4 h-4 text-[#64748b]" />
                  </button>
                </div>
              </div>
            </Card>
          </div>

          {/* ── Creation Dialog (Stepper) ── */}
          <Dialog
            open={createOpen}
            onOpenChange={(open) => {
              if (!open) {
                setCreateOpen(false);
                resetForm();
              }
            }}
          >
            <DialogContent className="max-w-lg bg-white dark:bg-[#1a1d2e] border-0 rounded-3xl shadow-2xl p-0 overflow-hidden">
              <DialogHeader className="px-6 pt-5 pb-0">
                <DialogTitle className="text-lg font-bold text-[#1e293b] dark:text-white ">
                  {t(lb.formTitle, lang)}
                </DialogTitle>
              </DialogHeader>

              {/* Stepper */}
              <div className="px-6 pt-4">
                <div className="flex items-center gap-0 mb-5">
                  {STEPS.map((s, i) => (
                    <Fragment key={i}>
                      <div className="flex flex-col items-center gap-1 flex-1">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${step > i + 1 ? "bg-[#dcfce7] text-[#059669]" : step === i + 1 ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] text-[#94a3b8]"}`}
                        >
                          {step > i + 1 ? (
                            <CheckIcon className="w-4 h-4" />
                          ) : (
                            i + 1
                          )}
                        </div>
                        <span
                          className={`text-[9px] text-center  ${step === i + 1 ? "text-[#4f46e5] font-semibold" : "text-[#94a3b8]"}`}
                        >
                          {s}
                        </span>
                      </div>
                      {i < STEPS.length - 1 && (
                        <div
                          className={`h-px flex-1 mb-4 ${step > i + 1 ? "bg-[#059669]/40" : "bg-[#e2e8f0]"}`}
                        />
                      )}
                    </Fragment>
                  ))}
                </div>

                {/* Step 1 */}
                {step === 1 && (
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                        {t(lb.fieldConcession, lang)}
                      </label>
                      <select
                        value={fConcession}
                        onChange={(e) => setFConcession(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                      >
                        <option value="">
                          {t(lb.selectPlaceholder, lang)}
                        </option>
                        {CONCESSIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                        {t(lb.fieldQuota, lang)}
                      </label>
                      <select
                        value={fQuota}
                        onChange={(e) => setFQuota(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                      >
                        <option value="">
                          {t(lb.selectPlaceholder, lang)}
                        </option>
                        {approvedSalesPlanOptions.length > 0
                          ? approvedSalesPlanOptions.map((plan) => (
                              <option key={plan.id} value={plan.id}>
                                {plan.label}
                              </option>
                            ))
                          : QUOTA_OPTIONS.map((q) => (
                              <option key={q} value={q}>
                                {q}
                              </option>
                            ))}
                      </select>
                      {approvedSalesPlanOptions.length === 0 && (
                        <p className="mt-1 text-[11px] text-[#d97706]">
                          {lang === "lo"
                            ? "ຍັງບໍ່ມີແຜນການຈຳໜ່າຍທີ່ອະນຸມັດ"
                            : "No approved sales plan available yet."}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Step 2 */}
                {step === 2 && (
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                        {t(lb.fieldStockpile, lang)}
                      </label>
                      <select
                        value={fStockpile}
                        onChange={(e) => setFStockpile(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                      >
                        <option value="">
                          {t(lb.selectPlaceholder, lang)}
                        </option>
                        {STOCKPILES.map((s) => (
                          <option key={s.name} value={s.name}>
                            {s.name} ({s.qty.toLocaleString()} T)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                        {t(lb.fieldQty, lang)}
                      </label>
                      <NumberInput
                        value={fQty}
                        onChange={(v) => setFQty(v)}
                        className={`w-full h-10 px-3 rounded-xl border bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none  ${stockpileError ? "border-[#dc2626] focus:border-[#dc2626]" : "border-[#e2e8f0] dark:border-[#2d3348] focus:border-[#4f46e5]"}`}
                        placeholder="0"
                      />
                      {stockpileError && (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <AlertCircleIcon className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                          <p className="text-xs text-[#dc2626] ">
                            {t(lb.errStockpile, lang)}
                          </p>
                        </div>
                      )}
                      {fStockpile && !stockpileError && qtyNum > 0 && (
                        <p className="text-xs text-[#059669] mt-1 ">
                          ແຮ່ໃນສາງ: {selectedStockpileQty.toLocaleString()} T —
                          ມີພຽງພໍ
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Step 3 */}
                {step === 3 && (
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                        {t(lb.fieldBuyer, lang)}
                      </label>
                      <input
                        type="text"
                        value={fBuyer}
                        onChange={(e) => setFBuyer(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        placeholder="e.g. China Gold Corp"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                        {t(lb.fieldPrice, lang)}
                      </label>
                      <NumberInput
                        value={fPrice}
                        onChange={(v) => setFPrice(v)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        placeholder="0"
                      />
                    </div>
                  </div>
                )}

                {/* Step 4 */}
                {step === 4 && (
                  <div className="flex flex-col gap-3">
                    <div className="p-4 rounded-2xl bg-[#eef2ff] dark:bg-[#1e2055]/30 border border-[#c7d2fe] dark:border-[#312e81]/50">
                      <p className="text-xs text-[#64748b] mb-1 ">
                        {t(lb.royaltyCalc, lang)}
                      </p>
                      <p className="text-2xl font-bold text-[#4f46e5] ">
                        $
                        {royaltyCalc.toLocaleString(undefined, {
                          maximumFractionDigits: 2,
                        })}
                      </p>
                      <p className="text-xs text-[#7c3aed] mt-1 ">
                        {qtyNum.toLocaleString()} T × $
                        {priceNum.toLocaleString()} × 5%
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#0f111a] text-xs  text-[#64748b] space-y-1.5">
                      <div className="flex justify-between">
                        <span>{t(lb.fieldConcession, lang)}:</span>
                        <span className="text-[#1e293b] dark:text-white font-medium">
                          {fConcession || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t(lb.fieldQuota, lang)}:</span>
                        <span className="text-[#1e293b] dark:text-white font-medium">
                          {selectedApprovedSalesPlan?.label || fQuota || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t(lb.fieldStockpile, lang)}:</span>
                        <span className="text-[#1e293b] dark:text-white font-medium">
                          {fStockpile || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t(lb.fieldQty, lang)}:</span>
                        <span className="text-[#1e293b] dark:text-white font-medium">
                          {qtyNum.toLocaleString()} T
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t(lb.fieldBuyer, lang)}:</span>
                        <span className="text-[#1e293b] dark:text-white font-medium">
                          {fBuyer || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t(lb.fieldPrice, lang)}:</span>
                        <span className="text-[#1e293b] dark:text-white font-medium">
                          ${priceNum.toLocaleString()}/T
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Dialog Footer */}
              <div className="flex items-center justify-between gap-2 px-6 pt-4 pb-5">
                <button
                  onClick={() => {
                    if (step === 1) {
                      setCreateOpen(false);
                      resetForm();
                    } else setStep((s) => s - 1);
                  }}
                  className="flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f111a]  transition-colors"
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                  {step === 1
                    ? lang === "lo"
                      ? "ຍົກເລີກ"
                      : "Cancel"
                    : lang === "lo"
                      ? "ກ່ອນໜ້າ"
                      : "Back"}
                </button>
                <div className="flex items-center gap-2">
                  {step === 4 && (
                    <button
                      onClick={handleSaveDraft}
                      className="flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f111a]  transition-colors"
                    >
                      <SaveIcon className="w-4 h-4" />
                      {t(lb.btnSaveDraft, lang)}
                    </button>
                  )}
                  {step < 4 ? (
                    <button
                      onClick={() => {
                        if (step === 2 && stockpileError) return;
                        setStep((s) => s + 1);
                      }}
                      disabled={Boolean(step === 2 && stockpileError)}
                      className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold  transition-colors"
                    >
                      {lang === "lo" ? "ຕໍ່ໄປ" : "Next"}
                      <ChevronRightIcon className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={handleSubmit}
                      className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold  transition-colors"
                    >
                      <SendIcon className="w-4 h-4" />
                      {t(lb.btnSubmit, lang)}
                    </button>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      {/* ── View Detail Full Page ── */}
      {viewRow && (
        <>
          {/* ── Sticky header ── */}
          <div className="sticky top-[64px] z-10 bg-[#f8faff]/90 dark:bg-[#0f111a]/90 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#2d3348] px-4 sm:px-6 py-3">
            <nav className="flex items-center gap-1.5 text-xs text-[#64748b]  mb-2">
              <button
                onClick={() => {
                  setViewRow(null);
                  setDocOpen(false);
                }}
                className="hover:text-[#4f46e5] transition-colors"
              >
                {t(lb.bcHome, lang)}
              </button>
              <ChevronRightIcon className="w-3 h-3" />
              <span>{t(lb.bcProd, lang)}</span>
              <ChevronRightIcon className="w-3 h-3" />
              <span className="text-[#4f46e5] font-medium">
                {lang === "lo" ? "ລາຍລະອຽດການຈຳໜ່າຍ" : "Declaration Details"}
              </span>
            </nav>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setViewRow(null);
                    setDocOpen(false);
                  }}
                  className="w-8 h-8 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f1f5f9] dark:hover:bg-[#22263a] flex items-center justify-center transition-colors"
                >
                  <ArrowLeftIcon className="w-4 h-4 text-[#64748b]" />
                </button>
                <h1 className="text-lg font-bold text-[#1e293b] dark:text-white  leading-tight">
                  {lang === "lo"
                    ? "ລາຍລະອຽດຕາມດຳວດຳລຳສຶນພະຍາກອນແຮ່ທາດ"
                    : "Mineral Sales Declaration Details"}
                </h1>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f1f5f9] dark:hover:bg-[#22263a] text-sm text-[#64748b] dark:text-white  transition-colors"
              >
                <PrinterIcon className="w-4 h-4" />
                {lang === "lo" ? "ພິມເກະສາ" : "Print"}
              </button>
            </div>
          </div>

          {/* ── Page body ── */}
          <div className="px-4 sm:px-6 py-5 max-w-[1400px] mx-auto">
            {/* Status tag row */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#deddff] bg-[#eef2ff] text-[#4f46e5] text-sm font-semibold ">
                {lang === "lo" ? "ລະຫັດອ້າງອີງ:" : "Reference:"} {viewRow.id}
              </span>
              <StatusBadge status={viewRow.status} lang={lang} />
            </div>

            {/* Company name + subtitle */}
            <div className="mb-5">
              <h2 className="text-xl font-bold text-[#1e293b] dark:text-white ">
                {viewRow.company}
              </h2>
              <p className="text-sm text-[#64748b] dark:text-[#94a3b8]  mt-0.5">
                {lang === "lo" ? "ສຳປະທານ ປີ 2024" : "Concession Year 2024"} |{" "}
                {lang === "lo" ? "ປະເພດ:" : "Type:"}{" "}
                {lang === "lo" ? viewRow.mineral : viewRow.mineralEn}
              </p>
            </div>

            {/* 2-col layout */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5">
              {/* LEFT COLUMN */}
              <div className="space-y-4">
                {/* Company info card */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#4f46e5]" />
                    <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                      {lang === "lo" ? "ຂໍ້ມູນບໍລິສັດ" : "Company Information"}
                    </h3>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-4">
                      {[
                        {
                          label:
                            lang === "lo"
                              ? "ເລກທະບຽນວິສາຫະກິດ"
                              : "Enterprise Number",
                          value: "328287258-0-00",
                          span: false,
                        },
                        {
                          label: lang === "lo" ? "ຊື່ບໍລິສັດ" : "Company Name",
                          value: viewRow.company,
                          span: false,
                        },
                        {
                          label: lang === "lo" ? "ວັນຜ່ານກຳນົດ" : "Due Date",
                          value: "-",
                          span: false,
                        },
                        {
                          label: lang === "lo" ? "ສະຖານະ" : "Status",
                          value: null,
                          badge: true,
                          span: false,
                        },
                        {
                          label:
                            lang === "lo"
                              ? "ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (TIN)"
                              : "TIN",
                          value: "77545728300",
                          span: false,
                        },
                        {
                          label:
                            lang === "lo" ? "ເລກທີສຳປະທານ" : "Concession No.",
                          value: "-",
                          span: false,
                        },
                        {
                          label: lang === "lo" ? "ວັນໄສ້" : "Issue Date",
                          value: "-",
                          span: false,
                        },
                        {
                          label: lang === "lo" ? "ທີ່ຢູ່ (Address)" : "Address",
                          value: "Phonsinouam, Sisattanak, Vientiane Capital",
                          span: true,
                        },
                      ].map((item, i) => (
                        <div
                          key={i}
                          className={
                            item.span ? "col-span-2 md:col-span-4" : ""
                          }
                        >
                          <p className="text-[11px] text-[#94a3b8]  mb-0.5">
                            {item.label}
                          </p>
                          {item.badge ? (
                            <StatusBadge status={viewRow.status} lang={lang} />
                          ) : (
                            <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                              {item.value}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Declaration items card */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#059669]" />
                    <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                      {lang === "lo"
                        ? "ຂໍ້ມູນລາຍການຈຳໜ່າຍແຮ່ທາດ"
                        : "Declaration Items"}
                    </h3>
                  </div>
                  <div className="p-5 space-y-5">
                    {[
                      {
                        no: "4642/ສນ.ທນ6",
                        date: viewRow.date,
                        mineral:
                          lang === "lo" ? viewRow.mineral : viewRow.mineralEn,
                        grade: "9%",
                        moisture: "29.40",
                        qty: viewRow.qty,
                        royaltyPct: "52",
                        royaltyHalf: "0.50%",
                        price: viewRow.royalty,
                        priceUsd: viewRow.pricePerTon,
                      },
                    ].map((item, i) => (
                      <div key={i}>
                        <p className="text-xs font-bold text-[#4f46e5]  mb-3">
                          {lang === "lo"
                            ? `ລາຍການ #${i + 1}`
                            : `Batch #${i + 1}`}
                        </p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3">
                          {[
                            {
                              label:
                                lang === "lo"
                                  ? "ເລກທີສຳປະທານຂາຍ"
                                  : "Sales Concession No.",
                              value: item.no,
                            },
                            {
                              label: lang === "lo" ? "ຈີລວັນທີ" : "Date",
                              value: item.date,
                            },
                            {
                              label:
                                lang === "lo"
                                  ? "ປະເພດ (Mineral Type)"
                                  : "Mineral Type",
                              value: item.mineral,
                            },
                            {
                              label:
                                lang === "lo"
                                  ? "ອັດຕາຊີ່ໄດ້ລາຄາຂາຍ"
                                  : "Sale Grade %",
                              value: item.grade,
                            },
                            {
                              label:
                                lang === "lo" ? "ອຸນດາເຂດ (%)" : "Moisture %",
                              value: item.moisture,
                            },
                            {
                              label:
                                lang === "lo" ? "ຈຳນວນແຮ່ (ໂຕນ)" : "Qty (Tons)",
                              value: item.qty.toLocaleString(),
                            },
                            {
                              label: lang === "lo" ? "ຄວາມຮຸ (%)" : "Royalty %",
                              value: item.royaltyPct,
                            },
                            {
                              label:
                                lang === "lo" ? "ຄວາມຮຸ (50%)" : "Royalty 50%",
                              value: item.royaltyHalf,
                            },
                            {
                              label:
                                lang === "lo" ? "ລາຄາ (ໂດລາ)" : "Price (USD)",
                              value: `${item.price.toLocaleString()}`,
                            },
                            {
                              label:
                                lang === "lo"
                                  ? "ລາຄາຕໍ່ຫົວ (Spot/USD/oz)"
                                  : "Spot Price (USD/oz)",
                              value: `${item.priceUsd.toLocaleString()}`,
                            },
                          ].map((f, j) => (
                            <div key={j}>
                              <p className="text-[11px] text-[#94a3b8]  mb-0.5">
                                {f.label}
                              </p>
                              <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                                {f.value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Certificate card - paid */}
                {viewRow.status === "paid" && (
                  <div className="bg-[#f0fdf4] dark:bg-[#052e16]/20 border border-[#86efac] dark:border-[#16a34a]/30 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
                      <p className=" text-sm font-semibold text-[#059669]">
                        {lang === "lo" ? "ໜັງສືອອກແລ້ວ" : "Letter Issued"}
                      </p>
                    </div>
                    <p className=" text-xs text-[#166534] dark:text-[#86efac]">
                      {lang === "lo" ? "ໜັງສືແຈ້ງ" : "Declaration letter"}{" "}
                      {viewRow.id}{" "}
                      {lang === "lo"
                        ? "ໄດ້ຮັບການອະນຸມັດ ແລະ ອອກແລ້ວ"
                        : "has been approved and issued"}
                    </p>
                    <div className="flex items-center gap-2 mt-3">
                      <Button
                        size="sm"
                        className="gap-1.5 text-xs rounded-lg bg-[#059669] hover:bg-[#047857] text-white "
                        onClick={() => setDocOpen(true)}
                      >
                        <FileTextIcon className="w-3 h-3" />
                        {lang === "lo" ? "ເບິ່ງໜັງສືແຈ້ງ" : "View Letter"}
                      </Button>
                      <Button
                        size="sm"
                        className="gap-1.5 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white "
                      >
                        <DownloadIcon className="w-3 h-3" />
                        {lang === "lo" ? "ດາວໂຫຼດ" : "Download"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Workflow Tracking */}
              <div>
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] sticky top-[130px]">
                  <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
                      <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                        {lang === "lo"
                          ? "ການຕິດຕາມ Workflow"
                          : "Workflow Tracking"}
                      </h3>
                    </div>
                    <button className="text-xs text-[#4f46e5]  hover:underline">
                      {lang === "lo" ? "ຄຳຍ່ຽນ" : "History"}
                    </button>
                  </div>
                  {viewRow.status === "cancelled" && (
                    <div className="mx-5 mt-4 bg-[#fef2f2] border border-[#fecaca] rounded-xl p-3 flex items-center gap-2">
                      <XCircleIcon className="w-4 h-4 text-[#dc2626] shrink-0" />
                      <p className=" text-xs text-[#dc2626]">
                        {lang === "lo"
                          ? "ຄຳຮ້ອງຖືກຍົກເລີກ — ກະລຸນາຕິດຕໍ່ຫ້ອງການ"
                          : "Request cancelled — please contact the office"}
                      </p>
                    </div>
                  )}
                  <div className="p-5 space-y-1">
                    {MSD_STEP_PERSONS.map((person, idx) => {
                      const stepStatus = getMsdStepStatus(viewRow.status, idx);
                      const done = stepStatus === "done";
                      const active = stepStatus === "active";
                      const cancelled = stepStatus === "cancelled";
                      const waiting = stepStatus === "pending";
                      return (
                        <div key={idx}>
                          <div className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${done ? "bg-[#eefff5] text-[#059669]" : active ? "bg-[#4f46e5] text-white" : cancelled ? "bg-[#fef2f2] text-[#dc2626]" : "bg-[#f1f5f9] dark:bg-[#1e2235] text-[#94a3b8]"}`}
                              >
                                {done ? (
                                  <CheckCircle2Icon className="w-4 h-4" />
                                ) : active ? (
                                  <ClockIcon className="w-4 h-4" />
                                ) : cancelled ? (
                                  <XCircleIcon className="w-4 h-4" />
                                ) : (
                                  <span className="text-xs font-bold ">
                                    {idx + 1}
                                  </span>
                                )}
                              </div>
                              {idx < MSD_STEP_PERSONS.length - 1 && (
                                <div
                                  className={`w-0.5 flex-1 my-1 min-h-[16px] ${done ? "bg-[#86efac]" : "bg-[#e2e8f0] dark:bg-[#2d3348]"}`}
                                />
                              )}
                            </div>
                            <div className="flex-1 pb-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p
                                  className={` text-[13px] font-semibold ${done ? "text-[#059669]" : active ? "text-[#4f46e5]" : cancelled ? "text-[#dc2626]" : "text-[#94a3b8] dark:text-[#64748b]"}`}
                                >
                                  {lang === "lo"
                                    ? `ຂັ້ນຕອນ ${idx + 1}`
                                    : `Step ${idx + 1}`}
                                  : {msdStepTitles[idx]}
                                </p>
                                {active && (
                                  <span className="text-[10px] bg-[#eef2ff] text-[#4f46e5] px-2 py-0.5 rounded-full  animate-pulse">
                                    {lang === "lo"
                                      ? "ກຳລັງດຳເນີນ"
                                      : "In Progress"}
                                  </span>
                                )}
                                {done && (
                                  <span className="text-[10px] bg-[#eefff5] text-[#059669] px-2 py-0.5 rounded-full ">
                                    {lang === "lo" ? "ສຳເລັດ" : "Done"}
                                  </span>
                                )}
                                {cancelled && (
                                  <span className="text-[10px] bg-[#fef2f2] text-[#dc2626] px-2 py-0.5 rounded-full ">
                                    {lang === "lo" ? "ຍົກເລີກ" : "Cancelled"}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1">
                                <div
                                  className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold text-white"
                                  style={{ background: person.color }}
                                >
                                  {person.avatar}
                                </div>
                                <div>
                                  <p className=" text-[12px] font-semibold text-[#1e293b] dark:text-white">
                                    {lang === "lo"
                                      ? person.name
                                      : person.nameEn}
                                  </p>
                                  <p className=" text-[11px] text-[#94a3b8]">
                                    {lang === "lo"
                                      ? person.dept
                                      : person.deptEn}
                                  </p>
                                </div>
                              </div>
                              {done && hasSignature[idx] && (
                                <div className="flex gap-1.5 mt-1.5">
                                  <span className="text-[9px] bg-[#eef2ff] text-[#4f46e5] px-1.5 py-0.5 rounded ">
                                    ✓ e-Signature
                                  </span>
                                  {hasStamp[idx] && (
                                    <span className="text-[9px] bg-[#f0fdf4] text-[#16a34a] px-1.5 py-0.5 rounded ">
                                      ✓ {lang === "lo" ? "ປະທັບຕາ" : "Stamp"}
                                    </span>
                                  )}
                                </div>
                              )}
                              {active && actionBtns[idx] && (
                                <div className="mt-2 flex gap-2">
                                  <Button
                                    size="sm"
                                    className="h-7 px-3 text-[11px] bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg gap-1 "
                                    onClick={
                                      idx === 3
                                        ? () => setDocOpen(true)
                                        : undefined
                                    }
                                  >
                                    <CheckCircle2Icon className="w-3 h-3" />
                                    {actionBtns[idx]}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-3 text-[11px] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] rounded-lg "
                                  >
                                    {lang === "lo" ? "ສົ່ງຄືນ" : "Return"}
                                  </Button>
                                </div>
                              )}
                              {waiting && (
                                <p className=" text-[10px] text-[#cbd5e1] mt-0.5">
                                  {lang === "lo"
                                    ? "ລໍຖ້າຂັ້ນຕອນກ່ອນ"
                                    : "Awaiting previous step"}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="px-5 pb-4 pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                    <p className=" text-xs text-[#64748b]">
                      {lang === "lo" ? "ຄຳເຫັນ" : "Comments"} 0
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] "
                    >
                      {lang === "lo" ? "ຄຳຫຼ້າສຸດ" : "Latest"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── ໜັງສືແຈ້ງຈຳໜ່າຍ Document – Full-screen A4 Modal ── */}
      {viewRow && docOpen && (
        <MineralSalesLetter
          row={viewRow}
          lang={lang}
          onClose={() => setDocOpen(false)}
        />
      )}
    </div>
  );
}
