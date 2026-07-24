import type { PoolClient } from "pg";
import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";
import { enqueueOutbox } from "../workflow-outbox.service";
import { computeContentHash } from "../../lib/annual-plan-allocations";
import { computeSalesPlanCapacity, SalesPlanNotFoundError } from "../sales-plan-capacity.service";
import {
  evaluateTransportScenario,
  type ScenarioInput,
  type TransportScenarioRule,
} from "../../lib/transport-scenario-policy";

/**
 * Flow 04 (Task 6.2) — transport movement request lifecycle.
 *
 * A company raises ONE request describing a planned movement. On submit the
 * server RESOLVES the scenario from the published ruleset (never trusting a
 * client-supplied outcome), snapshots the decision immutably, and HOLDS sales-
 * plan capacity via the shared source-aware primitive. The government reviews;
 * acceptance is the hand-off point to conditional Quality orchestration (6.3) or
 * the direct-permit tax path (6.4). Every mutation writes an immutable revision
 * and bumps an optimistic lock. Nothing here mints a permit or SD by itself.
 */

const AGG = "transport_movement_request";

const EDITABLE = new Set(["draft", "changes_requested"]); // may submit
const REVIEWABLE = new Set(["submitted"]); // gov may decide
const CANCELLABLE = new Set(["draft", "changes_requested", "submitted"]);

export class TMRNotFoundError extends Error {
  code = "TMR_NOT_FOUND";
  status = 404;
}
export class TMRForbiddenError extends Error {
  code = "TMR_FORBIDDEN";
  status = 403;
}
export class TMRConflictError extends Error {
  code = "CONFLICT";
  status = 409;
  constructor(m: string) {
    super(m);
  }
}
export class TMRStaleVersionError extends Error {
  code = "STALE_VERSION";
  status = 409;
  constructor(m = "Request was modified by someone else") {
    super(m);
  }
}
export class TMRValidationError extends Error {
  code: string;
  status = 422;
  constructor(code: string, m: string) {
    super(m);
    this.code = code;
  }
}

export interface Actor {
  id?: number | null;
  role: string;
  companyId?: number | null;
}

export interface CreateRequestInput {
  salesPlanId: number;
  quantity: string | number;
  mineral?: string | null;
  unit?: string | null;
  origin?: string | null;
  destination?: string | null;
  destinationType?: string | null;
  checkpointId?: string | null;
  route?: string | null;
  transportMode?: string | null;
  concessionProjectId?: number | null;
  quotaPlanId?: number | null;
  candidateExistingSdId?: number | null;
}

function requireCompany(actor: Actor): number {
  if (actor.companyId == null) {
    throw new TMRForbiddenError("Actor has no company scope");
  }
  return actor.companyId;
}

function actorLabel(actor: Actor): string {
  return actor.id != null ? `user:${actor.id}` : `role:${actor.role}`;
}

/** Load the live PUBLISHED ruleset as policy-engine input. */
export async function loadPublishedScenarioRules(
  client: PoolClient,
): Promise<TransportScenarioRule[]> {
  const res = await client.query(
    `SELECT key, version, priority, condition, outcome, status
       FROM transport_scenario_rules WHERE status='published'`,
  );
  return res.rows.map((r) => ({
    key: r.key,
    version: Number(r.version),
    priority: Number(r.priority),
    condition: r.condition ?? {},
    outcome: r.outcome,
    status: r.status,
  }));
}

function scenarioInputOf(row: Record<string, unknown>): ScenarioInput {
  return {
    mineral: (row.mineral as string) ?? null,
    checkpointId: (row.checkpoint_id as string) ?? null,
    route: (row.route as string) ?? null,
    destinationType: (row.destination_type as string) ?? null,
  };
}

