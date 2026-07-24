import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

import {
  WORKFLOW_PERMISSION_KEYS,
  FORMULA_MODULE_PERMISSIONS,
  configurePermissionForFormulaModule,
} from "../workflow-permission-keys";
import { WORKFLOW_FLAGS, evaluateFlagRule } from "../workflow-feature-flags";
import {
  WORKFLOW_NOTIFICATION_TEMPLATES,
  getNotificationTemplate,
} from "../../services/workflow-notification-templates";

/**
 * Task 0.4 contract test — extends the Workflow v2 contract to User Flows 04–06.
 * Behavioural where the surface is pure (permission mapping, flag evaluation,
 * notification rendering) + source/spec guards for the doc/OpenAPI contract.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = dirname(dirname(__dirname)); // .../src
const apiRoot = dirname(srcDir); // mts-api-v3
const repoRoot = dirname(apiRoot); // monorepo root
const read = (p: string) => readFileSync(p, "utf8");

// ── Scenario decision is server-owned & versioned (ADR 0006 E7) ──────────────
test("Flow 04 scenario codes are exactly direct_permit | quality_required", () => {
  const frag = YAML.parse(
    read(join(apiRoot, "api-spec", "fragments", "workflow-v2.yaml")),
  );
  assert.deepEqual(frag.schemas.TransportScenarioCode.enum, [
    "direct_permit",
    "quality_required",
  ]);
  // The decision snapshot carries the rule provenance + facts hash.
  assert.deepEqual(frag.schemas.TransportScenarioDecision.required, [
    "scenario",
    "ruleId",
    "ruleVersion",
    "inputsHash",
    "decidedAt",
  ]);
});

test("client scenario override + config-missing error codes are in the contract", () => {
  const frag = YAML.parse(
    read(join(apiRoot, "api-spec", "fragments", "workflow-v2.yaml")),
  );
  const errs = frag.schemas.WorkflowV2Error.properties.error.enum as string[];
  for (const code of [
    "CLIENT_SCENARIO_OVERRIDE_FORBIDDEN",
    "TRANSPORT_SCENARIO_RULE_MISSING",
    "TRANSPORT_SCENARIO_RULE_AMBIGUOUS",
    "TRANSPORT_PREREQUISITE_NOT_READY",
    "ADOPTED_CASE_FACTS_IMMUTABLE",
    "MONITORING_SOURCE_UNAUTHORIZED",
    "MONITORING_CORRELATION_AMBIGUOUS",
    "CHECKPOINT_ASSIGNMENT_REQUIRED",
    "CHECKPOINT_DOSSIER_STALE",
    "CHECKPOINT_CHECKLIST_INCOMPLETE",
    "CHECKPOINT_RELEASE_BLOCKED",
    "ONLINE_REVALIDATION_REQUIRED",
    "CONFIG_MISSING",
  ]) {
    assert.ok(errs.includes(code), `missing error code ${code}`);
  }
});

test("physical status gains export_cleared/export_exited; checkpoint child is separate", () => {
  const frag = YAML.parse(
    read(join(apiRoot, "api-spec", "fragments", "workflow-v2.yaml")),
  );
  const phys = frag.schemas.MovementPhysicalStatus.enum as string[];
  for (const s of ["checkpoint_inspecting", "export_cleared", "export_exited"]) {
    assert.ok(phys.includes(s), `physical status missing ${s}`);
  }
  // export_exited is a distinct terminal fact, not destination arrival.
  assert.deepEqual(frag.schemas.CheckpointClearanceStatus.enum, [
    "approaching",
    "awaiting_vehicle",
    "arrived",
    "inspecting",
    "held",
    "export_cleared",
    "export_exited",
  ]);
});

// ── Permission plane (Appendix C.2) ──────────────────────────────────────────
test("Flow 04-06 permission keys exist in the catalogue", () => {
  for (const k of [
    WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY,
    WORKFLOW_PERMISSION_KEYS.TRANSPORT_SCENARIO_CONFIGURE,
    WORKFLOW_PERMISSION_KEYS.TRANSPORT_SCENARIO_PUBLISH,
    WORKFLOW_PERMISSION_KEYS.MONITORING_READ_OWN,
    WORKFLOW_PERMISSION_KEYS.MONITORING_ALERT_ACKNOWLEDGE,
    WORKFLOW_PERMISSION_KEYS.MONITORING_RULE_PUBLISH,
    WORKFLOW_PERMISSION_KEYS.CHECKPOINT_RELEASE_EXECUTE,
    WORKFLOW_PERMISSION_KEYS.CHECKPOINT_RELEASE_REINSPECT,
    WORKFLOW_PERMISSION_KEYS.CHECKPOINT_TEMPLATE_CONFIGURE,
  ]) {
    assert.equal(typeof k, "string");
    assert.ok(k.length > 0);
  }
});

test("formula module → configure permission is a fail-closed allowlist", () => {
  assert.equal(
    configurePermissionForFormulaModule("annual_plan_certificate_fee"),
    "annual_plan.fee.configure",
  );
  assert.equal(
    configurePermissionForFormulaModule("quality_inspection_fee"),
    "quality_inspection.fee.configure",
  );
  assert.equal(
    configurePermissionForFormulaModule("transport_authorization_tax"),
    "transport_scenario.tax_formula.configure",
  );
  // Unknown module is rejected, never a default-granted key (cross-module IDOR).
  assert.equal(configurePermissionForFormulaModule("some_other_module"), null);
  assert.equal(configurePermissionForFormulaModule(""), null);
  assert.equal(Object.keys(FORMULA_MODULE_PERMISSIONS).length, 3);
});

// ── Feature flags default OFF (canary-per-action) ────────────────────────────
test("Flow 04-06 flags evaluate disabled with no DB rule", () => {
  for (const flag of [
    WORKFLOW_FLAGS.TRANSPORT_SCENARIO_V2_READ,
    WORKFLOW_FLAGS.TRANSPORT_SCENARIO_V2_WRITE,
    WORKFLOW_FLAGS.MONITORING_V2_READ,
    WORKFLOW_FLAGS.MONITORING_ALERT_ACTIONS,
    WORKFLOW_FLAGS.CHECKPOINT_CLEARANCE_V2_READ,
    WORKFLOW_FLAGS.CHECKPOINT_INSPECTION_V2_WRITE,
    WORKFLOW_FLAGS.CHECKPOINT_EXPORT_EXIT_ACTION,
  ]) {
    assert.equal(typeof flag, "string");
    // No rule → disabled by default (Phase 0 state).
    const decision = evaluateFlagRule(undefined, {}, false);
    assert.equal(decision.enabled, false);
    assert.equal(decision.source, "default");
  }
});

// ── Notification templates render Lao/English without leaking secrets ─────────
test("Flow 04-06 notification templates render both locales, no secret fields", () => {
  const params = {
    requestId: "req-1",
    manifestId: "mf-1",
    permitId: "EP-1",
    alertId: "al-1",
    scenario: "quality_required",
    ruleVersion: 3,
    severity: "red",
    alertType: "off_route",
    subject: "trip-9",
    checkpointName: "Boten",
    // secret-ish fields the template must ignore
    token: "SECRET-TOKEN",
    hmac: "deadbeef",
    qrSecret: "qr-secret",
  };
  for (const key of [
    "transport_movement.scenario_decided",
    "transport_tax.qr_issued",
    "movement_epermit.issued",
    "monitoring_alert.opened",
    "checkpoint.arrived",
    "checkpoint.held",
    "checkpoint.export_cleared",
    "checkpoint.export_exited",
  ]) {
    const tpl = getNotificationTemplate(key);
    assert.ok(tpl, `missing template ${key}`);
    for (const locale of ["lo", "en"] as const) {
      const r = tpl!.render(params, locale);
      assert.ok(r.title.length > 0 && r.body.length > 0);
      const blob = `${r.title}\n${r.body}`;
      for (const secret of ["SECRET-TOKEN", "deadbeef", "qr-secret"]) {
        assert.ok(!blob.includes(secret), `${key}/${locale} leaked a secret`);
      }
    }
    // Deep links never carry a raw secret either.
    const links = JSON.stringify(tpl!.deepLink(params));
    for (const secret of ["SECRET-TOKEN", "deadbeef", "qr-secret"]) {
      assert.ok(!links.includes(secret), `${key} deep-link leaked a secret`);
    }
  }
  assert.ok(
    Object.keys(WORKFLOW_NOTIFICATION_TEMPLATES).length >= 12,
    "expected the Flow 01-06 template set",
  );
});

// ── Doc contract carries the E7–E10 decisions ────────────────────────────────
test("ADR 0006 + state machine + api contract encode Flow 04-06", () => {
  const adr = read(
    join(
      repoRoot,
      "claude-rules",
      "decisions",
      "0006-annual-quality-movement-workflow.md",
    ),
  );
  assert.match(adr, /E7 — Flow 04/);
  assert.match(adr, /E8 — Flow 05/);
  assert.match(adr, /E9 — Flow 06/);
  assert.match(adr, /transport_movement_request` is the orchestration parent/);
  assert.match(adr, /CLIENT_SCENARIO_OVERRIDE_FORBIDDEN/);

  const sm = read(join(repoRoot, "docs", "mts-workflow-v2-state-machine.md"));
  assert.match(sm, /Flow 04 — Conditional Transport Authorization/);
  assert.match(sm, /Flow 05 — Three-dimension Monitoring/);
  assert.match(sm, /Flow 06 — Export Checkpoint Verification/);
  assert.match(sm, /export_exited` is not destination arrival/);

  const ac = read(join(repoRoot, "docs", "mts-workflow-v2-api-contract.md"));
  assert.match(ac, /transport-movement-requests/);
  assert.match(ac, /workflow-formulas/);
  assert.match(ac, /never changes transport state/);
});
