import { Router } from "express";
import { pool } from "../db";
import { writeAuditLog } from "./audit-logs";
import {
  extractDocumentSequence,
  formatOfficialDocumentNumber,
  isOfficialDocumentNumber,
  normalizeOfficialDocumentNumber,
} from "../lib/documentNumber";
import { buildVerifyRef, type VerifyRef } from "../lib/verify-token";
import { uploadMiddleware } from "../middlewares/upload.middleware";
import {
  ensureSalesDeclarationForCalculation,
  normalizeMineralLabel,
} from "./calculations";
import {
  deriveCalcStatusForStep,
  isAutoWorkflowStep,
  type ESignatureSnapshot,
  type WorkflowStep,
} from "./calculations-workflow";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";
import { deriveTransportFromCalc } from "./permits-transport";

const router = Router();

const COMPANY_PORTAL_ROLES = new Set([
  "company_user",
  "company_admin",
  "operator_admin",
  "operator",
]);

function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function shouldForceOwnCompany(role: string | undefined | null): boolean {
  return COMPANY_PORTAL_ROLES.has(canonicalRole(role)) || !isGovernmentRole(role);
}

interface SignedDocument {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedByUserId?: string;
  uploadedByName?: string;
  certRefNumber?: string;
  certRefDate?: string;
}

const ALLOWED_SIGNED_DOC_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function formatPermitTimestamp(): string {
  return new Date()
    .toLocaleString("en-GB", { timeZone: "Asia/Vientiane" })
    .replace(/, /g, ", ");
}

interface PermitDocuments {
  uploadedFiles?: string[];
  calcLetterId?: string;
  taxrisRef?: string;
  taxrisTrackingNumber?: string;
  salesNoticeUploads?: string[];
  calculationLetterHref?: string;
  taxrisNoticeHref?: string;
  obligationCertificateHref?: string;
  source?: "auto_from_calculation" | "manual";
}

export interface PermitRequest {
  id: string;
  calculationId: string;
  companyId?: number | null;
  company: string;
  companyEn?: string;
  companyTin?: string;
  mineral: string;
  mineralEn?: string;
  qty: number;
  qtyUnit: string;
  plate: string;
  driver: string;
  driverLicense?: string;
  origin: string;
  destination: string;
  destinationCheckpointId?: string;
  concession?: string;
  quotaRef?: string;
  status:
    | "pending_review"
    | "pending_permit"
    | "rejected"
    | "in_transit"
    | "arrived_checkpoint"
    | "completed"
    | "cancelled"
    | "exported";
  documents: PermitDocuments;
  requestDate: string;
  permitDate?: string;
  approvedBy?: string;
  movementCertNumber?: string;
  quotaDeducted?: boolean;
  createdAt: string;
  signedDocument?: SignedDocument;
  eSignature?: ESignatureSnapshot;
  verify?: { mov: VerifyRef };
}

interface PaymentCertificateRecord {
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
}

let permitSchemaReady: Promise<void> | null = null;

