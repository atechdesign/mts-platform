import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  resolvePermission,
  isAutomationRetryKey,
  normalizeGrantedKeys,
} from "../../lib/workflow-permission-keys";
import {
  evaluateFlagRule,
  isKilledByEnv,
} from "../../lib/workflow-feature-flags";
import {
  buildNotificationDedupeKey,
  dedupeRecipientsByUser,
  filterRecipientsByScope,
} from "../workflow-notification-dispatcher.service";
import { getNotificationTemplate } from "../workflow-notification-templates";

// Genuine pure-logic tests for Task 0.3 (permissions, flags, notifications).

// ── Permission resolution (security-critical: super_admin non-bypass) ────────
test("resolvePermission: super_admin gets automation-retry, NOT business keys", () => {
  assert.equal(resolvePermission([], "workflow.automation.retry", "super_admin"), true);
  assert.equal(resolvePermission([], "annual_plan.automation.retry", "super_admin"), true);
  // A business-approval key is NOT implicitly granted to super_admin.
  assert.equal(resolvePermission([], "annual_plan.review", "super_admin"), false);
  // …but an explicit grant works for anyone.
  assert.equal(
    resolvePermission(["annual_plan.review"], "annual_plan.review", "super_admin"),
    true,
  );
});

test("resolvePermission: a normal role needs the explicit key", () => {
  assert.equal(
    resolvePermission(["annual_plan.review"], "annual_plan.review", "geology_director"),
    true,
  );
  assert.equal(resolvePermission([], "annual_plan.review", "geology_director"), false);
  // Only super_admin gets automation-retry implicitly.
  assert.equal(resolvePermission([], "workflow.automation.retry", "geology_director"), false);
});

test("isAutomationRetryKey classifies retry keys", () => {
  assert.equal(isAutomationRetryKey("workflow.automation.retry"), true);
  assert.equal(isAutomationRetryKey("annual_plan.automation.retry"), true);
  assert.equal(isAutomationRetryKey("annual_plan.review"), false);
});

test("normalizeGrantedKeys tolerates junk input", () => {
  assert.deepEqual(normalizeGrantedKeys(["a", 1, null, "b", ""]), ["a", "b"]);
  assert.deepEqual(normalizeGrantedKeys(null), []);
  assert.deepEqual(normalizeGrantedKeys("nope"), []);
});

// ── Feature flags ────────────────────────────────────────────────────────────
test("evaluateFlagRule: env kill wins over an enabled DB rule", () => {
  const d = evaluateFlagRule({ enabled: true }, {}, true);
  assert.equal(d.enabled, false);
  assert.equal(d.source, "env_kill");
});

test("evaluateFlagRule: default off when no rule; on when enabled + no allowlist", () => {
  assert.equal(evaluateFlagRule(undefined, {}, false).enabled, false);
  assert.equal(evaluateFlagRule(undefined, {}, false).source, "default");
  assert.equal(evaluateFlagRule({ enabled: true }, {}, false).enabled, true);
  assert.equal(evaluateFlagRule({ enabled: false }, {}, false).enabled, false);
});

test("evaluateFlagRule: explicit company allowlist gates (no global-only canary)", () => {
  const rule = { enabled: true, companyAllowlist: [10, 20] };
  assert.equal(evaluateFlagRule(rule, { companyId: 10 }, false).enabled, true);
  assert.equal(evaluateFlagRule(rule, { companyId: 99 }, false).enabled, false);
  assert.equal(evaluateFlagRule(rule, {}, false).enabled, false);
});

test("isKilledByEnv: global switch or per-flag switch", () => {
  assert.equal(
    isKilledByEnv("annual_plan_v2_write_enabled", { WORKFLOW_V2_KILL_SWITCH: "true" }),
    true,
  );
  assert.equal(
    isKilledByEnv("annual_plan_v2_write_enabled", {
      WORKFLOW_KILL_ANNUAL_PLAN_V2_WRITE_ENABLED: "1",
    }),
    true,
  );
  assert.equal(isKilledByEnv("annual_plan_v2_write_enabled", {}), false);
});

// ── Notification scoping / dedupe / templates ────────────────────────────────
test("buildNotificationDedupeKey is stable per event+aggregate+recipient", () => {
  assert.equal(
    buildNotificationDedupeKey("e", "annual_plan_application", "A1", 5),
    "e:annual_plan_application:A1:5",
  );
});

test("dedupeRecipientsByUser keeps the first entry per user", () => {
  const r = dedupeRecipientsByUser([{ userId: 1 }, { userId: 2 }, { userId: 1 }]);
  assert.deepEqual(r.map((x) => x.userId), [1, 2]);
});

test("filterRecipientsByScope drops cross-company but keeps government recipients", () => {
  const recips = [
    { userId: 1, companyId: 10 },
    { userId: 2, companyId: 99 },
    { userId: 3, companyId: null },
    { userId: 4 },
  ];
  const { allowed, rejected } = filterRecipientsByScope(recips, 10);
  assert.deepEqual(allowed.map((x) => x.userId), [1, 3, 4]);
  assert.deepEqual(rejected.map((x) => x.userId), [2]);
});

test("filterRecipientsByScope with no scope allows everyone", () => {
  const { allowed, rejected } = filterRecipientsByScope(
    [{ userId: 1, companyId: 10 }],
    null,
  );
  assert.equal(allowed.length, 1);
  assert.equal(rejected.length, 0);
});

test("template renders distinct Lao/English copy + deep links", () => {
  const t = getNotificationTemplate("annual_plan.certificate_issued");
  assert.ok(t, "template exists");
  const lo = t!.render({ applicationId: "APP-1", certificateId: "C-1" }, "lo");
  const en = t!.render({ applicationId: "APP-1", certificateId: "C-1" }, "en");
  assert.ok(lo.title.length > 0 && en.title.length > 0);
  assert.notEqual(lo.title, en.title);
  const dl = t!.deepLink({ applicationId: "APP-1", certificateId: "C-1" });
  assert.match(dl.portal ?? "", /APP-1/);
  assert.match(dl.app ?? "", /C-1/);
});

// ── Source guards: dispatcher persistence + safety ───────────────────────────
test("dispatcher dedupes via unique index, redacts, and isolates failures", () => {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const svc = readFileSync(
    join(dirname(__dirname), "workflow-notification-dispatcher.service.ts"),
    "utf8",
  );
  assert.match(svc, /ON CONFLICT \(dedupe_key\) DO NOTHING/);
  assert.match(svc, /never let a notification failure roll back/i);
  assert.match(svc, /redactSecrets/);
});
