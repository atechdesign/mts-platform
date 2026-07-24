import { db, pool } from "../db";
import {
  quotaPlansTable,
  quotaSalesTable,
  quotaConsumptionLogTable,
  quotaFinesTable,
  quotaApprovalRecordsTable,
} from "../db/schema";
import { createNotification } from "../lib/notify";
import { WorkflowsService } from "./workflows.service";
import { ApprovalRecordsService } from "./approval-records.service";
import {
  stripServerManagedQuotaFields,
  type SubmitQuotaPlanInput,
  type SubmitQuotaSaleInput,
} from "../schemas/quota-requests";

/**
 * Best-effort in-app notification. Delegates to the unified notification core
 * (src/lib/notify.ts) which writes the inbox row AND fires a OneSignal push to
 * the resolved recipients. Kept as a thin local wrapper so the existing call
 * sites in this service stay unchanged.
 */
async function notify(args: {
  type: string;
  titleLo: string;
  titleEn: string;
  messageLo: string;
  messageEn: string;
  recipientRole?: string | null;
  recipientEmail?: string | null;
  link?: string;
  actorName?: string;
  entityId?: number | string;
}) {
  await createNotification(args);
}

async function refreshQuotaPlanBalance(quotaPlanId: number | null | undefined) {
  if (!quotaPlanId) return;
  await pool.query(
    `WITH consumed AS (
       SELECT COALESCE(SUM(qty_total::numeric), 0) AS total
         FROM quota_sales
        WHERE quota_plan_id = $1
          AND COALESCE(approval_status, 'approved') = 'approved'
     )
     UPDATE quota_plans qp
        SET quantity_consumed = (SELECT total FROM consumed),
            quantity_remaining = COALESCE(qp.plan_amount::numeric, 0) - (
              SELECT total FROM consumed
            ),
            status = CASE
              WHEN (SELECT total FROM consumed) >= COALESCE(qp.plan_amount::numeric, 0)
               AND COALESCE(qp.plan_amount::numeric, 0) > 0
              THEN 'exhausted'
              WHEN qp.status = 'rolled_over'
              THEN 'rolled_over'
              ELSE 'active'
            END
      WHERE qp.id = $1`,
    [quotaPlanId],
  );
}

async function logApprovedQuotaSaleUsage(sale: Record<string, any>) {
  const quotaPlanId = Number(sale.quotaPlanId ?? sale.quota_plan_id);
  const quotaSaleId = Number(sale.id);
  if (!Number.isFinite(quotaPlanId) || quotaPlanId <= 0) return;
  const quantity =
    Number(sale.qtyTotal ?? sale.qty_total) ||
    (Number(sale.qtyExport ?? sale.qty_export) || 0) +
      (Number(sale.qtyDomestic ?? sale.qty_domestic) || 0);
  await refreshQuotaPlanBalance(quotaPlanId);
  try {
    const balance = await pool.query(
      `SELECT quantity_remaining FROM quota_plans WHERE id = $1`,
      [quotaPlanId],
    );
    await pool.query(
      `INSERT INTO quota_consumption_log
         (quota_plan_id, quota_sale_id, action, quantity, balance_after, note)
       VALUES ($1, $2, 'sale_allocate', $3, $4, $5)`,
      [
        quotaPlanId,
        Number.isFinite(quotaSaleId) ? quotaSaleId : null,
        quantity,
        balance.rows[0]?.quantity_remaining ?? null,
        `Approved quota_sales.id=${sale.id ?? "?"} via workflow`,
      ],
    );
  } catch (err) {
    console.warn(
      "[quotas] approved sale consumption log failed:",
      (err as Error).message,
    );
  }
}
import { alias } from "drizzle-orm/pg-core";
import {
  eq,
  and,
  or,
  ilike,
  desc,
  asc,
  sql,
  isNotNull,
  type SQL,
} from "drizzle-orm";
import {
  paginate,
  type PaginatedResult,
  type PaginationParams,
} from "../lib/pagination";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { advancePastAutoWorkflowSteps } from "../lib/workflow-step-mode";

const PLAN_SORTABLE = {
  createdAt: quotaPlansTable.createdAt,
  year: quotaPlansTable.year,
  companyName: quotaPlansTable.companyName,
  tin: quotaPlansTable.tin,
} as const;

const SALE_SORTABLE = {
  year: quotaSalesTable.year,
  companyName: quotaSalesTable.companyName,
  tin: quotaSalesTable.tin,
} as const;

export const QUOTA_PLAN_SORTABLE = Object.keys(
  PLAN_SORTABLE,
) as (keyof typeof PLAN_SORTABLE)[];
export const QUOTA_SALE_SORTABLE = Object.keys(
  SALE_SORTABLE,
) as (keyof typeof SALE_SORTABLE)[];

