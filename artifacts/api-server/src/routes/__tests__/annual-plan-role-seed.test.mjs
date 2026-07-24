import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const apiRoot = join(__dirname, "../../..");

const departmentSeed = readFileSync(
  join(apiRoot, "scripts/seed-department-roles.ts"),
  "utf8",
);
const quickLoginSeed = readFileSync(
  join(apiRoot, "scripts/seed-role-quick-login.ts"),
  "utf8",
);

assert.match(
  departmentSeed,
  /geology_director:\s*\[[\s\S]*annual_plan\.review/,
  "geology_director must have annual_plan.review for Flow 01 DGM approval",
);
assert.match(
  departmentSeed,
  /geology_director:\s*\[[\s\S]*quality_inspection\.review/,
  "geology_director must have quality_inspection.review for Flow 02 quality approval",
);

assert.match(
  departmentSeed,
  /ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່/,
  "geology_director display/user name should use the requested full department name",
);

assert.match(
  departmentSeed,
  /roleName === "minister"/,
  "department seed should build a role_permissions row for minister",
);

const ministerVisibleBlock = departmentSeed.match(/const MINISTER_VISIBLE = \[([\s\S]*?)\];/);
assert.ok(ministerVisibleBlock, "department seed should define the minister-visible route list");
assert.match(
  ministerVisibleBlock[1],
  /"\/annual-plan-certificate-register"/,
  "minister should see the annual quota approval certificate signature/stamp usage register",
);
assert.doesNotMatch(
  ministerVisibleBlock[1],
  /"\/approval-management"|"\/quota-management"|"\/org-chart"/,
  "minister should not receive broad approval, quota, or org-chart menus",
);

assert.match(
  departmentSeed,
  /COALESCE\(\s*\(\s*SELECT jsonb_agg\(DISTINCT k\)[\s\S]*\),\s*'\[\]'::jsonb\s*\)/,
  "department seed should never write null permission_keys for roles with no extra permission keys",
);

assert.match(
  departmentSeed,
  /email:\s*"minister@mts\.com"[\s\S]*role:\s*"minister"[\s\S]*pw:\s*"12345678"/,
  "department seed should create the minister user with requested password 12345678",
);

assert.match(
  departmentSeed,
  /buildDummySignatureDataUrl/,
  "department seed should seed a minister signature",
);

assert.match(
  departmentSeed,
  /buildDummyStampDataUrl/,
  "department seed should seed a minister stamp",
);

assert.match(
  departmentSeed,
  /document_signing_authorities[\s\S]*annual_plan_certificate/,
  "department seed should configure annual_plan_certificate signing authority",
);

assert.match(
  quickLoginSeed,
  /email:\s*"minister@mts\.com"[\s\S]*expectedRole:\s*"minister"[\s\S]*password:\s*"12345678"/,
  "quick-login seed should expose minister login with requested password 12345678",
);
