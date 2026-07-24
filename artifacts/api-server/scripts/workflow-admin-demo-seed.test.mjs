import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(__dirname, "seed-workflow-admin-demo.sql");

assert.ok(existsSync(scriptPath), "seed-workflow-admin-demo.sql should exist");

const sql = readFileSync(scriptPath, "utf8");

assert.match(sql, /\\set ON_ERROR_STOP on/, "seed should halt on guard failures");
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/, "seed should run inside one transaction");
assert.match(
  sql,
  /current_database\(\) NOT IN \('mts_db', 'mts_prod_db'\)/,
  "seed should allow only known local dev database names",
);
assert.match(
  sql,
  /current_setting\('port'\) <> '5432'/,
  "seed should refuse non-local tunnel/prod-style ports",
);

const requiredFlags = [
  "annual_plan_v2_read_enabled",
  "annual_plan_v2_write_enabled",
  "quality_inspection_v2_read_enabled",
  "quality_inspection_v2_write_enabled",
  "transport_scenario_v2_read_enabled",
  "transport_scenario_v2_write_enabled",
  "monitoring_v2_read_enabled",
  "monitoring_alert_actions_enabled",
  "checkpoint_clearance_v2_read_enabled",
  "checkpoint_inspection_v2_write_enabled",
  "checkpoint_export_exit_action_enabled",
];
for (const flag of requiredFlags) {
  assert.match(sql, new RegExp(flag), `seed should enable ${flag}`);
}
assert.match(
  sql,
  /SET data = system_config\.data \|\| EXCLUDED\.data/,
  "workflow_feature_flags upsert should merge with existing flags instead of replacing them",
);
assert.match(
  sql,
  /annual_plan_certificate_fee/,
  "seed should publish the annual plan certificate fee formula required for QR payment sessions",
);
assert.match(
  sql,
  /total_quantity\s*\*\s*100/,
  "annual plan demo fee formula should derive a positive fee from approved quantity",
);
assert.match(
  sql,
  /ON CONFLICT \(module_key, version\) DO UPDATE/,
  "annual plan fee formula seed should be idempotent",
);

const requiredPermissionKeys = [
  "annual_plan.review",
  "annual_plan.minister_register.read",
  "quality_inspection.review",
  "quality_inspection.execute",
  "transport_movement.review",
  "monitoring.read.own",
  "monitoring.read.national",
  "monitoring.alert.acknowledge",
  "monitoring.alert.resolve",
  "checkpoint.release.execute",
  "checkpoint.template.configure",
  "checkpoint.assignment.configure",
  "workflow.automation.retry",
];
for (const key of requiredPermissionKeys) {
  assert.match(sql, new RegExp(key.replaceAll(".", "\\.")), `seed should grant ${key}`);
}
for (const roleName of ["super_admin", "admin"]) {
  assert.match(sql, new RegExp(`'${roleName}'`), `seed should grant workflow action keys to ${roleName}`);
}
assert.match(
  sql,
  /jsonb_array_elements_text\(COALESCE\(role_permissions\.permission_keys, '\[\]'::jsonb\) \|\| EXCLUDED\.permission_keys\)/,
  "permission_keys upsert should dedupe-merge with existing role grants",
);
assert.match(
  sql,
  /CREATE TEMP TABLE _workflow_admin_demo_users[\s\S]*role IN \('super_admin', 'admin'\)/,
  "seed should resolve all active local admin/super-admin users for officer-scoped demo rows",
);
assert.match(
  sql,
  /it@mts\.test/,
  "seed should include the local Quick Login admin account",
);
assert.match(
  sql,
  /assigned_officer_user_id[\s\S]*submitted_by_user_id/,
  "seed should create quality execution appointments scoped to each demo admin user",
);
assert.match(
  sql,
  /checkpoint_officer_assignments[\s\S]*_workflow_admin_demo_users/,
  "seed should create Flow 06 assignments for each demo admin user",
);

const demoMarkers = [
  "workflow-admin-demo-annual",
  "workflow-admin-demo-qi-review",
  "workflow-admin-demo-qi-execution",
  "workflow-admin-demo-flow04",
  "DEMO-GPS-01",
  "TM-DEMO-ADMIN-0601",
  "flow06_assignments",
];
for (const marker of demoMarkers) {
  assert.match(sql, new RegExp(marker), `seed should include demo marker ${marker}`);
}

console.log("workflow admin demo seed guards passed");
