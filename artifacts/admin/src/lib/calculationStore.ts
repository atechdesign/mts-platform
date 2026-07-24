import { apiRequest } from "./queryClient";
import {
  deriveCalcStatusFromNextStep,
  getDefaultCommitmentStep,
  getDefaultPermitWorkflowStep,
  isCommitmentApprovalAction,
  isResourceCalculationWorkflow,
  isStepDefaultRequiresCommitmentNotice,
  isStepDefaultRequiresSignedDocument,
  normalizeWorkflowSteps,
  stepHasCommitmentNotice,
  stepHasSignedDocument,
  stepRequiresCommitmentNotice,
  stepRequiresSignedDocument,
  syncWorkflowStepsWithDefinition,
  workflowDefinitionToCalculationSteps,
  type ApprovalWorkflowDefinitionStep,
  type SignedDocument,
  type WorkflowStep,
} from "./calculation-workflow";

// Re-export so existing imports of `WorkflowStep` and helpers from this
// file keep working without a churn-y rename.
export {
  deriveCalcStatusFromNextStep,
  getDefaultCommitmentStep,
  getDefaultPermitWorkflowStep,
  isCommitmentApprovalAction,
  isResourceCalculationWorkflow,
  isStepDefaultRequiresCommitmentNotice,
  isStepDefaultRequiresSignedDocument,
  normalizeWorkflowSteps,
  stepHasCommitmentNotice,
  stepHasSignedDocument,
  stepRequiresCommitmentNotice,
  stepRequiresSignedDocument,
  syncWorkflowStepsWithDefinition,
  workflowDefinitionToCalculationSteps,
  type ApprovalWorkflowDefinitionStep,
  type SignedDocument,
  type WorkflowStep,
};

export class MissingSignedDocumentError extends Error {
  stepIndex: number;
  constructor(stepIndex: number, message?: string) {
    super(
      message ||
        "ຕ້ອງອັບໂຫຼດເອກະສານທີ່ເຊັນ ແລະ ປະທັບຕາ ກ່ອນອະນຸມັດຂັ້ນຕອນນີ້",
    );
    this.name = "MissingSignedDocumentError";
    this.stepIndex = stepIndex;
  }
}

export class MissingCommitmentNoticeError extends Error {
  stepIndex: number;
  constructor(stepIndex: number, message?: string) {
    super(
      message ||
        "ຕ້ອງຢືນຢັນການຊຳລະ TaxRIS ກ່ອນອະນຸມັດຂັ້ນຕອນນີ້",
    );
    this.name = "MissingCommitmentNoticeError";
    this.stepIndex = stepIndex;
  }
}

export interface TransportPrefill {
  origin?: string;
  destination?: string;
  plate?: string;
  driver?: string;
  driverLicense?: string;
  rawText?: string;
}

export interface SavedCalculationItem {
  mineralType: string;
  mineralLabel: string;
  quantity: string;
  quantityUnit?: "ton" | "gram" | "oz";
  moisture: string;
  quality: string;
  marketPrice: string;
  contractNumber: string;
  date: string;
  /** ISO timestamp of when the market price was last fetched/looked up. */
  priceDate?: string;
  totalValue: number;
  unitPrice: number;
  salesValue: number;
  rate: number;
  /** User-entered override of the resource fee rate. Empty string means use the default from `rate`. */
  customRate?: string;
  /** Market-price reference documents attached to THIS row on the
   *  /resource-calculation/create form. Each entry is a server URL
   *  returned by /api/upload. Empty / undefined for legacy records
   *  saved before this field existed — those records still surface
   *  their files via the top-level `uploadedFiles` flat array. */
  uploadedFiles?: string[];
}

/** Public-verification QR ref attached per-document by mts-api-v3 (verify-token). */
export interface DocVerifyRef {
  /** Opaque signed token (last path segment of `url`). */
  token: string;
  /** Full URL embedded in the printed QR code. */
  url: string;
  /** Human-readable document number shown under the QR (null if not issued). */
  code: string | null;
}

