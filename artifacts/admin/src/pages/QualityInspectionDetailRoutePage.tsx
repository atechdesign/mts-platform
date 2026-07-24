import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import {
  CircleMarker,
  MapContainer,
  Polygon as LeafletPolygon,
  TileLayer,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  ClipboardCheckIcon,
  CreditCardIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  Loader2Icon,
  MapPinIcon,
  MaximizeIcon,
  PenLineIcon,
  PlusIcon,
  PrinterIcon,
  RefreshCwIcon,
  RulerIcon,
  SaveIcon,
  SendIcon,
  Trash2Icon,
  ZoomInIcon,
  ZoomOutIcon,
  XCircleIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import QualityResultLetter from "@/components/QualityResultLetter";
import {
  SalesDeclarationLetter,
  type SalesDeclarationLetterRecord,
} from "@/components/SalesDeclarationLetter";
import { useToast } from "@/hooks/use-toast";
import { useRolePermissionGate } from "@/hooks/use-role-permission";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { buildQualityResultLetterData } from "@/lib/qualityResultLetterData";
import { getConcessionSpatialSnapshot } from "@/lib/concessionSpatial";
import { handlePrintByElementId } from "@/lib/printUtils";
import { cn } from "@/lib/utils";

const QUALITY_INSPECTION_EXECUTE_PERMISSION_KEY = "quality_inspection.execute";

type Lang = "lo" | "en";
type Decision = "accept" | "reject" | "request_changes";
type Answer = "pass" | "fail" | "na";
type GroupKey = "quality" | "size" | "concentration";
type MetricTone = "default" | "success" | "danger" | "warning" | "neutral";
type QualityDocumentTab = "sales-declaration" | "quality-result";

interface QualityRequest {
  id: string;
  companyId: number;
  concessionProjectId: number | null;
  lotNumber: string | null;
  mineralNormalized: string | null;
  unit: string | null;
  requestedQuantity: string | null;
  route: string | null;
  transportMode: string | null;
  destinationCountry: string | null;
  buyer: string | null;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  lockVersion: number;
  currentRevisionNo: number;
  submittedAt: string | null;
  createdAt: string;
  qualityPaymentOrderId?: string | null;
  quality_payment_order_id?: string | null;
}

interface ConcessionProjectView {
  id: number;
  companyName?: string | null;
  businessType?: string | null;
  activity?: string | null;
  mineralType?: string | null;
  concessionArea?: string | number | null;
  village?: string | null;
  district?: string | null;
  province?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  polygon?: unknown;
}

interface RequestDetail {
  request: QualityRequest;
  company: { name: string | null; tin: string | null } | null;
  concessionProject?: ConcessionProjectView | null;
  reservation: { id: string; salesPlanId?: number; quantity: string; status: string } | null;
  appointment: {
    id: string;
    scheduledStart: string | null;
    location: string | null;
    assignedOfficerUserId: number | null;
    status: string;
  } | null;
  flow03Handoff?: Flow03Handoff | null;
  flow03_handoff?: Flow03Handoff | null;
  events: Array<{ id: string; eventType: string; occurredAt: string; comment: string | null }>;
}

interface Flow03Handoff {
  salesDeclarationId?: number | string | null;
  sales_declaration_id?: number | string | null;
  calculationId?: string | null;
  calculation_id?: string | null;
  calculationStatus?: string | null;
  calculation_status?: string | null;
  taxrisStatus?: string | null;
  taxris_status?: string | null;
  movementCaseId?: string | null;
  movement_case_id?: string | null;
  legalStatus?: string | null;
  legal_status?: string | null;
  fiscalStatus?: string | null;
  fiscal_status?: string | null;
  physicalStatus?: string | null;
  physical_status?: string | null;
}

interface TemplateView {
  id: string;
  version: number | null;
  items: unknown;
}

interface InspectionView {
  requestId: string;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  inspection: {
    id: string;
    templateVersion: number | null;
    overallOutcome: string;
    completedAt: string | null;
    measurementGroups: unknown;
  } | null;
  template: TemplateView | null;
  items: Array<{ key: string; result: Answer | null; value: unknown }>;
}

interface SignedResultView {
  outcome: string;
  signatureStatus: string;
  signerName: string | null;
  signerRole: string | null;
  signedAt: string | null;
  signedHash: string | null;
  documentNumber: string | null;
  verify: { token: string; url: string; code: string | null } | null;
  hasSignedArtifact: boolean;
}

interface EvidenceView {
  id: string;
  filename: string | null;
  mimeType: string;
  byteSize: number;
  sha256: string | null;
  capturedAt: string | null;
  deviceId: string | null;
  createdAt: string;
}

const GROUP_KEYS: GroupKey[] = ["quality", "size", "concentration"];

const labels = {
  title: { lo: "ລາຍລະອຽດຄຳຮ້ອງກວດຄຸນນະພາບ", en: "Quality Inspection Detail" },
  subtitle: { lo: "ຂັ້ນຕອນ 02 — ອະນຸມັດ, ນັດໝາຍ ແລະ ບັນທຶກຜົນກວດຈາກລາຍການດຽວ", en: "Step 02 — review, schedule and inspect one request" },
  back: { lo: "ກັບຄືນ", en: "Back" },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  overview: { lo: "ຂໍ້ມູນຄຳຮ້ອງ", en: "Request overview" },
  review: { lo: "ການຮັບຄຳຮ້ອງ", en: "Review decision" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່", en: "Mineral" },
  quantity: { lo: "ຈຳນວນ", en: "Quantity" },
  route: { lo: "ເສັ້ນທາງ", en: "Route" },
  destination: { lo: "ປາຍທາງ", en: "Destination" },
  buyer: { lo: "ຜູ້ຊື້", en: "Buyer" },
  status: { lo: "ສະຖານະ", en: "Status" },
  appointment: { lo: "ນັດໝາຍ", en: "Appointment" },
  scheduledStart: { lo: "ວັນ-ເວລານັດ", en: "Scheduled time" },
  location: { lo: "ສະຖານທີ່", en: "Location" },
  reason: { lo: "ເຫດຜົນ", en: "Reason" },
  accept: { lo: "ຮັບວັນນັດນີ້", en: "Accept proposed appointment" },
  requestChanges: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Request changes" },
  reject: { lo: "ປະຕິເສດ", en: "Reject" },
  start: { lo: "ເລີ່ມກວດ", en: "Start inspection" },
  saveDraft: { lo: "ບັນທຶກໄວ້ກ່ອນ", en: "Save progress" },
  complete: { lo: "ສົ່ງຜົນກວດ", en: "Submit result" },
  evidence: { lo: "ຫຼັກຖານການກວດ", en: "Inspection evidence" },
  uploadEvidence: { lo: "ແນບຫຼັກຖານ", en: "Attach evidence" },
  evidenceRequired: { lo: "ກະລຸນາແນບຫຼັກຖານການກວດຢ່າງໜ້ອຍ 1 ໄຟລ໌", en: "Attach at least one inspection evidence file" },
  evidenceEmpty: { lo: "ຍັງບໍ່ມີຫຼັກຖານ", en: "No evidence attached" },
  evidenceUploadOk: { lo: "ແນບຫຼັກຖານແລ້ວ", en: "Evidence attached" },
  evidenceRemovedOk: { lo: "ລຶບຫຼັກຖານແລ້ວ", en: "Evidence removed" },
  executeNotGranted: {
    lo: "ບົດບາດຂອງທ່ານບໍ່ມີສິດດຳເນີນການກວດ (ຕ້ອງການສິດ quality_inspection.execute) — ເບິ່ງໄດ້ຢ່າງດຽວ",
    en: "Your role cannot execute inspections (requires quality_inspection.execute) — read-only view",
  },
  checklist: { lo: "ລາຍການກວດ", en: "ລາຍການກວດ" },
  quality: { lo: "ຄຸນນະພາບ", en: "ຄຸນນະພາບ" },
  size: { lo: "ຂະໜາດ", en: "ຂະໜາດ" },
  concentration: { lo: "ຄວາມເຂັ້ມຂຸ້ນ", en: "ຄວາມເຂັ້ມຂຸ້ນ" },
  value: { lo: "ຄ່າ", en: "Value" },
  notes: { lo: "ຄ່າ / ໝາຍເຫດ", en: "Value / notes" },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading..." },
  notFound: { lo: "ບໍ່ພົບຄຳຮ້ອງ", en: "Request not found" },
  templateMissing: {
    lo: "ຍັງບໍ່ມີແບບຟອມກວດທີ່ເຜີຍແຜ່ສຳລັບແຮ່ນີ້. ກະລຸນາເຜີຍແຜ່ແບບຟອມກວດກ່ອນເລີ່ມກວດ",
    en: "ຍັງບໍ່ມີແບບຟອມກວດທີ່ເຜີຍແຜ່ສຳລັບແຮ່ນີ້. ກະລຸນາເຜີຍແຜ່ແບບຟອມກວດກ່ອນເລີ່ມກວດ",
  },
  templateLoading: { lo: "ກຳລັງກວດສອບແບບຟອມກວດ...", en: "ກຳລັງກວດສອບແບບຟອມກວດ..." },
  checklistMissing: { lo: "ບໍ່ພົບແບບຟອມລາຍການກວດທີ່ໃຊ້ໄດ້", en: "ບໍ່ພົບແບບຟອມລາຍການກວດທີ່ໃຊ້ໄດ້" },
  requestMissing: { lo: "ບໍ່ພົບຂໍ້ມູນຄຳຮ້ອງ", en: "Missing request" },
  confirmedAppointmentMissing: { lo: "ຍັງບໍ່ມີນັດໝາຍທີ່ຢືນຢັນ", en: "No confirmed appointment" },
  assignedOfficerOnly: { lo: "ສະເພາະເຈົ້າໜ້າທີ່ທີ່ຖືກມອບໝາຍເທົ່ານັ້ນທີ່ເລີ່ມກວດໄດ້", en: "Only the assigned officer may start" },
  invalidStatus: { lo: "ສະຖານະນີ້ຍັງດຳເນີນການນີ້ບໍ່ໄດ້", en: "Invalid workflow status" },
  incompleteChecklist: { lo: "ກະລຸນາຕອບລາຍການກວດທີ່ຈຳເປັນໃຫ້ຄົບ", en: "ກະລຸນາຕອບລາຍການກວດທີ່ຈຳເປັນໃຫ້ຄົບ" },
  incompleteMeasurements: { lo: "ກະລຸນາໃສ່ຄ່າວັດແທກໃຫ້ຄົບ 3 ກຸ່ມ", en: "ກະລຸນາໃສ່ຄ່າວັດແທກໃຫ້ຄົບ 3 ກຸ່ມ" },
  insufficientQuota: { lo: "ປະລິມານໃນແຜນຈຳໜ່າຍບໍ່ພຽງພໍ", en: "Insufficient sales-plan balance" },
  feeConfigMissing: { lo: "ຍັງບໍ່ໄດ້ຕັ້ງສູດຄ່າທຳນຽມກວດຄຸນນະພາບ", en: "Quality fee formula is not configured" },
  permissionDenied: { lo: "ບໍ່ມີສິດໃນການດຳເນີນການນີ້", en: "Permission denied" },
  unknownError: { lo: "ດຳເນີນການບໍ່ສຳເລັດ ກະລຸນາກວດສອບສິດ ຫຼື ລອງໃໝ່", en: "Action failed. Check permission or try again." },
  required: { lo: "ຈຳເປັນ", en: "Required" },
  optional: { lo: "ບໍ່ບັງຄັບ", en: "Optional" },
  blocking: { lo: "ມີຜົນຕໍ່ການຜ່ານ", en: "Blocking" },
  nonBlocking: { lo: "ບໍ່ມີຜົນຕໍ່ການຜ່ານ", en: "Non-blocking" },
  passed: { lo: "ຜ່ານ", en: "ຜ່ານ" },
  failed: { lo: "ບໍ່ຜ່ານ", en: "ບໍ່ຜ່ານ" },
  actionDone: { lo: "ບັນທຶກແລ້ວ", en: "Saved" },
  actionFailed: { lo: "ດຳເນີນການບໍ່ສຳເລັດ", en: "Action failed" },
};

const statusMeta: Record<string, { lo: string; en: string; cls: string }> = {
  pending_review: { lo: "ລໍຖ້າຮັບຄຳຮ້ອງ", en: "Pending review", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  waiting_inspection: { lo: "ລໍຖ້າກວດ", en: "Waiting inspection", cls: "bg-indigo-100 text-indigo-700 border-indigo-200" },
  inspection_in_progress: { lo: "ກຳລັງກວດ", en: "In progress", cls: "bg-violet-100 text-violet-700 border-violet-200" },
  completed: { lo: "ສຳເລັດ", en: "Completed", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  changes_requested: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Changes requested", cls: "bg-sky-100 text-sky-700 border-sky-200" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected", cls: "bg-red-100 text-red-700 border-red-200" },
};

const QUALITY_DOCUMENT_STATUS_META: Record<
  string,
  { lo: string; en: string; tone: MetricTone; hintLo: string; hintEn: string }
> = {
  not_ready: {
    lo: "ຍັງບໍ່ພ້ອມ",
    en: "ຍັງບໍ່ພ້ອມ",
    tone: "neutral",
    hintLo: "ລໍຖ້າຜົນກວດ ຫຼື ເອກະສານ",
    hintEn: "ລໍຖ້າຜົນກວດ ຫຼື ເອກະສານ",
  },
  pending: {
    lo: "ລໍຖ້າຊຳລະ ແລະ ເຊັນ",
    en: "ລໍຖ້າຊຳລະ ແລະ ເຊັນ",
    tone: "warning",
    hintLo: "ຕ້ອງຊຳລະຄ່າທຳນຽມ ແລະ ລົງນາມ",
    hintEn: "ຕ້ອງຊຳລະຄ່າທຳນຽມ ແລະ ລົງນາມ",
  },
  issued: {
    lo: "ອອກ SD ແລ້ວ",
    en: "ອອກ SD ແລ້ວ",
    tone: "success",
    hintLo: "ເອກະສານພ້ອມໃຊ້ງານ",
    hintEn: "ເອກະສານພ້ອມໃຊ້ງານ",
  },
};

function textFor(value: { lo: string; en: string }, lang: Lang): string {
  void lang;
  return value.lo;
}

function getQualityDocumentStatusMeta(
  resultOutcome: string | null | undefined,
  issuanceStatus: string | null | undefined,
  lang: Lang,
): { label: string; tone: MetricTone; hint: string } {
  if (resultOutcome === "passed") {
    return {
      label: textFor(labels.passed, lang),
      tone: "success",
      hint: "ຜົນກວດຜ່ານ",
    };
  }
  if (resultOutcome === "failed") {
    return {
      label: textFor(labels.failed, lang),
      tone: "danger",
      hint: "ຜົນກວດບໍ່ຜ່ານ",
    };
  }

  const normalizedStatus = String(issuanceStatus || "not_ready").trim().toLowerCase();
  const meta =
    QUALITY_DOCUMENT_STATUS_META[normalizedStatus] ??
    QUALITY_DOCUMENT_STATUS_META.not_ready;

  return {
    label: meta.lo,
    tone: meta.tone,
    hint: meta.hintLo,
  };
}

async function jsonGet<T>(url: string): Promise<T> {
  const res = await apiRequest("GET", url);
  const json = await res.json();
  return (json?.data ?? json) as T;
}

function fmtQty(value: string | null | undefined, unit: string | null | undefined): string {
  if (value == null) return "—";
  const n = Number(value);
  const qty = Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : value;
  return unit ? `${qty} ${unit}` : qty;
}

function fmtBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  return String(value).slice(0, 16).replace("T", " ");
}

function flow03Handoff(detail?: RequestDetail | null): Flow03Handoff | null {
  return detail?.flow03Handoff ?? detail?.flow03_handoff ?? null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function unwrapRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null && !Array.isArray(row));
  const record = asRecord(payload);
  for (const key of ["data", "items", "rows"]) {
    const value = record[key];
    if (Array.isArray(value)) {
      return value.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null && !Array.isArray(row));
    }
  }
  return [];
}

