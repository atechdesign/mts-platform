import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const quotaManagement = readFileSync(
  join(__dirname, "QuotaManagementPage.tsx"),
  "utf8",
);

assert.match(
  quotaManagement,
  /const ENABLE_QUOTA_MANAGEMENT_LEGACY_SUBVIEWS = false;/,
  "annualQuota should keep removed subviews behind a disabled feature flag",
);

const quotaUsageQuery = quotaManagement.match(
  /queryKey:\s*\["\/api\/quota-sales",\s*"usage",\s*"all"\][\s\S]*?queryFn:/,
);
assert.ok(quotaUsageQuery, "quota usage query block should parse");
assert.match(
  quotaUsageQuery[0],
  /enabled:\s*quotaRawQueryEnabled\s*&&\s*shouldLoadQuotaUsageRows/,
  "annualQuota initial load should not fetch the legacy usage quota-sales list",
);

for (const endpoint of [
  "/api/mineral-resource-fees/by-company",
  "/api/quota-plans/carryover",
  "/api/quota-fines",
]) {
  const queryBlock = quotaManagement.match(
    new RegExp(
      `queryKey:\\s*\\["${endpoint.replaceAll("/", "\\/")}"\\][\\s\\S]*?queryFn:`,
    ),
  );
  assert.ok(queryBlock, `${endpoint} query block should parse`);
  assert.match(
    queryBlock[0],
    /enabled:\s*shouldLoadQuotaLegacySubViews/,
    `${endpoint} should not run while the removed annual subviews are hidden`,
  );
}

const removedSubViews = quotaManagement.match(
  /\{ENABLE_QUOTA_MANAGEMENT_LEGACY_SUBVIEWS && \(\s*<>\s*\{\/\* ─── DISTRIBUTION QUOTA TAB ─── \*\/[\s\S]*?\{\/\* ─── FINANCIAL INTEGRATION TAB ─── \*\/[\s\S]*?<\/>\s*\)\}/,
);
assert.ok(
  removedSubViews,
  "removed annual subview JSX should be gated so it is not evaluated on annualQuota load",
);

for (const name of [
  "filteredSalesPlans",
  "salesPlanCompanyGroups",
  "salesPlanPlans",
  "salesPlanKpis",
  "salesPlanExecByKey",
  "salesPlanLogiByCompany",
  "sortedSalesPlanPlans",
]) {
  const memoBlock = quotaManagement.match(
    new RegExp(`const ${name} = useMemo\\(\\(\\) => \\{[\\s\\S]*?\\n  \\}, \\[`),
  );
  assert.ok(memoBlock, `${name} memo should parse`);
  assert.match(
    memoBlock[0],
    /if \(!showSalesPlanModule\) return/,
    `${name} should skip heavy sales-plan table work outside the hidden salesPlan tab`,
  );
}

console.log("Quota management annual load guard passed");
