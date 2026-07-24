import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Task 3.5 (payment slice) — security/wiring guards for the quality-fee payment.
 * Real behaviour is covered by the live-DB drive; these lock the invariants a
 * regression could quietly break (no prod mark-paid, dev-only confirm, idempotency).
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p) => readFileSync(p, "utf8");

test("routes: session (write flag), status (read flag), dev-only confirm", () => {
  const routes = read(join(routesDir, "quality-inspections.ts"));
  assert.match(routes, /quality-payment-session/);
  assert.match(routes, /quality-inspection-requests\/:id\/quality-payment"/);
  assert.match(routes, /dev\/quality-payment-orders\/:id\/confirm/);
  // Dev confirm must refuse to run in production.
  assert.match(routes, /NODE_ENV === "production"/);
});

test("no production mark-paid; paid proof is a verified provider event only", () => {
  const svc = read(join(srcDir, "services", "quality-inspection-payment.service.ts"));
  // The only paid transition goes through recordProviderEvent (verified).
  assert.match(svc, /recordProviderEvent/);
  assert.match(svc, /verificationResult: "verified"/);
  assert.match(svc, /DEV\/TEST ONLY/);
  assert.match(svc, /NODE_ENV=production/);
});

test("session is idempotent and requires an assessed fee (completed inspection)", () => {
  const svc = read(join(srcDir, "services", "quality-inspection-payment.service.ts"));
  // Reuse an open/paid order rather than minting a second.
  assert.match(svc, /existing\.status === "paid" \|\| existing\.status === "pending"/);
  assert.match(svc, /assessQualityInspectionFee/);
  assert.match(svc, /purpose: "quality_inspection_fee"/);
});

test("verified paid enqueues the technical-sign job once (idempotency-keyed)", () => {
  const svc = read(join(srcDir, "services", "quality-inspection-payment.service.ts"));
  assert.match(svc, /quality:\$\{requestId\}:technical_sign/);
  assert.match(svc, /eventType: "quality_technical_sign"/);
  assert.match(svc, /idempotencyKey: `quality:\$\{requestId\}:fee_paid`/);
});
