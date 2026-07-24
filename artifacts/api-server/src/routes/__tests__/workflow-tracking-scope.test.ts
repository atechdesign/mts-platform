import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { deriveAllowedActions, deriveWarnings } from "../../services/flow03/case-projection.service";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("deriveAllowedActions keeps legal ≠ physical (depart needs epermit + paid + approved)", () => {
  assert.deepEqual(deriveAllowedActions("epermit_issued", "not_assessed", "planned"), ["plan_manifest"]);
  assert.deepEqual(deriveAllowedActions("epermit_issued", "paid", "approved"), ["depart"]);
  // E-Permit issued but fiscal not paid → NOT departable.
  assert.deepEqual(deriveAllowedActions("epermit_issued", "not_assessed", "approved"), []);
  // OBL only, no E-Permit → nothing.
  assert.deepEqual(deriveAllowedActions("obl_issued", "paid", "planned"), []);
  assert.deepEqual(deriveAllowedActions("epermit_issued", "paid", "checkpoint_arrived"), ["checkpoint_clearance"]);
  assert.deepEqual(deriveAllowedActions("epermit_issued", "paid", "destination_arrived"), ["close"]);
});

test("deriveWarnings surfaces reconciliation issues", () => {
  assert.ok(deriveWarnings("epermit_issued", "pending_payment", "destination_arrived").includes("arrived_without_fiscal_settlement"));
  assert.ok(deriveWarnings("revoked", "paid", "in_transit").includes("permit_revoked_but_movement_open"));
  assert.deepEqual(deriveWarnings("epermit_issued", "paid", "planned"), []);
});

test("case creation idempotent + projection scoped (no static fallback); route flag-gated", () => {
  const svc = read(join(srcDir, "services", "flow03", "case-projection.service.ts"));
  assert.match(svc, /ON CONFLICT \(sales_declaration_id\) DO NOTHING/);
  assert.match(svc, /company_id !== actor\.companyId/);
  const routes = read(join(routesDir, "workflow-tracking.ts"));
  assert.match(routes, /MOVEMENT_CASE_V2_READ/);
  // The SD→calc outbox handler moved to movement-case.service and is registered
  // under its new name at boot.
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /registerSalesDeclarationCalculationHandler\(\)/);
});
