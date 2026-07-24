import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

const pageSource = read("pages/HeavyMachineryPage.tsx");
const companySectionSource = read("components/CompanyMachinerySection.tsx");
const contractHelperSource = read("lib/machineryContracts.ts");

assert.match(
  contractHelperSource,
  /export function resolveMachineryContractStatus/,
  "machinery contract helper should compute active, expiring, expired, and upcoming states",
);

assert.match(
  contractHelperSource,
  /export function formatMachineryContractPeriod/,
  "machinery contract helper should format the visible contract period",
);

assert.match(
  pageSource,
  /currentContract\?: MachineryContractView \| null/,
  "heavy machinery API row type should carry currentContract from the backend",
);

assert.match(
  pageSource,
  /currentContract: row\.currentContract/,
  "DB-backed machinery rows should copy currentContract into the merged table model",
);

assert.match(
  pageSource,
  /lang === "lo" \? "ໄລຍະສັນຍາ" : "Contract Period"/,
  "heavy machinery table should include the requested contract period column",
);

assert.match(
  pageSource,
  /data-testid=\{`heavy-machinery-contract-\$\{m\.machine_id\}`\}/,
  "contract period cells should expose a stable test id",
);

assert.match(
  pageSource,
  /setRenewalTarget\(m\)/,
  "contract column should open the renewal modal for DB-backed machinery rows",
);

assert.match(
  pageSource,
  /\/api\/company-machineries\/\$\{renewalMachineryId\}\/contracts/,
  "renewal modal should POST yearly contracts to the machinery contracts API",
);

assert.match(
  pageSource,
  /"contract_number"/,
  "CSV export should include the current contract number",
);

assert.match(
  pageSource,
  /"contract_start_date"/,
  "CSV export should include the current contract start date",
);

assert.match(
  pageSource,
  /"contract_end_date"/,
  "CSV export should include the current contract end date",
);

assert.match(
  pageSource,
  /contractSearchText/,
  "search should include contract number and yearly contract dates",
);

assert.match(
  companySectionSource,
  /"ໄລຍະສັນຍາ"/,
  "company detail machinery tab should mirror the contract period column",
);

assert.match(
  companySectionSource,
  /formatMachineryContractPeriod/,
  "company detail machinery tab should reuse the shared contract period formatter",
);

console.log("Heavy machinery contract period UI guards passed");