async function lockOwnRequest(
  client: PoolClient,
  id: string,
  companyId: number,
): Promise<Record<string, any>> {
  const res = await client.query(
    `SELECT * FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
    [id],
  );
  const row = res.rows[0];
  if (!row) throw new TMRNotFoundError();
  if (Number(row.company_id) !== Number(companyId)) throw new TMRForbiddenError();
  return row;
}

function assertVersion(row: Record<string, any>, expected?: number): void {
  if (expected != null && Number(row.lock_version) !== Number(expected)) {
    throw new TMRStaleVersionError();
  }
}

async function writeRevision(
  client: PoolClient,
  id: string,
  row: Record<string, any>,
  actor: Actor,
  diff?: Record<string, unknown>,
): Promise<void> {
  const revisionNo = Number(row.__next_revision ?? 0);
  const snapshot = { ...row };
  delete (snapshot as any).__next_revision;
  await client.query(
    `INSERT INTO transport_movement_request_revisions
        (request_id, revision_no, snapshot, diff, created_by_user_id)
      VALUES ($1,$2,$3::jsonb,$4::jsonb,$5)`,
    [
      id,
      revisionNo,
      JSON.stringify({ ...snapshot, content_hash: computeContentHash(snapshot) }),
      diff ? JSON.stringify(diff) : null,
      actor.id ?? null,
    ],
  );
}

async function countRevisions(client: PoolClient, id: string): Promise<number> {
  const r = await client.query(
    `SELECT COALESCE(MAX(revision_no),0) AS n FROM transport_movement_request_revisions WHERE request_id=$1`,
    [id],
  );
  return Number(r.rows[0].n ?? 0);
}

/** Create a company-owned draft. A draft does NOT reserve capacity. */
export async function createDraft(actor: Actor, input: CreateRequestInput) {
  const companyId = requireCompany(actor);
  const quantity = Number(input.quantity);
  if (!(quantity > 0)) {
    throw new TMRValidationError("TMR_INVALID_QUANTITY", "quantity must be greater than zero");
  }
  // Validate salesPlanId up front (before it reaches an integer column) so a
  // non-numeric id returns a clean 422 instead of leaking a raw Postgres 22P02 500.
  const salesPlanId = Number(input.salesPlanId);
  if (!Number.isInteger(salesPlanId) || salesPlanId <= 0) {
    throw new TMRValidationError("TMR_SALES_PLAN_INVALID", "sales plan id must be a positive integer");
  }
  // Plan-ownership guard (IDOR): the client-supplied salesPlanId must belong to
  // the actor's own company — never let a company draft/hold capacity on another
  // company's sales plan. Checked here (create) so a bad plan can't even become a
  // draft; the later submit holds capacity only on an already-validated plan.
  const plan = (await pool.query(`SELECT company_id FROM quota_sales WHERE id=$1`, [salesPlanId])).rows[0];
  if (!plan) {
    throw new TMRValidationError("TMR_SALES_PLAN_INVALID", "sales plan not found");
  }
  if (Number(plan.company_id) !== Number(companyId)) {
    throw new TMRForbiddenError("Sales plan belongs to another company");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ins = await client.query(
      `INSERT INTO transport_movement_requests
         (company_id, concession_project_id, quota_plan_id, sales_plan_id, mineral, quantity, unit,
          origin, destination, destination_type, checkpoint_id, route, transport_mode,
          candidate_existing_sd_id, status, created_by_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'draft',$15)
       RETURNING *`,
      [
        companyId,
        input.concessionProjectId ?? null,
        input.quotaPlanId ?? null,
        salesPlanId,
        input.mineral ?? null,
        String(quantity),
        input.unit ?? null,
        input.origin ?? null,
        input.destination ?? null,
        input.destinationType ?? null,
        input.checkpointId ?? null,
        input.route ?? null,
        input.transportMode ?? null,
        input.candidateExistingSdId ?? null,
        actor.id ?? null,
      ],
    );
    const row = ins.rows[0];
    await writeRevision(client, row.id, { ...row, __next_revision: 1 }, actor);
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: row.id,
        eventType: "created",
        toStatus: "draft",
        actorType: actor.id != null ? "user" : "system",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        idempotencyKey: `tmr:${row.id}:created`,
      },
      client,
    );
    await client.query("COMMIT");
    return row;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export interface ReviseRequestInput {
  salesPlanId?: number | null;
  quantity?: string | number | null;
  mineral?: string | null;
  unit?: string | null;
  origin?: string | null;
  destination?: string | null;
  destinationType?: string | null;
  checkpointId?: string | null;
  route?: string | null;
  transportMode?: string | null;
}

/**
 * Company edits its OWN request before (re)submitting — the "respond to review"
 * path when a request came back as `changes_requested` (or is still a `draft`).
 * Only the mutable business fields are patched; status, company_id and ownership
 * are never touched here, and it does NOT hold capacity (submit does). A field is
 * changed only when the caller sends it (COALESCE-by-presence: `undefined` keeps
 * the current value; `null`/"" explicitly clears). If `salesPlanId` changes it is
 * re-checked for ownership (same IDOR guard as createDraft). Writes an immutable
 * revision and bumps the optimistic lock.
 */
export async function reviseRequest(
  actor: Actor,
  id: string,
  input: ReviseRequestInput,
  expectedVersion?: number,
) {
  const companyId = requireCompany(actor);
  if (input.quantity != null) {
    const q = Number(input.quantity);
    if (!(q > 0)) {
      throw new TMRValidationError("TMR_INVALID_QUANTITY", "quantity must be greater than zero");
    }
  }
  // Validate salesPlanId up front (before it reaches an integer column) so a
  // non-numeric id returns a clean 422 instead of leaking a raw Postgres 22P02 500.
  let planIdOverride: number | undefined;
  if (input.salesPlanId != null) {
    const p = Number(input.salesPlanId);
    if (!Number.isInteger(p) || p <= 0) {
      throw new TMRValidationError("TMR_SALES_PLAN_INVALID", "sales plan id must be a positive integer");
    }
    planIdOverride = p;
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = await lockOwnRequest(client, id, companyId);
    if (!EDITABLE.has(req.status)) {
      throw new TMRConflictError(`Cannot edit from status '${req.status}'`);
    }
    assertVersion(req, expectedVersion);

    // Re-assert plan ownership only when the plan is actually being changed.
    let salesPlanId = req.sales_plan_id;
    if (planIdOverride != null && planIdOverride !== Number(req.sales_plan_id)) {
      const plan = (await client.query(`SELECT company_id FROM quota_sales WHERE id=$1`, [planIdOverride])).rows[0];
      if (!plan) {
        throw new TMRValidationError("TMR_SALES_PLAN_INVALID", "sales plan not found");
      }
      if (Number(plan.company_id) !== Number(companyId)) {
        throw new TMRForbiddenError("Sales plan belongs to another company");
      }
      salesPlanId = planIdOverride;
    }

    const keep = <T>(v: T | undefined, current: T): T => (v === undefined ? current : v);
    const next = {
      sales_plan_id: salesPlanId,
      quantity: input.quantity != null ? String(Number(input.quantity)) : req.quantity,
      mineral: keep(input.mineral, req.mineral),
      unit: keep(input.unit, req.unit),
      origin: keep(input.origin, req.origin),
      destination: keep(input.destination, req.destination),
      destination_type: keep(input.destinationType, req.destination_type),
      checkpoint_id: keep(input.checkpointId, req.checkpoint_id),
      route: keep(input.route, req.route),
      transport_mode: keep(input.transportMode, req.transport_mode),
    };

    const upd = await client.query(
      `UPDATE transport_movement_requests
          SET sales_plan_id=$2, quantity=$3, mineral=$4, unit=$5, origin=$6, destination=$7,
              destination_type=$8, checkpoint_id=$9, route=$10, transport_mode=$11,
              lock_version=lock_version+1, updated_at=now()
        WHERE id=$1
        RETURNING *`,
      [
        id,
        next.sales_plan_id,
        next.quantity,
        next.mineral,
        next.unit,
        next.origin,
        next.destination,
        next.destination_type,
        next.checkpoint_id,
        next.route,
        next.transport_mode,
      ],
    );
    const row = upd.rows[0];
    await writeRevision(
      client,
      id,
      { ...row, __next_revision: (await countRevisions(client, id)) + 1 },
      actor,
      { event: "revised" },
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: "revised",
        fromStatus: req.status,
        toStatus: req.status,
        actorType: actor.id != null ? "user" : "system",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        idempotencyKey: `tmr:${id}:revised:${row.lock_version}`,
      },
      client,
    );
    await client.query("COMMIT");
    return row;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Submit a draft/changes_requested request. Under the sales-plan row lock:
 * resolves the scenario from the PUBLISHED ruleset (default-closed — refuses if
 * no rule matches), snapshots the decision, verifies capacity via the shared
 * primitive (excluding this request's own prior hold), (re)HOLDs a source-aware
 * reservation, writes a revision and moves to 'submitted' — atomically.
 */
export async function submitRequest(actor: Actor, id: string, expectedVersion?: number) {
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = await lockOwnRequest(client, id, companyId);
    if (!EDITABLE.has(req.status)) {
      throw new TMRConflictError(`Cannot submit from status '${req.status}'`);
    }
    assertVersion(req, expectedVersion);

    const requested = Number(req.quantity ?? 0);
    if (!(requested > 0)) {
      throw new TMRValidationError("TMR_INVALID_QUANTITY", "quantity must be greater than zero");
    }
    if (req.sales_plan_id == null) {
      throw new TMRValidationError("TMR_SALES_PLAN_REQUIRED", "sales_plan_id is required to submit");
    }

    // 1) Resolve scenario from the live published ruleset. Default-closed.
    const rules = await loadPublishedScenarioRules(client);
    const decision = evaluateTransportScenario(scenarioInputOf(req), rules);
    if (!decision.matched) {
      throw new TMRValidationError(
        "TRANSPORT_SCENARIO_RULE_MISSING",
        "No published transport scenario rule matches this movement — cannot classify",
      );
    }

    // 2) Capacity under the plan row lock, excluding this request's own hold.
    let capacity;
    try {
      capacity = await computeSalesPlanCapacity(client, Number(req.sales_plan_id), {
        lockPlan: true,
        excludeTransportRequestId: id,
      });
    } catch (err) {
      if (err instanceof SalesPlanNotFoundError) {
        throw new TMRValidationError("TMR_SALES_PLAN_INVALID", err.message);
      }
      throw err;
    }
    if (requested > capacity.available) {
      throw new TMRValidationError(
        "TMR_INSUFFICIENT_CAPACITY",
        `Requested ${requested} exceeds available sales-plan balance ${capacity.available}`,
      );
    }

    // 3) (Re)hold the source-aware reservation for this request.
    await client.query(
      `DELETE FROM sales_plan_reservations WHERE transport_movement_request_id=$1`,
      [id],
    );
    await client.query(
      `INSERT INTO sales_plan_reservations
         (sales_plan_id, quantity, status, source_type, transport_movement_request_id)
       VALUES ($1,$2,'held','transport_request',$3)`,
      [Number(req.sales_plan_id), String(requested), id],
    );

    // 4) Snapshot the decision + move to submitted.
    const upd = await client.query(
      `UPDATE transport_movement_requests
          SET status='submitted',
              scenario_rule_key=$2, scenario_rule_version=$3, scenario_outcome=$4,
              decision_input_hash=$5, decision_at=now(),
              lock_version=lock_version+1, updated_at=now()
        WHERE id=$1
        RETURNING *`,
      [id, decision.ruleKey, decision.ruleVersion, decision.outcome, decision.inputHash],
    );
    const row = upd.rows[0];
    await writeRevision(
      client,
      id,
      { ...row, __next_revision: (await countRevisions(client, id)) + 1 },
      actor,
      { event: "submitted", outcome: decision.outcome },
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: "submitted",
        fromStatus: req.status,
        toStatus: "submitted",
        actorType: actor.id != null ? "user" : "system",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        metadata: { scenarioOutcome: decision.outcome, ruleKey: decision.ruleKey },
        idempotencyKey: `tmr:${id}:submitted:${row.lock_version}`,
      },
      client,
    );
    await client.query("COMMIT");
    return row;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export type ReviewDecision = "accept" | "reject" | "request_changes";

const REVIEW_TARGET: Record<ReviewDecision, string> = {
  accept: "accepted",
  reject: "rejected",
  request_changes: "changes_requested",
};

/**
 * Government review of a submitted request. Reject/changes RELEASE the hold;
 * accept KEEPS it (the accepted request now owns the capacity through
 * orchestration). Acceptance does not itself create a child/permit — that is the
 * outbox-driven 6.3/6.4 hand-off.
 */
export async function reviewRequest(
  actor: Actor,
  id: string,
  decision: ReviewDecision,
  note?: string,
  expectedVersion?: number,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query(
      `SELECT * FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
      [id],
    );
    const req = res.rows[0];
    if (!req) throw new TMRNotFoundError();
    if (!REVIEWABLE.has(req.status)) {
      throw new TMRConflictError(`Cannot review from status '${req.status}'`);
    }
    assertVersion(req, expectedVersion);

    const target = REVIEW_TARGET[decision];
    if (decision !== "accept") {
      // Release the hold so rejected/returned capacity is not stranded.
      await client.query(
        `UPDATE sales_plan_reservations
            SET status='released', released_at=now(), updated_at=now()
          WHERE transport_movement_request_id=$1 AND status='held'`,
        [id],
      );
    }
    const upd = await client.query(
      `UPDATE transport_movement_requests
          SET status=$2, lock_version=lock_version+1, updated_at=now()
        WHERE id=$1 RETURNING *`,
      [id, target],
    );
    const row = upd.rows[0];
    await writeRevision(
      client,
      id,
      { ...row, __next_revision: (await countRevisions(client, id)) + 1 },
      actor,
      { event: "reviewed", decision, note: note ?? null },
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: `review_${decision}`,
        fromStatus: req.status,
        toStatus: target,
        actorType: actor.id != null ? "user" : "system",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        comment: note ?? null,
        idempotencyKey: `tmr:${id}:${target}:${row.lock_version}`,
      },
      client,
    );

    // On acceptance, hand off (transactionally) to the conditional orchestration:
    //   quality_required → create the ONE quality child (Task 6.3)
    //   direct_permit    → transport-tax + shared E-Permit (Task 6.4)
    // Both are durable outbox effects keyed per-request so a replay is a no-op.
    if (decision === "accept") {
      if (req.scenario_outcome === "quality_required") {
        await enqueueOutbox(
          {
            eventKey: `tmr:${id}:quality`,
            eventType: "transport_quality_child",
            aggregateType: AGG,
            aggregateId: id,
            payload: { transportRequestId: id },
          },
          client,
        );
      } else if (req.scenario_outcome === "direct_permit") {
        await enqueueOutbox(
          {
            eventKey: `tmr:${id}:direct_permit`,
            eventType: "transport_direct_permit",
            aggregateType: AGG,
            aggregateId: id,
            payload: { transportRequestId: id },
          },
          client,
        );
      }
    }

    await client.query("COMMIT");
    return row;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Company cancels its own request; releases any hold. */