export interface SavedCalculation {
  id: string;
  companyId?: number | null;
  company: string;
  companyTin: string;
  companyAddress: string;
  companyPhone: string;
  companyNameEn: string;
  mineral: string;
  quantity: string;
  totalValue: string;
  grandTotalNumeric: number;
  dueDate: string;
  status:
    | "pending"
    // ລໍຖ້າຄິດໄລ່ — auto-created by the quality-control trigger, before the
    // calculator confirms (ໂມດູນຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ entry state).
    | "awaiting_calculation"
    | "pending_officer"
    | "pending_section_head"
    | "pending_director"
    | "pending_payment"
    | "pending_commitment_approval"
    | "pending_permit"
    | "approved"
    | "rejected"
    | "draft"
    | "cancelled";
  statusLabel: string;
  risk: string;
  riskColor: string;
  riskBg: string;
  riskBorder: string;
  riskDot: string;
  createdAt: string;
  createdBy?: string;
  submittedByName?: string;
  documentNumber: string;
  taxrisTrackingNumber?: string;
  taxrisStatus?: "pending" | "paid";
  taxrisPaidAt?: string;
  taxrisPaymentRef?: string;
  // Real TaxRIS gateway barcode + hourly payment polling
  taxrisBarcode?: string;
  taxrisBarcodeCreatedAt?: string;
  taxrisPayDueDate?: string;
  taxrisPayAmount?: number;
  taxrisPayAmountCur?: number;
  taxrisPayCurrency?: string;
  taxrisLastCheckedAt?: string;
  /** Per-document public-verify QR refs (cal/sales/taxris/cer), attached by the API. */
  verify?: {
    cal: DocVerifyRef;
    sales: DocVerifyRef;
    taxris: DocVerifyRef;
    cer: DocVerifyRef;
  };
  items: SavedCalculationItem[];
  workflowSteps?: WorkflowStep[];
  currentStepIndex?: number;
  uploadedFiles?: string[];
  /** Lineage back-pointers (ADR 0005/D1), set when this calc was
   *  auto-created from an approved sales declaration. Used to render the
   *  originating declaration inside the ໜັງສືແຈ້ງຈຳໜ່າຍ tab. */
  sourceType?: string;
  salesDeclarationId?: number;
  transportPrefill?: TransportPrefill;
  /** Override default signers shown on the official letter. */
  signers?: Array<{ role: string; name: string; title: string }>;
  /** Override default legal-basis references shown on the letter. */
  legalRefs?: Array<{ text: string }>;
  /** Override the auto-computed period count on the letter title.
   *  Originally constrained to 1–4 (calendar quarter); now relaxed
   *  to any non-negative integer so users can record arbitrary
   *  submission rounds. */
  quarter?: number;
  /** Override the calendar year shown on the letter title. */
  calculationYear?: number;
  /** Official letter reference number printed on ໜັງສືຄິດໄລ່ (the "ເລກທີ"
   *  slot). Different from `documentNumber` which is the system-assigned
   *  internal number — this is what staff fills in when issuing the paper
   *  letter. Empty → the printed letter shows a dotted underline for
   *  handwriting. */
  letterDocNumber?: string;
  /** ISO date (YYYY-MM-DD) printed in the "ວັນທີ" slot of ໜັງສືຄິດໄລ່.
   *  Empty → dotted underline for handwriting. */
  letterDocDate?: string;
  /** "ຄັ້ງທີ" — which sequential issue this is for the year (1, 2, 3, …).
   *  Defaults to 1 when unset. */
  letterCallNumber?: number;
  /** Origin breakdown — village / district / province. Auto-populated from
   *  OCR of the sales notice when possible; staff edits in the OBL re-check
   *  modal. Used in the cert body text. */
  originVillage?: string;
  originDistrict?: string;
  originProvince?: string;
  /** Export checkpoint name (ດ່ານ) — staff-filled in the OBL re-check modal. */
  exportCheckpoint?: string;
  /** Transit country (ຜ່ານປະເທດ). */
  transitCountry?: string;
  /** Final sale destination country (ປະເທດທີ່ຈຳໜ່າຍ). */
  destinationCountry?: string;
  /** Date when TaxRIS issued the commitment notice (ໃບແຈ້ງມອບ) — printed in
   *  the cert. Different from `taxrisPaidAt` which is when the customer
   *  actually paid. */
  taxrisTrackingDate?: string;
  /** Reference number staff hand-writes on the signed/stamped ໃບຢັ້ງຢືນ
   *  (top-right "ເລກທີ" slot). Captured via the signed-cert upload modal
   *  when the cert is re-uploaded after physical signing. */
  certDocNumber?: string;
  /** ISO date (YYYY-MM-DD) staff writes in the "ວັນທີ" slot of the
   *  signed/stamped ໃບຢັ້ງຢືນ. */
  certDocDate?: string;

