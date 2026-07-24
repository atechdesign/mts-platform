import { createHash } from "node:crypto";
import { pool } from "../db";
import { normalizeMineral } from "../lib/annual-plan-allocations";
import {
  createApplication,
  AnnualPlanNotFoundError,
  AnnualPlanForbiddenError,
  AnnualPlanValidationError,
  type Actor,
  type ApplicationDetail,
} from "./annual-plan.service";
import type { AllocationInput } from "../schemas/annual-plan-applications";

/**
 * Copy a prior Form 9 / annual plan into a SAFE new draft (Task 1.6).
 *
 * Two source types, both own-company only:
 *   - `annual_plan_revision`: an immutable v2 revision snapshot (clean lineage).
 *   - `legacy_quota_plan`:     an integer `quota_plans` row whose text `note` is
 *     JSON with `source=annual_quota_plan` + an `annualPlan` object. Legacy
 *     sibling rows (same company/project/year) are one plan spread over N
 *     per-mineral rows — they must share ONE canonical `annualPlan` or the copy
 *     is refused (`LEGACY_ANNUAL_PLAN_AMBIGUOUS`).
 *
 * The copy takes only the five-section business payload + allocation VALUES,
 * generates all-new IDs and RESETS review/payment/certificate/workflow/event
 * state (by routing through `createApplication` as a fresh draft). It never
 * copies signatures, stamps, receipts, certificate/document numbers or private
 * attachments — prior attachment names come back as a re-upload checklist only.
 * Everything unmapped or stale is returned as `copyWarnings` for the Portal to
 * confirm before submit; nothing is ever auto-submitted.
 */

export interface CopySource {
  sourceType: "annual_plan_revision" | "legacy_quota_plan";
  sourceId: string;
  concessionProjectId: number | null;
  planYear: number | null;
  label: string;
  contentHash: string | null;
  eligible: boolean;
  warnings: string[];
}

export interface CopyWarning {
  field: string;
  message: string;
}

export interface CopyResult {
  detail: ApplicationDetail;
  copyWarnings: CopyWarning[];
  attachmentChecklist: string[];
}

export interface CopyFromPriorInput {
  sourceType: "annual_plan_revision" | "legacy_quota_plan";
  sourceId: string;
  targetProjectId: number;
  targetPlanYear: number;
}

// Keys that must never survive a copy (signatures/receipts/artifacts).
const STRIPPED_FULLPLAN_KEYS = new Set([
  "relatedDocuments",
  "signature",
  "signatures",
  "stamp",
  "stamps",
  "receipt",
  "receipts",
  "certNo",
  "certDate",
  "certificateNumber",
  "documentNumber",
  "verificationToken",
  "signedUrl",
  "attachments",
]);

// ── Copy-source listing ──────────────────────────────────────────────────────

export async function listCopySources(
  actor: Actor,
  opts: { page: number; pageSize: number },
): Promise<{ items: CopySource[]; total: number; page: number; pageSize: number }> {
  const companyId = requireCompany(actor);
  const items: CopySource[] = [];

  // v2 revisions (own company) — latest revision per application.
  const revRes = await pool.query(
    `SELECT DISTINCT ON (r.application_id)
            r.id, r.revision_no, r.content_hash, a.concession_project_id, a.plan_year
       FROM annual_plan_revisions r
       JOIN annual_plan_applications a ON a.id = r.application_id
      WHERE a.company_id = $1 AND a.deleted_at IS NULL
      ORDER BY r.application_id, r.revision_no DESC`,
    [companyId],
  );
  for (const r of revRes.rows) {
    items.push({
      sourceType: "annual_plan_revision",
      sourceId: String(r.id),
      concessionProjectId: r.concession_project_id ?? null,
      planYear: r.plan_year ?? null,
      label: `Annual plan ${r.plan_year ?? "—"} · project ${r.concession_project_id ?? "—"} (rev ${r.revision_no})`,
      contentHash: r.content_hash ?? null,
      eligible: true,
      warnings: [],
    });
  }

  // Legacy quota_plans (own company) with an annualPlan note — one entry per
  // (project, year) group; malformed rows are marked ineligible, not leaked.
  const legRes = await pool.query(
    `SELECT id, year, concession_project_id, mineral_type, note
       FROM quota_plans WHERE company_id = $1 ORDER BY year DESC, id`,
    [companyId],
  );
  const seenGroup = new Set<string>();
  for (const row of legRes.rows) {
    const parsed = parseAnnualPlanNote(row.note);
    if (!parsed.annualPlan) continue; // not an annual-plan source; skip silently
    const groupKey = `${row.concession_project_id ?? "null"}::${row.year}`;
    if (seenGroup.has(groupKey)) continue;
    seenGroup.add(groupKey);
    items.push({
      sourceType: "legacy_quota_plan",
      sourceId: String(row.id),
      concessionProjectId: row.concession_project_id ?? null,
      planYear: row.year ?? null,
      label: `Legacy annual quota ${row.year ?? "—"} · project ${row.concession_project_id ?? "—"}`,
      contentHash: parsed.hash,
      eligible: !parsed.malformed,
      warnings: parsed.malformed
        ? ["Legacy note is partially malformed; review carefully after copy"]
        : [],
    });
  }

  const total = items.length;
  const start = (opts.page - 1) * opts.pageSize;
  return {
    items: items.slice(start, start + opts.pageSize),
    total,
    page: opts.page,
    pageSize: opts.pageSize,
  };
}

