import type { Pool, PoolClient } from "pg";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, pool } from "../db";
import {
  annualPlanApplicationsTable,
  annualPlanRevisionsTable,
  annualPlanAllocationsTable,
  annualPlanCertificatesTable,
  type AnnualPlanApplication,
  type AnnualPlanRevision,
  type AnnualPlanAllocation,
  type AnnualPlanCertificate,
} from "../db/schema/annual-plans";
import { appendWorkflowEvent, listWorkflowEvents } from "./workflow-events.service";
import {
  reconcileAllocations,
  normalizeMineral,
  computeContentHash,
  diffAllocations,
  type ExistingAllocationLike,
} from "../lib/annual-plan-allocations";
import type {
  CreateApplicationBody,
  PatchApplicationBody,
  AllocationInput,
  ReviewApplicationBody,
  CancelApplicationBody,
} from "../schemas/annual-plan-applications";
import { WorkflowsService } from "./workflows.service";
import { createNotification } from "../lib/notify";
import { advancePastAutoWorkflowSteps } from "../lib/workflow-step-mode";
import {
  authorizeAnnualPlanTransition,
  reviewTransition,
} from "../lib/annual-plan-rbac";
import { notificationTargetFor } from "../lib/annual-plan-notifications";

const ANNUAL_PLAN_MODULE = "annual_plan_application";

type Queryable = Pick<Pool | PoolClient, "query">;

const AGG = "annual_plan_application";
// A company may edit/(re)submit from any of these. `rejected` is recoverable
// (Option 1, AI-332): the review resets current_step=-1 on reject exactly as it
// does on changes_requested, so a rejected plan is re-armable — the company can
// amend and resubmit as a new revision. Keeps the service in sync with the RBAC
// matrix (T3b) and the admin lane model, which already advertise this.
const EDITABLE = new Set(["draft", "changes_requested", "rejected"]);

export class AnnualPlanNotFoundError extends Error {
  code = "NOT_FOUND";
  status = 404;
  constructor() {
    super("Annual plan application not found");
  }
}
export class AnnualPlanForbiddenError extends Error {
  code = "FORBIDDEN";
  status = 403;
  constructor(message = "Not permitted") {
    super(message);
  }
}
export class AnnualPlanConflictError extends Error {
  code = "CONFLICT";
  status = 409;
  constructor(message: string) {
    super(message);
  }
}
export class AnnualPlanStaleVersionError extends Error {
  code = "STALE_VERSION";
  status = 409;
  constructor() {
    super("The application changed since you loaded it. Refresh and retry.");
  }
}
export class AnnualPlanValidationError extends Error {
  code: string;
  status = 422;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface Actor {
  id?: number | null;
  role: string;
  companyId?: number | null;
}

/** Current effective fee for GET — override wins over the last assessment. */
export interface FeeSummary {
  effectiveAmount: string | null;
  currency: string;
  source: "custom_override" | "assessed" | null;
  customAmount: string | null;
  customAmountReason: string | null;
  customAmountSetByUserId: number | null;
  customAmountSetAt: string | null;
  assessedAmount: string | null;
}

export interface ApplicationDetail {
  application: AnnualPlanApplication;
  revisions: AnnualPlanRevision[];
  allocations: AnnualPlanAllocation[];
  events: Awaited<ReturnType<typeof listWorkflowEvents>>;
  payment: null;
  fee: FeeSummary;
  certificate: AnnualPlanCertificate | null;
}

export interface Paginated<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number; hasMore: boolean };
}

// ── Commands ─────────────────────────────────────────────────────────────────

/** Create an application (draft or submit) atomically — all minerals or none. */
export async function createApplication(
  actor: Actor,
  body: CreateApplicationBody,
): Promise<ApplicationDetail> {
  authorizeAnnualPlanTransition(actor, "create");
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await validateConcessionAndMinerals(client, companyId, body.concessionProjectId, body.allocations);

    let appId: string;
    try {
      const ins = await client.query(
        `INSERT INTO annual_plan_applications
           (company_id, concession_project_id, plan_year, review_status, created_by)
         VALUES ($1,$2,$3,'draft',$4) RETURNING id`,
        [companyId, body.concessionProjectId, body.planYear, actorLabel(actor)],
      );
      appId = ins.rows[0].id as string;
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new AnnualPlanConflictError(
          `An active annual plan already exists for project ${body.concessionProjectId}, year ${body.planYear}`,
        );
      }
      throw err;
    }

    await client.query(
      `INSERT INTO annual_plan_drafts (application_id, payload) VALUES ($1, $2::jsonb)`,
      [appId, JSON.stringify({ fullPlan: body.fullPlan ?? {}, allocations: body.allocations })],
    );
    for (const a of body.allocations) {
      await insertAllocation(client, appId, a);
    }
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: appId,
        eventType: "created",
        toStatus: "draft",
        actorType: "user",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
      },
      client,
    );

    if (body.intent === "submit") {
      await submitInternal(client, appId, actor);
    }

    await client.query("COMMIT");
    return getApplicationDetail(actor, appId);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Submit an editable application (draft / changes_requested / rejected) → pending_review. */
