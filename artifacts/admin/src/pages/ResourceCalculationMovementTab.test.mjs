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

const requestedLabel = "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ";
const app = read("App.tsx");
const detailPage = read("pages/ResourceCalculationDetailPage.tsx");
const ePermitPage = read("pages/EPermitPage.tsx");
const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");
const translations = read("lib/translations.ts");
const portalCatalog = read("lib/portalMenuCatalog.ts");

assert.doesNotMatch(
  app,
  /<Route\s+path="\/e-permit"\s+component=\{EPermitPage\}\s*\/>/,
  "the standalone /e-permit list page route should be removed",
);

assert.doesNotMatch(
  app,
  /<Route\s+path="\/e-permit\/:id"\s+component=\{EPermitPage\}\s*\/>/,
  "the standalone /e-permit detail page route should be removed",
);

assert.doesNotMatch(
  sidebar,
  /to:\s*"\/e-permit"/,
  "the admin sidebar should not expose /e-permit as a standalone menu",
);

const allMenuItemsBlock = moduleConfig.match(
  /export const ALL_MENU_ITEMS[\s\S]*?\n\];/,
);
assert.ok(allMenuItemsBlock, "ALL_MENU_ITEMS block should parse");
assert.doesNotMatch(
  allMenuItemsBlock[0],
  /route:\s*"\/e-permit"/,
  "the internal permission matrix should not expose /e-permit as its own page",
);

assert.match(
  sidebar,
  new RegExp(`label:\\s*language === "lo"\\s*\\? "${requestedLabel}"`, "u"),
  "the /resource-calculation sidebar label should use the requested movement-tracking Lao name",
);
assert.match(
  moduleConfig,
  new RegExp(`route: "/resource-calculation",[\\s\\S]*?nameLao: "${requestedLabel}"`, "u"),
  "the /resource-calculation permission label should use the requested movement-tracking Lao name",
);
assert.match(
  translations,
  new RegExp(`resourceCalculation:\\s*\\{\\s*lo: "${requestedLabel}"`, "u"),
  "the shared resourceCalculation translation should use the requested movement-tracking Lao name",
);
assert.match(
  portalCatalog,
  new RegExp(`route: "/resource-calculation",[\\s\\S]*?lo: "${requestedLabel}"`, "u"),
  "the portal menu catalog should use the same /resource-calculation Lao label",
);

