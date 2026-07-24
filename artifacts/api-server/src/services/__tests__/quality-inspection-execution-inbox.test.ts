import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const routesDir = join(servicesDir, "..", "routes");
const read = (p: string) => readFileSync(p, "utf8");

test("quality execution inbox is assigned-officer scoped and execute-permission gated", () => {
  const svc = read(join(servicesDir, "quality-inspections.service.ts"));
  const route = read(join(routesDir, "quality-inspections.ts"));

  assert.match(svc, /export async function listExecutionInbox/);
  assert.match(svc, /assigned_officer_user_id=\$1/);
  assert.match(svc, /inspection_in_progress/);
  assert.match(svc, /waiting_inspection/);

  assert.match(route, /\/quality-inspection-requests\/execution-inbox/);
  assert.match(route, /QUALITY_INSPECTION_EXECUTE/);
  assert.match(route, /listExecutionInbox/);
});

test("inspection result returns the immutable template snapshot for checklist UI", () => {
  const svc = read(join(servicesDir, "quality-inspection-results.service.ts"));

  assert.match(svc, /template:\s*\{/);
  assert.match(svc, /templateItems/);
  assert.match(svc, /quality_inspection_templates/);
  assert.match(svc, /template_id/);
});