  // ─── P2 — supplemental fields extracted by OCR/LLM from
  // ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ. All optional; surfaced as
  // editable inputs in the OBL re-check modal and used by downstream
  // documents (cert body, permit, customs declaration).

  /** Foreign buyer (ບໍລິສັດ Fangchenggang … co. LTD), from "ຜູ້ຮັບຊື້" /
   *  "ຜູ້ຊື້" cell. Different from `company` which is the Lao seller. */
  buyerName?: string;
  /** ISO date of the sale contract's own ລົງວັນທີ (NOT the letter's date). */
  contractDate?: string;
  /** Harmonised System tariff code, e.g. "26.01" for iron ore. */
  hsCode?: string;
  /** Product size spec, e.g. "≤ 15 Cm". */
  productSize?: string;
  /** Product type description, e.g. "ແຮ່ເຫຼັກນຳເຄາະຍາດ (Iron ore crushed)". */
  productType?: string;
  /** Mining project name, e.g. "ໂຄງການຕິດດາວ" / "ໂຄງການທົດລອງ". */
  projectName?: string;
  /** Batch / dispatch number for the year, e.g. ຄັ້ງທີ 1 = 1. */
  batchNumber?: number;
  /** Concession licence reference, e.g. "001-24/ພນ.ກຄບ6". */
  concessionLicense?: string;
  /** Issue date of the concession licence (YYYY-MM-DD). */
  concessionLicenseDate?: string;
}

// normalizeWorkflowSteps + default-step helpers + deriveCalcStatusFromNextStep
// live in ./calculation-workflow so the pure logic is unit-testable without
// pulling in browser globals. They are imported + re-exported at the top of
// this file.

export function cleanCompanyPhone(phone?: unknown, tin?: unknown): string {
  const value = String(phone ?? "").trim();
  const phoneDigits = value.replace(/\D/g, "");
  const tinDigits = String(tin ?? "").replace(/\D/g, "");
  if (!value || (phoneDigits && tinDigits && phoneDigits === tinDigits)) {
    return "";
  }
  return value;
}

function normalizeCalculation(calc: SavedCalculation): SavedCalculation {
  return {
    ...calc,
    companyPhone: cleanCompanyPhone(calc.companyPhone, calc.companyTin),
    workflowSteps: normalizeWorkflowSteps(calc.workflowSteps, calc.status),
  };
}

export async function getSavedCalculations(): Promise<SavedCalculation[]> {
  try {
    const res = await fetch("/api/calculations", { credentials: "include" });
    if (!res.ok) return [];
    const data = (await res.json()) as SavedCalculation[];
    return data.map(normalizeCalculation);
  } catch {
    return [];
  }
}