// ── Copy-from-prior ──────────────────────────────────────────────────────────

export async function copyFromPrior(
  actor: Actor,
  input: CopyFromPriorInput,
): Promise<CopyResult> {
  const companyId = requireCompany(actor);
  const warnings: CopyWarning[] = [];

  const source =
    input.sourceType === "annual_plan_revision"
      ? await resolveRevisionSource(companyId, input.sourceId)
      : await resolveLegacySource(companyId, input.sourceId);

  if (source.sourcePlanYear != null && source.sourcePlanYear !== input.targetPlanYear) {
    warnings.push({
      field: "planYear",
      message: `Copied from ${source.sourcePlanYear}; quantities, rates and formulas are re-assessed against ${input.targetPlanYear} at submit time`,
    });
  }

  // Re-resolve the target concession's allowed minerals; keep only allowed
  // allocations, dropping the rest to warnings (never a hard fail on stale data).
  const allowed = await resolveAllowedMinerals(companyId, input.targetProjectId);
  const kept: AllocationInput[] = [];
  for (const a of source.allocations) {
    const norm = normalizeMineral(a.mineral).toLowerCase();
    if (allowed.size > 0 && !allowed.has(norm)) {
      warnings.push({
        field: `allocation.${a.mineral}`,
        message: `Mineral '${a.mineral}' is not allowed on the target concession — dropped; re-add if applicable`,
      });
      continue;
    }
    kept.push(a);
  }
  warnings.push(...source.warnings);
  if (kept.length === 0) {
    warnings.push({
      field: "allocations",
      message: "No allocations were carried over — add at least one mineral before submitting",
    });
  }

  const fullPlan = sanitizeFullPlan(source.fullPlan);

  // Route through createApplication → new IDs, fresh draft, all children reset,
  // target-year uniqueness enforced (a duplicate copy returns 409 CONFLICT).
  const detail = await createApplication(actor, {
    concessionProjectId: input.targetProjectId,
    planYear: input.targetPlanYear,
    fullPlan,
    allocations: kept,
    intent: "draft",
  });

  return {
    detail,
    copyWarnings: warnings,
    attachmentChecklist: source.attachmentNames,
  };
}

// ── Source resolution ────────────────────────────────────────────────────────

interface ResolvedSource {
  fullPlan: Record<string, unknown>;
  allocations: AllocationInput[];
  attachmentNames: string[];
  warnings: CopyWarning[];
  sourcePlanYear: number | null;
}

