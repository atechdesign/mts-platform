import { db } from "../db";
import { approvalWorkflowsTable } from "../db/schema/admin";
import { eq, and, desc } from "drizzle-orm";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

export interface WorkflowStep {
  id?: string;
  name?: string;
  stepType?:
    | "submit"
    | "acknowledge"
    | "approve"
    | "submit_approve"
    | "api"
    | "auto";
  approverRoles?: string[];
  role?: string; // legacy single-role field — fallback when approverRoles missing
  slaUnit?: "hours" | "days";
  slaValue?: number;
  allowParallel?: boolean;
  requireComment?: boolean;
  // Approve steps only — approver must confirm identity with an OTP and a
  // stored signature before the approval is recorded (mirrors the
  // resource-calculation / E-Permit "Approve & Sign" flow).
  requiresESignature?: boolean;
  [k: string]: any;
}

export interface WorkflowRow {
  id: number;
  moduleId: string;
  nameLao: string;
  nameEn: string | null;
  steps: WorkflowStep[];
  isActive: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

function coerce(row: any): WorkflowRow {
  return {
    id: row.id,
    moduleId: row.moduleId ?? row.module_id,
    nameLao: row.nameLao ?? row.name_lao,
    nameEn: row.nameEn ?? row.name_en ?? null,
    steps: Array.isArray(row.steps)
      ? (row.steps as WorkflowStep[])
      : ((row.steps ?? []) as WorkflowStep[]),
    isActive: Boolean(row.isActive ?? row.is_active),
    createdAt: row.createdAt ?? row.created_at ?? null,
    updatedAt: row.updatedAt ?? row.updated_at ?? null,
  };
}

export class WorkflowsService {
  static async list(filter: { moduleId?: string; isActive?: boolean } = {}) {
    const conds: any[] = [];
    if (filter.moduleId)
      conds.push(eq(approvalWorkflowsTable.moduleId, filter.moduleId));
    if (filter.isActive !== undefined)
      conds.push(eq(approvalWorkflowsTable.isActive, filter.isActive));

    const rows = await db
      .select()
      .from(approvalWorkflowsTable)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(approvalWorkflowsTable.updatedAt));
    return rows.map(coerce);
  }

  static async getById(id: number): Promise<WorkflowRow | null> {
    const [row] = await db
      .select()
      .from(approvalWorkflowsTable)
      .where(eq(approvalWorkflowsTable.id, id))
      .limit(1);
    return row ? coerce(row) : null;
  }

  /**
   * Resolve the active workflow for a module. If multiple are marked
   * active, return the most-recently-updated.
   */
  static async getForModule(moduleId: string): Promise<WorkflowRow | null> {
    const [row] = await db
      .select()
      .from(approvalWorkflowsTable)
      .where(
        and(
          eq(approvalWorkflowsTable.moduleId, moduleId),
          eq(approvalWorkflowsTable.isActive, true),
        ),
      )
      .orderBy(desc(approvalWorkflowsTable.updatedAt))
      .limit(1);
    return row ? coerce(row) : null;
  }

  static async create(data: {
    moduleId: string;
    nameLao: string;
    nameEn?: string;
    steps: WorkflowStep[];
    isActive?: boolean;
  }) {
    const [row] = await db
      .insert(approvalWorkflowsTable)
      .values({
        moduleId: data.moduleId,
        nameLao: data.nameLao,
        nameEn: data.nameEn ?? "",
        steps: data.steps as any,
        isActive: data.isActive ?? true,
      })
      .returning();
    await cache.invalidate(CACHE_TAGS.WORKFLOWS);
    return coerce(row);
  }

  static async update(
    id: number,
    data: Partial<{
      moduleId: string;
      nameLao: string;
      nameEn: string;
      steps: WorkflowStep[];
      isActive: boolean;
    }>,
  ) {
    const patch: any = { updatedAt: new Date() };
    if (data.moduleId !== undefined) patch.moduleId = data.moduleId;
    if (data.nameLao !== undefined) patch.nameLao = data.nameLao;
    if (data.nameEn !== undefined) patch.nameEn = data.nameEn;
    if (data.steps !== undefined) patch.steps = data.steps;
    if (data.isActive !== undefined) patch.isActive = data.isActive;

    const [row] = await db
      .update(approvalWorkflowsTable)
      .set(patch)
      .where(eq(approvalWorkflowsTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.WORKFLOWS);
    return row ? coerce(row) : null;
  }

  static async remove(id: number) {
    const [row] = await db
      .delete(approvalWorkflowsTable)
      .where(eq(approvalWorkflowsTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.WORKFLOWS);
    return row ? coerce(row) : null;
  }

  /**
   * Return the list of approver roles allowed to act on a given step.
   * Reads `step.approverRoles[]` first (new field), falls back to the
   * legacy single `step.role` so old data keeps working.
   */
  static approverRolesForStep(workflow: WorkflowRow, stepIndex: number): string[] {
    const step = workflow.steps?.[stepIndex];
    if (!step) return [];
    if (Array.isArray(step.approverRoles) && step.approverRoles.length > 0)
      return step.approverRoles.filter(Boolean);
    if (typeof step.role === "string" && step.role.length > 0) return [step.role];
    return [];
  }

  /**
   * True when the given user role may act on the current step of the
   * workflow. Super-admin is always allowed.
   */
  static canActOnStep(
    workflow: WorkflowRow,
    stepIndex: number,
    userRole: string,
  ): boolean {
    if (!workflow) return false;
    if (userRole === "super_admin" || userRole === "Super Admin") return true;
    const roles = WorkflowsService.approverRolesForStep(workflow, stepIndex);
    if (roles.length === 0) return false; // misconfigured step — block
    return roles.includes(userRole);
  }
}
