import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relativePath) {
  const filePath = join(srcRoot, relativePath);
  assert.equal(existsSync(filePath), true, `${relativePath} should exist`);
  return readFileSync(filePath, "utf8");
}

const api = read("lib/monitoringApi.ts");
const badge = read("components/monitoring/TripAlertBadge.tsx");
const tracking = read("pages/CompanyTrackingPage.tsx");

assert.match(api, /\/api\/monitoring\/in-transit/, "portal monitoring API must read in-transit projection");
assert.match(api, /\/api\/monitoring\/incidents/, "portal monitoring API must read incident projection");
assert.doesNotMatch(api, /companyId=|company_id=|tin=/, "monitoring API helper must rely on auth scope, not caller-sent company scope");
assert.match(api, /apiRequest\("GET"/, "monitoring API helper must use authenticated apiRequest GET calls");

assert.match(
  badge,
  /live[\s\S]*stale[\s\S]*unavailable[\s\S]*not_configured/,
  "TripAlertBadge must distinguish freshness states instead of mapping stale/unavailable to live",
);
assert.doesNotMatch(
  badge,
  /apiRequest\("POST"|acknowledge|resolve|dismiss/,
  "TripAlertBadge must stay read-only",
);

assert.match(
  tracking,
  /fetchCompanyInTransitMonitoring[\s\S]*fetchCompanyMonitoringIncidents/,
  "CompanyTrackingPage must load both monitoring projection and incidents",
);
assert.match(
  tracking,
  /key:\s*"trip-monitoring"[\s\S]*needs:\s*"auth"/,
  "CompanyTrackingPage must expose an auth-scoped trip monitoring tab",
);
assert.match(
  tracking,
  /<TripAlertBadge[\s\S]*status=\{r\.status\}[\s\S]*incidentCount=\{r\.incidentCount\}/,
  "trip monitoring tab must render read-only freshness and alert badge",
);
assert.doesNotMatch(
  tracking,
  /\/api\/monitoring\/(?:in-transit|incidents)[^`"']*(companyId|tin)|acknowledge|resolve|dismiss|apiRequest\("POST"/,
  "CompanyTrackingPage monitoring tab must not send scope params or expose incident actions",
);

console.log("company trip tracking scope guards passed");
