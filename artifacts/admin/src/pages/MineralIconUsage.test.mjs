import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const path = join(srcRoot, relPath);
  assert.ok(existsSync(path), `${relPath} should exist`);
  return readFileSync(path, "utf8");
}

const mineralIcons = read("lib/mineralIcons.tsx");
const mineralIconRecordsHook = read("hooks/useMineralIconRecords.ts");
const transportManifestPage = read("pages/TransportManifestPage.tsx");
const salesPlanForm = read("components/CreateSalesPlanForm.tsx");
const salesDeclarationForm = read("components/CreateSalesDeclarationForm.tsx");
const mineralLedgerPage = read("pages/MineralLedgerPage.tsx");
const companyLedgerDetailPage = read("pages/CompanyLedgerDetailPage.tsx");
const ePermitPage = read("pages/EPermitPage.tsx");

assert.match(
  mineralIcons,
  /export function findMineralIconRecord/,
  "mineralIcons should expose a resolver that maps displayed mineral names to icon metadata",
);
assert.match(
  mineralIcons,
  /export function MineralIconLabel/,
  "mineralIcons should expose an inline label component for non-master-data pages",
);
assert.match(
  mineralIconRecordsHook,
  /\/api\/master-data\/mineral-types\?activeOnly=1/,
  "useMineralIconRecords should read editable icon metadata from master-data mineral-types",
);

const expectedUsages = [
  ["TransportManifestPage.tsx", transportManifestPage, 5],
  ["CreateSalesPlanForm.tsx", salesPlanForm, 1],
  ["CreateSalesDeclarationForm.tsx", salesDeclarationForm, 1],
  ["MineralLedgerPage.tsx", mineralLedgerPage, 3],
  ["CompanyLedgerDetailPage.tsx", companyLedgerDetailPage, 3],
  ["EPermitPage.tsx", ePermitPage, 3],
];

for (const [fileName, source, minCount] of expectedUsages) {
  assert.match(
    source,
    /MineralIconLabel/,
    `${fileName} should render mineral labels with icons`,
  );
  const count = source.match(/<MineralIconLabel\b/g)?.length ?? 0;
  assert.ok(
    count >= minCount,
    `${fileName} should render mineral icon labels in the key mineral display points (expected >= ${minCount}, got ${count})`,
  );
}

console.log("Mineral icon usage guards passed");