function buildQuotaFinalApprovalPatch(
  recordType: "quota_plan" | "quota_sale",
  existing: Record<string, any>,
  actor: { userId?: number },
): Record<string, any> {
  const patch: Record<string, any> = {
    approvalStatus: "approved",
    approvedByUserId: actor.userId ?? null,
    approvedAt: new Date(),
  };
  if (recordType === "quota_plan") {
    patch.status = "active";
    if (
      existing.quantityRemaining == null ||
      Number(existing.quantityRemaining) === 0
    ) {
      patch.quantityRemaining = existing.planAmount;
    }
  }
  return patch;
}

async function appendAutoQuotaApprovalRecords(
  args: {
    recordType: "quota_plan" | "quota_sale";
    recordId: number;
    workflow: { id?: number | null; steps?: Array<Record<string, any>> };
    autoStepIndexes: number[];
  },
  tx: any,
) {
  for (const autoStepIndex of args.autoStepIndexes) {
    const step = args.workflow.steps?.[autoStepIndex];
    await ApprovalRecordsService.append(
      {
        recordType: args.recordType,
        recordId: args.recordId,
        workflowId: args.workflow.id ?? null,
        stepIndex: autoStepIndex,
        stepName: step?.name ?? null,
        action: "approve",
        actorUserId: null,
        actorRole: "system",
        actorName: "System",
        comment: "Auto-approved workflow step",
      },
      tx,
    );
  }
}

interface QuotaFilters extends PaginationParams {
  year?: number;
  tin?: string;
  approvalStatus?: string;
  companyId?: number;
}

function buildPlanWhere(filters: QuotaFilters): SQL | undefined {
  const conds: SQL[] = [];
  if (filters.year) conds.push(eq(quotaPlansTable.year, filters.year));
  if (filters.tin) conds.push(eq(quotaPlansTable.tin, filters.tin));
  if (filters.approvalStatus)
    conds.push(eq(quotaPlansTable.approvalStatus, filters.approvalStatus));
  if (filters.companyId)
    conds.push(eq(quotaPlansTable.companyId, filters.companyId));
  if (filters.search) {
    const s = `%${filters.search}%`;
    const orClause = or(
      ilike(quotaPlansTable.tin, s),
      ilike(quotaPlansTable.companyName, s),
    );
    if (orClause) conds.push(orClause);
  }
  if (conds.length === 0) return undefined;
  if (conds.length === 1) return conds[0];
  return and(...conds);
}

function buildSaleWhere(filters: QuotaFilters): SQL | undefined {
  const conds: SQL[] = [];
  if (filters.year) conds.push(eq(quotaSalesTable.year, filters.year));
  if (filters.tin) conds.push(eq(quotaSalesTable.tin, filters.tin));
  if (filters.approvalStatus)
    conds.push(eq(quotaSalesTable.approvalStatus, filters.approvalStatus));
  if (filters.companyId)
    conds.push(eq(quotaSalesTable.companyId, filters.companyId));
  if (filters.search) {
    const s = `%${filters.search}%`;
    const orClause = or(
      ilike(quotaSalesTable.tin, s),
      ilike(quotaSalesTable.companyName, s),
    );
    if (orClause) conds.push(orClause);
  }
  if (conds.length === 0) return undefined;
  if (conds.length === 1) return conds[0];
  return and(...conds);
}

export class QuotasDbService {
  static async listPlans(
    filters: QuotaFilters,
  ): Promise<PaginatedResult<typeof quotaPlansTable.$inferSelect>> {
    const where = buildPlanWhere(filters);
    const sortKey = (filters.sort ?? "createdAt") as keyof typeof PLAN_SORTABLE;
    const sortCol = PLAN_SORTABLE[sortKey] ?? quotaPlansTable.createdAt;
    const orderClause = filters.order === "asc" ? asc(sortCol) : desc(sortCol);

    const dataQuery = where
      ? db.select().from(quotaPlansTable).where(where).orderBy(orderClause)
      : db.select().from(quotaPlansTable).orderBy(orderClause);

    const countQuery = where
      ? db
          .select({ count: sql<number>`count(*)::int` })
          .from(quotaPlansTable)
          .where(where)
      : db
          .select({ count: sql<number>`count(*)::int` })
          .from(quotaPlansTable);

    return paginate(dataQuery, countQuery, filters, {
      tag: CACHE_TAGS.QUOTAS,
      keyPrefix: "quota-plans",
      ttl: 60,
      filterKey: JSON.stringify({
        year: filters.year ?? null,
        tin: filters.tin ?? null,
        approvalStatus: filters.approvalStatus ?? null,
        companyId: filters.companyId ?? null,
      }),
    });
  }

