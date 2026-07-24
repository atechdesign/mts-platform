import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { formatCertRef } from "@/lib/formatCertRef";
import { NumberInput } from "@/components/NumberInput";
import { RealQrCode } from "@/components/RealQrCode";
import { useToast } from "@/hooks/use-toast";
import { useReadStatus } from "@/lib/useReadStatus";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  QrCodeIcon,
  FileCheckIcon,
  SearchIcon,
  PlusIcon,
  PrinterIcon,
  ArrowLeftIcon,
  EyeIcon,
  BadgeCheckIcon,
  PenLineIcon,
  CheckCircle2Icon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  FileTextIcon,
  TruckIcon,
  MapPinIcon,
  BuildingIcon,
  PackageIcon,
  DownloadIcon,
  CopyIcon,
  LogOutIcon,
  ChevronDownIcon,
  FilterIcon,
  GitBranchIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  XIcon,
  TimerIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  RouteIcon,
  BotIcon,
  ClipboardCheckIcon,
  ChevronRightIcon,
  UserIcon,
  AlertCircleIcon,
  SlidersHorizontalIcon,
  ChevronLeftIcon,
  ClipboardListIcon,
  CalculatorIcon,
  BanknoteIcon,
  ExternalLinkIcon,
  Maximize2Icon,
  ZoomInIcon,
  ZoomOutIcon,
  CalendarIcon,
  CheckIcon,
} from "lucide-react";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { formatNumber } from "@/lib/utils";
import MovementCertificate from "@/components/MovementCertificate";
import { SignedDocumentSection } from "@/components/SignedDocumentSection";
import { SignedPermitUploadModal } from "@/components/SignedPermitUploadModal";
import { ApprovalOtpDialog } from "@/components/approval/ApprovalOtpDialog";
import { useApprovalSignoff } from "@/hooks/useApprovalSignoff";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { getSavedCalculations } from "@/lib/calculationStore";
import { normalizeSearchText } from "@/lib/searchText";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { getMovementPermitDocumentNumber } from "@/lib/documentNumber";
import { MineralIconLabel } from "@/lib/mineralIcons";
import { useMineralIconRecords } from "@/hooks/useMineralIconRecords";
import {
  TRANSPORT_MANIFESTS_VIEW_KEY,
  fetchTransportManifestViews,
  type TransportManifestView,
} from "@/lib/transportManifests";
import {
  buildEPermitManifestVehicleIndex,
  getEPermitManifestStatusLabel,
  getEPermitManifestTaxPaymentLabel,
  getEPermitManifestTaxPaymentState,
  getEPermitManifestVehicleType,
  getEPermitManifestVehicleTypeLabel,
  getEPermitVehicleSummary,
} from "@/lib/ePermitTransportDetails";
import { vehiclePlateTextClassName } from "@/lib/vehiclePlateText";
import { FleetPlateFlag } from "@/components/PlateCountryFlag";
import type { ESignatureSnapshot } from "@/lib/calculation-workflow";

type Lang = "lo" | "en";
type Status =
  | "waiting"
  | "pending_review"
  | "pending_permit"
  | "in_transit"
  | "arrived_checkpoint"
  | "exported"
  | "cancelled"
  | "rejected"
  | "completed";

const STATUS_CONFIG: Record<
  Status,
  {
    lo: string;
    en: string;
    cls: string;
    icon: typeof CheckCircleIcon;
    dot: string;
  }
> = {
  waiting: {
    lo: "ລໍຖ້າ",
    en: "Waiting",
    cls: "bg-slate-50 dark:bg-[#0f111a] text-slate-600 dark:bg-slate-900/20 dark:text-slate-400",
    icon: ClockIcon,
    dot: "bg-slate-400",
  },
  pending_review: {
    lo: "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ",
    en: "Waiting Movement Approval",
    cls: "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
    icon: ClockIcon,
    dot: "bg-blue-500",
  },
  pending_permit: {
    lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ",
    en: "Awaiting Movement Certificate",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
    icon: TimerIcon,
    dot: "bg-amber-500",
  },
  in_transit: {
    lo: "ກຳລັງເຄື່ອນຍ້າຍ",
    en: "In Transit",
    cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400",
    icon: TruckIcon,
    dot: "bg-indigo-500",
  },
  arrived_checkpoint: {
    lo: "ມາຮອດດ່ານ",
    en: "Arrived at Checkpoint",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-600",
    icon: MapPinIcon,
    dot: "bg-amber-500",
  },
  exported: {
    lo: "ສົ່ງອອກສຳເລັດ",
    en: "Exported",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
    icon: CheckCircleIcon,
    dot: "bg-emerald-500",
  },
  completed: {
    lo: "ເຄື່ອນຍ້າຍສຳເລັດ",
    en: "Completed",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
    icon: CheckCircleIcon,
    dot: "bg-emerald-500",
  },
  cancelled: {
    lo: "ຍົກເລີກ",
    en: "Cancelled",
    cls: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400",
    icon: XCircleIcon,
    dot: "bg-red-500",
  },
  rejected: {
    lo: "ປະຕິເສດອອກໃບອະນູຍາດເຄື່ອນຍ້າຍ",
    en: "Permit Rejected",
    cls: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400",
    icon: XCircleIcon,
    dot: "bg-red-500",
  },
};

const CHECKPOINTS = [
  {
    id: "CP-SVK",
    name: "ດ່ານສະຫວັນນະເຂດ",
    nameEn: "Savannakhet Border Gate",
    country: "ລາວ-ຫວຽດນາມ",
  },
  {
    id: "CP-NPN",
    name: "ດ່ານນາເພົ້າ",
    nameEn: "Na Phao Border Gate",
    country: "ລາວ-ຫວຽດນາມ",
  },
  {
    id: "CP-LBW",
    name: "ດ່ານລາວບາວ",
    nameEn: "Lao Bao Border Gate",
    country: "ລາວ-ຫວຽດນາມ",
  },
  {
    id: "CP-BTN",
    name: "ດ່ານບໍ່ເຕັນ",
    nameEn: "Boten Border Gate",
    country: "ລາວ-ຈີນ",
  },
  {
    id: "CP-NPW",
    name: "ດ່ານນ້ຳພາວ",
    nameEn: "Nam Phao Gate",
    country: "ລາວ-ຈີນ",
  },
  {
    id: "CP-HXY",
    name: "ດ່ານຫ້ວຍຊາຍ",
    nameEn: "Houay Xay Border Gate",
    country: "ລາວ-ໄທ",
  },
  {
    id: "CP-VNT",
    name: "ດ່ານວັງເຕົ່າ",
    nameEn: "Vang Tao Border Gate",
    country: "ລາວ-ໄທ",
  },
  {
    id: "CP-TXK",
    name: "ດ່ານທ່າແຂກ",
    nameEn: "Thakhek Port Gate",
    country: "ລາວ-ຫວຽດນາມ",
  },
];

const ISSUES = [
  {
    id: "MM-2026-007",
    issue: { lo: "ລໍຖ້ານານ > 48 ຊົ່ວໂມງ", en: "Waiting > 48 hours" },
  },
  {
    id: "MM-2026-009",
    issue: { lo: "ຄຳຮ້ອງໃໝ່ ຕ້ອງກວດສອບ", en: "New request needs review" },
  },
];

const WORKFLOW_STEPS = [
  {
    dept: { lo: "ຜູ້ຍື່ນຂໍ", en: "Applicant" },
    role: { lo: "ລໍຖ້າອອກໃບອະນຸຍາດ", en: "Awaiting Permit" },
    icon: TimerIcon,
    color: "bg-[#fffbeb] text-[#f59e0b]",
  },
  {
    dept: { lo: "ເຈົ້າໜ້າທີ່", en: "Officer" },
    role: { lo: "ອອກໃບອະນຸຍາດສຳເລັດ", en: "Permit Issued" },
    icon: FileCheckIcon,
    color: "bg-[#f0fdf4] text-[#16a34a]",
  },
];

const WORKFLOW_PEOPLE = {
  step1: {
    name: "ບຸນຄຳ ສີດາ",
    nameEn: "Bounkhame Sida",
    position: "ຜູ້ຈັດການທົ່ວໄປ",
    positionEn: "General Manager",
    initials: "ບດ",
    bg: "bg-blue-500",
  },
  step2: {
    name: "ສົມພອນ ດາລາ",
    nameEn: "Somphone Dala",
    position: "ຫົວໜ້າພະແນກຮັບເອກະສານ",
    positionEn: "Head of Doc. Reception",
    dept: {
      lo: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
      en: "Dept. of State Asset Management",
    },
    initials: "ສດ",
    bg: "bg-indigo-600",
  },
  step3: {
    name: "ອານຸສອນ ແສງຈັນ",
    nameEn: "Anousone Sengchanh",
    position: "ຫົວໜ້າກົມ",
    positionEn: "Director General",
    dept: {
      lo: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
      en: "Dept. of State Asset Management",
    },
    initials: "ອສ",
    bg: "bg-green-600",
  },
} as const;

// ── Movement Request Feature ───────────────────────────────────────────────

interface PaymentCertificate {
  id: string;
  certNumber: string;
  company: string;
  companyEn?: string;
  mineral: string;
  mineralEn?: string;
  maxQuotaTons: number;
  isCalculated: boolean;
  hasPaymentCertificate: boolean;
  paymentDate: string;
  concession: string;
  origin?: string;
  destination?: string;
  plate?: string;
  driver?: string;
  driverLicense?: string;
}

type MovementRequestStatus =
  | "draft"
  | "pending_payment_verify"
  | "approved"
  | "issued"
  | "rejected"
  | "cancelled";

interface MovementRequest {
  id: string;
  certId: string;
  certNumber: string;
  company: string;
  mineral: string;
  maxQuotaTons: number;
  requestedTons: number;
  origin: string;
  destination: string;
  plate: string;
  driver: string;
  remark: string;
  status: MovementRequestStatus;
  createdDate: string;
  concession: string;
  calcRefId?: string;
  issuedDate?: string;
  source?: "movement_request" | "permit";
  permitStatus?: Status;
  permitDate?: string;
  approvedBy?: string;
  eSignature?: ESignatureSnapshot;
  driverLicense?: string;
  companyEn?: string;
  mineralEn?: string;
  quotaRef?: string;
  requestDate?: string;
  movementCertNumber?: string;
  createdAt?: string;
  documents?: PermitRequestRecord["documents"];
  signedDocument?: SignedDocumentRecord;
}

