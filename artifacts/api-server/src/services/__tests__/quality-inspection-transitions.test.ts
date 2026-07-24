import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Task 3.2 source guards — behavioural coverage is the live-DB drive.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("review accept requires schedule+assignee → appointment + waiting_inspection", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  assert.match(svc, /QI_SCHEDULE_REQUIRED/);
  assert.match(svc, /INSERT INTO quality_inspection_appointments/);
  assert.match(svc, /request_status='waiting_inspection'/);
});

test("reject releases the reservation; request_changes keeps it", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  assert.match(svc, /request_status='rejected'[\s\S]*status='released'/);
  assert.match(svc, /request_status='changes_requested'/);
});

test("no-show only after the window; appointment → no_show", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  assert.match(svc, /Cannot mark no-show before the scheduled window/);
  assert.match(svc, /status='no_show'/);
});

test("routes: review permission-gated; resubmit + no-show registered", () => {
  const routes = read(join(srcDir, "routes", "quality-inspections.ts"));
  assert.match(routes, /\/review"[\s\S]*QUALITY_INSPECTION_REVIEW/);
  assert.match(routes, /\/resubmit"/);
  assert.match(routes, /no-show/);
});
