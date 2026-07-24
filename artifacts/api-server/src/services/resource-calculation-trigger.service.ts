import { pool } from "../db";
import { logger } from "../lib/logger";
import { registerOutboxHandler } from "../lib/workflow-outbox-worker";
import { enqueueOutbox } from "./workflow-outbox.service";
import {
  getDefaultResourceCalculationSteps,
  type WorkflowStep,
} from "../routes/calculations-workflow";
import {
  AWAITING_CALCULATION,
  pinnedApproverEmailsByKeyword,
  type EnrolledGovUser,
} from "../lib/resource-movement-workflow";

/**
 * AI-267 trigger: ອອກໜັງສືແຈ້ງຈຳໜ່າຍ (mineral-quality-control module) auto-creates
 * a resource-calculation record in the `awaiting_calculation` (ລໍຖ້າຄິດໄລ່) state
 * bound to the source request's company + mineral source. Runs as the
 * `resource_calculation_from_mqc` outbox handler so the create survives a crash
 * between "sales notice issued" and "calc created", and is idempotent:
 *   - the enqueue is deduped by the `mqc:<id>:calculation` event key;
 *   - the INSERT is deduped by the deterministic calc id + ON CONFLICT DO NOTHING;
 * so a double-issue of the same sales notice never spawns two calc records.
 *
 * The generic 3-signer engine is department-agnostic, so we PIN the approver of
 * each human signature step to the correct ກົມ (asset → tax → tax) at create
 * time. A step with no enrolled department user is left on the engine's
 * role-based fallback — pinning never blocks the flow.
 */

const OUTBOX_EVENT_TYPE = "resource_calculation_from_mqc";

export interface MqcTriggerRow {
  id: number | string;
  company_id?: number | null;
  companyId?: number | null;
  company_name?: string | null;
  companyName?: string | null;
  mineral?: string | null;
  quality_grade?: string | null;
  qualityGrade?: string | null;
  declaration_letter_no?: string | null;
  declarationLetterNo?: string | null;
  transit_country?: string | null;
  transitCountry?: string | null;
  destination_country?: string | null;
  destinationCountry?: string | null;
}

/** Deterministic calc id for an MQC-sourced record (idempotency anchor). */
export function calcIdForMqcRequest(mqcRequestId: number | string): string {
  return `CALC-MQC-${mqcRequestId}`;
}

/**
 * Enqueue the calc-creation side effect for an issued sales notice. Best-effort
 * and idempotent — safe to call on every issue-document success. Pass the
 * business transaction's client to make it transactional; otherwise it enqueues
 * on the shared pool right after the MQC row is committed.
 */
export async function enqueueResourceCalculationForMqc(
  mqcRequestId: number | string,
): Promise<void> {
  await enqueueOutbox({
    eventKey: `mqc:${mqcRequestId}:calculation`,
    eventType: OUTBOX_EVENT_TYPE,
    aggregateType: "mineral_quality_control_request",
    aggregateId: String(mqcRequestId),
    payload: { mqcRequestId: String(mqcRequestId) },
  });
}

/** Pin the department-correct approver emails onto each human signature step. */
function pinApprovers(steps: WorkflowStep[], users: EnrolledGovUser[]): WorkflowStep[] {
  const pins = pinnedApproverEmailsByKeyword(users);
  return steps.map((step) => {
    const haystack = `${step.action ?? ""} ${step.role ?? ""}`;
    const match = pins.find(
      (p) => p.emails.length > 0 && haystack.includes(p.matchKeyword),
    );
    if (!match) return step;
    return { ...step, approverEmails: match.emails };
  });
}

/**
 * Idempotently create the calc for one MQC request. Loads the source row, builds
 * the department-pinned 5-step workflow, and inserts in `awaiting_calculation`.
 * Returns whether a new row was created (false = already existed).
 */
export async function createResourceCalculationFromMqc(
  mqcRequestId: number | string,
): Promise<{ calcId: string; created: boolean }> {
  const calcId = calcIdForMqcRequest(mqcRequestId);

  const srcRes = await pool.query(
    `SELECT * FROM mqc_requests WHERE id = $1`,
    [mqcRequestId],
  );
  const src = srcRes.rows[0] as MqcTriggerRow | undefined;
  if (!src) {
    throw new Error(`mqc_request ${mqcRequestId} not found`);
  }

  const companyId = src.company_id ?? null;
  const companyName = src.company_name ?? "";
  const mineral = src.mineral ?? src.quality_grade ?? "ແຮ່ທາດ";

  // Resolve enrolled government users so each signature step can be pinned to the
  // right ກົມ. Non-fatal: an empty result just leaves role-based fallback in place.
  const usersRes = await pool.query(
    `SELECT email, role, department FROM system_users
      WHERE status = 'active' AND category = 'government'`,
  );
  const users: EnrolledGovUser[] = usersRes.rows.map((r) => ({
    email: String(r.email ?? ""),
    role: r.role ?? null,
    department: r.department ?? null,
  }));

  const steps = pinApprovers(getDefaultResourceCalculationSteps(), users);

  const inserted = await pool.query(
    // NOTE: the `calculations` table has no `updated_at` column — the canonical
    // insert path (routes/calculations.ts) writes `created_at` only. Including
    // `updated_at` here made this outbox handler fail permanently
    // (`column "updated_at" ... does not exist`) → dead_letter, so the AI-267
    // handoff never created its awaiting_calculation record.
    `INSERT INTO calculations
       (id, company_id, company, mineral, status, status_label,
        items, workflow_steps, current_step_index, source_type,
        transit_country, destination_country, created_by, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,'[]'::jsonb,$7::jsonb,1,'mineral_quality_control',
             $8,$9,$10, now())
     ON CONFLICT (id) DO NOTHING
     RETURNING id`,
    [
      calcId,
      companyId,
      companyName,
      mineral,
      AWAITING_CALCULATION,
      "ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
      JSON.stringify(steps),
      src.transit_country ?? null,
      src.destination_country ?? null,
      `mqc:${mqcRequestId}`,
    ],
  );

  const created = (inserted.rowCount ?? 0) > 0;
  if (created) {
    logger.info(
      { calcId, mqcRequestId, companyId },
      "[resource-calc-trigger] created awaiting_calculation record from sales notice",
    );
  }
  return { calcId, created };
}

/** Register the MQC → resource-calculation outbox handler (retries on throw). */
export function registerResourceCalculationFromMqcHandler(): void {
  registerOutboxHandler(OUTBOX_EVENT_TYPE, async (job) => {
    const payload = job.payload as { mqcRequestId?: string };
    if (!payload?.mqcRequestId) return;
    await createResourceCalculationFromMqc(payload.mqcRequestId);
  });
}
