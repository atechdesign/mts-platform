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
const tracking = read("pages/CompanyTrackingPage.tsx");

assert.match(api, /\/api\/monitoring\/mine-area/, "portal monitoring API must read mine-area projection");
assert.match(api, /\/api\/monitoring\/checkpoint/, "portal monitoring API must read checkpoint projection");
assert.match(api, /fetchCompanyMineAreaMonitoring/, "monitoring API should expose a mine-area helper");
assert.match(api, /fetchCompanyCheckpointMonitoring/, "monitoring API should expose a checkpoint helper");
assert.match(api, /toCompanyMonitoringSourceRows/, "monitoring API should normalize source rows for deep views");
assert.doesNotMatch(
  api,
  /\/api\/monitoring\/(?:mine-area|checkpoint)[^`"']*(companyId|company_id|tin=)/,
  "deep monitoring helpers must rely on auth scope, not caller-sent company scope",
);

assert.match(
  tracking,
  /key:\s*"mine-area-monitoring"[\s\S]*needs:\s*"auth"/,
  "CompanyTrackingPage must expose auth-scoped mine-area monitoring",
);
assert.match(
  tracking,
  /key:\s*"checkpoint-monitoring"[\s\S]*needs:\s*"auth"/,
  "CompanyTrackingPage must expose auth-scoped checkpoint monitoring",
);
assert.match(
  tracking,
  /fetchCompanyMineAreaMonitoring[\s\S]*fetchCompanyCheckpointMonitoring/,
  "CompanyTrackingPage must load both deep monitoring projections",
);
assert.match(
  tracking,
  /TripAlertBadge[\s\S]*status=\{r\.freshness\}[\s\S]*incidentCount=\{r\.incidentCount\}/,
  "deep monitoring rows must show read-only freshness/alert badges",
);
assert.match(
  tracking,
  /liveFeedState|recentPassageCount/,
  "deep monitoring rows must show live-feed availability and checkpoint passage evidence",
);
assert.doesNotMatch(
  tracking,
  /\/api\/monitoring\/(?:mine-area|checkpoint)[^`"']*(companyId|tin)|acknowledge|resolve|dismiss|apiRequest\("POST"/,
  "CompanyTrackingPage deep monitoring must not send scope params or expose government incident actions",
);

console.log("company monitoring deep view guards passed");
