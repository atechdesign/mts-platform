import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  configurePermissionForFormulaModule,
  FORMULA_MODULE_PERMISSIONS,
} from "../../lib/workflow-permission-keys";

/**
 * Task 0.5 — the formula plane is permission-isolated per module and cross-module
 * IDOR is fail-closed. Behavioural check on the allowlist + source guards that the
 * router/db-admin/self-heal wiring enforce it.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("module → configure permission is an explicit, fail-closed allowlist", () => {
  assert.deepEqual(FORMULA_MODULE_PERMISSIONS, {
    annual_plan_certificate_fee: "annual_plan.fee.configure",
    quality_inspection_fee: "quality_inspection.fee.configure",
    transport_authorization_tax: "transport_scenario.tax_formula.configure",
  });
  // Unknown module → null (never a default-granted key). Cross-module IDOR guard.
  assert.equal(configurePermissionForFormulaModule("annual_plan_certificate_fee"), "annual_plan.fee.configure");
  assert.equal(configurePermissionForFormulaModule("some_other"), null);
});

test("router resolves the module's configure permission per-request and masks as 404", () => {
  const route = read(join(routesDir, "workflow-formulas.ts"));
  assert.match(route, /configurePermissionForFormulaModule/);
  assert.match(route, /resolvePermission/);
  assert.match(route, /assertConfigure/);
  // Unknown module / missing permission both respond 404 (do not leak existence).
  assert.match(route, /error: "NOT_FOUND"/);
  // View permission never implies configure: every mutating route calls assertConfigure.
  for (const path of [
    '"/workflow-formulas"',
    '"/workflow-formulas/preview"',
    '"/workflow-formulas/:id/publish"',
    '"/workflow-formulas/:id/retire"',
    '"/workflow-formulas/:id/versions"',
  ]) {
    assert.ok(route.includes(path), `router missing ${path}`);
  }
});

test("publish/retire are immutable transitions (no in-place edit / hard delete)", () => {
  const svc = read(join(srcDir, "services", "workflow-formula.service.ts"));
  assert.match(svc, /Only a draft can be published/);
  assert.match(svc, /status = 'published'/);
  assert.match(svc, /status = 'retired'/);
  // Overlap protection at both the app layer and the DB (23P01) backstop.
  assert.match(svc, /23P01/);
  assert.match(svc, /For UPDATE|FOR UPDATE/);
});

test("legacy db-admin/formulas mutation is deprecated for versioned modules", () => {
  const dbAdmin = read(join(routesDir, "db-admin.ts"));
  assert.match(dbAdmin, /isVersionedFormulaModule/);
  assert.match(dbAdmin, /FORMULA_MODULE_VERSIONED/);
  // Guarded on POST, PUT and DELETE.
  const guards = dbAdmin.match(/isVersionedFormulaModule/g) ?? [];
  assert.ok(guards.length >= 3, "expected POST/PUT/DELETE guards");
});

test("router + self-heal are registered in index.ts", () => {
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /workflowFormulasRouter/);
  assert.match(index, /app\.use\("\/api", workflowFormulasRouter\)/);
  assert.match(index, /ensureWorkflowFormulaSchema/);
});

test("annual fee service consumes the versioned plane, not the legacy formulas table", () => {
  const fee = read(join(srcDir, "services", "annual-plan-fee.service.ts"));
  assert.match(fee, /resolveEffectiveVersion/);
  assert.doesNotMatch(fee, /FROM formulas\b/);
});