async function resolveRevisionSource(companyId: number, sourceId: string): Promise<ResolvedSource> {
  if (!/^[0-9a-fA-F-]{36}$/.test(sourceId)) throw new AnnualPlanNotFoundError();
  const res = await pool.query(
    `SELECT r.snapshot, a.company_id, a.plan_year
       FROM annual_plan_revisions r
       JOIN annual_plan_applications a ON a.id = r.application_id
      WHERE r.id = $1`,
    [sourceId],
  );
  const row = res.rows[0];
  // Unknown OR foreign → 404 (never reveal another company's revision).
  if (!row || row.company_id !== companyId) throw new AnnualPlanNotFoundError();

  const snapshot = (row.snapshot ?? {}) as Record<string, unknown>;
  const fullPlan = (snapshot.fullPlan ?? {}) as Record<string, unknown>;
  const rawAllocs = Array.isArray(snapshot.allocations) ? snapshot.allocations : [];
  const allocations: AllocationInput[] = [];
  for (const a of rawAllocs as Record<string, unknown>[]) {
    const qty = Number(a.requested_quantity ?? a.requestedQuantity ?? 0);
    if (!(qty > 0)) continue;
    allocations.push({
      mineral: String(a.mineral_label ?? a.mineral_normalized ?? a.mineral ?? ""),
      unit: String(a.unit ?? ""),
      periodId: String(a.period_id ?? a.periodId ?? ""),
      requestedQuantity: qty,
    });
  }
  return {
    fullPlan,
    allocations,
    attachmentNames: extractAttachmentNames(fullPlan),
    warnings: [],
    sourcePlanYear: row.plan_year ?? null,
  };
}

async function resolveLegacySource(companyId: number, sourceId: string): Promise<ResolvedSource> {
  const idNum = Number(sourceId);
  if (!Number.isInteger(idNum)) throw new AnnualPlanNotFoundError();
  const res = await pool.query(
    `SELECT company_id, concession_project_id, year, note FROM quota_plans WHERE id = $1`,
    [idNum],
  );
  const row = res.rows[0];
  if (!row || row.company_id !== companyId) throw new AnnualPlanNotFoundError();

  const parsed = parseAnnualPlanNote(row.note);
  if (!parsed.annualPlan) throw new AnnualPlanNotFoundError(); // not a copyable source

  // Sibling consistency: every legacy row for this (company, project, year) must
  // carry the SAME canonical annualPlan (one plan spread over per-mineral rows).
  const siblings = await pool.query(
    `SELECT note FROM quota_plans
      WHERE company_id = $1 AND year = $2
        AND (concession_project_id = $3 OR ($3::int IS NULL AND concession_project_id IS NULL))`,
    [companyId, row.year, row.concession_project_id],
  );
  const hashes = new Set<string>();
  for (const s of siblings.rows) {
    const p = parseAnnualPlanNote(s.note);
    if (!p.annualPlan) continue; // ignore non-annual siblings
    if (p.malformed || !p.hash) {
      throw new AnnualPlanValidationError(
        "LEGACY_ANNUAL_PLAN_AMBIGUOUS",
        "A sibling legacy quota plan note is malformed; cannot copy safely",
      );
    }
    hashes.add(p.hash);
  }
  if (hashes.size > 1) {
    throw new AnnualPlanValidationError(
      "LEGACY_ANNUAL_PLAN_AMBIGUOUS",
      "Legacy sibling quota plans disagree on the annual plan content; resolve them before copying",
    );
  }

  const annualPlan = parsed.annualPlan as Record<string, unknown>;
  const { allocations, warnings } = deriveLegacyAllocations(annualPlan);
  return {
    fullPlan: annualPlan,
    allocations,
    attachmentNames: extractAttachmentNames(annualPlan),
    warnings,
    sourcePlanYear: row.year ?? null,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Parse a legacy quota_plans.note (text JSON). Returns the annualPlan + hash. */
export function parseAnnualPlanNote(note: unknown): {
  annualPlan: Record<string, unknown> | null;
  hash: string | null;
  malformed: boolean;
} {
  if (typeof note !== "string" || note.trim() === "") {
    return { annualPlan: null, hash: null, malformed: false };
  }
  let obj: unknown;
  try {
    obj = JSON.parse(note);
  } catch {
    return { annualPlan: null, hash: null, malformed: true };
  }
  if (!obj || typeof obj !== "object") return { annualPlan: null, hash: null, malformed: true };
  const o = obj as Record<string, unknown>;
  if (o.source !== "annual_quota_plan") return { annualPlan: null, hash: null, malformed: false };
  const annualPlan = o.annualPlan;
  if (!annualPlan || typeof annualPlan !== "object") {
    return { annualPlan: null, hash: null, malformed: true };
  }
  return {
    annualPlan: annualPlan as Record<string, unknown>,
    hash: canonicalHash(annualPlan),
    malformed: false,
  };
}

/** Deterministic hash over an object with sorted keys (order-insensitive). */
function canonicalHash(obj: unknown): string {
  return createHash("sha256").update(canonicalStringify(obj)).digest("hex");
}
function canonicalStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalStringify(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/**
 * Derive v2 allocations from a legacy `annualPlan.salesPlan` matrix. The legacy
 * matrix's periods are DISPLAY LABELS (not stable server period ids), so we
 * collapse each mineral row to a single annual total and warn that the per-period
 * breakdown must be re-entered against the target-year master before submit.
 */
export function deriveLegacyAllocations(annualPlan: Record<string, unknown>): {
  allocations: AllocationInput[];
  warnings: CopyWarning[];
} {
  const warnings: CopyWarning[] = [];
  const salesPlan = annualPlan.salesPlan as { rows?: unknown[] } | undefined;
  const rows = Array.isArray(salesPlan?.rows) ? salesPlan!.rows! : [];
  const byMineral = new Map<string, { mineral: string; unit: string; qty: number }>();
  for (const r of rows as Record<string, unknown>[]) {
    const mineral = String(r.mineral ?? "").trim();
    if (!mineral) continue;
    const total = r.total as { qty?: unknown } | undefined;
    const qty = Number(total?.qty ?? 0);
    if (!(qty > 0)) continue;
    const key = normalizeMineral(mineral).toLowerCase();
    const prev = byMineral.get(key);
    byMineral.set(key, {
      mineral,
      unit: String(r.unit ?? prev?.unit ?? "ໂຕນ"),
      qty: (prev?.qty ?? 0) + qty,
    });
  }
  const allocations: AllocationInput[] = [];
  for (const v of byMineral.values()) {
    allocations.push({
      mineral: v.mineral,
      unit: v.unit,
      periodId: "annual", // placeholder; user re-maps to a target-year period
      requestedQuantity: v.qty,
    });
  }
  if (allocations.length > 0) {
    warnings.push({
      field: "allocations.period",
      message:
        "Legacy per-period breakdown used display labels; each mineral was collapsed to an annual total — re-enter the period split against the target-year master before submitting",
    });
  }
  return { allocations, warnings };
}

/** Shallow-strip signature/receipt/attachment keys from a copied full plan. */
export function sanitizeFullPlan(fullPlan: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fullPlan)) {
    if (STRIPPED_FULLPLAN_KEYS.has(k)) continue;
    out[k] = v;
  }
  return out;
}

/** Prior attachment/related-document NAMES only (for a re-upload checklist). */
export function extractAttachmentNames(fullPlan: Record<string, unknown>): string[] {
  const names: string[] = [];
  const rel = fullPlan.relatedDocuments;
  const push = (v: unknown) => {
    if (typeof v === "string" && v.trim()) names.push(v.trim());
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      const n = o.name ?? o.title ?? o.filename ?? o.label;
      if (typeof n === "string" && n.trim()) names.push(n.trim());
    }
  };
  if (Array.isArray(rel)) rel.forEach(push);
  else if (rel && typeof rel === "object") Object.values(rel).forEach(push);
  return [...new Set(names)];
}

