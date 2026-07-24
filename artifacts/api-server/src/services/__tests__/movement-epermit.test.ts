import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Task 5.4/6.4 — invariant guards for the shared movement E-Permit issuer. The
 * end-to-end behaviour is proven by the live-DB drive; these lock the rules a
 * regression could break: one permit per case, never unsigned, and — critically
 * — issuance advances only the LEGAL lane, never the physical lane.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const read = (p: string) => readFileSync(p, "utf8");
const svc = read(join(servicesDir, "flow03", "movement-epermit.service.ts"));

test("one reusable idempotent issuer keyed by movement case", () => {
  assert.match(svc, /export async function ensureMovementEPermit/);
  assert.match(svc, /FROM movement_epermits WHERE movement_case_id=\$1/);
  assert.match(svc, /ON CONFLICT \(movement_case_id\) DO NOTHING/);
});

test("issuance advances ONLY the legal lane — never the physical lane", () => {
  assert.match(svc, /legal_status='epermit_issued'/);
  // The UPDATE must not set physical_status (issued ≠ departed).
  assert.doesNotMatch(svc, /physical_status\s*=/);
  assert.match(svc, /issued ≠ departed/);
});

test("never issues unsigned; resolves its own movement_epermit authority", () => {
  assert.match(svc, /const SIGNER_SCOPE = "movement_epermit"/);
  assert.match(svc, /resolveActiveSigner/);
  assert.match(svc, /reason: "no_signer"/);
});

test("requires the OBL prerequisite before issuing", () => {
  assert.match(svc, /isValidLegalTransition\(String\(mc\.legal_status\), "epermit_issued"\)/);
  assert.match(svc, /reason: "prerequisite_not_ready"/);
  assert.match(svc, /obligation_certificate_id/);
  assert.match(svc, /reason: "obl_not_issued"/);
});

test("durable handler is registered and retries until signable", () => {
  assert.match(svc, /registerOutboxHandler\("movement_epermit"/);
  assert.match(svc, /not issuable yet/);
  const index = read(join(servicesDir, "..", "index.ts"));
  assert.match(index, /registerMovementEPermitHandler\(\)/);
});
