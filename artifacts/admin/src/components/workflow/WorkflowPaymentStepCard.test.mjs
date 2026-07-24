import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "..", "..");
const componentPath = join(__dirname, "WorkflowPaymentStepCard.tsx");
const read = (path) => readFileSync(path, "utf8");

assert.ok(existsSync(componentPath), "Admin shared WorkflowPaymentStepCard should exist");

const component = read(componentPath);

for (const required of [
  "data-testid=\"workflow-payment-step-card\"",
  "ສ້າງ QR",
  "Generate QR",
  "ກວດສະຖານະ",
  "Check status",
  "ຈຳລອງຊຳລະ",
  "Simulate paid",
  "Paid",
  "bg-[#eff6ff]",
  "border-[#bfdbfe]",
  "providerBadge",
  "allowDevConfirm",
  "RealQrCode",
  "qrValue ?",
]) {
  assert.ok(component.includes(required), `WorkflowPaymentStepCard should include ${required}`);
}

const adminUsages = [
  ["pages/AnnualPlanReviewPage.tsx", "Annual Plan fee"],
  ["pages/MineralQualityPage.tsx", "Quality fee"],
  ["pages/TransportManifestPage.tsx", "Manifest/per-truck tax"],
];

for (const [relativePath, label] of adminUsages) {
  const source = read(join(srcDir, relativePath));
  assert.match(
    source,
    /WorkflowPaymentStepCard/,
    `${relativePath} should use the shared payment step card`,
  );
  assert.ok(source.includes(label), `${relativePath} should expose ${label}`);
}

const transportManifest = read(join(srcDir, "pages/TransportManifestPage.tsx"));
assert.ok(
  !transportManifest.includes("Transport authorization tax"),
  "TransportManifestPage should not expose the transport authorization tax payment card on the list page",
);

const resourceDetail = read(join(srcDir, "pages/ResourceCalculationDetailPage.tsx"));
assert.match(
  resourceDetail,
  /RealQrCode[\s\S]*value=\{taxrisQrPayment\.paymentUrl\}/,
  "Resource calculation detail should keep the scannable TaxRIS QR reference flow",
);

const resourceCalculation = read(join(srcDir, "pages/ResourceCalculationPage.tsx"));
assert.doesNotMatch(
  resourceCalculation,
  /WorkflowPaymentStepCard/,
  "ResourceCalculationPage should not embed the shared payment card inline for now",
);
assert.ok(
  !resourceCalculation.includes("Resource payment"),
  "ResourceCalculationPage should not expose the Resource payment panel for now",
);

console.log("Admin WorkflowPaymentStepCard guards passed");
