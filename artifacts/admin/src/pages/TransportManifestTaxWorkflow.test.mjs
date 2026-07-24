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

const app = read("App.tsx");
const transportManifestPage = read("pages/TransportManifestPage.tsx");
const sidebarSection = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");
const portalMenuCatalog = read("lib/portalMenuCatalog.ts");
const smartSearch = read("components/SmartSearch.tsx");
const ePermitPage = read("pages/EPermitPage.tsx");

for (const [label, source] of [
  ["App.tsx", app],
  ["MinistryOfFinanceDashboardSection.tsx", sidebarSection],
  ["moduleConfig.ts", moduleConfig],
  ["portalMenuCatalog.ts", portalMenuCatalog],
  ["SmartSearch.tsx", smartSearch],
  ["EPermitPage.tsx", ePermitPage],
]) {
  assert.doesNotMatch(
    source,
    /["']\/tax-declaration(?:\/detail)?(?:\?|["'])/,
    `${label} should not expose the standalone /tax-declaration page`,
  );
}

assert.doesNotMatch(
  app,
  /TaxDeclarationPage|TaxDeclarationDetailPage/,
  "App.tsx should not import or route the standalone tax declaration pages",
);

assert.match(
  transportManifestPage,
  /function getManifestTaxDeclaration\(/,
  "transport manifest detail should resolve the linked per-truck tax declaration",
);

assert.match(
  transportManifestPage,
  /d\.manifestId === detail\.id/,
  "manifest detail should prefer a tax declaration linked by manifestId",
);

assert.match(
  transportManifestPage,
  /d\.permitId === detail\.permitId \|\| d\.permitId === detail\.ePermitRef/,
  "manifest detail should fall back to permit linkage for legacy rows",
);

assert.match(
  transportManifestPage,
  /const detailTaxDeclaration = getManifestTaxDeclaration\(\s*detail,\s*taxDeclarations\.list,\s*\)/,
  "detail panel should derive a tax declaration for the open manifest",
);

assert.match(
  transportManifestPage,
  /lo\("ຂັ້ນຕອນພາສີ ແລະ QR ຊຳລະ", "Tax & QR Payment Workflow"\)/,
  "manifest detail should include the embedded tax workflow panel",
);

assert.match(
  transportManifestPage,
  /data-testid=\{`manifest-tax-workflow-\$\{detail\.id\}`\}/,
  "tax workflow panel should have a stable per-manifest test id",
);

assert.match(
  transportManifestPage,
  /taxDeclarations\.review\(detailTaxDeclaration\.id, "approve"\)/,
  "embedded workflow should approve the linked tax declaration",
);

assert.match(
  transportManifestPage,
  /taxDeclarations\.review\(detailTaxDeclaration\.id, "reject"/,
  "embedded workflow should reject the linked tax declaration",
);

assert.match(
  transportManifestPage,
  /taxDeclarations\.verifyPayment\(detailTaxDeclaration\.id\)/,
  "embedded workflow should verify payment on the linked tax declaration",
);

assert.match(
  transportManifestPage,
  /RealQrCode[\s\S]*value=\{buildManifestTaxQrValue\(/,
  "embedded workflow should render a scannable QR value for company payment",
);

assert.match(
  transportManifestPage,
  /lo\("ກວດຄຸນນະພາບແຮ່ກ່ອນຂົນສົ່ງ", "Pre-transport quality inspection"\)/,
  "manifest detail should surface the quality-inspection branch in the workflow",
);

assert.match(
  transportManifestPage,
  /latestInspection\s*\?\s*lo\("ມີຜົນກວດແລ້ວ", "Inspection result available"\)/,
  "quality branch should reuse the existing inspection history state",
);

console.log("Transport manifest tax workflow guards passed");
