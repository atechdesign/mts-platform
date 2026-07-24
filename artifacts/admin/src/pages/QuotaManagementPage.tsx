import {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
  useLayoutEffect,
  Fragment,
} from "react";
import { useLocation } from "wouter";
import { formatNumber } from "@/lib/utils";
import { DropdownFilter } from "@/components/DropdownFilter";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { MTSTableFooter } from "@/components/MTSTableFooter";
import { NumberInput } from "@/components/NumberInput";
import {
  getQuotaWorkflowSteps,
  pickQuotaWorkflowSteps,
} from "@/lib/approvalWorkflowData";
import { useLanguage } from "@/lib/useLanguage";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useReadStatus } from "@/lib/useReadStatus";
import { usePersistentColVis } from "@/lib/usePersistentColVis";
import { useTabParam } from "@/hooks/useTabParam";
import { useBulkSelection } from "@/lib/useBulkSelection";
import {
  fetchTransportManifestViews,
  TRANSPORT_MANIFESTS_VIEW_KEY,
  type TransportManifestView,
} from "@/lib/transportManifests";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import CreateSalesPlanForm from "@/components/CreateSalesPlanForm";
import CreateAnnualQuotaForm from "@/components/CreateAnnualQuotaForm";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  TruckIcon,
  AlertTriangleIcon,
  AlertCircleIcon,
  CheckCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  XCircleIcon,
  BanIcon,
  ArrowRightIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  FilterIcon,
  ChevronUpIcon,
  ChevronLeftIcon,
  BarChart3Icon,
  BanknoteIcon,
  PackageIcon,
  Building2Icon,
  FactoryIcon,
  FileTextIcon,
  BotIcon,
  GitBranchIcon,
  ClipboardCheckIcon,
  DownloadIcon,
  PlusIcon,
  UserIcon,
  Settings2Icon,
  XIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  PencilIcon,
  Trash2Icon,
  EyeIcon,
  CircleIcon,
  CircleDotIcon,
  BuildingIcon,
  ShieldIcon,
  SaveIcon,
  CheckIcon,
  SendIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  CalculatorIcon,
  ReceiptIcon,
  MapPinIcon,
  QrCodeIcon,
  ClipboardListIcon,
  CreditCardIcon,
  CalendarIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuotaSummary } from "@/hooks/api/useQuotaSummary";
import { useMinerals } from "@/hooks/useMasterDataCategory";
import type { CompanyData } from "@/lib/companyData";
import { CompanyAvatar } from "@/components/CompanyAvatar";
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
  pageTitle: {
    lo: "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ",
    en: "Quota & Sales Management",
  },
  pageDesc: {
    lo: "ຈັດການໂຄຕ້າ ແລະ ຕິດຕາມການແຈ້ງຈຳໜ່າຍໃນໂມດູນດຽວ",
    en: "Manage quotas and track mineral sales declarations in one unified module",
  },
  bcHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  bcQuota: { lo: "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ", en: "Quota & Sales Management" },
  tabAnnual: { lo: "ແຜນໂຄຕ້າປະຈຳປີ", en: "Annual Quota Plan" },
  tabDistribution: { lo: "ໂຄຕ້າຈັດຈຳໜ່າຍ", en: "Distribution Quota" },
  tabCarryover: { lo: "ຍົກຍອດຂ້າມປີ & ຄ່າປັບ", en: "Carryover & Fines" },
  tabCompany: { lo: "ໂຄຕ້າແຕ່ລະບໍລິສັດ", en: "Company Quota Status" },
  search: { lo: "ຄົ້ນຫາບໍລິສັດ...", en: "Search company..." },
  filter: { lo: "ກັ່ນຕອງ", en: "Filter" },
  year: { lo: "ປີ", en: "Year" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  annualQuota: { lo: "ແຜນໂຄຕ້າປະຈຳປີ", en: "Annual Quota Plan" },
  declaredQty: { lo: "ແຈ້ງຈຳໜ່າຍ (T)", en: "Declared (T)" },
  used: { lo: "ຈຳໜ່າຍ", en: "Sales/Export" },
  transport: { lo: "ເຄື່ອນຍ້າຍ (T)", en: "Transport (T)" },
  remaining: { lo: "ຄົງເຫຼືອ", en: "Balance" },
  utilization: {
    lo: "ອັດຕາການໃຊ້ແຜນຈຳໜ່າຍ",
    en: "Sales Plan Utilization",
  },
  approvalStatus: { lo: "ສະຖານະອະນຸມັດ", en: "Approval Status" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  pending: { lo: "ລໍຖ້າອະນຸມັດ", en: "Pending" },
  noQuotaPlan: { lo: "ຍັງບໍ່ມີ Quota Plan", en: "No Quota Plan Yet" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  suspended: { lo: "ລະງັບ", en: "Suspended" },
  active: { lo: "ໃຊ້ງານ", en: "Active" },
  exhausted: { lo: "ໝົດແລ້ວ", en: "Exhausted" },
  tons: { lo: "ໂຕນ", en: "tons" },
  actions: { lo: "ຈັດການ", en: "Actions" },
  viewDetail: { lo: "ເບິ່ງລາຍລະອຽດ", en: "View Details" },
  totalAnnualQuota: { lo: "ໂຄຕ້າປະຈຳປີທັງໝົດ", en: "Total Annual Quota" },
  totalAllocated: { lo: "ໂຄຕ້າທີ່ອະນຸມັດ", en: "Approved Quota" },
  totalUsed: { lo: "ປະລິມານທີ່ຈຳໜ່າຍ", en: "Actual Sales/Export" },
  totalRemaining: { lo: "ໂຄຕ້າຄົງເຫຼືອ", en: "Balance Quota" },
  approvedCount: { lo: "ອະນຸມັດ", en: "Approved" },
  pendingCount: { lo: "ລໍຖ້າ", en: "Pending" },
  quotaByMineral: { lo: "ໂຄຕ້າຕາມປະເພດແຮ່ທາດ", en: "Quota by Mineral Type" },
  approvalOverview: { lo: "ພາບລວມການອະນຸມັດ", en: "Approval Overview" },
  period: { lo: "ໄລຍະ", en: "Period" },
  quarter: { lo: "ໄຕມາດ", en: "Quarter" },
  month: { lo: "ເດືອນ", en: "Month" },
  distributionQuota: { lo: "ໂຄຕ້າຈັດຈຳໜ່າຍ", en: "Distribution Quota" },
  quarterlyAllocation: { lo: "ຈັດສັນລາຍໄຕມາດ", en: "Quarterly Allocation" },
  monthlyAllocation: { lo: "ຈັດສັນລາຍເດືອນ", en: "Monthly Allocation" },
  autoDeduction: { lo: "ຕັດອັດຕະໂນມັດ", en: "Auto-deducted" },
  autoDeductDesc: {
    lo: "ລະບົບຕັດໂຄຕ້າອັດຕະໂນມັດເມື່ອລົດອອກຈາກບໍ່",
    en: "System auto-deducts when truck leaves mine",
  },
  vehicleLeft: { lo: "ລົດອອກຈາກບໍ່", en: "Vehicle left mine" },
  deducted: { lo: "ຖືກຕັດ", en: "Deducted" },
  recentDeductions: { lo: "ການຕັດໂຄຕ້າລ່າສຸດ", en: "Recent Deductions" },
  plate: { lo: "ປ້າຍລົດ", en: "Plate" },
  weight: { lo: "ນ້ຳໜັກ", en: "Weight" },
  time: { lo: "ເວລາ", en: "Time" },
  route: { lo: "ເສັ້ນທາງ", en: "Route" },
  carryoverAlerts: {
    lo: "ແຈ້ງເຕືອນຍົກຍອດຂ້າມປີ",
    en: "Cross-year Carryover Alerts",
  },
  carryoverDesc: {
    lo: "ບໍລິສັດທີ່ມີໂຄຕ້າເຫຼືອ/ເກີນຈາກປີກ່ອນ ອາດຖືກຄິດຄ່າປັບ",
    en: "Companies with quota remaining/exceeded from prior year may incur fines",
  },
  carryoverAmount: { lo: "ຍອດຍົກ", en: "Carryover Amount" },
  fineRate: { lo: "ອັດຕາຄ່າປັບ", en: "Fine Rate" },
  fineAmount: { lo: "ຄ່າປັບ (ກີບ)", en: "Fine Amount (LAK)" },
  fineStatus: { lo: "ສະຖານະຄ່າປັບ", en: "Fine Status" },
  finePaid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  fineUnpaid: { lo: "ຍັງບໍ່ຊຳລະ", en: "Unpaid" },
  finePartial: { lo: "ຊຳລະບາງສ່ວນ", en: "Partial" },
  overUsed: { lo: "ໃຊ້ເກີນ", en: "Over-used" },
  underUsed: { lo: "ໃຊ້ບໍ່ໝົດ", en: "Under-used" },
  fineCalculation: { lo: "ຄິດໄລ່ຄ່າປັບ", en: "Fine Calculation" },
  totalFines: { lo: "ຄ່າປັບທັງໝົດ", en: "Total Fines" },
  unpaidFines: { lo: "ຄ່າປັບຄ້າງ", en: "Unpaid Fines" },
  paidFines: { lo: "ຊຳລະແລ້ວ", en: "Paid Fines" },
  // ── Rollover / Carryover dialog ────────────────────────────────────
  rolloverAction: { lo: "ຍົກຍອດໄປປີໃໝ່", en: "Roll Over to New Year" },
  rolloverDialogTitle: {
    lo: "ຍົກຍອດໂຄຕ້າເຫຼືອໄປປີໃໝ່",
    en: "Roll Over Remaining Quota to New Year",
  },
  rolloverDialogDesc: {
    lo: "ສ້າງແຜນລູກໃໝ່ຈາກຍອດເຫຼືອ + ບັນທຶກ audit ໃນ transaction ດຽວ",
    en: "Create a new child plan from the remaining balance — atomic transaction with audit log",
  },
  rolloverParent: { lo: "ແຜນຕົ້ນທາງ", en: "Parent Plan" },
  rolloverRemaining: { lo: "ຍອດທີ່ຈະຍົກ", en: "Amount to Roll Over" },
  rolloverTargetYear: { lo: "ປີປາຍທາງ", en: "Target Year" },
  rolloverTargetHalf: { lo: "ໄລຍະ", en: "Period" },
  rolloverHalfFull: { lo: "ປີເຕັມ", en: "Full Year" },
  rolloverHalfH1: { lo: "ຄຶ່ງປີທຳອິດ (H1)", en: "First Half (H1)" },
  rolloverHalfH2: { lo: "ຄຶ່ງປີຫຼັງ (H2)", en: "Second Half (H2)" },
  rolloverNote: { lo: "ໝາຍເຫດ", en: "Note" },
  rolloverNoteHint: {
    lo: "ເຫດຜົນ/ບໍລິບົດ ຂອງການຍົກຍອດ (ບໍ່ບັງຄັບ)",
    en: "Reason / context for this rollover (optional)",
  },
  rolloverWithFine: { lo: "ເພີ່ມຄ່າປັບ", en: "Attach Fine" },
  rolloverFineType: { lo: "ປະເພດຄ່າປັບ", en: "Fine Type" },
  rolloverFineUnderuse: { lo: "ໃຊ້ບໍ່ໝົດ", en: "Underuse" },
  rolloverFineLate: { lo: "ລາຍງານຊ້າ", en: "Late Report" },
  rolloverFineManual: { lo: "ປັບເອງ", en: "Manual" },
  rolloverFinePenalty: { lo: "ຄ່າປັບຍົກຍອດ", en: "Rollover Penalty" },
  rolloverConfirm: { lo: "ຢືນຢັນຍົກຍອດ", en: "Confirm Rollover" },
  rolloverCancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  rolloverSuccess: { lo: "ຍົກຍອດສຳເລັດ", en: "Rollover Complete" },
  rolloverFailed: { lo: "ຍົກຍອດລົ້ມເຫຼວ", en: "Rollover Failed" },
  // ── Fine actions ───────────────────────────────────────────────────
  fineCreateAction: { lo: "ສ້າງຄ່າປັບ", en: "Create Fine" },
  finePayAction: { lo: "ຊຳລະ", en: "Mark Paid" },
  fineWaiveAction: { lo: "ຍົກເວັ້ນ", en: "Waive" },
  finePending: { lo: "ລໍຖ້າຊຳລະ", en: "Pending" },
  fineWaived: { lo: "ຍົກເວັ້ນແລ້ວ", en: "Waived" },
  finePaidStatus: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  fineDialogTitle: { lo: "ສ້າງຄ່າປັບໃໝ່", en: "Create New Fine" },
  fineAmountLabel: { lo: "ຈຳນວນເງິນ (LAK)", en: "Amount (LAK)" },
  fineReasonLabel: { lo: "ເຫດຜົນ", en: "Reason" },
  fineReasonHint: { lo: "ອະທິບາຍສາເຫດຄ່າປັບ", en: "Describe the fine reason" },
  quotaStatus: { lo: "ສະຖານະໂຄຕ້າ", en: "Quota Status" },
  companyQuotaSummary: {
    lo: "ສະຫຼຸບໂຄຕ້າແຕ່ລະບໍລິສັດ",
    en: "Company Quota Summary",
  },
  concession: { lo: "ໂຄງການ/ສຳປະທານ", en: "Concession Project" },
  approvedBy: { lo: "ອະນຸມັດໂດຍ", en: "Approved By" },
  approvedDate: { lo: "ວັນທີ່ອະນຸມັດ", en: "Approved Date" },
  detailTitle: { lo: "ລາຍລະອຽດໂຄຕ້າ", en: "Quota Details" },
  quarterlyBreakdown: { lo: "ແຍກຕາມໄຕມາດ", en: "Quarterly Breakdown" },
  q1: { lo: "ໄຕມາດ 1", en: "Q1" },
  q2: { lo: "ໄຕມາດ 2", en: "Q2" },
  q3: { lo: "ໄຕມາດ 3", en: "Q3" },
  q4: { lo: "ໄຕມາດ 4", en: "Q4" },
  allocated: { lo: "ອະນຸມັດ", en: "Approved" },
  noData: { lo: "ບໍ່ມີຂໍ້ມູນ", en: "No data" },
  companyCount: { lo: "ບໍລິສັດ", en: "Companies" },
  tabFinancial: { lo: "ພັນທະການເງິນ", en: "Financial Integration" },
  financialTitle: {
    lo: "ພັນທະ/ຄ່າໃຊ້ຈ່າຍ ແລະ ສະຖານະການຊຳລະ",
    en: "Financial Obligations & Payment Status",
  },
  financialDesc: {
    lo: "ຄິດໄລ່ພັນທະ/ຄ່າໃຊ້ຈ່າຍ ແລະ ກວດສອບສະຖານະການຊຳລະເງິນຂອງແຕ່ລະບໍລິສັດ",
    en: "Calculate obligations/fees and verify payment status for each company",
  },
  resourceFee: { lo: "ຄ່າຊັບພະຍາກອນ", en: "Resource Fee" },
  royaltyFee: { lo: "ຄ່າພາກຫຼວງ", en: "Royalty" },
  concessionFee: { lo: "ຄ່າສຳປະທານ", en: "Concession Fee" },
  environmentFee: { lo: "ຄ່າສິ່ງແວດລ້ອມ", en: "Environment Fee" },
  totalObligation: { lo: "ພັນທະທັງໝົດ", en: "Total Obligation" },
  paidAmount: { lo: "ຊຳລະແລ້ວ", en: "Paid Amount" },
  outstandingAmount: { lo: "ຍັງຄ້າງ", en: "Outstanding" },
  paymentStatus: { lo: "ສະຖານະການຊຳລະ", en: "Payment Status" },
  fullyPaid: { lo: "ຊຳລະຄົບ", en: "Fully Paid" },
  partiallyPaid: { lo: "ຊຳລະບາງສ່ວນ", en: "Partially Paid" },
  overdue: { lo: "ເກີນກຳນົດ", en: "Overdue" },
  feePerTon: { lo: "ຄ່າທຳນຽມຕໍ່ໂຕນ", en: "Fee per Ton" },
  lastPayment: { lo: "ຊຳລະຫຼ້າສຸດ", en: "Last Payment" },
  nextDue: { lo: "ກຳນົດຊຳລະ", en: "Due Date" },
  totalObligationAll: {
    lo: "ພັນທະທັງໝົດ (ທຸກບໍລິສັດ)",
    en: "Total Obligations (All)",
  },
  totalPaidAll: { lo: "ຊຳລະແລ້ວທັງໝົດ", en: "Total Paid" },
  totalOutstandingAll: { lo: "ຍອດຄ້າງທັງໝົດ", en: "Total Outstanding" },
  overdueCount: { lo: "ເກີນກຳນົດ", en: "Overdue" },
  viewInvoice: { lo: "ເບິ່ງໃບແຈ້ງໜີ້", en: "View Invoice" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

function getQuotaDisplayUnit(unit: unknown, lang: "lo" | "en"): string {
  const normalized = String(unit ?? "").trim();
  return normalized || t(lb.tons, lang);
}

function normalizeQuotaLookupValue(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeQuotaMineralLookupValue(value: unknown): string {
  const normalized = normalizeQuotaLookupValue(value);
  if (!normalized) return "";

  switch (normalized) {
    case "iron":
    case "iron ore":
    case "ເຫຼັກ":
    case "ແຮ່ເຫຼັກ":
      return "iron";
    case "gold":
    case "ຄໍາ":
    case "ທອງຄຳ":
      return "gold";
    case "copper":
    case "ທອງແດງ":
      return "copper";
    case "coal":
    case "ຖ່ານຫີນ":
      return "coal";
    case "potash":
    case "ໂພແທດ":
      return "potash";
    case "tin":
    case "ກົ່ວ":
      return "tin";
    default:
      return normalized;
  }
}

function buildQuotaTinKey(tin: unknown, mineral: unknown): string {
  const tinKey = normalizeQuotaLookupValue(tin);
  const mineralKey = normalizeQuotaMineralLookupValue(mineral);
  if (!tinKey || !mineralKey) return "";
  return `${tinKey}|${mineralKey}`;
}

function buildQuotaCompanyKey(company: unknown, mineral: unknown): string {
  const companyKey = normalizeQuotaLookupValue(company);
  const mineralKey = normalizeQuotaMineralLookupValue(mineral);
  if (!companyKey || !mineralKey) return "";
  return `${companyKey}|${mineralKey}`;
}

function parseQuotaNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const parsed = Number(raw.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeQuotaDate(value: unknown): string {
  if (!value) return "";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? String(value).slice(0, 10)
    : parsed.toISOString().slice(0, 10);
}

function getQuarterIndex(value: unknown): number {
  const normalized = normalizeQuotaDate(value);
  if (!normalized) return 0;
  const month = new Date(normalized).getUTCMonth();
  return Number.isNaN(month) ? 0 : Math.min(3, Math.max(0, Math.floor(month / 3)));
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

function parseQuotaSaleMeta(value: unknown): SalesPlanRemarkMeta | null {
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

function isQuotaSaleUsageRecord(value: {
  remark?: unknown;
  decisionNo?: unknown;
} | null | undefined): boolean {
  const remark = String(value?.remark || "").trim().toLowerCase();
  const decisionNo = String(value?.decisionNo || "").trim().toUpperCase();

  return (
    decisionNo.startsWith("CALC-") ||
    decisionNo.startsWith("DEDUCT-") ||
    remark.includes("auto-deducted") ||
    remark.includes("backfilled from approved calculation")
  );
}

function buildQuotaSaleMeta(meta: SalesPlanRemarkMeta): string {
  return JSON.stringify(meta);
}



const COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#059669",
  "#d97706",
];
const approvalColors = {
  approved: "#059669",
  pending: "#d97706",
  rejected: "#dc2626",
  suspended: "#6b7280",
};
const approvalBg = {
  approved:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
  pending:
    "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  rejected: "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400",
  suspended: "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
};

type DeclStatus_MSD = "draft" | "pending_tax" | "paid" | "cancelled";
interface Declaration_MSD {
  id: string;
  company: string;
  companyId?: number | null;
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
  status: DeclStatus_MSD;
  date: string;
}
const STATUS_CFG_MSD: Record<
  DeclStatus_MSD,
  { bg: string; icon: any; lo: string; en: string }
> = {
  draft: {
    bg: "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
    icon: FileTextIcon,
    lo: "ຮ່າງ",
    en: "Draft",
  },
  pending_tax: {
    bg: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    icon: ClockIcon,
    lo: "ລໍຖ້າອະນຸມັດ",
    en: "Pending Approval",
  },
  paid: {
    bg: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
    icon: CheckCircle2Icon,
    lo: "ອະນຸມັດແລ້ວ",
    en: "Approved",
  },
  cancelled: {
    bg: "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400",
    icon: XCircleIcon,
    lo: "ປະຕິເສດ",
    en: "Rejected",
  },
};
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
  /** Hex color, e.g. "#4f46e5". Used to derive a tinted card
   *  background (color + "14"), a soft border (color + "40"),
   *  the icon-badge background (color + "26"), and the value
   *  color. Matches the concession-project KPI card pattern. */
  color: string;
}) {
  return (
    <div
      className="rounded-xl border p-4 select-none"
      style={{
        backgroundColor: color + "14",
        borderColor: color + "40",
      }}
      data-testid={`stat-${title.replace(/\s/g, "-").toLowerCase()}`}
    >
      {/* Header row — title top-left, icon badge top-right. */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <p className="text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1] leading-tight">
          {title}
        </p>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: color + "26" }}
        >
          <Icon className="size-4" style={{ color }} />
        </div>
      </div>
      <p
        className="text-2xl font-extrabold leading-none tabular-nums"
        style={{ color }}
      >
        {value}
      </p>
      {sub && (
        <p className="mt-1.5 text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-tight">
          {sub}
        </p>
      )}
    </div>
  );
}

// CountBadge — small "×N" pill used on Annual Quota parent (group) rows
// to show how many mineral records contribute to each cell. Empty cells
// show "×0" in gray; cells with data use the column's accent colour.
function CountBadge({
  n,
  tone = "slate",
}: {
  n: number;
  tone?: "slate" | "violet" | "emerald" | "sky";
}) {
  const palette: Record<string, string> = {
    slate:
      "bg-[#f1f5f9] text-[#94a3b8] dark:bg-[#1e2235] dark:text-[#64748b]",
    violet: "bg-[#7c3aed] text-white",
    emerald: "bg-emerald-600 text-white",
    sky: "bg-[#0284c7] text-white",
  };
  const cls = n > 0 ? palette[tone] : palette.slate;
  return (
    <span
      className={`ml-1 inline-flex items-center justify-center min-w-[20px] h-4 px-1 rounded-full text-[9px] font-bold tabular-nums ${cls}`}
    >
      ×{n}
    </span>
  );
}

function ApprovalBadge({
  status,
  lang,
  label,
}: {
  status: "approved" | "pending" | "rejected" | "suspended";
  lang: "lo" | "en";
  label?: { lo: string; en: string };
}) {
  const icons = {
    approved: CheckCircle2Icon,
    pending: ClockIcon,
    rejected: XCircleIcon,
    suspended: BanIcon,
  };
  const labels = {
    approved: lb.approved,
    pending: lb.pending,
    rejected: lb.rejected,
    suspended: lb.suspended,
  };
  const Icon = icons[status];
  return (
    <Badge
      className={`gap-1 text-xs font-medium border-0 ${approvalBg[status]}`}
      data-testid={`badge-approval-${status}`}
    >
      <Icon className="w-3 h-3" />
      {t(label || labels[status], lang)}
    </Badge>
  );
}

function QuotaProgressBar({
  allocated,
  used,
  lang,
  unit,
}: {
  allocated: number;
  used: number;
  lang: "lo" | "en";
  unit?: string;
}) {
  const pct = allocated > 0 ? Math.min((used / allocated) * 100, 100) : 0;
  const overPct = used > allocated ? ((used - allocated) / allocated) * 100 : 0;
  const isOver = used > allocated;
  const displayUnit = getQuotaDisplayUnit(unit, lang);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs ">
        <span className="text-[#64748b]">
          {used.toLocaleString()} / {allocated.toLocaleString()} {displayUnit}
        </span>
        <span
          className={`font-semibold ${isOver ? "text-red-500" : pct > 80 ? "text-amber-500" : "text-emerald-600"}`}
        >
          {allocated > 0 ? ((used / allocated) * 100).toFixed(1) : 0}%
        </span>
      </div>
      <div className="relative h-2 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-all ${isOver ? "bg-red-500" : pct > 80 ? "bg-amber-500" : "bg-emerald-500"}`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
        {isOver && (
          <div
            className="absolute inset-y-0 right-0 rounded-r-full bg-red-300 dark:bg-red-700 animate-pulse"
            style={{ width: `${Math.min(overPct, 30)}%` }}
          />
        )}
      </div>
    </div>
  );
}

const QUOTA_MINERALS = [
  "ທອງຄຳ",
  "ທອງແດງ",
  "ແຮ່ເຫຼັກ",
  "ຖ່ານຫີນ",
  "ແຮ່ດີບຸກ",
  "ຫີນກາວ",
  "ຊີມັງ",
  "ໂພແທດ",
  "ບ໋ອກໄຊ",
];
const PAGE_SIZE = 10;

// Format any ISO/Date-ish value for the "Last Updated" column. Returns
// short dd/mm/yyyy + HH:MM in local time, or "—" when the input can't
// be parsed. Falls through invalid values gracefully because the data
// in this module mixes API timestamps with local-edit drafts.
function formatLastUpdated(value: unknown): string {
  if (!value) return "—";
  const d = new Date(value as string | number | Date);
  if (isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/** Split last-updated into date + time so the cell visibly shows both
 *  on separate lines. Falls back to "—" / blank when no timestamp. */
function splitLastUpdated(value: unknown): { date: string; time: string } {
  if (!value) return { date: "—", time: "" };
  const d = new Date(value as string | number | Date);
  if (isNaN(d.getTime())) return { date: "—", time: "" };
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return { date: `${dd}/${mm}/${yyyy}`, time: `${hh}:${min}` };
}

// Mineral → dot color map. Used by mineral chips on parent rows so
// each mineral gets a recognizable colour without changing the chip's
// neutral background. Lookups are forgiving of spelling/script variants.
function mineralDotColor(name: string): string {
  const n = String(name || "").toLowerCase();
  if (n.includes("ຄຳ") || n.includes("gold")) return "bg-[#f59e0b]";
  if (n.includes("ທອງ") || n.includes("copper")) return "bg-[#f97316]";
  if (n.includes("ເຫຼັກ") || n.includes("iron")) return "bg-[#8b5cf6]";
  if (n.includes("ເງິນ") || n.includes("silver")) return "bg-[#3b82f6]";
  if (n.includes("ຖ່ານ") || n.includes("coal")) return "bg-[#10b981]";
  if (n.includes("ດີບຸກ") || n.includes("tin")) return "bg-[#64748b]";
  if (n.includes("ບົ່ນ") || n.includes("ບົ່່ນ")) return "bg-[#06b6d4]";
  if (n.includes("ສັງກະສີ") || n.includes("zinc")) return "bg-[#a855f7]";
  if (n.includes("ໂປຕັສ") || n.includes("potash")) return "bg-[#eab308]";
  return "bg-[#94a3b8]";
}

const ANNUAL_COLS = [
  { key: "no", label: "ລຳດັບ", alwaysVisible: true },
  { key: "company", label: "ບໍລິສັດ", alwaysVisible: true },
  // Year column — surfaces ໂຄຕ້າປະຈຳປີ in its own cell instead of a
  // chip next to the company name. Adds horizontal scan-ability for
  // execs comparing quotas across years.
  { key: "year", label: "ແຜນປະຈຳປີ" },
  { key: "mineral", label: "ແຮ່ທາດ" },
  { key: "concession", label: "ໂຄງການ/ສຳປະທານ" },
  // NOTE: `agreement`, `cert`, `note` keys were previously listed here
  // but the table never gated cells on them (`{annualColVis.agreement
  // && <td>}` was never written). Toggling them in the column-settings
  // panel looked broken to users because the table stayed identical.
  // Dropped from the schema so the dropdown only shows columns the
  // table actually renders. If those columns get added back, re-add
  // both the entry here AND the matching `{annualColVis.x && ...}`
  // gates in the header + cell rendering further down.
  { key: "annualQuota", label: "ແຜນໂຄຕ້າປະຈຳປີ" },
  { key: "salesPlanQty", label: "ແຜນການຈຳໜ່າຍ" },
  // utilization = declaration / salesPlanQty — ຄອລຳນີ້ສະແດງ "ອັດຕາ
  // ການໃຊ້ແຜນຈຳໜ່າຍ" ຂອງແຜນຈຳໜ່າຍ. ວາງໄວ້ຂ້າງຂວາຂອງ ແຜນຈຳໜ່າຍ
  // ເພື່ອໃຫ້ admin ອ່ານທີ່ດຽວໄດ້ — ແຜນ + ການໃຊ້ ຂ້າງກັນ.
  { key: "utilization", label: "ອັດຕາການໃຊ້ແຜນຈຳໜ່າຍ" },
  { key: "declaration", label: "ແຈ້ງຈຳໜ່າຍ" },
  { key: "transport", label: "ການເຄື່ອນຍ້າຍ" },
  // ── Logistics tracking (added 2026-04) ──────────────────────────
  // origin     = ຈຳນວນລົດ + ຍອດແຮ່ທີ່ຂຶ້ນລົດທີ່ຕົ້ນທາງ (ໂຫລດ)
  // destination = ຈຳນວນລົດທີ່ມາຮອດ + ຍອດແຮ່ທີ່ໃຊ້ໄປຕົວຈິງ (ປາຍທາງ)
  { key: "origin", label: "ຕົ້ນທາງ" },
  { key: "destination", label: "ປາຍທາງ" },
  { key: "approvalStatus", label: "ສະຖານະ" },
  // Last-updated timestamp — falls back to createdAt when nothing has
  // been edited yet. Sits next to actions so admins can scan recency
  // before clicking the row's menu. Marked alwaysVisible so the user
  // preference panel can't accidentally hide it — newly created rows
  // need this column to be visible by default so the "latest at top"
  // sort makes sense.
  { key: "lastUpdated", label: "ອັບເດດຫຼ້າສຸດ", alwaysVisible: true },
  { key: "actions", label: "ຈັດການ", alwaysVisible: true },
];

// Sales Plan tab columns — match the canonical schema of
// ແຜນການຈຳໜ່າຍ.json (the merged 2025+2026 source file). Order mirrors
// the JSON so the column-settings dropdown reads naturally. The old
// buyer/salesType/period/lastUpdated columns were dropped because the
// source data no longer carries them.
const SP_COLS = [
  { key: "company", label: "ບໍລິສັດ", alwaysVisible: true },
  { key: "year", label: "ແຜນປະຈຳປີ" },
  { key: "concessionArea", label: "ບ່ອນຕັ້ງ" },
  { key: "mineral", label: "ຊະນິດແຮ່" },
  { key: "decisionNo", label: "ເລກທີ່ຄຳຕັດສິນ" },
  { key: "decisionDate", label: "ວັນທີຄຳຕັດສິນ" },
  { key: "certNo", label: "ເລກທີ່ໃບຢັ້ງຢືນ" },
  { key: "certDate", label: "ວັນທີໃບຢັ້ງຢືນ" },
  { key: "unit", label: "ໜ່ວຍ" },
  { key: "qtaExport", label: "ສົ່ງອອກ" },
  { key: "qtaDomestic", label: "ພາຍໃນ" },
  { key: "qty", label: "ລວມ", alwaysVisible: true },
  { key: "status", label: "ສະຖານະ" },
  { key: "executed", label: "ດຳເນີນແລ້ວ" },
  { key: "qtaRemaining", label: "ຄົງເຫຼືອ" },
  { key: "remark", label: "ໝາຍເຫດ" },
  // "ອັບເດດລ່າສຸດ" — always-visible so users see the create/edit
  // timestamp in 2-line date+time format. Combined with the
  // updatedAt → createdAt → decisionDate fallback chain below the
  // newest sales-plan row reliably lands at the top of the table.
  { key: "lastUpdated", label: "ອັບເດດລ່າສຸດ", alwaysVisible: true },
  { key: "actions", label: "ຈັດການ", alwaysVisible: true },
];

type QuotaManagementTab =
  | "annualQuota"
  | "productionPlan"
  | "salesPlan"
  | "declaration";

const QUOTA_MANAGEMENT_TABS = ["annualQuota", "declaration"] as const;
const ENABLE_QUOTA_MANAGEMENT_LEGACY_SUBVIEWS = false;
const EMPTY_QUOTA_ROWS: any[] = [];
const EMPTY_DB_SALES_DECLARATIONS: any[] = [];
const EMPTY_DB_QUOTA_SALES: any[] = [];
const EMPTY_SALES_PLAN_GROUPS: any[] = [];
const EMPTY_SALES_PLAN_KPIS = {
  planCount: 0,
  companyCount: 0,
  recordCount: 0,
  domestic: 0,
  exportQty: 0,
  pendingCount: 0,
  approvedCount: 0,
  rejectedCount: 0,
};
const EMPTY_SALES_PLAN_EXEC = new Map<string, { declared: number; moved: number }>();
const EMPTY_SALES_PLAN_LOGISTICS = new Map<string, any>();
const EMPTY_FINES_BY_PLAN_ID = new Map<number, any[]>();

// Declaration (ການແຈ້ງຈຳໜ່າຍ) tab columns. Same alwaysVisible /
// toggleable contract used by ANNUAL_COLS + SP_COLS so the column-
// settings dropdown can render them generically.
const DECL_COLS = [
  { key: "id", label: "ເລກທີ", alwaysVisible: true },
  { key: "date", label: "ວັນທີ" },
  { key: "company", label: "ບໍລິສັດ", alwaysVisible: true },
  { key: "mineral", label: "ແຮ່ທາດ" },
  { key: "qty", label: "ປະລິມານ (T)" },
  { key: "status", label: "ສະຖານະ" },
  { key: "action", label: "ການດຳເນີນ" },
  { key: "lastUpdated", label: "ອັບເດດຫຼ້າສຸດ" },
  { key: "actions", label: "ຈັດການ", alwaysVisible: true },
];

const CARRYOVER_COLS = [
  { key: "company", label: "ບໍລິສັດ", alwaysVisible: true },
  { key: "mineral", label: "ແຮ່ທາດ" },
  { key: "quotaStatus", label: "ສະຖານະໂຄຕ້າ" },
  { key: "carryover", label: "ຍອດຍົກ" },
  { key: "fineRate", label: "ອັດຕາຄ່າປັບ" },
  { key: "fineAmount", label: "ຄ່າປັບ" },
  { key: "fineStatus", label: "ສະຖານະຄ່າປັບ" },
  { key: "actions", label: "ຈັດການ", alwaysVisible: true },
];

const FINANCIAL_COLS = [
  { key: "company", label: "ບໍລິສັດ", alwaysVisible: true },
  { key: "mineral", label: "ແຮ່ທາດ" },
  { key: "usedTons", label: "ປະລິມານ (T)" },
  { key: "resourceFee", label: "ຄ່າຊັບພະຍາກອນ" },
  { key: "royalty", label: "ຄ່າພາກຫຼວງ" },
  { key: "concessionFee", label: "ຄ່າສຳປະທານ" },
  { key: "envFee", label: "ຄ່າສິ່ງແວດລ້ອມ" },
  { key: "obligation", label: "ພັນທະທັງໝົດ" },
  { key: "paid", label: "ຊຳລະແລ້ວ" },
  { key: "outstanding", label: "ຍັງຄ້າງ" },
  { key: "paymentStatus", label: "ສະຖານະ" },
  { key: "actions", label: "ຈັດການ", alwaysVisible: true },
];

function initColVis(cols: { key: string; alwaysVisible?: boolean }[]) {
  const r: Record<string, boolean> = {};
  cols.forEach((c) => {
    r[c.key] = true;
  });
  return r;
}

export function QuotaManagementPage() {
  const { toast } = useToast();
  const { language } = useLanguage();
  const isLo = language === "lo";
  // Mineral-label resolver — passthrough fallback when the master-data
  // hook is unavailable. Existing usages call mineralLabel(id) directly.
  const mineralLabel = (m: string) => m;
  const [location, setLoc] = useLocation();
  // Route detection — the three "ສ້າງ" buttons now route here instead of
  // opening modals. The page short-circuits below before rendering the
  // list to show a full-page create shell that wraps the existing form
  // state + submit handlers.
  const isCreateAnnualRoute =
    location === "/quota-management/create-annual";
  const isCreateSalesPlanRoute =
    location === "/quota-management/create-sales-plan";
  const isCreateDeclarationRoute =
    location === "/quota-management/create-declaration";
  const isAnyCreateRoute =
    isCreateAnnualRoute || isCreateSalesPlanRoute || isCreateDeclarationRoute;
  // Annual quota draft state — only used by the /create-annual page.
  // Built from scratch (no existing modal for this flow). Mirrors the
  // table columns: company, mineral, year, annual qty, note.
  const [aqForm, setAqForm] = useState({
    company: "",
    mineral: "ທອງຄຳ",
    year: new Date().getFullYear(),
    qty: "",
    note: "",
  });
  const isAdmin = useMemo(() => getIsAdmin(), []);
  // Granular read-status: one per Quota tab. The unreadCount is computed
  // from the items the user can actually see on each tab; the sidebar pill
  // (in useMenuBadgeCounts) sums the three counts for /quota-management.
  // Note: the id arrays passed below are wired further down once the page
  // state for each tab is in scope. Until then we instantiate with [] and
  // recompute via the imperative isRead/markRead helpers.
  const quotaAnnualReadStatus = useReadStatus("quota_annual");
  const quotaSalesReadStatus = useReadStatus("quota_sales");
  const quotaDeclarationReadStatus = useReadStatus("quota_declaration");
  // Backwards-compatible alias for the existing `reqList` row code below.
  const quotaReadStatus = quotaAnnualReadStatus;

  // Active module tab is mirrored to `?tab=<slug>` (deep-linkable + Back/
  // Forward). Only public tab slugs stay in QUOTA_MANAGEMENT_TABS, so legacy
  // `/quota-management?tab=salesPlan` links normalize back to annualQuota.
  const [moduleTab, setModuleTab] = useTabParam<QuotaManagementTab>(
    QUOTA_MANAGEMENT_TABS as readonly QuotaManagementTab[],
  );
  const showSalesPlanModule = moduleTab === "salesPlan";
  const shouldLoadQuotaLegacySubViews =
    ENABLE_QUOTA_MANAGEMENT_LEGACY_SUBVIEWS &&
    (moduleTab === "annualQuota" || moduleTab === "productionPlan");
  const shouldLoadQuotaUsageRows =
    showSalesPlanModule || shouldLoadQuotaLegacySubViews;

  const { data: quotaSummaryRows = [], isLoading: quotaSummaryLoading } =
    useQuotaSummary();
  const quotaRawQueryEnabled = !quotaSummaryLoading;

  const { data: quotaUsageRows = EMPTY_QUOTA_ROWS } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "usage", "all"],
    enabled: quotaRawQueryEnabled && shouldLoadQuotaUsageRows,
    // Fetch every page in parallel so the usage/utilization aggregates see
    // every quota_sales row (API caps pageSize at 100).
    queryFn: () => fetchAllPages<any>("/api/quota-sales"),
  });
  const { data: allCompanies = [] } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
    queryFn: async () => {
      const res = await fetch("/api/companies", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed");
      return await res.json();
    },
  });

  // ── Company-submitted annual-plan applications (new workflow) ────────
  // This tab is intentionally restricted to DB-anchored quota_plans rows
  // (see annualRowsWithOrphans below — synthetic injection was disabled by
  // product decision). A freshly SUBMITTED application
  // (annual_plan_applications, pending_review) has no quota_plans row yet,
  // so it never appeared here — reviewers only saw it on the approval
  // inbox. Surface it in a dedicated, table-styled section instead of
  // hiding it, and let the row open the SAME full-detail page the rest of
  // the tab uses (QuotaFullDetailPage already reads `?applicationId=` for
  // exactly this case — see its `readinessApplicationId` comment).
  // 403/guest yields an empty list, hiding the section entirely.
  const { data: pendingAnnualAppsRaw = [] } = useQuery<any[]>({
    queryKey: ["/api/annual-plan-applications/inbox", "quota-management"],
    enabled: moduleTab === "annualQuota",
    refetchInterval: 30_000,
    queryFn: async () => {
      try {
        const res = await fetch(
          "/api/annual-plan-applications/inbox?page=1&pageSize=50",
          { credentials: "include" },
        );
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json?.data) ? json.data : [];
      } catch {
        return [];
      }
    },
  });
  const companyNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of allCompanies as any[]) {
      if (c?.id != null) {
        m.set(
          String(c.id),
          String(c.nameLao || c.name || c.nameEn || `#${c.id}`),
        );
      }
    }
    return m;
  }, [allCompanies]);
  const companyTinById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of allCompanies as any[]) {
      if (c?.id != null && c?.tin) m.set(String(c.id), String(c.tin));
    }
    return m;
  }, [allCompanies]);

  // Each pending application needs its concession project (name + area) and
  // its requested mineral/qty (from `allocations`, not the huge nested plan
  // snapshot) to render as a real row. Both are small, per-application
  // fetches — the pending list is normally a handful of items.
  const { data: pendingAnnualApps = [] } = useQuery<any[]>({
    queryKey: [
      "/api/annual-plan-applications/inbox",
      "quota-management",
      "enriched",
      pendingAnnualAppsRaw.map((a: any) => a.id).join(","),
    ],
    enabled: pendingAnnualAppsRaw.length > 0,
    queryFn: async () => {
      const enriched = await Promise.all(
        pendingAnnualAppsRaw.map(async (app: any) => {
          const [projectRes, detailRes] = await Promise.all([
            fetch(`/api/concession-projects/${app.concessionProjectId}`, {
              credentials: "include",
            }).catch(() => null),
            fetch(`/api/annual-plan-applications/${app.id}`, {
              credentials: "include",
            }).catch(() => null),
          ]);
          const project = projectRes?.ok
            ? ((await projectRes.json())?.data ?? null)
            : null;
          const detail = detailRes?.ok ? await detailRes.json() : null;
          const allocations: any[] = detail?.data?.allocations ?? [];
          return {
            ...app,
            _project: project,
            _allocations: allocations,
          };
        }),
      );
      return enriched;
    },
  });

  // Every annual-plan application, any status — powers the "ລໍຖ້າຊຳລະເງິນ"
  // (awaiting payment) KPI card cloned from the portal's own quota-management
  // page. quota_plans has no payment/certificate concept, so this can only
  // come from annual_plan_applications directly (403/guest → empty, hides
  // the signal rather than erroring).
  const { data: allAnnualApps = [] } = useQuery<any[]>({
    queryKey: ["/api/annual-plan-applications/all", "quota-management"],
    enabled: moduleTab === "annualQuota",
    queryFn: async () => {
      try {
        const res = await fetch(
          "/api/annual-plan-applications/all?page=1&pageSize=100",
          { credentials: "include" },
        );
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json?.data) ? json.data : [];
      } catch {
        return [];
      }
    },
  });
  // "ລໍຖ້າຊຳລະເງິນ" — approved application with a payment order created but
  // no certificate issued yet. Same rule as the portal card it's cloned from.
  const awaitingPaymentCount = useMemo(
    () =>
      allAnnualApps.filter((app: any) => {
        const payId = app.currentPaymentOrderId ?? app.current_payment_order_id;
        const certId = app.currentCertificateId ?? app.current_certificate_id;
        return !!payId && !certId;
      }).length,
    [allAnnualApps],
  );

  // ── Logo lookup ────────────────────────────────────────────────────
  //   Build a TIN → logoUrl + id → logoUrl map from /api/companies so the
  //   Annual Quota table's Company cell can render a CompanyAvatar even
  //   though the quota row only carries `tin` + `companyId` (no logo URL).
  const companyLogoByKey = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of allCompanies as any[]) {
      const url: string =
        c?.logoUrl || c?.companyLogoUrl || c?.logo || "";
      if (!url) continue;
      const tin = String(c?.tin || "").trim();
      const id = c?.id != null ? String(c.id) : "";
      if (tin) m.set(`tin:${tin}`, url);
      if (id) m.set(`id:${id}`, url);
    }
    return m;
  }, [allCompanies]);

  const { data: quotaCandidateCalculations = [] } = useQuery<any[]>({
    queryKey: ["/api/calculations", "quota-candidates"],
    queryFn: async () => {
      const res = await fetch("/api/calculations", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed");
      return await res.json();
    },
  });

  const { data: dbSalesDeclarations = EMPTY_DB_SALES_DECLARATIONS } = useQuery<any[]>({
    queryKey: ["/api/production/sales-declarations", "rows"],
    queryFn: async () => {
      const res = await fetch("/api/production/sales-declarations/rows", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    },
  });

  const { data: dbFeeByCompany = EMPTY_QUOTA_ROWS } = useQuery<any[]>({
    queryKey: ["/api/mineral-resource-fees/by-company"],
    enabled: shouldLoadQuotaLegacySubViews,
    queryFn: async () => {
      const res = await fetch("/api/mineral-resource-fees/by-company", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed");
      return await res.json();
    },
  });

  // Real stockpile inventory (replaces the old hardcoded STOCKPILES_MSD
  // list) — backs the "available balance" check in the sales-declaration
  // form. Available qty per yard = sum of its zone balances + any
  // unassigned ledger balance.
  const { data: dbStockpiles = EMPTY_QUOTA_ROWS } = useQuery<any[]>({
    queryKey: ["/api/stockpiles"],
    queryFn: async () => {
      const res = await fetch("/api/stockpiles", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || [];
    },
  });
  const stockpileOptions = useMemo(
    () =>
      dbStockpiles.map((sp: any) => ({
        name: sp.name,
        qty:
          (sp.zones || []).reduce(
            (s: number, z: any) => s + parseQuotaNumber(z.current),
            0,
          ) + parseQuotaNumber(sp.unassignedLedgerCurrent),
      })),
    [dbStockpiles],
  );

  const quotaDisplayRows = useMemo(() => {
    const normalizedRows = quotaSummaryRows.map((row) => ({
      ...row,
      companyEn: row.companyEn || row.company,
      mineralEn: row.mineralEn || row.mineral,
      transported: row.transport,
      q:
        row.q || [row.annual * 0.25, row.annual * 0.25, row.annual * 0.25, row.annual * 0.25],
    }));

    // Merge key is keyed by (company, mineral, year) so each year keeps
    // its own row even when the same company+mineral exists in multiple
    // years. Previously the key dropped year, which caused 2025 and
    // 2026 rows to silently collapse into one — losing the year
    // separation the rest of the page relies on.
    //
    // Canonical company-id resolution (added 2026-05): if one row of
    // a company carries `companyId` and another row of the same
    // company doesn't, the keys diverged into `company:ID|…` and
    // `name:NAME|…` and the rows rendered as duplicates. We now
    // pre-walk all rows to build TIN → companyId and name → companyId
    // maps from rows that DO carry an id, then resolve every row to
    // the canonical id before keying. The fallbacks (name/tin) stay
    // for rows where no row in the dataset ever has a companyId.
    const companyIdByTin = new Map<string, number>();
    const companyIdByName = new Map<string, number>();
    for (const r of normalizedRows) {
      const cid = Number(r.companyId);
      if (!Number.isFinite(cid) || cid <= 0) continue;
      const tinKey = normalizeQuotaLookupValue(r.tin);
      const nameKey = normalizeQuotaLookupValue(r.company);
      if (tinKey && !companyIdByTin.has(tinKey)) companyIdByTin.set(tinKey, cid);
      if (nameKey && !companyIdByName.has(nameKey))
        companyIdByName.set(nameKey, cid);
    }
    const resolveCanonicalCompanyId = (
      row: (typeof normalizedRows)[number],
    ): number => {
      const direct = Number(row.companyId);
      if (Number.isFinite(direct) && direct > 0) return direct;
      const tinKey = normalizeQuotaLookupValue(row.tin);
      const fromTin = tinKey ? companyIdByTin.get(tinKey) : undefined;
      if (fromTin) return fromTin;
      const nameKey = normalizeQuotaLookupValue(row.company);
      const fromName = nameKey ? companyIdByName.get(nameKey) : undefined;
      if (fromName) return fromName;
      return 0;
    };

    const buildMergeKey = (row: (typeof normalizedRows)[number]) => {
      const mineralKey = normalizeQuotaMineralLookupValue(row.mineral);
      const yearRaw = Number((row as any).year);
      const yearKey =
        Number.isFinite(yearRaw) && yearRaw > 0 ? yearRaw : "";
      const companyId = resolveCanonicalCompanyId(row);
      if (companyId > 0) {
        return `company:${companyId}|mineral:${mineralKey}|year:${yearKey}`;
      }
      const companyKey = normalizeQuotaLookupValue(row.company);
      if (companyKey) {
        return `name:${companyKey}|mineral:${mineralKey}|year:${yearKey}`;
      }
      const tinKey = normalizeQuotaLookupValue(row.tin);
      return `tin:${tinKey}|mineral:${mineralKey}|year:${yearKey}`;
    };

    const hasAllocationBase = (row: (typeof normalizedRows)[number]) =>
      Number(row.annual || 0) > 0 ||
      Number(row.salesPlanQty || 0) > 0 ||
      row.source === "plan";

    const baseRowsByKey = new Map<string, (typeof normalizedRows)[number]>();
    const result: typeof normalizedRows = [];

    for (const row of normalizedRows) {
      if (!hasAllocationBase(row)) continue;
      const key = buildMergeKey(row);
      const existing = baseRowsByKey.get(key);
      if (!existing) {
        const cloned = { ...row };
        baseRowsByKey.set(key, cloned);
        result.push(cloned);
        continue;
      }
      existing.annual += row.annual || 0;
      existing.salesPlanQty += row.salesPlanQty || 0;
      existing.declaration += row.declaration || 0;
      existing.transport += row.transport || row.transported || 0;
      existing.transported = existing.transport;
      existing.used += row.used || 0;
      if (!existing.note && row.note) existing.note = row.note;
      if (!existing.sourceRef && row.sourceRef) existing.sourceRef = row.sourceRef;
    }

    for (const row of normalizedRows) {
      if (hasAllocationBase(row)) continue;
      const key = buildMergeKey(row);
      const base = baseRowsByKey.get(key);
      if (base) {
        base.declaration += row.declaration || 0;
        base.transport += row.transport || row.transported || 0;
        base.transported = base.transport;
        base.used += row.used || 0;
        if (!base.note && row.note) base.note = row.note;
        continue;
      }
      result.push({ ...row });
    }

    return result.map((row) => ({
      ...row,
      transported: row.transport,
      // "used" (ຈຳໜ່າຍ — quantity actually sold/exported) flows straight from
      // the API, which derives it from quota_sales usage records. It stays 0
      // until real consumption is recorded — it is NO LONGER hard-pinned to 0
      // here, so the moment usage data exists it surfaces with no code change.
      // (Distinct from `declaration`/ແຈ້ງຈຳໜ່າຍ, which is declared intent.)
      used: Number(row.used) || 0,
      // Recompute the quarterly split from the MERGED annual. The initial `q`
      // (built in normalizedRows) used each row's PRE-merge annual, so for
      // merged company+mineral+year rows Q1+Q2+Q3+Q4 no longer equalled the
      // displayed annual total. Scale any API-provided proportions to the
      // merged annual; otherwise fall back to an even split.
      q: (() => {
        const a = Number(row.annual) || 0;
        const existing = Array.isArray(row.q) ? row.q : null;
        const sum = existing
          ? existing.reduce((s: number, n: any) => s + (Number(n) || 0), 0)
          : 0;
        if (existing && sum > 0) {
          return existing.map((n: any) => ((Number(n) || 0) * a) / sum);
        }
        return [a / 4, a / 4, a / 4, a / 4];
      })(),
      // GAP7: clamp ຄົງເຫຼືອ ≥ 0; no sales plan → 0 (not −declaration).
      remaining:
        (row.salesPlanQty || 0) > 0
          ? Math.max(0, (row.salesPlanQty || 0) - (row.declaration || 0))
          : 0,
    }));
  }, [quotaSummaryRows]);
  const quotasData = quotaDisplayRows;
  // ── Module tab + Production Plan dataset ──────────────────────────
  // Production Plan keeps its OWN localStorage-backed rows (starts empty);
  // selecting that legacy internal tab feeds the annual pipeline from this
  // list instead of quota plan rows. The public Annual Quota path is unchanged.
  // ── Tab removal redirect ──
  //   The ແຜນການຜະລິດ tab button was removed earlier. The hook now
  //   normalizes removed slugs before render; this guard stays for any
  //   internal code path that might still try to activate productionPlan.
  useEffect(() => {
    if (moduleTab === "productionPlan") {
      setModuleTab("annualQuota");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleTab]);
  const [productionPlanRows, setProductionPlanRows] = useState<any[]>(() => {
    try {
      const raw = localStorage.getItem("mts_production_plan_rows_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "mts_production_plan_rows_v1",
        JSON.stringify(productionPlanRows),
      );
    } catch {
      /* ignore */
    }
  }, [productionPlanRows]);

  const annualQuotaRows = useMemo(
    () =>
      moduleTab === "productionPlan"
        ? productionPlanRows
        : quotaDisplayRows.filter(
          (row) =>
            // Primary: real user-created quota_plans rows (positive id +
            // source="plan" + annual>0 excludes the catch-all synthetic
            // anchors the summary endpoint builds from sales/calc/permits).
            (row.source === "plan" &&
              Number(row.annual) > 0 &&
              Number(row.id) > 0) ||
            // GAP1 (continuity): NEVER hide a row that carries real movement
            // (ເຄື່ອນຍ້າຍ) or declared-sales (ແຈ້ງຈຳໜ່າຍ) tonnage just because
            // it lacks a matching plan — surface it (annual=0) so the number
            // is visible instead of silently dropped when company/mineral/year
            // key-drift means a manifest/declaration didn't land on a plan row.
            Number(row.transport) > 0 ||
            Number(row.declaration) > 0,
        ),
    [quotaDisplayRows, moduleTab, productionPlanRows],
  );

  const queryClient = useQueryClient();


  const [detailId, setDetailId] = useState<number | null>(null);
  const [reqForm, setReqForm] = useState({
    company: "",
    mineral: "ທອງຄຳ",
    concession: "",
    requestQty: "",
    period: "2025-2026",
    reason: "",
    note: "",
  });
  const [reqList, setReqList] = useState<any[]>([]);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [workflowConfigOpen, setWorkflowConfigOpen] = useState(false);
  const [selectedWfQuotaId, setSelectedWfQuotaId] = useState<number>(1);
  const [wfAccessLevel, setWfAccessLevel] = useState<"government" | "public">(
    "government",
  );
  // ── Approval workflows now live in the API. Read the same query the
  // /approval-workflow page uses so admin edits flow through immediately;
  // fall back to the localStorage helper only when the API returns nothing
  // matching (offline / initial bootstrap).
  const { data: approvalWorkflowsApi = [] } = useQuery<any[]>({
    queryKey: ["/api/approval-workflows"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/approval-workflows", {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      } catch {
        return [];
      }
    },
    staleTime: 30_000,
  });
  const wfConfiguredSteps = useMemo(
    () => pickQuotaWorkflowSteps(approvalWorkflowsApi) ?? getQuotaWorkflowSteps(),
    [approvalWorkflowsApi],
  );
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  // ── Rollover dialog state ────────────────────────────────────────────
  const [rolloverTarget, setRolloverTarget] = useState<{
    id: number;
    company: string;
    mineral: string;
    year: number;
    remaining: number;
    unit: string;
  } | null>(null);
  const [rolloverTargetYear, setRolloverTargetYear] = useState<string>("");
  const [rolloverHalf, setRolloverHalf] = useState<"h1" | "h2" | "full">(
    "full",
  );
  const [rolloverNoteInput, setRolloverNoteInput] = useState<string>("");
  const [rolloverWithFine, setRolloverWithFine] = useState<boolean>(false);
  const [rolloverFineAmount, setRolloverFineAmount] = useState<string>("");
  const [rolloverFineType, setRolloverFineType] = useState<string>(
    "rollover_penalty",
  );
  const [rolloverFineReason, setRolloverFineReason] = useState<string>("");
  const [rolloverBusy, setRolloverBusy] = useState<boolean>(false);
  // Inline form-error for the Rollover dialog. Surfaces NaN / out-of-
  // range targetYear and missing fine amount before the request hits
  // the API (the API silently dropped invalid fineAmount, masking the
  // bug for users).
  const [rolloverFormError, setRolloverFormError] = useState<string | null>(
    null,
  );

  // ── Create-fine dialog state (Carryover tab) ─────────────────────────
  const [fineTarget, setFineTarget] = useState<{
    quotaPlanId: number;
    company: string;
    year: number;
  } | null>(null);

  // ── Fines panel state (list all fines for a plan, pay/waive per fine) ─
  const [finesPanelTarget, setFinesPanelTarget] = useState<{
    quotaPlanId: number;
    company: string;
    year: number;
  } | null>(null);
  const [fineAmountInput, setFineAmountInput] = useState<string>("");
  const [fineTypeInput, setFineTypeInput] = useState<string>("underuse");
  const [fineReasonInput, setFineReasonInput] = useState<string>("");
  const [fineBusy, setFineBusy] = useState<boolean>(false);
  // Per-row busy guard for Mark Paid / Waive on the fines list.
  // `fineBusy` is owned by the Create-Fine dialog, so we need a
  // separate id-based flag for row-action buttons to avoid one
  // operation disabling the entire list (or double-firing on
  // double-click).
  const [pendingFineId, setPendingFineId] = useState<number | null>(null);

  const [annualSearch, setAnnualSearch] = useState("");
  const [annualMineralFilter, setAnnualMineralFilter] = useState("all");
  const [annualApprovalFilter, setAnnualApprovalFilter] = useState("all");
  const [annualYearFilter, setAnnualYearFilter] = useState<string>("all");
  // Inline filter panel toggle for the annual/production tab. When
  // true, an expand panel below the toolbar reveals the 4 dropdown
  // filters (company, year, mineral, approval). Mirrors the
  // CompanyManagementPage pattern.
  const [showAnnualFilters, setShowAnnualFilters] = useState(false);
  const [annualCompanyFilter, setAnnualCompanyFilter] =
    useState<string>("all");
  const [annualPage, setAnnualPage] = useState(1);
  // Page-size + bulk-action state for the Annual Quota tab. Mirrors
  // the Company Management contract: pageSize === 0 → ສະແດງທັງໝົດ.
  const [annualPageSize, setAnnualPageSize] = useState<number>(10);
  const annualBulkSel = useBulkSelection<number>();

  // ── Phase 1 hierarchy state ─────────────────────────────────────────
  // CURRENT_WORKING_YEAR — single source of truth for "this year". Will
  // become an API-backed config in Phase 2; kept as a JS-derived const
  // here so the upgrade only needs to swap the right-hand expression.
  const CURRENT_WORKING_YEAR = useMemo(() => new Date().getFullYear(), []);

  // Unified tree-expand state — per Phase 1.5 spec stored under one
  // key so future "Expand all" / "Collapse all" actions can flush both
  // sets in a single write. Shape:
  //   { companies: string[], groups: string[] }
  const QUOTA_TREE_LS_KEY = "mts_tree_expanded_state_v1";
  type TreeExpandedState = {
    companies: Set<string>;
    groups: Set<string>;
  };
  const readTreeFromStorage = (): TreeExpandedState => {
    if (typeof window === "undefined")
      return { companies: new Set(), groups: new Set() };
    try {
      const raw = window.localStorage.getItem(QUOTA_TREE_LS_KEY); // allowed: usePreference fast-paint cache (UI expand/collapse tree state)
      if (!raw) return { companies: new Set(), groups: new Set() };
      const obj = JSON.parse(raw) as {
        companies?: unknown;
        groups?: unknown;
      };
      return {
        companies: new Set(
          Array.isArray(obj.companies) ? obj.companies.map(String) : [],
        ),
        groups: new Set(
          Array.isArray(obj.groups) ? obj.groups.map(String) : [],
        ),
      };
    } catch {
      return { companies: new Set(), groups: new Set() };
    }
  };
  const [expandedHistoryCompanies, setExpandedHistoryCompanies] = useState<
    Set<string>
  >(() => readTreeFromStorage().companies);
  const [expandedYearGroups, setExpandedYearGroups] = useState<Set<string>>(
    () => readTreeFromStorage().groups,
  );
  useEffect(() => {
    try {
      window.localStorage.setItem( // allowed: usePreference fast-paint cache — UI expand/collapse tree state
        QUOTA_TREE_LS_KEY,
        JSON.stringify({
          companies: Array.from(expandedHistoryCompanies),
          groups: Array.from(expandedYearGroups),
        }),
      );
    } catch {
      /* ignore — storage full or disabled */
    }
  }, [expandedHistoryCompanies, expandedYearGroups]);
  const toggleCompanyHistory = useCallback((companyKey: string) => {
    setExpandedHistoryCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(companyKey)) next.delete(companyKey);
      else next.add(companyKey);
      return next;
    });
  }, []);
  const toggleYearGroup = useCallback((groupKey: string) => {
    setExpandedYearGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }, []);
  // Bulk tree-state actions. We use the latest derived data
  // (annualCompanyMeta + annualGroups, computed below) to know what
  // exists; defined as refs so the callback always reads fresh.
  const expandedAllAnnualRef = useRef<{
    allCompanies: string[];
    allGroups: string[];
  }>({ allCompanies: [], allGroups: [] });
  const expandAllAnnualTree = useCallback(() => {
    setExpandedHistoryCompanies(
      new Set(expandedAllAnnualRef.current.allCompanies),
    );
    setExpandedYearGroups(new Set(expandedAllAnnualRef.current.allGroups));
  }, []);
  const collapseAllAnnualTree = useCallback(() => {
    setExpandedHistoryCompanies(new Set());
    setExpandedYearGroups(new Set());
  }, []);

  // Side drawer for transaction-level breakdown of a single
  // (company, mineral, year) cell.
  const [annualDrawer, setAnnualDrawer] = useState<{
    company: string;
    companyEn: string;
    companyId: number | null;
    tin: string;
    mineral: string;
    mineralEn: string;
    year: number;
    salesPlanQty: number;
    declaration: number;
    unit: string;
  } | null>(null);
  const [annualBulkDeleteConfirm, setAnnualBulkDeleteConfirm] =
    useState(false);
  const [annualBulkDeleteBusy, setAnnualBulkDeleteBusy] = useState(false);

  /* ─── Annual-tab bulk handlers ────────────────────────────────
   * Mirror Company Management semantics: each handler reads the
   * selected IDs, performs its work, then clears the selection so
   * the toolbar swaps back to the search row. */
  const handleAnnualBulkMarkRead = () => {
    const ids = Array.from(annualBulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!quotaAnnualReadStatus.isRead(id)) {
        quotaAnnualReadStatus.markRead(id);
        n += 1;
      }
    }
    annualBulkSel.clear();
    toast({
      variant: "success",
      title: "ໝາຍວ່າອ່ານແລ້ວ",
      description: `${formatNumber(n)} / ${formatNumber(ids.length)} ລາຍການ`,
    });
  };

  const handleAnnualBulkDownload = () => {
    const ids = annualBulkSel.selected;
    const rows = filteredAnnual.filter((r) => ids.has(r.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ID",
      "ບໍລິສັດ",
      "ແຮ່ທາດ",
      "ສຳປະທານ",
      "ໂຄຕ້າປະຈຳປີ",
      "ແຜນຈຳໜ່າຍ",
      "ແຈ້ງຈຳໜ່າຍ",
      "ສະຖານະອະນຸມັດ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r: any) =>
          [
            r.id,
            `"${(r.company || "").replace(/"/g, '""')}"`,
            `"${(r.mineral || "").replace(/"/g, '""')}"`,
            `"${(r.concession || "").replace(/"/g, '""')}"`,
            r.annual ?? 0,
            r.salesPlanQty ?? 0,
            r.declaration ?? 0,
            r.approvalStatus || "",
          ].join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `annual_quota_selected_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: "ດາວໂຫຼດສຳເລັດ",
      description: `${formatNumber(rows.length)} ລາຍການ`,
    });
  };

  const handleAnnualBulkDeleteConfirmed = async () => {
    const ids = Array.from(annualBulkSel.selected);
    if (ids.length === 0) {
      setAnnualBulkDeleteConfirm(false);
      return;
    }
    setAnnualBulkDeleteBusy(true);
    // Real DB delete via /api/quota-plans/:id. We only act on rows
    // whose id is a positive integer (synthetic anchors have
    // negative ids and don't correspond to real quota_plans).
    let ok = 0;
    let failed = 0;
    await Promise.all(
      ids.map(async (raw) => {
        const id = Number(raw);
        if (!Number.isFinite(id) || id <= 0) return;
        try {
          const res = await fetch(`/api/quota-plans/${id}`, {
            method: "DELETE",
            credentials: "include",
          });
          if (res.ok) ok += 1;
          else failed += 1;
        } catch {
          failed += 1;
        }
      }),
    );
    setAnnualBulkDeleteBusy(false);
    setAnnualBulkDeleteConfirm(false);
    annualBulkSel.clear();
    // Invalidate all queries the table reads from so the row vanishes
    // immediately instead of waiting for the next refetch interval.
    await queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/quota-plans"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/quota-sales"] });
    if (failed === 0) {
      toast({
        variant: "success",
        title: "ລຶບສຳເລັດ",
        description: `${formatNumber(ok)} ລາຍການ`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດທັງໝົດ",
        description: `${ok} ສຳເລັດ · ${failed} ລົ້ມເຫຼວ`,
      });
    }
  };

  // ── Per-row delete helper (annual quota tab) ──
  // Used by the action menu's onDelete callback. Same DELETE endpoint
  // as bulk; gated to positive ids so we never POST against a
  // synthetic anchor.
  const handleAnnualRowDelete = async (rowId: number | string) => {
    const id = Number(rowId);
    if (!Number.isFinite(id) || id <= 0) {
      toast({
        variant: "destructive",
        title: "ບໍ່ສາມາດລຶບໄດ້",
        description: "ລາຍການນີ້ບໍ່ມີຢູ່ໃນ DB",
      });
      return;
    }
    if (!window.confirm("ຢືນຢັນການລຶບແຜນໂຄຕ້ານີ້?")) return;
    try {
      const res = await fetch(`/api/quota-plans/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Delete failed");
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/quota-plans"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/quota-sales"] });
      toast({
        variant: "success",
        title: "ລຶບສຳເລັດ",
        description: "ແຜນໂຄຕ້າຖືກລຶບແລ້ວ",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດ",
        description: err?.message || "Failed",
      });
    }
  };
  const annualSearchRows = useMemo(() => {
    // Production Plan tab: search its own rows only. The company
    // placeholder / orphan-sales injection below is quota-plan-specific
    // and must not run for production data.
    if (moduleTab === "productionPlan") {
      const q = annualSearch.trim().toLowerCase();
      if (!q) return annualQuotaRows;
      return annualQuotaRows.filter((r: any) =>
        [r.company, r.companyEn, r.mineral, r.mineralEn, r.concession]
          .map((v) => String(v ?? "").toLowerCase())
          .some((s) => s.includes(q)),
      );
    }
    // No search: return the strict plan-only rows.
    // With search: filter THOSE same plan-only rows. The previous
    // implementation widened the candidate set to "any company with
    // sales / declaration / permit / company-placeholder activity",
    // which re-introduced companies that never had a quota plan.
    // Strict source: annualQuotaRows is already `source === "plan" &&
    // annual > 0 && id > 0`, so filtering against it preserves the
    // "only DB-created annual plans" contract on the search path too.
    if (!annualSearch.trim()) {
      return annualQuotaRows;
    }
    const q = annualSearch.trim().toLowerCase();
    return annualQuotaRows.filter((r: any) =>
      [r.company, r.companyEn, r.mineral, r.mineralEn, r.concession]
        .map((v) => String(v ?? "").toLowerCase())
        .some((s) => s.includes(q)),
    );
  }, [annualQuotaRows, annualSearch, moduleTab]);
  const detailRow = annualSearchRows.find((q) => q.id === detailId);
  const [annualColVis, setAnnualColVis] = usePersistentColVis(
    "mts_quota_annual_cols_v1",
    initColVis(ANNUAL_COLS),
  );
  const [showAnnualColSet, setShowAnnualColSet] = useState(false);
  const annualColSetRef = useRef<HTMLDivElement>(null);

  // Sales Plan tab column visibility + settings dropdown — mirrors the
  // Annual Quota tab pattern so admins get a consistent UI across tabs.
  const [spColVis, setSpColVis] = usePersistentColVis(
    "mts_quota_salesplan_cols_v1",
    initColVis(SP_COLS),
  );
  const [showSpColSet, setShowSpColSet] = useState(false);
  const spColSetRef = useRef<HTMLDivElement>(null);
  const toggleSpCol = useCallback((key: string) => {
    setSpColVis((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  useEffect(() => {
    if (!showSpColSet) return;
    const h = (e: MouseEvent) => {
      if (
        spColSetRef.current &&
        !spColSetRef.current.contains(e.target as Node)
      ) {
        setShowSpColSet(false);
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showSpColSet]);

  // Declaration tab column visibility + settings dropdown — same
  // pattern as the other two tabs.
  const [declColVis, setDeclColVis] = usePersistentColVis(
    "mts_quota_declaration_cols_v1",
    initColVis(DECL_COLS),
  );
  const [showDeclColSet, setShowDeclColSet] = useState(false);
  const declColSetRef = useRef<HTMLDivElement>(null);
  const toggleDeclCol = useCallback((key: string) => {
    setDeclColVis((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  useEffect(() => {
    if (!showDeclColSet) return;
    const h = (e: MouseEvent) => {
      if (
        declColSetRef.current &&
        !declColSetRef.current.contains(e.target as Node)
      ) {
        setShowDeclColSet(false);
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showDeclColSet]);

  // Edit modal state — opening it pre-fills `spForm` from the chosen
  // plan and switches the existing create modal into "edit" mode.
  const [spEditTarget, setSpEditTarget] = useState<any | null>(null);

  const [carryoverSearch, setCarryoverSearch] = useState("");
  const [carryoverTypeFilter, setCarryoverTypeFilter] = useState("all");
  const [carryoverFineFilter, setCarryoverFineFilter] = useState("all");
  const [carryoverPage, setCarryoverPage] = useState(1);
  const [carryoverColVis, setCarryoverColVis] = usePersistentColVis(
    "mts_quota_carryover_cols_v1",
    initColVis(CARRYOVER_COLS),
  );
  const [showCarryoverColSet, setShowCarryoverColSet] = useState(false);
  const carryoverColSetRef = useRef<HTMLDivElement>(null);

  const [finSearch, setFinSearch] = useState("");
  const [finStatusFilter, setFinStatusFilter] = useState("all");
  const [finPage, setFinPage] = useState(1);
  const [finColVis, setFinColVis] = usePersistentColVis(
    "mts_quota_financial_cols_v1",
    initColVis(FINANCIAL_COLS),
  );
  const [showFinColSet, setShowFinColSet] = useState(false);
  const finColSetRef = useRef<HTMLDivElement>(null);

  const [dedSearch, setDedSearch] = useState("");
  const [dedPage, setDedPage] = useState(1);

  // (moduleTab + productionPlanRows are declared earlier, above the
  //  quota row pipeline, so the pipeline can branch its base by tab.)

  // ── Relocate the page-header action buttons into the active tab's
  // toolbar slot. Each tab renders an empty div with id
  // `quota-actions-target` next to its Create button; this effect
  // physically moves the source DOM node there on every render.
  //
  // We keep a direct ref to the source div instead of looking it up by
  // id every time. Reason: when the active tab changes, the previous
  // tab's target div unmounts and DROPS the source div along with it
  // (since we appendChild'd it there). After that, getElementById can
  // no longer find source — it's detached from the document. The ref,
  // however, still holds the (now-orphaned) DOM element, so we can
  // re-attach it to the new target.
  const quotaActionsSourceRef = useRef<HTMLDivElement | null>(null);
  // Re-attach the action-button source div whenever the active tab changes:
  // only the active tab renders its `#quota-actions-target` div, so on every
  // tab switch the target node is freshly mounted and needs the source moved
  // into it. Depending on `moduleTab` (not running every render) avoids a
  // wasted DOM walk on every state update.
  useLayoutEffect(() => {
    const source = quotaActionsSourceRef.current;
    const target = document.getElementById("quota-actions-target");
    if (!source || !target) return;
    if (target.contains(source)) return;
    target.appendChild(source);
  }, [moduleTab]);

  const [spSearch, setSpSearch] = useState("");
  const [spMineralFilter, setSpMineralFilter] = useState("all");
  const [spTypeFilter, setSpTypeFilter] = useState("all");
  // Inline filter panel toggle for the sales-plan tab. Same pattern
  // as showAnnualFilters above — wraps the 3 sales-plan dropdowns
  // (year, mineral, type) behind a single Filter button.
  const [showSpFilters, setShowSpFilters] = useState(false);
  // Default the Sales Plan year filter to the current working year so the
  // tab opens focused on this year's plans (most quota_sales rows are from
  // the prior year). Users can switch to "ທຸກປີ"/prior years in the dropdown.
  const [spYearFilter, setSpYearFilter] = useState<string>(
    String(new Date().getFullYear()),
  );
  // Expand/collapse state for the 3-level Sales Plan tree:
  //   companyKey            → toggles year rows visibility
  //   companyKey|year       → toggles mineral (plan) rows visibility
  const [spExpandedCompanies, setSpExpandedCompanies] = useState<Set<string>>(
    new Set(),
  );
  const [spExpandedYearKeys, setSpExpandedYearKeys] = useState<Set<string>>(
    new Set(),
  );
  const toggleSpExpandedCompany = useCallback((key: string) => {
    setSpExpandedCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const toggleSpExpandedYear = useCallback((key: string) => {
    setSpExpandedYearKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const [spPage, setSpPage] = useState(1);
  // Page-size + bulk-action state for the Sales Plan tab.
  const [spPageSize, setSpPageSize] = useState<number>(10);
  const spBulkSel = useBulkSelection<string>();
  // Sort state for the Sales Plan total columns (null = default order).
  const [spSort, setSpSort] = useState<{
    key: "domestic" | "export";
    dir: "asc" | "desc";
  } | null>(null);
  const toggleSpSort = useCallback((key: "domestic" | "export") => {
    setSpSort((prev) =>
      prev?.key === key
        ? prev.dir === "desc"
          ? { key, dir: "asc" }
          : null
        : { key, dir: "desc" },
    );
  }, []);
  // Expanded parent rows in the hierarchical Sales Plan table (key = company+year).
  const [spOpenPlans, setSpOpenPlans] = useState<Set<string>>(new Set());
  const toggleSpOpenPlan = useCallback((key: string) => {
    setSpOpenPlans((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const [spBulkDeleteConfirm, setSpBulkDeleteConfirm] = useState(false);
  const [spBulkDeleteBusy, setSpBulkDeleteBusy] = useState(false);

  /* ─── Sales Plan tab bulk handlers ──────────────────────────── */
  const handleSpBulkMarkRead = () => {
    const ids = Array.from(spBulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!quotaSalesReadStatus.isRead(id)) {
        quotaSalesReadStatus.markRead(id);
        n += 1;
      }
    }
    spBulkSel.clear();
    toast({
      variant: "success",
      title: "ໝາຍວ່າອ່ານແລ້ວ",
      description: `${formatNumber(n)} / ${formatNumber(ids.length)} ລາຍການ`,
    });
  };

  const handleSpBulkDownload = () => {
    const ids = spBulkSel.selected;
    const rows = filteredSalesPlans.filter((r: any) =>
      ids.has(String(r.id)),
    );
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ID",
      "ບໍລິສັດ",
      "ແຮ່ທາດ",
      "ປະເພດການຂາຍ",
      "ຈຳນວນ",
      "ສະຖານະ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r: any) =>
          [
            r.id,
            `"${(r.company || r.companyName || "").replace(/"/g, '""')}"`,
            `"${(r.mineral || "").replace(/"/g, '""')}"`,
            r.salesType || "",
            r.qty ?? r.quantity ?? "",
            r.status || "",
          ].join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales_plan_selected_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: "ດາວໂຫຼດສຳເລັດ",
      description: `${formatNumber(rows.length)} ລາຍການ`,
    });
  };

  const handleSpBulkDeleteConfirmed = async () => {
    const ids = Array.from(spBulkSel.selected);
    if (ids.length === 0) {
      setSpBulkDeleteConfirm(false);
      return;
    }
    setSpBulkDeleteBusy(true);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        const res = await fetch(`/api/quota-sales/${encodeURIComponent(id)}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (res.ok || res.status === 404) ok += 1;
        else fail += 1;
      } catch {
        fail += 1;
      }
    }
    queryClient.invalidateQueries({ queryKey: ["/api/quota-sales", "usage"] });
    setSpBulkDeleteBusy(false);
    setSpBulkDeleteConfirm(false);
    spBulkSel.clear();
    toast({
      variant: "error",
      title:
        fail === 0 ? "ລຶບສຳເລັດ" : "ລຶບບໍ່ສຳເລັດບາງລາຍການ",
      description:
        fail === 0
          ? `${formatNumber(ok)} ລາຍການ`
          : `ສຳເລັດ ${ok} / ລົ້ມເຫຼວ ${fail}`,
    });
  };

  // ── Carryover relationships (parent → child plans) ────────────────────
  const { data: carryoverApiRows = EMPTY_QUOTA_ROWS, isLoading: carryoverLoading } = useQuery<
    any[]
  >({
    queryKey: ["/api/quota-plans/carryover"],
    enabled: shouldLoadQuotaLegacySubViews,
    queryFn: async () => {
      const res = await fetch("/api/quota-plans/carryover", {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const json = await res.json();
      return Array.isArray(json) ? json : (json.data ?? []);
    },
    staleTime: 30_000,
  });

  // ── Fines list (all fines, joined with plan summary) ──────────────────
  const { data: finesApiRows = EMPTY_QUOTA_ROWS, isLoading: finesLoading } = useQuery<any[]>({
    queryKey: ["/api/quota-fines"],
    enabled: shouldLoadQuotaLegacySubViews,
    queryFn: async () => {
      const res = await fetch("/api/quota-fines", { credentials: "include" });
      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const json = await res.json();
      return Array.isArray(json) ? json : (json.data ?? []);
    },
    staleTime: 30_000,
  });

  // ── Rollover mutation handler ─────────────────────────────────────────
  const submitRollover = useCallback(async () => {
    if (!rolloverTarget) return;

    // ── Validate inputs before hitting the API ───────────────────────
    // Source of bugs we're fixing:
    //   1. `Number(rolloverTargetYear)` returns NaN for empty / non-numeric
    //      strings, which the API previously rejected with an opaque 500.
    //   2. Fine amount with NaN silently skipped the fine attachment (the
    //      `Number(x) > 0` check evaluated false) — so the user thought
    //      they attached a fine but nothing happened.
    const parsedTargetYear = rolloverTargetYear
      ? Number(rolloverTargetYear)
      : rolloverTarget.year + 1;
    if (!Number.isFinite(parsedTargetYear)) {
      setRolloverFormError(
        language === "lo"
          ? "ກະລຸນາໃສ່ປີປາຍທາງທີ່ຖືກຕ້ອງ"
          : "Enter a valid target year",
      );
      return;
    }
    if (
      parsedTargetYear < rolloverTarget.year ||
      parsedTargetYear > rolloverTarget.year + 10
    ) {
      setRolloverFormError(
        language === "lo"
          ? `ປີປາຍທາງຕ້ອງຢູ່ລະຫວ່າງ ${rolloverTarget.year} ແລະ ${rolloverTarget.year + 10}`
          : `Target year must be between ${rolloverTarget.year} and ${rolloverTarget.year + 10}`,
      );
      return;
    }
    if (rolloverWithFine) {
      const fineN = Number(rolloverFineAmount);
      if (!Number.isFinite(fineN) || fineN <= 0) {
        setRolloverFormError(
          language === "lo"
            ? "ກະລຸນາໃສ່ຈຳນວນຄ່າປັບທີ່ຖືກຕ້ອງ (> 0)"
            : "Enter a valid fine amount (> 0)",
        );
        return;
      }
    }
    setRolloverFormError(null);

    setRolloverBusy(true);
    try {
      const body: Record<string, unknown> = {
        targetYear: parsedTargetYear,
        targetHalf: rolloverHalf,
      };
      if (rolloverNoteInput.trim()) body.note = rolloverNoteInput.trim();
      if (rolloverWithFine) {
        body.fineAmount = Number(rolloverFineAmount);
        body.fineType = rolloverFineType;
        if (rolloverFineReason.trim())
          body.fineReason = rolloverFineReason.trim();
      }

      const res = await fetch(
        `/api/quota-plans/${rolloverTarget.id}/rollover`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${res.status}`);
      }
      toast({
        variant: "success",
        title: t(lb.rolloverSuccess, language),
        description: `${rolloverTarget.company} · ${rolloverTarget.mineral}`,
      });
      // Refetch all related data. Include /api/quota-sales (both the
      // "all" and "usage" prefix variants used in this file) — a rollover
      // changes plan balances and the sales tab depends on them.
      queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
      queryClient.invalidateQueries({
        queryKey: ["/api/quota-plans/carryover"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/quota-fines"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quota-sales"] });
      setRolloverTarget(null);
      setRolloverTargetYear("");
      setRolloverHalf("full");
      setRolloverNoteInput("");
      setRolloverWithFine(false);
      setRolloverFineAmount("");
      setRolloverFineType("rollover_penalty");
      setRolloverFineReason("");
      setRolloverFormError(null);
    } catch (e: any) {
      toast({
        variant: "error",
        title: t(lb.rolloverFailed, language),
        description: e?.message || "Unknown error",
      });
    } finally {
      setRolloverBusy(false);
    }
  }, [
    rolloverTarget,
    rolloverTargetYear,
    rolloverHalf,
    rolloverNoteInput,
    rolloverWithFine,
    rolloverFineAmount,
    rolloverFineType,
    rolloverFineReason,
    queryClient,
    toast,
    language,
  ]);

  // ── Fine create/pay/waive handlers ────────────────────────────────────
  const submitCreateFine = useCallback(async () => {
    if (!fineTarget) return;
    if (!Number(fineAmountInput) || Number(fineAmountInput) <= 0) {
      toast({
        variant: "error",
        title: "Invalid amount",
        description: "fineAmount must be > 0",
      });
      return;
    }
    setFineBusy(true);
    try {
      const res = await fetch("/api/quota-fines", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quotaPlanId: fineTarget.quotaPlanId,
          fineType: fineTypeInput,
          fineAmount: Number(fineAmountInput),
          fineReason: fineReasonInput.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${res.status}`);
      }
      toast({
        variant: "success",
        title: t(lb.fineCreateAction, language),
        description: `${fineTarget.company} · ${formatNumber(fineAmountInput)} LAK`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/quota-fines"] });
      // Carryover view shows attached-fine summaries — refresh it too so the
      // newly created fine appears immediately in the rollover/carryover tab.
      queryClient.invalidateQueries({
        queryKey: ["/api/quota-plans/carryover"],
      });
      setFineTarget(null);
      setFineAmountInput("");
      setFineReasonInput("");
      setFineTypeInput("underuse");
    } catch (e: any) {
      toast({
        variant: "error",
        title: "Failed",
        description: e?.message || "Unknown error",
      });
    } finally {
      setFineBusy(false);
    }
  }, [
    fineTarget,
    fineAmountInput,
    fineTypeInput,
    fineReasonInput,
    queryClient,
    toast,
    language,
  ]);

  const updateFineStatus = useCallback(
    async (id: number, status: "paid" | "waived") => {
      // Guard against duplicate requests when the same row is
      // double-clicked or both buttons are mashed.
      if (pendingFineId === id) return;
      // Confirm before mutating — these actions don't have undo.
      const confirmMsg =
        status === "paid"
          ? language === "lo"
            ? "ຢືນຢັນວ່າຈະຊຳລະຄ່າປັບນີ້?"
            : "Confirm marking this fine as paid?"
          : language === "lo"
            ? "ຢືນຢັນວ່າຈະຍົກເວັ້ນຄ່າປັບນີ້?"
            : "Confirm waiving this fine?";
      if (!window.confirm(confirmMsg)) return;
      setPendingFineId(id);
      try {
        const res = await fetch(`/api/quota-fines/${id}/status`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || `HTTP ${res.status}`);
        }
        toast({
          variant: "success",
          title:
            status === "paid"
              ? t(lb.finePayAction, language)
              : t(lb.fineWaiveAction, language),
        });
        queryClient.invalidateQueries({ queryKey: ["/api/quota-fines"] });
      } catch (e: any) {
        toast({
          variant: "error",
          title: "Failed",
          description: e?.message || "Unknown error",
        });
      } finally {
        setPendingFineId(null);
      }
    },
    [queryClient, toast, language, pendingFineId],
  );

  const { data: dbQuotaSales = EMPTY_DB_QUOTA_SALES, isLoading: salesPlansLoading } = useQuery<
    any[]
  >({
    queryKey: ["/api/quota-sales", "all"],
    enabled: quotaRawQueryEnabled,
    // See note on quotaUsageRows above — fetch every page in parallel to get
    // the full quota_sales list (API caps pageSize at 100).
    queryFn: () => fetchAllPages<any>("/api/quota-sales"),
  });

  const parsedSalesPlans = useMemo(() => {
    return dbQuotaSales
      .map((r: any, i: number) => {
        // Rows created through the page's form carry a JSON `remark` blob
        // with `source: "sales_plan"`. Older / direct-DB rows don't, so
        // when the parser returns null we synthesise a default metadata
        // object from the row's own fields instead of dropping the row.
        const meta =
          parseQuotaSaleMeta(r.remark) ?? {
            source: "sales_plan" as const,
            buyer: "",
            salesType:
              (parseQuotaNumber(r.qtyExport) > 0 &&
                parseQuotaNumber(r.qtyDomestic) > 0)
                ? ("mixed" as const)
                : parseQuotaNumber(r.qtyExport) > 0
                  ? ("export" as const)
                  : ("domestic" as const),
            status: "pending" as SalesPlanStatus,
            period: "",
            dgmNote: typeof r.remark === "string" ? r.remark : "",
            submittedAt: "",
          };
        const exportQty = parseQuotaNumber(r.qtyExport);
        const domesticQty = parseQuotaNumber(r.qtyDomestic);
        const totalQty = parseQuotaNumber(r.qtyTotal) || exportQty + domesticQty;
        const salesType =
          meta.salesType === "mixed"
            ? "ສົ່ງອອກ + ພາຍໃນ"
            : meta.salesType === "export"
              ? "ສົ່ງອອກ"
              : "ຂາຍພາຍໃນ";
        const salesTypeEn =
          meta.salesType === "mixed"
            ? "Export + Domestic"
            : meta.salesType === "export"
              ? "Export"
              : "Domestic";

        return {
          id: r.id || i + 1,
          company: r.companyName || "ບໍ່ລະບຸ",
          companyEn: r.companyName || "Unknown",
          companyId: r.companyId,
          tin: r.tin,
          year: r.year,
          mineral: r.mineralType || "ບໍ່ລະບຸ",
          mineralEn: r.mineralType || "Unknown",
          buyer: meta.buyer || "—",
          salesType,
          salesTypeEn,
          period: meta.period || (r.year ? `${r.year} Q1` : "2026 Q1"),
          qty: totalQty,
          qtaExport: exportQty,
          qtaDomestic: domesticQty,
          unit: r.unit || "ໂຕນ",
          concessionArea: r.concessionArea || "",
          // Resolve approval status from (in priority order):
          //   1. the DB column `approvalStatus` on the quota-sales row,
          //   2. the `status` embedded in the JSON `remark` blob
          //      (parseQuotaSaleMeta normalizes legacy values),
          //   3. fallback "pending" for rows that don't carry either.
          // This replaces an earlier always-"approved" override so the
          // Sales Plan KPI cards + status chip reflect what the workflow
          // actually says.
          status: ((): SalesPlanStatus => {
            const raw = String(
              r.approvalStatus ?? meta.status ?? "",
            )
              .trim()
              .toLowerCase();
            if (raw === "approved") return "approved";
            if (raw === "rejected") return "rejected";
            if (raw === "pending") return "pending";
            // Unknown / blank → treat as pending so the user has work to
            // do (rather than silently marking it approved).
            return "pending";
          })(),
          submittedAt:
            meta.submittedAt ||
            normalizeQuotaDate(r.decisionDate || r.createdAt) ||
            "2026-01-01",
          dgmNote: meta.dgmNote || "",
          decisionNo: r.decisionNo || "",
          // Surface the DB timestamps + decisionDate at the top
          // level so the salesPlan tab's "ອັບເດດລ່າສຸດ" column +
          // newest-first sort can read them. Drizzle's quota_sales
          // schema currently only has `createdAt`; `updatedAt` is
          // included as a forward-compat field if the column is
          // ever added. `decisionDate` is the legacy fallback for
          // seed rows that predate created_at tracking.
          createdAt: r.createdAt || r.created_at || null,
          updatedAt: r.updatedAt || r.updated_at || null,
          decisionDate: r.decisionDate || r.decision_date || null,
          raw: r,
        };
      })
      .filter(Boolean) as any[];
  }, [dbQuotaSales]);

  const [salesPlans, setSalesPlans] = useState<any[]>([]);

  useEffect(() => {
    setSalesPlans(parsedSalesPlans);
  }, [parsedSalesPlans]);

  // ── Year carryover: prior-year approved sales plans that have NO plan
  // in the current year yet. These are the rows the "ໂອນແຜນ → ປີນີ້"
  // button copies forward into current-year quota_sales rows.
  const salesPlanCarryoverCandidates = useMemo(() => {
    const cur = CURRENT_WORKING_YEAR;
    const prev = cur - 1;
    const keyOf = (p: any) =>
      `${normalizeQuotaLookupValue(p.company)}|${normalizeQuotaMineralLookupValue(p.mineral)}`;
    const curKeys = new Set(
      salesPlans.filter((p) => Number(p.year) === cur).map(keyOf),
    );
    return salesPlans.filter(
      (p) =>
        Number(p.year) === prev &&
        p.status === "approved" &&
        !curKeys.has(keyOf(p)),
    );
  }, [salesPlans]);

  const [carryoverBusy, setCarryoverBusy] = useState(false);
  const handleCarryoverToCurrentYear = async () => {
    if (salesPlanCarryoverCandidates.length === 0 || carryoverBusy) return;
    const prev = CURRENT_WORKING_YEAR - 1;
    setCarryoverBusy(true);
    let ok = 0;
    try {
      for (const p of salesPlanCarryoverCandidates) {
        const r = p.raw || {};
        const res = await fetch("/api/quota-sales", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            companyId: r.companyId ?? p.companyId ?? null,
            tin: r.tin ?? p.tin ?? "",
            companyName: r.companyName ?? p.company ?? "",
            year: CURRENT_WORKING_YEAR,
            mineralType: r.mineralType ?? p.mineral ?? "",
            concessionArea: r.concessionArea ?? p.concessionArea ?? "",
            qtyExport: r.qtyExport ?? p.qtaExport ?? 0,
            qtyDomestic: r.qtyDomestic ?? p.qtaDomestic ?? 0,
            qtyTotal: r.qtyTotal ?? p.qty ?? 0,
            unit: r.unit ?? p.unit ?? "ໂຕນ",
            quotaPlanId: r.quotaPlanId ?? null,
            approvalStatus: "approved",
            remark: JSON.stringify({
              source: "sales_plan",
              carriedFromYear: prev,
              sourceSaleId: r.id ?? p.id,
            }),
          }),
        });
        if (res.ok) ok += 1;
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/quota-sales"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
      setSpYearFilter(String(CURRENT_WORKING_YEAR));
      toast({
        title:
          language === "lo"
            ? `ໂອນແຜນສຳເລັດ (${ok}/${salesPlanCarryoverCandidates.length})`
            : `Carried over ${ok}/${salesPlanCarryoverCandidates.length} plans`,
        description:
          language === "lo"
            ? `ສ້າງແຜນຈຳໜ່າຍປີ ${CURRENT_WORKING_YEAR} ຈາກປີ ${prev}`
            : `Created ${CURRENT_WORKING_YEAR} sales plans from ${prev}`,
      });
    } catch (err) {
      console.error("[carryover] failed", err);
      toast({
        variant: "error",
        title: language === "lo" ? "ໂອນແຜນບໍ່ສຳເລັດ" : "Carryover failed",
      });
    } finally {
      setCarryoverBusy(false);
    }
  };

  // ── Transport manifests aggregated for "ຕົ້ນທາງ" column ──────────
  // Pulled from the SAME storage that /transport-manifest writes to
  // (`transport_manifest_page` system_config). For each company+mineral
  // pair we expose:
  //   originTruckCount: number of manifests issued (each manifest = 1
  //                     truck dispatch from origin mine)
  //   originLoadedQty:  sum of declared weights (loaded at origin)
  // Refreshed every 30s to pick up newly issued manifests.
  // Transport manifests now come from the transport_manifests DB table (the
  // same source /transport-manifest + /checkpoint-officer read) — NOT the
  // stale `transport_manifest_page` blob, which froze when the manifest page
  // moved to the table and left these counts under-reporting.
  const { data: allTransportManifests = [] } = useQuery<TransportManifestView[]>(
    {
      queryKey: TRANSPORT_MANIFESTS_VIEW_KEY,
      queryFn: fetchTransportManifestViews,
      staleTime: 30_000,
    },
  );
  // Dispatched = issued + not dead. The ຕົ້ນທາງ truck/qty counts ignore
  // not-yet-issued (draft/pending_review) and cancelled/rejected rows the DB
  // surfaces but the old blob never held.
  const transportManifests = useMemo(
    () =>
      allTransportManifests.filter(
        (m) =>
          m.status !== "cancelled" &&
          m.status !== "draft" &&
          m.status !== "pending_review",
      ),
    [allTransportManifests],
  );

  // ── Manifest → effective year (mirrors the API quota-summary) ────────
  // The ເຄື່ອນຍ້າຍ column on each (company, mineral, YEAR) row sums only the
  // manifests that belong to THAT year. The API buckets a manifest by its
  // linked calculation's PERIOD year (calculation_year), falling back to the
  // manifest's created_at year when no calc is linked. We replicate that here
  // so the ຕົ້ນທາງ / ປາຍທາງ truck counts line up with the tonnage in the
  // ເຄື່ອນຍ້າຍ column on the SAME row, instead of pooling every year's trucks
  // onto every year-row of the same company+mineral.
  const calcPlanYearById = useMemo(() => {
    const m = new Map<string, number>();
    for (const calc of quotaCandidateCalculations as any[]) {
      const cy = Number(calc?.calculationYear);
      if (Number.isFinite(cy) && cy > 0) m.set(String(calc.id), cy);
    }
    return m;
  }, [quotaCandidateCalculations]);
  const manifestYearOf = useCallback(
    (m: any): number => {
      const linked = calcPlanYearById.get(String(m?.calculationId ?? ""));
      if (linked) return linked;
      const d = new Date(m?.createdAt ?? "");
      return Number.isNaN(d.getTime())
        ? new Date().getFullYear()
        : d.getFullYear();
    },
    [calcPlanYearById],
  );

  const originStatsByKey = useMemo(() => {
    const map = new Map<
      string,
      { truckCount: number; loadedQty: number }
    >();
    const manifests = transportManifests;
    for (const m of manifests) {
      // Same gate the API applies to the ເຄື່ອນຍ້າຍ column: only APPROVED
      // manifests count, so ຕົ້ນທາງ trucks/qty equal the moved tonnage and a
      // truck still in pending_review doesn't inflate the origin total.
      if (m.approvalStatus !== "approved") continue;
      const mineralKey = normalizeQuotaMineralLookupValue(m.mineral);
      const companyKey = normalizeQuotaLookupValue(m.company);
      const declared = Number(m.declaredWeight) || 0;
      const year = manifestYearOf(m);
      const keys: string[] = [];
      if (companyKey)
        keys.push(`name:${companyKey}|mineral:${mineralKey}|year:${year}`);
      for (const k of keys) {
        const cur = map.get(k) ?? { truckCount: 0, loadedQty: 0 };
        cur.truckCount += 1;
        cur.loadedQty += declared;
        map.set(k, cur);
      }
    }
    return map;
  }, [transportManifests, manifestYearOf]);

  // ── Origin manifests indexed by key (for click-to-view) ───────────
  // Maps each company+mineral key to the full list of manifests the
  // ຕົ້ນທາງ cell aggregates. Used by the click-through detail modal so
  // the user can drill into individual trucks (plate, driver, weight,
  // origin, status) without leaving /quota-management.
  const originManifestsByKey = useMemo(() => {
    const map = new Map<string, any[]>();
    const manifests = transportManifests;
    for (const m of manifests) {
      // Mirror the origin/dest count gate so the click-through truck list
      // matches the numbers shown in the cell (approved manifests only).
      if (m.approvalStatus !== "approved") continue;
      const mineralKey = normalizeQuotaMineralLookupValue(m.mineral);
      const companyKey = normalizeQuotaLookupValue(m.company);
      if (!companyKey) continue;
      const year = manifestYearOf(m);
      const k = `name:${companyKey}|mineral:${mineralKey}|year:${year}`;
      const cur = map.get(k) ?? [];
      cur.push(m);
      map.set(k, cur);
    }
    return map;
  }, [transportManifests, manifestYearOf]);

  // Origin detail drawer — set to the lookup key whose trucks the user
  // wants to inspect; null when closed.
  const [originDetailKey, setOriginDetailKey] = useState<{
    key: string;
    company: string;
    mineral: string;
  } | null>(null);

  // Destination detail drawer — same shape as originDetailKey but the
  // drawer filters manifests for status === "completed" (only trucks
  // that actually arrived at the checkpoint).
  const [destDetailKey, setDestDetailKey] = useState<{
    key: string;
    company: string;
    mineral: string;
  } | null>(null);

  // ── Destination stats (passed-through manifests) ─────────────────
  // Same source as originStats, but counts ONLY manifests the
  // checkpoint officer has confirmed (status === "completed"). Those
  // represent shipments that physically exited the country / arrived
  // at their declared border post.
  const destStatsByKey = useMemo(() => {
    const map = new Map<
      string,
      { arrivedCount: number; arrivedQty: number }
    >();
    const manifests = transportManifests;
    for (const m of manifests) {
      if (m.approvalStatus !== "approved") continue;
      if (m.status !== "completed") continue;
      const mineralKey = normalizeQuotaMineralLookupValue(m.mineral);
      const companyKey = normalizeQuotaLookupValue(m.company);
      const declared = Number(m.declaredWeight) || 0;
      const year = manifestYearOf(m);
      const keys: string[] = [];
      if (companyKey)
        keys.push(`name:${companyKey}|mineral:${mineralKey}|year:${year}`);
      for (const k of keys) {
        const cur = map.get(k) ?? { arrivedCount: 0, arrivedQty: 0 };
        cur.arrivedCount += 1;
        cur.arrivedQty += declared;
        map.set(k, cur);
      }
    }
    return map;
  }, [transportManifests, manifestYearOf]);

  // (`salesPlanQtyByKey` is defined further down — it depends on
  // `salesPlansWithCarryover`, which itself depends on `declsMsd`.)

  const [spForm, setSpForm] = useState({
    company: "",
    mineral: "ທອງຄຳ",
    buyer: "",
    salesType: "ສົ່ງອອກ",
    period: "2025-2026 Q1",
    qty: "",
    note: "",
  });
  const [createSpOpen, setCreateSpOpen] = useState(false);
  const [dgmReviewId, setDgmReviewId] = useState<number | null>(null);
  const [dgmNoteInput, setDgmNoteInput] = useState("");
  const parsedDeclarations = useMemo(() => {
    return dbSalesDeclarations.map((row: any) => ({
      id: `MSD-${String(row.id).padStart(6, "0")}`,
      company: row.companyName || "ບໍ່ລະບຸ",
      companyId: Number(row.companyId ?? row.company_id) || null,
      companyEn: row.companyNameEn || row.companyName || "Unknown",
      mineral: row.mineralType || "ບໍ່ລະບຸ",
      mineralEn: row.mineralType || "Unknown",
      qty: parseQuotaNumber(row.volume),
      pricePerTon: parseQuotaNumber(row.price),
      royalty: 0,
      taxValue: parseQuotaNumber(row.totalValue),
      buyer: row.buyerName || row.buyerType || "—",
      concession: "",
      stockpile: "",
      stockpileQty: 0,
      status: (["draft", "pending_tax", "paid", "cancelled"].includes(row.status)
        ? row.status
        : row.status === "pending"
          ? "pending_tax"
          : "draft") as DeclStatus_MSD,
      date: normalizeQuotaDate(row.saleDate || row.createdAt),
    }));
  }, [dbSalesDeclarations]);
  const [declsMsd, setDeclsMsd] = useState<Declaration_MSD[]>([]);
  useEffect(() => {
    setDeclsMsd(parsedDeclarations);
  }, [parsedDeclarations]);

  // ── Cross-module variance + warning model (Annual Quota dashboard) ──
  // The Annual Quota tab is the control tower: it compares what was
  // APPROVED-to-move (declared/sold tons that cleared tax) against what
  // has PHYSICALLY MOVED (transport tons confirmed via manifests). Two
  // independent signals raise the ⚠️ review flag on a row:
  //
  //   1. Quantity gap — Actual Moved < 70% of Actual Sold. Goods were
  //      sold/declared but a large share never shipped.
  //   2. Time lag    — there is un-moved sold tonnage AND the oldest
  //      declaration for that company+mineral is older than 30 days.
  //      A stale sale with no matching movement = officer should check.
  //
  // The parent (company) row aggregates: it flags if ANY child mineral
  // under it is flagged, so an exec scanning company rows sees trouble
  // without expanding. `declOldestByKey` indexes the earliest
  // declaration date per company+mineral so the time-lag test is O(1).
  const MOVE_LAG_DAYS = 30;
  const MOVE_QTY_GAP_RATIO = 0.7;
  const declOldestByKey = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of declsMsd) {
      const ck = normalizeQuotaLookupValue(d.company);
      const mk = normalizeQuotaMineralLookupValue(d.mineral);
      if (!mk) continue;
      const ts = new Date((d as any).date).getTime();
      if (!Number.isFinite(ts)) continue;
      // GAP8: index by company id (robust) AND name (fallback) so a name
      // mismatch between a declaration and its quota row can't silently drop
      // the time-lag warning.
      const cid = Number((d as any).companyId);
      const keys: string[] = [];
      if (Number.isFinite(cid) && cid > 0) keys.push(`id:${cid}|mineral:${mk}`);
      if (ck) keys.push(`name:${ck}|mineral:${mk}`);
      for (const key of keys) {
        const cur = m.get(key);
        if (cur == null || ts < cur) m.set(key, ts);
      }
    }
    return m;
  }, [declsMsd]);

  const computeRowWarning = useCallback(
    (row: any) => {
      const sold = Number(row?.declaration ?? 0) || 0;
      const moved =
        Number(row?.transport ?? row?.transported ?? 0) || 0;
      const notMoved = Math.max(0, sold - moved);
      const qtyGapFlag = sold > 0 && moved < MOVE_QTY_GAP_RATIO * sold;
      // GAP8: prefer id-keyed lookup, fall back to name-keyed.
      const mk = normalizeQuotaMineralLookupValue(row?.mineral);
      const cid = Number(row?.companyId);
      const oldest =
        (Number.isFinite(cid) && cid > 0
          ? declOldestByKey.get(`id:${cid}|mineral:${mk}`)
          : undefined) ??
        declOldestByKey.get(
          `name:${normalizeQuotaLookupValue(row?.company)}|mineral:${mk}`,
        );
      const ageDays =
        oldest != null
          ? Math.floor((Date.now() - oldest) / 86_400_000)
          : 0;
      const timeLagFlag =
        notMoved > 0 && oldest != null && ageDays > MOVE_LAG_DAYS;
      return {
        sold,
        moved,
        notMoved,
        qtyGapFlag,
        timeLagFlag,
        ageDays,
        warning: qtyGapFlag || timeLagFlag,
      };
    },
    [declOldestByKey],
  );

  // Aggregate a company group: flag if ANY child mineral is flagged, and
  // collect the distinct reasons so the parent tooltip can explain why.
  const computeGroupWarning = useCallback(
    (rows: any[]) => {
      let qtyGap = false;
      let timeLag = false;
      let flagged = 0;
      for (const r of rows ?? []) {
        const w = computeRowWarning(r);
        if (w.warning) flagged += 1;
        if (w.qtyGapFlag) qtyGap = true;
        if (w.timeLagFlag) timeLag = true;
      }
      return { warning: flagged > 0, flagged, qtyGap, timeLag };
    },
    [computeRowWarning],
  );

  // Shared ⚠️ chip. Display-only (no inputs) so calling it inline is safe.
  const renderWarnChip = useCallback(
    (
      flags: { qtyGapFlag?: boolean; timeLagFlag?: boolean; qtyGap?: boolean; timeLag?: boolean },
      lang: "lo" | "en",
      opts?: { count?: number; compact?: boolean },
    ) => {
      const qg = flags.qtyGapFlag ?? flags.qtyGap ?? false;
      const tl = flags.timeLagFlag ?? flags.timeLag ?? false;
      if (!qg && !tl) return null;
      const reasons: string[] = [];
      if (qg)
        reasons.push(
          lang === "lo"
            ? "ເຄື່ອນຍ້າຍ < 70% ຂອງຍອດຈຳໜ່າຍ"
            : "Moved < 70% of sold",
        );
      if (tl)
        reasons.push(
          lang === "lo"
            ? "ມີຍອດຈຳໜ່າຍຄ້າງ > 30 ວັນ ຍັງບໍ່ເຄື່ອນຍ້າຍ"
            : "Sold >30 days ago, not yet moved",
        );
      return (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60 text-[9px] font-bold align-middle"
          title={reasons.join(" • ")}
          data-testid="quota-warning-chip"
        >
          <AlertTriangleIcon className="w-3 h-3 shrink-0" />
          {!opts?.compact &&
            (opts?.count && opts.count > 1
              ? lang === "lo"
                ? `ກວດສອບ ×${opts.count}`
                : `Review ×${opts.count}`
              : lang === "lo"
                ? "ກວດສອບ"
                : "Review")}
        </span>
      );
    },
    [],
  );

  // ── Per-tab unread counts (stable memo) ─────────────────────────────
  // The IIFE inside the Module Tab Switcher JSX previously computed these
  // every render AND scheduled a render-phase setTimeout to mark items
  // read — which violates React rules and risks an event/render loop
  // (markRead -> dispatch event -> setTick in every useReadStatus
  // consumer -> re-render -> IIFE re-runs -> schedules another timeout).
  // Hoisting the counts to a memo + driving the auto-mark from a
  // useEffect with explicit deps removes the side-effect from render
  // and guarantees the effect re-runs only when the counts actually
  // change (i.e. once per real change in source rows or tab switch).
  const annualUnreadCount = useMemo(() => {
    const src = quotaSummaryRows.length > 0 ? quotaSummaryRows : reqList;
    return src.reduce(
      (n: number, r: any) =>
        r?.id != null && !quotaAnnualReadStatus.isRead(r.id) ? n + 1 : n,
      0,
    );
  }, [quotaSummaryRows, reqList, quotaAnnualReadStatus]);

  const salesUnreadCount = useMemo(() => {
    const src = quotaUsageRows.length > 0 ? quotaUsageRows : salesPlans;
    return src.reduce(
      (n: number, p: any) =>
        p?.id != null && !quotaSalesReadStatus.isRead(p.id) ? n + 1 : n,
      0,
    );
  }, [quotaUsageRows, salesPlans, quotaSalesReadStatus]);

  const declarationUnreadCount = useMemo(() => {
    return dbSalesDeclarations.reduce(
      (n: number, d: any) =>
        d?.id != null && !quotaDeclarationReadStatus.isRead(d.id) ? n + 1 : n,
      0,
    );
  }, [dbSalesDeclarations, quotaDeclarationReadStatus]);

  // Auto-mark all rows in the current tab as read once they're visible.
  // The marking call drops the unread count to 0, which re-runs this
  // effect but with the guard `> 0` skipping further calls — so it
  // settles in one pass. No setTimeout / no render side-effect.
  useEffect(() => {
    if (moduleTab === "annualQuota" && annualUnreadCount > 0) {
      const src = quotaSummaryRows.length > 0 ? quotaSummaryRows : reqList;
      src.forEach((r: any) => {
        if (r?.id != null) quotaAnnualReadStatus.markRead(r.id);
      });
    } else if (moduleTab === "salesPlan" && salesUnreadCount > 0) {
      const src = quotaUsageRows.length > 0 ? quotaUsageRows : salesPlans;
      src.forEach((p: any) => {
        if (p?.id != null) quotaSalesReadStatus.markRead(p.id);
      });
    } else if (moduleTab === "declaration" && declarationUnreadCount > 0) {
      dbSalesDeclarations.forEach((d: any) => {
        if (d?.id != null) quotaDeclarationReadStatus.markRead(d.id);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    moduleTab,
    annualUnreadCount,
    salesUnreadCount,
    declarationUnreadCount,
  ]);

  // ── Year-over-year sales-plan carryover (display-only) ──────────────
  // Approved sales plans from the *previous* calendar year keep their
  // unsold remainder visible in the *current* year as virtual rows
  // tagged `_carryover`. Because we don't have a per-plan declaration
  // link, we approximate the remainder by:
  //   1. summing previous-year plan qty per company+mineral
  //   2. summing previous-year declarations (paid + pending_tax) per
  //      company+mineral, derived from the declaration date's year
  //   3. distributing total declarations across plans proportionally to
  //      each plan's qty share, then subtracting from plan.qty
  // Plans whose remainder ≤ 0 (fully sold) are dropped. The virtual row
  // never touches the DB; it only flows into salesPlans state so the
  // table + Annual Quota's ແຜນຈຳໜ່າຍ column see it consistently.
  const carryoverSalesPlans = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const previousYear = currentYear - 1;

    const prevYearPlans = parsedSalesPlans.filter(
      (p: any) =>
        Number(p.year) === previousYear && p.status === "approved",
    );
    if (prevYearPlans.length === 0) return [] as any[];

    // Total qty per (company+mineral) across previous-year plans —
    // denominator for proportional declaration allocation.
    const planTotalsByKey = new Map<string, number>();
    for (const p of prevYearPlans) {
      const key = `${normalizeQuotaLookupValue(p.company)}|${normalizeQuotaMineralLookupValue(p.mineral)}`;
      planTotalsByKey.set(
        key,
        (planTotalsByKey.get(key) ?? 0) + (Number(p.qty) || 0),
      );
    }

    // Sum previous-year declarations per (company+mineral). Status
    // "paid" + "pending_tax" both count as "consumed" against plan qty;
    // drafts and cancellations don't.
    const declsByKey = new Map<string, number>();
    for (const decl of declsMsd) {
      const declYear = Number(String(decl.date ?? "").slice(0, 4));
      if (declYear !== previousYear) continue;
      if (decl.status !== "paid" && decl.status !== "pending_tax") continue;
      const key = `${normalizeQuotaLookupValue(decl.company)}|${normalizeQuotaMineralLookupValue(decl.mineral)}`;
      declsByKey.set(key, (declsByKey.get(key) ?? 0) + (Number(decl.qty) || 0));
    }

    // Aggregate ALL previous-year plans into ONE carryover row per
    // (company, mineral) instead of one-per-source-plan. The user's
    // requirement: each company should have at most one entry per
    // year — so multiple 2025 plans for the same company+mineral roll
    // up into a single carryover row in the current year.
    type CarryoverGroup = {
      base: any;
      sumQty: number;
      sumExport: number;
      sumDomestic: number;
      sourcePlanIds: (string | number)[];
    };
    const groups = new Map<string, CarryoverGroup>();
    for (const p of prevYearPlans) {
      const key = `${normalizeQuotaLookupValue(p.company)}|${normalizeQuotaMineralLookupValue(p.mineral)}`;
      const planQty = Number(p.qty) || 0;
      if (planQty <= 0) continue;
      const existing = groups.get(key);
      if (existing) {
        existing.sumQty += planQty;
        existing.sumExport += Number((p as any).qtaExport) || 0;
        existing.sumDomestic += Number((p as any).qtaDomestic) || 0;
        existing.sourcePlanIds.push(p.id);
      } else {
        groups.set(key, {
          base: p,
          sumQty: planQty,
          sumExport: Number((p as any).qtaExport) || 0,
          sumDomestic: Number((p as any).qtaDomestic) || 0,
          sourcePlanIds: [p.id],
        });
      }
    }

    const result: any[] = [];
    for (const [key, g] of groups) {
      const totalDecl = declsByKey.get(key) ?? 0;
      const remainder = g.sumQty - totalDecl;
      if (remainder <= 0) continue;
      const remainderRounded = Math.round(remainder * 100) / 100;
      // Preserve export/domestic ratio across the aggregated remainder.
      const totalChannel = g.sumExport + g.sumDomestic;
      const exportRatio =
        totalChannel > 0 ? g.sumExport / totalChannel : 0;
      result.push({
        ...g.base,
        id: `co-${currentYear}-${key}`,
        year: currentYear,
        qty: remainderRounded,
        qtaExport: Math.round(remainderRounded * exportRatio * 100) / 100,
        qtaDomestic:
          Math.round(remainderRounded * (1 - exportRatio) * 100) / 100,
        status: "approved",
        _carryover: true,
        _sourceYear: previousYear,
        _sourcePlanIds: g.sourcePlanIds,
        _originalQty: g.sumQty,
        _declaredAgainst: Math.round(totalDecl * 100) / 100,
      });
    }
    return result;
  }, [parsedSalesPlans, declsMsd]);

  // Effective sales-plan list shown to consumers — DB rows + virtual
  // carryover rows. Replaces direct uses of `salesPlans` in the Sales
  // Plan table, salesPlanQtyByKey, eligibleSalesPlans, and the orphan
  // synthesis. The carryover rows are read-only (mutations on `salesPlans`
  // go through setSalesPlans, never touching this derived list).
  const salesPlansWithCarryover = useMemo(
    () => [...salesPlans, ...carryoverSalesPlans],
    [salesPlans, carryoverSalesPlans],
  );

  // ── Sales-plan totals indexed by company+mineral+year ────────────
  // Source: `salesPlans` only — the real rows from /api/quota-sales.
  // Carryover virtual rows are NOT included here so the "ແຜນຈຳໜ່າຍ"
  // column on the Annual Quota tab matches the authoritative data in
  // ແຜນການຈຳໜ່າຍ.json (and the Sales Plan tab count). The carryover
  // sub-text annotation is still produced separately via
  // `salesPlanCarryoverQtyByKey` for the small badge next to the cell.
  const salesPlanQtyByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const plan of salesPlans) {
      const mineralKey = normalizeQuotaMineralLookupValue(plan.mineral);
      const companyIdRaw = Number((plan as any).companyId);
      const companyKey = normalizeQuotaLookupValue(plan.company);
      const tinKey = normalizeQuotaLookupValue((plan as any).tin);
      const yearRaw = Number((plan as any).year);
      const yearKey = Number.isFinite(yearRaw) && yearRaw > 0 ? yearRaw : "";
      const qty = Number(plan.qty) || 0;
      const keys: string[] = [];
      if (Number.isFinite(companyIdRaw) && companyIdRaw > 0) {
        keys.push(
          `company:${companyIdRaw}|mineral:${mineralKey}|year:${yearKey}`,
        );
      }
      if (companyKey) {
        keys.push(`name:${companyKey}|mineral:${mineralKey}|year:${yearKey}`);
      }
      if (tinKey) {
        keys.push(`tin:${tinKey}|mineral:${mineralKey}|year:${yearKey}`);
      }
      for (const k of keys) {
        map.set(k, (map.get(k) ?? 0) + qty);
      }
    }
    return map;
  }, [salesPlans]);

  // Carryover-only qty per (company+mineral+year). Lets the Annual
  // Quota tab annotate the ແຜນການຈຳໜ່າຍ cell with "ໂອນຈາກ YYYY: X" so
  // admins can see how much of the displayed total came from previous
  // years' unsold remainder vs. fresh current-year plans. Keyed the
  // same way as salesPlanQtyByKey.
  const salesPlanCarryoverQtyByKey = useMemo(() => {
    const map = new Map<
      string,
      { qty: number; sourceYear: number | null }
    >();
    for (const plan of carryoverSalesPlans) {
      const mineralKey = normalizeQuotaMineralLookupValue(plan.mineral);
      const companyIdRaw = Number((plan as any).companyId);
      const companyKey = normalizeQuotaLookupValue(plan.company);
      const tinKey = normalizeQuotaLookupValue((plan as any).tin);
      const yearRaw = Number((plan as any).year);
      const yearKey = Number.isFinite(yearRaw) && yearRaw > 0 ? yearRaw : "";
      const qty = Number(plan.qty) || 0;
      const sourceYear = Number((plan as any)._sourceYear) || null;
      const keys: string[] = [];
      if (Number.isFinite(companyIdRaw) && companyIdRaw > 0) {
        keys.push(
          `company:${companyIdRaw}|mineral:${mineralKey}|year:${yearKey}`,
        );
      }
      if (companyKey) {
        keys.push(`name:${companyKey}|mineral:${mineralKey}|year:${yearKey}`);
      }
      if (tinKey) {
        keys.push(`tin:${tinKey}|mineral:${mineralKey}|year:${yearKey}`);
      }
      for (const k of keys) {
        const cur = map.get(k);
        if (cur) {
          cur.qty += qty;
        } else {
          map.set(k, { qty, sourceYear });
        }
      }
    }
    return map;
  }, [carryoverSalesPlans]);

  const usageRowsWithoutSalesPlans = useMemo(() => {
    if (!shouldLoadQuotaUsageRows) return EMPTY_QUOTA_ROWS;
    return quotaUsageRows.filter((sale) => isQuotaSaleUsageRecord(sale));
  }, [quotaUsageRows, shouldLoadQuotaUsageRows]);
  const quarterlyDistributionRows = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    return quotaDisplayRows.map((row) => {
      const usedByQuarter = [0, 0, 0, 0];
      usageRowsWithoutSalesPlans.forEach((sale: any) => {
        const matchesTin =
          buildQuotaTinKey(row.tin, row.mineral) &&
          buildQuotaTinKey(row.tin, row.mineral) ===
          buildQuotaTinKey(sale.tin, sale.mineralType);
        const matchesCompany =
          buildQuotaCompanyKey(row.company, row.mineral) ===
          buildQuotaCompanyKey(sale.companyName, sale.mineralType);
        if (!matchesTin && !matchesCompany) return;

        const qIndex = getQuarterIndex(sale.decisionDate || sale.createdAt);
        const qty =
          parseQuotaNumber(sale.qtyTotal) ||
          parseQuotaNumber(sale.qtyExport) + parseQuotaNumber(sale.qtyDomestic);
        usedByQuarter[qIndex] += qty;
      });

      return {
        id: row.id,
        company: row.company,
        mineral: row.mineral,
        q1Alloc: row.q?.[0] ?? 0,
        q1Used: usedByQuarter[0],
        q2Alloc: row.q?.[1] ?? 0,
        q2Used: usedByQuarter[1],
        q3Alloc: row.q?.[2] ?? 0,
        q3Used: usedByQuarter[2],
        q4Alloc: row.q?.[3] ?? 0,
        q4Used: usedByQuarter[3],
      };
    });
  }, [quotaDisplayRows, shouldLoadQuotaLegacySubViews, usageRowsWithoutSalesPlans]);
  const recentDeductionRows = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    return usageRowsWithoutSalesPlans
      .map((sale: any, index: number) => ({
        id: sale.id || index + 1,
        time: normalizeQuotaDate(sale.decisionDate || sale.createdAt),
        company: sale.companyName || "—",
        mineral: sale.mineralType || "—",
        reference: sale.decisionNo || "—",
        weight:
          parseQuotaNumber(sale.qtyTotal) ||
          parseQuotaNumber(sale.qtyExport) + parseQuotaNumber(sale.qtyDomestic),
        note: String(sale.remark || "Auto deducted from approved flow").trim(),
      }))
      .sort(
        (a, b) =>
          (Date.parse(b.time || "") || 0) - (Date.parse(a.time || "") || 0),
      );
  }, [shouldLoadQuotaLegacySubViews, usageRowsWithoutSalesPlans]);
  // Group real fines from API by quotaPlanId for fast lookup
  const finesByPlanId = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_FINES_BY_PLAN_ID;
    const map = new Map<number, any[]>();
    for (const f of finesApiRows) {
      const k = Number(f.quotaPlanId);
      if (!Number.isFinite(k)) continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(f);
    }
    return map;
  }, [finesApiRows, shouldLoadQuotaLegacySubViews]);

  const derivedCarryoverData = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    return quotaDisplayRows
      .filter((row) => row.annual > 0 && row.used !== row.annual)
      .map((row, index) => {
        const delta = row.used - row.annual;
        const overUsed = delta > 0;
        const feeRow = dbFeeByCompany.find((fee: any) => {
          const matchesTin =
            row.tin &&
            normalizeQuotaLookupValue(fee.tin) === normalizeQuotaLookupValue(row.tin);
          const matchesCompany =
            normalizeQuotaLookupValue(fee.company_name || fee.company_name_lao) ===
            normalizeQuotaLookupValue(row.company);
          const matchesMineral =
            normalizeQuotaLookupValue(fee.mineral_type) ===
            normalizeQuotaLookupValue(row.mineral);
          return matchesMineral && (matchesTin || matchesCompany);
        });
        const feeRate =
          parseQuotaNumber(feeRow?.total_fee) /
          Math.max(parseQuotaNumber(feeRow?.total_amount), 1);
        const carryover = Math.abs(delta);
        const computedFineAmount = overUsed
          ? Math.round(carryover * feeRate)
          : 0;

        // ── Overlay with REAL fines from /api/quota-fines when row.id maps
        // to a quota_plans.id (positive id). Falls back to computed.
        const planId = Number(row.id);
        const realFines =
          Number.isFinite(planId) && planId > 0
            ? finesByPlanId.get(planId) ?? []
            : [];
        const realFineTotal = realFines.reduce(
          (s, f) => s + Number(f.fineAmount ?? 0),
          0,
        );
        const realPaidTotal = realFines
          .filter((f) => f.status === "paid")
          .reduce((s, f) => s + Number(f.fineAmount ?? 0), 0);
        const realWaivedCount = realFines.filter(
          (f) => f.status === "waived",
        ).length;
        const realPendingCount = realFines.filter(
          (f) => f.status === "pending",
        ).length;

        // If real fines exist, prefer them
        const fineAmount =
          realFineTotal > 0 ? realFineTotal : computedFineAmount;
        let fineStatus: "paid" | "partial" | "unpaid";
        if (realFines.length > 0) {
          if (realPendingCount === 0 && realWaivedCount === realFines.length) {
            fineStatus = "paid"; // all waived ≈ resolved
          } else if (realPaidTotal >= realFineTotal && realFineTotal > 0) {
            fineStatus = "paid";
          } else if (realPaidTotal > 0) {
            fineStatus = "partial";
          } else {
            fineStatus = "unpaid";
          }
        } else {
          fineStatus =
            fineAmount <= 0
              ? "paid"
              : row.approval === "approved"
                ? "partial"
                : "unpaid";
        }

        return {
          id: row.id || index + 1,
          quotaPlanId: Number.isFinite(planId) && planId > 0 ? planId : null,
          company: row.company,
          mineral: row.mineral,
          year: row.year,
          remaining: Number(
            (row as any).quantityRemaining ?? row.remaining ?? 0,
          ),
          planStatus: (row as any).planStatus ?? null,
          unit: row.unit,
          type: overUsed ? "over" : "under",
          carryover,
          fineRate: Math.round(feeRate),
          fineAmount,
          fineStatus,
          fines: realFines,
        };
      });
  }, [dbFeeByCompany, finesByPlanId, quotaDisplayRows, shouldLoadQuotaLegacySubViews]);
  const derivedFinancialData = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    return quotaDisplayRows
      .map((row, index) => {
        const matchingFee = dbFeeByCompany.find((fee: any) => {
          const matchesTin =
            row.tin &&
            normalizeQuotaLookupValue(fee.tin) === normalizeQuotaLookupValue(row.tin);
          const matchesCompany =
            normalizeQuotaLookupValue(fee.company_name || fee.company_name_lao) ===
            normalizeQuotaLookupValue(row.company);
          const matchesMineral =
            normalizeQuotaLookupValue(fee.mineral_type) ===
            normalizeQuotaLookupValue(row.mineral);
          return matchesMineral && (matchesTin || matchesCompany);
        });

        const matchingCalcs = quotaCandidateCalculations.filter((calc: any) => {
          const matchesCompany =
            normalizeQuotaLookupValue(calc.company) ===
            normalizeQuotaLookupValue(row.company);
          const matchesMineral =
            normalizeQuotaLookupValue(
              calc.mineral || calc.items?.[0]?.mineralType,
            ) === normalizeQuotaLookupValue(row.mineral);
          return matchesCompany && matchesMineral;
        });

        const usedTons = row.used;
        const resourceFeeRate =
          parseQuotaNumber(matchingFee?.total_fee) /
          Math.max(parseQuotaNumber(matchingFee?.total_amount), 1);
        const resourceFee = Math.round(resourceFeeRate);
        const royalty = 0;
        const concessionFee = 0;
        const envFee = 0;
        const paid = matchingCalcs
          .filter((calc: any) => calc.taxrisStatus === "paid" || calc.status === "approved")
          .reduce(
            (sum: number, calc: any) =>
              sum +
              parseQuotaNumber(
                calc.grandTotalNumeric ?? calc.grandTotal ?? calc.totalAmount,
              ),
            0,
          );
        const latestPaidCalc = [...matchingCalcs]
          .filter((calc: any) => calc.taxrisStatus === "paid" || calc.status === "approved")
          .sort(
            (a: any, b: any) =>
              (Date.parse(b.taxrisPaidAt || b.updatedAt || b.createdAt || "") || 0) -
              (Date.parse(a.taxrisPaidAt || a.updatedAt || a.createdAt || "") || 0),
          )[0];
        const pendingCalc = [...matchingCalcs]
          .filter((calc: any) => calc.status !== "approved" && calc.status !== "rejected")
          .sort(
            (a: any, b: any) =>
              (Date.parse(b.dueDate || b.createdAt || "") || 0) -
              (Date.parse(a.dueDate || a.createdAt || "") || 0),
          )[0];
        // Compare money against money. `paid` is a sum of kip grand-totals, so
        // the obligation must also be in kip — usedTons (tonnage) × per-ton
        // fees — NOT a raw `usedTons > paid` tonnage-vs-kip comparison.
        // (NOTE: usedTons is currently pinned to 0 by the intentional
        // `used: 0` placeholder in quotaDisplayRows, so every row still
        // resolves to "paid" until the sales-declaration workflow populates
        // `used`. This formula makes partial/overdue correct once it does.)
        const obligation =
          usedTons * (resourceFee + royalty + concessionFee + envFee);
        const status =
          obligation <= 0
            ? "paid"
            : paid <= 0
              ? "overdue"
              : paid < obligation
                ? "partial"
                : "paid";

        return {
          id: row.id || index + 1,
          company: row.company,
          companyEn: row.companyEn || row.company,
          mineral: row.mineral,
          usedTons,
          resourceFee,
          royalty,
          concessionFee,
          envFee,
          paid,
          lastPayment:
            normalizeQuotaDate(
              latestPaidCalc?.taxrisPaidAt ||
              latestPaidCalc?.updatedAt ||
              latestPaidCalc?.createdAt,
            ) || "-",
          nextDue:
            normalizeQuotaDate(pendingCalc?.dueDate || pendingCalc?.createdAt) ||
            "-",
          status,
        };
      })
      .filter((row) => row.usedTons > 0 || row.paid > 0);
  }, [
    dbFeeByCompany,
    quotaCandidateCalculations,
    quotaDisplayRows,
    shouldLoadQuotaLegacySubViews,
  ]);
  const [declSearch, setDeclSearch] = useState("");
  const [declStatusFilter, setDeclStatusFilter] = useState("all");
  const [declPage, setDeclPage] = useState(1);
  // Page-size + bulk-action state for the Declaration tab.
  const [declPageSize, setDeclPageSize] = useState<number>(10);
  const declBulkSel = useBulkSelection<string>();
  const [declBulkDeleteConfirm, setDeclBulkDeleteConfirm] = useState(false);
  const [declBulkDeleteBusy, setDeclBulkDeleteBusy] = useState(false);

  /* ─── Declaration tab bulk handlers ──────────────────────────── */
  const handleDeclBulkMarkRead = () => {
    const ids = Array.from(declBulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!quotaDeclarationReadStatus.isRead(id)) {
        quotaDeclarationReadStatus.markRead(id);
        n += 1;
      }
    }
    declBulkSel.clear();
    toast({
      variant: "success",
      title: "ໝາຍວ່າອ່ານແລ້ວ",
      description: `${formatNumber(n)} / ${formatNumber(ids.length)} ລາຍການ`,
    });
  };

  const handleDeclBulkDownload = () => {
    const ids = declBulkSel.selected;
    const rows = filteredDecls.filter((r: any) => ids.has(String(r.id)));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ID",
      "ບໍລິສັດ",
      "ແຮ່ທາດ",
      "ຈຳນວນ",
      "ສະຖານະ",
      "ວັນທີ່",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r: any) =>
          [
            r.id,
            `"${(r.company || r.companyName || "").replace(/"/g, '""')}"`,
            `"${(r.mineral || "").replace(/"/g, '""')}"`,
            r.qty ?? r.quantity ?? "",
            r.status || "",
            r.createdAt || r.date || "",
          ].join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `declarations_selected_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: "ດາວໂຫຼດສຳເລັດ",
      description: `${formatNumber(rows.length)} ລາຍການ`,
    });
  };

  // Single-row delete — mirrors bulk delete's API call shape so the
  // handler stays consistent with the rest of the tab. Invalidates the
  // cache to refresh the table after success.
  const handleDeleteDeclaration = async (declId: string) => {
    try {
      const res = await fetch(
        `/api/production/sales-declarations/${encodeURIComponent(declId)}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok && res.status !== 404) {
        throw new Error(`${res.status}`);
      }
      queryClient.invalidateQueries({
        queryKey: ["/api/production/sales-declarations", "rows"],
      });
      toast({
        variant: "success",
        title: "ລຶບສຳເລັດ",
        description: declId,
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດ",
        description: String(err),
      });
    }
  };

  const handleDeclBulkDeleteConfirmed = async () => {
    const ids = Array.from(declBulkSel.selected);
    if (ids.length === 0) {
      setDeclBulkDeleteConfirm(false);
      return;
    }
    setDeclBulkDeleteBusy(true);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        const res = await fetch(
          `/api/production/sales-declarations/${encodeURIComponent(id)}`,
          { method: "DELETE", credentials: "include" },
        );
        if (res.ok || res.status === 404) ok += 1;
        else fail += 1;
      } catch {
        fail += 1;
      }
    }
    queryClient.invalidateQueries({
      queryKey: ["/api/production/sales-declarations", "rows"],
    });
    setDeclBulkDeleteBusy(false);
    setDeclBulkDeleteConfirm(false);
    declBulkSel.clear();
    toast({
      variant: fail === 0 ? "success" : "warning",
      title: fail === 0 ? "ລຶບສຳເລັດ" : "ລຶບບໍ່ສຳເລັດບາງລາຍການ",
      description:
        fail === 0
          ? `${formatNumber(ok)} ລາຍການ`
          : `ສຳເລັດ ${ok} / ລົ້ມເຫຼວ ${fail}`,
    });
  };
  const [createDeclOpen, setCreateDeclOpen] = useState(false);
  // Guards the create-declaration POST against double-submit (disables the
  // Save-Draft / Submit buttons and blocks re-entry while in flight).
  const [declSaving, setDeclSaving] = useState(false);
  const [msdStep, setMsdStep] = useState(1);
  const [fConcession, setFConcession] = useState("");
  const [fQuota, setFQuota] = useState("");
  const [fQty, setFQty] = useState("");
  const [fStockpile, setFStockpile] = useState("");
  const [fBuyer, setFBuyer] = useState("");
  const [fPrice, setFPrice] = useState("");
  const approvedSalesPlanOptions = useMemo(
    () => salesPlansWithCarryover.filter((plan) => plan.status === "approved"),
    [salesPlansWithCarryover],
  );
  const selectedApprovedSalesPlan = useMemo(
    () =>
      approvedSalesPlanOptions.find((plan) => String(plan.id) === String(fQuota)) ??
      null,
    [approvedSalesPlanOptions, fQuota],
  );
  useEffect(() => {
    if (!selectedApprovedSalesPlan) return;
    setFConcession((prev) => prev || selectedApprovedSalesPlan.concessionArea || "");
    setFBuyer((prev) => prev || selectedApprovedSalesPlan.buyer || "");
  }, [selectedApprovedSalesPlan]);

  const toggleAnnualCol = useCallback((key: string) => {
    setAnnualColVis((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  const toggleCarryoverCol = useCallback((key: string) => {
    setCarryoverColVis((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  const toggleFinCol = useCallback((key: string) => {
    setFinColVis((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Outside-click closing is now owned by <AnchoredDropdown> (it
  // correctly skips clicks on the anchor button AND its own portal-
  // mounted menu). The old useEffect was scoped only to annualColSetRef
  // — which doesn't contain the portal menu — so every click on a
  // toggle button fired this handler and closed the dropdown BEFORE
  // the button's own onClick ran. That made columns un-toggleable.
  // Leaving an empty placeholder rather than reformatting the block.
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        carryoverColSetRef.current &&
        !carryoverColSetRef.current.contains(e.target as Node)
      )
        setShowCarryoverColSet(false);
    };
    if (showCarryoverColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showCarryoverColSet]);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        finColSetRef.current &&
        !finColSetRef.current.contains(e.target as Node)
      )
        setShowFinColSet(false);
    };
    if (showFinColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showFinColSet]);

  const totalAllocated = annualQuotaRows.reduce((s, q) => s + q.annual, 0);
  const totalUsed = annualQuotaRows.reduce((s, q) => s + q.used, 0);
  const totalRemaining = totalAllocated - totalUsed;
  const totalUtilizationPct =
    totalAllocated > 0 ? (totalUsed / totalAllocated) * 100 : 0;
  const totalRemainingPct =
    totalAllocated > 0
      ? (Math.max(0, totalRemaining) / totalAllocated) * 100
      : 0;
  const approvedCnt = annualQuotaRows.filter(
    (q) => q.approval === "approved",
  ).length;
  const pendingCnt = annualQuotaRows.filter(
    (q) => q.approval === "pending",
  ).length;
  // New stat-card metrics — total plans + rejected count. These power
  // the 4-tile dashboard above the annual quota table (per user spec:
  // ແຜນໂຄຕ້າທັງໝົດ / ລໍຖ້າອະນຸມັດ / ອະນຸມັດແຜນໂຄຕ້າແລ້ວ / ປະຕິເສດ).
  const totalPlanCnt = annualQuotaRows.length;
  const rejectedCnt = annualQuotaRows.filter(
    (q) => q.approval === "rejected",
  ).length;
  // Distinct company count for the Approved card secondary text — gives
  // execs a quick read of "how many companies share this quota pool".
  const approvedCompanyCount = new Set(
    annualQuotaRows
      .filter((q) => q.approval === "approved")
      .map((q) =>
        String(q.companyId ?? q.tin ?? q.company ?? "").toLowerCase(),
      ),
  ).size;
  // Sum of pending qty — secondary value on the "ພາບລວມການອະນຸມັດ" card
  // so reviewers see the workload weight (qty), not just count.
  const pendingQtySum = annualQuotaRows
    .filter((q) => q.approval === "pending")
    .reduce((s, q) => s + (Number(q.annual) || 0), 0);

  const mineralGroups: Record<string, { allocated: number; used: number }> = {};
  annualQuotaRows.forEach((q) => {
    if (!mineralGroups[q.mineral])
      mineralGroups[q.mineral] = { allocated: 0, used: 0 };
    mineralGroups[q.mineral].allocated += q.annual;
    mineralGroups[q.mineral].used += q.used;
  });
  const mineralChartData = Object.entries(mineralGroups).map(([k, v]) => ({
    name: k,
    allocated: v.allocated,
    used: v.used,
  }));

  const approvalPie = [
    {
      name: t(lb.approved, language),
      value: annualQuotaRows.filter((q) => q.approval === "approved").length,
      color: approvalColors.approved,
    },
    {
      name: t(lb.pending, language),
      value: annualQuotaRows.filter((q) => q.approval === "pending").length,
      color: approvalColors.pending,
    },
    {
      name: t(lb.rejected, language),
      value: annualQuotaRows.filter((q) => q.approval === "rejected").length,
      color: approvalColors.rejected,
    },
    {
      name: t(lb.suspended, language),
      value: annualQuotaRows.filter((q) => q.approval === "suspended").length,
      color: approvalColors.suspended,
    },
  ].filter((d) => d.value > 0);

  // Deterministic negative id for a synthetic row derived from a UUID — the
  // real quota_plans registry uses positive ids, so this both guarantees no
  // collision and keeps `Number(row.id) > 0` guards elsewhere (edit/delete
  // actions meant for real quota_plans rows) naturally false for these.
  const syntheticRowId = (uuid: string): number => {
    let h = 0;
    for (let i = 0; i < uuid.length; i++) {
      h = (h * 31 + uuid.charCodeAt(i)) | 0;
    }
    return -Math.abs(h || 1);
  };

  // Company-submitted applications not yet synced to quota_plans — one
  // synthetic row per requested mineral, shaped like a real quota row so it
  // flows through the SAME grouping/rendering pipeline as everything else
  // (company header, expand/collapse, mineral chips, etc). `_applicationId`
  // lets the row-click / view-details handlers deep-link straight into
  // QuotaFullDetailPage without a quota_plans row to key off.
  const pendingAnnualSyntheticRows = useMemo(() => {
    const rows: any[] = [];
    for (const app of pendingAnnualApps) {
      const companyName =
        companyNameById.get(String(app.companyId)) || `#${app.companyId}`;
      const tin = companyTinById.get(String(app.companyId)) || "";
      const project = app._project || {};
      const allocations: any[] = app._allocations || [];
      const source = allocations.length > 0 ? allocations : [{}];
      for (const alloc of source) {
        rows.push({
          id: syntheticRowId(`${app.id}:${alloc.mineralLabel || ""}`),
          company: companyName,
          companyEn: companyName,
          companyId: Number(app.companyId) || null,
          tin,
          year: app.planYear,
          mineral: alloc.mineralLabel || "—",
          mineralEn: alloc.mineralLabel || "—",
          concessionName:
            project.description || project.concessionName || null,
          concession: project.concessionArea || "",
          annual: Number(alloc.requestedQuantity) || 0,
          salesPlanQty: Number(alloc.requestedQuantity) || 0,
          declaration: 0,
          transport: 0,
          used: 0,
          unit: alloc.unit || "ໂຕນ",
          approval: "pending",
          source: "company_application",
          isCarryover: false,
          sourceYear: null,
          _applicationId: app.id,
          _submittedAt: app.submittedAt,
          // Without a timestamp this row sorts to the very bottom (rowTime()
          // → 0), landing on some far pagination page. Give it the actual
          // submission time so a just-submitted plan surfaces near the top,
          // same as any other recently-touched row.
          updatedAt: app.submittedAt || app.createdAt || null,
          createdAt: app.submittedAt || app.createdAt || null,
        });
      }
    }
    return rows;
  }, [pendingAnnualApps, companyNameById, companyTinById]);

  // Background: this hook used to also inject synthetic "(company ×
  // mineral × year)" rows whenever quota_sales records existed without a
  // matching quota_plan (in-flight sales activity ahead of a drafted
  // annual plan) — that synthesis stays disabled. What's re-enabled here
  // is narrower: a company's SUBMITTED annual-plan application (pending
  // review, no synced quota_plans row yet) now surfaces directly in this
  // registry instead of only on the separate approval inbox, since users
  // expect "I submitted a plan" to show up where plans are listed.
  const annualRowsWithOrphans = useMemo(
    () => [...annualSearchRows, ...pendingAnnualSyntheticRows],
    [annualSearchRows, pendingAnnualSyntheticRows],
  );

  const filteredAnnual = useMemo(() => {
    let data = annualRowsWithOrphans;
    if (annualCompanyFilter !== "all")
      data = data.filter(
        (q) =>
          normalizeQuotaLookupValue(q.company) ===
          normalizeQuotaLookupValue(annualCompanyFilter),
      );
    if (annualMineralFilter !== "all")
      data = data.filter((q) => q.mineral === annualMineralFilter);
    if (annualApprovalFilter !== "all")
      data = data.filter((q) => q.approval === annualApprovalFilter);
    if (annualYearFilter !== "all")
      data = data.filter(
        (q) => String((q as any).year ?? "") === annualYearFilter,
      );
    if (annualSearch.trim()) {
      const q = normalizeQuotaLookupValue(annualSearch);
      data = data.filter(
        (r) =>
          normalizeQuotaLookupValue(r.company).includes(q) ||
          normalizeQuotaLookupValue(r.companyEn).includes(q) ||
          normalizeQuotaLookupValue(r.concession).includes(q) ||
          normalizeQuotaLookupValue(r.mineral).includes(q),
      );
    }
    // Sort: newest activity first (per user request — recently created
    // and updated rows should bubble to the top of the list). Primary
    // key uses `updatedAt` when present, falling back to `createdAt`,
    // then year, then id. Each row may carry multiple casing variants
    // depending on which API merger produced it, so we read defensively.
    const rowTime = (r: any): number => {
      const upd = r?.updatedAt ?? r?.updated_at ?? r?.lastUpdatedAt;
      const cre = r?.createdAt ?? r?.created_at;
      const raw = upd ?? cre;
      if (!raw) return 0;
      const t = new Date(raw).getTime();
      return Number.isFinite(t) ? t : 0;
    };
    return [...data].sort((a, b) => {
      const tb = rowTime(b);
      const ta = rowTime(a);
      if (tb !== ta) return tb - ta;
      // Tie-breaker on year DESC then id DESC so rows that share a
      // timestamp (or have no timestamp at all) still land in a stable,
      // recency-friendly order.
      const ya = Number((a as any).year) || 0;
      const yb = Number((b as any).year) || 0;
      if (yb !== ya) return yb - ya;
      const ida = Number((a as any).id) || 0;
      const idb = Number((b as any).id) || 0;
      return idb - ida;
    });
  }, [
    annualRowsWithOrphans,
    annualSearch,
    annualCompanyFilter,
    annualMineralFilter,
    annualApprovalFilter,
    annualYearFilter,
  ]);

  const annualYearOptions = useMemo(() => {
    const years = new Set<number>();
    for (const r of annualRowsWithOrphans) {
      const y = Number((r as any).year);
      if (Number.isFinite(y) && y > 0) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [annualRowsWithOrphans]);

  // Distinct company names for the company filter dropdown. De-duped by
  // normalized name but the original label is preserved for display.
  const annualCompanyOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of annualRowsWithOrphans) {
      const label = String(r.company ?? "").trim();
      if (!label) continue;
      const key = normalizeQuotaLookupValue(label);
      if (!seen.has(key)) seen.set(key, label);
    }
    return Array.from(seen.values()).sort((a, b) =>
      a.localeCompare(b, "lo"),
    );
  }, [annualRowsWithOrphans]);

  // Annual tab page-size — Company contract supports 0 (ສະແດງທັງໝົດ).
  // Pagination counts (company+year) GROUPS, not mineral rows. The
  // actual counts (annualGroupCount, annualTotalPages, annualPageNumbers)
  // are computed further below after `allAnnualGroups` is defined.
  const annualIsShowAll = annualPageSize === 0;
  // ── Phase 1 hierarchy: filter visible rows by current-year default ──
  // For each company, ALL current-year rows are visible. Older-year
  // rows are visible only when that company's history is toggled on.
  // Companies with no current-year row at all still surface their
  // latest year so they don't silently disappear.
  const companyKeyOf = useCallback((row: any) => {
    if (Number.isFinite(Number(row.companyId)) && Number(row.companyId) > 0) {
      return `id:${Number(row.companyId)}`;
    }
    if (row.tin) return `tin:${normalizeQuotaLookupValue(row.tin)}`;
    return `name:${normalizeQuotaLookupValue(row.company ?? "")}`;
  }, []);

  // Shared quota-detail URL builder. `applicationId` is set only for rows
  // synthesized from a pending annual_plan_applications submission (no
  // synced quota_plans row yet) — QuotaFullDetailPage reads it directly so
  // the page still resolves without a matching quota_plans/quota_sales row.
  const quotaDetailUrl = useCallback(
    (
      company: string,
      year: number | string | undefined,
      tin: string,
      applicationId?: string | null,
    ) => {
      const qs = new URLSearchParams({
        company: company || "",
        year: String(year ?? new Date().getFullYear()),
        tin: tin || "",
      });
      if (applicationId) qs.set("applicationId", applicationId);
      return `/quota-management/quota-detail?${qs.toString()}`;
    },
    [],
  );

  const filteredAnnualWithHierarchy = useMemo(() => {
    // Group by company, find each company's latest year.
    const latestByCompany = new Map<string, number>();
    for (const row of filteredAnnual) {
      const ck = companyKeyOf(row);
      const yr = Number((row as any).year) || 0;
      if (!latestByCompany.has(ck) || yr > (latestByCompany.get(ck) ?? 0)) {
        latestByCompany.set(ck, yr);
      }
    }
    const filtered = filteredAnnual.filter((row) => {
      const ck = companyKeyOf(row);
      const yr = Number((row as any).year) || 0;
      // Show current year always.
      if (yr === CURRENT_WORKING_YEAR) return true;
      // History expanded → show every year for this company.
      if (expandedHistoryCompanies.has(ck)) return true;
      // No current-year row exists → show this company's latest year.
      const latest = latestByCompany.get(ck) ?? 0;
      const hasCurrentYear = filteredAnnual.some((r) => {
        if (companyKeyOf(r) !== ck) return false;
        return Number((r as any).year) === CURRENT_WORKING_YEAR;
      });
      if (!hasCurrentYear && yr === latest) return true;
      return false;
    });
    // Stable-sort so rows of the same company are ALWAYS adjacent
    // (current year first, history below). Without this, a company's
    // 2025 row could land below another company's 2026 row, which makes
    // the "first row of company" check below repeat the company name +
    // TIN on each visually-detached row.
    //
    // Group order is preserved by tracking the index of each company's
    // FIRST appearance in the input order.
    const companyFirstIdx = new Map<string, number>();
    filtered.forEach((row, idx) => {
      const ck = companyKeyOf(row);
      if (!companyFirstIdx.has(ck)) companyFirstIdx.set(ck, idx);
    });
    return [...filtered].sort((a, b) => {
      const ckA = companyKeyOf(a);
      const ckB = companyKeyOf(b);
      const groupCmp =
        (companyFirstIdx.get(ckA) ?? 0) - (companyFirstIdx.get(ckB) ?? 0);
      if (groupCmp !== 0) return groupCmp;
      // Same company → sort by year DESC so current year (or latest)
      // sits at the top of the company's block.
      const ya = Number((a as any).year) || 0;
      const yb = Number((b as any).year) || 0;
      return yb - ya;
    });
  }, [
    filteredAnnual,
    CURRENT_WORKING_YEAR,
    expandedHistoryCompanies,
    companyKeyOf,
  ]);

  // Per-company metadata used by the row renderer to inject company
  // headers + history-toggle button at boundaries between consecutive
  // companies. yearsPresent tells the toggle how many older years are
  // hidden so the button can show "ເພີ່ມເຕີມ N ປີ".
  const annualCompanyMeta = useMemo(() => {
    const map = new Map<
      string,
      { allYears: number[]; hasHistory: boolean }
    >();
    for (const row of filteredAnnual) {
      const ck = companyKeyOf(row);
      const yr = Number((row as any).year) || 0;
      const cur = map.get(ck) ?? { allYears: [], hasHistory: false };
      if (yr > 0 && !cur.allYears.includes(yr)) cur.allYears.push(yr);
      map.set(ck, cur);
    }
    for (const meta of map.values()) {
      meta.allYears.sort((a, b) => b - a);
      meta.hasHistory = meta.allYears.some((y) => y !== CURRENT_WORKING_YEAR);
    }
    return map;
  }, [filteredAnnual, CURRENT_WORKING_YEAR, companyKeyOf]);

  // ── Phase 1.5: Hybrid parent-child structure ────────────────────────
  // Group ALL filtered rows by (companyKey, year), THEN page-slice at
  // the group level. "page size = 10" means "10 (company+year) groups
  // visible", not "10 mineral rows". Slicing rows before grouping caused
  // N mineral rows of one company to consume page slots while collapsing
  // into one visual group — pages would render fewer groups than
  // expected. Each group becomes a synthetic "parent" (aggregate totals
  // + mineral chips) plus an array of mineral "children". Single-mineral
  // groups skip the parent and render the mineral row directly.
  type AnnualParentRow = {
    _isParent: true;
    groupKey: string;
    companyKey: string;
    company: string;
    companyEn: string;
    companyId: number | null;
    tin: string;
    year: number;
    unit: string;
    annual: number;
    salesPlanQty: number;
    declaration: number;
    transport: number;
    used: number;
    mineralRows: any[];
    mineralNames: string[];
    isCarryover: boolean;
    sourceYear: number | null;
    approval: any;
    minRowId: number;
  };
  const allAnnualGroups = useMemo(() => {
    const map = new Map<string, AnnualParentRow>();
    // Per-group mineral index — lets us merge duplicate (company+year)
    // entries that the upstream merge in quotaDisplayRows couldn't
    // collapse (e.g. because two source rows split between plan and
    // orphan-sales, or had subtly different mineral spellings that
    // still normalize to the same canonical key). Without this last
    // pass, the same mineral could render as two identical child
    // rows under one parent.
    const mineralIdxByGroup = new Map<string, Map<string, number>>();
    for (const row of filteredAnnualWithHierarchy) {
      const ck = companyKeyOf(row);
      const yr = Number((row as any).year) || 0;
      const groupKey = `${ck}|${yr}`;
      let g = map.get(groupKey);
      if (!g) {
        g = {
          _isParent: true,
          groupKey,
          companyKey: ck,
          company: row.company,
          companyEn: (row as any).companyEn ?? row.company,
          companyId: Number(row.companyId) || null,
          tin: row.tin ?? "",
          year: yr,
          unit: row.unit ?? "ໂຕນ",
          annual: 0,
          salesPlanQty: 0,
          declaration: 0,
          transport: 0,
          used: 0,
          mineralRows: [],
          mineralNames: [],
          isCarryover: false,
          sourceYear: null,
          approval: "approved",
          minRowId: Number(row.id) || 0,
        };
        map.set(groupKey, g);
        mineralIdxByGroup.set(groupKey, new Map());
      }
      const mineralIdx = mineralIdxByGroup.get(groupKey)!;
      const mineralKey = normalizeQuotaMineralLookupValue(row.mineral);
      const isDuplicateMineral =
        mineralKey !== "" && mineralIdx.has(mineralKey);
      if (isDuplicateMineral) {
        // Pipeline emitted the same allocation twice (e.g. one copy
        // from quota_plan and another from a sales-derived view that
        // didn't share a merge key). Skip the second occurrence
        // entirely so neither the child list nor the parent totals
        // get inflated. If a future requirement surfaces "genuine"
        // split allocations that need summing, swap this branch for
        // an additive merge guarded by a row.source check.
        if ((row as any).isCarryover) {
          g.isCarryover = true;
          if (!g.sourceYear && (row as any).sourceYear) {
            g.sourceYear = Number((row as any).sourceYear) || null;
          }
        }
        continue;
      }
      // First occurrence of this mineral inside the group — push and
      // count toward parent totals.
      g.mineralRows.push({ ...row });
      if (mineralKey) mineralIdx.set(mineralKey, g.mineralRows.length - 1);
      if (!g.mineralNames.includes(row.mineral)) {
        g.mineralNames.push(row.mineral);
      }
      g.annual += Number(row.annual) || 0;
      // Resolve the sales-plan qty the SAME way the per-row cell does
      // (salesPlanQtyByKey: companyId → tin → name, + mineral + year,
      // then fall back to row.salesPlanQty) so the parent aggregate equals
      // the sum of what the child rows actually display. Summing raw
      // row.salesPlanQty alone missed plans that live only in the Sales
      // Plan tab — i.e. annual=0 rows whose plan is keyed by tin/name.
      {
        const _mk = normalizeQuotaMineralLookupValue(row.mineral);
        const _cid = Number(row.companyId);
        const _yr = Number((row as any).year);
        const _yk = Number.isFinite(_yr) && _yr > 0 ? _yr : "";
        const _resolvedSp =
          (Number.isFinite(_cid) && _cid > 0
            ? salesPlanQtyByKey.get(
                `company:${_cid}|mineral:${_mk}|year:${_yk}`,
              )
            : undefined) ??
          salesPlanQtyByKey.get(
            `tin:${normalizeQuotaLookupValue(row.tin)}|mineral:${_mk}|year:${_yk}`,
          ) ??
          salesPlanQtyByKey.get(
            `name:${normalizeQuotaLookupValue(row.company)}|mineral:${_mk}|year:${_yk}`,
          ) ??
          (Number(row.salesPlanQty) || 0);
        g.salesPlanQty += _resolvedSp;
      }
      g.declaration += Number(row.declaration) || 0;
      g.transport +=
        Number(row.transport ?? row.transported ?? 0) || 0;
      g.used += Number(row.used) || 0;
      if ((row as any).isCarryover) {
        g.isCarryover = true;
        if (!g.sourceYear && (row as any).sourceYear) {
          g.sourceYear = Number((row as any).sourceYear) || null;
        }
      }
      // Worst-case approval — pending/rejected dominate.
      if (
        row.approval === "pending" ||
        row.approval === "rejected" ||
        row.approval === "suspended"
      ) {
        g.approval = row.approval;
      }
    }
    return Array.from(map.values());
  }, [filteredAnnualWithHierarchy, companyKeyOf, salesPlanQtyByKey]);

  // Group count + total pages — derived AFTER allAnnualGroups so the
  // pagination footer math has a stable reference. Counted at the GROUP
  // level so "10 records" means 10 visible (company+year) groups.
  const annualGroupCount = allAnnualGroups.length;
  // Page-slice at the GROUP level so "10 records" means 10 visible
  // (company+year) groups regardless of how many minerals each contains.
  const annualGroups = useMemo(() => {
    if (annualIsShowAll) return allAnnualGroups;
    const start = (annualPage - 1) * annualPageSize;
    return allAnnualGroups.slice(start, start + annualPageSize);
  }, [allAnnualGroups, annualIsShowAll, annualPage, annualPageSize]);

  // Flatten groups → render list. Groups with multiple minerals get a
  // parent row + (when expanded) mineral child rows; single-mineral
  // groups skip the parent (the mineral row carries everything).
  type AnnualRenderItem =
    | { kind: "parent"; group: AnnualParentRow; rowIndex: number }
    | { kind: "child"; row: any; group: AnnualParentRow }
    | { kind: "single"; row: any; group: AnnualParentRow; rowIndex: number };
  const annualRenderRows = useMemo<AnnualRenderItem[]>(() => {
    const items: AnnualRenderItem[] = [];
    let idx = 0;
    for (const g of annualGroups) {
      if (g.mineralRows.length <= 1) {
        items.push({
          kind: "single",
          row: g.mineralRows[0],
          group: g,
          rowIndex: idx++,
        });
        continue;
      }
      items.push({ kind: "parent", group: g, rowIndex: idx++ });
      if (expandedYearGroups.has(g.groupKey)) {
        for (const r of g.mineralRows) {
          items.push({ kind: "child", row: r, group: g });
        }
      }
    }
    return items;
  }, [annualGroups, expandedYearGroups]);

  // Keep ref in sync with the latest derived sets so expandAll uses
  // current data without making the callback recreate on every render.
  useEffect(() => {
    expandedAllAnnualRef.current = {
      allCompanies: Array.from(annualCompanyMeta.keys()),
      allGroups: allAnnualGroups
        .filter((g) => g.mineralRows.length > 1)
        .map((g) => g.groupKey),
    };
  }, [annualCompanyMeta, allAnnualGroups]);

  // Prune stale expand-state keys after the derived data refreshes —
  // companies/groups that no longer exist (deleted, filtered out, year
  // archived) would otherwise accumulate in localStorage forever on
  // long-lived deployments. Render-time filtering already ignores them,
  // so this is purely about storage hygiene.
  useEffect(() => {
    const validCompanies = new Set(
      Array.from(annualCompanyMeta.keys()).map(String),
    );
    const validGroups = new Set(allAnnualGroups.map((g) => String(g.groupKey)));
    setExpandedHistoryCompanies((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (validCompanies.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
    setExpandedYearGroups((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (validGroups.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [annualCompanyMeta, allAnnualGroups]);

  // Index numbering — only counts COMPANIES (not per row), so the
  // ລຳດັບ column reflects "this is company #N" rather than visible row
  // ordinal. Child / history sub-rows show — to keep the hierarchy
  // clear at a glance.
  const annualCompanyOrder = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const row of filteredAnnualWithHierarchy) {
      const ck = companyKeyOf(row);
      if (!map.has(ck)) {
        n += 1;
        map.set(ck, n);
      }
    }
    return map;
  }, [filteredAnnualWithHierarchy, companyKeyOf]);

  // Flat row list for the visible page — derived from page-sliced
  // groups so bulk-select operations (and the empty-state check below)
  // align with what the user actually sees.
  const pagedAnnual = useMemo(
    () => annualGroups.flatMap((g) => g.mineralRows),
    [annualGroups],
  );
  const annualVisibleIds = pagedAnnual.map((r) => r.id);
  const annualAllVisibleSelected =
    annualBulkSel.allSelectedAmong(annualVisibleIds);
  const annualSomeVisibleSelected =
    annualBulkSel.someSelectedAmong(annualVisibleIds);

  const filteredCarryover = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    let data = derivedCarryoverData;
    if (carryoverTypeFilter !== "all")
      data = data.filter((r) => r.type === carryoverTypeFilter);
    if (carryoverFineFilter !== "all")
      data = data.filter((r) => r.fineStatus === carryoverFineFilter);
    if (carryoverSearch.trim()) {
      const q = normalizeQuotaLookupValue(carryoverSearch);
      data = data.filter(
        (r) =>
          normalizeQuotaLookupValue(r.company).includes(q) ||
          normalizeQuotaLookupValue(r.mineral).includes(q),
      );
    }
    return data;
  }, [
    carryoverFineFilter,
    carryoverSearch,
    carryoverTypeFilter,
    derivedCarryoverData,
    shouldLoadQuotaLegacySubViews,
  ]);
  const carryoverTotalPages = Math.max(
    1,
    Math.ceil(filteredCarryover.length / PAGE_SIZE),
  );
  const carryoverPageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (carryoverTotalPages <= 7) {
      for (let i = 1; i <= carryoverTotalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (carryoverPage > 3) pages.push("...");
      for (
        let i = Math.max(2, carryoverPage - 1);
        i <= Math.min(carryoverTotalPages - 1, carryoverPage + 1);
        i++
      )
        pages.push(i);
      if (carryoverPage < carryoverTotalPages - 2) pages.push("...");
      pages.push(carryoverTotalPages);
    }
    return pages;
  }, [carryoverTotalPages, carryoverPage]);
  const pagedCarryover = filteredCarryover.slice(
    (carryoverPage - 1) * PAGE_SIZE,
    carryoverPage * PAGE_SIZE,
  );

  const filteredFin = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    let data = derivedFinancialData;
    if (finStatusFilter !== "all")
      data = data.filter((r) => r.status === finStatusFilter);
    if (finSearch.trim()) {
      const q = normalizeQuotaLookupValue(finSearch);
      data = data.filter(
        (r) =>
          normalizeQuotaLookupValue(r.company).includes(q) ||
          normalizeQuotaLookupValue(r.companyEn).includes(q) ||
          normalizeQuotaLookupValue(r.mineral).includes(q),
      );
    }
    return data;
  }, [
    derivedFinancialData,
    finSearch,
    finStatusFilter,
    shouldLoadQuotaLegacySubViews,
  ]);
  const finTotalPages = Math.max(1, Math.ceil(filteredFin.length / PAGE_SIZE));
  const finPageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (finTotalPages <= 7) {
      for (let i = 1; i <= finTotalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (finPage > 3) pages.push("...");
      for (
        let i = Math.max(2, finPage - 1);
        i <= Math.min(finTotalPages - 1, finPage + 1);
        i++
      )
        pages.push(i);
      if (finPage < finTotalPages - 2) pages.push("...");
      pages.push(finTotalPages);
    }
    return pages;
  }, [finTotalPages, finPage]);
  const pagedFin = filteredFin.slice(
    (finPage - 1) * PAGE_SIZE,
    finPage * PAGE_SIZE,
  );

  const filteredDed = useMemo(() => {
    if (!shouldLoadQuotaLegacySubViews) return EMPTY_QUOTA_ROWS;
    if (!dedSearch.trim()) return recentDeductionRows;
    const q = normalizeQuotaLookupValue(dedSearch);
    return recentDeductionRows.filter(
      (d) =>
        normalizeQuotaLookupValue(d.company).includes(q) ||
        normalizeQuotaLookupValue(d.mineral).includes(q) ||
        normalizeQuotaLookupValue(d.reference).includes(q) ||
        normalizeQuotaLookupValue(d.note).includes(q),
    );
  }, [dedSearch, recentDeductionRows, shouldLoadQuotaLegacySubViews]);
  const dedTotalPages = Math.max(1, Math.ceil(filteredDed.length / PAGE_SIZE));
  const dedPageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (dedTotalPages <= 7) {
      for (let i = 1; i <= dedTotalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (dedPage > 3) pages.push("...");
      for (
        let i = Math.max(2, dedPage - 1);
        i <= Math.min(dedTotalPages - 1, dedPage + 1);
        i++
      )
        pages.push(i);
      if (dedPage < dedTotalPages - 2) pages.push("...");
      pages.push(dedTotalPages);
    }
    return pages;
  }, [dedTotalPages, dedPage]);
  const pagedDed = filteredDed.slice(
    (dedPage - 1) * PAGE_SIZE,
    dedPage * PAGE_SIZE,
  );

  // Sales Plan tab shows only real DB rows. Carryover virtual rows are
  // displayed separately as an info chip (count + qty) — not counted in
  // the records counter, not paginated, not rendered as table rows. The
  // Annual Quota tab continues to use carryover via salesPlanCarryoverQtyByKey.
  const filteredSalesPlans = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_QUOTA_ROWS;
    // Use `salesPlans` (not `salesPlansWithCarryover`) so the table
    // row count matches the KPI cards. Carryover rows are virtual
    // additions derived from prior-year remainders; they're already
    // summarised via the carryoverSummary chip above the table.
    // Including them here was double-counting from the user's POV.
    let data = salesPlans;
    if (spYearFilter !== "all")
      data = data.filter((r) => String(r.year) === spYearFilter);
    if (spMineralFilter !== "all")
      data = data.filter((r) => r.mineral === spMineralFilter);
    if (spTypeFilter !== "all")
      data = data.filter(
        (r) =>
          (r.salesTypeEn || "").includes(spTypeFilter) ||
          (r.salesType || "").includes(spTypeFilter),
      );
    if (spSearch.trim()) {
      const q = normalizeQuotaLookupValue(spSearch);
      data = data.filter(
        (r) =>
          normalizeQuotaLookupValue(r.company).includes(q) ||
          normalizeQuotaLookupValue(r.mineral).includes(q) ||
          normalizeQuotaLookupValue(r.concessionArea || "").includes(q),
      );
    }
    // Newest-first: the user explicitly wants the just-created /
    // just-edited sales-plan row at row 1. We read updatedAt first
    // (set on every PUT), fall back to createdAt, then decisionDate
    // (legacy seed rows that predate created_at tracking). Same
    // recency-bias fallback chain the annualQuota tab uses.
    const rowTime = (r: any): number => {
      const raw =
        r?.updatedAt ??
        r?.updated_at ??
        r?.createdAt ??
        r?.created_at ??
        r?.decisionDate ??
        r?.decision_date;
      if (!raw) return 0;
      const t = new Date(raw).getTime();
      return Number.isFinite(t) ? t : 0;
    };
    return [...data].sort((a, b) => {
      const tb = rowTime(b);
      const ta = rowTime(a);
      if (tb !== ta) return tb - ta;
      // Tie-break on year DESC then id DESC so rows sharing a
      // timestamp still land in a stable, recency-friendly order.
      const ya = Number((a as any).year) || 0;
      const yb = Number((b as any).year) || 0;
      if (yb !== ya) return yb - ya;
      const ida = Number((a as any).id) || 0;
      const idb = Number((b as any).id) || 0;
      return idb - ida;
    });
  }, [
    salesPlans,
    showSalesPlanModule,
    spMineralFilter,
    spSearch,
    spTypeFilter,
    spYearFilter,
  ]);

  // Aggregate carryover summary for the info chip (Sales Plan tab).
  // Respects the active mineral filter so the chip's qty reflects what
  // the user is currently scoped to.
  const carryoverSummary = useMemo(() => {
    if (!showSalesPlanModule) return { count: 0, qty: 0 };
    let data = carryoverSalesPlans;
    if (spMineralFilter !== "all")
      data = data.filter((r: any) => r.mineral === spMineralFilter);
    const count = data.length;
    const qty = data.reduce(
      (acc: number, r: any) => acc + (Number(r.qty) || 0),
      0,
    );
    return { count, qty };
  }, [carryoverSalesPlans, showSalesPlanModule, spMineralFilter]);
  // ── Sales Plan table — company-grouped layout ────────────────────
  // Group the filtered rows by company. To merge variant spellings of
  // the same company (e.g. "ບສ X" vs "ບໍລິສັດ X ຈຳກັດ" / extra spaces /
  // "(province)" branch suffix) we use a stronger key than the default
  // lookup helper:
  //   1. If the plan carries a TIN → group by TIN (most authoritative)
  //   2. Else → strip prefix ("ບໍລິສັດ" / "ບສ"), suffix ("ຈຳກັດ" /
  //      "ຈໍາກັດ" / "ຈຳກັດຜູ້ດຽວ"), and any trailing parenthetical, then
  //      lowercase + collapse whitespace.
  // Two-pass: first pass builds a TIN ↔ name-key alias map so that a
  // TIN-less 2026 row whose stripped name matches a TIN'd 2025 row
  // joins the same group.
  const stripCompanyKey = (raw: string): string => {
    let s = normalizeQuotaLookupValue(raw);
    if (!s) return "";
    // expand ບສ / ບ.ສ / ບ/ສ shorthand
    s = s.replace(/^ບ\s*[\./]?\s*ສ[\s\.\/]+/, "ບໍລິສັດ ");
    s = s.replace(/^ບໍລິສັດ\s+/, "");
    s = s.replace(/\s*ຈ[ຳໍ]າ?ກັດ(ຜູ້ດຽວ)?\s*$/, "");
    s = s.replace(/\s*\([^)]*\)\s*$/, "");
    // Collapse common Lao spelling variants that show up across the
    // 2025/2026 data — these are the same vowel sound written with
    // different marks (e.g. ນິ້ງ vs ນີ້ງ, ຊິນ vs ຊີນ, ມຸງ vs ມູງ).
    // Done at key-time only, not on the displayed name.
    s = s
      .replace(/[ິີ]/g, "i") // ິ + ີ → i
      .replace(/[ຸູ]/g, "u") // ຸ + ູ → u
      .replace(/[ຶື]/g, "e") // ຶ + ື → e
      // Strip tone marks + secondary vowel marks entirely. They vary
      // by hand-input and don't change company identity:
      //   ່  ້  ໊  ໋  ໌  (tone)
      //   ັ  ົ  ໍ        (vowel anchors)
      .replace(/[່້໊໋໌ັົໍ]/g, "");
    return s.replace(/\s+/g, " ").trim();
  };
  const salesPlanCompanyGroups = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_SALES_PLAN_GROUPS;
    type SpRow = any;
    const map = new Map<string, {
      key: string;
      company: string;
      companyEn: string;
      tin: string;
      plans: SpRow[];
      totalQty: number;
      totalExport: number;
      totalDomestic: number;
      totalExecuted: number;
      totalRemaining: number;
      years: number[];
      minerals: string[];
      latestYear: number;
      priorYearQty: number; // qty from years older than latestYear
    }>();
    // Pass 1 — build alias map: stripped-name → tin (and tin → tin).
    // Lets a TIN-less row find its TIN'd sibling by name.
    const nameToTin = new Map<string, string>();
    for (const p of filteredSalesPlans) {
      const tin = String((p as any).tin || "").trim();
      if (!tin) continue;
      const nameKey = stripCompanyKey(p.company);
      if (nameKey && !nameToTin.has(nameKey)) {
        nameToTin.set(nameKey, tin);
      }
    }
    const resolveKey = (p: any): string => {
      const tin = String(p.tin || "").trim();
      if (tin) return `tin:${tin}`;
      const nameKey = stripCompanyKey(p.company);
      const aliasedTin = nameKey ? nameToTin.get(nameKey) : undefined;
      if (aliasedTin) return `tin:${aliasedTin}`;
      return `name:${nameKey || String(p.id)}`;
    };
    for (const p of filteredSalesPlans) {
      const key = resolveKey(p);
      const yr = Number(p.year) || 0;
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          company: p.company || "—",
          companyEn: p.companyEn || p.company || "—",
          tin: (p as any).tin || "",
          plans: [],
          totalQty: 0,
          totalExport: 0,
          totalDomestic: 0,
          totalExecuted: 0,
          totalRemaining: 0,
          years: [],
          minerals: [],
          latestYear: 0,
          priorYearQty: 0,
        };
        map.set(key, g);
      }
      g.plans.push(p);
      g.totalQty += Number(p.qty) || 0;
      g.totalExport += Number(p.qtaExport) || 0;
      g.totalDomestic += Number(p.qtaDomestic) || 0;
      g.totalExecuted += Number((p as any).raw?.executed) || 0;
      g.totalRemaining += Number((p as any).raw?.qtaRemaining) || 0;
      if (yr && !g.years.includes(yr)) g.years.push(yr);
      if (p.mineral && !g.minerals.includes(p.mineral)) g.minerals.push(p.mineral);
      if (!g.tin && (p as any).tin) g.tin = (p as any).tin;
    }
    // Sort each group's plans newest year first
    for (const g of map.values()) {
      g.plans.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
      g.years.sort((a, b) => b - a);
      g.latestYear = g.years[0] || 0;
      // Sum qty from plans whose year is older than latestYear — used
      // for the "ໂອນຈາກປີ YYYY: N" carryover annotation under the qty.
      g.priorYearQty = g.plans
        .filter((p) => Number(p.year) < g.latestYear)
        .reduce((s, p) => s + (Number(p.qty) || 0), 0);
      // Build year sub-groups: years[] → { year, plans[], totalQty }
      (g as any).yearGroups = g.years.map((yr) => {
        const plans = g.plans.filter((p) => Number(p.year) === yr);
        return {
          year: yr,
          yearKey: `${g.key}|${yr}`,
          plans,
          totalQty: plans.reduce((s, p) => s + (Number(p.qty) || 0), 0),
        };
      });
    }
    return Array.from(map.values()).sort((a, b) =>
      a.company.localeCompare(b.company, "lo"),
    );
  }, [filteredSalesPlans, showSalesPlanModule]);

  // Sales Plan tab page-size — paginates GROUPS now (1 page = N
  // companies, each of which may unfurl into multiple child rows).
  const spIsShowAll = spPageSize === 0;
  const spTotalPages = spIsShowAll
    ? 1
    : Math.max(1, Math.ceil(salesPlanCompanyGroups.length / spPageSize));
  const pagedCompanyGroups = spIsShowAll
    ? salesPlanCompanyGroups
    : salesPlanCompanyGroups.slice(
      (spPage - 1) * spPageSize,
      spPage * spPageSize,
    );
  // Flat per-plan slice (kept for bulk select + existing handlers that
  // expect individual plan rows).
  const pagedSalesPlans = pagedCompanyGroups.flatMap((g) => g.plans);
  const spVisibleIds = pagedSalesPlans.map((r: any) => String(r.id));
  // Lookup helpers for the 3-level tree render:
  //   spGroupByPlanId      → from a plan, find its company group
  //   spPrimaryPlanIdSet   → first plan of each company (company row)
  //   spYearPrimaryPlanIds → first plan of each (company, year) pair
  //                          (year header row)
  //   spYearKeyByPlanId    → from a plan, the year key it belongs to
  const {
    spGroupByPlanId,
    spPrimaryPlanIdSet,
    spYearPrimaryPlanIds,
    spYearKeyByPlanId,
  } = useMemo(() => {
    const groupMap = new Map<string, typeof pagedCompanyGroups[number]>();
    const companyPrimary = new Set<string>();
    const yearPrimary = new Set<string>();
    const yearKeyMap = new Map<string, string>();
    for (const g of pagedCompanyGroups) {
      for (const p of g.plans) {
        groupMap.set(String(p.id), g);
        yearKeyMap.set(String(p.id), `${g.key}|${p.year}`);
      }
      if (g.plans.length > 0) companyPrimary.add(String(g.plans[0].id));
      const yg = (g as any).yearGroups as Array<{
        year: number;
        yearKey: string;
        plans: any[];
      }>;
      for (const yGroup of yg || []) {
        if (yGroup.plans.length > 0) {
          yearPrimary.add(String(yGroup.plans[0].id));
        }
      }
    }
    return {
      spGroupByPlanId: groupMap,
      spPrimaryPlanIdSet: companyPrimary,
      spYearPrimaryPlanIds: yearPrimary,
      spYearKeyByPlanId: yearKeyMap,
    };
  }, [pagedCompanyGroups]);
  const spAllVisibleSelected = spBulkSel.allSelectedAmong(spVisibleIds);
  const spSomeVisibleSelected = spBulkSel.someSelectedAmong(spVisibleIds);

  // ── Hierarchical "plans" model: 1 plan = 1 (company + year) ─────────
  // Flattens the company groups' yearGroups so each parent row is a single
  // plan, carrying per-type totals (Domestic/Export) + the member lines used
  // by the expandable Domestic/Export sub-tables.
  const salesPlanPlans = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_QUOTA_ROWS;
    const out: Array<{
      key: string;
      company: string;
      companyEn: string;
      tin: string;
      year: number;
      plans: any[];
      totalDomestic: number;
      totalExport: number;
      totalQty: number;
      domesticLines: any[];
      exportLines: any[];
      mineralCount: number;
      recordIds: string[];
      status: string;
    }> = [];
    for (const g of salesPlanCompanyGroups) {
      const yearGroups = ((g as any).yearGroups || []) as Array<{
        year: number;
        yearKey: string;
        plans: any[];
      }>;
      for (const yg of yearGroups) {
        const plans = yg.plans || [];
        const totalDomestic = plans.reduce(
          (s, p) => s + (Number(p.qtaDomestic) || 0),
          0,
        );
        const totalExport = plans.reduce(
          (s, p) => s + (Number(p.qtaExport) || 0),
          0,
        );
        const totalQty = plans.reduce((s, p) => s + (Number(p.qty) || 0), 0);
        // Group status policy: a year-group is "rejected" if ANY child
        // plan is rejected (so the user immediately sees the worst-case
        // issue); else "pending" if ANY child is pending; else "approved"
        // only when every child is approved. Matches how annual quota
        // groups roll up at line 4314.
        const planStatuses = plans.map((p) =>
          String((p as any).status || "pending").toLowerCase(),
        );
        const groupStatus = planStatuses.includes("rejected")
          ? "rejected"
          : planStatuses.includes("pending")
            ? "pending"
            : "approved";
        // Pick the latest update timestamp across the year-group's
        // plans. updatedAt is set on every PUT; fall back to
        // createdAt → decisionDate so legacy rows still surface
        // something. Used by both the sort and the lastUpdated
        // column cell so the newest plan lands at row 1.
        const rowMaxTs = plans.reduce((acc: number, p: any) => {
          const raw =
            p?.updatedAt ??
            p?.updated_at ??
            p?.createdAt ??
            p?.created_at ??
            p?.decisionDate ??
            p?.decision_date;
          if (!raw) return acc;
          const t = new Date(raw).getTime();
          return Number.isFinite(t) && t > acc ? t : acc;
        }, 0);
        out.push({
          key: yg.yearKey,
          company: g.company,
          companyEn: (g as any).companyEn || g.company,
          tin: g.tin || "",
          year: yg.year,
          plans,
          totalDomestic,
          totalExport,
          totalQty,
          domesticLines: plans.filter(
            (p) => (Number(p.qtaDomestic) || 0) > 0,
          ),
          exportLines: plans.filter((p) => (Number(p.qtaExport) || 0) > 0),
          mineralCount: new Set(plans.map((p) => p.mineral)).size,
          recordIds: plans.map((p) => String(p.id)),
          status: groupStatus,
          lastUpdatedAt: rowMaxTs,
        } as any);
      }
    }
    // Sort newest first per the user's request so a just-created
    // sales plan appears at the top. Tie-break on company name +
    // year DESC the way the previous sort did.
    return out.sort((a: any, b: any) => {
      const tb = Number(b.lastUpdatedAt) || 0;
      const ta = Number(a.lastUpdatedAt) || 0;
      if (tb !== ta) return tb - ta;
      return a.company.localeCompare(b.company, "lo") || b.year - a.year;
    });
  }, [salesPlanCompanyGroups, showSalesPlanModule]);

  // KPI roll-up for the Sales Plan header cards. Counted off the SAME
  // grouped/filtered source the table + paginator use, so the headline
  // numbers always agree with "ຈາກ N ແຜນ" below. `recordCount` is the
  // underlying mineral-line tally (a plan can hold several minerals);
  // surfaced as a sub-line so both the plan unit and the record unit
  // are visible without contradicting each other.
  const salesPlanKpis = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_SALES_PLAN_KPIS;
    let recordCount = 0;
    let domestic = 0;
    let exportQty = 0;
    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    for (const p of salesPlanPlans) {
      recordCount += p.recordIds.length;
      domestic += Number(p.totalDomestic) || 0;
      exportQty += Number(p.totalExport) || 0;
      const status = String((p as any).status || "pending").toLowerCase();
      if (status === "approved") approvedCount += 1;
      else if (status === "rejected") rejectedCount += 1;
      else pendingCount += 1;
    }
    return {
      planCount: salesPlanPlans.length,
      companyCount: salesPlanCompanyGroups.length,
      recordCount,
      domestic,
      exportQty,
      pendingCount,
      approvedCount,
      rejectedCount,
    };
  }, [salesPlanPlans, salesPlanCompanyGroups, showSalesPlanModule]);

  // ── Sales-plan execution tracking (declaration + movement) ──────────
  // Per company+year, summed across minerals, year-aware via
  // quotaDisplayRows (the same source the Annual Quota tab reads). Keyed
  // companyId → tin → name so a plan row resolves regardless of which
  // identifier it carries. Each key holds the FULL company+year sum, so
  // one lookup (single key) never double-counts.
  const salesPlanExecByKey = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_SALES_PLAN_EXEC;
    const map = new Map<string, { declared: number; moved: number }>();
    const add = (k: string, decl: number, mv: number) => {
      const cur = map.get(k) ?? { declared: 0, moved: 0 };
      cur.declared += decl;
      cur.moved += mv;
      map.set(k, cur);
    };
    for (const r of quotaDisplayRows) {
      const yr = Number((r as any).year);
      const yk = Number.isFinite(yr) && yr > 0 ? yr : "";
      const decl = Number((r as any).declaration) || 0;
      const mv = Number((r as any).transport ?? (r as any).transported ?? 0) || 0;
      if (decl === 0 && mv === 0) continue;
      const cid = Number((r as any).companyId);
      if (Number.isFinite(cid) && cid > 0) add(`company:${cid}|year:${yk}`, decl, mv);
      const ck = normalizeQuotaLookupValue((r as any).company);
      if (ck) add(`name:${ck}|year:${yk}`, decl, mv);
      const tk = normalizeQuotaLookupValue((r as any).tin);
      if (tk) add(`tin:${tk}|year:${yk}`, decl, mv);
    }
    return map;
  }, [quotaDisplayRows, showSalesPlanModule]);

  // ── Sales-plan logistics (origin / destination) per company ─────────
  // Movement manifests are keyed by company+mineral with NO year, so the
  // plan row aggregates ALL of a company's manifests (across years +
  // minerals) — per the agreed approach. Origin counts every issued
  // manifest; destination counts only officer-confirmed ("completed")
  // arrivals. `*Places` maps back the per-location breakdown for the
  // hover tooltip.
  const salesPlanLogiByCompany = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_SALES_PLAN_LOGISTICS;
    type Logi = {
      originTrucks: number;
      originQty: number;
      destTrucks: number;
      destQty: number;
      originPlaces: Map<string, number>;
      destPlaces: Map<string, number>;
    };
    const map = new Map<string, Logi>();
    const manifests = transportManifests;
    for (const m of manifests) {
      const ck = normalizeQuotaLookupValue(m.company);
      if (!ck) continue;
      const cur: Logi =
        map.get(ck) ?? {
          originTrucks: 0,
          originQty: 0,
          destTrucks: 0,
          destQty: 0,
          originPlaces: new Map(),
          destPlaces: new Map(),
        };
      const w = Number(m.declaredWeight) || 0;
      cur.originTrucks += 1;
      cur.originQty += w;
      const origin = String(m.originMine || "").trim();
      if (origin)
        cur.originPlaces.set(origin, (cur.originPlaces.get(origin) ?? 0) + 1);
      if (m.status === "completed") {
        cur.destTrucks += 1;
        cur.destQty += w;
        const dest = String(m.checkpointId || "").trim();
        if (dest)
          cur.destPlaces.set(dest, (cur.destPlaces.get(dest) ?? 0) + 1);
      }
      map.set(ck, cur);
    }
    return map;
  }, [showSalesPlanModule, transportManifests]);

  // Optional sort on the per-type total columns (clickable headers).
  const sortedSalesPlanPlans = useMemo(() => {
    if (!showSalesPlanModule) return EMPTY_QUOTA_ROWS;
    if (!spSort) return salesPlanPlans;
    const val = (p: any) =>
      spSort.key === "domestic" ? p.totalDomestic : p.totalExport;
    const arr = [...salesPlanPlans].sort((a, b) => val(a) - val(b));
    if (spSort.dir === "desc") arr.reverse();
    return arr;
  }, [salesPlanPlans, showSalesPlanModule, spSort]);
  const spPlanTotalPages = spIsShowAll
    ? 1
    : Math.max(1, Math.ceil(salesPlanPlans.length / spPageSize));
  const pagedSalesPlanPlans = spIsShowAll
    ? sortedSalesPlanPlans
    : sortedSalesPlanPlans.slice(
      (spPage - 1) * spPageSize,
      spPage * spPageSize,
    );
  const spPlanVisibleIds = pagedSalesPlanPlans.flatMap((p) => p.recordIds);
  const spPlanAllVisibleSelected =
    spPlanVisibleIds.length > 0 &&
    spBulkSel.allSelectedAmong(spPlanVisibleIds);
  const spPlanSomeVisibleSelected =
    spBulkSel.someSelectedAmong(spPlanVisibleIds);
  const spMinerals = useMemo(
    () => [
      "all",
      ...Array.from(
        new Set(salesPlans.map((r) => r.mineral).filter(Boolean)),
      ).sort(),
    ],
    [salesPlans],
  );

  const anomalousQuotas = quotaDisplayRows.filter(
    (q) =>
      q.used > q.annual ||
      q.approval === "pending" ||
      q.approval === "rejected" ||
      q.approval === "suspended",
  );

  const totalFines = derivedCarryoverData.reduce((s, c) => s + c.fineAmount, 0);
  const unpaidFines = derivedCarryoverData
    .filter((c) => c.fineStatus !== "paid")
    .reduce((s, c) => s + c.fineAmount, 0);
  const paidFines = derivedCarryoverData
    .filter((c) => c.fineStatus === "paid")
    .reduce((s, c) => s + c.fineAmount, 0);

  const selectedStockpileQty =
    stockpileOptions.find((s) => s.name === fStockpile)?.qty ?? 0;
  const msdQtyNum = parseFloat(fQty) || 0;
  const msdPriceNum = parseFloat(fPrice) || 0;
  const msdRoyaltyCalc = msdQtyNum * msdPriceNum * 0.05;
  const msdStockpileError = fStockpile && msdQtyNum > selectedStockpileQty;
  const MSD_STEPS = [
    language === "lo" ? "ໂຄງການ & ໂຄຕ້າ" : "Concession & Quota",
    language === "lo" ? "ປະລິມານ & ສາງ" : "Quantity & Stockpile",
    language === "lo" ? "ຜູ້ຊື້ & ລາຄາ" : "Buyer & Price",
    language === "lo" ? "ກວດທານ & ຍືນ" : "Review & Submit",
  ];

  function resetDeclForm() {
    setMsdStep(1);
    setFConcession("");
    setFQuota("");
    setFQty("");
    setFStockpile("");
    setFBuyer("");
    setFPrice("");
  }
  async function createSalesDeclarationRecord(status: DeclStatus_MSD) {
    if (declSaving) return;
    if (!selectedApprovedSalesPlan) {
      toast({
        variant: "destructive",
        description:
          language === "lo"
            ? "ກະລຸນາເລືອກແຜນການຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວ"
            : "Please choose an approved sales plan first.",
      });
      return;
    }
    if (!msdQtyNum || msdQtyNum <= 0 || !msdPriceNum || msdPriceNum <= 0) {
      toast({
        variant: "destructive",
        description:
          language === "lo"
            ? "ກະລຸນາລະບຸປະລິມານ ແລະ ລາຄາໃຫ້ຖືກຕ້ອງ"
            : "Please enter valid quantity and price.",
      });
      return;
    }
    if (msdStockpileError) {
      toast({
        variant: "destructive",
        description:
          language === "lo"
            ? "ປະລິມານຂາຍເກີນຈຳນວນໃນ stockpile"
            : "Sales quantity exceeds the selected stockpile balance.",
      });
      return;
    }

    try {
      setDeclSaving(true);
      const response = await fetch("/api/production/sales-declarations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salesPlanId: selectedApprovedSalesPlan.raw?.id,
          quotaSaleId: selectedApprovedSalesPlan.raw?.id,
          requireApprovedSalesPlan: true,
          companyId: selectedApprovedSalesPlan.raw?.companyId ?? null,
          companyName: selectedApprovedSalesPlan.company,
          mineralType: selectedApprovedSalesPlan.mineral,
          volume: msdQtyNum,
          buyerType:
            selectedApprovedSalesPlan.salesTypeEn ||
            selectedApprovedSalesPlan.salesType,
          buyerName: fBuyer || selectedApprovedSalesPlan.buyer,
          price: msdPriceNum,
          totalValue: msdQtyNum * msdPriceNum,
          shipmentId:
            selectedApprovedSalesPlan.decisionNo ||
            `MSD-${Date.now().toString().slice(-6)}`,
          saleDate: new Date().toISOString().slice(0, 10),
          status,
        }),
      });

      if (!response.ok) {
        const message =
          (await response.json().catch(() => null))?.error ||
          "Failed to save declaration";
        throw new Error(message);
      }

      await queryClient.invalidateQueries({
        queryKey: ["/api/production/sales-declarations"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quota-summary"],
      });
      setCreateDeclOpen(false);
      resetDeclForm();
    } finally {
      setDeclSaving(false);
    }
  }

  async function handleSaveDeclDraft() {
    try {
      await createSalesDeclarationRecord("draft");
      toast({
        variant: "success",
        description:
          language === "lo"
            ? "ບັນທຶກຮ່າງແລ້ວ"
            : "Draft declaration saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        description:
          error instanceof Error ? error.message : "Failed to save declaration draft",
      });
    }
  }
  async function handleDeclSubmit() {
    try {
      await createSalesDeclarationRecord("pending_tax");
      toast({
        description:
          language === "lo"
            ? "ສົ່ງແຈ້ງການຈຳໜ່າຍແລ້ວ"
            : "Sales declaration submitted.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        description:
          error instanceof Error ? error.message : "Failed to submit declaration",
      });
    }
  }

  async function refreshQuotaSales() {
    await queryClient.invalidateQueries({ queryKey: ["/api/quota-sales"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
  }

  async function handleDeleteSalesPlan(plan: any) {
    if (!plan?.raw?.id) return;
    const response = await fetch(`/api/quota-sales/${plan.raw.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!response.ok) {
      const message =
        (await response.json().catch(() => null))?.error ||
        "Failed to delete sales plan";
      throw new Error(message);
    }
    await refreshQuotaSales();
  }

  async function handleCreateSalesPlan() {
    if (!spForm.company || !spForm.buyer || !spForm.qty) {
      toast({
        variant: "destructive",
        description:
          language === "lo"
            ? "ກະລຸນາກອກບໍລິສັດ, ຜູ້ຊື້ ແລະ ປະລິມານໃຫ້ຄົບ"
            : "Please fill company, buyer, and quantity.",
      });
      return;
    }

    // Creating a sales plan no longer requires a matching approved annual
    // quota. If one exists we borrow its companyId / tin / unit; otherwise we
    // fall back to sensible defaults so the plan can still be created.
    const approvedQuota = quotaDisplayRows.find(
      (quota) =>
        quota.company === spForm.company &&
        quota.mineral === spForm.mineral &&
        quota.approval === "approved",
    );

    const qtyNum = Number(spForm.qty);
    const isExport = spForm.salesType === "ສົ່ງອອກ";
    const salesType =
      spForm.salesType === "ສົ່ງອອກ"
        ? "export"
        : spForm.salesType === "ຂາຍພາຍໃນ"
          ? "domestic"
          : "mixed";
    const periodYear =
      Number(String(spForm.period).match(/\d{4}/)?.[0]) ||
      new Date().getFullYear();
    // Edit mode — PUT to the existing row. Else POST a new one.
    const isEditing = Boolean(spEditTarget?.raw?.id);
    const targetUrl = isEditing
      ? `/api/quota-sales/${spEditTarget.raw.id}`
      : "/api/quota-sales";
    const targetMethod = isEditing ? "PUT" : "POST";
    // Preserve any existing meta the row already had (status, dgmNote
    // history, etc.) so editing doesn't reset workflow state.
    const existingMeta = isEditing
      ? parseQuotaSaleMeta(spEditTarget.raw.remark) ?? null
      : null;
    const response = await fetch(targetUrl, {
      method: targetMethod,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        year: periodYear,
        companyId: approvedQuota?.companyId ?? null,
        tin:
          approvedQuota?.tin ||
          `PLAN:${normalizeQuotaLookupValue(spForm.company)}:${normalizeQuotaLookupValue(spForm.mineral)}`,
        companyName: spForm.company,
        concessionArea: approvedQuota?.concession || "",
        mineralType: spForm.mineral,
        decisionNo: isEditing
          ? spEditTarget.raw.decisionNo ||
          `SP-${Date.now().toString().slice(-8)}`
          : `SP-${Date.now().toString().slice(-8)}`,
        decisionDate: isEditing
          ? spEditTarget.raw.decisionDate ||
          new Date().toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        unit: approvedQuota?.unit || "ໂຕນ",
        qtyExport: isExport ? qtyNum : 0,
        qtyDomestic: isExport ? 0 : qtyNum,
        qtyTotal: qtyNum,
        remark: buildQuotaSaleMeta({
          source: "sales_plan",
          buyer: spForm.buyer,
          salesType,
          status: existingMeta?.status ?? "pending",
          period: spForm.period,
          dgmNote: spForm.note,
          submittedAt:
            existingMeta?.submittedAt ||
            new Date().toISOString().slice(0, 10),
        }),
      }),
    });
    if (!response.ok) {
      const message =
        (await response.json().catch(() => null))?.error ||
        (isEditing
          ? "Failed to update sales plan"
          : "Failed to create sales plan");
      throw new Error(message);
    }

    await refreshQuotaSales();
    setSpForm({
      company: "",
      mineral: "ທອງຄຳ",
      buyer: "",
      salesType: "ສົ່ງອອກ",
      period: "2025-2026 Q1",
      qty: "",
      note: "",
    });
    setSpEditTarget(null);
    setCreateSpOpen(false);
  }

  async function handleReviewSalesPlan(
    plan: any,
    nextStatus: SalesPlanStatus,
    note: string,
  ) {
    if (!plan?.raw?.id) return;
    const currentMeta = parseQuotaSaleMeta(plan.raw.remark) || {
      source: "sales_plan",
      buyer: plan.buyer,
      salesType:
        plan.salesTypeEn === "Export"
          ? "export"
          : plan.salesTypeEn === "Domestic"
            ? "domestic"
            : "mixed",
      period: plan.period,
      submittedAt: plan.submittedAt,
      status: "pending" as SalesPlanStatus,
    };

    const response = await fetch(`/api/quota-sales/${plan.raw.id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        certNo: nextStatus === "approved" ? `DGM-${plan.raw.id}` : "",
        certDate:
          nextStatus === "approved" ? new Date().toISOString().slice(0, 10) : "",
        remark: buildQuotaSaleMeta({
          ...currentMeta,
          status: nextStatus,
          dgmNote: note,
        }),
      }),
    });
    if (!response.ok) {
      const message =
        (await response.json().catch(() => null))?.error ||
        "Failed to review sales plan";
      throw new Error(message);
    }
    await refreshQuotaSales();
    setDgmReviewId(null);
    setDgmNoteInput("");
  }

  const filteredDecls = useMemo(() => {
    let d = declsMsd;
    if (declStatusFilter !== "all")
      d = d.filter((r) => r.status === declStatusFilter);
    if (declSearch.trim()) {
      const q = normalizeQuotaLookupValue(declSearch);
      d = d.filter(
        (r) =>
          normalizeQuotaLookupValue(r.company).includes(q) ||
          normalizeQuotaLookupValue(r.id).includes(q) ||
          normalizeQuotaLookupValue(r.mineral).includes(q),
      );
    }
    return d;
  }, [declsMsd, declSearch, declStatusFilter]);
  // Declaration tab page-size — mirrors Annual contract.
  const declIsShowAll = declPageSize === 0;
  const declTotalPages = declIsShowAll
    ? 1
    : Math.max(1, Math.ceil(filteredDecls.length / declPageSize));
  // Clamp the page when the list shrinks (e.g. after bulk-deleting the last
  // page) so the slice doesn't return an empty array and render a blank table.
  useEffect(() => {
    if (declPage > declTotalPages) setDeclPage(declTotalPages);
  }, [declPage, declTotalPages]);
  const pagedDecls = declIsShowAll
    ? filteredDecls
    : filteredDecls.slice(
      (declPage - 1) * declPageSize,
      declPage * declPageSize,
    );
  const declVisibleIds = pagedDecls.map((r: any) => String(r.id));
  const declAllVisibleSelected =
    declBulkSel.allSelectedAmong(declVisibleIds);
  const declSomeVisibleSelected =
    declBulkSel.someSelectedAmong(declVisibleIds);

  // ── Full-page create shell (shared by the three create routes) ──────
  // Mirrors the /resource-calculation/create + /company-management/create
  // pattern: sticky top bar with breadcrumb + back + title (left) and
  // Cancel + Submit buttons (right); body sits in a centered card with
  // 24px horizontal gutters.
  const renderCreateShell = (opts: {
    title: { lo: string; en: string };
    crumb: { lo: string; en: string };
    onSubmit: () => void;
    submitLabel: { lo: string; en: string };
    extraAction?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={() => setLoc("/quota-management")}
          >
            {language === "lo" ? "ໜ້າຫຼັກ" : "Home"}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={() => setLoc("/quota-management")}
          >
            {language === "lo" ? "ຄຸ້ມຄອງໂຄຕ້າ" : "Quota Management"}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {language === "lo" ? opts.crumb.lo : opts.crumb.en}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={() => setLoc("/quota-management")}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] flex items-center justify-center transition-colors"
            data-testid="btn-create-back"
            aria-label="Back"
          >
            <ChevronLeftIcon className="size-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
          </button>
          <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] text-base sm:text-[24px] leading-[1.334]">
            {language === "lo" ? opts.title.lo : opts.title.en}
          </h1>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => setLoc("/quota-management")}
              className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#cbd5e1] flex items-center justify-center transition-colors"
              data-testid="btn-create-cancel"
            >
              <XIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </span>
            </button>
            {opts.extraAction}
            <button
              type="button"
              onClick={opts.onSubmit}
              className="h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="btn-create-submit"
            >
              <CheckCircleIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {language === "lo" ? opts.submitLabel.lo : opts.submitLabel.en}
              </span>
            </button>
          </div>
        </div>
      </div>
      <div className="px-3 sm:px-6 py-6 max-w-[960px] mx-auto w-full">
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6 space-y-5">
          {opts.children}
        </div>
      </div>
    </div>
  );

  // ── Branch 1: Create Annual Quota Plan ───────────────────────────────
  // Note: assigned to a variable instead of early-returning. The page
  // has a useLayoutEffect that imperatively appendChild's a header
  // element into a tab toolbar slot — an early return would unmount the
  // tree before the moved element could be restored, triggering a
  // React removeChild error. Keeping the main tree mounted (hidden via
  // display: none) sidesteps the problem.
  let annualCreateNode: React.ReactNode = null;
  if (isCreateAnnualRoute) {
    annualCreateNode = <CreateAnnualQuotaForm />;
  }

  // ── Branch 2: Create Sales Plan ──────────────────────────────────────
  let salesPlanCreateNode: React.ReactNode = null;
  if (isCreateSalesPlanRoute) {
    salesPlanCreateNode = <CreateSalesPlanForm />;
  }

  // ── Branch 3: Create Sales Declaration ───────────────────────────────
  let declarationCreateNode: React.ReactNode = null;
  if (isCreateDeclarationRoute) {
    const inputCls =
      "w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]";
    const labelCls = "text-xs font-semibold text-[#64748b] mb-1 block";
    const handleSubmit = async () => {
      try {
        await handleDeclSubmit();
        setLoc("/quota-management");
      } catch (err) {
        // handleDeclSubmit already surfaces toasts on validation
        // failures; swallow here so an in-flight error doesn't bubble.
      }
    };
    declarationCreateNode = renderCreateShell({
      title: {
        lo: "ສ້າງແຈ້ງການຈຳໜ່າຍແຮ່ທາດ",
        en: "Create Sales Declaration",
      },
      crumb: {
        lo: "ສ້າງແຈ້ງຈຳໜ່າຍ",
        en: "New Declaration",
      },
      onSubmit: handleSubmit,
      submitLabel: {
        lo: "ສົ່ງແຈ້ງການ",
        en: "Submit Declaration",
      },
      extraAction: (
        <button
          type="button"
          onClick={() => void handleSaveDeclDraft()}
          className="h-9 px-4 gap-2 rounded-xl border border-[#4f46e5] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-sm font-semibold text-[#4f46e5] flex items-center justify-center transition-colors"
          data-testid="btn-create-decl-draft"
        >
          <span className="hidden sm:inline">
            {language === "lo" ? "ບັນທຶກຮ່າງ" : "Save Draft"}
          </span>
        </button>
      ),
      children: (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>
              {language === "lo"
                ? "ແຜນການຈຳໜ່າຍທີ່ອະນຸມັດ *"
                : "Approved Sales Plan *"}
            </label>
            <select
              value={fQuota}
              onChange={(e) => setFQuota(e.target.value)}
              className={inputCls}
            >
              <option value="">
                {language === "lo" ? "ເລືອກແຜນ..." : "Select plan..."}
              </option>
              {approvedSalesPlanOptions.map((plan) => (
                <option key={plan.id} value={String(plan.id)}>
                  {plan.company} · {plan.mineral} · {plan.period}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>
              {language === "lo" ? "ສຳປະທານ" : "Concession"}
            </label>
            <input
              value={fConcession}
              onChange={(e) => setFConcession(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>
              {language === "lo" ? "Stockpile" : "Stockpile"}
            </label>
            <select
              value={fStockpile}
              onChange={(e) => setFStockpile(e.target.value)}
              className={inputCls}
            >
              <option value="">
                {language === "lo"
                  ? "ເລືອກ stockpile..."
                  : "Select stockpile..."}
              </option>
              {stockpileOptions.map((stockpile) => (
                <option key={stockpile.name} value={stockpile.name}>
                  {stockpile.name}
                </option>
              ))}
            </select>
            {fStockpile && (
              <p className="mt-1 text-[11px] text-[#94a3b8]">
                {language === "lo" ? "ຍອດຄົງເຫຼືອ" : "Available"}:{" "}
                {selectedStockpileQty.toLocaleString()}{" "}
                {language === "lo" ? "ໂຕນ" : "tons"}
              </p>
            )}
          </div>
          <div>
            <label className={labelCls}>
              {language === "lo" ? "ປະລິມານ (T) *" : "Quantity (T) *"}
            </label>
            <NumberInput
              value={fQty}
              onChange={(v) => setFQty(v)}
              className={inputCls}
            />
            {msdStockpileError && (
              <p className="mt-1 text-[11px] text-red-500">
                {language === "lo"
                  ? "ປະລິມານເກີນຈຳນວນຄົງເຫຼືອໃນ stockpile"
                  : "Quantity exceeds stockpile balance."}
              </p>
            )}
          </div>
          <div>
            <label className={labelCls}>
              {language === "lo" ? "ລາຄາຕໍ່ໂຕນ *" : "Price per Ton *"}
            </label>
            <NumberInput
              value={fPrice}
              onChange={(v) => setFPrice(v)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>
              {language === "lo" ? "ຜູ້ຊື້" : "Buyer"}
            </label>
            <input
              value={fBuyer}
              onChange={(e) => setFBuyer(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#16192a] p-3">
              <p className="text-[11px] text-[#94a3b8]">
                {language === "lo" ? "ແຜນທີ່ເລືອກ" : "Selected Plan"}
              </p>
              <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                {selectedApprovedSalesPlan
                  ? `${selectedApprovedSalesPlan.company} · ${selectedApprovedSalesPlan.mineral}`
                  : "—"}
              </p>
            </div>
            <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#16192a] p-3">
              <p className="text-[11px] text-[#94a3b8]">
                {language === "lo" ? "ມູນຄ່າ" : "Total Value"}
              </p>
              <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                {Number(msdQtyNum * msdPriceNum).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#16192a] p-3">
              <p className="text-[11px] text-[#94a3b8]">
                {language === "lo" ? "Royalty 5%" : "Royalty 5%"}
              </p>
              <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                {msdRoyaltyCalc.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      ),
    });
  }

  return (
    <>
      {/* Main page — always mounted. Hidden when on a create route so
          the imperative DOM move in the useLayoutEffect above (which
          appendChild's the page-header buttons into the active tab's
          toolbar slot) can keep tracking its target element. Unmounting
          this tree while the source element is appendChild'd elsewhere
          triggers a React removeChild reconciliation error. */}
      <div
        className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
        data-testid="quota-management-page"
        style={isAnyCreateRoute ? { display: "none" } : undefined}
      >
        <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
          {/* Breadcrumb — MTS standard. Previously this page used a
              custom text-[14px] dark-on-dark variant with font-semibold
              active crumb; aligned to text-sm text-[#64748b] +
              violet/font-medium active. */}
          <nav
            className="flex items-center gap-1.5 text-sm text-[#64748b]"
            data-testid="breadcrumb-quota-mgmt"
          >
            <span>{t(lb.bcHome, language)}</span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="text-[#4f46e5] font-medium">
              {t(lb.bcQuota, language)}
            </span>
          </nav>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1
                className="text-2xl font-bold text-[#1e293b] dark:text-white "
                data-testid="text-page-title"
              >
                {t(lb.pageTitle, language)}
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5 ">
                {t(lb.pageDesc, language)}
              </p>
            </div>
            {/* The action buttons (AI Checker / Workflow / Track & Assign)
              are rendered here in the page header for layout, but a
              useEffect below physically moves them via DOM into the
              `quota-actions-target` slot inside each tab's toolbar
              (next to the Create button) on mount + when moduleTab
              changes. This avoids duplicating ~625 lines of dropdown
              JSX across 3 tab branches. */}
            <div
              ref={quotaActionsSourceRef}
              id="quota-actions-source"
              className="flex items-center gap-2 flex-wrap"
            >
              {/* ── 1. AI ກວດສອບ ── */}
              <div className="relative">
                <button
                  data-testid="btn-ai-checker"
                  onClick={() => {
                    setAiOpen((v) => !v);
                    setWorkflowOpen(false);
                    setTrackOpen(false);
                    setIssueOpen(false);
                  }}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
                >
                  <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                  <span>{language === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                  <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 ">
                    {anomalousQuotas.length}
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {aiOpen && (
                  <div className="absolute left-0 top-full mt-2 w-[480px] max-w-[90vw] z-30 shadow-2xl bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden">
                    {/* Header */}
                    <div className="px-4 py-3 flex items-center justify-between border-b border-[#c7d2fe] dark:border-[#312e5f]/40 dark:border-[#3730a3]/40">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                          <BotIcon className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ">
                          {language === "lo"
                            ? "AI ວິເຄາະໂຄຕ້າ"
                            : "AI Quota Analysis"}
                        </span>
                        <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                          {language === "lo" ? "ອັດຕະໂນມັດ" : "Auto"}
                        </span>
                        {anomalousQuotas.length > 0 && (
                          <span className="px-2 py-0.5 bg-[#dc2626]/10 rounded-full text-[10px] font-bold text-[#dc2626] ">
                            {anomalousQuotas.length}{" "}
                            {language === "lo" ? "ລາຍການ" : "alerts"}
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Stats */}
                    <div className="px-4 pt-3 pb-2 grid grid-cols-3 gap-2">
                      <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2a2d3e]/50">
                        <p className="text-[10px] text-[#94a3b8] uppercase ">
                          {language === "lo" ? "ໂຄຕ້າທັງໝົດ" : "Total Quotas"}
                        </p>
                        <p className="text-sm font-bold text-[#4f46e5]  mt-1">
                          {formatNumber(quotaDisplayRows.length)}
                        </p>
                      </div>
                      <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2a2d3e]/50">
                        <p className="text-[10px] text-[#94a3b8] uppercase ">
                          {language === "lo" ? "ບັນຫາ" : "Issues"}
                        </p>
                        <p className="text-sm font-bold text-[#dc2626]  mt-1">
                          {anomalousQuotas.length}
                        </p>
                      </div>
                      <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2a2d3e]/50">
                        <p className="text-[10px] text-[#94a3b8] uppercase ">
                          {language === "lo" ? "ລໍຖ້າອະນຸມັດ" : "Pending"}
                        </p>
                        <p className="text-sm font-bold text-[#f59e0b]  mt-1">
                          {
                            quotaDisplayRows.filter((q) => q.approval === "pending")
                              .length
                          }
                        </p>
                      </div>
                    </div>
                    {/* Anomalous list */}
                    <div className="px-4 pb-4 space-y-1.5 max-h-[300px] overflow-y-auto">
                      {anomalousQuotas.length === 0 ? (
                        <div className="py-6 text-center">
                          <CheckCircleIcon className="w-8 h-8 text-[#16a34a] mx-auto mb-2" />
                          <p className="text-sm font-medium text-[#16a34a] ">
                            {language === "lo"
                              ? "ບໍ່ມີບັນຫາ — ໂຄຕ້າທຸກລາຍການປົກກະຕິ"
                              : "No issues — all quotas normal"}
                          </p>
                        </div>
                      ) : (
                        anomalousQuotas.map((q) => {
                          const isOver = q.used > q.annual;
                          const pct =
                            q.annual > 0
                              ? Math.round((q.used / q.annual) * 100)
                              : 0;
                          const isRejected =
                            q.approval === "rejected" ||
                            q.approval === "suspended";
                          return (
                            <div
                              key={q.id}
                              className={`flex items-start gap-2.5 p-2.5 rounded-lg border ${isOver || isRejected ? "bg-[#fef2f2] dark:bg-[#2a0a0a] border-[#fecaca]/50" : "bg-[#fffbeb] dark:bg-[#2a1f04] border-[#fde68a]/50"}`}
                            >
                              {isOver || isRejected ? (
                                <AlertCircleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#dc2626]" />
                              ) : (
                                <AlertTriangleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#f59e0b]" />
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-[11px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate ">
                                  {q.company}
                                </p>
                                <p className="text-[10px] text-[#94a3b8] mt-0.5">
                                  {language === "lo" ? q.mineral : q.mineralEn} ·{" "}
                                  {q.concession}
                                </p>
                                {isOver && (
                                  <div className="flex items-center gap-2 mt-1">
                                    <div className="flex-1 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#334155] overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-red-500"
                                        style={{
                                          width: `${Math.min(pct, 100)}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="text-[10px] font-semibold text-red-500 shrink-0">
                                      {pct}% {language === "lo" ? "ເກີນ" : "over"}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <ApprovalBadge
                                status={q.approval}
                                lang={language}
                              />
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* ── 2. Workflow ── */}
              <div className="relative">
                <button
                  data-testid="btn-workflow"
                  onClick={() => {
                    setWorkflowOpen((v) => !v);
                    setAiOpen(false);
                    setTrackOpen(false);
                    setIssueOpen(false);
                  }}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${workflowOpen ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#1e293b] dark:text-white"}`}
                >
                  <GitBranchIcon className="w-4 h-4" />
                  <span>Workflow</span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${workflowOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {workflowOpen &&
                  (() => {
                    type DisplayStep = {
                      fromDept: string;
                      fromDeptEn: string;
                      toAction: string;
                      toActionEn: string;
                      officer: string;
                      role: string;
                      roleEn: string;
                      comment: string;
                      status: "done" | "active" | "pending";
                      hours: number;
                      mins: number;
                    };
                    const DEFAULT_STEPS: DisplayStep[] = [
                      {
                        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
                        fromDeptEn: "Dept. of Geology & Minerals",
                        toAction: "ພະແນກຮັບເອກະສານ",
                        toActionEn: "Document Reception",
                        officer: "ທ. ສົມພອນ ແທ້ວ ມະ",
                        role: "ຫົວໜ້າພະແນກ",
                        roleEn: "Section Head",
                        comment: '"ເອກະສານຄົ້ທຸ"',
                        status: "done",
                        hours: 2,
                        mins: 0,
                      },
                      {
                        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
                        fromDeptEn: "Dept. of Geology & Minerals",
                        toAction: "ພະແນກວິຊາທຳ",
                        toActionEn: "Technical Division",
                        officer: "ທ. ບຸນ ມີ ພຶດໆ",
                        role: "ວິດຸ",
                        roleEn: "Technician",
                        comment: '"ທ... ດ — ຜ່ານ"',
                        status: "done",
                        hours: 6,
                        mins: 0,
                      },
                      {
                        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
                        fromDeptEn: "Dept. of Geology & Minerals",
                        toAction: "ຫົວໜ້າກົມ",
                        toActionEn: "Director General",
                        officer: "ທ. ດ. ວິໄລ ສີດ...",
                        role: "ຫົວໜ້າກົມ",
                        roleEn: "Director General",
                        comment: "",
                        status: "done",
                        hours: 4,
                        mins: 0,
                      },
                      {
                        fromDept: "ກະຊວງການງິນ",
                        fromDeptEn: "Ministry of Finance",
                        toAction: "ກົມລຸ້ມສື",
                        toActionEn: "Dept. of Assets",
                        officer: "ທ. ຖ. ສຸ ເຮືອ",
                        role: "ຮອງຫົວໜ້າກົມ",
                        roleEn: "Deputy Director",
                        comment: "",
                        status: "active",
                        hours: 1,
                        mins: 20,
                      },
                      {
                        fromDept: "ກະຊວງການງິນ",
                        fromDeptEn: "Ministry of Finance",
                        toAction: "ຮອງລັດຖະມົນຕີ",
                        toActionEn: "Vice Minister",
                        officer: "",
                        role: "ຮອງລັດຖະ",
                        roleEn: "Vice Minister",
                        comment: "",
                        status: "pending",
                        hours: 0,
                        mins: 0,
                      },
                      {
                        fromDept: "ກະຊວງການງິນ",
                        fromDeptEn: "Ministry of Finance",
                        toAction: "ອະນຸມັດ & ອອກໃບ",
                        toActionEn: "Approval & Issuance",
                        officer: "",
                        role: "",
                        roleEn: "",
                        comment: "",
                        status: "pending",
                        hours: 0,
                        mins: 0,
                      },
                    ];
                    const selectedQ =
                      quotaDisplayRows.find((q) => q.id === selectedWfQuotaId) ??
                      quotaDisplayRows[0];
                    // Guard the divisor: quotas with annual === 0 (plan-only /
                    // unallocated rows) — or an empty quotaDisplayRows making
                    // selectedQ undefined — previously produced 0/0 = NaN,
                    // which rendered "NaN%" and marked every step pending.
                    const wfDenom = selectedQ?.annual ?? 0;
                    const progress =
                      wfDenom > 0
                        ? Math.round(((selectedQ?.used ?? 0) / wfDenom) * 100)
                        : 0;
                    let steps: DisplayStep[];
                    if (wfConfiguredSteps && wfConfiguredSteps.length > 0) {
                      const totalSteps = wfConfiguredSteps.length;
                      const doneCount = Math.floor((progress / 100) * totalSteps);
                      steps = wfConfiguredSteps.map((s, idx): DisplayStep => {
                        let status: "done" | "active" | "pending";
                        if (idx < doneCount) status = "done";
                        else if (idx === doneCount && progress < 100)
                          status = "active";
                        else status = "pending";
                        const multiApproverNames =
                          Array.isArray((s as any).approverUsers) &&
                            (s as any).approverUsers.length > 0
                            ? (s as any).approverUsers
                              .map((u: any) => u?.name)
                              .filter((n: string | undefined): n is string =>
                                Boolean(n),
                              )
                              .join(" / ")
                            : "";
                        return {
                          fromDept: s.fromDept,
                          fromDeptEn: s.fromDept,
                          toAction: s.toAction,
                          toActionEn: s.toAction,
                          officer: multiApproverNames || s.approver || "",
                          role: s.role ?? "",
                          roleEn: s.role ?? "",
                          comment: "",
                          status,
                          hours: s.deadlineHours ?? 0,
                          mins: 0,
                        };
                      });
                    } else {
                      steps = DEFAULT_STEPS;
                    }
                    const activeStep = steps.find((s) => s.status === "active");
                    const lang = language === "lo";
                    return (
                      <div className="absolute left-0 top-full mt-2 w-[500px] max-w-[90vw] z-30 shadow-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
                        {/* Header */}
                        <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-r from-[#eef2ff] to-white dark:from-[#1e1b4b]/30 dark:to-[#1a1d2e]">
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#6d63eb] rounded-lg">
                              <GitBranchIcon className="w-4 h-4 text-white" />
                            </div>
                            <span className="font-bold text-sm text-[#1e293b] dark:text-white ">
                              {lang ? "ຂັ້ນຕອນ Workflow" : "Workflow Tracking"}
                            </span>
                            <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                              Live
                            </span>
                          </div>
                          <button
                            onClick={() => setWorkflowOpen(false)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] transition-colors"
                          >
                            <XIcon className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="overflow-y-auto max-h-[70vh] p-4 flex flex-col gap-4">
                          {/* Selectors row */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide ">
                                {lang ? "ເອກະສານ/ວຽກ" : "Document / Task"}
                              </label>
                              <div className="relative">
                                <select
                                  value={selectedWfQuotaId}
                                  onChange={(e) =>
                                    setSelectedWfQuotaId(Number(e.target.value))
                                  }
                                  className="w-full appearance-none pl-3 pr-7 py-2 rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white text-xs  focus:outline-none focus:border-[#4f46e5]"
                                >
                                  {quotaDisplayRows.map((q) => (
                                    <option key={q.id} value={q.id}>
                                      QTA-2026-{String(q.id).padStart(4, "0")} —{" "}
                                      {q.mineral}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] pointer-events-none" />
                              </div>
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide ">
                                {lang ? "ສິດເຂົ້າເຖິງ" : "Access Level"}
                              </label>
                              <div className="relative">
                                <select
                                  value={wfAccessLevel}
                                  onChange={(e) =>
                                    setWfAccessLevel(e.target.value as any)
                                  }
                                  className="w-full appearance-none pl-3 pr-7 py-2 rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white text-xs  focus:outline-none focus:border-[#4f46e5]"
                                >
                                  <option value="government">
                                    {lang ? "ພາກລັດ (Government)" : "Government"}
                                  </option>
                                  <option value="public">
                                    {lang ? "ສາທາລະນະ (Public)" : "Public"}
                                  </option>
                                </select>
                                <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] pointer-events-none" />
                              </div>
                            </div>
                          </div>

                          {/* Quota info card */}
                          <div className="bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
                            <div className="flex items-start justify-between gap-3 mb-3">
                              <div>
                                <p className="font-bold text-[#1e293b] dark:text-white text-sm ">
                                  {lang
                                    ? `ຂໍໂຄຕ້າ${selectedQ.mineral}`
                                    : `${selectedQ.mineralEn} Quota Request`}
                                </p>
                                <p className="text-[11px] text-[#64748b] mt-0.5 ">
                                  {lang ? selectedQ.mineral : selectedQ.mineralEn}{" "}
                                  Export Quota — {selectedQ.companyEn}
                                </p>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-[11px] font-bold shrink-0 ">
                                QTA-2026-{String(selectedQ.id).padStart(4, "0")}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#e2e8f0] overflow-hidden mb-1.5">
                              <div
                                className="h-full rounded-full bg-[#4f46e5] transition-all"
                                style={{ width: `${Math.min(progress, 100)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-[#64748b] ">
                                {lang ? "ຄວາມຄືບໜ້າ" : "Progress"}
                              </span>
                              <span className="text-[11px] font-bold text-[#4f46e5]">
                                {Math.min(progress, 100)}%
                              </span>
                            </div>
                            {activeStep && (
                              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#f59e0b] ">
                                <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {lang ? "ປັດຈຸບັນຢູ່:" : "Currently at:"}{" "}
                                  {activeStep.fromDept} — {activeStep.toAction}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Timeline */}
                          <div className="flex flex-col">
                            {steps.map((step, idx) => {
                              const isDone = step.status === "done";
                              const isActive = step.status === "active";
                              const isPending = step.status === "pending";
                              const isLast = idx === steps.length - 1;
                              return (
                                <div key={idx} className="flex gap-3">
                                  <div className="flex flex-col items-center">
                                    <div
                                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 ${isDone ? "border-[#059669] bg-[#dcfce7]" : isActive ? "border-[#4f46e5] bg-[#eef2ff]" : "border-[#cbd5e1] bg-white dark:bg-[#1a1d2e]"}`}
                                    >
                                      {isDone && (
                                        <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
                                      )}
                                      {isActive && (
                                        <CircleDotIcon className="w-4 h-4 text-[#4f46e5]" />
                                      )}
                                      {isPending && (
                                        <CircleIcon className="w-4 h-4 text-[#cbd5e1]" />
                                      )}
                                    </div>
                                    {!isLast && (
                                      <div
                                        className={`w-0.5 flex-1 min-h-[24px] mt-1 ${isDone ? "bg-[#059669]/30" : isActive ? "bg-[#4f46e5]/30" : "bg-[#e2e8f0]"}`}
                                      />
                                    )}
                                  </div>
                                  <div
                                    className={`flex-1 mb-3 rounded-2xl border p-3.5 ${isDone ? "border-[#bbf7d0] bg-[#f0fdf4]" : isActive ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}
                                  >
                                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                      <span className="text-[12px] font-bold text-[#1e293b] dark:text-white ">
                                        {step.fromDept}
                                      </span>
                                      <ArrowRightIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
                                      <span
                                        className={`text-[12px] font-bold  ${isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                      >
                                        {step.toAction}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-[#94a3b8] mb-2 ">
                                      {step.fromDeptEn} → {step.toActionEn}
                                    </p>
                                    {step.officer && (
                                      <div className="flex items-center gap-1.5 mb-1">
                                        <div
                                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${isDone ? "bg-[#dcfce7]" : isActive ? "bg-[#eef2ff]" : "bg-[#f1f5f9]"}`}
                                        >
                                          <UserIcon
                                            className={`w-3 h-3 ${isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                          />
                                        </div>
                                        <span className="text-[11px] text-[#475569] ">
                                          {step.officer}
                                        </span>
                                        <span className="text-[10px] text-[#cbd5e1]">
                                          —
                                        </span>
                                        <span className="text-[10px] text-[#94a3b8] ">
                                          {lang ? step.role : step.roleEn}
                                        </span>
                                      </div>
                                    )}
                                    {step.comment && (
                                      <p className="text-[10px] text-[#64748b] italic mb-1.5 ">
                                        {step.comment}
                                      </p>
                                    )}
                                    <div className="flex items-center justify-between mt-1">
                                      {isDone && (
                                        <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#059669] text-[10px] font-bold ">
                                          {lang ? "ສຳເລັດ" : "Done"}
                                        </span>
                                      )}
                                      {isActive && (
                                        <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[10px] font-bold ">
                                          {lang ? "ກຳລັງດໍາເນີນ" : "In Progress"}
                                        </span>
                                      )}
                                      {isPending && (
                                        <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#94a3b8] text-[10px] ">
                                          {lang ? "ລໍຖ້າ" : "Pending"}
                                        </span>
                                      )}
                                      {step.hours > 0 || step.mins > 0 ? (
                                        <div className="flex items-center gap-1 text-[10px] text-[#94a3b8] ml-auto">
                                          <ClockIcon className="w-3 h-3" />
                                          <span>
                                            {step.hours} {lang ? "ຊ" : "h"}{" "}
                                            {step.mins} {lang ? "ນ" : "m"}
                                          </span>
                                        </div>
                                      ) : null}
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
                              {lang ? "ອັບເດດທຸກ 1 ນາທີ" : "Updates every 1 min"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#4f46e5] font-semibold ">
                              {wfAccessLevel === "government"
                                ? "Full Access"
                                : lang
                                  ? "ສາທາລະນະ"
                                  : "Public"}
                            </span>
                            <button
                              onClick={() => {
                                setWorkflowOpen(false);
                                window.location.hash = "#/approval-workflow";
                              }}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] border border-[#e2e8f0] dark:border-[#2d3348] text-[#4f46e5] text-[11px] transition-colors "
                            >
                              <GitBranchIcon className="w-3 h-3" />
                              {lang ? "ຕັ້ງຄ່າ Workflow" : "Edit Workflow"}
                            </button>
                            <button
                              onClick={() => {
                                setWorkflowOpen(false);
                                setWorkflowConfigOpen(true);
                              }}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[11px] transition-colors "
                            >
                              <Settings2Icon className="w-3 h-3" />
                              {lang ? "ຕັ້ງຄ່າ" : "Configure"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
              </div>

              {/* ── 3. ຕິດຕາມ & ມອບໝາຍ ── */}
              <div className="relative">
                <button
                  data-testid="btn-track-assign"
                  onClick={() => {
                    setTrackOpen((v) => !v);
                    setAiOpen(false);
                    setWorkflowOpen(false);
                    setIssueOpen(false);
                  }}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${trackOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc]  text-[#1e293b] dark:text-white"}`}
                >
                  <ClipboardCheckIcon className="w-4 h-4" />
                  <span>
                    {language === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {trackOpen && (
                  <div
                    className="absolute right-0 top-full mt-2 w-[360px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-30 overflow-hidden"
                    data-testid="dropdown-track-assign"
                  >
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ClipboardCheckIcon className="w-4 h-4 text-[#4f46e5]" />
                        <span className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                          {language === "lo"
                            ? "ການມອບໝາຍ & ສະຖານະ"
                            : "Assignment & Status"}
                        </span>
                      </div>
                      <button
                        onClick={() => setTrackOpen(false)}
                        className="text-[#94a3b8] hover:text-[#64748b]"
                      >
                        <XIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b] max-h-[280px] overflow-y-auto">
                      {quotaDisplayRows.map((q) => (
                        <div
                          key={q.id}
                          className="px-4 py-2.5 flex items-center gap-3 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                            <UserIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-[#1e293b] dark:text-white truncate ">
                              {q.company}
                            </p>
                            <p className="text-[10px] text-[#94a3b8]">
                              {language === "lo" ? q.mineral : q.mineralEn} ·{" "}
                              {q.approvedBy !== "-"
                                ? q.approvedBy
                                : language === "lo"
                                  ? "ຍັງບໍ່ໄດ້ມອບໝາຍ"
                                  : "Unassigned"}
                            </p>
                          </div>
                          <ApprovalBadge status={q.approval} lang={language} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
          {/* ── Module Tab Switcher ── */}
          {/* Single-tab pill removed per request; the table below remains the
            default quota-management content. */}
        </div>

        {false && (
          <div className="p-3 sm:p-6 flex flex-col gap-4">
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
              <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white mb-1 ">
                ຍື່ນຄຳຂໍໂຄຕ້າໃໝ່
              </h3>
              <p className="text-xs text-[#94a3b8] mb-4 ">
                ກວດສອບຂໍ້ມູນ ແລ້ວ ຍື່ນຄຳຂໍເພື່ອຂໍໂຄຕ້າປະຈຳປີ
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ຊື່ບໍລິສັດ *
                  </label>
                  <input
                    value={reqForm.company}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, company: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none"
                    placeholder={isLo ? "ຊື່ບໍລິສັດ..." : "Company name..."}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ສຳປະທານ / ໂຄງການ *
                  </label>
                  <input
                    value={reqForm.concession}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, concession: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none"
                    placeholder={isLo ? "ເລກສຳປະທານ..." : "Concession No..."}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ຊະນິດແຮ່ທາດ
                  </label>
                  <select
                    value={reqForm.mineral}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, mineral: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none cursor-pointer"
                  >
                    {QUOTA_MINERALS.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ໂຄຕ້າທີ່ຂໍ (ໂຕນ) *
                  </label>
                  <NumberInput
                    value={reqForm.requestQty}
                    onChange={(v) => setReqForm({ ...reqForm, requestQty: v })}
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ສົກ / ໄລຍະ
                  </label>
                  <select
                    value={reqForm.period}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, period: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none cursor-pointer"
                  >
                    {["2024-2025", "2025-2026", "2026-2027"].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ເຫດຜົນ
                  </label>
                  <input
                    value={reqForm.reason}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, reason: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none"
                    placeholder={isLo ? "ເພີ່ມ / ຕໍ່ອາຍຸ..." : "Add / Renew..."}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="text-xs text-[#94a3b8] mb-1 block ">
                    ໝາຍເຫດ
                  </label>
                  <input
                    value={reqForm.note}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, note: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm  text-[#1e293b] dark:text-white outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() =>
                    setReqForm({
                      company: "",
                      mineral: "ທອງຄຳ",
                      concession: "",
                      requestQty: "",
                      period: "2025-2026",
                      reason: "",
                      note: "",
                    })
                  }
                  className="px-5 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] "
                >
                  ຍົກເລີກ
                </button>
                <button
                  onClick={() => {
                    if (
                      !reqForm.company ||
                      !reqForm.concession ||
                      !reqForm.requestQty
                    )
                      return;
                    setReqList([
                      ...reqList,
                      {
                        ...reqForm,
                        id: Date.now(),
                        status: "ລໍຖ້າກວດ",
                        submittedAt: new Date().toISOString().slice(0, 10),
                      },
                    ]);
                    setReqForm({
                      company: "",
                      mineral: "ທອງຄຳ",
                      concession: "",
                      requestQty: "",
                      period: "2025-2026",
                      reason: "",
                      note: "",
                    });
                  }}
                  className="px-5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm "
                >
                  ຍື່ນຄຳຂໍ
                </button>
              </div>
            </div>
            {reqList.length > 0 ? (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                    ຄຳຂໍທີ່ຍື່ນ ({reqList.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#f8f9fc] dark:bg-[#12141f]">
                      <tr>
                        {[
                          "#",
                          "ບໍລິສັດ",
                          "ສຳປະທານ",
                          "ແຮ່",
                          "ປະລິມານ (T)",
                          "ສົກ",
                          "ວັນຍື່ນ",
                          "ສະຖານະ",
                          "",
                        ].map((h, i) => (
                          <th
                            key={i}
                            className="text-left px-4 py-2 text-[#64748b] font-medium "
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reqList.map((r, i) => {
                        const isUnreadQuota = !quotaReadStatus.isRead(r.id);
                        return (
                          <tr
                            key={r.id}
                            className={`border-t border-[#f1f5f9] dark:border-[#1e293b] cursor-pointer transition-colors ${isUnreadQuota
                                ? "bg-[#fffbeb] hover:bg-[#fef3c7] dark:bg-amber-950/30"
                                : "hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                              }`}
                            onClick={() => {
                              if (isUnreadQuota) quotaReadStatus.markRead(r.id);
                            }}
                          >
                            <td className="px-4 py-2.5 text-[#94a3b8]">
                              <div className="flex items-center gap-2">
                                {isUnreadQuota && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none">
                                    NEW
                                  </span>
                                )}
                                <span>{i + 1}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-medium text-[#1e293b] dark:text-white">
                              {r.company}
                            </td>
                            <td className="px-4 py-2.5 text-[#64748b]">
                              {r.concession}
                            </td>
                            <td className="px-4 py-2.5 text-[#4f46e5]">
                              {r.mineral}
                            </td>
                            <td className="px-4 py-2.5 font-semibold">
                              {Number(r.requestQty).toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5 text-[#64748b]">
                              {r.period}
                            </td>
                            <td className="px-4 py-2.5 text-[#64748b] font-mono">
                              {r.submittedAt}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#d97706] text-[10px] font-medium ">
                                {r.status}
                              </span>
                            </td>
                            <td className="px-4 py-2.5">
                              <button
                                onClick={() =>
                                  setReqList(reqList.filter((_, j) => j !== i))
                                }
                                className="text-[#ef4444]"
                              >
                                <XCircleIcon className="size-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-center text-xs text-[#94a3b8] py-6 ">
                ຍັງບໍ່ມີຄຳຂໍ — ກະລຸນາກອກຂໍ້ມູນໃນຟອມ
              </p>
            )}
          </div>
        )}

        {false && (
          <div className="p-3 sm:p-6 flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: "ໂຄຕ້າທັງໝົດ",
                  en: "Total Quota",
                  value: totalAllocated.toLocaleString(),
                  unit: "ໂຕນ",
                  pct: null,
                  color: "text-[#4f46e5]",
                  bg: "bg-[#eef2ff]",
                },
                {
                  label: "ໃຊ້ແລ້ວ",
                  en: "Used",
                  value: totalUsed.toLocaleString(),
                  unit: "ໂຕນ",
                  pct: `${((totalUsed / totalAllocated) * 100).toFixed(1)}%`,
                  color: "text-[#7c3aed]",
                  bg: "bg-[#f5f3ff]",
                },
                {
                  label: "ເຫຼືອ",
                  en: "Remaining",
                  value: Math.max(0, totalAllocated - totalUsed).toLocaleString(),
                  unit: "ໂຕນ",
                  pct: `${((Math.max(0, totalAllocated - totalUsed) / totalAllocated) * 100).toFixed(1)}%`,
                  color: "text-[#16a34a]",
                  bg: "bg-[#f0fdf4]",
                },
                {
                  label: "ເກີນໂຄຕ້າ",
                  en: "Over-Quota",
                  value: quotasData
                    .filter((q) => q.used > q.annual)
                    .length.toString(),
                  unit: "ບໍລິສັດ",
                  pct: null,
                  color: "text-[#dc2626]",
                  bg: "bg-[#fef2f2]",
                },
              ].map((c, i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4"
                >
                  <p className="text-xs text-[#94a3b8] mb-1 ">
                    {language === "lo" ? c.label : c.en}
                  </p>
                  <p className={`text-2xl font-bold ${c.color} `}>
                    {c.value}{" "}
                    <span className="text-xs font-normal text-[#94a3b8]">
                      {c.unit}
                    </span>
                  </p>
                  {c.pct && (
                    <p className="text-xs text-[#94a3b8] mt-1">{c.pct}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
              <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white mb-3 ">
                ການໃຊ້ Quota ຕາມຊະນິດແຮ່ ({language === "lo" ? "ໂຕນ" : "Tons"})
              </h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={mineralChartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                  <Tooltip formatter={(v: number) => v.toLocaleString()} />
                  <Legend />
                  <Bar
                    dataKey="allocated"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                    name={language === "lo" ? "ອະນຸມັດ" : "Approved"}
                  />
                  <Bar
                    dataKey="used"
                    fill="#7c3aed"
                    radius={[4, 4, 0, 0]}
                    name={language === "lo" ? "ຈຳໜ່າຍແລ້ວ" : "Actual Sales"}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                  ລາຍລະອຽດການໃຊ້ Quota ແຕ່ລະບໍລິສັດ
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f8f9fc] dark:bg-[#12141f]">
                    <tr>
                      {[
                        "#",
                        language === "lo" ? "ບໍລິສັດ" : "Company",
                        language === "lo" ? "ແຮ່" : "Mineral",
                        language === "lo" ? "ໂຄຕ້າ (T)" : "Quota (T)",
                        language === "lo" ? "ໃຊ້ (T)" : "Used (T)",
                        language === "lo" ? "ເຫຼືອ (T)" : "Remaining (T)",
                        language === "lo" ? "ອັດຕາ" : "Rate",
                        language === "lo" ? "ສະຖານະ" : "Status",
                      ].map((h, i) => (
                        <th
                          key={i}
                          className="text-left px-4 py-3 text-[#64748b] font-medium text-xs "
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {quotasData.map((q, i) => {
                      const pct =
                        q.annual > 0 ? Math.round((q.used / q.annual) * 100) : 0;
                      const isOver = q.used > q.annual;
                      return (
                        <tr
                          key={q.id}
                          className="border-t border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]"
                        >
                          <td className="px-4 py-3 text-[#94a3b8] text-xs">
                            {i + 1}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="text-xs font-medium text-[#1e293b] dark:text-white">
                                {q.company}
                              </span>
                              <span className="text-[10px] text-[#94a3b8]">
                                {q.companyEn}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#4f46e5]">
                            {language === "lo" ? q.mineral : q.mineralEn}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#1e293b] dark:text-white">
                            {q.annual.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#7c3aed]">
                            {q.used.toLocaleString()}
                          </td>
                          <td
                            className={`px-4 py-3 text-xs font-semibold ${isOver ? "text-[#dc2626]" : "text-[#16a34a]"}`}
                          >
                            {isOver
                              ? `+${(q.used - q.annual).toLocaleString()}`
                              : (q.annual - q.used).toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 bg-[#e2e8f0] dark:bg-[#2d3348] rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(pct, 100)}%`,
                                    backgroundColor: isOver
                                      ? "#dc2626"
                                      : pct > 80
                                        ? "#d97706"
                                        : "#16a34a",
                                  }}
                                />
                              </div>
                              <span
                                className={`text-[10px] font-medium ${isOver ? "text-[#dc2626]" : pct > 80 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                              >
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className={`text-[10px] border-0 font-normal ${isOver ? "bg-[#fef2f2] text-[#dc2626]" : pct > 80 ? "bg-[#fff7ed] text-[#d97706]" : "bg-[#f0fdf4] text-[#16a34a]"}`}
                            >
                              {isOver
                                ? language === "lo"
                                  ? "ເກີນໂຄຕ້າ"
                                  : "Over-quota"
                                : pct > 80
                                  ? language === "lo"
                                    ? "ໃກ້ໝົດ"
                                    : "Near limit"
                                  : language === "lo"
                                    ? "ປົກກະຕິ"
                                    : "Normal"}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {false && (
          <div className="p-3 sm:p-6 flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: "ອະນຸມັດແລ້ວ",
                  en: "Approved",
                  count: quotasData.filter((q) => q.approval === "approved")
                    .length,
                  total: quotasData.length,
                  color: "text-[#16a34a]",
                  bg: "bg-[#f0fdf4]",
                  border: "border-[#bbf7d0]",
                },
                {
                  label: "ລໍຖ້າອະນຸມັດ",
                  en: "Pending",
                  count: quotasData.filter((q) => q.approval === "pending")
                    .length,
                  total: quotasData.length,
                  color: "text-[#d97706]",
                  bg: "bg-[#fff7ed]",
                  border: "border-[#fed7aa]",
                },
                {
                  label: "ປະຕິເສດ",
                  en: "Rejected",
                  count: quotasData.filter((q) => q.approval === "rejected")
                    .length,
                  total: quotasData.length,
                  color: "text-[#dc2626]",
                  bg: "bg-[#fef2f2]",
                  border: "border-[#fecaca]",
                },
                {
                  label: "ລະງັບ",
                  en: "Suspended",
                  count: quotasData.filter((q) => q.approval === "suspended")
                    .length,
                  total: quotasData.length,
                  color: "text-[#7c3aed]",
                  bg: "bg-[#f5f3ff]",
                  border: "border-[#ddd6fe]",
                },
              ].map((c, i) => (
                <div
                  key={i}
                  className={`bg-white dark:bg-[#1a1d2e] border ${c.border} rounded-xl p-4`}
                >
                  <p className="text-xs text-[#94a3b8] mb-1 ">
                    {language === "lo" ? c.label : c.en}
                  </p>
                  <p className={`text-3xl font-bold ${c.color} `}>{formatNumber(c.count)}</p>
                  <p className="text-[10px] text-[#94a3b8] mt-1 ">
                    {language === "lo"
                      ? `ຈາກ ${formatNumber(c.total)} ລາຍການ`
                      : `of ${c.total} entries`}
                  </p>
                </div>
              ))}
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <h3 className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                  ສະຖານະ Quota ທັງໝົດ
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f8f9fc] dark:bg-[#12141f]">
                    <tr>
                      {[
                        "#",
                        language === "lo" ? "ບໍລິສັດ" : "Company",
                        language === "lo" ? "ສຳປະທານ" : "Concession",
                        language === "lo" ? "ແຮ່" : "Mineral",
                        language === "lo" ? "ໂຄຕ້າ (T)" : "Quota (T)",
                        language === "lo" ? "ສະຖານະ" : "Status",
                        language === "lo" ? "ອະນຸມັດໂດຍ" : "Approved By",
                        language === "lo" ? "ວັນທີ" : "Date",
                      ].map((h, i) => (
                        <th
                          key={i}
                          className="text-left px-4 py-3 text-[#64748b] font-medium text-xs "
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {quotasData.map((q, i) => (
                      <tr
                        key={q.id}
                        className="border-t border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]"
                      >
                        <td className="px-4 py-3 text-xs text-[#94a3b8]">
                          {i + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-[#1e293b] dark:text-white">
                              {q.company}
                            </span>
                            <span className="text-[10px] text-[#94a3b8]">
                              {q.companyEn}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748b]">
                          {q.concession}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#4f46e5]">
                          {language === "lo" ? q.mineral : q.mineralEn}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-[#1e293b] dark:text-white">
                          {q.annual.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <ApprovalBadge status={q.approval} lang={language} />
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748b]">
                          {q.approvedBy}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748b] font-mono">
                          {q.approvedDate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {quotasData
                .filter(
                  (q) => q.approval === "pending" || q.approval === "rejected",
                )
                .map((q, i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                          {q.company}
                        </p>
                        <p className="text-[10px] text-[#94a3b8]">
                          {q.concession}
                        </p>
                      </div>
                      <ApprovalBadge status={q.approval} lang={language} />
                    </div>
                    <div className="flex items-center gap-4 text-xs text-[#64748b]">
                      <span>{language === "lo" ? q.mineral : q.mineralEn}</span>
                      <span className="font-semibold text-[#1e293b] dark:text-white">
                        {q.annual.toLocaleString()} T
                      </span>
                    </div>
                    {q.approval === "pending" && (
                      <p className="text-[10px] text-[#d97706] mt-2 ">
                        ⏳{" "}
                        {language === "lo"
                          ? "ກຳລັງລໍຖ້າການພິຈາລະນາ"
                          : "Awaiting review"}
                      </p>
                    )}
                    {q.approval === "rejected" && (
                      <p className="text-[10px] text-[#dc2626] mt-2 ">
                        ✗{" "}
                        {language === "lo"
                          ? "ຄຳຂໍຖືກປະຕິເສດ — ສາມາດຍື່ນໃໝ່ໄດ້"
                          : "Request rejected — you may resubmit"}
                      </p>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {(moduleTab === "annualQuota" || moduleTab === "productionPlan") && (
          <>
            <div className="p-3 sm:p-6">
              <Tabs defaultValue="annual" className="w-full">
                {/* Sub-tab navigation removed — the Annual Quota module now
                  shows only the annual view directly. The distribution /
                  carryover / company sub-views were dropped per product
                  decision; their TabsContent below is unreachable. */}

                {/* ─── ANNUAL QUOTA TAB ─── */}
                <TabsContent value="annual" className="flex flex-col gap-4 mt-0">
                  {/* KPI cards follow Atech's dual-value strategy:
                    • Approved / Utilized / Remaining → primary = qty
                      (executive view of national resource), secondary
                      adds context (company count, % utilization,
                      safety status).
                    • Approval Overview → primary = item COUNT (officer
                      workload), secondary = qty pending (workload
                      weight). */}
                  {/* ── 4 status-driven cards ──
                      Per user spec: shows plan counts grouped by
                      approval status. Each card primary = count
                      (workload signal), secondary = % share of total
                      so reviewers see relative breakdown at a glance. */}
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    <StatCard
                      title={language === "lo" ? "ແຜນໂຄຕ້າປະຈຳປີທັງໝົດ" : "Total Annual Quota Plans"}
                      value={`${formatNumber(totalPlanCnt)} ${language === "lo" ? "ລາຍການ" : "items"}`}
                      sub={
                        language === "lo"
                          ? `ຈາກ ${formatNumber(approvedCompanyCount + (totalPlanCnt > approvedCnt ? 0 : 0))} ບໍລິສັດ · ລວມທຸກສະຖານະ`
                          : `Across all statuses`
                      }
                      icon={PackageIcon}
                      color="#4f46e5"
                    />
                    <StatCard
                      title={language === "lo" ? "ລໍຖ້າອະນຸມັດ" : "Pending Approval"}
                      value={`${formatNumber(pendingCnt)} ${language === "lo" ? "ລາຍການ" : "items"}`}
                      sub={
                        language === "lo"
                          ? `${totalPlanCnt > 0 ? ((pendingCnt / totalPlanCnt) * 100).toFixed(1) : "0.0"}% ຂອງທັງໝົດ · ຍອດທີ່ຂໍ ${pendingQtySum.toLocaleString()} ${t(lb.tons, language)}`
                          : `${totalPlanCnt > 0 ? ((pendingCnt / totalPlanCnt) * 100).toFixed(1) : "0.0"}% of total · Requested ${pendingQtySum.toLocaleString()} ${t(lb.tons, language)}`
                      }
                      icon={BarChart3Icon}
                      color="#f59e0b"
                    />
                    {/* Cloned from portal /quota-management: an approved
                        application with a payment order created but no
                        certificate issued yet. quota_plans has no such
                        concept — sourced from annual_plan_applications via
                        /api/annual-plan-applications/all (awaitingPaymentCount). */}
                    <StatCard
                      title={language === "lo" ? "ລໍຖ້າຊຳລະເງິນ" : "Awaiting Payment"}
                      value={`${formatNumber(awaitingPaymentCount)} ${language === "lo" ? "ລາຍການ" : "items"}`}
                      sub={
                        language === "lo"
                          ? `${totalPlanCnt > 0 ? ((awaitingPaymentCount / totalPlanCnt) * 100).toFixed(1) : "0.0"}% ຂອງທັງໝົດ`
                          : `${totalPlanCnt > 0 ? ((awaitingPaymentCount / totalPlanCnt) * 100).toFixed(1) : "0.0"}% of total`
                      }
                      icon={CreditCardIcon}
                      color="#0891b2"
                    />
                    <StatCard
                      title={language === "lo" ? "ອະນຸມັດແຜນໂຄຕ້າແລ້ວ" : "Approved Plans"}
                      value={`${formatNumber(approvedCnt)} ${language === "lo" ? "ລາຍການ" : "items"}`}
                      sub={
                        language === "lo"
                          ? `${totalPlanCnt > 0 ? ((approvedCnt / totalPlanCnt) * 100).toFixed(1) : "0.0"}% ຂອງທັງໝົດ · ${formatNumber(approvedCompanyCount)} ບໍລິສັດ`
                          : `${totalPlanCnt > 0 ? ((approvedCnt / totalPlanCnt) * 100).toFixed(1) : "0.0"}% of total · ${formatNumber(approvedCompanyCount)} companies`
                      }
                      icon={CheckCircle2Icon}
                      color="#059669"
                    />
                    <StatCard
                      title={language === "lo" ? "ປະຕິເສດ" : "Rejected"}
                      value={`${formatNumber(rejectedCnt)} ${language === "lo" ? "ລາຍການ" : "items"}`}
                      sub={
                        language === "lo"
                          ? `${totalPlanCnt > 0 ? ((rejectedCnt / totalPlanCnt) * 100).toFixed(1) : "0.0"}% ຂອງທັງໝົດ`
                          : `${totalPlanCnt > 0 ? ((rejectedCnt / totalPlanCnt) * 100).toFixed(1) : "0.0"}% of total`
                      }
                      icon={PackageIcon}
                      color="#dc2626"
                    />
                  </div>


                  {/* ── Title row + Create button (per-tab quick action) ── */}
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                        {moduleTab === "productionPlan"
                          ? language === "lo"
                            ? "ລາຍການແຜນການຜະລິດ"
                            : "Production Plan Records"
                          : language === "lo"
                            ? "ລາຍການແຜນໂຄຕ້າ ແລະ ແຜນການຈຳໜ່າຍ"
                            : "Annual Quota and Sales Plan Records"}
                      </h2>
                      <p className="text-xs text-[#64748b] mt-0.5">
                        {moduleTab === "productionPlan"
                          ? language === "lo"
                            ? "ສ້າງ ແລະ ຕິດຕາມແຜນການຜະລິດແຮ່ທາດ"
                            : "Create and track mineral production plans"
                          : language === "lo"
                            ? "ຍື່ນຄຳຮ້ອງໂຄຕ້າ ແລະ ຕິດຕາມການອະນຸມັດ"
                            : "Submit quota requests and track approvals"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {(moduleTab === "annualQuota" ||
                        moduleTab === "productionPlan") && (
                          <div id="quota-actions-target" />
                        )}
                      {moduleTab === "productionPlan" ? (
                        <button
                          onClick={() => {
                            // Production Plan has its own dataset (no quota
                            // backend). "New" appends an editable draft row;
                            // refine details via the row actions / detail
                            // drawer. A dedicated full create form can replace
                            // this later.
                            const id = -1 * Date.now();
                            setProductionPlanRows((prev) => [
                              {
                                id,
                                year: new Date().getFullYear(),
                                companyId: null,
                                tin: "",
                                company: "ບໍລິສັດໃໝ່",
                                companyEn: "New Company",
                                mineral: "ທອງຄຳ",
                                mineralEn: "Gold",
                                concession: "",
                                agreementNo: "",
                                agreementDate: "",
                                certNo: "",
                                certDate: "",
                                unit: "ໂຕນ",
                                annual: 0,
                                salesPlanQty: 0,
                                declaration: 0,
                                transport: 0,
                                transported: 0,
                                used: 0,
                                remaining: 0,
                                approval: "pending",
                                approvedBy: "",
                                approvedDate: "",
                                q: [0, 0, 0, 0],
                                note: "",
                                source: "production",
                                sourceRef: `production-${id}`,
                              },
                              ...prev,
                            ]);
                            toast({
                              title:
                                language === "lo"
                                  ? "ສ້າງແຖວແຜນການຜະລິດໃໝ່"
                                  : "New production plan row created",
                              description:
                                language === "lo"
                                  ? "ແກ້ໄຂລາຍລະອຽດຜ່ານ row actions"
                                  : "Edit details via row actions",
                            });
                          }}
                          className="flex items-center gap-2 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
                          data-testid="btn-create-production-plan"
                        >
                          <PlusIcon className="w-4 h-4" />
                          {language === "lo"
                            ? "ສ້າງແຜນການຜະລິດ"
                            : "New Production Plan"}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            // Route to the full-page create flow (replaces
                            // the legacy in-place modal trigger).
                            setAiOpen(false);
                            setWorkflowOpen(false);
                            setTrackOpen(false);
                            setIssueOpen(false);
                            setLoc("/quota-management/create-annual");
                          }}
                          className="flex items-center gap-2 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
                          data-testid="btn-create-annual-quota"
                        >
                          <PlusIcon className="w-4 h-4" />
                          {language === "lo"
                            ? "ສ້າງແຜນ"
                            : "Create Plan"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
                    data-testid="table-annual-quota"
                  >
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      {annualBulkSel.count > 0 ? (
                        <BulkActionBar
                          count={annualBulkSel.count}
                          itemLabelLao="ລາຍການ"
                          itemLabelEn="items"
                          onCancel={() => annualBulkSel.clear()}
                          onMarkRead={handleAnnualBulkMarkRead}
                          onDownload={handleAnnualBulkDownload}
                          onDelete={() => setAnnualBulkDeleteConfirm(true)}
                          busyDelete={annualBulkDeleteBusy}
                        />
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                          <div className="flex items-center gap-2 flex-wrap flex-1">
                            <div className="relative flex-1 max-w-sm">
                              <input
                                type="text"
                                value={annualSearch}
                                onChange={(e) => {
                                  setAnnualSearch(e.target.value);
                                  setAnnualPage(1);
                                }}
                                placeholder={isLo ? "ຄົ້ນຫາບໍລິສັດ, ແຮ່, ສຳປະທານ..." : "Search company, mineral, concession..."}
                                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm  text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                              />
                              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                            </div>
                            {/* ── Single Filter button ──
                                Replaces the four inline DropdownFilter
                                triggers. The dropdowns themselves now
                                live in an expand panel rendered below
                                the toolbar (see {showAnnualFilters &&
                                ...} block after the toolbar close).
                                The count badge surfaces how many
                                filters are active so the collapsed
                                state still signals "filters on". */}
                            {(() => {
                              const activeCount =
                                (annualCompanyFilter !== "all" ? 1 : 0) +
                                (annualYearFilter !== "all" ? 1 : 0) +
                                (annualMineralFilter !== "all" ? 1 : 0) +
                                (annualApprovalFilter !== "all" ? 1 : 0);
                              return (
                                <button
                                  type="button"
                                  onClick={() => setShowAnnualFilters((v) => !v)}
                                  className={`inline-flex items-center gap-1 h-9 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                                    activeCount > 0 || showAnnualFilters
                                      ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                                  }`}
                                  data-testid="btn-annual-filters"
                                  title={isLo ? "ຕົວກອງ" : "Filters"}
                                >
                                  <FilterIcon className="size-3.5 shrink-0" />
                                  <span className="text-xs hidden sm:inline whitespace-nowrap">
                                    {isLo ? "ຕົວກອງ" : "Filters"}
                                  </span>
                                  {activeCount > 0 && (
                                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                                      {activeCount}
                                    </span>
                                  )}
                                  <ChevronDownIcon
                                    className={`size-3 transition-transform duration-200 ${
                                      showAnnualFilters ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                              );
                            })()}
                            {/* Tree expand/collapse-all button removed
                                per PM brief. Per-row chevrons still
                                handle expanding individual companies
                                and multi-mineral groups; the bulk
                                toggle was redundant with row-level
                                affordances. expandAllAnnualTree /
                                collapseAllAnnualTree handlers stay
                                exported in case a future "Expand all"
                                affordance is reintroduced. */}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <div ref={annualColSetRef}>
                              <Button
                                variant="outline"
                                className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                                onClick={() => setShowAnnualColSet((p) => !p)}
                              >
                                <SlidersHorizontalIcon className="w-4 h-4" />
                                <span className="hidden sm:inline ">{isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}</span>
                              </Button>
                            </div>
                            {/* Portal-mounted overlay so the panel sits
                                ON TOP of the table / KPI cards. The
                                previous `absolute` positioning got
                                clipped by ancestor `overflow-hidden`
                                wrappers, producing the half-visible
                                strip the user reported. */}
                            <AnchoredDropdown
                              open={showAnnualColSet}
                              anchorRef={annualColSetRef}
                              onClose={() => setShowAnnualColSet(false)}
                              align="right"
                              width={224}
                            >
                              <div className="w-56 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl py-2 shadow-lg">
                                <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                                    ຕັ້ງຄ່າຖັນ
                                  </p>
                                  <p className="text-[11px] text-[#94a3b8] mt-0.5">
                                    ເປີດ/ປິດຖັນທີ່ຕ້ອງການ
                                  </p>
                                </div>
                                <div className="py-1 max-h-72 overflow-y-auto">
                                  {ANNUAL_COLS.filter((c) => !c.alwaysVisible).map(
                                    (col) => (
                                      <button
                                        key={col.key}
                                        onClick={() => toggleAnnualCol(col.key)}
                                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                                      >
                                        <span className="text-sm text-[#1e293b] dark:text-white ">
                                          {col.label}
                                        </span>
                                        <div
                                          className={`w-4 h-4 rounded border flex items-center justify-center ${annualColVis[col.key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                                        >
                                          {annualColVis[col.key] && (
                                            <span className="text-white text-[10px] font-bold">
                                              ✓
                                            </span>
                                          )}
                                        </div>
                                      </button>
                                    ),
                                  )}
                                </div>
                              </div>
                            </AnchoredDropdown>
                            <button
                              onClick={() => {
                                // Export the full filtered annual-quota list
                                // the user is viewing (mirrors the working
                                // bulk export at handleAnnualBulkDownload).
                                const BOM = "﻿";
                                const headers = [
                                  "ID",
                                  "ບໍລິສັດ",
                                  "ແຮ່ທາດ",
                                  "ສຳປະທານ",
                                  "ໂຄຕ້າປະຈຳປີ",
                                  "ແຜນຈຳໜ່າຍ",
                                  "ແຈ້ງຈຳໜ່າຍ",
                                  "ສະຖານະອະນຸມັດ",
                                ];
                                const csv =
                                  BOM +
                                  [
                                    headers.join(","),
                                    ...filteredAnnual.map((r: any) =>
                                      [
                                        r.id,
                                        `"${(r.company || "").replace(/"/g, '""')}"`,
                                        `"${(r.mineral || "").replace(/"/g, '""')}"`,
                                        `"${(r.concession || "").replace(/"/g, '""')}"`,
                                        r.annual ?? 0,
                                        r.salesPlanQty ?? 0,
                                        r.declaration ?? 0,
                                        r.approvalStatus || "",
                                      ].join(","),
                                    ),
                                  ].join("\n");
                                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = "annual_quota.csv";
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
                      {/* ── Inline filter panel (annual / production)
                          Slides down below the toolbar when the Filter
                          button is toggled. Uses the same grid-rows
                          0fr↔1fr trick + opacity as CompanyManagement
                          for a smooth expand/collapse. Hidden when
                          bulk-select is active (BulkActionBar wins). */}
                      <div
                        className={`grid transition-all duration-300 ease-out ${
                          showAnnualFilters && annualBulkSel.count === 0
                            ? "grid-rows-[1fr] opacity-100 mt-3"
                            : "grid-rows-[0fr] opacity-0 mt-0"
                        }`}
                        aria-hidden={
                          !showAnnualFilters || annualBulkSel.count > 0
                        }
                      >
                        <div className="overflow-hidden">
                          <div className="flex flex-wrap items-center gap-2">
                            <DropdownFilter
                              value={annualCompanyFilter}
                              options={[
                                {
                                  value: "all",
                                  label: isLo
                                    ? "ບໍລິສັດທັງໝົດ"
                                    : "All companies",
                                },
                                ...annualCompanyOptions.map((c) => ({
                                  value: c,
                                  label: c,
                                })),
                              ]}
                              onChange={(v) => {
                                setAnnualCompanyFilter(v);
                                setAnnualPage(1);
                              }}
                              icon={BuildingIcon}
                            />
                            <DropdownFilter
                              value={annualYearFilter}
                              options={[
                                {
                                  value: "all",
                                  label: isLo ? "ປີທັງໝົດ" : "All years",
                                },
                                ...annualYearOptions.map((y) => ({
                                  value: String(y),
                                  label: String(y),
                                })),
                              ]}
                              onChange={(v) => {
                                setAnnualYearFilter(v);
                                setAnnualPage(1);
                              }}
                              icon={CalendarIcon}
                            />
                            <DropdownFilter
                              value={annualMineralFilter}
                              options={[
                                { value: "all", label: "ແຮ່ທາດທັງໝົດ" },
                                ...Array.from(
                                  new Set(
                                    annualQuotaRows.map((q) => q.mineral),
                                  ),
                                ).map((m) => ({
                                  value: m,
                                  label: mineralLabel(m),
                                })),
                              ]}
                              onChange={(v) => {
                                setAnnualMineralFilter(v);
                                setAnnualPage(1);
                              }}
                              icon={PackageIcon}
                            />
                            <DropdownFilter
                              value={annualApprovalFilter}
                              options={[
                                { value: "all", label: "ສະຖານະທັງໝົດ" },
                                { value: "approved", label: "ອະນຸມັດແລ້ວ" },
                                { value: "pending", label: "ລໍຖ້າ" },
                                { value: "rejected", label: "ປະຕິເສດ" },
                                { value: "suspended", label: "ລະງັບ" },
                              ]}
                              onChange={(v) => {
                                setAnnualApprovalFilter(v);
                                setAnnualPage(1);
                              }}
                              icon={ShieldIcon}
                            />
                            {(annualCompanyFilter !== "all" ||
                              annualYearFilter !== "all" ||
                              annualMineralFilter !== "all" ||
                              annualApprovalFilter !== "all") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAnnualCompanyFilter("all");
                                  setAnnualYearFilter("all");
                                  setAnnualMineralFilter("all");
                                  setAnnualApprovalFilter("all");
                                  setAnnualPage(1);
                                }}
                                className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                              >
                                {isLo ? "ລ້າງທັງໝົດ" : "Clear all"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm " data-summary-ignore>
                        <thead>
                          {/* whitespace-nowrap on the tr cascades to
                              every th child so multi-syllable Lao
                              labels never wrap mid-word. divide-x
                              draws 1px vertical dividers between
                              header cells. */}
                          <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] whitespace-nowrap">
                            <th className="py-2.5 px-3 w-[44px]">
                              <BulkCheckbox
                                checked={annualAllVisibleSelected}
                                indeterminate={annualSomeVisibleSelected}
                                onChange={(c) =>
                                  c
                                    ? annualBulkSel.selectMany(annualVisibleIds)
                                    : annualBulkSel.deselectMany(
                                      annualVisibleIds,
                                    )
                                }
                                ariaLabel="ເລືອກທຸກລາຍການທີ່ສະແດງ"
                                stopRowPropagation={false}
                              />
                            </th>
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-10">
                              ລຳດັບ
                            </th>
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.company, language)}
                            </th>
                            {annualColVis.year && (
                              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {language === "lo" ? "ແຜນປະຈຳປີ" : "Annual Plan"}
                              </th>
                            )}
                            {annualColVis.mineral && (
                              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.mineral, language)}
                              </th>
                            )}
                            {/* Header wording + grouping cloned from the
                                portal's own /quota-management page: project
                                name column relabelled, concession area
                                split into its own "(ha)" column, and the
                                quota/sales-plan headers merged under one
                                spanning label (their cells stay separate —
                                only the header visually merges, so none of
                                the per-cell computation below changes). */}
                            {annualColVis.concession && (
                              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {language === "lo" ? "ຊື່ໂຄງການສຳປະທານ" : "Concession Project"}
                              </th>
                            )}
                            {annualColVis.concession && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {language === "lo" ? "ເນື້ອທີ່ສຳປະທານ (ha)" : "Concession Area (ha)"}
                              </th>
                            )}
                            {(annualColVis.annualQuota || annualColVis.salesPlanQty) && (
                              <th
                                colSpan={
                                  annualColVis.annualQuota && annualColVis.salesPlanQty ? 2 : 1
                                }
                                className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs min-w-[170px]"
                              >
                                {language === "lo" ? "ແຜນໂຄຕ້າ/ແຜນຈຳໜ່າຍ" : "Quota / Sales Plan"}
                              </th>
                            )}
                            {annualColVis.utilization && (
                              <th className="py-2.5 px-3 text-[#64748b] font-medium text-xs w-[180px]">
                                {language === "lo" ? "ການໃຊ້ແຜນຈຳໜ່າຍ" : "Sales Plan Usage"}
                              </th>
                            )}
                            {annualColVis.declaration && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {language === "lo" ? "ແຈ້ງຈຳໜ່າຍ (T)" : "Declared (T)"}
                              </th>
                            )}
                            {annualColVis.transport && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {language === "lo" ? "ເຄື່ອນຍ້າຍ (T)" : "Transported (T)"}
                              </th>
                            )}
                            {annualColVis.origin && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs min-w-[110px]">
                                {language === "lo" ? "ຕົ້ນທາງ" : "Origin"}
                              </th>
                            )}
                            {annualColVis.destination && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs min-w-[120px]">
                                {language === "lo" ? "ປາຍທາງ" : "Destination"}
                              </th>
                            )}
                            {annualColVis.approvalStatus && (
                              <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.approvalStatus, language)}
                              </th>
                            )}
                            {/* lastUpdated is alwaysVisible per
                                ANNUAL_COLS — hardcoded `true` so old
                                user preferences with this key saved as
                                false can't accidentally hide it. */}
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs whitespace-nowrap">
                              {language === "lo"
                                ? "ອັບເດດຫຼ້າສຸດ"
                                : "Last Updated"}
                            </th>
                            {/* Action header pinned to the right edge so
                                it stays visible during horizontal
                                scroll. Inset 1px shadow draws the left
                                divider against scrolled content. */}
                            <th className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#12141f] text-center py-2.5 px-3 text-[#64748b] font-medium text-xs shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]">
                              {t(lb.actions, language)}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedAnnual.length === 0 && (
                            <tr>
                              <td
                                colSpan={11}
                                className="py-10 text-center text-sm text-[#94a3b8] "
                              >
                                ບໍ່ພົບຂໍ້ມູນ
                              </td>
                            </tr>
                          )}
                          {annualRenderRows.map((__item, __idx) => {
                            // Phase 1.5: parent rows aggregate per
                            // (company, year). Render them as a slim
                            // summary row with mineral chips + an expand
                            // toggle. Skip parent for single-mineral
                            // groups (the lone mineral row carries
                            // everything already).
                            if (__item.kind === "parent") {
                              const g = __item.group;
                              const isExpanded = expandedYearGroups.has(
                                g.groupKey,
                              );
                              // Determine whether this group is the first
                              // for its company in the visible page so we
                              // surface the company-history toggle here.
                              const _meta = annualCompanyMeta.get(g.companyKey);
                              const _historyExpanded =
                                expandedHistoryCompanies.has(g.companyKey);
                              const _hiddenYearsCount = _meta?.hasHistory
                                ? _meta.allYears.filter(
                                  (y) => y !== CURRENT_WORKING_YEAR,
                                ).length
                                : 0;
                              const _isFirstOfCompanyParent =
                                __idx === 0 ||
                                (annualRenderRows[__idx - 1].kind === "parent"
                                  ? (annualRenderRows[__idx - 1] as any).group
                                    .companyKey !== g.companyKey
                                  : (annualRenderRows[__idx - 1] as any).group
                                    .companyKey !== g.companyKey);
                              const sumDecl = g.declaration;
                              const sumPlan = g.salesPlanQty;
                              const sumPct =
                                sumPlan > 0 ? (sumDecl / sumPlan) * 100 : 0;
                              return (
                                <tr
                                  key={`parent-${g.groupKey}`}
                                  className={`border-b border-[#f1f5f9] dark:border-[#1e293b] divide-x divide-[#f1f5f9] dark:divide-[#1e293b] whitespace-nowrap cursor-pointer transition-colors bg-[#fafbff] dark:bg-[#10141f] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 ${_isFirstOfCompanyParent
                                      ? "border-t-2 border-t-[#e2e8f0] dark:border-t-[#2d3348]"
                                      : ""
                                    }`}
                                  onClick={() =>
                                    setLoc(
                                      quotaDetailUrl(
                                        g.company,
                                        g.year,
                                        g.tin,
                                        g.mineralRows.find((r: any) => r._applicationId)
                                          ?._applicationId,
                                      ),
                                    )
                                  }
                                  data-testid={`parent-row-${g.groupKey}`}
                                >
                                  <td className="py-2.5 px-3 align-middle">
                                    {/* Parent-level checkbox toggles ALL
                                      mineral child rows in this group at
                                      once. Indeterminate when only some
                                      children are selected. */}
                                    {(() => {
                                      const childIds = g.mineralRows.map(
                                        (r: any) => r.id,
                                      );
                                      const allSelected =
                                        annualBulkSel.allSelectedAmong(childIds);
                                      const someSelected =
                                        annualBulkSel.someSelectedAmong(childIds);
                                      return (
                                        <BulkCheckbox
                                          checked={allSelected}
                                          indeterminate={
                                            !allSelected && someSelected
                                          }
                                          onChange={(c) => {
                                            if (c) {
                                              annualBulkSel.selectMany(childIds);
                                            } else {
                                              annualBulkSel.deselectMany(
                                                childIds,
                                              );
                                            }
                                          }}
                                          ariaLabel="ເລືອກທຸກແຮ່ໃນກຸ່ມນີ້"
                                          stopRowPropagation={true}
                                        />
                                      );
                                    })()}
                                  </td>
                                  <td className="py-2.5 px-3 text-xs text-[#94a3b8] tabular-nums">
                                    {_isFirstOfCompanyParent
                                      ? annualCompanyOrder.get(g.companyKey) ??
                                      "—"
                                      : ""}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {_isFirstOfCompanyParent ? (
                                      <div className="flex items-center gap-2">
                                        <CompanyAvatar
                                          src={
                                            companyLogoByKey.get(
                                              `tin:${String(g.tin || "").trim()}`,
                                            ) ||
                                            companyLogoByKey.get(
                                              `id:${String((g as any).companyId ?? "")}`,
                                            ) ||
                                            undefined
                                          }
                                          name={g.company}
                                          size={32}
                                        />
                                        <div className="flex flex-col gap-0.5 min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-[#1e293b] dark:text-white font-bold text-sm">
                                              {g.company}
                                            </span>
                                            {(() => {
                                              const gw = computeGroupWarning(
                                                g.mineralRows,
                                              );
                                              return renderWarnChip(gw, language, {
                                                count: gw.flagged,
                                              });
                                            })()}
                                            {g.isCarryover && (
                                              <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-md font-semibold bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]">
                                                ↻
                                                {g.sourceYear ?? ""}
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs text-[#94a3b8] font-mono">
                                              {g.tin
                                                ? `TIN: ${g.tin}`
                                                : language === "lo"
                                                  ? "ບໍ່ມີ"
                                                  : "N/A"}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2 pl-4 text-[#64748b] dark:text-[#94a3b8]">
                                        <span className="text-[#cbd5e1]">↳</span>
                                        <span className="text-xs font-semibold tabular-nums">
                                          {language === "lo" ? "ປີ" : "Year"}{" "}
                                          {g.year}
                                        </span>
                                        {/* Mineral chips moved to ແຮ່ທາດ
                                          column for the sub-row too. */}
                                      </div>
                                    )}
                                  </td>
                                  {annualColVis.year && (
                                    <td className="py-2.5 px-3">
                                      <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold bg-[#eef2ff] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] tabular-nums">
                                        {g.year || "—"}
                                      </span>
                                    </td>
                                  )}
                                  {annualColVis.mineral && (
                                    <td className="py-2.5 px-3">
                                      <div className="flex flex-wrap items-center gap-1">
                                        {g.mineralNames.map((m) => (
                                          <span
                                            key={m}
                                            className="inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#16192a] text-[#202020] dark:text-white border border-[#e2e8f0] dark:border-[#2d3348]"
                                          >
                                            <span
                                              className={`size-1.5 rounded-full ${mineralDotColor(m)}`}
                                            />
                                            {m}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                  )}
                                  {annualColVis.concession && (() => {
                                    const n = g.mineralRows.filter(
                                      (r: any) =>
                                        String((r as any).concessionName ?? r.concession ?? "").trim().length > 0,
                                    ).length;
                                    return (
                                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs italic">
                                        <CountBadge n={n} />
                                      </td>
                                    );
                                  })()}
                                  {/* Area column added alongside the split
                                      concession-name/area headers — the
                                      parent (group) row has no single area
                                      to show (mineral rows may differ), so
                                      it stays a placeholder like the name
                                      cell above. */}
                                  {annualColVis.concession && (
                                    <td className="py-2.5 px-3 text-right text-[#94a3b8] text-xs">
                                      —
                                    </td>
                                  )}
                                  {annualColVis.annualQuota && (() => {
                                    const n = g.mineralRows.filter(
                                      (r: any) => Number(r.annual) > 0,
                                    ).length;
                                    return (
                                      <td className="py-2.5 px-3 text-right">
                                        {n > 0 && (
                                          <span className="text-sm font-bold text-[#1e293b] dark:text-white tabular-nums">
                                            {g.annual.toLocaleString()}
                                          </span>
                                        )}
                                        {n > 0 && (
                                          <span className="text-[10px] text-[#94a3b8] ml-1">
                                            {g.unit}
                                          </span>
                                        )}
                                        <CountBadge n={n} />
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.salesPlanQty && (() => {
                                    const n = g.mineralRows.filter(
                                      (r: any) => Number(r.salesPlanQty) > 0,
                                    ).length;
                                    return (
                                      <td className="py-2.5 px-3 text-right">
                                        {n > 0 && (
                                          <span className="text-sm font-bold text-emerald-600 tabular-nums">
                                            {g.salesPlanQty.toLocaleString()}
                                          </span>
                                        )}
                                        <CountBadge n={n} tone="emerald" />
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.utilization && (
                                    <td className="py-2.5 px-3 w-[180px]">
                                      <div className="flex items-center gap-1.5">
                                        <div className="flex-1 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                          <div
                                            className="h-full rounded-full bg-[#7c3aed]"
                                            style={{
                                              width: `${Math.min(sumPct, 100)}%`,
                                            }}
                                          />
                                        </div>
                                        <span className="text-[10px] text-[#94a3b8] tabular-nums">
                                          {sumPct.toFixed(0)}%
                                        </span>
                                      </div>
                                    </td>
                                  )}
                                  {annualColVis.declaration && (() => {
                                    const n = g.mineralRows.filter(
                                      (r: any) => Number(r.declaration) > 0,
                                    ).length;
                                    return (
                                      <td className="py-2.5 px-3 text-right">
                                        {n > 0 && (
                                          <span className="text-sm font-bold text-[#7c3aed] tabular-nums">
                                            {sumDecl.toLocaleString()}
                                          </span>
                                        )}
                                        <CountBadge n={n} tone="violet" />
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.transport && (() => {
                                    // Aggregate Movement: APPROVED-to-move
                                    // (declared/sold) vs PHYSICALLY MOVED
                                    // (transport). Not-moved = sold − moved.
                                    const sold = Number(g.declaration) || 0;
                                    const moved = Number(g.transport) || 0;
                                    const notMoved = Math.max(0, sold - moved);
                                    const pct =
                                      sold > 0
                                        ? Math.min(100, (moved / sold) * 100)
                                        : 0;
                                    const gw = computeGroupWarning(
                                      g.mineralRows,
                                    );
                                    if (sold <= 0 && moved <= 0) {
                                      return (
                                        <td className="py-2.5 px-3 text-right text-[#cbd5e1] text-xs">
                                          —
                                        </td>
                                      );
                                    }
                                    return (
                                      <td className="py-2.5 px-3 min-w-[150px]">
                                        <div className="flex flex-col items-end gap-1">
                                          <div className="flex items-center gap-1.5">
                                            {renderWarnChip(
                                              gw,
                                              language,
                                              {
                                                count: gw.flagged,
                                                compact: true,
                                              },
                                            )}
                                            <span className="text-xs font-bold text-[#0284c7] dark:text-[#38bdf8] tabular-nums">
                                              {moved.toLocaleString()}
                                            </span>
                                            <span className="text-[9px] text-[#94a3b8]">
                                              / {sold.toLocaleString()}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 w-full justify-end">
                                            <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                              <div
                                                className="h-full rounded-full bg-[#0284c7]"
                                                style={{ width: `${pct}%` }}
                                              />
                                            </div>
                                            <span className="text-[10px] text-[#94a3b8] tabular-nums">
                                              {pct.toFixed(0)}%
                                            </span>
                                          </div>
                                          {notMoved > 0 && (
                                            <span className="text-[9px] text-amber-600 dark:text-amber-400 tabular-nums">
                                              {language === "lo"
                                                ? "ຍັງບໍ່ເຄື່ອນຍ້າຍ:"
                                                : "Not moved:"}{" "}
                                              {notMoved.toLocaleString()}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.origin && (() => {
                                    const n = g.mineralRows.filter(
                                      (r: any) =>
                                        Number(r.originTruckCount ?? 0) > 0,
                                    ).length;
                                    return (
                                      <td className="py-2.5 px-3 text-right text-[#cbd5e1] text-xs">
                                        <CountBadge n={n} />
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.destination && (() => {
                                    const n = g.mineralRows.filter(
                                      (r: any) =>
                                        Number(r.destArrivedCount ?? 0) > 0,
                                    ).length;
                                    return (
                                      <td className="py-2.5 px-3 text-right text-[#cbd5e1] text-xs">
                                        <CountBadge n={n} />
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.approvalStatus && (
                                    <td className="py-2.5 px-3 text-center">
                                      <ApprovalBadge
                                        status={g.approval}
                                        lang={language}
                                      />
                                    </td>
                                  )}
                                  {(() => {
                                    // lastUpdated is alwaysVisible —
                                    // pick the most recent timestamp
                                    // across the group's mineral rows
                                    // so editing one mineral surfaces
                                    // in the group's last-updated cell.
                                    // Falls back to _sortTimestamp (set
                                    // by the backend from plan.created_at)
                                    // and then to certDate/agreementDate
                                    // so we get SOMETHING for legacy rows
                                    // that don't carry updated_at yet.
                                    const ts = g.mineralRows.reduce(
                                      (latest: number, r: any) => {
                                        const raw =
                                          r.updatedAt ??
                                          r.updated_at ??
                                          r.createdAt ??
                                          r.created_at ??
                                          r._sortTimestamp ??
                                          r.certDate ??
                                          r.cert_date ??
                                          r.agreementDate ??
                                          r.agreement_date ??
                                          0;
                                        const t = typeof raw === "number"
                                          ? raw
                                          : new Date(raw).getTime();
                                        return Number.isFinite(t) && t > latest
                                          ? t
                                          : latest;
                                      },
                                      0,
                                    );
                                    const parts = splitLastUpdated(ts > 0 ? ts : null);
                                    return (
                                      <td className="py-2.5 px-3 text-xs text-[#64748b] whitespace-nowrap">
                                        <div className="flex flex-col leading-tight">
                                          <span className="font-medium text-[#475569] dark:text-[#cbd5e1]">{parts.date}</span>
                                          {parts.time && (
                                            <span className="text-[10px] text-[#94a3b8] tabular-nums">{parts.time}</span>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })()}
                                  <td
                                    className="sticky right-0 z-10 bg-inherit py-2.5 px-3 shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex items-center justify-center gap-1">
                                      <RowActionsMenu
                                        onView={() => {
                                          setLoc(
                                            quotaDetailUrl(
                                              g.company,
                                              g.year,
                                              g.tin,
                                              g.mineralRows.find(
                                                (r: any) => r._applicationId,
                                              )?._applicationId,
                                            ),
                                          );
                                        }}
                                        onEdit={() => {
                                          // Open the annual-quota create form in
                                          // edit mode in a new tab, mirroring
                                          // the salesPlan pattern. The form
                                          // reads editCompany/editYear/editTin
                                          // from query params on mount.
                                          window.open(
                                            `/quota-management/create-annual?editCompany=${encodeURIComponent(g.company || "")}&editYear=${encodeURIComponent(g.year ?? new Date().getFullYear())}&editTin=${encodeURIComponent(g.tin || "")}&tab=annualQuota`,
                                            "_blank",
                                            "noopener,noreferrer",
                                          );
                                        }}
                                        onDelete={async () => {
                                          // Group-header delete sweeps every
                                          // mineral row belonging to this
                                          // (company + year). Each row has a
                                          // positive quota_plans.id; the
                                          // shared helper handles the
                                          // confirm + invalidate.
                                          const ids = g.mineralRows
                                            .map((r: any) => Number(r.id))
                                            .filter(
                                              (n: number) =>
                                                Number.isFinite(n) && n > 0,
                                            );
                                          if (ids.length === 0) {
                                            toast({
                                              variant: "destructive",
                                              title: "ບໍ່ສາມາດລຶບໄດ້",
                                              description:
                                                "ບໍ່ມີລາຍການ DB ສຳລັບກຸ່ມນີ້",
                                            });
                                            return;
                                          }
                                          if (
                                            !window.confirm(
                                              `ຢືນຢັນການລຶບແຜນໂຄຕ້າ ${formatNumber(ids.length)} ລາຍການຂອງ ${g.company}?`,
                                            )
                                          )
                                            return;
                                          for (const id of ids) {
                                            await fetch(
                                              `/api/quota-plans/${id}`,
                                              {
                                                method: "DELETE",
                                                credentials: "include",
                                              },
                                            ).catch(() => {});
                                          }
                                          await queryClient.invalidateQueries({
                                            queryKey: ["/api/quota-summary"],
                                          });
                                          await queryClient.invalidateQueries({
                                            queryKey: ["/api/quota-plans"],
                                          });
                                          await queryClient.invalidateQueries({
                                            queryKey: ["/api/quota-sales"],
                                          });
                                          toast({
                                            variant: "success",
                                            title: "ລຶບສຳເລັດ",
                                            description: `${formatNumber(ids.length)} ລາຍການ`,
                                          });
                                        }}
                                        isAdmin={isAdmin}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              );
                            }
                            // For "single" + "child" items, fall through to
                            // the existing per-mineral row render below.
                            const row = __item.row;
                            const index = __idx;
                            const _isChildRow = __item.kind === "child";
                            const _ck = companyKeyOf(row);
                            // First-of-company applies only to "single"
                            // rows (children always inherit company info
                            // from their parent above). When the previous
                            // visible item already belongs to the same
                            // company, suppress the company header.
                            const _prev =
                              __idx > 0 ? annualRenderRows[__idx - 1] : null;
                            const _prevCk = _prev
                              ? _prev.kind === "parent"
                                ? (_prev as any).group.companyKey
                                : companyKeyOf((_prev as any).row)
                              : null;
                            const _isFirstOfCompany =
                              !_isChildRow && _prevCk !== _ck;
                            const _meta = annualCompanyMeta.get(_ck);
                            const _historyExpanded =
                              expandedHistoryCompanies.has(_ck);
                            const _hiddenYearsCount = _meta?.hasHistory
                              ? _meta.allYears.filter(
                                (y) => y !== CURRENT_WORKING_YEAR,
                              ).length
                              : 0;
                            // Pull the sales-plan total from `salesPlans`
                            // (the same array the "ແຜນການຈຳໜ່າຍ" tab
                            // renders) so both tabs always agree. Year is
                            // part of the lookup key, so each annual-quota
                            // row only sums its own year's sales plans.
                            // Fall back to the API summary's value when the
                            // override map has no entry for this row.
                            const mineralKey = normalizeQuotaMineralLookupValue(
                              row.mineral,
                            );
                            const companyId = Number(row.companyId);
                            const yearRaw = Number((row as any).year);
                            const yearKey =
                              Number.isFinite(yearRaw) && yearRaw > 0
                                ? yearRaw
                                : "";
                            const overrideQty =
                              (Number.isFinite(companyId) && companyId > 0
                                ? salesPlanQtyByKey.get(
                                  `company:${companyId}|mineral:${mineralKey}|year:${yearKey}`,
                                )
                                : undefined) ??
                              salesPlanQtyByKey.get(
                                `tin:${normalizeQuotaLookupValue(row.tin)}|mineral:${mineralKey}|year:${yearKey}`,
                              ) ??
                              salesPlanQtyByKey.get(
                                `name:${normalizeQuotaLookupValue(row.company)}|mineral:${mineralKey}|year:${yearKey}`,
                              );
                            const salesBaseQty = Math.max(
                              overrideQty ?? row.salesPlanQty ?? 0,
                              0,
                            );
                            const rem = salesBaseQty - (row.declaration ?? 0);

                            // ── Origin / Destination stats from /transport-manifest ──
                            // Inject truck count + loaded qty into the row
                            // so the "ຕົ້ນທາງ" / "ປາຍທາງ" cells can read them.
                            // Destination only counts manifests the
                            // checkpoint officer has confirmed.
                            const lookupKey = `name:${normalizeQuotaLookupValue(row.company)}|mineral:${mineralKey}|year:${yearKey}`;
                            const originStats = originStatsByKey.get(lookupKey);
                            if (originStats) {
                              (row as any).originTruckCount =
                                originStats.truckCount;
                              (row as any).originLoadedQty =
                                originStats.loadedQty;
                            }
                            const destStats = destStatsByKey.get(lookupKey);
                            if (destStats) {
                              (row as any).destArrivedCount =
                                destStats.arrivedCount;
                              (row as any).destArrivedQty =
                                destStats.arrivedQty;
                            }
                            const isRowSelected = annualBulkSel.isSelected(row.id);
                            // ── Carryover row tint + indigo border-left to
                            // visually anchor a company group on the page.
                            const _rowBg = isRowSelected
                              ? "bg-[#eef2ff]/60 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                              : "hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]";
                            // Determine total column count for the header
                            // colSpan. Most columns are toggleable via
                            // annualColVis; checkbox + index + company are
                            // always visible. We over-estimate slightly to
                            // avoid layout glitches on very narrow viewports.
                            const _totalCols = 14;
                            return (
                              <Fragment key={`grp-${row.id}`}>
                                <tr
                                  key={row.id}
                                  className={`border-b border-[#f1f5f9] dark:border-[#1e293b] divide-x divide-[#f1f5f9] dark:divide-[#1e293b] whitespace-nowrap bg-white dark:bg-[#0f1117] transition-colors cursor-pointer ${_isFirstOfCompany
                                      ? "border-t-2 border-t-[#e2e8f0] dark:border-t-[#2d3348]"
                                      : ""
                                    } ${Number((row as any).year) === CURRENT_WORKING_YEAR
                                      ? ""
                                      : "bg-[#f8fafc] dark:bg-[#10141f]"
                                    } ${_rowBg}`}
                                  onClick={() =>
                                    setLoc(
                                      quotaDetailUrl(
                                        (row as any).company,
                                        (row as any).year,
                                        (row as any).tin,
                                        (row as any)._applicationId,
                                      ),
                                    )
                                  }
                                  data-testid={`row-annual-${row.id}`}
                                >
                                  <td
                                    className="py-3 px-3 align-middle"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <BulkCheckbox
                                      checked={isRowSelected}
                                      onChange={() =>
                                        annualBulkSel.toggle(row.id)
                                      }
                                      ariaLabel="ເລືອກລາຍການນີ້"
                                      stopRowPropagation={true}
                                    />
                                  </td>
                                  <td className="py-3 px-3 text-xs text-[#94a3b8] tabular-nums">
                                    {/* Index counts companies (not rows). Sub
                                    rows of the same company show empty so
                                    the hierarchy reads cleaner. */}
                                    {_isFirstOfCompany
                                      ? annualCompanyOrder.get(_ck) ?? "—"
                                      : ""}
                                  </td>
                                  <td
                                    className={`py-3 px-3 ${_isChildRow ? "pl-10" : ""}`}
                                  >
                                    {_isChildRow ? (
                                      // Child row of a multi-mineral parent.
                                      // Indent deeper + tree guide line so
                                      // hierarchy reads as "this is a child
                                      // of the parent above". The container
                                      // uses pl-5 so the absolute-positioned
                                      // horizontal connector (w-3 = 12px)
                                      // sits in a dedicated gutter and never
                                      // overlaps the mineral text.
                                      <div className="flex items-center gap-2 pl-5 text-[#475569] dark:text-[#94a3b8] relative">
                                        <span className="absolute left-0 top-0 bottom-0 w-px bg-[#e2e8f0] dark:bg-[#2d3348]" />
                                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-3 h-px bg-[#e2e8f0] dark:bg-[#2d3348]" />
                                        <span className="text-xs font-semibold text-[#1e293b] dark:text-white">
                                          {row.mineral}
                                        </span>
                                      </div>
                                    ) : _isFirstOfCompany ? (
                                      <div className="flex items-center gap-2">
                                        <CompanyAvatar
                                          src={
                                            companyLogoByKey.get(
                                              `tin:${String(row.tin || "").trim()}`,
                                            ) ||
                                            companyLogoByKey.get(
                                              `id:${String((row as any).companyId ?? "")}`,
                                            ) ||
                                            undefined
                                          }
                                          name={row.company}
                                          size={32}
                                        />
                                        <div className="flex flex-col gap-0.5 min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-[#1e293b] dark:text-white font-medium text-sm">
                                              {row.company}
                                            </span>
                                            {renderWarnChip(
                                              computeRowWarning(row),
                                              language,
                                            )}
                                            {(row as any).isCarryover ? (
                                              <span
                                                className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-md font-semibold bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]"
                                                title={
                                                  (row as any).sourceYear
                                                    ? `ຍ້າຍຍອດຈາກປີ ${(row as any).sourceYear}`
                                                    : "Carryover"
                                                }
                                                data-testid={`badge-carryover-${row.id}`}
                                              >
                                                ↻ {language === "lo" ? "ຍ້າຍຈາກ" : "From"}{" "}
                                                {(row as any).sourceYear ?? "—"}
                                              </span>
                                            ) : null}
                                          </div>
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs text-[#94a3b8] font-mono">
                                              {row.tin
                                                ? `TIN: ${row.tin}`
                                                : language === "lo"
                                                  ? "ບໍ່ມີ"
                                                  : "N/A"}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      // Subsequent rows of the same company:
                                      // hide name + TIN, render an indent +
                                      // year label so the user reads it as a
                                      // child of the company above.
                                      <div className="flex items-center gap-2 pl-4 text-[#64748b] dark:text-[#94a3b8]">
                                        <span className="text-[#cbd5e1]">↳</span>
                                        <span className="text-xs font-semibold tabular-nums">
                                          {language === "lo" ? "ປີ" : "Year"}{" "}
                                          {row.year ?? "—"}
                                        </span>
                                        {(row as any).isCarryover && (
                                          <span
                                            className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-md font-semibold bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]"
                                          >
                                            ↻{" "}
                                            {(row as any).sourceYear ?? "—"}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  {annualColVis.year && (
                                    <td className="py-3 px-3">
                                      <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold bg-[#eef2ff] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] tabular-nums">
                                        {(row as any).year || "—"}
                                      </span>
                                    </td>
                                  )}
                                  {annualColVis.mineral && (
                                    <td className="py-3 px-3">
                                      {row.mineral ? (
                                        <span className="inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#16192a] text-[#202020] dark:text-white border border-[#e2e8f0] dark:border-[#2d3348]">
                                          <span
                                            className={`size-1.5 rounded-full ${mineralDotColor(row.mineral)}`}
                                          />
                                          {row.mineral}
                                        </span>
                                      ) : (
                                        <span className="text-[#94a3b8] text-xs">—</span>
                                      )}
                                    </td>
                                  )}
                                  {/* Identity cell cloned from the portal's
                                      quota-management table: icon badge +
                                      project name, company name and TIN
                                      stacked underneath. Area moved to its
                                      own trailing column below. */}
                                  {annualColVis.concession && (
                                    <td className="py-3 px-3" style={{ minWidth: 220 }}>
                                      {(() => {
                                        const name = String(
                                          (row as any).concessionName || "",
                                        ).trim();
                                        if (!name) {
                                          return <span className="text-[#cbd5e1] text-xs">—</span>;
                                        }
                                        return (
                                          <div className="flex items-center gap-2.5">
                                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] text-[#4f46e5] dark:text-[#a5b4fc]">
                                              <Building2Icon className="size-[18px]" />
                                            </span>
                                            <div className="min-w-0">
                                              <div className="font-semibold text-[#1e293b] dark:text-white leading-snug truncate">
                                                {name}
                                              </div>
                                              {(row as any).company && (
                                                <div className="text-[12px] leading-tight text-[#64748b] dark:text-[#94a3b8] truncate">
                                                  {(row as any).company}
                                                </div>
                                              )}
                                              {(row as any).tin && (
                                                <div className="font-mono text-[11px] text-[#94a3b8]">
                                                  TIN: {(row as any).tin}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })()}
                                    </td>
                                  )}
                                  {annualColVis.concession && (() => {
                                    const areaNum = Number(row.concession);
                                    return (
                                      <td className="py-3 px-3 text-right text-xs text-[#475569] dark:text-[#cbd5e1]">
                                        {Number.isFinite(areaNum) && areaNum > 0 ? (
                                          <span className="tabular-nums">{areaNum.toLocaleString()}</span>
                                        ) : (
                                          <span className="text-[#cbd5e1]">—</span>
                                        )}
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.annualQuota && (() => {
                                    const annual = Number(row.annual) || 0;
                                    const used = Number(row.used) || 0;
                                    const pct =
                                      annual > 0
                                        ? Math.min(100, (used / annual) * 100)
                                        : 0;
                                    const isOver = used > annual && annual > 0;
                                    // Quota Status colour keys off REMAINING %
                                    // (green = healthy headroom, yellow =
                                    // running low, red = nearly/over used).
                                    //   remaining > 30%  → green
                                    //   remaining 10–30% → yellow
                                    //   remaining < 10%  → red (or over)
                                    const barColor = isOver
                                      ? "#dc2626"
                                      : pct >= 90
                                        ? "#dc2626"
                                        : pct >= 70
                                          ? "#f59e0b"
                                          : "#16a34a";
                                    const unit = getQuotaDisplayUnit(
                                      row.unit,
                                      language,
                                    );
                                    // No quota plan in DB → render "0" with
                                    // a flat (empty) progress bar so the
                                    // column shape stays consistent. The
                                    // value comes straight from
                                    // `quota_plans.plan_amount`; if no row
                                    // exists for this company+mineral+year,
                                    // the API returns 0.
                                    if (annual <= 0) {
                                      return (
                                        <td
                                          className="py-3 px-3 text-right min-w-[170px]"
                                          data-testid={`annual-quota-zero-${row.id}`}
                                        >
                                          <div className="flex flex-col items-end gap-1">
                                            <span className="text-sm font-bold text-[#94a3b8] dark:text-[#64748b] tabular-nums">
                                              0
                                              <span className="text-[10px] text-[#cbd5e1] ml-1 font-normal">
                                                {unit}
                                              </span>
                                            </span>
                                            <div className="flex items-center gap-1.5 w-full justify-end">
                                              <div className="w-20 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden" />
                                              <span className="text-[10px] tabular-nums text-[#cbd5e1]">
                                                0%
                                              </span>
                                            </div>
                                          </div>
                                        </td>
                                      );
                                    }
                                    return (
                                      <td className="py-3 px-3 text-right min-w-[170px]">
                                        <div className="flex flex-col items-end gap-1">
                                          <span className="text-sm font-bold text-[#1e293b] dark:text-white tabular-nums">
                                            {annual.toLocaleString()}
                                            <span className="text-[10px] text-[#94a3b8] ml-1 font-normal">
                                              {unit}
                                            </span>
                                          </span>
                                          {annual > 0 && (
                                            <div className="flex items-center gap-1.5 w-full justify-end">
                                              <div className="w-20 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                                <div
                                                  className="h-full rounded-full"
                                                  style={{
                                                    width: `${pct}%`,
                                                    background: barColor,
                                                  }}
                                                />
                                              </div>
                                              <span
                                                className="text-[10px] tabular-nums font-medium"
                                                style={{ color: barColor }}
                                              >
                                                {pct.toFixed(0)}%
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })()}
                                  {annualColVis.salesPlanQty &&
                                    (() => {
                                      const annualGate = Number(row.annual) || 0;
                                      const isOrphanSales =
                                        (row as any).source === "orphan-sales";
                                      // `salesBaseQty` already resolves the sales
                                      // plan via salesPlanQtyByKey (companyId →
                                      // tin → name, + mineral + year) and falls
                                      // back to row.salesPlanQty. Resolve it
                                      // BEFORE the empty-state gate so a company
                                      // that has a sales plan but no annual quota
                                      // yet (annual = 0, not an orphan row) still
                                      // surfaces its plan instead of "—". The old
                                      // gate hid the column on every annual=0 row,
                                      // which dropped the link to the Sales Plan
                                      // tab for those companies.
                                      const spQty = salesBaseQty;
                                      if (
                                        annualGate <= 0 &&
                                        spQty <= 0 &&
                                        !isOrphanSales
                                      ) {
                                        return (
                                          <td className="py-3 px-3 text-right text-[#cbd5e1]">
                                            —
                                          </td>
                                        );
                                      }
                                      const declared = row.declaration ?? 0;
                                      const remaining = Math.max(
                                        0,
                                        spQty - declared,
                                      );
                                      const salesPlanUnit = getQuotaDisplayUnit(
                                        row.unit,
                                        language,
                                      );
                                      // Look up carryover qty for this row's
                                      // (company, mineral, year). Same key
                                      // priority order as salesPlanQtyByKey
                                      // (companyId → tin → name).
                                      const carryoverEntry =
                                        (Number.isFinite(companyId) && companyId > 0
                                          ? salesPlanCarryoverQtyByKey.get(
                                            `company:${companyId}|mineral:${mineralKey}|year:${yearKey}`,
                                          )
                                          : undefined) ??
                                        salesPlanCarryoverQtyByKey.get(
                                          `tin:${normalizeQuotaLookupValue(row.tin)}|mineral:${mineralKey}|year:${yearKey}`,
                                        ) ??
                                        salesPlanCarryoverQtyByKey.get(
                                          `name:${normalizeQuotaLookupValue(row.company)}|mineral:${mineralKey}|year:${yearKey}`,
                                        );
                                      const carryoverQty = carryoverEntry?.qty ?? 0;
                                      return (
                                        <td className="py-3 px-3 text-right">
                                          <div className="flex flex-col items-end gap-0.5">
                                            <span>
                                              <span className="text-sm font-bold text-emerald-600 tabular-nums">
                                                {spQty > 0
                                                  ? spQty.toLocaleString()
                                                  : "—"}
                                              </span>
                                              {spQty > 0 && (
                                                <span className="text-[10px] text-[#94a3b8] ml-1">
                                                  {salesPlanUnit}
                                                </span>
                                              )}
                                            </span>
                                            {spQty > 0 && (
                                              <span className="text-[10px] text-[#64748b] tabular-nums">
                                                {language === "lo"
                                                  ? "ຄົງເຫຼືອ:"
                                                  : "Remaining:"}{" "}
                                                <span
                                                  className={`font-semibold ${remaining <= 0
                                                      ? "text-red-500"
                                                      : "text-[#16a34a]"
                                                    }`}
                                                >
                                                  {remaining.toLocaleString()}
                                                </span>
                                              </span>
                                            )}
                                            {carryoverQty > 0 && (
                                              <span
                                                className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded-md bg-[#fef3c7] text-[#92400e] dark:bg-[#3f2d05] dark:text-[#fcd34d] text-[9px] font-bold tabular-nums"
                                                title={
                                                  language === "lo"
                                                    ? `ສ່ວນທີ່ໂອນມາຈາກປີ ${carryoverEntry?.sourceYear ?? "ກ່ອນ"}`
                                                    : `Carried from ${carryoverEntry?.sourceYear ?? "previous year"}`
                                                }
                                              >
                                                {language === "lo"
                                                  ? `ໂອນຈາກ ${carryoverEntry?.sourceYear ?? ""}`
                                                  : `Carried from ${carryoverEntry?.sourceYear ?? ""}`}
                                                : {carryoverQty.toLocaleString()}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                      );
                                    })()}
                                  {annualColVis.utilization &&
                                    (() => {
                                      // The column header label is "ອັດຕາການໃຊ້
                                      // ແຜນຈຳໜ່າຍ" — the *sales plan* utilization
                                      // rate. The previous gate (`row.annual <= 0`)
                                      // hid this whenever the company had no
                                      // formal annual quota approved yet, even if
                                      // they had a real sales plan + declared tons
                                      // (the common shape today). We now require
                                      // EITHER an annual quota OR a sales plan as
                                      // the denominator basis — matches the column
                                      // definition on line 1313 + the flow the
                                      // product owner described (approve calc →
                                      // declaration ↑ → utilization = decl / plan).
                                      const annualGate = Number(row.annual) || 0;
                                      if (annualGate <= 0 && salesBaseQty <= 0) {
                                        return (
                                          <td className="py-3 px-3 w-[180px] text-[#cbd5e1] text-xs">
                                            —
                                          </td>
                                        );
                                      }
                                      const usePct =
                                        salesBaseQty > 0
                                          ? ((row.declaration ?? 0) / salesBaseQty) *
                                          100
                                          : 0;
                                      return (
                                        <td className="py-3 px-3 w-[180px]">
                                          <QuotaProgressBar
                                            allocated={salesBaseQty}
                                            used={row.declaration ?? 0}
                                            lang={language}
                                            unit={row.unit}
                                          />
                                          {usePct >= 100 && (
                                            <span className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-600 border border-red-200 ">
                                              ⛔ ໂຄຕ້າໝົດ
                                            </span>
                                          )}
                                          {usePct >= 90 && usePct < 100 && (
                                            <span className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-600 border border-orange-200 ">
                                              ⚠ ໃກ້ຈະໝົດ
                                            </span>
                                          )}
                                        </td>
                                      );
                                    })()}
                                  {annualColVis.declaration &&
                                    (() => {
                                      // Show the declaration cell whenever the row
                                      // has ANY activity — sales plan, annual quota,
                                      // or declared tons from approved calcs. The
                                      // old `annual > 0` gate hid declared tons on
                                      // rows that only had a sales plan + approved
                                      // calc (no formal annual quota), which is the
                                      // exact shape of carryover + first-year calcs.
                                      const hasActivity =
                                        salesBaseQty > 0 ||
                                        (Number(row.annual) || 0) > 0 ||
                                        (row.declaration ?? 0) > 0;
                                      if (!hasActivity) {
                                        return (
                                          <td className="py-3 px-3 text-right text-[#cbd5e1]">
                                            —
                                          </td>
                                        );
                                      }
                                      const decl = row.declaration ?? 0;
                                      const pct =
                                        salesBaseQty > 0
                                          ? (decl / salesBaseQty) * 100
                                          : 0;
                                      // Count individual declaration records
                                      // backing this aggregated total. Lets us
                                      // hint multi-transaction in the cell so
                                      // admins know to drill in via the drawer.
                                      const _ckLookup = normalizeQuotaLookupValue(
                                        row.company,
                                      );
                                      const _mkLookup = normalizeQuotaMineralLookupValue(
                                        row.mineral,
                                      );
                                      const _rowYear =
                                        Number((row as any).year) || 0;
                                      const txCount = declsMsd.filter((d) => {
                                        if (
                                          normalizeQuotaLookupValue(d.company) !==
                                          _ckLookup
                                        )
                                          return false;
                                        if (
                                          normalizeQuotaMineralLookupValue(
                                            d.mineral,
                                          ) !== _mkLookup
                                        )
                                          return false;
                                        const dy = Number(
                                          String(d.date ?? "").slice(0, 4),
                                        );
                                        return dy === _rowYear;
                                      }).length;
                                      return (
                                        <td className="py-3 px-3 text-right">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setAnnualDrawer({
                                                company: row.company,
                                                companyEn:
                                                  row.companyEn ?? row.company,
                                                companyId:
                                                  Number(row.companyId) || null,
                                                tin: row.tin ?? "",
                                                mineral: row.mineral,
                                                mineralEn:
                                                  row.mineralEn ?? row.mineral,
                                                year: _rowYear,
                                                salesPlanQty: salesBaseQty,
                                                declaration: decl,
                                                unit: row.unit ?? "ໂຕນ",
                                              });
                                            }}
                                            className="inline-flex flex-col items-end gap-0.5 hover:bg-[#f3e8ff] dark:hover:bg-[#3b1d7a]/40 rounded-md px-1.5 py-1 transition-colors group"
                                            data-testid={`open-decl-drawer-${row.id}`}
                                            title={
                                              language === "lo"
                                                ? `ກົດເພື່ອເບິ່ງ ${txCount} ໃບແຈ້ງຈຳໜ່າຍ`
                                                : `View ${txCount} declaration record(s)`
                                            }
                                          >
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-xs font-semibold text-[#7c3aed] group-hover:underline tabular-nums">
                                                {decl.toLocaleString()}
                                              </span>
                                              {txCount > 1 && (
                                                <span
                                                  className="inline-flex items-center justify-center min-w-[20px] h-4 px-1 rounded-full bg-[#7c3aed] text-white text-[9px] font-bold tabular-nums"
                                                  data-testid={`tx-count-${row.id}`}
                                                >
                                                  ×{formatNumber(txCount)}
                                                </span>
                                              )}
                                            </div>
                                            <div className="flex items-center gap-1 justify-end">
                                              <div className="w-14 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                                <div
                                                  className="h-full rounded-full bg-[#7c3aed]"
                                                  style={{
                                                    width: `${Math.min(pct, 100)}%`,
                                                  }}
                                                />
                                              </div>
                                              <span className="text-[10px] text-[#94a3b8]">
                                                {pct.toFixed(0)}%
                                              </span>
                                            </div>
                                            {txCount > 1 && (
                                              <span className="text-[9px] text-[#7c3aed]/70 group-hover:text-[#7c3aed] font-medium">
                                                {language === "lo"
                                                  ? `${formatNumber(txCount)} ລາຍການ • ກົດເບິ່ງ`
                                                  : `${txCount} txns • Click for details`}
                                              </span>
                                            )}
                                          </button>
                                        </td>
                                      );
                                    })()}
                                  {annualColVis.transport &&
                                    (() => {
                                      // Movement = APPROVED-to-move (declared/
                                      // sold tons that cleared tax) vs PHYSICALLY
                                      // MOVED (transport tons). Not-moved =
                                      // sold − moved. A ⚠️ chip surfaces when the
                                      // cross-module check flags this mineral
                                      // (moved < 70% of sold, or a >30-day-old
                                      // sale still un-moved).
                                      const w = computeRowWarning(row);
                                      const hasActivity =
                                        salesBaseQty > 0 ||
                                        (Number(row.annual) || 0) > 0 ||
                                        w.sold > 0 ||
                                        w.moved > 0;
                                      if (!hasActivity) {
                                        return (
                                          <td className="py-3 px-3 text-right text-[#cbd5e1]">
                                            —
                                          </td>
                                        );
                                      }
                                      const unit = getQuotaDisplayUnit(
                                        row.unit,
                                        language,
                                      );
                                      const pct =
                                        w.sold > 0
                                          ? Math.min(
                                              100,
                                              (w.moved / w.sold) * 100,
                                            )
                                          : 0;
                                      return (
                                        <td className="py-3 px-3 min-w-[150px]">
                                          <div className="flex flex-col items-end gap-1">
                                            <div className="flex items-center gap-1.5">
                                              {renderWarnChip(
                                                w,
                                                language,
                                                { compact: true },
                                              )}
                                              <span className="text-xs font-bold text-[#0284c7] dark:text-[#38bdf8] tabular-nums">
                                                {w.moved.toLocaleString()}
                                              </span>
                                              {w.sold > 0 && (
                                                <span className="text-[9px] text-[#94a3b8]">
                                                  / {w.sold.toLocaleString()}{" "}
                                                  {unit}
                                                </span>
                                              )}
                                            </div>
                                            {w.sold > 0 && (
                                              <div className="flex items-center gap-1.5 w-full justify-end">
                                                <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                                  <div
                                                    className={`h-full rounded-full ${
                                                      w.warning
                                                        ? "bg-amber-500"
                                                        : "bg-[#0284c7]"
                                                    }`}
                                                    style={{ width: `${pct}%` }}
                                                  />
                                                </div>
                                                <span className="text-[10px] text-[#94a3b8] tabular-nums">
                                                  {pct.toFixed(0)}%
                                                </span>
                                              </div>
                                            )}
                                            {w.notMoved > 0 && (
                                              <span
                                                className={`text-[9px] tabular-nums ${
                                                  w.warning
                                                    ? "text-amber-600 dark:text-amber-400 font-semibold"
                                                    : "text-[#94a3b8]"
                                                }`}
                                                title={
                                                  w.timeLagFlag
                                                    ? language === "lo"
                                                      ? `ຄ້າງ ${w.ageDays} ວັນ`
                                                      : `${w.ageDays} days old`
                                                    : undefined
                                                }
                                              >
                                                {language === "lo"
                                                  ? "ຍັງບໍ່ເຄື່ອນຍ້າຍ:"
                                                  : "Not moved:"}{" "}
                                                {w.notMoved.toLocaleString()}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                      );
                                    })()}
                                  {annualColVis.origin &&
                                    (() => {
                                      // Origin = trucks dispatched + qty loaded
                                      // at the mining site. Until logistics
                                      // module ships, derive from row.transport
                                      // (which counts permits already issued).
                                      const truckCount = (row as any)
                                        .originTruckCount ?? 0;
                                      const loadedQty =
                                        (row as any).originLoadedQty ??
                                        row.transport ??
                                        0;
                                      const unit = getQuotaDisplayUnit(
                                        row.unit,
                                        language,
                                      );
                                      if (truckCount === 0 && loadedQty === 0) {
                                        return (
                                          <td className="py-3 px-3 text-right text-[#cbd5e1] text-xs">
                                            —
                                          </td>
                                        );
                                      }
                                      // Cell becomes a click target ONLY when
                                      // we actually have manifests to show
                                      // (truckCount > 0 from the manifest
                                      // pipeline). The legacy fallback path
                                      // (loadedQty from row.transport without
                                      // truckCount) stays read-only because
                                      // there are no manifest records to
                                      // drill into.
                                      const canDrillIn = truckCount > 0;
                                      const cellInner = (
                                        <div className="flex flex-col items-end gap-0.5">
                                          <span className="text-xs font-semibold text-[#0f172a] dark:text-white tabular-nums">
                                            {truckCount > 0
                                              ? `${truckCount} ${language === "lo" ? "ຄັນ" : "trucks"}`
                                              : "—"}
                                          </span>
                                          <span className="text-[10px] text-[#0284c7] tabular-nums">
                                            {loadedQty.toLocaleString()} {unit}
                                          </span>
                                        </div>
                                      );
                                      if (!canDrillIn) {
                                        return (
                                          <td className="py-3 px-3 text-right">
                                            {cellInner}
                                          </td>
                                        );
                                      }
                                      return (
                                        <td className="py-3 px-3 text-right">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setOriginDetailKey({
                                                key: lookupKey,
                                                company: row.company,
                                                mineral: row.mineral,
                                              })
                                            }
                                            className="inline-flex items-end justify-end ml-auto rounded-md hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] px-1.5 py-1 transition-colors group"
                                            data-testid={`origin-detail-${row.id}`}
                                            aria-label={
                                              language === "lo"
                                                ? "ເບິ່ງລາຍລະອຽດລົດ"
                                                : "View truck details"
                                            }
                                          >
                                            <div className="flex flex-col items-end gap-0.5 group-hover:underline">
                                              <span className="text-xs font-semibold text-[#0284c7] dark:text-[#38bdf8] tabular-nums">
                                                {formatNumber(truckCount)}{" "}
                                                {language === "lo" ? "ຄັນ" : "trucks"}
                                              </span>
                                              <span className="text-[10px] text-[#0284c7] tabular-nums">
                                                {loadedQty.toLocaleString()} {unit}
                                              </span>
                                            </div>
                                          </button>
                                        </td>
                                      );
                                    })()}
                                  {annualColVis.destination &&
                                    (() => {
                                      // Destination = trucks confirmed at the
                                      // border post + their declared weight.
                                      // Both come from manifests with status
                                      // === "completed" (officer-approved on
                                      // /checkpoint-officer). Falls back to
                                      // row.used if the manifest pipeline has
                                      // no data yet, so legacy quotas don't
                                      // show "—" forever.
                                      const arrivedCount =
                                        (row as any).destArrivedCount ?? 0;
                                      const arrivedQty =
                                        (row as any).destArrivedQty ??
                                        Number(row.used) ??
                                        0;
                                      const unit = getQuotaDisplayUnit(
                                        row.unit,
                                        language,
                                      );
                                      if (arrivedCount === 0 && arrivedQty === 0) {
                                        return (
                                          <td className="py-3 px-3 text-right text-[#cbd5e1] text-xs">
                                            —
                                          </td>
                                        );
                                      }
                                      // Mirror the origin cell — only the rows
                                      // backed by real manifests can drill in.
                                      // Otherwise (legacy fallback to row.used)
                                      // stay read-only since there's no
                                      // per-truck list to show.
                                      const canDrillIn = arrivedCount > 0;
                                      const cellInner = (
                                        <div className="flex flex-col items-end gap-0.5">
                                          <span className="text-xs font-semibold text-[#0f172a] dark:text-white tabular-nums">
                                            {arrivedCount > 0
                                              ? `${arrivedCount} ${language === "lo" ? "ຄັນ" : "trucks"}`
                                              : "—"}
                                          </span>
                                          <span className="text-[10px] text-[#16a34a] tabular-nums font-semibold">
                                            {arrivedQty.toLocaleString()} {unit}
                                          </span>
                                        </div>
                                      );
                                      if (!canDrillIn) {
                                        return (
                                          <td className="py-3 px-3 text-right">
                                            {cellInner}
                                          </td>
                                        );
                                      }
                                      return (
                                        <td className="py-3 px-3 text-right">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDestDetailKey({
                                                key: lookupKey,
                                                company: row.company,
                                                mineral: row.mineral,
                                              })
                                            }
                                            className="inline-flex items-end justify-end ml-auto rounded-md hover:bg-[#dcfce7] dark:hover:bg-[#0f3d22] px-1.5 py-1 transition-colors group"
                                            data-testid={`destination-detail-${row.id}`}
                                            aria-label={
                                              language === "lo"
                                                ? "ເບິ່ງລາຍລະອຽດລົດທີ່ມາຮອດ"
                                                : "View arrived truck details"
                                            }
                                          >
                                            <div className="flex flex-col items-end gap-0.5 group-hover:underline">
                                              <span className="text-xs font-semibold text-[#16a34a] tabular-nums">
                                                {formatNumber(arrivedCount)}{" "}
                                                {language === "lo" ? "ຄັນ" : "trucks"}
                                              </span>
                                              <span className="text-[10px] text-[#16a34a] tabular-nums font-semibold">
                                                {arrivedQty.toLocaleString()} {unit}
                                              </span>
                                            </div>
                                          </button>
                                        </td>
                                      );
                                    })()}
                                  {annualColVis.approvalStatus && (
                                    <td className="py-3 px-3 text-center">
                                      <ApprovalBadge
                                        status={row.approval}
                                        lang={language}
                                        label={
                                          (row.source === "calculation" ||
                                            row.source === "company") &&
                                            row.approval === "pending"
                                            ? lb.noQuotaPlan
                                            : undefined
                                        }
                                      />
                                    </td>
                                  )}
                                  {/* lastUpdated cell — alwaysVisible.
                                      Split date+time onto two lines so
                                      both are clearly visible. Same
                                      fallback chain as the parent row
                                      (legacy JSON-seeded rows lack
                                      updated_at, so we walk down to
                                      _sortTimestamp / certDate /
                                      agreementDate so SOMETHING shows). */}
                                  {(() => {
                                    const r = row as any;
                                    const raw =
                                      r.updatedAt ??
                                      r.updated_at ??
                                      r.createdAt ??
                                      r.created_at ??
                                      r._sortTimestamp ??
                                      r.certDate ??
                                      r.cert_date ??
                                      r.agreementDate ??
                                      r.agreement_date;
                                    const parts = splitLastUpdated(raw);
                                    return (
                                      <td className="py-3 px-3 text-xs text-[#64748b] whitespace-nowrap">
                                        <div className="flex flex-col leading-tight">
                                          <span className="font-medium text-[#475569] dark:text-[#cbd5e1]">{parts.date}</span>
                                          {parts.time && (
                                            <span className="text-[10px] text-[#94a3b8] tabular-nums">{parts.time}</span>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })()}
                                  <td
                                    className="sticky right-0 z-10 bg-inherit py-3 px-3 shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex flex-col items-center gap-1.5">
                                      <RowActionsMenu
                                        onView={() =>
                                          setLoc(
                                            quotaDetailUrl(
                                              (row as any).company,
                                              (row as any).year,
                                              (row as any).tin,
                                              (row as any)._applicationId,
                                            ),
                                          )
                                        }
                                        onEdit={() => {
                                          // Edit annual quota in a new tab —
                                          // CreateAnnualQuotaForm reads
                                          // editCompany/editYear/editTin from
                                          // query params to pre-populate.
                                          window.open(
                                            `/quota-management/create-annual?editCompany=${encodeURIComponent(row.company || "")}&editYear=${encodeURIComponent(row.year ?? new Date().getFullYear())}&editTin=${encodeURIComponent(row.tin || "")}&tab=annualQuota`,
                                            "_blank",
                                            "noopener,noreferrer",
                                          );
                                        }}
                                        onDelete={() => handleAnnualRowDelete(row.id)}
                                        isAdmin={isAdmin}
                                        extraItems={
                                          Number(row.id) > 0 &&
                                            ((row as any).planStatus === "active" ||
                                              row.approval === "approved") &&
                                            Number(
                                              (row as any).quantityRemaining ??
                                              row.remaining ??
                                              0,
                                            ) > 0
                                            ? [
                                              {
                                                label: t(lb.rolloverAction, language),
                                                icon: (
                                                  <GitBranchIcon className="w-3.5 h-3.5" />
                                                ),
                                                tone: "success",
                                                testId: `btn-rollover-${row.id}`,
                                                onClick: () => {
                                                  setRolloverTarget({
                                                    id: Number(row.id),
                                                    company: row.company,
                                                    mineral: row.mineral,
                                                    year: Number(row.year),
                                                    remaining: Number(
                                                      (row as any)
                                                        .quantityRemaining ??
                                                      row.remaining ??
                                                      0,
                                                    ),
                                                    unit: getQuotaDisplayUnit(
                                                      row.unit,
                                                      language,
                                                    ),
                                                  });
                                                  setRolloverTargetYear(
                                                    String(
                                                      Number(row.year) + 1,
                                                    ),
                                                  );
                                                },
                                              },
                                            ]
                                            : undefined
                                        }
                                      />
                                    </div>
                                  </td>
                                </tr>
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <MTSTableFooter
                      total={annualGroupCount}
                      page={annualPage}
                      pageSize={annualPageSize}
                      onPageChange={setAnnualPage}
                      onPageSizeChange={(v) => { setAnnualPageSize(v); setAnnualPage(1); }}
                    />
                  </div>
                </TabsContent>

                {ENABLE_QUOTA_MANAGEMENT_LEGACY_SUBVIEWS && (
                  <>
                {/* ─── DISTRIBUTION QUOTA TAB ─── */}
                <TabsContent
                  value="distribution"
                  className="flex flex-col gap-4 mt-0"
                >
                  <Card
                    className="p-4 shadow-none border-0 bg-gradient-to-r from-[#eef2ff] to-[#f0fdf4] dark:from-[#1e1b4b]/30 dark:to-[#064e3b]/20"
                    data-testid="auto-deduct-banner"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
                        <TruckIcon className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                          {t(lb.autoDeduction, language)}
                        </h3>
                        <p className="text-xs text-[#64748b] mt-0.5 ">
                          {t(lb.autoDeductDesc, language)}
                        </p>
                      </div>
                    </div>
                  </Card>

                  <Card
                    className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
                    data-testid="table-distribution-quarterly"
                  >
                    <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                      {t(lb.quarterlyAllocation, language)} — 2026
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm ">
                        <thead>
                          <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.company, language)}
                            </th>
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.mineral, language)}
                            </th>
                            <th
                              className="text-center py-2.5 px-2 text-[#64748b] font-medium text-xs"
                              colSpan={2}
                            >
                              {t(lb.q1, language)}
                            </th>
                            <th
                              className="text-center py-2.5 px-2 text-[#64748b] font-medium text-xs"
                              colSpan={2}
                            >
                              {t(lb.q2, language)}
                            </th>
                            <th
                              className="text-center py-2.5 px-2 text-[#64748b] font-medium text-xs"
                              colSpan={2}
                            >
                              {t(lb.q3, language)}
                            </th>
                            <th
                              className="text-center py-2.5 px-2 text-[#64748b] font-medium text-xs"
                              colSpan={2}
                            >
                              {t(lb.q4, language)}
                            </th>
                          </tr>
                          <tr className="border-b border-[#f1f5f9] dark:border-[#2d3348]">
                            <th colSpan={2} />
                            {[1, 2, 3, 4].map((q) => (
                              <Fragment key={`hdr${q}`}>
                                <th className="text-right py-1.5 px-2 text-[10px] text-[#94a3b8] font-normal">
                                  {t(lb.allocated, language)}
                                </th>
                                <th className="text-right py-1.5 px-2 text-[10px] text-[#94a3b8] font-normal">
                                  {t(lb.used, language)}
                                </th>
                              </Fragment>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {quarterlyDistributionRows.map((row) => {
                            const qs = [
                              { a: row.q1Alloc, u: row.q1Used },
                              { a: row.q2Alloc, u: row.q2Used },
                              { a: row.q3Alloc, u: row.q3Used },
                              { a: row.q4Alloc, u: row.q4Used },
                            ];
                            return (
                              <tr
                                key={row.id}
                                className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                                data-testid={`row-dist-${row.id}`}
                              >
                                <td className="py-2.5 px-3 text-[#1e293b] dark:text-white font-medium">
                                  {row.company}
                                </td>
                                <td className="py-2.5 px-3 text-[#64748b]">
                                  {row.mineral}
                                </td>
                                {qs.map((q, qi) => (
                                  <Fragment key={`q${qi}`}>
                                    <td className="py-2.5 px-2 text-right text-[#64748b] text-xs">
                                      {q.a.toLocaleString()}
                                    </td>
                                    <td
                                      className={`py-2.5 px-2 text-right text-xs font-semibold ${q.u > q.a ? "text-red-500" : "text-[#1e293b] dark:text-white"}`}
                                    >
                                      {q.u.toLocaleString()}
                                      {q.u > q.a && (
                                        <AlertTriangleIcon
                                          className="w-3 h-3 inline ml-1 text-red-500"
                                          aria-hidden="true"
                                        />
                                      )}
                                    </td>
                                  </Fragment>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>

                  <div
                    className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
                    data-testid="table-recent-deductions"
                  >
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TruckIcon className="w-4 h-4 text-emerald-600" />
                        <span className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                          {t(lb.recentDeductions, language)}
                        </span>
                        <Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs dark:bg-emerald-950/40 dark:text-emerald-400">
                          {t(lb.autoDeduction, language)}
                        </Badge>
                      </div>
                      <div className="relative w-full sm:max-w-xs">
                        <input
                          type="text"
                          value={dedSearch}
                          onChange={(e) => {
                            setDedSearch(e.target.value);
                            setDedPage(1);
                          }}
                          placeholder={isLo ? "ຄົ້ນຫາ..." : "Search..."}
                          className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm  text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                        />
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm ">
                        <thead>
                          <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs w-10">
                              ລຳດັບ
                            </th>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.time, language)}
                            </th>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.company, language)}
                            </th>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.mineral, language)}
                            </th>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs">
                              {language === "lo" ? "ເລກອ້າງອີງ" : "Reference"}
                            </th>
                            <th className="text-right py-2 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.weight, language)} (T)
                            </th>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs">
                              {language === "lo" ? "ໝາຍເຫດ" : "Note"}
                            </th>
                            <th className="text-center py-2 px-3 text-[#64748b] font-medium text-xs">
                              ຈັດການ
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedDed.length === 0 && (
                            <tr>
                              <td
                                colSpan={8}
                                className="py-10 text-center text-sm text-[#94a3b8] "
                              >
                                ບໍ່ພົບຂໍ້ມູນ
                              </td>
                            </tr>
                          )}
                          {pagedDed.map((d, index) => (
                            <tr
                              key={d.id}
                              className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                              data-testid={`row-deduct-${d.id}`}
                            >
                              <td className="py-2.5 px-3 text-xs text-[#94a3b8]">
                                {(dedPage - 1) * PAGE_SIZE + index + 1}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-[#64748b]">
                                {d.time}
                              </td>
                              <td className="py-2.5 px-3 text-[#1e293b] dark:text-white font-medium">
                                {d.company}
                              </td>
                              <td className="py-2.5 px-3 text-[#64748b]">
                                {d.mineral}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="text-xs font-mono text-[#4f46e5]">
                                  {d.reference}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-[#1e293b] dark:text-white">
                                {d.weight.toFixed(1)}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-[#64748b]">
                                {d.note}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center justify-center gap-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                                  >
                                    <EyeIcon className="w-3 h-3" />
                                    <span className="">ເບິ່ງ</span>
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                      <span className="text-sm text-[#64748b] ">
                        ສະແດງ{" "}
                        {filteredDed.length > 0
                          ? (dedPage - 1) * PAGE_SIZE + 1
                          : 0}
                        –{Math.min(dedPage * PAGE_SIZE, filteredDed.length)} ຈາກ{" "}
                        {formatNumber(filteredDed.length)} ລາຍການ
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                          onClick={() => setDedPage((p) => Math.max(1, p - 1))}
                          disabled={dedPage === 1}
                        >
                          <ChevronLeftIcon className="w-4 h-4" />
                        </Button>
                        {dedPageNumbers.map((page, i) =>
                          typeof page === "string" ? (
                            <span
                              key={`d${i}`}
                              className="px-1 text-[#94a3b8] text-xs"
                            >
                              ...
                            </span>
                          ) : (
                            <Button
                              key={page}
                              variant={page === dedPage ? "default" : "outline"}
                              size="icon"
                              className={`size-8 rounded-lg text-xs ${page === dedPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                              onClick={() => setDedPage(page)}
                            >
                              {page}
                            </Button>
                          ),
                        )}
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                          onClick={() =>
                            setDedPage((p) => Math.min(dedTotalPages, p + 1))
                          }
                          disabled={dedPage === dedTotalPages}
                        >
                          <ChevronRightIcon className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* ─── CARRYOVER & FINES TAB ─── */}
                <TabsContent
                  value="carryover"
                  className="flex flex-col gap-4 mt-0"
                >
                  {derivedCarryoverData.length > 0 && (
                    <Card
                      className="p-4 shadow-none border-0 bg-gradient-to-r from-amber-50 to-red-50 dark:from-amber-950/20 dark:to-red-950/20"
                      data-testid="carryover-alert-banner"
                    >
                      <div className="flex items-start gap-3">
                        <AlertTriangleIcon className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                            {t(lb.carryoverAlerts, language)}
                          </h3>
                          <p className="text-xs text-[#64748b] mt-0.5 ">
                            {t(lb.carryoverDesc, language)}
                          </p>
                        </div>
                      </div>
                    </Card>
                  )}

                  {/* ─── Real Rollover Relationships (from API) ─── */}
                  {!carryoverLoading && carryoverApiRows.length > 0 && (
                    <Card
                      className="p-4 shadow-none border-0 bg-gradient-to-r from-emerald-50 to-indigo-50 dark:from-emerald-950/20 dark:to-indigo-950/20"
                      data-testid="rollover-history-banner"
                    >
                      <div className="flex items-start gap-3 mb-3">
                        <GitBranchIcon className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                            {language === "lo"
                              ? "ປະຫວັດການຍົກຍອດ (ຈາກລະບົບ)"
                              : "Rollover History (from system)"}
                          </h3>
                          <p className="text-xs text-[#64748b] mt-0.5">
                            {language === "lo"
                              ? `${carryoverApiRows.length} ການຍົກຍອດ ໄດ້ບັນທຶກໃນລະບົບແລ້ວ — ມີ audit trail ຄົບຖ້ວນ`
                              : `${carryoverApiRows.length} rollover record(s) tracked end-to-end with audit trail`}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                        {carryoverApiRows.slice(0, 30).map((r: any) => (
                          <div
                            key={r.id}
                            className="rounded-xl bg-white dark:bg-[#16192a] border border-emerald-200 dark:border-emerald-900/40 p-2.5 text-xs"
                          >
                            <div className="font-semibold text-[#1e293b] dark:text-white truncate">
                              {r.companyName || "—"}
                            </div>
                            <div className="text-[11px] text-[#64748b] mt-0.5 truncate">
                              {r.mineralType || "—"}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1.5 text-[11px]">
                              <Badge className="bg-[#e0e7ff] text-[#4338ca] border-0 px-1.5 py-0">
                                {r.parentYear ?? "?"}
                              </Badge>
                              <ArrowRightIcon className="w-3 h-3 text-[#94a3b8]" />
                              <Badge className="bg-emerald-100 text-emerald-700 border-0 px-1.5 py-0">
                                {r.targetYear ?? "?"}
                                {r.half && r.half !== "full"
                                  ? ` · ${r.half.toUpperCase()}`
                                  : ""}
                              </Badge>
                            </div>
                            <div className="text-[11px] text-[#64748b] mt-1 tabular-nums">
                              {Number(r.carryoverAmount ?? 0).toLocaleString()}{" "}
                              {r.unit || (language === "lo" ? "ກຼາມ" : "g")}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <StatCard
                      title={t(lb.totalFines, language)}
                      value={`₭${(totalFines / 1000000).toFixed(0)}M`}
                      sub={`${derivedCarryoverData.length} ${t(lb.companyCount, language)}`}
                      icon={BanknoteIcon}
                      color="#ef4444"
                    />
                    <StatCard
                      title={t(lb.unpaidFines, language)}
                      value={`₭${(unpaidFines / 1000000).toFixed(0)}M`}
                      icon={AlertCircleIcon}
                      color="#f59e0b"
                    />
                    <StatCard
                      title={t(lb.paidFines, language)}
                      value={`₭${(paidFines / 1000000).toFixed(0)}M`}
                      icon={CheckCircle2Icon}
                      color="#059669"
                    />
                  </div>

                  <div
                    className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
                    data-testid="table-carryover"
                  >
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                      <div className="relative flex-1 max-w-sm">
                        <input
                          type="text"
                          value={carryoverSearch}
                          onChange={(e) => {
                            setCarryoverSearch(e.target.value);
                            setCarryoverPage(1);
                          }}
                          placeholder={isLo ? "ຄົ້ນຫາບໍລິສັດ, ແຮ່..." : "Search company, mineral..."}
                          className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm  text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                        />
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <DropdownFilter
                          value={carryoverTypeFilter}
                          options={[
                            { value: "all", label: "ສະຖານະທັງໝົດ" },
                            { value: "over", label: "ໃຊ້ເກີນ" },
                            { value: "under", label: "ໃຊ້ບໍ່ໝົດ" },
                          ]}
                          onChange={(v) => {
                            setCarryoverTypeFilter(v);
                            setCarryoverPage(1);
                          }}
                          icon={AlertTriangleIcon}
                        />
                        <DropdownFilter
                          value={carryoverFineFilter}
                          options={[
                            { value: "all", label: "ຄ່າປັບທັງໝົດ" },
                            { value: "paid", label: "ຊຳລະແລ້ວ" },
                            { value: "partial", label: "ຊຳລະບາງສ່ວນ" },
                            { value: "unpaid", label: "ຍັງບໍ່ຊຳລະ" },
                          ]}
                          onChange={(v) => {
                            setCarryoverFineFilter(v);
                            setCarryoverPage(1);
                          }}
                          icon={BanknoteIcon}
                        />
                        <div className="relative" ref={carryoverColSetRef}>
                          <Button
                            variant="outline"
                            className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                            onClick={() => setShowCarryoverColSet((p) => !p)}
                          >
                            <SlidersHorizontalIcon className="w-4 h-4" />
                            <span className="hidden sm:inline ">{isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}</span>
                          </Button>
                          {showCarryoverColSet && (
                            <div className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                              <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                                <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                                  ຕັ້ງຄ່າຖັນ
                                </p>
                              </div>
                              <div className="py-1">
                                {CARRYOVER_COLS.filter(
                                  (c) => !c.alwaysVisible,
                                ).map((col) => (
                                  <button
                                    key={col.key}
                                    onClick={() => toggleCarryoverCol(col.key)}
                                    className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                                  >
                                    <span className="text-sm text-[#1e293b] dark:text-white ">
                                      {col.label}
                                    </span>
                                    <div
                                      className={`w-4 h-4 rounded border flex items-center justify-center ${carryoverColVis[col.key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                                    >
                                      {carryoverColVis[col.key] && (
                                        <span className="text-white text-[10px] font-bold">
                                          ✓
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm ">
                        <thead>
                          <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-10">
                              ລຳດັບ
                            </th>
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.company, language)}
                            </th>
                            {carryoverColVis.mineral && (
                              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.mineral, language)}
                              </th>
                            )}
                            {carryoverColVis.quotaStatus && (
                              <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.quotaStatus, language)}
                              </th>
                            )}
                            {carryoverColVis.carryover && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.carryoverAmount, language)} (T)
                              </th>
                            )}
                            {carryoverColVis.fineRate && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.fineRate, language)} (₭/T)
                              </th>
                            )}
                            {carryoverColVis.fineAmount && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.fineAmount, language)}
                              </th>
                            )}
                            {carryoverColVis.fineStatus && (
                              <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.fineStatus, language)}
                              </th>
                            )}
                            <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              ຈັດການ
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedCarryover.length === 0 && (
                            <tr>
                              <td
                                colSpan={9}
                                className="py-10 text-center text-sm text-[#94a3b8] "
                              >
                                ບໍ່ພົບຂໍ້ມູນ
                              </td>
                            </tr>
                          )}
                          {pagedCarryover.map((row, index) => (
                            <tr
                              key={row.id}
                              className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                              data-testid={`row-carryover-${row.id}`}
                            >
                              <td className="py-3 px-3 text-xs text-[#94a3b8]">
                                {(carryoverPage - 1) * PAGE_SIZE + index + 1}
                              </td>
                              <td className="py-3 px-3 text-[#1e293b] dark:text-white font-medium">
                                {row.company}
                              </td>
                              {carryoverColVis.mineral && (
                                <td className="py-3 px-3 text-[#64748b]">
                                  {row.mineral}
                                </td>
                              )}
                              {carryoverColVis.quotaStatus && (
                                <td className="py-3 px-3 text-center">
                                  <Badge
                                    className={`border-0 text-xs ${row.type === "over" ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400" : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"}`}
                                  >
                                    {row.type === "over"
                                      ? t(lb.overUsed, language)
                                      : t(lb.underUsed, language)}
                                  </Badge>
                                </td>
                              )}
                              {carryoverColVis.carryover && (
                                <td
                                  className={`py-3 px-3 text-right font-semibold ${row.type === "over" ? "text-red-500" : "text-amber-500"}`}
                                >
                                  {row.type === "over" ? "+" : ""}
                                  {row.carryover.toLocaleString()}
                                </td>
                              )}
                              {carryoverColVis.fineRate && (
                                <td className="py-3 px-3 text-right text-[#64748b]">
                                  ₭{row.fineRate.toLocaleString()}
                                </td>
                              )}
                              {carryoverColVis.fineAmount && (
                                <td className="py-3 px-3 text-right font-semibold text-red-600 dark:text-red-400">
                                  ₭{row.fineAmount.toLocaleString()}
                                </td>
                              )}
                              {carryoverColVis.fineStatus && (
                                <td className="py-3 px-3 text-center">
                                  {(row as any).quotaPlanId &&
                                    (row as any).fines?.length > 0 ? (
                                    <button
                                      onClick={() =>
                                        setFinesPanelTarget({
                                          quotaPlanId: (row as any).quotaPlanId,
                                          company: row.company,
                                          year: Number((row as any).year) || 0,
                                        })
                                      }
                                      className="inline-flex"
                                      title={
                                        language === "lo"
                                          ? "ກົດເພື່ອເບິ່ງລາຍລະອຽດຄ່າປັບ"
                                          : "Click to view fines"
                                      }
                                    >
                                      <Badge
                                        className={`border-0 text-xs cursor-pointer hover:opacity-80 ${row.fineStatus === "paid" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : row.fineStatus === "partial" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400" : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"}`}
                                      >
                                        {row.fineStatus === "paid"
                                          ? t(lb.finePaid, language)
                                          : row.fineStatus === "partial"
                                            ? t(lb.finePartial, language)
                                            : t(lb.fineUnpaid, language)}
                                        <span className="ml-1 text-[10px] opacity-75">
                                          ({(row as any).fines.length})
                                        </span>
                                      </Badge>
                                    </button>
                                  ) : (
                                    <Badge
                                      className={`border-0 text-xs ${row.fineStatus === "paid" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : row.fineStatus === "partial" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400" : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"}`}
                                    >
                                      {row.fineStatus === "paid"
                                        ? t(lb.finePaid, language)
                                        : row.fineStatus === "partial"
                                          ? t(lb.finePartial, language)
                                          : t(lb.fineUnpaid, language)}
                                    </Badge>
                                  )}
                                </td>
                              )}
                              <td className="py-3 px-3">
                                <div className="flex items-center justify-center gap-1">
                                  <RowActionsMenu
                                    onView={() => {
                                      if ((row as any).quotaPlanId) {
                                        setFinesPanelTarget({
                                          quotaPlanId: (row as any).quotaPlanId,
                                          company: row.company,
                                          year: Number((row as any).year) || 0,
                                        });
                                      } else {
                                        toast({
                                          title: "No real plan",
                                          description:
                                            "This is a computed row without a backing quota_plan id.",
                                        });
                                      }
                                    }}
                                    onEdit={() => toast({ title: "Coming Soon", description: "This feature is currently under development." })}
                                    onDelete={() => toast({ title: "Coming Soon", description: "This feature is currently under development.", variant: "destructive" })}
                                    isAdmin={isAdmin}
                                    extraItems={(() => {
                                      const items: any[] = [];
                                      const planId = (row as any).quotaPlanId;
                                      const remaining = Number(
                                        (row as any).remaining ?? 0,
                                      );
                                      const planStatus = (row as any).planStatus;
                                      if (
                                        planId &&
                                        remaining > 0 &&
                                        (planStatus === "active" ||
                                          planStatus == null)
                                      ) {
                                        items.push({
                                          label: t(lb.rolloverAction, language),
                                          icon: (
                                            <GitBranchIcon className="w-3.5 h-3.5" />
                                          ),
                                          tone: "success",
                                          testId: `btn-carryover-rollover-${row.id}`,
                                          onClick: () => {
                                            setRolloverTarget({
                                              id: planId,
                                              company: row.company,
                                              mineral: row.mineral,
                                              year: Number((row as any).year) || 0,
                                              remaining,
                                              unit: getQuotaDisplayUnit(
                                                (row as any).unit,
                                                language,
                                              ),
                                            });
                                            setRolloverTargetYear(
                                              String(
                                                (Number((row as any).year) || 0) +
                                                1,
                                              ),
                                            );
                                          },
                                        });
                                      }
                                      if (planId) {
                                        items.push({
                                          label: t(lb.fineCreateAction, language),
                                          icon: (
                                            <BanknoteIcon className="w-3.5 h-3.5" />
                                          ),
                                          tone: "warning",
                                          testId: `btn-carryover-fine-${row.id}`,
                                          onClick: () => {
                                            setFineTarget({
                                              quotaPlanId: planId,
                                              company: row.company,
                                              year:
                                                Number((row as any).year) || 0,
                                            });
                                            setFineTypeInput(
                                              row.type === "over"
                                                ? "underuse"
                                                : "underuse",
                                            );
                                          },
                                        });
                                      }
                                      return items.length ? items : undefined;
                                    })()}
                                  />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                      <span className="text-sm text-[#64748b] ">
                        ສະແດງ{" "}
                        {filteredCarryover.length > 0
                          ? (carryoverPage - 1) * PAGE_SIZE + 1
                          : 0}
                        –
                        {Math.min(
                          carryoverPage * PAGE_SIZE,
                          filteredCarryover.length,
                        )}{" "}
                        ຈາກ {formatNumber(filteredCarryover.length)} ລາຍການ
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                          onClick={() =>
                            setCarryoverPage((p) => Math.max(1, p - 1))
                          }
                          disabled={carryoverPage === 1}
                        >
                          <ChevronLeftIcon className="w-4 h-4" />
                        </Button>
                        {carryoverPageNumbers.map((page, i) =>
                          typeof page === "string" ? (
                            <span
                              key={`d${i}`}
                              className="px-1 text-[#94a3b8] text-xs"
                            >
                              ...
                            </span>
                          ) : (
                            <Button
                              key={page}
                              variant={
                                page === carryoverPage ? "default" : "outline"
                              }
                              size="icon"
                              className={`size-8 rounded-lg text-xs ${page === carryoverPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                              onClick={() => setCarryoverPage(page)}
                            >
                              {page}
                            </Button>
                          ),
                        )}
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                          onClick={() =>
                            setCarryoverPage((p) =>
                              Math.min(carryoverTotalPages, p + 1),
                            )
                          }
                          disabled={carryoverPage === carryoverTotalPages}
                        >
                          <ChevronRightIcon className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* ─── COMPANY QUOTA STATUS TAB ─── */}
                <TabsContent value="company" className="flex flex-col gap-4 mt-0">
                  <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                    {t(lb.companyQuotaSummary, language)}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {quotaDisplayRows.map((q) => {
                      const rem = q.annual - q.used;
                      const pct = q.annual > 0 ? (q.used / q.annual) * 100 : 0;
                      return (
                        <Card
                          key={q.id}
                          className="p-4 shadow-none border border-[#deddff] dark:border-[#3730a3]/40 bg-white dark:bg-[#1a1d2e] hover:shadow-sm transition-shadow"
                          data-testid={`company-card-${q.id}`}
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white truncate ">
                                {q.company}
                              </h4>
                              <p className="text-xs text-[#94a3b8] ">
                                {q.companyEn} — {q.concession}
                              </p>
                            </div>
                            <ApprovalBadge status={q.approval} lang={language} />
                          </div>

                          <div className="flex items-center gap-2 mb-3">
                            <Badge
                              variant="outline"
                              className="text-xs gap-1 border-[#e2e8f0] dark:border-[#2d3348]"
                            >
                              <PackageIcon className="w-3 h-3" />
                              {q.mineral}
                            </Badge>
                          </div>

                          <QuotaProgressBar
                            allocated={q.annual}
                            used={q.used}
                            lang={language}
                            unit={q.unit}
                          />

                          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                            <div className="flex flex-col p-2 rounded-lg bg-[#f8fafc] dark:bg-[#16192a]">
                              <span className="text-[10px] text-[#94a3b8] ">
                                {t(lb.annualQuota, language)}
                              </span>
                              <span className="text-sm font-bold text-[#1e293b] dark:text-white">
                                {q.annual.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex flex-col p-2 rounded-lg bg-[#f8fafc] dark:bg-[#16192a]">
                              <span className="text-[10px] text-[#94a3b8] ">
                                {t(lb.used, language)}
                              </span>
                              <span className="text-sm font-bold text-[#7c3aed]">
                                {q.used.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex flex-col p-2 rounded-lg bg-[#f8fafc] dark:bg-[#16192a]">
                              <span className="text-[10px] text-[#94a3b8] ">
                                {t(lb.remaining, language)}
                              </span>
                              <span
                                className={`text-sm font-bold ${rem < 0 ? "text-red-500" : "text-emerald-600"}`}
                              >
                                {rem.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {q.approval === "approved" && q.approvedBy !== "-" && (
                            <div className="flex items-center gap-2 mt-3 text-xs text-[#94a3b8] ">
                              <CheckCircle2Icon className="w-3 h-3 text-emerald-500" />
                              {t(lb.approvedBy, language)}: {q.approvedBy} (
                              {q.approvedDate})
                            </div>
                          )}

                          <div className="mt-3 pt-3 border-t border-[#f1f5f9] dark:border-[#2d3348]">
                            <p className="text-[10px] text-[#94a3b8] mb-1.5 ">
                              {t(lb.quarterlyBreakdown, language)}
                            </p>
                            <div className="grid grid-cols-4 gap-1.5">
                              {[lb.q1, lb.q2, lb.q3, lb.q4].map((ql, qi) => (
                                <div
                                  key={qi}
                                  className="flex flex-col items-center p-1.5 rounded bg-[#f8fafc] dark:bg-[#16192a]"
                                >
                                  <span className="text-[10px] text-[#94a3b8]">
                                    {t(ql, language)}
                                  </span>
                                  <span className="text-xs font-semibold text-[#1e293b] dark:text-white">
                                    {q.q[qi].toLocaleString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </TabsContent>

                {/* ─── FINANCIAL INTEGRATION TAB ─── */}
                <TabsContent
                  value="financial"
                  className="flex flex-col gap-4 mt-0"
                >
                  <Card
                    className="p-4 shadow-none border-0 bg-gradient-to-r from-[#eef2ff] to-[#faf5ff] dark:from-[#1e1b4b]/30 dark:to-[#581c87]/20"
                    data-testid="financial-banner"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
                        <BanknoteIcon className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                          {t(lb.financialTitle, language)}
                        </h3>
                        <p className="text-xs text-[#64748b] mt-0.5 ">
                          {t(lb.financialDesc, language)}
                        </p>
                      </div>
                    </div>
                  </Card>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <StatCard
                      title={t(lb.totalObligationAll, language)}
                      value={`₭${(derivedFinancialData.reduce((s, f) => s + f.usedTons * (f.resourceFee + f.royalty + f.concessionFee + f.envFee), 0) / 1000000000).toFixed(1)}B`}
                      icon={BanknoteIcon}
                      color="#4f46e5"
                    />
                    <StatCard
                      title={t(lb.totalPaidAll, language)}
                      value={`₭${(derivedFinancialData.reduce((s, f) => s + f.paid, 0) / 1000000000).toFixed(1)}B`}
                      icon={CheckCircle2Icon}
                      color="#059669"
                    />
                    <StatCard
                      title={t(lb.totalOutstandingAll, language)}
                      value={`₭${(derivedFinancialData.reduce((s, f) => s + Math.max(0, f.usedTons * (f.resourceFee + f.royalty + f.concessionFee + f.envFee) - f.paid), 0) / 1000000000).toFixed(1)}B`}
                      icon={AlertCircleIcon}
                      color="#f59e0b"
                    />
                    <StatCard
                      title={t(lb.overdueCount, language)}
                      value={formatNumber(derivedFinancialData.filter((f) => f.status === "overdue").length)}
                      sub={`${t(lb.companyCount, language)}`}
                      icon={AlertTriangleIcon}
                      color="#ef4444"
                    />
                  </div>

                  <div
                    className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
                    data-testid="table-financial"
                  >
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                      <div className="relative flex-1 max-w-sm">
                        <input
                          type="text"
                          value={finSearch}
                          onChange={(e) => {
                            setFinSearch(e.target.value);
                            setFinPage(1);
                          }}
                          placeholder={isLo ? "ຄົ້ນຫາບໍລິສັດ, ແຮ່..." : "Search company, mineral..."}
                          className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm  text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                        />
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <DropdownFilter
                          value={finStatusFilter}
                          options={[
                            { value: "all", label: "ສະຖານະທັງໝົດ" },
                            { value: "paid", label: "ຊຳລະຄົບ" },
                            { value: "partial", label: "ຊຳລະບາງສ່ວນ" },
                            { value: "overdue", label: "ຄ້າງຊຳລະ" },
                          ]}
                          onChange={(v) => {
                            setFinStatusFilter(v);
                            setFinPage(1);
                          }}
                          icon={CheckCircle2Icon}
                        />
                        <div className="relative" ref={finColSetRef}>
                          <Button
                            variant="outline"
                            className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                            onClick={() => setShowFinColSet((p) => !p)}
                          >
                            <SlidersHorizontalIcon className="w-4 h-4" />
                            <span className="hidden sm:inline ">{isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}</span>
                          </Button>
                          {showFinColSet && (
                            <div className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                              <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                                <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                                  ຕັ້ງຄ່າຖັນ
                                </p>
                              </div>
                              <div className="py-1 max-h-72 overflow-y-auto">
                                {FINANCIAL_COLS.filter(
                                  (c) => !c.alwaysVisible,
                                ).map((col) => (
                                  <button
                                    key={col.key}
                                    onClick={() => toggleFinCol(col.key)}
                                    className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                                  >
                                    <span className="text-sm text-[#1e293b] dark:text-white ">
                                      {col.label}
                                    </span>
                                    <div
                                      className={`w-4 h-4 rounded border flex items-center justify-center ${finColVis[col.key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                                    >
                                      {finColVis[col.key] && (
                                        <span className="text-white text-[10px] font-bold">
                                          ✓
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm ">
                        <thead>
                          <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-10">
                              ລຳດັບ
                            </th>
                            <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              {t(lb.company, language)}
                            </th>
                            {finColVis.mineral && (
                              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.mineral, language)}
                              </th>
                            )}
                            {finColVis.usedTons && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.used, language)} (T)
                              </th>
                            )}
                            {finColVis.resourceFee && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.resourceFee, language)}
                              </th>
                            )}
                            {finColVis.royalty && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.royaltyFee, language)}
                              </th>
                            )}
                            {finColVis.concessionFee && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.concessionFee, language)}
                              </th>
                            )}
                            {finColVis.envFee && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.environmentFee, language)}
                              </th>
                            )}
                            {finColVis.obligation && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.totalObligation, language)}
                              </th>
                            )}
                            {finColVis.paid && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.paidAmount, language)}
                              </th>
                            )}
                            {finColVis.outstanding && (
                              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.outstandingAmount, language)}
                              </th>
                            )}
                            {finColVis.paymentStatus && (
                              <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                                {t(lb.paymentStatus, language)}
                              </th>
                            )}
                            <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                              ຈັດການ
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedFin.length === 0 && (
                            <tr>
                              <td
                                colSpan={13}
                                className="py-10 text-center text-sm text-[#94a3b8] "
                              >
                                ບໍ່ພົບຂໍ້ມູນ
                              </td>
                            </tr>
                          )}
                          {pagedFin.map((f, index) => {
                            const total =
                              f.usedTons *
                              (f.resourceFee +
                                f.royalty +
                                f.concessionFee +
                                f.envFee);
                            const outstanding = Math.max(0, total - f.paid);
                            return (
                              <tr
                                key={f.id}
                                className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                                data-testid={`row-financial-${f.id}`}
                              >
                                <td className="py-3 px-3 text-xs text-[#94a3b8]">
                                  {(finPage - 1) * PAGE_SIZE + index + 1}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="flex flex-col">
                                    <span className="text-[#1e293b] dark:text-white font-medium text-sm">
                                      {f.company}
                                    </span>
                                    <span className="text-[10px] text-[#94a3b8]">
                                      {f.companyEn}
                                    </span>
                                  </div>
                                </td>
                                {finColVis.mineral && (
                                  <td className="py-3 px-3 text-[#64748b]">
                                    {f.mineral}
                                  </td>
                                )}
                                {finColVis.usedTons && (
                                  <td className="py-3 px-3 text-right text-[#1e293b] dark:text-white font-semibold">
                                    {f.usedTons.toLocaleString()}
                                  </td>
                                )}
                                {finColVis.resourceFee && (
                                  <td className="py-3 px-3 text-right text-[#64748b] text-xs">
                                    ₭{f.resourceFee.toLocaleString()}
                                  </td>
                                )}
                                {finColVis.royalty && (
                                  <td className="py-3 px-3 text-right text-[#64748b] text-xs">
                                    ₭{f.royalty.toLocaleString()}
                                  </td>
                                )}
                                {finColVis.concessionFee && (
                                  <td className="py-3 px-3 text-right text-[#64748b] text-xs">
                                    ₭{f.concessionFee.toLocaleString()}
                                  </td>
                                )}
                                {finColVis.envFee && (
                                  <td className="py-3 px-3 text-right text-[#64748b] text-xs">
                                    ₭{f.envFee.toLocaleString()}
                                  </td>
                                )}
                                {finColVis.obligation && (
                                  <td className="py-3 px-3 text-right font-semibold text-[#1e293b] dark:text-white">
                                    ₭{(total / 1000000).toFixed(0)}M
                                  </td>
                                )}
                                {finColVis.paid && (
                                  <td className="py-3 px-3 text-right text-emerald-600 font-semibold">
                                    ₭{(f.paid / 1000000000).toFixed(1)}B
                                  </td>
                                )}
                                {finColVis.outstanding && (
                                  <td
                                    className={`py-3 px-3 text-right font-semibold ${outstanding > 0 ? "text-red-500" : "text-emerald-600"}`}
                                  >
                                    {outstanding > 0
                                      ? `₭${(outstanding / 1000000).toFixed(0)}M`
                                      : "—"}
                                  </td>
                                )}
                                {finColVis.paymentStatus && (
                                  <td className="py-3 px-3 text-center">
                                    <Badge
                                      className={`border-0 text-xs gap-1 ${f.status === "paid" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : f.status === "partial" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400" : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"}`}
                                    >
                                      {f.status === "paid" ? (
                                        <CheckCircle2Icon className="w-3 h-3" />
                                      ) : f.status === "partial" ? (
                                        <ClockIcon className="w-3 h-3" />
                                      ) : (
                                        <AlertCircleIcon className="w-3 h-3" />
                                      )}
                                      {f.status === "paid"
                                        ? t(lb.fullyPaid, language)
                                        : f.status === "partial"
                                          ? t(lb.partiallyPaid, language)
                                          : t(lb.overdue, language)}
                                    </Badge>
                                  </td>
                                )}
                                <td className="py-3 px-3">
                                  <div className="flex items-center justify-center gap-1">
                                    <RowActionsMenu
                                      onView={() => toast({ title: "Coming Soon", description: "This feature is currently under development." })}
                                      onEdit={() => toast({ title: "Coming Soon", description: "This feature is currently under development." })}
                                      onDelete={() => toast({ title: "Coming Soon", description: "This feature is currently under development.", variant: "destructive" })}
                                      isAdmin={isAdmin}
                                    />
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                      <span className="text-sm text-[#64748b] ">
                        ສະແດງ{" "}
                        {filteredFin.length > 0
                          ? (finPage - 1) * PAGE_SIZE + 1
                          : 0}
                        –{Math.min(finPage * PAGE_SIZE, filteredFin.length)} ຈາກ{" "}
                        {formatNumber(filteredFin.length)} ລາຍການ
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                          onClick={() => setFinPage((p) => Math.max(1, p - 1))}
                          disabled={finPage === 1}
                        >
                          <ChevronLeftIcon className="w-4 h-4" />
                        </Button>
                        {finPageNumbers.map((page, i) =>
                          typeof page === "string" ? (
                            <span
                              key={`d${i}`}
                              className="px-1 text-[#94a3b8] text-xs"
                            >
                              ...
                            </span>
                          ) : (
                            <Button
                              key={page}
                              variant={page === finPage ? "default" : "outline"}
                              size="icon"
                              className={`size-8 rounded-lg text-xs ${page === finPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                              onClick={() => setFinPage(page)}
                            >
                              {page}
                            </Button>
                          ),
                        )}
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                          onClick={() =>
                            setFinPage((p) => Math.min(finTotalPages, p + 1))
                          }
                          disabled={finPage === finTotalPages}
                        >
                          <ChevronRightIcon className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {derivedFinancialData
                      .filter((f) => f.status !== "paid")
                      .map((f) => {
                        const total =
                          f.usedTons *
                          (f.resourceFee +
                            f.royalty +
                            f.concessionFee +
                            f.envFee);
                        const outstanding = Math.max(0, total - f.paid);
                        const paidPct =
                          total > 0 ? Math.min((f.paid / total) * 100, 100) : 0;
                        return (
                          <Card
                            key={f.id}
                            className="p-4 shadow-none border border-[#deddff] dark:border-[#3730a3]/40 bg-white dark:bg-[#1a1d2e]"
                            data-testid={`card-financial-${f.id}`}
                          >
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                                  {f.company}
                                </h4>
                                <p className="text-[10px] text-[#94a3b8]">
                                  {f.companyEn}
                                </p>
                              </div>
                              <Badge
                                className={`border-0 text-xs ${f.status === "overdue" ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400" : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"}`}
                              >
                                {f.status === "overdue"
                                  ? t(lb.overdue, language)
                                  : t(lb.partiallyPaid, language)}
                              </Badge>
                            </div>
                            <div className="space-y-2">
                              <div className="flex justify-between text-xs ">
                                <span className="text-[#64748b]">
                                  {t(lb.paidAmount, language)}: ₭
                                  {(f.paid / 1000000000).toFixed(1)}B
                                </span>
                                <span className="text-[#64748b]">
                                  {t(lb.totalObligation, language)}: ₭
                                  {(total / 1000000).toFixed(0)}M
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${f.status === "overdue" ? "bg-red-500" : "bg-amber-500"}`}
                                  style={{ width: `${paidPct}%` }}
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2 mt-2 text-xs ">
                                <div className="p-2 rounded-lg bg-[#f8fafc] dark:bg-[#16192a]">
                                  <span className="text-[10px] text-[#94a3b8]">
                                    {t(lb.lastPayment, language)}
                                  </span>
                                  <p className="text-[#1e293b] dark:text-white font-medium">
                                    {formatNumber(f.lastPayment)}
                                  </p>
                                </div>
                                <div className="p-2 rounded-lg bg-[#f8fafc] dark:bg-[#16192a]">
                                  <span className="text-[10px] text-[#94a3b8]">
                                    {t(lb.nextDue, language)}
                                  </span>
                                  <p
                                    className={`font-medium ${f.status === "overdue" ? "text-red-500" : "text-[#1e293b] dark:text-white"}`}
                                  >
                                    {f.nextDue}
                                  </p>
                                </div>
                              </div>
                              <div className="flex gap-2 pt-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="flex-1 text-xs gap-1 border-[#e2e8f0] dark:border-[#2d3348]"
                                  data-testid={`btn-invoice-${f.id}`}
                                >
                                  <FileTextIcon className="w-3.5 h-3.5" />
                                  {t(lb.viewInvoice, language)}
                                </Button>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                  </div>
                </TabsContent>
                  </>
                )}
              </Tabs>
            </div>
          </>
        )}


        {moduleTab === "salesPlan" && (
          <div className="p-3 sm:p-6 flex flex-col gap-6">
            {/* ── Sales Plan KPI Cards — total + approval breakdown ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <StatCard
                title={
                  language === "lo"
                    ? "ແຜນການຈຳໜ່າຍທັງໝົດ"
                    : "All Sales Plans"
                }
                value={formatNumber(salesPlanKpis.planCount)}
                sub={
                  language === "lo"
                    ? `ແຜນ · ${salesPlanKpis.recordCount.toLocaleString()} ລາຍການແຮ່`
                    : `plans · ${salesPlanKpis.recordCount.toLocaleString()} mineral lines`
                }
                icon={PackageIcon}
                color="#4f46e5"
              />
              <StatCard
                title={
                  language === "lo" ? "ລໍຖ້າອະນຸມັດ" : "Pending Approval"
                }
                value={formatNumber(salesPlanKpis.pendingCount)}
                sub={
                  language === "lo"
                    ? `${salesPlanKpis.planCount > 0 ? Math.round((salesPlanKpis.pendingCount / salesPlanKpis.planCount) * 100) : 0}% ຂອງທັງໝົດ`
                    : `${salesPlanKpis.planCount > 0 ? Math.round((salesPlanKpis.pendingCount / salesPlanKpis.planCount) * 100) : 0}% of total`
                }
                icon={ClockIcon}
                color="#f59e0b"
              />
              <StatCard
                title={
                  language === "lo" ? "ອະນຸມັດແລ້ວ" : "Approved"
                }
                value={formatNumber(salesPlanKpis.approvedCount)}
                sub={
                  language === "lo"
                    ? `${salesPlanKpis.planCount > 0 ? Math.round((salesPlanKpis.approvedCount / salesPlanKpis.planCount) * 100) : 0}% ຂອງທັງໝົດ`
                    : `${salesPlanKpis.planCount > 0 ? Math.round((salesPlanKpis.approvedCount / salesPlanKpis.planCount) * 100) : 0}% of total`
                }
                icon={CheckCircleIcon}
                color="#059669"
              />
            </div>
            {/* ── Sales Plan list + Add button ── */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1e293b] dark:text-white ">
                  {language === "lo"
                    ? "ລາຍການແຜນການຈຳໜ່າຍ"
                    : "Sales Plan Records"}
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5 ">
                  {language === "lo"
                    ? "ສ້າງ ແລະ ຕິດຕາມແຜນການຈຳໜ່າຍ"
                    : "Creates and tracks mineral sales plans"}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {moduleTab === "salesPlan" && (
                  <div id="quota-actions-target" />
                )}
                <button
                  onClick={() => {
                    // Creating a sales plan no longer requires an approved
                    // annual quota — go straight to the create page.
                    setSpEditTarget(null);
                    setSpForm({
                      company: "",
                      mineral: "ທອງຄຳ",
                      buyer: "",
                      salesType: "ສົ່ງອອກ",
                      period: "2025-2026 Q1",
                      qty: "",
                      note: "",
                    });
                    // Route to full-page create instead of opening modal.
                    setLoc("/quota-management/create-sales-plan");
                  }}
                  className="flex items-center gap-2 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
                >
                  <PlusIcon className="w-4 h-4" />
                  {language === "lo"
                    ? "ສ້າງແຜນການຈຳໜ່າຍ"
                    : "New Sales Plan"}
                </button>
              </div>
            </div>

            {/* ── Sales Plan table — chrome matches the Annual Quota tab ── */}
            <div
              className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
              data-testid="table-sales-plan"
            >
              {/* Toolbar inside the card (search + filters + download) */}
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                {spBulkSel.count > 0 ? (
                  <BulkActionBar
                    count={spBulkSel.count}
                    itemLabelLao="ລາຍການ"
                    itemLabelEn="items"
                    onCancel={() => spBulkSel.clear()}
                    onMarkRead={handleSpBulkMarkRead}
                    onDownload={handleSpBulkDownload}
                    onDelete={() => setSpBulkDeleteConfirm(true)}
                    busyDelete={spBulkDeleteBusy}
                  />
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap flex-1">
                      <div className="relative flex-1 max-w-sm">
                        <input
                          type="text"
                          value={spSearch}
                          onChange={(e) => {
                            setSpSearch(e.target.value);
                            setSpPage(1);
                          }}
                          placeholder={
                            language === "lo"
                              ? "ຄົ້ນຫາບໍລິສັດ, ແຮ່ທາດ..."
                              : "Search company, mineral..."
                          }
                          className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                        />
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                      </div>
                      {/* ── Single Filter button (sales plan) ──
                          Same consolidation as the annual tab. The 3
                          dropdowns (year/mineral/type) are relocated
                          to an inline expand panel rendered after the
                          toolbar. */}
                      {(() => {
                        const activeCount =
                          (spYearFilter !== "all" ? 1 : 0) +
                          (spMineralFilter !== "all" ? 1 : 0) +
                          (spTypeFilter !== "all" ? 1 : 0);
                        return (
                          <button
                            type="button"
                            onClick={() => setShowSpFilters((v) => !v)}
                            className={`inline-flex items-center gap-1 h-9 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                              activeCount > 0 || showSpFilters
                                ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                                : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                            }`}
                            data-testid="btn-sp-filters"
                            title={language === "lo" ? "ຕົວກອງ" : "Filters"}
                          >
                            <FilterIcon className="size-3.5 shrink-0" />
                            <span className="text-xs hidden sm:inline whitespace-nowrap">
                              {language === "lo" ? "ຕົວກອງ" : "Filters"}
                            </span>
                            {activeCount > 0 && (
                              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                                {activeCount}
                              </span>
                            )}
                            <ChevronDownIcon
                              className={`size-3 transition-transform duration-200 ${
                                showSpFilters ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        );
                      })()}
                      <span className="text-xs text-[#94a3b8] hidden sm:inline">
                        {formatNumber(filteredSalesPlans.length)}{" "}
                        {language === "lo" ? "ລາຍການ" : "records"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Carry prior-year approved plans forward into the current
                    year (creates real current-year quota_sales rows). Only
                    shown when there are plans not yet carried over. */}
                      {salesPlanCarryoverCandidates.length > 0 && (
                        <button
                          onClick={handleCarryoverToCurrentYear}
                          disabled={carryoverBusy}
                          className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#f59e0b]/40 bg-[#fffbeb] dark:bg-[#2a1f04] text-[#b45309] dark:text-[#fbbf24] text-xs font-medium hover:bg-[#fef3c7] disabled:opacity-60 transition-colors"
                          data-testid="btn-carryover-sales-plan"
                          title={
                            language === "lo"
                              ? `ໂອນແຜນຈຳໜ່າຍ ${CURRENT_WORKING_YEAR - 1} ມາເປັນແຜນ ${CURRENT_WORKING_YEAR}`
                              : `Carry ${CURRENT_WORKING_YEAR - 1} sales plans into ${CURRENT_WORKING_YEAR}`
                          }
                        >
                          <span>
                            {language === "lo"
                              ? `ໂອນແຜນ ${CURRENT_WORKING_YEAR - 1} → ${CURRENT_WORKING_YEAR}`
                              : `Carry ${CURRENT_WORKING_YEAR - 1} → ${CURRENT_WORKING_YEAR}`}
                          </span>
                          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#f59e0b] text-white text-[10px] font-bold">
                            {carryoverBusy ? "…" : salesPlanCarryoverCandidates.length}
                          </span>
                        </button>
                      )}
                      {/* Column settings — same overlay contract as
                          the Annual Quota tab. Portal-mounted via
                          AnchoredDropdown so the panel sits ON TOP of
                          ancestor overflow-hidden wrappers (the
                          previous `absolute` positioning got clipped
                          by the table edge, producing the half-cut
                          strip in the screenshot). */}
                      <div ref={spColSetRef}>
                        <Button
                          variant="outline"
                          className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                          onClick={() => setShowSpColSet((p) => !p)}
                          data-testid="sp-col-settings-toggle"
                        >
                          <SlidersHorizontalIcon className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                          </span>
                        </Button>
                      </div>
                      <AnchoredDropdown
                        open={showSpColSet}
                        anchorRef={spColSetRef}
                        onClose={() => setShowSpColSet(false)}
                        align="right"
                        width={224}
                      >
                        <div className="w-56 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl py-2 shadow-lg">
                          <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                            <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                              {isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                            </p>
                            <p className="text-[11px] text-[#94a3b8] mt-0.5">
                              {isLo
                                ? "ເປີດ/ປິດຖັນທີ່ຕ້ອງການ"
                                : "Toggle column visibility"}
                            </p>
                          </div>
                          <div className="py-1 max-h-72 overflow-y-auto">
                            {SP_COLS.filter((c) => !c.alwaysVisible).map((col) => (
                              <button
                                key={col.key}
                                onClick={() => toggleSpCol(col.key)}
                                className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                              >
                                <span className="text-sm text-[#1e293b] dark:text-white">
                                  {col.label}
                                </span>
                                <div
                                  className={`w-4 h-4 rounded border flex items-center justify-center ${spColVis[col.key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                                >
                                  {spColVis[col.key] && (
                                    <span className="text-white text-[10px] font-bold">
                                      ✓
                                    </span>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </AnchoredDropdown>
                      <button
                        onClick={() => {
                          const headers = [
                            "#",
                            language === "lo" ? "ບໍລິສັດ" : "Company",
                            language === "lo" ? "ຊະນິດແຮ່" : "Mineral",
                            language === "lo" ? "ຜູ້ຊື້" : "Buyer",
                            language === "lo" ? "ປະເພດ" : "Type",
                            language === "lo" ? "ໄລຍະ" : "Period",
                            language === "lo" ? "ສົ່ງອອກ" : "Export",
                            language === "lo" ? "ພາຍໃນ" : "Domestic",
                            language === "lo" ? "ລວມ" : "Total",
                            language === "lo" ? "ສະຖານະ" : "Status",
                          ];
                          const rows = filteredSalesPlans.map((sp: any, i: number) => [
                            i + 1,
                            sp.company,
                            sp.mineral,
                            sp.buyer,
                            sp.salesType,
                            sp.period,
                            sp.qtaExport,
                            sp.qtaDomestic,
                            sp.qty,
                            sp.status,
                          ]);
                          const csv = [headers, ...rows]
                            .map((r) => r.map((c: any) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
                            .join("\n");
                          const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = "sales_plans.csv";
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        }}
                        className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                        data-testid="button-download-sales-csv"
                      >
                        <DownloadIcon className="size-4" />
                        <span>{language === "lo" ? "ດາວໂຫຼດ" : "Download"}</span>
                      </button>
                    </div>
                  </div>
                )}
                {/* ── Inline filter panel (sales plan) ──
                    Same grid-rows 0fr↔1fr trick as the annual tab.
                    Holds the 3 sales-plan dropdowns (year / mineral /
                    type) plus a Clear-all link. Hidden when
                    spBulkSel.count > 0 so the BulkActionBar can take
                    over the toolbar uncontested. */}
                <div
                  className={`grid transition-all duration-300 ease-out ${
                    showSpFilters && spBulkSel.count === 0
                      ? "grid-rows-[1fr] opacity-100 mt-3"
                      : "grid-rows-[0fr] opacity-0 mt-0"
                  }`}
                  aria-hidden={!showSpFilters || spBulkSel.count > 0}
                >
                  <div className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2">
                      <DropdownFilter
                        value={spYearFilter}
                        options={[
                          {
                            value: "all",
                            label: language === "lo" ? "ທຸກປີ" : "All Years",
                          },
                          ...Array.from(
                            new Set(
                              salesPlans
                                .map((p) => p.year)
                                .filter((y) => y != null && y !== ""),
                            ),
                          )
                            .sort((a, b) => Number(b) - Number(a))
                            .map((y) => ({
                              value: String(y),
                              label:
                                language === "lo"
                                  ? `ແຜນປະຈຳປີ ${y}`
                                  : `Year ${y}`,
                            })),
                        ]}
                        onChange={(v) => {
                          setSpYearFilter(v);
                          setSpPage(1);
                        }}
                        icon={ClockIcon}
                      />
                      <DropdownFilter
                        value={spMineralFilter}
                        options={[
                          {
                            value: "all",
                            label:
                              language === "lo" ? "ທຸກແຮ່ທາດ" : "All Minerals",
                          },
                          ...spMinerals
                            .filter((m) => m !== "all")
                            .map((m) => ({ value: m, label: m })),
                        ]}
                        onChange={(v) => {
                          setSpMineralFilter(v);
                          setSpPage(1);
                        }}
                        icon={PackageIcon}
                      />
                      <DropdownFilter
                        value={spTypeFilter}
                        options={[
                          {
                            value: "all",
                            label:
                              language === "lo" ? "ທຸກປະເພດ" : "All Types",
                          },
                          {
                            value: "Export",
                            label: language === "lo" ? "ສົ່ງອອກ" : "Export",
                          },
                          {
                            value: "Domestic",
                            label: language === "lo" ? "ພາຍໃນ" : "Domestic",
                          },
                          {
                            value: "Export + Domestic",
                            label:
                              language === "lo"
                                ? "ສົ່ງອອກ + ພາຍໃນ"
                                : "Export + Domestic",
                          },
                        ]}
                        onChange={(v) => {
                          setSpTypeFilter(v);
                          setSpPage(1);
                        }}
                        icon={TrendingUpIcon}
                      />
                      {(spYearFilter !== "all" ||
                        spMineralFilter !== "all" ||
                        spTypeFilter !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSpYearFilter("all");
                            setSpMineralFilter("all");
                            setSpTypeFilter("all");
                            setSpPage(1);
                          }}
                          className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                        >
                          {language === "lo" ? "ລ້າງທັງໝົດ" : "Clear all"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm " data-summary-ignore>
                  <thead>
                    {/* Group header row (Plan Data / Execution Tracking)
                        removed at the user's request. Column headers
                        below stand on their own — Total Domestic / Total
                        Export already self-describe the plan section,
                        and Actual %, ສະຖານະ, etc. signal execution. */}
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] whitespace-nowrap">
                      <th className="py-2.5 px-3 w-[44px]">
                        <BulkCheckbox
                          checked={spPlanAllVisibleSelected}
                          indeterminate={spPlanSomeVisibleSelected}
                          onChange={(c) =>
                            c
                              ? spBulkSel.selectMany(spPlanVisibleIds)
                              : spBulkSel.deselectMany(spPlanVisibleIds)
                          }
                          ariaLabel="ເລືອກທຸກລາຍການທີ່ສະແດງ"
                          stopRowPropagation={false}
                        />
                      </th>
                      <th className="py-2.5 px-2 w-[36px]" />
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-[56px]">
                        #
                      </th>
                      <th className="text-left py-2.5 px-4 text-[#64748b] font-medium text-xs">
                        {language === "lo" ? "ບໍລິສັດ" : "Company"}
                      </th>
                      <th className="text-left py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        {language === "lo" ? "ແຜນປະຈຳປີ" : "Plan Year"}
                      </th>
                      <th className="text-left py-2.5 px-4 text-[#64748b] font-medium text-xs">
                        {language === "lo" ? "ປະເພດແຜນ" : "Plan Type"}
                      </th>
                      <th className="text-right py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSpSort("domestic")}
                          className="inline-flex items-center gap-1 hover:text-[#4f46e5] transition-colors"
                        >
                          {language === "lo" ? "ລວມຍອດພາຍໃນ" : "Total Domestic"}
                          <span className="text-[9px] leading-none text-[#94a3b8]">
                            {spSort?.key === "domestic"
                              ? spSort.dir === "desc"
                                ? "▼"
                                : "▲"
                              : "↕"}
                          </span>
                        </button>
                      </th>
                      <th className="text-right py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSpSort("export")}
                          className="inline-flex items-center gap-1 hover:text-[#4f46e5] transition-colors"
                        >
                          {language === "lo" ? "ລວມຍອດສົ່ງອອກ" : "Total Export"}
                          <span className="text-[9px] leading-none text-[#94a3b8]">
                            {spSort?.key === "export"
                              ? spSort.dir === "desc"
                                ? "▼"
                                : "▲"
                              : "↕"}
                          </span>
                        </button>
                      </th>
                      <th className="text-right py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        {language === "lo" ? "ແຈ້ງຈຳໜ່າຍ" : "Declared"}
                      </th>
                      <th className="text-right py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        {language === "lo" ? "ເຄື່ອນຍ້າຍ" : "Moved"}
                      </th>
                      <th className="text-center py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        {language === "lo" ? "ຕົ້ນທາງ-ປາຍທາງ" : "Origin–Dest"}
                      </th>
                      <th className="text-center py-2.5 px-4 text-[#64748b] font-medium text-xs">
                        {language === "lo" ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="text-left py-2.5 px-4 text-[#64748b] font-medium text-xs whitespace-nowrap">
                        {language === "lo" ? "ອັບເດດລ່າສຸດ" : "Last Updated"}
                      </th>
                      <th className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#12141f] text-center py-2.5 px-4 text-[#64748b] font-medium text-xs shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]">
                        {language === "lo" ? "ຈັດການ" : "Actions"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesPlansLoading ? (
                      <tr>
                        <td
                          colSpan={14}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          Loading...
                        </td>
                      </tr>
                    ) : salesPlanPlans.length === 0 ? (
                      <tr>
                        <td
                          colSpan={14}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {language === "lo"
                            ? "ຍັງບໍ່ມີແຜນການຈຳໜ່າຍ"
                            : "No sales plans yet"}
                        </td>
                      </tr>
                    ) : (
                      pagedSalesPlanPlans.map((plan, i) => {
                        const statusCfgMap: Record<
                          string,
                          { bg: string; lo: string; en: string }
                        > = {
                          approved: {
                            bg: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
                            lo: "ອະນຸມັດແລ້ວ",
                            en: "Approved",
                          },
                          pending: {
                            bg: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
                            lo: "ລໍຖ້າອະນຸມັດ",
                            en: "Pending",
                          },
                          rejected: {
                            bg: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
                            lo: "ຖືກປະຕິເສດ",
                            en: "Rejected",
                          },
                        };
                        // Fall back to pending (not approved) so unknown
                        // states surface as work to do, matching the KPI
                        // card breakdown.
                        const cfg =
                          statusCfgMap[plan.status] ?? statusCfgMap.pending;
                        const isOpen = spOpenPlans.has(plan.key);
                        const idx = spIsShowAll
                          ? i + 1
                          : (spPage - 1) * spPageSize + i + 1;
                        const groupSelected =
                          plan.recordIds.length > 0 &&
                          plan.recordIds.every((id: string) =>
                            spBulkSel.isSelected(id),
                          );
                        const primary = plan.plans[0];
                        const fmt = (n: number) =>
                          Number(n || 0).toLocaleString();
                        const unit = primary?.unit || "ໂຕນ";
                        // ── Execution tracking for this plan (company+year)
                        const _cid = Number(primary?.companyId);
                        const _exec =
                          (Number.isFinite(_cid) && _cid > 0
                            ? salesPlanExecByKey.get(
                                `company:${_cid}|year:${plan.year}`,
                              )
                            : undefined) ??
                          salesPlanExecByKey.get(
                            `tin:${normalizeQuotaLookupValue(plan.tin)}|year:${plan.year}`,
                          ) ??
                          salesPlanExecByKey.get(
                            `name:${normalizeQuotaLookupValue(plan.company)}|year:${plan.year}`,
                          ) ?? { declared: 0, moved: 0 };
                        const _logi = salesPlanLogiByCompany.get(
                          normalizeQuotaLookupValue(plan.company),
                        );
                        const _planTotal = Number(plan.totalQty) || 0;
                        const _declared = _exec.declared;
                        const _moved = _exec.moved;
                        // Progress is measured against the plan total (ຍອດລວມ).
                        const _declPct =
                          _planTotal > 0
                            ? Math.min(100, (_declared / _planTotal) * 100)
                            : 0;
                        const _movePct =
                          _planTotal > 0
                            ? Math.min(100, (_moved / _planTotal) * 100)
                            : 0;
                        const _declRemain = Math.max(0, _planTotal - _declared);
                        const _notMoved = Math.max(0, _declared - _moved);
                        const _placesTip = (m?: Map<string, number>) =>
                          m && m.size > 0
                            ? Array.from(m.entries())
                                .map(([k, v]) => `${k} (${v})`)
                                .join(", ")
                            : language === "lo"
                              ? "ບໍ່ມີຂໍ້ມູນ"
                              : "No data";
                        return (
                          <Fragment key={plan.key}>
                            <tr
                              className={`border-b border-[#f1f5f9] dark:border-[#1e293b] divide-x divide-[#f1f5f9] dark:divide-[#1e293b] whitespace-nowrap cursor-pointer transition-colors ${groupSelected
                                  ? "bg-[#eef2ff] hover:bg-[#e0e7ff]"
                                  : i % 2 === 1
                                    ? "bg-[#f8fafc] dark:bg-[#12141f] hover:bg-[#eef2ff] dark:hover:bg-[#16192a]"
                                    : "bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                                }`}
                              onClick={() =>
                                setLoc(
                                  `/quota-management/sales-plan-detail?company=${encodeURIComponent(plan.company || "")}&year=${encodeURIComponent(plan.year ?? new Date().getFullYear())}&tin=${encodeURIComponent(plan.tin || "")}`,
                                )
                              }
                              data-testid={`sp-plan-${plan.key}`}
                            >
                              <td
                                className="py-3 px-3 align-middle"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <BulkCheckbox
                                  checked={groupSelected}
                                  onChange={(c) =>
                                    c
                                      ? spBulkSel.selectMany(plan.recordIds)
                                      : spBulkSel.deselectMany(plan.recordIds)
                                  }
                                  ariaLabel="ເລືອກລາຍການນີ້"
                                />
                              </td>
                              {/* Chevron toggles the inline breakdown without
                                  navigating to the document page (row click
                                  opens the full ໜັງສືອະນຸມັດ document). */}
                              <td
                                className="py-3 px-2 text-[#94a3b8] cursor-pointer hover:text-[#4f46e5]"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSpOpenPlan(plan.key);
                                }}
                                title={
                                  language === "lo"
                                    ? "ຂະຫຍາຍ / ຫຍໍ້ໃນຕາຕະລາງ"
                                    : "Expand / collapse inline"
                                }
                              >
                                {isOpen ? (
                                  <ChevronDownIcon className="size-4" />
                                ) : (
                                  <ChevronRightIcon className="size-4" />
                                )}
                              </td>
                              <td className="py-3 px-3 text-xs text-[#94a3b8]">
                                {idx}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-start gap-2.5">
                                  <CompanyAvatar
                                    src={
                                      companyLogoByKey.get(
                                        `tin:${String(plan.tin || "").trim()}`,
                                      ) ||
                                      (Number.isFinite(_cid) && _cid > 0
                                        ? companyLogoByKey.get(`id:${_cid}`)
                                        : undefined) ||
                                      undefined
                                    }
                                    name={
                                      language === "lo"
                                        ? plan.company
                                        : plan.companyEn
                                    }
                                    size={32}
                                    className="mt-0.5"
                                  />
                                  <div className="min-w-0 flex flex-col">
                                    <span className="font-medium text-[#1e293b] dark:text-gray-200 text-sm">
                                      {language === "lo"
                                        ? plan.company
                                        : plan.companyEn}
                                    </span>
                                    {plan.tin && (
                                      <span className="text-[11px] text-[#94a3b8] font-mono">
                                        TIN: {plan.tin}
                                      </span>
                                    )}
                                    <span className="text-[11px] text-[#94a3b8]">
                                      {plan.mineralCount}{" "}
                                      {language === "lo"
                                        ? "ຊະນິດແຮ່"
                                        : "minerals"}{" "}
                                      ·{" "}
                                      {language === "lo" ? "ລວມ" : "total"}{" "}
                                      {fmt(plan.totalQty)} {unit}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {plan.year ? (
                                  <span className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-md font-semibold bg-[#eef2ff] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] tabular-nums">
                                    {plan.year}
                                  </span>
                                ) : (
                                  <span className="text-[#94a3b8] text-xs">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap items-center gap-1">
                                  {plan.totalDomestic > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#eff6ff] text-[#2563eb] border border-blue-200">
                                      🏠 {language === "lo" ? "ພາຍໃນ" : "Domestic"}
                                    </span>
                                  )}
                                  {plan.totalExport > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#fff7ed] text-[#ea580c] border border-orange-200">
                                      ✈️ {language === "lo" ? "ສົ່ງອອກ" : "Export"}
                                    </span>
                                  )}
                                  {plan.totalDomestic === 0 &&
                                    plan.totalExport === 0 && (
                                      <span className="text-xs text-[#94a3b8]">
                                        —
                                      </span>
                                    )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right text-sm tabular-nums text-[#1e293b] dark:text-gray-200">
                                {plan.totalDomestic > 0 ? (
                                  <>
                                    {fmt(plan.totalDomestic)}{" "}
                                    <span className="text-[11px] text-[#94a3b8]">
                                      {unit}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[#94a3b8]">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right text-sm tabular-nums text-[#1e293b] dark:text-gray-200">
                                {plan.totalExport > 0 ? (
                                  <>
                                    {fmt(plan.totalExport)}{" "}
                                    <span className="text-[11px] text-[#94a3b8]">
                                      {unit}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[#94a3b8]">—</span>
                                )}
                              </td>
                              {/* ── Tracking: ແຈ້ງຈຳໜ່າຍ (declared) ── */}
                              <td className="py-3 px-4 text-right">
                                {_declared > 0 ? (
                                  <div className="flex flex-col items-end gap-1">
                                    <span className="text-sm font-bold text-[#7c3aed] tabular-nums">
                                      {fmt(_declared)}{" "}
                                      <span className="text-[10px] text-[#94a3b8] font-normal">
                                        {unit}
                                      </span>
                                    </span>
                                    <div className="flex items-center gap-1.5 w-full justify-end">
                                      <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-[#7c3aed]"
                                          style={{ width: `${_declPct}%` }}
                                        />
                                      </div>
                                      <span className="text-[10px] text-[#94a3b8] tabular-nums">
                                        {_declPct.toFixed(0)}%
                                      </span>
                                    </div>
                                    {_declRemain > 0 && (
                                      <span className="text-[9px] text-[#94a3b8] tabular-nums">
                                        {language === "lo"
                                          ? "ຄົງເຫຼືອ:"
                                          : "Remaining:"}{" "}
                                        {fmt(_declRemain)}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[#cbd5e1] text-xs">—</span>
                                )}
                              </td>
                              {/* ── Tracking: ເຄື່ອນຍ້າຍ (moved) ── */}
                              <td className="py-3 px-4 text-right">
                                {_moved > 0 || _declared > 0 ? (
                                  <div className="flex flex-col items-end gap-1">
                                    <span className="text-sm font-bold text-[#0284c7] dark:text-[#38bdf8] tabular-nums">
                                      {fmt(_moved)}{" "}
                                      <span className="text-[10px] text-[#94a3b8] font-normal">
                                        {unit}
                                      </span>
                                    </span>
                                    <div className="flex items-center gap-1.5 w-full justify-end">
                                      <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-[#0284c7]"
                                          style={{ width: `${_movePct}%` }}
                                        />
                                      </div>
                                      <span className="text-[10px] text-[#94a3b8] tabular-nums">
                                        {_movePct.toFixed(0)}%
                                      </span>
                                    </div>
                                    {_notMoved > 0 && (
                                      <span className="text-[9px] text-amber-600 dark:text-amber-400 tabular-nums">
                                        {language === "lo"
                                          ? "ຍັງບໍ່ເຄື່ອນຍ້າຍ:"
                                          : "Not moved:"}{" "}
                                        {fmt(_notMoved)}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[#cbd5e1] text-xs">—</span>
                                )}
                              </td>
                              {/* ── Tracking: ຕົ້ນທາງ-ປາຍທາງ (icons + tooltip) ── */}
                              <td className="py-3 px-4 text-center">
                                {_logi &&
                                (_logi.originTrucks > 0 ||
                                  _logi.destTrucks > 0) ? (
                                  <div
                                    className="inline-flex items-center gap-1.5 text-xs cursor-default"
                                    title={
                                      (language === "lo"
                                        ? "ຕົ້ນທາງ: "
                                        : "Origin: ") +
                                      _placesTip(_logi.originPlaces) +
                                      "\n" +
                                      (language === "lo"
                                        ? "ປາຍທາງ: "
                                        : "Destination: ") +
                                      _placesTip(_logi.destPlaces)
                                    }
                                    data-testid={`sp-logi-${plan.key}`}
                                  >
                                    <span className="inline-flex items-center gap-0.5 text-[#0f172a] dark:text-white tabular-nums">
                                      🚚 {_logi.originTrucks}
                                    </span>
                                    <span className="text-[#94a3b8]">→</span>
                                    <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 tabular-nums">
                                      🏁 {_logi.destTrucks}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[#cbd5e1] text-xs">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${cfg.bg}`}
                                >
                                  {language === "lo" ? cfg.lo : cfg.en}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-left text-xs text-[#64748b]">
                                {(() => {
                                  const ts = Number(
                                    (plan as any).lastUpdatedAt,
                                  );
                                  if (!ts) return <span>—</span>;
                                  const d = new Date(ts);
                                  const dd = String(d.getDate()).padStart(
                                    2,
                                    "0",
                                  );
                                  const mm = String(d.getMonth() + 1).padStart(
                                    2,
                                    "0",
                                  );
                                  const yy = d.getFullYear();
                                  const hh = String(d.getHours()).padStart(
                                    2,
                                    "0",
                                  );
                                  const mn = String(d.getMinutes()).padStart(
                                    2,
                                    "0",
                                  );
                                  return (
                                    <div className="flex flex-col leading-tight">
                                      <span className="text-[#1e293b] dark:text-white font-medium">
                                        {`${dd}/${mm}/${yy}`}
                                      </span>
                                      <span className="text-[10px] text-[#94a3b8] mt-0.5 tabular-nums">
                                        {`${hh}:${mn}`}
                                      </span>
                                    </div>
                                  );
                                })()}
                              </td>
                              <td
                                className="sticky right-0 z-10 bg-inherit py-3 px-4 text-center shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center justify-center">
                                  <RowActionsMenu
                                    onView={() =>
                                      setLoc(
                                        `/quota-management/sales-plan-detail?company=${encodeURIComponent(plan.company || "")}&year=${plan.year}&tin=${encodeURIComponent(plan.tin || "")}`,
                                      )
                                    }
                                    onEdit={() =>
                                      // Open the full-page grid form in edit
                                      // mode, preloaded with this plan's
                                      // company + year (TIN passed too for a
                                      // reliable match).
                                      setLoc(
                                        `/quota-management/create-sales-plan?editCompany=${encodeURIComponent(plan.company)}&editYear=${plan.year}&editTin=${encodeURIComponent(plan.tin || "")}`,
                                      )
                                    }
                                    onDelete={
                                      primary
                                        ? async () => {
                                          try {
                                            await handleDeleteSalesPlan(
                                              primary,
                                            );
                                            toast({
                                              variant: "success",
                                              title:
                                                language === "lo"
                                                  ? "ລຶບສຳເລັດ"
                                                  : "Deleted",
                                              description:
                                                language === "lo"
                                                  ? "ລຶບແຜນການຈຳໜ່າຍແລ້ວ"
                                                  : "Sales plan deleted.",
                                            });
                                          } catch (error) {
                                            toast({
                                              variant: "destructive",
                                              title:
                                                language === "lo"
                                                  ? "ລຶບບໍ່ສຳເລັດ"
                                                  : "Delete failed",
                                              description:
                                                error instanceof Error
                                                  ? error.message
                                                  : "Failed to delete sales plan",
                                            });
                                          }
                                        }
                                        : undefined
                                    }
                                    isAdmin={isAdmin}
                                  />
                                </div>
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="bg-[#f8fafc] dark:bg-[#0f111a]/40 dark:bg-[#0f111a]/40">
                                <td colSpan={14} className="px-6 py-4">
                                  <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] p-4 space-y-4">
                                    {plan.domesticLines.length === 0 &&
                                      plan.exportLines.length === 0 && (
                                        <div className="text-xs text-[#94a3b8] text-center py-2">
                                          {language === "lo"
                                            ? "ບໍ່ມີລາຍລະອຽດ"
                                            : "No detail"}
                                        </div>
                                      )}
                                    {plan.domesticLines.length > 0 && (() => {
                                      // Build a dynamic period axis from the
                                      // actual `byPeriod` data the form saved.
                                      // Union across every line so all rows
                                      // share the same column set; preserves
                                      // first-seen order. Falls back to legacy
                                      // `quarters` shape if `byPeriod` is
                                      // missing (rows seeded before the
                                      // dynamic-period form). If neither
                                      // exists, omit the period columns
                                      // entirely so the user doesn't see
                                      // empty Q1-Q4 cells.
                                      const lineGrids = plan.domesticLines.map(
                                        (p: any) => {
                                          try {
                                            return (
                                              JSON.parse(p?.raw?.remark || "{}")?.grid || null
                                            );
                                          } catch {
                                            return null;
                                          }
                                        },
                                      );
                                      const periodNames: string[] = [];
                                      const seen = new Set<string>();
                                      let currencyLabel = "";
                                      for (const g of lineGrids) {
                                        if (g?.currency && !currencyLabel) {
                                          currencyLabel = String(g.currency);
                                        }
                                        const bp = Array.isArray(g?.byPeriod)
                                          ? g.byPeriod
                                          : Array.isArray(g?.quarters)
                                            ? g.quarters.map((c: any, i: number) => ({
                                                period: `Q${i + 1}`,
                                                ...c,
                                              }))
                                            : [];
                                        for (const c of bp) {
                                          const name = String(c?.period || "").trim();
                                          if (name && !seen.has(name)) {
                                            seen.add(name);
                                            periodNames.push(name);
                                          }
                                        }
                                      }
                                      return (
                                      <div>
                                        <div className="flex items-center gap-1.5 mb-2 text-[#2563eb] font-semibold text-xs">
                                          🏠{" "}
                                          {language === "lo"
                                            ? "ແຜນຂາຍພາຍໃນ"
                                            : "Domestic Plan"}
                                        </div>
                                        <div className="overflow-x-auto rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]">
                                          <table className="w-full text-xs min-w-[640px]">
                                            <thead>
                                              <tr className="text-[#94a3b8] text-[11px] bg-[#f8fafc] dark:bg-[#12141f]">
                                                <th className="text-left py-2 px-3 font-medium">
                                                  {language === "lo" ? "ຊະນິດແຮ່" : "Mineral"}
                                                </th>
                                                <th className="text-right py-2 px-3 font-medium whitespace-nowrap">
                                                  {language === "lo" ? "ປະລິມານ (ລວມ)" : "Qty (Total)"}
                                                </th>
                                                <th className="text-right py-2 px-3 font-medium whitespace-nowrap">
                                                  {language === "lo" ? "ມູນຄ່າ (ລວມ)" : "Value (Total)"}
                                                  {currencyLabel && (
                                                    <span className="text-[9px] text-[#cbd5e1] ml-0.5">
                                                      ({currencyLabel})
                                                    </span>
                                                  )}
                                                </th>
                                                {periodNames.map((pn) => (
                                                  <th
                                                    key={pn}
                                                    className="text-right py-2 px-3 font-medium whitespace-nowrap"
                                                  >
                                                    {pn}
                                                  </th>
                                                ))}
                                                <th className="text-left py-2 px-3 font-medium whitespace-nowrap">
                                                  {language === "lo"
                                                    ? "ຊື່ບໍລິສັດຜູ້ຊື້"
                                                    : "Buyer Company"}
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {plan.domesticLines.map((p: any, di: number) => {
                                                const g = lineGrids[di];
                                                const bp = Array.isArray(g?.byPeriod)
                                                  ? g.byPeriod
                                                  : Array.isArray(g?.quarters)
                                                    ? g.quarters.map(
                                                        (c: any, i: number) => ({
                                                          period: `Q${i + 1}`,
                                                          ...c,
                                                        }),
                                                      )
                                                    : [];
                                                const cellByName = new Map<
                                                  string,
                                                  { qty: number; val: number }
                                                >();
                                                let totalVal = 0;
                                                for (const c of bp) {
                                                  const name = String(c?.period || "").trim();
                                                  if (!name) continue;
                                                  const q = Number(
                                                    String(c?.qty ?? "").replace(/,/g, ""),
                                                  ) || 0;
                                                  const v = Number(
                                                    String(c?.val ?? "").replace(/,/g, ""),
                                                  ) || 0;
                                                  cellByName.set(name, { qty: q, val: v });
                                                  totalVal += v;
                                                }
                                                const buyer =
                                                  typeof p.buyer === "string" &&
                                                  p.buyer.trim() &&
                                                  p.buyer.trim() !== "—"
                                                    ? p.buyer.trim()
                                                    : g?.dest && String(g.dest).trim()
                                                      ? String(g.dest).trim()
                                                      : g?.party && String(g.party).trim()
                                                        ? String(g.party).trim()
                                                        : "—";
                                                return (
                                                  <tr
                                                    key={`d-${p.id}`}
                                                    className={`border-t border-[#f1f5f9] dark:border-[#1e293b] ${di % 2 === 1 ? "bg-[#f8fafc] dark:bg-[#0f111a]/50 dark:bg-[#12141f]/40" : ""}`}
                                                  >
                                                    <td className="py-2 px-3 text-[#1e293b] dark:text-gray-200">
                                                      {language === "lo" ? p.mineral : p.mineralEn}
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-medium">
                                                      {fmt(p.qtaDomestic)}{" "}
                                                      <span className="text-[10px] text-[#94a3b8]">
                                                        {p.unit || unit}
                                                      </span>
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-medium text-[#2563eb]">
                                                      {totalVal > 0
                                                        ? totalVal.toLocaleString()
                                                        : "—"}
                                                    </td>
                                                    {periodNames.map((pn) => {
                                                      const c = cellByName.get(pn);
                                                      if (!c || (c.qty <= 0 && c.val <= 0)) {
                                                        return (
                                                          <td
                                                            key={pn}
                                                            className="py-2 px-3 text-right tabular-nums text-[#cbd5e1]"
                                                          >
                                                            —
                                                          </td>
                                                        );
                                                      }
                                                      return (
                                                        <td
                                                          key={pn}
                                                          className="py-2 px-3 text-right tabular-nums text-[#64748b]"
                                                        >
                                                          <div className="flex flex-col leading-tight">
                                                            <span className="font-medium text-[#1e293b] dark:text-gray-200">
                                                              {c.qty > 0
                                                                ? c.qty.toLocaleString()
                                                                : "—"}
                                                            </span>
                                                            {c.val > 0 && (
                                                              <span className="text-[10px] text-[#94a3b8]">
                                                                {c.val.toLocaleString()}
                                                              </span>
                                                            )}
                                                          </div>
                                                        </td>
                                                      );
                                                    })}
                                                    <td className="py-2 px-3 text-[#64748b]">🏢 {buyer}</td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                      );
                                    })()}
                                    {plan.exportLines.length > 0 && (() => {
                                      // Same dynamic-period treatment as
                                      // the Domestic table above. See the
                                      // comment block at the top of the
                                      // Domestic IIFE for the rationale.
                                      const lineGrids = plan.exportLines.map(
                                        (p: any) => {
                                          try {
                                            return (
                                              JSON.parse(p?.raw?.remark || "{}")?.grid || null
                                            );
                                          } catch {
                                            return null;
                                          }
                                        },
                                      );
                                      const periodNames: string[] = [];
                                      const seen = new Set<string>();
                                      let currencyLabel = "";
                                      for (const g of lineGrids) {
                                        if (g?.currency && !currencyLabel) {
                                          currencyLabel = String(g.currency);
                                        }
                                        const bp = Array.isArray(g?.byPeriod)
                                          ? g.byPeriod
                                          : Array.isArray(g?.quarters)
                                            ? g.quarters.map((c: any, i: number) => ({
                                                period: `Q${i + 1}`,
                                                ...c,
                                              }))
                                            : [];
                                        for (const c of bp) {
                                          const name = String(c?.period || "").trim();
                                          if (name && !seen.has(name)) {
                                            seen.add(name);
                                            periodNames.push(name);
                                          }
                                        }
                                      }
                                      return (
                                      <div>
                                        <div className="flex items-center gap-1.5 mb-2 text-[#ea580c] font-semibold text-xs">
                                          ✈️{" "}
                                          {language === "lo"
                                            ? "ແຜນສົ່ງອອກ"
                                            : "Export Plan"}
                                        </div>
                                        <div className="overflow-x-auto rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]">
                                          <table className="w-full text-xs min-w-[760px]">
                                            <thead>
                                              <tr className="text-[#94a3b8] text-[11px] bg-[#f8fafc] dark:bg-[#12141f]">
                                                <th className="text-left py-2 px-3 font-medium">
                                                  {language === "lo" ? "ຊະນິດແຮ່" : "Mineral"}
                                                </th>
                                                <th className="text-right py-2 px-3 font-medium whitespace-nowrap">
                                                  {language === "lo" ? "ປະລິມານ (ລວມ)" : "Qty (Total)"}
                                                </th>
                                                <th className="text-right py-2 px-3 font-medium whitespace-nowrap">
                                                  {language === "lo" ? "ມູນຄ່າ (ລວມ)" : "Value (Total)"}
                                                  {currencyLabel && (
                                                    <span className="text-[9px] text-[#cbd5e1] ml-0.5">
                                                      ({currencyLabel})
                                                    </span>
                                                  )}
                                                </th>
                                                {periodNames.map((pn) => (
                                                  <th
                                                    key={pn}
                                                    className="text-right py-2 px-3 font-medium whitespace-nowrap"
                                                  >
                                                    {pn}
                                                  </th>
                                                ))}
                                                <th className="text-left py-2 px-3 font-medium whitespace-nowrap">
                                                  {language === "lo" ? "ປະເທດປາຍທາງ" : "Destination"}
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {plan.exportLines.map((p: any, ei: number) => {
                                                const g = lineGrids[ei];
                                                const bp = Array.isArray(g?.byPeriod)
                                                  ? g.byPeriod
                                                  : Array.isArray(g?.quarters)
                                                    ? g.quarters.map(
                                                        (c: any, i: number) => ({
                                                          period: `Q${i + 1}`,
                                                          ...c,
                                                        }),
                                                      )
                                                    : [];
                                                const cellByName = new Map<
                                                  string,
                                                  { qty: number; val: number }
                                                >();
                                                let totalVal = 0;
                                                for (const c of bp) {
                                                  const name = String(c?.period || "").trim();
                                                  if (!name) continue;
                                                  const q = Number(
                                                    String(c?.qty ?? "").replace(/,/g, ""),
                                                  ) || 0;
                                                  const v = Number(
                                                    String(c?.val ?? "").replace(/,/g, ""),
                                                  ) || 0;
                                                  cellByName.set(name, { qty: q, val: v });
                                                  totalVal += v;
                                                }
                                                const dest =
                                                  typeof p.buyer === "string" &&
                                                  p.buyer.trim() &&
                                                  p.buyer.trim() !== "—"
                                                    ? p.buyer.trim()
                                                    : g?.dest && String(g.dest).trim()
                                                      ? String(g.dest).trim()
                                                      : g?.party && String(g.party).trim()
                                                        ? String(g.party).trim()
                                                        : "—";
                                                return (
                                                  <tr
                                                    key={`e-${p.id}`}
                                                    className={`border-t border-[#f1f5f9] dark:border-[#1e293b] ${ei % 2 === 1 ? "bg-[#f8fafc] dark:bg-[#0f111a]/50 dark:bg-[#12141f]/40" : ""}`}
                                                  >
                                                    <td className="py-2 px-3 text-[#1e293b] dark:text-gray-200">
                                                      {language === "lo" ? p.mineral : p.mineralEn}
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-medium">
                                                      {fmt(p.qtaExport)}{" "}
                                                      <span className="text-[10px] text-[#94a3b8]">
                                                        {p.unit || unit}
                                                      </span>
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-medium text-[#ea580c]">
                                                      {totalVal > 0
                                                        ? totalVal.toLocaleString()
                                                        : "—"}
                                                    </td>
                                                    {periodNames.map((pn) => {
                                                      const c = cellByName.get(pn);
                                                      if (!c || (c.qty <= 0 && c.val <= 0)) {
                                                        return (
                                                          <td
                                                            key={pn}
                                                            className="py-2 px-3 text-right tabular-nums text-[#cbd5e1]"
                                                          >
                                                            —
                                                          </td>
                                                        );
                                                      }
                                                      return (
                                                        <td
                                                          key={pn}
                                                          className="py-2 px-3 text-right tabular-nums text-[#64748b]"
                                                        >
                                                          <div className="flex flex-col leading-tight">
                                                            <span className="font-medium text-[#1e293b] dark:text-gray-200">
                                                              {c.qty > 0
                                                                ? c.qty.toLocaleString()
                                                                : "—"}
                                                            </span>
                                                            {c.val > 0 && (
                                                              <span className="text-[10px] text-[#94a3b8]">
                                                                {c.val.toLocaleString()}
                                                              </span>
                                                            )}
                                                          </div>
                                                        </td>
                                                      );
                                                    })}
                                                    <td className="py-2 px-3 text-[#64748b]">🌏 {dest}</td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                      );
                                    })()}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {/* ── Pagination footer — matches Annual Quota tab ── */}
              <MTSTableFooter
                total={salesPlanPlans.length}
                page={spPage}
                pageSize={spPageSize}
                onPageChange={setSpPage}
                onPageSizeChange={(v) => { setSpPageSize(v); setSpPage(1); }}
              />
            </div>

            {/* ── Create / Edit Sales Plan Dialog ── */}
            {createSpOpen && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setCreateSpOpen(false);
                    setSpEditTarget(null);
                  }
                }}
              >
                <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-[20px] shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                  <div className="px-6 pt-5 pb-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#1e293b] dark:text-white">
                      {spEditTarget
                        ? language === "lo"
                          ? "ແກ້ໄຂແຜນການຈຳໜ່າຍ"
                          : "Edit Sales Plan"
                        : language === "lo"
                          ? "ສ້າງແຜນການຈຳໜ່າຍໃໝ່"
                          : "Create New Sales Plan"}
                    </h3>
                    <button
                      onClick={() => {
                        setCreateSpOpen(false);
                        setSpEditTarget(null);
                      }}
                      className="w-8 h-8 flex items-center justify-center rounded-xl text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="px-6 py-5 flex flex-col gap-4">
                    {/* Dependency check info */}
                    {quotaDisplayRows.filter((q) => q.approval === "approved").length >
                      0 && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
                          <CheckCircle2Icon className="w-4 h-4 text-emerald-600 shrink-0" />
                          <p className="text-xs text-emerald-700 dark:text-emerald-400 ">
                            {language === "lo"
                              ? `ໂຄຕ້າ ${formatNumber(quotaDisplayRows.filter((q) => q.approval === "approved").length)} ລາຍການ ຖືກອະນຸມັດ — ສາມາດສ້າງແຜນໄດ້`
                              : `${quotaDisplayRows.filter((q) => q.approval === "approved").length} approved quota(s) found — eligible to create plan`}
                          </p>
                        </div>
                      )}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo" ? "ບໍລິສັດ *" : "Company *"}
                        </label>
                        <input
                          value={spForm.company}
                          onChange={(e) =>
                            setSpForm({ ...spForm, company: e.target.value })
                          }
                          placeholder={
                            language === "lo"
                              ? "ຊື່ບໍລິສັດ..."
                              : "Company name..."
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo" ? "ຊະນິດແຮ່ທາດ *" : "Mineral *"}
                        </label>
                        <select
                          value={spForm.mineral}
                          onChange={(e) =>
                            setSpForm({ ...spForm, mineral: e.target.value })
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        >
                          {[
                            "ທອງຄຳ",
                            "ເງິນ",
                            "ທອງແດງ",
                            "ເຫຼັກ",
                            "ໂພຕາດ",
                            "ກາລ່ຽນ",
                          ].map((m) => (
                            <option key={m}>{m}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo"
                            ? "ປະເພດການຈຳໜ່າຍ *"
                            : "Sales Type *"}
                        </label>
                        <select
                          value={spForm.salesType}
                          onChange={(e) =>
                            setSpForm({ ...spForm, salesType: e.target.value })
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        >
                          <option value="ສົ່ງອອກ">
                            {language === "lo" ? "ສົ່ງອອກ" : "Export"}
                          </option>
                          <option value="ຂາຍພາຍໃນ">
                            {language === "lo" ? "ຂາຍພາຍໃນ" : "Domestic Sale"}
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo" ? "ໄລຍະ *" : "Period *"}
                        </label>
                        <select
                          value={spForm.period}
                          onChange={(e) =>
                            setSpForm({ ...spForm, period: e.target.value })
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        >
                          {[
                            "2025-2026 Q1",
                            "2025-2026 Q2",
                            "2025-2026 Q3",
                            "2025-2026 Q4",
                            "2026-2027 Q1",
                            "2026-2027 Q2",
                          ].map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo"
                            ? "ປະລິມານ (ໂຕນ) *"
                            : "Quantity (tons) *"}
                        </label>
                        <NumberInput
                          value={spForm.qty}
                          onChange={(v) => setSpForm({ ...spForm, qty: v })}
                          placeholder="0"
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo" ? "ຊື່ຜູ້ຊື້ *" : "Buyer Name *"}
                        </label>
                        <input
                          value={spForm.buyer}
                          onChange={(e) =>
                            setSpForm({ ...spForm, buyer: e.target.value })
                          }
                          placeholder={
                            language === "lo"
                              ? "ຊື່ຜູ້ຊື້ / ບໍລິສັດ..."
                              : "Buyer / company name..."
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                          {language === "lo" ? "ໝາຍເຫດ" : "Notes"}
                        </label>
                        <input
                          value={spForm.note}
                          onChange={(e) =>
                            setSpForm({ ...spForm, note: e.target.value })
                          }
                          placeholder="..."
                          className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="px-6 pb-5 flex items-center justify-end gap-2">
                    <button
                      onClick={() => {
                        setCreateSpOpen(false);
                        setSpEditTarget(null);
                      }}
                      className="h-10 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc]   transition-colors"
                    >
                      {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await handleCreateSalesPlan();
                          toast({
                            variant: "success",
                            description:
                              language === "lo"
                                ? "ບັນທຶກແຜນການຈຳໜ່າຍແລ້ວ"
                                : "Sales plan created.",
                          });
                        } catch (error) {
                          toast({
                            variant: "destructive",
                            description:
                              error instanceof Error
                                ? error.message
                                : "Failed to create sales plan",
                          });
                        }
                      }}
                      className="h-10 px-5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold  transition-colors"
                    >
                      {language === "lo" ? "ຍື່ນແຜນ" : "Submit Plan"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── DGM Review Dialog ── */}
            {dgmReviewId !== null && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setDgmReviewId(null);
                }}
              >
                {(() => {
                  const plan = salesPlans.find((p) => p.id === dgmReviewId);
                  if (!plan) return null;
                  // Normalize company/mineral before matching — plan (from
                  // /api/quota-sales) and q (from /api/quota-summary) are two
                  // sources whose raw strings can differ in case, whitespace,
                  // zero-width chars, or mineral spelling (ຄໍາ vs ທອງຄຳ). Raw
                  // === silently missed the match and hid the comparison panel.
                  const approvedQ = quotaDisplayRows.find(
                    (q) =>
                      normalizeQuotaLookupValue(q.company) ===
                        normalizeQuotaLookupValue(plan.company) &&
                      normalizeQuotaMineralLookupValue(q.mineral) ===
                        normalizeQuotaMineralLookupValue(plan.mineral) &&
                      q.approval === "approved",
                  );
                  const remaining = approvedQ
                    ? approvedQ.annual - approvedQ.used
                    : 0;
                  // Unclamped so an over-quota plan (qty > approved annual)
                  // turns the bar red and shows the true % (e.g. 200%). The
                  // bar WIDTH is clamped separately via Math.min(pct, 100).
                  // Guard annual === 0 to avoid Infinity/NaN.
                  const pct =
                    approvedQ && approvedQ.annual
                      ? (plan.qty / approvedQ.annual) * 100
                      : 0;
                  const planUnit = getQuotaDisplayUnit(plan.unit, language);
                  const approvedQuotaUnit = getQuotaDisplayUnit(
                    approvedQ?.unit,
                    language,
                  );
                  return (
                    <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-[20px] shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                      <div className="px-6 pt-5 pb-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
                            <ShieldCheckIcon className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white ">
                              {language === "lo"
                                ? "DGM ກວດສອບແຜນຈຳໜ່າຍ"
                                : "DGM Sales Plan Review"}
                            </h3>
                            <p className="text-[10px] text-[#94a3b8] ">
                              SP-{String(plan.id).slice(-4).padStart(4, "0")}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setDgmReviewId(null)}
                          className="w-8 h-8 flex items-center justify-center rounded-xl text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors"
                        >
                          <XIcon className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="px-6 py-5 flex flex-col gap-4">
                        <div className="p-4 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] space-y-2 text-xs ">
                          <div className="flex justify-between">
                            <span className="text-[#94a3b8]">
                              {language === "lo" ? "ບໍລິສັດ" : "Company"}:
                            </span>
                            <span className="font-semibold text-[#1e293b] dark:text-white">
                              {language === "lo" ? plan.company : plan.companyEn}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#94a3b8]">
                              {language === "lo" ? "ຊະນິດແຮ່" : "Mineral"}:
                            </span>
                            <span className="text-[#4f46e5] font-semibold">
                              {language === "lo" ? plan.mineral : plan.mineralEn}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#94a3b8]">
                              {language === "lo" ? "ຜູ້ຊື້" : "Buyer"}:
                            </span>
                            <span className="text-[#1e293b] dark:text-white">
                              {plan.buyer}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#94a3b8]">
                              {language === "lo" ? "ປະເພດ" : "Type"}:
                            </span>
                            <span>
                              {language === "lo"
                                ? plan.salesType
                                : plan.salesTypeEn}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#94a3b8]">
                              {language === "lo" ? "ປະລິມານ" : "Quantity"}:
                            </span>
                            <span className="font-bold text-[#1e293b] dark:text-white">
                              {plan.qty.toLocaleString()} {planUnit}
                            </span>
                          </div>
                        </div>
                        {approvedQ && (
                          <div>
                            <p className="text-xs font-semibold text-[#64748b] mb-2 ">
                              {language === "lo"
                                ? "ສຽບທຽບກັບໂຄຕ້າທີ່ໄດ້ຮັບ"
                                : "Compared to Approved Quota (Mining Plan)"}
                            </p>
                            <div className="h-2.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden mb-1.5">
                              <div
                                className={`h-full rounded-full ${pct > 100 ? "bg-red-500" : pct > 80 ? "bg-amber-500" : "bg-[#4f46e5]"}`}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[10px] text-[#94a3b8] ">
                              <span>
                                {language === "lo" ? "ຮ້ອງຂໍ" : "Requested"}:{" "}
                                {plan.qty.toLocaleString()} {planUnit}
                              </span>
                              <span>
                                {language === "lo" ? "ໂຄຕ້າ" : "Quota"}:{" "}
                                {approvedQ.annual.toLocaleString()} {approvedQuotaUnit} (
                                {pct.toFixed(0)}%)
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-2">
                              {remaining >= plan.qty ? (
                                <>
                                  <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-500" />
                                  <span className="text-xs text-emerald-600 dark:text-emerald-400 ">
                                    {language === "lo"
                                      ? "ໂຄຕ້າທີ່ຍັງເຫຼືອພຽງພໍ"
                                      : "Sufficient remaining quota"}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <AlertCircleIcon className="w-3.5 h-3.5 text-red-500" />
                                  <span className="text-xs text-red-600 dark:text-red-400 ">
                                    {language === "lo"
                                      ? "ໂຄຕ້າທີ່ຍັງເຫຼືອບໍ່ພຽງພໍ"
                                      : "Insufficient remaining quota"}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-semibold text-[#64748b] mb-1 block ">
                            {language === "lo" ? "ໝາຍເຫດ DGM" : "DGM Note"}
                          </label>
                          <input
                            value={dgmNoteInput}
                            onChange={(e) => setDgmNoteInput(e.target.value)}
                            placeholder={
                              language === "lo" ? "ໝາຍເຫດ..." : "Note..."
                            }
                            className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                          />
                        </div>
                      </div>
                      <div className="px-6 pb-5 flex items-center gap-2">
                        <button
                          onClick={async () => {
                            if (!plan) return;
                            try {
                              await handleReviewSalesPlan(
                                plan,
                                "rejected",
                                dgmNoteInput || "ຖືກປະຕິເສດໂດຍ DGM",
                              );
                              toast({
                                variant: "error",
                                description:
                                  language === "lo"
                                    ? "ປະຕິເສດແຜນການຈຳໜ່າຍແລ້ວ"
                                    : "Sales plan rejected.",
                              });
                            } catch (error) {
                              toast({
                                variant: "destructive",
                                description:
                                  error instanceof Error
                                    ? error.message
                                    : "Failed to reject sales plan",
                              });
                            }
                          }}
                          className="flex-1 h-10 rounded-xl border-2 border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 text-sm font-semibold  transition-colors"
                        >
                          {language === "lo" ? "ປະຕິເສດ" : "Reject"}
                        </button>
                        <button
                          onClick={async () => {
                            if (!plan) return;
                            try {
                              await handleReviewSalesPlan(
                                plan,
                                "approved",
                                dgmNoteInput || "ສອດຄ່ອງກັບແຜນຂຸດຄົ້ນ",
                              );
                              toast({
                                variant: "success",
                                description:
                                  language === "lo"
                                    ? "ອະນຸມັດແຜນການຈຳໜ່າຍແລ້ວ"
                                    : "Sales plan approved.",
                              });
                            } catch (error) {
                              toast({
                                variant: "destructive",
                                description:
                                  error instanceof Error
                                    ? error.message
                                    : "Failed to approve sales plan",
                              });
                            }
                          }}
                          className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold  transition-colors"
                        >
                          {language === "lo" ? "ອະນຸມັດ" : "Approve"}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {moduleTab === "declaration" && (
          <div className="p-3 sm:p-6 flex flex-col gap-4">
            {/* ── Declaration Status Stats ── 4 cards mapped to the
              declaration lifecycle: total → pending → approved → rejected.
              Counts use status filters; pending_tax doubles as "ລໍຖ້າ
              ອະນຸມັດ" since pending-tax is the gate before approval,
              and cancelled doubles as "ປະຕິເສດ" (rejected/cancelled
              both end the lifecycle). */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                title={
                  language === "lo"
                    ? "ການແຈ້ງຈຳໜ່າຍທັງໝົດ"
                    : "All Declarations"
                }
                value={formatNumber(declsMsd.length)}
                sub={language === "lo" ? "ລາຍການ" : "records"}
                icon={FileTextIcon}
                color="#4f46e5"
              />
              <StatCard
                title={
                  language === "lo" ? "ລໍຖ້າອະນຸມັດ" : "Pending Approval"
                }
                value={formatNumber(
                  declsMsd.filter(
                    (d) => d.status === "pending_tax" || d.status === "draft",
                  ).length,
                )}
                sub={language === "lo" ? "ລາຍການ" : "records"}
                icon={ClockIcon}
                color="#f59e0b"
              />
              <StatCard
                title={
                  language === "lo"
                    ? "ອະນຸມັດການແຈ້ງຈຳໜ່າຍແລ້ວ"
                    : "Approved Declarations"
                }
                value={formatNumber(declsMsd.filter((d) => d.status === "paid").length)}
                sub={language === "lo" ? "ລາຍການ" : "records"}
                icon={CheckCircle2Icon}
                color="#059669"
              />
              <StatCard
                title={language === "lo" ? "ປະຕິເສດ" : "Rejected"}
                value={formatNumber(
                  declsMsd.filter((d) => d.status === "cancelled").length,
                )}
                sub={language === "lo" ? "ລາຍການ" : "records"}
                icon={XCircleIcon}
                color="#ef4444"
              />
            </div>

            {/* ── Title row + Create button (per-tab quick action) ── */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                  {language === "lo"
                    ? "ລາຍການໜັງສືແຈ້ງຈຳໜ່າຍ"
                    : "Sales Declaration Records"}
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5">
                  {language === "lo"
                    ? "ຕ້ອງມີແຜນຈຳໜ່າຍທີ່ອະນຸມັດກ່ອນ ຈຶ່ງສ້າງການຈຳໜ່າຍໄດ້"
                    : "Requires an approved sales plan before creating a declaration"}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {moduleTab === "declaration" && (
                  <div id="quota-actions-target" />
                )}
                <button
                  data-testid="btn-create-decl-header"
                  onClick={() => {
                    if (!fQuota && approvedSalesPlanOptions[0]) {
                      setFQuota(String(approvedSalesPlanOptions[0].id));
                    }
                    // Route to full-page create instead of opening modal.
                    setLoc("/quota-management/create-declaration");
                  }}
                  className="flex items-center gap-2 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
                >
                  <PlusIcon className="w-4 h-4" />
                  {language === "lo" ? "ສ້າງແຈ້ງຈຳໜ່າຍ" : "New Declaration"}
                </button>
              </div>
            </div>

            {/* ── Declaration table — chrome matches the Annual Quota tab ── */}
            <div
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
              data-testid="table-declaration"
            >
              {/* Toolbar inside the card */}
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                {declBulkSel.count > 0 ? (
                  <BulkActionBar
                    count={declBulkSel.count}
                    itemLabelLao="ລາຍການ"
                    itemLabelEn="items"
                    onCancel={() => declBulkSel.clear()}
                    onMarkRead={handleDeclBulkMarkRead}
                    onDownload={handleDeclBulkDownload}
                    onDelete={() => setDeclBulkDeleteConfirm(true)}
                    busyDelete={declBulkDeleteBusy}
                  />
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap flex-1">
                      <div className="relative flex-1 max-w-sm">
                        <input
                          type="text"
                          value={declSearch}
                          onChange={(e) => {
                            setDeclSearch(e.target.value);
                            setDeclPage(1);
                          }}
                          placeholder={language === "lo" ? "ຄົ້ນຫາ…" : "Search…"}
                          className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                        />
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                      </div>
                      <DropdownFilter
                        value={declStatusFilter}
                        onChange={(v) => {
                          setDeclStatusFilter(v);
                          setDeclPage(1);
                        }}
                        icon={ClockIcon}
                        options={[
                          {
                            value: "all",
                            label: language === "lo" ? "ທຸກສະຖານະ" : "All Status",
                          },
                          {
                            value: "draft",
                            label:
                              language === "lo"
                                ? STATUS_CFG_MSD.draft.lo
                                : STATUS_CFG_MSD.draft.en,
                          },
                          {
                            value: "pending_tax",
                            label:
                              language === "lo"
                                ? STATUS_CFG_MSD.pending_tax.lo
                                : STATUS_CFG_MSD.pending_tax.en,
                          },
                          {
                            value: "paid",
                            label:
                              language === "lo"
                                ? STATUS_CFG_MSD.paid.lo
                                : STATUS_CFG_MSD.paid.en,
                          },
                          {
                            value: "cancelled",
                            label:
                              language === "lo"
                                ? STATUS_CFG_MSD.cancelled.lo
                                : STATUS_CFG_MSD.cancelled.en,
                          },
                        ]}
                      />
                      <span className="text-xs text-[#94a3b8] hidden sm:inline">
                        {filteredDecls.length}{" "}
                        {language === "lo" ? "ລາຍການ" : "records"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Columns settings — toggles per-column visibility,
                    same dropdown contract as the Annual Quota /
                    Sales Plan tabs. */}
                      <div className="relative" ref={declColSetRef}>
                        <Button
                          variant="outline"
                          className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                          onClick={() => setShowDeclColSet((p) => !p)}
                          data-testid="decl-col-settings-toggle"
                        >
                          <SlidersHorizontalIcon className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                          </span>
                        </Button>
                        {showDeclColSet && (
                          <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                            <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                              <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                                {isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                              </p>
                              <p className="text-[11px] text-[#94a3b8] mt-0.5">
                                {isLo
                                  ? "ເປີດ/ປິດຖັນທີ່ຕ້ອງການ"
                                  : "Toggle column visibility"}
                              </p>
                            </div>
                            <div className="py-1 max-h-72 overflow-y-auto">
                              {DECL_COLS.filter((c) => !c.alwaysVisible).map(
                                (col) => (
                                  <button
                                    key={col.key}
                                    onClick={() => toggleDeclCol(col.key)}
                                    className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                                  >
                                    <span className="text-sm text-[#1e293b] dark:text-white">
                                      {col.label}
                                    </span>
                                    <div
                                      className={`w-4 h-4 rounded border flex items-center justify-center ${declColVis[col.key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                                    >
                                      {declColVis[col.key] && (
                                        <span className="text-white text-[10px] font-bold">
                                          ✓
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          const headers = [
                            language === "lo" ? "ເລກທີ" : "Ref #",
                            language === "lo" ? "ວັນທີ" : "Date",
                            language === "lo" ? "ບໍລິສັດ" : "Company",
                            language === "lo" ? "ແຮ່ທາດ" : "Mineral",
                            language === "lo" ? "ປະລິມານ (T)" : "Qty (T)",
                            language === "lo" ? "ສະຖານະ" : "Status",
                          ];
                          const rows = filteredDecls.map((d: any) => [
                            d.id,
                            d.date,
                            d.company,
                            d.mineral,
                            d.qty,
                            d.status,
                          ]);
                          const csv = [headers, ...rows]
                            .map((r) =>
                              r.map((c: any) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","),
                            )
                            .join("\n");
                          const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = "sales_declarations.csv";
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        }}
                        className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                        data-testid="button-download-decl-csv"
                      >
                        <DownloadIcon className="size-4" />
                        <span>{language === "lo" ? "ດາວໂຫຼດ" : "Download"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#f8fafc] dark:bg-[#16192a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      <th className="py-3 px-3 w-[44px]">
                        <BulkCheckbox
                          checked={declAllVisibleSelected}
                          indeterminate={declSomeVisibleSelected}
                          onChange={(c) =>
                            c
                              ? declBulkSel.selectMany(declVisibleIds)
                              : declBulkSel.deselectMany(declVisibleIds)
                          }
                          ariaLabel="ເລືອກທຸກລາຍການທີ່ສະແດງ"
                          stopRowPropagation={false}
                        />
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] ">
                        {language === "lo" ? "ເລກທີ" : "Ref #"}
                      </th>
                      {declColVis.date && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] ">
                          {language === "lo" ? "ວັນທີ" : "Date"}
                        </th>
                      )}
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] ">
                        {language === "lo" ? "ບໍລິສັດ" : "Company"}
                      </th>
                      {declColVis.mineral && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] ">
                          {language === "lo" ? "ແຮ່ທາດ" : "Mineral"}
                        </th>
                      )}
                      {declColVis.qty && (
                        <th className="px-4 py-3 text-right text-xs font-semibold text-[#64748b] ">
                          {language === "lo" ? "ປະລິມານ (T)" : "Qty (T)"}
                        </th>
                      )}
                      {declColVis.status && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] ">
                          {language === "lo" ? "ສະຖານະ" : "Status"}
                        </th>
                      )}
                      {declColVis.action && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] ">
                          {language === "lo" ? "ການດຳເນີນ" : "Action"}
                        </th>
                      )}
                      {declColVis.lastUpdated && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] whitespace-nowrap">
                          {language === "lo" ? "ອັບເດດຫຼ້າສຸດ" : "Last Updated"}
                        </th>
                      )}
                      <th className="px-4 py-3 text-center text-xs font-semibold text-[#64748b] ">
                        {language === "lo" ? "ຈັດການ" : "Manage"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#2d3348]">
                    {pagedDecls.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-4 py-8 text-center text-xs text-[#94a3b8] "
                        >
                          {language === "lo"
                            ? "ບໍ່ພົບຂໍ້ມູນ"
                            : "No records found"}
                        </td>
                      </tr>
                    ) : (
                      pagedDecls.map((d) => {
                        const cfg = STATUS_CFG_MSD[d.status as DeclStatus_MSD];
                        const canSend = d.status === "pending_tax";
                        const declIsRowSelected = declBulkSel.isSelected(
                          String(d.id),
                        );
                        return (
                          <tr
                            key={d.id}
                            className={`transition-colors ${declIsRowSelected
                                ? "bg-[#eef2ff]/60 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                                : "hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                              }`}
                          >
                            <td className="py-3 px-3 align-middle">
                              <BulkCheckbox
                                checked={declIsRowSelected}
                                onChange={() =>
                                  declBulkSel.toggle(String(d.id))
                                }
                                ariaLabel="ເລືອກລາຍການນີ້"
                              />
                            </td>
                            <td className="px-4 py-3 text-xs font-mono text-[#4f46e5]">
                              {d.id}
                            </td>
                            {declColVis.date && (
                              <td className="px-4 py-3 text-xs text-[#64748b]">
                                {d.date}
                              </td>
                            )}
                            <td className="px-4 py-3 text-xs text-[#1e293b] dark:text-white font-medium ">
                              {language === "lo" ? d.company : d.companyEn}
                            </td>
                            {declColVis.mineral && (
                              <td className="px-4 py-3 text-xs text-[#4f46e5] ">
                                {language === "lo" ? d.mineral : d.mineralEn}
                              </td>
                            )}
                            {declColVis.qty && (
                              <td className="px-4 py-3 text-xs text-right font-semibold text-[#1e293b] dark:text-white ">
                                {d.qty.toLocaleString()}
                              </td>
                            )}
                            {declColVis.status && (
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium  ${cfg.bg}`}
                                >
                                  <cfg.icon className="w-3 h-3" />
                                  {language === "lo" ? cfg.lo : cfg.en}
                                </span>
                              </td>
                            )}
                            {declColVis.action && (
                              <td className="px-4 py-3">
                                {canSend && (
                                  <button
                                    onClick={() => {
                                      setModuleTab("annualQuota");
                                    }}
                                    className="flex items-center gap-1.5 h-7 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[10px] font-semibold transition-colors"
                                  >
                                    <CalculatorIcon className="w-3 h-3" />
                                    {language === "lo"
                                      ? "ຄິດໄລ່ພັນທະ"
                                      : "Royalty Calculation"}
                                  </button>
                                )}
                              </td>
                            )}
                            {declColVis.lastUpdated && (
                              <td className="px-4 py-3 text-xs text-[#64748b] whitespace-nowrap">
                                {formatLastUpdated(
                                  (d as any).updatedAt ??
                                  (d as any).createdAt ??
                                  d.date,
                                )}
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center">
                                <RowActionsMenu
                                  onEdit={() =>
                                    toast({
                                      title: "Coming Soon",
                                      description:
                                        "This feature is currently under development.",
                                    })
                                  }
                                  onDelete={async () =>
                                    await handleDeleteDeclaration(String(d.id))
                                  }
                                  isAdmin={isAdmin}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {/* ── Pagination footer — matches Annual Quota tab ── */}
              <MTSTableFooter
                total={filteredDecls.length}
                page={declPage}
                pageSize={declPageSize}
                onPageChange={setDeclPage}
                onPageSizeChange={(v) => { setDeclPageSize(v); setDeclPage(1); }}
              />
            </div>

            {/* Declaration-tab bulk delete confirm. */}
            {declBulkDeleteConfirm && (
              <div
                className="fixed inset-0 z-[1000] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
                role="dialog"
                aria-modal="true"
              >
                <div className="bg-white dark:bg-[#1e2235] w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-150">
                  <div className="flex items-start gap-3">
                    <div className="size-10 shrink-0 rounded-full bg-[#fef2f2] flex items-center justify-center">
                      <Trash2Icon className="size-5 text-[#dc2626]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="font-semibold text-[#1e293b] dark:text-white text-base">
                        ຢືນຢັນການລຶບ
                      </h2>
                      <p className="text-sm text-[#64748b] mt-1">
                        ກຳລັງຈະລຶບ {formatNumber(declBulkSel.count)} ລາຍການ.
                        ການລຶບນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-5">
                    <Button
                      variant="outline"
                      onClick={() => setDeclBulkDeleteConfirm(false)}
                      disabled={declBulkDeleteBusy}
                      className="h-9 px-4 rounded-lg"
                    >
                      ຍົກເລີກ
                    </Button>
                    <Button
                      onClick={() => void handleDeclBulkDeleteConfirmed()}
                      disabled={declBulkDeleteBusy}
                      className="h-9 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white gap-1.5"
                    >
                      <Trash2Icon className="size-4" />
                      <span>
                        {declBulkDeleteBusy
                          ? "ກຳລັງລຶບ..."
                          : `ລຶບ ${formatNumber(declBulkSel.count)} ລາຍການ`}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <Dialog
              open={createDeclOpen}
              onOpenChange={(open) => {
                setCreateDeclOpen(open);
                if (!open) resetDeclForm();
              }}
            >
              <DialogContent className="sm:max-w-[640px] rounded-3xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white">
                    {language === "lo"
                      ? "ສ້າງແຈ້ງການຈຳໜ່າຍແຮ່ທາດ"
                      : "Create Sales Declaration"}
                  </DialogTitle>
                </DialogHeader>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                      {language === "lo"
                        ? "ແຜນການຈຳໜ່າຍທີ່ອະນຸມັດ *"
                        : "Approved Sales Plan *"}
                    </label>
                    <select
                      value={fQuota}
                      onChange={(e) => setFQuota(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    >
                      <option value="">
                        {language === "lo" ? "ເລືອກແຜນ..." : "Select plan..."}
                      </option>
                      {approvedSalesPlanOptions.map((plan) => (
                        <option key={plan.id} value={String(plan.id)}>
                          {plan.company} · {plan.mineral} · {plan.period}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                      {language === "lo" ? "ສຳປະທານ" : "Concession"}
                    </label>
                    <input
                      value={fConcession}
                      onChange={(e) => setFConcession(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                      {language === "lo" ? "Stockpile" : "Stockpile"}
                    </label>
                    <select
                      value={fStockpile}
                      onChange={(e) => setFStockpile(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    >
                      <option value="">
                        {language === "lo" ? "ເລືອກ stockpile..." : "Select stockpile..."}
                      </option>
                      {stockpileOptions.map((stockpile) => (
                        <option key={stockpile.name} value={stockpile.name}>
                          {stockpile.name}
                        </option>
                      ))}
                    </select>
                    {fStockpile && (
                      <p className="mt-1 text-[11px] text-[#94a3b8]">
                        {language === "lo" ? "ຍອດຄົງເຫຼືອ" : "Available"}:{" "}
                        {selectedStockpileQty.toLocaleString()} {language === "lo" ? "ໂຕນ" : "tons"}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                      {language === "lo" ? "ປະລິມານ (T) *" : "Quantity (T) *"}
                    </label>
                    <NumberInput
                      value={fQty}
                      onChange={(v) => setFQty(v)}
                      className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    />
                    {msdStockpileError && (
                      <p className="mt-1 text-[11px] text-red-500">
                        {language === "lo"
                          ? "ປະລິມານເກີນຈຳນວນຄົງເຫຼືອໃນ stockpile"
                          : "Quantity exceeds stockpile balance."}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                      {language === "lo" ? "ລາຄາຕໍ່ໂຕນ *" : "Price per Ton *"}
                    </label>
                    <NumberInput
                      value={fPrice}
                      onChange={(v) => setFPrice(v)}
                      className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                      {language === "lo" ? "ຜູ້ຊື້" : "Buyer"}
                    </label>
                    <input
                      value={fBuyer}
                      onChange={(e) => setFBuyer(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    />
                  </div>
                  <div className="sm:col-span-2 grid grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#16192a] p-3">
                      <p className="text-[11px] text-[#94a3b8]">
                        {language === "lo" ? "ແຜນທີ່ເລືອກ" : "Selected Plan"}
                      </p>
                      <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {selectedApprovedSalesPlan
                          ? `${selectedApprovedSalesPlan.company} · ${selectedApprovedSalesPlan.mineral}`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#16192a] p-3">
                      <p className="text-[11px] text-[#94a3b8]">
                        {language === "lo" ? "ມູນຄ່າ" : "Total Value"}
                      </p>
                      <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {Number(msdQtyNum * msdPriceNum).toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#16192a] p-3">
                      <p className="text-[11px] text-[#94a3b8]">
                        {language === "lo" ? "Royalty 5%" : "Royalty 5%"}
                      </p>
                      <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {msdRoyaltyCalc.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-4">
                  <Button
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => {
                      setCreateDeclOpen(false);
                      resetDeclForm();
                    }}
                  >
                    {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-xl border-[#4f46e5] text-[#4f46e5]"
                    onClick={() => void handleSaveDeclDraft()}
                    disabled={declSaving}
                  >
                    {language === "lo" ? "ບັນທຶກຮ່າງ" : "Save Draft"}
                  </Button>
                  <Button
                    className="rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                    onClick={() => void handleDeclSubmit()}
                    disabled={declSaving}
                  >
                    {language === "lo" ? "ສົ່ງແຈ້ງການ" : "Submit Declaration"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
        {/* Annual & Sales-Plan bulk-delete confirms — rendered at page
            level (NOT inside the declaration-tab block) because their
            triggers live on the annualQuota / salesPlan tabs. They are
            fixed-overlay dialogs gated purely by their own boolean state,
            so mounting them unconditionally is safe. */}
        {annualBulkDeleteConfirm && (
          <div
            className="fixed inset-0 z-[1000] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white dark:bg-[#1e2235] w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-150">
              <div className="flex items-start gap-3">
                <div className="size-10 shrink-0 rounded-full bg-[#fef2f2] flex items-center justify-center">
                  <Trash2Icon className="size-5 text-[#dc2626]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-[#1e293b] dark:text-white text-base">
                    ຢືນຢັນການລຶບ
                  </h2>
                  <p className="text-sm text-[#64748b] mt-1">
                    ກຳລັງຈະລຶບ {formatNumber(annualBulkSel.count)} ລາຍການ.
                    ການລຶບນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <Button
                  variant="outline"
                  onClick={() => setAnnualBulkDeleteConfirm(false)}
                  disabled={annualBulkDeleteBusy}
                  className="h-9 px-4 rounded-lg"
                >
                  ຍົກເລີກ
                </Button>
                <Button
                  onClick={handleAnnualBulkDeleteConfirmed}
                  disabled={annualBulkDeleteBusy}
                  className="h-9 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white gap-1.5"
                >
                  <Trash2Icon className="size-4" />
                  <span>
                    {annualBulkDeleteBusy
                      ? "ກຳລັງລຶບ..."
                      : `ລຶບ ${formatNumber(annualBulkSel.count)} ລາຍການ`}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        )}
        {spBulkDeleteConfirm && (
          <div
            className="fixed inset-0 z-[1000] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white dark:bg-[#1e2235] w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-150">
              <div className="flex items-start gap-3">
                <div className="size-10 shrink-0 rounded-full bg-[#fef2f2] flex items-center justify-center">
                  <Trash2Icon className="size-5 text-[#dc2626]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-[#1e293b] dark:text-white text-base">
                    ຢືນຢັນການລຶບ
                  </h2>
                  <p className="text-sm text-[#64748b] mt-1">
                    ກຳລັງຈະລຶບ {formatNumber(spBulkSel.count)} ລາຍການ.
                    ການລຶບນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <Button
                  variant="outline"
                  onClick={() => setSpBulkDeleteConfirm(false)}
                  disabled={spBulkDeleteBusy}
                  className="h-9 px-4 rounded-lg"
                >
                  ຍົກເລີກ
                </Button>
                <Button
                  onClick={() => void handleSpBulkDeleteConfirmed()}
                  disabled={spBulkDeleteBusy}
                  className="h-9 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white gap-1.5"
                >
                  <Trash2Icon className="size-4" />
                  <span>
                    {spBulkDeleteBusy
                      ? "ກຳລັງລຶບ..."
                      : `ລຶບ ${formatNumber(spBulkSel.count)} ລາຍການ`}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        )}
        {/* ── Phase 1: Annual Quota transaction drawer ──────────────────
          Right-side slide-in panel shown when an admin clicks the
          ແຈ້ງຈຳໜ່າຍ qty in a row. Aggregates THREE data sources for
          the same (company, mineral, year):
          • Sales declarations (declsMsd) — ຍອດທີ່ ແຈ້ງຂາຍ
          • Transport manifests (originManifestsByKey) — ຍອດທີ່ ຂົນສົ່ງ
          • Carryover (salesPlanCarryoverQtyByKey) — ຍອດໂອນຈາກປີກ່ອນ
          Lets officers trace the rolled-up cell back to its source
          transactions without leaving the page. */}
        {annualDrawer &&
          (() => {
            const ck = normalizeQuotaLookupValue(annualDrawer.company);
            const mk = normalizeQuotaMineralLookupValue(annualDrawer.mineral);
            const declRows = declsMsd
              .filter((d) => {
                if (
                  normalizeQuotaLookupValue(d.company) !== ck ||
                  normalizeQuotaMineralLookupValue(d.mineral) !== mk
                )
                  return false;
                const dy = Number(String(d.date ?? "").slice(0, 4));
                return dy === annualDrawer.year;
              })
              // Newest first — admins reviewing recent activity see it
              // before history.
              .sort((a, b) =>
                String(b.date ?? "").localeCompare(String(a.date ?? "")),
              );
            // Year-scoped key — the map now buckets manifests by their
            // effective (linked-calc) year, the same way the row's ເຄື່ອນຍ້າຍ
            // total is computed, so no separate created_at post-filter is
            // needed (and the old one mis-parsed non-ISO created_at strings).
            const yearManifests =
              originManifestsByKey.get(
                `name:${ck}|mineral:${mk}|year:${annualDrawer.year}`,
              ) ?? [];
            const carryoverEntry =
              salesPlanCarryoverQtyByKey.get(
                `name:${ck}|mineral:${mk}|year:${annualDrawer.year}`,
              ) ?? null;
            const declTotal = declRows.reduce(
              (s, d) => s + (Number(d.qty) || 0),
              0,
            );
            const manifestTotal = yearManifests.reduce(
              (s, m: any) => s + (Number(m.declaredWeight) || 0),
              0,
            );
            return (
              <div
                className="fixed inset-0 z-[1100] bg-black/30 backdrop-blur-[2px] flex justify-end"
                onClick={() => setAnnualDrawer(null)}
              >
                <div
                  className="bg-white dark:bg-[#1a1d2e] w-full sm:max-w-[520px] h-full overflow-y-auto shadow-2xl flex flex-col animate-in slide-in-from-right"
                  onClick={(e) => e.stopPropagation()}
                  data-testid="annual-drawer"
                >
                  <div className="p-5 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#94a3b8] font-semibold">
                          {language === "lo"
                            ? "ລາຍການ ແຈ້ງຈຳໜ່າຍ"
                            : "Declaration Transactions"}
                        </p>
                        <h3 className="text-base font-bold text-[#1e293b] dark:text-white truncate">
                          {annualDrawer.company}
                        </h3>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                          {annualDrawer.mineral} · {annualDrawer.year}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAnnualDrawer(null)}
                        className="text-[#94a3b8] hover:text-[#1e293b] dark:text-white dark:hover:text-white p-1"
                        aria-label="Close"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-[#f3e8ff] dark:bg-[#3b1d7a]/30 px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ແຜນຈຳໜ່າຍ" : "Sales Plan"}
                        </p>
                        <p className="text-sm font-bold text-[#7c3aed] tabular-nums">
                          {annualDrawer.salesPlanQty.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#dcfce7] dark:bg-[#0f3d22] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ແຈ້ງຂາຍ" : "Declared"}
                        </p>
                        <p className="text-sm font-bold text-[#16a34a] tabular-nums">
                          {declTotal.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#dbeafe] dark:bg-[#0a2030] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ຂົນສົ່ງແລ້ວ" : "Shipped"}
                        </p>
                        <p className="text-sm font-bold text-[#0284c7] tabular-nums">
                          {manifestTotal.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {carryoverEntry && carryoverEntry.qty > 0 && (
                      <div className="mt-2 px-2.5 py-1.5 rounded-md bg-[#fef3c7] text-[#92400e] dark:bg-[#3f2d05] dark:text-[#fcd34d] text-[11px] font-semibold flex items-center gap-1.5">
                        ↻
                        {language === "lo"
                          ? `ມີ ${carryoverEntry.qty.toLocaleString()} ${annualDrawer.unit} ໂອນຈາກປີ ${carryoverEntry.sourceYear ?? "ກ່ອນ"}`
                          : `${carryoverEntry.qty.toLocaleString()} ${annualDrawer.unit} carried from ${carryoverEntry.sourceYear ?? "previous year"}`}
                      </div>
                    )}
                  </div>
                  <div className="p-5 flex-1 overflow-y-auto flex flex-col gap-4">
                    <section>
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <p className="text-[11px] font-bold text-[#1e293b] dark:text-white uppercase tracking-wider">
                          {language === "lo"
                            ? "ໃບແຈ້ງຈຳໜ່າຍ"
                            : "Sales Declarations"}
                          <span className="ml-1 text-[10px] text-[#94a3b8] font-normal">
                            ({declRows.length})
                          </span>
                        </p>
                        {/* Inline shortcut — close drawer, hop to the
                          Declaration tab, open create modal. Saves the
                          admin a navigation step when reviewing a row
                          and deciding "I need to add another one". */}
                        <button
                          type="button"
                          onClick={() => {
                            setAnnualDrawer(null);
                            setModuleTab("declaration");
                            setCreateDeclOpen(true);
                          }}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-[10px] font-semibold whitespace-nowrap"
                          data-testid="drawer-create-declaration"
                        >
                          +{" "}
                          {language === "lo"
                            ? "ສ້າງໃບແຈ້ງໃໝ່"
                            : "New declaration"}
                        </button>
                      </div>
                      {declRows.length === 0 ? (
                        <p className="text-xs text-[#94a3b8] py-4 text-center border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg">
                          {language === "lo"
                            ? "ຍັງບໍ່ມີໃບແຈ້ງ"
                            : "No declarations yet"}
                        </p>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {declRows.map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="text-[11px] font-mono font-bold text-[#7c3aed]">
                                  {d.id}
                                </span>
                                <span className="text-[10px] text-[#94a3b8]">
                                  {d.date}
                                  {d.buyer && d.buyer !== "—"
                                    ? ` · ${d.buyer}`
                                    : ""}
                                </span>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span className="text-xs font-bold text-[#1e293b] dark:text-white tabular-nums">
                                  {Number(d.qty).toLocaleString()}{" "}
                                  <span className="text-[10px] text-[#94a3b8] font-normal">
                                    {annualDrawer.unit}
                                  </span>
                                </span>
                                <span
                                  className={`text-[9px] font-bold uppercase ${d.status === "paid"
                                      ? "text-[#16a34a]"
                                      : d.status === "pending_tax"
                                        ? "text-[#d97706]"
                                        : d.status === "cancelled"
                                          ? "text-[#dc2626]"
                                          : "text-[#94a3b8]"
                                    }`}
                                >
                                  {d.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                  </div>
                  <div className="p-5 border-t border-[#e2e8f0] dark:border-[#2d3348] shrink-0 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAnnualDrawer(null)}
                      className="h-9 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                    >
                      {language === "lo" ? "ປິດ" : "Close"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        {/* Origin truck detail modal — opens when user clicks a "ຕົ້ນທາງ"
          cell. Lists the manifests behind the aggregated count + qty.
          Read-only view; mutating manifests still happens on
          /transport-manifest and /checkpoint-officer. */}
        {originDetailKey &&
          (() => {
            const list = originManifestsByKey.get(originDetailKey.key) ?? [];
            const totalQty = list.reduce(
              (s, m) => s + (Number(m.declaredWeight) || 0),
              0,
            );
            const completedCount = list.filter(
              (m) => m.status === "completed",
            ).length;
            return (
              <div
                className="fixed inset-0 z-[1100] bg-black/30 backdrop-blur-[2px] flex justify-end"
                onClick={() => setOriginDetailKey(null)}
              >
                <div
                  className="bg-white dark:bg-[#1a1d2e] w-full sm:max-w-[520px] h-full overflow-y-auto shadow-2xl flex flex-col animate-in slide-in-from-right"
                  onClick={(e) => e.stopPropagation()}
                  data-testid="origin-drawer"
                >
                  <div className="p-5 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#94a3b8] font-semibold">
                          {language === "lo"
                            ? "ລາຍລະອຽດລົດຂົນສົ່ງ (ຕົ້ນທາງ)"
                            : "Truck Dispatch Details (Origin)"}
                        </p>
                        <h3 className="text-base font-bold text-[#1e293b] dark:text-white truncate">
                          {originDetailKey.company}
                        </h3>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                          {originDetailKey.mineral}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOriginDetailKey(null)}
                        className="text-[#94a3b8] hover:text-[#1e293b] dark:text-white dark:hover:text-white p-1"
                        aria-label="Close"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ລົດທັງໝົດ" : "Trucks"}
                        </p>
                        <p className="text-sm font-bold text-[#4f46e5] tabular-nums">
                          {list.length}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#dbeafe] dark:bg-[#0a2030] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ນ້ຳໜັກ" : "Weight"}
                        </p>
                        <p className="text-sm font-bold text-[#0284c7] tabular-nums">
                          {totalQty.toLocaleString()} T
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#dcfce7] dark:bg-[#0f3d22] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ຜ່ານດ່ານ" : "Confirmed"}
                        </p>
                        <p className="text-sm font-bold text-[#16a34a] tabular-nums">
                          {formatNumber(completedCount)}/{list.length}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-5 flex-1 overflow-y-auto">
                    <p className="text-[11px] font-bold text-[#1e293b] dark:text-white uppercase tracking-wider mb-2">
                      {language === "lo"
                        ? "ໃບກຳກັບການຂົນສົ່ງ"
                        : "Transport Manifests"}
                      <span className="ml-1 text-[10px] text-[#94a3b8] font-normal">
                        ({list.length})
                      </span>
                    </p>
                    {list.length === 0 ? (
                      <p className="text-xs text-[#94a3b8] py-4 text-center border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg">
                        {language === "lo"
                          ? "ບໍ່ມີຂໍ້ມູນລົດ"
                          : "No truck data"}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {list.map((m: any) => {
                          const statusBadge =
                            m.status === "completed"
                              ? {
                                label:
                                  language === "lo" ? "ຜ່ານດ່ານ" : "Passed",
                                cls: "text-[#16a34a]",
                              }
                              : m.status === "flagged"
                                ? {
                                  label:
                                    language === "lo" ? "ຕ້ອງກວດ" : "Flagged",
                                  cls: "text-[#dc2626]",
                                }
                                : m.status === "at_wim"
                                  ? {
                                    label:
                                      language === "lo" ? "ກຳລັງຊັ່ງ" : "At WIM",
                                    cls: "text-[#a16207]",
                                  }
                                  : {
                                    label:
                                      language === "lo"
                                        ? "ກຳລັງຂົນສົ່ງ"
                                        : "In transit",
                                    cls: "text-[#4f46e5]",
                                  };
                          return (
                            <div
                              key={m.id}
                              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                              data-testid={`origin-detail-row-${m.id}`}
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="text-[11px] font-mono font-bold text-[#4f46e5]">
                                  {m.id}
                                </span>
                                <span className="text-[10px] text-[#94a3b8] truncate">
                                  {m.plate || "—"}
                                  {m.driver ? ` · ${m.driver}` : ""}
                                  {m.originMine ? ` · ${m.originMine}` : ""}
                                </span>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span className="text-xs font-bold text-[#1e293b] dark:text-white tabular-nums">
                                  {(Number(m.declaredWeight) || 0).toLocaleString()}{" "}
                                  <span className="text-[10px] text-[#94a3b8] font-normal">
                                    T
                                  </span>
                                </span>
                                <span
                                  className={`text-[9px] font-bold uppercase ${statusBadge.cls}`}
                                >
                                  {statusBadge.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="p-5 border-t border-[#e2e8f0] dark:border-[#2d3348] shrink-0 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOriginDetailKey(null)}
                      className="h-9 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                    >
                      {language === "lo" ? "ປິດ" : "Close"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        {/* Destination drawer — same shape as origin, but the manifest list
          is filtered to status === "completed" so admins see only the
          trucks that actually arrived at the checkpoint. */}
        {destDetailKey &&
          (() => {
            const allList =
              originManifestsByKey.get(destDetailKey.key) ?? [];
            const list = allList.filter((m: any) => m.status === "completed");
            const totalQty = list.reduce(
              (s, m) => s + (Number(m.declaredWeight) || 0),
              0,
            );
            return (
              <div
                className="fixed inset-0 z-[1100] bg-black/30 backdrop-blur-[2px] flex justify-end"
                onClick={() => setDestDetailKey(null)}
              >
                <div
                  className="bg-white dark:bg-[#1a1d2e] w-full sm:max-w-[520px] h-full overflow-y-auto shadow-2xl flex flex-col animate-in slide-in-from-right"
                  onClick={(e) => e.stopPropagation()}
                  data-testid="destination-drawer"
                >
                  <div className="p-5 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#94a3b8] font-semibold">
                          {language === "lo"
                            ? "ລາຍລະອຽດລົດທີ່ມາຮອດ (ປາຍທາງ)"
                            : "Arrived Truck Details (Destination)"}
                        </p>
                        <h3 className="text-base font-bold text-[#1e293b] dark:text-white truncate">
                          {destDetailKey.company}
                        </h3>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                          {destDetailKey.mineral}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDestDetailKey(null)}
                        className="text-[#94a3b8] hover:text-[#1e293b] dark:text-white dark:hover:text-white p-1"
                        aria-label="Close"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-[#dcfce7] dark:bg-[#0f3d22] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ລົດຜ່ານດ່ານ" : "Trucks"}
                        </p>
                        <p className="text-sm font-bold text-[#16a34a] tabular-nums">
                          {list.length}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#dbeafe] dark:bg-[#0a2030] px-2.5 py-2">
                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                          {language === "lo" ? "ນ້ຳໜັກ" : "Weight"}
                        </p>
                        <p className="text-sm font-bold text-[#0284c7] tabular-nums">
                          {totalQty.toLocaleString()} T
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-5 flex-1 overflow-y-auto">
                    <p className="text-[11px] font-bold text-[#1e293b] dark:text-white uppercase tracking-wider mb-2">
                      {language === "lo"
                        ? "ໃບກຳກັບການຂົນສົ່ງ ທີ່ມາຮອດ"
                        : "Arrived Manifests"}
                      <span className="ml-1 text-[10px] text-[#94a3b8] font-normal">
                        ({list.length})
                      </span>
                    </p>
                    {list.length === 0 ? (
                      <p className="text-xs text-[#94a3b8] py-4 text-center border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg">
                        {language === "lo"
                          ? "ຍັງບໍ່ມີລົດຜ່ານດ່ານ"
                          : "No arrived trucks yet"}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {list.map((m: any) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                            data-testid={`destination-detail-row-${m.id}`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="text-[11px] font-mono font-bold text-[#16a34a]">
                                {m.id}
                              </span>
                              <span className="text-[10px] text-[#94a3b8] truncate">
                                {m.plate || "—"}
                                {m.driver ? ` · ${m.driver}` : ""}
                                {m.checkpointId ? ` · ${m.checkpointId}` : ""}
                              </span>
                            </div>
                            <div className="flex flex-col items-end shrink-0">
                              <span className="text-xs font-bold text-[#1e293b] dark:text-white tabular-nums">
                                {(Number(m.declaredWeight) || 0).toLocaleString()}{" "}
                                <span className="text-[10px] text-[#94a3b8] font-normal">
                                  T
                                </span>
                              </span>
                              <span className="text-[9px] font-bold uppercase text-[#16a34a]">
                                {language === "lo" ? "ຜ່ານດ່ານ" : "Passed"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="p-5 border-t border-[#e2e8f0] dark:border-[#2d3348] shrink-0 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setDestDetailKey(null)}
                      className="h-9 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                    >
                      {language === "lo" ? "ປິດ" : "Close"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
      {annualCreateNode}
      {salesPlanCreateNode}
      {declarationCreateNode}

      {/* ── Rollover Dialog ─────────────────────────────────────────── */}
      <Dialog
        open={rolloverTarget !== null}
        onOpenChange={(open) => {
          // Block close while the rollover request is in flight, and
          // reset ALL form fields on close so re-opening doesn't
          // pre-populate from the previous run (the prior reset missed
          // rolloverTargetYear / rolloverHalf / rolloverFineType /
          // rolloverFineReason, leaking state between sessions).
          if (!open && !rolloverBusy) {
            setRolloverTarget(null);
            setRolloverTargetYear("");
            setRolloverHalf("full");
            setRolloverNoteInput("");
            setRolloverWithFine(false);
            setRolloverFineAmount("");
            setRolloverFineType("rollover_penalty");
            setRolloverFineReason("");
            setRolloverFormError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[560px] rounded-3xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <GitBranchIcon className="w-5 h-5 text-emerald-600" />
              {t(lb.rolloverDialogTitle, language)}
            </DialogTitle>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] pt-1">
              {t(lb.rolloverDialogDesc, language)}
            </p>
          </DialogHeader>
          {rolloverTarget && (
            <div className="flex flex-col gap-4 pt-2">
              <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b] mb-1">
                  {t(lb.rolloverParent, language)}
                </div>
                <div className="text-sm font-semibold text-[#1e293b] dark:text-white">
                  {rolloverTarget.company}
                </div>
                <div className="text-xs text-[#64748b] mt-0.5">
                  {rolloverTarget.mineral} · {t(lb.year, language)}{" "}
                  {rolloverTarget.year}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[11px] text-[#64748b]">
                    {t(lb.rolloverRemaining, language)}:
                  </span>
                  <span className="text-base font-bold text-emerald-600 tabular-nums">
                    {rolloverTarget.remaining.toLocaleString()} {rolloverTarget.unit}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                    {t(lb.rolloverTargetYear, language)}
                  </label>
                  <input
                    type="number"
                    value={rolloverTargetYear}
                    onChange={(e) => {
                      setRolloverTargetYear(e.target.value);
                      if (rolloverFormError) setRolloverFormError(null);
                    }}
                    min={rolloverTarget.year}
                    max={rolloverTarget.year + 10}
                    className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                    {t(lb.rolloverTargetHalf, language)}
                  </label>
                  <select
                    value={rolloverHalf}
                    onChange={(e) =>
                      setRolloverHalf(e.target.value as "h1" | "h2" | "full")
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                  >
                    <option value="full">{t(lb.rolloverHalfFull, language)}</option>
                    <option value="h1">{t(lb.rolloverHalfH1, language)}</option>
                    <option value="h2">{t(lb.rolloverHalfH2, language)}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {t(lb.rolloverNote, language)}
                </label>
                <textarea
                  value={rolloverNoteInput}
                  onChange={(e) => setRolloverNoteInput(e.target.value)}
                  placeholder={t(lb.rolloverNoteHint, language)}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                />
              </div>

              <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rolloverWithFine}
                    onChange={(e) => setRolloverWithFine(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {t(lb.rolloverWithFine, language)}
                  </span>
                </label>
                {rolloverWithFine && (
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                        {t(lb.rolloverFineType, language)}
                      </label>
                      <select
                        value={rolloverFineType}
                        onChange={(e) => setRolloverFineType(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                      >
                        <option value="rollover_penalty">
                          {t(lb.rolloverFinePenalty, language)}
                        </option>
                        <option value="underuse">
                          {t(lb.rolloverFineUnderuse, language)}
                        </option>
                        <option value="late_report">
                          {t(lb.rolloverFineLate, language)}
                        </option>
                        <option value="manual">
                          {t(lb.rolloverFineManual, language)}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                        {t(lb.fineAmountLabel, language)}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={rolloverFineAmount}
                        onChange={(e) => {
                          setRolloverFineAmount(e.target.value);
                          if (rolloverFormError) setRolloverFormError(null);
                        }}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                        {t(lb.fineReasonLabel, language)}
                      </label>
                      <input
                        type="text"
                        value={rolloverFineReason}
                        onChange={(e) => setRolloverFineReason(e.target.value)}
                        placeholder={t(lb.fineReasonHint, language)}
                        className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {rolloverFormError && (
                <div
                  className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-3 py-2 text-xs text-red-600 dark:text-red-300"
                  data-testid="rollover-form-error"
                >
                  {rolloverFormError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    // Mirror the dialog onOpenChange reset — keep the
                    // Cancel button consistent with ESC/X behavior.
                    if (rolloverBusy) return;
                    setRolloverTarget(null);
                    setRolloverTargetYear("");
                    setRolloverHalf("full");
                    setRolloverNoteInput("");
                    setRolloverWithFine(false);
                    setRolloverFineAmount("");
                    setRolloverFineType("rollover_penalty");
                    setRolloverFineReason("");
                    setRolloverFormError(null);
                  }}
                  disabled={rolloverBusy}
                >
                  {t(lb.rolloverCancel, language)}
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={submitRollover}
                  disabled={rolloverBusy || rolloverFormError !== null}
                  data-testid="btn-confirm-rollover"
                >
                  {rolloverBusy ? (
                    <span className="flex items-center gap-2">
                      <ClockIcon className="w-4 h-4 animate-spin" />
                      {language === "lo" ? "ກຳລັງດຳເນີນ..." : "Processing..."}
                    </span>
                  ) : (
                    <>
                      <CheckIcon className="w-4 h-4 mr-1" />
                      {t(lb.rolloverConfirm, language)}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Fines Panel (per-plan fines list w/ pay/waive actions) ──── */}
      <Dialog
        open={finesPanelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setFinesPanelTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[640px] rounded-3xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <BanknoteIcon className="w-5 h-5 text-amber-500" />
              {language === "lo"
                ? "ລາຍການຄ່າປັບຂອງແຜນນີ້"
                : "Fines for this plan"}
            </DialogTitle>
          </DialogHeader>
          {finesPanelTarget && (
            <div className="flex flex-col gap-3 pt-2">
              <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {finesPanelTarget.company}
                  </div>
                  <div className="text-xs text-[#64748b]">
                    {t(lb.year, language)} {finesPanelTarget.year} · plan #
                    {finesPanelTarget.quotaPlanId}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs border-amber-300 text-amber-700 hover:bg-amber-50"
                  onClick={() => {
                    setFineTarget({
                      quotaPlanId: finesPanelTarget.quotaPlanId,
                      company: finesPanelTarget.company,
                      year: finesPanelTarget.year,
                    });
                  }}
                >
                  <PlusIcon className="w-3.5 h-3.5 mr-1" />
                  {t(lb.fineCreateAction, language)}
                </Button>
              </div>

              <div className="max-h-96 overflow-y-auto flex flex-col gap-2">
                {(finesByPlanId.get(finesPanelTarget.quotaPlanId) ?? []).length ===
                  0 && (
                    <div className="text-center py-8 text-sm text-[#94a3b8]">
                      {language === "lo" ? "ບໍ່ມີຄ່າປັບ" : "No fines yet"}
                    </div>
                  )}
                {(finesByPlanId.get(finesPanelTarget.quotaPlanId) ?? []).map(
                  (f: any) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-3 flex items-start gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge
                            className={`border-0 text-[10px] uppercase tracking-wide ${f.fineType === "rollover_penalty" ? "bg-indigo-100 text-indigo-700" : f.fineType === "underuse" ? "bg-amber-100 text-amber-700" : f.fineType === "late_report" ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-700"}`}
                          >
                            {f.fineType === "rollover_penalty"
                              ? t(lb.rolloverFinePenalty, language)
                              : f.fineType === "underuse"
                                ? t(lb.rolloverFineUnderuse, language)
                                : f.fineType === "late_report"
                                  ? t(lb.rolloverFineLate, language)
                                  : t(lb.rolloverFineManual, language)}
                          </Badge>
                          <Badge
                            className={`border-0 text-[10px] ${f.status === "paid" ? "bg-emerald-100 text-emerald-700" : f.status === "waived" ? "bg-slate-100 text-slate-700" : "bg-red-100 text-red-700"}`}
                          >
                            {f.status === "paid"
                              ? t(lb.finePaidStatus, language)
                              : f.status === "waived"
                                ? t(lb.fineWaived, language)
                                : t(lb.finePending, language)}
                          </Badge>
                        </div>
                        <div className="text-base font-bold text-[#1e293b] dark:text-white tabular-nums">
                          ₭{Number(f.fineAmount ?? 0).toLocaleString()}
                        </div>
                        {f.fineReason && (
                          <div className="text-xs text-[#64748b] mt-1">
                            {f.fineReason}
                          </div>
                        )}
                        <div className="text-[10px] text-[#94a3b8] mt-1">
                          #{f.id} ·{" "}
                          {f.createdAt
                            ? new Date(f.createdAt).toLocaleDateString()
                            : "—"}
                          {f.paidAt && (
                            <>
                              {" · "}
                              {language === "lo" ? "ຊຳລະ:" : "Paid:"}{" "}
                              {new Date(f.paidAt).toLocaleDateString()}
                            </>
                          )}
                        </div>
                      </div>
                      {f.status === "pending" && (
                        <div className="flex flex-col gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => updateFineStatus(f.id, "paid")}
                            disabled={pendingFineId === f.id}
                          >
                            {pendingFineId === f.id ? (
                              <ClockIcon className="w-3 h-3 mr-1 animate-spin" />
                            ) : (
                              <CheckIcon className="w-3 h-3 mr-1" />
                            )}
                            {t(lb.finePayAction, language)}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-xs border-slate-300"
                            onClick={() => updateFineStatus(f.id, "waived")}
                            disabled={pendingFineId === f.id}
                          >
                            {pendingFineId === f.id ? (
                              <ClockIcon className="w-3 h-3 mr-1 animate-spin" />
                            ) : (
                              <BanIcon className="w-3 h-3 mr-1" />
                            )}
                            {t(lb.fineWaiveAction, language)}
                          </Button>
                        </div>
                      )}
                    </div>
                  ),
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => setFinesPanelTarget(null)}
                >
                  {language === "lo" ? "ປິດ" : "Close"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Create Fine Dialog ───────────────────────────────────────── */}
      <Dialog
        open={fineTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFineTarget(null);
            setFineAmountInput("");
            setFineReasonInput("");
            setFineTypeInput("underuse");
          }
        }}
      >
        <DialogContent className="sm:max-w-[480px] rounded-3xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <AlertTriangleIcon className="w-5 h-5 text-amber-500" />
              {t(lb.fineDialogTitle, language)}
            </DialogTitle>
          </DialogHeader>
          {fineTarget && (
            <div className="flex flex-col gap-4 pt-2">
              <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] p-3">
                <div className="text-sm font-semibold text-[#1e293b] dark:text-white">
                  {fineTarget.company}
                </div>
                <div className="text-xs text-[#64748b] mt-0.5">
                  {t(lb.year, language)} {fineTarget.year} · plan #
                  {fineTarget.quotaPlanId}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                    {t(lb.rolloverFineType, language)}
                  </label>
                  <select
                    value={fineTypeInput}
                    onChange={(e) => setFineTypeInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                  >
                    <option value="underuse">
                      {t(lb.rolloverFineUnderuse, language)}
                    </option>
                    <option value="late_report">
                      {t(lb.rolloverFineLate, language)}
                    </option>
                    <option value="manual">
                      {t(lb.rolloverFineManual, language)}
                    </option>
                    <option value="rollover_penalty">
                      {t(lb.rolloverFinePenalty, language)}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                    {t(lb.fineAmountLabel, language)}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fineAmountInput}
                    onChange={(e) => setFineAmountInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {t(lb.fineReasonLabel, language)}
                </label>
                <textarea
                  value={fineReasonInput}
                  onChange={(e) => setFineReasonInput(e.target.value)}
                  placeholder={t(lb.fineReasonHint, language)}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setFineTarget(null)}
                  disabled={fineBusy}
                >
                  {t(lb.rolloverCancel, language)}
                </Button>
                <Button
                  className="bg-amber-500 hover:bg-amber-600 text-white"
                  onClick={submitCreateFine}
                  disabled={fineBusy}
                  data-testid="btn-confirm-create-fine"
                >
                  {fineBusy ? (
                    <span className="flex items-center gap-2">
                      <ClockIcon className="w-4 h-4 animate-spin" />
                      {language === "lo" ? "ກຳລັງສ້າງ..." : "Creating..."}
                    </span>
                  ) : (
                    t(lb.fineCreateAction, language)
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
