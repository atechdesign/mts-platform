import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "QuotaManagementPage.tsx"), "utf8");

const quotaTabsMatch = source.match(/const QUOTA_TABS = \[([^\]]+)\] as const;/);
assert.ok(quotaTabsMatch, "QuotaManagementPage should declare QUOTA_TABS");

assert.doesNotMatch(
  quotaTabsMatch[1],
  /"productionPlan"/,
  "portal quota management should not accept productionPlan as a hidden top-level tab",
);
assert.doesNotMatch(
  quotaTabsMatch[1],
  /"salesPlan"/,
  "portal quota management should not accept salesPlan as a top-level tab",
);

assert.doesNotMatch(
  source,
  /const TAB_META|function TabStrip|<TabStrip\b/,
  "portal quota management should not render a tab strip when only annual quota is available",
);

assert.doesNotMatch(
  source,
  /activeTab === "annualQuota"|activeTab === "productionPlan"|activeTab === "salesPlan"/,
  "portal quota management page should not keep tab-specific branches",
);

assert.doesNotMatch(
  source,
  /useTabParam/,
  "portal quota management should not use URL tab state after removing the tab strip",
);

assert.doesNotMatch(
  source,
  /create-sales-plan/,
  "portal quota management primary create action should not route from the hidden sales plan tab",
);

console.log("Quota management portal tab source checks passed");