function normalizeCalculationReference(value?: string | null): string {
  const text = String(value ?? "").trim();
  const routeMatch = text.match(/\/resource-calculation\/([^/?#]+)/);
  const raw = routeMatch ? routeMatch[1] : text;
  try {
    return decodeURIComponent(raw).replace(/^#/, "").trim();
  } catch {
    return raw.replace(/^#/, "").trim();
  }
}

function normalizePermitMatchText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

function normalizePermitMatchDate(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return text.slice(0, 10);
}

function getPermitIdSequence(value: unknown): number {
  return Number.parseInt(String(value ?? "").split("-").pop() || "", 10) || 0;
}

function getPermitCalculationCandidates(permit: PermitRequestRecord): string[] {
  const docs = permit.documents || {};
  return Array.from(
    new Set(
      [
        permit.calculationId,
        docs.calcLetterId,
        docs.calculationLetterHref,
        docs.taxrisNoticeHref,
        docs.obligationCertificateHref,
      ]
        .map((value) => normalizeCalculationReference(value))
        .filter(Boolean),
    ),
  );
}

function calculateEmbeddedPermitMatchScore(
  permit: PermitRequestRecord,
  embeddedCalculationIdText: string,
  embeddedCompanyText: string,
  embeddedMineralText: string,
  embeddedCreatedDateText: string,
): number {
  if (
    embeddedCalculationIdText &&
    getPermitCalculationCandidates(permit).includes(embeddedCalculationIdText)
  ) {
    return 10_000;
  }

  let score = 0;
  const permitCompanyText = normalizePermitMatchText(permit.company);
  if (
    embeddedCompanyText &&
    permitCompanyText &&
    (permitCompanyText === embeddedCompanyText ||
      permitCompanyText.includes(embeddedCompanyText) ||
      embeddedCompanyText.includes(permitCompanyText))
  ) {
    score += 500;
  }

  const permitMineralText = normalizePermitMatchText(permit.mineral);
  if (
    embeddedMineralText &&
    permitMineralText &&
    (permitMineralText === embeddedMineralText ||
      permitMineralText.includes(embeddedMineralText) ||
      embeddedMineralText.includes(permitMineralText))
  ) {
    score += 150;
  }

  const permitDates = [
    permit.requestDate,
    permit.permitDate,
    permit.createdAt,
  ]
    .map(normalizePermitMatchDate)
    .filter(Boolean);
  if (embeddedCreatedDateText && permitDates.includes(embeddedCreatedDateText)) {
    score += 75;
  }

  return score;
}

const MR_STATUS_CFG: Record<
  MovementRequestStatus,
  { lo: string; en: string; cls: string; dot: string }
> = {
  draft: {
    lo: "ແບບຮ່າງ",
    en: "Draft",
    cls: "bg-slate-100 text-slate-600 dark:bg-slate-800/40 dark:text-slate-400",
    dot: "bg-slate-400",
  },
  pending_payment_verify: {
    // Amber matches the KPI card for the consolidated "Pending Approval"
    // bucket. Kept in sync with the `approved` entry below so the row
    // badge color tracks the dashboard color regardless of which
    // underlying status the backend is in.
    lo: "ລໍຖ້າອະນຸມັດ",
    en: "Pending Approval",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-500",
    dot: "bg-amber-500",
  },
  approved: {
    // Same label as pending_payment_verify on purpose — the dashboard
    // treats both as one "still waiting on staff" bucket. Keep the
    // status enum split so backend transitions stay precise; only the
    // user-facing label collapses.
    lo: "ລໍຖ້າອະນຸມັດ",
    en: "Pending Approval",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-500",
    dot: "bg-amber-500",
  },
  issued: {
    lo: "ອອກໃບຢັ້ງຢືນແລ້ວ",
    en: "Certificate Issued",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  rejected: {
    lo: "ຖືກປະຕິເສດ",
    en: "Rejected",
    cls: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400",
    dot: "bg-red-500",
  },
  cancelled: {
    lo: "ຍົກເລີກ",
    en: "Cancelled",
    cls: "bg-slate-100 text-slate-600 dark:bg-slate-800/40 dark:text-slate-400",
    dot: "bg-slate-400",
  },
};

const MR_NEXT_STATUS: Record<
  MovementRequestStatus,
  MovementRequestStatus | null
> = {
  draft: "pending_payment_verify",
  pending_payment_verify: "approved",
  approved: "issued",
  rejected: null,
  cancelled: null,
  issued: null,
};

const MR_NEXT_LABEL: Record<MovementRequestStatus, { lo: string; en: string }> =
{
  draft: { lo: "ສົ່ງກວດສອບ", en: "Submit for Review" },
  pending_payment_verify: {
    lo: "ອະນຸມັດການເຄື່ອນຍ້າຍ",
    en: "Approve Movement",
  },
  approved: { lo: "ອອກໃບຢັ້ງຢືນ", en: "Issue Certificate" },
  rejected: { lo: "ຖືກປະຕິເສດ", en: "Rejected" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled" },
  issued: { lo: "ອອກໃບຢັ້ງຢືນ", en: "Issued" },
};

interface SignedDocumentRecord {
  url: string;
  fileName: string;
  mimeType?: string;
  sizeBytes: number;
  uploadedAt?: string;
  uploadedByUserId?: string;
  uploadedByName?: string;
  certRefNumber?: string;
  certRefDate?: string;
}

type PermitRequestRecord = {
  id: string;
  calculationId?: string;
  company?: string;
  companyEn?: string;
  mineral?: string;
  mineralEn?: string;
  qty?: number;
  qtyUnit?: string;
  plate?: string;
  driver?: string;
  driverLicense?: string;
  origin?: string;
  originEn?: string;
  destination?: string;
  destinationEn?: string;
  concession?: string;
  quotaRef?: string;
  status: Status;
  documents?: {
    calcLetterId?: string;
    uploadedFiles?: string[];
    salesNoticeUploads?: string[];
    calculationLetterHref?: string;
    taxrisNoticeHref?: string;
    obligationCertificateHref?: string;
    source?: "auto_from_calculation" | "manual";
  };
  requestDate?: string;
  permitDate?: string;
  approvedBy?: string;
  eSignature?: ESignatureSnapshot;
  movementCertNumber?: string;
  createdAt?: string;
  signedDocument?: SignedDocumentRecord;
};

function normalizeCreatedDate(value?: string) {
  if (!value) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value.slice(0, 10)
    : parsed.toISOString().slice(0, 10);
}

function isMeaningfulTransportValue(value?: string | null): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.trim();
  return normalized.length > 0 && normalized !== "-" && normalized !== "—";
}

function sanitizeTransportValue(value?: string | null): string {
  return isMeaningfulTransportValue(value) ? value!.trim() : "";
}

function mapPermitToMovementRequest(permit: PermitRequestRecord): MovementRequest {
  let status: MovementRequestStatus = "pending_payment_verify";
  if (permit.status === "pending_permit") status = "approved";
  else if (
    ["in_transit", "arrived_checkpoint", "completed", "exported"].includes(
      permit.status,
    )
  ) {
    status = "issued";
  } else if (permit.status === "rejected") {
    status = "rejected";
  } else if (permit.status === "cancelled") {
    status = "cancelled";
  }
  const issuedMovementCertNumber = permit.movementCertNumber
    ? getMovementPermitDocumentNumber({
      id: permit.id,
      movementCertNumber: permit.movementCertNumber,
      permitDate: permit.permitDate,
      requestDate: permit.requestDate || permit.createdAt,
      createdAt: permit.createdAt,
    })
    : "";

  return {
    id: permit.id,
    certId: permit.documents?.calcLetterId || permit.calculationId || permit.id,
    certNumber:
      issuedMovementCertNumber ||
      permit.documents?.calcLetterId ||
      permit.calculationId ||
      permit.id,
    company: permit.company || "-",
    companyEn: permit.companyEn,
    mineral: permit.mineral || "-",
    mineralEn: permit.mineralEn,
    maxQuotaTons: Number(permit.qty || 0),
    requestedTons: Number(permit.qty || 0),
    origin: sanitizeTransportValue(permit.origin),
    destination: sanitizeTransportValue(permit.destination),
    plate: sanitizeTransportValue(permit.plate),
    driver: sanitizeTransportValue(permit.driver),
    driverLicense: permit.driverLicense,
    remark: permit.quotaRef || "",
    status,
    permitStatus: permit.status,
    createdDate: normalizeCreatedDate(permit.requestDate || permit.createdAt),
    requestDate: normalizeCreatedDate(permit.requestDate || permit.createdAt),
    issuedDate: permit.permitDate,
    permitDate: permit.permitDate,
    approvedBy: permit.approvedBy,
    eSignature: permit.eSignature,
    concession: permit.concession || "-",
    calcRefId: permit.calculationId,
    quotaRef: permit.quotaRef,
    movementCertNumber: issuedMovementCertNumber || undefined,
    createdAt: permit.createdAt,
    documents: permit.documents,
    signedDocument: permit.signedDocument,
    source: "permit",
  };
}

type TransportFieldKey = "origin" | "destination" | "plate" | "driver";

const TRANSPORT_FIELD_LABELS: Record<TransportFieldKey, Record<Lang, string>> = {
  origin: { lo: "ຕົ້ນທາງ", en: "Origin" },
  destination: { lo: "ປາຍທາງ", en: "Destination" },
  plate: { lo: "ທະບຽນລົດ", en: "Plate No." },
  driver: { lo: "ຄົນຂັບ", en: "Driver" },
};

function formatMissingTransportFields(
  fields: TransportFieldKey[],
  lang: Lang,
): string {
  return fields.map((field) => TRANSPORT_FIELD_LABELS[field][lang]).join(", ");
}

function getMissingTransportDescription(
  fields: TransportFieldKey[],
  lang: Lang,
): string {
  const fieldList = formatMissingTransportFields(fields, lang);
  return lang === "lo"
    ? `ກະລຸນາກຳນົດ: ${fieldList} ໃນສ່ວນ ຂໍ້ມູນພາຫະນະ ແລະ ການຂົນສົ່ງ ກ່ອນອະນຸມັດ`
    : `Please set ${fieldList} in Vehicle and Transport before approval.`;
}

function getMissingTransportFields(permit: Pick<
  MovementRequest,
  "origin" | "destination" | "plate" | "driver"
>): TransportFieldKey[] {
  const missing: TransportFieldKey[] = [];
  if (!isMeaningfulTransportValue(permit.origin)) missing.push("origin");
  if (!isMeaningfulTransportValue(permit.destination)) missing.push("destination");
  if (!isMeaningfulTransportValue(permit.plate)) missing.push("plate");
  if (!isMeaningfulTransportValue(permit.driver)) missing.push("driver");
  return missing;
}

// ─────────────────────────────────────────────────────────────────────────────

class MissingPermitSignedDocumentError extends Error {
  constructor() {
    super(
      "ຕ້ອງອັບໂຫຼດໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍທີ່ເຊັນ ແລະ ປະທັບຕາ ກ່ອນອອກໃບຢັ້ງຢືນ",
    );
    this.name = "MissingPermitSignedDocumentError";
  }
}

async function attachSignedDocumentToPermit(
  permitId: string,
  file: File,
  options: {
    uploadedByUserId?: string;
    uploadedByName?: string;
    certRefNumber?: string;
    certRefDate?: string;
  } = {},
): Promise<PermitRequestRecord> {
  const formData = new FormData();
  formData.append("file", file);
  if (options.uploadedByUserId) {
    formData.append("uploadedByUserId", options.uploadedByUserId);
  }
  if (options.uploadedByName) {
    formData.append("uploadedByName", options.uploadedByName);
  }
  if (options.certRefNumber) {
    formData.append("certRefNumber", options.certRefNumber);
  }
  if (options.certRefDate) {
    formData.append("certRefDate", options.certRefDate);
  }
  const res = await fetch(
    `/api/permits/${encodeURIComponent(permitId)}/signed-document`,
    { method: "POST", credentials: "include", body: formData },
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as
      | { message?: string; error?: string }
      | null;
    throw new Error(
      data?.message ||
        data?.error ||
        `ອັບໂຫຼດເອກະສານທີ່ເຊັນບໍ່ສຳເລັດ (HTTP ${res.status})`,
    );
  }
  return (await res.json()) as PermitRequestRecord;
}

async function removeSignedDocumentFromPermit(
  permitId: string,
): Promise<PermitRequestRecord> {
  const res = await fetch(
    `/api/permits/${encodeURIComponent(permitId)}/signed-document`,
    { method: "DELETE", credentials: "include" },
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as
      | { message?: string; error?: string }
      | null;
    throw new Error(
      data?.message ||
        data?.error ||
        `ລຶບເອກະສານທີ່ເຊັນບໍ່ສຳເລັດ (HTTP ${res.status})`,
    );
  }
  return (await res.json()) as PermitRequestRecord;
}

const ITEMS_PER_PAGE = 8;
const PERMIT_COL_KEY = "mts_permit_columns";

type PermitColKey =
  | "id"
  | "company"
  | "mineral"
  | "plate"
  | "qty"
  | "requestDate"
  | "permitDate"
  | "driver"
  | "approvedBy"
  | "concession"
  | "status"
  | "qr";
interface PermitColDef {
  key: PermitColKey;
  lo: string;
  en: string;
  alwaysVisible?: boolean;
  defaultHidden?: boolean;
}

const ALL_PERMIT_COLUMNS: PermitColDef[] = [
  { key: "id", lo: "ລະຫັດ", en: "ID", alwaysVisible: true },
  { key: "company", lo: "ບໍລິສັດ", en: "Company", alwaysVisible: true },
  { key: "mineral", lo: "ແຮ່ທາດ", en: "Mineral" },
  {
    key: "plate",
    lo: "ຂໍ້ມູນພາຫະນະຂົນສົ່ງ",
    en: "Transport Vehicle Info",
  },
  { key: "qty", lo: "ປະລິມານ", en: "Qty" },
  {
    key: "requestDate",
    lo: "ວັນທີຍື່ນ",
    en: "Request Date",
    defaultHidden: true,
  },
  { key: "permitDate", lo: "ວັນທີໃບ", en: "Permit Date", defaultHidden: true },
  { key: "driver", lo: "ຄົນຂັບ", en: "Driver", defaultHidden: true },
  {
    key: "approvedBy",
    lo: "ຜູ້ອະນຸມັດ",
    en: "Approved By",
    defaultHidden: true,
  },
  { key: "concession", lo: "ສຳປະທານ", en: "Concession", defaultHidden: true },
  { key: "status", lo: "ສະຖານະ", en: "Status", alwaysVisible: true },
  { key: "qr", lo: "QR", en: "QR", alwaysVisible: true },
];

function loadPermitColVis(): Record<string, boolean> {
  try {
    const saved = localStorage.getItem(PERMIT_COL_KEY); // allowed: usePreference fast-paint cache (col_vis)
    if (saved) return JSON.parse(saved);
  } catch {
    /* ignore */
  }
  const d: Record<string, boolean> = {};
  ALL_PERMIT_COLUMNS.forEach((c) => {
    d[c.key] = c.alwaysVisible ? true : !c.defaultHidden;
  });
  return d;
}

function QrCodeBlock({ permit, lang }: { permit: any; lang: Lang }) {
  void lang;
  // Prefer the API-signed public verify URL (scan → public verify page); fall
  // back to the combined resource-calculation movement tab when the verify
  // block isn't present.
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const calcRef = String(permit?.calcRefId || permit?.certId || "").replace(
    /^#/,
    "",
  );
  const value =
    permit?.verify?.mov?.url ||
    permit?.verifyUrl ||
    (calcRef
      ? `${origin}/resource-calculation/${encodeURIComponent(calcRef)}?tab=movement`
      : `${origin}/resource-calculation`);
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="bg-white dark:bg-[#1a1d2e] p-3 rounded-xl border-2 border-[#4f46e5]/20">
        <RealQrCode value={value} size={160} />
      </div>
      <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] font-mono">
        {permit.id}
      </p>
    </div>
  );
}

async function readApiErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return fallback;
}

interface EPermitPageProps {
  embeddedPermitId?: string | null;
  embeddedCalculationId?: string | null;
  embeddedCompany?: string | null;
  embeddedMineral?: string | null;
  embeddedCreatedAt?: string | null;
  embeddedBackHref?: string;
  embeddedBackLabel?: string;
  embeddedCertificateOnly?: boolean;
}

export function EmbeddedMovementCertificatePanel(props: EPermitPageProps) {
  return <EPermitPage {...props} embeddedCertificateOnly />;
}

export function EPermitPage({
  embeddedPermitId,
  embeddedCalculationId,
  embeddedCompany,
  embeddedMineral,
  embeddedCreatedAt,
  embeddedBackHref = "/resource-calculation",
  embeddedBackLabel,
  embeddedCertificateOnly = false,
}: EPermitPageProps = {}) {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const embeddedPermitIdText = String(embeddedPermitId || "").trim();
  const embeddedCalculationIdText = normalizeCalculationReference(
    embeddedCalculationId,
  );
  const embeddedCompanyText = normalizePermitMatchText(embeddedCompany);
  const embeddedMineralText = normalizePermitMatchText(embeddedMineral);
  const embeddedCreatedDateText = normalizePermitMatchDate(embeddedCreatedAt);
  const isEmbedded = Boolean(embeddedPermitIdText || embeddedCalculationIdText);
  const isCertificateOnlyEmbedded = isEmbedded && embeddedCertificateOnly;
  const movementBackLabel =
    embeddedBackLabel || (lang === "lo" ? "ກັບໄປລາຍລະອຽດ" : "Back to detail");
  const { data: mineralIconRecords = [] } = useMineralIconRecords();
  // ── URL ↔ detail view sync ──
  //   When the URL is /e-permit/:id, this derived value holds the id.
  //   Used by two effects below to keep `detailPermit` in lockstep
  //   with the URL so the browser back button works and deep-links
  //   to a specific record open the inline detail view.
  const urlPermitId = useMemo(() => {
    if (embeddedPermitIdText) return embeddedPermitIdText;
    const m = location.match(/^\/e-permit\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }, [embeddedPermitIdText, location]);

  // ── Companies lookup ──
  //   Used by the Company column to render the logo + name + TIN sub-
  //   line. MovementRequest only carries the company name string, so
  //   we resolve TIN/logo by fuzzy-matching the name against the
  //   companies table. nameLao is the join key (same as everywhere
  //   else in the app).
  const { data: allCompanies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", "all"],
    queryFn: async () => {
      const res = await fetch("/api/companies?limit=500", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
          ? json.data
          : [];
    },
    staleTime: 60_000,
  });
  const companyMeta = useMemo(() => {
    const m = new Map<string, { tin: string; logoUrl: string }>();
    const norm = (s: string) => String(s || "").trim().toLowerCase();
    for (const c of allCompanies) {
      const key =
        norm(c?.nameLao) ||
        norm(c?.companyName) ||
        norm(c?.nameEn) ||
        norm(c?.name);
      if (!key) continue;
      const entry = {
        tin: String(c?.tin || "").trim(),
        logoUrl: String(c?.logoUrl || c?.companyLogoUrl || c?.logo || "").trim(),
      };
      if (!m.has(key)) m.set(key, entry);
    }
    return m;
  }, [allCompanies]);
  const lookupCompany = useCallback(
    (name: string) => {
      const norm = String(name || "").trim().toLowerCase();
      return companyMeta.get(norm) ?? { tin: "", logoUrl: "" };
    },
    [companyMeta],
  );
  const { data: transportManifestVehicles = [] } = useQuery<
    TransportManifestView[]
  >({
    queryKey: TRANSPORT_MANIFESTS_VIEW_KEY,
    queryFn: fetchTransportManifestViews,
    staleTime: 30_000,
  });
  const manifestVehiclesByPermitId = useMemo(
    () => buildEPermitManifestVehicleIndex(transportManifestVehicles),
    [transportManifestVehicles],
  );
  // The detail view is a routed sub-page: /e-permit/:id. detailId drives which
  // item's detail panel is open (so each item has its own URL + back button).
  const [detailRouteMatch, detailRouteParams] = useRoute("/e-permit/:id");
  const routedDetailId =
    detailRouteMatch && detailRouteParams?.id
      ? decodeURIComponent(detailRouteParams.id)
      : undefined;
  const detailId = embeddedPermitIdText || routedDetailId;
  const queryClient = useQueryClient();
  const [permitsData, setPermitsData] = useState<PermitRequestRecord[]>([]);
  const [permitsLoaded, setPermitsLoaded] = useState(false);
  const [paymentCertificates, setPaymentCertificates] = useState<
    PaymentCertificate[]
  >([]);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [companyFilter, setCompanyFilter] = useState<string>("");
  const [mineralFilter, setMineralFilter] = useState<string>("");
  // Inline filter panel toggle — wraps the existing 4 filters
  // (status / date range / company / mineral) behind a single
  // ຕົວກອງ pill + count badge. Mirrors CompanyManagementPage.
  // No filter is added or removed.
  const [showFilters, setShowFilters] = useState(false);
  const [tabFilter, setTabFilter] = useState<MovementRequestStatus | "all">(
    "all",
  );
  const [selectedPermit, setSelectedPermit] = useState<any | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [detailPermit, setDetailPermit] = useState<MovementRequest | null>(null);
  const [selectedTransportDetailPermit, setSelectedTransportDetailPermit] =
    useState<MovementRequest | null>(null);
  // Document preview zoom — controls the scale of the MovementCertificate
  // rendered in the detail view. Range 60-150% to match the resource-calc
  // detail page so users see the same UX across modules.
  const [docZoom, setDocZoom] = useState(100);
  const [selectedWfPermitId, setSelectedWfPermitId] = useState<string>("");
  const [wfAccepted, setWfAccepted] = useState<Record<string, boolean>>({});
  const [wfApproved, setWfApproved] = useState<Record<string, boolean>>({});
  const [wfRejected, setWfRejected] = useState<Record<string, boolean>>({});
  const [showCertificate, setShowCertificate] = useState<string | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  // Page-size selector matching the MTS standard footer used by
  // /master-data?tab=activities. 0 = "Show all". The AnchoredDropdown
  // is opened upward (placement="up") above the chip.
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement | null>(null);
  const [movementRequests, setMovementRequests] = useState<MovementRequest[]>([]);
  const permitReadStatus = useReadStatus("permits");
  const [createMROpen, setCreateMROpen] = useState(false);
  const [viewMRId, setViewMRId] = useState<string | null>(null);
  const [issuedCertMR, setIssuedCertMR] = useState<MovementRequest | null>(
    null,
  );
  // Create form state
  const [mrFormCertId, setMrFormCertId] = useState<string>("");
  const [mrFormTons, setMrFormTons] = useState<string>("");
  const [mrFormOrigin, setMrFormOrigin] = useState<string>("");
  const [mrFormDest, setMrFormDest] = useState<string>("");
  const [mrFormPlate, setMrFormPlate] = useState<string>("");
  const [mrFormDriver, setMrFormDriver] = useState<string>("");
  const [mrFormRemark, setMrFormRemark] = useState<string>("");
  const [mrFormError, setMrFormError] = useState<string>("");
  // Guards against double-submit: the Create/Save-Draft buttons fire an async
  // POST and must be disabled (and re-entry blocked) while it is in flight,
  // otherwise an impatient double-click creates duplicate movement requests.
  const [mrSubmitting, setMrSubmitting] = useState(false);
  const mrTonsNum = parseFloat(mrFormTons) || 0;
  // Has the user typed anything into the create-movement-request form?
  // Drives the cancel-with-discard prompt — pristine close is silent,
  // dirty close asks for confirmation.
  const isCreateMRDirty = useMemo(() => {
    return Boolean(
      mrFormCertId ||
        mrFormTons ||
        mrFormOrigin ||
        mrFormDest ||
        mrFormPlate ||
        mrFormDriver ||
        mrFormRemark?.trim(),
    );
  }, [
    mrFormCertId,
    mrFormTons,
    mrFormOrigin,
    mrFormDest,
    mrFormPlate,
    mrFormDriver,
    mrFormRemark,
  ]);
  // Pending exit intent — drives the custom unsaved-changes modal.
  // Set when the user tries to leave a dirty form (back/cancel button
  // OR clicking a sidebar link). On confirm we run the intent; on
  // cancel we clear it and keep the user in the form.
  type PendingMRExit =
    | { type: "close" }
    | { type: "nav"; href: string }
    | null;
  const [pendingMRExit, setPendingMRExit] = useState<PendingMRExit>(null);
  const resetMRForm = useCallback(() => {
    setMrFormCertId("");
    setMrFormTons("");
    setMrFormOrigin("");
    setMrFormDest("");
    setMrFormPlate("");
    setMrFormDriver("");
    setMrFormRemark("");
    setMrFormError("");
  }, []);
  const closeCreateMRGuarded = useCallback(() => {
    if (!isCreateMRDirty) {
      setCreateMROpen(false);
      resetMRForm();
      return;
    }
    setPendingMRExit({ type: "close" });
  }, [isCreateMRDirty, resetMRForm]);

  // Browser-level beforeunload — only while the create form is open + dirty.
  useEffect(() => {
    if (!createMROpen || !isCreateMRDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [createMROpen, isCreateMRDirty]);

  // In-app nav guard — capture-phase click listener walks up to find
  // an ancestor <a href="/..."> (covers wouter <Link>) and intercepts
  // navigation when the create form is open + dirty.
  useEffect(() => {
    if (!createMROpen || !isCreateMRDirty) return;
    const handler = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      let el = e.target as HTMLElement | null;
      while (el && el !== document.body) {
        if (el.tagName === "A") {
          const a = el as HTMLAnchorElement;
          const href = a.getAttribute("href");
          if (href && href.startsWith("/") && href !== "/e-permit") {
            e.preventDefault();
            e.stopPropagation();
            setPendingMRExit({ type: "nav", href });
            return;
          }
        }
        el = el.parentElement;
      }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, [createMROpen, isCreateMRDirty]);
  const [columnVisibility, setColumnVisibility] =
    useState<Record<string, boolean>>(loadPermitColVis);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const columnSettingsRef = useRef<HTMLDivElement>(null);
  const [localCertified, setLocalCertified] = useState(false);
  const [certifiedAt, setCertifiedAt] = useState<string | null>(null);
  const [certFullscreen, setCertFullscreen] = useState(false);
  const [pendingPermitUpload, setPendingPermitUpload] = useState<{
    permitId: string;
    file: File;
    initialCertRefNumber?: string;
    initialCertRefDate?: string;
  } | null>(null);
  const [permitSignedDocBusy, setPermitSignedDocBusy] = useState<{
    upload: string | null;
    remove: string | null;
  }>({ upload: null, remove: null });
  const [supportingDocList, setSupportingDocList] = useState<{
    title: string;
    files: string[];
  } | null>(null);
  const [obligationReferenceByCalcId, setObligationReferenceByCalcId] =
    useState<Record<string, string>>({});
  const permitMovementRequests = useMemo(
    () =>
      permitsData
        .map((permit: PermitRequestRecord) => mapPermitToMovementRequest(permit))
        // /e-permit shows only PAID + APPROVED records. The E-Permit is now
        // auto-issued right after TaxRIS payment (settleCalculationAfterPayment),
        // so anything still pending review/payment — or rejected/cancelled — is
        // hidden from this page.
        .filter((req) => req.status === "issued" || req.status === "approved"),
    [permitsData],
  );
  const embeddedPermitMovementRequests = useMemo(
    () =>
      isEmbedded
        ? permitsData
          .map((permit) => ({
            permit,
            score:
              embeddedPermitIdText && permit.id === embeddedPermitIdText
                ? 20_000
                : calculateEmbeddedPermitMatchScore(
                    permit,
                    embeddedCalculationIdText,
                    embeddedCompanyText,
                    embeddedMineralText,
                    embeddedCreatedDateText,
                  ),
            sequence: getPermitIdSequence(permit.id),
          }))
          .filter((entry) => entry.score >= 700)
          .sort((a, b) => b.score - a.score || b.sequence - a.sequence)
          .map((entry) => mapPermitToMovementRequest(entry.permit))
        : [],
    [
      embeddedCalculationIdText,
      embeddedCompanyText,
      embeddedCreatedDateText,
      embeddedMineralText,
      embeddedPermitIdText,
      isEmbedded,
      permitsData,
    ],
  );
  const activeMovementRequestCalcRefs = useMemo(
    () =>
      new Set(
        movementRequests
          .filter((item) => !["rejected", "cancelled"].includes(item.status))
          .flatMap((item) => [item.calcRefId, item.certId].filter(Boolean)),
      ),
    [movementRequests],
  );
  const eligibleCertificates = useMemo(
    () =>
      paymentCertificates.filter(
        (certificate) =>
          certificate.isCalculated &&
          certificate.hasPaymentCertificate &&
          !activeMovementRequestCalcRefs.has(certificate.id),
      ),
    [activeMovementRequestCalcRefs, paymentCertificates],
  );
  const selectedCert = useMemo(
    () => eligibleCertificates.find((certificate) => certificate.id === mrFormCertId) ?? null,
    [eligibleCertificates, mrFormCertId],
  );

  const allMovementRequests = useMemo(() => {
    const sourcePermitRequests = isEmbedded
      ? embeddedPermitMovementRequests
      : permitMovementRequests;
    const mappedKeys = new Set(
      sourcePermitRequests.flatMap((item) =>
        [item.id, item.calcRefId, item.certNumber].filter(Boolean),
      ),
    );
    return [
      ...sourcePermitRequests,
      ...movementRequests.filter((item) => {
        const keys = [item.id, item.calcRefId, item.certNumber].filter(Boolean);
        return !keys.some((key) => mappedKeys.has(key));
      }),
    ]
      .sort((a, b) => {
        const aTime = new Date(a.createdAt || a.createdDate).getTime();
        const bTime = new Date(b.createdAt || b.createdDate).getTime();
        if (bTime !== aTime) return bTime - aTime;
        // Tiebreaker: id sequence (e.g. MM-2026-023) — newer records have a
        // higher trailing number.
        const aSeq = parseInt(String(a.id || "").split("-").pop() || "", 10) || 0;
        const bSeq = parseInt(String(b.id || "").split("-").pop() || "", 10) || 0;
        return bSeq - aSeq;
      });
  }, [
    embeddedPermitMovementRequests,
    isEmbedded,
    movementRequests,
    permitMovementRequests,
  ]);

  // Keep the open detail panel in sync with the URL (/e-permit/:id):
  //   no id        → close the panel (also handles the browser Back button)
  //   id + loaded  → open the matching item's panel (handles deep-link/refresh)
  // Guarded by the id check so in-place updates (approve/issue) on the currently
  // open item are not clobbered when the list refreshes.
  useEffect(() => {
    if (!detailId) {
      setDetailPermit(null);
      return;
    }
    setDetailPermit((prev) =>
      prev && prev.id === detailId
        ? prev
        : (allMovementRequests.find((mr) => mr.id === detailId) ?? prev),
    );
  }, [detailId, allMovementRequests]);

  useEffect(() => {
    let cancelled = false;

    const loadPaymentCertificates = async () => {
      try {
        const response = await fetch("/api/e-permit/payment-certificates", { credentials: "include" });
        if (!response.ok) {
          throw new Error(
            await readApiErrorMessage(
              response,
              "Failed to load payment certificates",
            ),
          );
        }
        const data = (await response.json()) as PaymentCertificate[];
        if (!cancelled && Array.isArray(data)) {
          setPaymentCertificates(data);
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to load payment certificates:", err);
        toast({
          title:
            lang === "lo"
              ? "ໂຫລດຂໍ້ມູນໃບຢັ້ງຢືນບໍ່ສຳເລັດ"
              : "Failed to load payment certificates",
          description:
            err instanceof Error
              ? err.message
              : lang === "lo"
                ? "ກະລຸນາລອງອີກຄັ້ງ"
                : "Please try again",
          variant: "destructive",
        });
      }
    };

    void loadPaymentCertificates();
    return () => {
      cancelled = true;
    };
  }, [lang, toast]);

  useEffect(() => {
    let cancelled = false;

    const loadObligationReferences = async () => {
      try {
        const calculations = await getSavedCalculations();
        if (cancelled) return;

        const next = calculations.reduce<Record<string, string>>((acc, calc) => {
          const calcKey = normalizeCalculationReference(calc.id);
          const manualRef = String(calc.certDocNumber ?? "").trim();
          const obligationRef = manualRef ? formatCertRef(manualRef) : "";
          if (calcKey && obligationRef) {
            acc[calcKey] = obligationRef;
          }
          return acc;
        }, {});

        setObligationReferenceByCalcId(next);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load obligation references:", err);
          setObligationReferenceByCalcId({});
        }
      }
    };

    void loadObligationReferences();
    return () => {
      cancelled = true;
    };
  }, []);

  const getObligationReference = useCallback(
    (mr: Pick<MovementRequest, "calcRefId" | "certId">) => {
      const calcKey = normalizeCalculationReference(mr.calcRefId || mr.certId);
      return calcKey ? obligationReferenceByCalcId[calcKey] || "" : "";
    },
    [obligationReferenceByCalcId],
  );

  useEffect(() => {
    let cancelled = false;

    const loadPermits = async () => {
      try {
        const response = await fetch("/api/permits", { credentials: "include" });
        if (!response.ok) {
          throw new Error(
            await readApiErrorMessage(response, "Failed to load permits"),
          );
        }
        const data = (await response.json()) as PermitRequestRecord[];
        if (!cancelled && Array.isArray(data)) {
          setPermitsData(data);
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to load permits:", err);
        toast({
          title:
            lang === "lo" ? "ໂຫລດໃບອະນຸຍາດບໍ່ສຳເລັດ" : "Failed to load permits",
          description:
            err instanceof Error
              ? err.message
              : lang === "lo"
                ? "ກະລຸນາລອງອີກຄັ້ງ"
                : "Please try again",
          variant: "destructive",
        });
      } finally {
        if (!cancelled) setPermitsLoaded(true);
      }
    };

    void loadPermits();
    return () => {
      cancelled = true;
    };
  }, [lang, toast]);

  useEffect(() => {
    let cancelled = false;

    const loadMovementRequests = async () => {
      try {
        const response = await fetch("/api/movement-requests", { credentials: "include" });
        if (!response.ok) {
          throw new Error(
            await readApiErrorMessage(
              response,
              "Failed to load movement requests",
            ),
          );
        }
        const data = (await response.json()) as MovementRequest[];
        if (!cancelled && Array.isArray(data)) {
          setMovementRequests(
            data.map((item) => ({ ...item, source: "movement_request" })),
          );
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to load movement requests:", err);
        toast({
          title:
            lang === "lo"
              ? "ໂຫລດຄຳຮ້ອງເຄື່ອນຍ້າຍບໍ່ສຳເລັດ"
              : "Failed to load movement requests",
          description:
            err instanceof Error
              ? err.message
              : lang === "lo"
                ? "ກະລຸນາລອງອີກຄັ້ງ"
                : "Please try again",
          variant: "destructive",
        });
      }
    };

    void loadMovementRequests();
    return () => {
      cancelled = true;
    };
  }, [lang, toast]);

  useEffect(() => {
    if (permitsData.length === 0) {
      if (selectedWfPermitId) setSelectedWfPermitId("");
      return;
    }
    if (!permitsData.some((permit) => permit.id === selectedWfPermitId)) {
      setSelectedWfPermitId(permitsData[0].id);
    }
  }, [permitsData, selectedWfPermitId]);

  useEffect(() => {
    setLocalCertified(false);
    setCertifiedAt(null);
    setCertFullscreen(false);
  }, [detailPermit?.id]);

  useEffect(() => {
    if (!selectedCert) return;
    setMrFormOrigin((prev) => prev || selectedCert.origin || "");
    setMrFormDest((prev) => prev || selectedCert.destination || "");
    setMrFormPlate((prev) => prev || selectedCert.plate || "");
    setMrFormDriver((prev) => prev || selectedCert.driver || "");
  }, [selectedCert]);

  const syncUpdatedPermit = useCallback((updatedPermit: PermitRequestRecord) => {
    setPermitsData((prev) =>
      prev.map((permit) => (permit.id === updatedPermit.id ? updatedPermit : permit)),
    );
    setDetailPermit((prev: MovementRequest | null) =>
      prev?.id === updatedPermit.id ? mapPermitToMovementRequest(updatedPermit) : prev,
    );
  }, []);

  // ── URL → detailPermit sync ──
  //   Watches the URL (deep-link, browser back/forward) and opens the
  //   corresponding record. When the list hasn't loaded yet, the
  //   effect waits and re-runs once allMovementRequests has data.
  useEffect(() => {
    const targetPermitId =
      urlPermitId || (isEmbedded ? allMovementRequests[0]?.id : null);
    if (targetPermitId) {
      if (!detailPermit || detailPermit.id !== targetPermitId) {
        const found = allMovementRequests.find((m) => m.id === targetPermitId);
        if (found) setDetailPermit(found);
      }
    } else if (detailPermit) {
      setDetailPermit(null);
    }
    // detailPermit intentionally excluded from deps to prevent loops —
    // the only inputs that should drive this effect are the URL and
    // the list contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlPermitId, isEmbedded, allMovementRequests]);

  // ── detailPermit → URL sync ──
  //   Pushes /e-permit/:id when a record is opened via row click / kebab,
  //   and /e-permit when the detail view is closed. Only navigates when
  //   the URL actually differs so we don't spam history entries.
  useEffect(() => {
    if (isEmbedded) return;
    // A deep-linked /e-permit/:id whose record hasn't loaded yet must not be
    // stripped back to the list on mount — the URL→detailPermit effect opens
    // it once allMovementRequests populates. (Close handlers navigate to
    // /e-permit directly, so nothing needs forcing here.) Without this guard
    // a cold deep-link (e.g. from global search) loses its id before the
    // permit list finishes loading.
    if (!detailPermit && urlPermitId) return;
    const targetPath = detailPermit
      ? `/e-permit/${encodeURIComponent(detailPermit.id)}`
      : "/e-permit";
    if (location !== targetPath && !location.startsWith("/e-permit/" + (detailPermit?.id ?? "__none__") + "/")) {
      navigate(targetPath);
    }
    // Only react to detailPermit's identity, not every field update — and NOT
    // to urlPermitId (the guard reads its current value via closure). Adding it
    // to deps would re-fire this on close while detailPermit is still stale and
    // bounce the URL back to the detail.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailPermit?.id, isEmbedded]);

  const detailMissingTransportFields = detailPermit
    ? getMissingTransportFields(detailPermit)
    : [];
  const canApproveAndIssueDetail =
    !!detailPermit &&
    (detailPermit.source === "permit"
      ? ["pending_payment_verify", "approved"].includes(detailPermit.status)
      : detailPermit.status === "approved");
  const openMovementDetail = useCallback(
    (mr: MovementRequest) => {
      if (!permitReadStatus.isRead(mr.id)) {
        permitReadStatus.markRead(mr.id);
      }
      setDetailPermit(mr);
    },
    [permitReadStatus],
  );
  const openTransportDetailModal = useCallback(
    (mr: MovementRequest) => {
      if (!permitReadStatus.isRead(mr.id)) {
        permitReadStatus.markRead(mr.id);
      }
      setSelectedTransportDetailPermit(mr);
    },
    [permitReadStatus],
  );
  const closeTransportDetailModal = useCallback(() => {
    setSelectedTransportDetailPermit(null);
  }, []);
  const selectedTransportDetailVehicles = useMemo(
    () =>
      selectedTransportDetailPermit
        ? manifestVehiclesByPermitId.get(selectedTransportDetailPermit.id) ?? []
        : [],
    [manifestVehiclesByPermitId, selectedTransportDetailPermit],
  );

  const showMissingTransportToast = useCallback(
    (missingFields: TransportFieldKey[]) => {
      if (missingFields.length === 0) return;
      toast({
        title:
          lang === "lo"
            ? "ຂໍ້ມູນພາຫະນະຍັງບໍ່ຄົບ"
            : "Transport details required",
        description: getMissingTransportDescription(missingFields, lang),
        variant: "destructive",
      });
    },
    [lang, toast],
  );

  const issuePermitRequest = useCallback(
    async (permitId: string) => {
      const response = await fetch(`/api/permits/${permitId}/issue`, { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedBy: WORKFLOW_PEOPLE.step3.name }),
      });
      if (!response.ok) {
        throw new Error(
          await readApiErrorMessage(
            response,
            `Failed to issue permit ${permitId}`,
          ),
        );
      }
      const updatedPermit = await response.json();
      syncUpdatedPermit(updatedPermit);
      // Bust the /quota-management cache so ເຄື່ອນຍ້າຍ (and any linked
      // calc's ແຈ້ງຈຳໜ່າຍ rollover) reflects this issuance on next visit
      // instead of waiting on staleTime.
      try {
        queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
        queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
      } catch (err) {
        console.warn("[query invalidate failed]", err);
      }
      return updatedPermit as PermitRequestRecord;
    },
    [queryClient, syncUpdatedPermit],
  );

  const updatePermitRequestStatus = useCallback(
    async (permitId: string, status: Status) => {
      const response = await fetch(`/api/permits/${permitId}/status`, { credentials: "include",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, approvedBy: WORKFLOW_PEOPLE.step2.name }),
      });
      if (!response.ok) {
        throw new Error(
          await readApiErrorMessage(
            response,
            `Failed to update permit ${permitId}`,
          ),
        );
      }
      const updatedPermit = await response.json();
      syncUpdatedPermit(updatedPermit);
      // Permit transitioning to pending_permit (approval) is counted by
      // shouldCountTransport on the server, so /quota-management's
      // ເຄື່ອນຍ້າຍ column needs a fresh fetch.
      try {
        queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
        queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
      } catch (err) {
        console.warn("[query invalidate failed]", err);
      }
      return updatedPermit as PermitRequestRecord;
    },
    [queryClient, syncUpdatedPermit],
  );

  const loggedInUser = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored)
        return JSON.parse(stored) as {
          name: string;
          email: string;
        };
    } catch {
      // ignore
    }
    return null;
  })();

  const handlePermitSignedDocUpload = useCallback(
    (permitId: string, file: File) => {
      const MAX_SIZE = 30 * 1024 * 1024;
      const ALLOWED = [
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
      ];
      if (!ALLOWED.includes(file.type)) {
        toast({
          title: "ປະເພດໄຟລ໌ບໍ່ຮອງຮັບ",
          description: "ຮັບສະເພາະ PDF, PNG, JPG",
          variant: "destructive",
        });
        return;
      }
      if (file.size > MAX_SIZE) {
        toast({
          title: "ໄຟລ໌ໃຫຍ່ເກີນ",
          description: "ຂະໜາດສູງສຸດ 30 MB",
          variant: "destructive",
        });
        return;
      }
      // Stage the file — the cert-ref modal collects the ເລກທີ/ວັນທີ before
      // the actual POST happens.
      const existing =
        permitsData.find((p) => p.id === permitId)?.signedDocument ?? undefined;
      setPendingPermitUpload({
        permitId,
        file,
        initialCertRefNumber: existing?.certRefNumber,
        initialCertRefDate: existing?.certRefDate,
      });
    },
    [permitsData, toast],
  );

  const handlePermitSignedDocConfirm = useCallback(
    async (file: File, certRefNumber: string, certRefDate: string) => {
      const pending = pendingPermitUpload;
      if (!pending) return;
      setPermitSignedDocBusy((p) => ({ ...p, upload: pending.permitId }));
      try {
        const updated = await attachSignedDocumentToPermit(
          pending.permitId,
          file,
          {
            uploadedByUserId: loggedInUser?.email || undefined,
            uploadedByName: loggedInUser?.name || undefined,
            certRefNumber: certRefNumber || undefined,
            certRefDate: certRefDate || undefined,
          },
        );
        syncUpdatedPermit(updated);
        toast({
          variant: "success",
          title: "ບັນທຶກເລກທີ ໃບຢັ້ງຢືນ ສຳເລັດ",
          description: certRefNumber
            ? `ເລກທີ ${formatCertRef(certRefNumber)} ໄດ້ຖືກບັນທຶກ`
            : file.name,
        });
        setPendingPermitUpload(null);
      } catch (err) {
        toast({
          title: "ອັບໂຫຼດບໍ່ສຳເລັດ",
          description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
          variant: "destructive",
        });
      } finally {
        setPermitSignedDocBusy((p) => ({ ...p, upload: null }));
      }
    },
    [loggedInUser, pendingPermitUpload, syncUpdatedPermit, toast],
  );

  const handlePermitSignedDocRemove = useCallback(
    async (permitId: string) => {
      setPermitSignedDocBusy((p) => ({ ...p, remove: permitId }));
      try {
        const updated = await removeSignedDocumentFromPermit(permitId);
        syncUpdatedPermit(updated);
        toast({
          title: "ລຶບເອກະສານທີ່ເຊັນແລ້ວ",
          description: "ສາມາດອັບໂຫຼດໄຟລ໌ໃໝ່ໄດ້",
        });
      } catch (err) {
        toast({
          title: "ລຶບບໍ່ສຳເລັດ",
          description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
          variant: "destructive",
        });
      } finally {
        setPermitSignedDocBusy((p) => ({ ...p, remove: null }));
      }
    },
    [syncUpdatedPermit, toast],
  );

  const approveAndIssuePermitRequest = useCallback(
    async (permit: MovementRequest) => {
      // Fast client-side gate for UX (the server re-checks the signed doc too).
      if (!permit.signedDocument?.url) {
        throw new MissingPermitSignedDocumentError();
      }
      // GAP6: ONE atomic call (pending_review|pending_permit → in_transit). The
      // old flow did PATCH /status then POST /issue as two requests; a failure
      // between them stranded the permit at pending_permit with no cert number.
      const response = await fetch(
        `/api/permits/${permit.id}/approve-and-issue`,
        {
          credentials: "include",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ approvedBy: WORKFLOW_PEOPLE.step3.name }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readApiErrorMessage(
            response,
            `Failed to issue permit ${permit.id}`,
          ),
        );
      }
      const updatedPermit = await response.json();
      syncUpdatedPermit(updatedPermit);
      try {
        queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
        queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
      } catch (err) {
        console.warn("[query invalidate failed]", err);
      }
      return updatedPermit as PermitRequestRecord;
    },
    [queryClient, syncUpdatedPermit],
  );

  // OTP-verified e-signature issuance. When the OTP dialog succeeds the server
  // has already issued the permit (issuePermitWithESignature) and returned the
  // updated record — sync it and mark the cert issued.
  const onPermitApproved = useCallback(
    (updatedPermit: any) => {
      syncUpdatedPermit(updatedPermit);
      setLocalCertified(true);
      const now = new Date();
      setCertifiedAt(
        `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString("lo-LA", {
          hour: "2-digit",
          minute: "2-digit",
        })}`,
      );
      try {
        queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
        queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
      } catch (err) {
        console.warn("[query invalidate failed]", err);
      }
    },
    [queryClient, syncUpdatedPermit],
  );
  const {
    isEnrolled: permitSignatureEnrolled,
    openOtp: openPermitOtp,
    otpDialogProps: permitOtpProps,
  } = useApprovalSignoff(onPermitApproved);

  const closeAll = () => {
    setAiOpen(false);
    setWorkflowOpen(false);
    setTrackOpen(false);
    setIssueOpen(false);
  };

  // resetMRForm is declared above as a useCallback near closeCreateMRGuarded.

  const handleCreateMR = async (
    targetStatus: MovementRequestStatus = "draft",
  ) => {
    if (mrSubmitting) return;
    setMrFormError("");
    if (!mrFormCertId) {
      setMrFormError(
        lang === "lo"
          ? "ກະລຸນາເລືອກໃບຢັ້ງຢືນ"
          : "Please select a payment certificate",
      );
      return;
    }
    if (!mrFormTons || mrTonsNum <= 0) {
      setMrFormError(
        lang === "lo" ? "ກະລຸນາລະບຸປະລິມານ" : "Please enter quantity",
      );
      return;
    }
    if (selectedCert && mrTonsNum > selectedCert.maxQuotaTons) {
      setMrFormError(
        lang === "lo"
          ? `ປະລິມານ ${formatNumber(mrTonsNum)} ໂຕນ ເກີນ Max Quota (${formatNumber(selectedCert.maxQuotaTons)} ໂຕນ). ບໍ່ສາມາດບັນທຶກໄດ້.`
          : `Requested ${formatNumber(mrTonsNum)}t exceeds Max Quota (${formatNumber(selectedCert?.maxQuotaTons)}t). Cannot save.`,
      );
      return;
    }
    if (!mrFormOrigin) {
      setMrFormError(
        lang === "lo" ? "ກະລຸນາລະບຸຕົ້ນທາງ" : "Please enter origin",
      );
      return;
    }
    if (!mrFormDest) {
      setMrFormError(
        lang === "lo" ? "ກະລຸນາລະບຸປາຍທາງ" : "Please enter destination",
      );
      return;
    }
    if (!mrFormPlate) {
      setMrFormError(
        lang === "lo" ? "ກະລຸນາລະບຸທະບຽນລົດ" : "Please enter vehicle plate",
      );
      return;
    }
    if (!mrFormDriver) {
      setMrFormError(
        lang === "lo" ? "ກະລຸນາລະບຸຊື່ຄົນຂັບ" : "Please enter driver name",
      );
      return;
    }
    const cert = selectedCert!;
    const newMR = {
      certId: cert.id,
      calcRefId: cert.id,
      certNumber: cert.certNumber,
      company: cert.company,
      companyEn: cert.companyEn,
      mineral: cert.mineral,
      mineralEn: cert.mineralEn,
      maxQuotaTons: cert.maxQuotaTons,
      requestedTons: mrTonsNum,
      origin: mrFormOrigin,
      destination: mrFormDest,
      plate: mrFormPlate,
      driver: mrFormDriver,
      driverLicense: cert.driverLicense,
      remark: mrFormRemark,
      // Draft button leaves the MR sitting in "draft"; primary submit
      // advances it straight to "pending_payment_verify" so the
      // approval workflow can pick it up.
      status: targetStatus,
      concession: cert.concession,
    };
    try {
      setMrSubmitting(true);
      const response = await fetch("/api/movement-requests", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newMR),
      });
      if (!response.ok) {
        throw new Error(
          await readApiErrorMessage(
            response,
            "Failed to create movement request",
          ),
        );
      }
      const savedMR = (await response.json()) as MovementRequest;
      setMovementRequests((prev) => [
        { ...savedMR, source: "movement_request" },
        ...prev.filter((item) => item.id !== savedMR.id),
      ]);
      resetMRForm();
      setCreateMROpen(false);
      toast({
        variant: "success",
        title:
          targetStatus === "draft"
            ? lang === "lo"
              ? "ບັນທຶກສະບັບຮ່າງສຳເລັດ"
              : "Draft saved"
            : lang === "lo"
              ? "ສ້າງຄຳຮ້ອງສຳເລັດ"
              : "Movement request created",
        description: savedMR.id,
      });
    } catch {
      setMrFormError(
        lang === "lo"
          ? "ບໍ່ສາມາດບັນທຶກຄຳຮ້ອງໄດ້"
          : "Could not save the movement request",
      );
    } finally {
      setMrSubmitting(false);
    }
  };

  const handleAdvanceMR = (id: string) => {
    setMovementRequests((prev) =>
      prev.map((mr) => {
        if (mr.id !== id) return mr;
        const next = MR_NEXT_STATUS[mr.status];
        if (!next) return mr;
        const updated = { ...mr, status: next };
        if (next === "issued") {
          setTimeout(() => setIssuedCertMR(updated), 150);
        }
        return updated;
      }),
    );
  };

  const getWfDropdownStepStatus = (
    permit: any,
  ): Array<"done" | "active" | "pending" | "cancelled"> => {
    const id = permit.id;
    const isCancelled =
      permit.status === "cancelled" || permit.status === "rejected";
    if (isCancelled) return ["done", "cancelled"];

    const s2Rejected = wfRejected[id];
    const s2Done =
      wfApproved[id] ||
      ["completed", "in_transit", "exported", "arrived_checkpoint"].includes(
        permit.status,
      );

    const step1: "done" | "active" = "done";
    const step2: "done" | "active" | "pending" | "cancelled" = s2Rejected
      ? "cancelled"
      : s2Done
        ? "done"
        : "active";

    return [step1, step2];
  };

  // Workflow step status based on permit status
  const getWfStatus = (permitStatus: Status, stepIdx: number) => {
    const doneUpTo: Record<Status, number> = {
      waiting: 0,
      pending_review: 0,
      pending_permit: 2,
      in_transit: 4,
      arrived_checkpoint: 3,
      exported: 5,
      completed: 5,
      cancelled: 0,
      rejected: 0,
    };
    const done = doneUpTo[permitStatus];
    if (permitStatus === "cancelled" && stepIdx > 0) return "cancelled";
    if (stepIdx < done) return "done";
    if (stepIdx === done && permitStatus !== "completed") return "active";
    return "waiting";
  };

  const toggleColumn = useCallback(
    (key: string) => {
      const next = { ...columnVisibility, [key]: !columnVisibility[key] };
      localStorage.setItem(PERMIT_COL_KEY, JSON.stringify(next)); // allowed: usePreference fast-paint cache (col_vis)
      setColumnVisibility(next);
    },
    [columnVisibility],
  );

  const isColVis = useCallback(
    (key: string) => columnVisibility[key] !== false,
    [columnVisibility],
  );

  const uniqueCompanies = useMemo(
    () => Array.from(new Set(allMovementRequests.map((mr) => mr.company))),
    [allMovementRequests],
  );

  const uniqueMinerals = useMemo(
    () => Array.from(new Set(allMovementRequests.map((mr) => mr.mineral))),
    [allMovementRequests],
  );

  const normalizeISODate = (d: string) => {
    const parsed = new Date(d);
    return isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
  };

  const filtered = allMovementRequests.filter((mr) => {
    const q = normalizeSearchText(search);
    const matchSearch =
      !search ||
      normalizeSearchText(mr.id).includes(q) ||
      normalizeSearchText(mr.certId).includes(q) ||
      normalizeSearchText(mr.calcRefId || "").includes(q) ||
      normalizeSearchText(mr.company).includes(q) ||
      normalizeSearchText(mr.certNumber).includes(q) ||
      normalizeSearchText(mr.mineral).includes(q) ||
      normalizeSearchText(mr.plate).includes(q);
    // The "Pending Approval" tab (pending_payment_verify) intentionally
    // collapses pending_payment_verify + approved into one bucket — the KPI
    // card sums both — so the tab must match both statuses, otherwise the
    // ready-to-issue `approved` rows the card counts are unreachable here.
    const matchTab =
      tabFilter === "all"
        ? true
        : tabFilter === "pending_payment_verify"
          ? mr.status === "pending_payment_verify" || mr.status === "approved"
          : mr.status === tabFilter;
    const recordDate = normalizeISODate(mr.createdDate);
    const matchDateFrom = !dateFrom || !recordDate || recordDate >= dateFrom;
    const matchDateTo = !dateTo || !recordDate || recordDate <= dateTo;
    const matchCompany = !companyFilter || mr.company === companyFilter;
    const matchMineral = !mineralFilter || mr.mineral === mineralFilter;
    return matchSearch && matchTab && matchDateFrom && matchDateTo && matchCompany && matchMineral;
  });

  // pageSize === 0 means "show all" — use a single page with everything.
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / Math.max(1, pageSize)));
  const paginated = isShowAll
    ? filtered
    : filtered.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
  );
  // Bulk selection — mirrors the CompanyManagementPage contract: header
  // checkbox toggles all visible rows, per-row checkbox toggles one.
  const bulkSel = useBulkSelection<string>();
  const paginatedIds = useMemo(() => paginated.map((p) => p.id), [paginated]);
  const allVisibleSelected = bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(paginatedIds);

  // ── Bulk action handlers ──────────────────────────────────
  // Mirror the /resource-calculation toolbar — mark-read uses the same
  // localStorage-backed read tracker, download builds a CSV from the
  // selected permits, and delete confirms via a modal before calling
  // the API. Each handler clears the selection so the toolbar swaps
  // back to the search row on completion.
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [singleDeleteTarget, setSingleDeleteTarget] = useState<string | null>(
    null,
  );
  const isAdmin = useMemo(() => getIsAdmin(), []);

  const handleBulkMarkRead = useCallback(() => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!permitReadStatus.isRead(id)) {
        permitReadStatus.markRead(id);
        n += 1;
      }
    }
    bulkSel.clear();
    toast({
      variant: "success",
      title: lang === "lo" ? "ໝາຍວ່າອ່ານແລ້ວ" : "Marked as read",
      description: `${n} / ${ids.length}`,
    });
  }, [bulkSel, permitReadStatus, toast, lang]);

  const handleBulkDownload = useCallback(() => {
    const ids = bulkSel.selected;
    const rows = allMovementRequests.filter((r) => ids.has(r.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ລະຫັດ",
      "ບໍລິສັດ",
      "ແຮ່",
      "ປະລິມານ",
      "ສະຖານະ",
      "ວັນທີ່ສ້າງ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.id,
            `"${(r.company || "").replace(/"/g, '""')}"`,
            r.mineral || "",
            r.requestedTons ?? "",
            r.status || "",
            r.createdAt || r.createdDate || "",
          ].join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `e_permits_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: lang === "lo" ? "ດາວໂຫຼດສຳເລັດ" : "Download complete",
      description: `${rows.length}`,
    });
  }, [bulkSel.selected, allMovementRequests, toast, lang]);

  // Shared delete — used by both the bulk toolbar and the per-row menu.
  // Hits DELETE /api/permits/:id for each ID, tolerates partial failure,
  // then removes the rows from local state so the UI updates instantly.
  const deletePermitIds = useCallback(
    async (ids: string[]): Promise<{ ok: number; fail: number }> => {
      let ok = 0;
      let fail = 0;
      for (const id of ids) {
        try {
          const res = await fetch(`/api/permits/${encodeURIComponent(id)}`, {
            method: "DELETE",
            credentials: "include",
          });
          if (res.ok) ok += 1;
          else fail += 1;
        } catch {
          fail += 1;
        }
      }
      if (ok > 0) {
        const idSet = new Set(ids);
        // A deleted row may live in either slice: permit-sourced rows come
        // from permitsData (mapped with id: permit.id), others from
        // movementRequests. Prune BOTH so the table updates immediately.
        setMovementRequests((prev) => prev.filter((p) => !idSet.has(p.id)));
        setPermitsData((prev) => prev.filter((p) => !idSet.has(p.id)));
      }
      return { ok, fail };
    },
    [],
  );

  const handleBulkDeleteConfirmed = useCallback(async () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) {
      setShowBulkDeleteConfirm(false);
      return;
    }
    setBulkDeleteBusy(true);
    const { ok, fail } = await deletePermitIds(ids);
    setBulkDeleteBusy(false);
    setShowBulkDeleteConfirm(false);
    bulkSel.clear();
    if (fail === 0) {
      toast({
        variant: "success",
        title: lang === "lo" ? "ລຶບສຳເລັດ" : "Deleted",
        description: `${ok}`,
      });
    } else {
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ລຶບບໍ່ສຳເລັດບາງລາຍການ" : "Some deletes failed",
        description: `ສຳເລັດ ${ok} / ລົ້ມເຫຼວ ${fail}`,
      });
    }
  }, [bulkSel, deletePermitIds, toast, lang]);

  const handleSingleDeleteConfirmed = useCallback(async () => {
    if (!singleDeleteTarget) return;
    const id = singleDeleteTarget;
    setBulkDeleteBusy(true);
    const { ok, fail } = await deletePermitIds([id]);
    setBulkDeleteBusy(false);
    setSingleDeleteTarget(null);
    if (fail === 0 && ok > 0) {
      toast({
        variant: "success",
        title: lang === "lo" ? "ລຶບສຳເລັດ" : "Deleted",
        description: id,
      });
    } else {
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ລຶບບໍ່ສຳເລັດ" : "Delete failed",
        description: id,
      });
    }
  }, [singleDeleteTarget, deletePermitIds, toast, lang]);

  const handlePageChange = useCallback(
    (page: number) => {
      if (page >= 1 && page <= totalPages) setCurrentPage(page);
    },
    [totalPages],
  );

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      )
        pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  const mrCounts = {
    all: allMovementRequests.length,
    draft: allMovementRequests.filter((mr) => mr.status === "draft").length,
    pending_payment_verify: allMovementRequests.filter(
      (mr) => mr.status === "pending_payment_verify",
    ).length,
    approved: allMovementRequests.filter((mr) => mr.status === "approved").length,
    issued: allMovementRequests.filter((mr) => mr.status === "issued").length,
  };

  const counts = useMemo(
    () => ({
      all: allMovementRequests.length,
      draft: allMovementRequests.filter((mr) => mr.status === "draft").length,
      pending_review: allMovementRequests.filter(
        (mr) => mr.status === "pending_payment_verify",
      ).length,
      pending_permit: allMovementRequests.filter(
        (mr) => mr.status === "approved",
      ).length,
      in_transit: allMovementRequests.filter(
        (mr) => mr.permitStatus === "in_transit",
      ).length,
      arrived_checkpoint: allMovementRequests.filter(
        (mr) => mr.permitStatus === "arrived_checkpoint",
      ).length,
      exported: allMovementRequests.filter(
        (mr) => mr.permitStatus === "exported",
      ).length,
      completed: allMovementRequests.filter(
        (mr) => mr.permitStatus === "completed" || mr.status === "issued",
      ).length,
      cancelled: allMovementRequests.filter(
        (mr) => mr.status === "cancelled" || mr.status === "rejected",
      ).length,
    }),
    [allMovementRequests],
  );

  const issues = useMemo(
    () =>
      allMovementRequests
        .filter((request) =>
          [
            "pending_payment_verify",
            "approved",
            "rejected",
            "cancelled",
          ].includes(request.status),
        )
        .map((request) => ({
          id: request.id,
          issue:
            request.status === "pending_payment_verify"
              ? {
                lo: "ຄຳຮ້ອງໃໝ່ ລໍຖ້າກວດສອບ",
                en: "New request awaiting review",
              }
              : request.status === "approved"
                ? {
                  lo: "ຂໍ້ມູນຄົບແລ້ວ ລໍຖ້າອອກໃບຢັ້ງຢືນ",
                  en: "Ready for movement certificate issuance",
                }
                : request.status === "rejected"
                  ? {
                    lo: "ຄຳຮ້ອງຖືກປະຕິເສດ",
                    en: "Request was rejected",
                  }
                  : {
                    lo: "ຄຳຮ້ອງຖືກຍົກເລີກ",
                    en: "Request was cancelled",
                  },
        })),
    [allMovementRequests],
  );

  // Three-status workflow surface: Total → Pending Approval → Issued.
  // Drops the previous Draft / Awaiting Cert cards (the underlying
  // statuses still exist in MR_STATUS_CFG for legacy rows, but those
  // intermediate buckets aren't part of the user-facing dashboard
  // anymore — every active permit either needs approval or is done).
  // Colors map to workflow position: indigo for the neutral total,
  // amber for the "action waiting" bucket, emerald for the terminal
  // success state. Border tints reinforce the same hue so cards stay
  // legible on a light page background.
  const summaryCards = [
    {
      label: {
        lo: "ການເຄື່ອນຍ້າຍທັງໝົດ",
        en: "Total Movements",
      },
      value: mrCounts.all,
      icon: FileCheckIcon,
      color: "text-indigo-600 dark:text-indigo-300",
      bg: "bg-indigo-50 dark:bg-indigo-900/20",
      border: "border-indigo-100 dark:border-indigo-900/40",
    },
    {
      label: {
        lo: "ລໍຖ້າອະນຸມັດ",
        en: "Pending Approval",
      },
      // Sum the two waiting-on-staff buckets so the card is a single
      // "still owes us a decision" total rather than two separate ones.
      value: mrCounts.pending_payment_verify + mrCounts.approved,
      icon: TimerIcon,
      color: "text-amber-600 dark:text-amber-300",
      bg: "bg-amber-50 dark:bg-amber-900/20",
      border: "border-amber-100 dark:border-amber-900/40",
    },
    {
      label: {
        lo: "ອອກໃບຢັ້ງຢືນແລ້ວ",
        en: "Certificate Issued",
      },
      value: mrCounts.issued,
      icon: BadgeCheckIcon,
      color: "text-emerald-600 dark:text-emerald-300",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      border: "border-emerald-100 dark:border-emerald-900/40",
    },
  ];

  // Filter dropdown mirrors the 3-card setup. `pending_payment_verify`
  // and `approved` both surface as "ລໍຖ້າອະນຸມັດ" because the dashboard
  // collapses them into one bucket. We keep them as separate filter
  // options so the operator can still drill into each substate when
  // needed — the labels are differentiated by a stage suffix in en/lo.
  const TABS: {
    v: MovementRequestStatus | "all";
    lo: string;
    en: string;
    count: number;
  }[] = [
      {
        v: "all",
        lo: "ການເຄື່ອນຍ້າຍທັງໝົດ",
        en: "All Movements",
        count: mrCounts.all,
      },
      {
        v: "pending_payment_verify",
        lo: "ລໍຖ້າອະນຸມັດ",
        en: "Pending Approval",
        count: mrCounts.pending_payment_verify + mrCounts.approved,
      },
      {
        v: "issued",
        lo: "ອອກໃບຢັ້ງຢືນແລ້ວ",
        en: "Certificate Issued",
        count: mrCounts.issued,
      },
    ];

  const renderCertificateOnlyPanel = () => {
    if (!detailPermit) return null;
    return (
      <div
        className="bg-[#e8e8e8] overflow-auto"
        style={{ maxHeight: "780px" }}
        data-testid="e-permit-certificate-only"
      >
        <div className="flex justify-center py-6 px-3">
          <MovementCertificate
            permit={{
              calcRefId: detailPermit.calcRefId,
              id: detailPermit.id,
              company: detailPermit.company,
              mineral: detailPermit.mineral,
              qty: `${formatNumber(detailPermit.requestedTons)} ໂຕນ`,
              plate: detailPermit.plate ?? "—",
              origin: detailPermit.origin ?? "—",
              destination: detailPermit.destination ?? "—",
              driver: detailPermit.driver ?? "—",
              requestDate: detailPermit.createdDate,
              concession: detailPermit.concession,
              permitDate: detailPermit.issuedDate,
              approvedBy: detailPermit.approvedBy ?? "—",
              eSignature: detailPermit.eSignature,
              movementCertNumber: detailPermit.movementCertNumber,
            }}
            docNumber={detailPermit.signedDocument?.certRefNumber}
            docDate={detailPermit.signedDocument?.certRefDate}
            zoom={100}
            qrData={detailPermit.id}
          />
        </div>
      </div>
    );
  };

  return (
    <div
      className={
        isCertificateOnlyEmbedded
          ? "contents"
          : `flex-1 bg-[#f8faff] dark:bg-[#0f111a] ${isEmbedded ? "pt-0" : "pt-[64px]"}`
      }
      data-testid="e-permit-page"
    >
      {!isEmbedded && !detailPermit && !createMROpen && (
        <>
          {/* ── Sticky Header ── */}
          <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8] ">
              <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
              <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                &gt;
              </span>
              <span>
                {lang === "lo"
                  ? "ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ"
                  : "Logistics & Transport"}
              </span>
              <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                &gt;
              </span>
              <span className="text-[#4f46e5] font-medium">
                {lang === "lo"
                  ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ ແລະ ກວດກາຕາມດ່ານ"
                  : "E-Permit"}
              </span>
            </nav>

            {/* Title row + Action buttons */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1
                  className="text-2xl font-bold text-[#1e293b] dark:text-white "
                  data-testid="text-page-title"
                >
                  {lang === "lo" ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement"}
                </h1>
                <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
                  {lang === "lo"
                    ? "ຄຸ້ມຄອງ ແລະ ຕິດຕາມຄຳຮ້ອງຂໍເຄື່ອນຍ້າຍແຮ່ທາດ ຕາມເສັ້ນທາງທີ່ກຳນົດ"
                    : "Manage and monitor mineral movement permit requests along approved routes"}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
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
                    <span>{lang === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                    <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 ">
                      {issues.length}
                    </span>
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {aiOpen && (
                    <div className="absolute left-0 top-full mt-2 w-[460px] max-w-[90vw] z-30 shadow-2xl bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden">
                      {/* Header */}
                      <div className="px-4 py-3 flex items-center justify-between border-b border-[#c7d2fe] dark:border-[#312e5f]/40 dark:border-[#3730a3]/40">
                        <div className="flex items-center gap-2.5">
                          <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                            <BotIcon className="w-4 h-4 text-white" />
                          </div>
                          <span className="font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ">
                            {lang === "lo"
                              ? "AI ວິເຄາະການເຄື່ອນຍ້າຍ"
                              : "AI Movement Analysis"}
                          </span>
                          <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                            {lang === "lo" ? "ອັດຕະໂນມັດ" : "Auto"}
                          </span>
                          {issues.length > 0 && (
                            <span className="px-2 py-0.5 bg-[#dc2626]/10 rounded-full text-[10px] font-bold text-[#dc2626] ">
                              {issues.length}{" "}
                              {lang === "lo" ? "ລາຍການ" : "alerts"}
                            </span>
                          )}
                        </div>
                      </div>
                      {/* Stats */}
                      <div className="px-4 pt-3 pb-2 grid grid-cols-3 gap-2">
                        {[
                          {
                            label: lang === "lo" ? "ທັງໝົດ" : "Total",
                            value: counts.all,
                            color: "text-[#4f46e5]",
                          },
                          {
                            label: lang === "lo" ? "ບັນຫາ" : "Issues",
                            value: issues.length,
                            color: "text-[#dc2626]",
                          },
                          {
                            label: lang === "lo" ? "ກຳລັງເຄື່ອນ" : "In Transit",
                            value: counts.in_transit,
                            color: "text-[#f59e0b]",
                          },
                        ].map((s, i) => (
                          <div
                            key={i}
                            className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50"
                          >
                            <p className="text-[10px] text-[#94a3b8] uppercase ">
                              {s.label}
                            </p>
                            <p className={`text-sm font-bold ${s.color}  mt-1`}>
                              {s.value}
                            </p>
                          </div>
                        ))}
                      </div>
                      {/* Issues list */}
                      <div className="px-4 pb-4 space-y-1.5 max-h-[260px] overflow-y-auto">
                        {issues.length === 0 ? (
                          <div className="py-6 text-center">
                            <CheckCircleIcon className="w-8 h-8 text-[#16a34a] mx-auto mb-2" />
                            <p className="text-sm font-medium text-[#16a34a] ">
                              {lang === "lo"
                                ? "ບໍ່ມີບັນຫາ — ທຸກລາຍການປົກກະຕິ"
                                : "No issues — all records normal"}
                            </p>
                          </div>
                        ) : (
                          issues.map((item) => {
                            const permit = allMovementRequests.find(
                              (p) => p.id === item.id,
                            );
                            return (
                              <div
                                key={item.id}
                                className="flex items-start gap-2.5 p-2.5 rounded-lg border bg-[#fffbeb] dark:bg-[#2a1f04] border-[#fde68a]/50"
                              >
                                <AlertTriangleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#f59e0b]" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-[11px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate ">
                                    {permit?.company}
                                  </p>
                                  <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
                                    {item.id} ·{" "}
                                    {lang === "lo"
                                      ? item.issue.lo
                                      : item.issue.en}
                                  </p>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* ── 2. Workflow Dropdown ── */}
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
                      const selPermit = permitsData.find(
                        (p) => p.id === selectedWfPermitId,
                      );
                      if (!selPermit) return null;
                      const [s1, s2] = getWfDropdownStepStatus(selPermit);
                      const st = STATUS_CONFIG[selPermit.status as Status];
                      const StIcon = st.icon;
                      const steps = [
                        {
                          label: {
                            lo: "ລໍຖ້າອອກໃບອະນູຍາດເຄື່ອນຍ້າຍ",
                            en: "Awaiting Movement Permit",
                          },
                          desc: {
                            lo: "ກຳລັງລໍຖ້າພິຈາລະນາລາຍລະອຽດການເຄື່ອນຍ້າຍ",
                            en: "Awaiting consideration for movement details",
                          },
                          person: WORKFLOW_PEOPLE.step1,
                          org: {
                            lo: selPermit.company,
                            en: selPermit.companyEn,
                          },
                          status: s1,
                          action: null as any,
                        },
                        {
                          label: {
                            lo: "ອອກໃບອະນູຍາດເຄື່ອນຍ້າຍສໍາເລັດ",
                            en: "Permit Issued Successfully",
                          },
                          desc: {
                            lo: "ພິຈາລະນາອະນຸມັດ ແລະ ອອກຮ່າງໃບຢັ້ງຢືນ",
                            en: "Approve and issue movement certificate",
                          },
                          person: WORKFLOW_PEOPLE.step2,
                          org: WORKFLOW_PEOPLE.step2.dept,
                          status: s2,
                          action: {
                            lo: "ອະນຸມັດ & ອອກໃບ",
                            en: "Approve",
                            disabled: !permitSignatureEnrolled,
                            disabledReason:
                              "ຕ້ອງລົງທະບຽນລາຍເຊັນກ່ອນອອກໃບຢັ້ງຢືນ",
                            fn: () => {
                              // Route through the OTP-verified e-signature dialog.
                              setWorkflowOpen(false);
                              openPermitOtp({
                                docType: "permit",
                                entityId: selPermit.id,
                                stepIndex: 0,
                              });
                            },
                            rejectLo: "ປະຕິເສດ",
                            rejectEn: "Reject",
                            rejectFn: () => {
                              setWfRejected((p) => ({
                                ...p,
                                [selPermit.id]: true,
                              }));
                              updatePermitRequestStatus(selPermit.id, "rejected").catch(
                                () =>
                                  toast({
                                    title:
                                      lang === "lo"
                                        ? "ອັບເດດສະຖານະບໍ່ສຳເລັດ"
                                        : "Failed to update permit status",
                                    variant: "destructive",
                                  }),
                              );
                            },
                          },
                        },
                      ];
                      return (
                        <div className="absolute right-0 top-full mt-2 w-[540px] max-w-[90vw] z-30 shadow-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
                          {/* Header */}
                          <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-r from-[#eef2ff] to-white dark:from-[#1e1b4b]/30 dark:to-[#1a1d2e]">
                            <div className="flex items-center gap-2.5">
                              <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#6d63eb] rounded-lg">
                                <GitBranchIcon className="w-4 h-4 text-white" />
                              </div>
                              <span className="font-bold text-sm text-[#1e293b] dark:text-white ">
                                {lang === "lo"
                                  ? "ຂັ້ນຕອນ Workflow ການເຄື່ອນຍ້າຍ"
                                  : "Movement Workflow Tracking"}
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
                          <div className="overflow-y-auto max-h-[70vh]">
                            {/* Permit Selector */}
                            <div className="px-4 pt-4 pb-3">
                              <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide  mb-1.5 block">
                                {lang === "lo"
                                  ? "ເລືອກເອກະສານ / ໃບຂໍ"
                                  : "Select Document / Request"}
                              </label>
                              <div className="relative">
                                <select
                                  value={selectedWfPermitId}
                                  onChange={(e) =>
                                    setSelectedWfPermitId(e.target.value)
                                  }
                                  className="w-full appearance-none pl-3 pr-8 py-2 rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white text-xs  focus:outline-none focus:border-[#4f46e5]"
                                >
                                  {permitsData.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.id} — {p.company}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDownIcon className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] pointer-events-none" />
                              </div>
                              {/* Permit mini-card */}
                              <div className="mt-2.5 bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-[#eef2ff] flex items-center justify-center shrink-0">
                                  <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[13px] font-semibold text-[#1e293b] dark:text-white  truncate">
                                    {selPermit.company}
                                  </p>
                                  <p className="text-[11px] text-[#64748b] ">
                                    {selPermit.mineral} · {formatNumber(selPermit.qty)} ·{" "}
                                    {lang === "lo"
                                      ? selPermit.origin
                                      : selPermit.originEn}
                                  </p>
                                </div>
                                <Badge
                                  className={`${st.cls} border-0 rounded-lg text-[10px] font-medium gap-1 shrink-0`}
                                >
                                  <StIcon className="w-3 h-3" />
                                  {lang === "lo" ? st.lo : st.en}
                                </Badge>
                              </div>
                            </div>
                            {/* 3-step Timeline */}
                            <div className="px-4 pb-4 flex flex-col gap-0">
                              {steps.map((step, idx) => {
                                const isDone = step.status === "done";
                                const isActive = step.status === "active";
                                const isCancelled = step.status === "cancelled";
                                const isPending = step.status === "pending";
                                const isLast = idx === steps.length - 1;
                                return (
                                  <div key={idx} className="flex gap-3">
                                    <div className="flex flex-col items-center">
                                      <div
                                        className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 ${isDone ? "border-[#059669] bg-[#dcfce7]" : isActive ? "border-[#4f46e5] bg-[#eef2ff]" : isCancelled ? "border-red-300 bg-red-50" : "border-[#cbd5e1] bg-white dark:bg-[#1a1d2e]"}`}
                                      >
                                        {isDone && (
                                          <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
                                        )}
                                        {isActive && (
                                          <div className="w-2.5 h-2.5 rounded-full bg-[#4f46e5] animate-pulse" />
                                        )}
                                        {isCancelled && (
                                          <XCircleIcon className="w-4 h-4 text-red-400" />
                                        )}
                                        {isPending && (
                                          <div className="w-2.5 h-2.5 rounded-full bg-[#cbd5e1]" />
                                        )}
                                      </div>
                                      {!isLast && (
                                        <div
                                          className={`w-0.5 flex-1 min-h-[20px] mt-1 ${isDone ? "bg-[#059669]/30" : isActive ? "bg-[#4f46e5]/20" : "bg-[#e2e8f0]"}`}
                                        />
                                      )}
                                    </div>
                                    <div
                                      className={`flex-1 mb-3 rounded-2xl border p-3.5 ${isDone ? "border-[#bbf7d0] bg-[#f0fdf4]" : isActive ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff]" : isCancelled ? "border-red-200 bg-red-50" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}
                                    >
                                      <div className="flex items-start gap-3">
                                        <div
                                          className={`w-10 h-10 rounded-full ${step.person.bg} flex items-center justify-center text-white text-xs font-bold shrink-0 `}
                                        >
                                          {step.person.initials}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                            <p
                                              className={`text-[12px] font-bold  ${isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                            >
                                              {lang === "lo"
                                                ? `ຂັ້ນ ${idx + 1}: ${step.label.lo}`
                                                : `Step ${idx + 1}: ${step.label.en}`}
                                            </p>
                                            <span
                                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold  ${isDone ? "bg-[#dcfce7] text-[#059669]" : isActive ? "bg-[#eef2ff] text-[#4f46e5]" : isCancelled ? "bg-red-100 text-red-500" : "bg-[#f1f5f9] text-[#94a3b8]"}`}
                                            >
                                              {isDone
                                                ? lang === "lo"
                                                  ? "ສຳເລັດ"
                                                  : "Done"
                                                : isActive
                                                  ? lang === "lo"
                                                    ? "ກຳລັງດຳເນີນ"
                                                    : "Active"
                                                  : isCancelled
                                                    ? lang === "lo"
                                                      ? "ຍົກເລີກ"
                                                      : "Cancelled"
                                                    : lang === "lo"
                                                      ? "ລໍຖ້າ"
                                                      : "Pending"}
                                            </span>
                                          </div>
                                          <p className="text-[11px] text-[#64748b]  mb-2">
                                            {lang === "lo"
                                              ? step.desc.lo
                                              : step.desc.en}
                                          </p>
                                          <div className="flex items-center gap-2">
                                            <div className="flex-1">
                                              <p
                                                className={`text-[12px] font-semibold  ${isDone || isActive ? "text-[#1e293b] dark:text-white" : "text-[#94a3b8]"}`}
                                              >
                                                {step.person.name}
                                              </p>
                                              <p className="text-[10px] text-[#94a3b8] ">
                                                {step.person.position}
                                              </p>
                                              <p className="text-[10px] text-[#64748b] ">
                                                {lang === "lo"
                                                  ? step.org.lo
                                                  : step.org.en}
                                              </p>
                                            </div>
                                          </div>
                                          {step.action && isActive && (
                                            <>
                                              {idx === 1 && (
                                                <div className="mt-3 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                                                  {permitSignatureEnrolled
                                                    ? "ລະບົບຈະໃສ່ລາຍເຊັນ ແລະ ຕາປະທັບໃຫ້ອັດຕະໂນມັດ ຫຼັງຢືນຢັນ OTP."
                                                    : "ຕ້ອງລົງທະບຽນລາຍເຊັນກ່ອນ (ເມນູ ລາຍເຊັນ & ຕາປະທັບ)."}
                                                </div>
                                              )}
                                              <div className="flex items-center gap-2 mt-2.5">
                                                <button
                                                  onClick={step.action.fn}
                                                  disabled={Boolean(
                                                    (step.action as any).disabled,
                                                  )}
                                                  title={
                                                    (step.action as any).disabled
                                                      ? (step.action as any)
                                                          .disabledReason
                                                      : undefined
                                                  }
                                                  className={`flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${idx === 2 ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-[#4f46e5] hover:bg-[#4338ca] text-white"}`}
                                                >
                                                  {idx === 2 ? (
                                                    <BadgeCheckIcon className="w-3.5 h-3.5" />
                                                  ) : (
                                                    <CheckCircle2Icon className="w-3.5 h-3.5" />
                                                  )}
                                                  {lang === "lo"
                                                    ? step.action.lo
                                                    : step.action.en}
                                                </button>
                                                {(step.action as any)
                                                  .rejectFn && (
                                                    <button
                                                      onClick={
                                                        (step.action as any)
                                                          .rejectFn
                                                      }
                                                      className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-semibold transition-colors bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"
                                                    >
                                                      <XCircleIcon className="w-3.5 h-3.5" />
                                                      {lang === "lo"
                                                        ? (step.action as any)
                                                          .rejectLo
                                                        : (step.action as any)
                                                          .rejectEn}
                                                    </button>
                                                  )}
                                              </div>
                                            </>
                                          )}
                                        </div>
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
                                {lang === "lo"
                                  ? "ຂັ້ນຕອນ 3 ລະດັບ — ກົມຄຸ້ມຄອງຊັບສິນ"
                                  : "3-level — State Asset Management Dept."}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                </div>

                {/* ── 3. ຕິດຕາມ & GPS ── */}
                <div className="relative">
                  <button
                    data-testid="btn-track-assign"
                    onClick={() => {
                      setTrackOpen((v) => !v);
                      setAiOpen(false);
                      setWorkflowOpen(false);
                      setIssueOpen(false);
                    }}
                    className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${trackOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#1e293b] dark:text-white"}`}
                  >
                    <ClipboardCheckIcon className="w-4 h-4" />
                    <span>
                      {lang === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                    </span>
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {trackOpen && (
                    <div className="absolute right-0 top-full mt-2 w-[340px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-30 overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ClipboardCheckIcon className="w-4 h-4 text-[#4f46e5]" />
                          <span className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                            {lang === "lo"
                              ? "ສະຖານະ & ມອບໝາຍ"
                              : "Status & Assignment"}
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
                        {allMovementRequests.map((p) => {
                          const st = MR_STATUS_CFG[p.status];
                          return (
                            <div
                              key={p.id}
                              className="px-4 py-2.5 flex items-center gap-3 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                            >
                              <div className="w-7 h-7 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                                <UserIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium text-[#1e293b] dark:text-white truncate ">
                                  {p.company}
                                </p>
                                <p className="text-[10px] text-[#94a3b8] font-mono">
                                  {p.id} · {p.plate || "—"}
                                </p>
                              </div>
                              <span
                                className={`flex-shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold  ${st.cls}`}
                              >
                                {lang === "lo" ? st.lo : st.en}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* ── 0. ສ້າງຂໍເຄື່ອນຍ້າຍ ── */}
                <button
                  data-testid="btn-create-movement-request"
                  onClick={() => {
                    resetMRForm();
                    setCreateMROpen(true);
                    closeAll();
                  }}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-xl text-sm font-medium bg-[#4f46e5] hover:bg-[#4338ca] text-white transition-colors shadow-sm"
                >
                  <PlusIcon className="w-4 h-4" />
                  {lang === "lo"
                    ? "ສ້າງຂໍເຄື່ອນຍ້າຍແຮ່ທາດ"
                    : "Create Movement Request"}
                </button>
              </div>
            </div>
          </div>

          {/* ── Body ── */}
          <div
            className="p-3 sm:p-6 space-y-5"
            onClick={() => {
              if (aiOpen || trackOpen || issueOpen) closeAll();
            }}
          >
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {summaryCards.map((s, i) => (
                <Card
                  key={i}
                  className={`p-4 bg-white dark:bg-[#1a1d2e] shadow-none border rounded-2xl ${s.border ?? "border-[#e2e8f0] dark:border-[#2d3348]"}`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center`}
                    >
                      <s.icon className={`w-5 h-5 ${s.color}`} />
                    </div>
                    <div>
                      <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] ">
                        {lang === "lo" ? s.label.lo : s.label.en}
                      </p>
                      <p className={`text-xl font-bold ${s.color}`}>
                        {s.value}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Table Card */}
            <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
              {/* Search + Filters + Column Settings.
                  When at least one row is selected, the search row is
                  replaced by the bulk-action toolbar (mark-read /
                  download / delete) — same Gmail-style swap used on
                  /resource-calculation. */}
              <div className="px-4 py-3 flex flex-col gap-3">
                {bulkSel.count > 0 ? (
                  <BulkActionBar
                    count={bulkSel.count}
                    itemLabelLao="ໃບຢັ້ງຢືນ"
                    itemLabelEn="permits"
                    onCancel={() => bulkSel.clear()}
                    onMarkRead={handleBulkMarkRead}
                    onDownload={handleBulkDownload}
                    onDelete={() => setShowBulkDeleteConfirm(true)}
                    busyDelete={bulkDeleteBusy}
                  />
                ) : (
                /* Row 1: search + Filter pill (left) | column settings + download (right).
                   The 4 existing filters (status / date range / company /
                   mineral) live in the collapsible panel below — same
                   chrome as /company-management. */
                <div className="flex flex-col">
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                  <div className="flex items-center gap-2 flex-wrap flex-1">
                    <div className="relative w-full sm:w-72">
                      <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                      <Input
                        placeholder={
                          lang === "lo"
                            ? "ຄົ້ນຫາ ລະຫັດ/ບໍລິສັດ/ທະບຽນລົດ..."
                            : "Search ID/company/plate..."
                        }
                        className="pl-9 rounded-lg bg-[#f8fafc] dark:bg-[#141625] border-[#e2e8f0] dark:border-[#2d3348] h-9"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value);
                          setCurrentPage(1);
                        }}
                        data-testid="input-search"
                      />
                    </div>

                    {/* ── Single Filter button — toggles the
                        collapsible panel below the toolbar. Count
                        badge counts active filters (status / date /
                        company / mineral). */}
                    {(() => {
                      const activeCount =
                        (tabFilter !== "all" ? 1 : 0) +
                        (dateFrom || dateTo ? 1 : 0) +
                        (companyFilter ? 1 : 0) +
                        (mineralFilter ? 1 : 0);
                      return (
                        <button
                          type="button"
                          onClick={() => setShowFilters((v) => !v)}
                          className={`inline-flex items-center gap-1 h-9 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                            activeCount > 0 || showFilters
                              ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                              : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                          }`}
                          data-testid="btn-filters"
                          title={lang === "lo" ? "ຕົວກອງ" : "Filters"}
                        >
                          <FilterIcon className="size-3.5 shrink-0" />
                          <span className="text-xs hidden sm:inline whitespace-nowrap">
                            {lang === "lo" ? "ຕົວກອງ" : "Filters"}
                          </span>
                          {activeCount > 0 && (
                            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                              {activeCount}
                            </span>
                          )}
                          <ChevronDownIcon
                            className={`size-3 transition-transform duration-200 ${
                              showFilters ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      );
                    })()}
                  </div>

                  {/* Right cluster — column settings + download */}
                  <div className="flex items-center gap-2">
                    {/* Column Settings (preserved) */}
                    <div className="relative" ref={columnSettingsRef}>
                      <Button
                        variant="outline"
                        className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                        onClick={() => setShowColumnSettings((prev) => !prev)}
                        data-testid="button-column-settings-top"
                      >
                        <SlidersHorizontalIcon className="size-4" />
                        <span className=" hidden sm:inline">ຕັ້ງຄ່າຖັນ</span>
                      </Button>
                      {showColumnSettings && (
                        <div
                          className="absolute right-0 top-full mt-2 w-60 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-xl"
                          data-testid="dropdown-column-settings-top"
                        >
                          <div className="px-4 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className=" text-sm font-semibold text-[#1e293b] dark:text-white">
                                  ຕັ້ງຄ່າຖັນ
                                </p>
                                <p className=" text-[11px] text-[#94a3b8] mt-0.5">
                                  ເປີດ/ປິດ ຖັນທີ່ຕ້ອງການ
                                </p>
                              </div>
                              <button
                                className="text-[11px] text-[#4f46e5] hover:underline whitespace-nowrap "
                                onClick={() => {
                                  const toggleable = ALL_PERMIT_COLUMNS.filter(
                                    (c) => !c.alwaysVisible,
                                  );
                                  const allOn = toggleable.every((c) =>
                                    isColVis(c.key),
                                  );
                                  const next = { ...columnVisibility };
                                  toggleable.forEach((c) => {
                                    next[c.key] = !allOn;
                                  });
                                  localStorage.setItem(
                                    PERMIT_COL_KEY,
                                    JSON.stringify(next),
                                  );
                                  setColumnVisibility(next);
                                }}
                              >
                                {ALL_PERMIT_COLUMNS.filter(
                                  (c) => !c.alwaysVisible,
                                ).every((c) => isColVis(c.key))
                                  ? "ປິດທັງໝົດ"
                                  : "ເປີດທັງໝົດ"}
                              </button>
                            </div>
                          </div>
                          <div className="max-h-[300px] overflow-y-auto py-1">
                            {ALL_PERMIT_COLUMNS.filter(
                              (c) => !c.alwaysVisible,
                            ).map((col) => (
                              <button
                                key={col.key}
                                className="flex items-center justify-between w-full px-4 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                                onClick={() => toggleColumn(col.key)}
                              >
                                <span className=" text-sm text-[#1e293b] dark:text-white">
                                  {lang === "lo" ? col.lo : col.en}
                                </span>
                                <div
                                  className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors ${isColVis(col.key) ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"}`}
                                >
                                  <div
                                    className={`w-4 h-4 bg-white dark:bg-[#1a1d2e] rounded-full transition-transform ${isColVis(col.key) ? "translate-x-4" : "translate-x-0"}`}
                                  />
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        const BOM = "﻿";
                        const headers = [
                          lang === "lo" ? "ລະຫັດ" : "ID",
                          lang === "lo" ? "ບໍລິສັດ" : "Company",
                          lang === "lo" ? "ແຮ່" : "Mineral",
                          lang === "lo" ? "ປະລິມານ" : "Quantity",
                          lang === "lo" ? "ສະຖານະ" : "Status",
                          lang === "lo" ? "ວັນທີ່ສ້າງ" : "Created",
                        ];
                        const csv =
                          BOM +
                          [
                            headers.join(","),
                            ...filtered.map((r) =>
                              [
                                r.id,
                                `"${(r.company || "").replace(/"/g, '""')}"`,
                                r.mineral || "",
                                r.requestedTons ?? "",
                                r.status || "",
                                r.createdAt || r.createdDate || "",
                              ].join(","),
                            ),
                          ].join("\n");
                        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "e_permits.csv";
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                      data-testid="button-download-csv-top"
                    >
                      <DownloadIcon className="size-4" />
                      <span>ດາວໂຫຼດ</span>
                    </button>
                  </div>
                </div>

                {/* ── Inline filter panel ──
                    grid-rows 0fr↔1fr animation. Holds the same 4
                    filters that used to live inline (status / date /
                    company / mineral). */}
                <div
                  className={`grid transition-all duration-300 ease-out ${
                    showFilters
                      ? "grid-rows-[1fr] opacity-100 mt-3"
                      : "grid-rows-[0fr] opacity-0 mt-0"
                  }`}
                  aria-hidden={!showFilters}
                >
                  <div className="overflow-hidden">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Status filter — sits next to search so admins
                        can scope to a status without scanning further
                        right. Trigger shows the selected status' dot +
                        count for quick visual context; full list with
                        per-status counts surfaces in the dropdown. */}
                    <div data-testid="status-tabs">
                      <Select
                        value={tabFilter}
                        onValueChange={(val) => {
                          setTabFilter(val as MovementRequestStatus | "all");
                          setCurrentPage(1);
                        }}
                      >
                        <SelectTrigger
                          className="h-9 min-w-[200px] max-w-[260px] text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#475569] dark:text-[#94a3b8]"
                          data-testid="trigger-status-filter"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            {tabFilter !== "all" && (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${MR_STATUS_CFG[tabFilter as MovementRequestStatus]?.dot ?? "bg-[#94a3b8]"}`}
                              />
                            )}
                            <span className="truncate">
                              {(() => {
                                const t = TABS.find((x) => x.v === tabFilter);
                                const label = t
                                  ? lang === "lo"
                                    ? t.lo
                                    : t.en
                                  : lang === "lo"
                                    ? "ສະຖານະ"
                                    : "Status";
                                return `${label} (${t?.count ?? 0})`;
                              })()}
                            </span>
                          </div>
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          {TABS.map((tab) => (
                            <SelectItem
                              key={tab.v}
                              value={tab.v}
                              className="text-xs"
                              data-testid={`tab-${tab.v}`}
                            >
                              <div className="flex items-center gap-2">
                                {tab.v !== "all" && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${MR_STATUS_CFG[tab.v as MovementRequestStatus]?.dot ?? "bg-[#94a3b8]"}`}
                                  />
                                )}
                                <span>{lang === "lo" ? tab.lo : tab.en}</span>
                                <span className="text-[10px] text-[#94a3b8] tabular-nums ml-1">
                                  ({tab.count})
                                </span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {/* Date range — shown as a single dropdown button so
                        the toolbar reads as one trigger per filter
                        instead of two raw native inputs side-by-side.
                        Popover hosts the actual date pickers. */}
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-xs text-[#475569] dark:text-[#94a3b8] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 transition-colors min-w-[200px]"
                          data-testid="button-date-range"
                        >
                          <CalendarIcon className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                          <span className="truncate flex-1 text-left">
                            {dateFrom || dateTo
                              ? `${dateFrom || "—"} → ${dateTo || "—"}`
                              : lang === "lo"
                                ? "ຊ່ວງວັນທີ"
                                : "Date range"}
                          </span>
                          {(dateFrom || dateTo) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDateFrom("");
                                setDateTo("");
                                setCurrentPage(1);
                              }}
                              className="text-[#94a3b8] hover:text-[#ef4444] transition-colors"
                              data-testid="button-clear-dates"
                              aria-label="Clear dates"
                            >
                              <XIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="start"
                        className="w-[300px] p-3 rounded-xl"
                      >
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider">
                              {lang === "lo" ? "ຈາກ" : "From"}
                            </label>
                            <input
                              type="date"
                              value={dateFrom}
                              onChange={(e) => {
                                setDateFrom(e.target.value);
                                setCurrentPage(1);
                              }}
                              className="h-9 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] text-xs text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                              data-testid="input-date-from"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider">
                              {lang === "lo" ? "ຫາ" : "To"}
                            </label>
                            <input
                              type="date"
                              value={dateTo}
                              onChange={(e) => {
                                setDateTo(e.target.value);
                                setCurrentPage(1);
                              }}
                              className="h-9 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] text-xs text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                              data-testid="input-date-to"
                            />
                          </div>
                          {(dateFrom || dateTo) && (
                            <button
                              onClick={() => {
                                setDateFrom("");
                                setDateTo("");
                                setCurrentPage(1);
                              }}
                              className="text-xs text-[#4f46e5] hover:underline self-start"
                            >
                              {lang === "lo" ? "ລ້າງ" : "Clear"}
                            </button>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                    {uniqueCompanies.length > 0 && (
                      <Select
                        value={companyFilter || "all"}
                        onValueChange={(val) => {
                          setCompanyFilter(val === "all" ? "" : val);
                          setCurrentPage(1);
                        }}
                      >
                        <SelectTrigger className="h-9 min-w-[180px] max-w-[220px] text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#475569] dark:text-[#94a3b8]">
                          <div className="flex items-center gap-1.5 overflow-hidden">
                            <BuildingIcon className="w-3.5 h-3.5 shrink-0 text-[#94a3b8]" />
                            <span className="truncate">
                              {companyFilter ? companyFilter : (lang === "lo" ? "ທຸກບໍລິສັດ" : "All Companies")}
                            </span>
                          </div>
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="all" className="text-xs">
                            {lang === "lo" ? "ທຸກບໍລິສັດ" : "All Companies"}
                          </SelectItem>
                          {uniqueCompanies.map((company) => (
                            <SelectItem key={company} value={company} className="text-xs">
                              {company}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {uniqueMinerals.length > 0 && (
                      <Select
                        value={mineralFilter || "all"}
                        onValueChange={(val) => {
                          setMineralFilter(val === "all" ? "" : val);
                          setCurrentPage(1);
                        }}
                      >
                        <SelectTrigger className="h-9 min-w-[140px] max-w-[180px] text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#475569] dark:text-[#94a3b8]">
                          <div className="flex items-center gap-1.5 overflow-hidden">
                            <PackageIcon className="w-3.5 h-3.5 shrink-0 text-[#94a3b8]" />
                            <span className="truncate">
                              {mineralFilter ? mineralFilter : (lang === "lo" ? "ທຸກແຮ່ທາດ" : "All Minerals")}
                            </span>
                          </div>
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="all" className="text-xs">
                            {lang === "lo" ? "ທຸກແຮ່ທາດ" : "All Minerals"}
                          </SelectItem>
                          {uniqueMinerals.map((mineral) => (
                            <SelectItem key={mineral} value={mineral} className="text-xs">
                              {mineral}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  </div>
                </div>
                </div>
                )}

                {/* Active filters summary / clear all */}
                {(dateFrom || dateTo || companyFilter || mineralFilter || (tabFilter !== "all") || search) && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      {lang === "lo" ? `ກັ່ນຕອງ: ${formatNumber(filtered.length)} ລາຍການ` : `Filtered: ${formatNumber(filtered.length)} record${filtered.length !== 1 ? "s" : ""}`}
                    </span>
                    <button
                      onClick={() => {
                        setSearch("");
                        setTabFilter("all");
                        setDateFrom("");
                        setDateTo("");
                        setCompanyFilter("");
                        setMineralFilter("");
                        setCurrentPage(1);
                      }}
                      className="text-[11px] text-[#4f46e5] hover:underline"
                      data-testid="button-clear-all-filters"
                    >
                      {lang === "lo" ? "ລ້າງທັງໝົດ" : "Clear all"}
                    </button>
                  </div>
                )}
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table
                  className="w-full text-sm"
                  style={{ minWidth: "860px" }}
                  data-summary-ignore="true"
                >
                  <thead>
                    {/* Header chrome matches /sales-declaration:
                        text-xs font-normal (not uppercase / tracking-
                        wider) so Lao headers render at the same size
                        as on /sales-declaration. divide-x + whitespace-
                        nowrap unchanged. The Action <th> below stays
                        sticky right with an inset shadow border. */}
                    <tr className="bg-[#f8fafc] dark:bg-[#141625] border-y border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                      <th
                        className="text-left py-2.5 px-3 font-normal text-xs"
                        style={{ width: 40 }}
                      >
                        <BulkCheckbox
                          checked={allVisibleSelected}
                          indeterminate={someVisibleSelected}
                          onChange={(checked) => {
                            if (checked) bulkSel.selectMany(paginatedIds);
                            else bulkSel.deselectMany(paginatedIds);
                          }}
                          ariaLabel={
                            lang === "lo"
                              ? "ເລືອກທຸກລາຍການໃນໜ້ານີ້"
                              : "Select all visible permits"
                          }
                        />
                      </th>
                      <th
                        className="text-left px-4 py-3 font-semibold"
                        style={{ width: 40 }}
                      >
                        ລຳດັບ
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo" ? "ລະຫັດຄຳຮ້ອງ" : "Request ID"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo"
                          ? "ເລກໃບຢັ້ງຢືນການມອບພັນທະ (Reference)"
                          : "Cert Reference"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo"
                          ? "ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍແຮ່ທາດ (Reference)"
                          : "Cert Reference"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo" ? "ບໍລິສັດ" : "Company"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo" ? "ປະເພດແຮ່ທາດ" : "Mineral Type"}
                      </th>
                      <th className="text-right py-2.5 px-3 font-normal text-xs">
                        {lang === "lo"
                          ? "ປະລິມານ / Max Quota"
                          : "Volume / Max Quota"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo"
                          ? "ຂໍ້ມູນພາຫະນະຂົນສົ່ງ"
                          : "Transport Vehicle Info"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo" ? "ວັນເວລາທີ່ສ້າງ" : "Created At"}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {lang === "lo" ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="sticky right-0 z-[2] bg-[#f8fafc] dark:bg-[#141625] text-center py-2.5 px-3 font-normal text-xs whitespace-nowrap shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]">
                        {lang === "lo" ? "ຈັດການ" : "Action"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td
                          colSpan={12}
                          className="px-4 py-12 text-center text-[#94a3b8] text-sm"
                        >
                          {lang === "lo" ? "ບໍ່ພົບຂໍ້ມູນ" : "No records found"}
                        </td>
                      </tr>
                    ) : (
                      paginated.map((mr, index) => {
                        const scfg = MR_STATUS_CFG[mr.status];
                        const nextStatus = MR_NEXT_STATUS[mr.status];
                        const nextLabel = MR_NEXT_LABEL[mr.status];
                        const overQuota = mr.requestedTons > mr.maxQuotaTons;
                        const obligationReference = getObligationReference(mr);
                        const isRowSelected = bulkSel.isSelected(mr.id);
                        const vehicleSummary = getEPermitVehicleSummary(
                          mr,
                          manifestVehiclesByPermitId.get(mr.id) ?? [],
                        );
                        return (
                          <tr
                            key={mr.id}
                            className={`border-t border-[#f1f5f9] dark:border-[#1e2235] divide-x divide-[#f1f5f9] dark:divide-[#1e2235] whitespace-nowrap align-middle transition-colors cursor-pointer group ${
                              isRowSelected
                                ? "bg-[#eef2ff]/60 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] dark:bg-[#1e1b4b]/40"
                                : !permitReadStatus.isRead(mr.id)
                                  ? "bg-[#fffbeb] hover:bg-[#fef3c7] dark:bg-amber-950/40"
                                  : "bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40"
                            }`}
                            onClick={() => {
                              openMovementDetail(mr);
                            }}
                            data-testid={`row-mr-${mr.id}`}
                          >
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <BulkCheckbox
                                checked={isRowSelected}
                                onChange={() => bulkSel.toggle(mr.id)}
                                ariaLabel={`${lang === "lo" ? "ເລືອກ" : "Select"} ${mr.id}`}
                              />
                            </td>
                            <td className="py-3 px-3 text-xs text-[#64748b] dark:text-[#94a3b8]">
                              <div className="flex items-center gap-2">
                                {!permitReadStatus.isRead(mr.id) && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none">
                                    NEW
                                  </span>
                                )}
                                <span>
                                  {isShowAll
                                    ? index + 1
                                    : (currentPage - 1) * pageSize + index + 1}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-[#4f46e5] font-semibold text-xs whitespace-nowrap">
                              {mr.id}
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-mono text-xs text-[#0f766e] dark:text-[#5eead4] bg-[#ecfeff] dark:bg-[#0f172a] px-2 py-0.5 rounded-lg">
                                {obligationReference || "—"}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-mono text-xs text-[#64748b] dark:text-[#94a3b8] bg-[#f1f5f9] dark:bg-[#1e2030] px-2 py-0.5 rounded-lg">
                                {mr.signedDocument?.certRefNumber
                                  ? formatCertRef(mr.signedDocument.certRefNumber)
                                  : "—"}
                              </span>
                            </td>
                            {/* Company cell — avatar + name + TIN (matches
                                /sales-declaration + /mineral-ledger). TIN
                                + logo resolved by looking up the company
                                name against /api/companies. */}
                            <td className="py-3 px-3">
                              {(() => {
                                const meta = lookupCompany(mr.company);
                                return (
                                  <div className="flex items-center gap-2.5">
                                    <CompanyAvatar
                                      src={meta.logoUrl || undefined}
                                      name={mr.company}
                                      size={32}
                                    />
                                    <div className="min-w-0 flex flex-col">
                                      <span
                                        className="text-xs font-medium text-[#1e293b] dark:text-white truncate max-w-[220px]"
                                        title={mr.company}
                                      >
                                        {mr.company}
                                      </span>
                                      {meta.tin && (
                                        <span className="text-[10px] text-[#94a3b8] font-mono truncate max-w-[220px] mt-0.5">
                                          TIN: {meta.tin}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}
                            </td>
                            {/* Mineral type — violet chip like other
                                pages (matches /sales-declaration). */}
                            <td className="py-3 px-3">
                              {mr.mineral ? (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#eef2ff] dark:bg-[#1e1b4b]/40 text-[#4338ca] dark:text-[#a5b4fc] text-xs font-medium whitespace-nowrap">
                                  <MineralIconLabel
                                    mineral={mr.mineral}
                                    records={mineralIconRecords}
                                    badgeClassName="size-5 rounded-md"
                                  />
                                </span>
                              ) : (
                                <span className="text-[#cbd5e1] text-xs">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="flex flex-col items-end gap-0.5">
                                <span
                                  className={`text-sm font-bold ${overQuota ? "text-red-500" : "text-[#1e293b] dark:text-white"}`}
                                >
                                  {formatNumber(mr.requestedTons)}{" "}
                                  <span className="text-[10px] font-normal text-[#94a3b8]">
                                    ໂຕນ
                                  </span>
                                </span>
                                <span className="text-[10px] text-[#94a3b8]">
                                  / {formatNumber(mr.maxQuotaTons)} ໂຕນ
                                </span>
                                {overQuota && (
                                  <span className="text-[10px] text-red-500 font-medium">
                                    ⚠ ເກີນ Quota
                                  </span>
                                )}
                              </div>
                            </td>
                            <td
                              className="py-3 px-3 cursor-pointer"
                              data-testid={`e-permit-vehicle-detail-${mr.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openTransportDetailModal(mr);
                              }}
                            >
                              <div className="flex min-w-[190px] items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
                                    <TruckIcon className="size-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <span className="block text-sm font-bold text-[#1e293b] dark:text-white">
                                      {formatNumber(vehicleSummary.count)}{" "}
                                      {lang === "lo" ? "ຄັນ" : "vehicles"}
                                    </span>
                                    <span className="block max-w-[120px] truncate text-[10px] text-[#94a3b8]">
                                      {vehicleSummary.hasManifestVehicles
                                        ? lang === "lo"
                                          ? "ຈາກໃບຂົນສົ່ງ"
                                          : "From manifest"
                                        : lang === "lo"
                                          ? "ລໍຖ້າໃບຂົນສົ່ງ"
                                          : "No manifest yet"}
                                    </span>
                                  </div>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 shrink-0 gap-1.5 rounded-md px-2 text-[11px] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4338ca] dark:text-[#a5b4fc] dark:hover:bg-[#1e1b4b]"
                                  data-testid={`button-e-permit-vehicle-detail-${mr.id}`}
                                  aria-label={
                                    lang === "lo"
                                      ? "ເບິ່ງລາຍລະອຽດພາຫະນະຂົນສົ່ງ"
                                      : "View transport vehicle details"
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openTransportDetailModal(mr);
                                  }}
                                >
                                  <EyeIcon className="size-3.5" />
                                  <span>
                                    {lang === "lo" ? "ລາຍລະອຽດ" : "Details"}
                                  </span>
                                </Button>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                              {(() => {
                                const raw = mr.createdAt || mr.createdDate;
                                if (!raw) return "—";
                                const d = new Date(raw);
                                if (isNaN(d.getTime())) return raw;
                                return d.toLocaleString("en-GB", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                });
                              })()}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${scfg.cls}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${scfg.dot}`}
                                />
                                {lang === "lo" ? scfg.lo : scfg.en}
                              </span>
                            </td>
                            <td
                              className="sticky right-0 z-[1] bg-inherit py-3 px-3 shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-center">
                                <RowActionsMenu
                                  isAdmin={isAdmin}
                                  onView={() =>
                                    openMovementDetail(mr)
                                  }
                                  onDelete={() => setSingleDeleteTarget(mr.id)}
                                  // Surface the manifest creation entry point
                                  // only when the certificate is already
                                  // issued. The manifest detail now owns the
                                  // downstream tax approval/payment workflow.
                                  extraItems={
                                    mr.status === "issued"
                                      ? [
                                          {
                                            label:
                                              lang === "lo"
                                                ? "ອອກໃບຂົນສົ່ງ"
                                                : "Create Manifest",
                                            icon: (
                                              <TruckIcon className="w-3.5 h-3.5" />
                                            ),
                                            tone: "success",
                                            testId: `btn-create-manifest-${mr.id}`,
                                            onClick: () => {
                                              navigate(
                                                `/transport-manifest/create?createFromPermit=${encodeURIComponent(mr.id)}`,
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
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination footer — MTS standard
                  (matches /master-data?tab=activities + /company-management):
                  page-size dropdown anchored upward + "ສະແດງ X-Y ຈາກ Z"
                  range text + numbered page buttons with prev/next. */}
              <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div ref={pageSizeRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowPageSizeMenu((v) => !v)}
                      className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                      aria-haspopup="listbox"
                      aria-expanded={showPageSizeMenu}
                    >
                      <span>
                        {pageSize === 0
                          ? lang === "lo"
                            ? "ທັງໝົດ"
                            : "All"
                          : `${pageSize} ${lang === "lo" ? "ລາຍການ" : "items"}`}
                      </span>
                      <ChevronDownIcon
                        className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
                      />
                    </button>
                    <AnchoredDropdown
                      open={showPageSizeMenu}
                      anchorRef={pageSizeRef}
                      onClose={() => setShowPageSizeMenu(false)}
                      placement="up"
                      width={148}
                    >
                      <div
                        className="w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                        role="listbox"
                      >
                        {[10, 30, 50, 0].map((size) => {
                          const label =
                            size === 0
                              ? lang === "lo"
                                ? "ທັງໝົດ"
                                : "All"
                              : `${size} ${lang === "lo" ? "ລາຍການ" : "items"}`;
                          const active = pageSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => {
                                setPageSize(size);
                                setCurrentPage(1);
                                setShowPageSizeMenu(false);
                              }}
                              className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#202020] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#252a3e]"}`}
                            >
                              <span>{label}</span>
                              {active && (
                                <CheckIcon className="size-3.5 text-[#4f46e5]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </AnchoredDropdown>
                  </div>
                  <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {lang === "lo" ? "ສະແດງ" : "Showing"}{" "}
                    {filtered.length === 0
                      ? 0
                      : isShowAll
                        ? 1
                        : (currentPage - 1) * pageSize + 1}
                    {" - "}
                    {isShowAll
                      ? filtered.length
                      : Math.min(currentPage * pageSize, filtered.length)}
                    {" "}
                    {lang === "lo" ? "ຈາກ" : "of"} {filtered.length}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    data-testid="button-prev-page"
                  >
                    <ChevronLeftIcon className="size-4" />
                  </Button>
                  {pageNumbers.map((page, i) =>
                    typeof page === "string" ? (
                      <span
                        key={`dots-${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        ...
                      </span>
                    ) : (
                      <Button
                        key={page}
                        variant={page === currentPage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${page === currentPage ? "bg-[#4f46e5] hover:bg-[#4338ca] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                        onClick={() => handlePageChange(page)}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || totalPages === 0}
                    data-testid="button-next-page"
                  >
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {isEmbedded && !detailPermit && !createMROpen && (
        <div
          className="rounded-xl border border-[#deddff] bg-white dark:bg-[#1a1d2e] px-5 py-8 text-center text-sm text-[#64748b] dark:text-[#94a3b8]"
          data-testid="e-permit-embedded-empty"
        >
          {permitsLoaded
            ? lang === "lo"
              ? "ບໍ່ພົບຂໍ້ມູນ E-Permit ທີ່ຜູກກັບລາຍການນີ້"
              : "No E-Permit is linked to this record."
            : lang === "lo"
              ? "ກຳລັງໂຫຼດຂໍ້ມູນ E-Permit..."
              : "Loading E-Permit..."}
        </div>
      )}

      {isCertificateOnlyEmbedded &&
        detailPermit &&
        !createMROpen &&
        renderCertificateOnlyPanel()}

      {/* ── Inline Detail View ── */}
      {detailPermit && !createMROpen && !isCertificateOnlyEmbedded && (
        <div className="flex-1 min-h-screen flex flex-col">
          {/* ── Detail Toolbar ──
              Background matches the page body (#f8faff) at 90% opacity
              instead of the previous opaque white, so the toolbar
              blends into the body rather than reading as a separate
              card. Bottom border removed for the same reason. */}
          <div className={`${isEmbedded ? "relative z-auto" : "sticky top-[64px] z-10"} bg-[#f8faff]/90 dark:bg-[#0f111a]/90 backdrop-blur-sm px-3 sm:px-6 ${isEmbedded ? "pt-0" : "pt-[18px]"} pb-3 flex flex-col gap-2`}>
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
              <span
                className="cursor-pointer hover:text-[#4f46e5] transition-colors"
                onClick={() => navigate(isEmbedded ? embeddedBackHref : "/e-permit")}
              >
                {lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}
              </span>
              <span>/</span>
              <span
                className="cursor-pointer hover:text-[#4f46e5] transition-colors"
                onClick={() => navigate(isEmbedded ? embeddedBackHref : "/e-permit")}
              >
                {lang === "lo" ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement"}
              </span>
              <span>/</span>
              <span className="text-[#4f46e5] font-medium">{detailPermit.id}</span>
            </div>
            {/* Toolbar Row */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Back button — far left */}
              <button
                onClick={() => navigate(isEmbedded ? embeddedBackHref : "/e-permit")}
                className="flex items-center gap-1.5 text-sm text-[#64748b] hover:text-[#1e293b] dark:text-[#94a3b8] dark:hover:text-white transition-colors"
              >
                <ArrowLeftIcon className="size-4" />
                {isEmbedded ? movementBackLabel : lang === "lo" ? "ກັບຄືນ" : "Back"}
              </button>
              <div className="h-5 w-px bg-[#e2e8f0] dark:bg-[#2d3348]" />
              <h1 className="text-xl font-bold text-[#1e293b] dark:text-white">
                {lang === "lo" ? "ລາຍລະອຽດການເຄື່ອນຍ້າຍ" : "Movement Detail"}
              </h1>
              <span className="font-mono text-sm text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] px-2.5 py-0.5 rounded-lg">
                {detailPermit.id}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold ${MR_STATUS_CFG[detailPermit.status as MovementRequestStatus]?.cls ?? "bg-slate-100 text-slate-600"}`}
                data-testid="badge-detail-status"
              >
                <span className={`w-2 h-2 rounded-full ${MR_STATUS_CFG[detailPermit.status as MovementRequestStatus]?.dot ?? "bg-slate-400"}`} />
                {lang === "lo"
                  ? MR_STATUS_CFG[detailPermit.status as MovementRequestStatus]?.lo
                  : MR_STATUS_CFG[detailPermit.status as MovementRequestStatus]?.en}
              </span>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Issue Certificate button — far right, only for approved status */}
              {!localCertified && canApproveAndIssueDetail && (
                <button
                  data-testid="button-issue-certificate"
                  disabled={
                    detailPermit.source === "permit" &&
                    !permitSignatureEnrolled
                  }
                  title={
                    detailPermit.source === "permit" &&
                    !permitSignatureEnrolled
                      ? "ຕ້ອງລົງທະບຽນລາຍເຊັນກ່ອນອອກໃບຢັ້ງຢືນ"
                      : undefined
                  }
                  onClick={async () => {
                    // E-Permit issuance goes through the OTP-verified
                    // e-signature dialog; the server issues + signs the cert.
                    if (detailPermit.source === "permit") {
                      openPermitOtp({
                        docType: "permit",
                        entityId: detailPermit.id,
                        stepIndex: 0,
                      });
                      return;
                    }
                    const issuedDate = new Date().toISOString().slice(0, 10);
                    const issuedTs = new Date().toLocaleTimeString("lo-LA", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
                    const prevMovementRequests = movementRequests;
                    const prevPermitsData = permitsData;
                    const prevDetailPermit = detailPermit;
                    setLocalCertified(true);
                    setCertifiedAt(`${issuedDate} ${issuedTs}`);
                    // Permit-source issuance is handled above via the OTP
                    // dialog (early return). This path only runs for legacy
                    // movement-request records.
                    try {
                      setMovementRequests((prev) =>
                        prev.map((r) =>
                          r.id === detailPermit.id
                            ? { ...r, status: "issued" as const, issuedDate }
                            : r,
                        ),
                      );
                      setDetailPermit((prev: MovementRequest | null) =>
                        prev
                          ? { ...prev, status: "issued" as const, issuedDate }
                          : null,
                      );
                      const res = await fetch(`/api/movement-requests/${detailPermit.id}`, { credentials: "include",
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ status: "issued", issuedDate }),
                      });
                      if (!res.ok) {
                        throw new Error(`Server responded with ${res.status}`);
                      }
                    } catch (err) {
                      setLocalCertified(false);
                      setCertifiedAt(null);
                      setPermitsData(prevPermitsData);
                      setMovementRequests(prevMovementRequests);
                      setDetailPermit(prevDetailPermit);
                      if (err instanceof MissingPermitSignedDocumentError) {
                        toast({
                          title: "ຕ້ອງອັບໂຫຼດເອກະສານທີ່ເຊັນກ່ອນ",
                          description: err.message,
                          variant: "destructive",
                        });
                        return;
                      }
                      toast({
                        title: lang === "lo" ? "ເກີດຂໍ້ຜິດພາດ" : "Failed to issue certificate",
                        description: lang === "lo"
                          ? err instanceof Error
                            ? err.message
                            : "ບໍ່ສາມາດອອກໃບຢັ້ງຢືນໄດ້ ກະລຸນາລອງໃໝ່"
                          : err instanceof Error
                            ? err.message
                            : "Could not save the certificate to the server. Please try again.",
                        variant: "destructive",
                      });
                    }
                  }}
                  className="flex items-center gap-2 h-9 px-4 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: "linear-gradient(135deg,#059669,#047857)", boxShadow: "0 4px 14px 0 rgba(5,150,105,0.3)" }}
                >
                  <BadgeCheckIcon className="w-4 h-4" />
                  {lang === "lo" ? "ອະນຸມັດ ແລະ ອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ" : "Approve and Issue Movement Certificate"}
                </button>
              )}
              {(localCertified || detailPermit.status === "issued") && (
                <>
                  <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 px-3 py-1.5 rounded-xl">
                    <CheckCircleIcon className="w-4 h-4" />
                    {lang === "lo" ? "ອອກໃບຢັ້ງຢືນແລ້ວ" : "Certificate Issued"}
                  </span>
                  {/* Next step in the workflow — once the movement
                     certificate is issued, the operator can spin up a
                     Transport Manifest. The button only appears in this
                     state because creating a manifest before a permit
                     is issued is nonsensical. */}
                  <button
                    type="button"
                    onClick={() => {
                      navigate(
                        `/transport-manifest/create?createFromPermit=${encodeURIComponent(detailPermit.id)}`,
                      );
                    }}
                    className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                    data-testid="button-create-manifest-from-detail"
                  >
                    <TruckIcon className="w-4 h-4" />
                    <span>
                      {lang === "lo" ? "ອອກໃບຂົນສົ່ງ" : "Create Manifest"}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* ── Detail Content: Center Column + Right Progress Panel ── */}
          <div className="flex gap-5 px-3 sm:px-6 pb-8 mt-5 items-start">

            {/* ── Center Column ── */}
            <div className="flex-1 min-w-0 flex flex-col gap-4">

              {/* ── Wet-signed Movement Certificate upload ──
                  Hoisted to the top of the column (mirrors the
                  resource-calc orange action panel) so the approver can
                  upload the wet-signed scan without scrolling past the
                  certificate preview and detail cards. */}
              {detailPermit.source === "permit" &&
                ["pending_payment_verify", "approved"].includes(
                  detailPermit.status,
                ) && (
                  <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#deddff] dark:border-[#2d3348] p-5">
                    {permitSignatureEnrolled ? (
                      <p className="text-[13px] text-[#4338ca] dark:text-[#a5b4fc]">
                        ລະບົບຈະໃສ່ລາຍເຊັນ ແລະ ຕາປະທັບຂອງທ່ານລົງໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ
                        ໃຫ້ອັດຕະໂນມັດ ຫຼັງກົດ “ອອກໃບຢັ້ງຢືນ” ແລະ ຢືນຢັນ OTP.
                      </p>
                    ) : (
                      <p className="text-[13px] text-[#9a3412] dark:text-[#fdba74]">
                        ທ່ານຍັງບໍ່ໄດ້ລົງທະບຽນລາຍເຊັນ.{" "}
                        <button
                          type="button"
                          className="underline font-bold"
                          onClick={() => navigate("/my-signature")}
                        >
                          ລົງທະບຽນລາຍເຊັນ
                        </button>{" "}
                        ກ່ອນອອກໃບຢັ້ງຢືນ.
                      </p>
                    )}
                  </div>
                )}

              {/* ── Document Viewer ──
                  Chrome mirrors /resource-calculation/:id/document
                  viewer: title-bar with icon-tinted-box + maximize,
                  then a viewer toolbar (status banner left + zoom /
                  print / download right), then the scaled certificate
                  preview on a soft gray "page" background. */}
              <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#deddff] dark:border-[#2d3348] overflow-hidden shadow-sm">
                {/* Card header */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                      <FileCheckIcon className="size-4 text-[#4f46e5]" />
                    </span>
                    <h3 className="font-bold text-[#202020] dark:text-white text-base truncate">
                      {lang === "lo" ? "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ" : "Movement Certificate"}
                    </h3>
                    {(localCertified || detailPermit.status === "issued") && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 px-2 py-0.5 rounded-full whitespace-nowrap">
                        {lang === "lo" ? "ສຳເລັດ" : "Issued"}
                      </span>
                    )}
                  </div>
                  {/* Maximize — opens the full document page in a
                      new tab. Route already exists at /e-permit/:id/document. */}
                  <a
                    href={`/e-permit/${encodeURIComponent(detailPermit.id)}/document`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={lang === "lo" ? "ເປີດໜ້າເຕັມ" : "Open full page"}
                  >
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5] shrink-0"
                    >
                      <Maximize2Icon className="size-4" />
                    </Button>
                  </a>
                </div>

                {/* Viewer toolbar — status banner left, zoom/print/download right */}
                <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-[#f8faff] dark:bg-[#141625] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="flex items-center gap-2">
                    {(localCertified || detailPermit.status === "issued") ? (
                      <div className="flex items-center gap-1.5 bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg px-3 py-1.5">
                        <CheckCircle2Icon className="size-3.5 text-[#16a34a]" />
                        <span className="text-xs text-[#15803d]">
                          {lang === "lo"
                            ? "ໃບຢັ້ງຢືນອອກສຳເລັດ — ເອກະສານພ້ອມໃຊ້ງານ"
                            : "Certificate issued — document ready"}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-[#fff7ed] border border-[#fed7aa] rounded-lg px-3 py-1.5">
                        <ClockIcon className="size-3.5 text-[#ea580c]" />
                        <span className="text-xs text-[#c2410c]">
                          {lang === "lo"
                            ? "ລໍຖ້າອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ"
                            : "Pending certificate issuance"}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Zoom controls */}
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="size-7 p-0 rounded-md border-[#e2e8f0] dark:border-[#2d3348]"
                        onClick={() => setDocZoom((z) => Math.max(60, z - 10))}
                        disabled={docZoom <= 60}
                        aria-label={lang === "lo" ? "ຫຍໍ້" : "Zoom out"}
                        data-testid="btn-doc-zoom-out"
                      >
                        <ZoomOutIcon className="size-3.5" />
                      </Button>
                      <span className="text-[11px] text-[#64748b] w-9 text-center tabular-nums">
                        {docZoom}%
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="size-7 p-0 rounded-md border-[#e2e8f0] dark:border-[#2d3348]"
                        onClick={() => setDocZoom((z) => Math.min(150, z + 10))}
                        disabled={docZoom >= 150}
                        aria-label={lang === "lo" ? "ຂະຫຍາຍ" : "Zoom in"}
                        data-testid="btn-doc-zoom-in"
                      >
                        <ZoomInIcon className="size-3.5" />
                      </Button>
                    </div>
                    {/* Print — opens the full document page in a popup
                        and triggers the browser print dialog. */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1.5 px-2.5 text-xs border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      onClick={() => {
                        const url = `/e-permit/${encodeURIComponent(detailPermit.id)}/document`;
                        const w = window.open(url, "_blank", "noopener");
                        if (w) {
                          w.addEventListener("load", () => {
                            try {
                              w.print();
                            } catch {
                              /* swallow — popup blockers / cross-origin */
                            }
                          });
                        }
                      }}
                      data-testid="btn-doc-print"
                    >
                      <PrinterIcon className="size-3.5" />
                      {lang === "lo" ? "ພິມ" : "Print"}
                    </Button>
                    {/* Download PDF — opens the full document page,
                        which carries its own download/print toolbar. */}
                    <a
                      href={`/e-permit/${encodeURIComponent(detailPermit.id)}/document?download=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button
                        size="sm"
                        className="h-7 gap-1.5 px-2.5 text-xs bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                        data-testid="btn-doc-download"
                      >
                        <DownloadIcon className="size-3.5" />
                        {lang === "lo" ? "ດາວໂຫລດ PDF" : "Download PDF"}
                      </Button>
                    </a>
                  </div>
                </div>

                {/* Scaled certificate preview — gray "page" bg
                    matches the resource-calc viewer body. */}
                <div className="py-6 px-4 flex justify-center overflow-auto bg-[#f1f5f9] dark:bg-[#0d0f1a]">
                  {(() => {
                    // Compose preview scale = base fit-to-card scale * user zoom.
                    // Base 0.52 fits A4 (794×1123) into the card width;
                    // user zoom (60-150) lets them inspect details.
                    const baseScale = 0.52;
                    const certScale = baseScale * (docZoom / 100);
                    const certW = Math.round(794 * certScale);
                    const certH = Math.round(1123 * certScale);
                    return (
                      <div style={{ width: certW, height: certH, overflow: "hidden", flexShrink: 0 }}>
                        <div style={{ transform: `scale(${certScale})`, transformOrigin: "top left", width: "794px" }}>
                          <MovementCertificate
                            permit={{
                              calcRefId: detailPermit.calcRefId,
                              id: detailPermit.id,
                              company: detailPermit.company,
                              mineral: detailPermit.mineral,
                              qty: `${formatNumber(detailPermit.requestedTons)} ໂຕນ`,
                              plate: detailPermit.plate ?? "—",
                              origin: detailPermit.origin ?? "—",
                              destination: detailPermit.destination ?? "—",
                              driver: detailPermit.driver ?? "—",
                              requestDate: detailPermit.createdDate,
                              concession: detailPermit.concession,
                              permitDate: detailPermit.issuedDate,
                              approvedBy: detailPermit.approvedBy ?? "—",
                              eSignature: detailPermit.eSignature,
                              movementCertNumber:
                                detailPermit.movementCertNumber,
                            }}
                            docNumber={
                              detailPermit.signedDocument?.certRefNumber
                            }
                            docDate={detailPermit.signedDocument?.certRefDate}
                            zoom={100}
                            qrData={detailPermit.id}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Four detail cards — 2×2 responsive grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {/* Card 1: Company Info */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#deddff] dark:border-[#2d3348] p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                      <BuildingIcon className="w-4 h-4 text-[#4f46e5]" />
                    </div>
                    <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                      {lang === "lo" ? "ຂໍ້ມູນບໍລິສັດ" : "Company Info"}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {([
                      { label: lang === "lo" ? "ບໍລິສັດ" : "Company", value: detailPermit.company, mono: false },
                      { label: lang === "lo" ? "ສຳປະທານ" : "Concession", value: detailPermit.concession, mono: false },
                      { label: lang === "lo" ? "ໃບຢັ້ງຢືນຊຳລະ" : "Payment Cert.", value: detailPermit.certNumber, mono: true },
                      { label: lang === "lo" ? "ວັນທີຍື່ນ" : "Request Date", value: detailPermit.createdDate, mono: false },
                    ] as { label: string; value: string | undefined; mono: boolean }[]).map((item, i) => (
                      <div key={i} className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl px-3 py-2.5">
                        <p className="text-[10px] text-[#94a3b8] mb-0.5">{item.label}</p>
                        <p className={`text-[13px] font-medium text-[#1e293b] dark:text-white ${item.mono ? "font-mono" : ""}`}>
                          {item.value || "—"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mineral Info */}
                {/* Card 2: Mineral & Product Info */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#deddff] dark:border-[#2d3348] p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-xl bg-[#f0fdf4] flex items-center justify-center">
                      <PackageIcon className="w-4 h-4 text-[#16a34a]" />
                    </div>
                    <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                      {lang === "lo" ? "ຂໍ້ມູນສິນຄ້າ ແລະ ແຮ່ທາດ" : "Mineral & Product Info"}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {([
                      {
                        label: lang === "lo" ? "ປະເພດແຮ່ທາດ" : "Mineral Type",
                        value: (
                          <MineralIconLabel
                            mineral={detailPermit.mineral}
                            records={mineralIconRecords}
                            badgeClassName="size-5 rounded-md"
                          />
                        ),
                      },
                      { label: lang === "lo" ? "ປະລິມານ" : "Quantity", value: `${formatNumber(detailPermit.requestedTons)} ໂຕນ` },
                      { label: lang === "lo" ? "ຕົ້ນທາງ" : "Origin", value: detailPermit.origin },
                      { label: lang === "lo" ? "ປາຍທາງ" : "Destination", value: detailPermit.destination },
                    ] as { label: string; value: string | JSX.Element }[]).map((item, i) => (
                      <div key={i} className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl px-3 py-2.5">
                        <p className="text-[10px] text-[#94a3b8] mb-0.5">{item.label}</p>
                        <p className="text-[13px] font-medium text-[#1e293b] dark:text-white">{item.value || "—"}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#deddff] dark:border-[#2d3348] p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                      <FileTextIcon className="w-4 h-4 text-[#4f46e5]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {lang === "lo" ? "ເອກະສານສະໜັບສະໜູນ" : "Supporting Documents"}
                      </h3>
                      <p className="text-[11px] text-[#94a3b8]">
                        {lang === "lo" ? "TaxRIS ແລະ ເອກະສານທີ່ກ່ຽວຂ້ອງ" : "TaxRIS & related docs"}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {(() => {
                      const calcRef = detailPermit.calcRefId?.replace("#", "");
                      const salesNoticeUploads =
                        detailPermit.documents?.salesNoticeUploads ||
                        detailPermit.documents?.uploadedFiles ||
                        [];
                      const docs = [
                        {
                          title:
                            lang === "lo"
                              ? "ເອກະສານແຈ້ງການຈຳໜ່າຍ"
                              : "Sales Notice Upload",
                          icon: ClipboardListIcon,
                          color: "text-blue-500",
                          bg: "bg-blue-50 dark:bg-blue-900/20",
                          href: salesNoticeUploads.length === 1 ? salesNoticeUploads[0] : null,
                          files: salesNoticeUploads,
                          ref: `${detailPermit.id}-01`,
                        },
                        {
                          title:
                            lang === "lo"
                              ? "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ"
                              : "Calculation Letter",
                          icon: CalculatorIcon,
                          color: "text-amber-500",
                          bg: "bg-amber-50 dark:bg-amber-900/20",
                          href:
                            detailPermit.documents?.calculationLetterHref ||
                            (calcRef
                              ? `/resource-calculation/${calcRef}/document?embed=1&tab=letter`
                              : null),
                          files: [],
                          ref: `${detailPermit.id}-02`,
                        },
                        {
                          title:
                            lang === "lo"
                              ? "ຫຼັກຖານຊຳລະ TaxRIS"
                              : "TaxRIS Payment Proof",
                          icon: BanknoteIcon,
                          color: "text-emerald-500",
                          bg: "bg-emerald-50 dark:bg-emerald-900/20",
                          href:
                            detailPermit.documents?.taxrisNoticeHref ||
                            (calcRef
                              ? `/resource-calculation/${calcRef}/document?embed=1&tab=invoice`
                              : null),
                          files: [],
                          ref: `${detailPermit.id}-03`,
                        },
                        {
                          title:
                            lang === "lo"
                              ? "ໃບຢັ້ງຢືນການມອບພັນທະ"
                              : "Obligation Certificate",
                          icon: FileTextIcon,
                          color: "text-[#4f46e5]",
                          bg: "bg-[#eef2ff] dark:bg-[#312e5f]",
                          href:
                            detailPermit.documents?.obligationCertificateHref ||
                            (calcRef
                              ? `/resource-calculation/${calcRef}/document?embed=1&tab=obligation`
                              : null),
                          files: [],
                          ref: `${detailPermit.id}-04`,
                        },
                      ];

                      // Helper — appends download=1 to internal doc
                      //   routes so the target page can trigger PDF
                      //   download. For raw file URLs (uploaded PDFs /
                      //   images), the <a download> attribute alone
                      //   does the work.
                      const toDownloadUrl = (href: string) => {
                        if (href.startsWith("/") && !href.includes("download=")) {
                          return href + (href.includes("?") ? "&" : "?") + "download=1";
                        }
                        return href;
                      };
                      return docs.map((doc, i) => {
                        const hasContent =
                          !!doc.href || doc.files.length > 0;
                        const isMulti = doc.files.length > 1;
                        return (
                          <div
                            key={i}
                            className={`flex items-center gap-3 p-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] transition-colors ${hasContent
                                ? "hover:border-[#4f46e5]/30 hover:bg-[#f8faff] dark:hover:bg-[#1e1b4b]/20"
                                : "opacity-60"
                              }`}
                          >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${doc.bg}`}>
                              <doc.icon className={`w-4 h-4 ${doc.color}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] font-semibold text-[#1e293b] dark:text-white truncate">{doc.title}</p>
                              <p className="text-[10px] text-[#94a3b8] mt-0.5 font-mono">{doc.ref}</p>
                            </div>
                            {/* Action buttons — View opens the doc
                                in a new tab, Download triggers a
                                file save. Multi-file uploads open
                                the picker dialog for both actions. */}
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                variant="outline"
                                size="icon"
                                disabled={!hasContent}
                                className="size-7 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5] disabled:opacity-40"
                                title={lang === "lo" ? "ເບິ່ງ" : "View"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isMulti) {
                                    setSupportingDocList({
                                      title: doc.title,
                                      files: doc.files,
                                    });
                                    return;
                                  }
                                  const href = doc.href || doc.files[0];
                                  if (href) window.open(href, "_blank", "noopener");
                                }}
                                data-testid={`btn-doc-view-${i}`}
                              >
                                <EyeIcon className="w-3.5 h-3.5" />
                              </Button>
                              {isMulti ? (
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="size-7 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5]"
                                  title={lang === "lo" ? "ດາວໂຫລດ" : "Download"}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSupportingDocList({
                                      title: doc.title,
                                      files: doc.files,
                                    });
                                  }}
                                  data-testid={`btn-doc-download-${i}`}
                                >
                                  <DownloadIcon className="w-3.5 h-3.5" />
                                </Button>
                              ) : (
                                <a
                                  href={
                                    hasContent
                                      ? toDownloadUrl(
                                          (doc.href || doc.files[0]) as string,
                                        )
                                      : "#"
                                  }
                                  download
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    if (!hasContent) e.preventDefault();
                                  }}
                                  data-testid={`btn-doc-download-${i}`}
                                >
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    disabled={!hasContent}
                                    className="size-7 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5] disabled:opacity-40"
                                    title={lang === "lo" ? "ດາວໂຫລດ" : "Download"}
                                  >
                                    <DownloadIcon className="w-3.5 h-3.5" />
                                  </Button>
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            </div>

            {/* ── Right Panel: conditional by status ── */}
            <div className="w-[280px] flex-shrink-0 sticky top-[148px] space-y-4">

              {/* ── CERTIFICATE WORKFLOW PANEL — only for approved / issued ── */}
              {(detailPermit.status === "approved" || detailPermit.status === "issued") && (
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#deddff] dark:border-[#2d3348] p-5">
                  <div className="flex items-center gap-2 mb-5">
                    <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                      <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {lang === "lo" ? "ຂັ້ນຕອນດຳເນີນການ" : "Progress Steps"}
                      </h3>
                      <p className="text-[11px] text-[#94a3b8]">
                        {lang === "lo" ? "ສະຖານະການອອກໃບຢັ້ງຢືນ" : "Certificate Workflow"}
                      </p>
                    </div>
                  </div>
                  {(() => {
                    const effectiveCertified = localCertified || detailPermit.status === "issued";
                    const step2Active = !effectiveCertified && detailPermit.status === "approved";
                    const progressSteps = [
                      {
                        lo: "ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
                        en: "Resource Fee Calculated",
                        loSub: "ຄ່າທຳນຽມຊັບພະຍາກອນໄດ້ຮັບການຢັ້ງຢືນ",
                        enSub: "Resource fee verified & confirmed",
                        icon: CalculatorIcon,
                        done: true,
                        active: false,
                        amber: false,
                        ts: detailPermit.createdDate,
                      },
                      {
                        lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ",
                        en: "Awaiting Certificate",
                        loSub: "ກຳລັງລໍຖ້າເຈົ້າໜ້າທີ່ອອກໃບ",
                        enSub: "Waiting for officer to issue certificate",
                        icon: TimerIcon,
                        done: effectiveCertified,
                        active: step2Active,
                        amber: step2Active,
                        ts: effectiveCertified ? certifiedAt ?? detailPermit.issuedDate ?? null : null,
                      },
                      {
                        lo: "ອອກໃບຢັ້ງຢືນສຳເລັດ",
                        en: "Certificate Issued",
                        loSub: "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍໄດ້ຖືກອອກສຳເລັດ",
                        enSub: "Movement certificate successfully issued",
                        icon: BadgeCheckIcon,
                        done: effectiveCertified,
                        active: false,
                        amber: false,
                        ts: effectiveCertified ? certifiedAt ?? detailPermit.issuedDate ?? null : null,
                      },
                    ];
                    return (
                      <div className="space-y-0">
                        {progressSteps.map((step, idx) => {
                          const isLast = idx === progressSteps.length - 1;
                          const StepIcon = step.icon;
                          return (
                            <div key={idx} className="flex gap-3">
                              <div className="flex flex-col items-center">
                                <div
                                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-500 ${step.done
                                    ? "border-emerald-500 bg-emerald-100 dark:bg-emerald-900/20"
                                    : step.amber
                                      ? "border-amber-400 bg-amber-50 dark:bg-amber-900/20"
                                      : "border-[#cbd5e1] dark:border-[#475569] bg-white dark:bg-[#1a1d2e]"
                                    }`}
                                >
                                  {step.done ? (
                                    <CheckCircle2Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                  ) : step.amber ? (
                                    <div className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                                  ) : (
                                    <StepIcon className="w-4 h-4 text-[#cbd5e1] dark:text-[#475569]" />
                                  )}
                                </div>
                                {!isLast && (
                                  <div
                                    className={`w-0.5 h-8 mt-1 transition-colors duration-500 ${step.done
                                      ? "bg-emerald-300 dark:bg-emerald-700"
                                      : "bg-[#e2e8f0] dark:bg-[#2d3348]"
                                      }`}
                                  />
                                )}
                              </div>
                              <div className="flex-1 pb-4 min-w-0">
                                <div className="flex items-start justify-between gap-1">
                                  <p
                                    className={`text-[13px] font-semibold leading-tight transition-colors duration-500 ${step.done
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : step.amber
                                        ? "text-amber-600 dark:text-amber-400"
                                        : "text-[#94a3b8]"
                                      }`}
                                  >
                                    {lang === "lo" ? step.lo : step.en}
                                  </p>
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0 transition-all duration-500 ${step.done
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400"
                                      : step.amber
                                        ? "bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400"
                                        : "bg-[#f1f5f9] dark:bg-[#141625] text-[#94a3b8]"
                                      }`}
                                  >
                                    {step.done
                                      ? lang === "lo" ? "ສຳເລັດ" : "Done"
                                      : step.amber
                                        ? lang === "lo" ? "ດຳເນີນ" : "Active"
                                        : lang === "lo" ? "ລໍຖ້າ" : "Pending"}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#94a3b8] mt-0.5 leading-tight">
                                  {lang === "lo" ? step.loSub : step.enSub}
                                </p>
                                {step.ts && (
                                  <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] mt-1 font-mono">
                                    {step.ts}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* ── STATUS INFO PANEL — for draft / pending_payment_verify ── */}
              {(detailPermit.status === "draft" || detailPermit.status === "pending_payment_verify") && (
                <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#deddff] dark:border-[#2d3348] p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${detailPermit.status === "pending_payment_verify" ? "bg-[#fefce8]" : "bg-[#f8fafc] dark:bg-[#0f111a]"
                      }`}>
                      {detailPermit.status === "pending_payment_verify" ? (
                        <BanknoteIcon className="w-4 h-4 text-[#ca8a04]" />
                      ) : (
                        <FileTextIcon className="w-4 h-4 text-[#64748b]" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {lang === "lo"
                          ? MR_STATUS_CFG[detailPermit.status]?.lo
                          : MR_STATUS_CFG[detailPermit.status]?.en}
                      </h3>
                      <p className="text-[11px] text-[#94a3b8]">
                        {detailPermit.status === "pending_payment_verify"
                          ? lang === "lo"
                            ? "ຄຳຮ້ອງກຳລັງລໍຖ້າການອະນຸມັດການເຄື່ອນຍ້າຍ"
                            : "Request is awaiting movement approval"
                          : lang === "lo" ? "ແບບຮ່າງ — ລໍຖ້າຍື່ນ" : "Draft — awaiting submission"}
                      </p>
                    </div>
                  </div>
                  <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3">
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      {lang === "lo" ? "ວັນທີຍື່ນ:" : "Submitted:"}{" "}
                      <span className="font-semibold text-[#1e293b] dark:text-white">{detailPermit.createdDate}</span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Fullscreen certificate overlay ── */}
          {certFullscreen && (
            <div className="fixed inset-0 z-[9999] bg-[#f0ebe0] overflow-auto">
              <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 bg-white/95 dark:bg-[#1a1d2e]/95 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <div className="flex items-center gap-2">
                  <FileCheckIcon className="w-4 h-4 text-[#4f46e5]" />
                  <span className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {lang === "lo" ? "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ" : "Movement Certificate"}
                  </span>
                  <span className="font-mono text-xs text-[#4f46e5] bg-[#eef2ff] px-2 py-0.5 rounded">{detailPermit.id}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const w = window.open(`/e-permit/${encodeURIComponent(detailPermit.id)}/document`, "_blank");
                      if (w) setTimeout(() => w.print(), 1500);
                    }}
                    className="flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f1f5f9] transition-colors"
                  >
                    <DownloadIcon className="w-4 h-4" />
                    PDF
                  </button>
                  <button
                    onClick={() => setCertFullscreen(false)}
                    className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1e293b] text-white text-sm hover:bg-[#334155] transition-colors"
                  >
                    <XIcon className="w-4 h-4" />
                    {lang === "lo" ? "ປິດ" : "Close"}
                  </button>
                </div>
              </div>
              <div className="flex justify-center py-10 px-4">
                <MovementCertificate
                  permit={{
                    calcRefId: detailPermit.calcRefId,
                    id: detailPermit.id,
                    company: detailPermit.company,
                    mineral: detailPermit.mineral,
                    qty: `${formatNumber(detailPermit.requestedTons)} ໂຕນ`,
                    plate: detailPermit.plate ?? "—",
                    origin: detailPermit.origin ?? "—",
                    destination: detailPermit.destination ?? "—",
                    driver: detailPermit.driver ?? "—",
                    requestDate: detailPermit.createdDate,
                    concession: detailPermit.concession,
                    permitDate: detailPermit.issuedDate,
                    approvedBy: detailPermit.approvedBy ?? "—",
                    eSignature: detailPermit.eSignature,
                    movementCertNumber: detailPermit.movementCertNumber,
                  }}
                  docNumber={detailPermit.signedDocument?.certRefNumber}
                  docDate={detailPermit.signedDocument?.certRefDate}
                  zoom={100}
                  qrData={detailPermit.id}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Certificate Modal ── */}
      <Dialog
        open={!!showCertificate}
        onOpenChange={(v) => !v && setShowCertificate(null)}
      >
        <DialogContent className="max-w-3xl bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] max-h-[90vh] overflow-y-auto p-0">
          {showCertificate &&
            (() => {
              const cert = permitsData.find((p) => p.id === showCertificate);
              if (!cert) {
                return (
                  <div className="p-12 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {lang === "lo"
                      ? "ບໍ່ພົບຂໍ້ມູນໃບອະນຸຍາດເຄື່ອນຍ້າຍ"
                      : "Movement permit not found"}
                  </div>
                );
              }
              const certDate = new Date().toLocaleDateString("lo-LA", {
                year: "numeric",
                month: "long",
                day: "numeric",
              });
              const certNo = `ກຄສ./ບຢ/${cert.id.replace("MM-", "")}`;
              return (
                <div>
                  <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
                    <div className="flex items-center gap-2">
                      <BadgeCheckIcon className="w-5 h-5 text-emerald-600" />
                      <span className="font-semibold text-[#1e293b] dark:text-white  text-sm">
                        {lang === "lo"
                          ? "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ"
                          : "Mineral Movement Certificate"}
                      </span>
                      <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] font-bold">
                        ອະນຸມັດແລ້ວ
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      >
                        <DownloadIcon className="w-3.5 h-3.5" />
                        {lang === "lo" ? "ດາວໂຫຼດ PDF" : "Download PDF"}
                      </Button>
                      <Button
                        size="sm"
                        className="gap-1.5 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                      >
                        <PrinterIcon className="w-3.5 h-3.5" />
                        {lang === "lo" ? "ພິມ" : "Print"}
                      </Button>
                    </div>
                  </div>
                  <div className="p-6 bg-[#f0ebe0]">
                    {/* Ornate border certificate */}
                    <div
                      className="relative bg-white dark:bg-[#1a1d2e] shadow-xl"
                      style={{
                        border: "6px solid #c8860a",
                        outline: "2px solid #e9a825",
                        outlineOffset: "-10px",
                      }}
                    >
                      {/* Corner ornaments */}
                      {[
                        ["top-1 left-1", ""],
                        ["top-1 right-1", "scale-x-[-1]"],
                        ["bottom-1 left-1", "scale-y-[-1]"],
                        ["bottom-1 right-1", "scale-[-1]"],
                      ].map(([pos, tr], i) => (
                        <svg
                          key={i}
                          className={`absolute w-12 h-12 ${pos}`}
                          style={{ transform: tr || "none" }}
                          viewBox="0 0 48 48"
                        >
                          <path
                            d="M2,2 L20,2 L2,20 Z"
                            fill="#c8860a"
                            opacity="0.5"
                          />
                          <path d="M2,2 L14,2 Q2,2 2,14 Z" fill="#e9a825" />
                          <circle cx="8" cy="8" r="3" fill="#c8860a" />
                        </svg>
                      ))}
                      {/* Top border pattern */}
                      <div
                        className="w-full h-3"
                        style={{
                          background:
                            "repeating-linear-gradient(90deg,#c8860a 0px,#c8860a 8px,#e9a825 8px,#e9a825 16px,transparent 16px,transparent 24px)",
                        }}
                      />

                      <div className="px-8 py-5">
                        {/* Government Header */}
                        <div className="text-center mb-3">
                          {/* Lao Emblem SVG */}
                          <div className="flex justify-center mb-2">
                            <svg viewBox="0 0 80 80" width="56" height="56">
                              <circle
                                cx="40"
                                cy="40"
                                r="38"
                                fill="#c8001e"
                                stroke="#c8860a"
                                strokeWidth="2"
                              />
                              <circle
                                cx="40"
                                cy="40"
                                r="32"
                                fill="#c8001e"
                                stroke="#e9a825"
                                strokeWidth="1"
                              />
                              <circle cx="40" cy="40" r="14" fill="#e9a825" />
                              <circle cx="40" cy="40" r="10" fill="#c8001e" />
                              <path
                                d="M40,26 L42,34 L50,34 L44,39 L46,47 L40,42 L34,47 L36,39 L30,34 L38,34 Z"
                                fill="#e9a825"
                              />
                              {[0, 45, 90, 135, 180, 225, 270, 315].map(
                                (a, i) => {
                                  const r = (Math.PI * a) / 180;
                                  const x1 = 40 + 32 * Math.sin(r);
                                  const y1 = 40 - 32 * Math.cos(r);
                                  const x2 = 40 + 36 * Math.sin(r);
                                  const y2 = 40 - 36 * Math.cos(r);
                                  return (
                                    <line
                                      key={i}
                                      x1={x1}
                                      y1={y1}
                                      x2={x2}
                                      y2={y2}
                                      stroke="#e9a825"
                                      strokeWidth="2"
                                    />
                                  );
                                },
                              )}
                            </svg>
                          </div>
                          <p className="text-[13px] font-bold text-[#8b0000]  tracking-wide">
                            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
                          </p>
                          <p className="text-[10px] text-[#8b0000]/80  tracking-widest mt-0.5">
                            ສັນຕິພາບ · ເອກະລາດ · ປະຊາທິປະໄຕ · ເອກະພາບ ·
                            ວັດທະນາຖາວອນ
                          </p>
                          <div
                            className="w-48 h-px mx-auto mt-2 mb-3"
                            style={{
                              background:
                                "linear-gradient(90deg,transparent,#c8860a,transparent)",
                            }}
                          />
                        </div>

                        {/* Ministry + Doc Info */}
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-start gap-2">
                            <div className="w-10 h-10 rounded-full border-2 border-[#c8860a] flex items-center justify-center bg-[#fff8e7]">
                              <svg viewBox="0 0 24 24" width="20" height="20">
                                <path
                                  d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                                  stroke="#c8860a"
                                  strokeWidth="1.5"
                                  fill="none"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </div>
                            <div>
                              <p className="text-[11px] font-bold text-[#1e293b] dark:text-white ">
                                ກະຊວງການເງິນ
                              </p>
                              <p className="text-[10px] text-[#475569] ">
                                ກົມຊັບພະຍາກອນທໍາມະຊາດ ແລະ ສິ່ງແວດລ້ອມ
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] text-[#64748b] ">
                              ເລກທີ:{" "}
                              <span className="font-bold text-[#8b0000] font-mono">
                                {certNo}
                              </span>
                            </p>
                            <p className="text-[11px] text-[#64748b] ">
                              ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
                              <span className="font-semibold">{certDate}</span>
                            </p>
                          </div>
                        </div>

                        {/* Title */}
                        <div className="text-center my-4">
                          <div className="inline-block">
                            <h2 className="text-[16px] font-bold text-[#1e293b] dark:text-white  tracking-wide underline underline-offset-4 decoration-[#c8860a]">
                              ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ
                            </h2>
                          </div>
                        </div>

                        {/* Legal body paragraphs */}
                        <div className="text-[12px] text-[#1e293b] dark:text-white  leading-relaxed space-y-2 mb-4">
                          <p className="text-justify">
                            - ອີງຕາມ ກົດໝາຍວ່າດ້ວຍບໍ່ແຮ່ ສະບັບເລກທີ 6199/ກຊ,
                            ວັນທີ 16 ທັນວາ 2021;
                          </p>
                          <p className="text-justify">
                            - ອີງຕາມ ແຈ້ງການ ກາລຸກແລ່, ຕິດຕາມ ແລະ ກວດກາ
                            ສິນຄ້າປະເພດແຮ່ທາດ(ລວມທັງຜູ້ໃຊ້ທຸກໄກທາງ) ຈາກທາງດິນ
                            ເພື່ອນຳໃຊ້ ຈຳໜ່າຍພາຍໃນ ແລະ ສຳອອກຕ່າງປະເທດ ສະບັບເລກທີ
                            5087/ກຊ, ວັນທີ 12 ຕຸລາ 2021;
                          </p>
                          <p className="text-justify">
                            - ອີງຕາມ ໃບຮັບຄຳຮ້ອງຂໍດຳເນີນການ ສະບັບເລກທີ{" "}
                            <span className="font-mono font-bold text-[#4f46e5]">
                              {cert.id}
                            </span>
                            , ວັນທີ {cert.requestDate}.
                          </p>
                        </div>

                        {/* Main content paragraph */}
                        <div className="text-[12px] text-[#1e293b] dark:text-white  leading-relaxed mb-4">
                          <p className="text-justify indent-8">
                            ກົມຊັບພະຍາກອນທໍາມະຊາດ ຂໍຢັ້ງຢືນວ່າ:{" "}
                            <span className="font-bold">{cert.company}</span>{" "}
                            ໄດ້ຮັບອະນຸຍາດ ທຳການ​ ເຄື່ອນ​ຍ້າຍ{" "}
                            <span className="inline-flex align-middle font-bold underline">
                              <MineralIconLabel
                                mineral={cert.mineral}
                                records={mineralIconRecords}
                                badgeClassName="size-5 rounded-md"
                              />
                            </span>{" "}
                            ຈຳນວນ{" "}
                            <span className="font-bold text-[#8b0000]">
                              {formatNumber(cert.qty)}
                            </span>{" "}
                            ອອກຈາກ{" "}
                            <span className="font-semibold">{cert.origin}</span>{" "}
                            ໄປຫາ{" "}
                            <span className="font-semibold">
                              {cert.destination}
                            </span>{" "}
                            ໂດຍໃຊ້ພາຫະນະທະບຽນ{" "}
                            <span className="font-mono font-bold">
                              {cert.plate}
                            </span>
                            , ຄົນຂັບ:{" "}
                            <span className="font-semibold">{cert.driver}</span>
                            . ການເຄື່ອນ​ຍ້າຍນີ້ ດຳ​ເນີ​ນ​ຕາມ​ໃບ​ຮັບຄຳ​ຮ້ອງ
                            ສະ​ບັບ​ເລກ​ທີ{" "}
                            <span className="font-mono font-bold">
                              {cert.id}
                            </span>
                            . ສ​ຳ​ປະ​ທານ​ອ້າງ​ອີງ:{" "}
                            <span className="font-semibold">
                              {cert.concession}
                            </span>
                            .
                          </p>
                        </div>

                        {/* Terms */}
                        <div className="bg-[#fff8e7] border border-[#e9a825]/50 rounded-lg p-3 mb-4">
                          <p className="text-[10px] font-bold text-[#8b0000]  mb-1">
                            ດ້ວຍ, ຈຶ່ງ​ອອກ​ໃບ​ຢັ້ງ​ຢືນ​ການ​ເຄື່ອນ​ຍ້າຍ​ແຮ່​ທາດ
                            ສ​ະ​ບັບ​ນີ້ ເພື່ອ​ເປັນ​ຫຼັກ​ຖານ:
                          </p>
                          <ul className="space-y-0.5">
                            {[
                              "ການເຄື່ອນຍ້າຍຕ້ອງດຳເນີນພາຍໃນ 30 ວັນ ນັບຈາກວັນທີອອກໃບ",
                              "ຕ້ອງປະຕິບັດຕາມເສັ້ນທາງ: " +
                              cert.origin +
                              " → " +
                              cert.destination,
                              "ຕ້ອງສະແດງໃບຢັ້ງຢືນນີ້ທຸກດ່ານກວດ",
                              "ຫ້າມດັດແປງ ຫຼື ໂອນໃຫ້ຜູ້ອື່ນໂດຍບໍ່ໄດ້ຮັບອະນຸຍາດ",
                            ].map((c, i) => (
                              <li
                                key={i}
                                className="text-[10px] text-[#7c4a00]  flex items-start gap-1.5"
                              >
                                <span className="shrink-0 mt-0.5">•</span>
                                <span>{c}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Signature block */}
                        <div className="flex justify-end mt-4">
                          <div className="text-center w-56">
                            <p className="text-[11px] text-[#64748b]  mb-1">
                              ດ້ວຍຄວາມນັບຖື,
                            </p>
                            <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white  mb-3">
                              ຫົວໜ້າ ກົມຊັບພະຍາກອນທໍາມະຊາດ
                            </p>
                            {/* Signature */}
                            <div className="relative h-14 mb-1 flex items-end justify-center">
                              <svg
                                viewBox="0 0 160 50"
                                className="w-36 h-12 absolute bottom-0"
                              >
                                <path
                                  d="M15 38 C30 20, 45 12, 60 30 S90 45, 110 28 S135 15, 148 35"
                                  stroke="#1e3a5f"
                                  strokeWidth="2.5"
                                  fill="none"
                                  strokeLinecap="round"
                                />
                                <path
                                  d="M12 42 C45 36, 80 48, 115 40 S145 34, 155 37"
                                  stroke="#1e3a5f"
                                  strokeWidth="1.5"
                                  fill="none"
                                  strokeLinecap="round"
                                />
                              </svg>
                              {/* Official red stamp */}
                              <div
                                className="absolute right-2 bottom-0 w-20 h-20 opacity-70"
                                style={{ transform: "rotate(-15deg)" }}
                              >
                                <svg viewBox="0 0 80 80" width="80" height="80">
                                  <circle
                                    cx="40"
                                    cy="40"
                                    r="36"
                                    fill="none"
                                    stroke="#c8001e"
                                    strokeWidth="2.5"
                                    strokeDasharray="4,2"
                                  />
                                  <circle
                                    cx="40"
                                    cy="40"
                                    r="30"
                                    fill="none"
                                    stroke="#c8001e"
                                    strokeWidth="1.5"
                                  />
                                  <text
                                    x="40"
                                    y="28"
                                    textAnchor="middle"
                                    fontSize="5.5"
                                    fill="#c8001e"
                                    fontWeight="bold"
                                  >
                                    ກະຊວງການເງິນ
                                  </text>
                                  <text
                                    x="40"
                                    y="36"
                                    textAnchor="middle"
                                    fontSize="5"
                                    fill="#c8001e"
                                  >
                                    ກົມຊັບພະຍາກອນ
                                  </text>
                                  <text
                                    x="40"
                                    y="43"
                                    textAnchor="middle"
                                    fontSize="5"
                                    fill="#c8001e"
                                  >
                                    ທໍາມະຊາດ ແລະ
                                  </text>
                                  <text
                                    x="40"
                                    y="50"
                                    textAnchor="middle"
                                    fontSize="5"
                                    fill="#c8001e"
                                  >
                                    ສິ່ງແວດລ້ອມ
                                  </text>
                                  <circle
                                    cx="40"
                                    cy="60"
                                    r="5"
                                    fill="none"
                                    stroke="#c8001e"
                                    strokeWidth="1.5"
                                  />
                                  <path
                                    d="M40,57 L41,60 L40,63 L39,60 Z"
                                    fill="#c8001e"
                                  />
                                </svg>
                              </div>
                            </div>
                            <div className="border-t-2 border-[#1e3a5f] pt-2">
                              <p className="text-[13px] font-bold text-[#1e293b] dark:text-white ">
                                {WORKFLOW_PEOPLE.step3.name}
                              </p>
                              <p className="text-[10px] text-[#64748b] ">
                                {WORKFLOW_PEOPLE.step3.position}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Footer bar */}
                        <div
                          className="h-px my-4"
                          style={{
                            background:
                              "linear-gradient(90deg,transparent,#c8860a,transparent)",
                          }}
                        />
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] text-[#94a3b8] ">
                            ສ້າງໂດຍ MTS (Mineral Tracking System) · {certDate}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <FileTextIcon className="w-3.5 h-3.5 text-[#c8860a]" />
                            <p className="text-[9px] text-[#94a3b8] font-mono">
                              {cert.id}
                            </p>
                          </div>
                        </div>
                      </div>
                      {/* Bottom border pattern */}
                      <div
                        className="w-full h-3"
                        style={{
                          background:
                            "repeating-linear-gradient(90deg,#c8860a 0px,#c8860a 8px,#e9a825 8px,#e9a825 16px,transparent 16px,transparent 24px)",
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
        </DialogContent>
      </Dialog>

      {/* ── QR Permit Detail Modal ── */}
      <Dialog
        open={!!selectedPermit}
        onOpenChange={(v) => !v && setSelectedPermit(null)}
      >
        <DialogContent className="max-w-2xl bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]">
          <DialogHeader>
            <DialogTitle className="text-[#1e293b] dark:text-white  flex items-center gap-2">
              <QrCodeIcon className="w-5 h-5 text-[#4f46e5]" />
              {lang === "lo" ? "ໃບອະນຸຍາດເຄື່ອນຍ້າຍ" : "Movement Permit"}
            </DialogTitle>
          </DialogHeader>
          {selectedPermit && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col items-center justify-center">
                <QrCodeBlock permit={selectedPermit} lang={lang} />
                <div className="flex gap-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    data-testid="button-copy-qr"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                    </svg>
                    {lang === "lo" ? "ຄັດລອກ QR" : "Copy QR"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    data-testid="button-download-qr"
                  >
                    <DownloadIcon className="w-3.5 h-3.5" />
                    {lang === "lo" ? "ດາວໂຫຼດ" : "Download"}
                  </Button>
                </div>
              </div>
              <div className="space-y-3">
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-4 space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#4f46e5] uppercase tracking-wider">
                    {lang === "lo"
                      ? "ຂໍ້ມູນການຂໍອະນຸຍາດ"
                      : "Permit Information"}
                  </h4>
                  {[
                    {
                      icon: FileTextIcon,
                      label: lang === "lo" ? "ລະຫັດ" : "ID",
                      value: selectedPermit.id,
                    },
                    {
                      icon: BuildingIcon,
                      label: lang === "lo" ? "ບໍລິສັດ" : "Company",
                      value: selectedPermit.company,
                    },
                    {
                      icon: PackageIcon,
                      label: lang === "lo" ? "ແຮ່ທາດ" : "Mineral",
                      value: `${lang === "lo" ? selectedPermit.mineral : selectedPermit.mineralEn} — ${selectedPermit.qty}`,
                    },
                    {
                      icon: TruckIcon,
                      label: lang === "lo" ? "ທະບຽນລົດ" : "Vehicle",
                      value: selectedPermit.plate,
                    },
                    {
                      icon: MapPinIcon,
                      label: lang === "lo" ? "ຕົ້ນທາງ" : "Origin",
                      value:
                        lang === "lo"
                          ? selectedPermit.origin
                          : selectedPermit.originEn,
                    },
                    {
                      icon: MapPinIcon,
                      label: lang === "lo" ? "ປາຍທາງ" : "Destination",
                      value:
                        lang === "lo"
                          ? selectedPermit.destination
                          : selectedPermit.destinationEn,
                    },
                  ].map((item, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <item.icon className="w-3.5 h-3.5 text-[#94a3b8] mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] text-[#94a3b8] block">
                          {item.label}
                        </span>
                        <span className="text-xs text-[#1e293b] dark:text-white font-medium">
                          {item.value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    {
                      label: lang === "lo" ? "ຄົນຂັບ" : "Driver",
                      value: selectedPermit.driver,
                    },
                    {
                      label: lang === "lo" ? "ໃບຂັບຂີ່" : "License",
                      value: selectedPermit.driverLicense,
                      mono: true,
                    },
                    {
                      label: lang === "lo" ? "ສຳປະທານ" : "Concession",
                      value: selectedPermit.concession,
                    },
                    {
                      label: lang === "lo" ? "ໂຄຕ້າ" : "Quota Ref",
                      value: selectedPermit.quotaRef,
                      mono: true,
                    },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="bg-[#f8fafc] dark:bg-[#141625] rounded-lg p-2.5"
                    >
                      <span className="text-[10px] text-[#94a3b8]">
                        {item.label}
                      </span>
                      <p
                        className={`text-[#1e293b] dark:text-white font-medium ${item.mono ? "font-mono" : ""}`}
                      >
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
                <Button
                  className="w-full bg-[#4f46e5] text-white gap-2 rounded-xl"
                  data-testid="button-print-permit"
                >
                  <PrinterIcon className="w-4 h-4" />
                  {lang === "lo" ? "ພິມໃບອະນຸຍາດ" : "Print Permit"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── E-Permit Transport Detail Modal ── */}
      <Dialog
        open={!!selectedTransportDetailPermit}
        onOpenChange={(open) => {
          if (!open) closeTransportDetailModal();
        }}
      >
        <DialogContent
          className="max-w-4xl bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] max-h-[90vh] overflow-y-auto"
          data-testid="e-permit-transport-detail-modal"
        >
          <DialogHeader>
            <DialogTitle className="text-[#1e293b] dark:text-white flex items-center gap-2">
              <TruckIcon className="w-5 h-5 text-[#4f46e5]" />
              {lang === "lo" ? "ລາຍລະອຽດພາຫະນະຂົນສົ່ງ" : "Transport Details"}
            </DialogTitle>
          </DialogHeader>
          {selectedTransportDetailPermit && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    label: lang === "lo" ? "ລະຫັດຄຳຮ້ອງ" : "Request ID",
                    value: selectedTransportDetailPermit.id,
                    mono: true,
                  },
                  {
                    label: lang === "lo" ? "ບໍລິສັດ" : "Company",
                    value: selectedTransportDetailPermit.company,
                  },
                  {
                    label: lang === "lo" ? "ປະລິມານ" : "Quantity",
                    value: `${formatNumber(selectedTransportDetailPermit.requestedTons)} ໂຕນ`,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] p-3"
                  >
                    <p className="text-[10px] text-[#94a3b8] mb-1">
                      {item.label}
                    </p>
                    <p
                      className={`text-sm font-semibold text-[#1e293b] dark:text-white truncate ${item.mono ? "font-mono" : ""}`}
                      title={item.value}
                    >
                      {item.value || "—"}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-0 bg-[#eef2ff] text-[#4338ca] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
                  ລົດພາຍໃນ
                </Badge>
                <Badge className="border-0 bg-[#fff7ed] text-[#c2410c] dark:bg-[#431407] dark:text-[#fdba74]">
                  ລົດຕ່າງປະເທດ
                </Badge>
                <Badge className="border-0 bg-[#f0fdf4] text-[#15803d] dark:bg-[#052e16] dark:text-[#86efac]">
                  ຊຳລະພາສີແລ້ວ
                </Badge>
              </div>

              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                <div className="px-4 py-3 bg-[#f8fafc] dark:bg-[#141625] border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                      {lang === "lo" ? "ລົດໃນໃບຂົນສົ່ງ" : "Manifest Vehicles"}
                    </h3>
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                      {lang === "lo"
                        ? "ດຶງຈາກໜ້າ ຕິດຕາມພາຫະນະຂົນສົ່ງ"
                        : "Pulled from the transport manifest page"}
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {selectedTransportDetailVehicles.length}{" "}
                    {lang === "lo" ? "ຄັນ" : "vehicles"}
                  </Badge>
                </div>
                <div className="divide-y divide-[#e2e8f0] dark:divide-[#2d3348]">
                  {selectedTransportDetailVehicles.length === 0 ? (
                    <div className="p-4 text-sm text-[#64748b] dark:text-[#94a3b8]">
                      <p className="font-medium text-[#1e293b] dark:text-white">
                        {lang === "lo"
                          ? "ຍັງບໍ່ມີໃບຂົນສົ່ງທີ່ຜູກກັບຄຳຮ້ອງນີ້"
                          : "No transport manifest is linked to this request yet."}
                      </p>
                      {(selectedTransportDetailPermit.plate ||
                        selectedTransportDetailPermit.driver) && (
                        <p className="mt-2 text-xs">
                          {lang === "lo" ? "ຂໍ້ມູນ fallback:" : "Fallback:"}{" "}
                          {selectedTransportDetailPermit.plate || "—"} ·{" "}
                          {selectedTransportDetailPermit.driver || "—"}
                        </p>
                      )}
                    </div>
                  ) : (
                    selectedTransportDetailVehicles.map((vehicle) => {
                      const vehicleType = getEPermitManifestVehicleType(vehicle);
                      const taxState = getEPermitManifestTaxPaymentState(vehicle);
                      const statusLabel = getEPermitManifestStatusLabel(vehicle, lang);
                      const typeLabel = getEPermitManifestVehicleTypeLabel(vehicle, lang);
                      const taxLabel = getEPermitManifestTaxPaymentLabel(vehicle, lang);
                      const taxClass =
                        taxState === "paid"
                          ? "bg-[#f0fdf4] text-[#15803d] dark:bg-[#052e16] dark:text-[#86efac]"
                          : taxState === "pending"
                            ? "bg-[#fffbeb] text-[#b45309] dark:bg-[#451a03] dark:text-[#fcd34d]"
                            : "bg-[#f8fafc] dark:bg-[#0f111a] text-[#64748b] dark:bg-[#0f111a] dark:text-[#94a3b8]";
                      return (
                        <div key={vehicle.id} className="p-4">
                          <div className="flex flex-col lg:flex-row lg:items-start gap-3 lg:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] gap-1 border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] dark:bg-[#312e5f] dark:border-[#4f46e5]/30 ${vehiclePlateTextClassName}`}
                                >
                                  <TruckIcon className="w-3 h-3" />
                                  <FleetPlateFlag plate={vehicle.plate} size={12} />
                                  {vehicle.plate || "—"}
                                </Badge>
                                <Badge
                                  className={`border-0 text-[10px] ${
                                    vehicleType === "foreign"
                                      ? "bg-[#fff7ed] text-[#c2410c] dark:bg-[#431407] dark:text-[#fdba74]"
                                      : "bg-[#eef2ff] text-[#4338ca] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]"
                                  }`}
                                >
                                  {typeLabel}
                                </Badge>
                                <Badge className="border-0 bg-[#f8fafc] dark:bg-[#0f111a] text-[#475569] dark:bg-[#0f111a] dark:text-[#cbd5e1] text-[10px]">
                                  {statusLabel}
                                </Badge>
                              </div>
                              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#475569] dark:text-[#94a3b8]">
                                <p>
                                  <span className="font-semibold">
                                    {lang === "lo" ? "ຄົນຂັບ:" : "Driver:"}
                                  </span>{" "}
                                  {vehicle.driver || "—"}
                                </p>
                                <p>
                                  <span className="font-semibold">
                                    {lang === "lo" ? "ປະເພດລົດ:" : "Vehicle type:"}
                                  </span>{" "}
                                  {vehicle.vehicleType || "—"}
                                </p>
                                <p>
                                  <span className="font-semibold">
                                    {lang === "lo" ? "ບໍລິສັດລົດ:" : "Vehicle company:"}
                                  </span>{" "}
                                  {vehicle.vehicleCompanyName ||
                                    selectedTransportDetailPermit.company}
                                </p>
                                <p>
                                  <span className="font-semibold">
                                    {lang === "lo" ? "ນ້ຳໜັກ:" : "Weight:"}
                                  </span>{" "}
                                  {formatNumber(vehicle.declaredWeight)} ໂຕນ
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
                              <Badge className={`border-0 text-[10px] ${taxClass}`}>
                                {taxLabel}
                              </Badge>
                              <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] lg:text-right">
                                <p className="font-mono">
                                  {vehicle.taxDeclarationId || vehicle.taxRisRef || "—"}
                                </p>
                                {vehicle.taxAmount != null && (
                                  <p>
                                    {formatNumber(vehicle.taxAmount)} LAK
                                  </p>
                                )}
                                {vehicle.taxPaidAt && (
                                  <p>{String(vehicle.taxPaidAt).slice(0, 16)}</p>
                                )}
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1.5 text-xs rounded-lg"
                                onClick={() =>
                                  navigate(
                                    `/transport-manifest/${encodeURIComponent(vehicle.id)}`,
                                  )
                                }
                              >
                                <ExternalLinkIcon className="w-3.5 h-3.5" />
                                {lang === "lo" ? "ເປີດໃບຂົນສົ່ງ" : "Open manifest"}
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ═══ Create Movement Request — renders inline within the page
         (Layout chrome stays visible: sidebar + top nav). Mirrors the
         create flow on /resource-calculation/create which is a real
         routed page within the Layout. ===*/}
      {createMROpen && (
        <div
          className="w-full"
          role="region"
          aria-labelledby="mr-create-title"
          style={{ fontFamily: "'Noto Sans Lao', 'Phetsarath OT', sans-serif" }}
        >
          {/* Sticky page header — sticks below the global 64px top nav.
              Full-width inner row so the back arrow sits flush at the
              left edge (sm:px-6 = 24px) and the action buttons sit
              flush at the right edge — matches /resource-calculation/create. */}
          <div className="sticky top-[64px] z-10 bg-white/95 dark:bg-[#1a1d2e]/95 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 sm:px-6 py-3">
            <div className="w-full flex items-center gap-3">
              <button
                type="button"
                onClick={closeCreateMRGuarded}
                className="size-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] flex items-center justify-center transition-colors shrink-0"
                title={lang === "lo" ? "ກັບຄືນ" : "Back"}
              >
                <ArrowLeftIcon className="size-5" />
              </button>
              <div className="bg-[#eef2ff] rounded-xl p-2.5 shrink-0">
                <PackageIcon className="w-5 h-5 text-[#4f46e5]" />
              </div>
              <h3
                id="mr-create-title"
                className="font-bold text-[#202020] dark:text-white text-lg sm:text-xl truncate flex-1 min-w-0"
              >
                {lang === "lo"
                  ? "ສ້າງຂໍເຄື່ອນຍ້າຍແຮ່ທາດ"
                  : "Create Movement Request"}
              </h3>
              {/* Save-as-draft (outline) — keeps the MR in "draft"
                  status so the user can finish later. */}
              <button
                type="button"
                onClick={() => handleCreateMR("draft")}
                disabled={mrSubmitting}
                className="shrink-0 h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#e2e8f0] flex items-center justify-center transition-colors disabled:opacity-50 disabled:pointer-events-none"
                data-testid="button-save-draft-mr-top"
              >
                <svg
                  className="size-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                  <polyline points="17 21 17 13 7 13 7 21" />
                  <polyline points="7 3 7 8 15 8" />
                </svg>
                <span className="hidden sm:inline">
                  {lang === "lo" ? "ບັນທຶກສະບັບຮ່າງ" : "Save as Draft"}
                </span>
              </button>
              {/* Primary submit — advances the MR to
                  "pending_payment_verify" so the workflow picks it up. */}
              <Button
                className="shrink-0 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2"
                onClick={() => handleCreateMR("pending_payment_verify")}
                disabled={
                  mrSubmitting ||
                  (!!selectedCert && mrTonsNum > selectedCert.maxQuotaTons)
                }
                data-testid="button-submit-mr-top"
              >
                <ClipboardCheckIcon className="w-4 h-4" />
                {lang === "lo" ? "ສ້າງ" : "Create"}
              </Button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] w-full max-w-3xl mx-auto my-6 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] shadow-sm flex flex-col">
          <div className="px-6 py-5 space-y-4">
            {/* Step 1: Select Payment Certificate */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                {lang === "lo"
                  ? "ເລືອກລາຍການຄິດໄລ່ຄ່າຊັບພະຍາກອນ"
                  : "Select Resource Fee Calculation Record"}
                <span className="text-red-500 ml-1">*</span>
              </Label>
              <p className="text-[10px] text-[#94a3b8]">
                {lang === "lo"
                  ? `ສະແດງສະເພາະລາຍການຈາກ DB ທີ່ IsCalculated ✓ ແລະ HasPaymentCertificate ✓ (${formatNumber(eligibleCertificates.length)} ລາຍການ)`
                  : `Showing DB-backed records with IsCalculated ✓ & HasPaymentCertificate ✓ (${formatNumber(eligibleCertificates.length)} items)`}
              </p>
              <Select value={mrFormCertId} onValueChange={setMrFormCertId}>
                <SelectTrigger className="rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm">
                  <SelectValue
                    placeholder={
                      lang === "lo"
                        ? "ເລືອກໃບຢັ້ງຢືນ..."
                        : "Select certificate..."
                    }
                  />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {eligibleCertificates.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-sm">
                      <div>
                        <span className="font-mono font-semibold text-[#4f46e5]">
                          {c.certNumber}
                        </span>
                        <span className="mx-2 text-[#94a3b8]">·</span>
                        <span>{c.company}</span>
                        <span className="mx-2 text-[#94a3b8]">·</span>
                        <span className="text-[#64748b]">
                          {c.mineral} — {formatNumber(c.maxQuotaTons)}t
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                  {eligibleCertificates.length === 0 && (
                    <div className="px-3 py-2 text-sm text-[#94a3b8]">
                      {lang === "lo"
                        ? "ຍັງບໍ່ມີຂໍ້ມູນຈາກ DB ທີ່ພ້ອມໃຊ້"
                        : "No DB-backed certificate is ready yet"}
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Max Quota Info Card */}
            {selectedCert && (
              <div className="rounded-[20px] border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] dark:bg-[#1e1b4b]/30 dark:border-[#3730a3] p-4 space-y-2">
                <p className="text-[11px] font-semibold text-[#4f46e5] uppercase tracking-wider">
                  {lang === "lo"
                    ? "ຂໍ້ມູນຈາກໃບຢັ້ງຢືນການມອບພັນທະ"
                    : "Payment Certificate Info"}
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    {
                      l: lang === "lo" ? "ບໍລິສັດ" : "Company",
                      v: selectedCert.company,
                    },
                    {
                      l: lang === "lo" ? "ແຮ່ທາດ" : "Mineral",
                      v: selectedCert.mineral,
                    },
                    {
                      l: lang === "lo" ? "ສຳປະທານ" : "Concession",
                      v: selectedCert.concession,
                    },
                    {
                      l: lang === "lo" ? "ວັນທີຊຳລະ" : "Payment Date",
                      v: selectedCert.paymentDate,
                    },
                  ].map((row, i) => (
                    <div
                      key={i}
                      className="bg-white/60 dark:bg-white/5 rounded-lg p-2"
                    >
                      <span className="text-[10px] text-[#94a3b8] block">
                        {row.l}
                      </span>
                      <span className="font-medium text-[#1e293b] dark:text-white">
                        {row.v}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between bg-white/70 dark:bg-white/5 rounded-xl px-4 py-2.5">
                  <span className="text-xs font-semibold text-[#4f46e5]">
                    {lang === "lo"
                      ? "Max Quota (ປະລິມານສູງສຸດ)"
                      : "Max Quota (Maximum allowed)"}
                  </span>
                  <span className="text-lg font-bold text-[#1e293b] dark:text-white">
                    {formatNumber(selectedCert.maxQuotaTons)}{" "}
                    <span className="text-sm font-normal text-[#64748b]">
                      ໂຕນ
                    </span>
                  </span>
                </div>
              </div>
            )}

            <Separator />

            {/* Quantity input with validation */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                {lang === "lo"
                  ? "ປະລິມານທີ່ຂໍຂົນ (ໂຕນ)"
                  : "Requested Quantity (tonnes)"}
                <span className="text-red-500 ml-1">*</span>
              </Label>
              <div className="relative">
                <NumberInput
                  placeholder="0.0"
                  value={mrFormTons}
                  onChange={(v) => {
                    setMrFormTons(v);
                    setMrFormError("");
                  }}
                  className={`flex w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-xl pr-12 ${selectedCert && mrTonsNum > selectedCert.maxQuotaTons ? "border-red-400 focus-visible:ring-red-400" : ""}`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#94a3b8]">
                  ໂຕນ
                </span>
              </div>
              {selectedCert && mrTonsNum > 0 && (
                <div
                  className={`flex items-center gap-1.5 text-xs font-medium ${mrTonsNum > selectedCert.maxQuotaTons ? "text-red-500" : "text-emerald-600"}`}
                >
                  {mrTonsNum > selectedCert.maxQuotaTons ? (
                    <>
                      <AlertCircleIcon className="w-3.5 h-3.5" />{" "}
                      {lang === "lo"
                        ? `ເກີນ Max Quota ${formatNumber(selectedCert.maxQuotaTons)}t — ບໍ່ສາມາດບັນທຶກໄດ້`
                        : `Exceeds Max Quota ${formatNumber(selectedCert.maxQuotaTons)}t — cannot save`}
                    </>
                  ) : (
                    <>
                      <CheckCircle2Icon className="w-3.5 h-3.5" />{" "}
                      {lang === "lo"
                        ? `ຖືກຕ້ອງ (${formatNumber(selectedCert.maxQuotaTons - mrTonsNum, { maxDecimals: 1 })}t ຍັງເຫຼືອ)`
                        : `Valid (${formatNumber(selectedCert.maxQuotaTons - mrTonsNum, { maxDecimals: 1 })}t remaining)`}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Route fields */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  {lang === "lo" ? "ຕົ້ນທາງ" : "Origin"}
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder={
                    lang === "lo"
                      ? "ເຊັ່ນ: ບໍ່ທອງ ສາລະວັນ"
                      : "e.g. Salavan Gold Mine"
                  }
                  value={mrFormOrigin}
                  onChange={(e) => setMrFormOrigin(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  {lang === "lo" ? "ປາຍທາງ" : "Destination"}
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder={
                    lang === "lo"
                      ? "ເຊັ່ນ: ສາງ ວຽງຈັນ"
                      : "e.g. Vientiane Warehouse"
                  }
                  value={mrFormDest}
                  onChange={(e) => setMrFormDest(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  {lang === "lo" ? "ທະບຽນລົດ" : "Vehicle Plate"}
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder="1ກ 8801"
                  value={mrFormPlate}
                  onChange={(e) => setMrFormPlate(e.target.value)}
                  className="rounded-xl text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  {lang === "lo" ? "ຄົນຂັບ" : "Driver"}
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder="ທ. ບຸນມີ"
                  value={mrFormDriver}
                  onChange={(e) => setMrFormDriver(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                {lang === "lo" ? "ໝາຍເຫດ" : "Remark"}
              </Label>
              <Textarea
                placeholder={
                  lang === "lo"
                    ? "ໝາຍເຫດເພີ່ມເຕີມ (ຖ້າມີ)"
                    : "Additional notes (optional)"
                }
                value={mrFormRemark}
                onChange={(e) => setMrFormRemark(e.target.value)}
                className="rounded-xl text-sm resize-none"
                rows={2}
              />
            </div>

            {/* Error message */}
            {mrFormError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                <AlertCircleIcon className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <p className="text-xs font-medium text-red-700 dark:text-red-400">
                  {mrFormError}
                </p>
              </div>
            )}
          </div>

          {/* Bottom footer removed — primary submit (Save as Draft) now
              lives in the sticky page header (top-right), matching
              /resource-calculation/create. */}
          </div>
        </div>
      )}

      <Dialog
        open={!!supportingDocList}
        onOpenChange={(open) => !open && setSupportingDocList(null)}
      >
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {supportingDocList?.title ||
                (lang === "lo" ? "ເອກະສານສະໜັບສະໜູນ" : "Supporting Documents")}
            </DialogTitle>
          </DialogHeader>
          {/* Each file row now has explicit View + Download buttons
              so users can pick the action. View opens in a new tab;
              Download uses the browser's native download attribute. */}
          <div className="space-y-2">
            {supportingDocList?.files.map((file, index) => (
              <div
                key={`${file}-${index}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 hover:border-[#4f46e5]/30 hover:bg-[#f8faff] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white truncate">
                    {lang === "lo" ? `ໄຟລ໌ທີ ${index + 1}` : `File ${index + 1}`}
                  </p>
                  <p className="text-[11px] text-[#94a3b8] truncate">{file}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-7 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5]"
                    title={lang === "lo" ? "ເບິ່ງ" : "View"}
                    onClick={() => window.open(file, "_blank", "noopener")}
                  >
                    <EyeIcon className="w-3.5 h-3.5" />
                  </Button>
                  <a
                    href={file}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-7 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5]"
                      title={lang === "lo" ? "ດາວໂຫລດ" : "Download"}
                    >
                      <DownloadIcon className="w-3.5 h-3.5" />
                    </Button>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* ═══ Issued Certificate Dialog — Full Official Document ═══ */}
      <Dialog
        open={!!issuedCertMR}
        onOpenChange={(v) => {
          if (!v) setIssuedCertMR(null);
        }}
      >
        <DialogContent
          className="max-w-4xl w-full rounded-[20px] p-0 overflow-hidden flex flex-col"
          style={{
            fontFamily: "'Noto Sans Lao', 'Phetsarath OT', sans-serif",
            maxHeight: "92vh",
          }}
        >
          {/* Toolbar */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] shrink-0">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-[#f0fdf4] rounded-lg">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-600" />
              </span>
              <div>
                <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {lang === "lo"
                    ? "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ"
                    : "Mineral Movement Certificate"}
                </p>
                {issuedCertMR && (
                  <p className="text-[10px] text-[#64748b] font-mono">
                    {issuedCertMR.id} · {issuedCertMR.certNumber}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 h-8 rounded-xl text-xs border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => window.print()}
              >
                <PrinterIcon className="w-3.5 h-3.5" />
                {lang === "lo" ? "ພິມ" : "Print"}
              </Button>
              <Button
                size="sm"
                className="gap-1.5 h-8 rounded-xl text-xs bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                onClick={() => setIssuedCertMR(null)}
              >
                <XIcon className="w-3.5 h-3.5" />
                {lang === "lo" ? "ປິດ" : "Close"}
              </Button>
            </div>
          </div>

          {/* Certificate Preview */}
          {issuedCertMR &&
            (() => {
              const mr = issuedCertMR;
              const certNum =
                getMovementPermitDocumentNumber({
                  id: mr.id,
                  movementCertNumber: mr.movementCertNumber,
                  permitDate: mr.permitDate || mr.issuedDate,
                  requestDate: mr.requestDate || mr.createdDate,
                  createdAt: mr.createdAt,
                }) || mr.id;
              const qrData = `CertNo:${mr.certNumber}|Company:${mr.company}|Qty:${mr.requestedTons}t|Mineral:${mr.mineral}|ID:${mr.id}`;
              return (
                <div
                  className="overflow-y-auto flex-1 bg-[#e8e8e8] dark:bg-[#0a0c14]"
                  style={{ padding: "24px 20px" }}
                >
                  <div
                    style={{
                      transform: "scale(0.82)",
                      transformOrigin: "top center",
                      marginBottom: "-18%",
                    }}
                  >
                    <MovementCertificate
                      permit={{
                        calcRefId: mr.calcRefId,
                        id: mr.id,
                        company: mr.company,
                        mineral: mr.mineral,
                        qty: `${formatNumber(mr.requestedTons)} ໂຕນ`,
                        plate: mr.plate,
                        origin: mr.origin,
                        destination: mr.destination,
                        driver: mr.driver,
                        concession: mr.concession,
                        quotaRef: mr.certNumber,
                        requestDate: mr.createdDate,
                        permitDate: mr.createdDate,
                        approvedBy: mr.approvedBy,
                        eSignature: mr.eSignature,
                        movementCertNumber: mr.movementCertNumber || certNum,
                      }}
                      docNumber={mr.signedDocument?.certRefNumber}
                      docDate={mr.signedDocument?.certRefDate}
                      qrData={qrData}
                    />
                  </div>
                </div>
              );
            })()}
        </DialogContent>
      </Dialog>

      {/* Unsaved-changes confirmation — shared by back/cancel buttons
          and intercepted sidebar nav. Confirm runs the captured intent
          (close the form or follow the link); cancel keeps the user in
          the form. Mirrors /resource-calculation/create chrome. */}
      {pendingMRExit && (
        <div
          className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
          onClick={() => setPendingMRExit(null)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#fef3c7] flex items-center justify-center">
                <ClockIcon className="w-7 h-7 text-[#d97706]" />
              </div>
            </div>
            <h3 className="text-center font-bold text-[#1e293b] dark:text-white text-base mb-2">
              {lang === "lo" ? "ອອກຈາກໜ້ານີ້?" : "Leave this page?"}
            </h3>
            <p className="text-center text-sm text-[#64748b] dark:text-[#94a3b8] mb-6 leading-relaxed">
              {lang === "lo"
                ? "ທ່ານມີຂໍ້ມູນທີ່ຍັງບໍ່ທັນບັນທຶກ. ຖ້າອອກຈາກໜ້ານີ້ ຂໍ້ມູນຈະຫາຍ."
                : "You have unsaved changes. If you leave this page, your changes will be lost."}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPendingMRExit(null)}
                className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] text-sm font-semibold hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                data-testid="button-cancel-nav-mr"
              >
                {lang === "lo" ? "ແກ້ໄຂຕໍ່" : "Continue editing"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const intent = pendingMRExit;
                  setPendingMRExit(null);
                  if (!intent) return;
                  setCreateMROpen(false);
                  resetMRForm();
                  if (intent.type === "nav") navigate(intent.href);
                }}
                className="flex-1 h-10 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold transition-colors"
                data-testid="button-confirm-nav-mr"
              >
                {lang === "lo" ? "ອອກໂດຍບໍ່ບັນທຶກ" : "Leave without saving"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirm modal — mirrors the destructive-action
          confirm pattern used elsewhere. The bulk toolbar's red Delete
          button opens this rather than calling the API directly, so an
          accidental click can be undone before any rows disappear. */}
      {showBulkDeleteConfirm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-base">
                {lang === "lo" ? "ຢືນຢັນການລຶບ" : "Confirm delete"}
              </h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-[#475569] dark:text-[#94a3b8]">
                {lang === "lo"
                  ? `ທ່ານກຳລັງລຶບ ${bulkSel.count} ໃບຢັ້ງຢືນ ການກະທຳນີ້ບໍ່ສາມາດກັບຄືນໄດ້.`
                  : `You are about to delete ${bulkSel.count} permit(s). This cannot be undone.`}
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBulkDeleteConfirm(false)}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg text-xs"
              >
                {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                onClick={() => void handleBulkDeleteConfirmed()}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs"
                data-testid="confirm-bulk-delete"
              >
                {bulkDeleteBusy
                  ? lang === "lo"
                    ? "ກຳລັງລຶບ..."
                    : "Deleting..."
                  : lang === "lo"
                    ? "ລຶບທີ່ເລືອກ"
                    : "Delete selected"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Single-row delete confirm — opened by the per-row dropdown
          menu's Delete item. Same destructive confirmation pattern as
          the bulk path but scoped to one permit ID. */}
      {singleDeleteTarget && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-base">
                {lang === "lo" ? "ຢືນຢັນການລຶບ" : "Confirm delete"}
              </h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-[#475569] dark:text-[#94a3b8]">
                {lang === "lo"
                  ? `ທ່ານກຳລັງລຶບ ${singleDeleteTarget} — ການກະທຳນີ້ບໍ່ສາມາດກັບຄືນໄດ້.`
                  : `You are about to delete ${singleDeleteTarget}. This cannot be undone.`}
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setSingleDeleteTarget(null)}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg text-xs"
              >
                {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                onClick={() => void handleSingleDeleteConfirmed()}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs"
                data-testid="confirm-single-delete"
              >
                {bulkDeleteBusy
                  ? lang === "lo"
                    ? "ກຳລັງລຶບ..."
                    : "Deleting..."
                  : lang === "lo"
                    ? "ລຶບ"
                    : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {pendingPermitUpload && (
        <SignedPermitUploadModal
          open
          signedFile={pendingPermitUpload.file}
          initialCertRefNumber={pendingPermitUpload.initialCertRefNumber}
          initialCertRefDate={pendingPermitUpload.initialCertRefDate}
          onClose={() => setPendingPermitUpload(null)}
          onConfirm={handlePermitSignedDocConfirm}
        />
      )}

      {/* OTP-verified e-signature issuance dialog (E-Permit movement cert). */}
      <ApprovalOtpDialog {...permitOtpProps} />
    </div>
  );
}
