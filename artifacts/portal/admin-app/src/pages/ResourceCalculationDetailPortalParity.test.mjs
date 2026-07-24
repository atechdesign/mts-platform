import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "..");
const portalRoot = resolve(srcDir, "../..");
const repoRoot = resolve(portalRoot, "..");
const adminDetailPath = join(
  repoRoot,
  "admin/src/pages/ResourceCalculationDetailPage.tsx",
);
const portalDetailPath = join(__dirname, "ResourceCalculationDetailPage.tsx");

assert.equal(
  existsSync(adminDetailPath),
  true,
  "admin resource-calculation detail reference page must exist",
);
assert.equal(
  existsSync(portalDetailPath),
  true,
  "portal resource-calculation detail page must exist",
);

const adminDetail = readFileSync(adminDetailPath, "utf8");
const portalDetail = readFileSync(portalDetailPath, "utf8");
const appSource = readFileSync(join(srcDir, "App.tsx"), "utf8");

const requiredAdminFeatures = [
  ["ResourceCalcLetter", "calculation letter preview"],
  ["IssueCertificate", "certificate issuance/viewing panel"],
  ["SignedDocumentSection", "signed document viewer"],
  ["CommitmentNoticeViewer", "commitment notice viewer"],
  ["SignedCertUploadModal", "signed certificate upload modal"],
  ["SalesDeclarationLetter", "sales declaration notice"],
  ["EmbeddedMovementCertificatePanel", "movement certificate embed"],
  ["SHOW_TAXRIS_GATEWAY", "TaxRIS gateway section"],
  ["button-edit-calculation", "edit calculation action"],
  ["button-cancel-calculation", "cancel calculation action"],
  ["ການຕິດຕາມ Workflow", "workflow tracking section copy"],
];

for (const [token, label] of requiredAdminFeatures) {
  assert.match(
    adminDetail,
    new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `admin reference must include ${label}`,
  );
  assert.match(
    portalDetail,
    new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `portal detail must mirror admin ${label}`,
  );
}

for (const tab of [
  "tab-doc-letter",
  "tab-doc-sales-notice",
  "tab-doc-invoice",
  "tab-doc-obligation",
  "tab-doc-movement",
]) {
  assert.match(
    portalDetail,
    new RegExp(tab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `portal detail must expose the admin document tab ${tab}`,
  );
}

assert.match(
  portalDetail,
  /from "@admin\//,
  "portal detail must use portal admin-app aliases after syncing from mts-admin-v3",
);
assert.doesNotMatch(
  portalDetail,
  /from "@\//,
  "portal detail must not keep mts-admin-v3 aliases that point at the Next.js src tree",
);
assert.match(
  appSource,
  /path="\/resource-calculation\/:id"[\s\S]*component=\{ResourceCalculationDetailPage\}/,
  "portal app must keep the resource-calculation detail route mounted",
);

console.log("Resource calculation detail portal parity source checks passed");