function normalizeCompanyId(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function ensurePermitSchema(): Promise<void> {
  if (!permitSchemaReady) {
    permitSchemaReady = (async () => {
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS company_id integer
      `);
      await pool.query(`
        ALTER TABLE permit_requests
        ADD COLUMN IF NOT EXISTS company_id integer
      `);
      await pool.query(`
        UPDATE calculations calc
           SET company_id = c.id
          FROM companies c
         WHERE calc.company_id IS NULL
           AND (
             (coalesce(calc.company_tin, '') <> '' AND c.tin = calc.company_tin) OR
             lower(c.name_lao) = lower(calc.company) OR
             lower(coalesce(c.concession_name, '')) = lower(calc.company)
           )
      `);
      await pool.query(`
        UPDATE permit_requests p
           SET company_id = c.company_id
          FROM calculations c
         WHERE p.company_id IS NULL
           AND replace(p.calculation_id, '#', '') = replace(c.id, '#', '')
           AND c.company_id IS NOT NULL
      `);
      await pool.query(`
        UPDATE permit_requests p
           SET company_id = c.id
          FROM companies c
         WHERE p.company_id IS NULL
           AND (
             (coalesce(p.company_tin, '') <> '' AND c.tin = p.company_tin) OR
             lower(c.name_lao) = lower(p.company) OR
             lower(coalesce(c.concession_name, '')) = lower(p.company)
           )
      `);
      await pool.query(`
        ALTER TABLE permit_requests
        ADD COLUMN IF NOT EXISTS signed_document jsonb
      `);
    })().catch((error) => {
      permitSchemaReady = null;
      throw error;
    });
  }

  await permitSchemaReady;
}

function normalizeDocuments(
  value: unknown,
  calculationId?: string,
): PermitDocuments {
  const raw =
    typeof value === "string"
      ? (JSON.parse(value) as PermitDocuments)
      : ((value as PermitDocuments | null) || {});
  const calcId = calculationId?.replace(/^#/, "");
  return {
    uploadedFiles: Array.isArray(raw.uploadedFiles) ? raw.uploadedFiles : [],
    calcLetterId: raw.calcLetterId || calculationId || "",
    taxrisRef: raw.taxrisRef,
    taxrisTrackingNumber: raw.taxrisTrackingNumber,
    salesNoticeUploads: Array.isArray(raw.salesNoticeUploads)
      ? raw.salesNoticeUploads
      : Array.isArray(raw.uploadedFiles)
        ? raw.uploadedFiles
        : [],
    calculationLetterHref:
      raw.calculationLetterHref ||
      (calcId ? `/resource-calculation/${calcId}/document?embed=1&tab=letter` : undefined),
    taxrisNoticeHref:
      raw.taxrisNoticeHref ||
      (calcId ? `/resource-calculation/${calcId}/document?embed=1&tab=invoice` : undefined),
    obligationCertificateHref:
      raw.obligationCertificateHref ||
      (calcId ? `/resource-calculation/${calcId}/document?embed=1&tab=obligation` : undefined),
    source: raw.source || "manual",
  };
}

function parseJsonArray<T>(value: unknown): T[] {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as T[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? (value as T[]) : [];
}

function parseJsonObject<T extends Record<string, unknown>>(
  value: unknown,
): T | null {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as T;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : null;
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as T)
    : null;
}

function parseQuantityValue(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const normalized = value.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!normalized) return 0;
  const parsed = Number.parseFloat(normalized[0]);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeDateOnly(value: unknown): string {
  const parsed = value ? new Date(String(value)) : new Date();
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

function mapCalculationToPaymentCertificate(calc: any): PaymentCertificateRecord {
  const items = parseJsonArray<Record<string, unknown>>(calc.items);
  const primaryItem = items[0] || {};
  const uploadedFiles = parseJsonArray<string>(calc.uploaded_files);
  const certNumber = normalizeOfficialDocumentNumber(
    String(calc.document_number || calc.id).replace(/^#/, ""),
    calc.taxris_paid_at || calc.created_at || new Date().toISOString(),
    "royalty_calculation",
  );
  const maxQuotaTons =
    parseQuantityValue(primaryItem.quantity) ||
    parseQuantityValue(calc.quantity);

  return {
    id: String(calc.id),
    certNumber,
    company: String(calc.company || "-"),
    companyEn: String(calc.company_name_en || "").trim() || undefined,
    mineral: normalizeMineralLabel(primaryItem.mineralLabel || calc.mineral || "Mineral"),
    mineralEn: String(primaryItem.mineralLabelEn || "").trim() || undefined,
    maxQuotaTons,
    isCalculated: true,
    hasPaymentCertificate:
      calc.taxris_status === "paid" && uploadedFiles.length > 0,
    paymentDate: normalizeDateOnly(calc.taxris_paid_at || calc.created_at),
    concession: String(primaryItem.contractNumber || calc.document_number || ""),
  };
}

// canSubmitPermit lives in ./permits-gates so the pure gate logic is
// unit-testable without pulling in the DB pool. Re-exported for callers
// that still import from this file.
import { canSubmitPermit } from "./permits-gates";
export { canSubmitPermit };

function parseSignedDocument(value: unknown): SignedDocument | undefined {
  if (!value) return undefined;
  const raw =
    typeof value === "string" ? safeJsonParse<SignedDocument>(value) : (value as SignedDocument | null);
  if (!raw || typeof raw !== "object" || !raw.url) return undefined;
  return raw;
}

function safeJsonParse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function mapRow(row: any): PermitRequest {
  const movementCertNumber = row.movement_cert_number
    ? normalizeOfficialDocumentNumber(
        row.movement_cert_number,
        row.permit_date || row.request_date || row.created_at,
        "movement_permit",
      )
    : undefined;
  return {
    id: row.id,
    calculationId: row.calculation_id,
    companyId: normalizeCompanyId(row.company_id),
    company: row.company,
    companyEn: row.company_en,
    companyTin: row.company_tin,
    mineral: row.mineral,
    mineralEn: row.mineral_en,
    qty: Number(row.qty),
    qtyUnit: row.qty_unit,
    plate: row.plate,
    driver: row.driver,
    driverLicense: row.driver_license,
    origin: row.origin,
    destination: row.destination,
    concession: row.concession,
    quotaRef: row.quota_ref,
    status: row.status,
    documents: normalizeDocuments(row.documents, row.calculation_id),
    requestDate: row.request_date ? new Date(row.request_date).toISOString().split("T")[0] : "",
    permitDate: row.permit_date ? new Date(row.permit_date).toISOString().split("T")[0] : undefined,
    approvedBy: row.approved_by,
    movementCertNumber,
    quotaDeducted: row.quota_deducted,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    signedDocument: parseSignedDocument(row.signed_document),
    eSignature: parseESignature(row.e_signature),
    verify: { mov: buildVerifyRef("mov", row.id, movementCertNumber ?? null) },
  };
}

/** Parse the permit's e_signature jsonb (object or string) into a snapshot. */
function parseESignature(value: any): ESignatureSnapshot | undefined {
  if (!value) return undefined;
  try {
    const obj = typeof value === "string" ? JSON.parse(value) : value;
    return obj?.signatureImage ? (obj as ESignatureSnapshot) : undefined;
  } catch {
    return undefined;
  }
}

// Re-exported for the public verify endpoint (token → full document).
export { mapRow as mapPermitRow };

/**
 * Issue a permit via the OTP-verified e-signature flow. Mirrors
 * POST /permits/:id/approve-and-issue but swaps the wet-signed-document gate
 * for the immutable e-signature snapshot (kept in permit_requests.e_signature).
 * Called by POST /api/approvals/approve (docType: "permit").
 */
export async function issuePermitWithESignature(
  existing: any,
  opts: { eSignature: ESignatureSnapshot; approvedBy?: string | null },
): Promise<
  | { ok: true; permit: any }
  | { ok: false; code: "not_awaiting" | "taxris_unpaid" | "not_found" }
> {
  await ensurePermitSchema();
  if (existing.status === "in_transit") {
    return { ok: true, permit: mapRow(existing) };
  }
  if (!["pending_review", "pending_permit"].includes(existing.status)) {
    return { ok: false, code: "not_awaiting" };
  }
  if (!(await calcTaxrisIsPaid(existing.calculation_id))) {
    return { ok: false, code: "taxris_unpaid" };
  }

  const permitDate = new Date().toISOString().split("T")[0];
  const certNumber = isOfficialDocumentNumber(
    existing.movement_cert_number,
    "movement_permit",
  )
    ? String(existing.movement_cert_number).trim()
    : existing.movement_cert_number
      ? normalizeOfficialDocumentNumber(
          existing.movement_cert_number,
          permitDate,
          "movement_permit",
        )
      : await generateNextMovementPermitNumber(permitDate);

  const { rows } = await pool.query(
    `UPDATE permit_requests
        SET status = 'in_transit',
            permit_date = $1,
            approved_by = COALESCE($2, approved_by),
            movement_cert_number = $3,
            e_signature = $4
      WHERE id = $5 RETURNING *`,
    [
      permitDate,
      opts.approvedBy || null,
      certNumber,
      JSON.stringify(opts.eSignature),
      existing.id,
    ],
  );
  if (rows.length === 0) return { ok: false, code: "not_found" };

  await completeCalculationAfterPermitIssue(rows[0].calculation_id, existing.id);
  return { ok: true, permit: mapRow(rows[0]) };
}

async function generatePermitId(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `MM-${year}-`;
  // Take a NUMERIC max over well-formed ids only. This must NOT use a
  // lexicographic `ORDER BY id DESC` + parseInt(split[2]): PostgreSQL sorts
  // letters above digits, so a stray non-numeric id such as "MM-2026-AIDC-1"
  // (or a previously poisoned "MM-2026-NaN") would rank first, feed parseInt()
  // a non-number, and make this return "MM-2026-NaN" — colliding on the primary
  // key on every single call. Filtering to `^MM-YYYY-[0-9]+$` and taking a
  // numeric MAX is collision-proof and also correct past the 999 padding
  // boundary (where the lexicographic scan would have broken too).
  const { rows } = await pool.query(
    `SELECT COALESCE(MAX(split_part(id, '-', 3)::int), 0) AS max_seq
       FROM permit_requests
      WHERE id ~ $1`,
    [`^MM-${year}-[0-9]+$`],
  );
  const next = Number(rows[0]?.max_seq ?? 0) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

// Columns shared by every permit_requests INSERT in this file.
const PERMIT_INSERT_SQL = `INSERT INTO permit_requests
  (id, calculation_id, company_id, company, company_en, company_tin, mineral, mineral_en,
   qty, qty_unit, plate, driver, driver_license, origin, destination,
   concession, quota_ref, status, documents, request_date, quota_deducted, created_at,
   sales_declaration_id, concession_project_id)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`;

/**
 * Insert a permit row with a freshly allocated `MM-YYYY-NNN` id, retrying on a
 * primary-key collision (SQLSTATE 23505) by regenerating the id. This covers
 * the race where two concurrent auto-create requests both read the same MAX
 * sequence before either commits — without it, the loser 500s.
 * `buildValues(id)` returns the 24-element parameter array (element 0 = id).
 */
async function insertPermitWithFreshId(
  buildValues: (id: string) => any[],
): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = await generatePermitId();
    try {
      await pool.query(PERMIT_INSERT_SQL, buildValues(id));
      return id;
    } catch (e: any) {
      lastErr = e;
      if (e?.code === "23505") continue; // pk collision → regenerate id, retry
      throw e;
    }
  }
  throw lastErr ?? new Error("Failed to allocate a unique permit id");
}

async function generateNextMovementPermitNumber(
  dateLike?: string | Date | null,
): Promise<string> {
  const issuedAt = dateLike ? new Date(dateLike) : new Date();
  const year = Number.isNaN(issuedAt.getTime())
    ? new Date().getFullYear()
    : issuedAt.getFullYear();
  const { rows } = await pool.query(
    `SELECT movement_cert_number
       FROM permit_requests
      WHERE movement_cert_number IS NOT NULL
        AND movement_cert_number <> ''
        AND EXTRACT(
              YEAR FROM COALESCE(permit_date::timestamp, created_at, NOW())
            ) = $1`,
    [year],
  );

  let maxSequence = 0;
  for (const row of rows) {
    const sequence = extractDocumentSequence(row.movement_cert_number);
    if (sequence && sequence > maxSequence) {
      maxSequence = sequence;
    }
  }

  return formatOfficialDocumentNumber(
    maxSequence + 1,
    issuedAt,
    "movement_permit",
  );
}

function getCalculationIdCandidates(id: string): string[] {
  const withoutHash = id.startsWith("#") ? id.slice(1) : id;
  return Array.from(new Set([id, `#${withoutHash}`]));
}

/**
 * Returns true iff the calculation that backs this permit has TaxRIS marked as
 * paid. Used as a downstream gate for permit approval / issuance because the
 * upstream auto-create gate (previously in POST /permits) was intentionally
 * removed so that an E-Permit can be created BEFORE the user pays — the actual
 * movement permit, however, must never be approved or issued without payment.
 *
 * Returns `false` when the calculation row is missing so the gate fails closed.
 */
async function calcTaxrisIsPaid(
  calculationId: string | null | undefined,
): Promise<boolean> {
  if (!calculationId) return false;
  const { rows } = await pool.query(
    `SELECT taxris_status FROM calculations WHERE id = ANY($1::text[]) LIMIT 1`,
    [getCalculationIdCandidates(calculationId)],
  );
  return rows[0]?.taxris_status === "paid";
}

function parseWorkflowSteps(value: any): any[] {
  if (typeof value === "string") return JSON.parse(value);
  return Array.isArray(value) ? value : [];
}

function formatWorkflowTimestamp(): string {
  return new Date()
    .toLocaleString("en-GB", { timeZone: "Asia/Vientiane" })
    .replace(/, /g, ", ");
}

type PermitStatus = PermitRequest["status"];

function getPendingPermitComment(permitId: string): string {
  return `ຍື່ນຂໍການເຄື່ອນຍ້າຍແຮ່ທາດແລ້ວ (ເລກທີ: ${permitId}), ລໍຖ້າອະນຸມັດ`;
}

function getPermitClosureMeta(status: "rejected" | "cancelled", permitId: string) {
  if (status === "rejected") {
    return {
      calcStatus: "rejected",
      calcStatusLabel: "ຖືກປະຕິເສດ",
      stepStatusType: "completed",
      stepStatus: "ປະຕິເສດ",
      comment: `E-Permit ປະຕິເສດຄຳຮ້ອງ (ເລກທີ: ${permitId})`,
    } as const;
  }

  return {
    calcStatus: "cancelled",
    calcStatusLabel: "ຍົກເລີກແລ້ວ",
    stepStatusType: "waiting",
    stepStatus: "ຍົກເລີກ",
    comment: `E-Permit ຍົກເລີກຄຳຮ້ອງ (ເລກທີ: ${permitId})`,
  } as const;
}

async function syncCalculationToPendingPermit(
  calculationId: string | undefined,
  permitId: string,
): Promise<void> {
  if (!calculationId) return;

  const { rows } = await pool.query(
    `SELECT id, status, workflow_steps FROM calculations WHERE id = ANY($1::text[]) LIMIT 1`,
    [getCalculationIdCandidates(calculationId)],
  );
  if (rows.length === 0) return;

  const calc = rows[0];
  if (["approved", "rejected", "cancelled"].includes(calc.status)) return;

  const steps = parseWorkflowSteps(calc.workflow_steps);
  if (steps.length === 0) {
    await pool.query(
      `UPDATE calculations
       SET status = 'pending_permit',
           status_label = $1
       WHERE id = $2`,
      ["ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ", calc.id],
    );
    return;
  }

  const finalIdx = steps.length - 1;
  const { completedAt: _completedAt, ...finalStep } = steps[finalIdx] || {};
  steps[finalIdx] = {
    ...finalStep,
    statusType: "pending",
    status: "ກຳລັງດຳເນີນການ",
    comment: getPendingPermitComment(permitId),
  };

  await pool.query(
    `UPDATE calculations
     SET workflow_steps = $1,
         status = 'pending_permit',
         status_label = $2,
         current_step_index = $3
     WHERE id = $4`,
    [
      JSON.stringify(steps),
      "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ",
      finalIdx,
      calc.id,
    ],
  );
}

async function syncCalculationAfterPermitClosure(
  calculationId: string | undefined,
  permitId: string,
  status: "rejected" | "cancelled",
): Promise<void> {
  if (!calculationId) return;

  const { rows } = await pool.query(
    `SELECT id, status, workflow_steps FROM calculations WHERE id = ANY($1::text[]) LIMIT 1`,
    [getCalculationIdCandidates(calculationId)],
  );
  if (rows.length === 0) return;

  const calc = rows[0];
  // P2#14: rejecting/cancelling a permit MUST revert its backing calc, even
  // when the calc was already moved to 'approved' at e-permit issue — otherwise
  // the calc keeps showing the e-permit as approved for a rejected permit. Only
  // skip calcs already in a terminal-closed state (idempotency).
  if (["rejected", "cancelled"].includes(calc.status)) return;

  const steps = parseWorkflowSteps(calc.workflow_steps);
  const meta = getPermitClosureMeta(status, permitId);

  if (steps.length === 0) {
    await pool.query(
      `UPDATE calculations
       SET status = $1,
           status_label = $2
       WHERE id = $3`,
      [meta.calcStatus, meta.calcStatusLabel, calc.id],
    );
    return;
  }

  const finalIdx = steps.length - 1;
  const finalStep = steps[finalIdx] || {};
  steps[finalIdx] = {
    ...finalStep,
    statusType: meta.stepStatusType,
    status: meta.stepStatus,
    comment: meta.comment,
    completedAt:
      meta.stepStatusType === "completed"
        ? finalStep.completedAt || formatWorkflowTimestamp()
        : undefined,
  };

  await pool.query(
    `UPDATE calculations
     SET workflow_steps = $1,
         status = $2,
         status_label = $3,
         current_step_index = $4
     WHERE id = $5`,
    [
      JSON.stringify(steps),
      meta.calcStatus,
      meta.calcStatusLabel,
      finalIdx,
      calc.id,
    ],
  );
}

function canTransitionPermitStatus(
  currentStatus: PermitStatus,
  nextStatus: PermitStatus,
): boolean {
  const allowedTransitions: Record<PermitStatus, PermitStatus[]> = {
    pending_review: ["pending_permit", "rejected", "cancelled"],
    pending_permit: ["rejected", "cancelled"],
    rejected: [],
    in_transit: ["arrived_checkpoint", "completed", "exported"],
    arrived_checkpoint: ["completed", "exported"],
    completed: [],
    cancelled: [],
    exported: [],
  };

  return allowedTransitions[currentStatus]?.includes(nextStatus) ?? false;
}

async function completeCalculationAfterPermitIssue(
  calculationId: string | undefined,
  permitId: string,
): Promise<void> {
  if (!calculationId) return;

  const { rows } = await pool.query(
    `SELECT * FROM calculations WHERE id = ANY($1::text[]) LIMIT 1`,
    [getCalculationIdCandidates(calculationId)],
  );
  if (rows.length === 0) return;

  const calc = rows[0];
  if (calc.status !== "pending_permit") return;

  const steps = parseWorkflowSteps(calc.workflow_steps);
  const comment = `ອອກໃບອະນຸຍາດເຄື່ອນຍ້າຍສຳເລັດ (ເລກທີ: ${permitId})`;

  let updatedCalc: any = calc;
  if (steps.length === 0) {
    const { rows: updRows } = await pool.query(
      `UPDATE calculations
       SET status = 'approved', status_label = $1
       WHERE id = $2
       RETURNING *`,
      ["ອະນຸມັດແລ້ວ", calc.id],
    );
    updatedCalc = updRows[0] || calc;
  } else {
    const finalIdx = steps.length - 1;
    steps[finalIdx] = {
      ...steps[finalIdx],
      statusType: "completed",
      status: "ອະນຸມັດແລ້ວ",
      comment,
      completedAt: steps[finalIdx].completedAt || formatWorkflowTimestamp(),
    };

    const { rows: updRows } = await pool.query(
      `UPDATE calculations
       SET workflow_steps = $1,
           status = 'approved',
           status_label = $2,
           current_step_index = $3
       WHERE id = $4
       RETURNING *`,
      [JSON.stringify(steps), "ອະນຸມັດແລ້ວ", finalIdx, calc.id],
    );
    updatedCalc = updRows[0] || calc;
  }

  // The e-permit issuance path is the OTHER way a calc reaches "approved"
  // (besides PATCH /calculations/:id's final-step advance). Trigger the
  // same sales-declaration side effect here so ແຈ້ງຈຳໜ່າຍ updates live.
  // Idempotent — INSERT uses ON CONFLICT (shipment_id) DO NOTHING.
  try {
    await ensureSalesDeclarationForCalculation(updatedCalc);
  } catch (err) {
    console.error(
      "Failed to auto-record sales declaration on permit issue:",
      err,
    );
  }
}

async function syncIssuedPermitCalculations(permits: any[]): Promise<void> {
  const issuedStatuses = new Set([
    "in_transit",
    "arrived_checkpoint",
    "completed",
    "exported",
  ]);
  await Promise.all(
    permits
      .filter((permit) => issuedStatuses.has(permit.status))
      .map((permit) =>
        completeCalculationAfterPermitIssue(permit.calculation_id, permit.id),
      ),
  );
}

async function createPendingPermitBackfill(calc: any): Promise<string | null> {
  await ensurePermitSchema();
  if (!calc?.id || calc.status !== "pending_permit" || calc.taxris_status !== "paid") {
    return null;
  }

  const activeStatuses = [
    "pending_review",
    "pending_permit",
    "in_transit",
    "arrived_checkpoint",
    "completed",
    "exported",
  ];
  const { rows: existingPermitRows } = await pool.query(
    `SELECT id
     FROM permit_requests
     WHERE calculation_id = ANY($1::text[])
       AND status = ANY($2::text[])
     LIMIT 1`,
    [getCalculationIdCandidates(calc.id), activeStatuses],
  );
  if (existingPermitRows.length > 0) {
    return existingPermitRows[0].id as string;
  }

  const uploadedFiles = parseJsonArray<string>(calc.uploaded_files);
  if (uploadedFiles.length === 0) {
    return null;
  }

  const items = parseJsonArray<Record<string, unknown>>(calc.items);
  const primaryItem = items[0] || {};
  const quantity =
    parseQuantityValue(primaryItem.quantity) ||
    parseQuantityValue(calc.quantity);
  const calcRef = String(calc.id).replace(/^#/, "");
  const documents = normalizeDocuments(
    {
      uploadedFiles,
      calcLetterId: calc.id,
      taxrisRef: calc.taxris_payment_ref,
      taxrisTrackingNumber: calc.taxris_tracking_number,
      salesNoticeUploads: uploadedFiles,
      calculationLetterHref: `/resource-calculation/${calcRef}/document?embed=1&tab=letter`,
      taxrisNoticeHref: `/resource-calculation/${calcRef}/document?embed=1&tab=invoice`,
      obligationCertificateHref: `/resource-calculation/${calcRef}/document?embed=1&tab=obligation`,
      source: "auto_from_calculation",
    },
    calc.id,
  );

  const now = new Date().toISOString();
  // Route carried from the calculation (captured by OCR of the sales notice).
  // Plate/driver are not present on a sales notice → stay empty for now.
  const { origin, destination } = deriveTransportFromCalc(calc);
  const id = await insertPermitWithFreshId((permitId) => [
    permitId,
    calc.id,
    normalizeCompanyId(calc.company_id),
    calc.company,
    calc.company_name_en || null,
    calc.company_tin || null,
    normalizeMineralLabel(primaryItem.mineralLabel || calc.mineral || "Mineral"),
    null,
    quantity,
    String(primaryItem.quantityUnit || "ton"),
    "",
    "",
    null,
    origin,
    destination,
    null,
    String(primaryItem.contractNumber || calc.document_number || ""),
    "pending_review",
    JSON.stringify(documents),
    now.split("T")[0],
    false,
    now,
    // Permit-level lineage back to the sales declaration / concession project
    // (columns exist via mig 0021 but were previously left unset — downstream
    // tax/manifest could only recover them via a calc-join fallback).
    calc.sales_declaration_id ?? null,
    calc.concession_project_id ?? null,
  ]);

  await syncCalculationToPendingPermit(calc.id, id);
  return id;
}

/**
 * Create an E-Permit (pending_review) directly from a paid calculation, WITHOUT
 * the pending_permit / uploaded-file gates of createPendingPermitBackfill. Used
 * by the post-payment auto-settle cascade. Returns an existing active permit id
 * when one already exists (idempotent).
 */
async function createAutoPermitFromCalc(calc: any): Promise<string> {
  await ensurePermitSchema();
  const activeStatuses = [
    "pending_review",
    "pending_permit",
    "in_transit",
    "arrived_checkpoint",
  ];
  const { rows: existing } = await pool.query(
    `SELECT id FROM permit_requests
      WHERE calculation_id = ANY($1::text[]) AND status = ANY($2::text[]) LIMIT 1`,
    [getCalculationIdCandidates(calc.id), activeStatuses],
  );
  if (existing.length > 0) return existing[0].id as string;

  const items = parseJsonArray<Record<string, unknown>>(calc.items);
  const primaryItem = items[0] || {};
  const quantity =
    parseQuantityValue(primaryItem.quantity) || parseQuantityValue(calc.quantity);
  const calcRef = String(calc.id).replace(/^#/, "");
  const uploadedFiles = parseJsonArray<string>(calc.uploaded_files);
  const documents = normalizeDocuments(
    {
      uploadedFiles,
      calcLetterId: calc.id,
      taxrisRef: calc.taxris_payment_ref,
      taxrisTrackingNumber: calc.taxris_tracking_number,
      salesNoticeUploads: uploadedFiles,
      calculationLetterHref: `/resource-calculation/${calcRef}/document?embed=1&tab=letter`,
      taxrisNoticeHref: `/resource-calculation/${calcRef}/document?embed=1&tab=invoice`,
      obligationCertificateHref: `/resource-calculation/${calcRef}/document?embed=1&tab=obligation`,
      source: "auto_from_calculation",
    },
    calc.id,
  );

  const now = new Date().toISOString();
  const { origin, destination } = deriveTransportFromCalc(calc);
  const id = await insertPermitWithFreshId((permitId) => [
    permitId,
    calc.id,
    normalizeCompanyId(calc.company_id),
    calc.company,
    calc.company_name_en || null,
    calc.company_tin || null,
    normalizeMineralLabel(primaryItem.mineralLabel || calc.mineral || "Mineral"),
    null,
    quantity,
    String(primaryItem.quantityUnit || "ton"),
    "",
    "",
    null,
    origin,
    destination,
    null,
    String(primaryItem.contractNumber || calc.document_number || ""),
    "pending_review",
    JSON.stringify(documents),
    now.split("T")[0],
    false,
    now,
    calc.sales_declaration_id ?? null,
    calc.concession_project_id ?? null,
  ]);
  return id;
}

/**
 * The e-signature captured on the calc-letter director approve step
 * (ຫົວໜ້າກົມ). Reused to auto-sign the OBL certificate + E-Permit movement
 * letter after payment. Falls back to the last-signed step's signature.
 */
function findDirectorESignature(
  steps: WorkflowStep[],
): ESignatureSnapshot | undefined {
  for (const s of steps) {
    const sig = s?.eSignature;
    if (sig?.signatureImage && (s.role || "").includes("ຫົວໜ້າກົມ")) return sig;
  }
  for (let i = steps.length - 1; i >= 0; i--) {
    const sig = steps[i]?.eSignature;
    if (sig?.signatureImage) return sig;
  }
  return undefined;
}

/** Create (if needed) + immediately ISSUE the E-Permit for a paid calc. */
export async function ensureIssuedPermitForCalc(
  calc: any,
  eSignature: ESignatureSnapshot | undefined,
): Promise<string | undefined> {
  const permitId = await createAutoPermitFromCalc(calc);
  const { rows } = await pool.query(
    `SELECT * FROM permit_requests WHERE id = $1`,
    [permitId],
  );
  const permitRow = rows[0];
  if (!permitRow) return undefined;
  if (permitRow.status === "in_transit") return permitId;
  if (!eSignature) return permitId; // leave pending_review if unsigned (shouldn't happen post-payment)
  await issuePermitWithESignature(permitRow, {
    eSignature,
    approvedBy: eSignature.approverName,
  });
  return permitId;
}

/**
 * Post-payment settlement cascade. Once TaxRIS is paid, `api` and `auto`
 * steps complete themselves. If the next OBL/E-Permit step is configured as
 * manual (`approve`), the cascade stops there and marks that existing workflow
 * step pending so Approval Management / My Workspace can approve it.
 * Idempotent — safe to call more than once (skips already-completed steps and
 * never re-issues an active permit).
 */
export async function settleCalculationAfterPayment(
  calculationId: string,
): Promise<{ ok: boolean; permitId?: string; approved?: boolean }> {
  await ensurePermitSchema();
  const { rows } = await pool.query(
    `SELECT * FROM calculations WHERE id = ANY($1::text[]) LIMIT 1`,
    [getCalculationIdCandidates(calculationId)],
  );
  if (rows.length === 0) return { ok: false };
  const calc = rows[0];
  if (calc.taxris_status !== "paid") return { ok: false };

  // Flow 03 (Task 5.4): verified resource payment → durable OBL issuance for the
  // v2 movement case, if one exists. Best-effort + idempotent (enqueueOutbox
  // dedupes on event_key); a movement case exists only for v2 quality-origin
  // calcs, so legacy calcs are a no-op. Wrapped so it can NEVER affect the legacy
  // settle cascade below. The OBL issuer itself re-verifies payment + resolves
  // the Revenue signer; the E-Permit stays behind Flow 04 / Task 6.4.
  try {
    const mcRow = (
      await pool.query(`SELECT id FROM movement_cases WHERE calculation_id=$1`, [calc.id])
    ).rows[0];
    if (mcRow?.id) {
      const { enqueueOutbox } = await import("../services/workflow-outbox.service");
      await enqueueOutbox({
        eventKey: `mc:${mcRow.id}:obl`,
        eventType: "movement_obl",
        aggregateType: "movement_case",
        aggregateId: String(mcRow.id),
        payload: { movementCaseId: mcRow.id, calculationId: calc.id },
      });
    }
  } catch (err) {
    console.warn("[permits] movement OBL enqueue skipped (non-fatal):", err);
  }

  const steps = parseWorkflowSteps(calc.workflow_steps) as WorkflowStep[];
  // Legacy workflow with no `auto` steps → nothing to auto-settle here.
  if (steps.length === 0 || !steps.some((s) => s.stepType === "auto")) {
    return { ok: true };
  }

  const directorSig = findDirectorESignature(steps);
  const hasAutoMovementStep = steps.some(
    (s) => isAutoWorkflowStep(s) && (s.action || "").includes("ເຄື່ອນຍ້າຍ"),
  );
  if (calc.status === "approved") {
    const permitId = hasAutoMovementStep
      ? await ensureIssuedPermitForCalc(calc, directorSig)
      : undefined;
    return { ok: true, permitId, approved: true };
  }

  const nowIso = formatWorkflowTimestamp();
  let permitId: string | undefined;
  let changed = false;
  let pendingManualStepIndex: number | null = null;
  let pendingManualStatus: string | null = null;
  let pendingManualStatusLabel: string | null = null;

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.statusType === "completed") continue;
    if (s.stepType === "api") {
      // The QR / TaxRIS payment step — paid, so mark it completed.
      steps[i] = {
        ...s,
        statusType: "completed",
        status: "ຊຳລະແລ້ວ",
        completedAt: s.completedAt || nowIso,
      };
      changed = true;
      continue;
    }
    if (isAutoWorkflowStep(s)) {
      const isMovement = (s.action || "").includes("ເຄື່ອນຍ້າຍ");
      if (isMovement) {
        permitId = await ensureIssuedPermitForCalc(calc, directorSig);
      }
      steps[i] = {
        ...s,
        statusType: "completed",
        status: "ອອກອັດຕະໂນມັດແລ້ວ",
        completedAt: s.completedAt || nowIso,
        comment:
          s.comment ||
          (isMovement
            ? `ອອກໜັງສືເຄື່ອນຍ້າຍອັດຕະໂນມັດຫຼັງຊຳລະ${permitId ? ` (ເລກທີ: ${permitId})` : ""}`
            : "ອອກໃບຢັ້ງຢືນການມອບພັນທະອັດຕະໂນມັດຫຼັງຊຳລະ"),
        ...(directorSig
          ? {
              eSignature: directorSig,
              approvedByName: directorSig.approverName,
              approvedByUserId: directorSig.approverUserId,
            }
          : {}),
      };
      changed = true;
      continue;
    }

    const derived = deriveCalcStatusForStep(s, i, steps.length - 1);
    steps[i] = {
      ...s,
      statusType: "pending",
      status: "ກຳລັງດຳເນີນການ",
    };
    pendingManualStepIndex = i;
    pendingManualStatus = derived.status;
    pendingManualStatusLabel = derived.statusLabel;
    changed = true;
    break;
  }

  if (!changed) return { ok: true, permitId };

  const allDone = steps.every((s) => s.statusType === "completed");
  const nextStatus = allDone
    ? "approved"
    : pendingManualStatus ?? calc.status;
  const nextLabel = allDone
    ? "ອະນຸມັດແລ້ວ"
    : pendingManualStatusLabel ?? calc.status_label;
  const nextStepIndex = allDone
    ? steps.length - 1
    : pendingManualStepIndex ?? Number(calc.current_step_index ?? steps.length - 1);
  await pool.query(
    `UPDATE calculations
        SET workflow_steps = $1, status = $2, status_label = $3, current_step_index = $4
      WHERE id = $5`,
    [JSON.stringify(steps), nextStatus, nextLabel, nextStepIndex, calc.id],
  );

  if (allDone) {
    try {
      const { rows: fresh } = await pool.query(
        `SELECT * FROM calculations WHERE id = $1`,
        [calc.id],
      );
      await ensureSalesDeclarationForCalculation(fresh[0] || calc);
    } catch (err) {
      console.error(
        "settleCalculationAfterPayment: sales-declaration side effect failed",
        err,
      );
    }
  }
  return { ok: true, permitId, approved: allDone };
}

async function backfillPendingPermitRequests(): Promise<void> {
  await ensurePermitSchema();
  const { rows } = await pool.query(
    `SELECT *
     FROM calculations c
     WHERE c.status = 'pending_permit'
       AND c.taxris_status = 'paid'
       AND NOT EXISTS (
         SELECT 1
         FROM permit_requests p
         WHERE replace(p.calculation_id, '#', '') = replace(c.id, '#', '')
           AND p.status = ANY($1::text[])
       )
     ORDER BY c.created_at DESC
     LIMIT 50`,
    [[
      "pending_review",
      "pending_permit",
      "in_transit",
      "arrived_checkpoint",
      "completed",
      "exported",
    ]],
  );

  for (const calc of rows) {
    await createPendingPermitBackfill(calc);
  }
}

router.get("/e-permit/payment-certificates", async (_req, res) => {
  try {
    await ensurePermitSchema();
    const { rows } = await pool.query(
      `SELECT *
         FROM calculations c
        WHERE c.status = 'pending_permit'
          AND c.taxris_status = 'paid'
          AND NOT EXISTS (
            SELECT 1
              FROM permit_requests p
             WHERE replace(p.calculation_id, '#', '') = replace(c.id, '#', '')
               AND p.status = ANY($1::text[])
          )
        ORDER BY c.created_at DESC
        LIMIT 500`,
      [[
        "pending_review",
        "pending_permit",
        "in_transit",
        "arrived_checkpoint",
        "completed",
        "exported",
      ]],
    );

    const paymentCertificates = rows
      .map(mapCalculationToPaymentCertificate)
      .filter(
        (record) =>
          record.hasPaymentCertificate && Number(record.maxQuotaTons) > 0,
      );

    res.json(paymentCertificates);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /permits
router.get("/permits", requireAuth, async (req, res) => {
  try {
    await ensurePermitSchema();
    await backfillPendingPermitRequests();
    let scopedCompanyId: number | undefined;
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      scopedCompanyId = company.id;
    }
    // Explicit company filter for company-scoped reads (portal). Honoured only
    // when the auth scope is absent (MTS_SCOPE_BY_COMPANY off / gov); auth wins.
    if (scopedCompanyId === undefined) {
      const q = Number(req.query.companyId);
      if (Number.isFinite(q) && q > 0) scopedCompanyId = q;
    }
    const { rows } =
      scopedCompanyId !== undefined
        ? await pool.query(
            `SELECT * FROM permit_requests WHERE company_id = $1 ORDER BY created_at DESC NULLS LAST, id DESC`,
            [scopedCompanyId],
          )
        : await pool.query(
            `SELECT * FROM permit_requests ORDER BY created_at DESC NULLS LAST, id DESC`,
          );
    await syncIssuedPermitCalculations(rows);
    res.json(rows.map(mapRow));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /permits/:id
router.get("/permits/:id", requireAuth, async (req, res) => {
  try {
    await ensurePermitSchema();
    const { rows } = await pool.query(
      `SELECT * FROM permit_requests WHERE id = $1`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Permit not found" });

    const requestedCompanyId = Number(req.query.companyId);
    if (
      Number.isFinite(requestedCompanyId) &&
      requestedCompanyId > 0 &&
      Number(rows[0].company_id) !== requestedCompanyId
    ) {
      return res.status(404).json({ error: "Permit not found" });
    }

    // Company-role users can only view their own company's permits.
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        return res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
      }
      if (Number(rows[0].company_id) !== company.id) {
        return res.status(403).json({
          error: "Forbidden — cannot view another company's permit",
          code: "FORBIDDEN",
        });
      }
    }

    return res.json(mapRow(rows[0]));
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// POST /permits/settle-after-payment/:calcId — idempotent client trigger /
// fallback for the post-payment auto-settle cascade (OBL + E-Permit auto-issue).
// The authoritative trigger is the public QR-payment confirm handler; this
// endpoint lets the admin/mobile client force-settle after it observes `paid`.
router.post(
  "/permits/settle-after-payment/:calcId",
  requireAuth,
  async (req, res) => {
    try {
      const result = await settleCalculationAfterPayment(
        String(req.params.calcId),
      );
      if (!result.ok) return res.status(409).json({ error: "not_settleable" });
      return res.json(result);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

// POST /permits
router.post("/permits", requireAuth, async (req, res) => {
  try {
    await ensurePermitSchema();
    const data = req.body;
    if (!data?.calculationId) {
      return res.status(400).json({ error: "Calculation ID is required" });
    }

    const { rows: calcRows } = await pool.query(
      `SELECT id, status, taxris_status, company_id, company, company_tin, company_name_en,
              transport_prefill, origin_village, origin_district, origin_province,
              destination_country, export_checkpoint
       FROM calculations
       WHERE id = ANY($1::text[])
       LIMIT 1`,
      [getCalculationIdCandidates(data.calculationId)],
    );
    if (calcRows.length === 0) {
      return res.status(404).json({ error: "Calculation not found" });
    }

    const calc = calcRows[0];
    // Allow permit submission when calc is pending_permit OR when it was
    // just approved via the commitment step (auto_from_calculation flow).
    if (!canSubmitPermit({ calcStatus: calc.status, source: data.source })) {
      return res.status(409).json({
        error: "Calculation is not ready for permit submission",
      });
    }

    // P2#15: a company-portal user may only submit a permit for their OWN
    // company's calculation — never spoof another company's. Government roles
    // (officer/admin) act on behalf of any company.
    const actorIsGovernment = isGovernmentRole((req.user as any)?.role);
    let actorCompanyId: number | null = null;
    if (!actorIsGovernment) {
      const own = await resolveCompanyForUser((req.user as any)?.id);
      actorCompanyId = own?.id ?? null;
      if (
        actorCompanyId == null ||
        (calc.company_id != null &&
          Number(calc.company_id) !== Number(actorCompanyId))
      ) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "ບໍ່ສາມາດສ້າງໃບອະນຸຍາດໃຫ້ບໍລິສັດອື່ນໄດ້",
        });
      }
    }

    const { rows: existingPermitRows } = await pool.query(
      `SELECT id
       FROM permit_requests
       WHERE calculation_id = ANY($1::text[])
         AND status = ANY($2::text[])
       LIMIT 1`,
      [
        getCalculationIdCandidates(data.calculationId),
        ["pending_review", "pending_permit", "in_transit", "arrived_checkpoint"],
      ],
    );
    if (existingPermitRows.length > 0) {
      if (data.source === "auto_from_calculation") {
        const { rows } = await pool.query(
          `SELECT * FROM permit_requests WHERE id = $1`,
          [existingPermitRows[0].id],
        );
        if (rows.length > 0) {
          return res.status(200).json(mapRow(rows[0]));
        }
      }
      return res.status(409).json({
        error: "An active permit request already exists for this calculation",
      });
    }

    const isAutoFromCalculation = data.source === "auto_from_calculation";
    const documents = normalizeDocuments(data.documents, data.calculationId);
    documents.source = isAutoFromCalculation ? "auto_from_calculation" : "manual";

    // Route (origin → destination) is carried from the calculation, where it
    // was captured by OCR of the sales notice
    // ("ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ"). Vehicle plate / driver are not
    // present on a sales notice, so they stay empty until captured at a later step.
    const { origin, destination } = deriveTransportFromCalc(calc);
    const plate = "";
    const driver = "";

    const now = new Date().toISOString();
    // Derive company from a trusted source (P2#15: body companyId is spoofable).
    // Company users are PINNED to their resolved own company — this also closes
    // the NULL-owner-calc leak where `calc.company_id ?? data.companyId` would
    // otherwise fall back to the spoofable body. Government roles trust the
    // calc, falling back to the body only when the calc has no company.
    const companyId =
      !actorIsGovernment && actorCompanyId != null
        ? actorCompanyId
        : normalizeCompanyId(calc.company_id ?? data.companyId);
    const company = String(data.company || calc.company || "").trim();
    const companyTin = String(data.companyTin || calc.company_tin || "").trim();
    const companyEn = String(
      data.companyEn || calc.company_name_en || "",
    ).trim();

    const id = await insertPermitWithFreshId((permitId) => [
      permitId, calc.id, companyId, company, companyEn || null,
      companyTin || null, data.mineral, data.mineralEn || null,
      data.qty, data.qtyUnit, plate, driver,
      null, origin, destination,
      data.concession || null, data.quotaRef || null,
      "pending_review", JSON.stringify(documents),
      now.split("T")[0], false, now,
      // Permit-level lineage to the sales declaration / concession project
      // (prefer an explicit body value, else inherit from the calculation).
      data.salesDeclarationId ?? calc.sales_declaration_id ?? null,
      data.concessionProjectId ?? calc.concession_project_id ?? null,
    ]);

    writeAuditLog(
      {
        userId: "system",
        userName: "System",
        action: "submit_permit",
        moduleName: "PermitRequests",
        moduleLabel: "Permit Requests",
        recordId: id,
        fieldName: "status",
        oldValue: "-",
        newValue: "pending_review",
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );

    await syncCalculationToPendingPermit(calc.id, id);

    const { rows } = await pool.query(`SELECT * FROM permit_requests WHERE id = $1`, [id]);
    return res.json(mapRow(rows[0]));
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.patch("/permits/:id", requireAuth, requireApprover(), async (req, res) => {
  try {
    await ensurePermitSchema();
    const { id } = req.params;
    const updates = req.body as Partial<PermitRequest> & {
      documents?: PermitDocuments;
    };
    const fields: string[] = [];
    const values: any[] = [];
    let i = 1;

    const fieldMap: Array<[keyof PermitRequest | "destinationCheckpointId", string]> = [
      ["companyId", "company_id"],
      ["company", "company"],
      ["companyEn", "company_en"],
      ["companyTin", "company_tin"],
      ["mineral", "mineral"],
      ["mineralEn", "mineral_en"],
      ["qty", "qty"],
      ["qtyUnit", "qty_unit"],
      ["concession", "concession"],
      ["quotaRef", "quota_ref"],
      ["approvedBy", "approved_by"],
      ["permitDate", "permit_date"],
      ["movementCertNumber", "movement_cert_number"],
    ];

    for (const [key, column] of fieldMap) {
      if (key in updates) {
        fields.push(`${column} = $${i++}`);
        const rawValue = (updates as any)[key];
        if (key === "companyId") {
          values.push(normalizeCompanyId(rawValue));
        } else {
          values.push(rawValue ?? null);
        }
      }
    }

    if (updates.documents !== undefined) {
      const { rows: existingRows } = await pool.query(
        `SELECT calculation_id, documents FROM permit_requests WHERE id = $1`,
        [id],
      );
      if (existingRows.length === 0) {
        return res.status(404).json({ error: "Permit not found" });
      }
      const mergedDocuments = {
        ...normalizeDocuments(existingRows[0].documents, existingRows[0].calculation_id),
        ...updates.documents,
      };
      fields.push(`documents = $${i++}`);
      values.push(JSON.stringify(mergedDocuments));
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: "No permit fields to update" });
    }

    values.push(id);
    const { rows } = await pool.query(
      `UPDATE permit_requests
       SET ${fields.join(", ")}
       WHERE id = $${i}
       RETURNING *`,
      values,
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Permit not found" });
    }
    return res.json(mapRow(rows[0]));
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// PATCH /permits/:id/status — approve / reject / transition.
// Gated by requireAuth + requireApprover so only government roles can change
// permit state. Every transition writes an audit log entry tied to req.user.
router.patch("/permits/:id/status", requireAuth, requireApprover(), async (req, res) => {
  try {
    await ensurePermitSchema();
    const id = String(req.params.id ?? "");
    const { status, approvedBy } = req.body as {
      status?: PermitStatus;
      approvedBy?: string;
    };
    if (!status) {
      return res.status(400).json({ error: "Status is required" });
    }

    const { rows: existingRows } = await pool.query(
      `SELECT * FROM permit_requests WHERE id = $1`,
      [id],
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ error: "Permit not found" });
    }

    const existing = existingRows[0];
    if (existing.status === status) {
      return res.json(mapRow(existing));
    }

    if (!canTransitionPermitStatus(existing.status, status)) {
      return res.status(409).json({
        error: `Cannot change permit status from ${existing.status} to ${status}`,
      });
    }

    if (status === "pending_permit") {
      // Downstream taxris gate — the upstream gate at POST /permits was
      // intentionally removed (auto-create can fire before payment), so we
      // enforce payment here, at the moment a permit is approved for issuance.
      if (!(await calcTaxrisIsPaid(existing.calculation_id))) {
        return res.status(409).json({
          error: "Cannot approve permit before TaxRIS payment is completed",
        });
      }
    }

    const approver = approvedBy || req.user?.email || "";
    const { rows } = await pool.query(
      `UPDATE permit_requests SET status = $1, approved_by = COALESCE($2, approved_by)
       WHERE id = $3 RETURNING *`,
      [status, approver || null, id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Permit not found" });

    writeAuditLog(
      {
        userId: req.user?.id || "system",
        userName: req.user?.email || "system",
        action: status === "rejected" ? "REJECT" : status === "pending_permit" ? "APPROVE" : "UPDATE",
        moduleName: "PermitRequests",
        moduleLabel: "Permit Requests",
        recordId: id,
        fieldName: "status",
        oldValue: existing.status,
        newValue: status,
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );

    if (status === "pending_permit") {
      await syncCalculationToPendingPermit(rows[0].calculation_id, id);
    } else if (status === "rejected" || status === "cancelled") {
      await syncCalculationAfterPermitClosure(rows[0].calculation_id, id, status);
    }

    return res.json(mapRow(rows[0]));
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// POST /permits/:id/issue — final issuance (pending_permit → in_transit).
// Auth-gated to mirror the PATCH /status approval gate; mobile and admin
// dashboards call this only after the wet-signed certificate is uploaded.
router.post("/permits/:id/issue", requireAuth, requireApprover(), async (req, res) => {
  try {
    await ensurePermitSchema();
    const id = String(req.params.id ?? "");
    const { rows: existingRows } = await pool.query(
      `SELECT * FROM permit_requests WHERE id = $1`,
      [id],
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ error: "Permit not found" });
    }

    const existing = existingRows[0];
    if (existing.status === "in_transit") {
      return res.json(mapRow(existing));
    }
    if (existing.status !== "pending_permit") {
      return res.status(409).json({
        error: "Permit is not awaiting issuance",
      });
    }

    // Signature gate: an OTP-verified e-signature (preferred) OR a legacy
    // wet-signed scan of the Movement Certificate must be present before issue.
    const signedDoc = parseSignedDocument(existing.signed_document);
    const hasESignature = Boolean(parseESignature(existing.e_signature));
    if (!hasESignature && !signedDoc?.url) {
      return res.status(400).json({
        error: "missing_signed_document",
        message:
          "ຕ້ອງອັບໂຫຼດໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍທີ່ເຊັນ ແລະ ປະທັບຕາ ກ່ອນອອກໃບຢັ້ງຢືນ",
      });
    }
    // Business decision (2026-06-26): a non-empty url alone isn't enough — the
    // issued certificate must be identifiable + attributable. Require a cert
    // reference number and an uploader name on the signed document before issue.
    // (Skipped entirely for the e-signature path, which is self-attributing.)
    if (!hasESignature && !String(signedDoc?.certRefNumber ?? "").trim()) {
      return res.status(400).json({
        error: "missing_cert_ref_number",
        message:
          "ຕ້ອງລະບຸເລກທີໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ (cert ref number) ກ່ອນອອກໃບຢັ້ງຢືນ",
      });
    }
    if (!hasESignature && !String(signedDoc?.uploadedByName ?? "").trim()) {
      return res.status(400).json({
        error: "missing_signed_document_uploader",
        message:
          "ຕ້ອງມີຊື່ຜູ້ອັບໂຫຼດ/ຮັບຜິດຊອບໃບຢັ້ງຢືນ ກ່ອນອອກໃບຢັ້ງຢືນ",
      });
    }
    // Defense-in-depth: even though /status above also gates on taxris,
    // re-check here so a permit cannot be issued via direct call if it
    // somehow reached pending_permit without payment.
    if (!(await calcTaxrisIsPaid(existing.calculation_id))) {
      return res.status(409).json({
        error: "Cannot issue permit before TaxRIS payment is completed",
      });
    }

    const permitDate = new Date().toISOString().split("T")[0];
    const certNumber = isOfficialDocumentNumber(
      existing.movement_cert_number,
      "movement_permit",
    )
      ? String(existing.movement_cert_number).trim()
      : existing.movement_cert_number
        ? normalizeOfficialDocumentNumber(
            existing.movement_cert_number,
            permitDate,
            "movement_permit",
          )
        : await generateNextMovementPermitNumber(permitDate);

    const { rows } = await pool.query(
      `UPDATE permit_requests
       SET status = 'in_transit',
           permit_date = $1,
           approved_by = COALESCE($2, approved_by),
           movement_cert_number = $3
       WHERE id = $4 RETURNING *`,
      [permitDate, req.body.approvedBy || null, certNumber, id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Permit not found" });

    // ── Downstream (final-workflow §5–6, per-truck rebuild) ──
    // Issuing the e-permit no longer auto-creates a permit-level tax/manifest.
    // The admin builds the ໃບກຳກັບຂົນສົ່ງ (transport manifest) per truck on the
    // manifest page, and approving each manifest creates ONE tax declaration
    // per truck (ensureTaxDeclarationForManifest). This makes tax granularity
    // per-vehicle (Single Window) instead of one row per permit.
    await completeCalculationAfterPermitIssue(rows[0].calculation_id, id);

    writeAuditLog(
      {
        userId: "system",
        userName: "System",
        action: "issue_permit",
        moduleName: "PermitRequests",
        moduleLabel: "Permit Requests",
        recordId: id,
        fieldName: "status",
        oldValue: "pending_permit",
        newValue: "in_transit",
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );

    return res.json(mapRow(rows[0]));
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// POST /permits/:id/approve-and-issue — single-update approve + issue (GAP6).
// The admin "ອະນຸມັດ ແລະ ອອກໃບ" button used to fire PATCH /status (→pending_permit)
// then POST /issue (→in_transit) as two separate calls; if the second failed
// after the first committed, the permit was stranded at pending_permit with no
// movement cert. This endpoint goes pending_review|pending_permit → in_transit
// in ONE row UPDATE with every gate applied up front, so the PERMIT itself can
// never be left in an intermediate stranded state. The two legacy endpoints
// stay for mobile.
// NOTE (P3#27): this is NOT a multi-table DB transaction. The downstream calc
// completion below runs AFTER the permit UPDATE commits (autocommit), so it is a
// best-effort follow-up — it's idempotent and safely re-runnable, and a failure
// there leaves the permit correctly issued while the calc sync can be retried,
// rather than rolling the issuance back.
router.post(
  "/permits/:id/approve-and-issue",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      await ensurePermitSchema();
      const id = String(req.params.id ?? "");
      const { rows: existingRows } = await pool.query(
        `SELECT * FROM permit_requests WHERE id = $1`,
        [id],
      );
      if (existingRows.length === 0) {
        return res.status(404).json({ error: "Permit not found" });
      }
      const existing = existingRows[0];
      if (existing.status === "in_transit") return res.json(mapRow(existing));
      if (!["pending_review", "pending_permit"].includes(existing.status)) {
        return res
          .status(409)
          .json({ error: "Permit is not awaiting approval/issuance" });
      }

      // All gates up front (union of PATCH /status + POST /issue).
      if (!(await calcTaxrisIsPaid(existing.calculation_id))) {
        return res.status(409).json({
          error: "Cannot issue permit before TaxRIS payment is completed",
        });
      }
      const signedDoc = parseSignedDocument(existing.signed_document);
      const hasESignature = Boolean(parseESignature(existing.e_signature));
      if (!hasESignature && !signedDoc?.url) {
        return res.status(400).json({
          error: "missing_signed_document",
          message:
            "ຕ້ອງອັບໂຫຼດໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍທີ່ເຊັນ ແລະ ປະທັບຕາ ກ່ອນອອກໃບຢັ້ງຢືນ",
        });
      }
      if (!hasESignature && !String(signedDoc?.certRefNumber ?? "").trim()) {
        return res.status(400).json({
          error: "missing_cert_ref_number",
          message:
            "ຕ້ອງລະບຸເລກທີໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ (cert ref number) ກ່ອນອອກໃບຢັ້ງຢືນ",
        });
      }
      if (!hasESignature && !String(signedDoc?.uploadedByName ?? "").trim()) {
        return res.status(400).json({
          error: "missing_signed_document_uploader",
          message:
            "ຕ້ອງມີຊື່ຜູ້ອັບໂຫຼດ/ຮັບຜິດຊອບໃບຢັ້ງຢືນ ກ່ອນອອກໃບຢັ້ງຢືນ",
        });
      }

      const permitDate = new Date().toISOString().split("T")[0];
      const certNumber = isOfficialDocumentNumber(
        existing.movement_cert_number,
        "movement_permit",
      )
        ? String(existing.movement_cert_number).trim()
        : existing.movement_cert_number
          ? normalizeOfficialDocumentNumber(
              existing.movement_cert_number,
              permitDate,
              "movement_permit",
            )
          : await generateNextMovementPermitNumber(permitDate);

      const prevStatus = existing.status;
      const { rows } = await pool.query(
        `UPDATE permit_requests
           SET status = 'in_transit', permit_date = $1,
               approved_by = COALESCE($2, approved_by), movement_cert_number = $3
         WHERE id = $4 RETURNING *`,
        [
          permitDate,
          req.body.approvedBy || (req.user as any)?.email || null,
          certNumber,
          id,
        ],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Permit not found" });
      }

      // Calc → approved (idempotent). We never persist the intermediate
      // pending_permit state, so syncCalculationToPendingPermit is skipped.
      await completeCalculationAfterPermitIssue(rows[0].calculation_id, id);

      writeAuditLog(
        {
          userId: (req.user as any)?.id || "system",
          userName: (req.user as any)?.email || "system",
          action: "approve_and_issue_permit",
          moduleName: "PermitRequests",
          moduleLabel: "Permit Requests",
          recordId: id,
          fieldName: "status",
          oldValue: prevStatus,
          newValue: "in_transit",
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );

      return res.json(mapRow(rows[0]));
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

router.get("/export-control", async (_req, res) => {
  try {
    const PERMIT_DATA = [
      { id: 1, company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", mineral: "ທອງຄຳ", quantity: "4,500 kg", price: "$285,000,000", country: "ຈີນ", checkpoint: "ດ່ານບໍ່ແຕນ", date: "2025-12-15", status: "ອະນຸມັດ" },
      { id: 2, company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", mineral: "ທອງແດງ", quantity: "12,500 ໂຕນ", price: "$105,375,000", country: "ຫວຽດນາມ", checkpoint: "ດ່ານລາວບາວ", date: "2025-12-14", status: "ອະນຸມັດ" },
      { id: 3, company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", mineral: "ທອງຄຳ/ທອງແດງ", quantity: "8,200 ໂຕນ", price: "$78,500,000", country: "ຈີນ", checkpoint: "ດ່ານບໍ່ແຕນ", date: "2025-12-13", status: "ລໍຖ້າ" },
      { id: 4, company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ", mineral: "ແຮ່ດີບຸກ", quantity: "3,800 ໂຕນ", price: "$109,440,000", country: "ໄທ", checkpoint: "ດ່ານສະຫວັນນະເຂດ", date: "2025-12-12", status: "ປະຕິເສດ" },
      { id: 5, company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", mineral: "ແຮ່ເຫຼັກ", quantity: "45,000 ໂຕນ", price: "$5,085,000", country: "ຈີນ", checkpoint: "ທ່າເຮືອທ່າແຂກ", date: "2025-12-11", status: "ອະນຸມັດ" },
      { id: 6, company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", mineral: "ຖ່ານຫີນ", quantity: "28,000 ໂຕນ", price: "$3,780,000", country: "ຫວຽດນາມ", checkpoint: "ດ່ານລາວບາວ", date: "2025-12-10", status: "ອະນຸມັດ" },
      { id: 7, company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ", mineral: "ທອງຄຳ", quantity: "2,100 kg", price: "$133,350,000", country: "ໄທ", checkpoint: "ດ່ານສະຫວັນນະເຂດ", date: "2025-12-09", status: "ລໍຖ້າ" },
      { id: 8, company: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ", mineral: "ທອງແດງ", quantity: "9,600 ໂຕນ", price: "$80,880,000", country: "ຈີນ", checkpoint: "ດ່ານບໍ່ແຕນ", date: "2025-12-08", status: "ອະນຸມັດ" },
      { id: 9, company: "ບໍລິສັດ ຄຳເຄືອ ການຂຸດຄົ້ນ", mineral: "ຖ່ານຫີນ", quantity: "35,000 ໂຕນ", price: "$4,725,000", country: "ຈີນ", checkpoint: "ທ່າເຮືອທ່າແຂກ", date: "2025-12-07", status: "ອະນຸມັດ" },
      { id: 10, company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ", mineral: "ແຮ່ເຫຼັກ", quantity: "22,000 ໂຕນ", price: "$2,486,000", country: "ຫວຽດນາມ", checkpoint: "ດ່ານລາວບາວ", date: "2025-12-06", status: "ລໍຖ້າ" },
      { id: 11, company: "ບໍລິສັດ ອາຊຽນ ແຮ່ທາດ", mineral: "ແຮ່ດີບຸກ", quantity: "1,500 ໂຕນ", price: "$43,200,000", country: "ໄທ", checkpoint: "ດ່ານສະຫວັນນະເຂດ", date: "2025-12-05", status: "ອະນຸມັດ" },
      { id: 12, company: "ບໍລິສັດ ພູຄຳ ໂກນ", mineral: "ທອງຄຳ", quantity: "1,800 kg", price: "$114,300,000", country: "ຈີນ", checkpoint: "ດ່ານບໍ່ແຕນ", date: "2025-12-04", status: "ອະນຸມັດ" },
    ];
    
    const CHECKPOINT_DATA = [
      { id: 1, name: "ດ່ານບໍ່ແຕນ", province: "ບໍ່ແຕນ", country: "ຈີນ", type: "ດ່ານບົກ", status: "ເປີດ", volume: "125,400 ໂຕນ", permits: 342 },
      { id: 2, name: "ດ່ານລາວບາວ", province: "ສະຫວັນນະເຂດ", country: "ຫວຽດນາມ", type: "ດ່ານບົກ", status: "ເປີດ", volume: "89,200 ໂຕນ", permits: 256 },
      { id: 3, name: "ດ່ານສະຫວັນນະເຂດ", province: "ສະຫວັນນະເຂດ", country: "ໄທ", type: "ດ່ານບົກ", status: "ເປີດ", volume: "72,500 ໂຕນ", permits: 198 },
      { id: 4, name: "ທ່າເຮືອທ່າແຂກ", province: "ຄຳມ່ວນ", country: "ຫຼາຍປະເທດ", type: "ທ່າເຮືອ", status: "ເປີດ", volume: "61,400 ໂຕນ", permits: 246 },
    ];
    
    const DOCUMENT_DATA = [
      { id: 1, docNo: "EXP-2025-0842", company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", type: "ໃບອະນຸຍາດສົ່ງອອກ", date: "2025-12-15", status: "ສົມບູນ" },
      { id: 2, docNo: "EXP-2025-0841", company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", type: "ໃບຢັ້ງຢືນແຫຼ່ງກຳເນີດ", date: "2025-12-14", status: "ສົມບູນ" },
      { id: 3, docNo: "EXP-2025-0840", company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", type: "ໃບອະນຸຍາດສົ່ງອອກ", date: "2025-12-13", status: "ລໍຖ້າ" },
      { id: 4, docNo: "EXP-2025-0839", company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ", type: "ໃບກວດກາຄຸນນະພາບ", date: "2025-12-12", status: "ສົມບູນ" },
      { id: 5, docNo: "EXP-2025-0838", company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", type: "ໃບອະນຸຍາດສົ່ງອອກ", date: "2025-12-11", status: "ລໍຖ້າ" },
      { id: 6, docNo: "EXP-2025-0837", company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", type: "ໃບຢັ້ງຢືນແຫຼ່ງກຳເນີດ", date: "2025-12-10", status: "ສົມບູນ" },
      { id: 7, docNo: "EXP-2025-0836", company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ", type: "ໃບກວດກາຄຸນນະພາບ", date: "2025-12-09", status: "ລໍຖ້າ" },
      { id: 8, docNo: "EXP-2025-0835", company: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ", type: "ໃບອະນຸຍາດສົ່ງອອກ", date: "2025-12-08", status: "ສົມບູນ" },
    ];
    
    return res.json({ status: "ok", data: { PERMIT_DATA, CHECKPOINT_DATA, DOCUMENT_DATA } });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// POST /permits/:id/signed-document
// multipart/form-data with single file field "file". Optional form fields:
//   uploadedByUserId, uploadedByName
router.post(
  "/permits/:id/signed-document",
  requireAuth,
  requireApprover(),
  uploadMiddleware.single("file"),
  async (req, res) => {
    try {
      await ensurePermitSchema();
      const id = String(req.params.id ?? "");
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({
          error: "no_file",
          message:
            "ບໍ່ມີໄຟລ໌ທີ່ upload ຫຼື ປະເພດໄຟລ໌ບໍ່ຮອງຮັບ (PDF/PNG/JPG ເທົ່ານັ້ນ)",
        });
      }
      if (!ALLOWED_SIGNED_DOC_MIMES.has(file.mimetype)) {
        return res.status(400).json({
          error: "invalid_mime",
          message: "ຮັບສະເພາະ PDF, PNG, JPG, WebP",
        });
      }

      const { rows } = await pool.query(
        `SELECT * FROM permit_requests WHERE id = $1`,
        [id],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Permit not found" });
      }
      const permit = rows[0];
      const ALLOWED_UPLOAD_STATUSES = new Set([
        "pending_review",
        "pending_permit",
      ]);
      if (!ALLOWED_UPLOAD_STATUSES.has(permit.status)) {
        return res.status(409).json({
          error: "permit_not_in_upload_window",
          message:
            "ສາມາດອັບໂຫຼດກ່ອນອອກໃບຢັ້ງຢືນເທົ່ານັ້ນ (pending_review ຫຼື pending_permit)",
        });
      }

      const url = `/uploads/${file.filename}`;
      const rawCertRefNumber = String(req.body?.certRefNumber ?? "").trim();
      const rawCertRefDate = String(req.body?.certRefDate ?? "").trim();
      const signedDocument: SignedDocument = {
        url,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        uploadedAt: formatPermitTimestamp(),
        uploadedByUserId: req.body?.uploadedByUserId || undefined,
        uploadedByName: req.body?.uploadedByName || undefined,
        certRefNumber: rawCertRefNumber || undefined,
        certRefDate: rawCertRefDate || undefined,
      };

      const { rows: updated } = await pool.query(
        `UPDATE permit_requests
            SET signed_document = $1
          WHERE id = $2
          RETURNING *`,
        [JSON.stringify(signedDocument), id],
      );
      if (updated.length === 0) {
        return res.status(404).json({ error: "Permit not found" });
      }
      return res.json(mapRow(updated[0]));
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

// DELETE /permits/:id/signed-document
router.delete("/permits/:id/signed-document", requireAuth, requireApprover(), async (req, res) => {
  try {
    await ensurePermitSchema();
    const id = String(req.params.id ?? "");
    const { rows } = await pool.query(
      `SELECT * FROM permit_requests WHERE id = $1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Permit not found" });
    }
    const permit = rows[0];
    if (permit.status === "in_transit" || permit.status === "completed" || permit.status === "exported") {
      return res.status(409).json({
        error: "permit_already_issued",
        message: "ບໍ່ສາມາດລຶບເອກະສານຂອງ permit ທີ່ອອກໃບຢັ້ງຢືນແລ້ວ",
      });
    }
    const { rows: updated } = await pool.query(
      `UPDATE permit_requests
          SET signed_document = NULL
        WHERE id = $1
        RETURNING *`,
      [id],
    );
    return res.json(mapRow(updated[0]));
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

export default router;
