import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const svc = readFileSync(join(servicesDir, "flow04", "transport-movement-request.service.ts"), "utf8");
const routes = readFileSync(join(srcDir, "routes", "transport-movement-requests.ts"), "utf8");

test("submit is default-closed: refuses when no scenario rule matches", () => {
  // Must classify from the published ruleset and reject the unmatched case —
  // never silently assume direct_permit.
  assert.match(svc, /evaluateTransportScenario/);
  assert.match(svc, /if \(!decision\.matched\)[\s\S]*TRANSPORT_SCENARIO_RULE_MISSING/);
});

test("submit holds capacity under the plan lock via the shared primitive", () => {
  assert.match(svc, /computeSalesPlanCapacity\(client, Number\(req\.sales_plan_id\), \{[\s\S]*lockPlan: true/);
  assert.match(svc, /excludeTransportRequestId: id/);
  assert.match(svc, /TMR_INSUFFICIENT_CAPACITY/);
});

test("accept KEEPS the hold; reject/changes RELEASE it", () => {
  // Only the non-accept branch releases the reservation.
  assert.match(svc, /if \(decision !== "accept"\)[\s\S]*status='released'/);
});

test("every mutation is guarded by optimistic lock + writes an immutable revision", () => {
  assert.match(svc, /assertVersion\(req, expectedVersion\)/);
  assert.match(svc, /lock_version=lock_version\+1/);
  assert.match(svc, /INSERT INTO transport_movement_request_revisions/);
});

test("cross-company access is refused in lockOwnRequest", () => {
  assert.match(svc, /Number\(row\.company_id\) !== Number\(companyId\)\) throw new TMRForbiddenError/);
});

test("routes gate writes on the scenario-v2 flag and correct permission keys", () => {
  assert.match(routes, /isFlagEnabled\(WORKFLOW_FLAGS\.TRANSPORT_SCENARIO_V2_WRITE/);
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.TRANSPORT_MOVEMENT_COMPANY\)/);
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.TRANSPORT_MOVEMENT_REVIEW\)/);
});

test("router is registered in the API router", () => {
  const index = readFileSync(join(srcDir, "routes", "index.ts"), "utf8");
  assert.match(index, /import transportMovementRequestsRouter from "\.\/transport-movement-requests"/);
  assert.match(index, /router\.use\(transportMovementRequestsRouter\)/);
});

test("listMine exposes the direct-permit fiscal state (tax order + issued permit)", () => {
  // The company needs the post-acceptance state in one read to assess → pay → see
  // the permit. entity_id is text, r.id is uuid — the join MUST cast to avoid a 500.
  assert.match(svc, /r\.payment_order_id, r\.permit_id/);
  assert.match(svc, /tax\.amount AS tax_amount, tax\.currency AS tax_currency, tax\.status AS tax_status/);
  // paid_at drives the portal's bounded fast-poll (stop polling a never-issued permit).
  assert.match(svc, /tax\.paid_at AS tax_paid_at/);
  assert.match(svc, /SELECT po\.amount, po\.currency, po\.status, po\.paid_at/);
  assert.match(svc, /po\.purpose = 'transport_authorization_tax'/);
  assert.match(svc, /po\.entity_id = r\.id::text/);
});

test("listMine exposes the latest review decision + note for the respond-to-review UX", () => {
  // The company needs to see WHY a request was returned; read from the latest
  // 'reviewed' revision, not a mutable column.
  assert.match(svc, /export async function listMine/);
  assert.match(svc, /LEFT JOIN LATERAL[\s\S]*diff->>'event' = 'reviewed'[\s\S]*ORDER BY rev\.revision_no DESC/);
  assert.match(svc, /rv\.review_decision, rv\.review_note/);
});

test("reviseRequest edits own draft/changes_requested only, re-asserts plan ownership, validates ids", () => {
  assert.match(svc, /export async function reviseRequest/);
  // editable-status gate + optimistic lock + own-company lock (via lockOwnRequest)
  assert.match(svc, /if \(!EDITABLE\.has\(req\.status\)\)[\s\S]*Cannot edit from status/);
  assert.match(svc, /lockOwnRequest\(client, id, companyId\)/);
  // salesPlanId validated to a positive integer BEFORE it reaches an integer column
  assert.match(svc, /Number\.isInteger\(p\) \|\| p <= 0[\s\S]*TMR_SALES_PLAN_INVALID/);
  // IDOR: a changed plan is re-checked for company ownership
  assert.match(svc, /planIdOverride != null && planIdOverride !== Number\(req\.sales_plan_id\)/);
  assert.match(svc, /Sales plan belongs to another company/);
  // an edit is a durable revision, not a silent mutation
  assert.match(svc, /event: "revised"/);
});

test("createDraft also validates salesPlanId is a positive integer", () => {
  assert.match(svc, /Number\.isInteger\(salesPlanId\) \|\| salesPlanId <= 0[\s\S]*TMR_SALES_PLAN_INVALID/);
});

test("PATCH edit route is flag-gated + company-permission-scoped", () => {
  assert.match(routes, /router\.patch\(\s*"\/transport-movement-requests\/:id"/);
  assert.match(routes, /reviseRequest\(actorOf\(req\), String\(req\.params\.id\), patch, expectedVersion\)/);
});
