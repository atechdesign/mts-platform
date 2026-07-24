import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicePath = join(__dirname, "../flow06/checkpoint-clearance.service.ts");
const routePath = join(__dirname, "../../routes/checkpoint-clearance.ts");

assert.equal(existsSync(servicePath), true, "checkpoint clearance service should exist");
assert.equal(existsSync(routePath), true, "checkpoint clearance route should exist");

const service = readFileSync(servicePath, "utf8");
const route = readFileSync(routePath, "utf8");

assert.match(
  service,
  /export async function getCompanyCheckpointStatus/,
  "service must expose a company-scoped read-only checkpoint status helper",
);

assert.match(
  service,
  /FROM transport_manifests tm[\s\S]*LEFT JOIN checkpoint_clearances c[\s\S]*WHERE tm\.id=\$1 AND tm\.company_id=\$2/,
  "company status query must scope manifest reads by transport_manifests.company_id",
);

assert.match(
  service,
  /SELECT action, occurred_at[\s\S]*FROM checkpoint_clearance_events[\s\S]*WHERE clearance_id=\$1/,
  "company status timeline must expose only safe event action/timestamp fields",
);

assert.doesNotMatch(
  service,
  /SELECT action, actor_user_id, occurred_at, payload[\s\S]*getCompanyCheckpointStatus/,
  "company status must not expose officer actor ids or raw event payload",
);

assert.match(
  service,
  /canCompanyAct:\s*false/,
  "company status must explicitly advertise no company mutation affordance",
);

assert.match(
  service,
  /nextInstruction/,
  "company status must include a safe next instruction for the portal",
);

assert.match(
  route,
  /getCompanyCheckpointStatus/,
  "route must import and use getCompanyCheckpointStatus",
);

const companyRouteIndex = route.indexOf('"/checkpoint-clearances/company-status/:manifestId"');
const officerRouteIndex = route.indexOf('"/checkpoint-clearances/:manifestId"');
assert.ok(companyRouteIndex >= 0, "company status route must exist");
assert.ok(
  officerRouteIndex >= 0 && companyRouteIndex < officerRouteIndex,
  "company status route must be registered before the officer :manifestId route",
);

assert.match(
  route,
  /"\/checkpoint-clearances\/company-status\/:manifestId"[\s\S]*flagGate\(WORKFLOW_FLAGS\.CHECKPOINT_CLEARANCE_V2_READ\)[\s\S]*ok\(/,
  "company status route should use the Flow 06 read flag and standard ok(data) envelope",
);

console.log("Checkpoint company status guards passed");