export async function cancelRequest(actor: Actor, id: string, expectedVersion?: number) {
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = await lockOwnRequest(client, id, companyId);
    if (!CANCELLABLE.has(req.status)) {
      throw new TMRConflictError(`Cannot cancel from status '${req.status}'`);
    }
    assertVersion(req, expectedVersion);
    await client.query(
      `UPDATE sales_plan_reservations
          SET status='released', released_at=now(), updated_at=now()
        WHERE transport_movement_request_id=$1 AND status='held'`,
      [id],
    );
    const upd = await client.query(
      `UPDATE transport_movement_requests
          SET status='cancelled', lock_version=lock_version+1, updated_at=now()
        WHERE id=$1 RETURNING *`,
      [id],
    );
    const row = upd.rows[0];
    await writeRevision(
      client,
      id,
      { ...row, __next_revision: (await countRevisions(client, id)) + 1 },
      actor,
      { event: "cancelled" },
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: "cancelled",
        fromStatus: req.status,
        toStatus: "cancelled",
        actorType: actor.id != null ? "user" : "system",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        idempotencyKey: `tmr:${id}:cancelled:${row.lock_version}`,
      },
      client,
    );
    await client.query("COMMIT");
    return row;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Read a request the actor is allowed to see (own company, or any for gov). */
