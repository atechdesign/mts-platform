/**
 * Backend mirror of `apps/web/src/lib/workflowPermissions.ts`.
 *
 * Defines the same WORKFLOW_MODULE_PERMISSIONS mapping and provides the
 * core sync logic that, given a workflow, ensures every approver's role
 * has at least the required menu access.
 *
 * NOTE: keep WORKFLOW_MODULE_PERMISSIONS in sync with the frontend copy.
 */

import { pool } from "../db";

export type ActionKey =
  | "canView"
  | "canCreate"
  | "canEdit"
  | "canDelete"
  | "canApprove"
  | "canExport";

export interface RequiredPermission {
  route: string;
  actions: ActionKey[];
}

export const WORKFLOW_MODULE_PERMISSIONS: Record<string, RequiredPermission[]> =
  {
    resource_calculation: [
      { route: "/resource-calculation", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    // Covers both annual quota plans and sales-plan declarations — they
    // share one merged approval workflow (module "quota_request"). The
    // old "mineral_sales_declaration" module/workflow has been retired.
    quota_request: [
      { route: "/quota-management", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    concession_fee: [
      { route: "/concession-fee", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    export_permit: [
      { route: "/e-permit", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    royalty_calc: [
      { route: "/royalty-calculation", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    mining_plan: [
      { route: "/mining-plan-submission", actions: ["canView", "canApprove"] },
      { route: "/mining-plan-approval", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    inspection: [
      { route: "/checkpoint-inspection", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    labor_permit: [
      { route: "/labor-management", actions: ["canView", "canApprove"] },
      { route: "/approval-workflow", actions: ["canView"] },
    ],
    custom_module: [
      { route: "/approval-workflow", actions: ["canView"] },
    ],
  };

interface MenuAccess {
  route: string;
  canView?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  canExport?: boolean;
  [k: string]: any;
}

interface ApproverUserSnapshot {
  id?: string;
  name?: string;
  email?: string;
  positionName?: string;
  deptName?: string;
  divName?: string;
  ministryName?: string;
}

interface WorkflowStep {
  id?: string;
  staffId?: string | null;
  role?: string | null;
  approver?: string | null;
  approverUserId?: string | null;
  approverUserIds?: string[] | null;
  approverUsers?: ApproverUserSnapshot[] | null;
  [k: string]: any;
}

interface WorkflowRow {
  id: number;
  moduleId: string;
  steps: WorkflowStep[];
}

export interface ApproverIssue {
  stepIndex: number;
  stepId?: string;
  staffId: string | null;
  approverName: string | null;
  roleName: string | null;
  /** route → list of missing actions */
  missing: { route: string; missingActions: ActionKey[] }[];
}

export interface SyncReport {
  workflowId: number;
  moduleId: string;
  required: RequiredPermission[];
  /** issues found (regardless of whether they were auto-granted) */
  issues: ApproverIssue[];
  /** which roles got their menuAccess updated */
  rolesPatched: string[];
  /** true when granting was performed */
  granted: boolean;
}

function diffMenuAccess(
  menuAccess: MenuAccess[] | null | undefined,
  required: RequiredPermission[],
): { route: string; missingActions: ActionKey[] }[] {
  const out: { route: string; missingActions: ActionKey[] }[] = [];
  const byRoute = new Map<string, MenuAccess>();
  for (const ma of menuAccess ?? []) {
    if (ma?.route) byRoute.set(ma.route, ma);
  }
  for (const req of required) {
    const ma = byRoute.get(req.route);
    const missingActions = req.actions.filter(
      (a) => !ma || !(ma as any)[a],
    ) as ActionKey[];
    if (missingActions.length > 0) {
      out.push({ route: req.route, missingActions });
    }
  }
  return out;
}

function mergeGrants(
  existing: MenuAccess[] | null | undefined,
  grants: { route: string; actions: ActionKey[] }[],
): MenuAccess[] {
  const result: MenuAccess[] = (existing ?? []).map((m) => ({ ...m }));
  const idxByRoute = new Map<string, number>();
  result.forEach((m, i) => idxByRoute.set(m.route, i));

  for (const g of grants) {
    const idx = idxByRoute.get(g.route);
    if (idx !== undefined) {
      for (const action of g.actions) (result[idx] as any)[action] = true;
    } else {
      const fresh: MenuAccess = {
        route: g.route,
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
        canExport: false,
      };
      for (const action of g.actions) (fresh as any)[action] = true;
      result.push(fresh);
      idxByRoute.set(g.route, result.length - 1);
    }
  }
  return result;
}

/**
 * Read approver user IDs from a step (multi-approver any-of). Falls back to
 * the legacy single approverUserId field for old data.
 */
function getStepApproverUserIds(step: WorkflowStep): string[] {
  if (Array.isArray(step.approverUserIds) && step.approverUserIds.length > 0) {
    return step.approverUserIds.filter((id): id is string => Boolean(id));
  }
  return step.approverUserId ? [String(step.approverUserId)] : [];
}

/**
 * Resolve a single approver to a role_name. Looks up by system_user id first,
 * then by staff_id, then falls back to the step.role string.
 */
async function resolveSingleApproverRole(
  approverUserId: string | null,
  step: WorkflowStep,
): Promise<string | null> {
  if (approverUserId) {
    const { rows: userRows } = await pool.query(
      `SELECT role FROM system_users WHERE id = $1 LIMIT 1`,
      [approverUserId],
    );
    if (userRows[0]?.role) return String(userRows[0].role);
  }
  if (step.staffId) {
    const { rows: userRows } = await pool.query(
      `SELECT role FROM system_users WHERE staff_id = $1 LIMIT 1`,
      [step.staffId],
    );
    if (userRows[0]?.role) return String(userRows[0].role);
  }
  if (step.role) return String(step.role);
  return null;
}

/**
 * Resolve the roles of every approver assigned to a step. Returns a unique
 * list — multiple approvers may share the same role.
 */
async function resolveApproverRoleNames(
  step: WorkflowStep,
): Promise<string[]> {
  const userIds = getStepApproverUserIds(step);
  const seen = new Set<string>();
  const out: string[] = [];

  if (userIds.length === 0) {
    const fallback = await resolveSingleApproverRole(null, step);
    if (fallback) out.push(fallback);
    return out;
  }

  for (const id of userIds) {
    const role = await resolveSingleApproverRole(id, step);
    if (role && !seen.has(role)) {
      seen.add(role);
      out.push(role);
    }
  }
  return out;
}

/**
 * Inspect a workflow and report any approvers whose role lacks the
 * required permissions. If `doGrant` is true, also patch the
 * role_permissions table to add the missing actions (atomic per role).
 */
export async function syncWorkflowApproverPermissions(
  workflowId: number,
  doGrant: boolean,
): Promise<SyncReport> {
  const { rows } = await pool.query(
    `SELECT id, module_id as "moduleId", steps
     FROM approval_workflows WHERE id = $1 LIMIT 1`,
    [workflowId],
  );
  const wf = rows[0] as WorkflowRow | undefined;
  if (!wf) {
    throw new Error(`Workflow ${workflowId} not found`);
  }

  const required = WORKFLOW_MODULE_PERMISSIONS[wf.moduleId] ?? [];
  const issues: ApproverIssue[] = [];
  // role_name → grants to merge in
  const grantsByRole = new Map<
    string,
    { route: string; actions: ActionKey[] }[]
  >();

  const steps: WorkflowStep[] = Array.isArray(wf.steps) ? wf.steps : [];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const roleNames = await resolveApproverRoleNames(step);
    if (roleNames.length === 0) continue;

    const approverNames = Array.isArray(step.approverUsers)
      ? step.approverUsers.map((u) => u?.name).filter(Boolean).join(", ") ||
        null
      : null;

    for (const roleName of roleNames) {
      const { rows: roleRows } = await pool.query(
        `SELECT menu_access as "menuAccess" FROM role_permissions WHERE role_name = $1 LIMIT 1`,
        [roleName],
      );
      const roleMenu: MenuAccess[] = roleRows[0]?.menuAccess ?? [];
      const missing = diffMenuAccess(roleMenu, required);

      if (missing.length > 0) {
        issues.push({
          stepIndex: i,
          stepId: step.id,
          staffId: step.staffId ?? null,
          approverName: approverNames ?? step.approver ?? null,
          roleName,
          missing,
        });

        if (!grantsByRole.has(roleName)) grantsByRole.set(roleName, []);
        const list = grantsByRole.get(roleName)!;
        for (const m of missing) {
          const existing = list.find((g) => g.route === m.route);
          if (existing) {
            for (const a of m.missingActions) {
              if (!existing.actions.includes(a)) existing.actions.push(a);
            }
          } else {
            list.push({ route: m.route, actions: [...m.missingActions] });
          }
        }
      }
    }
  }

  const rolesPatched: string[] = [];
  if (doGrant && grantsByRole.size > 0) {
    for (const [roleName, grants] of grantsByRole) {
      const { rows: roleRows } = await pool.query(
        `SELECT menu_access as "menuAccess" FROM role_permissions WHERE role_name = $1 LIMIT 1`,
        [roleName],
      );
      if (roleRows.length === 0) {
        // Role doesn't exist in role_permissions yet; create a minimal row.
        await pool.query(
          `INSERT INTO role_permissions
             (role_name, display_name_lao, display_name_en,
              module_access, menu_access, is_system)
           VALUES ($1, $1, '', '[]'::jsonb, $2::jsonb, false)
           ON CONFLICT (role_name) DO NOTHING`,
          [roleName, JSON.stringify(mergeGrants([], grants))],
        );
      } else {
        const merged = mergeGrants(roleRows[0].menuAccess, grants);
        await pool.query(
          `UPDATE role_permissions
             SET menu_access = $2::jsonb, updated_at = NOW()
           WHERE role_name = $1`,
          [roleName, JSON.stringify(merged)],
        );
      }
      rolesPatched.push(roleName);
    }
  }

  return {
    workflowId,
    moduleId: wf.moduleId,
    required,
    issues,
    rolesPatched,
    granted: doGrant && rolesPatched.length > 0,
  };
}

/**
 * Atomically merge `grants` into role_permissions.menu_access for `roleName`.
 * Used by the public POST /role-permissions/:roleName/grant endpoint so the
 * frontend can extend a role's access without overwriting unrelated entries.
 */
export async function grantPermissionsToRole(
  roleName: string,
  grants: { route: string; actions: ActionKey[] }[],
): Promise<MenuAccess[]> {
  const { rows } = await pool.query(
    `SELECT menu_access as "menuAccess" FROM role_permissions WHERE role_name = $1 LIMIT 1`,
    [roleName],
  );
  if (rows.length === 0) {
    const merged = mergeGrants([], grants);
    await pool.query(
      `INSERT INTO role_permissions
         (role_name, display_name_lao, display_name_en,
          module_access, menu_access, is_system)
       VALUES ($1, $1, '', '[]'::jsonb, $2::jsonb, false)
       ON CONFLICT (role_name) DO NOTHING`,
      [roleName, JSON.stringify(merged)],
    );
    return merged;
  }
  const merged = mergeGrants(rows[0].menuAccess, grants);
  await pool.query(
    `UPDATE role_permissions
       SET menu_access = $2::jsonb, updated_at = NOW()
     WHERE role_name = $1`,
    [roleName, JSON.stringify(merged)],
  );
  return merged;
}