async function resolveAllowedMinerals(
  companyId: number,
  projectId: number,
): Promise<Set<string>> {
  const res = await pool.query(
    `SELECT company_id, approval_status, minerals_allowed FROM concession_projects WHERE id = $1`,
    [projectId],
  );
  const cp = res.rows[0];
  if (!cp || cp.company_id !== companyId) {
    throw new AnnualPlanValidationError(
      "ANNUAL_PLAN_CONCESSION_INVALID",
      "Target concession project not found or not owned by your company",
    );
  }
  if (cp.approval_status !== "approved") {
    throw new AnnualPlanValidationError(
      "ANNUAL_PLAN_CONCESSION_NOT_APPROVED",
      "Target concession project is not approved/active",
    );
  }
  const out = new Set<string>();
  const raw = cp.minerals_allowed;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const name =
        typeof item === "string"
          ? item
          : item && typeof item === "object"
            ? String((item as any).name ?? (item as any).mineral ?? (item as any).nameLao ?? "")
            : "";
      const norm = normalizeMineral(name).toLowerCase();
      if (norm) out.add(norm);
    }
  }
  return out;
}

function requireCompany(actor: Actor): number {
  if (actor.companyId == null) {
    throw new AnnualPlanForbiddenError("Copying a prior plan is for company users only");
  }
  return actor.companyId;
}
