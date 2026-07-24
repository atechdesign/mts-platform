import { db } from "../db";
import {
  quotaApprovalRecordsTable,
  quotaPlansTable,
  quotaSalesTable,
} from "../db/schema";
import { eq, and, desc, sql, inArray, type SQL } from "drizzle-orm";

export type ApprovalRecordType = "quota_plan" | "quota_sale";
export type ApprovalAction =
  | "submit"
  | "approve"
  | "reject"
  | "request_revision"
  | "comment";

export interface InsertApprovalRecord {
  recordType: ApprovalRecordType;
  recordId: number;
  workflowId?: number | null;
  stepIndex?: number;
  stepName?: string | null;
  action: ApprovalAction;
  actorUserId?: number | null;
  actorRole?: string | null;
  actorName?: string | null;
  comment?: string | null;
  /**
   * Snapshot of the e-signature that authorized this action (only present
   * when the workflow step has `requiresESignature` — see approvals.ts'
   * quota branch). Mirrors permit_requests.e_signature: approver identity +
   * signature/stamp images + OTP delivery proof, frozen at approval time.
   */
  eSignature?: Record<string, any> | null;
}

export class ApprovalRecordsService {
  /**
   * Append an approval record. Always succeeds (best-effort audit) —
   * callers should pass this inside their main transaction when they
   * need atomicity with the parent record's status update.
   */
  static async append(rec: InsertApprovalRecord, tx?: any) {
    const exec = tx ?? db;
    const [row] = await exec
      .insert(quotaApprovalRecordsTable)
      .values({
        recordType: rec.recordType,
        recordId: rec.recordId,
        workflowId: rec.workflowId ?? null,
        stepIndex: rec.stepIndex ?? 0,
        stepName: rec.stepName ?? null,
        action: rec.action,
        actorUserId: rec.actorUserId ?? null,
        actorRole: rec.actorRole ?? null,
        actorName: rec.actorName ?? null,
        comment: rec.comment ?? null,
        eSignature: rec.eSignature ?? null,
      })
      .returning();
    return row;
  }

  /** History of a specific request — newest first. */
  static async listByRecord(
    recordType: ApprovalRecordType,
    recordId: number,
  ) {
    return await db
      .select()
      .from(quotaApprovalRecordsTable)
      .where(
        and(
          eq(quotaApprovalRecordsTable.recordType, recordType),
          eq(quotaApprovalRecordsTable.recordId, recordId),
        ),
      )
      .orderBy(desc(quotaApprovalRecordsTable.createdAt));
  }

  /**
   * Inbox: list pending requests that a user with the given role is
   * allowed to act on. Pulls quota_plans + quota_sales where
   *   approvalStatus = 'pending_review'
   *   AND the workflow's current step's approverRoles contains userRole.
   *
   * We do the role-match in JS (workflow.steps is JSONB on the workflow
   * row — not on the request) and accept the small N+1 since inbox
   * volumes are bounded.
   */
  static async inboxForRole(
    userRole: string,
    opts: { recordType?: ApprovalRecordType; year?: number } = {},
  ) {
    const out: any[] = [];

    // Helper: ดึง plans/sales ที่ pending — แล้ว join workflow.steps มาให้
    const fetchPending = async (
      type: ApprovalRecordType,
    ) => {
      const tbl = type === "quota_plan" ? quotaPlansTable : quotaSalesTable;
      const conds: SQL[] = [
        sql`${(tbl as any).approvalStatus} = 'pending_review'`,
      ];
      if (opts.year) conds.push(eq((tbl as any).year, opts.year));

      const rows = await db
        .select()
        .from(tbl)
        .where(and(...conds))
        .orderBy(desc((tbl as any).submittedAt));

      const workflowIds = Array.from(
        new Set(
          rows.map((r: any) => r.workflowId).filter((x) => x != null),
        ),
      );
      if (workflowIds.length === 0) return rows.map((r: any) => ({ ...r, _recordType: type, _workflow: null }));

      const { approvalWorkflowsTable } = await import("../db/schema/admin");
      const wfRows = await db
        .select()
        .from(approvalWorkflowsTable)
        .where(inArray(approvalWorkflowsTable.id, workflowIds));
      const wfMap = new Map(wfRows.map((w: any) => [w.id, w]));
      return rows.map((r: any) => ({
        ...r,
        _recordType: type,
        _workflow: wfMap.get(r.workflowId) ?? null,
      }));
    };

    const types: ApprovalRecordType[] = opts.recordType
      ? [opts.recordType]
      : ["quota_plan", "quota_sale"];

    for (const t of types) {
      const rows = await fetchPending(t);
      for (const r of rows) {
        // Role match — super_admin sees everything
        const isSuper =
          userRole === "super_admin" || userRole === "Super Admin";
        if (isSuper) {
          out.push(r);
          continue;
        }
        const wf = r._workflow;
        const stepIdx = Number(r.currentStep ?? 0);
        const step = Array.isArray(wf?.steps) ? wf.steps[stepIdx] : null;
        const roles =
          (Array.isArray(step?.approverRoles) && step.approverRoles.length > 0
            ? step.approverRoles
            : step?.role
              ? [step.role]
              : []) || [];
        if (roles.includes(userRole)) out.push(r);
      }
    }
    return out;
  }
}
