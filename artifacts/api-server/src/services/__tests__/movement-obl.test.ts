import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("OBL issuer: Revenue-signed, verified-payment gated, idempotent, legal-lane only", () => {
  const svc = read(join(servicesDir, "flow03", "movement-obl.service.ts"));
  // Revenue OBL signer scope (mirrors the E-Permit's own-scope resolution).
  assert.match(svc, /SIGNER_SCOPE = "revenue_obligation_certificate"/);
  // Authoritative gate is verified payment, not the (not-yet-maintained) lane state.
  assert.match(svc, /taxris_status !== "paid"/);
  assert.match(svc, /resource_payment_not_verified/);
  // Never issue unsigned → job retries.
  assert.match(svc, /resolveActiveSigner\(client, SIGNER_SCOPE/);
  assert.match(svc, /reason: "no_signer"/);
  // Idempotent: existing-OBL short-circuit + ON CONFLICT on the unique calc key.
  assert.match(svc, /FROM obligation_certificates WHERE calculation_id=\$1/);
  assert.match(svc, /ON CONFLICT \(calculation_id\) DO NOTHING/);
  // Refuses a dead case (terminal legal state OR a cancelled physical lane).
  assert.match(svc, /physical_status === "cancelled"/);
  // Advances the LEGAL lane only — must NOT WRITE physical/fiscal (issued ≠ departed).
  assert.match(svc, /SET legal_status='obl_issued'/);
  assert.doesNotMatch(svc, /SET .*physical_status=/);
  assert.doesNotMatch(svc, /SET .*fiscal_status=/);
});

test("OBL outbox handler: retry transient, terminal no-op on permanent", () => {
  const svc = read(join(servicesDir, "flow03", "movement-obl.service.ts"));
  assert.match(svc, /registerOutboxHandler\("movement_obl"/);
  // Only transient reasons throw (→ retry); permanent reasons complete as a no-op
  // instead of burning retries into a dead-letter.
  assert.match(svc, /OBL_TRANSIENT_REASONS = new Set\(\[/);
  assert.match(svc, /"no_signer"/);
  assert.match(svc, /"resource_payment_not_verified"/);
  assert.match(svc, /if \(result\.issued\) return;/);
  assert.match(svc, /if \(OBL_TRANSIENT_REASONS\.has\(String\(result\.reason\)\)\)/);
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /registerMovementOblHandler\(\)/);
});

test("verified resource payment enqueues the OBL job best-effort (never breaks settle)", () => {
  const permits = read(join(srcDir, "routes", "permits.ts"));
  assert.match(permits, /eventType: "movement_obl"/);
  assert.match(permits, /mc:\$\{mcRow\.id\}:obl/);
  assert.match(permits, /SELECT id FROM movement_cases WHERE calculation_id=\$1/);
  assert.match(permits, /movement OBL enqueue skipped \(non-fatal\)/);
});
