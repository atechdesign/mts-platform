import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANNUAL_PLAN_NOTIFICATION_TARGETS,
  notificationTargetFor,
  shouldNotify,
} from "../../lib/annual-plan-notifications";

// Flow 01 · Stage 3 — configurable per-transition notification targets + the
// immutable audit-trail query. Pure config assertions + source guards (the
// behavioural path is the live-DB drive).

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("reject / request-revision now target the company (previously silent)", () => {
  assert.equal(notificationTargetFor("review_reject")?.audience, "company");
  assert.equal(notificationTargetFor("review_changes_requested")?.audience, "company");
  assert.equal(notificationTargetFor("review_reject")?.type, "annual_plan_rejected");
  assert.equal(
    notificationTargetFor("review_changes_requested")?.type,
    "annual_plan_changes_requested",
  );
});

test("approval targets the company; submit targets the next approver step", () => {
  assert.equal(notificationTargetFor("review_approve")?.audience, "company");
  assert.equal(notificationTargetFor("submitted")?.audience, "next_step_approvers");
});

test("cancel and unknown transitions send no notification", () => {
  assert.equal(notificationTargetFor("cancelled"), null);
  assert.equal(shouldNotify("cancelled"), false);
  assert.equal(notificationTargetFor("draft_updated"), null);
  assert.equal(shouldNotify("nonexistent_event"), false);
});

test("every configured target has a non-empty type + channels unless 'none'", () => {
  for (const [key, cfg] of Object.entries(ANNUAL_PLAN_NOTIFICATION_TARGETS)) {
    assert.ok(cfg.type.length > 0, `${key} must carry a type tag`);
    if (cfg.audience !== "none") {
      assert.ok(cfg.channels.length > 0, `${key} audience needs at least one channel`);
    }
  }
});

test("service dispatches the company decision notification on reject/changes", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  // Helper exists and is fed the decision + application + reason.
  assert.match(svc, /function notifyCompanyReviewDecision/);
  assert.match(svc, /notifyCompanyReviewDecision\(body\.decision, app, id, body\.reason \?\? null\)/);
  // It resolves the target from the configurable map, not a hard-coded literal.
  assert.match(svc, /notificationTargetFor\(eventKey\)/);
});

test("audit-trail service returns a normalized immutable projection", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /export async function getAuditTrail/);
  // Authorised like the detail read (company sees its own; gov via canRead).
  assert.match(svc, /getAuditTrail[\s\S]*canRead\(actor, application\)/);
  // Sourced from the immutable workflow_events log.
  assert.match(svc, /getAuditTrail[\s\S]*listWorkflowEvents\(AGG, id\)/);
  // Each entry surfaces actor id, role and timestamp.
  assert.match(svc, /actorUserId: e\.actorUserId/);
  assert.match(svc, /actorRole: e\.actorRole/);
  assert.match(svc, /occurredAt: e\.occurredAt/);
});

test("audit endpoint is mounted read-gated on the application", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  assert.match(routes, /\/annual-plan-applications\/:id\/audit"[\s\S]*getAuditTrailHandler/);
});

test("certificate signing records the signer as the audit actor", () => {
  const cert = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  assert.match(cert, /eventType: "certificate_issued"[\s\S]*actorUserId: signer\.signerUserId/);
  assert.match(cert, /eventType: "certificate_issued"[\s\S]*actorRole: signer\.role/);
});
