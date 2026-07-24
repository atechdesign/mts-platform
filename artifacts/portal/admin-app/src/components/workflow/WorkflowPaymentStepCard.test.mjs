import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "..", "..");
const componentPath = join(__dirname, "WorkflowPaymentStepCard.tsx");
const read = (path) => readFileSync(path, "utf8");

assert.ok(existsSync(componentPath), "Portal shared WorkflowPaymentStepCard should exist");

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
  "paymentLink",
  "data-testid=\"workflow-payment-link\"",
  "RealQrCode",
  "data-testid=\"workflow-payment-qr-code\"",
  "size={132}",
]) {
  assert.ok(component.includes(required), `WorkflowPaymentStepCard should include ${required}`);
}

const portalUsages = [
  ["pages/QuotaManagementDetailPage.tsx", "Annual Plan fee"],
  ["components/quality-inspection/CompanyQualityInspectionWorkflowPanel.tsx", "Quality fee"],
  ["pages/TransportMovementRequestPage.tsx", "Transport authorization tax"],
];

for (const [relativePath, label] of portalUsages) {
  const source = read(join(srcDir, relativePath));
  assert.match(
    source,
    /WorkflowPaymentStepCard/,
    `${relativePath} should use the shared payment step card`,
  );
  assert.ok(source.includes(label), `${relativePath} should expose ${label}`);
}

console.log("Portal WorkflowPaymentStepCard guards passed");
