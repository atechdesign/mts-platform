import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Task 1.6 — wiring + safety-rule source guards for copy-from-prior. Behavioural
 * coverage of the DB path is the live-DB drive; these lock the invariants that a
 * regression could quietly break.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("copy routes are registered as static paths before :id and behind flags", () => {
  const routes = read(join(routesDir, "annual-plans.ts"));
  const copySourcesIdx = routes.indexOf('"/annual-plan-applications/copy-sources"');
  const copyFromPriorIdx = routes.indexOf('"/annual-plan-applications/copy-from-prior"');
  const idIdx = routes.indexOf('"/annual-plan-applications/:id"');
  assert.ok(copySourcesIdx > 0 && copyFromPriorIdx > 0, "copy routes registered");
  // Static segments must precede the :id param route (Express matching order).
  assert.ok(copySourcesIdx < idIdx && copyFromPriorIdx < idIdx, "static copy routes before :id");
  // Read behind readFlag, write behind writeFlag.
  assert.match(routes, /copy-sources",\s*\n\s*requireAuth,\s*\n\s*readFlag/);
  assert.match(routes, /copy-from-prior",\s*\n\s*requireAuth,\s*\n\s*writeFlag/);
});

test("controller validates the copy body and always returns a DRAFT (201, never submits)", () => {
  const ctrl = read(join(srcDir, "controllers", "annual-plans.controller.ts"));
  assert.match(ctrl, /copyFromPriorSchema/);
  assert.match(ctrl, /sourceType: z\.enum\(\["annual_plan_revision", "legacy_quota_plan"\]\)/);
  assert.match(ctrl, /never auto-submitted/i);
  assert.match(ctrl, /status\(201\)/);
});

test("service resets lineage via createApplication and is own-company only", () => {
  const svc = read(join(srcDir, "services", "annual-plan-copy.service.ts"));
  // A fresh draft (all children reset) is produced by routing through createApplication.
  assert.match(svc, /createApplication\(actor, \{/);
  assert.match(svc, /intent: "draft"/);
  // Company-scoped: unknown/foreign source → 404; government users rejected.
  assert.match(svc, /requireCompany/);
  assert.match(svc, /company_id !== companyId/);
  assert.match(svc, /AnnualPlanNotFoundError/);
});

test("legacy siblings must agree; signatures/attachments are never copied", () => {
  const svc = read(join(srcDir, "services", "annual-plan-copy.service.ts"));
  assert.match(svc, /LEGACY_ANNUAL_PLAN_AMBIGUOUS/);
  assert.match(svc, /hashes\.size > 1/);
  // Sanitizer strips signature/receipt/attachment/cert keys.
  assert.match(svc, /STRIPPED_FULLPLAN_KEYS/);
  assert.match(svc, /sanitizeFullPlan/);
  assert.match(svc, /attachmentChecklist/);
});
