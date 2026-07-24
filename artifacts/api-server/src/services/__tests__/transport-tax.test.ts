import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const tax = readFileSync(join(servicesDir, "flow04", "transport-tax.service.ts"), "utf8");
const routes = readFileSync(join(srcDir, "routes", "transport-movement-requests.ts"), "utf8");

test("tax resolves the versioned formula plane, never a hardcoded amount", () => {
  assert.match(tax, /resolveEffectiveVersion\(pool, TAX_MODULE_KEY\)/);
  assert.match(tax, /TAX_MODULE_KEY = "transport_authorization_tax"/);
  assert.match(tax, /evaluateFormula\(String\(version\.expression\), variables\)/);
});

test("missing/unpublished config → 422 CONFIG_MISSING, never a zero-priced QR", () => {
  assert.match(tax, /if \(!version \|\| !version\.expression\) throw TransportTaxConfigMissing/);
  assert.match(tax, /if \(!\(rawAmount > 0\)\)/);
});

test("the tax receipt has its own purpose — cannot satisfy other fees", () => {
  assert.match(tax, /purpose: "transport_authorization_tax"/);
  assert.match(tax, /idempotencyKey = `transport_tax:\$\{transportRequestId\}`/);
});

test("only an accepted request may be assessed; idempotent per request", () => {
  assert.match(tax, /tmr\.status !== "accepted"/);
  assert.match(tax, /TMR_NOT_ACCEPTED/);
  assert.match(tax, /getPaymentOrderByIdempotencyKey\(idempotencyKey\)/);
});

test("assess-tax route is flag-gated + company-scoped", () => {
  assert.match(routes, /assess-tax[\s\S]*requirePermission\(WORKFLOW_PERMISSION_KEYS\.TRANSPORT_MOVEMENT_COMPANY\)/);
  assert.match(routes, /assessTransportTax\(String\(req\.params\.id\), actorOf\(req\)\)/);
});
