/**
 * Workflow v2 permission-key catalogue + pure resolution (Phase 0 / Task 0.3).
 *
 * ADR 0006 / plan Appendix C.2. This is an ADDITIVE granular-permission layer:
 * `role_permissions.menu_access` still drives the sidebar; these keys gate the
 * new workflow *actions* (review/sign/dispatch/…). Keys are granted per role in
 * `role_permissions.permission_keys` (see workflow-permissions-schema.ts) and
 * checked by the `requirePermission` middleware. Pure + dependency-free so the
 * resolution rules (esp. the super_admin non-bypass) are unit-testable.
 */

export const WORKFLOW_PERMISSION_KEYS = {
  // Annual Plan
  ANNUAL_PLAN_COMPANY: "annual_plan.company",
  ANNUAL_PLAN_REVIEW: "annual_plan.review",
  ANNUAL_PLAN_MINISTER_REGISTER_READ: "annual_plan.minister_register.read",
  ANNUAL_PLAN_AUTOMATION_RETRY: "annual_plan.automation.retry",
  ANNUAL_PLAN_FEE_CONFIGURE: "annual_plan.fee.configure",
  ANNUAL_PLAN_SIGNING_AUTHORITY_CONFIGURE: "annual_plan.signing_authority.configure",
  ANNUAL_PLAN_CERTIFICATE_REVOKE: "annual_plan.certificate.revoke",
  PAYMENT_RECONCILIATION_MANAGE: "payment.reconciliation.manage",
  // Quality Inspection
  QUALITY_INSPECTION_COMPANY: "quality_inspection.company",
  QUALITY_INSPECTION_REVIEW: "quality_inspection.review",
  QUALITY_INSPECTION_EXECUTE: "quality_inspection.execute",
  QUALITY_INSPECTION_RESULT_VOID: "quality_inspection.result.void",
  QUALITY_INSPECTION_PAYMENT_READ: "quality_inspection.payment.read",
  QUALITY_INSPECTION_FEE_CONFIGURE: "quality_inspection.fee.configure",
  QUALITY_INSPECTION_SIGNING_AUTHORITY_CONFIGURE: "quality_inspection.signing_authority.configure",
  QUALITY_INSPECTION_TECHNICAL_SIGN_RETRY: "quality_inspection.technical_sign.retry",
  // Movement / Resource Calculation
  RESOURCE_CALCULATION_PREPARE: "resource_calculation.prepare",
  RESOURCE_CALCULATION_SIGN: "resource_calculation.sign",
  RESOURCE_CALCULATION_VERIFY: "resource_calculation.verify",
  MOVEMENT_SIGNING_AUTHORITY_CONFIGURE: "movement.signing_authority.configure",
  TRANSPORT_DISPATCH: "transport.dispatch",
  TRANSPORT_CHECKPOINT: "transport.checkpoint",
  TRANSPORT_DESTINATION: "transport.destination",
  // Flow 04 — Conditional Transport Authorization
  TRANSPORT_MOVEMENT_COMPANY: "transport_movement.company",
  TRANSPORT_MOVEMENT_REVIEW: "transport_movement.review",
  TRANSPORT_SCENARIO_CONFIGURE: "transport_scenario.configure",
  TRANSPORT_SCENARIO_PUBLISH: "transport_scenario.publish",
  TRANSPORT_SCENARIO_TAX_FORMULA_CONFIGURE: "transport_scenario.tax_formula.configure",
  // Flow 05 — Three-dimension Monitoring
  MONITORING_READ_OWN: "monitoring.read.own",
  MONITORING_READ_NATIONAL: "monitoring.read.national",
  MONITORING_ALERT_ACKNOWLEDGE: "monitoring.alert.acknowledge",
  MONITORING_ALERT_RESOLVE: "monitoring.alert.resolve",
  MONITORING_SOURCE_CONFIGURE: "monitoring.source.configure",
  MONITORING_RULE_CONFIGURE: "monitoring.rule.configure",
  MONITORING_RULE_PUBLISH: "monitoring.rule.publish",
  // Flow 06 — Export Checkpoint Verification
  CHECKPOINT_RELEASE_EXECUTE: "checkpoint.release.execute",
  CHECKPOINT_RELEASE_REINSPECT: "checkpoint.release.reinspect",
  CHECKPOINT_TEMPLATE_CONFIGURE: "checkpoint.template.configure",
  CHECKPOINT_ASSIGNMENT_CONFIGURE: "checkpoint.assignment.configure",
  // Automation
  WORKFLOW_AUTOMATION_RETRY: "workflow.automation.retry",
} as const;

