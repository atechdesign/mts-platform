import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = dirname(dirname(__dirname));
const read = (p: string) => readFileSync(join(src, p), "utf8");

test("void route is permission-gated on quality_inspection.result.void", () => {
  const routes = read("routes/quality-inspections.ts");
  assert.match(
    routes,
    /router\.post\(\s*"\/quality-inspection-requests\/:id\/void-inspection",\s*requireAuth,\s*requirePermission\(WORKFLOW_PERMISSION_KEYS\.QUALITY_INSPECTION_RESULT_VOID\)/,
  );
});

test("voidInspection runs under a row lock + the pure gate + is transactional", () => {
  const svc = read("services/quality-inspection-results.service.ts");
  const body = svc.slice(svc.indexOf("export async function voidInspection"), svc.indexOf("export async function createTemplate"));
  assert.match(body, /BEGIN[\s\S]*COMMIT/);
  assert.match(body, /FOR UPDATE/); // request + inspection row locks
  assert.match(body, /canVoidInspection\(/);
  assert.match(body, /voided=true/);
  // reopen for a superseding re-inspection
  assert.match(body, /request_status='waiting_inspection'/);
  // close the open session so a fresh start can re-lease
  assert.match(body, /quality_inspection_sessions SET closed_at=now\(\)/);
  // audit event
  assert.match(body, /eventType: "inspection_voided"/);
});

test("void re-holds a RELEASED reservation only, re-checking availability (no leak/double-release)", () => {
  const svc = read("services/quality-inspection-results.service.ts");
  const body = svc.slice(svc.indexOf("export async function voidInspection"), svc.indexOf("export async function createTemplate"));
  // only when the reservation was released (failed inspection)
  assert.match(body, /resv\.status === "released"/);
  // availability re-checked via the canonical capacity primitive (locks the plan)
  assert.match(body, /computeSalesPlanCapacity\(client, Number\(req\.sales_plan_id\)/);
  assert.match(body, /status='held', released_at=null/);
  // it must NOT blindly release anything on void
  assert.doesNotMatch(body, /SET status='released'/);
});

test("void re-hold uses the canonical source-aware capacity (no Flow-04 over-commit)", () => {
  const svc = read("services/quality-inspection-results.service.ts");
  const body = svc.slice(svc.indexOf("export async function voidInspection"), svc.indexOf("export async function createTemplate"));
  assert.match(body, /computeSalesPlanCapacity\(client, Number\(req\.sales_plan_id\), \{\s*lockPlan: true,\s*excludeRequestId: requestId/);
  // fee-paid check must lock the payment row (no race with confirmation)
  assert.match(body, /FROM payment_orders WHERE id=\$1 FOR UPDATE/);
  // fail-closed on a consumed reservation
  assert.match(body, /resv\.status === "consumed"/);
});

test("markNoShow only applies while still waiting_inspection (can't strand a reopened request)", () => {
  const svc = read("services/quality-inspections.service.ts");
  const body = svc.slice(svc.indexOf("export async function markNoShow"), svc.indexOf("export async function", svc.indexOf("export async function markNoShow") + 1));
  assert.match(body, /request_status FROM quality_inspection_requests WHERE id=\$1 FOR UPDATE/);
  assert.match(body, /request_status !== "waiting_inspection"/);
});

test("start-inspection records supersedes lineage after a void", () => {
  const svc = read("services/quality-inspection-results.service.ts");
  const body = svc.slice(svc.indexOf("export async function startInspection"), svc.indexOf("export async function"));
  assert.match(svc, /voided=true ORDER BY voided_at DESC/);
  assert.match(svc, /supersedes_inspection_id/);
});