assert.match(
  detailPage,
  /import \{ EmbeddedMovementCertificatePanel \} from "@\/pages\/EPermitPage";/,
  "resource calculation detail should embed only the movement certificate surface",
);
assert.doesNotMatch(
  detailPage,
  /import \{ EPermitPage \} from "@\/pages\/EPermitPage";/,
  "resource calculation detail should not import the full EPermitPage surface",
);
assert.match(
  detailPage,
  /const \[docViewTab, setDocViewTab\] = useState<[\s\S]*?"letter" \| "salesNotice" \| "invoice" \| "obligation" \| "movement"/,
  "resource calculation detail should attach movement to the existing document-tab state",
);
assert.doesNotMatch(
  detailPage,
  /data-testid="resource-detail-tabs"/,
  "movement should not be a separate top-level detail tab",
);
assert.match(
  detailPage,
  /data-testid="tab-doc-movement"/,
  "resource calculation detail should render movement as a document-card tab",
);
assert.match(
  detailPage,
  /const showMovementTab =\s+calcStatus === "approved" \|\|\s+calcStatus === "pending_permit";/,
  "movement should render only after the resource-calculation approval flow is complete",
);
assert.match(
  detailPage,
  /function getPermitCalculationCandidates/,
  "resource calculation detail should match linked permits from multiple calculation reference fields",
);
assert.match(
  detailPage,
  /function calculatePermitMatchScore/,
  "resource calculation detail should fall back to company/mineral matching when direct permit references are missing",
);
assert.match(
  detailPage,
  /\.filter\(\(entry\) => entry\.score >= 700\)/,
  "resource calculation permit fallback should require more than company/mineral alone to avoid cross-linking another calculation's permit",
);
assert.match(
  detailPage,
  /docViewTab === "movement" && !showMovementTab/,
  "resource calculation detail should fall back when movement is selected before it is visible",
);
assert.match(
  detailPage,
  /className="grid grid-cols-5 border-b border-\[#e2e8f0\]"/,
  "resource calculation document tabs should use five fixed columns so labels do not fall onto a new row",
);
assert.match(
  detailPage,
  /className="truncate whitespace-nowrap"/,
  "resource calculation document tab labels should truncate instead of wrapping",
);
assert.match(
  detailPage,
  /data-testid="tab-doc-movement"[\s\S]*?className="min-w-0 truncate whitespace-nowrap"[\s\S]*?ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ/,
  "movement tab label should keep shrinking on one line instead of increasing tab height",
);
assert.match(
  detailPage,
  /data-testid="tab-doc-movement"[\s\S]*?className="hidden shrink-0 whitespace-nowrap rounded-full bg-white\/80 px-2 py-0\.5 font-mono text-\[11px\] text-\[#047857\] xl:inline-flex"/,
  "movement permit badge should stay on one line instead of breaking at hyphens",
);
const obligationTabIndex = detailPage.indexOf('data-testid="tab-doc-obligation"');
const movementTabIndex = detailPage.indexOf('data-testid="tab-doc-movement"');
assert.ok(
  obligationTabIndex >= 0 && movementTabIndex > obligationTabIndex,
  "movement should render after the obligation certificate as the fifth document tab",
);
assert.match(
  detailPage,
  /data-testid="panel-doc-movement"/,
  "resource calculation detail should render the movement panel inside the document card",
);
assert.match(
  detailPage,
  /<EmbeddedMovementCertificatePanel\s+embeddedPermitId=\{relatedPermitId\}/,
  "the movement tab should render only the related movement certificate inside the calculation detail page",
);
assert.doesNotMatch(
  detailPage,
  /<EPermitPage\s/,
  "the movement tab should not render the full E-Permit detail page",
);
assert.match(
  detailPage,
  /embeddedCalculationId=\{calcId\}/,
  "the movement tab should pass the calculation id so EPermitPage can resolve linked permit data itself",
);
assert.match(
  ePermitPage,
  /embeddedPermitId\?: string \| null/,
  "EPermitPage should accept an embedded permit id",
);
assert.match(
  ePermitPage,
  /embeddedCalculationId\?: string \| null/,
  "EPermitPage should accept an embedded calculation id fallback",
);
assert.match(
  ePermitPage,
  /embeddedCompany\?: string \| null/,
  "EPermitPage should accept company fallback data for orphaned permits",
);
assert.match(
  ePermitPage,
  /embeddedCertificateOnly\?: boolean/,
  "EPermitPage should expose a certificate-only embedded mode",
);
assert.match(
  ePermitPage,
  /export function EmbeddedMovementCertificatePanel/,
  "EPermitPage should export a wrapper dedicated to the embedded certificate panel",
);
assert.match(
  ePermitPage,
  /data-testid="e-permit-certificate-only"/,
  "the embedded certificate panel should have its own certificate-only render surface",
);
assert.match(
  ePermitPage,
  /if \(isEmbedded\) return;/,
  "embedded EPermitPage should not push the browser URL back to /e-permit",
);
assert.match(
  ePermitPage,
  /embeddedPermitMovementRequests/,
  "embedded EPermitPage should resolve the requested permit from /api/permits even when list filters hide it",
);
assert.match(
  ePermitPage,
  /\.filter\(\(entry\) => entry\.score >= 700\)/,
  "embedded EPermitPage should use the same safe fallback threshold as the parent detail page",
);

console.log("ResourceCalculationMovementTab: all assertions passed");
