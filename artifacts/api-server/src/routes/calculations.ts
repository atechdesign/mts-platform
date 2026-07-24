import { Router } from "express";
import { pool } from "../db";
import { writeAuditLog } from "./audit-logs";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";
import { createNotification } from "../lib/notify";
import {
  extractDocumentSequence,
  formatOfficialDocumentNumber,
  normalizeOfficialDocumentNumber,
} from "../lib/documentNumber";
import { buildVerifyRef, type VerifyRef } from "../lib/verify-token";
import {
  deriveCalcStatusFromNextStep,
  getDefaultCommitmentStep,
  getDefaultPermitStep,
  getDefaultResourceCalculationSteps,
  isAutoWorkflowStep,
  isMovementPermitAction,
  normalizeWorkflowSteps,
  stepHasCommitmentNotice,
  stepHasSignatureProof,
  stepHasSignedDocument,
  stepRequiresCommitmentNotice,
  stepRequiresSignedDocument,
  type ESignatureSnapshot,
  type SignedDocument,
  type WorkflowStep,
} from "./calculations-workflow";
import { uploadMiddleware } from "../middlewares/upload.middleware";
import {
  buildBarcodePayload,
  getCalculationRow,
  loadMasterMaps,
  sanitizeBarcodePayload,
} from "../lib/taxris-map";
import { createNaturalResourceBarCode } from "../lib/taxris-gateway";
import { WorkflowsService } from "../services/workflows.service";

// Re-export so other modules importing from here keep working.
export {
  normalizeWorkflowSteps,
  getDefaultCommitmentStep,
  getDefaultPermitStep,
  getDefaultResourceCalculationSteps,
};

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

interface CalcItem {
  mineralType: string;
  mineralLabel: string;
  quantity: string;
  quantityUnit?: string;
  moisture: string;
  quality: string;
  marketPrice: string;
  contractNumber: string;
  date: string;
  totalValue: number;
  unitPrice: number;
  salesValue: number;
  rate: number;
}

interface TransportPrefill {
  origin?: string;
  destination?: string;
  plate?: string;
  driver?: string;
  driverLicense?: string;
  rawText?: string;
}

interface Calculation {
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
  documentNumber: string;
  items: CalcItem[];
  workflowSteps?: WorkflowStep[];
  currentStepIndex?: number;
  uploadedFiles?: string[];
  // Lineage back-pointers (ADR 0005/D1) — present when the calc was
  // auto-created from an approved sales declaration.
  sourceType?: string;
  salesDeclarationId?: number;
  createdBy?: string;
  submittedByName?: string;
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
  transportPrefill?: TransportPrefill;
  /** Period this calculation targets (user-picked in the create form).
   *  `quarter` was historically constrained to 1-4 (calendar quarter)
   *  but is now an open-ended submission round (≥ 1) so users can
   *  record arbitrary period numbers on multi-shipment calculations. */
  calculationYear?: number;
  quarter?: number;
  // Cert form data — written from the OBL re-check modal.
  letterCallNumber?: number;
  letterDocNumber?: string;
  letterDocDate?: string;
  originVillage?: string;
  originDistrict?: string;
  originProvince?: string;
  exportCheckpoint?: string;
  transitCountry?: string;
  destinationCountry?: string;
  taxrisTrackingDate?: string;
  certDocNumber?: string;
  certDocDate?: string;
  // P2 supplemental OCR fields
  buyerName?: string;
  contractDate?: string;
  hsCode?: string;
  productSize?: string;
  productType?: string;
  projectName?: string;
  batchNumber?: number;
  concessionLicense?: string;
  concessionLicenseDate?: string;
  verify?: {
    cal: VerifyRef;
    sales: VerifyRef;
    taxris: VerifyRef;
    cer: VerifyRef;
  };
}

let calculationSchemaReady: Promise<void> | null = null;

async function ensureCalculationSchema(): Promise<void> {
  if (!calculationSchemaReady) {
    calculationSchemaReady = (async () => {
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS company_id integer
      `);
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS transport_prefill jsonb
      `);
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS calculation_year integer
      `);
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS calculation_quarter smallint
      `);
      // Cert form data — new fields used by the OBL re-check modal.
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS letter_call_number smallint,
        ADD COLUMN IF NOT EXISTS letter_doc_number text,
        ADD COLUMN IF NOT EXISTS letter_doc_date date,
        ADD COLUMN IF NOT EXISTS origin_village text,
        ADD COLUMN IF NOT EXISTS origin_district text,
        ADD COLUMN IF NOT EXISTS origin_province text,
        ADD COLUMN IF NOT EXISTS export_checkpoint text,
        ADD COLUMN IF NOT EXISTS transit_country text,
        ADD COLUMN IF NOT EXISTS destination_country text,
        ADD COLUMN IF NOT EXISTS taxris_tracking_date date,
        ADD COLUMN IF NOT EXISTS cert_doc_number text,
        ADD COLUMN IF NOT EXISTS cert_doc_date date
      `);
      // P2 — supplemental OCR fields extracted from
      // ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ on the create form.
      // Cheap-to-add columns; everything nullable so legacy rows are
      // unaffected.
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS buyer_name text,
        ADD COLUMN IF NOT EXISTS contract_date date,
        ADD COLUMN IF NOT EXISTS hs_code text,
        ADD COLUMN IF NOT EXISTS product_size text,
        ADD COLUMN IF NOT EXISTS product_type text,
        ADD COLUMN IF NOT EXISTS project_name text,
        ADD COLUMN IF NOT EXISTS batch_number smallint,
        ADD COLUMN IF NOT EXISTS concession_license text,
        ADD COLUMN IF NOT EXISTS concession_license_date date
      `);
      // Real TaxRIS mediation-gateway barcode + hourly payment polling.
      // Distinct from the legacy taxris_tracking_number / taxris_status sandbox
      // columns — these track the real createNaturalResourceBarCode BARCD and
      // the inquireMiningBarcdInfo lookup. taxris_status/taxris_paid_at are
      // reused. All nullable so legacy rows are unaffected.
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS taxris_barcode text,
        ADD COLUMN IF NOT EXISTS taxris_barcode_created_at timestamptz,
        ADD COLUMN IF NOT EXISTS taxris_pay_due_date date,
        ADD COLUMN IF NOT EXISTS taxris_pay_amount numeric,
        ADD COLUMN IF NOT EXISTS taxris_pay_amount_cur numeric,
        ADD COLUMN IF NOT EXISTS taxris_pay_currency text,
        ADD COLUMN IF NOT EXISTS taxris_last_checked_at timestamptz,
        ADD COLUMN IF NOT EXISTS taxris_payment_raw jsonb
      `);
      // Backfill calculation_year / quarter from created_at for legacy
      // rows so getCalcYear() always has a meaningful value.
      await pool.query(`
        UPDATE calculations
           SET calculation_year = EXTRACT(YEAR FROM created_at)::int
         WHERE calculation_year IS NULL
      `);
      await pool.query(`
        UPDATE calculations
           SET calculation_quarter = EXTRACT(QUARTER FROM created_at)::int
         WHERE calculation_quarter IS NULL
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
      // Partial unique index on CALC-* shipment ids: lets the auto-
      // declaration insert use ON CONFLICT DO NOTHING for race safety,
      // without restricting shipment_id collisions across manual
      // declarations (which have their own ID scheme).
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS sales_declarations_calc_shipment_unique
          ON sales_declarations (shipment_id)
          WHERE shipment_id LIKE 'CALC-%'
      `);
    })().catch((error) => {
      calculationSchemaReady = null;
      throw error;
    });
  }
  await calculationSchemaReady;
}

// normalizeWorkflowSteps + default-step helpers live in
// ./calculations-workflow so they can be unit-tested without dragging in
// the DB pool. They are imported + re-exported at the top of this file.

async function getResourceCalculationWorkflowSteps(): Promise<WorkflowStep[]> {
  const workflow = await WorkflowsService.getForModule("resource_calculation");
  const steps = Array.isArray(workflow?.steps) ? workflow.steps : [];
  return steps.length > 0
    ? (steps as unknown as WorkflowStep[])
    : getDefaultResourceCalculationSteps();
}

function getCalculationIdCandidates(id: string): string[] {
  const withoutHash = id.startsWith("#") ? id.slice(1) : id;
  return [id, `#${withoutHash}`];
}

function parseWorkflowSteps(value: any): WorkflowStep[] {
  if (typeof value === "string") return JSON.parse(value);
  return Array.isArray(value) ? value : [];
}

function formatWorkflowTimestamp(): string {
  return new Date()
    .toLocaleString("en-GB", { timeZone: "Asia/Vientiane" })
    .replace(/, /g, ", ");
}

const ALLOWED_SIGNED_DOC_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

/**
 * Defense-in-depth gate: any step that is transitioning to `completed`
 * must satisfy its own `requiresSignedDocument` rule. Legacy completed
 * steps without an attached doc are left alone.
 */
function findStepBlockedBySignedDocRule(
  prev: WorkflowStep[],
  next: WorkflowStep[],
): { index: number; step: WorkflowStep } | null {
  for (let i = 0; i < next.length; i++) {
    const ns = next[i];
    const ps = prev[i];
    const wasCompleted = ps?.statusType === "completed";
    const isNowCompleted = ns?.statusType === "completed";
    if (
      !wasCompleted &&
      isNowCompleted &&
      stepRequiresSignedDocument(ns) &&
      !stepHasSignatureProof(ns)
    ) {
      return { index: i, step: ns };
    }
  }
  return null;
}

function findStepBlockedByCommitmentNoticeRule(
  prev: WorkflowStep[],
  next: WorkflowStep[],
): { index: number; step: WorkflowStep } | null {
  for (let i = 0; i < next.length; i++) {
    const ns = next[i];
    const ps = prev[i];
    const wasCompleted = ps?.statusType === "completed";
    const isNowCompleted = ns?.statusType === "completed";
    if (
      !wasCompleted &&
      isNowCompleted &&
      stepRequiresCommitmentNotice(ns) &&
      !stepHasCommitmentNotice(ns)
    ) {
      return { index: i, step: ns };
    }
  }
  return null;
}

function normalizeDateInput(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  const ddmmyyyy = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm}-${dd}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split("T")[0];
}

