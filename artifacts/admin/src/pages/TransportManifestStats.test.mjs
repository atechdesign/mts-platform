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

const transportManifestPage = read("pages/TransportManifestPage.tsx");
const taxDeclarationsHook = read("lib/useTaxDeclarations.ts");

assert.match(
  taxDeclarationsHook,
  /manifestId\?: string/,
  "tax declaration rows should expose optional manifestId for per-truck tax payment stats",
);

assert.match(
  taxDeclarationsHook,
  /manifestId: r\.manifestId \?\? undefined/,
  "tax declaration mapper should carry manifestId from the API response",
);

assert.match(
  transportManifestPage,
  /const taxDeclarations = useTaxDeclarations\(\);/,
  "transport manifest page should read tax declarations for payment-aware stats",
);

assert.match(
  transportManifestPage,
  /pendingTaxPayment:/,
  "transport manifest stats should include pendingTaxPayment",
);

assert.match(
  transportManifestPage,
  /taxDeclarations\.list\.some\([\s\S]*d\.manifestId === m\.id[\s\S]*d\.paymentStatus === "pending"[\s\S]*\)/,
  "pendingTaxPayment should count manifests with a linked pending tax declaration",
);

assert.match(
  transportManifestPage,
  /label: lo\("ລໍຖ້າຊຳລະພາສີ", "Pending Tax Payment"\)/,
  "status cards should render the requested pending tax payment Lao label",
);

assert.match(
  transportManifestPage,
  /value: stats\.pendingTaxPayment/,
  "the pending tax payment card should display stats.pendingTaxPayment",
);

console.log("Transport manifest stats guards passed");