  static async listSales(
    filters: QuotaFilters,
  ): Promise<PaginatedResult<typeof quotaSalesTable.$inferSelect>> {
    const where = buildSaleWhere(filters);
    const sortKey = (filters.sort ?? "year") as keyof typeof SALE_SORTABLE;
    const sortCol = SALE_SORTABLE[sortKey] ?? quotaSalesTable.year;
    const orderClause = filters.order === "asc" ? asc(sortCol) : desc(sortCol);

    const dataQuery = where
      ? db.select().from(quotaSalesTable).where(where).orderBy(orderClause)
      : db.select().from(quotaSalesTable).orderBy(orderClause);

    const countQuery = where
      ? db
          .select({ count: sql<number>`count(*)::int` })
          .from(quotaSalesTable)
          .where(where)
      : db
          .select({ count: sql<number>`count(*)::int` })
          .from(quotaSalesTable);

    return paginate(dataQuery, countQuery, filters, {
      tag: CACHE_TAGS.QUOTA_SALES,
      keyPrefix: "quota-sales",
      ttl: 60,
      filterKey: JSON.stringify({
        year: filters.year ?? null,
        tin: filters.tin ?? null,
        approvalStatus: filters.approvalStatus ?? null,
        companyId: filters.companyId ?? null,
      }),
    });
  }