function rowString(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function rowAmount(row: Record<string, unknown>, ...keys: string[]): string | number | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function rowBuyerType(row: Record<string, unknown>): SalesDeclarationLetterRecord["buyerType"] {
  const value = rowString(row, "buyerType", "buyer_type");
  return value === "domestic" || value === "export" || value === "" ? value : null;
}

type SalesDeclarationApiRow = Record<string, unknown> & {
  signatureImage?: string | null;
  signature_image?: string | null;
  stampImage?: string | null;
  stamp_image?: string | null;
  signerName?: string | null;
  signer_name?: string | null;
  signerRole?: string | null;
  signer_role?: string | null;
  signerEmail?: string | null;
  signer_email?: string | null;
  signedAt?: string | null;
  signed_at?: string | null;
  qualitySignedAt?: string | null;
  quality_signed_at?: string | null;
};

function mapSalesDeclarationRowToLetterRecord(
  row: SalesDeclarationApiRow,
): SalesDeclarationLetterRecord {
  const id = rowString(row, "id");
  const docNumber =
    rowString(row, "docNumber", "doc_number", "shipmentId", "shipment_id") ??
    (id ? `MSD-${id.padStart(6, "0")}` : null);
  return {
    docNumber,
    issueDate: rowString(row, "issueDate", "issue_date", "createdAt", "created_at", "saleDate", "sale_date"),
    saleDate: rowString(row, "saleDate", "sale_date", "createdAt", "created_at"),
    companyName: rowString(row, "companyName", "company_name"),
    companyTin: rowString(row, "companyTin", "company_tin", "tin"),
    mineralName: rowString(row, "mineralType", "mineral_type", "mineralName", "mineral_name"),
    mineralEn: rowString(row, "mineralEn", "mineral_en"),
    hsCode: rowString(row, "hsCode", "hs_code"),
    productType: rowString(row, "productType", "product_type"),
    grade: rowString(row, "grade"),
    volume: rowAmount(row, "volume", "quantity"),
    unit: rowString(row, "unit") ?? "ໂຕນ",
    price: rowAmount(row, "price", "mineHeadPrice", "mine_head_price"),
    // priceCurrency dropped — target's SalesDeclarationLetter (Mācky's) has no
    // currency field and does not render it. AI-303 Stage 1.
    totalValue: rowAmount(row, "totalValue", "total_value"),
    miningLicenseId: rowString(row, "miningLicenseId", "mining_license_id"),
    contractNo: rowString(row, "contractNo", "contract_no"),
    contractDate: rowString(row, "contractDate", "contract_date"),
    buyerName: rowString(row, "buyerName", "buyer_name"),
    buyerType: rowBuyerType(row),
    destinationCountry: rowString(row, "destinationCountry", "destination_country"),
    customsOffice: rowString(row, "customsOffice", "customs_office"),
    transportMode: rowString(row, "transportMode", "transport_mode"),
    // signature/stamp/verify fields dropped — target's SalesDeclarationLetter
    // (Mācky's) does not carry or render them. AI-303 Stage 1.
  };
}

async function fetchSalesDeclarationLetterRecord(
  salesDeclarationId: string | number,
): Promise<SalesDeclarationLetterRecord | null> {
  const payload = await jsonGet<unknown>("/api/production/sales-declarations/rows");
  const rows = unwrapRows(payload);
  const row = rows.find((candidate) => String(candidate.id) === String(salesDeclarationId));
  return row ? mapSalesDeclarationRowToLetterRecord(row) : null;
}

function errMsg(error: unknown): string {
  const extract = (body: string): string => {
    try {
      const parsed = JSON.parse(body);
      return String(parsed?.code || parsed?.message || parsed?.error || body);
    } catch {
      return body;
    }
  };

  if (error instanceof ApiError) {
    return localizeErrorMessage(extract(error.body || error.message));
  }
  return localizeErrorMessage(error instanceof Error ? error.message : String(error));
}

function localizeErrorMessage(raw: string): string {
  const value = raw.toLowerCase();
  if (raw.includes("QI_NO_ACTIVE_TEMPLATE") || value.includes("no active published inspection template")) {
    return labels.templateMissing.lo;
  }
  if (raw.includes("QI_INCOMPLETE_MEASUREMENTS") || value.includes("missing measurement groups")) {
    return labels.incompleteMeasurements.lo;
  }
  if (raw.includes("QI_INCOMPLETE_CHECKLIST") || value.includes("missing required items")) {
    return labels.incompleteChecklist.lo;
  }
  if (raw.includes("QI_EVIDENCE_REQUIRED")) return labels.evidenceRequired.lo;
  if (value.includes("missing request") || value.includes("request not found")) return labels.requestMissing.lo;
  if (value.includes("no confirmed appointment")) return labels.confirmedAppointmentMissing.lo;
  if (value.includes("only the assigned officer")) return labels.assignedOfficerOnly.lo;
  if (raw.includes("QI_INSUFFICIENT_SALES_PLAN") || value.includes("exceeds available sales-plan balance")) {
    return labels.insufficientQuota.lo;
  }
  if (value.includes("config_missing") || value.includes("quality_inspection_fee formula")) return labels.feeConfigMissing.lo;
  if (value.includes("forbidden") || value.includes("permission")) return labels.permissionDenied.lo;
  if (value.includes("cannot start from status") || value.includes("invalid status")) return labels.invalidStatus.lo;
  return labels.unknownError.lo;
}

function currentUserId(): number | null {
  try {
    const raw = localStorage.getItem("mts_auth");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const id = Number(parsed?.user?.id ?? parsed?.id);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

function measurementObject(values: Record<GroupKey, string>) {
  return GROUP_KEYS.reduce<Record<string, Record<string, string>>>((acc, key) => {
    const value = values[key].trim();
    if (value) acc[key] = { value };
    return acc;
  }, {});
}

function StatusBadge({ status, lang }: { status: string; lang: Lang }) {
  const meta = statusMeta[status] ?? {
    lo: labels.invalidStatus.lo,
    en: labels.invalidStatus.en,
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <Badge variant="outline" className={cn("rounded-md border px-2 py-1 text-xs", meta.cls)}>
      {textFor(meta, lang)}
    </Badge>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-h-[66px] rounded-lg border border-[#e2e8f0] bg-[#f8faff] px-3.5 py-3 dark:border-[#2d3348] dark:bg-[#0f111a]">
      <p className="text-[11px] font-semibold leading-none text-[#64748b] dark:text-[#94a3b8]">{label}</p>
      <p className="mt-2 truncate text-[14px] font-bold leading-5 text-[#0f172a] dark:text-white" title={value || "—"}>
        {value || "—"}
      </p>
    </div>
  );
}

function cleanText(value: unknown): string {
  return String(value ?? "").trim();
}

function projectDisplayName(project: ConcessionProjectView): string {
  return (
    cleanText(project.businessType) ||
    cleanText(project.companyName) ||
    `#${project.id}`
  );
}

function concessionAreaText(value: string | number | null | undefined): string {
  if (value == null || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toLocaleString()} ha` : String(value);
}

function coordinatesText(project: ConcessionProjectView): string {
  const lat = Number(project.latitude);
  const lng = Number(project.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return "—";
  }
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

function ConcessionLocationSection({
  project,
  spatial,
}: {
  project: ConcessionProjectView | null | undefined;
  spatial: ReturnType<typeof getConcessionSpatialSnapshot> | null;
}) {
  if (!project) return null;

  const mapKey = spatial
    ? [
        spatial.center[0].toFixed(5),
        spatial.center[1].toFixed(5),
        spatial.polygon.length,
        spatial.hasCoordinates ? "point" : "no-point",
      ].join(":")
    : "no-spatial";
  const locationLine = [project.village, project.district, project.province]
    .map(cleanText)
    .filter(Boolean)
    .join(" · ");

  return (
    <Card
      className="rounded-lg border border-[#dbe4f0] bg-white p-4 shadow-none dark:border-[#2d3348] dark:bg-[#1a1d2e]"
      data-testid="quality-inspection-concession-location"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
            <MapPinIcon className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
              ທີ່ຕັ້ງໂຄງການສຳປະທານ
            </p>
            <h2 className="mt-1 truncate text-base font-bold text-[#0f172a] dark:text-white" title={projectDisplayName(project)}>
              {projectDisplayName(project)}
            </h2>
            <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">
              {locationLine || "ຍັງບໍ່ມີຂໍ້ມູນບ້ານ / ເມືອງ / ແຂວງ"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Field label="ບ້ານ" value={cleanText(project.village) || "—"} />
        <Field label="ເມືອງ" value={cleanText(project.district) || "—"} />
        <Field label="ແຂວງ" value={cleanText(project.province) || "—"} />
        <Field label="ແຮ່ທາດໃນໂຄງການ" value={cleanText(project.mineralType) || "—"} />
        <Field label="ເນື້ອທີ່ສຳປະທານ" value={concessionAreaText(project.concessionArea)} />
        <Field label="ພິກັດກາງ" value={coordinatesText(project)} />
      </div>

      {spatial?.hasSpatialData ? (
        <div
          className="mt-4 h-[280px] overflow-hidden rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]"
          data-testid="quality-inspection-concession-map"
        >
          <MapContainer
            key={mapKey}
            center={spatial.center}
            zoom={spatial.hasPolygon ? 12 : 13}
            scrollWheelZoom={false}
            attributionControl={false}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {spatial.hasPolygon ? (
              <LeafletPolygon
                positions={spatial.polygon}
                pathOptions={{
                  color: "#059669",
                  fillColor: "#6ee7b7",
                  fillOpacity: 0.22,
                  weight: 2.5,
                }}
              />
            ) : null}
            {spatial.projectLocation ? (
              <CircleMarker
                center={spatial.projectLocation}
                radius={7}
                pathOptions={{
                  color: "#4f46e5",
                  fillColor: "#818cf8",
                  fillOpacity: 0.85,
                  weight: 2,
                }}
              />
            ) : null}
          </MapContainer>
        </div>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-[#cbd5e1] px-3 py-6 text-center text-xs text-[#64748b] dark:border-[#334155] dark:text-[#94a3b8]">
          ໂຄງການນີ້ຍັງບໍ່ມີຂໍ້ມູນ polygon ຫຼື latitude/longitude ສຳລັບສະແດງແຜນທີ່
        </div>
      )}
    </Card>
  );
}

/**
 * One numbered step in the execution sequence. The number is the whole point —
 * the previous layout put the submit button above the evidence it required, so
 * the order the officer read the page in was not the order the server enforced.
 */
function StepCard({
  step,
  title,
  hint,
  icon,
  done,
  children,
  className,
  testId,
}: {
  step: number;
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  done?: boolean;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <Card
      className={cn(
        "rounded-lg border border-slate-200 bg-white p-4 shadow-none dark:border-slate-800 dark:bg-slate-950",
        className,
      )}
      data-testid={testId}
    >
      <div className="mb-4 flex items-start gap-3">
        <div
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
            done
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
              : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
          )}
        >
          {done ? <CheckIcon className="size-4" /> : step}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
            {icon}
            {title}
          </h2>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

type StageState = "done" | "active" | "pending";
type StageView = {
  label: string;
  state: StageState;
  actorTitle: string;
  actorBadge: string;
  description: string;
  timestamp?: string | null;
  icon: React.ComponentType<{ className?: string }>;
};

function stageStatusLabel(state: StageState): string {
  if (state === "done") return "ສຳເລັດ";
  if (state === "active") return "ປັດຈຸບັນ";
  return "ລໍຖ້າ";
}

function stageCircleClass(state: StageState): string {
  if (state === "done") return "rounded-full bg-[#22c55e] text-white";
  if (state === "active") return "rounded-full bg-[#3b82f6] text-white";
  return "rounded-full border border-[#cbd5e1] bg-[#f8fafc] text-[#94a3b8]";
}

function stageActorCardClass(state: StageState): string {
  if (state === "done") return "border-[#bbf7d0] bg-[#f0fdf4]";
  if (state === "active") return "border-[#93c5fd] bg-[#eff6ff] ring-2 ring-blue-100";
  return "border-[#e2e8f0] bg-[#f8fafc]";
}

/**
 * Flow 02's real chain, which is code-driven (completeInspection → fee → paid →
 * auto-sign → SD), not one of the configurable `/api/approval-workflows` rows —
 * so this is hand-rolled rather than using ApprovalWorkflowStepper.
 */
function StageRail({ stages }: { stages: StageView[] }) {
  return (
    <aside
      data-testid="quality-inspection-detail-workflow-rail"
      className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] bg-[#f8faff] dark:border-[#2d3348] dark:bg-[#111827]">
        <div className="flex items-center gap-2">
          <ClipboardCheckIcon className="size-5 text-[#4f46e5]" />
          <h2 className="font-bold text-[#202020] text-base dark:text-white">
            ການຕິດຕາມ Workflow
          </h2>
        </div>
      </div>
      <div
        className="px-5 py-5"
        data-testid="qi-stage-rail"
      >
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const statusLabel = stageStatusLabel(stage.state);
          return (
            <div
              key={stage.label}
              data-testid="workflow-timeline-step"
              className="relative pb-8 pl-12 last:pb-0"
            >
              {index < stages.length - 1 ? (
                <div
                  className={cn(
                    "absolute left-[15px] top-8 h-[calc(100%-0.25rem)] w-px",
                    stage.state === "pending" ? "bg-[#dbe4f0] dark:bg-[#2d3348]" : "bg-[#22c55e]",
                  )}
                />
              ) : null}
              <div
                className={cn(
                  "absolute left-0 top-0 z-10 flex size-8 items-center justify-center shadow-sm",
                  stageCircleClass(stage.state),
                )}
              >
                {stage.state === "done" ? (
                  <CheckCircle2Icon className="size-4" />
                ) : (
                  <Icon className="size-4" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-[#94a3b8]">
                    ຂັ້ນຕອນ {index + 1}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-bold leading-none",
                      stage.state === "done" && "bg-[#dcfce7] text-[#16a34a]",
                      stage.state === "active" && "bg-[#dbeafe] text-[#2563eb]",
                      stage.state === "pending" && "bg-[#f1f5f9] text-[#64748b]",
                    )}
                  >
                    {statusLabel}
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-bold leading-5 text-[#0f172a] dark:text-white">
                  {stage.label}
                </h3>

                <div
                  data-testid="workflow-step-actor-card"
                  className={cn(
                    "mt-3 rounded-xl border p-3 shadow-[0_10px_26px_-24px_rgba(15,23,42,0.45)] dark:border-[#2d3348]",
                    stageActorCardClass(stage.state),
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white bg-white text-[#4f46e5] shadow-sm dark:border-[#2d3348] dark:bg-[#111827]">
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold leading-5 text-[#0f172a] dark:text-white">
                          {stage.actorTitle}
                        </p>
                        <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold text-[#4f46e5] dark:bg-[#312e81]/40 dark:text-[#c7d2fe]">
                          {stage.actorBadge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-4 text-[#475569] dark:text-[#cbd5e1]">
                        {stage.description}
                      </p>
                      <p className="mt-1 text-[10px] leading-4 text-[#94a3b8]">
                        ກົມທໍລະນີສາດ ແລະ ແຮ່ທາດ
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-[#94a3b8]">
                  <ClockIcon className="size-3" />
                  {stage.timestamp ? fmtDate(stage.timestamp) : "—"}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function QualityMetricCard({
  icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  tone?: MetricTone;
}) {
  const toneClass = {
    default: {
      card: "border-[#dbe4f0] bg-white dark:border-[#2d3348] dark:bg-[#1a1d2e]",
      icon: "border-[#deddff] bg-[#eef2ff] text-[#4f46e5] dark:border-[#3730a3] dark:bg-[#312e81]/30",
      value: "text-[#0f172a] dark:text-white",
      hint: "text-[#94a3b8]",
    },
    success: {
      card: "border-[#bbf7d0] bg-[#f0fdf4] dark:border-[#14532d] dark:bg-[#052e1a]",
      icon: "border-[#86efac] bg-white text-[#059669] dark:border-[#166534] dark:bg-[#0f3d22]",
      value: "text-[#047857] dark:text-[#86efac]",
      hint: "text-[#15803d] dark:text-[#bbf7d0]",
    },
    danger: {
      card: "border-[#fecaca] bg-[#fef2f2] dark:border-[#7f1d1d] dark:bg-[#3f1d1d]",
      icon: "border-[#fca5a5] bg-white text-[#dc2626] dark:border-[#991b1b] dark:bg-[#451a1a]",
      value: "text-[#b91c1c] dark:text-[#fca5a5]",
      hint: "text-[#dc2626] dark:text-[#fecaca]",
    },
    warning: {
      card: "border-[#fde68a] bg-[#fffbeb] dark:border-[#92400e] dark:bg-[#3f2d05]",
      icon: "border-[#fcd34d] bg-white text-[#d97706] dark:border-[#b45309] dark:bg-[#451a03]",
      value: "text-[#92400e] dark:text-[#fcd34d]",
      hint: "text-[#b45309] dark:text-[#fde68a]",
    },
    neutral: {
      card: "border-[#dbe4f0] bg-[#f8fafc] dark:border-[#334155] dark:bg-[#111827]",
      icon: "border-[#cbd5e1] bg-white text-[#64748b] dark:border-[#475569] dark:bg-[#1e293b]",
      value: "text-[#334155] dark:text-[#cbd5e1]",
      hint: "text-[#64748b] dark:text-[#94a3b8]",
    },
  } satisfies Record<MetricTone, { card: string; icon: string; value: string; hint: string }>;
  const cls = toneClass[tone];

  return (
    <Card className={cn("min-h-[90px] rounded-lg border px-4 py-3 shadow-[0_10px_26px_-22px_rgba(15,23,42,0.55)]", cls.card)}>
      <div className="flex h-full items-center gap-3.5">
        <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg border", cls.icon)}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-none text-[#64748b] dark:text-[#94a3b8]">{label}</p>
          <p className={cn("mt-1 truncate text-lg font-bold leading-6", cls.value)} title={value}>
            {value}
          </p>
          {hint ? (
            <p className={cn("mt-0.5 truncate text-[11px] font-medium leading-4", cls.hint)} title={hint}>
              {hint}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function LoadingState({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-6 p-3 sm:p-6">
      <Card className="rounded-lg border border-slate-200 p-8 text-center text-sm text-slate-500 shadow-none dark:border-slate-800 dark:bg-[#1a1d2e]">
        {textFor(labels.loading, lang)}
      </Card>
    </div>
  );
}

function ErrorState({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-6 p-3 sm:p-6">
      <Card className="rounded-lg border border-red-200 p-8 text-center text-sm text-red-600 shadow-none dark:border-red-900/40 dark:bg-red-950/20">
        {textFor(labels.notFound, lang)}
      </Card>
    </div>
  );
}

/** A single submit precondition, mirrored from the server's completeInspection guards. */
function Requirement({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2 text-xs">
      {ok ? (
        <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />
      ) : (
        <XCircleIcon className="size-4 shrink-0 text-slate-300 dark:text-slate-700" />
      )}
      <span className={ok ? "text-slate-600 dark:text-slate-400" : "font-medium text-slate-900 dark:text-slate-200"}>
        {label}
      </span>
    </li>
  );
}

export function QualityInspectionDetailRoutePage() {
  const [, params] = useRoute<{ requestId: string }>("/mineral-quality-control/quality/:requestId");
  const [, setLocation] = useLocation();
  const lang: Lang = "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const requestId = params?.requestId ?? "";

  const [reason, setReason] = useState("");
  const [measurements, setMeasurements] = useState<Record<GroupKey, string>>({
    quality: "",
    size: "",
    concentration: "",
  });
  const [salesDeclarationZoom, setSalesDeclarationZoom] = useState(100);
  const [activeQualityDocumentTab, setActiveQualityDocumentTab] =
    useState<QualityDocumentTab>("sales-declaration");

  const detailQ = useQuery({
    queryKey: ["/api/quality-inspection-requests", requestId, "detail-route"],
    enabled: !!requestId,
    queryFn: () => jsonGet<RequestDetail>(`/api/quality-inspection-requests/${encodeURIComponent(requestId)}`),
    refetchOnWindowFocus: false,
  });
  const resultQ = useQuery({
    queryKey: ["/api/quality-inspection-requests", requestId, "result-route"],
    enabled: !!requestId,
    queryFn: () => jsonGet<InspectionView>(`/api/quality-inspection-requests/${encodeURIComponent(requestId)}/result`),
    refetchOnWindowFocus: false,
  });
  const detail = detailQ.data ?? null;
  const request = detail?.request ?? null;
  const result = resultQ.data ?? null;
  const handoff = flow03Handoff(detail);
  const flow03SalesDeclarationId =
    handoff?.salesDeclarationId ?? handoff?.sales_declaration_id ?? null;
  const flow03CalculationId = handoff?.calculationId ?? handoff?.calculation_id ?? null;
  const activeTemplateQ = useQuery({
    queryKey: ["/api/quality-inspection-templates/active", request?.mineralNormalized ?? ""],
    enabled: !!request && request.requestStatus === "waiting_inspection" && !result?.template,
    queryFn: () => {
      const mineral = request?.mineralNormalized ? `?mineral=${encodeURIComponent(request.mineralNormalized)}` : "";
      return jsonGet<TemplateView | null>(`/api/quality-inspection-templates/active${mineral}`);
    },
    refetchOnWindowFocus: false,
    retry: false,
  });
  const signedQ = useQuery({
    queryKey: ["/api/quality-inspection-requests", requestId, "signed-result-route"],
    enabled: !!requestId,
    queryFn: async () => {
      try {
        return await jsonGet<SignedResultView>(`/api/quality-inspection-requests/${encodeURIComponent(requestId)}/signed-result`);
      } catch {
        return null;
      }
    },
    refetchOnWindowFocus: false,
  });
  const evidenceQ = useQuery({
    queryKey: ["/api/quality-inspection-requests", requestId, "evidence"],
    enabled: !!requestId,
    queryFn: () => jsonGet<EvidenceView[]>(`/api/quality-inspection-requests/${encodeURIComponent(requestId)}/evidence`),
    refetchOnWindowFocus: false,
  });
  const salesDeclarationQ = useQuery({
    queryKey: ["/api/production/sales-declarations/rows", flow03SalesDeclarationId, "quality-sales-declaration"],
    enabled: Boolean(flow03SalesDeclarationId),
    queryFn: () => fetchSalesDeclarationLetterRecord(flow03SalesDeclarationId as string | number),
    refetchOnWindowFocus: false,
  });

  const templateSource = result?.template ?? activeTemplateQ.data ?? null;
  const templateLoading = activeTemplateQ.isLoading || activeTemplateQ.isFetching;
  // The server gates every execute action on this key and fails closed, so a role
  // without it can only ever read — surface that instead of offering buttons that 403.
  // Until the role matrix lands, stay optimistic: the server is the real gate, so
  // rendering the controls early can't leak anything, while a premature "no access"
  // banner would be wrong for everyone on a cold cache.
  const { granted: hasExecuteGrant, ready: permissionsReady } = useRolePermissionGate(
    QUALITY_INSPECTION_EXECUTE_PERMISSION_KEY,
  );
  const canExecuteInspection = hasExecuteGrant || !permissionsReady;
  // Only blame permissions while the request is still actionable — on a finished
  // request the controls are gone because the work is done, not because of a grant.
  const executableStatus =
    request?.requestStatus === "waiting_inspection" ||
    request?.requestStatus === "inspection_in_progress";
  const canStartInspection =
    canExecuteInspection && request?.requestStatus === "waiting_inspection" && !templateLoading && Boolean(templateSource);
  const inProgress = request?.requestStatus === "inspection_in_progress";
  const canManageEvidence = canExecuteInspection && inProgress;
  const evidenceRows = evidenceQ.data ?? [];
  const salesDeclarationRecord = salesDeclarationQ.data ?? null;
  const showSalesDeclarationDocument =
    request?.issuanceStatus === "issued" || Boolean(flow03SalesDeclarationId);
  const showQualityResultDocument = Boolean(result?.inspection?.completedAt && request);
  const activeDocumentTab: QualityDocumentTab =
    activeQualityDocumentTab === "sales-declaration" && !showSalesDeclarationDocument
      ? "quality-result"
      : activeQualityDocumentTab === "quality-result" && !showQualityResultDocument && showSalesDeclarationDocument
        ? "sales-declaration"
        : activeQualityDocumentTab;

  useEffect(() => {
    if (!result) return;
    const rawGroups = result.inspection?.measurementGroups;
    if (rawGroups && typeof rawGroups === "object" && !Array.isArray(rawGroups)) {
      const src = rawGroups as Record<string, unknown>;
      setMeasurements((prev) => ({
        quality: stringifyGroup(src.quality) || prev.quality,
        size: stringifyGroup(src.size) || prev.size,
        concentration: stringifyGroup(src.concentration) || prev.concentration,
      }));
    }
  }, [result?.requestId, result?.inspection?.id]);

  // Submit preconditions mirror the canonical inspection UI: assay groups plus evidence.
  const missingGroups = useMemo(
    () => GROUP_KEYS.filter((key) => !measurements[key].trim()),
    [measurements],
  );
  const hasEvidence = evidenceRows.length > 0;
  const readyToSubmit = missingGroups.length === 0 && hasEvidence;
  const documentStatusMeta = getQualityDocumentStatusMeta(
    request?.resultOutcome,
    request?.issuanceStatus,
    lang,
  );
  const concessionProject = detail?.concessionProject ?? null;
  const concessionSpatial = useMemo(
    () =>
      detail?.concessionProject
        ? getConcessionSpatialSnapshot(detail.concessionProject)
        : null,
    [detail?.concessionProject],
  );

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "detail-route"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "result-route"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "signed-result-route"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "evidence"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "letter"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/production/sales-declarations/rows"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests/inbox", "overview"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests/execution-inbox", "overview"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-templates/active"] }),
    ]);
  };

  const reviewMutation = useMutation({
    mutationFn: async (decision: Decision) => {
      if (!request) throw new Error(labels.requestMissing.lo);
      const body =
        decision === "accept"
          ? {
              decision,
              expectedVersion: request.lockVersion,
              assignedOfficerUserId: currentUserId(),
            }
          : {
              decision,
              expectedVersion: request.lockVersion,
              reason: reason.trim(),
              fieldPaths:
                decision === "request_changes"
                  ? [{ path: "proposedScheduledStart", message: reason.trim() }]
                  : undefined,
            };
      const res = await apiRequest("POST", `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/review`, body);
      return res.json();
    },
    onSuccess: async () => {
      toast({ title: textFor(labels.actionDone, lang), variant: "success" as any });
      await invalidate();
    },
    onError: (error) => {
      toast({ title: textFor(labels.actionFailed, lang), description: errMsg(error), variant: "destructive" as any });
    },
  });

  const startMutation = useMutation({
    mutationFn: async () => {
      if (!canExecuteInspection) throw new Error(textFor(labels.executeNotGranted, lang));
      if (!canStartInspection) throw new Error(textFor(labels.templateMissing, lang));
      const res = await apiRequest("POST", `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/start-inspection`);
      return res.json();
    },
    onSuccess: async () => {
      toast({ title: textFor(labels.actionDone, lang), variant: "success" as any });
      await invalidate();
    },
    onError: (error) => {
      toast({ title: textFor(labels.actionFailed, lang), description: errMsg(error), variant: "destructive" as any });
    },
  });

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PUT", `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/result-draft`, {
        items: [],
        measurementGroups: measurementObject(measurements),
      });
      return res.json();
    },
    onSuccess: async () => {
      toast({ title: textFor(labels.actionDone, lang), variant: "success" as any });
      await invalidate();
    },
    onError: (error) => {
      toast({ title: textFor(labels.actionFailed, lang), description: errMsg(error), variant: "destructive" as any });
    },
  });

  const uploadEvidenceMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!canExecuteInspection) throw new Error(textFor(labels.executeNotGranted, lang));
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/quality-inspection-requests/${encodeURIComponent(requestId)}/evidence`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) throw new ApiError(res.status, (await res.text()) || res.statusText);
      const body = await res.json();
      return (body?.data ?? body) as EvidenceView;
    },
    onSuccess: async () => {
      toast({ title: textFor(labels.evidenceUploadOk, lang), variant: "success" as any });
      await queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "evidence"] });
    },
    onError: (error) => {
      toast({ title: textFor(labels.actionFailed, lang), description: errMsg(error), variant: "destructive" as any });
    },
  });

  const removeEvidenceMutation = useMutation({
    mutationFn: async (fileId: string) => {
      const res = await apiRequest("DELETE", `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/evidence/${encodeURIComponent(fileId)}`);
      return res.json();
    },
    onSuccess: async () => {
      toast({ title: textFor(labels.evidenceRemovedOk, lang), variant: "success" as any });
      await queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", requestId, "evidence"] });
    },
    onError: (error) => {
      toast({ title: textFor(labels.actionFailed, lang), description: errMsg(error), variant: "destructive" as any });
    },
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      if (!canExecuteInspection) throw new Error(textFor(labels.executeNotGranted, lang));
      if (evidenceRows.length === 0) throw new Error(textFor(labels.evidenceRequired, lang));
      // Submit saves the form first — the officer never has to press "save" as a
      // separate step, which is what made this read like two submits.
      await saveDraftMutation.mutateAsync();
      const res = await apiRequest("POST", `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/complete-inspection`);
      return res.json();
    },
    onSuccess: async () => {
      toast({ title: textFor(labels.actionDone, lang), variant: "success" as any });
      await invalidate();
    },
    onError: (error) => {
      toast({ title: textFor(labels.actionFailed, lang), description: errMsg(error), variant: "destructive" as any });
    },
  });

  const refresh = () => {
    void detailQ.refetch();
    void resultQ.refetch();
    void activeTemplateQ.refetch();
    void signedQ.refetch();
    void evidenceQ.refetch();
    void salesDeclarationQ.refetch();
  };

  const pageTitle = request?.lotNumber ? `${textFor(labels.title, lang)} · ${request.lotNumber}` : textFor(labels.title, lang);
  const busy =
    reviewMutation.isPending ||
    startMutation.isPending ||
    saveDraftMutation.isPending ||
    completeMutation.isPending ||
    uploadEvidenceMutation.isPending ||
    removeEvidenceMutation.isPending;
  const proposedAppointment = detail?.appointment ?? null;
  const canAcceptProposedAppointment = Boolean(proposedAppointment?.scheduledStart);

  const signed = signedQ.data ?? null;
  const completedAt = result?.inspection?.completedAt ?? null;
  const isSigned = signed?.signatureStatus === "signed";
  const paid = Boolean(request?.qualityPaymentOrderId ?? request?.quality_payment_order_id);

  const stages = useMemo((): StageView[] => {
    const status = request?.requestStatus ?? "";
    const rejected = status === "rejected";
    const reviewed = !["pending_review", "draft", "changes_requested"].includes(status);
    const done = status === "completed";
    const st = (cond: boolean, active: boolean): StageState => (cond ? "done" : active ? "active" : "pending");
    return [
      {
        label: "ຮັບຄຳຮ້ອງ",
        state: st(reviewed || rejected, status === "pending_review"),
        actorTitle: "ພະນັກງານຮັບຄຳຮ້ອງ",
        actorBadge: "ລະບົບ",
        description: reviewed || rejected ? "ຮັບຄຳຮ້ອງເຂົ້າລະບົບແລ້ວ" : "ລໍຖ້າກວດຮັບຄຳຮ້ອງ",
        timestamp: request?.submittedAt ?? request?.createdAt,
        icon: ClipboardCheckIcon,
      },
      {
        label: "ກວດຄຸນນະພາບ",
        state: st(done, status === "waiting_inspection" || status === "inspection_in_progress"),
        actorTitle: "ວິຊາການກວດຄຸນນະພາບ",
        actorBadge: "ຜູ້ກວດ",
        description: done ? "ບັນທຶກຜົນກວດຄຸນນະພາບແລ້ວ" : "ດຳເນີນການນັດໝາຍ ແລະ ກວດຕົວຢ່າງ",
        timestamp: completedAt ?? detail?.appointment?.scheduledStart ?? null,
        icon: RulerIcon,
      },
      {
        label: "ຊຳລະຄ່າທຳນຽມ",
        state: st(paid, done && !paid),
        actorTitle: "TaxRIS API",
        actorBadge: "API",
        description: paid ? "ຢືນຢັນການຊຳລະຄ່າກວດແລ້ວ" : "ລໍຖ້າການສ້າງ ຫຼື ຢືນຢັນລະຫັດຊຳລະ",
        timestamp: null,
        icon: CreditCardIcon,
      },
      {
        label: "ລົງນາມຜົນກວດ",
        state: st(isSigned, paid && !isSigned),
        actorTitle: "ຜູ້ມີອຳນາດລົງນາມ",
        actorBadge: "ຜູ້ລົງນາມ",
        description: isSigned ? "ຜົນກວດຖືກລົງນາມແລ້ວ" : "ລໍຖ້າການລົງນາມຜົນກວດຫຼັງຊຳລະ",
        timestamp: signed?.signedAt ?? null,
        icon: PenLineIcon,
      },
      {
        label: "ໃບແຈ້ງຈຳໜ່າຍ",
        state: st(request?.issuanceStatus === "issued", isSigned && request?.issuanceStatus !== "issued"),
        actorTitle: "ລະບົບໃບແຈ້ງຈຳໜ່າຍ",
        actorBadge: "ລະບົບ",
        description: request?.issuanceStatus === "issued" ? "ອອກໃບແຈ້ງຈຳໜ່າຍແລ້ວ" : "ລໍຖ້າສົ່ງຕໍ່ໄປຂັ້ນຕອນຈຳໜ່າຍ",
        timestamp: signed?.signedAt ?? null,
        icon: FileTextIcon,
      },
    ];
  }, [
    request?.requestStatus,
    request?.issuanceStatus,
    request?.submittedAt,
    request?.createdAt,
    detail?.appointment?.scheduledStart,
    completedAt,
    paid,
    isSigned,
    signed?.signedAt,
  ]);

  // Reuse the queries the page already has instead of re-fetching all three.
  const letterData = useMemo(() => {
    if (!detail) return null;
    return buildQualityResultLetterData(detail as any, result as any, signed as any);
  }, [detail, result, signed]);

  const documentHref = `/mineral-quality-control/quality/${encodeURIComponent(requestId)}/document`;

  return (
    <div
      data-testid="quality-inspection-detail-page"
      className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]"
    >
      <div className="sticky top-[64px] pt-[6px] z-[60] backdrop-blur-sm flex flex-col gap-1 pb-1 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1 w-full pt-0 pb-0 mt-[2px] mb-[2px]">
          <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
            <span>ໜ້າຫຼັກ</span>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <button
              type="button"
              onClick={() => setLocation("/mineral-quality-control")}
              className="hover:text-[#4f46e5]"
            >
              ກວດຄຸນນະພາບແຮ່ທາດ
            </button>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span className="text-[#4f46e5] font-medium">
              ລາຍລະອຽດການກວດ
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Button
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:border-[#4f46e5] hover:bg-[#f8faff] hover:text-[#4f46e5] dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:hover:bg-[#1e2235]"
              onClick={() => setLocation("/mineral-quality-control")}
              aria-label={textFor(labels.back, lang)}
            >
              <ArrowLeftIcon className="size-5" />
            </Button>
            <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] text-base sm:text-[24px] leading-[1.334] dark:text-white">
              {pageTitle}
            </h1>
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2 rounded-lg border-[#e2e8f0] bg-white text-[#4f46e5] hover:bg-[#eef2ff] dark:border-[#2d3348] dark:bg-[#1a1d2e]"
              onClick={refresh}
            >
              <RefreshCwIcon className="size-4" />
              {textFor(labels.refresh, lang)}
            </Button>
          </div>
        </div>
      </div>

      {detailQ.isLoading ? (
        <LoadingState lang={lang} />
      ) : detailQ.isError || !request ? (
        <ErrorState lang={lang} />
      ) : (
        <div className="flex flex-col gap-6 p-3 sm:p-6" data-testid="quality-inspection-detail-route">
          <div
            data-testid="quality-inspection-detail-top-card"
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex min-w-0 flex-col gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-lg bg-[#eef2ff] px-2.5 py-0.5 text-xs font-medium text-[#4f46e5]">
                  ລະຫັດຄຳຮ້ອງ: {request.id}
                </span>
                <StatusBadge status={request.requestStatus} lang={lang} />
              </div>
              <h2 className="font-bold text-[#202020] text-base sm:text-lg leading-snug dark:text-white">
                {request.lotNumber || request.id}
              </h2>
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748b] dark:text-[#94a3b8]">
                <FileTextIcon className="h-3.5 w-3.5 shrink-0" />
                {fmtDate(request.submittedAt ?? request.createdAt)}
                <span className="text-[#cbd5e1]">|</span>
                {detail?.company?.name || `#${request.companyId}`}
                <span className="text-[#cbd5e1]">|</span>
                {request.mineralNormalized || "—"}
                <span className="text-[#cbd5e1]">|</span>
                {fmtQty(request.requestedQuantity, request.unit)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
              <p className="text-[10px] uppercase tracking-wide text-[#94a3b8]">
                ສະຖານະປັດຈຸບັນ
              </p>
              <span className="text-sm font-bold text-[#4f46e5]">
                {statusMeta[request.requestStatus]?.lo ?? request.requestStatus}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <QualityMetricCard
              icon={<ClipboardCheckIcon className="size-5" />}
              label={textFor(labels.status, lang)}
              value={statusMeta[request.requestStatus]?.lo ?? request.requestStatus}
            />
            <QualityMetricCard
              icon={<RulerIcon className="size-5" />}
              label={textFor(labels.quantity, lang)}
              value={fmtQty(request.requestedQuantity, request.unit)}
            />
            <QualityMetricCard
              icon={<FileTextIcon className="size-5" />}
              label="ຜົນກວດ / ເອກະສານ"
              value={documentStatusMeta.label}
              tone={documentStatusMeta.tone}
              hint={documentStatusMeta.hint}
            />
          </div>

          <div className="flex flex-col lg:flex-row gap-6">
            <main className="flex-1 flex flex-col gap-6 min-w-0">
              <Card className="rounded-lg border border-[#dbe4f0] bg-white p-4 shadow-none dark:border-[#2d3348] dark:bg-[#1a1d2e]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-[#94a3b8]">{textFor(labels.overview, lang)}</p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-950 dark:text-white">
                      {request.lotNumber || request.id}
                    </h2>
                  </div>
                  <StatusBadge status={request.requestStatus} lang={lang} />
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field
                    label={textFor(labels.company, lang)}
                    value={detail?.company?.name || `#${request.companyId}`}
                  />
                  <Field label={textFor(labels.mineral, lang)} value={request.mineralNormalized || "—"} />
                  <Field label={textFor(labels.quantity, lang)} value={fmtQty(request.requestedQuantity, request.unit)} />
                  <Field label={textFor(labels.route, lang)} value={request.route || "—"} />
                  <Field label={textFor(labels.destination, lang)} value={request.destinationCountry || "—"} />
                  <Field label={textFor(labels.buyer, lang)} value={request.buyer || "—"} />
                  <Field label={textFor(labels.appointment, lang)} value={fmtDate(detail?.appointment?.scheduledStart)} />
                  <Field label={textFor(labels.location, lang)} value={detail?.appointment?.location || "—"} />
                </div>
              </Card>

              <ConcessionLocationSection
                project={concessionProject}
                spatial={concessionSpatial}
              />

              {request.requestStatus === "pending_review" && (
                <Card className="rounded-lg border border-slate-200 bg-white p-4 shadow-none dark:border-slate-800 dark:bg-slate-950">
                  <div className="mb-4 flex items-center gap-2">
                    <ClipboardCheckIcon className="size-5 text-indigo-600" />
                    <h2 className="text-base font-semibold text-slate-950 dark:text-white">{textFor(labels.review, lang)}</h2>
                  </div>
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                    <Field label={textFor(labels.scheduledStart, lang)} value={fmtDate(proposedAppointment?.scheduledStart)} />
                    <Field label={textFor(labels.location, lang)} value={proposedAppointment?.location || "—"} />
                    <Field label={textFor(labels.status, lang)} value={proposedAppointment?.status ?? "—"} />
                  </div>
                  <div className="mt-3 space-y-1">
                    <Label>{textFor(labels.reason, lang)}</Label>
                    <Textarea value={reason} onChange={(event) => setReason(event.target.value)} className="min-h-20" placeholder="ປ້ອນລາຍລະອຽດ" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button disabled={busy || !canAcceptProposedAppointment} className="gap-2 rounded-md" onClick={() => reviewMutation.mutate("accept")}>
                      <CheckCircle2Icon className="size-4" />
                      {textFor(labels.accept, lang)}
                    </Button>
                    <Button disabled={busy} variant="outline" className="gap-2 rounded-md" onClick={() => reviewMutation.mutate("request_changes")}>
                      <RefreshCwIcon className="size-4" />
                      {textFor(labels.requestChanges, lang)}
                    </Button>
                    <Button disabled={busy} variant="destructive" className="gap-2 rounded-md" onClick={() => reviewMutation.mutate("reject")}>
                      <XCircleIcon className="size-4" />
                      {textFor(labels.reject, lang)}
                    </Button>
                  </div>
                </Card>
              )}

              {!canExecuteInspection && executableStatus && (
                <div
                  className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-200"
                  data-testid="qi-execute-not-granted"
                >
                  {textFor(labels.executeNotGranted, lang)}
                </div>
              )}

              {/* ── Start gate: nothing to fill in until the inspection is open ── */}
              {request.requestStatus === "waiting_inspection" && (
                <Card className="rounded-lg border border-slate-200 bg-white p-4 shadow-none dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                        {textFor(labels.start, lang)}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {templateLoading
                          ? textFor(labels.templateLoading, lang)
                          : !templateSource
                            ? (
                                <span data-testid="quality-inspection-template-missing">
                                  {textFor(labels.templateMissing, lang)}
                                </span>
                              )
                            : "ກົດເລີ່ມກວດເພື່ອເປີດການບັນທຶກຜົນ"}
                      </p>
                    </div>
                    {canExecuteInspection && (
                      <Button disabled={busy || !canStartInspection} className="gap-2 rounded-md" onClick={() => startMutation.mutate()}>
                        <ClipboardCheckIcon className="size-4" />
                        {textFor(labels.start, lang)}
                      </Button>
                    )}
                  </div>
                </Card>
              )}

              {/* ── Visible execution cards: only while an inspection is actually open ── */}
              {inProgress && (
                <>
                  <StepCard
                    step={1}
                    title="ຄ່າວັດແທກ 3 ກຸ່ມ"
                    hint="ຕ້ອງໃສ່ໃຫ້ຄົບທັງ 3 ກຸ່ມ ຈຶ່ງຈະສົ່ງຜົນໄດ້"
                    icon={<RulerIcon className="size-4 text-indigo-600" />}
                    done={missingGroups.length === 0}
                    testId="qi-step-measurements"
                  >
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                      {GROUP_KEYS.map((key) => (
                        <div
                          key={key}
                          className={cn(
                            "rounded-md border p-3",
                            measurements[key].trim()
                              ? "border-slate-200 dark:border-slate-800"
                              : "border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/10",
                          )}
                        >
                          <Label>{textFor(labels[key], lang)}</Label>
                          <Input
                            value={measurements[key]}
                            onChange={(event) => setMeasurements((prev) => ({ ...prev, [key]: event.target.value }))}
                            placeholder={textFor(labels.value, lang)}
                            className="mt-2 h-9 rounded-md"
                          />
                        </div>
                      ))}
                    </div>
                  </StepCard>

                  <StepCard
                    step={2}
                    title={textFor(labels.evidence, lang)}
                    hint={textFor(labels.evidenceRequired, lang)}
                    icon={<PlusIcon className="size-4 text-indigo-600" />}
                    done={hasEvidence}
                    testId="qie-evidence"
                  >
                    {canManageEvidence && (
                      <label className="mb-3 inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                        {uploadEvidenceMutation.isPending ? <Loader2Icon className="size-4 animate-spin" /> : <PlusIcon className="size-4" />}
                        {textFor(labels.uploadEvidence, lang)}
                        <input
                          type="file"
                          className="sr-only"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          disabled={uploadEvidenceMutation.isPending}
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            if (file) uploadEvidenceMutation.mutate(file);
                            event.currentTarget.value = "";
                          }}
                        />
                      </label>
                    )}
                    {evidenceQ.isLoading ? (
                      <p className="text-sm text-slate-500">{textFor(labels.loading, lang)}</p>
                    ) : evidenceRows.length === 0 ? (
                      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                        {textFor(labels.evidenceEmpty, lang)} · {textFor(labels.evidenceRequired, lang)}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {evidenceRows.map((file) => {
                          const evidencePreviewHref = `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/evidence/${encodeURIComponent(file.id)}/download?preview=1`;
                          const evidenceDownloadHref = `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/evidence/${encodeURIComponent(file.id)}/download`;
                          const evidenceLabel = file.filename || file.id;

                          return (
                            <div key={file.id} className="flex flex-col gap-2 rounded-md border border-slate-200 p-3 text-sm dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <a
                                  href={evidencePreviewHref}
                                  target="_blank"
                                  rel="noreferrer"
                                  data-testid={`qie-evidence-preview-${file.id}`}
                                  aria-label={`ເປີດເບິ່ງ ${evidenceLabel}`}
                                  title="ເປີດເບິ່ງ"
                                  className="inline-flex max-w-full items-center gap-2 truncate font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                                >
                                  <EyeIcon className="size-4 shrink-0" />
                                  <span className="truncate">{evidenceLabel}</span>
                                </a>
                                <p className="mt-1 text-xs text-slate-500">
                                  {file.mimeType} · {fmtBytes(file.byteSize)} · {fmtDate(file.capturedAt ?? file.createdAt)}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title={textFor({ lo: "ດາວໂຫຼດ", en: "Download" }, lang)}
                                >
                                  <a
                                    href={evidenceDownloadHref}
                                    download={file.filename || undefined}
                                    data-testid={`qie-evidence-download-${file.id}`}
                                    aria-label={`${textFor({ lo: "ດາວໂຫຼດ", en: "Download" }, lang)} ${evidenceLabel}`}
                                  >
                                    <DownloadIcon className="size-4" />
                                  </a>
                                </Button>
                                {canManageEvidence && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 shrink-0"
                                    disabled={removeEvidenceMutation.isPending}
                                    onClick={() => removeEvidenceMutation.mutate(file.id)}
                                    aria-label="remove evidence"
                                  >
                                    <Trash2Icon className="size-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </StepCard>

                  {canExecuteInspection && (
                    <StepCard
                      step={3}
                      title={textFor(labels.complete, lang)}
                      hint="ການສົ່ງຜົນຈະບັນທຶກຟອມໃຫ້ອັດຕະໂນມັດ — ບໍ່ຕ້ອງກົດບັນທຶກກ່ອນ"
                      icon={<SendIcon className="size-4 text-indigo-600" />}
                      className={cn(readyToSubmit && "border-emerald-200 dark:border-emerald-900/40")}
                      testId="qi-step-submit"
                    >
                      <ul className="space-y-1.5" data-testid="qi-submit-requirements">
                        <Requirement
                          ok={missingGroups.length === 0}
                          label={
                            missingGroups.length === 0
                              ? "ໃສ່ຄ່າວັດແທກຄົບ 3 ກຸ່ມແລ້ວ"
                              : `ຍັງຂາດຄ່າວັດແທກ ${missingGroups.length} ກຸ່ມ`
                          }
                        />
                        <Requirement
                          ok={hasEvidence}
                          label={hasEvidence ? `ແນບຫຼັກຖານແລ້ວ ${evidenceRows.length} ໄຟລ໌` : "ຍັງບໍ່ໄດ້ແນບຫຼັກຖານ"}
                        />
                      </ul>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <Button
                          disabled={busy || !readyToSubmit}
                          className="gap-2 rounded-md"
                          onClick={() => completeMutation.mutate()}
                          data-testid="button-complete-inspection"
                        >
                          {completeMutation.isPending ? <Loader2Icon className="size-4 animate-spin" /> : <SendIcon className="size-4" />}
                          {textFor(labels.complete, lang)}
                        </Button>
                        <Button
                          disabled={busy}
                          variant="ghost"
                          size="sm"
                          className="gap-2 rounded-md text-slate-500"
                          onClick={() => saveDraftMutation.mutate()}
                        >
                          <SaveIcon className="size-4" />
                          {textFor(labels.saveDraft, lang)}
                        </Button>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        ຫຼັງສົ່ງຜົນ: ລະບົບຈະອອກໃບແຈ້ງຄ່າທຳນຽມ → ຊຳລະ → ລົງນາມອັດຕະໂນມັດ → ອອກໃບແຈ້ງຈຳໜ່າຍ
                      </p>
                    </StepCard>
                  )}
                </>
              )}

              {(showSalesDeclarationDocument || showQualityResultDocument) && (
                <Card
                  className="overflow-hidden rounded-xl border border-[#deddff] bg-white shadow-sm dark:border-slate-800 dark:bg-[#1a1d2e]"
                  data-testid="quality-document-tabs"
                >
                  <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-2">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/40">
                        <FileTextIcon className="size-4 text-indigo-600 dark:text-indigo-300" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                          ເອກະສານກວດຄຸນນະພາບແຮ່ທາດ
                        </h3>
                        <p className="text-xs text-slate-500">
                          ເບິ່ງໜັງສືແຈ້ງຈຳໜ່າຍ ແລະ ໃບຢັ້ງຢືນຜົນກວດໃນຊຸດເອກະສານດຽວ
                        </p>
                      </div>
                    </div>
                    {flow03CalculationId ? (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="gap-2 rounded-md border-[#c7d2fe] text-[#4f46e5] hover:bg-[#eef2ff]"
                      >
                        <a href={`/mineral-movement-tracking/${encodeURIComponent(flow03CalculationId)}`}>
                          <FileTextIcon className="size-4" />
                          ເບິ່ງໃນການເຄື່ອນຍ້າຍ
                        </a>
                      </Button>
                    ) : null}
                  </div>
                  <div
                    className={cn(
                      "grid border-b border-slate-100 dark:border-slate-800",
                      showSalesDeclarationDocument && showQualityResultDocument
                        ? "grid-cols-2"
                        : "grid-cols-1",
                    )}
                  >
                    {showSalesDeclarationDocument ? (
                      <button
                        type="button"
                        data-testid="quality-document-tab-sales-declaration"
                        className={cn(
                          "flex min-w-0 items-center justify-center gap-2 border-b-2 px-3 py-3 text-xs font-semibold transition",
                          activeDocumentTab === "sales-declaration"
                            ? "border-[#0ea5e9] bg-[#f0f9ff] text-[#0369a1] dark:bg-sky-950/30 dark:text-sky-200"
                            : "border-transparent bg-white text-slate-500 hover:bg-slate-50 dark:bg-[#1a1d2e] dark:text-slate-400 dark:hover:bg-slate-900/40",
                        )}
                        onClick={() => setActiveQualityDocumentTab("sales-declaration")}
                      >
                        <FileTextIcon className="size-4 shrink-0" />
                        <span className="truncate whitespace-nowrap">ໜັງສືແຈ້ງຈຳໜ່າຍ</span>
                      </button>
                    ) : null}
                    {showQualityResultDocument ? (
                      <button
                        type="button"
                        data-testid="quality-document-tab-quality-result"
                        className={cn(
                          "flex min-w-0 items-center justify-center gap-2 border-b-2 px-3 py-3 text-xs font-semibold transition",
                          activeDocumentTab === "quality-result"
                            ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5] dark:bg-indigo-950/30 dark:text-indigo-200"
                            : "border-transparent bg-white text-slate-500 hover:bg-slate-50 dark:bg-[#1a1d2e] dark:text-slate-400 dark:hover:bg-slate-900/40",
                        )}
                        onClick={() => setActiveQualityDocumentTab("quality-result")}
                      >
                        <FileTextIcon className="size-4 shrink-0" />
                        <span className="truncate whitespace-nowrap">
                          ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບ
                        </span>
                      </button>
                    ) : null}
                  </div>
                  {activeDocumentTab === "sales-declaration" ? (
                    salesDeclarationQ.isLoading ? (
                      <div className="flex h-40 items-center justify-center text-sm text-slate-500">
                        ກຳລັງໂຫຼດໜັງສືແຈ້ງຈຳໜ່າຍ...
                      </div>
                    ) : salesDeclarationRecord ? (
                      <>
                        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-slate-100 bg-[#f8faff] px-4 py-2.5 dark:border-slate-800 dark:bg-[#111827]">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="size-7 rounded-md border-[#e2e8f0] p-0"
                              onClick={() => setSalesDeclarationZoom((zoom) => Math.max(60, zoom - 10))}
                              disabled={salesDeclarationZoom <= 60}
                              aria-label="ຫຍໍ້"
                            >
                              <ZoomOutIcon className="size-3.5" />
                            </Button>
                            <span className="w-11 text-center text-[11px] tabular-nums text-slate-500">
                              {salesDeclarationZoom}%
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="size-7 rounded-md border-[#e2e8f0] p-0"
                              onClick={() => setSalesDeclarationZoom((zoom) => Math.min(150, zoom + 10))}
                              disabled={salesDeclarationZoom >= 150}
                              aria-label="ຂະຫຍາຍ"
                            >
                              <ZoomInIcon className="size-3.5" />
                            </Button>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-md border-[#e2e8f0] px-3 text-xs text-slate-600 hover:bg-white"
                            onClick={() => handlePrintByElementId("quality-sales-declaration-print", "ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ")}
                          >
                            <PrinterIcon className="size-3.5" />
                            ພິມ
                          </Button>
                        </div>
                        <div
                          className="max-h-[780px] overflow-auto bg-[#e8e8e8] p-6"
                          data-testid="quality-sales-declaration-viewer"
                        >
                          <div className="flex justify-center">
                            <div
                              className="origin-top"
                              style={{
                                transform: `scale(${salesDeclarationZoom / 100})`,
                                transformOrigin: "top center",
                                marginBottom:
                                  salesDeclarationZoom > 100
                                    ? `${(salesDeclarationZoom / 100 - 1) * 640}px`
                                    : undefined,
                              }}
                            >
                              <div
                                id="quality-sales-declaration-print"
                                className="mx-auto w-full bg-white shadow-md dark:bg-white"
                                style={{ maxWidth: 760 }}
                              >
                                <SalesDeclarationLetter record={salesDeclarationRecord} />
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div
                        data-testid="quality-sales-declaration-empty"
                        className="m-4 rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700"
                      >
                        ອອກໃບແຈ້ງຈຳໜ່າຍແລ້ວ ແຕ່ຍັງບໍ່ພົບແຖວເອກະສານ. ກົດໂຫຼດຄືນອີກຄັ້ງ.
                      </div>
                    )
                  ) : completedAt && letterData ? (
                    <>
                      <div className="flex flex-wrap items-center justify-end gap-2 border-b border-slate-100 bg-[#f8faff] px-4 py-2.5 dark:border-slate-800 dark:bg-[#111827]">
                        <Badge
                          variant="outline"
                          className={cn(
                            "rounded-md border px-2 py-1 text-xs",
                            request.resultOutcome === "passed"
                              ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                              : request.resultOutcome === "failed"
                                ? "border-red-200 bg-red-100 text-red-700"
                                : "border-slate-200 bg-slate-100 text-slate-700",
                          )}
                        >
                          {request.resultOutcome === "passed"
                            ? textFor(labels.passed, lang)
                            : request.resultOutcome === "failed"
                              ? textFor(labels.failed, lang)
                              : "—"}
                        </Badge>
                        <a href={documentHref} target="_blank" rel="noopener noreferrer">
                          <Button variant="outline" size="sm" className="gap-2 rounded-md" data-testid="button-open-qi-document">
                            <MaximizeIcon className="size-4" />
                            ເປີດເຕັມຈໍ
                          </Button>
                        </a>
                      </div>
                      <div
                        className="max-h-[780px] overflow-auto bg-[#e8e8e8] p-6"
                        data-testid="qi-signed-document"
                      >
                        <div
                          className="mx-auto w-full bg-white p-10 shadow-md dark:bg-white"
                          style={{ maxWidth: 760 }}
                        >
                          <QualityResultLetter data={letterData} zoom={100} />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div
                      className="m-4 rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700"
                    >
                      ເອກະສານຈະສະແດງຫຼັງການກວດສຳເລັດ
                    </div>
                  )}
                </Card>
              )}
            </main>

            <div className="w-full lg:w-[380px] flex flex-col gap-6">
              <StageRail stages={stages} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function stringifyGroup(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value as Record<string, unknown>;
  if (typeof record.value === "string") return record.value;
  return Object.entries(record)
    .map(([key, val]) => `${key}: ${String(val ?? "")}`)
    .join(", ");
}

export default QualityInspectionDetailRoutePage;
