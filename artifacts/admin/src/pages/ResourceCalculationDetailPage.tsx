import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { formatCertRef } from "@/lib/formatCertRef";
import { formatLaoDate } from "@/lib/datetime";
import { formatNumber as fmtNum } from "@/lib/utils";
import { vehiclePlateTextClassName } from "@/lib/vehiclePlateText";
import {
  ArrowLeftIcon,
  HeartIcon,
  SendIcon,
  DownloadIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  UploadCloudIcon,
  PaperclipIcon,
  XIcon,
  CheckIcon,
  XCircleIcon,
  FileTextIcon,
  MaximizeIcon,
  TruckIcon,
  ZoomInIcon,
  ZoomOutIcon,
  PrinterIcon,
  CopyIcon,
  ExternalLinkIcon,
  QrCodeIcon,
} from "lucide-react";
import { handlePrintByElementId } from "@/lib/printUtils";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
  getCalculationDocumentNumbers,
  sanitizeDocumentNumberForFilename,
} from "@/lib/documentNumber";
import { Link, useRoute, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  getCalculationById,
  advanceWorkflowStep,
  rejectWorkflowStep,
  cancelCalculation,
  updateCalculation,
  isResourceCalculationWorkflow,
  syncWorkflowStepsWithDefinition,
  previewTaxRisSandboxPayload,
  listTaxRisSandboxRecords,
  sendTaxRisSandboxDebt,
  pollTaxRisSandboxStatus,
  pingTaxRisGateway,
  previewTaxRisGatewayBarcode,
  createTaxRisGatewayBarcode,
  refreshTaxrisPayment,
  settleCalculationAfterPayment,
  createTaxrisQrPaymentSession,
  fetchMasterRef,
  attachSignedDocumentToStep,
  removeSignedDocumentFromStep,
  stepHasSignedDocument,
  stepRequiresSignedDocument,
  stepHasCommitmentNotice,
  stepRequiresCommitmentNotice,
  isCommitmentApprovalAction,
  isStepDefaultRequiresCommitmentNotice,
  MissingSignedDocumentError,
  taxrisGatewayCdHint,
  type SavedCalculation,
  type TaxRisSandboxPayloadPreview,
  type TaxRisSandboxRecord,
  type TaxRisGatewayResult,
  type TaxRisGatewayBarcodePreview,
  type TaxRisGatewayCreateResponse,
  type TaxRisQrPaymentSession,
  type MasterRef,
  type WorkflowStep,
} from "@/lib/calculationStore";
import {
  notifyCalculationApproved,
  notifyCalculationRejected,
  notifyWorkflowStep,
} from "@/lib/notifications";
import ResourceCalcLetter from "@/components/ResourceCalcLetter";
import IssueCertificate from "@/components/certificate/IssueCertificate";
import { SignedDocumentSection } from "@/components/SignedDocumentSection";
import { CommitmentNoticeViewer } from "@/components/CommitmentNoticeViewer";
import { SignedCertUploadModal } from "@/components/SignedCertUploadModal";
import { ApprovalOtpDialog } from "@/components/approval/ApprovalOtpDialog";
import { useApprovalSignoff } from "@/hooks/useApprovalSignoff";
import {
  SalesDeclarationLetter,
  type SalesDeclarationLetterRecord,
} from "@/components/SalesDeclarationLetter";
import RealQrCode from "@/components/RealQrCode";
import { EmbeddedMovementCertificatePanel } from "@/pages/EPermitPage";

interface Comment {
  id: number;
  name: string;
  avatar: string;
  text: string;
  likes: number;
  liked: boolean;
  timestamp: string;
}

const initialComments: Comment[] = [];
const SHOW_TAXRIS_SANDBOX = false;
const SHOW_TAXRIS_GATEWAY = true;

/**
 * Apply the TaxRIS pass-through sanitizers to a raw mapped barcode payload so the
 * gateway accepts it: MIN_TP / MIN_TRAIN_ST default to "02" when blank (CD 314),
 * the id fields MIN_SAL_NO / MIN_BY_AGMT_NO must be alphanumeric and MIN_BY_CO_NM
 * ASCII (Lao text or "/" → CD 003). Shared by the gateway-card preview and the
 * "ສົ່ງໄປ TaxRIS" one-click create. Placeholders — real correctness pending
 * TaxRIS master codes. (isolated 2026-06-16; barcode N261090000379 created.)
 */
function buildSanitizedGatewayPayload(
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const ascii = (v: unknown) =>
    String(v ?? "")
      .replace(/[^\x20-\x7E]/g, "")
      .trim();
  const alnum = (v: unknown) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "");
  const mineralList = Array.isArray(raw.MineralList)
    ? (raw.MineralList as Array<Record<string, unknown>>).map((m) => ({
        ...m,
        MIN_TP: String(m?.MIN_TP ?? "").trim() || "02",
      }))
    : raw.MineralList;
  return {
    ...raw,
    MIN_SAL_NO: alnum(raw.MIN_SAL_NO) || "1",
    MIN_BY_AGMT_NO: alnum(raw.MIN_BY_AGMT_NO),
    MIN_BY_CO_NM: ascii(raw.MIN_BY_CO_NM),
    MIN_TRAIN_ST: String(raw.MIN_TRAIN_ST ?? "").trim() || "02",
    MineralList: mineralList,
  };
}

