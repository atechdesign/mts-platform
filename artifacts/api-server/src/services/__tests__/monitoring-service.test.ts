import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);

const svc = readFileSync(join(servicesDir, "flow05", "monitoring.service.ts"), "utf8");

test("ingestion dedupes on the partial source_event_id index (predicate carried)", () => {
  assert.match(svc, /ON CONFLICT \(source_event_id\) WHERE source_event_id IS NOT NULL DO NOTHING/);
});

test("correlation is by strong facts; the manifest is never mutated here", () => {
  assert.match(svc, /correlateCheckpointPassage/);
  assert.doesNotMatch(svc, /UPDATE transport_manifests/);
});

test("only non-terminal manifests are live candidates", () => {
  assert.match(svc, /TERMINAL_MANIFEST = new Set\(\["cancelled", "rejected", "closed", "exported", "arrived"\]\)/);
  assert.match(svc, /active: !TERMINAL_MANIFEST\.has/);
});

test("source liveness stamping is best-effort (never fails ingestion)", () => {
  assert.match(svc, /UPDATE monitoring_sources[\s\S]*last_observed_at/);
  assert.match(svc, /\.catch\(\(\) => undefined\)/);
});

test("device ingest is HARDWARE-authenticated (HMAC), not a user JWT", () => {
  assert.match(svc, /export async function ingestCheckpointPassage/);
  assert.match(svc, /verifyDeviceHmac\(\s*deviceId,\s*String\(input\.signature\)/);
  // No signature / bad HMAC → unauthorized, before any DB write.
  assert.match(svc, /if \(!deviceId \|\| !input\.signature \|\| !sourceEventId\) return \{ ok: false, reason: "unauthorized" \}/);
  assert.match(svc, /if \(!dev\) return \{ ok: false, reason: "unauthorized" \}/);
  const routes = readFileSync(join(dirname(servicesDir), "routes", "monitoring.ts"), "utf8");
  assert.match(routes, /\/integrations\/checkpoint\/passages/);
});

test("rule-driven raising: a fresh reading evaluates published rules + raises deduped incidents, best-effort", () => {
  assert.match(svc, /evaluateAlertRules\(/);
  assert.match(svc, /WHERE status='published'/);
  assert.match(svc, /incidentDedupeKey\(\{ ruleKey: t\.ruleKey/);
  assert.match(svc, /raiseIncident\(/);
  // only fresh (non-deduped) readings raise, and it must never fail ingestion.
  assert.match(svc, /if \(!result\.deduped\) \{[\s\S]*applyPassageAlertRules[\s\S]*\.catch\(\(\) => undefined\)/);
});
