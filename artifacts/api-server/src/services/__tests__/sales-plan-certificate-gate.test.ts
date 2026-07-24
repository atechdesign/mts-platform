import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Task 1.5 source guards — behavioural coverage is the live-DB drive.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("annual quota gate: v2 ready only when cert issued + quota active; legacy flagged", () => {
  const svc = read(join(servicesDir, "annual-plan-readiness.service.ts"));
  assert.match(svc, /annual_plan_application_id/);
  assert.match(svc, /cert_status === "issued"/);
  assert.match(svc, /quota_status === "active"/);
  assert.match(svc, /legacy_quota_requires_exception/);
  assert.match(svc, /certificate_not_issued/);
  assert.match(svc, /quota_suspended/);
});

test("readiness projection is company-scoped and returns cert/quotas/allocations", () => {
  const svc = read(join(servicesDir, "annual-plan-readiness.service.ts"));
  assert.match(svc, /company_id !== actor\.companyId/);
  assert.match(svc, /annual_plan_certificates WHERE id/);
  assert.match(svc, /quota_plans WHERE annual_plan_application_id/);
  assert.match(svc, /annual_plan_allocations WHERE application_id/);
});

test("readiness route is registered behind the read flag", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  assert.match(routes, /quality-inspection-readiness/);
});