// File-size formatter for the uploaded-file row in the orange-zone
// upload UI. Picks the largest unit that keeps the number readable
// (KB / MB / GB) and rounds to 1 decimal. Falls back to "—" when the
// upstream record doesn't carry sizeBytes (older records).
function formatBytes(bytes: number | undefined | null): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)}KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)}MB`;
  const gb = mb / 1024;
  return `${gb < 10 ? gb.toFixed(1) : Math.round(gb)}GB`;
}

const CALC_WF_META = [
  {
    fromDept: "ກົມທໍລະນີ ແລະ ຊ່ວຍ",
    fromDeptEn: "Dept. of Geology & Minerals",
    toDept: "ສ່ວນຮັບເອກະສານ",
    toDeptEn: "Document Reception",
  },
  {
    fromDept: "ກົມທໍລະນີ ແລະ ຊ່ວຍ",
    fromDeptEn: "Dept. of Geology & Minerals",
    toDept: "ພະແນກວິຊາດ່ຳ",
    toDeptEn: "Technical Division",
  },
  {
    fromDept: "ກົມທໍລະນີ ແລະ ຊ່ວຍ",
    fromDeptEn: "Dept. of Geology & Minerals",
    toDept: "ຫ້ວຫານ້ຳກົມ",
    toDeptEn: "Director General",
  },
  {
    fromDept: "ກະຊວງການເງິນ",
    fromDeptEn: "Ministry of Finance",
    toDept: "ກົ່ມຊັບສິນ",
    toDeptEn: "Dept. of Assets",
  },
  {
    fromDept: "ກະຊວງການເງິນ",
    fromDeptEn: "Ministry of Finance",
    toDept: "ອະນຸມັດ & ອອກໃບ",
    toDeptEn: "Approval & Issuance",
  },
];
const formatNumber = (num: number | string | null | undefined): string => {
  const x = Number(String(num).replace(/,/g, ""));
  return (Number.isFinite(x) ? x : 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatTaxrisQrAmount = (
  amount: number | string | null | undefined,
  currency: string,
): string => {
  const code = String(currency || "LAK").toUpperCase();
  const digits = code === "LAK" || code === "KIP" ? 0 : 2;
  const x = Number(String(amount).replace(/,/g, ""));
  return `${(Number.isFinite(x) ? x : 0).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${code}`;
};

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

function parseQuantityValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const normalized = value.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!normalized) return null;
  const parsed = Number.parseFloat(normalized[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function getPermitQuantity(calc: SavedCalculation): number {
  return (
    parseQuantityValue(calc.quantity) ??
    parseQuantityValue(calc.items?.[0]?.quantity) ??
    0
  );
}

function getMissingAutoPermitDocs(calc: SavedCalculation | null): string[] {
  if (!calc) return ["sales_notice", "taxris_notice", "taxris_payment"];
  const missing: string[] = [];
  if ((calc.uploadedFiles || []).length === 0) {
    missing.push("sales_notice");
  }
  if (calc.taxrisStatus !== "paid" || !calc.taxrisTrackingNumber?.trim()) {
    missing.push("taxris_notice");
  }
  if (!calc.taxrisPaymentRef?.trim()) {
    missing.push("taxris_payment");
  }
  return missing;
}

function normalizePermitCalculationReference(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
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

function getPermitCalculationCandidates(permit: any): string[] {
  const docs = permit?.documents || {};
  return Array.from(
    new Set(
      [
        permit?.calculationId,
        permit?.calcRefId,
        permit?.certId,
        docs?.calcLetterId,
        docs?.calculationLetterHref,
        docs?.taxrisNoticeHref,
        docs?.obligationCertificateHref,
      ]
        .map(normalizePermitCalculationReference)
        .filter(Boolean),
    ),
  );
}

function calculatePermitMatchScore(
  permit: any,
  calcId: string,
  calc?: SavedCalculation | null,
): number {
  const target = normalizePermitCalculationReference(calcId);
  if (!target) return 0;
  if (getPermitCalculationCandidates(permit).includes(target)) return 10_000;
  if (!calc) return 0;

  let score = 0;
  const permitCompany = normalizePermitMatchText(permit?.company);
  const calcCompany = normalizePermitMatchText(calc.company);
  if (
    permitCompany &&
    calcCompany &&
    (permitCompany === calcCompany ||
      permitCompany.includes(calcCompany) ||
      calcCompany.includes(permitCompany))
  ) {
    score += 500;
  }

  const permitMineral = normalizePermitMatchText(permit?.mineral);
  const calcMineralTerms = [
    calc.mineral,
    ...(calc.items || []).flatMap((item) => [
      item.mineralLabel,
      item.mineralType,
    ]),
  ]
    .map(normalizePermitMatchText)
    .filter(Boolean);
  if (
    permitMineral &&
    calcMineralTerms.some(
      (term) =>
        permitMineral === term ||
        permitMineral.includes(term) ||
        term.includes(permitMineral),
    )
  ) {
    score += 150;
  }

  const calcDate = normalizePermitMatchDate(calc.createdAt);
  const permitDates = [
    permit?.requestDate,
    permit?.permitDate,
    permit?.createdAt,
  ]
    .map(normalizePermitMatchDate)
    .filter(Boolean);
  if (calcDate && permitDates.includes(calcDate)) score += 75;

  return score;
}

function findPermitForCalculation(
  permits: any[],
  calcId: string,
  calc?: SavedCalculation | null,
): any | null {
  const matches = permits
    .map((permit) => ({
      permit,
      score: calculatePermitMatchScore(permit, calcId, calc),
      sequence: getPermitIdSequence(permit?.id),
    }))
    .filter((entry) => entry.score >= 700)
    .sort((a, b) => b.score - a.score || b.sequence - a.sequence);
  return matches[0]?.permit || null;
}

export const ResourceCalculationDetailPage = (): JSX.Element => {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, params] = useRoute("/resource-calculation/:id");
  const { toast } = useToast();
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStep[] | null>(
    null,
  );
  const [approvalComment, setApprovalComment] = useState("");
  const [calcStatus, setCalcStatus] = useState<string>("pending");
  const [savedCalc, setSavedCalc] = useState<SavedCalculation | null>(null);
  // Originating sales declaration (ADR 0005/D1). When this calc was
  // auto-created from an approved SD, fetch that declaration so the
  // ໜັງສືແຈ້ງຈຳໜ່າຍ tab can render it as a system document instead of
  // requiring a manual upload.
  const [linkedSalesDeclaration, setLinkedSalesDeclaration] =
    useState<SalesDeclarationLetterRecord | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [selectedDocType, setSelectedDocType] = useState<string>("all");
  // Inline zoom for the document viewer — same control surface as the
  // fullscreen doc page so users get a consistent toolbar across the
  // two views. Default 100, clamped 60–150 to keep the document inside
  // the card without runaway scroll.
  const [docZoom, setDocZoom] = useState(100);
  const [docDownloading, setDocDownloading] = useState(false);

  // ── Company directory (for phone fallback) ──────────────────────────
  // The letter / certificate render `calc.companyPhone`. When the
  // calculation record was saved before the company directory had a
  // phone on file (or the picker wasn't used), the field is empty and
  // the letter prints "(-)". We resolve that by matching the saved
  // calc to the live /api/companies directory by TIN and injecting
  // phone (falling back to phone2) at render time only — the saved
  // record itself isn't mutated.
  const [companiesDirectory, setCompaniesDirectory] = useState<
    Array<{ tin?: string | number; phone?: string | number; phone2?: string | number }>
  >([]);
  useEffect(() => {
    fetch("/api/companies", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCompaniesDirectory(data);
      })
      .catch(() => {
        // Non-fatal — letter just falls back to whatever's on calc.
      });
  }, []);
  // Effective calc used by the letter / certificate / commitment
  // notice render. Only the companyPhone field is enriched; everything
  // else is the original savedCalc so persisted overrides (e.g. a
  // staff-corrected phone) still win.
  const effectiveSavedCalc = useMemo<SavedCalculation | null>(() => {
    if (!savedCalc) return null;
    if (savedCalc.companyPhone && String(savedCalc.companyPhone).trim()) {
      return savedCalc;
    }
    const tinDigits = String(savedCalc.companyTin ?? "").replace(/\D/g, "");
    if (!tinDigits) return savedCalc;
    const match = companiesDirectory.find(
      (c) => String(c.tin ?? "").replace(/\D/g, "") === tinDigits,
    );
    if (!match) return savedCalc;
    const phoneRaw =
      (match.phone != null && String(match.phone).trim()) ||
      (match.phone2 != null && String(match.phone2).trim()) ||
      "";
    if (!phoneRaw) return savedCalc;
    return { ...savedCalc, companyPhone: phoneRaw };
  }, [savedCalc, companiesDirectory]);

  const [docViewTab, setDocViewTab] = useState<
    "letter" | "salesNotice" | "invoice" | "obligation" | "movement"
  >(() => {
    if (typeof window === "undefined") return "letter";
    return new URLSearchParams(window.location.search).get("tab") ===
      "movement"
      ? "movement"
      : "letter";
  });
  const [docViewMode, setDocViewMode] = useState<"system" | "signed">("system");
  const [taxrisSent, setTaxrisSent] = useState(false);
  const [taxrisPaid, setTaxrisPaid] = useState(false);
  const [taxrisSending, setTaxrisSending] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState<string | null>(null);
  const [simulatingPayment, setSimulatingPayment] = useState(false);
  const [manualTaxrisPaymentRef, setManualTaxrisPaymentRef] = useState("");
  const [recordingTaxrisPayment, setRecordingTaxrisPayment] = useState(false);
  const [taxrisQrPayment, setTaxrisQrPayment] =
    useState<TaxRisQrPaymentSession | null>(null);
  const [taxrisQrLoading, setTaxrisQrLoading] = useState(false);
  const [taxrisSandboxHsCode, setTaxrisSandboxHsCode] = useState("");
  const [taxrisSandboxLicense, setTaxrisSandboxLicense] = useState("");
  const [taxrisSandboxExchangeRate, setTaxrisSandboxExchangeRate] =
    useState("21000");
  const [taxrisSandboxPreview, setTaxrisSandboxPreview] =
    useState<TaxRisSandboxPayloadPreview | null>(null);
  const [taxrisSandboxRecords, setTaxrisSandboxRecords] = useState<
    TaxRisSandboxRecord[]
  >([]);
  const [taxrisSandboxLoading, setTaxrisSandboxLoading] = useState(false);
  const [taxrisSandboxSending, setTaxrisSandboxSending] = useState(false);
  const [taxrisSandboxPolling, setTaxrisSandboxPolling] = useState(false);
  const [taxrisGwPinging, setTaxrisGwPinging] = useState(false);
  const [taxrisGwLoading, setTaxrisGwLoading] = useState(false);
  const [taxrisGwSending, setTaxrisGwSending] = useState(false);
  const [taxrisGwPreview, setTaxrisGwPreview] =
    useState<TaxRisGatewayBarcodePreview | null>(null);
  const [taxrisGwPayloadText, setTaxrisGwPayloadText] = useState("");
  const [taxrisGwResult, setTaxrisGwResult] =
    useState<TaxRisGatewayCreateResponse | null>(null);
  const [taxrisGwPingResult, setTaxrisGwPingResult] =
    useState<TaxRisGatewayResult | null>(null);
  const [taxrisGwForce, setTaxrisGwForce] = useState(false);
  const [gwCountries, setGwCountries] = useState<MasterRef[]>([]);
  const [gwCheckpoints, setGwCheckpoints] = useState<MasterRef[]>([]);
  const [gwStations, setGwStations] = useState<MasterRef[]>([]);
  const [gwTransports, setGwTransports] = useState<MasterRef[]>([]);
  const [relatedPermitStatus, setRelatedPermitStatus] = useState<string | null>(
    null,
  );
  const [relatedPermitId, setRelatedPermitId] = useState<string | null>(null);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  // Signed-cert upload modal: opens when staff uploads the signed/stamped
  // ໃບຢັ້ງຢືນ on the OBL step so they can capture the hand-written ເລກທີ
  // and ວັນທີ that ended up on the printed document.
  const [signedCertModalOpen, setSignedCertModalOpen] = useState(false);
  const [pendingSignedFile, setPendingSignedFile] = useState<File | null>(null);

  const [showPermitModal, setShowPermitModal] = useState(false);
  const [permitForm, setPermitForm] = useState({
    plate: "",
    driver: "",
    driverLicense: "",
    origin: "",
    destination: "",
    quotaRef: "",
  });

  // Auto-prefill the permit form from the saved calculation when the modal
  // opens. All values came from the OCR pass on the create page (origin/
  // export checkpoint) or the transport-prefill carrier (plate/driver) and
  // are saved on the calc record — pulling them in here lets the user
  // submit the permit without retyping anything they already entered.
  // The user can still edit every field; this only seeds the initial values.
  useEffect(() => {
    if (!showPermitModal || !savedCalc) return;
    const originParts = [
      savedCalc.originVillage,
      savedCalc.originDistrict,
      savedCalc.originProvince,
    ].filter((s): s is string => Boolean(s?.trim()));
    const originText =
      originParts.length > 0
        ? originParts.join(", ")
        : savedCalc.transportPrefill?.origin ||
          savedCalc.companyAddress ||
          "";
    const destinationText =
      savedCalc.exportCheckpoint ||
      savedCalc.destinationCountry ||
      savedCalc.transportPrefill?.destination ||
      "";
    const quotaRefText =
      savedCalc.items?.[0]?.contractNumber ||
      savedCalc.documentNumber ||
      "";
    setPermitForm((prev) => ({
      plate: prev.plate || savedCalc.transportPrefill?.plate || "",
      driver: prev.driver || savedCalc.transportPrefill?.driver || "",
      driverLicense:
        prev.driverLicense || savedCalc.transportPrefill?.driverLicense || "",
      origin: prev.origin || originText,
      destination: prev.destination || destinationText,
      quotaRef: prev.quotaRef || quotaRefText,
    }));
  }, [showPermitModal, savedCalc]);

  const [submittingPermit, setSubmittingPermit] = useState(false);

  const [signedDocUploading, setSignedDocUploading] = useState(false);
  const [signedDocRemoving, setSignedDocRemoving] = useState(false);
  // Preview overlay for the uploaded signed scan — opens a fullscreen
  // modal showing the file (PDF → iframe, image → <img>) so the
  // approver can recheck before clicking Approve/Reject.
  const [signedDocPreviewOpen, setSignedDocPreviewOpen] = useState(false);
  // Hidden file input for the header-level "Upload signed scan" button.
  // The sidebar SignedDocumentSection already uses its own input — we add
  // a separate ref so the header trigger works independently.
  const headerSignedDocInputRef = useRef<HTMLInputElement | null>(null);

  // System-user directory used to hydrate per-step avatars on the
  // workflow timeline. We only need the (email/id, profileImage, name)
  // tuple — fetched once when the page mounts and looked up per step.
  const [systemUsersList, setSystemUsersList] = useState<
    Array<{
      id?: string | number;
      email?: string;
      name?: string;
      profileImage?: string;
    }>
  >([]);
  useEffect(() => {
    fetch("/api/system-users", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!Array.isArray(data)) {
          setSystemUsersList([]);
          return;
        }
        setSystemUsersList(
          data.map((u) => ({
            id: u.id,
            email: u.email,
            name: u.name,
            profileImage: u.profile_image || u.profileImage || undefined,
          })),
        );
      })
      .catch((err) => {
        // Page still works without avatars, but a silent failure makes
        // "why are all approvers showing the placeholder face?" hard to
        // diagnose. Surface it in the console for the dev/ops loop.
        console.error(
          "Failed to load /api/system-users for workflow avatars:",
          err,
        );
        setSystemUsersList([]);
      });
  }, []);

  // Pull the originating sales declaration when this calc carries a
  // salesDeclarationId (auto-created from an approved SD). Reuses the
  // list-rows endpoint the SD detail page reads, then maps the row into
  // the SalesDeclarationLetter record shape so the salesNotice tab can
  // render it as a system document. Cleared when the calc has no link.
  useEffect(() => {
    const sdId = savedCalc?.salesDeclarationId;
    if (!sdId) {
      setLinkedSalesDeclaration(null);
      return;
    }
    let cancelled = false;
    fetch("/api/production/sales-declarations/rows", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        const rows: any[] = json?.data ?? [];
        const row = rows.find((r) => String(r.id) === String(sdId));
        if (!row) {
          setLinkedSalesDeclaration(null);
          return;
        }
        setLinkedSalesDeclaration({
          docNumber:
            row.docNumber || `MSD-${String(row.id).padStart(6, "0")}`,
          issueDate: row.issueDate || row.createdAt || row.saleDate || null,
          saleDate: row.saleDate || null,
          companyName: row.companyName || null,
          companyTin: row.companyTin || row.tin || null,
          mineralName: row.mineralType || null,
          mineralEn: row.mineralEn || null,
          hsCode: row.hsCode || null,
          productType: row.productType || null,
          grade: row.grade || null,
          volume: row.volume ?? null,
          unit: row.unit || "ໂຕນ",
          price: row.price ?? null,
          totalValue: row.totalValue ?? null,
          miningLicenseId: row.miningLicenseId || null,
          contractNo: row.contractNo || null,
          contractDate: row.contractDate || null,
          buyerName: row.buyerName || null,
          buyerType: (row.buyerType as any) || null,
          destinationCountry: row.destinationCountry || null,
          customsOffice: row.customsOffice || null,
          transportMode: row.transportMode || null,
        });
      })
      .catch((err) => {
        console.warn("[ResourceCalc] linked sales declaration fetch failed", err);
      });
    return () => {
      cancelled = true;
    };
  }, [savedCalc?.salesDeclarationId]);

  // Lookup maps — used by the workflow timeline to find an avatar by
  // email / user-id / name. Lower-case email is the canonical key.
  const userPhotoByEmail = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of systemUsersList) {
      if (u.email && u.profileImage) {
        m.set(String(u.email).toLowerCase(), u.profileImage);
      }
    }
    return m;
  }, [systemUsersList]);
  const userPhotoById = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of systemUsersList) {
      if (u.id != null && u.profileImage) {
        m.set(String(u.id), u.profileImage);
      }
    }
    return m;
  }, [systemUsersList]);
  const userPhotoByName = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of systemUsersList) {
      if (u.name && u.profileImage) {
        m.set(String(u.name).trim().toLowerCase(), u.profileImage);
      }
    }
    return m;
  }, [systemUsersList]);

  const calcId = params?.id ? decodeURIComponent(params.id) : null;
  const calcName =
    savedCalc?.items?.[0]?.contractNumber ||
    savedCalc?.documentNumber ||
    calcId ||
    "-";

  useEffect(() => {
    if (calcId) {
      getCalculationById(calcId).then((calc) => {
        if (calc) {
          setSavedCalc(calc);
          if (calc.workflowSteps) {
            setWorkflowSteps(calc.workflowSteps);
          }
          setCalcStatus(calc.status);

          if (calc.taxrisBarcode || calc.taxrisTrackingNumber) {
            setTrackingNumber(
              calc.taxrisBarcode || calc.taxrisTrackingNumber || "",
            );
            setTaxrisSent(true);
          }
          if (calc.taxrisStatus === "paid") {
            setTaxrisPaid(true);
          }
        }
      });

      fetch("/api/permits", { credentials: "include" })
        .then((res) => (res.ok ? res.json() : []))
        .then((permits) => {
          if (!Array.isArray(permits)) return;
          const match = findPermitForCalculation(permits, calcId);
          setRelatedPermitStatus(match?.status || null);
          setRelatedPermitId(match?.id ? String(match.id) : null);
        })
        .catch(() => {
          setRelatedPermitStatus(null);
          setRelatedPermitId(null);
        });

      if (SHOW_TAXRIS_SANDBOX) {
        listTaxRisSandboxRecords(calcId)
          .then(setTaxrisSandboxRecords)
          .catch(() => setTaxrisSandboxRecords([]));
      } else {
        setTaxrisSandboxPreview(null);
        setTaxrisSandboxRecords([]);
      }
    }
  }, [calcId]);

  useEffect(() => {
    if (!calcId || !savedCalc) return;
    let cancelled = false;
    fetch("/api/permits", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((permits) => {
        if (cancelled || !Array.isArray(permits)) return;
        const match = findPermitForCalculation(permits, calcId, savedCalc);
        setRelatedPermitStatus(match?.status || null);
        setRelatedPermitId(match?.id ? String(match.id) : null);
      })
      .catch(() => {
        if (!cancelled) {
          setRelatedPermitStatus(null);
          setRelatedPermitId(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    calcId,
    savedCalc?.company,
    savedCalc?.createdAt,
    savedCalc?.id,
    savedCalc?.mineral,
  ]);

  useEffect(() => {
    if (!calcId || !savedCalc?.taxrisBarcode || savedCalc.taxrisStatus === "paid") {
      if (savedCalc?.taxrisStatus === "paid") setTaxrisQrPayment(null);
      return;
    }
    let cancelled = false;
    setTaxrisQrLoading(true);
    createTaxrisQrPaymentSession(calcId)
      .then((session) => {
        if (!cancelled) setTaxrisQrPayment(session);
      })
      .catch((err) => {
        if (!cancelled) {
          setTaxrisQrPayment(null);
          console.warn("[ResourceCalc] TaxRIS QR payment session failed", err);
        }
      })
      .finally(() => {
        if (!cancelled) setTaxrisQrLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [calcId, savedCalc?.taxrisBarcode, savedCalc?.taxrisStatus]);

  useEffect(() => {
    if (!calcId || !taxrisQrPayment || taxrisPaid) return;
    const timer = window.setInterval(() => {
      getCalculationById(calcId)
        .then((calc) => {
          if (!calc) return;
          setSavedCalc(calc);
          if (calc.workflowSteps) setWorkflowSteps(calc.workflowSteps);
          setCalcStatus(calc.status);
          if (calc.taxrisStatus === "paid") {
            setTaxrisPaid(true);
            setTaxrisSent(true);
            setTrackingNumber(
              calc.taxrisBarcode ||
                calc.taxrisTrackingNumber ||
                taxrisQrPayment.barcode ||
                trackingNumber,
            );
            setDocViewTab("invoice");
            setTaxrisQrPayment(null);
          }
        })
        .catch(() => {
          /* keep the visible QR; manual refresh remains available */
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [calcId, taxrisQrPayment, taxrisPaid, trackingNumber]);

  /**
   * Keep the calculation snapshot aligned to the active workflow configured in
   * /approval-workflow. Progress (completed/pending/comment/timestamps) is
   * preserved; labels, roles and step types come from the DB definition.
   */
  useEffect(() => {
    if (!savedCalc) return;
    let cancelled = false;
    (async () => {
      let syncedSteps: WorkflowStep[] | null = null;
      try {
        const res = await fetch("/api/approval-workflows", {
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const list = (await res.json()) as any[];
        const wf = Array.isArray(list)
          ? list.find(isResourceCalculationWorkflow)
          : null;
        syncedSteps = syncWorkflowStepsWithDefinition(
          savedCalc.workflowSteps,
          wf?.steps,
          savedCalc.status,
        );
      } catch {
        syncedSteps = syncWorkflowStepsWithDefinition(
          savedCalc.workflowSteps,
          undefined,
          savedCalc.status,
        );
      }
      if (cancelled || !syncedSteps) return;
      setWorkflowSteps(syncedSteps);
      if (
        JSON.stringify(savedCalc.workflowSteps || []) !==
        JSON.stringify(syncedSteps)
      ) {
        const nextCalc = { ...savedCalc, workflowSteps: syncedSteps };
        setSavedCalc(nextCalc);
        try {
          await updateCalculation(nextCalc);
        } catch (err) {
          console.warn("[ResourceCalculationDetail] workflow sync failed", err);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [savedCalc]);

  const taxrisSandboxOverrides = useMemo(
    () => ({
      hsCode: taxrisSandboxHsCode,
      licenseNumber: taxrisSandboxLicense,
      exchangeRate: taxrisSandboxExchangeRate,
    }),
    [taxrisSandboxHsCode, taxrisSandboxLicense, taxrisSandboxExchangeRate],
  );

  const latestTaxRisSandboxRecord = taxrisSandboxRecords[0] || null;

  const refreshTaxRisSandboxRecords = useCallback(async () => {
    if (!calcId) return;
    const records = await listTaxRisSandboxRecords(calcId);
    setTaxrisSandboxRecords(records);
  }, [calcId]);

  const handleTaxRisSandboxPreview = useCallback(async () => {
    if (!calcId) return;
    setTaxrisSandboxLoading(true);
    try {
      const preview = await previewTaxRisSandboxPayload(
        calcId,
        taxrisSandboxOverrides,
      );
      setTaxrisSandboxPreview(preview);
      toast({
        title: preview.ready
          ? "TaxRIS sandbox payload ພ້ອມສົ່ງ"
          : "TaxRIS sandbox payload ຍັງຂາດຂໍ້ມູນ",
        description: preview.ready
          ? `${fmtNum(preview.payload.mineral_items.length)} ລາຍການ • ${preview.payload.total_payable_usd.toLocaleString()} USD`
          : preview.missingFields.join(", "),
        variant: preview.ready ? undefined : "destructive",
      });
    } catch (err) {
      toast({
        title: "Preview TaxRIS sandbox ບໍ່ສຳເລັດ",
        description:
          err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setTaxrisSandboxLoading(false);
    }
  }, [calcId, taxrisSandboxOverrides, toast]);

  const handleTaxRisSandboxSend = useCallback(async () => {
    if (!calcId) return;
    setTaxrisSandboxSending(true);
    try {
      const result = await sendTaxRisSandboxDebt(calcId, taxrisSandboxOverrides);
      setTaxrisSandboxPreview(result);
      await refreshTaxRisSandboxRecords();
      toast({
        variant: "success",
        title: "ສົ່ງ TaxRIS sandbox ສຳເລັດ",
        description: `Record #${result.recordId}${result.status ? ` • ${result.status}` : ""}`,
      });
    } catch (err) {
      await refreshTaxRisSandboxRecords().catch(() => undefined);
      toast({
        title: "ສົ່ງ TaxRIS sandbox ບໍ່ສຳເລັດ",
        description:
          err instanceof Error ? err.message : "ກະລຸນາກວດ config/payload",
        variant: "destructive",
      });
    } finally {
      setTaxrisSandboxSending(false);
    }
  }, [calcId, refreshTaxRisSandboxRecords, taxrisSandboxOverrides, toast]);

  const handleTaxRisSandboxPoll = useCallback(async () => {
    if (!latestTaxRisSandboxRecord) return;
    if (!latestTaxRisSandboxRecord.bill_id) {
      toast({
        title: "ຍັງ poll ບໍ່ໄດ້",
        description: "TaxRIS sandbox record ນີ້ຍັງບໍ່ມີ bill_id",
        variant: "destructive",
      });
      return;
    }
    setTaxrisSandboxPolling(true);
    try {
      const result = await pollTaxRisSandboxStatus(latestTaxRisSandboxRecord.id);
      await refreshTaxRisSandboxRecords();
      toast({
        variant: "success",
        title: "Poll TaxRIS sandbox ສຳເລັດ",
        description: `Record #${result.recordId} • ${result.status}`,
      });
    } catch (err) {
      toast({
        title: "Poll TaxRIS sandbox ບໍ່ສຳເລັດ",
        description:
          err instanceof Error ? err.message : "ກະລຸນາກວດ bill_id/config",
        variant: "destructive",
      });
    } finally {
      setTaxrisSandboxPolling(false);
    }
  }, [latestTaxRisSandboxRecord, refreshTaxRisSandboxRecords, toast]);

  const handleTaxRisGatewayPing = useCallback(async () => {
    setTaxrisGwPinging(true);
    try {
      const r = await pingTaxRisGateway("barcd");
      setTaxrisGwPingResult(r);
      toast({
        variant: r.ok ? "success" : "destructive",
        title: r.ok
          ? "ເຊື່ອມຕໍ່ TaxRIS gateway ສຳເລັດ"
          : "ເຊື່ອມຕໍ່ TaxRIS gateway ບໍ່ສຳເລັດ",
        description: `CD ${r.result?.CD ?? "-"} • ${r.result?.MSG ?? r.errorMessage ?? ""} • ${r.durationMs}ms`,
      });
    } catch (err) {
      toast({
        title: "Ping TaxRIS gateway ບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setTaxrisGwPinging(false);
    }
  }, [toast]);

  const handleTaxRisGatewayPreview = useCallback(async () => {
    if (!calcId) return;
    setTaxrisGwLoading(true);
    try {
      const preview = await previewTaxRisGatewayBarcode(calcId);
      setTaxrisGwPreview(preview);
      // Shared TaxRIS pass-through sanitizers (MIN_TP / MIN_TRAIN_ST defaults,
      // alnum id fields, ascii buyer name) — see buildSanitizedGatewayPayload.
      const initialPayload = buildSanitizedGatewayPayload(preview.payload);
      setTaxrisGwPayloadText(JSON.stringify(initialPayload, null, 2));
      const stillMissing = preview.missingFields.filter(
        (f) => f !== "MIN_TRAIN_ST" && !f.endsWith(".MIN_TP"),
      );
      const itemCount = Array.isArray(initialPayload.MineralList)
        ? (initialPayload.MineralList as unknown[]).length
        : 0;
      toast({
        variant: stillMissing.length ? "destructive" : undefined,
        title: stillMissing.length
          ? "Payload ຍັງຂາດຂໍ້ມູນ (ແກ້ໄຂກ່ອນສົ່ງ)"
          : "Map payload ສຳເລັດ (ກວດ/ແກ້ໄຂກ່ອນສົ່ງ)",
        description: stillMissing.length
          ? `ຂາດ: ${stillMissing.join(", ")}`
          : `${fmtNum(itemCount)} ລາຍການແຮ່`,
      });
    } catch (err) {
      toast({
        title: "Preview TaxRIS gateway ບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setTaxrisGwLoading(false);
    }
  }, [calcId, toast]);

  const handleTaxRisGatewayCreate = useCallback(async () => {
    if (!calcId) return;
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(taxrisGwPayloadText) as Record<string, unknown>;
    } catch {
      toast({
        title: "JSON ບໍ່ຖືກຕ້ອງ",
        description: "ກວດ payload ກ່ອນສົ່ງ",
        variant: "destructive",
      });
      return;
    }
    const tin = String(payload.TIN ?? "");
    if (
      !window.confirm(
        `ສ້າງ barcode ຈິງໃນ TaxRIS ສຳລັບ TIN ${tin}?\n` +
          "ການກະທຳນີ້ສ້າງຂໍ້ມູນຈິງໃນລະບົບ TaxRIS (mutating).",
      )
    ) {
      return;
    }
    setTaxrisGwSending(true);
    try {
      const r = await createTaxRisGatewayBarcode(calcId, payload, taxrisGwForce);
      setTaxrisGwResult(r);
      if (r.ok && r.barcode && calcId) {
        // Barcode now exists → hide the gateway card + show "ລໍຖ້າຊຳລະ" without
        // a manual reload (savedCalc.taxrisBarcode drives both).
        const updated = await getCalculationById(calcId);
        if (updated) {
          setSavedCalc(updated);
          setTaxrisSent(true);
          setTrackingNumber(r.barcode);
        }
      }
      toast({
        variant: r.ok ? "success" : "destructive",
        title: r.ok
          ? `ສ້າງ barcode ສຳເລັດ: ${r.barcode ?? ""}`
          : "ສ້າງ barcode ບໍ່ສຳເລັດ",
        description: `CD ${r.result?.CD ?? "-"} • ${taxrisGatewayCdHint(r.result?.CD) ?? r.result?.MSG ?? r.errorMessage ?? ""}`,
      });
    } catch (err) {
      toast({
        title: "ສ້າງ barcode ບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setTaxrisGwSending(false);
    }
  }, [calcId, taxrisGwPayloadText, taxrisGwForce, toast]);

  useEffect(() => {
    if (!SHOW_TAXRIS_GATEWAY) return;
    let alive = true;
    void Promise.all([
      fetchMasterRef("countries"),
      fetchMasterRef("checkpoints"),
      fetchMasterRef("transport-types"),
      fetchMasterRef("stations"),
    ]).then(([c, ck, tr, st]) => {
      if (!alive) return;
      setGwCountries(c);
      setGwCheckpoints(ck);
      setGwTransports(tr);
      setGwStations(st);
    });
    return () => {
      alive = false;
    };
  }, []);

  const gwPayloadObj = useMemo<Record<string, unknown> | null>(() => {
    if (!taxrisGwPayloadText) return null;
    try {
      return JSON.parse(taxrisGwPayloadText) as Record<string, unknown>;
    } catch {
      return null;
    }
  }, [taxrisGwPayloadText]);

  // Patch a single top-level field in the editable payload JSON (used by the
  // master-data dropdowns so officers pick a code instead of hand-typing).
  const patchGwPayload = useCallback((field: string, value: string) => {
    setTaxrisGwPayloadText((prev) => {
      try {
        const obj = JSON.parse(prev) as Record<string, unknown>;
        obj[field] = value;
        return JSON.stringify(obj, null, 2);
      } catch {
        return prev;
      }
    });
  }, []);

  const hasSavedData = !!savedCalc;

  const displayId = savedCalc?.id || `#${calcId}`;
  const displayCompany =
    savedCalc?.company || "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ ຈຳກັດຜູ້ດຽວ";
  const displayCompanyEn =
    savedCalc?.companyNameEn || "AIDC TECHNOLOGY CO., LTD";
  const displayTin = savedCalc?.companyTin || "77545728300";
  const displayAddress =
    savedCalc?.companyAddress || "Phonsinouam, Sisattanak, Vientiane Capital";
  const displayPhone = savedCalc?.companyPhone || "328287258-0-00";
  const hasRelatedPermit = !!relatedPermitStatus;
  const pendingPermitStatusLabel =
    !hasRelatedPermit
      ? "ລໍຖ້າສົ່ງຂໍການເຄື່ອນຍ້າຍແຮ່ທາດ"
      : relatedPermitStatus === "pending_review"
        ? "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ"
        : relatedPermitStatus === "pending_permit"
          ? "ລໍຖ້າອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ"
          : relatedPermitStatus === "rejected"
            ? "E-Permit ປະຕິເສດຄຳຮ້ອງ"
            : relatedPermitStatus === "cancelled"
              ? "E-Permit ຍົກເລີກຄຳຮ້ອງ"
              : ["in_transit", "completed", "exported", "arrived_checkpoint"].includes(
                relatedPermitStatus || "",
              )
                ? "E-Permit ອອກໃບອະນຸຍາດແລ້ວ"
                : "ລໍຖ້າ E-Permit ດຳເນີນການ";
  const pendingPermitBadgeLabel =
    !hasRelatedPermit
      ? "ລໍຖ້າສົ່ງ E-Permit"
      : relatedPermitStatus === "pending_review"
        ? "ລໍຖ້າອະນຸມັດ"
        : relatedPermitStatus === "pending_permit"
          ? "ລໍຖ້າອອກໃບ"
          : relatedPermitStatus === "rejected"
            ? "E-Permit ປະຕິເສດ"
            : relatedPermitStatus === "cancelled"
              ? "E-Permit ຍົກເລີກ"
              : ["in_transit", "completed", "exported", "arrived_checkpoint"].includes(
                relatedPermitStatus || "",
              )
                ? "E-Permit ອອກແລ້ວ"
                : "ລໍຖ້າ E-Permit";
  // Compute pendingStepIndex up-front so status labels below can read the
  // role of the currently pending step instead of using hardcoded role text.
  const pendingStepIndex = workflowSteps
    ? workflowSteps.findIndex(
      (s) => s.statusType === "pending" || s.statusType === "active",
    )
    : -1;
  const pendingStepRoleRaw =
    pendingStepIndex >= 0 && workflowSteps
      ? workflowSteps[pendingStepIndex]?.role || ""
      : "";

  const calLetterStep = useMemo(
    () =>
      (workflowSteps ?? []).find((s) => {
        const a = s?.action || "";
        // Primary: action explicitly issues the calc / sales-notice letter.
        if (
          a.includes("ອອກໜັງສືຄິດໄລ່") ||
          a.includes("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ")
        ) {
          return true;
        }
        // Fallback: any step that already has a wet-signed upload AND is
        // not the OBL cert step. Covers admin-customised workflows where
        // the signed ໜັງສືຄິດໄລ່ lands on a generically-named "ອະນຸມັດ"
        // approval step (no document keyword in the action).
        return (
          Boolean(s?.signedDocument?.url) && !isCommitmentApprovalAction(a)
        );
      }),
    [workflowSteps],
  );
  // The "obligation certificate" workflow step — used by the "ໃບຢັ້ງຢືນ
  // ການມອບພັນທະ" tab to find the wet-signed scan a staffer uploaded.
  //
  // Lookup priority:
  //   1. `isCommitmentApprovalAction(action)` — the canonical matcher
  //      (`ມອບພັນທະ` || `ໃບຢັ້ງຢືນການມອບ`). Catches every naming variant
  //      the seed workflows emit, including the legacy "ອອກໃບຢັ້ງຢືນ
  //      ການມອບພັນທະ" and the new "ອອກໃບຢັ້ງຢືນການມອບເງິນ...".
  //   2. Old fragile substring "ອອກໃບຢັ້ງຢືນ" — kept as a safety net for
  //      any admin-customised action name that mentions ໃບຢັ້ງຢືນ but
  //      omits "ມອບ".
  //   3. Fallback: any step whose `signedDocument` exists that isn't the
  //      CAL letter step (calLetterStep already takes that one). Without
  //      this, an OBL upload that landed on a step the staff renamed
  //      ("ອະນຸມັດ", etc.) would be invisible even though the file is in
  //      the workflow data.
  const oblCertStep = useMemo(() => {
    const steps = workflowSteps ?? [];
    const byName =
      steps.find((s) => isCommitmentApprovalAction(s?.action || "")) ||
      steps.find((s) => (s?.action || "").includes("ອອກໃບຢັ້ງຢືນ"));
    if (byName) return byName;
    // Fallback: name-based match failed (admin renamed the step). Pick
    // the first step that has a signedDocument AND isn't the CAL letter
    // step (calLetterStep claims that one already). Reference equality
    // is fine here — both come out of the same `workflowSteps` array.
    return steps.find(
      (s) => Boolean(s?.signedDocument?.url) && s !== calLetterStep,
    );
  }, [workflowSteps, calLetterStep]);

  // Dev-only diagnostic — surfaced after the OBL "missing signed cert"
  // ticket on 2026-05-27 where the lookup substring missed an admin-
  // customised workflow step name. Logs once whenever workflowSteps
  // changes so the next time staff hits the same issue, the console
  // already shows which step holds which document.
  useEffect(() => {
    if (!workflowSteps?.length) return;
    /* eslint-disable no-console */
    console.groupCollapsed(
      `%c[workflow-steps] ${calcId ?? "(unknown calc)"} — ${workflowSteps.length} step(s)`,
      "color:#06c; font-weight:bold",
    );
    workflowSteps.forEach((s, i) => {
      const hasSigned = Boolean(s?.signedDocument?.url);
      const hasCommit = Boolean(s?.commitmentNotice?.url);
      console.log(
        `${i.toString().padStart(2, "0")}. action="${s?.action || "(empty)"}" | status=${s?.statusType ?? "—"} | signedDoc=${hasSigned} | commitNotice=${hasCommit} | matchesOBL=${isCommitmentApprovalAction(s?.action || "")}`,
        hasSigned ? { url: s.signedDocument?.url, fileName: s.signedDocument?.fileName } : "",
      );
    });
    console.groupEnd();
    /* eslint-enable no-console */
  }, [workflowSteps, calcId]);
  const commitmentNoticeStep = useMemo(
    () => (workflowSteps ?? []).find((s) => s?.commitmentNotice?.url),
    [workflowSteps],
  );
  const salesNoticeUrl = savedCalc?.uploadedFiles?.[0];

  // Direct-download PDF for the inline document viewer. Generates the
  // PDF from the live DOM via html2canvas + jsPDF — same engine as the
  // fullscreen doc page — so the user gets the file in one click
  // instead of bouncing through /document?tab=... first.
  // Download the PDF of a given doc tab. Falls back to the currently-active
  // tab when called with no argument (toolbar button), but the orange-zone
  // "ດາວໂຫຼດ" buttons pass an explicit tab so they can download Step 4's
  // OBL certificate without first navigating to it.
  const downloadDocPdfForTab = useCallback(
    async (
      tabOverride?: "letter" | "invoice" | "obligation" | "salesNotice" | "movement",
    ) => {
      if (!savedCalc) return;
      const targetTab = tabOverride ?? docViewTab;
      if (targetTab === "movement") return;
      // salesNotice tab — download the source file directly (no canvas).
      if (targetTab === "salesNotice") {
        if (!salesNoticeUrl) return;
        try {
          const a = document.createElement("a");
          a.href = salesNoticeUrl;
          const extMatch = salesNoticeUrl.match(/\.([a-z0-9]+)(?:\?|#|$)/i);
          const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : "";
          a.download = `ໜັງສືແຈ້ງຈຳໜ່າຍ-${savedCalc.id}${ext}`;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } catch (err) {
          console.warn("[salesNotice download failed]", err);
        }
        return;
      }
      // For html2canvas to capture the target node it has to be mounted.
      // Each tab only renders when it's the active one, so we switch first
      // and wait two frames before reading the DOM. Two rAFs is the
      // smallest safe gap that survives React's commit + paint cycle.
      if (docViewTab !== targetTab) {
        setDocViewTab(targetTab);
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      }
      const elementId =
        targetTab === "letter"
          ? "detail-letter-pdf"
          : targetTab === "invoice"
            ? "detail-certificate-pdf"
            : targetTab === "obligation"
              ? "detail-obligation-pdf"
              : "";
      const target = elementId
        ? (document.getElementById(elementId) as HTMLElement | null)
        : null;
      if (!target) return;

      // ── Obligation (certificate) — native browser print-to-PDF ──
      //
      // html2canvas + jsPDF always leaves a small margin around the
      // captured image. The certificate's decorative gold border has to
      // touch the page edge, so we bypass canvas rendering: open a
      // popup with `@page { size: A4; margin: 0 }`, paste the cert
      // HTML, and auto-print. The user selects "Save as PDF" in the
      // dialog and (important) sets Margins → "None" so Chrome doesn't
      // add its own gutter on top of the @page rule.
      if (targetTab === "obligation") {
        const calcNums = getCalculationDocumentNumbers(savedCalc);
        const obligNum =
          calcNums?.royaltyCertificateNumber ||
          savedCalc.documentNumber ||
          "document";
        const printTitle = `ໃບຢັ້ງຢືນ-${savedCalc.id}-${sanitizeDocumentNumberForFilename(obligNum)}`;

        let stylesHtml = "";
        for (const styleSheet of Array.from(document.styleSheets)) {
          try {
            if (styleSheet.href) {
              stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
            } else {
              stylesHtml += "<style>";
              for (const rule of Array.from(styleSheet.cssRules)) {
                stylesHtml += rule.cssText;
              }
              stylesHtml += "</style>";
            }
          } catch {
            if (styleSheet.href) {
              stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
            }
          }
        }

        const popup = window.open("", "_blank", "width=900,height=1100");
        if (!popup) {
          alert("ກະລຸນາອະນຸຍາດ popup ເພື່ອດາວໂຫລດໄຟລ໌");
          return;
        }
        popup.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>${printTitle}</title>
              ${stylesHtml}
              <style>
                @page { size: A4; margin: 0; }
                html, body {
                  margin: 0 !important;
                  padding: 0 !important;
                  background: #ffffff !important;
                }
                #detail-obligation-pdf {
                  width: 210mm !important;
                  min-height: 297mm !important;
                  max-width: none !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
                #detail-obligation-pdf > * {
                  width: 210mm !important;
                  min-height: 297mm !important;
                  margin: 0 !important;
                  box-sizing: border-box !important;
                }
                * {
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
              </style>
            </head>
            <body>
              ${target.outerHTML}
              <script>
                window.onload = () => {
                  setTimeout(() => {
                    window.focus();
                    window.print();
                    setTimeout(() => window.close(), 500);
                  }, 700);
                };
              </script>
            </body>
          </html>
        `);
        popup.document.close();
        return;
      }

      setDocDownloading(true);
      try {
        const canvas = await html2canvas(target, {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        });
        const imgData = canvas.toDataURL("image/png");
        const pdf = new jsPDF({
          orientation: "portrait",
          unit: "mm",
          format: "a4",
        });
        // Preserve aspect ratio + add page margins so the Lao text
        // doesn't get squished (forced-fit to 210×297 distorts the font)
        // and doesn't run off the page edge.
        const pdfW = pdf.internal.pageSize.getWidth();
        const pdfH = pdf.internal.pageSize.getHeight();
        const margin = 10; // mm — 10mm gutter on all sides
        const contentW = pdfW - margin * 2;
        const contentH = pdfH - margin * 2;
        const imgRatio = canvas.height / canvas.width;
        const imgWmm = contentW;
        const imgHmm = contentW * imgRatio;
        if (imgHmm <= contentH) {
          // Single-page document — center vertically using the margin.
          pdf.addImage(imgData, "PNG", margin, margin, imgWmm, imgHmm);
        } else {
          // Multi-page: respect [data-page-section] markers so sections
          // (intro, each mineral block, signatures) are never split mid-
          // table. Without this we used to slide by a fixed contentH and
          // the second mineral's calc-table header would land at the
          // bottom of one page with its data on the next.
          const targetH = target.offsetHeight;
          const targetTop = target.getBoundingClientRect().top;
          const mmPerDomPx = imgHmm / targetH;
          const pageContentDomPx = contentH / mmPerDomPx;
          const sections = Array.from(
            target.querySelectorAll<HTMLElement>("[data-page-section]"),
          );
          const offsetsDom: number[] = [];
          if (sections.length === 0) {
            // Fallback to fixed slices when no markers are present.
            for (let y = 0; y < targetH; y += pageContentDomPx) {
              offsetsDom.push(y);
            }
          } else {
            const rects = sections
              .map((s) => {
                const r = s.getBoundingClientRect();
                return { top: r.top - targetTop, bottom: r.bottom - targetTop };
              })
              .sort((a, b) => a.top - b.top);
            let pageStart = rects[0].top;
            offsetsDom.push(pageStart);
            for (let i = 1; i < rects.length; i++) {
              if (rects[i].bottom - pageStart > pageContentDomPx) {
                pageStart = rects[i].top;
                offsetsDom.push(pageStart);
              }
            }
          }
          for (let i = 0; i < offsetsDom.length; i++) {
            if (i > 0) pdf.addPage();
            const offsetMm = offsetsDom[i] * mmPerDomPx;
            pdf.addImage(
              imgData,
              "PNG",
              margin,
              margin - offsetMm,
              imgWmm,
              imgHmm,
            );
            pdf.setFillColor(255, 255, 255);
            // Cover the top margin band — the image is shifted up by
            // offsetMm so the strip above y=margin in PDF coords shows the
            // tail of the previous page's content (e.g. the prior mineral's
            // Lao-words line) instead of being blank.
            if (i > 0) {
              pdf.rect(0, 0, pdfW, margin, "F");
            }
            // Cover the bottom margin band so deep content past pdfH-margin
            // (which jsPDF would otherwise let bleed into the gutter) is
            // hidden behind the standard page footer area.
            pdf.rect(0, pdfH - margin, pdfW, margin, "F");
            // Mask the area below this page's section range so the top of
            // the next section (pushed to the next page) doesn't bleed
            // through the bottom of this one.
            const nextDom = offsetsDom[i + 1];
            if (nextDom != null) {
              const sectionMm = (nextDom - offsetsDom[i]) * mmPerDomPx;
              if (sectionMm < contentH) {
                pdf.rect(
                  0,
                  margin + sectionMm,
                  pdfW,
                  pdfH - margin - sectionMm,
                  "F",
                );
              }
            }
          }
        }
        const calcNums = getCalculationDocumentNumbers(savedCalc);
        const letterNum =
          calcNums?.calculationNumber || savedCalc.documentNumber || "document";
        const obligNum =
          calcNums?.royaltyCertificateNumber ||
          savedCalc.documentNumber ||
          "document";
        const fileName =
          targetTab === "letter"
            ? `ໜັງສືຄິດໄລ່-${savedCalc.id}-${sanitizeDocumentNumberForFilename(letterNum)}.pdf`
            : targetTab === "invoice"
              ? `ຫຼັກຖານຊຳລະ-TaxRIS-${savedCalc.id}-${sanitizeDocumentNumberForFilename(letterNum)}.pdf`
              : `ໃບຢັ້ງຢືນ-${savedCalc.id}-${sanitizeDocumentNumberForFilename(obligNum)}.pdf`;
        pdf.save(fileName);
      } catch (err) {
        console.warn("[detail PDF download failed]", err);
      } finally {
        setDocDownloading(false);
      }
    },
    [docViewTab, savedCalc, salesNoticeUrl],
  );

  const handleDownloadDocPdf = useCallback(
    () => downloadDocPdfForTab(),
    [downloadDocPdfForTab],
  );

  // ── Per-tab visibility — only reveal a tab when its underlying
  // document actually exists. Keeps the chrome free of dead pills the
  // user can't click and matches how the workflow progressively gains
  // documents (letter → sales-notice → TaxRIS → commitment cert).
  const showLetterTab = true; // the calc itself IS the letter
  const showSalesNoticeTab =
    Boolean(salesNoticeUrl) || Boolean(linkedSalesDeclaration);
  const showInvoiceTab =
    savedCalc?.taxrisStatus === "paid" ||
    Boolean(savedCalc?.taxrisPaymentRef) ||
    Boolean(savedCalc?.taxrisBarcode) ||
    Boolean(savedCalc?.taxrisTrackingNumber) ||
    Boolean(commitmentNoticeStep?.commitmentNotice?.url);
  // Reveal the OBL certificate tab as soon as the calc has progressed past
  // the TaxRIS step (i.e., a commitment notice was uploaded somewhere in the
  // workflow). The cert is system-generated from calc data and doesn't need
  // a signed scan to render — the signed scan only matters for the final
  // approval. Without this, the tab would stay hidden until AFTER the user
  // signs + uploads, but they need to see + download the cert FIRST in
  // order to sign it.
  const showObligationTab =
    Boolean(oblCertStep?.signedDocument?.url) ||
    Boolean(commitmentNoticeStep?.commitmentNotice?.url) ||
    calcStatus === "approved" ||
    calcStatus === "pending_permit";
  const showMovementTab =
    calcStatus === "approved" ||
    calcStatus === "pending_permit";

  const currentTabSignedDoc = useMemo<{
    url: string;
    fileName: string;
    mimeType?: string;
  } | null>(() => {
    const wrap = (
      doc:
        | { url?: string; fileName?: string; mimeType?: string }
        | undefined
        | null,
    ) =>
      doc && doc.url
        ? {
          url: doc.url,
          fileName: doc.fileName || doc.url.split("/").pop() || "",
          mimeType: doc.mimeType,
        }
        : null;
    switch (docViewTab) {
      case "letter":
        return wrap(calLetterStep?.signedDocument);
      case "salesNotice":
        return salesNoticeUrl
          ? {
            url: salesNoticeUrl,
            fileName: salesNoticeUrl.split("/").pop() || "ໜັງສືແຈ້ງຈຳໜ່າຍ",
          }
          : null;
      case "invoice":
        return wrap(commitmentNoticeStep?.commitmentNotice);
      case "obligation":
        return wrap(oblCertStep?.signedDocument);
      default:
        return null;
    }
  }, [
    docViewTab,
    calLetterStep,
    oblCertStep,
    commitmentNoticeStep,
    salesNoticeUrl,
  ]);

  const tabHasSystemDoc =
    (docViewTab === "movement" && showMovementTab) ||
    docViewTab === "letter" ||
    docViewTab === "obligation" ||
    docViewTab === "invoice" ||
    (docViewTab === "salesNotice" && Boolean(linkedSalesDeclaration));

  // Auto-fall-back when the active tab is no longer visible. Letter is always
  // available so it's the safe home.
  useEffect(() => {
    if (docViewTab === "salesNotice" && !showSalesNoticeTab) {
      setDocViewTab("letter");
    } else if (docViewTab === "invoice" && !showInvoiceTab) {
      setDocViewTab("letter");
    } else if (docViewTab === "obligation" && !showObligationTab) {
      setDocViewTab("letter");
    } else if (docViewTab === "movement" && !showMovementTab) {
      setDocViewTab("letter");
    }
  }, [
    docViewTab,
    showSalesNoticeTab,
    showInvoiceTab,
    showObligationTab,
    showMovementTab,
  ]);

  useEffect(() => {
    if (!tabHasSystemDoc && docViewMode === "system") {
      setDocViewMode("signed");
    }
  }, [tabHasSystemDoc, docViewMode]);

  const statusLabelTop =
    calcStatus === "approved"
      ? "ອອກໃບຢັ້ງຢືນແລ້ວ"
      : calcStatus === "awaiting_calculation"
        ? "ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ"
      : calcStatus === "rejected"
        ? "ຖືກປະຕິເສດ"
        : calcStatus === "pending_payment"
          ? "ລໍຖ້າການຊຳລະ TaxRIS"
          : calcStatus === "pending_commitment_approval"
            ? `ລໍຖ້າ${pendingStepRoleRaw || "ຫົວໜ້າກົມ"}ອະນຸມັດໃບມອບພັນທະ`
            : calcStatus === "pending_permit"
              ? pendingPermitStatusLabel
              : calcStatus === "cancelled"
                ? "ຍົກເລີກແລ້ວ"
                : pendingStepRoleRaw
                  ? `ລໍຖ້າ${pendingStepRoleRaw}ອະນຸມັດ`
                  : calcStatus === "pending_director"
                    ? "ລໍຖ້າຫົວໜ້າກົມອະນຸມັດ"
                    : "ລໍຖ້າຫົວໜ້າພະແນກອະນຸມັດ";
  const statusBadgeTop =
    calcStatus === "approved"
      ? "ອະນຸມັດແລ້ວ"
      : calcStatus === "awaiting_calculation"
        ? "ລໍຖ້າຄິດໄລ່"
      : calcStatus === "rejected"
        ? "ຖືກປະຕິເສດ"
        : calcStatus === "pending_payment"
          ? "ລໍຖ້າ TaxRIS"
          : calcStatus === "pending_commitment_approval"
            ? "ລໍຖ້າອອກໃບມອບພັນທະ"
            : calcStatus === "pending_permit"
              ? pendingPermitBadgeLabel
              : calcStatus === "cancelled"
                ? "ຍົກເລີກ"
                : pendingStepRoleRaw
                  ? `ລໍຖ້າ${pendingStepRoleRaw}`
                  : calcStatus === "pending_director"
                    ? "ລໍຖ້າຫົວໜ້າກົມ"
                    : "ລໍຖ້າຫົວໜ້າພະແນກ";

  const items = savedCalc?.items || [];

  const loggedInUser = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored)
        return JSON.parse(stored) as {
          id?: string;
          name: string;
          role: string;
          roleKey?: string;
          email: string;
        };
    } catch (err) { console.warn("[Ignored Error]", err); }
    return null;
  })();

  // Some legacy / saved calculations use synonymous role labels that all refer
  // to the same physical role (e.g. "ຜູ້ອຳນວຍການກົມ" and "ຫົວໜ້າກົມ" are both
  // the Director General). Normalize role text to a canonical key so the
  // permission check still matches when the labels differ between sources.
  // Keep ຫົວໜ້າກົມ and ຫົວໜ້າພະແນກ on DISTINCT keys — they must not be
  // collapsed into the same group.
  const ROLE_CANONICAL: Record<string, string> = {
    "ຫົວໜ້າກົມ": "director_general",
    "ຜູ້ອຳນວຍການກົມ": "director_general",
    "Director General": "director_general",
    "ຫົວໜ້າພະແນກ": "section_head",
    "Section Head": "section_head",
    "ວິຊາການ": "officer",
    "ວິຊາການຄິດໄລ່": "officer",
    "ເຈົ້າໜ້າທີ": "officer",
    "ເຈົ້າໜ້າທີ່": "officer",
    "Officer": "officer",
    "Officer ພະນັກງານ": "officer",
    "ລັດຖະມົນຕີ": "minister",
    "Minister": "minister",
    "Super Admin": "super_admin",
  };
  const toCanonicalRole = (raw?: string): string => {
    if (!raw) return "";
    const v = raw.trim();
    return ROLE_CANONICAL[v] || v.toLowerCase();
  };

  const currentStepForUser = (() => {
    if (pendingStepIndex < 0 || !workflowSteps || !loggedInUser) return -1;
    const step = workflowSteps[pendingStepIndex];

    // Automatic steps (server-driven, no human Approve button) stay hidden.
    // TaxRIS payment confirmation is the exception: staff still needs the
    // orange panel to confirm paid/ref status and advance the workflow, but
    // the retired TaxRIS notice upload is no longer shown there.
    const isTaxRisPaymentStep =
      step.stepType === "api" &&
      (step.action.includes("TaxRIS") ||
        step.action.includes("ຊຳລະເງິນ"));
    const isAutomaticStep =
      !isTaxRisPaymentStep &&
      (step.stepType === "api" ||
        step.action.includes("ຊຳລະ") ||
        step.action.includes("E-Permit") ||
        step.role.includes("API"));
    if (isAutomaticStep) return -1;

    const userRole = loggedInUser.role;
    const userName = loggedInUser.name;
    const userEmail = (loggedInUser.email || "").toLowerCase();
    const userId = loggedInUser.id ? String(loggedInUser.id) : "";
    const userCanonical = toCanonicalRole(userRole);
    const stepCanonical = toCanonicalRole(step.role);

    const isSuperAdmin =
      userRole === "Super Admin" || userCanonical === "super_admin";

    // Multi-approver any-of: read the canonical arrays, falling back to
    // the legacy single fields when the snapshot pre-dates the change.
    const stepEmails = (
      Array.isArray(step.approverEmails) && step.approverEmails.length > 0
        ? step.approverEmails
        : Array.isArray(step.approverUsers) && step.approverUsers.length > 0
          ? step.approverUsers
            .map((u: any) => u?.email)
            .filter((e: string | undefined): e is string => Boolean(e))
          : step.approverEmail
            ? [step.approverEmail]
            : []
    ).map((e) => String(e).toLowerCase());
    const stepUserIds =
      Array.isArray(step.approverUserIds) && step.approverUserIds.length > 0
        ? step.approverUserIds.map((id: any) => String(id))
        : step.approverUserId
          ? [String(step.approverUserId)]
          : [];

    // Strictest gate: workflow assigned this step to one or more specific
    // user accounts (by email or system_users.id). If the current user is
    // in the list, they can approve regardless of role.
    const userInStepEmails =
      stepEmails.length > 0 && userEmail && stepEmails.includes(userEmail);
    const userInStepIds =
      stepUserIds.length > 0 && userId && stepUserIds.includes(userId);
    if (userInStepEmails || userInStepIds) {
      return pendingStepIndex;
    }

    if (
      step.role === userRole ||
      step.name === userName ||
      isSuperAdmin ||
      (stepCanonical && userCanonical && stepCanonical === userCanonical)
    ) {
      // If the workflow pinned the step to specific accounts and the
      // current user isn't one of them, refuse — even if role matches.
      // Super Admin still passes for emergency override.
      const hasPinned = stepEmails.length > 0 || stepUserIds.length > 0;
      if (hasPinned && !isSuperAdmin && !userInStepEmails && !userInStepIds) {
        return -1;
      }
      return pendingStepIndex;
    }
    return -1;
  })();

  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const isCommitmentApprovalStep =
    workflowSteps &&
    currentStepForUser >= 0 &&
    isCommitmentApprovalAction(
      workflowSteps[currentStepForUser]?.action || "",
    );
  // The OBL step still needs TaxRIS to be paid before the certificate can be
  // issued. The retired `requiresCommitmentNotice` flag is ignored by the
  // helper, so this is purely a paid/ref gate now.
  const activeStepUsesCommitmentNotice =
    workflowSteps && currentStepForUser >= 0
      ? stepRequiresCommitmentNotice(workflowSteps[currentStepForUser])
      : false;
  const mustSendTaxRisBeforeCommitment =
    Boolean(isCommitmentApprovalStep) &&
    !activeStepUsesCommitmentNotice &&
    savedCalc?.taxrisStatus !== "paid";
  const currentStepRole =
    workflowSteps && currentStepForUser >= 0
      ? workflowSteps[currentStepForUser]?.role
      : "";
  const hasPendingStep = pendingStepIndex >= 0;
  const pendingStepRole =
    hasPendingStep && workflowSteps
      ? workflowSteps[pendingStepIndex]?.role
      : "";
  const cannotActOnStep = hasPendingStep && currentStepForUser < 0;

  const handleSignedDocUpload = useCallback(
    async (file: File) => {
      if (!calcId || pendingStepIndex < 0) return;
      const lookupId = savedCalc?.id || calcId;
      const MAX_SIZE = 30 * 1024 * 1024; // 30 MB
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
          description: "ຂະໜາດໄຟລ໌ສູງສຸດ 30 MB",
          variant: "destructive",
        });
        return;
      }
      setSignedDocUploading(true);
      try {
        const updated = await attachSignedDocumentToStep(
          lookupId,
          pendingStepIndex,
          file,
          {
            uploadedByUserId: loggedInUser?.email || undefined,
            uploadedByName: loggedInUser?.name || undefined,
          },
        );
        if (updated?.workflowSteps) {
          setWorkflowSteps([...updated.workflowSteps]);
          setSavedCalc(updated);
        }
        toast({
          variant: "success",
          title: "ອັບໂຫຼດເອກະສານທີ່ເຊັນສຳເລັດ",
          description: file.name,
        });
      } catch (err) {
        toast({
          title: "ອັບໂຫຼດບໍ່ສຳເລັດ",
          description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
          variant: "destructive",
        });
      } finally {
        setSignedDocUploading(false);
      }
    },
    [calcId, savedCalc, pendingStepIndex, loggedInUser, toast],
  );

  const handleSignedDocRemove = useCallback(async () => {
    if (!calcId || pendingStepIndex < 0) return;
    const lookupId = savedCalc?.id || calcId;
    setSignedDocRemoving(true);
    try {
      const updated = await removeSignedDocumentFromStep(
        lookupId,
        pendingStepIndex,
      );
      if (updated?.workflowSteps) {
        setWorkflowSteps([...updated.workflowSteps]);
        setSavedCalc(updated);
      }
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
      setSignedDocRemoving(false);
    }
  }, [calcId, savedCalc, pendingStepIndex, toast]);

  // Shared advance logic. Returns true on success so a caller can decide
  // whether to close itself. When `updatedCalcOverride`
  // is provided, the calc is persisted with the overridden values BEFORE
  // the workflow advances — that's the path used by the OBL re-check modal.
  const runApproveAndAdvance = useCallback(
    async (
      updatedCalcOverride?: SavedCalculation,
      opts?: { preAdvanced?: SavedCalculation },
    ): Promise<boolean> => {
      const preAdvanced = opts?.preAdvanced;
      if (!calcId || currentStepForUser < 0) return false;
      const lookupId = savedCalc?.id || calcId;
      const activeStep = workflowSteps?.[currentStepForUser];
      const currentAction = activeStep?.action || "";
      const isCommitmentStep = isCommitmentApprovalAction(currentAction);
      const usesCommitmentNotice = activeStep
        ? stepRequiresCommitmentNotice(activeStep)
        : false;
      // The paid gate applies before issuing OBL; TaxRIS notice uploads are
      // legacy evidence only and no longer bypass/replace the paid state.
      if (
        !preAdvanced &&
        isCommitmentStep &&
        !usesCommitmentNotice &&
        savedCalc?.taxrisStatus !== "paid"
      ) {
        toast({
          title: "ຍັງບໍ່ສາມາດອອກໃບມອບພັນທະ",
          description: "ຕ້ອງສົ່ງ TaxRIS ແລະຢືນຢັນການຊຳລະກ່ອນ",
          variant: "destructive",
        });
        return false;
      }
      // Persist edits from the re-check modal before advancing so the cert
      // and downstream auto-permit see the corrected values.
      if (updatedCalcOverride) {
        try {
          await updateCalculation(updatedCalcOverride);
          setSavedCalc(updatedCalcOverride);
        } catch (err) {
          toast({
            title: "ບັນທຶກຄ່າກ່ອນອະນຸມັດບໍ່ສຳເລັດ",
            description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
            variant: "destructive",
          });
          return false;
        }
      }
      // Auto E-Permit creation runs when the commitment step is approved.
      const shouldAutoCreatePermit = isCommitmentStep && !hasRelatedPermit;
      let updated: SavedCalculation | null = null;
      if (preAdvanced) {
        // The OTP-verified /api/approvals/approve endpoint already advanced the
        // step server-side and applied the e-signature snapshot. Skip the
        // client advance and just run the shared post-approve tail below.
        updated = preAdvanced;
      } else {
        try {
          updated = await advanceWorkflowStep(lookupId, approvalComment, {
            id: loggedInUser?.id,
            email: loggedInUser?.email,
            name: loggedInUser?.name,
          });
        } catch (err) {
          if (err instanceof MissingSignedDocumentError) {
            toast({
              title: "ຕ້ອງອັບໂຫຼດເອກະສານທີ່ເຊັນກ່ອນ",
              description: err.message,
              variant: "destructive",
            });
            return false;
          }
          toast({
            title: "ອະນຸມັດບໍ່ສຳເລັດ",
            description:
              err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
            variant: "destructive",
          });
          return false;
        }
      }
      if (updated?.workflowSteps) {
        setWorkflowSteps([...updated.workflowSteps]);
        setCalcStatus(updated.status);
        setSavedCalc(updated);
        setApprovalComment("");
        // Switch the document-preview tab to match the step that was just
        // approved so the approver immediately sees the document they
        // signed off on. Matches by keyword (not index) because workflows
        // are admin-configurable.
        const tabForApprovedStep: typeof docViewTab | null = (() => {
          if (isCommitmentApprovalAction(currentAction)) return "obligation";
          if (currentAction.includes("ໜັງສືແຈ້ງຈຳໜ່າຍ")) return "salesNotice";
          if (
            currentAction.includes("TaxRIS") ||
            currentAction.includes("ໃບແຈ້ງມອບ") ||
            currentAction.includes("ຊຳລະ")
          )
            return "invoice";
          if (currentAction.includes("ໜັງສືຄິດໄລ່")) return "letter";
          return null;
        })();
        if (tabForApprovedStep) setDocViewTab(tabForApprovedStep);
        // Resource-calculation workflow has E-Permit filtered out at
        // normalize time, so commitment is the LAST step. Approving it
        // therefore yields calc.status="approved" (most cases) or
        // "pending_permit" (legacy data with E-Permit step still in
        // workflowSteps). Both branches must trigger auto-create below.
        // Downstream taxris-paid gates live in routes/permits.ts at
        // POST /permits/:id/status (→pending_permit) and /:id/issue.
        if (shouldAutoCreatePermit && (updated.status === "pending_permit" || updated.status === "approved")) {
          try {
            const primaryItem = updated.items?.[0];
            const quantity = getPermitQuantity(updated);
            const calcRef = updated.id.replace(/^#/, "");
            const permitResponse = await fetch("/api/permits", { credentials: "include",
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                source: "auto_from_calculation",
                calculationId: updated.id,
                companyId: updated.companyId ?? undefined,
                company: updated.company,
                companyTin: updated.companyTin,
                companyEn: updated.companyNameEn || undefined,
                mineral:
                  primaryItem?.mineralLabel || updated.mineral || "Mineral",
                qty: Number.isFinite(quantity) ? quantity : 0,
                qtyUnit: primaryItem?.quantityUnit || "ton",
                quotaRef:
                  primaryItem?.contractNumber ||
                  updated.documentNumber ||
                  undefined,
                documents: {
                  uploadedFiles: updated.uploadedFiles || [],
                  calcLetterId: updated.id,
                  taxrisRef: updated.taxrisPaymentRef,
                  taxrisTrackingNumber: updated.taxrisTrackingNumber,
                  salesNoticeUploads: updated.uploadedFiles || [],
                  calculationLetterHref: `/resource-calculation/${calcRef}/document?embed=1&tab=letter`,
                  taxrisNoticeHref: `/resource-calculation/${calcRef}/document?embed=1&tab=invoice`,
                  obligationCertificateHref: `/resource-calculation/${calcRef}/document?embed=1&tab=obligation`,
                },
              }),
            });
            if (!permitResponse.ok) {
              throw new Error(
                await readApiErrorMessage(
                  permitResponse,
                  "ບໍ່ສາມາດສ້າງຄຳຮ້ອງ E-Permit ອັດຕະໂນມັດໄດ້",
                ),
              );
            }
            const permit = await permitResponse.json();
            setRelatedPermitStatus(permit.status || "pending_review");
            setRelatedPermitId(permit.id ? String(permit.id) : null);
            setDocViewTab("obligation");
            toast({
              variant: "success",
              title: "ອອກໃບມອບພັນທະ ແລະ ສົ່ງ E-Permit ສຳເລັດ",
              description: `ເລກທີ ${permit.id}`,
            });
          } catch (err) {
            toast({
              title: "ອອກໃບມອບພັນທະສຳເລັດ ແຕ່ສົ່ງ E-Permit ບໍ່ສຳເລັດ",
              description:
                err instanceof Error
                  ? err.message
                  : "ກະລຸນາລອງກົດສົ່ງ E-Permit ອີກຄັ້ງ",
              variant: "destructive",
            });
          }
        }
        toast({
          variant: "success",
          title: "ອະນຸມັດສຳເລັດ",
          description:
            updated.status === "approved"
              ? "ເອກະສານໄດ້ຮັບການອະນຸມັດທັງໝົດແລ້ວ ແລະ ໜັງສືຄິດໄລ່ຊັບພະຍາກອນໄດ້ຖືກສ້າງຂຶ້ນ"
              : "ເອກະສານໄດ້ຖືກສົ່ງໄປຂັ້ນຕອນຕໍ່ໄປ",
        });
        // Bust the cross-page caches that depend on calc state. Without
        // these, /quota-management keeps showing declaration=0 because
        // its quota-summary response was cached BEFORE this approval
        // landed in the DB. We invalidate all three so the Annual Quota
        // tab, the calc list, and the permit list all refresh next
        // mount instead of waiting on staleTime.
        try {
          queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
          queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
          queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
        } catch (err) {
          console.warn("[query invalidate failed]", err);
        }
        try {
          const actorName = loggedInUser?.name || "ຜູ້ໃຊ້";
          if (updated.status === "approved") {
            notifyCalculationApproved(calcName, actorName, lookupId);
          } else {
            const stepName =
              workflowSteps?.[currentStepForUser]?.action || "ກວດສອບ";
            notifyWorkflowStep(calcName, stepName, actorName, lookupId);
          }
        } catch (err) { console.warn("[Ignored Error]", err); }
        return true;
      }
      return false;
    },
    [
      calcId,
      savedCalc,
      approvalComment,
      toast,
      currentStepForUser,
      hasRelatedPermit,
      loggedInUser,
      workflowSteps,
      calcName,
      queryClient,
    ],
  );

  const handleAdvanceWorkflow = useCallback(async () => {
    await runApproveAndAdvance();
  }, [runApproveAndAdvance]);

  // OTP-verified e-signature approval. When the OTP dialog succeeds, the server
  // has already advanced the step + applied the signature — feed the returned
  // calc through the same post-approve tail (tab switch, auto-permit, caches).
  const onOtpApproved = useCallback(
    (updated: SavedCalculation) => {
      void runApproveAndAdvance(undefined, { preAdvanced: updated });
    },
    [runApproveAndAdvance],
  );
  const {
    isEnrolled: signatureEnrolled,
    openOtp,
    otpDialogProps,
  } = useApprovalSignoff(onOtpApproved);

  const handleRejectWorkflow = useCallback(async () => {
    if (!calcId || currentStepForUser < 0) return;
    if (!approvalComment.trim()) {
      toast({
        title: "ກະລຸນາໃສ່ເຫດຜົນ",
        description: "ຕ້ອງໃສ່ຄຳເຫັນເຫດຜົນໃນການປະຕິເສດ",
        variant: "destructive",
      });
      return;
    }
    const lookupId = savedCalc?.id || calcId;
    const updated = await rejectWorkflowStep(lookupId, approvalComment);
    if (updated?.workflowSteps) {
      setWorkflowSteps([...updated.workflowSteps]);
      setCalcStatus(updated.status);
      setSavedCalc(updated);
      setApprovalComment("");
      toast({
        title: "ປະຕິເສດແລ້ວ",
        description: "ເອກະສານໄດ້ຖືກປະຕິເສດ",
        variant: "destructive",
      });
      try {
        const actorName = loggedInUser?.name || "ຜູ້ໃຊ້";
        notifyCalculationRejected(
          calcName,
          actorName,
          lookupId,
          approvalComment,
        );
      } catch (err) { console.warn("[Ignored Error]", err); }
    }
  }, [
    calcId,
    savedCalc,
    approvalComment,
    toast,
    currentStepForUser,
    loggedInUser,
  ]);

  const handleSubmitPermit = useCallback(async () => {
    if (
      !savedCalc ||
      !permitForm.plate ||
      !permitForm.driver ||
      !permitForm.destination
    ) {
      return;
    }

    setSubmittingPermit(true);
    try {
      const primaryItem = savedCalc.items?.[0];
      const quantity = getPermitQuantity(savedCalc);
      const calcRef = savedCalc.id.replace(/^#/, "");
      const response = await fetch("/api/permits", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          calculationId: savedCalc.id,
          companyId: savedCalc.companyId ?? undefined,
          company: savedCalc.company,
          companyTin: savedCalc.companyTin,
          mineral: primaryItem?.mineralLabel || savedCalc.mineral || "Mineral",
          qty: Number.isFinite(quantity) ? quantity : 0,
          qtyUnit: primaryItem?.quantityUnit || "ton",
          plate: permitForm.plate,
          driver: permitForm.driver,
          driverLicense: permitForm.driverLicense || undefined,
          origin: permitForm.origin || savedCalc.companyAddress || "-",
          destination: permitForm.destination,
          quotaRef:
            permitForm.quotaRef || primaryItem?.contractNumber || undefined,
          documents: {
            uploadedFiles: savedCalc.uploadedFiles || [],
            calcLetterId: savedCalc.id,
            taxrisRef: savedCalc.taxrisPaymentRef,
            taxrisTrackingNumber: savedCalc.taxrisTrackingNumber,
            salesNoticeUploads: savedCalc.uploadedFiles || [],
            calculationLetterHref: `/resource-calculation/${calcRef}/document?embed=1&tab=letter`,
            taxrisNoticeHref: `/resource-calculation/${calcRef}/document?embed=1&tab=invoice`,
            obligationCertificateHref: `/resource-calculation/${calcRef}/document?embed=1&tab=obligation`,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit permit");
      }

      const permit = await response.json();
      setShowPermitModal(false);
      setRelatedPermitStatus(permit.status || "pending_review");
      setRelatedPermitId(permit.id ? String(permit.id) : null);
      setDocViewTab("movement");

      const lookupId = savedCalc?.id || calcId;
      if (lookupId) {
        const calc = await getCalculationById(lookupId);
        if (calc) {
          setSavedCalc(calc);
          setCalcStatus(calc.status);
          if (calc.workflowSteps) {
            setWorkflowSteps([...calc.workflowSteps]);
          }
        }
      }

      toast({
        variant: "success",
        title: "ສົ່ງຄຳຮ້ອງສຳເລັດ",
        description: `ເລກທີ ${permit.id}`,
      });
    } catch {
      toast({
        title: "ສົ່ງຄຳຮ້ອງບໍ່ສຳເລັດ",
        description: "ບໍ່ສາມາດສ້າງຄຳຮ້ອງໃບອະນຸຍາດໄດ້",
        variant: "destructive",
      });
    } finally {
      setSubmittingPermit(false);
    }
  }, [permitForm, savedCalc, toast]);

  const handleRetryAutoPermit = useCallback(async () => {
    if (!savedCalc) return;
    const missingAutoPermitDocs = getMissingAutoPermitDocs(savedCalc);
    if (missingAutoPermitDocs.length > 0) {
      toast({
        title: "ເອກະສານຍັງບໍ່ຄົບ",
        description:
          "ຕ້ອງມີເອກະສານແຈ້ງການຈຳໜ່າຍ ແລະ ຂໍ້ມູນ TaxRIS ໃຫ້ຄົບ ກ່ອນສົ່ງ E-Permit",
        variant: "destructive",
      });
      return;
    }
    try {
      const primaryItem = savedCalc.items?.[0];
      const quantity = getPermitQuantity(savedCalc);
      const calcRef = savedCalc.id.replace(/^#/, "");
      const response = await fetch("/api/permits", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "auto_from_calculation",
          calculationId: savedCalc.id,
          companyId: savedCalc.companyId ?? undefined,
          company: savedCalc.company,
          companyTin: savedCalc.companyTin,
          companyEn: savedCalc.companyNameEn || undefined,
          mineral: primaryItem?.mineralLabel || savedCalc.mineral || "Mineral",
          qty: Number.isFinite(quantity) ? quantity : 0,
          qtyUnit: primaryItem?.quantityUnit || "ton",
          quotaRef:
            primaryItem?.contractNumber || savedCalc.documentNumber || undefined,
          documents: {
            uploadedFiles: savedCalc.uploadedFiles || [],
            calcLetterId: savedCalc.id,
            taxrisRef: savedCalc.taxrisPaymentRef,
            taxrisTrackingNumber: savedCalc.taxrisTrackingNumber,
            salesNoticeUploads: savedCalc.uploadedFiles || [],
            calculationLetterHref: `/resource-calculation/${calcRef}/document?embed=1&tab=letter`,
            taxrisNoticeHref: `/resource-calculation/${calcRef}/document?embed=1&tab=invoice`,
            obligationCertificateHref: `/resource-calculation/${calcRef}/document?embed=1&tab=obligation`,
          },
        }),
      });
      if (!response.ok) {
        throw new Error(
          await readApiErrorMessage(
            response,
            "ບໍ່ສາມາດສ້າງຄຳຮ້ອງ E-Permit ໄດ້",
          ),
        );
      }
      const permit = await response.json();
      setRelatedPermitStatus(permit.status || "pending_review");
      setRelatedPermitId(permit.id ? String(permit.id) : null);
      setDocViewTab("movement");
      toast({
        variant: "success",
        title: "ສົ່ງ E-Permit ສຳເລັດ",
        description: `ເລກທີ ${permit.id}`,
      });
    } catch (err) {
      toast({
        title: "ສົ່ງ E-Permit ບໍ່ສຳເລັດ",
        description:
          err instanceof Error
            ? err.message
            : "ກະລຸນາລອງອີກຄັ້ງ",
        variant: "destructive",
      });
    }
  }, [savedCalc, toast]);

  const handleSendTaxRIS = useCallback(async () => {
    if (taxrisSending || taxrisSent || !calcId) return;
    setTaxrisSending(true);
    try {
      // Build + sanitize the payload (same path as the gateway card) and create
      // the REAL barcode. The backend persists BARCD + bill detail and sets
      // taxris_status='pending'; the hourly poller takes over from there.
      const preview = await previewTaxRisGatewayBarcode(calcId);
      const payload = buildSanitizedGatewayPayload(preview.payload);
      const r = await createTaxRisGatewayBarcode(calcId, payload, false);
      if (r.ok && r.barcode) {
        setTaxrisSent(true);
        setTrackingNumber(r.barcode);
        const updated = await getCalculationById(calcId);
        if (updated) setSavedCalc(updated);
        setDocViewTab("invoice");
        toast({
          variant: "success",
          title: "ສ້າງ barcode TaxRIS ສຳເລັດ",
          description: `Barcode: ${r.barcode} — ລໍຖ້າລູກຄ້າຊຳລະ`,
        });
      } else {
        toast({
          variant: "destructive",
          title: "ສ້າງ barcode TaxRIS ບໍ່ສຳເລັດ",
          description: `CD ${r.result?.CD ?? "-"} • ${taxrisGatewayCdHint(r.result?.CD) ?? r.result?.MSG ?? r.errorMessage ?? ""}`,
        });
      }
    } catch (err) {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setTaxrisSending(false);
    }
  }, [taxrisSending, taxrisSent, calcId, toast]);

  // Auto-create the TaxRIS barcode when the page sits at the TaxRIS step with no
  // barcode yet — so officers don't have to click "ສ່ງໄປ TaxRIS" after approving.
  // Covers a fresh approve AND older/stuck calcs. Fires once per mount; idempotent
  // (skips once a barcode exists or a create is in flight). The server-side PATCH
  // hook is the primary path; this is the client-side catch-up.
  // Surface the reason the most recent barcode create failed (e.g. CD 610 — the
  // TIN has no concession agreement) so the page can explain why no barcode
  // exists instead of showing a send button that will just fail again. Sourced
  // from the gateway audit log so it shows on load regardless of the auto-create
  // throttle.
  const [taxrisCreateError, setTaxrisCreateError] = useState<{
    cd: string;
    hint: string;
  } | null>(null);
  const refreshTaxrisCreateError = useCallback(async () => {
    if (!calcId || savedCalc?.taxrisBarcode) {
      setTaxrisCreateError(null);
      return;
    }
    try {
      const res = await fetch(
        `/api/taxris-gateway/calculations/${encodeURIComponent(
          calcId.replace(/^#/, ""),
        )}/logs`,
        { credentials: "include" },
      );
      if (!res.ok) return;
      const json = await res.json();
      const logs = (json?.data ?? []) as Array<{
        endpoint?: string;
        error_message?: string | null;
        response_body?: unknown;
      }>;
      const lastCreate = logs.find((l) =>
        String(l.endpoint ?? "").includes("createNaturalResourceBarCode"),
      );
      if (!lastCreate) {
        setTaxrisCreateError(null);
        return;
      }
      const raw = String(
        lastCreate.error_message ||
          (lastCreate.response_body
            ? JSON.stringify(lastCreate.response_body)
            : ""),
      );
      // Pull the CD only from a CD-context (avoid matching a 3-digit substring
      // of an amount in the response body).
      const cd =
        raw.match(/TaxRIS\s+(\d{3})/i)?.[1] ??
        raw.match(/"CD"\s*:\s*"?(\d{3})/)?.[1] ??
        raw.match(/\bCD[\s:]*(\d{3})\b/i)?.[1];
      setTaxrisCreateError(
        cd && cd !== "000" ? { cd, hint: taxrisGatewayCdHint(cd) ?? raw } : null,
      );
    } catch {
      /* best-effort — keep the previous state */
    }
  }, [calcId, savedCalc?.taxrisBarcode]);
  useEffect(() => {
    void refreshTaxrisCreateError();
  }, [refreshTaxrisCreateError, taxrisSent]);
  const onRetryTaxris = useCallback(async () => {
    await handleSendTaxRIS();
    void refreshTaxrisCreateError();
  }, [handleSendTaxRIS, refreshTaxrisCreateError]);

  const autoCreateBarcodeRef = useRef(false);
  useEffect(() => {
    if (autoCreateBarcodeRef.current) return;
    if (!savedCalc || savedCalc.taxrisBarcode || taxrisSent || taxrisSending) {
      return;
    }
    // Don't auto-fire on an incomplete calc. A skeleton calc — e.g. one
    // auto-created from a sales declaration before the officer enters the
    // mineral calculation — produces a barcode payload with empty
    // required params (no MineralList, no export country/checkpoint), and
    // TaxRIS rejects it with CD 903. Gate on having mineral items plus a
    // clean barcode preview; the manual "ສ່ງໄປ TaxRIS" button stays
    // available for an explicit attempt once the calc is completed.
    if (!savedCalc.items || savedCalc.items.length === 0) return;
    if (taxrisGwPreview && taxrisGwPreview.missingFields.length > 0) return;
    const pending = workflowSteps?.find(
      (s) => s.statusType === "pending" || s.statusType === "active",
    );
    const atTaxrisStep =
      !!pending &&
      (pending.stepType === "api" ||
        (pending.action || "").includes("TaxRIS") ||
        (pending.action || "").includes("ຊຳລະ") ||
        (pending.role || "").includes("TaxRIS") ||
        (pending.role || "").includes("API"));
    if (atTaxrisStep) {
      // Throttle: don't re-attempt for the same calc within 10 min. A calc whose
      // TIN has no concession keeps returning 610 — without this it would hit the
      // gateway on every page view/reload. (Manual "ສ່ງໄປ TaxRIS" always available.)
      const key = `taxris_autocreate_${calcId ?? ""}`;
      let last = 0;
      try {
        last = Number(sessionStorage.getItem(key) || 0);
      } catch {
        /* sessionStorage unavailable — proceed once */
      }
      if (Date.now() - last < 10 * 60 * 1000) return;
      try {
        sessionStorage.setItem(key, String(Date.now()));
      } catch {
        /* ignore */
      }
      autoCreateBarcodeRef.current = true;
      void handleSendTaxRIS();
    }
  }, [
    savedCalc,
    workflowSteps,
    taxrisSent,
    taxrisSending,
    taxrisGwPreview,
    handleSendTaxRIS,
    calcId,
  ]);

  // Manually refresh real TaxRIS payment status (the hourly cron does this
  // automatically). On "paid" → advance the workflow (same logic the old
  // simulate used) so the calc moves to its next step.
  const handleRefreshPayment = useCallback(async () => {
    if (!savedCalc || !calcId) return;
    const barcode = savedCalc.taxrisBarcode || trackingNumber;
    if (!barcode) return;
    setSimulatingPayment(true);
    try {
      await refreshTaxrisPayment(calcId);
      const updated = await getCalculationById(calcId);
      if (updated) setSavedCalc(updated);

      if (updated?.taxrisStatus !== "paid") {
        toast({
          title: "ຍັງບໍ່ທັນຊຳລະ",
          description: "TaxRIS ຍັງບໍ່ພົບການຊຳລະ — ກວດໃໝ່ພາຍຫຼັງ",
        });
        return;
      }

      setTaxrisPaid(true);
      const ref = updated.taxrisPaymentRef || "";
      setDocViewTab("invoice");

      // Payment recorded. The server auto-settles the workflow tail (OBL
      // certificate + E-Permit auto-issue with the director's e-signature) from
      // its QR-confirm / gateway-poll hooks; call settle here too (idempotent)
      // so the tail is guaranteed complete, then refetch. This replaces the old
      // manual advanceWorkflowStep, which raced with the server-side cascade.
      const lookupId = savedCalc?.id || calcId;
      try {
        if (lookupId) await settleCalculationAfterPayment(lookupId);
      } catch {
        /* non-fatal — the server-side hooks already cover this */
      }
      const settled = lookupId ? await getCalculationById(lookupId) : null;
      if (settled) {
        setSavedCalc(settled);
        setCalcStatus(settled.status);
        if (settled.workflowSteps) setWorkflowSteps([...settled.workflowSteps]);
      }
      toast({
        variant: "success",
        title: "TaxRIS ຊຳລະສຳເລັດ! ✓",
        description: ref ? `ເລກຢືນຢັນ: ${ref}` : undefined,
      });
    } catch (err) {
      toast({
        title: "ກວດສະຖານະບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setSimulatingPayment(false);
    }
  }, [savedCalc, calcId, trackingNumber, toast, workflowSteps]);

  const handleCopyTaxrisPaymentUrl = useCallback(async () => {
    const url = taxrisQrPayment?.paymentUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast({
        variant: "success",
        title: "ຄັດລອກລິ້ງຊຳລະແລ້ວ",
        description: url,
      });
    } catch {
      toast({
        title: "ຄັດລອກບໍ່ສຳເລັດ",
        description: url,
        variant: "destructive",
      });
    }
  }, [taxrisQrPayment?.paymentUrl, toast]);

  const handleOpenTaxrisPaymentUrl = useCallback(() => {
    if (!taxrisQrPayment?.paymentUrl) return;
    window.open(taxrisQrPayment.paymentUrl, "_blank", "noopener,noreferrer");
  }, [taxrisQrPayment?.paymentUrl]);

  const handleRecordTaxRisPaid = useCallback(async () => {
    if (!savedCalc || !calcId) return;
    const paymentRef = manualTaxrisPaymentRef.trim();
    if (!paymentRef) {
      toast({
        title: "ກະລຸນາໃສ່ເລກອ້າງອີງການຊຳລະ",
        description:
          "ໃສ່ເລກໃບຮັບເງິນ, bill id, barcode ຫຼື payment reference ຈາກ TaxRIS",
        variant: "destructive",
      });
      return;
    }

    setRecordingTaxrisPayment(true);
    try {
      const updated = await updateCalculation({
        ...savedCalc,
        taxrisStatus: "paid",
        taxrisPaidAt: new Date().toISOString(),
        taxrisPaymentRef: paymentRef,
        taxrisTrackingNumber:
          savedCalc.taxrisTrackingNumber ||
          savedCalc.taxrisBarcode ||
          trackingNumber ||
          paymentRef,
      });
      setSavedCalc(updated);
      setTaxrisPaid(true);
      setTaxrisSent(true);
      setTrackingNumber(
        updated.taxrisBarcode ||
        updated.taxrisTrackingNumber ||
        trackingNumber ||
        paymentRef,
      );
      setDocViewTab("invoice");
      // This path records paid via PATCH (not the QR-confirm / gateway-poll
      // hooks), so trigger the settle cascade explicitly: OBL certificate +
      // E-Permit auto-issue with the director's e-signature. Then refetch so the
      // approved state + auto-signed docs show immediately.
      const lookupId = updated.id || calcId;
      try {
        if (lookupId) await settleCalculationAfterPayment(lookupId);
      } catch {
        /* non-fatal */
      }
      const settled = lookupId ? await getCalculationById(lookupId) : null;
      if (settled) {
        setSavedCalc(settled);
        setCalcStatus(settled.status);
        if (settled.workflowSteps) setWorkflowSteps([...settled.workflowSteps]);
      }
      toast({
        variant: "success",
        title: "ບັນທຶກການຊຳລະ TaxRIS ສຳເລັດ",
        description: `ເລກອ້າງອີງ: ${paymentRef}`,
      });
    } catch (err) {
      toast({
        title: "ບັນທຶກການຊຳລະບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    } finally {
      setRecordingTaxrisPayment(false);
    }
  }, [
    savedCalc,
    calcId,
    manualTaxrisPaymentRef,
    trackingNumber,
    toast,
  ]);

  // Edit + Cancel are locked once the calc reaches a TaxRIS-side step
  // (commitment-notice upload or OBL-certificate issuance). Before that,
  // the calc is still owned by the creator + first approver and is safe
  // to edit/cancel.
  //
  // The rule used to be index-based (`pendingStepIndex <= 1`), which
  // silently breaks if a tenant reorders or inserts steps via the
  // /approval-workflow editor — e.g. a new "pre-CAL review" step at
  // position 0 shifts the editable window onto the CAL approval step.
  // The keyword-based check below survives reordering.
  const canEditOrCancelByStep = useMemo(() => {
    if (!hasSavedData) return false;
    if (
      calcStatus === "rejected" ||
      calcStatus === "cancelled" ||
      calcStatus === "approved"
    )
      return false;
    if (pendingStepIndex < 0) return false;
    const steps = workflowSteps || [];
    // Once any earlier step has a wet-signed scan uploaded, the calc is
    // committed (the CAL letter has been issued) and edits/cancellations
    // are no longer allowed. We check `signedDocument.url` directly rather
    // than relying on action-name keywords because workflows in the wild
    // use varied step labels ("ອະນຸມັດ", "TaxRIS Intrgration", etc.) and
    // the upload itself is the unambiguous commitment signal.
    for (let i = 0; i < pendingStepIndex; i++) {
      if (steps[i]?.signedDocument?.url) return false;
    }
    // Walk the steps up to (and including) the pending one. If any of
    // them is a TaxRIS / commitment-notice / OBL step, we're past the
    // editable window.
    for (let i = 0; i <= pendingStepIndex; i++) {
      const action = steps[i]?.action || "";
      if (
        isCommitmentApprovalAction(action) ||
        isStepDefaultRequiresCommitmentNotice(action) ||
        action.includes("TaxRIS") ||
        action.includes("ຊຳລະເງິນ")
      ) {
        return false;
      }
    }
    return true;
  }, [hasSavedData, calcStatus, pendingStepIndex, workflowSteps]);

  const canCancelCalc = canEditOrCancelByStep;
  const canEditCalc = canEditOrCancelByStep;

  const handleCancelCalculation = useCallback(async () => {
    if (!calcId || !canCancelCalc) return;
    setIsCancelling(true);
    const lookupId = savedCalc?.id || calcId;
    const updated = await cancelCalculation(lookupId, cancelReason);
    setIsCancelling(false);
    if (updated) {
      if (updated.workflowSteps) setWorkflowSteps([...updated.workflowSteps]);
      setCalcStatus(updated.status);
      setSavedCalc(updated);
      setCancelReason("");
      setShowCancelModal(false);
      toast({
        variant: "success",
        title: "ຍົກເລີກສຳເລັດ",
        description: "ການຄຳນວນຄ່າຊັບພະຍາກອນໄດ້ຖືກຍົກເລີກແລ້ວ",
      });
    } else {
      toast({
        title: "ຍົກເລີກບໍ່ສຳເລັດ",
        description: "ບໍ່ສາມາດຍົກເລີກໄດ້ ກະລຸນາລອງໃໝ່",
        variant: "destructive",
      });
    }
  }, [calcId, savedCalc, canCancelCalc, cancelReason, toast]);

  const handleAddComment = useCallback(() => {
    if (!newComment.trim()) return;
    const now = new Date();
    const timestamp = `${now.getDate().toString().padStart(2, "0")}/${(now.getMonth() + 1).toString().padStart(2, "0")}/${now.getFullYear()}, ${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
    setComments((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: "ໄກ່ຄຳ",
        avatar: "/figmaAssets/image-37.png",
        text: newComment.trim(),
        likes: 0,
        liked: false,
        timestamp,
      },
    ]);
    setNewComment("");
  }, [newComment]);

  const handleDeleteComment = useCallback((id: number) => {
    setComments((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleStartEdit = useCallback((comment: Comment) => {
    setEditingCommentId(comment.id);
    setEditText(comment.text);
  }, []);

  const handleSaveEdit = useCallback(
    (id: number) => {
      if (!editText.trim()) return;
      setComments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, text: editText.trim() } : c)),
      );
      setEditingCommentId(null);
      setEditText("");
    },
    [editText],
  );

  const handleToggleLike = useCallback((id: number) => {
    setComments((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
            ...c,
            liked: !c.liked,
            likes: c.liked ? c.likes - 1 : c.likes + 1,
          }
          : c,
      ),
    );
  }, []);

  const wfDetailSteps = useMemo(() => {
    const steps = workflowSteps || [];
    if (steps.length === 0) {
      return [];
    }
    return steps.map((s, i) => ({
      ...s,
      ...(CALC_WF_META[i] || {
        fromDept: "ກົມ",
        fromDeptEn: "Dept.",
        toDept: s.action,
        toDeptEn: s.action,
      }),
      initials: s.name
        ? s.name
          .split(" ")
          .map((w: string) => w[0])
          .join("")
          .slice(0, 2)
        : "??",
      personRole: s.role,
    }));
  }, [workflowSteps]);

  const wfProgress = useMemo(() => {
    if (!wfDetailSteps.length) return 0;
    const done = wfDetailSteps.filter(
      (s) => s.statusType === "completed",
    ).length;
    return Math.round((done / wfDetailSteps.length) * 100);
  }, [wfDetailSteps]);
  const grandTotal = useMemo(() => {
    if (!savedCalc) return 0;
    return savedCalc.grandTotalNumeric || 0;
  }, [savedCalc]);

  return (
    <>
      <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="sticky top-[64px] pt-[6px] z-999 backdrop-blur-sm flex flex-col gap-1 pb-1 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
          <div className="flex flex-col items-start gap-1 w-full pt-0 pb-0 mt-[2px] mb-[2px]">
            <nav
              className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8] "
              data-testid="breadcrumb-rc-detail"
            >
              <span>ໜ້າຫຼັກ</span>
              <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                &gt;
              </span>
              <span>ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ</span>
              <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                &gt;
              </span>
              <span className="text-[#4f46e5] font-medium">
                ລາຍລະອຽດການເຄື່ອນຍ້າຍແຮ່ທາດ
              </span>
            </nav>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
              <Link to="/resource-calculation">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                >
                  <ArrowLeftIcon className="size-5" />
                </Button>
              </Link>
              <h1 className="flex items-center flex-1 min-w-0  font-semibold text-[#202020] text-base sm:text-[24px] leading-[1.334]">
                {isLo
                  ? "ລາຍລະອຽດການເຄື່ອນຍ້າຍແຮ່ທາດ"
                  : "Mineral Movement Detail"}
              </h1>
              {(calcStatus === "pending_payment" ||
                calcStatus === "pending_commitment_approval" ||
                calcStatus === "approved" ||
                calcStatus === "pending_permit") &&
                !taxrisSent &&
                !taxrisCreateError && (
                  <Button
                    onClick={handleSendTaxRIS}
                    disabled={taxrisSending}
                    className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#0891b2] hover:bg-[#0e7490] text-white  text-xs sm:text-sm"
                  >
                    {taxrisSending ? (
                      <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <SendIcon className="size-4" />
                    )}
                    {taxrisSending ? "ກຳລັງສົ່ງ..." : "ສົ່ງໄປ TaxRIS"}
                  </Button>
                )}
              {taxrisSent && !taxrisPaid && (
                <>
                  <Button
                    disabled
                    className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#e0f2fe] hover:bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd] text-xs sm:text-sm opacity-100 cursor-default"
                  >
                    <SendIcon className="size-4" />
                    {trackingNumber
                      ? `ລໍຖ້າຊຳລະ · ${trackingNumber}`
                      : `ລໍຖ້າຊຳລະ...`}
                  </Button>
                  <Button
                    onClick={handleRefreshPayment}
                    disabled={simulatingPayment}
                    className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-xs sm:text-sm shadow-sm transition-all"
                  >
                    {simulatingPayment ? (
                      <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      "⟳"
                    )}
                    {simulatingPayment ? "ກຳລັງກວດ..." : "ກວດສະຖານະ TaxRIS"}
                  </Button>
                </>
              )}
              {taxrisPaid && (
                <>
                  <Button
                    onClick={() =>
                      setDocViewTab(
                        calcStatus === "pending_permit" || calcStatus === "approved"
                          ? "obligation"
                          : "invoice",
                      )
                    }
                    className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#d97706] hover:bg-[#b45309] text-white  text-xs sm:text-sm"
                  >
                    <FileTextIcon className="size-4" />
                    {calcStatus === "pending_permit" || calcStatus === "approved"
                      ? "ໃບຢັ້ງຢືນການມອບພັນທະ"
                      : "ໃບແຈ້ງມອບ TaxRIS"}{" "}
                    {savedCalc?.taxrisPaymentRef &&
                      `(${savedCalc.taxrisPaymentRef})`}
                  </Button>

                  {calcStatus === "pending_permit" &&
                    !hasRelatedPermit && (
                      <Button
                        onClick={handleRetryAutoPermit}
                        className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs sm:text-sm shadow-sm"
                      >
                        <TruckIcon className="size-4" />
                        ລອງສົ່ງ E-Permit ອີກຄັ້ງ
                      </Button>
                    )}
                </>
              )}

              {/* Right-side action group — Edit + Cancel. The whole
                 group is right-aligned via ml-auto on the wrapper so
                 the two buttons sit at the far right of the toolbar
                 (mirroring the back-arrow on the far left). Both are
                 hidden once the wet-signed CAL-letter scan is uploaded
                 or status leaves draft/pending. */}
              {(canEditCalc || (canCancelCalc && hasSavedData)) && (
                <div className="ml-auto flex items-center gap-2">
                  {canEditCalc && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(
                          `/resource-calculation/create?edit=${encodeURIComponent(calcId || "")}`,
                        )
                      }
                      className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] text-[#4f46e5] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#818cf8] dark:bg-[#1a1d2e] text-xs sm:text-sm font-medium"
                      data-testid="button-edit-calculation"
                    >
                      <PencilIcon className="size-4" />
                      ແກ້ໄຂຂໍ້ມູນ
                    </Button>
                  )}
                  {canCancelCalc && hasSavedData && (
                    <Button
                      variant="outline"
                      onClick={() => setShowCancelModal(true)}
                      className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#fca5a5] text-[#dc2626] bg-[#fff5f5] hover:bg-[#fee2e2] hover:border-[#f87171] text-xs sm:text-sm font-medium"
                      data-testid="button-cancel-calculation"
                    >
                      <XCircleIcon className="size-4" />
                      ຍົກເລີກການຄຳນວນ
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 p-3 sm:p-6">
          {/* ── TaxRIS auto-create failure banner ──
             Shown when the most recent createNaturalResourceBarCode attempt
             failed (e.g. CD 610). Explains why no barcode exists — and why the
             top-bar "ສົ່ງໄປ TaxRIS" button is hidden — instead of offering a
             send button that would just fail again. Keeps a manual retry for
             when the underlying issue (e.g. TaxRIS registration) is resolved. */}
          {taxrisCreateError && !taxrisSent && !taxrisPaid && (
            <div className="rounded-xl border border-[#fca5a5] bg-[#fff5f5] px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <span className="text-lg leading-none">⚠️</span>
                <div className="min-w-0">
                  <p className="font-semibold text-[#b91c1c] text-sm">
                    ສ້າງ barcode TaxRIS ບໍ່ໄດ້ · CD {taxrisCreateError.cd}
                  </p>
                  <p className="text-xs text-[#7f1d1d] mt-0.5">
                    {taxrisCreateError.hint}
                  </p>
                </div>
              </div>
              <Button
                onClick={onRetryTaxris}
                disabled={taxrisSending}
                className="h-9 gap-2 px-3 rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#fca5a5] text-[#dc2626] hover:bg-[#fee2e2] text-xs shrink-0"
              >
                {taxrisSending ? (
                  <div className="size-4 border-2 border-[#dc2626] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <SendIcon className="size-4" />
                )}
                {taxrisSending ? "ກຳລັງສົ່ງ..." : "ລອງສ້າງ barcode ໃໝ່"}
              </Button>
            </div>
          )}
          {/* ── Company Info Card ── */}
          <div
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            data-testid="card-company-info-top"
          >
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs  font-medium"
                  data-testid="badge-calc-id-top"
                >
                  ລະຫັດທຸລະກິດ: {displayId}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs  font-medium ${calcStatus === "approved"
                    ? "bg-[#dcfce7] text-[#16a34a]"
                    : calcStatus === "rejected"
                      ? "bg-[#fef2f2] text-[#dc2626]"
                      : "bg-[#fff3e1] text-[#f59e0b]"
                    }`}
                  data-testid="badge-status-top"
                >
                  {statusBadgeTop}
                </span>
              </div>
              <h2
                className=" font-bold text-[#202020] dark:text-white text-base sm:text-lg leading-snug"
                data-testid="text-company-name-top"
              >
                {displayCompany}
              </h2>
              <p
                className=" text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5"
                data-testid="text-meta-top"
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                {hasSavedData ? formatLaoDate(savedCalc.createdAt) : "12 ຕຸລາ 2024"}
                <span className="text-[#cbd5e1]">|</span>
                ປະເພດແຮ່:{" "}
                {hasSavedData
                  ? savedCalc.mineral
                  : "ທອງແດງ (Copper Concentrate)"}
              </p>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
              <p className="text-[10px] text-[#94a3b8]  uppercase tracking-wide">
                ສະຖານະປັດຈຸບັນ
              </p>
              <span
                className={` font-bold text-sm ${calcStatus === "approved"
                  ? "text-[#16a34a]"
                  : calcStatus === "rejected"
                    ? "text-[#dc2626]"
                    : "text-[#f59e0b]"
                  }`}
                data-testid="text-status-label-top"
              >
                {statusLabelTop}
              </span>
            </div>
          </div>

          {/* ── Orange-zone action panel ─────────────────────────
             Primary download / upload / approve flow, hoisted out
             of the right sidebar so the user can act without
             scrolling. Same gating as the legacy sidebar panel. */}
          {workflowSteps &&
            currentStepForUser >= 0 &&
            !mustSendTaxRisBeforeCommitment &&
            (() => {
              const activeStep = workflowSteps[currentStepForUser];
              const stepType = activeStep?.stepType ?? "approve";
              const showRejectButton = stepType === "approve";
              const needsSignedDoc =
                stepRequiresSignedDocument(activeStep);
              const hasSignedDoc = stepHasSignedDocument(activeStep);
              const signedDoc = activeStep?.signedDocument;
              const hasCommitmentNotice =
                stepHasCommitmentNotice(activeStep);
              const commitmentNotice = activeStep?.commitmentNotice;
              const stepAction = activeStep?.action || "";
              const isTaxRisPaymentStep =
                stepType === "api" &&
                (stepAction.includes("TaxRIS") ||
                  stepAction.includes("ຊຳລະເງິນ"));
              const taxrisPaid = savedCalc?.taxrisStatus === "paid";
              // Legacy records may still carry a commitmentNotice attachment.
              // It is evidence only now; approval is gated by TaxRIS paid/ref,
              // not by uploading a file into this page.
              const isTaxRisReviewStep =
                isTaxRisPaymentStep && hasCommitmentNotice;
              const generatedDocTab: "letter" | "invoice" | "obligation" =
                isCommitmentApprovalStep
                  ? "obligation"
                  : isTaxRisReviewStep
                    ? "invoice"
                    : "letter";
              const generatedDocLabel = isCommitmentApprovalStep
                ? "ໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນແຮ່ທາດ"
                : isTaxRisReviewStep
                  ? "ຫຼັກຖານຊຳລະ TaxRIS"
                  : "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ";
              const advanceLabel = (() => {
                if (isCommitmentApprovalStep)
                  return "ອະນຸມັດ & ອອກໃບຢັ້ງຢືນ";
                if (stepType === "acknowledge")
                  return "ຮັບຮູ້ ແລະ ສົ່ງຕໍ່";
                if (stepType === "submit_approve")
                  return "ສ້າງ ແລະ ອະນຸມັດ";
                if (stepType === "creator") return "ສົ່ງເອກະສານ";
                return "ອະນຸມັດ ແລະ ສົ່ງຕໍ່";
              })();
              // Signed steps (CAL/OBL) now approve via the OTP e-signature
              // dialog instead of a wet-scan upload — the gate is "has the
              // approver enrolled a signature?" not "has a file been uploaded?".
              const approveDisabled =
                (needsSignedDoc && !signatureEnrolled) ||
                (isTaxRisPaymentStep && !taxrisPaid);
              // Decide which UI mode to render. The three modes are
              // mutually exclusive so TaxRIS never shows the old upload
              // dropzone. TaxRIS proof is the paid/ref status from the
              // integration or manual confirmation, while CAL/OBL use OTP.
              //   - "taxris" — Step 3 payment confirmation. No upload.
              //   - "signed" — CAL approval (Step 2) or OBL approval (Step 4).
              //     Download the generated letter for review, then OTP-sign it.
              //   - "review" — acknowledge / submit_approve / api steps with
              //     a generated doc to read before clicking Approve.
              const mode: "taxris" | "signed" | "review" =
                isTaxRisPaymentStep
                  ? "taxris"
                  : needsSignedDoc
                    ? "signed"
                    : "review";
              const headerTitle =
                mode === "taxris"
                  ? "ຂັ້ນຕອນຢືນຢັນ TaxRIS"
                  : mode === "signed"
                    ? "ຂັ້ນຕອນເຊັນ ແລະ ປະທັບຕາ"
                    : "ຂັ້ນຕອນກວດສອບ ແລະ ອະນຸມັດ";
              const headerSubtitle =
                mode === "taxris"
                  ? "ກວດວ່າ TaxRIS ຊຳລະສຳເລັດ ແລະ ມີເລກອ້າງອີງແລ້ວ → ກົດອະນຸມັດເພື່ອໄປຂັ້ນຕອນອອກໃບຢັ້ງຢືນ"
                  : mode === "signed"
                    ? "ດາວໂຫຼດ PDF ເພື່ອກວດອ່ານ → ກົດອະນຸມັດ → ຢືນຢັນ OTP → ລະບົບໃສ່ລາຍເຊັນ ແລະ ຕາປະທັບອັດຕະໂນມັດ"
                    : "ກວດສອບເອກະສານໃຫ້ຄົບຖ້ວນ ກ່ອນກົດອະນຸມັດ ແລະ ສົ່ງຕໍ່";
              return (
                <div
                  className="rounded-xl border border-[#fed7aa] bg-gradient-to-br from-[#fff7ed] to-[#ffedd5] dark:from-[#2a1a0a]/30 dark:via-[#1f1722]/30 dark:to-[#1a1d2e]/40 dark:border-[#7c2d12]/50 p-4 sm:p-5 flex flex-col gap-4"
                  data-testid="card-action-panel-orange"
                  data-mode={mode}
                >
                  {/* Header row — title + workflow hint adapt to the
                     current mode so the staff sees instructions for
                     this specific stage only. */}
                  <div className="flex items-start gap-3">
                    <span className="size-9 rounded-lg bg-[#fb923c] flex items-center justify-center shrink-0">
                      <PaperclipIcon className="size-4 text-white" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-[#9a3412] dark:text-[#fed7aa]">
                        {headerTitle} —{" "}
                        <span className="font-semibold text-[#7c2d12] dark:text-[#fdba74]">
                          {activeStep?.action}
                        </span>
                      </h3>
                      <p className="text-[11px] text-[#c2410c] dark:text-[#fdba74] mt-0.5">
                        {headerSubtitle}
                      </p>
                    </div>
                  </div>

                  {/* Mode "taxris": payment confirmation only. The old
                     TaxRIS notice upload is no longer part of the active
                     approval flow. */}
                  {mode === "taxris" &&
                    (taxrisPaid ? (
                      <div
                        className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] dark:bg-[#0f2a1a]/50 dark:border-[#166534] p-4"
                        data-testid="orange-taxris-payment-confirmed"
                      >
                        <div className="flex items-start gap-3">
                          <CheckCircle2Icon className="size-5 text-[#16a34a] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#166534] dark:text-[#bbf7d0]">
                              TaxRIS ຊຳລະສຳເລັດ — ບໍ່ຕ້ອງອັບໂຫຼດໄຟລ໌
                            </p>
                            <p className="text-[11px] text-[#15803d] dark:text-[#86efac] mt-0.5 leading-relaxed">
                              ຫຼັກຖານການຊຳລະມາຈາກສະຖານະ TaxRIS
                              {savedCalc?.taxrisPaymentRef
                                ? ` · Ref: ${savedCalc.taxrisPaymentRef}`
                                : ""}
                              {savedCalc?.taxrisBarcode
                                ? ` · Barcode: ${savedCalc.taxrisBarcode}`
                                : ""}
                              {savedCalc?.taxrisTrackingNumber
                                ? ` · Tracking: ${savedCalc.taxrisTrackingNumber}`
                                : ""}
                            </p>
                            {hasCommitmentNotice && commitmentNotice?.url && (
                              <a
                                href={commitmentNotice.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#4f46e5] hover:underline"
                                data-testid="orange-link-legacy-commitment-notice"
                              >
                                <EyeIcon className="size-3.5" />
                                ເບິ່ງໄຟລ໌ TaxRIS ເດີມທີ່ເຄີຍແນບໄວ້
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="border border-[#fed7aa] bg-[#fff7ed] rounded-xl p-4">
                        <div className="flex items-start gap-2">
                          <ClockIcon className="size-4 text-[#d97706] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#9a3412]">
                              ລໍຖ້າລູກຄ້າຊຳລະ TaxRIS
                            </p>
                            <p className="text-[11px] text-[#c2410c] mt-0.5 leading-relaxed">
                              ໄປທີ່ tab <strong>ໃບແຈ້ງມອບ TaxRIS</strong>{" "}
                              → ກົດ <strong>ສົ່ງໄປ TaxRIS</strong> ແລ້ວ{" "}
                              <strong>ລໍຖ້າລູກຄ້າຊຳລະ</strong> (ກວດສະຖານະ TaxRIS) ກ່ອນ.
                              ຫຼັງກວດພົບການຊຳລະແລ້ວ ໃຫ້ບັນທຶກເລກອ້າງອີງ
                              ເພື່ອເປີດການອະນຸມັດ.
                            </p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                              <Input
                                value={manualTaxrisPaymentRef}
                                onChange={(e) =>
                                  setManualTaxrisPaymentRef(e.target.value)
                                }
                                placeholder="TaxRIS receipt / bill id / barcode"
                                className="h-10 bg-white dark:bg-[#1a1d2e] border-[#fed7aa]"
                                data-testid="input-taxris-payment-ref"
                              />
                              <Button
                                type="button"
                                onClick={handleRecordTaxRisPaid}
                                disabled={
                                  recordingTaxrisPayment ||
                                  manualTaxrisPaymentRef.trim().length === 0
                                }
                                className="h-10 gap-2 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-bold"
                                data-testid="button-record-taxris-paid"
                              >
                                {recordingTaxrisPayment ? (
                                  <div className="size-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                ) : (
                                  <CheckCircle2Icon className="size-4" />
                                )}
                                {recordingTaxrisPayment
                                  ? "ກຳລັງບັນທຶກ..."
                                  : "ບັນທຶກວ່າຊຳລະແລ້ວ"}
                              </Button>
                            </div>
                            <p className="text-[10px] text-[#9a3412] mt-2 leading-relaxed">
                              ໃຊ້ເມື່ອກວດສອບແລ້ວວ່າ TaxRIS/ທະນາຄານຮັບຊຳລະແລ້ວ.
                              ຫຼັງບັນທຶກ ປຸ່ມອະນຸມັດຈະເປີດໃຫ້ໄປຂັ້ນຕໍ່ໄປ.
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}

                  {/* Mode "signed": the approver downloads the generated
                     document for reference, then approves via the OTP-verified
                     e-signature flow — the signature + stamp are injected
                     automatically, so there is no wet-scan upload anymore. */}
                  {mode === "signed" && (
                    <div className="flex flex-col gap-3">
                      <button
                        type="button"
                        onClick={() => downloadDocPdfForTab(generatedDocTab)}
                        disabled={docDownloading}
                        className="flex items-center justify-center gap-2 px-4 h-12 rounded-lg border border-[#4f46e5] bg-white dark:bg-[#1a1d2e] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] dark:bg-[#1a1d2e] dark:hover:bg-[#1e2235] transition-colors text-sm font-bold disabled:opacity-60 disabled:cursor-wait"
                        data-testid="orange-button-download-doc"
                      >
                        <DownloadIcon className="size-4" />
                        {docDownloading
                          ? "ກຳລັງສ້າງ PDF..."
                          : `ດາວໂຫຼດ ${generatedDocLabel} (PDF)`}
                      </button>
                      {signatureEnrolled ? (
                        <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] text-[#4338ca] dark:text-[#a5b4fc] text-[12px]">
                          <ShieldCheckIcon className="size-4 shrink-0 mt-0.5" />
                          <span>
                            ລະບົບຈະໃສ່ລາຍເຊັນ ແລະ ຕາປະທັບຂອງທ່ານລົງເອກະສານໃຫ້ອັດຕະໂນມັດ
                            ຫຼັງກົດ “{advanceLabel}” ແລະ ຢືນຢັນ OTP.
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#fff7ed] dark:bg-[#2a1e12] text-[#9a3412] dark:text-[#fdba74] text-[12px]">
                          <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
                          <span>
                            ທ່ານຍັງບໍ່ໄດ້ລົງທະບຽນລາຍເຊັນ.{" "}
                            <button
                              type="button"
                              className="underline font-bold"
                              onClick={() => navigate("/my-signature")}
                              data-testid="orange-link-enroll-signature"
                            >
                              ລົງທະບຽນລາຍເຊັນ
                            </button>{" "}
                            ກ່ອນອະນຸມັດ.
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode "review": legacy TaxRIS attachments can still be
                     viewed read-only. Otherwise fall back to the generated-doc
                     download button used for acknowledge / submit_approve
                     steps. */}
                  {mode === "review" &&
                    (hasCommitmentNotice && commitmentNotice?.url ? (
                      <div className="flex flex-col gap-2 rounded-lg border border-[#bae6fd] bg-white dark:bg-[#1a1d2e] dark:border-[#075985] overflow-hidden">
                        <div className="flex items-center gap-3 px-3 py-2.5 border-b border-[#e2e8f0] dark:border-[#1e3a8a] bg-[#f0f9ff] dark:bg-[#0c1d2e]">
                          <div className="size-8 rounded-md bg-white dark:bg-[#1a1d2e] border border-[#bae6fd] dark:border-[#075985] flex items-center justify-center shrink-0">
                            <FileTextIcon className="size-4 text-[#0284c7]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p
                              className="text-sm font-bold text-[#075985] dark:text-[#7dd3fc] truncate"
                              title={commitmentNotice.fileName}
                            >
                              {commitmentNotice.fileName}
                            </p>
                            <p className="text-[10px] text-[#0369a1] dark:text-[#7dd3fc]">
                              ໃບແຈ້ງມອບຈາກ TaxRIS · {formatBytes(commitmentNotice.sizeBytes)}
                              {commitmentNotice.uploadedAt
                                ? ` · ${commitmentNotice.uploadedAt}`
                                : ""}
                            </p>
                          </div>
                          <a
                            href={commitmentNotice.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md border border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[11px] font-bold"
                            data-testid="orange-button-view-commitment-notice"
                          >
                            <EyeIcon className="size-3" />
                            ເບິ່ງເຕັມຈໍ
                          </a>
                        </div>
                        {(commitmentNotice.mimeType || "").startsWith("image/") ? (
                          <div className="bg-[#f8fafc] dark:bg-[#0f172a] p-3 flex items-center justify-center">
                            <img
                              src={commitmentNotice.url}
                              alt={commitmentNotice.fileName}
                              className="max-w-full max-h-[420px] object-contain rounded border border-[#e2e8f0] dark:border-[#2d3348]"
                            />
                          </div>
                        ) : (
                          <iframe
                            src={commitmentNotice.url}
                            title={commitmentNotice.fileName}
                            className="w-full bg-white dark:bg-[#1a1d2e]"
                            style={{ height: 420, border: 0 }}
                          />
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => downloadDocPdfForTab(generatedDocTab)}
                        disabled={docDownloading}
                        className="flex items-center justify-center gap-2 px-4 h-12 rounded-lg border-2 border-[#4f46e5] bg-white dark:bg-[#1a1d2e] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] dark:bg-[#1a1d2e] dark:hover:bg-[#1e2235] transition-colors text-sm font-bold disabled:opacity-60 disabled:cursor-wait"
                        data-testid="orange-button-download-doc"
                      >
                        <DownloadIcon className="size-4" />
                        {docDownloading
                          ? "ກຳລັງສ້າງ PDF..."
                          : `ດາວໂຫຼດ ${generatedDocLabel} (PDF)`}
                      </button>
                    ))}

                  {/* Action buttons — right-aligned at the bottom of
                     the panel. Reject is the outline secondary; Approve
                     is the primary green pill. The textarea was removed
                     per design — when a reject reason is required we
                     prompt for it inline instead of always-on textarea. */}
                  <div className="flex justify-end gap-2">
                    {showRejectButton && (
                      <button
                        type="button"
                        onClick={() => {
                          // Capture rejection reason on demand. CAL/CAL-like
                          // steps require a reason; OBL marks it optional.
                          // We seed approvalComment from the prompt so the
                          // existing handler keeps working unchanged.
                          const required = !isCommitmentApprovalStep;
                          const reason = window.prompt(
                            required
                              ? "ກະລຸນາໃສ່ເຫດຜົນໃນການປະຕິເສດ (ບັງຄັບ)"
                              : "ເພີ່ມຄຳເຫັນ (ບໍ່ບັງຄັບ)",
                            approvalComment,
                          );
                          if (required && (!reason || !reason.trim())) {
                            return;
                          }
                          setApprovalComment(reason || "");
                          // Defer to next tick so state flushes before
                          // the handler reads approvalComment.
                          setTimeout(() => handleRejectWorkflow(), 0);
                        }}
                        className="h-11 gap-2 px-4 rounded-lg border border-[#fecaca] bg-white dark:bg-[#1a1d2e] text-[#dc2626] hover:bg-[#fef2f2] hover:border-[#f87171] dark:bg-[#1a1d2e] dark:hover:bg-[#1e2235] inline-flex items-center justify-center text-sm font-medium transition-colors"
                        data-testid="orange-button-reject"
                      >
                        <XCircleIcon className="size-4" />
                        ປະຕິເສດ
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        // Signed steps (CAL/OBL) go through the OTP-verified
                        // e-signature dialog; every other step type keeps the
                        // legacy client advance.
                        if (needsSignedDoc) {
                          openOtp({
                            docType: "calc",
                            entityId: savedCalc?.id ?? calcId ?? "",
                            stepIndex: currentStepForUser,
                          });
                        } else {
                          void handleAdvanceWorkflow();
                        }
                      }}
                      disabled={approveDisabled}
                      title={
                        approveDisabled
                          ? isTaxRisPaymentStep && !taxrisPaid
                            ? "ຕ້ອງຢືນຢັນວ່າ TaxRIS ຊຳລະແລ້ວກ່ອນ"
                            : "ຕ້ອງລົງທະບຽນລາຍເຊັນກ່ອນອະນຸມັດ"
                          : undefined
                      }
                      className="h-11 gap-2 px-5 rounded-lg text-white text-sm font-bold inline-flex items-center justify-center transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      style={{
                        background: approveDisabled
                          ? "linear-gradient(135deg,#94a3b8,#64748b)"
                          : "linear-gradient(135deg,#22c55e,#16a34a)",
                      }}
                      data-testid="orange-button-approve"
                    >
                      <CheckCircle2Icon className="size-4" />
                      {advanceLabel}
                    </button>
                  </div>
                </div>
              );
            })()}

          {SHOW_TAXRIS_SANDBOX && (
            <div
              className="bg-white dark:bg-[#1a1d2e] border border-[#dbeafe] dark:border-[#1e3a8a] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col gap-4"
              data-testid="card-taxris-sandbox"
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#0f172a] dark:text-white text-base">
                      TaxRIS Sandbox
                    </h2>
                    <Badge className="rounded-lg bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] hover:bg-[#eff6ff]">
                      Observe mode
                    </Badge>
                    {taxrisSandboxPreview && (
                      <Badge
                        className={`rounded-lg border hover:bg-inherit ${taxrisSandboxPreview.ready
                            ? "bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]"
                            : "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]"
                          }`}
                      >
                        {taxrisSandboxPreview.ready ? "Ready" : "Missing data"}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">
                    แยกจาก mock TaxRIS เดิม ใช้ตรวจ payload/response/callback
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTaxRisSandboxPreview}
                    disabled={taxrisSandboxLoading}
                    className="h-9 gap-2 rounded-lg border-[#bfdbfe] text-[#1d4ed8] hover:bg-[#eff6ff]"
                  >
                    {taxrisSandboxLoading ? (
                      <div className="size-4 border-2 border-[#1d4ed8] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <FileTextIcon className="size-4" />
                    )}
                    Preview
                  </Button>
                  <Button
                    type="button"
                    onClick={handleTaxRisSandboxSend}
                    disabled={taxrisSandboxSending}
                    className="h-9 gap-2 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white"
                  >
                    {taxrisSandboxSending ? (
                      <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <SendIcon className="size-4" />
                    )}
                    Send Sandbox
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTaxRisSandboxPoll}
                    disabled={taxrisSandboxPolling || !latestTaxRisSandboxRecord}
                    className="h-9 gap-2 rounded-lg border-[#d1d5db] text-[#475569] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                  >
                    {taxrisSandboxPolling ? (
                      <div className="size-4 border-2 border-[#475569] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ClockIcon className="size-4" />
                    )}
                    Poll Status
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#475569]">HS Code</Label>
                  <Input
                    value={taxrisSandboxHsCode}
                    onChange={(event) => setTaxrisSandboxHsCode(event.target.value)}
                    placeholder="26.01"
                    className="h-9 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#475569]">License No.</Label>
                  <Input
                    value={taxrisSandboxLicense}
                    onChange={(event) =>
                      setTaxrisSandboxLicense(event.target.value)
                    }
                    placeholder="LIC-001"
                    className="h-9 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#475569]">USD/LAK</Label>
                  <Input
                    value={taxrisSandboxExchangeRate}
                    onChange={(event) =>
                      setTaxrisSandboxExchangeRate(event.target.value)
                    }
                    inputMode="decimal"
                    className="h-9 rounded-lg"
                  />
                </div>
              </div>

              {(taxrisSandboxPreview || latestTaxRisSandboxRecord) && (
                <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
                  {taxrisSandboxPreview && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-3 overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0f172a] dark:text-white">
                          Payload Preview
                        </p>
                        <p className="text-xs text-[#64748b]">
                          {taxrisSandboxPreview.payload.mineral_items.length} items
                          {" • "}
                          {taxrisSandboxPreview.payload.total_payable_usd.toLocaleString()}{" "}
                          USD
                        </p>
                      </div>
                      {taxrisSandboxPreview.missingFields.length > 0 && (
                        <div className="mt-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]">
                          Missing: {taxrisSandboxPreview.missingFields.join(", ")}
                        </div>
                      )}
                      {taxrisSandboxPreview.warnings.length > 0 && (
                        <div className="mt-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                          {taxrisSandboxPreview.warnings.join(" • ")}
                        </div>
                      )}
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-medium text-[#2563eb]">
                          JSON payload
                        </summary>
                        <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-[#0f172a] p-3 text-[11px] leading-relaxed text-[#e2e8f0]">
                          {JSON.stringify(taxrisSandboxPreview.payload, null, 2)}
                        </pre>
                      </details>
                    </div>
                  )}

                  {latestTaxRisSandboxRecord && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0f172a] dark:text-white">
                          Latest Record #{latestTaxRisSandboxRecord.id}
                        </p>
                        <Badge className="rounded-lg bg-[#f1f5f9] text-[#334155] dark:text-[#cbd5e1] hover:bg-[#f1f5f9]">
                          {latestTaxRisSandboxRecord.status}
                        </Badge>
                      </div>
                      <div className="mt-3 grid gap-2 text-xs text-[#475569]">
                        <div className="flex justify-between gap-3">
                          <span>RIS Debt</span>
                          <span className="font-medium text-[#0f172a] dark:text-white text-right">
                            {latestTaxRisSandboxRecord.ris_debt_id || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span>Bill ID</span>
                          <span className="font-medium text-[#0f172a] dark:text-white text-right">
                            {latestTaxRisSandboxRecord.bill_id || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span>Receipt</span>
                          <span className="font-medium text-[#0f172a] dark:text-white text-right">
                            {latestTaxRisSandboxRecord.receipt_number || "-"}
                          </span>
                        </div>
                      </div>
                      {latestTaxRisSandboxRecord.last_error && (
                        <div className="mt-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]">
                          {latestTaxRisSandboxRecord.last_error}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {SHOW_TAXRIS_GATEWAY && !savedCalc?.taxrisBarcode && (
            <div
              className="bg-white dark:bg-[#1a1d2e] border border-[#fed7aa] dark:border-[#7c2d12] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col gap-4"
              data-testid="card-taxris-gateway"
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#0f172a] dark:text-white text-base">
                      TaxRIS Gateway
                    </h2>
                    <Badge className="rounded-lg bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa] hover:bg-[#fff7ed]">
                      ຂອງຈິງ · Live
                    </Badge>
                    {taxrisGwPingResult && (
                      <Badge
                        className={`rounded-lg border hover:bg-inherit ${taxrisGwPingResult.ok
                            ? "bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]"
                            : "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]"
                          }`}
                      >
                        {taxrisGwPingResult.ok
                          ? "ເຊື່ອມຕໍ່ໄດ້"
                          : `CD ${taxrisGwPingResult.result?.CD ?? "?"}`}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">
                    ຕໍ່ gateway ຈິງ (HASH_KEY) — createNaturalResourceBarCode ·
                    TIN ຕ້ອງລົງທະບຽນໃນ TAXRIS ກ່ອນ
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTaxRisGatewayPing}
                    disabled={taxrisGwPinging}
                    className="h-9 gap-2 rounded-lg border-[#fed7aa] text-[#c2410c] hover:bg-[#fff7ed]"
                  >
                    {taxrisGwPinging ? (
                      <div className="size-4 border-2 border-[#c2410c] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ClockIcon className="size-4" />
                    )}
                    ທົດສອບເຊື່ອມຕໍ່
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTaxRisGatewayPreview}
                    disabled={taxrisGwLoading}
                    className="h-9 gap-2 rounded-lg border-[#bfdbfe] text-[#1d4ed8] hover:bg-[#eff6ff]"
                  >
                    {taxrisGwLoading ? (
                      <div className="size-4 border-2 border-[#1d4ed8] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <FileTextIcon className="size-4" />
                    )}
                    ແມັບ payload
                  </Button>
                  <Button
                    type="button"
                    onClick={handleTaxRisGatewayCreate}
                    disabled={
                      taxrisGwSending ||
                      !taxrisGwPayloadText ||
                      (taxrisGwPreview?.tinRegistered === false &&
                        !taxrisGwForce)
                    }
                    className="h-9 gap-2 rounded-lg bg-[#ea580c] hover:bg-[#c2410c] text-white disabled:opacity-50"
                  >
                    {taxrisGwSending ? (
                      <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <SendIcon className="size-4" />
                    )}
                    ສ້າງ barcode
                  </Button>
                </div>
              </div>

              {taxrisGwPingResult && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${taxrisGwPingResult.ok
                      ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                      : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                    }`}
                >
                  Ping: HTTP {taxrisGwPingResult.httpStatus ?? "-"} • CD{" "}
                  {taxrisGwPingResult.result?.CD ?? "-"} •{" "}
                  {taxrisGwPingResult.result?.MSG ??
                    taxrisGwPingResult.errorMessage ??
                    ""}{" "}
                  • {taxrisGwPingResult.durationMs}ms
                </div>
              )}

              {taxrisGwPreview && taxrisGwPreview.tinRegistered != null && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${taxrisGwPreview.tinRegistered
                      ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                      : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                    }`}
                >
                  {taxrisGwPreview.tinRegistered
                    ? `✓ TIN ${taxrisGwPreview.tin ?? ""} ລົງທະບຽນ TAXRIS ແລ້ວ — ສ້າງ barcode ໄດ້`
                    : `✗ TIN ${taxrisGwPreview.tin ?? ""} ຍັງບໍ່ລົງທະບຽນ TAXRIS (${taxrisGwPreview.tinMessage ?? ""}) — ສ້າງ barcode ບໍ່ໄດ້`}
                </div>
              )}

              {taxrisGwPreview?.tinRegistered === false && (
                <label className="flex items-center gap-2 text-xs text-[#b91c1c] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={taxrisGwForce}
                    onChange={(e) => setTaxrisGwForce(e.target.checked)}
                    className="size-4 rounded border-[#fecaca] accent-[#ea580c]"
                  />
                  ບັງຄັບສ້າງ ເຖິງ TIN ບໍ່ລົງທະບຽນ (ທົດສອບ — TaxRIS ອາດ reject 999)
                </label>
              )}

              {taxrisGwPreview &&
                (taxrisGwPreview.missingFields.length > 0 ||
                  taxrisGwPreview.unknownCodes.length > 0 ||
                  taxrisGwPreview.warnings.length > 0) && (
                  <div className="grid gap-2">
                    {taxrisGwPreview.missingFields.length > 0 && (
                      <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]">
                        ຂາດ (required): {taxrisGwPreview.missingFields.join(", ")}
                      </div>
                    )}
                    {taxrisGwPreview.unknownCodes.length > 0 && (
                      <div className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                        ຕ້ອງໃສ່ master code: {taxrisGwPreview.unknownCodes.join(", ")}
                      </div>
                    )}
                    {taxrisGwPreview.warnings.length > 0 && (
                      <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] px-3 py-2 text-xs text-[#475569]">
                        {taxrisGwPreview.warnings.join(" • ")}
                      </div>
                    )}
                  </div>
                )}

              {taxrisGwPayloadText && (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#475569]">
                      ປະເພດຂາຍ · MIN_SAL_TP
                    </Label>
                    <select
                      value={String(gwPayloadObj?.MIN_SAL_TP ?? "")}
                      onChange={(e) =>
                        patchGwPayload("MIN_SAL_TP", e.target.value)
                      }
                      className="h-9 w-full rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f172a] px-2 text-sm text-[#0f172a] dark:text-[#e2e8f0]"
                    >
                      <option value="">— ເລືອກ —</option>
                      <option value="01">01 — ພາຍໃນ</option>
                      <option value="02">02 — ສົ່ງອອກ (ດ້ວຍຕົນເອງ)</option>
                      <option value="03">03 — ສົ່ງອອກ (ໂດຍຜູ້ອື່ນ)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-[#475569]">
                      ປະເທດປາຍທາງ · MIN_EXP_NAT_TP
                    </Label>
                    <select
                      value={String(gwPayloadObj?.MIN_EXP_NAT_TP ?? "")}
                      onChange={(e) =>
                        patchGwPayload("MIN_EXP_NAT_TP", e.target.value)
                      }
                      className={`h-9 w-full rounded-lg border bg-white dark:bg-[#0f172a] px-2 text-sm text-[#0f172a] dark:text-[#e2e8f0] ${String(gwPayloadObj?.MIN_EXP_NAT_TP ?? "") ? "border-[#e2e8f0] dark:border-[#2d3348]" : "border-[#fecaca]"}`}
                    >
                      <option value="">— ເລືອກ —</option>
                      {gwCountries.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.code} — {o.nameLao || o.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-[#475569]">
                      ດ່ານສົ່ງອອກ · MIN_EXP_BORDER
                    </Label>
                    <select
                      value={String(gwPayloadObj?.MIN_EXP_BORDER ?? "")}
                      onChange={(e) =>
                        patchGwPayload("MIN_EXP_BORDER", e.target.value)
                      }
                      className={`h-9 w-full rounded-lg border bg-white dark:bg-[#0f172a] px-2 text-sm text-[#0f172a] dark:text-[#e2e8f0] ${String(gwPayloadObj?.MIN_EXP_BORDER ?? "") ? "border-[#e2e8f0] dark:border-[#2d3348]" : "border-[#fecaca]"}`}
                    >
                      <option value="">— ເລືອກ —</option>
                      {gwCheckpoints.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.code} — {o.nameLao || o.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-[#475569]">
                      ຂົນສົ່ງດ້ວຍ · MIN_TRSPORT_TP
                    </Label>
                    <select
                      value={String(gwPayloadObj?.MIN_TRSPORT_TP ?? "")}
                      onChange={(e) =>
                        patchGwPayload("MIN_TRSPORT_TP", e.target.value)
                      }
                      className="h-9 w-full rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f172a] px-2 text-sm text-[#0f172a] dark:text-[#e2e8f0]"
                    >
                      <option value="">— ເລືອກ —</option>
                      {gwTransports.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.code} — {o.nameLao || o.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-[#475569]">
                      ສະຖານີລົດໄຟ · MIN_TRAIN_ST{" "}
                      <span className="text-[#94a3b8]">(TAXRIS ບັງຄັບ)</span>
                    </Label>
                    <select
                      value={String(gwPayloadObj?.MIN_TRAIN_ST ?? "")}
                      onChange={(e) =>
                        patchGwPayload("MIN_TRAIN_ST", e.target.value)
                      }
                      className={`h-9 w-full rounded-lg border bg-white dark:bg-[#0f172a] px-2 text-sm text-[#0f172a] dark:text-[#e2e8f0] ${String(gwPayloadObj?.MIN_TRAIN_ST ?? "") ? "border-[#e2e8f0] dark:border-[#2d3348]" : "border-[#fecaca]"}`}
                    >
                      <option value="">— ເລືອກ —</option>
                      {gwStations.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.code} — {o.nameLao || o.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {taxrisGwPayloadText && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#475569]">
                    Payload JSON (ດິບ — dropdown ດ້ານເທິງ patch ໃຫ້ອັດຕະໂນມັດ;
                    ແກ້ມືໄດ້)
                  </Label>
                  <textarea
                    value={taxrisGwPayloadText}
                    onChange={(event) =>
                      setTaxrisGwPayloadText(event.target.value)
                    }
                    spellCheck={false}
                    className="w-full h-72 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#0f172a] p-3 font-mono text-[11px] leading-relaxed text-[#e2e8f0]"
                  />
                </div>
              )}

              {taxrisGwResult && (
                <div
                  className={`rounded-lg border p-3 ${taxrisGwResult.ok
                      ? "border-[#a7f3d0] bg-[#ecfdf5]"
                      : "border-[#fecaca] bg-[#fef2f2]"
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0f172a] dark:text-white">
                      {taxrisGwResult.ok
                        ? "ສ້າງ barcode ສຳເລັດ"
                        : "ສ້າງ barcode ບໍ່ສຳເລັດ"}
                    </p>
                    <Badge className="rounded-lg bg-[#f1f5f9] text-[#334155] dark:text-[#cbd5e1] hover:bg-[#f1f5f9]">
                      CD {taxrisGwResult.result?.CD ?? "-"}
                    </Badge>
                  </div>
                  {!taxrisGwResult.ok && (
                    <p className="mt-2 text-sm text-[#b91c1c]">
                      {taxrisGatewayCdHint(taxrisGwResult.result?.CD) ??
                        taxrisGwResult.result?.MSG ??
                        taxrisGwResult.errorMessage}
                    </p>
                  )}
                  {taxrisGwResult.barcode && (
                    <p className="mt-2 text-sm font-mono font-semibold text-[#047857]">
                      BARCD: {taxrisGwResult.barcode}
                    </p>
                  )}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-[#2563eb]">
                      raw response
                    </summary>
                    <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-[#0f172a] p-3 text-[11px] leading-relaxed text-[#e2e8f0]">
                      {JSON.stringify(taxrisGwResult.raw, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </div>
          )}

          {/* ── Main two-column layout ── */}
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1 flex flex-col gap-6 min-w-0">
              {/* ── Document Viewer ── */}
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden shadow-sm">
                {/* Card header — section title left, fullscreen button
                   right. Padding matches the section headers in the
                   input summary cards below (px-5 py-4 ≈ p-5 mb-4). */}
                <div
                  className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]"
                  data-testid="header-doc-section"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                      <FileTextIcon className="size-4 text-[#4f46e5]" />
                    </span>
                    <h3 className="font-bold text-[#202020] dark:text-white text-base truncate">
                      ເອກະສານຄ່າຊັບພະຍາກອນແຮ່ທາດ
                    </h3>
                  </div>
                  {/* Fullscreen — always rendered so the toolbar
                     position stays stable across tabs. Disabled when
                     the active tab has nothing to open (salesNotice
                     placeholder / signed mode with no signed doc). */}
                  {(() => {
                    // Resolve href based on tab + view mode.
                    let href: string | null = null;
                    let hoverClass =
                      "hover:border-[#4f46e5] hover:text-[#4f46e5]";
                    if (docViewMode === "signed") {
                      hoverClass =
                        "hover:border-[#b45309] hover:text-[#b45309]";
                      if (currentTabSignedDoc?.url) {
                        href = currentTabSignedDoc.url;
                      }
                    } else if (docViewTab === "movement") {
                      hoverClass =
                        "hover:border-[#047857] hover:text-[#047857]";
                      if (relatedPermitId) {
                        href = `/e-permit/${encodeURIComponent(relatedPermitId)}/document`;
                      }
                    } else if (docViewTab !== "salesNotice" && calcId) {
                      const docTab =
                        docViewTab === "letter"
                          ? "letter"
                          : docViewTab === "invoice"
                            ? "certificate"
                            : "obligation";
                      href = `/resource-calculation/${encodeURIComponent(calcId)}/document?tab=${docTab}`;
                    }
                    const disabledTitle =
                      docViewTab === "movement"
                        ? "ຍັງບໍ່ມີໃບຢັ້ງຢືນໃຫ້ເປີດເຕັມຈໍ"
                        : docViewTab === "salesNotice"
                        ? "ບໍ່ມີເອກະສານໃຫ້ເປີດເຕັມຈໍສຳລັບແທັບນີ້"
                        : "ບໍ່ມີໄຟລ໌ທີ່ເຊັນສຳລັບແທັບນີ້";
                    if (!href) {
                      return (
                        <Button
                          variant="outline"
                          size="icon"
                          disabled
                          title={disabledTitle}
                          className="size-8 border-[#e2e8f0] dark:border-[#2d3348] text-[#cbd5e1] shrink-0 cursor-not-allowed opacity-60"
                        >
                          <MaximizeIcon className="size-4" />
                        </Button>
                      );
                    }
                    return (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="ເປີດໜ້າເຕັມ"
                      >
                        <Button
                          variant="outline"
                          size="icon"
                          className={`size-8 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] ${hoverClass} shrink-0`}
                        >
                          <MaximizeIcon className="size-4" />
                        </Button>
                      </a>
                    );
                  })()}
                </div>

                {/* Tab switcher — tabs are progressively revealed.
                   Letter is always present (the calc itself is the
                   letter); the other tabs only render once their
                   document exists in the workflow. */}
                <div className="grid grid-cols-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {showLetterTab && (
                    <button
                      onClick={() => setDocViewTab("letter")}
                      className={`min-w-0 flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold transition-colors border-b-2
     ${docViewTab === "letter" ? "border-[#4f46e5] text-[#4f46e5] bg-[#f5f3ff]" : "border-transparent text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                      data-testid="tab-doc-letter"
                      title="ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ"
                    >
                      <FileTextIcon className="size-4 shrink-0" />
                      <span className="truncate whitespace-nowrap">
                        ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ
                      </span>
                    </button>
                  )}
                  {showSalesNoticeTab && (
                    <button
                      onClick={() => setDocViewTab("salesNotice")}
                      className={`min-w-0 flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold transition-colors border-b-2
     ${docViewTab === "salesNotice" ? "border-[#0ea5e9] text-[#0369a1] bg-[#f0f9ff]" : "border-transparent text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                      data-testid="tab-doc-sales-notice"
                      title="ໜັງສືແຈ້ງຈຳໜ່າຍ"
                    >
                      <FileTextIcon className="size-4 shrink-0" />
                      <span className="truncate whitespace-nowrap">
                        ໜັງສືແຈ້ງຈຳໜ່າຍ
                      </span>
                    </button>
                  )}
                  {showInvoiceTab && (
                    <button
                      onClick={() => setDocViewTab("invoice")}
                      className={`min-w-0 flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold transition-colors border-b-2
     ${docViewTab === "invoice" ? "border-[#d97706] text-[#d97706] bg-[#fffbeb]" : "border-transparent text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                      data-testid="tab-doc-invoice"
                      title="ຫຼັກຖານຊຳລະ TaxRIS"
                    >
                      <FileTextIcon className="size-4 shrink-0" />
                      <span className="truncate whitespace-nowrap">
                        ຫຼັກຖານຊຳລະ TaxRIS
                      </span>
                    </button>
                  )}
                  {showObligationTab && (
                    <button
                      onClick={() => setDocViewTab("obligation")}
                      className={`min-w-0 flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold transition-colors border-b-2
       ${docViewTab === "obligation" ? "border-[#16a34a] text-[#16a34a] bg-[#f0fdf4]" : "border-transparent text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                      data-testid="tab-doc-obligation"
                      title="ໃບຢັ້ງຢືນການມອບພັນທະ"
                    >
                      <FileTextIcon className="size-4 shrink-0" />
                      <span className="truncate whitespace-nowrap">
                        ໃບຢັ້ງຢືນການມອບພັນທະ
                      </span>
                    </button>
                  )}
                  {showMovementTab && (
                    <button
                      onClick={() => setDocViewTab("movement")}
                      className={`min-w-0 overflow-hidden flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold transition-colors border-b-2
       ${docViewTab === "movement" ? "border-[#047857] text-[#047857] bg-[#ecfdf5]" : "border-transparent text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                      data-testid="tab-doc-movement"
                      title="ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ"
                    >
                      <TruckIcon className="size-4 shrink-0" />
                      <span className="min-w-0 truncate whitespace-nowrap">
                        ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ
                      </span>
                      {relatedPermitId && (
                        <span className="hidden shrink-0 whitespace-nowrap rounded-full bg-white/80 px-2 py-0.5 font-mono text-[11px] text-[#047857] xl:inline-flex">
                          {relatedPermitId}
                        </span>
                      )}
                    </button>
                  )}
                </div>

                {/* System ↔ Signed view toggle */}
                {docViewTab !== "movement" && (
                  <div className="flex items-center justify-between gap-3 px-5 py-2 bg-[#fafafa] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="text-[11px] text-[#64748b] font-medium">
                      ມຸມມອງເອກະສານ
                    </div>
                    <div className="inline-flex bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-0.5 text-xs">
                      <button
                        onClick={() => setDocViewMode("system")}
                        disabled={!tabHasSystemDoc}
                        className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${docViewMode === "system" && tabHasSystemDoc
                            ? "bg-[#eef2ff] text-[#4f46e5]"
                            : "text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:text-[#cbd5e1] disabled:hover:bg-transparent disabled:cursor-not-allowed"
                          }`}
                        data-testid="button-doc-view-system"
                      >
                        ຕົ້ນສະບັບໃນລະບົບ
                      </button>
                      <button
                        onClick={() => setDocViewMode("signed")}
                        className={`px-3 py-1.5 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${docViewMode === "signed"
                            ? "bg-[#fffbeb] text-[#b45309]"
                            : "text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          }`}
                        data-testid="button-doc-view-signed"
                      >
                        ມີຕາປະທັບ ແລະ ລາຍເຊັນ
                        {currentTabSignedDoc && (
                          <span className="size-1.5 rounded-full bg-[#16a34a]" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Viewer toolbar */}
                {docViewTab !== "movement" && (
                <div className="flex items-center justify-between px-5 py-2.5 bg-[#f8faff] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="flex items-center gap-2">
                    {calcStatus === "approved" && !taxrisSent && (
                      <div className="flex items-center gap-1.5 bg-[#fff7ed] border border-[#fed7aa] rounded-lg px-3 py-1.5">
                        <SendIcon className="size-3.5 text-[#ea580c]" />
                        <span className="text-xs text-[#c2410c] ">
                          ກ່ຽວຂ້ອງ: ສົ່ງໄປ TaxRIS ເພື່ອດຳເນີນຊຳລະ
                        </span>
                        <Button
                          onClick={handleSendTaxRIS}
                          className="h-6 gap-1 px-2 rounded-md bg-[#0891b2] hover:bg-[#0e7490] text-white text-[11px] "
                        >
                          ສົ່ງ
                        </Button>
                      </div>
                    )}
                    {taxrisSent && !taxrisPaid && (
                      <div className="flex items-center gap-1.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-lg px-3 py-1.5">
                        <div className="size-3.5 border-2 border-[#2563eb] border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs text-[#1d4ed8] ">
                          ລໍຖ້າການຊຳລະ TaxRIS...
                        </span>
                      </div>
                    )}
                    {taxrisPaid && (
                      <div className="flex items-center gap-1.5 bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg px-3 py-1.5">
                        <CheckCircle2Icon className="size-3.5 text-[#16a34a]" />
                        <span className="text-xs text-[#15803d] ">
                          {calcStatus === "pending_commitment_approval"
                            ? "TaxRIS ຊຳລະສຳເລັດ — ລໍຖ້າອະນຸມັດໃບມອບພັນທະ"
                            : "TaxRIS ຊຳລະສຳເລັດ — ເອກະສານພ້ອມໃຊ້ງານ"}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Toolbar — mirrors the fullscreen document page
                       so users see the same controls in both views:
                       zoom out · % indicator · zoom in · print · PDF.
                       The signed-view path shortcuts to a single
                       download since zoom/print don't apply to an
                       external uploaded file. */}
                    {(() => {
                      if (docViewMode === "signed") {
                        if (!currentTabSignedDoc) return null;
                        return (
                          <a
                            href={currentTabSignedDoc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1.5 px-2.5 text-xs border-[#b45309] text-[#b45309] hover:bg-[#fffbeb] "
                            >
                              <DownloadIcon className="size-3" />
                              ໄຟລ໌ທີ່ເຊັນ
                            </Button>
                          </a>
                        );
                      }
                      // Print target element id — must match the id we
                      // wrap the rendered document in (see Document
                      // renderer block below).
                      const printElementId =
                        docViewTab === "letter"
                          ? "detail-letter-pdf"
                          : docViewTab === "invoice"
                            ? "detail-certificate-pdf"
                            : docViewTab === "obligation"
                              ? "detail-obligation-pdf"
                              : "";
                      const isSalesNoticeTab = docViewTab === "salesNotice";
                      // salesNotice has no system-rendered DOM to scale
                      // or print directly. We disable the zoom + print
                      // buttons there (still visible for chrome parity)
                      // and let the download button open the source file.
                      const salesNoticeReady =
                        isSalesNoticeTab && Boolean(salesNoticeUrl);
                      return (
                        <>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className="size-7 p-0 rounded-md border-[#e2e8f0] dark:border-[#2d3348]"
                              onClick={() =>
                                setDocZoom((z) => Math.max(60, z - 10))
                              }
                              disabled={docZoom <= 60 || isSalesNoticeTab}
                              data-testid="detail-doc-zoom-out"
                              aria-label="ຫຍໍ້"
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
                              onClick={() =>
                                setDocZoom((z) => Math.min(150, z + 10))
                              }
                              disabled={docZoom >= 150 || isSalesNoticeTab}
                              data-testid="detail-doc-zoom-in"
                              aria-label="ຂະຫຍາຍ"
                            >
                              <ZoomInIcon className="size-3.5" />
                            </Button>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1.5 px-2.5 text-xs border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                            onClick={() => {
                              // salesNotice — open the source file in a
                              // new tab so the user can use the
                              // browser's native print dialog (PDF/image
                              // viewer handles it).
                              if (isSalesNoticeTab) {
                                if (!salesNoticeUrl) return;
                                const w = window.open(
                                  salesNoticeUrl,
                                  "_blank",
                                  "noopener",
                                );
                                if (w) {
                                  w.addEventListener("load", () => {
                                    try {
                                      w.print();
                                    } catch {
                                      // some browsers block scripted print
                                    }
                                  });
                                }
                                return;
                              }
                              if (printElementId) {
                                handlePrintByElementId(printElementId);
                              }
                            }}
                            disabled={isSalesNoticeTab && !salesNoticeReady}
                            data-testid="detail-doc-print"
                          >
                            <PrinterIcon className="size-3" />
                            ພິມ
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1.5 px-2.5 text-xs border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                            onClick={handleDownloadDocPdf}
                            disabled={
                              docDownloading ||
                              (isSalesNoticeTab && !salesNoticeReady)
                            }
                            data-testid="detail-doc-pdf"
                          >
                            <DownloadIcon className="size-3" />
                            {docDownloading
                              ? "ກຳລັງດາວໂຫຼດ..."
                              : "ດາວໂຫຼດ PDF"}
                          </Button>
                        </>
                      );
                    })()}
                  </div>
                </div>
                )}

                {/* Document renderer */}
                <div
                  className="bg-[#e8e8e8] overflow-auto"
                  style={{ maxHeight: "780px" }}
                >
                  {savedCalc ? docViewTab === "movement" ? (
                    <div
                      className="bg-[#f8faff] px-3 py-4 sm:px-5"
                      data-testid="panel-doc-movement"
                    >
                      <EmbeddedMovementCertificatePanel
                        embeddedPermitId={relatedPermitId}
                        embeddedCalculationId={calcId}
                        embeddedCompany={savedCalc.company}
                        embeddedMineral={savedCalc.mineral}
                        embeddedCreatedAt={savedCalc.createdAt}
                        embeddedBackHref={`/resource-calculation/${encodeURIComponent(
                          calcId || "",
                        )}`}
                        embeddedBackLabel="ກັບໄປລາຍລະອຽດການຄຳນວນ"
                      />
                    </div>
                  ) : (
                    <div
                      className="flex justify-center py-6 px-3"
                      style={{
                        // Inline zoom — mirrors the fullscreen doc
                        // page's transform. The bottom margin pad
                        // compensates for the scale's pixel
                        // collapse so the document doesn't get cut
                        // by the parent overflow when zoomed > 100.
                        transform: `scale(${docZoom / 100})`,
                        transformOrigin: "top center",
                        marginBottom:
                          docZoom > 100
                            ? `${(docZoom / 100 - 1) * 600}px`
                            : undefined,
                      }}
                    >
                      {docViewMode === "signed" ? (
                        <div className="w-full" style={{ maxWidth: 900 }}>
                          <SignedDocumentPreview
                            doc={currentTabSignedDoc}
                            tab={docViewTab}
                          />
                        </div>
                      ) : docViewTab === "obligation" ? (
                        // Certificate has its own border + padding + decorative
                        // corners, so skip the white wrapper box and give it
                        // the full available width.
                        <div
                          id="detail-obligation-pdf"
                          className="w-full"
                          style={{ maxWidth: 900 }}
                        >
                          <IssueCertificate
                            calc={effectiveSavedCalc ?? savedCalc}
                            zoom={100}
                          />
                        </div>
                      ) : (
                        <div
                          className="bg-white dark:bg-[#1a1d2e] w-full shadow-md p-10"
                          style={{ maxWidth: 760 }}
                        >
                          {docViewTab === "letter" && (
                            <div id="detail-letter-pdf">
                              <ResourceCalcLetter
                                calc={effectiveSavedCalc ?? savedCalc}
                                zoom={100}
                              />
                            </div>
                          )}
                          {docViewTab === "invoice" && (
                            <div id="detail-certificate-pdf">
                              <CommitmentNoticeViewer
                                calc={effectiveSavedCalc ?? savedCalc}
                              />
                            </div>
                          )}
                          {docViewTab === "salesNotice" &&
                            (linkedSalesDeclaration ? (
                              <SalesDeclarationLetter
                                record={linkedSalesDeclaration}
                              />
                            ) : (
                              <SalesNoticeSystemEmptyState />
                            ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-48 text-[#94a3b8]  text-sm">
                      ກຳລັງໂຫຼດ...
                    </div>
                  )}
                </div>
              </div>

              {/* ── Form-input summary ────────────────────────────────
                 Read-only echo of what the operator entered in the
                 create form. Split into 4 cards (info / items /
                 auto-calc table / uploads) matching the create-page
                 layout so reviewers see the data in the same shape
                 they (or another operator) typed it. */}
              {savedCalc && (
                <div className="flex flex-col gap-4">
                  {/* ───── Card 1 — ຂໍ້ມູນບໍລິສັດ ───── */}
                  <div
                    className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5"
                    data-testid="summary-company"
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                        <svg
                          className="size-4 text-[#4f46e5]"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </span>
                      <h3 className="font-bold text-[#202020] dark:text-white text-base">
                        ຂໍ້ມູນບໍລິສັດ
                      </h3>
                    </div>

                    {/* Top company table — header row + value row to
                       mirror the create-page company info table. */}
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden mb-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#f8faff] px-4 py-2.5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        <p className="text-[10px] font-medium text-[#64748b] uppercase tracking-wide">
                          Enterprise Number
                        </p>
                        <p className="text-[10px] font-medium text-[#64748b] uppercase tracking-wide">
                          Company Name
                        </p>
                        <p className="text-[10px] font-medium text-[#64748b] uppercase tracking-wide">
                          Registered Date
                        </p>
                        <p className="text-[10px] font-medium text-[#64748b] uppercase tracking-wide">
                          Status
                        </p>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 py-3 bg-white dark:bg-[#1a1d2e]">
                        <p className="text-xs text-[#202020] dark:text-white font-mono">
                          {savedCalc.companyTin || "—"}
                        </p>
                        <p className="text-xs text-[#202020] dark:text-white font-medium">
                          {savedCalc.company || "—"}
                        </p>
                        <p className="text-xs text-[#202020] dark:text-white">
                          {savedCalc.createdAt
                            ? new Date(savedCalc.createdAt)
                              .toLocaleDateString("en-GB")
                              .replace(/\//g, "-")
                            : "—"}
                        </p>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] text-[10px] font-medium w-fit">
                          <span className="size-1.5 rounded-full bg-[#16a34a]" />
                          ດຳເນີນທຸລະກິດຢູ່
                        </span>
                      </div>
                    </div>

                    {/* Sub-fields: tax info, status pair, address */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mb-4">
                      <div>
                        <p className="text-[10px] text-[#94a3b8] mb-0.5">
                          ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (Tax Information Number)
                        </p>
                        <p className="text-xs text-[#202020] dark:text-white font-medium font-mono">
                          {savedCalc.companyTin || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#94a3b8] mb-0.5">
                          ວັນທີລົງທະບຽນຜູ້ເສຍອາກອນ (Tax Registration Date)
                        </p>
                        <p className="text-xs text-[#202020] dark:text-white">
                          {savedCalc.createdAt
                            ? new Date(savedCalc.createdAt)
                              .toLocaleDateString("en-GB")
                              .replace(/\//g, "-")
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#94a3b8] mb-0.5">
                          ສະຖານະຜູ້ເສຍອາກອນ (Tax Status)
                        </p>
                        <p className="text-xs text-[#16a34a] font-bold">
                          Active
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#94a3b8] mb-0.5">
                          ສະຖານະອາກອນມູນຄ່າເພີ່ມ (VAT Status)
                        </p>
                        <p className="text-xs text-[#202020] dark:text-white font-medium">
                          Registered
                        </p>
                      </div>
                      {savedCalc.companyAddress && (
                        <div className="sm:col-span-2">
                          <p className="text-[10px] text-[#94a3b8] mb-0.5">
                            ທີ່ຕັ້ງສຳນັກງານ (Address)
                          </p>
                          <p className="text-xs text-[#202020] dark:text-white">
                            {savedCalc.companyAddress}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Mineral chips — using existing mineral string. */}
                    {savedCalc.mineral && (
                      <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-3">
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle2Icon className="size-4 text-[#4f46e5]" />
                          <p className="text-xs font-medium text-[#202020] dark:text-white">
                            ລາຍການແຮ່ທາດທີ່ມີສິດຂຸດຄົ້ນ
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {String(savedCalc.mineral)
                            .split(/[,+]/)
                            .map((m) => m.trim())
                            .filter(Boolean)
                            .map((m, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-xs"
                              >
                                <span className="size-1.5 rounded-full bg-[#f59e0b]" />
                                <span className="text-[#202020] dark:text-white">
                                  {m}
                                </span>
                              </span>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Period inline at the bottom */}
                    {(savedCalc.quarter || savedCalc.calculationYear) && (
                      <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-3 mt-3 flex items-center gap-3">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-[#94a3b8]">
                          ໄລຍະຄິດໄລ່
                        </span>
                        <p className="text-sm text-[#202020] dark:text-white">
                          ຄັ້ງທີ{" "}
                          <span className="font-bold text-[#4f46e5]">
                            {savedCalc.quarter ?? "—"}
                          </span>{" "}
                          ປະຈຳປີ{" "}
                          <span className="font-bold text-[#4f46e5]">
                            {savedCalc.calculationYear ?? "—"}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>

                  {/* ───── Card 2 — ຂໍ້ມູນລາຍການຄິດໄລ່ ───── */}
                  {Array.isArray(savedCalc.items) &&
                    savedCalc.items.length > 0 && (
                      <div
                        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5"
                        data-testid="summary-items"
                      >
                        <div className="flex items-center gap-2 mb-4">
                          <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                            <svg
                              className="size-4 text-[#4f46e5]"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <line x1="18" y1="20" x2="18" y2="10" />
                              <line x1="12" y1="20" x2="12" y2="4" />
                              <line x1="6" y1="20" x2="6" y2="14" />
                            </svg>
                          </span>
                          <h3 className="font-bold text-[#202020] dark:text-white text-base">
                            ຂໍ້ມູນລາຍການຄິດໄລ່ຄ່າຊັບພະຍາກອນ
                          </h3>
                        </div>

                        <div className="flex flex-col gap-5">
                          {(() => {
                            // Group items by mineralType so the
                            // summary mirrors the letter (one section
                            // per mineral, items nested inside).
                            const groups = new Map<
                              string,
                              {
                                label: string;
                                items: typeof savedCalc.items;
                              }
                            >();
                            for (const it of savedCalc.items) {
                              // Group by user-facing label so legacy
                              // items with drifted mineralType still
                              // collapse together when the display
                              // label matches.
                              const labelRaw = (
                                it.mineralLabel ||
                                it.mineralType ||
                                "ແຮ່ທາດ"
                              ).trim();
                              const key = labelRaw.toLowerCase();
                              const label =
                                it.mineralLabel ||
                                it.mineralType ||
                                "ແຮ່ທາດ";
                              const existing = groups.get(key);
                              if (existing) {
                                existing.items.push(it);
                              } else {
                                groups.set(key, { label, items: [it] });
                              }
                            }
                            return Array.from(groups.entries()).map(
                              ([key, g], gIdx) => (
                                <div
                                  key={key}
                                  data-testid={`summary-mineral-${gIdx}`}
                                >
                                  {/* Mineral group header */}
                                  <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-[#deddff]">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-bold text-[#94a3b8]">
                                        {gIdx + 1}.
                                      </span>
                                      <h4 className="font-bold text-[#202020] dark:text-white text-sm">
                                        ປະເພດແຮ່: {g.label}
                                      </h4>
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[10px] font-medium">
                                        {fmtNum(g.items.length)} ລາຍການ
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex flex-col gap-3">
                                    {g.items.map((it, idx) => (
                                      <div
                                        key={idx}
                                        className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#16192a] p-4"
                                        data-testid={`summary-item-${gIdx}-${idx}`}
                                      >
                                        <div className="flex items-center justify-between mb-3">
                                          <span className="text-sm font-bold text-[#4f46e5] bg-[#eef2ff] px-3 py-1 rounded-md">
                                            ລາຍການ #{idx + 1}
                                          </span>
                                        </div>

                                        {/* Doc number + date row */}
                                        {(it.contractNumber || it.date) && (
                                          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mb-3 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                                            {it.contractNumber && (
                                              <div>
                                                <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                  ເລກທີ່ໜັງສືແຈ້ງຈຳໜ່າຍ
                                                </p>
                                                <p className="text-xs text-[#202020] dark:text-white font-mono font-medium">
                                                  {it.contractNumber}
                                                </p>
                                              </div>
                                            )}
                                            {it.date && (
                                              <div>
                                                <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                  ວັນທີ
                                                </p>
                                                <p className="text-xs text-[#202020] dark:text-white">
                                                  {it.date}
                                                </p>
                                              </div>
                                            )}
                                          </div>
                                        )}

                                        {/* Numeric grid */}
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
                                          <div>
                                            <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                              ຈຳນວນ
                                            </p>
                                            <p className="text-xs text-[#202020] dark:text-white font-medium">
                                              {fmtNum(it.quantity, { fallback: "—" })}
                                              {it.quantityUnit
                                                ? ` ${it.quantityUnit === "ton" ? "ໂຕນ" : it.quantityUnit}`
                                                : ""}
                                            </p>
                                          </div>
                                          <div>
                                            <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                              ອັດຕາຄິດໄລ່
                                            </p>
                                            <p className="text-xs text-[#4f46e5] font-bold">
                                              {it.customRate ||
                                                (typeof it.rate === "number"
                                                  ? `${it.rate}%`
                                                  : "—")}
                                            </p>
                                          </div>
                                          {it.moisture && (
                                            <div>
                                              <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                ຄວາມຊຸ່ມ (%)
                                              </p>
                                              <p className="text-xs text-[#202020] dark:text-white">
                                                {it.moisture}%
                                              </p>
                                            </div>
                                          )}
                                          {it.quality && (
                                            <div>
                                              <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                ຄຸນະພາບ (%)
                                              </p>
                                              <p className="text-xs text-[#202020] dark:text-white">
                                                {it.quality}%
                                              </p>
                                            </div>
                                          )}
                                          {it.marketPrice && (
                                            <div>
                                              <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                ລາຄາຕະຫຼາດ (ໂດລາ)
                                              </p>
                                              <p className="text-xs text-[#202020] dark:text-white font-medium">
                                                {fmtNum(it.marketPrice)}
                                              </p>
                                            </div>
                                          )}
                                          {Number.isFinite(it.salesValue) &&
                                            it.salesValue > 0 && (
                                              <div>
                                                <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                  ມູນຄ່າຂາຍ
                                                </p>
                                                <p className="text-xs text-[#202020] dark:text-white font-medium">
                                                  $
                                                  {it.salesValue.toLocaleString(
                                                    "en-US",
                                                    {
                                                      minimumFractionDigits: 2,
                                                      maximumFractionDigits: 2,
                                                    },
                                                  )}
                                                </p>
                                              </div>
                                            )}
                                          {Number.isFinite(it.totalValue) &&
                                            it.totalValue > 0 && (
                                              <div>
                                                <p className="text-[10px] text-[#94a3b8] mb-0.5">
                                                  ຄ່າຊັບພະຍາກອນ
                                                </p>
                                                <p className="text-xs text-[#16a34a] font-bold">
                                                  $
                                                  {it.totalValue.toLocaleString(
                                                    "en-US",
                                                    {
                                                      minimumFractionDigits: 2,
                                                      maximumFractionDigits: 2,
                                                    },
                                                  )}
                                                </p>
                                              </div>
                                            )}
                                        </div>

                                        {Array.isArray(it.uploadedFiles) &&
                                          it.uploadedFiles.length > 0 && (
                                            <div className="mt-3 pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                                              <p className="text-[10px] text-[#94a3b8] mb-2">
                                                ເອກະສານລາຄາຕະຫຼາດ ({it.uploadedFiles.length})
                                              </p>
                                              <div className="flex flex-col gap-1.5">
                                                {it.uploadedFiles.map(
                                                  (url, fi) => {
                                                    const fileName =
                                                      String(url)
                                                        .split("/")
                                                        .pop() || `file-${fi}`;
                                                    return (
                                                      <div
                                                        key={`${gIdx}-${idx}-${fi}`}
                                                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:border-[#c7d2fe] dark:border-[#312e5f] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                                                        data-testid={`item-market-file-${gIdx}-${idx}-${fi}`}
                                                      >
                                                        <a
                                                          href={url}
                                                          target="_blank"
                                                          rel="noopener noreferrer"
                                                          className="flex items-center gap-2 flex-1 min-w-0"
                                                          title="ເບິ່ງ"
                                                        >
                                                          <PaperclipIcon className="size-3 text-[#dc2626] shrink-0" />
                                                          <span className="text-[11px] text-[#202020] dark:text-white flex-1 truncate">
                                                            {fileName}
                                                          </span>
                                                        </a>
                                                        <div className="flex items-center gap-0.5 shrink-0">
                                                          <a
                                                            href={url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="p-1 rounded hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5]"
                                                            title="ເບິ່ງ"
                                                          >
                                                            <EyeIcon className="size-3" />
                                                          </a>
                                                          <a
                                                            href={url}
                                                            download={fileName}
                                                            className="p-1 rounded hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5]"
                                                            title="ດາວໂຫຼດ"
                                                          >
                                                            <DownloadIcon className="size-3" />
                                                          </a>
                                                        </div>
                                                      </div>
                                                    );
                                                  },
                                                )}
                                              </div>
                                            </div>
                                          )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ),
                            );
                          })()}
                        </div>
                      </div>
                    )}

                  {/* ───── Card 3 — ການຄຳນວນອັດຕະໂນມັດ (Read-only) ───── */}
                  {Array.isArray(savedCalc.items) &&
                    savedCalc.items.length > 0 && (
                      <div
                        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5"
                        data-testid="summary-autocalc"
                      >
                        <div className="flex items-center gap-2 mb-4">
                          <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                            <svg
                              className="size-4 text-[#4f46e5]"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <rect x="3" y="3" width="18" height="18" rx="2" />
                              <line x1="3" y1="9" x2="21" y2="9" />
                              <line x1="9" y1="21" x2="9" y2="9" />
                            </svg>
                          </span>
                          <h3 className="font-bold text-[#202020] dark:text-white text-base">
                            ການຄຳນວນອັດຕະໂນມັດ (Read-only)
                          </h3>
                        </div>
                        {/* Per-mineral table — one table per mineral
                           type, each with its own subtotal. Matches
                           the letter's per-mineral block structure. */}
                        {(() => {
                          const groups = new Map<
                            string,
                            {
                              label: string;
                              items: typeof savedCalc.items;
                              totalSales: number;
                              totalFee: number;
                            }
                          >();
                          for (const it of savedCalc.items) {
                            // Group by user-facing label so items
                            // labelled the same mineral collapse into
                            // one table even when mineralType strings
                            // have drifted in legacy data.
                            const labelRaw = (
                              it.mineralLabel ||
                              it.mineralType ||
                              "ແຮ່ທາດ"
                            ).trim();
                            const key = labelRaw.toLowerCase();
                            const label =
                              it.mineralLabel || it.mineralType || "ແຮ່ທາດ";
                            const existing = groups.get(key);
                            if (existing) {
                              existing.items.push(it);
                              existing.totalSales +=
                                Number(it.salesValue) || 0;
                              existing.totalFee +=
                                Number(it.totalValue) || 0;
                            } else {
                              groups.set(key, {
                                label,
                                items: [it],
                                totalSales: Number(it.salesValue) || 0,
                                totalFee: Number(it.totalValue) || 0,
                              });
                            }
                          }
                          const groupArr = Array.from(groups.entries());
                          const isMulti = groupArr.length > 1;
                          return (
                            <div className="flex flex-col gap-4">
                              {groupArr.map(([key, g], gIdx) => (
                                <div key={key}>
                                  {/* Group header — only when multi-mineral */}
                                  {isMulti && (
                                    <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-[#deddff]">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-[#94a3b8]">
                                          {gIdx + 1}.
                                        </span>
                                        <h4 className="font-bold text-[#202020] dark:text-white text-sm">
                                          ປະເພດແຮ່: {g.label}
                                        </h4>
                                      </div>
                                    </div>
                                  )}
                                  <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
                                    <table
                                      className="w-full text-xs border-collapse"
                                      data-summary-ignore
                                    >
                                      <thead>
                                        <tr className="bg-[#f8faff] dark:bg-[#1e2235]">
                                          <th className="px-3 py-2.5 text-left text-[#64748b] font-semibold w-12 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                                            ລ/ດ
                                          </th>
                                          <th className="px-3 py-2.5 text-left text-[#64748b] font-semibold border-b border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                            ປະເພດແຮ່
                                          </th>
                                          <th className="px-3 py-2.5 text-right text-[#64748b] font-semibold border-b border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                            ຈຳນວນ
                                          </th>
                                          <th className="px-3 py-2.5 text-right text-[#64748b] font-semibold border-b border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                            ລາຄາແຮ່ (ໂດລາ)
                                          </th>
                                          <th className="px-3 py-2.5 text-right text-[#64748b] font-semibold border-b border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                            ມູນຄ່າຈຳໜ່າຍ
                                          </th>
                                          <th className="px-3 py-2.5 text-right text-[#64748b] font-semibold border-b border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                            ອັດຕາ (%)
                                          </th>
                                          <th className="px-3 py-2.5 text-right text-[#64748b] font-semibold border-b border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                            ຄ່າຊັບພະຍາກອນ
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {g.items.map((it, idx) => (
                                          <tr
                                            key={idx}
                                            className="border-b border-[#e2e8f0] dark:border-[#2d3348] last:border-0 even:bg-[#fafbff] dark:even:bg-[#1a1d2e]/40 hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] transition-colors"
                                          >
                                            <td className="px-3 py-2.5 text-[#475569]">
                                              {idx + 1}
                                            </td>
                                            <td className="px-3 py-2.5 text-[#202020] dark:text-white font-medium border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              {it.mineralLabel ||
                                                it.mineralType ||
                                                "—"}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-[#475569] font-mono border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              {it.quantity || "—"}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-[#475569] font-mono border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              {it.marketPrice || "—"}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-[#475569] font-mono border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              {Number.isFinite(it.salesValue)
                                                ? `$${it.salesValue.toLocaleString(
                                                    "en-US",
                                                    {
                                                      minimumFractionDigits: 2,
                                                      maximumFractionDigits: 2,
                                                    },
                                                  )}`
                                                : "—"}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-[#4f46e5] font-bold border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              {it.customRate ||
                                                (typeof it.rate === "number"
                                                  ? `${it.rate}%`
                                                  : "—")}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-[#16a34a] font-bold font-mono border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              {Number.isFinite(it.totalValue)
                                                ? `$${it.totalValue.toLocaleString(
                                                    "en-US",
                                                    {
                                                      minimumFractionDigits: 2,
                                                      maximumFractionDigits: 2,
                                                    },
                                                  )}`
                                                : "—"}
                                            </td>
                                          </tr>
                                        ))}
                                        {/* Per-mineral subtotal row
                                           whenever the group has 2+
                                           items — applies to single-
                                           mineral calcs (e.g. two
                                           gold shipments at different
                                           grades) just as much as to
                                           multi-mineral ones. */}
                                        {g.items.length > 1 && (
                                          <tr className="bg-[#f1f5f9] dark:bg-[#1e2235]">
                                            <td
                                              colSpan={4}
                                              className="px-3 py-2.5 text-right text-[#475569] font-bold"
                                            >
                                              ລວມ ({g.label})
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-[#475569] font-bold font-mono border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              ${g.totalSales.toLocaleString(
                                                "en-US",
                                                {
                                                  minimumFractionDigits: 2,
                                                  maximumFractionDigits: 2,
                                                },
                                              )}
                                            </td>
                                            <td className="border-l border-[#e2e8f0] dark:border-[#2d3348]"></td>
                                            <td className="px-3 py-2.5 text-right text-[#16a34a] font-bold font-mono border-l border-[#e2e8f0] dark:border-[#2d3348]">
                                              ${g.totalFee.toLocaleString(
                                                "en-US",
                                                {
                                                  minimumFractionDigits: 2,
                                                  maximumFractionDigits: 2,
                                                },
                                              )}
                                            </td>
                                          </tr>
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                  {/* Per-mineral total banner */}
                                  {g.totalFee > 0 && (
                                    <div className="mt-2 flex items-center justify-between bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-4 py-2">
                                      <p className="text-xs font-bold text-[#475569]">
                                        ຄ່າຊັບພະຍາກອນ {isMulti ? `(${g.label})` : ""}
                                      </p>
                                      <p className="text-base font-extrabold text-[#16a34a]">
                                        ${g.totalFee.toLocaleString("en-US", {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                        {/* Grand total banner — under all per-mineral tables */}
                        {Number.isFinite(savedCalc.grandTotalNumeric) &&
                          savedCalc.grandTotalNumeric > 0 && (
                            <div className="mt-4 flex items-center justify-between bg-gradient-to-br from-[#eef2ff] to-[#deddff] dark:from-[#1e1b4b]/40 dark:to-[#2d2563]/40 border border-[#c7d2fe] dark:border-[#3730a3]/50 rounded-lg px-4 py-3">
                              <p className="text-sm font-bold text-[#4338ca]">
                                ລວມຄ່າຊັບພະຍາກອນທັງໝົດ
                              </p>
                              <p className="text-2xl font-extrabold text-[#4338ca]">
                                $
                                {savedCalc.grandTotalNumeric.toLocaleString(
                                  "en-US",
                                  {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  },
                                )}
                              </p>
                            </div>
                          )}
                      </div>
                    )}

                  {/* ───── Card 4 — ອັບໂຫຼດເອກະສານ (per-ລາຍການ) ─────
                     Group uploads by source item so reviewers see which
                     ລາຍການ each price-reference file backs up. Legacy
                     records that only have the flat top-level array (no
                     per-item attribution) fall into an "ບໍ່ລະບຸລາຍການ"
                     bucket so nothing goes missing. */}
                  {(() => {
                    const itemGroups = (savedCalc.items ?? [])
                      .map((it, idx) => ({
                        idx,
                        label:
                          it.mineralLabel || it.mineralType || `ລາຍການ #${idx + 1}`,
                        urls: Array.isArray(it.uploadedFiles)
                          ? it.uploadedFiles
                          : [],
                      }))
                      .filter((g) => g.urls.length > 0);

                    const hasPerItem = itemGroups.length > 0;
                    const knownUrls = new Set<string>(
                      itemGroups.flatMap((g) => g.urls),
                    );
                    const orphanUrls = (savedCalc.uploadedFiles ?? []).filter(
                      (u) => !knownUrls.has(u),
                    );
                    const totalCount =
                      itemGroups.reduce((s, g) => s + g.urls.length, 0) +
                      orphanUrls.length;
                    if (totalCount === 0) return null;

                    const renderFile = (
                      url: string,
                      key: string,
                      testId: string,
                    ) => {
                      const fileName =
                        String(url).split("/").pop() || `file-${key}`;
                      return (
                        <div
                          key={key}
                          className="flex items-center gap-3 px-4 py-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:border-[#c7d2fe] dark:border-[#312e5f] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                          data-testid={testId}
                        >
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 flex-1 min-w-0"
                            title="ເບິ່ງ"
                          >
                            <span className="size-9 rounded-md bg-[#fee2e2] flex items-center justify-center shrink-0">
                              <PaperclipIcon className="size-4 text-[#dc2626]" />
                            </span>
                            <span className="text-sm text-[#202020] dark:text-white flex-1 truncate font-medium">
                              {fileName}
                            </span>
                          </a>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-md hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5]"
                              title="ເບິ່ງ"
                              data-testid={`${testId}-view`}
                            >
                              <EyeIcon className="size-4" />
                            </a>
                            <a
                              href={url}
                              download={fileName}
                              className="p-1.5 rounded-md hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5]"
                              title="ດາວໂຫຼດ"
                              data-testid={`${testId}-download`}
                            >
                              <DownloadIcon className="size-4" />
                            </a>
                          </div>
                        </div>
                      );
                    };

                    return (
                      <div
                        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5"
                        data-testid="summary-uploads"
                      >
                        <div className="flex items-center gap-2 mb-4">
                          <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                            <UploadCloudIcon className="size-4 text-[#4f46e5]" />
                          </span>
                          <h3 className="font-bold text-[#202020] dark:text-white text-base">
                            ອັບໂຫຼດເອກະສານ ({formatNumber(totalCount)})
                          </h3>
                        </div>

                        {hasPerItem ? (
                          <div className="flex flex-col gap-5">
                            {itemGroups.map((g) => (
                              <div
                                key={`grp-${g.idx}`}
                                data-testid={`summary-uploads-item-${g.idx}`}
                              >
                                <p className="text-xs font-semibold text-[#4f46e5] mb-2">
                                  ລາຍການ #{g.idx + 1} — {g.label} ({g.urls.length})
                                </p>
                                <div className="flex flex-col gap-2">
                                  {g.urls.map((url, fi) =>
                                    renderFile(
                                      url,
                                      `i${g.idx}-${fi}`,
                                      `summary-upload-${g.idx}-${fi}`,
                                    ),
                                  )}
                                </div>
                              </div>
                            ))}
                            {orphanUrls.length > 0 && (
                              <div data-testid="summary-uploads-orphans">
                                <p className="text-xs font-semibold text-[#94a3b8] mb-2">
                                  ບໍ່ລະບຸລາຍການ ({orphanUrls.length})
                                </p>
                                <div className="flex flex-col gap-2">
                                  {orphanUrls.map((url, fi) =>
                                    renderFile(
                                      url,
                                      `orphan-${fi}`,
                                      `summary-upload-orphan-${fi}`,
                                    ),
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2">
                            {(savedCalc.uploadedFiles ?? []).map((url, idx) =>
                              renderFile(url, `flat-${idx}`, `summary-upload-${idx}`),
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="w-full lg:w-[380px] flex flex-col gap-6">
              {/* ======= ການຕິດຕາມ Workflow ======= */}
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff]">
                  <div className="flex items-center gap-2">
                    <svg
                      className="size-5 text-[#4f46e5]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                    <h3 className=" font-bold text-[#202020] text-base">
                      ການຕິດຕາມ Workflow
                    </h3>
                  </div>
                  {/* Status badge removed — same info is conveyed
                     by the per-step status pills inside the timeline
                     below, plus the badge in the page-header company
                     info card. */}
                </div>

                {/* Step cards */}
                <div className="px-5 py-4 flex flex-col gap-0">
                  {(() => {
                    // Build the timeline meta from the actual workflowSteps so
                    // it matches whatever the user configured at
                    // /approval-workflow. We derive a couple of presentation
                    // properties (initials, isTaxRIS, isCert, sigNote, etc.)
                    // from each step's action/role keywords. If no steps are
                    // available yet, fall back to a generic label list so the
                    // panel still renders something during loading.
                    const wfArr = workflowSteps || [];
                    const deriveInitials = (name: string) => {
                      if (!name) return "?";
                      const cleaned = name
                        .replace(/^(ທ\.|ນ\.|ນາງ|ທ່ານ)\s*/g, "")
                        .trim();
                      const parts = cleaned.split(/\s+/).filter(Boolean);
                      if (parts.length === 0) return "?";
                      if (parts.length === 1) return parts[0].slice(0, 2);
                      return (parts[0][0] || "") + (parts[1][0] || "");
                    };
                    const wfStepsMeta = (
                      wfArr.length > 0
                        ? wfArr
                        : [
                          { action: "ສ້າງໜັງສືການຄິດໄລ່", role: "ວິຊາການຄິດໄລ່", name: "" },
                          { action: "ອະນຸມັດໜັງສືຄິດໄລ່", role: "ຫົວໜ້າພະແນກ", name: "" },
                          { action: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ", role: "ຫົວໜ້າກົມ", name: "" },
                          { action: "ຊຳລະຄ່າຊັບພະຍາກອນ (TaxRIS)", role: "API (TaxRIS)", name: "TaxRIS API" },
                          { action: "ອອກໃບຢັ້ງຢືນການມອບພັນທະ", role: "ຫົວໜ້າກົມ", name: "" },
                        ]
                    ).map((wf: any, idx: number) => {
                      const action: string = wf.action || "";
                      const role: string = wf.role || "";
                      const name: string = wf.name || role || "";
                      const isTaxRIS =
                        action.includes("ຊຳລະ") ||
                        action.includes("TaxRIS") ||
                        role.includes("TaxRIS") ||
                        role.includes("API");
                      const isCert = isCommitmentApprovalAction(action);
                      const isPermit =
                        action.includes("E-Permit") || role.includes("E-Permit");
                      const isApproval =
                        action.includes("ອະນຸມັດ") ||
                        action.includes("ອອກ") ||
                        action.includes("ກວດ");
                      // Resolve the approver's profile photo from
                      // /api/system-users — try email, then user-id,
                      // then by name match. Falls back to whatever the
                      // step snapshot stored, then the static stand-in.
                      const approverEmails: string[] = [
                        ...(Array.isArray(wf.approverEmails)
                          ? wf.approverEmails
                          : []),
                        ...(Array.isArray(wf.approverUsers)
                          ? wf.approverUsers
                            .map((u: any) => u?.email)
                            .filter(Boolean)
                          : []),
                        wf.approverEmail,
                        wf.approvedByEmail,
                      ].filter(Boolean) as string[];
                      const approverIds: string[] = [
                        ...(Array.isArray(wf.approverUserIds)
                          ? wf.approverUserIds.map(String)
                          : []),
                        ...(Array.isArray(wf.approverUsers)
                          ? wf.approverUsers
                            .map((u: any) => (u?.id != null ? String(u.id) : ""))
                            .filter(Boolean)
                          : []),
                        wf.approverUserId
                          ? String(wf.approverUserId)
                          : "",
                        wf.approvedByUserId
                          ? String(wf.approvedByUserId)
                          : "",
                      ].filter(Boolean) as string[];
                      const approverNames: string[] = [
                        ...(Array.isArray(wf.approverUsers)
                          ? wf.approverUsers
                            .map((u: any) => u?.name)
                            .filter(Boolean)
                          : []),
                        wf.approvedByName,
                        name,
                      ].filter(Boolean) as string[];
                      const lookedUpPhoto =
                        approverEmails
                          .map((e) =>
                            userPhotoByEmail.get(String(e).toLowerCase()),
                          )
                          .find(Boolean) ||
                        approverIds
                          .map((id) => userPhotoById.get(id))
                          .find(Boolean) ||
                        approverNames
                          .map((n) =>
                            userPhotoByName.get(String(n).trim().toLowerCase()),
                          )
                          .find(Boolean);
                      return {
                        step: idx + 1,
                        titleLo: action || `ຂັ້ນຕອນ ${idx + 1}`,
                        titleEn: action || `Step ${idx + 1}`,
                        roleLo: role,
                        roleEn: role,
                        name,
                        pos: role,
                        dept: (wf.dept as string) || "ກົມທໍລະນີ ແລະ ແຮ່ທາດ",
                        deptEn: "Dept. of Geology & Minerals",
                        initials: deriveInitials(name),
                        avatar:
                          lookedUpPhoto ||
                          (wf.avatar as string) ||
                          (isTaxRIS || isPermit
                            ? ""
                            : "/figmaAssets/image-37.png"),
                        hasSig: !isTaxRIS && !isPermit,
                        sigNote: isCert
                          ? "e-Signature + ປະທັບຕາ + Generate ໃບຢັ້ງຢືນ"
                          : isApproval
                            ? "e-Signature"
                            : "ລາຍເຊັນ ແລະ ຊື່ຈ່ຽງ",
                        hasStamp: isApproval || isCert,
                        stampLabel: role.includes("ຫົວໜ້າກົມ") ? "ກທ" : "ພສ",
                        isTaxRIS,
                        isCert,
                      };
                    });
                    return wfStepsMeta.map((meta, idx) => {
                      const wfStep = wfArr[idx];
                      const isCompleted = wfStep
                        ? wfStep.statusType === "completed" &&
                        wfStep.status !== "ປະຕິເສດ"
                        : false;
                      const isRejected = wfStep
                        ? wfStep.statusType === "completed" &&
                        wfStep.status === "ປະຕິເສດ"
                        : false;
                      const isPending = wfStep
                        ? wfStep.statusType === "pending" ||
                        wfStep.statusType === "active"
                        : false;
                      const isWaiting =
                        !wfStep || wfStep.statusType === "waiting";
                      const completedAt =
                        (wfStep as any)?.completedAt ||
                        (wfStep as any)?.time ||
                        "";
                      const comment =
                        (wfStep as any)?.comment ||
                        (wfStep as any)?.message ||
                        "";
                      const isLast = idx === wfStepsMeta.length - 1;

                      const dotBg = isRejected
                        ? "#ef4444"
                        : isCompleted
                          ? "#22c55e"
                          : isPending
                            ? "#4f46e5"
                            : "#e2e8f0";
                      const lineBg = isCompleted ? "#22c55e" : "#e2e8f0";
                      const cardBg = isRejected
                        ? "#fff8f8"
                        : isCompleted
                          ? "#f0fdf4"
                          : isPending
                            ? "#f5f3ff"
                            : "#f8fafc";
                      const cardBorder = isRejected
                        ? "#fecaca"
                        : isCompleted
                          ? "#bbf7d0"
                          : isPending
                            ? "#c7d2fe"
                            : "#e2e8f0";
                      const badgeText = isRejected
                        ? "ປະຕິເສດ"
                        : isCompleted
                          ? "ສຳເລັດ"
                          : isPending
                            ? "ກຳລັງດຳເນີນ"
                            : "ລໍຖ້າ";
                      const badgeBg = isRejected
                        ? "#fef2f2"
                        : isCompleted
                          ? "#dcfce7"
                          : isPending
                            ? "#eef2ff"
                            : "#f1f5f9";
                      const badgeCol = isRejected
                        ? "#dc2626"
                        : isCompleted
                          ? "#16a34a"
                          : isPending
                            ? "#4f46e5"
                            : "#94a3b8";

                      return (
                        <div key={idx} className="flex gap-3">
                          {/* Timeline spine */}
                          <div
                            className="flex flex-col items-center shrink-0"
                            style={{ paddingTop: "10px" }}
                          >
                            <div
                              className="size-7 rounded-full flex items-center justify-center border-2 z-10 shrink-0"
                              style={{ background: dotBg, borderColor: dotBg }}
                            >
                              {isRejected && (
                                <svg
                                  className="size-3.5 text-white"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                >
                                  <line x1="18" y1="6" x2="6" y2="18" />
                                  <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                              )}
                              {isCompleted && (
                                <svg
                                  className="size-3.5 text-white"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                              {isPending && (
                                <div className="size-2.5 rounded-full bg-white dark:bg-[#1a1d2e]" />
                              )}
                              {isWaiting && (
                                <span className="text-[9px] font-bold text-[#94a3b8]">
                                  {meta.step}
                                </span>
                              )}
                            </div>
                            {!isLast && (
                              <div
                                className="w-0.5 flex-1 min-h-[16px] mt-1"
                                style={{ background: lineBg }}
                              />
                            )}
                          </div>

                          {/* Step card */}
                          <div className="flex-1 pb-4 min-w-0">
                            {/* Step label + badge */}
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <span className="text-[10px] font-bold text-[#94a3b8] ">
                                ຂັ້ນຕອນ {meta.step}
                              </span>
                              <span className=" text-sm font-bold text-[#1e293b] dark:text-white">
                                {meta.titleLo}
                              </span>
                              <span
                                className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full "
                                style={{ background: badgeBg, color: badgeCol }}
                              >
                                {badgeText}
                              </span>
                            </div>

                            {/* Main card */}
                            <div
                              className="rounded-xl border p-3 mb-1"
                              style={{
                                background: cardBg,
                                borderColor: cardBorder,
                              }}
                            >
                              {meta.isTaxRIS ? (
                                /* TaxRIS API step */
                                <div>
                                  <div className="flex items-center gap-2 mb-2">
                                    <div className="size-9 rounded-xl bg-[#1e40af] flex items-center justify-center shrink-0">
                                      <svg
                                        className="size-5 text-white"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                      >
                                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                                      </svg>
                                    </div>
                                    <div>
                                      <p className=" text-sm font-bold text-[#1e293b] dark:text-white">
                                        TaxRIS API
                                      </p>
                                      <p className=" text-[10px] text-[#64748b]">
                                        ກະຊວງການເງິນ — ລະບົບຊຳລະພາສີ
                                      </p>
                                    </div>
                                    <span
                                      className="ml-auto text-[10px] px-2 py-0.5 rounded-full  font-bold"
                                      style={{
                                        background: "#dbeafe",
                                        color: "#1e40af",
                                      }}
                                    >
                                      API
                                    </span>
                                  </div>
                                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-lg px-3 py-2">
                                    <p className=" text-[10px] text-[#1e40af]">
                                      ເມື່ອຜູ້ປະກອບການຊຳລະຄ່າຊັບພະຍາກອນໃນ TaxRIS
                                      — ລະບົບຈະສົ່ງຂໍ້ມູນການຊຳລະ ແລະ ໃບບິນມາ MTS
                                      ອັດຕະໂນມັດ
                                      ຈາກນັ້ນສະຖານະຈຶ່ງຍ້າຍໄປຂັ້ນຕອນຕໍ່ໄປ
                                    </p>
                                  </div>
                                  {!isCompleted && taxrisSent && !taxrisPaid && (
                                    <div className="mt-3 rounded-xl border border-[#bfdbfe] bg-[#f8fbff] p-3.5 shadow-sm">
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <p className="text-sm font-bold leading-5 text-[#1e3a8a]">
                                            QR ຈ່າຍເງິນ TaxRIS Demo
                                          </p>
                                          <p className="mt-0.5 text-[10px] leading-4 text-[#64748b]">
                                            ສະແກນແລ້ວເປີດໜ້າຢືນຢັນຊຳລະໃນ MTS Portal
                                          </p>
                                        </div>
                                        <span className="shrink-0 rounded-full bg-[#dbeafe] px-2 py-0.5 text-[9px] font-bold text-[#1d4ed8]">
                                          mts.mof.gov.la
                                        </span>
                                      </div>

                                      <div className="mt-3 flex justify-center">
                                        <div className="rounded-2xl border border-[#dbeafe] bg-white dark:bg-[#1a1d2e] p-3 shadow-[0_8px_24px_-18px_rgba(30,64,175,0.55)]">
                                          {taxrisQrPayment?.paymentUrl ? (
                                            <RealQrCode
                                              value={taxrisQrPayment.paymentUrl}
                                              size={148}
                                              fg="#1e40af"
                                              bg="#ffffff"
                                              ecc="M"
                                            />
                                          ) : (
                                            <div className="flex size-[148px] items-center justify-center rounded-xl bg-[#eff6ff]">
                                              {taxrisQrLoading ? (
                                                <div className="size-6 rounded-full border-2 border-[#2563eb] border-t-transparent animate-spin" />
                                              ) : (
                                                <QrCodeIcon className="size-10 text-[#60a5fa]" />
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <p className="mx-auto mt-3 max-w-[230px] text-center text-[10px] leading-5 text-[#475569]">
                                        ຜູ້ປະກອບການກົດຢືນຢັນໃນໜ້ານີ້ແລ້ວ
                                        ລະບົບຈະອັບເດດສະຖານະກັບ MTS ອັດຕະໂນມັດ
                                      </p>

                                      <div className="mt-3 grid grid-cols-2 gap-2">
                                        <div className="rounded-lg border border-[#e0e7ff] bg-white dark:bg-[#1a1d2e] px-2.5 py-2">
                                          <span className="text-[9px] font-medium text-[#64748b]">
                                            ຍອດຊຳລະ
                                          </span>
                                          <p className="mt-0.5 truncate text-xs font-bold text-[#0f172a] dark:text-white">
                                            {taxrisQrPayment
                                              ? formatTaxrisQrAmount(
                                                  taxrisQrPayment.amount,
                                                  taxrisQrPayment.currency,
                                                )
                                              : "—"}
                                          </p>
                                        </div>
                                        <div className="rounded-lg border border-[#e0e7ff] bg-white dark:bg-[#1a1d2e] px-2.5 py-2">
                                          <span className="text-[9px] font-medium text-[#64748b]">
                                            Barcode / Ref
                                          </span>
                                          <p className="mt-0.5 truncate font-mono text-[11px] font-bold text-[#0f172a] dark:text-white">
                                            {taxrisQrPayment?.barcode ||
                                              trackingNumber ||
                                              "—"}
                                          </p>
                                        </div>
                                      </div>

                                      {taxrisQrPayment?.paymentUrl && (
                                        <div className="mt-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] px-2.5 py-2">
                                          <p className="text-[9px] font-medium text-[#64748b]">
                                            Public payment link
                                          </p>
                                          <p className="mt-1 break-all text-[9px] leading-4 text-[#475569]">
                                            {taxrisQrPayment.paymentUrl}
                                          </p>
                                        </div>
                                      )}

                                      <div className="mt-3 grid grid-cols-2 gap-2">
                                        <Button
                                          type="button"
                                          size="sm"
                                          onClick={handleOpenTaxrisPaymentUrl}
                                          disabled={!taxrisQrPayment?.paymentUrl}
                                          className="col-span-2 h-9 gap-1.5 rounded-lg bg-[#2563eb] text-xs font-bold text-white hover:bg-[#1d4ed8]"
                                        >
                                          <ExternalLinkIcon className="size-3.5" />
                                          ເປີດໜ້າຈ່າຍ
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          onClick={handleCopyTaxrisPaymentUrl}
                                          disabled={!taxrisQrPayment?.paymentUrl}
                                          className="h-8 gap-1.5 rounded-lg border-[#bfdbfe] bg-white dark:bg-[#1a1d2e] text-[10px] font-bold text-[#1d4ed8]"
                                        >
                                          <CopyIcon className="size-3.5" />
                                          Copy
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          onClick={handleRefreshPayment}
                                          disabled={simulatingPayment}
                                          className="h-8 rounded-lg border-[#bbf7d0] bg-white dark:bg-[#1a1d2e] text-[10px] font-bold text-[#15803d]"
                                        >
                                          {simulatingPayment
                                            ? "ກຳລັງກວດ..."
                                            : "Refresh"}
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                  {isCompleted && (
                                    <div className="mt-2 flex items-center gap-2 bg-[#dcfce7] rounded-lg px-3 py-2 border border-[#bbf7d0]">
                                      <svg
                                        className="size-3.5 text-[#16a34a] shrink-0"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                      >
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                      <p className=" text-[10px] text-[#15803d] font-bold">
                                        ໄດ້ຮັບຂໍ້ມູນການຊຳລະ ແລະ ໃບບິນຈາກ TaxRIS
                                      </p>
                                      {completedAt && (
                                        <span className="ml-auto text-[9px] text-[#86efac] whitespace-nowrap">
                                          {completedAt}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                /* Human approval step */
                                <div>
                                  {/* Profile row */}
                                  <div className="flex items-start gap-3 mb-2">
                                    {/* Avatar: show the photo when one
                                       resolves; only fall back to
                                       initials if the image is missing
                                       or fails to load. Previously both
                                       rendered side-by-side which made
                                       the cell look "doubled". */}
                                    <Avatar className="size-10 shrink-0 border-2 border-white shadow-sm">
                                      {meta.avatar ? (
                                        <AvatarImage
                                          src={meta.avatar}
                                          alt={meta.name}
                                          className="object-cover"
                                        />
                                      ) : null}
                                      <AvatarFallback className="bg-[#deddff] text-[#4f46e5] text-xs font-bold">
                                        {meta.initials}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <p className=" text-sm font-bold text-[#1e293b] dark:text-white">
                                          {meta.name}
                                        </p>
                                        <span
                                          className="text-[10px] px-1.5 py-0.5 rounded-full  font-bold"
                                          style={{
                                            background: "#eef2ff",
                                            color: "#4f46e5",
                                          }}
                                        >
                                          {meta.roleLo}
                                        </span>
                                      </div>
                                      <p className=" text-[10px] text-[#64748b] mt-0.5">
                                        {meta.pos}
                                      </p>
                                      <p className=" text-[9px] text-[#94a3b8]">
                                        {meta.dept} · {meta.deptEn}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Comment bubble */}
                                  {comment && (
                                    <div className="mb-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5">
                                      <p className=" text-[10px] text-[#64748b] italic">
                                        "{comment}"
                                      </p>
                                    </div>
                                  )}

                                  {/* Signature + stamp visuals removed
                                      per design — for the timeline view
                                      we just need name/role/dept. The
                                      official letter (ResourceCalcLetter)
                                      still renders the full signature
                                      block when generating the document. */}

                                  {/* Cert note for step 5 */}
                                  {meta.isCert && isCompleted && (
                                    <div className="mt-2 flex items-center gap-2 bg-[#eff6ff] border border-[#bfdbfe] rounded-lg px-3 py-2">
                                      <FileTextIcon className="size-3.5 text-[#3b82f6] shrink-0" />
                                      <p className=" text-[10px] text-[#1e40af]">
                                        ໃບຢັ້ງຢືນການມອບພັນທະຄ່າຊັບພະຍາກອນໄດ້ຖືກ
                                        generate ແລ້ວ
                                      </p>
                                    </div>
                                  )}

                                  {/* Wet-signed scan link — shown on any
                                      completed step that has a signedDocument
                                      attached (e.g. CAL/OBL approvals). */}
                                  {isCompleted && wfStep?.signedDocument?.url && (
                                    <a
                                      href={wfStep.signedDocument.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-2 flex items-center gap-2 bg-white dark:bg-[#1a1d2e] border border-[#bbf7d0] rounded-lg px-3 py-2 hover:bg-[#f0fdf4] transition-colors"
                                      data-testid={`link-signed-doc-${idx}`}
                                    >
                                      <PaperclipIcon className="size-3.5 text-[#16a34a] shrink-0" />
                                      <p className="text-[10px] text-[#15803d] font-bold flex-1 truncate">
                                        ເບິ່ງເອກະສານທີ່ເຊັນ ແລະ ປະທັບຕາ
                                        {wfStep.signedDocument.fileName
                                          ? ` · ${wfStep.signedDocument.fileName}`
                                          : ""}
                                      </p>
                                      <EyeIcon className="size-3 text-[#16a34a]" />
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Time row */}
                            {completedAt && !meta.isTaxRIS && (
                              <p className="text-[9px] text-[#94a3b8]  flex items-center gap-1">
                                <svg
                                  className="size-2.5"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  <circle cx="12" cy="12" r="10" />
                                  <polyline points="12 6 12 12 16 14" />
                                </svg>
                                {completedAt}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Action area — buttons dispatch by step type. The
                    workflow's stepType determines which controls show:
                      acknowledge   → single "ຮັບຮູ້ ແລະ ສົ່ງຕໍ່" button
                      approve       → Approve + Reject pair
                      submit_approve→ single "ສ້າງ ແລະ ອະນຸມັດ"
                      creator       → single "ສົ່ງເອກະສານ"
                      api           → no buttons (handled in
                                       currentStepForUser as auto). */}
                {/* The "ດຳເນີນການ:" footer block was removed — the
                   active step + role + status are already visible in
                   the timeline cards above, and the actions live in
                   the orange panel above the document. */}

                {/* Auto-step banner — when a non-TaxRIS API step resolves
                    server-side, explain why no approve/reject buttons show. */}
                {workflowSteps &&
                  pendingStepIndex >= 0 &&
                  workflowSteps[pendingStepIndex]?.stepType === "api" &&
                  !(
                    workflowSteps[pendingStepIndex]?.action.includes("TaxRIS") ||
                    workflowSteps[pendingStepIndex]?.action.includes("ຊຳລະເງິນ")
                  ) && (
                    <div className="px-5 pb-4">
                      <div className="flex items-center gap-2 bg-[#fffbeb] border border-[#fde68a] rounded-xl px-4 py-3">
                        <ClockIcon className="size-5 text-[#d97706] shrink-0" />
                        <div>
                          <p className="text-sm text-[#92400e] font-bold">
                            ຂັ້ນຕອນເຊື່ອມຕໍ່ API
                          </p>
                          <p className="text-xs text-[#a16207] mt-0.5">
                            ລະບົບຈະປະມວນຜົນອັດຕະໂນມັດເມື່ອ payload
                            ຖືກສົ່ງໄປຍັງ endpoint —
                            ບໍ່ຕ້ອງການການກົດອະນຸມັດ
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                {cannotActOnStep &&
                  workflowSteps &&
                  pendingStepIndex >= 0 &&
                  workflowSteps[pendingStepIndex]?.stepType !== "api" &&
                  ["pending", "pending_director", "pending_commitment_approval"].includes(
                    calcStatus,
                  ) && (
                    <div className="px-5 pb-4">
                      <div className="flex items-center gap-2 bg-[#fffbeb] border border-[#fde68a] rounded-xl px-4 py-3">
                        <ClockIcon className="size-5 text-[#f59e0b] shrink-0" />
                        <div>
                          <p className=" text-sm text-[#92400e] font-bold">
                            ລໍຖ້າການອະນຸມັດ
                          </p>
                          <p className=" text-xs text-[#a16207] mt-0.5">
                            ຂັ້ນຕອນນີ້ຕ້ອງການ{" "}
                            <span className="font-bold">{pendingStepRole}</span>{" "}
                            ເປັນຜູ້ດຳເນີນການ
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                {/* ຍົກເລີກການຄຳນວນ button moved up to the page-header
                   toolbar (right side) so it sits next to the back
                   arrow. The sidebar workflow card is kept for context
                   only. */}

                {workflowSteps &&
                  currentStepForUser === -1 &&
                  ["pending_permit", "approved"].includes(calcStatus) && (
                    <div
                      className="px-5 pb-5"
                      data-testid="section-approved-document"
                    >
                      <div
                        className="relative overflow-hidden rounded-2xl border-2 border-[#22c55e]"
                        style={{
                          background:
                            "linear-gradient(135deg,#f0fdf4,#dcfce7 50%,#bbf7d0)",
                        }}
                      >
                        <div className="px-5 py-4">
                          <div className="flex items-center gap-3 mb-3">
                            <div
                              className="size-10 rounded-full bg-[#22c55e] flex items-center justify-center"
                              style={{
                                boxShadow: "0 0 0 4px rgba(34,197,94,0.2)",
                              }}
                            >
                              <CheckCircle2Icon className="size-6 text-white" />
                            </div>
                            <div>
                              <p className=" text-base text-[#15803d] font-extrabold">
                                {calcStatus === "approved"
                                  ? "ອະນຸມັດ ແລະ ອອກໃບຢັ້ງຢືນສຳເລັດ"
                                  : "ອອກໃບມອບພັນທະ ແລະ ສົ່ງ E-Permit ແລ້ວ"}
                              </p>
                              <p className=" text-xs text-[#16a34a]">
                                {calcStatus === "approved"
                                  ? "ທຸກຂັ້ນຕອນ Workflow ສຳເລັດຮຽບຮ້ອຍ"
                                  : "ລະບົບໄດ້ສົ່ງຄຳຮ້ອງການເຄື່ອນຍ້າຍແຮ່ທາດໄປ E-Permit ແລ້ວ"}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Link
                              href={
                                "/resource-calculation/" +
                                encodeURIComponent(calcId || "") +
                                "/document?tab=obligation"
                              }
                              className="flex-1 h-11 gap-2 rounded-xl text-white  text-sm font-bold flex items-center justify-center transition-all hover:opacity-90"
                              style={{
                                background:
                                  "linear-gradient(135deg,#4f46e5,#4338ca)",
                                boxShadow: "0 4px 14px 0 rgba(79,70,229,0.35)",
                              }}
                              data-testid="link-view-document"
                            >
                              <EyeIcon className="size-4" />
                              ເບິ່ງໜັງສື
                            </Link>
                            <button
                              onClick={() => {
                                const w = window.open(
                                  "/resource-calculation/" +
                                  encodeURIComponent(calcId || "") +
                                  "/document?tab=obligation",
                                  "_blank",
                                );
                                if (w) setTimeout(() => w.print(), 1500);
                              }}
                              className="flex-1 h-11 gap-2 rounded-xl text-white  text-sm font-bold flex items-center justify-center transition-all hover:opacity-90"
                              style={{
                                background:
                                  "linear-gradient(135deg,#f59e0b,#d97706)",
                                boxShadow: "0 4px 14px 0 rgba(245,158,11,0.35)",
                              }}
                              data-testid="button-download-document"
                            >
                              <DownloadIcon className="size-4" />
                              ດາວໂຫຼດ PDF
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                {workflowSteps &&
                  currentStepForUser === -1 &&
                  calcStatus === "rejected" && (
                    <div className="px-5 pb-5">
                      <div className="flex items-center gap-2 bg-[#fef2f2] border border-[#fecaca] rounded-xl px-4 py-3">
                        <XCircleIcon className="size-5 text-[#ef4444] shrink-0" />
                        <p className=" text-sm text-[#dc2626] font-bold">
                          ເອກະສານຖືກປະຕິເສດ
                        </p>
                      </div>
                    </div>
                  )}

                {calcStatus === "cancelled" && (
                  <div className="px-5 pb-5">
                    <div className="flex items-center gap-2 bg-[#faf5ff] border border-[#d8b4fe] rounded-xl px-4 py-3">
                      <XCircleIcon className="size-5 text-[#9333ea] shrink-0" />
                      <div>
                        <p className=" text-sm text-[#7e22ce] font-bold">
                          ຍົກເລີກແລ້ວ
                        </p>
                        <p className=" text-xs text-[#9333ea] mt-0.5">
                          ການຄຳນວນນີ້ຖືກຍົກເລີກໂດຍຜູ້ສ້າງ
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ── Comments — relocated from the left column so the
                 main reading area is dominated by the document
                 preview + input summary. Sits directly under the
                 workflow tracking card. */}
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className=" font-bold text-[#202020] text-base">
                      ຄຳເຫັນ
                    </h3>
                    <Badge
                      className="bg-[#4f46e5] hover:bg-[#4f46e5] text-white px-2 py-0.5 rounded-full text-xs font-normal"
                      data-testid="badge-comment-count"
                    >
                      {comments.length}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-[#64748b]"
                  >
                    ລ່າສຸດ
                  </Button>
                </div>
                <div className="flex flex-col gap-3">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="flex gap-3"
                      data-testid={`comment-item-${comment.id}`}
                    >
                      <Avatar className="size-8 border border-[#deddff] shrink-0">
                        <AvatarImage src={comment.avatar} alt={comment.name} />
                        <AvatarFallback>
                          {comment.name.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className=" text-sm text-[#202020] font-semibold truncate">
                            {comment.name}
                          </p>
                          <span className=" text-[10px] text-[#94a3b8] whitespace-nowrap">
                            {comment.timestamp}
                          </span>
                        </div>
                        {editingCommentId === comment.id ? (
                          <div className="mt-1 flex gap-1.5">
                            <input
                              type="text"
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="flex-1 bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg px-2 py-1 text-xs  text-[#202020] outline-none border border-[#4f46e5]"
                              data-testid={`input-edit-comment-${comment.id}`}
                              autoFocus
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6 text-[#16a34a] hover:bg-[#eefff5]"
                              onClick={() => handleSaveEdit(comment.id)}
                              data-testid={`button-save-edit-${comment.id}`}
                            >
                              <CheckIcon className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6 text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                              onClick={() => setEditingCommentId(null)}
                              data-testid={`button-cancel-edit-${comment.id}`}
                            >
                              <XIcon className="size-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <p className=" text-xs text-[#64748b] mt-1">
                            {comment.text}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1.5">
                          <button
                            className="flex items-center gap-1 group"
                            onClick={() => handleToggleLike(comment.id)}
                            data-testid={`button-like-${comment.id}`}
                          >
                            <HeartIcon
                              className={`size-3.5 transition-colors ${comment.liked ? "text-[#dc2626] fill-[#dc2626]" : "text-[#94a3b8] group-hover:text-[#dc2626]"}`}
                            />
                            <span className=" text-xs text-[#64748b]">
                              {comment.likes}
                            </span>
                          </button>
                          {editingCommentId !== comment.id && (
                            <>
                              <button
                                className="flex items-center gap-1 text-[#94a3b8] hover:text-[#4f46e5] transition-colors"
                                onClick={() => handleStartEdit(comment)}
                                data-testid={`button-edit-${comment.id}`}
                              >
                                <PencilIcon className="size-3" />
                                <span className=" text-[10px]">ແກ້ໄຂ</span>
                              </button>
                              <button
                                className="flex items-center gap-1 text-[#94a3b8] hover:text-[#dc2626] transition-colors"
                                onClick={() => handleDeleteComment(comment.id)}
                                data-testid={`button-delete-${comment.id}`}
                              >
                                <Trash2Icon className="size-3" />
                                <span className=" text-[10px]">ລຶບ</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <p className=" text-xs text-[#94a3b8] text-center py-4">
                      ຍັງບໍ່ມີຄຳເຫັນ
                    </p>
                  )}
                </div>
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddComment();
                    }}
                    placeholder="ຂຽນຄຳເຫັນ..."
                    className="flex-1 bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg px-3 py-2 text-sm  text-[#202020] outline-none border border-[#e2e8f0] dark:border-[#2d3348] focus:border-[#4f46e5]"
                    data-testid="input-new-comment"
                  />
                  <Button
                    size="icon"
                    className="size-9 bg-[#4f46e5] hover:bg-[#3f38b7] rounded-lg"
                    onClick={handleAddComment}
                    disabled={!newComment.trim()}
                    data-testid="button-send-comment"
                  >
                    <SendIcon className="size-4 text-white" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancel confirmation modal */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.5)" }}
        >
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="size-10 rounded-full bg-[#fee2e2] flex items-center justify-center shrink-0">
                <XCircleIcon className="size-5 text-[#dc2626]" />
              </div>
              <div>
                <h3 className=" font-bold text-[#202020] text-base">
                  ຢືນຢັນການຍົກເລີກ
                </h3>
                <p className=" text-xs text-[#64748b] mt-0.5">
                  ການຍົກເລີກນີ້ບໍ່ສາມາດກັບຄືນໄດ້
                </p>
              </div>
            </div>
            <p className=" text-sm text-[#475569] mb-4">
              ທ່ານຕ້ອງການຍົກເລີກການຄຳນວນ{" "}
              <span className="font-bold text-[#202020] dark:text-[#e2e8f0]">{displayId}</span> ຂອງ{" "}
              <span className="font-bold text-[#202020] dark:text-[#e2e8f0]">{displayCompany}</span>{" "}
              ແທ້ບໍ?
            </p>
            <div className="mb-4">
              <label className="block  text-xs text-[#64748b] mb-1.5">
                ເຫດຜົນການຍົກເລີກ{" "}
                <span className="text-[#94a3b8]">(ບໍ່ບັງຄັບ)</span>
              </label>
              <textarea
                className="w-full h-20 px-3 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]  text-sm text-[#202020] resize-none focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
                placeholder="ໃສ່ເຫດຜົນ..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelReason("");
                }}
                className="flex-1 h-11 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]  text-sm font-bold text-[#64748b] hover:bg-[#f1f5f9] transition-colors"
              >
                ບໍ່, ຍົກເລີກ
              </button>
              <button
                onClick={handleCancelCalculation}
                disabled={isCancelling}
                className={`flex-1 h-11 rounded-xl  text-sm font-bold text-white flex items-center justify-center gap-2 transition-opacity ${isCancelling ? "opacity-70 pointer-events-none" : ""}`}
                style={{
                  background: "linear-gradient(135deg,#ef4444,#dc2626)",
                  boxShadow: "0 4px 14px 0 rgba(239,68,68,0.35)",
                }}
              >
                {isCancelling ? (
                  <>
                    <span className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />
                    ກຳລັງຍົກເລີກ...
                  </>
                ) : (
                  <>
                    <XCircleIcon className="size-4" />
                    ຢືນຢັນຍົກເລີກ
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permit Request modal */}
      <Dialog
        open={showPermitModal}
        onOpenChange={setShowPermitModal}
      >
        <DialogContent
          className="max-w-xl rounded-[20px] p-0 overflow-hidden"
          style={{ fontFamily: "'Noto Sans Lao', 'Phetsarath OT', sans-serif" }}
        >
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <span className="p-1.5 bg-[#eef2ff] rounded-lg">
                <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
              </span>
              ຍື່ນຂໍໃບອະນຸຍາດເຄື່ອນຍ້າຍແຮ່ທາດ
            </DialogTitle>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  ຕົ້ນທາງ
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder="ສະຖານທີ່ຕົ້ນທາງ / ເມືອງ, ແຂວງ"
                  value={permitForm.origin}
                  onChange={(e) => setPermitForm({ ...permitForm, origin: e.target.value })}
                  className="rounded-xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  ປາຍທາງ
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder="ສະຖານທີ່ປາຍທາງ, ດ່ານສົ່ງອອກ"
                  value={permitForm.destination}
                  onChange={(e) => setPermitForm({ ...permitForm, destination: e.target.value })}
                  className="rounded-xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  ທະບຽນລົດ
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder="ຕົວຢ່າງ: 1ກ 1234"
                  value={permitForm.plate}
                  onChange={(e) => setPermitForm({ ...permitForm, plate: e.target.value })}
                  className={`rounded-xl text-sm ${vehiclePlateTextClassName}`}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  ຊື່ຜູ້ຂັບລົດ
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <Input
                  placeholder="ຕົວຢ່າງ: ທ. ສົມໃຈ"
                  value={permitForm.driver}
                  onChange={(e) => setPermitForm({ ...permitForm, driver: e.target.value })}
                  className="rounded-xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  ເລກບັດຂັບຂີ່
                  <span className="text-[#94a3b8] font-normal ml-1">(ບໍ່ບັງຄັບ)</span>
                </Label>
                <Input
                  placeholder="ໝາຍເລກໃບຂັບຂີ່"
                  value={permitForm.driverLicense}
                  onChange={(e) => setPermitForm({ ...permitForm, driverLicense: e.target.value })}
                  className="rounded-xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1e293b] dark:text-white">
                  ລະຫັດໂຄຕ້າອ້າງອີງ
                  <span className="text-[#94a3b8] font-normal ml-1">(ບໍ່ບັງຄັບ)</span>
                </Label>
                <Input
                  placeholder="QTA-2026-..."
                  value={permitForm.quotaRef}
                  onChange={(e) => setPermitForm({ ...permitForm, quotaRef: e.target.value })}
                  className="rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div className="bg-[#f8faff] rounded-lg p-3.5 border border-[#e2e8f0] dark:border-[#2d3348]">
              <p className="text-xs text-[#64748b] leading-relaxed">
                <span className="font-semibold text-[#4f46e5]">ໝາຍເຫດ:</span>{" "}
                ຫຼັງຈາກກົດຍື່ນຂໍແລ້ວ, ຄຳຮ້ອງຈະຖືກສົ່ງໄປທີ່ ກົມທໍລະນີ
                ຊັບສິນແຮ່ທາດ (กชค) ເພື່ອກວດສອບເອກະສານ 4 ສະບັບ (TaxRIS,
                ໃບຢັ້ງຢືນມອບເງິນ, ໜັງສືຄິດໄລ່, ເອກະສານແນບ)
                ກ່ອນອອກໃບອະນຸຍາດເຄື່ອນຍ້າຍຕົວຈິງ.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-end gap-3 bg-[#f8fafc] dark:bg-[#0f111a]">
            <Button
              variant="outline"
              className="rounded-xl px-5 h-10"
              onClick={() => setShowPermitModal(false)}
            >
              ຍົກເລີກ
            </Button>
            <Button
              className="rounded-xl px-5 h-10 bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2 shadow-sm"
              onClick={handleSubmitPermit}
              disabled={
                submittingPermit ||
                !permitForm.plate ||
                !permitForm.driver ||
                !permitForm.destination
              }
            >
              {submittingPermit ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />
                  ກຳລັງສົ່ງ...
                </>
              ) : (
                <>
                  <TruckIcon className="w-4 h-4" />
                  ຍື່ນຂໍໃບອະນຸຍາດ
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {savedCalc && pendingSignedFile && (
        <SignedCertUploadModal
          calc={savedCalc}
          open={signedCertModalOpen}
          signedFile={pendingSignedFile}
          onClose={() => {
            setSignedCertModalOpen(false);
            setPendingSignedFile(null);
          }}
          onConfirm={async (file, certDocNumber, certDocDate) => {
            const lookupId = savedCalc.id || calcId;
            try {
              // Step 1 — upload the signed file via the existing handler
              // (it owns the gate validation + workflow-step attachment).
              await handleSignedDocUpload(file);
              // Step 2 — re-fetch the latest calc so we don't clobber the
              // workflow update from step 1, then PATCH the cert ref fields.
              if (lookupId) {
                const refreshed = await getCalculationById(lookupId);
                if (refreshed) {
                  const next: SavedCalculation = {
                    ...refreshed,
                    certDocNumber,
                    certDocDate,
                  };
                  await updateCalculation(next);
                  setSavedCalc(next);
                }
              }
              toast({
                variant: "success",
                title: "ບັນທຶກເລກທີ ໃບຢັ້ງຢືນ ສຳເລັດ",
                description: certDocNumber
                  ? `ເລກທີ ${formatCertRef(certDocNumber)} ໄດ້ຖືກບັນທຶກ`
                  : "ບັນທຶກສຳເລັດ",
              });
              setSignedCertModalOpen(false);
              setPendingSignedFile(null);
            } catch (err) {
              toast({
                variant: "destructive",
                title: "ບັນທຶກບໍ່ສຳເລັດ",
                description:
                  err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
              });
            }
          }}
        />
      )}

      {/* OTP-verified e-signature approval dialog (CAL / OBL sign steps). */}
      <ApprovalOtpDialog {...otpDialogProps} />

      {/* Signed-document preview modal — opened from the orange-zone
          "ເບິ່ງຕົວຢ່າງ" pill. iframe handles PDFs (browser native
          viewer); the same element fallback-renders images that the
          browser knows how to embed. No download/print here on
          purpose: this is a quick recheck, not a viewer page. */}
      {signedDocPreviewOpen &&
        (() => {
          // Mirror the lookup used by the orange-zone render so the
          // preview always shows the doc the operator is about to
          // approve, not some stale entry from a closed step.
          const idx =
            currentStepForUser >= 0 ? currentStepForUser : pendingStepIndex;
          const activeStep =
            idx >= 0 && workflowSteps ? workflowSteps[idx] : null;
          const doc = activeStep?.signedDocument;
          if (!doc?.url) return null;
          const isImage = (doc.mimeType ?? "").startsWith("image/");
          return (
            <div
              className="fixed inset-0 bg-black/70 z-[9999] flex items-center justify-center p-4"
              onClick={() => setSignedDocPreviewOpen(false)}
              data-testid="signed-doc-preview-modal"
            >
              <div
                className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="min-w-0 flex items-center gap-2">
                    <FileTextIcon className="size-4 text-[#4f46e5] shrink-0" />
                    <p
                      className="font-semibold text-sm text-[#1e293b] dark:text-white truncate"
                      title={doc.fileName}
                    >
                      {doc.fileName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSignedDocPreviewOpen(false)}
                    className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] flex items-center justify-center transition-colors"
                    data-testid="signed-doc-preview-close"
                    aria-label="ປິດ"
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 bg-[#f8fafc] dark:bg-[#0f111a]">
                  {isImage ? (
                    <div className="w-full h-full overflow-auto flex items-center justify-center p-4">
                      <img
                        src={doc.url}
                        alt={doc.fileName}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                  ) : (
                    <iframe
                      src={doc.url}
                      title={doc.fileName}
                      className="w-full h-full border-0"
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
};

const TAB_LABELS: Record<
  "letter" | "salesNotice" | "invoice" | "obligation",
  string
> = {
  letter: "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  salesNotice: "ໜັງສືແຈ້ງຈຳໜ່າຍ",
  invoice: "ຫຼັກຖານຊຳລະ TaxRIS",
  obligation: "ໃບຢັ້ງຢືນການມອບພັນທະ",
};

function SignedDocumentPreview({
  doc,
  tab,
}: {
  doc: { url: string; fileName: string; mimeType?: string } | null;
  tab: "letter" | "salesNotice" | "invoice" | "obligation";
}) {
  if (!doc) {
    return (
      <div className="bg-white dark:bg-[#1a1d2e] rounded-xl shadow-md flex flex-col items-center justify-center text-center px-6 py-16 text-[#64748b]">
        <FileTextIcon className="size-14 text-[#cbd5e1] mb-4" />
        <p className="text-sm font-semibold mb-1">
          ຍັງບໍ່ມີ {TAB_LABELS[tab]} ທີ່ມີຕາປະທັບ ແລະ ລາຍເຊັນ
        </p>
        <p className="text-xs text-[#94a3b8] max-w-md leading-relaxed">
          ຫຼັງຈາກພິມ ແລະ ເຊັນ/ປະທັບຕາແລ້ວ, ຜູ້ຮັບຜິດຊອບຈະອັບໂຫຼດໄຟລ໌ກັບເຂົ້າມາ
          ໃນຂັ້ນຕອນອະນຸມັດ. ໄຟລ໌ທີ່ອັບໂຫຼດແລ້ວຈະປະກົດຢູ່ບ່ອນນີ້.
        </p>
      </div>
    );
  }

  const isImage = (doc.mimeType || "").startsWith("image/") ||
    /\.(png|jpe?g|webp|gif)$/i.test(doc.fileName);

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-xl shadow-md p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348] pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2Icon className="size-4 text-[#16a34a] shrink-0" />
          <p className="text-xs font-bold text-[#15803d] truncate">
            {doc.fileName}
          </p>
        </div>
        <a
          href={doc.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[11px] font-bold"
        >
          <DownloadIcon className="size-3" />
          ດາວໂຫຼດ
        </a>
      </div>
      {isImage ? (
        <img
          src={doc.url}
          alt={doc.fileName}
          className="max-w-full h-auto border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg mx-auto"
        />
      ) : (
        <iframe
          src={doc.url}
          title={doc.fileName}
          className="w-full border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg"
          style={{ height: 700 }}
        />
      )}
    </div>
  );
}

function SalesNoticeSystemEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 text-[#64748b]">
      <FileTextIcon className="size-14 text-[#cbd5e1] mb-4" />
      <p className="text-sm font-semibold mb-1">ໜັງສືແຈ້ງຈຳໜ່າຍບໍ່ມີຕົ້ນສະບັບໃນລະບົບ</p>
      <p className="text-xs text-[#94a3b8] max-w-md leading-relaxed">
        ໜັງສືແຈ້ງຈຳໜ່າຍແມ່ນເອກະສານທີ່ບໍລິສັດຍື່ນເຂົ້າມາ ພ້ອມຕາປະທັບ ແລະ ລາຍເຊັນ
        ຈາກພາກສ່ວນນອກລະບົບ. ກົດປຸ່ມ "ມີຕາປະທັບ ແລະ ລາຍເຊັນ" ເພື່ອເບິ່ງໄຟລ໌ທີ່ໄດ້ຮັບ.
      </p>
    </div>
  );
}