export async function submitApplication(
  actor: Actor,
  id: string,
  expectedVersion?: number,
): Promise<ApplicationDetail> {
  authorizeAnnualPlanTransition(actor, "submit");
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const app = await lockOwnApplication(client, id, companyId);
    if (!EDITABLE.has(app.review_status)) {
      throw new AnnualPlanConflictError(`Cannot submit from status '${app.review_status}'`);
    }
    assertVersion(app, expectedVersion);
    await assertConcessionApproved(client, companyId, app.concession_project_id);
    await submitInternal(client, id, actor);
    await client.query("COMMIT");
    return getApplicationDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Edit an editable application (draft/changes_requested/rejected — never a submitted revision). */
export async function patchDraft(
  actor: Actor,
  id: string,
  body: PatchApplicationBody,
): Promise<ApplicationDetail> {
  authorizeAnnualPlanTransition(actor, "edit");
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const app = await lockOwnApplication(client, id, companyId);
    if (!EDITABLE.has(app.review_status)) {
      throw new AnnualPlanConflictError(`Cannot edit from status '${app.review_status}'`);
    }
    assertVersion(app, body.expectedVersion);

    if (body.allocations) {
      await validateConcessionAndMinerals(client, companyId, app.concession_project_id, body.allocations);
      const existingRes = await client.query(
        `SELECT id, mineral_normalized, period_id, active FROM annual_plan_allocations WHERE application_id=$1`,
        [id],
      );
      const existing: ExistingAllocationLike[] = existingRes.rows.map((r) => ({
        id: r.id as string,
        mineralNormalized: r.mineral_normalized as string,
        periodId: r.period_id as string,
        active: r.active as boolean,
      }));
      const rec = reconcileAllocations(existing, body.allocations);
      for (const ins of rec.toInsert) {
        await client.query(
          `INSERT INTO annual_plan_allocations
             (application_id, mineral_normalized, mineral_label, unit, period_id, requested_quantity)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [id, ins.mineralNormalized, ins.mineralLabel, ins.unit, ins.periodId, ins.requestedQuantity],
        );
      }
      for (const up of rec.toUpdate) {
        await client.query(
          `UPDATE annual_plan_allocations
              SET requested_quantity=$2, unit=$3, mineral_label=$4, updated_at=now()
            WHERE id=$1`,
          [up.id, up.requestedQuantity, up.unit, up.mineralLabel],
        );
      }
      if (rec.toDeactivate.length) {
        await client.query(
          `UPDATE annual_plan_allocations SET active=false, updated_at=now() WHERE id = ANY($1::uuid[])`,
          [rec.toDeactivate],
        );
      }
    }

    const payloadPatch: Record<string, unknown> = {};
    if (body.fullPlan !== undefined) payloadPatch.fullPlan = body.fullPlan;
    if (body.allocations !== undefined) payloadPatch.allocations = body.allocations;
    if (Object.keys(payloadPatch).length > 0) {
      await client.query(
        `UPDATE annual_plan_drafts
            SET payload = payload || $2::jsonb, draft_lock_version=draft_lock_version+1, updated_at=now()
          WHERE application_id=$1`,
        [id, JSON.stringify(payloadPatch)],
      );
    }
    await client.query(
      `UPDATE annual_plan_applications
          SET lock_version=lock_version+1, updated_at=now(), updated_by=$2
        WHERE id=$1`,
      [id, actorLabel(actor)],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: "draft_updated",
        actorType: "user",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
      },
      client,
    );

    await client.query("COMMIT");
    return getApplicationDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ── Queries ──────────────────────────────────────────────────────────────────

export async function getApplicationDetail(
  actor: Actor,
  id: string,
): Promise<ApplicationDetail> {
  const rows = await db
    .select()
    .from(annualPlanApplicationsTable)
    .where(eq(annualPlanApplicationsTable.id, id))
    .limit(1);
  const application = rows[0];
  if (!application || application.deletedAt) throw new AnnualPlanNotFoundError();
  // IDOR: a company sees only its own; government (no companyId) is route-gated.
  if (!canRead(actor, application)) throw new AnnualPlanNotFoundError();

  const [revisions, allocations, events, certRows, feeRows] = await Promise.all([
    db
      .select()
      .from(annualPlanRevisionsTable)
      .where(eq(annualPlanRevisionsTable.applicationId, id))
      .orderBy(desc(annualPlanRevisionsTable.revisionNo)),
    db
      .select()
      .from(annualPlanAllocationsTable)
      .where(
        and(
          eq(annualPlanAllocationsTable.applicationId, id),
          eq(annualPlanAllocationsTable.active, true),
        ),
      ),
    listWorkflowEvents(AGG, id),
    db
      .select()
      .from(annualPlanCertificatesTable)
      .where(eq(annualPlanCertificatesTable.applicationId, id))
      .limit(1),
    // Latest fee assessment (the amount actually snapshotted onto a QR). Read
    // path never evaluates the formula — an unconfigured fee must not break GET.
    pool.query(
      `SELECT amount, currency FROM annual_plan_fee_assessments
        WHERE application_id=$1 ORDER BY assessed_at DESC LIMIT 1`,
      [id],
    ),
  ]);

  const certificate = certRows[0] ?? null;
  const assessed = feeRows.rows[0] as { amount: string; currency: string } | undefined;
  const customAmount = application.customAmount ?? null;
  const fee: FeeSummary = {
    effectiveAmount: customAmount ?? assessed?.amount ?? null,
    currency: application.customAmountCurrency ?? assessed?.currency ?? "LAK",
    source: customAmount != null ? "custom_override" : assessed ? "assessed" : null,
    customAmount,
    customAmountReason: application.customAmountReason ?? null,
    customAmountSetByUserId: application.customAmountSetByUserId ?? null,
    customAmountSetAt: application.customAmountSetAt ?? null,
    assessedAmount: assessed?.amount ?? null,
  };
  return { application, revisions, allocations, events, payment: null, fee, certificate };
}

/** One immutable audit-trail entry — a normalized `workflow_events` row. */
export interface AuditEntry {
  id: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorType: string;
  actorUserId: number | null;
  actorRole: string | null;
  comment: string | null;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface AuditTrail {
  applicationId: string;
  companyId: number;
  reviewStatus: string;
  entries: AuditEntry[];
}

/**
 * Full immutable audit history for one application (Stage 3). Every state change
 * and signature is recorded in `workflow_events` with actor id, role, actor type
 * and timestamp; this returns them in occurrence order as an append-only log.
 * Authorised like the detail read — a company sees only its own; a government
 * reviewer (route-gated by `annual_plan.review`) sees any. The log is a
 * projection of immutable rows: it exposes no mutation, so history can never be
 * rewritten through this path.
 */
export async function getAuditTrail(actor: Actor, id: string): Promise<AuditTrail> {
  const rows = await db
    .select()
    .from(annualPlanApplicationsTable)
    .where(eq(annualPlanApplicationsTable.id, id))
    .limit(1);
  const application = rows[0];
  if (!application || application.deletedAt) throw new AnnualPlanNotFoundError();
  if (!canRead(actor, application)) throw new AnnualPlanNotFoundError();

  const events = await listWorkflowEvents(AGG, id);
  return {
    applicationId: id,
    companyId: application.companyId,
    reviewStatus: application.reviewStatus,
    entries: events.map((e) => ({
      id: e.id,
      eventType: e.eventType,
      fromStatus: e.fromStatus ?? null,
      toStatus: e.toStatus ?? null,
      actorType: e.actorType,
      actorUserId: e.actorUserId ?? null,
      actorRole: e.actorRole ?? null,
      comment: e.comment ?? null,
      metadata: (e.metadata as Record<string, unknown>) ?? {},
      occurredAt: e.occurredAt,
    })),
  };
}

export interface SetCustomFeeBody {
  /** null/omitted clears the override and reverts to the computed formula fee. */
  amount?: number | string | null;
  currency?: string | null;
  reason?: string | null;
  expectedVersion?: number;
}

/**
 * Set or clear the authorized fee override on an application (Stage 2). The
 * route enforces the `annual_plan.review` permission; defence-in-depth here
 * rejects any company-scoped actor so a company can never price its own fee.
 * Refused once the fee is paid — the amount on a settled/issued plan is locked.
 * Any still-open (unpaid) QR is expired so the next payment-session reissues at
 * the new amount. Records who + when for audit.
 */
export async function setCustomFeeAmount(
  actor: Actor,
  id: string,
  body: SetCustomFeeBody,
): Promise<ApplicationDetail> {
  authorizeAnnualPlanTransition(actor, "fee_override");

  let amount: string | null = null;
  if (body.amount != null && String(body.amount).trim() !== "") {
    const n = Number(body.amount);
    if (!Number.isFinite(n) || n <= 0) {
      throw new AnnualPlanValidationError(
        "FEE_OVERRIDE_INVALID",
        "Custom fee override amount must be a number greater than zero",
      );
    }
    amount = n.toFixed(2);
  }
  const currency =
    amount != null ? (body.currency?.trim()?.toUpperCase() || "LAK") : null;
  const reason = amount != null ? (body.reason?.trim() || null) : null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query(
      `SELECT * FROM annual_plan_applications WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
      [id],
    );
    const app = res.rows[0];
    if (!app) throw new AnnualPlanNotFoundError();
    assertVersion(app, body.expectedVersion);

    // Locked once money has moved: a verified-paid order or an issued certificate.
    if (app.current_payment_order_id) {
      const ord = await client.query(
        `SELECT status FROM payment_orders WHERE id=$1`,
        [app.current_payment_order_id],
      );
      if (ord.rows[0]?.status === "paid") {
        throw new AnnualPlanConflictError("Fee is already paid and cannot be overridden");
      }
    }

    await client.query(
      `UPDATE annual_plan_applications
          SET custom_amount=$2::numeric, custom_amount_currency=$3, custom_amount_reason=$4,
              custom_amount_set_by_user_id=$5,
              custom_amount_set_at=CASE WHEN $2::numeric IS NULL THEN NULL ELSE now() END,
              lock_version=lock_version+1, updated_at=now(), updated_by=$6
        WHERE id=$1`,
      [id, amount, currency, reason, amount != null ? actor.id ?? null : null, actorLabel(actor)],
    );

    // Invalidate any open (unpaid) QR so the next session reissues at the new
    // amount — never leave a stale QR priced at the old fee.
    if (app.current_payment_order_id) {
      await client.query(
        `UPDATE payment_orders SET status='expired', updated_at=now()
          WHERE id=$1 AND status IN ('created','pending')`,
        [app.current_payment_order_id],
      );
    }

    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: amount != null ? "fee_override_set" : "fee_override_cleared",
        actorType: "user",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        comment: reason,
        metadata: {
          amount,
          currency,
          previousAmount: app.custom_amount ?? null,
        },
      },
      client,
    );

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return getApplicationDetail(actor, id);
}

export async function listMyApplications(
  actor: Actor,
  page = 1,
  pageSize = 20,
): Promise<Paginated<AnnualPlanApplication>> {
  const companyId = requireCompany(actor);
  return listApplications(
    and(
      eq(annualPlanApplicationsTable.companyId, companyId),
      sql`${annualPlanApplicationsTable.deletedAt} IS NULL`,
    ),
    page,
    pageSize,
  );
}

export async function listInbox(
  _actor: Actor,
  page = 1,
  pageSize = 20,
): Promise<Paginated<AnnualPlanApplication>> {
  return listApplications(
    and(
      eq(annualPlanApplicationsTable.reviewStatus, "pending_review"),
      sql`${annualPlanApplicationsTable.deletedAt} IS NULL`,
    ),
    page,
    pageSize,
  );
}

/**
 * Every application across every company, any review status — the reviewer
 * equivalent of listMyApplications. Used by admin's quota-management KPI
 * cards (e.g. "awaiting payment") which need counts beyond the pending_review
 * inbox. Gated by the same annual_plan.review permission as listInbox.
 */
export async function listAllApplications(
  _actor: Actor,
  page = 1,
  pageSize = 100,
): Promise<Paginated<AnnualPlanApplication>> {
  return listApplications(
    and(sql`${annualPlanApplicationsTable.deletedAt} IS NULL`),
    page,
    pageSize,
  );
}

/**
 * DGM review of a pending application. When the application has a workflow
 * assigned, the decision is routed through the configured approval steps:
 *
 *  - approve: advances to the next step; auto steps are skipped; if all steps
 *    pass the application becomes `approved` and allocations are finalised.
 *  - reject / changes_requested: terminates or returns the application and
 *    resets the step cursor so it is re-wired on the next submission.
 *
 * When no workflow is assigned the original single-step behavior is kept.
 * The caller (route) enforces the `annual_plan.review` permission.
 */
export async function reviewApplication(
  actor: Actor,
  id: string,
  body: ReviewApplicationBody,
): Promise<ApplicationDetail> {
  // Class invariant (defence-in-depth over the route's annual_plan.review key):
  // a company user can never review its own plan. reject/request_changes/approve
  // all resolve to the department lane.
  authorizeAnnualPlanTransition(actor, reviewTransition(body.decision));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query(
      `SELECT * FROM annual_plan_applications WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
      [id],
    );
    const app = res.rows[0];
    if (!app) throw new AnnualPlanNotFoundError();
    if (app.review_status !== "pending_review") {
      throw new AnnualPlanConflictError(`Cannot review from status '${app.review_status}'`);
    }
    assertVersion(app, body.expectedVersion);

    const revisionNo = app.current_revision_no as number;

    // ── Workflow-aware approval ────────────────────────────────────────────
    const wfId: number | null = app.workflow_id ?? null;
    const wf = wfId != null ? await WorkflowsService.getById(wfId) : null;

    if (wf) {
      // pendingStep is the step waiting for action (current_step = last completed).
      const pendingStep = ((app.current_step as number | null) ?? -1) + 1;

      // Guard: PAYMENT steps must be advanced by the payment callback (onAnnualPlanPaid),
      // not by a manual approve click. Attempting to approve a payment step via this
      // route would bypass the fee collection entirely.
      const pendingStepDef = wf.steps[pendingStep] as Record<string, any> | undefined;
      const isPendingPaymentStep =
        pendingStepDef?.stepActionType === "PAYMENT" ||
        String(pendingStepDef?.stepType ?? "").toLowerCase() === "check";
      if (isPendingPaymentStep) {
        throw new AnnualPlanConflictError(
          `Step ${pendingStep} is a payment step and must be completed via the payment portal, not a manual approval`,
        );
      }

      // Authorization: only the designated approver role (or super_admin) may act.
      if (!WorkflowsService.canActOnStep(wf, pendingStep, actor.role)) {
        throw new AnnualPlanForbiddenError(
          `Your role (${actor.role}) cannot act on step ${pendingStep} of this workflow`,
        );
      }

      if (body.decision === "approve") {
        // Advance past any trailing auto steps.
        const advance = advancePastAutoWorkflowSteps(wf.steps, pendingStep);

        if (advance.finalized) {
          // All steps complete → approved.
          await client.query(
            `UPDATE annual_plan_allocations
                SET approved_quantity=requested_quantity, updated_at=now()
              WHERE application_id=$1 AND active=true`,
            [id],
          );
          await client.query(
            `UPDATE annual_plan_applications
                SET review_status='approved', current_step=$2,
                    reviewed_at=now(), reviewed_by_user_id=$3, decision_reason=$4,
                    lock_version=lock_version+1, updated_at=now(), updated_by=$5
              WHERE id=$1`,
            [id, pendingStep, actor.id ?? null, body.reason ?? null, actorLabel(actor)],
          );
          await appendWorkflowEvent(
            {
              aggregateType: AGG,
              aggregateId: id,
              eventType: "review_approve",
              fromStatus: "pending_review",
              toStatus: "approved",
              actorType: "user",
              actorUserId: actor.id ?? null,
              actorRole: actor.role,
              comment: body.reason ?? null,
              metadata: { revisionNo, stepIndex: pendingStep },
            },
            client,
          );
          // Notify the company that their plan was approved (non-fatal).
          if (app.company_id) {
            createNotification({
              type: "annual_plan_approved",
              titleLo: "ແຜນໂຄຕ້າປະຈຳປີໄດ້ຮັບການອະນຸມັດ",
              titleEn: "Annual Quota Plan Approved",
              messageLo: "ແຜນໂຄຕ້າປະຈຳປີຂອງທ່ານໄດ້ຮັບການອະນຸມັດແລ້ວ",
              messageEn: "Your annual quota plan has been approved",
              link: `/quota-management/quota-detail?applicationId=${id}`,
              entityId: id,
              recipientCompanyId: app.company_id,
            }).catch((e: Error) =>
              console.warn("[annual-plan] approval notification failed:", e.message),
            );
          }
        } else {
          // Intermediate step approved — stay pending_review, advance cursor.
          const nextIdx = advance.pendingStepIndex as number;
          await client.query(
            `UPDATE annual_plan_applications
                SET current_step=$2, lock_version=lock_version+1, updated_at=now(), updated_by=$3
              WHERE id=$1`,
            [id, pendingStep, actorLabel(actor)],
          );
          await appendWorkflowEvent(
            {
              aggregateType: AGG,
              aggregateId: id,
              eventType: "step_approved",
              fromStatus: "pending_review",
              toStatus: "pending_review",
              actorType: "user",
              actorUserId: actor.id ?? null,
              actorRole: actor.role,
              comment: body.reason ?? null,
              metadata: { revisionNo, stepIndex: pendingStep, nextStepIndex: nextIdx },
            },
            client,
          );

          // Notify the next step's actor (non-fatal).
          // PAYMENT steps → notify the company to pay (not a government approver).
          // All other steps → notify designated approver roles/users.
          try {
            const nextStep = wf.steps[nextIdx] as Record<string, any>;
            const nextIsPayment =
              nextStep["stepActionType"] === "PAYMENT" ||
              String(nextStep["stepType"] ?? "").toLowerCase() === "check";

            if (nextIsPayment) {
              // Company needs to complete payment for the application to proceed.
              if (app.company_id) {
                await createNotification({
                  type: "annual_plan_submitted",
                  titleLo: "ແຜນໂຄຕ້າ — ຕ້ອງການຊຳລະຄ່າທຳນຽມ",
                  titleEn: "Annual Quota Plan — Payment Required",
                  messageLo: `ຄຳຮ້ອງແຜນໂຄຕ້າຂອງທ່ານໄດ້ຜ່ານການອະນຸມັດຂັ້ນຕົ້ນ — ກະລຸນາຊຳລະຄ່າທຳນຽມເພື່ອດຳເນີນການຕໍ່`,
                  messageEn: "Your annual quota plan has been approved — please complete the fee payment to continue",
                  link: `/quota-management/quota-detail?applicationId=${id}`,
                  entityId: id,
                  recipientCompanyId: app.company_id,
                });
              }
            } else {
              const roles = WorkflowsService.approverRolesForStep(wf, nextIdx);
              const notifPayload = {
                type: "annual_plan_submitted",
                titleLo: "ຄຳຮ້ອງແຜນໂຄຕ້າ — ຕ້ອງການອະນຸມັດ",
                titleEn: "Annual Quota Plan — Action Required",
                messageLo: `ຄຳຮ້ອງໄດ້ຮັບການອະນຸມັດຂັ້ນຕອນທີ ${pendingStep} — ລໍຖ້າຂັ້ນຕອນ: ${nextStep["name"] ?? nextIdx + 1}`,
                messageEn: `Step ${pendingStep} approved — waiting on step: ${nextStep["name"] ?? nextIdx + 1}`,
                link: `/annual-plan-review?open=${id}`,
                entityId: id,
              };
              await Promise.allSettled([
                ...roles.map((role: string) =>
                  createNotification({ ...notifPayload, recipientRole: role }),
                ),
                ...(Array.isArray(nextStep["approverUserIds"]) ? nextStep["approverUserIds"] : []).map(
                  (uid: string | number) =>
                    createNotification({ ...notifPayload, recipientUserIds: [Number(uid)] }),
                ),
              ]);
            }
          } catch (notifErr) {
            console.warn("[annual-plan] step notification failed:", (notifErr as Error).message);
          }
        }
      } else {
        // reject or changes_requested — same as before; reset step cursor.
        const newStatus = body.decision === "reject" ? "rejected" : "changes_requested";
        await client.query(
          `INSERT INTO annual_plan_reviews
             (application_id, revision_no, decision, reason, field_annotations, reviewer_user_id, reviewer_department)
           VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
          [
            id,
            revisionNo,
            body.decision,
            body.reason ?? null,
            body.fieldAnnotations ? JSON.stringify(body.fieldAnnotations) : null,
            actor.id ?? null,
            actor.role,
          ],
        );
        await client.query(
          `UPDATE annual_plan_applications
              SET review_status=$2, current_step=-1,
                  reviewed_at=now(), reviewed_by_user_id=$3, decision_reason=$4,
                  lock_version=lock_version+1, updated_at=now(), updated_by=$5
            WHERE id=$1`,
          [id, newStatus, actor.id ?? null, body.reason ?? null, actorLabel(actor)],
        );
        await appendWorkflowEvent(
          {
            aggregateType: AGG,
            aggregateId: id,
            eventType: `review_${body.decision}`,
            fromStatus: "pending_review",
            toStatus: newStatus,
            actorType: "user",
            actorUserId: actor.id ?? null,
            actorRole: actor.role,
            comment: body.reason ?? null,
            metadata: { revisionNo, stepIndex: pendingStep },
          },
          client,
        );
        // Notify the company of the negative decision (configurable target).
        notifyCompanyReviewDecision(body.decision, app, id, body.reason ?? null);
      }

      await client.query("COMMIT");
      return getApplicationDetail(actor, id);
    }

    // ── Fallback: no workflow assigned — original single-step behavior ─────
    const newStatus =
      body.decision === "approve"
        ? "approved"
        : body.decision === "reject"
          ? "rejected"
          : "changes_requested";

    if (body.decision === "approve") {
      await client.query(
        `UPDATE annual_plan_allocations
            SET approved_quantity=requested_quantity, updated_at=now()
          WHERE application_id=$1 AND active=true`,
        [id],
      );
    }

    await client.query(
      `INSERT INTO annual_plan_reviews
         (application_id, revision_no, decision, reason, field_annotations, reviewer_user_id, reviewer_department)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
      [
        id,
        revisionNo,
        body.decision,
        body.reason ?? null,
        body.fieldAnnotations ? JSON.stringify(body.fieldAnnotations) : null,
        actor.id ?? null,
        actor.role,
      ],
    );
    await client.query(
      `UPDATE annual_plan_applications
          SET review_status=$2, reviewed_at=now(), reviewed_by_user_id=$3, decision_reason=$4,
              lock_version=lock_version+1, updated_at=now(), updated_by=$5
        WHERE id=$1`,
      [id, newStatus, actor.id ?? null, body.reason ?? null, actorLabel(actor)],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: `review_${body.decision}`,
        fromStatus: "pending_review",
        toStatus: newStatus,
        actorType: "user",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        comment: body.reason ?? null,
        metadata: { revisionNo },
      },
      client,
    );
    // Notify the company on a negative decision (configurable target).
    if (body.decision !== "approve") {
      notifyCompanyReviewDecision(body.decision, app, id, body.reason ?? null);
    }
    await client.query("COMMIT");
    return getApplicationDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Company resubmit — from `changes_requested` or `rejected` → new revision + diff. */
export async function resubmitApplication(
  actor: Actor,
  id: string,
  expectedVersion?: number,
): Promise<ApplicationDetail> {
  authorizeAnnualPlanTransition(actor, "resubmit");
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const app = await lockOwnApplication(client, id, companyId);
    // T3a (changes_requested) and T3b (rejected) are both recoverable — a
    // rejected plan is re-armable, matching the RBAC matrix + admin lane model.
    if (app.review_status !== "changes_requested" && app.review_status !== "rejected") {
      throw new AnnualPlanConflictError(
        `Resubmit is only allowed from 'changes_requested' or 'rejected' (current '${app.review_status}')`,
      );
    }
    assertVersion(app, expectedVersion);
    await assertConcessionApproved(client, companyId, app.concession_project_id);
    await submitInternal(client, id, actor);
    await client.query("COMMIT");
    return getApplicationDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Company cancel — pre-paid states only, terminal `cancelled`. A verified-paid
 * plan can't be cancelled by the company (refund/revocation is a government
 * operation) → 422 BUSINESS_RULE_VIOLATION.
 */
export async function cancelApplication(
  actor: Actor,
  id: string,
  body: CancelApplicationBody,
): Promise<ApplicationDetail> {
  authorizeAnnualPlanTransition(actor, "cancel");
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const app = await lockOwnApplication(client, id, companyId);
    // `cancelled` is the only terminal company state. `rejected` is recoverable
    // (Option 1) — a company may still walk away from a rejected plan → cancelled.
    if (app.review_status === "cancelled") {
      throw new AnnualPlanConflictError(`Application is already ${app.review_status}`);
    }
    assertVersion(app, body.expectedVersion);

    if (app.current_payment_order_id) {
      const pay = await client.query(
        `SELECT status FROM payment_orders WHERE id=$1`,
        [app.current_payment_order_id],
      );
      if (pay.rows[0]?.status === "paid") {
        throw new AnnualPlanValidationError(
          "BUSINESS_RULE_VIOLATION",
          "A paid annual plan cannot be cancelled; refund/revocation is a government operation",
        );
      }
    }

    await client.query(
      `UPDATE annual_plan_applications
          SET review_status='cancelled', cancelled_at=now(), cancelled_by_user_id=$2,
              decision_reason=$3, lock_version=lock_version+1, updated_at=now(), updated_by=$4
        WHERE id=$1`,
      [id, actor.id ?? null, body.reason, actorLabel(actor)],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: "cancelled",
        fromStatus: app.review_status,
        toStatus: "cancelled",
        actorType: "user",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        comment: body.reason,
      },
      client,
    );
    await client.query("COMMIT");
    return getApplicationDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ── Internals ────────────────────────────────────────────────────────────────

async function submitInternal(client: Queryable, appId: string, actor: Actor): Promise<number> {
  const appRes = await client.query(
    `SELECT * FROM annual_plan_applications WHERE id=$1 FOR UPDATE`,
    [appId],
  );
  const app = appRes.rows[0];
  if (!app) throw new AnnualPlanNotFoundError();

  const draftRes = await client.query(
    `SELECT payload FROM annual_plan_drafts WHERE application_id=$1`,
    [appId],
  );
  const allocRes = await client.query(
    `SELECT id, mineral_normalized, mineral_label, unit, period_id, requested_quantity
       FROM annual_plan_allocations WHERE application_id=$1 AND active=true ORDER BY created_at`,
    [appId],
  );
  if (allocRes.rows.length === 0) {
    throw new AnnualPlanValidationError(
      "ANNUAL_PLAN_NO_ALLOCATIONS",
      "At least one allocation is required to submit",
    );
  }

  const revisionNo = (app.current_revision_no ?? 0) + 1;
  const snapshot = {
    fullPlan: draftRes.rows[0]?.payload?.fullPlan ?? {},
    allocations: allocRes.rows,
  };
  const contentHash = computeContentHash(snapshot);

  // Field-level change summary vs the previous revision (reviewer diff).
  let changedFields: unknown = null;
  if (revisionNo > 1) {
    const prevRev = await client.query(
      `SELECT snapshot FROM annual_plan_revisions WHERE application_id=$1 AND revision_no=$2`,
      [appId, revisionNo - 1],
    );
    const prevAllocs = (prevRev.rows[0]?.snapshot?.allocations ?? []) as Array<{
      mineral_normalized: string;
      period_id: string;
      requested_quantity: string | number;
    }>;
    changedFields = diffAllocations(prevAllocs, allocRes.rows as typeof prevAllocs);
  }

  await client.query(
    `INSERT INTO annual_plan_revisions
       (application_id, revision_no, snapshot, content_hash, changed_fields, submitted_by_user_id)
     VALUES ($1,$2,$3::jsonb,$4,$5::jsonb,$6)`,
    [
      appId,
      revisionNo,
      JSON.stringify(snapshot),
      contentHash,
      changedFields ? JSON.stringify(changedFields) : null,
      actor.id ?? null,
    ],
  );
  await client.query(
    `UPDATE annual_plan_applications
        SET review_status='pending_review', current_revision_no=$2, submitted_at=now(),
            submitted_by_user_id=$3, lock_version=lock_version+1, updated_at=now(), updated_by=$4
      WHERE id=$1`,
    [appId, revisionNo, actor.id ?? null, actorLabel(actor)],
  );
  await appendWorkflowEvent(
    {
      aggregateType: AGG,
      aggregateId: appId,
      eventType: "submitted",
      fromStatus: app.review_status,
      toStatus: "pending_review",
      actorType: "user",
      actorUserId: actor.id ?? null,
      actorRole: actor.role,
      metadata: { revisionNo },
    },
    client,
  );

  // ── Workflow assignment & first-step notification ──────────────────
  // Always re-arm the workflow cursor on every submission (including resubmit
  // after changes_requested — step was reset to -1 on reject/changes, so
  // reviewers need a fresh notification). Non-fatal: failure must not roll
  // back the underlying submission.
  try {
    // Use the already-assigned workflow if present, otherwise discover by module.
    const wf = app.workflow_id
      ? await WorkflowsService.getById(app.workflow_id as number)
      : await WorkflowsService.getForModule(ANNUAL_PLAN_MODULE);

    if (wf && wf.steps.length > 0) {
      // Step 0 is always the "creator" step — mark it as completed.
      const creatorIdx = 0;
      const autoAdvance = advancePastAutoWorkflowSteps(wf.steps, creatorIdx);
      await client.query(
        `UPDATE annual_plan_applications SET workflow_id=$2, current_step=$3 WHERE id=$1`,
        [appId, wf.id, creatorIdx],
      );

      // Notify the first manual approver step.
      const firstManualIdx = autoAdvance.finalized ? null : (autoAdvance.pendingStepIndex ?? null);
      if (firstManualIdx != null) {
        const step = wf.steps[firstManualIdx] as Record<string, any>;
        const roles = WorkflowsService.approverRolesForStep(wf, firstManualIdx);
        const notifPayload = {
          type: "annual_plan_submitted",
          titleLo: "ມີຄຳຮ້ອງແຜນໂຄຕ້າປະຈຳປີໃໝ່",
          titleEn: "New Annual Quota Plan Request",
          messageLo: `ຄຳຮ້ອງແຜນໂຄຕ້າ — ຂັ້ນຕອນ: ${step["name"] ?? "ອະນຸມັດ"}`,
          messageEn: `Annual quota plan submitted — step: ${step["name"] ?? "Approval"}`,
          link: `/annual-plan-review?open=${appId}`,
          entityId: appId,
        };
        await Promise.allSettled([
          // Notify by role (all users with matching canonical role).
          ...roles.map((role: string) =>
            createNotification({ ...notifPayload, recipientRole: role }),
          ),
          // Also notify named approver users if the step lists them explicitly.
          ...(Array.isArray(step["approverUserIds"]) ? step["approverUserIds"] : []).map(
            (uid: string | number) =>
              createNotification({ ...notifPayload, recipientUserIds: [Number(uid)] }),
          ),
        ]);
      }
    }
  } catch (wfErr) {
    // Non-fatal — workflow wiring must not break submission.
    console.warn("[annual-plan] workflow wiring failed:", (wfErr as Error).message);
  }

  return revisionNo;
}

async function insertAllocation(client: Queryable, appId: string, a: AllocationInput): Promise<void> {
  await client.query(
    `INSERT INTO annual_plan_allocations
       (application_id, mineral_normalized, mineral_label, unit, period_id, requested_quantity)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [appId, normalizeMineral(a.mineral), a.mineral, a.unit, a.periodId, String(a.requestedQuantity)],
  );
}

