import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const svc = readFileSync(join(servicesDir, "flow06", "checkpoint-clearance.service.ts"), "utf8");
const routes = readFileSync(join(srcDir, "routes", "checkpoint-clearance.ts"), "utf8");

test("every clearance mutation rechecks the officer's active assignment", () => {
  // arrival, submit and exit all call requireActiveAssignment.
  const calls = svc.match(/requireActiveAssignment\(client, Number\(actor\.id\), checkpointId\)/g) ?? [];
  assert.ok(calls.length >= 3, "assignment rechecked in arrival + submit + exit");
});

test("the inspection result is server-derived, never taken from the client", () => {
  assert.match(svc, /evaluateChecklist\(/);
  assert.match(svc, /deriveClearanceResult\(outcome\)/);
  // The client sends answers, not an overall result — no req.body.result / outcome read.
  assert.doesNotMatch(svc, /answers\.result|input\.outcome|input\.result/);
});

test("a missing required answer is rejected, never coerced to na", () => {
  assert.match(svc, /if \(!evaluation\.ok\)[\s\S]*CHECKLIST_INCOMPLETE/);
  assert.match(svc, /missingRequired: evaluation\.missingRequired/);
});

test("export exit posts ZERO stockyard and never sets manifest arrived/closed", () => {
  // The exit path must not touch the manifest status/movement lane or any stockyard poster.
  assert.doesNotMatch(svc, /ensureStockyardTransactionForManifest/);
  assert.doesNotMatch(svc, /UPDATE transport_manifests/);
  assert.doesNotMatch(svc, /movement_status\s*=/); // never assigns the physical lane
  assert.doesNotMatch(svc, /stockpile_transactions|postStockpileMovement/);
  assert.match(svc, /checkpoint_export_exited/); // it appends an EVENT only
});

test("reinspection is a new attempt over the immutable prior (no overwrite)", () => {
  assert.match(svc, /attemptNo = Number\(clr\.attempt_no \?\? 0\) \+ 1/);
  assert.match(svc, /INSERT INTO checkpoint_inspections/);
  assert.doesNotMatch(svc, /UPDATE checkpoint_inspections/); // never mutates a past attempt
});

test("[review-fix] every write action requires an idempotency key (null key can't defeat dedup)", () => {
  assert.match(svc, /function requireIdempotencyKey/);
  assert.match(svc, /IDEMPOTENCY_KEY_REQUIRED/);
  // arrival, submit and exit each validate the key.
  assert.ok((svc.match(/requireIdempotencyKey\(/g) ?? []).length >= 4);
});

test("[review-fix] cross-checkpoint bypass closed — officer must be at the vehicle's actual checkpoint", () => {
  assert.match(svc, /function assertCheckpointMatch/);
  assert.match(svc, /CHECKPOINT_MISMATCH/);
  // submit AND exit assert the match.
  assert.ok((svc.match(/assertCheckpointMatch\(clr, checkpointId\)/g) ?? []).length >= 2);
});

test("[review-fix] empty-template vacuous pass closed + getClearance is scope-checked", () => {
  assert.match(svc, /evaluation\.noActiveItems[\s\S]*CHECKLIST_NO_ITEMS/);
  assert.match(svc, /getClearance\(manifestId: string, actor: ClearanceActor\)/);
  assert.match(svc, /resolveActiveAssignment\(pool as any, Number\(actor\.id\), String\(row\.checkpoint_id\)\)[\s\S]*CLEARANCE_FORBIDDEN/);
});

test("[review-fix] createAssignment serializes per-officer with an advisory lock (TOCTOU)", () => {
  const asgSvc = readFileSync(join(servicesDir, "flow06", "checkpoint-assignment.service.ts"), "utf8");
  assert.match(asgSvc, /pg_advisory_xact_lock\(hashtext\(\$1\)\)/);
  assert.match(asgSvc, /ckpt-assign:\$\{input\.officerUserId\}/);
});

test("[inbox] officer work-queue is scoped to active-assignment checkpoints (no leak)", () => {
  assert.match(svc, /export async function getCheckpointInbox/);
  assert.match(svc, /c\.checkpoint_id IN \(\s*\n\s*SELECT checkpoint_id FROM checkpoint_officer_assignments/);
  assert.match(svc, /officer_user_id=\$1 AND active = true/);
  // inbox route precedes the /:manifestId route so "inbox" isn't captured as a param.
  const idxInbox = routes.indexOf('"/checkpoint-clearances/inbox"');
  const idxParam = routes.indexOf('"/checkpoint-clearances/:manifestId"');
  assert.ok(idxInbox > -1 && idxParam > -1 && idxInbox < idxParam, "inbox route registered before :manifestId");
});

test("routes are assignment/flag/permission gated and registered", () => {
  assert.match(routes, /flagGate\(WORKFLOW_FLAGS\.CHECKPOINT_INSPECTION_V2_WRITE\)/);
  assert.match(routes, /flagGate\(WORKFLOW_FLAGS\.CHECKPOINT_EXPORT_EXIT_ACTION\)/);
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.CHECKPOINT_ASSIGNMENT_CONFIGURE\)/);
  const index = readFileSync(join(srcDir, "routes", "index.ts"), "utf8");
  assert.match(index, /router\.use\(checkpointClearanceRouter\)/);
});
