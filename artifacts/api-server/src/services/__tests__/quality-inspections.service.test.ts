import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Task 3.1 source guards — behavioural coverage is the live-DB drive.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("submit reserves under sales-plan row lock and refuses over-reservation", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  assert.match(svc, /FROM quota_sales WHERE id=\$1 FOR UPDATE/);
  assert.match(svc, /INSERT INTO sales_plan_reservations/);
  assert.match(svc, /QI_INSUFFICIENT_SALES_PLAN/);
  assert.match(svc, /INSERT INTO quality_inspection_request_revisions/);
});

test("lineage is server-resolved from strong IDs behind an issued certificate", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  assert.match(svc, /resolveLineage/);
  assert.match(svc, /cert_status !== "issued"/);
  assert.match(svc, /QI_ALLOCATION_INVALID/);
  assert.match(svc, /approval_status !== "approved"/);
  assert.match(
    svc,
    /SELECT company_id, approval_status, quota_plan_id FROM quota_sales WHERE id=\$1/,
    "quality inspection create should read the selected sales plan's parent quota plan",
  );
  assert.match(
    svc,
    /QI_SALES_PLAN_LINEAGE_MISMATCH/,
    "quality inspection create should reject a sales plan that does not belong to the selected annual allocation",
  );
});

test("cancel releases the held reservation; draft does not reserve", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  assert.match(svc, /status='released'/);
  // createRequest inserts the request with status 'draft' and does not touch reservations.
  assert.match(svc, /'draft',\$20\)/);
});

test("routes registered behind quality-inspection flags + review permission", () => {
  const routes = read(join(srcDir, "routes", "quality-inspections.ts"));
  assert.match(routes, /QUALITY_INSPECTION_V2_WRITE/);
  assert.match(routes, /QUALITY_INSPECTION_V2_READ/);
  assert.match(routes, /QUALITY_INSPECTION_REVIEW/);
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /app\.use\("\/api", qualityInspectionsRouter\)/);
});
