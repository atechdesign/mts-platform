import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const quotaManagement = readFileSync(
  join(__dirname, "QuotaManagementPage.tsx"),
  "utf8",
);

const tabList = quotaManagement.match(
  /const QUOTA_MANAGEMENT_TABS = \[([\s\S]*?)\] as const;/,
);
assert.ok(tabList, "QuotaManagementPage should declare the public tab list");
assert.match(
  tabList[1],
  /"annualQuota"/,
  "quota-management should keep annualQuota as the public tab",
);
assert.doesNotMatch(
  tabList[1],
  /"salesPlan"/,
  "quota-management should not expose salesPlan as a public ?tab= value",
);
assert.doesNotMatch(
  tabList[1],
  /"productionPlan"/,
  "quota-management should not expose the removed productionPlan tab",
);

const switcher = quotaManagement.match(
  /\/\* ── Module Tab Switcher ── \*\/([\s\S]*?)\n        \{false &&/,
);
assert.ok(switcher, "module tab switcher block should parse");
assert.doesNotMatch(
  switcher[1],
  /setModuleTab\("annualQuota"\)/,
  "module tab switcher should not render the annual quota button",
);
assert.doesNotMatch(
  switcher[1],
  /ແຜນໂຄຕ້າປະຈຳປີ|Annual Quota Plan/,
  "module tab switcher should not render the annual quota label",
);
assert.doesNotMatch(
  switcher[1],
  /setModuleTab\("salesPlan"\)/,
  "module tab switcher should not render the sales plan tab button",
);
assert.doesNotMatch(
  switcher[1],
  />\s*\{language === "lo" \? "ແຜນການຈຳໜ່າຍ" : "Sales Plan"\}/,
  "module tab switcher should not render the sales plan tab label",
);

assert.match(
  quotaManagement,
  /language === "lo"\s*\?\s*"ລາຍການແຜນໂຄຕ້າ ແລະ ແຜນການຈຳໜ່າຍ"\s*:\s*"Annual Quota and Sales Plan Records"/,
  "annual quota list title should use the combined quota + sales-plan label",
);
assert.match(
  quotaManagement,
  /language === "lo"\s*\?\s*"ສ້າງແຜນ"\s*:\s*"Create Plan"/,
  "annual quota create button should use the shortened create-plan label",
);

console.log("Quota management annual-only source checks passed");