async function listApplications(
  where: ReturnType<typeof and>,
  page: number,
  pageSize: number,
): Promise<Paginated<AnnualPlanApplication>> {
  const size = Math.min(Math.max(1, pageSize), 100);
  const p = Math.max(1, page);
  const offset = (p - 1) * size;

  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(annualPlanApplicationsTable)
      .where(where)
      .orderBy(desc(annualPlanApplicationsTable.createdAt))
      .limit(size)
      .offset(offset),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(annualPlanApplicationsTable)
      .where(where),
  ]);
  const total = countRows[0]?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / size));
  return {
    data: rows,
    pagination: { page: p, pageSize: size, total, totalPages, hasMore: p < totalPages },
  };
}

async function lockOwnApplication(
  client: Queryable,
  id: string,
  companyId: number,
): Promise<Record<string, any>> {
  const res = await client.query(
    `SELECT * FROM annual_plan_applications WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
    [id],
  );
  const app = res.rows[0];
  // Unknown OR foreign → 404 (never reveal another company's application).
  if (!app || app.company_id !== companyId) throw new AnnualPlanNotFoundError();
  return app;
}

async function validateConcessionAndMinerals(
  client: Queryable,
  companyId: number,
  concessionProjectId: number,
  allocations: AllocationInput[],
): Promise<void> {
  const res = await client.query(
    `SELECT company_id, approval_status, minerals_allowed
       FROM concession_projects WHERE id=$1`,
    [concessionProjectId],
  );
  const cp = res.rows[0];
  if (!cp || cp.company_id !== companyId) {
    throw new AnnualPlanValidationError(
      "ANNUAL_PLAN_CONCESSION_INVALID",
      "Concession project not found or not owned by your company",
    );
  }
  if (cp.approval_status !== "approved") {
    throw new AnnualPlanValidationError(
      "ANNUAL_PLAN_CONCESSION_NOT_APPROVED",
      "Concession project is not approved/active",
    );
  }
  const allowed = extractAllowedMinerals(cp.minerals_allowed);
  if (allowed.size > 0) {
    for (const a of allocations) {
      if (!allowed.has(mineralAllowKey(a.mineral))) {
        throw new AnnualPlanValidationError(
          "ANNUAL_PLAN_MINERAL_NOT_ALLOWED",
          `Mineral '${a.mineral}' is not allowed on this concession`,
        );
      }
    }
  }
}

// Lao mineral names are written with or without the generic "ແຮ່" (ore) prefix:
// a concession commonly stores "ແຮ່ເຫຼັກ" while a plan references "ເຫຼັກ". They
// are the same mineral, so collapse the prefix before comparing the allow-list.
function mineralAllowKey(name: string): string {
  return normalizeMineral(name)
    .toLowerCase()
    .replace(/^ແຮ່\s*/u, "");
}

async function assertConcessionApproved(
  client: Queryable,
  companyId: number,
  concessionProjectId: number,
): Promise<void> {
  const res = await client.query(
    `SELECT company_id, approval_status FROM concession_projects WHERE id=$1`,
    [concessionProjectId],
  );
  const cp = res.rows[0];
  if (!cp || cp.company_id !== companyId || cp.approval_status !== "approved") {
    throw new AnnualPlanValidationError(
      "ANNUAL_PLAN_CONCESSION_INVALID",
      "Concession project is no longer valid for submission",
    );
  }
}

function extractAllowedMinerals(raw: unknown): Set<string> {
  const out = new Set<string>();
  if (!Array.isArray(raw)) return out;
  for (const item of raw) {
    const name =
      typeof item === "string"
        ? item
        : item && typeof item === "object"
          ? String((item as any).name ?? (item as any).mineral ?? (item as any).nameLao ?? "")
          : "";
    const norm = mineralAllowKey(name);
    if (norm) out.add(norm);
  }
  return out;
}

function requireCompany(actor: Actor): number {
  if (actor.companyId == null) {
    throw new AnnualPlanForbiddenError("This action is for company users only");
  }
  return actor.companyId;
}

function canRead(actor: Actor, application: AnnualPlanApplication): boolean {
  // Government users (no companyId) are gated by permission at the route.
  if (actor.companyId == null) return true;
  return actor.companyId === application.companyId;
}

function assertVersion(app: Record<string, any>, expectedVersion?: number): void {
  if (expectedVersion !== undefined && app.lock_version !== expectedVersion) {
    throw new AnnualPlanStaleVersionError();
  }
}

function actorLabel(actor: Actor): string {
  return actor.id != null ? `user:${actor.id}` : actor.role;
}

/**
 * Notify the company of a negative review decision (reject / request-revision),
 * per the configurable per-transition target map. Previously the company was
 * only notified on approval; Stage 3 requires the relevant party be notified on
 * EVERY transition. Best-effort + non-fatal — never blocks or breaks the review.
 */
function notifyCompanyReviewDecision(
  decision: "reject" | "request_changes",
  app: { company_id?: number | null },
  id: string,
  reason?: string | null,
): void {
  const eventKey = decision === "reject" ? "review_reject" : "review_changes_requested";
  const target = notificationTargetFor(eventKey);
  if (!target || target.audience !== "company" || !app.company_id) return;
  const isReject = decision === "reject";
  const suffixLo = reason ? `: ${reason}` : "";
  const suffixEn = reason ? `: ${reason}` : "";
  createNotification({
    type: target.type,
    titleLo: isReject ? "ແຜນໂຄຕ້າຖືກປະຕິເສດ" : "ແຜນໂຄຕ້າ — ຕ້ອງການແກ້ໄຂ",
    titleEn: isReject
      ? "Annual Quota Plan Rejected"
      : "Annual Quota Plan — Revision Requested",
    messageLo: (isReject
      ? "ຄຳຮ້ອງແຜນໂຄຕ້າຂອງທ່ານຖືກປະຕິເສດ"
      : "ຄຳຮ້ອງແຜນໂຄຕ້າຂອງທ່ານຕ້ອງການການແກ້ໄຂ") + suffixLo,
    messageEn: (isReject
      ? "Your annual quota plan was rejected"
      : "Your annual quota plan needs revision") + suffixEn,
    link: `/quota-management/quota-detail?applicationId=${id}`,
    entityId: id,
    recipientCompanyId: app.company_id,
  }).catch((e: Error) =>
    console.warn("[annual-plan] decision notification failed:", e.message),
  );
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === "23505"
  );
}
