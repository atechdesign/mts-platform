import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const sourcePath = join(__dirname, "../concessionProjectActivity.ts");

assert.ok(existsSync(sourcePath), "concessionProjectActivity helper should exist");

const { outputText } = ts.transpileModule(readFileSync(sourcePath, "utf8"), {
  compilerOptions: {
    esModuleInterop: true,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", "require", outputText);
run(module, module.exports, require);

const {
  ACTIVE_PROJECT_ACTIVITY_STATUS,
  INACTIVE_PROJECT_ACTIVITY_STATUS,
  buildActiveConcessionProjectIdSet,
  getConcessionProjectActivityStatus,
} = module.exports;

assert.equal(
  ACTIVE_PROJECT_ACTIVITY_STATUS,
  "ດຳເນີນການຢູ່",
  "Active project activity status should match the requested Lao label",
);
assert.equal(
  INACTIVE_PROJECT_ACTIVITY_STATUS,
  "ບໍ່ມີການເຄື່ອນໄຫວ",
  "Inactive project activity status should match the requested Lao label",
);

const activeIds = buildActiveConcessionProjectIdSet([
  {
    concessionProjectId: 160,
    annual: 1200,
    salesPlanQty: 0,
    declaration: 0,
    transport: 0,
    used: 0,
  },
  {
    concessionProjectIds: [161, "162", 0, null, "bad"],
    annual: 0,
    salesPlanQty: 500,
    declaration: 0,
    transport: 0,
    used: 0,
  },
  {
    concessionProjectId: 163,
    annual: 0,
    salesPlanQty: 0,
    declaration: 12,
    transport: 0,
    used: 0,
  },
  {
    concessionProjectId: 164,
    annual: 0,
    salesPlanQty: 0,
    declaration: 0,
    transport: 0,
    used: 0,
  },
  {
    concessionProjectId: 165,
    annual: 900,
    salesPlanQty: 0,
    declaration: 0,
    transport: 0,
    used: 0,
    approval: "rejected",
  },
]);

assert.deepEqual(
  Array.from(activeIds).sort((a, b) => a - b),
  [160, 161, 162, 163],
  "active project ids should come only from live annual quota, sales plan, or movement rows",
);

assert.equal(
  getConcessionProjectActivityStatus({ id: 160 }, activeIds),
  ACTIVE_PROJECT_ACTIVITY_STATUS,
);
assert.equal(
  getConcessionProjectActivityStatus({ id: "162" }, activeIds),
  ACTIVE_PROJECT_ACTIVITY_STATUS,
);
assert.equal(
  getConcessionProjectActivityStatus({ id: 164 }, activeIds),
  INACTIVE_PROJECT_ACTIVITY_STATUS,
);
assert.equal(
  getConcessionProjectActivityStatus({ id: null }, activeIds),
  INACTIVE_PROJECT_ACTIVITY_STATUS,
);

const pageSource = readFileSync(
  join(__dirname, "../../pages/ConcessionProjectPage.tsx"),
  "utf8",
);

assert.match(
  pageSource,
  /useQuotaSummary/,
  "ConcessionProjectPage should read the same quota summary used by annualQuota and salesPlan",
);
assert.match(
  pageSource,
  /buildActiveConcessionProjectIdSet/,
  "ConcessionProjectPage should derive active projects from quota-summary lineage rows",
);
assert.match(
  pageSource,
  /project-activity-status-/,
  "ConcessionProjectPage should render the project activity status column",
);
assert.match(
  pageSource,
  /\{ key: "activityStatus", label: "ສະຖານະໂຄງການ", alwaysVisible: true \}/,
  "Project activity status column should stay visible even with old column preferences",
);
assert.match(
  pageSource,
  /activityStatusFilter/,
  "ConcessionProjectPage should expose a dedicated project activity status filter",
);
assert.match(
  pageSource,
  /getConcessionProjectActivityStatus\(c,\s*activeConcessionProjectIds\)\s*===\s*activityStatusFilter/s,
  "ConcessionProjectPage should filter project status with quota/movement activity, not contract lifecycle",
);
assert.match(
  pageSource,
  /activityActiveCount\s*=\s*companies\.filter[\s\S]*activeConcessionProjectIds/,
  "KPI active count should come from quota/movement-linked active project ids",
);
assert.match(
  pageSource,
  /activityInactiveCount\s*=\s*Math\.max\(\s*0,\s*stats\.total\s*-\s*activityActiveCount/s,
  "KPI inactive count should be the complement of the activity-active projects",
);
assert.match(
  pageSource,
  /label:\s*lang === "lo" \? "ບໍ່ມີການເຄື່ອນໄຫວ"/,
  "KPI cards should include a no-movement project card",
);
assert.match(
  pageSource,
  /"ສະຖານະສັນຍາ"/,
  "Contract lifecycle controls should be labelled as contract status",
);
assert.match(
  pageSource,
  /const CONTRACT_STATUSES = \[\s*"ຍັງຢູ່ໃນສັນຍາ",\s*"ໝົດອາຍຸແລ້ວ",\s*\] as const;/s,
  "Contract status options should use contract-validity wording only",
);
assert.match(
  pageSource,
  /return "ຍັງຢູ່ໃນສັນຍາ";/,
  "Valid future contracts should not be labelled as project activity",
);
assert.match(
  pageSource,
  /return "ໝົດອາຍຸແລ້ວ";/,
  "Expired contracts should use the full expired-contract label",
);
assert.match(
  pageSource,
  /const psStyle = CONTRACT_STATUS_STYLE\[ps\];/,
  "The contract status badge should use the contract status style map",
);

console.log("Concession project activity helpers passed");