export async function getRequest(actor: Actor, id: string) {
  const res = await pool.query(
    `SELECT * FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL`,
    [id],
  );
  const row = res.rows[0];
  if (!row) throw new TMRNotFoundError();
  if (actor.companyId != null && Number(row.company_id) !== Number(actor.companyId)) {
    throw new TMRForbiddenError();
  }
  const revs = await pool.query(
    `SELECT revision_no, diff, created_at FROM transport_movement_request_revisions
      WHERE request_id=$1 ORDER BY revision_no ASC`,
    [id],
  );
  return { request: row, revisions: revs.rows, actorLabel: actorLabel(actor) };
}

/**
 * Company's own movement requests (Phase 7 UX) — ALL statuses (draft, submitted,
 * accepted, rejected, changes_requested, cancelled) so the portal can list drafts
 * to submit/cancel and track decisions. Company-scoped by the JWT companyId.
 * Additive read; the mutations are unchanged.
 */
export async function listMine(actor: Actor) {
  const companyId = requireCompany(actor);
  const res = await pool.query(
    `SELECT r.id, r.company_id, r.status, r.mineral, r.quantity, r.unit,
            r.origin, r.destination, r.destination_type, r.checkpoint_id, r.route,
            r.transport_mode, r.movement_date, r.scenario_outcome,
            r.scenario_rule_key, r.scenario_rule_version, r.sales_plan_id,
            r.lock_version, r.created_at,
            r.payment_order_id, r.permit_id,
            COALESCE((SELECT SUM(quantity) FROM sales_plan_reservations
                       WHERE transport_movement_request_id = r.id AND status = 'held'), 0) AS held_qty,
            rv.review_decision, rv.review_note,
            -- Post-acceptance direct-permit fiscal state (the transport-authorization
            -- tax order), so the company can assess → pay → see the issued permit.
            tax.amount AS tax_amount, tax.currency AS tax_currency, tax.status AS tax_status,
            tax.paid_at AS tax_paid_at
       FROM transport_movement_requests r
       -- Latest gov review outcome (decision + free-text note) so the company can
       -- see WHY a request was returned/rejected and act on it. Read from the
       -- immutable revision that recorded the 'reviewed' event; NULL if never reviewed.
       LEFT JOIN LATERAL (
         SELECT rev.diff->>'decision' AS review_decision,
                rev.diff->>'note'     AS review_note
           FROM transport_movement_request_revisions rev
          WHERE rev.request_id = r.id AND rev.diff->>'event' = 'reviewed'
          ORDER BY rev.revision_no DESC
          LIMIT 1
       ) rv ON true
       LEFT JOIN LATERAL (
         SELECT po.amount, po.currency, po.status, po.paid_at
           FROM payment_orders po
          WHERE po.entity_type = 'transport_movement_request' AND po.entity_id = r.id::text
            AND po.purpose = 'transport_authorization_tax'
          ORDER BY po.created_at DESC
          LIMIT 1
       ) tax ON true
      WHERE r.company_id = $1 AND r.deleted_at IS NULL
      ORDER BY r.created_at DESC`,
    [companyId],
  );
  return res.rows;
}

