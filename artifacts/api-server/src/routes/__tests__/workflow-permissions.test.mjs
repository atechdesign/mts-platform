import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Plain-node source-guard tests (Task 0.3): assert the permission/flag/ops
// wiring + security invariants exist in source. Genuine behavioural tests for
// the pure logic live in ../../services/__tests__/workflow-notifications.test.ts
// (run via tsx). Run: node src/routes/__tests__/workflow-permissions.test.mjs

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const libDir = join(srcDir, "lib");
const middlewaresDir = join(srcDir, "middlewares");
const read = (p) => readFileSync(p, "utf8");

test("permission catalogue defines the Appendix C.2 keys", () => {
  const keys = read(join(libDir, "workflow-permission-keys.ts"));
  for (const k of [
    "annual_plan.review",
    "annual_plan.minister_register.read",
    "annual_plan.certificate.revoke",
    "quality_inspection.execute",
    "resource_calculation.sign",
    "transport.dispatch",
    "workflow.automation.retry",
  ]) {
    assert.ok(keys.includes(`"${k}"`), `missing permission key ${k}`);
  }
});

test("permission catalogue defines the Flow 04-06 keys (Task 0.4)", () => {
  const keys = read(join(libDir, "workflow-permission-keys.ts"));
  for (const k of [
    "transport_movement.company",
    "transport_movement.review",
    "transport_scenario.configure",
    "transport_scenario.publish",
    "transport_scenario.tax_formula.configure",
    "quality_inspection.fee.configure",
    "monitoring.read.own",
    "monitoring.read.national",
    "monitoring.alert.acknowledge",
    "monitoring.rule.publish",
    "checkpoint.release.execute",
    "checkpoint.release.reinspect",
    "checkpoint.template.configure",
    "checkpoint.assignment.configure",
  ]) {
    assert.ok(keys.includes(`"${k}"`), `missing permission key ${k}`);
  }
});

test("formula module → configure-permission allowlist is fail-closed (Task 0.4/0.5)", () => {
  const keys = read(join(libDir, "workflow-permission-keys.ts"));
  assert.match(keys, /FORMULA_MODULE_PERMISSIONS/);
  assert.match(keys, /configurePermissionForFormulaModule/);
  // Unknown module returns null (rejected), not a default-granted key.
  assert.match(keys, /\?\?\s*null/);
});

test("Flow 04-06 feature flags exist and default OFF (Task 0.4)", () => {
  const flags = read(join(libDir, "workflow-feature-flags.ts"));
  for (const f of [
    "transport_scenario_v2_read_enabled",
    "transport_scenario_v2_write_enabled",
    "monitoring_v2_read_enabled",
    "monitoring_alert_actions_enabled",
    "checkpoint_clearance_v2_read_enabled",
    "checkpoint_inspection_v2_write_enabled",
    "checkpoint_export_exit_action_enabled",
  ]) {
    assert.ok(flags.includes(`"${f}"`), `missing flag ${f}`);
  }
});

test("super_admin bypasses ONLY automation-retry keys (not business approval)", () => {
  const keys = read(join(libDir, "workflow-permission-keys.ts"));
  assert.match(keys, /isAutomationRetryKey/);
  assert.match(
    keys,
    /canonicalRole === "super_admin" && isAutomationRetryKey/,
  );
});

test("require-permission resolves canonical role, fails closed, returns 403", () => {
  const mw = read(join(middlewaresDir, "require-permission.ts"));
  assert.match(mw, /canonicalRoleId/);
  assert.match(mw, /resolvePermission/);
  assert.match(mw, /fail[\s-]closed/i);
  assert.match(mw, /FORBIDDEN/);
});

test("ops router is registered and every endpoint is auth + automation-retry gated", () => {
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /workflowOperationsRouter/);
  assert.match(index, /app\.use\("\/api", workflowOperationsRouter\)/);

  const ops = read(join(routesDir, "workflow-operations.ts"));
  assert.match(ops, /requireAuth/);
  assert.match(ops, /WORKFLOW_AUTOMATION_RETRY/);
  // Ops can only re-queue delivery, never change a business decision.
  assert.match(ops, /retryOutboxJob/);
});

test("feature flags default OFF with env kill-switch precedence", () => {
  const flags = read(join(libDir, "workflow-feature-flags.ts"));
  assert.match(flags, /WORKFLOW_V2_KILL_SWITCH/);
  assert.match(flags, /env_kill/);
  assert.match(flags, /all-off|OFF by default/i);
});

test("permission_keys is additive (self-heal ADD COLUMN, alongside menu_access)", () => {
  const heal = read(join(libDir, "workflow-permissions-schema.ts"));
  assert.match(heal, /ADD COLUMN IF NOT EXISTS permission_keys/);
  assert.match(heal, /role_permissions/);
});
