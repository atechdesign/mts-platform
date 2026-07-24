/**
 * Workflow → Permission Mapping
 *
 * Maps each `workflow.module` value (used in ApprovalWorkflowPage)
 * to the routes/actions that approvers need access to.
 *
 * Used by:
 *  - ApprovalWorkflowPage to validate approvers have proper permissions
 *  - Auto-grant logic that sync permissions after workflow save
 */

import type { MenuAccess } from "./moduleConfig";

export type ActionKey =
  | "canView"
  | "canCreate"
  | "canEdit"
  | "canDelete"
  | "canApprove"
  | "canExport";

export interface RequiredPermission {
  /** Route path (matches ALL_MENU_ITEMS.route) */
  route: string;
  /** Actions the approver must be able to perform */
  actions: ActionKey[];
}

/**
 * For each workflow module, what routes/actions does an approver need?
 *
 * Always include `/approval-workflow` because approvers need to see
 * the workflow itself to act on it.
 *
 * Always include `canView` + `canApprove` on the module's main route.
 */
export const WORKFLOW_MODULE_PERMISSIONS: Record<string, RequiredPermission[]> =
  {
    resource_calculation: [
      {
        route: "/resource-calculation",
        actions: ["canView", "canApprove"],
      },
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
      { route: "/resource-calculation", actions: ["canView", "canApprove"] },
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
      // For ad-hoc modules — only ensure approver can access workflow page itself
      { route: "/approval-workflow", actions: ["canView"] },
    ],
  };

/**
 * Get required permissions for a given workflow module.
 * Returns empty array if module is unknown.
 */
export function getRequiredPermissionsForWorkflow(
  moduleId: string,
): RequiredPermission[] {
  return WORKFLOW_MODULE_PERMISSIONS[moduleId] ?? [];
}

/**
 * A single missing permission entry — used to render the warning UI
 * and to drive the auto-grant flow.
 */
export interface MissingPermission {
  route: string;
  routeLabel?: string;
  missingActions: ActionKey[];
}

/**
 * Check whether a role/user's menuAccess satisfies the required permissions
 * for a workflow module. Returns the list of missing items (empty if all OK).
 */
export function diffMenuAccessAgainstRequired(
  menuAccess: MenuAccess[] | null | undefined,
  required: RequiredPermission[],
): MissingPermission[] {
  const missing: MissingPermission[] = [];
  const accessByRoute = new Map<string, MenuAccess>();
  for (const ma of menuAccess ?? []) {
    if (ma?.route) accessByRoute.set(ma.route, ma);
  }

  for (const req of required) {
    const ma = accessByRoute.get(req.route);
    const missingActions = req.actions.filter(
      (action) => !ma || !ma[action],
    ) as ActionKey[];
    if (missingActions.length > 0) {
      missing.push({ route: req.route, missingActions });
    }
  }
  return missing;
}

/**
 * Merge granted actions into an existing menuAccess array.
 * - If the route already exists, OR the actions in.
 * - Otherwise append a fresh row with the granted actions = true and others = false.
 */
export function mergeMenuAccessGrants(
  existing: MenuAccess[] | null | undefined,
  grants: { route: string; actions: ActionKey[] }[],
): MenuAccess[] {
  const result: MenuAccess[] = (existing ?? []).map((ma) => ({ ...ma }));
  const indexByRoute = new Map<string, number>();
  result.forEach((ma, i) => indexByRoute.set(ma.route, i));

  for (const g of grants) {
    const idx = indexByRoute.get(g.route);
    if (idx !== undefined) {
      const ma = result[idx];
      for (const action of g.actions) {
        ma[action] = true;
      }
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
      for (const action of g.actions) {
        fresh[action] = true;
      }
      result.push(fresh);
      indexByRoute.set(g.route, result.length - 1);
    }
  }
  return result;
}