export async function getCalculationById(
  id: string,
): Promise<SavedCalculation | null> {
  try {
    const cleanId = id.startsWith("#") ? id : `#${id}`;
    const res = await fetch(
      `/api/calculations/${encodeURIComponent(cleanId)}`,
      { credentials: "include" },
    );
    if (res.ok) {
      return normalizeCalculation((await res.json()) as SavedCalculation);
    }
    const res2 = await fetch(`/api/calculations/${encodeURIComponent(id)}`, {
      credentials: "include",
    });
    if (res2.ok) {
      return normalizeCalculation((await res2.json()) as SavedCalculation);
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveCalculation(
  calc: SavedCalculation,
): Promise<SavedCalculation> {
  const res = await apiRequest(
    "POST",
    "/api/calculations",
    normalizeCalculation(calc),
  );
  return normalizeCalculation((await res.json()) as SavedCalculation);
}

export async function updateCalculation(
  calc: SavedCalculation,
): Promise<SavedCalculation> {
  const res = await apiRequest(
    "PATCH",
    `/api/calculations/${encodeURIComponent(calc.id)}`,
    normalizeCalculation(calc),
  );
  return normalizeCalculation((await res.json()) as SavedCalculation);
}

// deriveCalcStatusFromNextStep is imported + re-exported from
// ./calculation-workflow at the top of this file.

export async function advanceWorkflowStep(
  calcId: string,
  comment?: string,
  approver?: { id?: string; email?: string; name?: string },
): Promise<SavedCalculation | null> {
  const calc = await getCalculationById(calcId);
  if (!calc || !calc.workflowSteps) return null;
  calc.workflowSteps =
    normalizeWorkflowSteps(calc.workflowSteps, calc.status) ||
    calc.workflowSteps;

  const pendingIdx = calc.workflowSteps.findIndex(
    (s) => s.statusType === "pending" || s.statusType === "active",
  );
  if (pendingIdx === -1) return calc;

  const activeStep = calc.workflowSteps[pendingIdx];
  if (
    stepRequiresSignedDocument(activeStep) &&
    !stepHasSignedDocument(activeStep)
  ) {
    throw new MissingSignedDocumentError(pendingIdx);
  }

  const now = new Date();
  const formatDate = (d: Date) =>
    `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}, ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;

  calc.workflowSteps[pendingIdx] = {
    ...activeStep,
    statusType: "completed",
    status: "ອະນຸມັດແລ້ວ",
    comment: comment || "",
    completedAt: formatDate(now),
    approvedByUserId: approver?.id,
    approvedByEmail: approver?.email,
    approvedByName: approver?.name,
  };

  const nextIdx = pendingIdx + 1;

  if (nextIdx < calc.workflowSteps.length) {
    calc.workflowSteps[nextIdx] = {
      ...calc.workflowSteps[nextIdx],
      statusType: "pending",
      status: "ກຳລັງດຳເນີນການ",
    };
    calc.currentStepIndex = nextIdx;

    // Derive the calc-level status from the next step's action/role keywords
    // rather than hardcoded array indices, so custom workflows configured at
    // /approval-workflow set the right state machine bucket.
    const nextStep = calc.workflowSteps[nextIdx];
    const isLastStep = nextIdx === calc.workflowSteps.length - 1;
    const derived = deriveCalcStatusFromNextStep({
      action: nextStep?.action || "",
      role: nextStep?.role || "",
      isLastStep,
    });
    calc.status = derived.status;
    calc.statusLabel = derived.statusLabel;
  } else {
    calc.currentStepIndex = calc.workflowSteps.length - 1;
    calc.status = "approved";
    calc.statusLabel = "ອະນຸມັດແລ້ວ";
  }

  await updateCalculation(calc);
  return calc;
}

export async function completeWorkflowForcefully(
  calcId: string,
  comment: string,
): Promise<SavedCalculation | null> {
  const calc = await getCalculationById(calcId);
  if (!calc || !calc.workflowSteps) return null;
  calc.workflowSteps =
    normalizeWorkflowSteps(calc.workflowSteps, calc.status) ||
    calc.workflowSteps;

  const now = new Date();
  const formatDate = (d: Date) =>
    `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}, ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;

  calc.workflowSteps = calc.workflowSteps.map((step) => ({
    ...step,
    statusType: "completed",
    status: "ອະນຸມັດແລ້ວ",
    comment: step.statusType !== "completed" ? comment : step.comment,
    completedAt: step.completedAt || formatDate(now),
  }));

  calc.currentStepIndex = calc.workflowSteps.length - 1;
  calc.status = "approved";
  calc.statusLabel = "ອະນຸມັດແລ້ວ";

  await updateCalculation(calc);
  return calc;
}

export async function rejectWorkflowStep(
  calcId: string,
  comment?: string,
): Promise<SavedCalculation | null> {
  const calc = await getCalculationById(calcId);
  if (!calc || !calc.workflowSteps) return null;
  if (!comment || !comment.trim()) return null;
  calc.workflowSteps =
    normalizeWorkflowSteps(calc.workflowSteps, calc.status) ||
    calc.workflowSteps;

  const pendingIdx = calc.workflowSteps.findIndex(
    (s) => s.statusType === "pending" || s.statusType === "active",
  );
  if (pendingIdx === -1) return calc;

  const now = new Date();
  const formatDate = (d: Date) =>
    `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}, ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;

  calc.workflowSteps[pendingIdx] = {
    ...calc.workflowSteps[pendingIdx],
    statusType: "completed",
    status: "ປະຕິເສດ",
    comment: comment || "",
    completedAt: formatDate(now),
  };

  for (let i = pendingIdx + 1; i < calc.workflowSteps.length; i++) {
    calc.workflowSteps[i] = {
      ...calc.workflowSteps[i],
      statusType: "waiting",
      status: "ຍົກເລີກ",
    };
  }

  calc.currentStepIndex = pendingIdx;
  calc.status = "rejected";
  calc.statusLabel = "ຖືກປະຕິເສດ";

  await updateCalculation(calc);
  return calc;
}

export async function cancelCalculation(
  id: string,
  reason?: string,
): Promise<SavedCalculation | null> {
  const calc = await getCalculationById(id);
  if (!calc) return null;
  if (calc.status !== "pending" && calc.status !== "draft") return null;

  const now = new Date();
  const formatDate = (d: Date) =>
    `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}, ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;

  if (calc.workflowSteps) {
    calc.workflowSteps = calc.workflowSteps.map((step) => {
      if (
        step.statusType === "pending" ||
        step.statusType === "active" ||
        step.statusType === "waiting"
      ) {
        return {
          ...step,
          statusType: "waiting" as const,
          status: "ຍົກເລີກ",
          comment: reason || "",
          completedAt:
            step.statusType === "pending" || step.statusType === "active"
              ? formatDate(now)
              : undefined,
        };
      }
      return step;
    });
  }

  calc.status = "cancelled";
  calc.statusLabel = "ຍົກເລີກ";

  await updateCalculation(calc);
  return calc;
}

export async function deleteCalculation(id: string): Promise<boolean> {
  try {
    await apiRequest("DELETE", `/api/calculations/${encodeURIComponent(id)}`);
    return true;
  } catch {
    return false;
  }
}

export interface AttachSignedDocumentOptions {
  uploadedByUserId?: string;
  uploadedByName?: string;
}

export async function attachSignedDocumentToStep(
  calcId: string,
  stepIndex: number,
  file: File,
  options: AttachSignedDocumentOptions = {},
): Promise<SavedCalculation> {
  const formData = new FormData();
  formData.append("file", file);
  if (options.uploadedByUserId) {
    formData.append("uploadedByUserId", options.uploadedByUserId);
  }
  if (options.uploadedByName) {
    formData.append("uploadedByName", options.uploadedByName);
  }
  const res = await fetch(
    `/api/calculations/${encodeURIComponent(calcId)}/steps/${stepIndex}/signed-document`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    },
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
  return normalizeCalculation((await res.json()) as SavedCalculation);
}

export async function removeSignedDocumentFromStep(
  calcId: string,
  stepIndex: number,
): Promise<SavedCalculation> {
  const res = await fetch(
    `/api/calculations/${encodeURIComponent(calcId)}/steps/${stepIndex}/signed-document`,
    {
      method: "DELETE",
      credentials: "include",
    },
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
  return normalizeCalculation((await res.json()) as SavedCalculation);
}

export async function attachCommitmentNoticeToStep(
  calcId: string,
  stepIndex: number,
  file: File,
  options: AttachSignedDocumentOptions = {},
): Promise<SavedCalculation> {
  const formData = new FormData();
  formData.append("file", file);
  if (options.uploadedByUserId) {
    formData.append("uploadedByUserId", options.uploadedByUserId);
  }
  if (options.uploadedByName) {
    formData.append("uploadedByName", options.uploadedByName);
  }
  const res = await fetch(
    `/api/calculations/${encodeURIComponent(calcId)}/steps/${stepIndex}/commitment-notice`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    },
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as
      | { message?: string; error?: string }
      | null;
    throw new Error(
      data?.message ||
        data?.error ||
        `ອັບໂຫຼດໃບແຈ້ງມອບບໍ່ສຳເລັດ (HTTP ${res.status})`,
    );
  }
  return normalizeCalculation((await res.json()) as SavedCalculation);
}

export async function removeCommitmentNoticeFromStep(
  calcId: string,
  stepIndex: number,
): Promise<SavedCalculation> {
  const res = await fetch(
    `/api/calculations/${encodeURIComponent(calcId)}/steps/${stepIndex}/commitment-notice`,
    {
      method: "DELETE",
      credentials: "include",
    },
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as
      | { message?: string; error?: string }
      | null;
    throw new Error(
      data?.message ||
        data?.error ||
        `ລຶບໃບແຈ້ງມອບບໍ່ສຳເລັດ (HTTP ${res.status})`,
    );
  }
  return normalizeCalculation((await res.json()) as SavedCalculation);
}

export interface TaxRISResponse {
  trackingNumber: string;
  calculationId: string;
  status: "pending" | "paid";
  paymentRef: string | null;
  paidAt: string | null;
}

export async function submitToTaxRIS(
  calc: SavedCalculation,
): Promise<TaxRISResponse | null> {
  const payload = {
    calculationId: calc.id,
    company: calc.company,
    companyTin: calc.companyTin,
    mineral: calc.mineral,
    amount: calc.grandTotalNumeric,
  };
  try {
    const res = await fetch("/api/taxris/submit-invoice", { credentials: "include",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) return await res.json();
    return null;
  } catch {
    return null;
  }
}

export async function checkTaxRISStatus(
  trackingNumber: string,
): Promise<TaxRISResponse | null> {
  try {
    const res = await fetch(
      `/api/taxris/status/${encodeURIComponent(trackingNumber)}`,
      { credentials: "include" },
    );
    if (res.ok) return await res.json();
    return null;
  } catch {
    return null;
  }
}

export async function simulateTaxRISPayment(
  trackingNumber: string,
): Promise<TaxRISResponse | null> {
  try {
    const res = await fetch(
      `/api/taxris/simulate-payment/${encodeURIComponent(trackingNumber)}`,
      {
        method: "POST",
        credentials: "include",
      },
    );
    if (res.ok) return await res.json();
    return null;
  } catch {
    return null;
  }
}

export interface TaxRisSandboxOverrides {
  hsCode?: string;
  licenseNumber?: string;
  exchangeRate?: string | number;
}

export interface TaxRisSandboxMineralItem {
  mineral_type: string;
  quantity_tons: number;
  mineral_quality_percent: number;
  resource_rate_percent: number;
  actual_price_usd_per_ton: number;
  calculated_resource_value: number;
  calculated_tax: number;
  total_payable_usd: number;
}

export interface TaxRisSandboxPayload {
  mts_reference_id: string;
  tin: string;
  company_name: string;
  document_number: string;
  hs_code: string;
  calculation_date: string;
  license_number: string;
  mineral_items: TaxRisSandboxMineralItem[];
  total_payable_usd: number;
  exchange_rate: number;
  total_payable_lak: number;
}

export interface TaxRisSandboxPayloadPreview {
  environment: string;
  ready: boolean;
  missingFields: string[];
  warnings: string[];
  payload: TaxRisSandboxPayload;
}

export interface TaxRisSandboxRecord {
  id: number;
  environment: string;
  calculation_id: string;
  mts_reference_id: string;
  document_number: string | null;
  tin: string | null;
  company_name: string | null;
  request_payload: TaxRisSandboxPayload | null;
  response_payload: unknown;
  last_callback_payload: unknown;
  ris_debt_id: string | null;
  bill_id: string | null;
  status: string;
  last_error: string | null;
  submitted_at: string | null;
  paid_at: string | null;
  receipt_number: string | null;
  bank_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaxRisSandboxSubmitResponse extends TaxRisSandboxPayloadPreview {
  recordId: number;
  status?: string;
  responseStatus?: number;
  responseBody?: unknown;
  error?: string;
}

export interface TaxRisSandboxPollResponse {
  recordId: number;
  status: string;
  responseStatus: number;
  responseBody: unknown;
}

function buildTaxRisSandboxQuery(overrides: TaxRisSandboxOverrides): string {
  const params = new URLSearchParams();
  if (overrides.hsCode?.toString().trim()) {
    params.set("hsCode", overrides.hsCode.toString().trim());
  }
  if (overrides.licenseNumber?.toString().trim()) {
    params.set("licenseNumber", overrides.licenseNumber.toString().trim());
  }
  if (overrides.exchangeRate?.toString().trim()) {
    params.set("exchangeRate", overrides.exchangeRate.toString().trim());
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

async function parseTaxRisSandboxResponse<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `TaxRIS sandbox HTTP ${response.status}`);
  }
  return data;
}

export async function previewTaxRisSandboxPayload(
  calculationId: string,
  overrides: TaxRisSandboxOverrides = {},
): Promise<TaxRisSandboxPayloadPreview> {
  const res = await fetch(
    `/api/taxris-sandbox/calculations/${encodeURIComponent(calculationId)}/payload-preview${buildTaxRisSandboxQuery(overrides)}`,
    { credentials: "include" },
  );
  return parseTaxRisSandboxResponse<TaxRisSandboxPayloadPreview>(res);
}

export async function listTaxRisSandboxRecords(
  calculationId: string,
): Promise<TaxRisSandboxRecord[]> {
  const res = await fetch(
    `/api/taxris-sandbox/calculations/${encodeURIComponent(calculationId)}/records`,
    { credentials: "include" },
  );
  const data = await parseTaxRisSandboxResponse<{
    data: TaxRisSandboxRecord[];
  }>(res);
  return data.data;
}

export async function sendTaxRisSandboxDebt(
  calculationId: string,
  overrides: TaxRisSandboxOverrides = {},
): Promise<TaxRisSandboxSubmitResponse> {
  const res = await fetch(
    `/api/taxris-sandbox/calculations/${encodeURIComponent(calculationId)}/create-debt`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(overrides),
      credentials: "include",
    },
  );
  return parseTaxRisSandboxResponse<TaxRisSandboxSubmitResponse>(res);
}

export async function pollTaxRisSandboxStatus(
  recordId: number,
): Promise<TaxRisSandboxPollResponse> {
  const res = await fetch(
    `/api/taxris-sandbox/records/${recordId}/poll-status`,
    {
      method: "POST",
      credentials: "include",
    },
  );
  return parseTaxRisSandboxResponse<TaxRisSandboxPollResponse>(res);
}

// ── TaxRIS Gateway (real mediation gateway, HASH_KEY auth) ───────────────────
// Separate from the Bearer sandbox above — talks to the real government gateway
// through mts-api-v3 /api/taxris-gateway/*.

export interface TaxRisGatewayResult {
  ok: boolean;
  httpStatus: number | null;
  result: { CD: string; MSG: string; CNT?: string } | null;
  raw: unknown;
  errorMessage: string | null;
  durationMs: number;
}

export interface TaxRisGatewayBarcodePreview {
  payload: Record<string, unknown>;
  missingFields: string[];
  unknownCodes: string[];
  warnings: string[];
  /** TIN registration status in TAXRIS (null = not checked / no TIN). */
  tin?: string;
  tinRegistered?: boolean | null;
  tinMessage?: string | null;
}

export interface TaxRisGatewayCreateResponse extends TaxRisGatewayResult {
  barcode: string | null;
  preview: TaxRisGatewayBarcodePreview | null;
}

export interface TaxRisQrPaymentSession {
  ok: true;
  token: string;
  status: "pending" | "paid" | "expired";
  paymentUrl: string;
  amount: number;
  currency: string;
  dueDate: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  paymentRef: string | null;
  barcode: string | null;
  calculation: {
    id: string;
    documentNumber: string | null;
    company: string | null;
    companyTin: string | null;
    mineral: string | null;
    taxrisStatus: string | null;
    taxrisPaidAt: string | null;
  };
}

// ping/create return the gateway result on both 200 (ok) and 502 (non-000 CD);
// only 403/404/500 carry an { error } we surface as a thrown error.
async function parseGatewayResult<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if ((res.status === 200 || res.status === 502) && data) return data as T;
  throw new Error(data?.error || `TaxRIS gateway HTTP ${res.status}`);
}

