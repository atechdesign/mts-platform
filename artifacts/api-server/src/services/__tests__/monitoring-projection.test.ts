import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const svc = readFileSync(join(servicesDir, "flow05", "monitoring-projection.service.ts"), "utf8");
const routes = readFileSync(join(srcDir, "routes", "monitoring.ts"), "utf8");

test("projections are company-scoped ($national OR company_id) — no cross-company leak", () => {
  // Every scoped query gates on the national flag OR the caller's company.
  assert.ok((svc.match(/\$1::boolean OR (?:company_id|m\.company_id) = \$2/g) ?? []).length >= 3);
});

test("freshness is classified per source; rollup ignores not_configured sources", () => {
  assert.match(svc, /classifyFreshness\(\{ configured: row\.enabled !== false/);
  assert.match(svc, /sources\.filter\(\(s\) => s\.freshness !== "not_configured"\)/);
});

test("read routes gate on the read flag + MONITORING_READ_OWN permission", () => {
  assert.match(routes, /isFlagEnabled\(WORKFLOW_FLAGS\.MONITORING_V2_READ/);
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.MONITORING_READ_OWN\)/);
});

test("incident actions gate on the alert-actions flag + the correct permission per action", () => {
  assert.match(routes, /isFlagEnabled\(WORKFLOW_FLAGS\.MONITORING_ALERT_ACTIONS/);
  assert.match(routes, /acknowledge: WORKFLOW_PERMISSION_KEYS\.MONITORING_ALERT_ACKNOWLEDGE/);
  assert.match(routes, /resolve: WORKFLOW_PERMISSION_KEYS\.MONITORING_ALERT_RESOLVE/);
});

test("router is registered", () => {
  const index = readFileSync(join(srcDir, "routes", "index.ts"), "utf8");
  assert.match(index, /import monitoringRouter from "\.\/monitoring"/);
  assert.match(index, /router\.use\(monitoringRouter\)/);
});