/**
 * Module → configure-permission allowlist for the versioned shared formula
 * plane (Task 0.5). A caller may only version/preview/publish a formula module
 * they hold the mapped `*.configure` key for; an unknown module or a mismatched
 * key is rejected (cross-module IDOR is fail-closed). Kept here so the catalogue
 * and the formula service share one source of truth.
 */
export const FORMULA_MODULE_PERMISSIONS = {
  annual_plan_certificate_fee: WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_FEE_CONFIGURE,
  quality_inspection_fee: WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_FEE_CONFIGURE,
  transport_authorization_tax:
    WORKFLOW_PERMISSION_KEYS.TRANSPORT_SCENARIO_TAX_FORMULA_CONFIGURE,
} as const;

export type FormulaModuleKey = keyof typeof FORMULA_MODULE_PERMISSIONS;

/** The configure permission required for a formula module, or null if unknown. */
export function configurePermissionForFormulaModule(
  moduleKey: string,
): string | null {
  return (
    (FORMULA_MODULE_PERMISSIONS as Record<string, string>)[moduleKey] ?? null
  );
}

/**
 * Document signing-authority scope → configure-permission allowlist (Task 3.5).
 * The annual config permission may manage ONLY the annual scope, the quality
 * config permission ONLY the quality-result scope. An unknown scope is rejected.
 */
export const SIGNING_AUTHORITY_SCOPE_PERMISSIONS = {
  annual_plan_certificate: WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_SIGNING_AUTHORITY_CONFIGURE,
  quality_inspection_result:
    WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_SIGNING_AUTHORITY_CONFIGURE,
  // Flow 03 movement issuers (Task 5.4) — one movement config permission manages
  // both the Revenue OBL signer and the State-Assets E-Permit signer.
  revenue_obligation_certificate:
    WORKFLOW_PERMISSION_KEYS.MOVEMENT_SIGNING_AUTHORITY_CONFIGURE,
  movement_epermit: WORKFLOW_PERMISSION_KEYS.MOVEMENT_SIGNING_AUTHORITY_CONFIGURE,
} as const;

export function configurePermissionForSigningScope(scope: string): string | null {
  return (
    (SIGNING_AUTHORITY_SCOPE_PERMISSIONS as Record<string, string>)[scope] ?? null
  );
}

export type WorkflowPermissionKey =
  (typeof WORKFLOW_PERMISSION_KEYS)[keyof typeof WORKFLOW_PERMISSION_KEYS];

/** The full catalogue as a set — the source of truth for "is this a known key". */
export const WORKFLOW_PERMISSION_KEY_SET: ReadonlySet<string> = new Set(
  Object.values(WORKFLOW_PERMISSION_KEYS),
);

/**
 * Automation/retry keys are the ONLY keys `super_admin` is implicitly granted —
 * a super admin can drive automation/reconciliation but never gets automatic
 * *business approval* authority (plan Appendix C.2 + ADR 0006 E6).
 */
export function isAutomationRetryKey(key: string): boolean {
  return key === WORKFLOW_PERMISSION_KEYS.WORKFLOW_AUTOMATION_RETRY ||
    key.endsWith(".automation.retry");
}

/**
 * Decide whether a caller holding `grantedKeys` (with canonical role
 * `canonicalRole`) may perform an action requiring `requiredKey`. super_admin
 * passes automation-retry keys implicitly; every other key — including for
 * super_admin — must be explicitly granted on the role.
 */
export function resolvePermission(
  grantedKeys: readonly string[],
  requiredKey: string,
  canonicalRole: string,
): boolean {
  if (canonicalRole === "super_admin" && isAutomationRetryKey(requiredKey)) {
    return true;
  }
  return grantedKeys.includes(requiredKey);
}

/** Normalize a stored permission_keys value (jsonb) into a clean string array. */
export function normalizeGrantedKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((k): k is string => typeof k === "string" && k.length > 0);
}
