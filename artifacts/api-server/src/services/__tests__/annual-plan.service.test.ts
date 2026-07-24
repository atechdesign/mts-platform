import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Source-guard tests for the Annual Plan aggregate (Task 1.1) — the atomic /
// idempotent / IDOR invariants live in SQL + control flow; genuine behavioural
// coverage is the live-DB drive in the Phase-1 verification.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("service mutations are transactional and lock the aggregate row", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /BEGIN/);
  assert.match(svc, /ROLLBACK/);
  assert.match(svc, /FOR UPDATE/);
});

test("submit writes an immutable revision and bumps lock_version", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /INSERT INTO annual_plan_revisions/);
  assert.match(svc, /lock_version=lock_version\+1/);
  assert.match(svc, /computeContentHash/);
});

test("duplicate active application maps to CONFLICT; foreign row is 404 (IDOR)", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /isUniqueViolation[\s\S]*AnnualPlanConflictError/);
  assert.match(svc, /company_id !== companyId[\s\S]*AnnualPlanNotFoundError/);
});

test("stale expectedVersion is a 409 and allocations reconcile by stable key", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /AnnualPlanStaleVersionError/);
  assert.match(svc, /reconcileAllocations/);
});

test("routes register /me and /inbox before /:id and gate on flags/permission", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  const meIdx = routes.indexOf("/annual-plan-applications/me");
  const inboxIdx = routes.indexOf("/annual-plan-applications/inbox");
  const idIdx = routes.indexOf('"/annual-plan-applications/:id"');
  assert.ok(meIdx > 0 && inboxIdx > 0 && idIdx > 0);
  assert.ok(meIdx < idIdx && inboxIdx < idIdx, "static routes must precede :id");
  assert.match(routes, /ANNUAL_PLAN_V2_WRITE/);
  assert.match(routes, /ANNUAL_PLAN_V2_READ/);
  assert.match(routes, /ANNUAL_PLAN_REVIEW/);
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /app\.use\("\/api", annualPlansRouter\)/);
});
