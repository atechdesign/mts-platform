import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const svc = readFileSync(join(servicesDir, "flow05", "route-deviation.service.ts"), "utf8");
const gps = readFileSync(join(servicesDir, "flow03", "gps-trip.service.ts"), "utf8");

test("deviation is measured against the manifest's LATEST corridor", () => {
  assert.match(svc, /FROM trip_route_corridors WHERE manifest_id=\$1 ORDER BY version DESC LIMIT 1/);
  assert.match(svc, /pointToPolylineMeters\(point, geometry\)/);
});

test("no corridor → silent (configured:false), no false alarms", () => {
  assert.match(svc, /if \(!corr\) return \{ configured: false \}/);
  assert.match(svc, /if \(!dev\.configured \|\| !dev\.beyond/);
});

test("a beyond-tolerance point raises deduped incidents via the published ruleset", () => {
  assert.match(svc, /WHERE status='published'/);
  assert.match(svc, /evaluateAlertRules\(\{ routeDeviationMeters: dev\.deviationMeters \}/);
  assert.match(svc, /incidentDedupeKey\(\{ ruleKey: t\.ruleKey/);
});

test("defineCorridor validates a ≥2-point [lng,lat] polyline", () => {
  assert.match(svc, /input\.geometry\.length < 2/);
  assert.match(svc, /COALESCE\(MAX\(version\),0\)\+1/); // versioned
});

test("GPS ingest wires the deviation check best-effort on a FRESH bound point", () => {
  assert.match(gps, /if \(!deduped && manifestId\) \{[\s\S]*evaluateGpsDeviation[\s\S]*\.catch\(\(\) => undefined\)/);
});

test("corridor route is registered + permission-gated", () => {
  const routes = readFileSync(join(srcDir, "routes", "monitoring.ts"), "utf8");
  assert.match(routes, /\/transport-manifests\/:id\/route-corridor[\s\S]*requirePermission\(WORKFLOW_PERMISSION_KEYS\.MONITORING_SOURCE_CONFIGURE\)/);
});