export async function pingTaxRisGateway(
  fixture: "barcd" | "tin" = "barcd",
): Promise<TaxRisGatewayResult> {
  const res = await fetch("/api/taxris-gateway/ping", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fixture }),
    credentials: "include",
  });
  return parseGatewayResult<TaxRisGatewayResult>(res);
}

export async function previewTaxRisGatewayBarcode(
  calculationId: string,
): Promise<TaxRisGatewayBarcodePreview> {
  const res = await fetch(
    `/api/taxris-gateway/calculations/${encodeURIComponent(calculationId)}/barcode-preview`,
    { credentials: "include" },
  );
  const data = (await res.json().catch(() => null)) as
    | (TaxRisGatewayBarcodePreview & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(data?.error || `TaxRIS gateway HTTP ${res.status}`);
  }
  return data;
}

export async function createTaxRisGatewayBarcode(
  calculationId: string,
  payload: Record<string, unknown>,
  skipTinCheck = false,
): Promise<TaxRisGatewayCreateResponse> {
  const res = await fetch(
    `/api/taxris-gateway/calculations/${encodeURIComponent(calculationId)}/create-barcode`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload, skipTinCheck }),
      credentials: "include",
    },
  );
  return parseGatewayResult<TaxRisGatewayCreateResponse>(res);
}

