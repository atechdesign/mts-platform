import type { Pool, PoolClient } from "pg";
import { evaluateFormula } from "../lib/formula-evaluator";
import { resolveEffectiveVersion } from "./workflow-formula.service";

type Queryable = Pick<Pool | PoolClient, "query">;

/**
 * Quality inspection fee assessment (Task 3.5, first slice).
 *
 * Resolves the effective PUBLISHED `quality_inspection_fee` version from the
 * versioned formula plane (Task 0.5 — NOT the legacy `formulas` table), evaluates
 * it against whitelisted variables derived from the request (never `eval`), and
 * snapshots the version + result immutably. Assessed for BOTH passed and failed
 * completed results because the lab work was performed. Idempotent per inspection
 * (unique inspection_id) — a re-read returns the existing assessment and never
 * charges twice. Missing/unpublished config → 422 CONFIG_MISSING; a non-positive
 * amount → 422 (never a zero-value fee).
 */

const FEE_MODULE_KEY = "quality_inspection_fee";

export class QualityFeeError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const QualityFeeConfigMissing = () =>
  new QualityFeeError(422, "CONFIG_MISSING", "No effective quality_inspection_fee formula");
export const QualityFeeNotFound = () =>
  new QualityFeeError(404, "NOT_FOUND", "Quality inspection not found");
export const QualityFeeNotCompleted = () =>
  new QualityFeeError(409, "CONFLICT", "Inspection is not completed yet");

export interface QualityFeeAssessment {
  assessmentId: string;
  inspectionId: string;
  requestId: string;
  outcome: string;
  amount: string;
  currency: string;
  formulaVersionId: string | null;
  formulaVersion: number | null;
  inputVariables: Record<string, number>;
}

interface CompletedInspectionRow {
  inspectionId: string;
  requestId: string;
  companyId: number | null;
  outcome: string;
  requestedQuantity: number;
}

/** Load the completed, non-voided inspection for a request (own-company scope). */
async function loadCompletedInspection(
  runner: Queryable,
  requestId: string,
  companyId: number | null,
): Promise<CompletedInspectionRow> {
  const res = await runner.query(
    `SELECT i.id AS inspection_id, i.request_id, i.overall_outcome, i.completed_at,
            r.company_id, r.requested_quantity
       FROM quality_inspections i
       JOIN quality_inspection_requests r ON r.id = i.request_id
      WHERE i.request_id = $1 AND i.voided = false
      ORDER BY i.created_at DESC LIMIT 1`,
    [requestId],
  );
  const row = res.rows[0];
  // Unknown OR foreign → 404 (never reveal another company's inspection).
  if (!row || (companyId != null && row.company_id !== companyId)) {
    throw QualityFeeNotFound();
  }
  if (!row.completed_at || (row.overall_outcome !== "passed" && row.overall_outcome !== "failed")) {
    throw QualityFeeNotCompleted();
  }
  return {
    inspectionId: row.inspection_id as string,
    requestId: row.request_id as string,
    companyId: row.company_id ?? null,
    outcome: row.overall_outcome as string,
    requestedQuantity: Number(row.requested_quantity ?? 0),
  };
}

/** Whitelisted variables a quality fee formula may reference. */
async function resolveFeeVariables(
  runner: Queryable,
  insp: CompletedInspectionRow,
): Promise<Record<string, number>> {
  const reserved = await runner.query(
    `SELECT COALESCE(SUM(quantity), 0) AS q FROM sales_plan_reservations
      WHERE request_id = $1 AND status IN ('held', 'consumed')`,
    [insp.requestId],
  );
  const vehicles = await runner.query(
    `SELECT count(*)::int AS n FROM quality_inspection_request_vehicles WHERE request_id = $1`,
    [insp.requestId],
  );
  return {
    requested_quantity: insp.requestedQuantity,
    reserved_quantity: Number(reserved.rows[0]?.q ?? 0),
    vehicle_count: Number(vehicles.rows[0]?.n ?? 0),
  };
}

function mapRow(row: Record<string, unknown>): QualityFeeAssessment {
  return {
    assessmentId: String(row.id),
    inspectionId: String(row.inspection_id),
    requestId: String(row.request_id),
    outcome: String(row.outcome),
    amount: String(row.amount),
    currency: String(row.currency),
    formulaVersionId: (row.formula_version_id as string) ?? null,
    formulaVersion: (row.formula_version as number) ?? null,
    inputVariables: (row.input_variables as Record<string, number>) ?? {},
  };
}

/**
 * Assess (or return the existing) quality fee for a request's completed
 * inspection. Idempotent; own-company scoped.
 */
export async function assessQualityInspectionFee(
  runner: Queryable,
  requestId: string,
  actor: { id?: number | null; companyId?: number | null },
): Promise<QualityFeeAssessment> {
  const insp = await loadCompletedInspection(runner, requestId, actor.companyId ?? null);

  // Idempotent: return an existing assessment untouched.
  const existing = await runner.query(
    `SELECT id, inspection_id, request_id, outcome, amount, currency,
            formula_version_id, formula_version, input_variables
       FROM quality_inspection_fee_assessments WHERE inspection_id = $1`,
    [insp.inspectionId],
  );
  if (existing.rows[0]) return mapRow(existing.rows[0]);

  const version = await resolveEffectiveVersion(runner, FEE_MODULE_KEY);
  if (!version || !version.expression) throw QualityFeeConfigMissing();

  const variables = await resolveFeeVariables(runner, insp);
  const rawAmount = evaluateFormula(String(version.expression), variables);
  if (!(rawAmount > 0)) {
    throw new QualityFeeError(422, "VALIDATION_ERROR", "Computed quality fee must be greater than zero");
  }
  const amount = rawAmount.toFixed(2);
  const currency = version.currency ?? "LAK";

  // ON CONFLICT guards a concurrent assess of the same inspection.
  const ins = await runner.query(
    `INSERT INTO quality_inspection_fee_assessments
       (inspection_id, request_id, outcome, formula_version_id, formula_version,
        formula_expression, formula_hash, input_variables, amount, currency, assessed_by_user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)
     ON CONFLICT (inspection_id) DO NOTHING
     RETURNING id, inspection_id, request_id, outcome, amount, currency,
               formula_version_id, formula_version, input_variables`,
    [
      insp.inspectionId,
      insp.requestId,
      insp.outcome,
      version.id,
      version.version,
      String(version.expression),
      version.contentHash,
      JSON.stringify(variables),
      amount,
      currency,
      actor.id ?? null,
    ],
  );
  if (ins.rows[0]) return mapRow(ins.rows[0]);

  // Lost the race — read the row the other writer inserted.
  const raced = await runner.query(
    `SELECT id, inspection_id, request_id, outcome, amount, currency,
            formula_version_id, formula_version, input_variables
       FROM quality_inspection_fee_assessments WHERE inspection_id = $1`,
    [insp.inspectionId],
  );
  return mapRow(raced.rows[0]);
}
