import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Task 1.3 source guards — behavioural coverage is the live-DB drive.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("fee service resolves the effective versioned formula, snapshots, refuses missing/zero", () => {
  const fee = read(join(servicesDir, "annual-plan-fee.service.ts"));
  // Task 0.5: resolves the effective PUBLISHED version, not the mutable legacy table.
  assert.match(fee, /resolveEffectiveVersion/);
  assert.match(fee, /annual_plan_certificate_fee/);
  assert.doesNotMatch(fee, /FROM formulas\b/); // no longer reads the legacy `formulas` table
  assert.match(fee, /ANNUAL_PLAN_FEE_CONFIG_MISSING/);
  assert.match(fee, /rawAmount > 0/);
  assert.match(fee, /evaluateFormula/);
  assert.match(fee, /INSERT INTO annual_plan_fee_assessments/);
  // Snapshots the version lineage (UUID + version number).
  assert.match(fee, /formula_version_id/);
});

test("payment session requires an approved application", () => {
  const svc = read(join(servicesDir, "annual-plan-payment.service.ts"));
  // Session is gated on the approved status (or a pending payment-check step).
  assert.match(svc, /review_status === "approved"/);
  assert.match(svc, /provider: "manual_dev"/);
  assert.match(svc, /paymentUrl:\s*buildTaxrisPaymentUrl\(order\.id\)/);
  assert.match(svc, /qrUrl:\s*order\.qrUrl/);
});

test("payment session can be initiated from admin using the application company", () => {
  const svc = read(join(servicesDir, "annual-plan-payment.service.ts"));
  const createBlock =
    svc.match(/export async function createPaymentSession[\s\S]*?export async function getPayment/)?.[0] ?? "";
  assert.ok(createBlock, "createPaymentSession block should parse");
  assert.doesNotMatch(
    createBlock,
    /actor\.companyId == null\)[\s\S]*Company users only/,
    "Admin review flow must be able to create the annual-plan QR after approval",
  );
  assert.match(
    createBlock,
    /actor\.companyId != null[\s\S]*app\.company_id !== actor\.companyId/,
    "Company users should remain scoped to their own applications",
  );
  assert.match(
    createBlock,
    /companyId:\s*app\.company_id/,
    "Payment order must be created for the application's company, even when admin starts the QR",
  );
});

test("verified paid enqueues the certificate outbox event once (idempotent)", () => {
  const svc = read(join(servicesDir, "annual-plan-payment.service.ts"));
  assert.match(svc, /annual:\$\{applicationId\}:certificate/);
  assert.match(svc, /enqueueOutbox/);
  assert.match(svc, /annual:\$\{applicationId\}:paid/);
});

test("dev-confirm route is dev-only (never mounts in production)", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  assert.match(routes, /devOnly/);
  assert.match(routes, /NODE_ENV === "production"/);
  assert.match(routes, /\/dev\/payment-orders\/:id\/confirm/);
  assert.match(routes, /ANNUAL_PLAN_PAYMENT_SESSION/);
});

test("annual payment provider callback is production-safe and records proof", () => {
  const svc = read(join(servicesDir, "annual-plan-payment-callback.service.ts"));
  const route = read(join(srcDir, "routes", "annual-plan-payment-callbacks.ts"));
  const app = read(join(srcDir, "app.ts"));

  assert.match(svc, /createHmac/);
  assert.match(svc, /timingSafeEqual/);
  assert.match(svc, /ANNUAL_PLAN_PAYMENT_CALLBACK_SECRET/);
  assert.match(svc, /normalizeProviderStatus/);
  assert.match(svc, /recordProviderEvent/);
  assert.match(svc, /source:\s*"callback"/);
  assert.match(svc, /purpose !== "annual_plan_fee"/);
  assert.match(svc, /entityType !== "annual_plan_application"/);
  assert.match(svc, /onAnnualPlanPaid/);
  assert.doesNotMatch(svc, /manual_dev/);

  assert.match(route, /\/integrations\/annual-plan\/payment-callback/);
  assert.doesNotMatch(route, /requireAuth/);
  assert.match(app, /annualPlanPaymentCallbacksRouter/);
  assert.match(app, /express\.raw/);
  assert.ok(
    app.indexOf("annualPlanPaymentCallbacksRouter") < app.indexOf("express.json"),
    "callback route must mount before global JSON parser so HMAC is checked over raw bytes",
  );
});

test("public QR route can resolve annual-plan payment orders without breaking TaxRIS sessions", () => {
  const route = read(join(srcDir, "routes", "public-taxris-payments.ts"));
  assert.match(route, /getPaymentOrderByPublicToken/);
  assert.match(route, /summarizePaymentOrder/);
  assert.match(route, /confirmDevPayment/);
  assert.match(route, /NODE_ENV === "production"/);
  assert.match(route, /manual_dev/);
  assert.match(route, /annual_plan_fee/);
});