/** Trigger a one-off TaxRIS payment-status refresh for a calculation's barcode
 *  (the hourly cron does this automatically; this is the manual "ກວດສະຖານະ"). */
export async function refreshTaxrisPayment(
  calculationId: string,
): Promise<{ checked: number; paid: number }> {
  const res = await fetch(
    `/api/taxris-gateway/calculations/${encodeURIComponent(calculationId)}/refresh-payment`,
    { method: "POST", credentials: "include" },
  );
  if (!res.ok) throw new Error(`refresh-payment HTTP ${res.status}`);
  return (await res.json()) as { checked: number; paid: number };
}

/**
 * Idempotent post-payment settle: completes the auto steps (OBL certificate +
 * E-Permit movement letter) with the director's e-signature and issues the
 * E-Permit. The server also runs this from the QR-confirm + gateway-poll paths;
 * the client calls it to guarantee the tail settles right after it records paid.
 */
export async function settleCalculationAfterPayment(
  calculationId: string,
): Promise<{ ok: boolean; permitId?: string; approved?: boolean }> {
  const res = await fetch(
    `/api/permits/settle-after-payment/${encodeURIComponent(calculationId)}`,
    { method: "POST", credentials: "include" },
  );
  if (!res.ok) {
    // 409 not_settleable (e.g. legacy workflow) is not fatal — treat as no-op.
    return { ok: false };
  }
  return (await res.json()) as {
    ok: boolean;
    permitId?: string;
    approved?: boolean;
  };
}