function normalizeTimestampInput(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;

  const ddmmyyyyTime = raw.match(
    /^(\d{2})\/(\d{2})\/(\d{4})(?:,\s*|\s+)(\d{2}):(\d{2})(?::(\d{2}))?$/,
  );
  if (ddmmyyyyTime) {
    const [, dd, mm, yyyy, hh, min, sec = "00"] = ddmmyyyyTime;
    return `${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}`;
  }

  const dateOnly = normalizeDateInput(raw);
  if (dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    return `${dateOnly}T00:00:00`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function parseCalculationItems(value: unknown): CalcItem[] {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as CalcItem[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? (value as CalcItem[]) : [];
}

function parseQuantityValue(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const raw = String(value ?? "").trim();
  if (!raw) return 0;

  const match = raw.match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match) return 0;

  const parsed = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

async function generateNextCalculationDocumentNumber(
  dateLike?: string | Date | null,
): Promise<string> {
  const issuedAt = dateLike ? new Date(dateLike) : new Date();
  const year = Number.isNaN(issuedAt.getTime())
    ? new Date().getFullYear()
    : issuedAt.getFullYear();
  const { rows } = await pool.query(
    `SELECT document_number
       FROM calculations
      WHERE document_number IS NOT NULL
        AND document_number <> ''
        AND EXTRACT(YEAR FROM COALESCE(created_at, NOW())) = $1`,
    [year],
  );

  let maxSequence = 0;
  for (const row of rows) {
    const sequence = extractDocumentSequence(row.document_number);
    if (sequence && sequence > maxSequence) {
      maxSequence = sequence;
    }
  }

  return formatOfficialDocumentNumber(
    maxSequence + 1,
    issuedAt,
    "royalty_calculation",
  );
}

function buildQuotaDecisionNo(calculationId: string): string {
  const cleanId = String(calculationId || "").replace(/^#/, "").trim();
  if (!cleanId) {
    return `CALC-${Date.now()}`;
  }
  return cleanId.startsWith("CALC-") ? cleanId : `CALC-${cleanId}`;
}

function normalizeCompanyId(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

// Strip the legacy "<label> +N" suffix that an older UI baked into the
// mineral field for multi-item calcs, AND normalize the Lao "am" vowel
// to its two-char form (U+0ECD + U+0EB2) — that's the canonical shape
// used by the codebase's mineral dropdown. Some user-entered / OCR-fed
// rows used the precomposed U+0EB3 instead, which is visually identical
// but compares unequal — so reports, auto-deducts, and HS lookups would
// see two different "gold" minerals. The UI no longer emits either bad
// shape, but we defensively normalize on write so any stale client or
// external caller still lands on a clean canonical value.
// English mineral names → Lao master label. P2#13: a sales declaration whose
// mineralType is English ('gold') was producing a CALC-SD-* calc with an English
// mineral, fragmenting the company's quota summary from its Lao-labeled rows.
// Map at the source so auto-created + edited calcs stay consistent.
const MINERAL_EN_TO_LAO: Record<string, string> = {
  gold: "ຄໍາ",
  silver: "ເງີນ",
  iron: "ເຫຼັກ",
  copper: "ທອງ",
  tin: "ກົ່ວ",
  zinc: "ສັງກະສີ",
  lignite: "ລິກໄນ",
  antimony: "ອັງຕີມອນ",
};

export function normalizeMineralLabel(value: unknown): string {
  const s = String(value ?? "").trim();
  if (!s) return s;
  const normalized = s
    .replace(/ຳ/g, "ໍາ")
    .replace(/\s*\+\d+\s*$/u, "")
    .trim();
  return MINERAL_EN_TO_LAO[normalized.toLowerCase()] ?? normalized;
}

async function resolveCalculationCompanyReference(seed: {
  companyId?: unknown;
  companyTin?: unknown;
  company?: unknown;
}): Promise<{
  companyId: number | null;
  company: string;
  companyTin: string;
}> {
  const companyId = normalizeCompanyId(seed.companyId);
  const companyTin = String(seed.companyTin || "").trim();
  const company = String(seed.company || "").trim();

  if (companyId) {
    const { rows } = await pool.query(
      `SELECT id, name_lao, tin
         FROM companies
        WHERE id = $1
        LIMIT 1`,
      [companyId],
    );
    if (rows[0]) {
      return {
        companyId: Number(rows[0].id),
        company: String(rows[0].name_lao || company || "").trim(),
        companyTin: String(rows[0].tin || companyTin || "").trim(),
      };
    }
  }

  if (!companyTin && !company) {
    return {
      companyId: null,
      company,
      companyTin,
    };
  }

  const { rows } = await pool.query(
    `SELECT id, name_lao, tin
       FROM companies
      WHERE (
        ($1 <> '' AND tin = $1) OR
        lower(name_lao) = lower($2) OR
        lower(coalesce(concession_name, '')) = lower($2)
      )
      ORDER BY CASE
        WHEN $1 <> '' AND tin = $1 THEN 0
        WHEN lower(name_lao) = lower($2) THEN 1
        ELSE 2
      END,
      id ASC
      LIMIT 1`,
    [companyTin, company],
  );

  if (!rows[0]) {
    return {
      companyId: null,
      company,
      companyTin,
    };
  }

  return {
    companyId: Number(rows[0].id),
    company: String(rows[0].name_lao || company || "").trim(),
    companyTin: String(rows[0].tin || companyTin || "").trim(),
  };
}

interface DeclarationGroup {
  mineral: string;
  qty: number;
  price: number;
  totalValue: number;
  suffix: string;
}

// Multi-item calcs can mix minerals (e.g. gold + silver in one calc).
// Aggregate items by normalized mineral name so each mineral gets its
// own declaration row with its own qty. Single-item calcs fall through
// to a single-group output to keep the shipment_id stable
// ("CALC-<id>", no suffix), preserving idempotency against earlier
// inserts that pre-date multi-item handling.
function buildDeclarationGroups(
  calc: any,
  items: CalcItem[],
): DeclarationGroup[] {
  if (items.length === 0) {
    const mineral = String(calc.mineral || "").trim();
    const qty = parseQuantityValue(calc.quantity);
    if (!mineral || qty <= 0) return [];
    const totalValue =
      Number(calc.grand_total_numeric ?? calc.grandTotalNumeric ?? 0) || 0;
    return [{ mineral, qty, price: 0, totalValue, suffix: "" }];
  }

  const groups = new Map<string, DeclarationGroup>();
  for (const it of items) {
    const mineral = normalizeMineralLabel(it.mineralLabel || it.mineralType);
    const qty = parseQuantityValue(it.quantity);
    if (!mineral || qty <= 0) continue;
    const itemPrice =
      Number((it as any).marketPrice ?? it.unitPrice ?? 0) || 0;
    const itemTotal =
      Number(it.totalValue ?? 0) || (itemPrice > 0 ? itemPrice * qty : 0);
    const existing = groups.get(mineral);
    if (existing) {
      existing.qty += qty;
      existing.totalValue += itemTotal;
    } else {
      groups.set(mineral, {
        mineral,
        qty,
        price: itemPrice,
        totalValue: itemTotal,
        suffix: "",
      });
    }
  }

  const list = Array.from(groups.values());
  if (list.length <= 1) return list;
  return list.map((g, idx) => ({ ...g, suffix: `:${idx}` }));
}

// When a calculation's final workflow step is approved, register the sale
// as a *declaration* (sales_declarations) — not a sales plan (quota_sales).
// Effect on /quota-management Annual Quota tab:
//   • ແຈ້ງຈຳໜ່າຍ (declaration) ↑ by qty
//   • ອັດຕາການໃຊ້ແຜນຈຳໜ່າຍ (utilization = decl / plan) ↑
//   • ຄົງເຫຼືອ (remaining = plan − decl) ↓
//   • ແຜນການຈຳໜ່າຍ (salesPlanQty) untouched — sales plans are created
//     manually, not auto-generated from calc approval.
/**
 * Quota capacity guard for ແຜນການຈຳໜ່າຍ.
 *
 * Business rule (from product owner):
 *   Σ(approved-calc qty for company × mineral × year)
 *     ≤ quota_sales.qty_total for that same (company × mineral × year)
 *
 * Called BEFORE the UPDATE that flips a calc's status to 'approved' so the
 * approval transaction is refused — not just silently logged after the fact
 * — when it would push the running consumed total past the sales plan.
 *
 * Throws an Error tagged with code='QUOTA_OVERFLOW' on violation. Route
 * handlers should map that to a 400 with the structured fields below
 * (mineral/year/planQty/usedQty/requestedQty/remaining) so the admin UI
 * can render a precise message.
 *
 * Edge case — no matching plan row: skipped (permissive). A future tightening
 * could reject here ("ບໍ່ມີແຜນຈຳໜ່າຍ"), but right now most calc flows happen
 * before the per-company sales plan is loaded, and a hard block would
 * regress existing UAT scenarios.
 *
 * Idempotency: a calc that is *already* approved (re-PATCH with same status)
 * excludes its own prior declarations from the running used total via the
 * shipment_id prefix, so calling the guard twice is safe.
 */
async function assertCalcWithinSalesPlan(calc: any): Promise<void> {
  const items = parseCalculationItems(calc.items);
  const groups = buildDeclarationGroups(calc, items);
  if (groups.length === 0) return;

  const calcId = String(calc.id || "").replace(/^#/, "").trim();
  const companyId = normalizeCompanyId(calc.company_id ?? calc.companyId);
  const tin = String(calc.company_tin ?? calc.companyTin ?? "").trim();
  const company = String(calc.company ?? "").trim();
  const planYear = Number(calc.calculation_year);
  if (!Number.isFinite(planYear) || planYear <= 0) return;

  for (const g of groups) {
    const mineral = String(g.mineral || "").trim();
    const newQty = Number(g.qty) || 0;
    if (!mineral || newQty <= 0) continue;

    const planRes = await pool.query(
      `SELECT COALESCE(SUM(qty_total::numeric), 0) AS plan_qty
         FROM quota_sales
        WHERE year = $1
          AND lower(trim(coalesce(mineral_type, ''))) = lower(trim($2))
          AND (
            ($3::int IS NOT NULL AND company_id = $3)
            OR ($4 <> '' AND coalesce(tin, '') = $4)
            OR ($5 <> '' AND lower(trim(coalesce(company_name, ''))) = lower(trim($5)))
          )`,
      [planYear, mineral, companyId, tin, company],
    );
    const planQty = Number(planRes.rows[0]?.plan_qty) || 0;
    if (planQty <= 0) continue; // no plan → nothing to enforce (see jsdoc)

    const usedRes = await pool.query(
      `SELECT COALESCE(SUM(sd.volume::numeric), 0) AS used
         FROM sales_declarations sd
         LEFT JOIN companies c ON c.id = sd.company_id
        WHERE EXTRACT(YEAR FROM sd.sale_date)::int = $1
          AND lower(trim(coalesce(sd.mineral_type, ''))) = lower(trim($2))
          AND (
            ($3::int IS NOT NULL AND sd.company_id = $3)
            OR ($4 <> '' AND coalesce(c.tin, '') = $4)
            OR ($5 <> '' AND lower(trim(coalesce(c.name_lao, ''))) = lower(trim($5)))
          )
          AND ($6 = '' OR sd.shipment_id IS NULL OR (
            sd.shipment_id <> 'CALC-' || $6
            AND sd.shipment_id NOT LIKE 'CALC-' || $6 || ':%'
          ))
          AND coalesce(sd.status, '') NOT IN ('rejected', 'cancelled')`,
      [planYear, mineral, companyId, tin, company, calcId],
    );
    const used = Number(usedRes.rows[0]?.used) || 0;
    const projected = used + newQty;
    if (projected > planQty) {
      const err: any = new Error(
        `QUOTA_OVERFLOW: ${mineral} ${planYear} — approving ${newQty} ` +
        `would push consumed ${projected} above sales plan ${planQty} ` +
        `(remaining ${planQty - used})`,
      );
      err.code = "QUOTA_OVERFLOW";
      err.mineral = mineral;
      err.year = planYear;
      err.planQty = planQty;
      err.usedQty = used;
      err.requestedQty = newQty;
      err.remaining = planQty - used;
      throw err;
    }
  }
}

/**
 * Maps a thrown QUOTA_OVERFLOW error to an Express 400 response. Anything
 * else re-throws so the surrounding try/catch's 500 path still fires.
 */
export function respondQuotaOverflow(err: any, res: any): boolean {
  if (err?.code !== "QUOTA_OVERFLOW") return false;
  res.status(400).json({
    error: "quota_overflow",
    message:
      "ການອະນຸມັດນີ້ຈະເຮັດໃຫ້ປະລິມານທີ່ໃຊ້ໄປຫຼາຍກວ່າແຜນການຈຳໜ່າຍຂອງແຮ່ທາດນີ້",
    mineral: err.mineral,
    year: err.year,
    planQty: err.planQty,
    usedQty: err.usedQty,
    requestedQty: err.requestedQty,
    remaining: err.remaining,
  });
  return true;
}

// Idempotency: shipment_id pattern "CALC-<calcId>[:<idx>]" prevents
// double-recording across retries and multi-mineral calc items.
export async function ensureSalesDeclarationForCalculation(calc: any): Promise<void> {
  // ADR 0005 / D1: the canonical direction is sales_declaration → calculation.
  // A calc that already originated from a sales declaration must NOT spawn a
  // reverse CALC-* declaration (that would double-count ແຈ້ງຈຳໜ່າຍ). This
  // reverse helper now serves only legacy / manual-OCR calcs.
  if (calc?.sales_declaration_id) return;
  const items = parseCalculationItems(calc.items);
  const company = String(calc.company || "").trim();
  const companyId = normalizeCompanyId(calc.company_id || calc.companyId);
  const groups = buildDeclarationGroups(calc, items);

  if ((!company && !companyId) || groups.length === 0) {
    return;
  }

  const calcId = String(calc.id || "").replace(/^#/, "").trim();
  if (!calcId) return; // Idempotency key requires a real calc id.

  const tin = String(calc.company_tin || calc.companyTin || "").trim();
  const companyRef = await resolveCalculationCompanyReference({
    companyId,
    companyTin: tin,
    company,
  });
  const resolvedCompanyId = companyRef.companyId || companyId;
  // Pin the declaration to the calc's PERIOD year (calculation_year) so it
  // aggregates against the right quota_plan on /quota-management. Without
  // this, a calc whose plan is for 2025 but is approved in 2026 lands its
  // declaration in a 2026 bucket — visually "lost" from the 2025 plan row.
  // We keep the calc's created_at month/day for audit (so admins can still
  // see roughly when the sale was recorded) and only override the year.
  const planYear = Number(calc.calculation_year);
  const baseDate = calc.created_at ? new Date(calc.created_at) : new Date();
  const saleDate =
    Number.isFinite(planYear) && planYear > 0
      ? new Date(
          Date.UTC(
            planYear,
            baseDate.getUTCMonth(),
            baseDate.getUTCDate(),
            baseDate.getUTCHours(),
            baseDate.getUTCMinutes(),
            baseDate.getUTCSeconds(),
          ),
        )
      : baseDate;

  // Retire any legacy single-row declaration (CALC-<id>, no suffix) when
  // this calc now resolves to multiple mineral groups — that row was
  // built against the calc's misleading top-level qty (sum across all
  // minerals) and must be replaced with per-mineral rows.
  if (groups.length > 1) {
    await pool.query(
      `DELETE FROM sales_declarations WHERE shipment_id = $1`,
      [`CALC-${calcId}`],
    );
  }

  for (const g of groups) {
    const shipmentId = `CALC-${calcId}${g.suffix}`;
    await pool.query(
      `INSERT INTO sales_declarations
        (company_id, mineral_type, volume, price, total_value, shipment_id, sale_date, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (shipment_id) WHERE shipment_id LIKE 'CALC-%' DO NOTHING`,
      [
        resolvedCompanyId,
        g.mineral,
        String(g.qty),
        String(g.price),
        String(g.totalValue),
        shipmentId,
        saleDate,
        "pending_tax",
      ],
    );
  }
}

/**
 * Canonical forward side effect (ADR 0005 / D1): create the resource
 * calculation for an APPROVED sales declaration. Idempotent — one calc per
 * sales declaration, guaranteed by the uniq_calc_sales_decl partial unique
 * index plus the deterministic id `CALC-SD-<sdId>`. Returns the calc id.
 *
 * The auto-created calc starts with source_type='sales_declaration', empty
 * items, and its workflow parked on the data-entry/creator step (index 0):
 * the officer opens it, enters the mineral calculation (USD amounts, royalty
 * rate, export route), and only then advances to approval + TaxRIS. (It used
 * to skip to the approval step, which left the TaxRIS barcode failing with
 * CD 903 because the payload had no mineral list / export fields.)
 */
export async function ensureCalculationForSalesDeclaration(sd: {
  id: number;
  companyId?: number | null;
  companyName?: string | null;
  companyTin?: string | null;
  mineralType?: string | null;
  volume?: number | null;
  totalValue?: number | null;
  saleDate?: Date | string | null;
  concessionProjectId?: number | null;
  salesPlanId?: number | null;
  // Product + export detail carried from the sales declaration so the
  // derived calc + its TaxRIS barcode inherit the route/contract/product
  // (the officer still supplies the royalty rate + USD resource fee).
  unit?: string | null;
  price?: number | null;
  mineralEn?: string | null;
  hsCode?: string | null;
  productType?: string | null;
  grade?: string | null;
  size?: string | null;
  transportMode?: string | null;
  destinationCountry?: string | null;
  customsOffice?: string | null;
  contractNo?: string | null;
  contractDate?: Date | string | null;
  buyerName?: string | null;
}): Promise<string | null> {
  if (!sd?.id) return null;
  try {
    const existing = await pool.query(
      `SELECT id FROM calculations WHERE sales_declaration_id = $1 LIMIT 1`,
      [sd.id],
    );
    if (existing.rows[0]) return existing.rows[0].id as string;

    const calcId = `CALC-SD-${sd.id}`;
    const createdAt = new Date().toISOString();
    let documentNumber: string | null = null;
    try {
      documentNumber = await generateNextCalculationDocumentNumber(createdAt);
    } catch {
      documentNumber = null;
    }
    const mineral = normalizeMineralLabel(String(sd.mineralType || ""));
    const qty = Number(sd.volume ?? 0) || 0;
    const totalValue = Number(sd.totalValue ?? 0) || 0;
    const base = sd.saleDate ? new Date(sd.saleDate) : new Date();
    const year = Number.isFinite(base.getUTCFullYear())
      ? base.getUTCFullYear()
      : new Date().getUTCFullYear();
    const quarter = Math.floor(base.getUTCMonth() / 3) + 1;
    // Start the calc ON the data-entry/creator step (index 0), not the
    // approval step. The officer must enter the mineral calculation (USD
    // amounts, royalty rate, export country/checkpoint) before the flow
    // reaches TaxRIS — jumping straight to approval left items empty and
    // the TaxRIS barcode failed with CD 903 (parameters not set). Step 0
    // → pending (active); every later step → waiting.
    const resourceWorkflowSteps = await getResourceCalculationWorkflowSteps();
    const workflowSteps = resourceWorkflowSteps.map(
      (step, i): WorkflowStep =>
        i === 0
          ? { ...step, statusType: "pending", status: "ກຳລັງດຳເນີນການ" }
          : { ...step, statusType: "waiting", status: "ລໍຖ້າ" },
    );

    const contractNo = String(sd.contractNo || "").trim();
    const saleDateYmd = base.toISOString().slice(0, 10);
    // Starter mineral line carried from the SD so the officer doesn't
    // re-key the mineral identity, quantity, unit, contract, or date. The
    // ASSAY + MONETARY fields (quality, moisture, USD market price, sale
    // value, royalty rate, resource fee) are LEFT BLANK on purpose: they
    // are the resource calculation the officer performs in USD and are NOT
    // on the (LAK) sales declaration. Leaving them blank keeps the barcode
    // payload incomplete (missingFields) so the auto-create-barcode guard
    // won't fire a 0-royalty / wrong-currency barcode at the live gateway
    // before the officer has finished the calculation.
    const items = [
      {
        mineralType: String(sd.mineralType || ""),
        mineralLabel: mineral,
        quantity: String(qty),
        quantityUnit: String(sd.unit || "ton"),
        moisture: "",
        quality: "",
        marketPrice: "",
        unitPrice: "",
        salesValue: "",
        totalValue: "",
        rate: "",
        customRate: "",
        contractNumber: contractNo,
        date: saleDateYmd,
      },
    ];

    const inserted = await pool.query(
      `INSERT INTO calculations
         (id, company_id, company, company_tin, mineral, quantity,
          total_value, grand_total_numeric, status, status_label,
          document_number, items, created_at, workflow_steps, current_step_index,
          calculation_year, calculation_quarter,
          source_type, sales_declaration_id, concession_project_id, sales_plan_id,
          hs_code, product_type, product_size, destination_country,
          export_checkpoint, buyer_name, contract_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,
               $22,$23,$24,$25,$26,$27,$28)
       ON CONFLICT (sales_declaration_id) WHERE sales_declaration_id IS NOT NULL DO NOTHING
       RETURNING id`,
      [
        calcId,
        sd.companyId ?? null,
        String(sd.companyName || ""),
        sd.companyTin ?? null,
        mineral,
        String(qty),
        String(totalValue),
        String(totalValue),
        "pending",
        "ສ້າງຈາກໃບແຈ້ງຈຳໜ່າຍ",
        documentNumber,
        JSON.stringify(items),
        createdAt,
        JSON.stringify(workflowSteps),
        0,
        year,
        quarter,
        "sales_declaration",
        sd.id,
        sd.concessionProjectId ?? null,
        sd.salesPlanId ?? null,
        sd.hsCode ?? null,
        sd.productType ?? null,
        sd.size ?? null,
        sd.destinationCountry ?? null,
        sd.customsOffice ?? null,
        sd.buyerName ?? null,
        sd.contractDate ? new Date(sd.contractDate) : null,
      ],
    );
    if (inserted.rows[0]?.id) return inserted.rows[0].id as string;
    const after = await pool.query(
      `SELECT id FROM calculations WHERE sales_declaration_id = $1 LIMIT 1`,
      [sd.id],
    );
    return (after.rows[0]?.id as string) ?? null;
  } catch (err) {
    console.warn(
      "[calculations] ensureCalculationForSalesDeclaration failed:",
      err,
    );
    return null;
  }
}

/**
 * Void the calculation linked to a sales declaration that was rejected, as
 * long as it hasn't already reached a terminal state. Append-safe: leaves
 * approved/rejected/cancelled calcs untouched.
 */
export async function voidCalculationForSalesDeclaration(
  salesDeclarationId: number,
): Promise<void> {
  try {
    await pool.query(
      `UPDATE calculations
          SET status = 'cancelled',
              status_label = 'ຍົກເລີກ (ໃບແຈ້ງຈຳໜ່າຍຖືກປະຕິເສດ)'
        WHERE sales_declaration_id = $1
          AND status NOT IN ('approved', 'rejected', 'cancelled')`,
      [salesDeclarationId],
    );
  } catch (err) {
    console.warn(
      "[calculations] voidCalculationForSalesDeclaration failed:",
      err,
    );
  }
}

function mapRow(row: any): Calculation {
  const risk = row.risk || "Low Risk";
  const isHigh = risk.toLowerCase().includes("high");
  const mapped: Calculation = {
    id: row.id,
    companyId: normalizeCompanyId(row.company_id),
    company: row.company,
    companyTin: row.company_tin || "",
    companyAddress: row.company_address || "",
    companyPhone: row.company_phone || "",
    companyNameEn: row.company_name_en || "",
    mineral: row.mineral,
    quantity: row.quantity,
    totalValue: row.total_value,
    grandTotalNumeric: Number(row.grand_total_numeric),
    dueDate: row.due_date ? new Date(row.due_date).toISOString().split("T")[0] : "",
    status: row.status,
    statusLabel: row.status_label || row.status,
    risk,
    riskColor: isHigh ? "text-red-700" : "text-green-700",
    riskBg: isHigh ? "bg-red-50" : "bg-green-50",
    riskBorder: isHigh ? "border-red-200" : "border-green-200",
    riskDot: isHigh ? "bg-red-500" : "bg-green-500",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    documentNumber: row.document_number
      ? normalizeOfficialDocumentNumber(
          row.document_number,
          row.created_at,
          "royalty_calculation",
        )
      : "",
    items: typeof row.items === "string" ? JSON.parse(row.items) : (row.items || []),
    workflowSteps: normalizeWorkflowSteps(
      typeof row.workflow_steps === "string"
        ? JSON.parse(row.workflow_steps)
        : (row.workflow_steps || []),
      row.status,
    ),
    currentStepIndex: row.current_step_index || 0,
    uploadedFiles: typeof row.uploaded_files === "string" ? JSON.parse(row.uploaded_files) : (row.uploaded_files || []),
    createdBy: row.created_by || "",
    submittedByName: row.submitted_by_name || "",
    taxrisTrackingNumber: row.taxris_tracking_number || undefined,
    taxrisStatus: row.taxris_status || undefined,
    taxrisPaidAt: row.taxris_paid_at || undefined,
    taxrisPaymentRef: row.taxris_payment_ref || undefined,
    transportPrefill:
      typeof row.transport_prefill === "string"
        ? JSON.parse(row.transport_prefill)
        : (row.transport_prefill || undefined),
    calculationYear:
      row.calculation_year != null ? Number(row.calculation_year) : undefined,
    quarter:
      row.calculation_quarter != null
        ? Number(row.calculation_quarter)
        : undefined,
    letterCallNumber:
      row.letter_call_number != null
        ? Number(row.letter_call_number)
        : undefined,
    letterDocNumber: row.letter_doc_number || undefined,
    letterDocDate: row.letter_doc_date
      ? new Date(row.letter_doc_date).toISOString().slice(0, 10)
      : undefined,
    originVillage: row.origin_village || undefined,
    originDistrict: row.origin_district || undefined,
    originProvince: row.origin_province || undefined,
    exportCheckpoint: row.export_checkpoint || undefined,
    transitCountry: row.transit_country || undefined,
    destinationCountry: row.destination_country || undefined,
    taxrisTrackingDate: row.taxris_tracking_date
      ? new Date(row.taxris_tracking_date).toISOString().slice(0, 10)
      : undefined,
    certDocNumber: row.cert_doc_number || undefined,
    certDocDate: row.cert_doc_date
      ? new Date(row.cert_doc_date).toISOString().slice(0, 10)
      : undefined,
    // P2 — supplemental OCR fields from ໜັງສືແຈ້ງການຈຳໜ່າຍ
    buyerName: row.buyer_name || undefined,
    contractDate: row.contract_date
      ? new Date(row.contract_date).toISOString().slice(0, 10)
      : undefined,
    hsCode: row.hs_code || undefined,
    productSize: row.product_size || undefined,
    productType: row.product_type || undefined,
    projectName: row.project_name || undefined,
    batchNumber: row.batch_number != null ? Number(row.batch_number) : undefined,
    concessionLicense: row.concession_license || undefined,
    concessionLicenseDate: row.concession_license_date
      ? new Date(row.concession_license_date).toISOString().slice(0, 10)
      : undefined,
    // Real TaxRIS gateway barcode + payment polling (taxrisStatus/taxrisPaidAt
    // mapped above are reused for the real flow: pending | paid).
    taxrisBarcode: row.taxris_barcode || undefined,
    taxrisBarcodeCreatedAt: row.taxris_barcode_created_at || undefined,
    taxrisPayDueDate: row.taxris_pay_due_date
      ? new Date(row.taxris_pay_due_date).toISOString().slice(0, 10)
      : undefined,
    taxrisPayAmount:
      row.taxris_pay_amount != null ? Number(row.taxris_pay_amount) : undefined,
    taxrisPayAmountCur:
      row.taxris_pay_amount_cur != null
        ? Number(row.taxris_pay_amount_cur)
        : undefined,
    taxrisPayCurrency: row.taxris_pay_currency || undefined,
    taxrisLastCheckedAt: row.taxris_last_checked_at || undefined,
    // Lineage back-pointers (ADR 0005/D1). Exposed so the detail page can
    // render the originating sales declaration inside the calc's
    // ໜັງສືແຈ້ງຈຳໜ່າຍ tab when the calc was auto-created from an SD.
    sourceType: row.source_type || undefined,
    salesDeclarationId:
      row.sales_declaration_id != null
        ? Number(row.sales_declaration_id)
        : undefined,
  };
  mapped.verify = {
    cal: buildVerifyRef("cal", mapped.id, mapped.documentNumber || null),
    sales: buildVerifyRef("sales", mapped.id, mapped.letterDocNumber || null),
    taxris: buildVerifyRef(
      "taxris",
      mapped.id,
      mapped.taxrisTrackingNumber || mapped.taxrisPaymentRef || null,
    ),
    cer: buildVerifyRef("cer", mapped.id, mapped.certDocNumber || null),
  };
  // Signed QR refs for each calculation-side official document. Keyed by the
  // calculation id so the same row resolves whichever ใບ the QR was printed on.
  mapped.verify = {
    cal: buildVerifyRef("cal", mapped.id, mapped.documentNumber || null),
    sales: buildVerifyRef("sales", mapped.id, mapped.letterDocNumber || null),
    taxris: buildVerifyRef(
      "taxris",
      mapped.id,
      mapped.taxrisTrackingNumber || mapped.taxrisPaymentRef || null,
    ),
    cer: buildVerifyRef("cer", mapped.id, mapped.certDocNumber || null),
  };
  return mapped;
}

// Re-exported for the public verify endpoint (token → full document).
export { mapRow as mapCalculationRow };

/**
 * Persist a freshly-created TaxRIS gateway barcode onto a calculation so the
 * hourly payment poller can track it. Captures PAY_DUE_DD + amount from the
 * create response — the inquireMiningBarcdInfo lookup does NOT return those.
 * Sets taxris_status='pending'. Best-effort; caller should not fail on error.
 */
export async function recordTaxrisBarcode(
  calcId: string,
  barcode: string,
  taxBill: Record<string, unknown> | null,
): Promise<void> {
  await ensureCalculationSchema();
  const toIsoDate = (v: unknown): string | null => {
    const s = String(v ?? "").trim();
    const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); // DD/MM/YYYY (create resp)
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const ymd = s.match(/^(\d{4})(\d{2})(\d{2})$/); // YYYYMMDD
    if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
    return null;
  };
  const toNum = (v: unknown): number | null => {
    const n = Number(String(v ?? "").replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : null;
  };
  const str = (v: unknown): string | null => {
    const s = String(v ?? "").trim();
    return s && s !== "NA" ? s : null;
  };
  await pool.query(
    `UPDATE calculations
        SET taxris_barcode = $2,
            taxris_barcode_created_at = now(),
            taxris_status = 'pending',
            taxris_pay_due_date = $3,
            taxris_pay_amount = $4,
            taxris_pay_amount_cur = $5,
            taxris_pay_currency = $6
      WHERE id = $1`,
    [
      calcId,
      barcode,
      toIsoDate(taxBill?.["PAY_DUE_DD"]),
      toNum(taxBill?.["PAY_AMT"]),
      toNum(taxBill?.["CUR_PAY_AMT"]),
      str(taxBill?.["CUR_CD"]),
    ],
  );
}

/** First TaxBill object from a create response (root is `TaxBill[]`). */
function firstTaxBill(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === "object" && "TaxBill" in raw) {
    const t = (raw as Record<string, unknown>)["TaxBill"];
    const first = Array.isArray(t) ? t[0] : t;
    if (first && typeof first === "object")
      return first as Record<string, unknown>;
  }
  return null;
}

/**
 * Auto-create a TaxRIS barcode for a calculation (Option A — fired when the
 * workflow advances INTO the "TaxRIS" step). Mirrors the manual gateway card
 * server-side: map → sanitize → createNaturalResourceBarCode → persist. Gated by
 * TAXRIS_GATEWAY_ENABLED. The CALLER MUST guard on taxris_barcode being null —
 * this never checks for duplicates itself (creating twice = duplicate tax bill).
 */
export async function autoCreateBarcodeForCalc(calcId: string): Promise<void> {
  if (
    String(process.env["TAXRIS_GATEWAY_ENABLED"] ?? "").toLowerCase() !== "true"
  ) {
    return;
  }
  const calc = await getCalculationRow(calcId);
  if (!calc) return;
  // Idempotency: never create a second barcode (= duplicate tax bill) for a
  // calc. getCalculationRow doesn't select taxris_barcode, so check directly.
  const existing = await pool.query<{ taxris_barcode: string | null }>(
    `SELECT taxris_barcode FROM calculations WHERE id = $1`,
    [String(calc.id)],
  );
  if (existing.rows[0]?.taxris_barcode) return;
  const preview = buildBarcodePayload(calc, {}, await loadMasterMaps());
  const payload = sanitizeBarcodePayload(
    preview.payload as unknown as Record<string, unknown>,
  );
  const correlationId = String(calc.id || "").replace(/^#/, "");
  const r = await createNaturalResourceBarCode(payload, correlationId);
  const tb = firstTaxBill(r.raw);
  const barcode =
    tb && typeof tb["BARCD"] === "string" ? (tb["BARCD"] as string) : null;
  if (r.ok && barcode) {
    await recordTaxrisBarcode(String(calc.id), barcode, tb);
    console.info(`[taxris auto-create] ${calcId} → ${barcode}`);
  } else {
    console.warn(
      `[taxris auto-create] ${calcId} → CD ${r.result?.CD ?? "?"} ${r.errorMessage ?? ""}`,
    );
  }
}

// GET /calculations
router.get("/calculations", requireAuth, async (req, res) => {
  try {
    await ensureCalculationSchema();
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
            `SELECT * FROM calculations WHERE company_id = $1 ORDER BY created_at DESC NULLS LAST, id DESC`,
            [scopedCompanyId],
          )
        : await pool.query(
            `SELECT * FROM calculations ORDER BY created_at DESC NULLS LAST, id DESC`,
          );
    res.json(rows.map(mapRow));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /calculations/:id
router.get("/calculations/:id", requireAuth, async (req, res) => {
  try {
    await ensureCalculationSchema();
    const id = decodeURIComponent(String(req.params.id));
    const { rows } = await pool.query(
      `SELECT * FROM calculations WHERE id = $1 OR id = $2`,
      [id, `#${id}`]
    );
    if (rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }

    const requestedCompanyId = Number(req.query.companyId);
    if (
      Number.isFinite(requestedCompanyId) &&
      requestedCompanyId > 0 &&
      Number(rows[0].company_id) !== requestedCompanyId
    ) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    // Company-role users can only view calculations for their own company.
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      if (Number(rows[0].company_id) !== company.id) {
        res.status(403).json({
          error: "Forbidden — cannot view another company's calculation",
          code: "FORBIDDEN",
        });
        return;
      }
    }

    res.json(mapRow(rows[0]));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /calculations (upsert)
router.post("/calculations", requireAuth, async (req, res) => {
  try {
    await ensureCalculationSchema();
    const calc: Calculation = req.body;
    if (!calc || !calc.id) {
      res.status(400).json({ error: "Invalid calculation data" });
      return;
    }
    const dueDate = normalizeDateInput(calc.dueDate);
    const createdAt =
      normalizeTimestampInput(calc.createdAt) || new Date().toISOString();
    const taxrisPaidAt = normalizeTimestampInput(calc.taxrisPaidAt);
    const cleanMineral = normalizeMineralLabel(calc.mineral);
    const companyRef = await resolveCalculationCompanyReference({
      companyId: calc.companyId,
      companyTin: calc.companyTin,
      company: calc.company,
    });
    let canonicalCompanyId = companyRef.companyId;
    let canonicalCompany = companyRef.company || calc.company;
    let canonicalCompanyTin = companyRef.companyTin || calc.companyTin;
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress || "0.0.0.0";

    // Check if exists
    const existing = await pool.query(
      `SELECT id, document_number, created_at, company_id FROM calculations WHERE id = $1`,
      [calc.id],
    );
    const isUpdate = existing.rows.length > 0;

    // A company-portal caller can only create/upsert a calculation for its OWN
    // company: force the company reference to the JWT-resolved company, and
    // block overwriting an existing calc that belongs to another company.
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const own = await resolveCompanyForUser(req.user.id);
      if (!own) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      if (isUpdate && Number(existing.rows[0].company_id) !== own.id) {
        res.status(403).json({
          error: "Forbidden — cannot modify another company's calculation",
          code: "FORBIDDEN",
        });
        return;
      }
      canonicalCompanyId = own.id;
      canonicalCompany = own.nameLao || canonicalCompany;
      canonicalCompanyTin = own.tin || canonicalCompanyTin;
    }
    const existingDocumentNumber = existing.rows[0]?.document_number
      ? normalizeOfficialDocumentNumber(
          existing.rows[0].document_number,
          existing.rows[0].created_at,
          "royalty_calculation",
        )
      : "";
    const documentNumber = isUpdate
      ? String(
          calc.documentNumber ||
            existingDocumentNumber ||
            existing.rows[0]?.document_number ||
            "",
        ).trim()
      : await generateNextCalculationDocumentNumber(createdAt);

    // Period (year + quarter) the user picked in the create form.
    // Fall back to today's calendar year/quarter if the payload omits
    // them so legacy clients still produce meaningful values.
    //
    // `quarter` used to be clamped to 1-4 (calendar quarter). The form
    // is now open-ended (any positive integer), so we only require
    // ≥ 1; values > 4 are persisted verbatim. We do still clamp to the
    // postgres `smallint` upper bound (32767) — anything larger silently
    // wraps to a negative value and corrupts the printed period number.
    const now = new Date();
    const SMALLINT_MAX = 32767;
    const calculationYearValue = (() => {
      const raw = Number((calc as any).calculationYear);
      if (!Number.isFinite(raw)) return now.getFullYear();
      return Math.min(Math.max(Math.floor(raw), 1), SMALLINT_MAX);
    })();
    const calculationQuarterValue = (() => {
      const raw = Number((calc as any).quarter);
      if (!Number.isFinite(raw) || raw < 1) {
        return Math.floor(now.getMonth() / 3) + 1;
      }
      return Math.min(Math.floor(raw), SMALLINT_MAX);
    })();

    // Cert-form / origin-breakdown / P2 supplemental fields. Optional —
    // older clients that don't send them get NULL in the DB, which the
    // mapRow() helper turns back into `undefined` for the API consumer.
    // Date columns go through normalizeDateInput so we never write a
    // truthy-but-invalid string to a PG date column.
    const letterCallNumber =
      typeof calc.letterCallNumber === "number" ? calc.letterCallNumber : null;
    const letterDocNumber = calc.letterDocNumber || null;
    const letterDocDate = normalizeDateInput(calc.letterDocDate) || null;
    const originVillage = calc.originVillage || null;
    const originDistrict = calc.originDistrict || null;
    const originProvince = calc.originProvince || null;
    const exportCheckpoint = calc.exportCheckpoint || null;
    const transitCountry = calc.transitCountry || null;
    const destinationCountry = calc.destinationCountry || null;
    const taxrisTrackingDate =
      normalizeDateInput(calc.taxrisTrackingDate) || null;
    const certDocNumber = calc.certDocNumber || null;
    const certDocDate = normalizeDateInput(calc.certDocDate) || null;
    const buyerName = calc.buyerName || null;
    const contractDate = normalizeDateInput(calc.contractDate) || null;
    const hsCode = calc.hsCode || null;
    const productSize = calc.productSize || null;
    const productType = calc.productType || null;
    const projectName = calc.projectName || null;
    const batchNumber =
      typeof calc.batchNumber === "number" ? calc.batchNumber : null;
    const concessionLicense = calc.concessionLicense || null;
    const concessionLicenseDate =
      normalizeDateInput(calc.concessionLicenseDate) || null;

    if (isUpdate) {
      await pool.query(
        `UPDATE calculations SET
          company_id = $1, company = $2, company_tin = $3, company_address = $4, company_phone = $5,
          company_name_en = $6, mineral = $7, quantity = $8, total_value = $9,
          grand_total_numeric = $10, due_date = $11, status = $12, status_label = $13,
          risk = $14, document_number = $15, items = $16,
          workflow_steps = $17, current_step_index = $18, uploaded_files = $19,
          created_by = $20, submitted_by_name = $21,
          taxris_tracking_number = $22, taxris_status = $23,
          taxris_paid_at = $24, taxris_payment_ref = $25,
          transport_prefill = $26,
          calculation_year = $27, calculation_quarter = $28,
          letter_call_number = $29, letter_doc_number = $30, letter_doc_date = $31,
          origin_village = $32, origin_district = $33, origin_province = $34,
          export_checkpoint = $35, transit_country = $36, destination_country = $37,
          taxris_tracking_date = $38, cert_doc_number = $39, cert_doc_date = $40,
          buyer_name = $41, contract_date = $42, hs_code = $43,
          product_size = $44, product_type = $45, project_name = $46,
          batch_number = $47, concession_license = $48, concession_license_date = $49
         WHERE id = $50`,
        [
          canonicalCompanyId, canonicalCompany, canonicalCompanyTin, calc.companyAddress, calc.companyPhone,
          calc.companyNameEn, cleanMineral, calc.quantity, calc.totalValue,
          calc.grandTotalNumeric, dueDate, calc.status, calc.statusLabel,
          calc.risk, documentNumber, JSON.stringify(calc.items || []),
          JSON.stringify(calc.workflowSteps || []), calc.currentStepIndex || 0, JSON.stringify(calc.uploadedFiles || []),
          calc.createdBy || "", calc.submittedByName || "",
          calc.taxrisTrackingNumber || null, calc.taxrisStatus || null,
          taxrisPaidAt, calc.taxrisPaymentRef || null,
          JSON.stringify(calc.transportPrefill || null),
          calculationYearValue, calculationQuarterValue,
          letterCallNumber, letterDocNumber, letterDocDate,
          originVillage, originDistrict, originProvince,
          exportCheckpoint, transitCountry, destinationCountry,
          taxrisTrackingDate, certDocNumber, certDocDate,
          buyerName, contractDate, hsCode,
          productSize, productType, projectName,
          batchNumber, concessionLicense, concessionLicenseDate,
          calc.id,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO calculations
          (id, company_id, company, company_tin, company_address, company_phone, company_name_en,
           mineral, quantity, total_value, grand_total_numeric, due_date,
           status, status_label, risk, document_number, items, created_at,
           workflow_steps, current_step_index, uploaded_files, created_by, submitted_by_name,
           taxris_tracking_number, taxris_status, taxris_paid_at, taxris_payment_ref, transport_prefill,
           calculation_year, calculation_quarter,
           letter_call_number, letter_doc_number, letter_doc_date,
           origin_village, origin_district, origin_province,
           export_checkpoint, transit_country, destination_country,
           taxris_tracking_date, cert_doc_number, cert_doc_date,
           buyer_name, contract_date, hs_code,
           product_size, product_type, project_name,
           batch_number, concession_license, concession_license_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41,$42,$43,$44,$45,$46,$47,$48,$49,$50,$51)`,
        [
          calc.id, canonicalCompanyId, canonicalCompany, canonicalCompanyTin, calc.companyAddress,
          calc.companyPhone, calc.companyNameEn, cleanMineral,
          calc.quantity, calc.totalValue, calc.grandTotalNumeric,
          dueDate, calc.status, calc.statusLabel, calc.risk,
          documentNumber, JSON.stringify(calc.items || []),
          createdAt,
          JSON.stringify(calc.workflowSteps || []), calc.currentStepIndex || 0, JSON.stringify(calc.uploadedFiles || []),
          calc.createdBy || "", calc.submittedByName || "",
          calc.taxrisTrackingNumber || null, calc.taxrisStatus || null,
          taxrisPaidAt, calc.taxrisPaymentRef || null,
          JSON.stringify(calc.transportPrefill || null),
          calculationYearValue, calculationQuarterValue,
          letterCallNumber, letterDocNumber, letterDocDate,
          originVillage, originDistrict, originProvince,
          exportCheckpoint, transitCountry, destinationCountry,
          taxrisTrackingDate, certDocNumber, certDocDate,
          buyerName, contractDate, hsCode,
          productSize, productType, projectName,
          batchNumber, concessionLicense, concessionLicenseDate,
        ]
      );
    }

    writeAuditLog(
      {
        userId: calc.createdBy || "system",
        userName: calc.submittedByName || "System",
        action: isUpdate ? "UPDATE" : "CREATE",
        moduleName: "resource_calculation",
        moduleLabel: "ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
        recordId: calc.id,
        fieldName: isUpdate ? "status" : "-",
        oldValue: "-",
        newValue: calc.status || "-",
      },
      ip,
    );

    const { rows } = await pool.query(`SELECT * FROM calculations WHERE id = $1`, [calc.id]);
    res.status(201).json(mapRow(rows[0]));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /calculations/:id
router.patch("/calculations/:id", requireAuth, async (req, res) => {
  try {
    await ensureCalculationSchema();
    const id = decodeURIComponent(String(req.params.id));
    const updates = req.body;
    const existing = await pool.query(
      `SELECT * FROM calculations WHERE id = $1 OR id = $2`,
      [id, `#${id}`],
    );
    if (existing.rows.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const current = existing.rows[0];

    // A company-portal caller may only patch its OWN calculation — a cross-
    // company id is reported as not-found (don't leak existence).
    let ownCompanyId: number | null = null;
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const own = await resolveCompanyForUser(req.user.id);
      if (!own || Number(current.company_id) !== own.id) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      ownCompanyId = own.id;
    }

    if (
      "companyId" in updates ||
      "companyTin" in updates ||
      "company" in updates
    ) {
      const companyRef = await resolveCalculationCompanyReference({
        companyId: updates.companyId ?? current.company_id,
        companyTin: updates.companyTin ?? current.company_tin,
        company: updates.company ?? current.company,
      });
      updates.companyId = companyRef.companyId;
      updates.company = companyRef.company || updates.company || current.company;
      updates.companyTin =
        companyRef.companyTin || updates.companyTin || current.company_tin;
    }
    // A company caller cannot reassign its calculation to another company.
    if (ownCompanyId != null) updates.companyId = ownCompanyId;
    const fields: string[] = [];
    const values: any[] = [];
    let i = 1;

    const fieldMap: Record<string, string> = {
      companyId: "company_id",
      company: "company",
      companyTin: "company_tin",
      companyAddress: "company_address",
      companyPhone: "company_phone",
      companyNameEn: "company_name_en",
      mineral: "mineral",
      status: "status", statusLabel: "status_label", risk: "risk",
      quantity: "quantity", totalValue: "total_value",
      grandTotalNumeric: "grand_total_numeric", dueDate: "due_date",
      documentNumber: "document_number",
      currentStepIndex: "current_step_index",
      createdBy: "created_by",
      submittedByName: "submitted_by_name",
      taxrisTrackingNumber: "taxris_tracking_number",
      taxrisStatus: "taxris_status",
      taxrisPaidAt: "taxris_paid_at",
      taxrisPaymentRef: "taxris_payment_ref",
      // Cert form data — written from the OBL re-check modal
      letterCallNumber: "letter_call_number",
      letterDocNumber: "letter_doc_number",
      letterDocDate: "letter_doc_date",
      originVillage: "origin_village",
      originDistrict: "origin_district",
      originProvince: "origin_province",
      exportCheckpoint: "export_checkpoint",
      transitCountry: "transit_country",
      destinationCountry: "destination_country",
      taxrisTrackingDate: "taxris_tracking_date",
      certDocNumber: "cert_doc_number",
      certDocDate: "cert_doc_date",
      // P2 supplemental fields — same upsert path so staff can also edit
      // them post-hoc from the OBL re-check modal if OCR missed something.
      buyerName: "buyer_name",
      contractDate: "contract_date",
      hsCode: "hs_code",
      productSize: "product_size",
      productType: "product_type",
      projectName: "project_name",
      batchNumber: "batch_number",
      concessionLicense: "concession_license",
      concessionLicenseDate: "concession_license_date",
    };
    for (const [key, col] of Object.entries(fieldMap)) {
      if (key in updates) {
        fields.push(`${col} = $${i++}`);
        if (key === "companyId") {
          values.push(normalizeCompanyId(updates[key]));
        } else if (
          key === "dueDate" ||
          key === "letterDocDate" ||
          key === "taxrisTrackingDate" ||
          key === "certDocDate" ||
          key === "contractDate" ||
          key === "concessionLicenseDate"
        ) {
          values.push(normalizeDateInput(updates[key]));
        } else if (key === "taxrisPaidAt") {
          values.push(normalizeTimestampInput(updates[key]));
        } else if (key === "documentNumber") {
          values.push(
            normalizeOfficialDocumentNumber(
              updates[key],
              updates.createdAt ?? current.created_at,
              "royalty_calculation",
            ) ||
              current.document_number ||
              null,
          );
        } else if (key === "mineral") {
          values.push(normalizeMineralLabel(updates[key]));
        } else {
          values.push(updates[key]);
        }
      }
    }

    // Period (year + quarter) — mirrors the POST clamp/normalization at
    // line 752-774 so edits write the same shape that creates do.
    // `calculation_quarter` is a postgres smallint, so we cap to its upper
    // bound to avoid wraparound corruption on large hand-typed values.
    const SMALLINT_MAX = 32767;
    if ("calculationYear" in updates) {
      const raw = Number(updates.calculationYear);
      if (Number.isFinite(raw)) {
        fields.push(`calculation_year = $${i++}`);
        values.push(Math.min(Math.max(Math.floor(raw), 1), SMALLINT_MAX));
      }
    }
    if ("quarter" in updates) {
      const raw = Number(updates.quarter);
      if (Number.isFinite(raw) && raw >= 1) {
        fields.push(`calculation_quarter = $${i++}`);
        values.push(Math.min(Math.floor(raw), SMALLINT_MAX));
      }
    }
    if (updates.items !== undefined) {
      fields.push(`items = $${i++}`);
      values.push(JSON.stringify(updates.items));
    }
    if (updates.workflowSteps !== undefined) {
      const prevSteps = parseWorkflowSteps(current.workflow_steps);
      const rawNextSteps = Array.isArray(updates.workflowSteps)
        ? (updates.workflowSteps as WorkflowStep[])
        : [];
      // Security: `eSignature` is an OTP-verified proof that ONLY
      // finalizeCalculationApproval (the /api/approvals/approve path) may set.
      // A generic PATCH must never let a client forge it to slip past the
      // signature gate below — carry each step's existing snapshot verbatim and
      // drop any client-supplied one.
      const nextSteps: WorkflowStep[] = rawNextSteps.map((s, idx) => {
        const prevSig = prevSteps[idx]?.eSignature;
        if (prevSig) return { ...s, eSignature: prevSig };
        if (s && typeof s === "object" && "eSignature" in s) {
          const { eSignature: _drop, ...rest } = s as any;
          return rest;
        }
        return s;
      });
      const blocked = findStepBlockedBySignedDocRule(prevSteps, nextSteps);
      if (blocked) {
        res.status(400).json({
          error: "missing_signed_document",
          message:
            "ຕ້ອງອັບໂຫຼດເອກະສານທີ່ເຊັນ ແລະ ປະທັບຕາ ກ່ອນອະນຸມັດຂັ້ນຕອນນີ້",
          stepIndex: blocked.index,
        });
        return;
      }
      const blockedNotice = findStepBlockedByCommitmentNoticeRule(
        prevSteps,
        nextSteps,
      );
      if (blockedNotice) {
        res.status(400).json({
          error: "missing_commitment_notice",
          message:
            "ຕ້ອງຢືນຢັນການຊຳລະ TaxRIS ກ່ອນອະນຸມັດຂັ້ນຕອນນີ້",
          stepIndex: blockedNotice.index,
        });
        return;
      }
      fields.push(`workflow_steps = $${i++}`);
      values.push(JSON.stringify(nextSteps));
    }
    if (updates.uploadedFiles !== undefined) {
      fields.push(`uploaded_files = $${i++}`);
      values.push(JSON.stringify(updates.uploadedFiles));
    }
    if (updates.transportPrefill !== undefined) {
      fields.push(`transport_prefill = $${i++}`);
      values.push(JSON.stringify(updates.transportPrefill));
    }
    if (fields.length === 0) { res.status(400).json({ error: "No fields to update" }); return; }

    // ແຜນການຈຳໜ່າຍ capacity guard. When this PATCH would flip the calc to
    // 'approved' (the UI's advanceWorkflowStep / officer-approve path),
    // make sure Σ(approved-calc qty) for this (company × mineral × year)
    // doesn't go past the sales plan total. Validate against the *target*
    // state (current + the fields about to be patched) so a PATCH that
    // also changes items/quantity is checked against its new shape.
    if (updates.status === "approved" && current.status !== "approved") {
      const target = {
        ...current,
        items: updates.items !== undefined ? updates.items : current.items,
        quantity:
          updates.quantity !== undefined ? updates.quantity : current.quantity,
        company: updates.company ?? current.company,
        company_id:
          updates.companyId !== undefined
            ? normalizeCompanyId(updates.companyId)
            : current.company_id,
        company_tin: updates.companyTin ?? current.company_tin,
        mineral: updates.mineral ?? current.mineral,
        calculation_year: current.calculation_year,
      };
      try {
        await assertCalcWithinSalesPlan(target);
      } catch (err) {
        if (respondQuotaOverflow(err, res)) return;
        throw err;
      }
    }

    values.push(id);
    const { rows } = await pool.query(
      `UPDATE calculations SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
      values
    );
    if (rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }

    // Reversing an approved calc (e.g. admin rolls it back to draft or
    // rejected) must also retract the auto-recorded declaration, or it
    // would keep counting toward quota utilization with no live source.
    if (
      current.status === "approved" &&
      rows[0].status &&
      rows[0].status !== "approved"
    ) {
      const cleanId = String(current.id || "").replace(/^#/, "");
      if (cleanId) {
        await pool.query(
          `DELETE FROM sales_declarations WHERE shipment_id = $1`,
          [`CALC-${cleanId}`],
        );
      }
    }

    // Mirror /complete's side effect: when this PATCH flips status into
    // "approved" (the UI's advanceWorkflowStep path does this for the
    // final step), auto-record the sales declaration so ແຈ້ງຈຳໜ່າຍ and
    // ອັດຕາການໃຊ້ແຜນຈຳໜ່າຍ update immediately instead of waiting on the
    // /quota-summary backfill.
    if (
      current.status !== "approved" &&
      rows[0].status === "approved"
    ) {
      try {
        await ensureSalesDeclarationForCalculation(rows[0]);
      } catch (err) {
        console.error(
          "Failed to auto-record sales declaration on calc approval (PATCH):",
          err,
        );
      }
    }

    // Option A — auto-create the TaxRIS barcode when this PATCH advances the
    // workflow INTO the "TaxRIS" step and none exists yet (idempotent guard on
    // taxris_barcode). The barcode is what the customer pays against; the hourly
    // poller then tracks payment. Best-effort — a gateway hiccup must not fail
    // the approval PATCH.
    if (updates.workflowSteps !== undefined && !rows[0].taxris_barcode) {
      const steps = parseWorkflowSteps(rows[0].workflow_steps);
      const pending = steps.find(
        (s) => s.statusType === "pending" || s.statusType === "active",
      );
      // Detect the TaxRIS step by action/role/stepType (NOT name — `name` is the
      // approver's person name). Mirrors the admin shouldAdvanceTaxRisStep check.
      const atTaxrisStep =
        !!pending &&
        (pending.stepType === "api" ||
          String(pending.action ?? "").includes("TaxRIS") ||
          String(pending.action ?? "").includes("ຊຳລະ") ||
          String(pending.name ?? "").includes("TaxRIS") ||
          String(pending.role ?? "").includes("TaxRIS") ||
          String(pending.role ?? "").includes("API"));
      if (atTaxrisStep) {
        try {
          await autoCreateBarcodeForCalc(String(rows[0].id));
          const refreshed = await pool.query(
            `SELECT * FROM calculations WHERE id = $1`,
            [rows[0].id],
          );
          if (refreshed.rows[0]) {
            res.json(mapRow(refreshed.rows[0]));
            return;
          }
        } catch (err) {
          console.error("[taxris auto-create on advance] failed:", err);
        }
      }
    }

    res.json(mapRow(rows[0]));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /calculations/:id
router.delete("/calculations/:id", requireAuth, async (req, res) => {
  try {
    await ensureCalculationSchema();
    const id = decodeURIComponent(String(req.params.id));
    const existing = await pool.query(
      `SELECT id, company_id, company, status FROM calculations WHERE id = $1 OR id = $2 LIMIT 1`,
      [id, `#${id}`],
    );
    if (existing.rows.length === 0) {
      res.status(404).json({ error: "NOT_FOUND", message: "Calculation not found" });
      return;
    }
    const current = existing.rows[0];

      if (req.user && shouldForceOwnCompany(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        res.status(400).json({
          error: "COMPANY_NOT_RESOLVED",
          message: "User is not linked to a company",
        });
        return;
      }
      if (Number(current.company_id) !== company.id) {
        res.status(403).json({
          error: "FORBIDDEN",
          message: "Cannot delete another company's calculation",
        });
        return;
      }
    }

    if (current.status !== "draft") {
      res.status(409).json({
        error: "BUSINESS_RULE_VIOLATION",
        message: "Only draft calculations can be deleted. Cancel the calculation instead.",
      });
      return;
    }

    // Clear the auto-recorded declaration first so it doesn't outlive
    // its source calc (it would otherwise keep counting toward quota
    // utilization with no way to trace it back).
    const cleanId = String(current.id).startsWith("#")
      ? String(current.id).slice(1)
      : String(current.id);
    await pool.query(
      `DELETE FROM sales_declarations WHERE shipment_id = $1`,
      [`CALC-${cleanId}`],
    );
    await pool.query(`DELETE FROM calculations WHERE id = $1`, [current.id]);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export interface FinalizeCalcApprovalOptions {
  stepIndex: number;
  eSignature: ESignatureSnapshot;
  comment?: string;
  approver: { id: string; email: string; name: string };
  // Task 5.3 — optimistic lock: the input version the approver signed against.
  // The persist UPDATE only lands if the calc's row_version still matches, so an
  // amendment that slipped in between OTP issue and approval is not signed over.
  // Undefined ⇒ no guard (legacy callers / non-calc paths behave as before).
  expectedRowVersion?: number;
}

export type FinalizeCalcApprovalResult =
  | { ok: true; calc: any; approved: boolean }
  | { ok: false; code: "no_steps" | "step_not_active" | "stale_version" };

/**
 * Server-authoritative advancement of a resource-calculation approval step,
 * driven by the OTP-verified /api/approvals/approve endpoint. Mirrors the
 * client's advanceWorkflowStep (mts-admin-v3/src/lib/calculationStore.ts), but
 * the signature proof is an immutable e-signature snapshot the client cannot
 * forge — it is only ever written here, after OTP verification (the PATCH
 * endpoint strips any client-supplied eSignature). Marks the target step
 * completed, attaches the eSignature, advances + derives the next status, and
 * on FINAL approval flips the calc to 'approved', records the sales
 * declaration, and notifies the company.
 *
 * On final approval it enforces the ແຜນການຈຳໜ່າຍ capacity guard; a
 * QUOTA_OVERFLOW error propagates for the caller to map via respondQuotaOverflow.
 */
export async function finalizeCalculationApproval(
  calcRow: any,
  opts: FinalizeCalcApprovalOptions,
): Promise<FinalizeCalcApprovalResult> {
  await ensureCalculationSchema();
  const steps = parseWorkflowSteps(calcRow.workflow_steps);
  if (steps.length === 0) return { ok: false, code: "no_steps" };

  const { stepIndex } = opts;
  const target = steps[stepIndex];
  if (!target) return { ok: false, code: "step_not_active" };
  if (target.statusType === "completed") {
    // Idempotent: the step was already signed/approved (e.g. a retried request).
    return {
      ok: true,
      calc: mapRow(calcRow),
      approved: calcRow.status === "approved",
    };
  }

  // Approvals are strictly in order — the target must be the current pending
  // step (matches the client's advanceWorkflowStep, which operates on it).
  const pendingIdx = steps.findIndex(
    (s) => s.statusType === "pending" || s.statusType === "active",
  );
  if (pendingIdx !== stepIndex) return { ok: false, code: "step_not_active" };

  const nextIdx = stepIndex + 1;
  const isFinal = nextIdx >= steps.length;

  // Capacity guard runs BEFORE we persist a final approval (throws on overflow).
  if (isFinal) await assertCalcWithinSalesPlan(calcRow);

  steps[stepIndex] = {
    ...target,
    statusType: "completed",
    status: "ອະນຸມັດແລ້ວ",
    comment: opts.comment || target.comment || "",
    completedAt: target.completedAt || formatWorkflowTimestamp(),
    approvedByUserId: opts.approver.id,
    approvedByEmail: opts.approver.email,
    approvedByName: opts.approver.name,
    eSignature: opts.eSignature,
  };

  let nextStatus: string;
  let nextStatusLabel: string;
  let currentStepIndex: number;
  if (isFinal) {
    nextStatus = "approved";
    nextStatusLabel = "ອະນຸມັດແລ້ວ";
    currentStepIndex = steps.length - 1;
  } else {
    steps[nextIdx] = {
      ...steps[nextIdx],
      statusType: "pending",
      status: "ກຳລັງດຳເນີນການ",
    };
    currentStepIndex = nextIdx;
    const derived = deriveCalcStatusFromNextStep({
      action: steps[nextIdx]?.action || "",
      role: steps[nextIdx]?.role || "",
      isLastStep: nextIdx === steps.length - 1,
    });
    nextStatus = derived.status;
    nextStatusLabel = derived.statusLabel;
  }

  const { rows: updRows } = await pool.query(
    `UPDATE calculations
        SET workflow_steps = $1,
            status = $2,
            status_label = $3,
            current_step_index = $4,
            row_version = COALESCE(row_version, 0) + 1
      WHERE id = $5
        AND ($6::int IS NULL OR row_version = $6::int)
      RETURNING *`,
    [
      JSON.stringify(steps),
      nextStatus,
      nextStatusLabel,
      currentStepIndex,
      calcRow.id,
      opts.expectedRowVersion ?? null,
    ],
  );
  if (updRows.length === 0) {
    // The optimistic-lock guard matched no row — the calc's input version
    // changed since the approver signed (an amendment landed). Refuse rather
    // than sign over a mutated document.
    return { ok: false, code: "stale_version" };
  }
  let updated = updRows[0] || calcRow;

  if (
    isFinal &&
    isMovementPermitAction(target.action || "", target.role || "") &&
    String(updated.taxris_status ?? calcRow.taxris_status ?? "") === "paid"
  ) {
    try {
      const { ensureIssuedPermitForCalc } = await import("./permits");
      await ensureIssuedPermitForCalc(updated, opts.eSignature);
    } catch (err) {
      console.error("Failed to issue movement permit after manual calc approval:", err);
    }
  }

  if (
    !isFinal &&
    isAutoWorkflowStep(steps[nextIdx]) &&
    String(updated.taxris_status ?? calcRow.taxris_status ?? "") === "paid"
  ) {
    try {
      const { settleCalculationAfterPayment } = await import("./permits");
      const settled = await settleCalculationAfterPayment(String(updated.id));
      if (settled.ok) {
        const { rows: freshRows } = await pool.query(
          `SELECT * FROM calculations WHERE id = $1`,
          [updated.id],
        );
        updated = freshRows[0] || updated;
      }
    } catch (err) {
      console.error("Failed to continue auto steps after manual calc approval:", err);
    }
  }

  if (isFinal) {
    try {
      await ensureSalesDeclarationForCalculation(updated);
    } catch (err) {
      console.error(
        "Failed to auto-record sales declaration (e-sign approval):",
        err,
      );
    }
    void createNotification({
      type: "calculation_approved",
      titleLo: "ໃບຄິດໄລ່ຄ່າຊັບພະຍາກອນຖືກອະນຸມັດ",
      titleEn: "Resource calculation approved",
      messageLo: `${updated.company ?? ""} • ${updated.document_number ?? updated.id}`,
      messageEn: `${updated.company ?? ""} • ${updated.document_number ?? updated.id}`,
      recipientCompanyId: updated.company_id ?? undefined,
      recipientCompanyName: updated.company ?? undefined,
      link: `/calc-detail?id=${updated.id}`,
      entityId: updated.id,
      actorName: opts.approver.email,
    });
  }

  return { ok: true, calc: mapRow(updated), approved: isFinal };
}

// POST /calculations/:id/complete — final workflow step approval.
// Auth + approver-role gated; rejections and approvals both pass through here.
router.post("/calculations/:id/complete", requireAuth, requireApprover(), async (req, res) => {
  try {
    await ensureCalculationSchema();
    const id = decodeURIComponent(String(req.params.id ?? ""));
    const { comment } = req.body;

    const { rows } = await pool.query(
      `SELECT * FROM calculations WHERE id = ANY($1::text[])`,
      [getCalculationIdCandidates(id)],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Calculation not found" });
    }

    const calc = rows[0];
    if (calc.status === "approved") {
      return res.status(200).json({ success: true });
    }
    if (calc.status !== "pending_permit") {
      return res
        .status(409)
        .json({ error: "Calculation is not awaiting permit issuance" });
    }

    // ແຜນການຈຳໜ່າຍ capacity guard. Refuses the approval transaction
    // before we touch the DB if Σ(approved-calc qty) for this
    // (company × mineral × year) would exceed the sales plan total.
    try {
      await assertCalcWithinSalesPlan(calc);
    } catch (err) {
      if (respondQuotaOverflow(err, res)) return;
      throw err;
    }

    const steps = parseWorkflowSteps(calc.workflow_steps);
    if (steps.length === 0) {
      const { rows: updRows } = await pool.query(
        `UPDATE calculations
         SET status = 'approved', status_label = $1
         WHERE id = $2
         RETURNING *`,
        ["ອະນຸມັດແລ້ວ", calc.id],
      );
      try {
        await ensureSalesDeclarationForCalculation(updRows[0] || calc);
      } catch (err) {
        console.error(
          "Failed to auto-record sales declaration (legacy no-steps path):",
          err,
        );
      }

      return res.status(200).json({ success: true });
    }

    const finalIdx = steps.length - 1;
    const finalStep = steps[finalIdx];
    if (
      finalStep &&
      finalStep.statusType !== "completed" &&
      stepRequiresSignedDocument(finalStep) &&
      !stepHasSignatureProof(finalStep)
    ) {
      return res.status(400).json({
        error: "missing_signed_document",
        message:
          "ຕ້ອງອັບໂຫຼດເອກະສານທີ່ເຊັນ ແລະ ປະທັບຕາ ກ່ອນອະນຸມັດຂັ້ນຕອນນີ້",
        stepIndex: finalIdx,
      });
    }
    if (
      finalStep &&
      finalStep.statusType !== "completed" &&
      stepRequiresCommitmentNotice(finalStep) &&
      !stepHasCommitmentNotice(finalStep)
    ) {
      return res.status(400).json({
        error: "missing_commitment_notice",
        message:
          "ຕ້ອງຢືນຢັນການຊຳລະ TaxRIS ກ່ອນອະນຸມັດຂັ້ນຕອນນີ້",
        stepIndex: finalIdx,
      });
    }
    steps[finalIdx] = {
      ...finalStep,
      statusType: "completed",
      status: "ອະນຸມັດແລ້ວ",
      comment: comment || finalStep.comment || "",
      completedAt: finalStep.completedAt || formatWorkflowTimestamp(),
    };

    await pool.query(
      `UPDATE calculations
       SET workflow_steps = $1,
           status = 'approved',
           status_label = $2,
           current_step_index = $3
       WHERE id = $4`,
      [JSON.stringify(steps), "ອະນຸມັດແລ້ວ", finalIdx, calc.id],
    );
    // Auto-record a sales declaration on completion. This increases
    // ແຈ້ງຈຳໜ່າຍ / utilization and reduces ຄົງເຫຼືອ on /quota-management.
    try {
      await ensureSalesDeclarationForCalculation(calc);
    } catch (err) {
      console.error(
        "Failed to auto-record sales declaration from calculation completion:",
        err,
      );
      // Continue even if declaration recording fails
    }

    // Notify the company their resource calculation is approved (permit next).
    void createNotification({
      type: "calculation_approved",
      titleLo: "ໃບຄິດໄລ່ຄ່າຊັບພະຍາກອນຖືກອະນຸມັດ",
      titleEn: "Resource calculation approved",
      messageLo: `${calc.company ?? ""} • ${calc.document_number ?? calc.id}`,
      messageEn: `${calc.company ?? ""} • ${calc.document_number ?? calc.id}`,
      recipientCompanyId: calc.company_id ?? undefined,
      recipientCompanyName: calc.company ?? undefined,
      link: `/calc-detail?id=${calc.id}`,
      entityId: calc.id,
      actorName: req.user?.email,
    });

    return res.status(200).json({ success: true });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// POST /calculations/:id/steps/:stepIndex/signed-document
// multipart/form-data with single file field "file". Optional form fields:
//   uploadedByUserId, uploadedByName
router.post(
  "/calculations/:id/steps/:stepIndex/signed-document",
  uploadMiddleware.single("file"),
  async (req, res) => {
    try {
      await ensureCalculationSchema();
      const id = decodeURIComponent(String(req.params.id ?? ""));
      const stepIndex = Number.parseInt(String(req.params.stepIndex ?? ""), 10);
      if (!Number.isInteger(stepIndex) || stepIndex < 0) {
        return res.status(400).json({ error: "invalid_step_index" });
      }
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({
          error: "no_file",
          message: "ບໍ່ມີໄຟລ໌ທີ່ upload ຫຼື ປະເພດໄຟລ໌ບໍ່ຮອງຮັບ (PDF/PNG/JPG ເທົ່ານັ້ນ)",
        });
      }
      if (!ALLOWED_SIGNED_DOC_MIMES.has(file.mimetype)) {
        return res.status(400).json({
          error: "invalid_mime",
          message: "ຮັບສະເພາະ PDF, PNG, JPG, WebP",
        });
      }

      const { rows } = await pool.query(
        `SELECT * FROM calculations WHERE id = ANY($1::text[])`,
        [getCalculationIdCandidates(id)],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Calculation not found" });
      }
      const calc = rows[0];
      const steps = parseWorkflowSteps(calc.workflow_steps);
      if (stepIndex >= steps.length) {
        return res.status(400).json({ error: "step_index_out_of_range" });
      }
      const target = steps[stepIndex];
      if (!stepRequiresSignedDocument(target)) {
        return res.status(409).json({
          error: "step_does_not_require_signed_document",
          message: "ຂັ້ນຕອນນີ້ບໍ່ຕ້ອງການເອກະສານທີ່ເຊັນ",
        });
      }
      const currentIdx = Number(calc.current_step_index ?? 0);
      if (
        target.statusType !== "pending" ||
        stepIndex !== currentIdx
      ) {
        return res.status(409).json({
          error: "step_not_active",
          message: "ສາມາດອັບໂຫຼດໃສ່ຂັ້ນຕອນທີ່ກຳລັງດຳເນີນການເທົ່ານັ້ນ",
        });
      }

      const url = `/uploads/${file.filename}`;
      const signedDocument: SignedDocument = {
        url,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        uploadedAt: formatWorkflowTimestamp(),
        uploadedByUserId: req.body?.uploadedByUserId || undefined,
        uploadedByName: req.body?.uploadedByName || undefined,
      };
      steps[stepIndex] = { ...target, signedDocument };

      const { rows: updated } = await pool.query(
        `UPDATE calculations
            SET workflow_steps = $1
          WHERE id = $2
          RETURNING *`,
        [JSON.stringify(steps), calc.id],
      );
      if (updated.length === 0) {
        return res.status(404).json({ error: "Not found" });
      }
      return res.json(mapRow(updated[0]));
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

// DELETE /calculations/:id/steps/:stepIndex/signed-document
router.delete(
  "/calculations/:id/steps/:stepIndex/signed-document",
  async (req, res) => {
    try {
      await ensureCalculationSchema();
      const id = decodeURIComponent(String(req.params.id ?? ""));
      const stepIndex = Number.parseInt(String(req.params.stepIndex ?? ""), 10);
      if (!Number.isInteger(stepIndex) || stepIndex < 0) {
        return res.status(400).json({ error: "invalid_step_index" });
      }
      const { rows } = await pool.query(
        `SELECT * FROM calculations WHERE id = ANY($1::text[])`,
        [getCalculationIdCandidates(id)],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Calculation not found" });
      }
      const calc = rows[0];
      const steps = parseWorkflowSteps(calc.workflow_steps);
      if (stepIndex >= steps.length) {
        return res.status(400).json({ error: "step_index_out_of_range" });
      }
      const target = steps[stepIndex];
      if (target.statusType === "completed") {
        return res.status(409).json({
          error: "step_already_completed",
          message: "ບໍ່ສາມາດລຶບເອກະສານຂອງຂັ້ນຕອນທີ່ອະນຸມັດແລ້ວ",
        });
      }
      if (!target.signedDocument) {
        return res.json(mapRow(calc));
      }
      const { signedDocument: _omit, ...rest } = target;
      steps[stepIndex] = rest;
      const { rows: updated } = await pool.query(
        `UPDATE calculations
            SET workflow_steps = $1
          WHERE id = $2
          RETURNING *`,
        [JSON.stringify(steps), calc.id],
      );
      return res.json(mapRow(updated[0]));
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

// POST /calculations/:id/steps/:stepIndex/commitment-notice
// Mirrors the signed-document endpoint but writes to `commitmentNotice`.
// Used to archive the externally-issued ໃບແຈ້ງມອບ from TaxRIS as evidence
// that the customer paid before the OBL step is approved.
router.post(
  "/calculations/:id/steps/:stepIndex/commitment-notice",
  uploadMiddleware.single("file"),
  async (req, res) => {
    try {
      await ensureCalculationSchema();
      const id = decodeURIComponent(String(req.params.id ?? ""));
      const stepIndex = Number.parseInt(String(req.params.stepIndex ?? ""), 10);
      if (!Number.isInteger(stepIndex) || stepIndex < 0) {
        return res.status(400).json({ error: "invalid_step_index" });
      }
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({
          error: "no_file",
          message: "ບໍ່ມີໄຟລ໌ທີ່ upload ຫຼື ປະເພດໄຟລ໌ບໍ່ຮອງຮັບ (PDF/PNG/JPG ເທົ່ານັ້ນ)",
        });
      }
      if (!ALLOWED_SIGNED_DOC_MIMES.has(file.mimetype)) {
        return res.status(400).json({
          error: "invalid_mime",
          message: "ຮັບສະເພາະ PDF, PNG, JPG, WebP",
        });
      }

      const { rows } = await pool.query(
        `SELECT * FROM calculations WHERE id = ANY($1::text[])`,
        [getCalculationIdCandidates(id)],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Calculation not found" });
      }
      const calc = rows[0];
      const steps = parseWorkflowSteps(calc.workflow_steps);
      if (stepIndex >= steps.length) {
        return res.status(400).json({ error: "step_index_out_of_range" });
      }
      const target = steps[stepIndex];
      if (!stepRequiresCommitmentNotice(target)) {
        return res.status(409).json({
          error: "step_does_not_require_commitment_notice",
          message: "ຂັ້ນຕອນນີ້ບໍ່ຕ້ອງການໃບແຈ້ງມອບ",
        });
      }
      const currentIdx = Number(calc.current_step_index ?? 0);
      if (
        target.statusType !== "pending" ||
        stepIndex !== currentIdx
      ) {
        return res.status(409).json({
          error: "step_not_active",
          message: "ສາມາດອັບໂຫຼດໃສ່ຂັ້ນຕອນທີ່ກຳລັງດຳເນີນການເທົ່ານັ້ນ",
        });
      }

      const url = `/uploads/${file.filename}`;
      const commitmentNotice: SignedDocument = {
        url,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        uploadedAt: formatWorkflowTimestamp(),
        uploadedByUserId: req.body?.uploadedByUserId || undefined,
        uploadedByName: req.body?.uploadedByName || undefined,
      };
      steps[stepIndex] = { ...target, commitmentNotice };

      const { rows: updated } = await pool.query(
        `UPDATE calculations
            SET workflow_steps = $1
          WHERE id = $2
          RETURNING *`,
        [JSON.stringify(steps), calc.id],
      );
      if (updated.length === 0) {
        return res.status(404).json({ error: "Not found" });
      }
      return res.json(mapRow(updated[0]));
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

// DELETE /calculations/:id/steps/:stepIndex/commitment-notice
router.delete(
  "/calculations/:id/steps/:stepIndex/commitment-notice",
  async (req, res) => {
    try {
      await ensureCalculationSchema();
      const id = decodeURIComponent(String(req.params.id ?? ""));
      const stepIndex = Number.parseInt(String(req.params.stepIndex ?? ""), 10);
      if (!Number.isInteger(stepIndex) || stepIndex < 0) {
        return res.status(400).json({ error: "invalid_step_index" });
      }
      const { rows } = await pool.query(
        `SELECT * FROM calculations WHERE id = ANY($1::text[])`,
        [getCalculationIdCandidates(id)],
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Calculation not found" });
      }
      const calc = rows[0];
      const steps = parseWorkflowSteps(calc.workflow_steps);
      if (stepIndex >= steps.length) {
        return res.status(400).json({ error: "step_index_out_of_range" });
      }
      const target = steps[stepIndex];
      if (target.statusType === "completed") {
        return res.status(409).json({
          error: "step_already_completed",
          message: "ບໍ່ສາມາດລຶບເອກະສານຂອງຂັ້ນຕອນທີ່ອະນຸມັດແລ້ວ",
        });
      }
      if (!target.commitmentNotice) {
        return res.json(mapRow(calc));
      }
      const { commitmentNotice: _omit, ...rest } = target;
      steps[stepIndex] = rest;
      const { rows: updated } = await pool.query(
        `UPDATE calculations
            SET workflow_steps = $1
          WHERE id = $2
          RETURNING *`,
        [JSON.stringify(steps), calc.id],
      );
      return res.json(mapRow(updated[0]));
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  },
);

export default router;
