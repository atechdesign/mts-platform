import type { Pool, PoolClient } from "pg";
import { evaluateFormula } from "../lib/formula-evaluator";
import { resolveEffectiveVersion } from "./workflow-formula.service";

type Queryable = Pick<Pool | PoolClient, "query">;

export class AnnualPlanFeeConfigError extends Error {
  code = "ANNUAL_PLAN_FEE_CONFIG_MISSING";
  status = 422;
  constructor(message = "No effective annual-plan fee formula is configured") {
    super(message);
  }
}
export class AnnualPlanFeeAmountError extends Error {
  code = "ANNUAL_PLAN_FEE_INVALID";
  status = 422;
  constructor(message: string) {
    super(message);
  }
}

/** The fee formula module in the versioned `workflow_formula_versions` plane. */
const FEE_MODULE_KEY = "annual_plan_certificate_fee";

export interface FeeAssessment {
  assessmentId: string;
  amount: string;
  currency: string;
  // Null for a manual override (no formula was evaluated).
  formulaVersionId: string | null;
  formulaVersion: number | null;
  source: "formula" | "custom_override";
}

/** An application row carries the optional authorized fee override. */
export interface FeeAssessableApplication {
  id: string;
  plan_year: number;
  current_revision_no: number;
  custom_amount?: string | number | null;
  custom_amount_currency?: string | null;
}

const OVERRIDE_MODULE_KEY = "custom_override";

/**
 * Resolve the effective PUBLISHED annual-plan fee formula version (Task 0.5:
 * from `workflow_formula_versions`, NOT the mutable legacy `formulas` table),
 * evaluate it against whitelisted variables derived from the approved
 * allocations (never `eval`), and snapshot the version UUID/number/expression/
 * hash + result immutably to annual_plan_fee_assessments.
 *
 * Missing/invalid config → 422 ANNUAL_PLAN_FEE_CONFIG_MISSING (CONFIG_MISSING
 * family); a non-positive amount → 422 (never mint a zero QR).
 */
export async function assessAnnualPlanFee(
  runner: Queryable,
  application: FeeAssessableApplication,
  actorUserId: number | null,
): Promise<FeeAssessment> {
  // Authorized override wins over the computed formula (stakeholder decision —
  // the real formula is not finalized). Snapshotted immutably like any other
  // assessment so the QR amount stays auditable; still refuses a zero QR.
  if (application.custom_amount != null && String(application.custom_amount).trim() !== "") {
    const overrideAmount = Number(application.custom_amount);
    if (!(overrideAmount > 0)) {
      throw new AnnualPlanFeeAmountError(
        "Custom fee override amount must be greater than zero",
      );
    }
    const amount = overrideAmount.toFixed(2);
    const currency = application.custom_amount_currency ?? "LAK";
    const ins = await runner.query(
      `INSERT INTO annual_plan_fee_assessments
         (application_id, revision_no, formula_id, formula_code, formula_snapshot,
          formula_hash, formula_version_id, formula_version,
          input_variables, amount, currency, assessed_by_user_id)
       VALUES ($1,$2,NULL,$3,NULL,NULL,NULL,NULL,$4::jsonb,$5,$6,$7)
       RETURNING id`,
      [
        application.id,
        application.current_revision_no,
        OVERRIDE_MODULE_KEY,
        JSON.stringify({ source: OVERRIDE_MODULE_KEY, custom_amount: amount }),
        amount,
        currency,
        actorUserId,
      ],
    );
    return {
      assessmentId: ins.rows[0].id as string,
      amount,
      currency,
      formulaVersionId: null,
      formulaVersion: null,
      source: "custom_override",
    };
  }

  // Effective published version at assessment time (now). No fallback to the
  // legacy `formulas` table — that plane is deprecated for workflow modules.
  const version = await resolveEffectiveVersion(runner, FEE_MODULE_KEY);
  if (!version || !version.expression) throw new AnnualPlanFeeConfigError();

  const allocRes = await runner.query(
    `SELECT COALESCE(approved_quantity, requested_quantity) AS qty, mineral_normalized
       FROM annual_plan_allocations WHERE application_id = $1 AND active = true`,
    [application.id],
  );
  const totalQuantity = allocRes.rows.reduce(
    (sum, r) => sum + Number(r.qty ?? 0),
    0,
  );
  const minerals = new Set(allocRes.rows.map((r) => String(r.mineral_normalized)));

  // Whitelisted variables the fee formula may reference.
  const variables: Record<string, number> = {
    total_quantity: totalQuantity,
    mineral_count: minerals.size,
    allocation_count: allocRes.rows.length,
    plan_year: Number(application.plan_year),
  };

  const rawAmount = evaluateFormula(String(version.expression), variables);
  if (!(rawAmount > 0)) {
    throw new AnnualPlanFeeAmountError(
      "Computed annual-plan fee must be greater than zero",
    );
  }
  const amount = rawAmount.toFixed(2);
  const currency = version.currency ?? "LAK";

  const ins = await runner.query(
    `INSERT INTO annual_plan_fee_assessments
       (application_id, revision_no, formula_id, formula_code, formula_snapshot,
        formula_hash, formula_version_id, formula_version,
        input_variables, amount, currency, assessed_by_user_id)
     VALUES ($1,$2,NULL,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)
     RETURNING id`,
    [
      application.id,
      application.current_revision_no,
      FEE_MODULE_KEY, // formula_code carries the module key (legacy int formula_id stays NULL)
      String(version.expression),
      version.contentHash,
      version.id,
      version.version,
      JSON.stringify(variables),
      amount,
      currency,
      actorUserId,
    ],
  );

  return {
    assessmentId: ins.rows[0].id as string,
    amount,
    currency,
    formulaVersionId: version.id,
    formulaVersion: version.version,
    source: "formula",
  };
}