  /**
   * Legacy unpaginated variants — kept for callers (e.g. import scripts,
   * cross-service reads) that need the full set. Prefer listPlans/listSales
   * for HTTP endpoints.
   */
  static async getPlans(params?: {
    search?: string;
    year?: number;
    tin?: string;
  }) {
    let query: any = db.select().from(quotaPlansTable);
    const conditions: any[] = [];

    if (params?.year) conditions.push(eq(quotaPlansTable.year, params.year));
    if (params?.tin) conditions.push(eq(quotaPlansTable.tin, params.tin));
    if (params?.search) {
      conditions.push(
        or(
          ilike(quotaPlansTable.tin, `%${params.search}%`),
          ilike(quotaPlansTable.companyName, `%${params.search}%`),
        ),
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    return await query;
  }

  static async getSales(params?: {
    search?: string;
    year?: number;
    tin?: string;
  }) {
    let query: any = db.select().from(quotaSalesTable);
    const conditions: any[] = [];

    if (params?.year) conditions.push(eq(quotaSalesTable.year, params.year));
    if (params?.tin) conditions.push(eq(quotaSalesTable.tin, params.tin));
    if (params?.search) {
      conditions.push(
        or(
          ilike(quotaSalesTable.tin, `%${params.search}%`),
          ilike(quotaSalesTable.companyName, `%${params.search}%`),
        ),
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    return await query;
  }

  static async createPlan(data: any) {
    const result = await db
      .insert(quotaPlansTable)
      .values(data)
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTAS);
    return result[0];
  }

  static async updatePlan(id: number, data: any) {
    const result = await db
      .update(quotaPlansTable)
      .set(data)
      .where(eq(quotaPlansTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTAS);
    return result[0];
  }

  /**
   * Delete a quota_plans row. The FK from quota_sales.quota_plan_id
   * is RESTRICT by default in our schema, so we sweep the child
   * sales rows first to avoid a constraint error. Both deletes run
   * inside a single transaction so a partial wipe is impossible.
   */
  static async deletePlan(id: number) {
    return await db.transaction(async (tx) => {
      await tx
        .delete(quotaSalesTable)
        .where(eq(quotaSalesTable.quotaPlanId, id));
      const result = await tx
        .delete(quotaPlansTable)
        .where(eq(quotaPlansTable.id, id))
        .returning();
      await cache.invalidate(CACHE_TAGS.QUOTAS);
      await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
      return result[0];
    });
  }

  static async createSale(data: any) {
    const result = await db
      .insert(quotaSalesTable)
      .values(data)
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
    return result[0];
  }

  static async updateSale(id: number, data: any) {
    const result = await db
      .update(quotaSalesTable)
      .set(data)
      .where(eq(quotaSalesTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
    return result[0];
  }

  static async deleteSale(id: number) {
    const result = await db
      .delete(quotaSalesTable)
      .where(eq(quotaSalesTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
    return result[0];
  }

  /**
   * Roll over the remaining balance of a parent quota_plan into a NEW child
   * quota_plan. Performed inside a single DB transaction so the four
   * mutations (sweep parent / create child / two consumption logs) either
   * all succeed or all roll back.
   *
   * Throws:
   *  - "Parent quota plan not found"
   *  - "Parent already rolled over"
   *  - "Nothing to roll over" (remaining ≤ 0)
   *  - "Invalid target half"
   */
  static async rolloverPlan(
    parentId: number,
    opts: {
      targetYear?: number;
      targetHalf?: "h1" | "h2" | "full";
      note?: string;
      actorUserId?: number;
    } = {},
  ) {
    return await db.transaction(async (tx) => {
      // Row-level lock on the parent BEFORE we read its state. Without
      // this, two concurrent rolloverPlan() calls against the same parent
      // both read status='active', both pass the ALREADY_ROLLED_OVER
      // check, both insert a child row → parent ends up with two children.
      // The partial unique index on parent_quota_id is a backstop, but
      // pessimistic locking gives a clean error instead of an integrity
      // violation. `parentId` is bound as a parameter via the sql tagged
      // template — no string interpolation into raw SQL.
      await tx.execute(
        sql`SELECT id FROM ${sql.identifier("quota_plans")} WHERE id = ${parentId} FOR UPDATE`,
      );

      const [parent] = await tx
        .select()
        .from(quotaPlansTable)
        .where(eq(quotaPlansTable.id, parentId))
        .limit(1);

      if (!parent) {
        const err: any = new Error("Parent quota plan not found");
        err.code = "PARENT_NOT_FOUND";
        throw err;
      }
      if (parent.status === "rolled_over") {
        const err: any = new Error("Parent already rolled over");
        err.code = "ALREADY_ROLLED_OVER";
        throw err;
      }

      const remaining = Number(parent.quantityRemaining ?? 0);
      if (!Number.isFinite(remaining) || remaining <= 0) {
        const err: any = new Error("Nothing to roll over (remaining ≤ 0)");
        err.code = "NO_BALANCE";
        throw err;
      }

      const targetHalf = opts.targetHalf ?? "full";
      if (!["h1", "h2", "full"].includes(targetHalf)) {
        const err: any = new Error("Invalid target half");
        err.code = "INVALID_HALF";
        throw err;
      }
      const targetYear = opts.targetYear ?? (parent.year ?? 0) + 1;

      const remainingStr = remaining.toString();

      const [child] = await tx
        .insert(quotaPlansTable)
        .values({
          companyId: parent.companyId,
          year: targetYear,
          tin: parent.tin,
          seqNo: parent.seqNo,
          companyName: parent.companyName,
          concessionArea: parent.concessionArea,
          mineralType: parent.mineralType,
          agreementNo: parent.agreementNo,
          agreementDate: parent.agreementDate,
          certNo: parent.certNo,
          certDate: parent.certDate,
          unit: parent.unit,
          planAmount: remainingStr,
          quantityConsumed: "0",
          quantityRemaining: remainingStr,
          sourceYear: parent.sourceYear ?? parent.year,
          parentQuotaId: parent.id,
          half: targetHalf,
          status: "active",
          note:
            opts.note != null
              ? `[rollover from id=${parent.id}] ${opts.note}`
              : `[rollover from id=${parent.id}]`,
        })
        .returning();

      await tx
        .update(quotaPlansTable)
        .set({
          status: "rolled_over",
          quantityRemaining: "0",
        })
        .where(eq(quotaPlansTable.id, parent.id));

      await tx.insert(quotaConsumptionLogTable).values({
        quotaPlanId: parent.id,
        action: "rollover_out",
        quantity: (-remaining).toString(),
        balanceAfter: "0",
        actorUserId: opts.actorUserId ?? null,
        note: `Rolled over to child id=${child.id} (year ${targetYear})`,
      });

      await tx.insert(quotaConsumptionLogTable).values({
        quotaPlanId: child.id,
        action: "rollover_in",
        quantity: remainingStr,
        balanceAfter: remainingStr,
        actorUserId: opts.actorUserId ?? null,
        note: `Rolled in from parent id=${parent.id} (year ${parent.year})`,
      });

      return { parent: { ...parent, status: "rolled_over" }, child };
    }).then(async (result) => {
      await cache.invalidate(CACHE_TAGS.QUOTAS);
      return result;
    });
  }

  /**
   * List carryover relationships — child plans that have a parent_quota_id
   * set, joined to their parent so callers can show "year X → year Y".
   */
  static async listCarryover(filters: {
    year?: number;
    tin?: string;
    companyId?: number;
  } = {}) {
    const parentAlias = alias(quotaPlansTable, "parent_plan");

    const conds: SQL[] = [isNotNull(quotaPlansTable.parentQuotaId)];
    if (filters.year) conds.push(eq(quotaPlansTable.year, filters.year));
    if (filters.tin) conds.push(eq(quotaPlansTable.tin, filters.tin));
    if (filters.companyId)
      conds.push(eq(quotaPlansTable.companyId, filters.companyId));

    const rows = await db
      .select({
        child: quotaPlansTable,
        parent: parentAlias,
      })
      .from(quotaPlansTable)
      .leftJoin(parentAlias, eq(parentAlias.id, quotaPlansTable.parentQuotaId))
      .where(and(...conds))
      .orderBy(desc(quotaPlansTable.createdAt));

    return rows.map((r) => ({
      id: r.child.id,
      childPlanId: r.child.id,
      parentPlanId: r.child.parentQuotaId,
      companyId: r.child.companyId,
      companyName: r.child.companyName,
      tin: r.child.tin,
      mineralType: r.child.mineralType,
      sourceYear: r.child.sourceYear,
      targetYear: r.child.year,
      half: r.child.half,
      unit: r.child.unit,
      carryoverAmount: r.child.planAmount,
      childRemaining: r.child.quantityRemaining,
      childStatus: r.child.status,
      parentYear: r.parent?.year ?? null,
      parentPlanAmount: r.parent?.planAmount ?? null,
      parentConsumed: r.parent?.quantityConsumed ?? null,
      createdAt: r.child.createdAt,
    }));
  }

  // ── Fines ────────────────────────────────────────────────────────────

  static async createFine(data: {
    quotaPlanId: number;
    fineType: string;
    fineAmount: string | number;
    currency?: string;
    fineReason?: string;
    actorUserId?: number;
  }) {
    const [row] = await db
      .insert(quotaFinesTable)
      .values({
        quotaPlanId: data.quotaPlanId,
        fineType: data.fineType,
        fineAmount: String(data.fineAmount),
        currency: data.currency ?? "LAK",
        fineReason: data.fineReason,
        status: "pending",
        actorUserId: data.actorUserId ?? null,
      })
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTA_FINES);
    return row;
  }

  static async listFines(filters: {
    quotaPlanId?: number;
    status?: string;
    companyId?: number;
  } = {}) {
    const conds: SQL[] = [];
    if (filters.quotaPlanId)
      conds.push(eq(quotaFinesTable.quotaPlanId, filters.quotaPlanId));
    if (filters.status)
      conds.push(eq(quotaFinesTable.status, filters.status));
    if (filters.companyId)
      conds.push(eq(quotaPlansTable.companyId, filters.companyId));

    const rows = await db
      .select({
        fine: quotaFinesTable,
        plan: quotaPlansTable,
      })
      .from(quotaFinesTable)
      .leftJoin(
        quotaPlansTable,
        eq(quotaPlansTable.id, quotaFinesTable.quotaPlanId),
      )
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(quotaFinesTable.createdAt));

    return rows.map((r) => ({
      ...r.fine,
      planYear: r.plan?.year ?? null,
      planCompanyName: r.plan?.companyName ?? null,
      planCompanyId: r.plan?.companyId ?? null,
      planTin: r.plan?.tin ?? null,
    }));
  }

  // ── Approval workflow: submit + review ────────────────────────────

  /**
   * Submit a new quota_plan or quota_sale request through the approval
   * workflow. Resolves the active workflow for the matching module,
   * inserts the request row with status='pending_review' and
   * currentStep=0, then writes a 'submit' approval record. Both writes
   * happen inside a single db.transaction so the record never exists
   * without its audit row.
   */
  static async submitRequest(
    recordType: "quota_plan" | "quota_sale",
    payload: SubmitQuotaPlanInput | SubmitQuotaSaleInput | Record<string, any>,
    actor: { userId?: number; role?: string; name?: string },
  ) {
    // Annual quota plans and sales-plan declarations share a single merged
    // approval workflow (module "quota_request") — they used to resolve
    // against two byte-for-byte-identical `approval_workflows` rows
    // ("quota_request" and "mineral_sales_declaration"), which looked like
    // an accidental duplicate in Workflow Management. The duplicate row
    // has been retired; both record types now resolve here.
    const moduleId = "quota_request";
    const workflow = await WorkflowsService.getForModule(moduleId);

    // Defense in depth: even though the route handlers have already
    // validated + whitelisted the payload, strip every server-managed
    // field here so a misuse from another caller path can't smuggle
    // approval state in. The caller's note remains visible.
    const safePayload = stripServerManagedQuotaFields(
      (payload ?? {}) as Record<string, any>,
    );

    // If company_name is missing (portal submissions only send companyId/tin),
    // resolve it now from the companies table so quota-summary never skips it.
    if (
      recordType === "quota_plan" &&
      !safePayload.companyName &&
      safePayload.companyId
    ) {
      try {
        const r = await pool.query(
          `SELECT name_lao FROM companies WHERE id = $1 LIMIT 1`,
          [safePayload.companyId],
        );
        if (r.rows[0]?.name_lao) safePayload.companyName = r.rows[0].name_lao;
      } catch {
        // Non-fatal — getSummary has a fallback lookup anyway.
      }
    }

    return await db.transaction(async (tx) => {
      const table = recordType === "quota_plan" ? quotaPlansTable : quotaSalesTable;
      const insertPayload: Record<string, any> = {
        ...safePayload,
        approvalStatus: "pending_review",
        submittedByUserId: actor.userId ?? null,
        submittedAt: new Date(),
        workflowId: workflow?.id ?? null,
        currentStep: 0,
        // Pre-approval rows must NOT yet count as active allocations.
        // We park `status` as 'pending' until the final approval flips it
        // to 'active' (only meaningful for quota_plans — sales rows don't
        // use the `status` column the same way).
        ...(recordType === "quota_plan" ? { status: "pending" } : {}),
      };

      const [row] = await (tx as any).insert(table).values(insertPayload).returning();
      let request = row;

      await ApprovalRecordsService.append(
        {
          recordType,
          recordId: row.id,
          workflowId: workflow?.id ?? null,
          stepIndex: 0,
          stepName: workflow?.steps?.[0]?.name ?? "submit",
          action: "submit",
          actorUserId: actor.userId ?? null,
          actorRole: actor.role ?? null,
          actorName: actor.name ?? null,
          comment: (safePayload as any).note ?? null,
        },
        tx,
      );

      if (workflow) {
        const autoAdvance = advancePastAutoWorkflowSteps(workflow.steps, -1);
        if (autoAdvance.autoStepIndexes.length > 0) {
          const patch = autoAdvance.finalized
            ? {
                ...buildQuotaFinalApprovalPatch(recordType, row, {
                  userId: undefined,
                }),
                currentStep: autoAdvance.nextStepIndex,
              }
            : {
                currentStep: autoAdvance.nextStepIndex,
                approvalStatus: "pending_review",
              };
          const [updated] = await (tx as any)
            .update(table)
            .set(patch)
            .where(eq((table as any).id, row.id))
            .returning();
          request = updated ?? row;
          await appendAutoQuotaApprovalRecords(
            {
              recordType,
              recordId: row.id,
              workflow,
              autoStepIndexes: autoAdvance.autoStepIndexes,
            },
            tx,
          );
        }
      }

      await cache.invalidate(CACHE_TAGS.QUOTAS);
      if (recordType === "quota_sale")
        await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
      return { request, workflow };
    }).then(async (result) => {
      // Notify the step-0 approvers (best-effort, outside the transaction)
      const wf = result.workflow;
      if ((result.request as any).approvalStatus === "approved") {
        if (recordType === "quota_sale") {
          await logApprovedQuotaSaleUsage(result.request as Record<string, any>);
          await cache.invalidate(CACHE_TAGS.QUOTAS);
          await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
        }
        return result;
      }

      // currentStep is the last-COMPLETED step (0 = submit just finished),
      // so the approvers who need to act next are on currentStep+1.
      const firstStep =
        wf?.steps?.[Number((result.request as any).currentStep ?? 0) + 1];
      const recipientRoles =
        (Array.isArray(firstStep?.approverRoles) && firstStep.approverRoles.length
          ? firstStep.approverRoles
          : firstStep?.role
            ? [firstStep.role]
            : []) || [];
      await Promise.allSettled(
        recipientRoles.map((role: string) =>
          notify({
            type: "quota_request_submitted",
            titleLo: "ມີຄຳຮ້ອງໂຄຕ້າໃໝ່",
            titleEn: "New quota request",
            messageLo: `ບໍລິສັດ ${(result.request as any).companyName ?? "—"} ສົ່ງຄຳຮ້ອງ`,
            messageEn: `${(result.request as any).companyName ?? "—"} submitted a request`,
            recipientRole: role,
            link: `/approval-workflow`,
            actorName: actor.name,
            entityId: (result.request as any).id,
          }),
        ),
      );
      return result;
    });
  }

  /**
   * Act on the current step of a request: approve, reject, or send back
   * for revision. Validates the actor's role against the workflow step's
   * approverRoles. Atomic: appends approval record + updates parent row.
   *
   * Final-step approval flips approvalStatus='approved' and (for plans)
   * status='active' + quantityRemaining=planAmount so subsequent sales
   * can consume against it. Reject flips approvalStatus='rejected' and
   * leaves status='cancelled' (plans) so the row is visibly inactive.
   */
  static async reviewRequest(
    recordType: "quota_plan" | "quota_sale",
    id: number,
    action: "approve" | "reject" | "request_revision" | "comment",
    actor: { userId?: number; role?: string; name?: string },
    comment?: string,
    opts?: { eSignature?: Record<string, any> | null },
  ) {
    return await db.transaction(async (tx) => {
      const table = recordType === "quota_plan" ? quotaPlansTable : quotaSalesTable;

      // Row-level lock on the target request BEFORE reading state. Without
      // this, two concurrent approvers both read approvalStatus='pending_review',
      // both pass the validity check, both run their UPDATE → duplicate audit
      // records and a confused state machine. `recordType` is constrained to
      // the two known string literals above (whitelisted via the switch), and
      // `id` is bound as a parameter via the sql tagged template.
      const tableName =
        recordType === "quota_plan" ? "quota_plans" : "quota_sales";
      await tx.execute(
        sql`SELECT id FROM ${sql.identifier(tableName)} WHERE id = ${id} FOR UPDATE`,
      );

      const [existing] = await (tx as any)
        .select()
        .from(table)
        .where(eq((table as any).id, id))
        .limit(1);
      if (!existing) {
        const err: any = new Error("Request not found");
        err.code = "NOT_FOUND";
        throw err;
      }
      if (
        action !== "comment" &&
        existing.approvalStatus !== "pending_review" &&
        existing.approvalStatus !== "revision_requested"
      ) {
        const err: any = new Error(
          `Cannot ${action} — current approvalStatus is '${existing.approvalStatus}'`,
        );
        err.code = "INVALID_STATE";
        throw err;
      }

      const workflow = existing.workflowId
        ? await WorkflowsService.getById(existing.workflowId)
        : null;
      // `currentStep` stores the index of the LAST COMPLETED step (0 right
      // after submission means "the submit step is done"). The step that is
      // actually awaiting this actor's decision is therefore currentStep+1 —
      // NOT currentStep itself. (The portal's my-requests stepper relies on
      // this same "pending = currentStep+1" contract; see the comment in
      // portal/src/app/(backoffice)/quota/my-requests/page.tsx.) Checking the
      // role/step against `currentStep` instead of `pendingStep` was the bug:
      // it authorized against the already-completed submission step (whose
      // `role` is a display label like "ບໍລິສັດ" that no real account has),
      // so only super_admin could ever act.
      const currentStep = Number(existing.currentStep ?? 0);
      const pendingStep = currentStep + 1;
      const stepObj = workflow?.steps?.[pendingStep] ?? null;

      // Role check (unless commenting — comments allowed at any step).
      // CRITICAL: if the record has no workflow attached we must REFUSE
      // to approve. The previous code silently skipped the role check
      // when `workflow` was null, which let ANY approver role finalize a
      // workflow-less request.
      if (action !== "comment") {
        if (!workflow) {
          const err: any = new Error(
            "Workflow missing for this request — cannot review",
          );
          err.statusCode = 409;
          err.code = "WORKFLOW_MISSING";
          throw err;
        }
        if (
          !WorkflowsService.canActOnStep(
            workflow,
            pendingStep,
            actor.role ?? "",
          )
        ) {
          const err: any = new Error(
            `Role '${actor.role}' is not authorized for step ${pendingStep}`,
          );
          err.code = "FORBIDDEN";
          throw err;
        }
      }

      // E-signature gate: if the active step requires identity verification,
      // an approve action MUST carry a non-null eSignature snapshot.
      // reject/request_revision are not gated — only approve is.
      // This is the authoritative server-side check; the client-side routing
      // through ApprovalOtpDialog is an additional UX convenience.
      if (action === "approve" && stepObj?.requiresESignature === true) {
        if (!opts?.eSignature) {
          const err: any = new Error(
            "This step requires e-signature verification — use the OTP approve flow",
          );
          err.code = "ESIGNATURE_REQUIRED";
          throw err;
        }
      }

      // Compute next state
      const patch: Record<string, any> = {};
      let nextStepIndex = pendingStep;

      if (action === "approve") {
        const lastStep = Math.max(0, (workflow?.steps?.length ?? 1) - 1);
        const autoAdvance = workflow
          ? advancePastAutoWorkflowSteps(workflow.steps, pendingStep)
          : {
              autoStepIndexes: [] as number[],
              finalized: pendingStep >= lastStep,
              nextStepIndex: Math.min(pendingStep + 1, lastStep),
              pendingStepIndex: null as number | null,
            };
        if (pendingStep >= lastStep || autoAdvance.finalized) {
          Object.assign(
            patch,
            buildQuotaFinalApprovalPatch(recordType, existing, actor),
            { currentStep: lastStep },
          );
          nextStepIndex = lastStep;
        } else {
          // autoAdvance.nextStepIndex is the newly-PENDING step (after
          // cascading past any trailing `auto` steps) — keep that for the
          // "notify next-step approvers" logic below, but STORE the
          // last-completed index (one behind it) so the currentStep+1
          // contract keeps holding for the following review round.
          nextStepIndex = autoAdvance.nextStepIndex;
          patch.currentStep = nextStepIndex - 1;
          patch.approvalStatus = "pending_review";
        }
      } else if (action === "reject") {
        patch.approvalStatus = "rejected";
        patch.rejectionReason = comment ?? null;
        // Stamp the decision timestamp on reject too (mirrors the
        // sales-declaration reject path). Quota tables have no separate
        // decided_at column, so approvedAt doubles as "decided at" — it
        // lets the operations report window-scope rejected decisions.
        patch.approvedAt = new Date();
        patch.approvedByUserId = actor.userId ?? null;
        if (recordType === "quota_plan") patch.status = "cancelled";
      } else if (action === "request_revision") {
        patch.approvalStatus = "revision_requested";
        patch.currentStep = 0;
        patch.rejectionReason = comment ?? null;
      }
      // 'comment' leaves status untouched

      let updated = existing;
      if (Object.keys(patch).length > 0) {
        const [u] = await (tx as any)
          .update(table)
          .set(patch)
          .where(eq((table as any).id, id))
          .returning();
        updated = u;
      }

      await ApprovalRecordsService.append(
        {
          recordType,
          recordId: id,
          workflowId: existing.workflowId ?? null,
          stepIndex: pendingStep,
          stepName: stepObj?.name ?? null,
          action,
          actorUserId: actor.userId ?? null,
          actorRole: actor.role ?? null,
          actorName: actor.name ?? null,
          comment: comment ?? null,
          eSignature: opts?.eSignature ?? null,
        },
        tx,
      );

      if (action === "approve" && workflow) {
        const autoAdvance = advancePastAutoWorkflowSteps(
          workflow.steps,
          pendingStep,
        );
        if (autoAdvance.autoStepIndexes.length > 0) {
          await appendAutoQuotaApprovalRecords(
            {
              recordType,
              recordId: id,
              workflow,
              autoStepIndexes: autoAdvance.autoStepIndexes,
            },
            tx,
          );
        }
      }

      await cache.invalidate(CACHE_TAGS.QUOTAS);
      if (recordType === "quota_sale")
        await cache.invalidate(CACHE_TAGS.QUOTA_SALES);

      return { record: updated, action, nextStepIndex, workflow, existing };
    }).then(async (result) => {
      if (
        recordType === "quota_sale" &&
        action === "approve" &&
        (result.record as any)?.approvalStatus === "approved" &&
        (result.existing as any)?.approvalStatus !== "approved"
      ) {
        await logApprovedQuotaSaleUsage(result.record as Record<string, any>);
        await cache.invalidate(CACHE_TAGS.QUOTAS);
        await cache.invalidate(CACHE_TAGS.QUOTA_SALES);
      }

      // Notify next-step approvers OR submitter (best-effort, post-tx)
      const wf = result.workflow;
      const updated = result.record as any;
      const submitterUserId = result.existing.submittedByUserId;

      // Find submitter email for company-side notifications
      let submitterEmail: string | null = null;
      if (submitterUserId) {
        try {
          const r = await pool.query(
            `SELECT email FROM system_users WHERE id = $1 LIMIT 1`,
            [submitterUserId],
          );
          submitterEmail = r.rows[0]?.email ?? null;
        } catch {
          /* swallow */
        }
      }

      if (action === "approve") {
        const lastStep = Math.max(0, (wf?.steps?.length ?? 1) - 1);
        const justFinalized =
          (updated as any)?.approvalStatus === "approved" ||
          result.existing.currentStep >= lastStep;
        if (justFinalized) {
          // Notify submitter — final approval
          await notify({
            type: "quota_request_approved",
            titleLo: "ຄຳຮ້ອງຂອງທ່ານໄດ້ຮັບການອະນຸມັດ",
            titleEn: "Your request was approved",
            messageLo: `ແຜນ #${updated.id} ໄດ້ຖືກອະນຸມັດ`,
            messageEn: `Request #${updated.id} approved`,
            recipientEmail: submitterEmail,
            link: `/quota/my-requests/${updated.id}`,
            actorName: actor.name,
            entityId: updated.id,
          });
        } else {
          // Notify next-step approvers
          const nextStep = wf?.steps?.[result.nextStepIndex];
          const roles =
            (Array.isArray(nextStep?.approverRoles) && nextStep.approverRoles.length
              ? nextStep.approverRoles
              : nextStep?.role
                ? [nextStep.role]
                : []) || [];
          await Promise.allSettled(
            roles.map((role: string) =>
              notify({
                type: "quota_request_advanced",
                titleLo: "ຄຳຮ້ອງລໍຖ້າການກວດສອບຂັ້ນຕໍ່ໄປ",
                titleEn: "Request awaiting next-step review",
                messageLo: `ແຜນ #${updated.id} ຜ່ານໄປຍັງຂັ້ນຕອນ ${result.nextStepIndex + 1}`,
                messageEn: `Request #${updated.id} advanced to step ${result.nextStepIndex + 1}`,
                recipientRole: role,
                link: `/approval-workflow`,
                actorName: actor.name,
                entityId: updated.id,
              }),
            ),
          );
        }
      } else if (action === "reject" || action === "request_revision") {
        await notify({
          type:
            action === "reject"
              ? "quota_request_rejected"
              : "quota_request_revision",
          titleLo:
            action === "reject"
              ? "ຄຳຮ້ອງຖືກປະຕິເສດ"
              : "ຄຳຮ້ອງສົ່ງກັບແກ້ໄຂ",
          titleEn:
            action === "reject"
              ? "Request rejected"
              : "Request sent back for revision",
          messageLo: comment || `ແຜນ #${updated.id}`,
          messageEn: comment || `Request #${updated.id}`,
          recipientEmail: submitterEmail,
          link: `/quota/my-requests/${updated.id}`,
          actorName: actor.name,
          entityId: updated.id,
        });
      }

      return result;
    });
  }

  /** List requests by submittedByUserId — used by portal "my requests". */
  static async listMyRequests(
    userId: number,
    opts: { recordType?: "quota_plan" | "quota_sale" } = {},
  ) {
    const out: any[] = [];
    const wanted =
      opts.recordType === "quota_plan"
        ? ["quota_plan" as const]
        : opts.recordType === "quota_sale"
          ? ["quota_sale" as const]
          : (["quota_plan", "quota_sale"] as const);

    for (const t of wanted) {
      const tbl = t === "quota_plan" ? quotaPlansTable : quotaSalesTable;
      const rows = await db
        .select()
        .from(tbl)
        .where(eq((tbl as any).submittedByUserId, userId))
        .orderBy(desc((tbl as any).submittedAt));
      for (const r of rows as any[]) out.push({ ...r, _recordType: t });
    }
    return out;
  }

  static async updateFineStatus(
    id: number,
    status: "paid" | "waived" | "pending",
    actorUserId?: number,
  ) {
    const patch: Record<string, any> = { status };
    if (status === "paid" || status === "waived") {
      patch.paidAt = new Date();
    } else {
      patch.paidAt = null;
    }
    if (actorUserId) patch.actorUserId = actorUserId;

    const [row] = await db
      .update(quotaFinesTable)
      .set(patch)
      .where(eq(quotaFinesTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.QUOTA_FINES);
    return row;
  }
}
