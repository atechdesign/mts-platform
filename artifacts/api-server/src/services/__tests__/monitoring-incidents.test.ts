import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const libDir = join(dirname(servicesDir), "lib");

const svc = readFileSync(join(servicesDir, "flow05", "monitoring-incidents.service.ts"), "utf8");
const schema = readFileSync(join(libDir, "monitoring-schema.ts"), "utf8");

test("dedupe is among OPEN incidents only (recurrence after resolve is allowed)", () => {
  assert.match(schema, /uniq_incident_dedupe_open[\s\S]*WHERE status IN \('open','acknowledged'\)/);
  assert.match(svc, /ON CONFLICT \(dedupe_key\) WHERE status IN \('open','acknowledged'\) DO NOTHING/);
});

test("a repeat observation folds into the open incident + appends an event", () => {
  assert.match(svc, /status IN \('open','acknowledged'\)[\s\S]*FOR UPDATE/);
  assert.match(svc, /appendEvent\(id, "observed"/);
  assert.match(svc, /created: false/);
});

test("raising an incident never auto-issues a legal hold", () => {
  // The service only writes monitoring_alert_* — it must not touch manifests/cases.
  assert.doesNotMatch(svc, /UPDATE transport_manifests/);
  assert.doesNotMatch(svc, /movement_cases/);
});

test("lifecycle transitions are optimistic-locked + terminal-guarded", () => {
  assert.match(svc, /OPEN_STATES = new Set\(\["open", "acknowledged"\]\)/);
  assert.match(svc, /INCIDENT_TERMINAL/);
  assert.match(svc, /Number\(inc\.version\) !== Number\(expectedVersion\)/);
  assert.match(svc, /STALE_VERSION/);
});