/**
 * Gov review inbox (Phase 7 UX) — the submitted movement requests awaiting a
 * decision, with each row's HELD capacity summarised. National reviewers (no
 * companyId) see every company's submissions; a company actor sees only its own.
 * Additive read; the mutations (submit/review) are unchanged.
 */
export async function listForReview(actor: Actor) {
  const params: unknown[] = [];
  let scope = "";
  if (actor.companyId != null) {
    params.push(actor.companyId);
    scope = ` AND r.company_id=$${params.length}`;
  }
  const res = await pool.query(
    `SELECT r.id, r.company_id, r.status, r.mineral, r.quantity, r.unit,
            r.origin, r.destination, r.destination_type, r.checkpoint_id, r.route,
            r.transport_mode, r.movement_date, r.scenario_outcome,
            r.scenario_rule_key, r.scenario_rule_version, r.sales_plan_id,
            r.lock_version, r.created_at,
            COALESCE((SELECT SUM(quantity) FROM sales_plan_reservations
                       WHERE transport_movement_request_id = r.id AND status = 'held'), 0) AS held_qty
       FROM transport_movement_requests r
      WHERE r.status = 'submitted' AND r.deleted_at IS NULL${scope}
      ORDER BY r.created_at ASC`,
    params,
  );
  return res.rows;
}
