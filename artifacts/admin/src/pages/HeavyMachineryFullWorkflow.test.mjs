import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const adminSrcRoot = join(__dirname, "..");
const repoRoot = join(adminSrcRoot, "..", "..");

function readFromAdmin(relPath) {
  const filePath = join(adminSrcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist in admin src`);
  return readFileSync(filePath, "utf8");
}

function readFromRepo(relPath) {
  const filePath = join(repoRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist in repo`);
  return readFileSync(filePath, "utf8");
}

const reportsPageSource = readFromAdmin("pages/ReportsPage.tsx");
const machineryReportSource = readFromAdmin("pages/reports/MachineryContractRenewalReport.tsx");
const detailPageSource = readFromAdmin("pages/HeavyMachineryDetailPage.tsx");
const portalPageSource = readFromRepo("mts-portal-v3/admin-app/src/pages/HeavyMachineryPage.tsx");
const portalSectionSource = readFromRepo("mts-portal-v3/admin-app/src/components/CompanyMachinerySection.tsx");
const portalReportsPageSource = readFromRepo("mts-portal-v3/admin-app/src/pages/ReportsPage.tsx");
const portalMachineryReportSource = readFromRepo("mts-portal-v3/admin-app/src/pages/reports/MachineryContractRenewalReport.tsx");

assert.match(
  reportsPageSource,
  /MachineryContractRenewalReport/,
  "ReportsPage should register the machinery contract renewal report",
);

assert.match(
  reportsPageSource,
  /machinery_contract_renewal/,
  "standard reports should include machinery_contract_renewal",
);

assert.match(
  machineryReportSource,
  /\/api\/company-machineries/,
  "machinery contract report should pull live machinery rows from the API",
);

assert.match(
  machineryReportSource,
  /currentContract/,
  "machinery contract report should use each row's currentContract",
);

assert.match(
  machineryReportSource,
  /exportMachineryContractCsv/,
  "machinery contract report should export report rows to CSV",
);

assert.match(
  machineryReportSource,
  /data-testid="machinery-contract-renewal-report"/,
  "machinery contract report should expose a stable report test id",
);

assert.match(
  machineryReportSource,
  /ໝົດອາຍຸໃນ 60 ວັນ|Expiring within 60 days/,
  "machinery contract report should surface a 60-day expiry KPI",
);

assert.match(
  detailPageSource,
  /\/api\/company-machineries\/\$\{dbId\}\/contracts/,
  "heavy machinery detail should load contract history for DB-backed rows",
);

assert.match(
  detailPageSource,
  /data-testid="machinery-detail-contract-section"/,
  "heavy machinery detail should render a visible contract section",
);

assert.match(
  detailPageSource,
  /formatMachineryContractPeriod/,
  "heavy machinery detail should share the contract period formatter",
);

assert.match(
  portalPageSource,
  /currentContract\?: MachineryContractView \| null/,
  "portal admin heavy machinery rows should carry currentContract",
);

assert.match(
  portalPageSource,
  /ໄລຍະສັນຍາ/,
  "portal admin heavy machinery table should include contract period",
);

assert.match(
  portalSectionSource,
  /formatMachineryContractPeriod/,
  "portal company machinery tab should mirror the contract formatter",
);

assert.match(
  portalSectionSource,
  /ໄລຍະສັນຍາ/,
  "portal company machinery tab should show contract period",
);

assert.match(
  portalReportsPageSource,
  /MachineryContractRenewalReport/,
  "portal ReportsPage should register the machinery contract renewal report",
);

assert.match(
  portalReportsPageSource,
  /machinery_contract_renewal/,
  "portal standard reports should include machinery_contract_renewal",
);

assert.match(
  portalMachineryReportSource,
  /data-testid="machinery-contract-renewal-report"/,
  "portal machinery contract report should expose the same stable report test id",
);

console.log("Heavy machinery full workflow guards passed");