export async function createTaxrisQrPaymentSession(
  calculationId: string,
): Promise<TaxRisQrPaymentSession> {
  const res = await fetch(
    `/api/taxris-gateway/calculations/${encodeURIComponent(calculationId)}/payment-session`,
    { method: "POST", credentials: "include" },
  );
  const data = (await res.json().catch(() => null)) as
    | (TaxRisQrPaymentSession & { error?: string })
    | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `payment-session HTTP ${res.status}`);
  }
  return data;
}

/**
 * Friendly Lao explanation for a TaxRIS gateway result code (CD). Returns null
 * when there's nothing useful to add (success / unknown code) so callers can
 * fall back to the raw MSG.
 */
export function taxrisGatewayCdHint(cd: string | null | undefined): string | null {
  switch (String(cd ?? "").trim()) {
    case "201":
      return "ບໍ່ພົບ barcode ນີ້ໃນ TAXRIS";
    case "314":
      return "ມີ field ບັງຄັບຫວ່າງ/ຜິດ (ຮອບນີ້: ລະຫັດແຮ່ MIN_TP ໃນ MineralList)";
    case "503":
      return "TIN ບໍ່ໄດ້ລົງທະບຽນໃນ TAXRIS";
    case "610":
      return "TIN ນີ້ບໍ່ມີສັນຍາສຳປະທານໃນ TAXRIS — ສ້າງ barcode ບໍ່ໄດ້";
    case "904":
      return "HASH_KEY ບໍ່ຖືກຕ້ອງ ຫຼື ບໍ່ມີສິດໃຊ້ບໍລິການ";
    case "999":
      return "ຂໍ້ຜິດພາດທົ່ວໄປຈາກ TAXRIS — ກວດ TIN ແລະ ຄ່າ field ໃນ payload";
    default:
      return null;
  }
}

export interface MasterRef {
  id?: number;
  code: string;
  nameLao?: string;
  nameEn?: string;
}

/** Fetch an MTS master-data reference list (code + names) for gateway dropdowns. */
export async function fetchMasterRef(
  kind: "countries" | "checkpoints" | "stations" | "transport-types",
): Promise<MasterRef[]> {
  try {
    const res = await fetch(`/api/master-data/${kind}`, {
      credentials: "include",
    });
    if (!res.ok) return [];
    const body = await res.json();
    return (Array.isArray(body) ? body : (body?.data ?? [])) as MasterRef[];
  } catch {
    return [];
  }
}

export function generateCalculationId(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `#MTS-${num}`;
}

export function generateDocumentNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return String(num);
}
