import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const issuer = readFileSync(join(servicesDir, "flow03", "movement-epermit.service.ts"), "utf8");
const svc = readFileSync(join(servicesDir, "flow04", "transport-permit.service.ts"), "utf8");

test("issuer gate is source-aware: quality path (OBL) is byte-for-byte the same else-branch", () => {
  // Direct branch is additive; the quality path keeps the identical obl_not_issued check.
  assert.match(issuer, /if \(mc\.source_type === "direct_transport"\) \{[\s\S]*transport_tax_not_verified[\s\S]*\} else if \(!mc\.obligation_certificate_id\) \{[\s\S]*obl_not_issued/);
});

test("direct issuance gates on the transport-tax payment being paid (not an OBL)", () => {
  assert.match(issuer, /purpose='transport_authorization_tax' AND status='paid'/);
});

test("direct permit reuses the ONE shared issuer + consumes the reservation as direct_permit", () => {
  assert.match(svc, /ensureMovementEPermit\(movementCaseId\)/);
  assert.match(svc, /consumed_by_type='direct_permit'/);
  assert.match(svc, /WHERE transport_movement_request_id=\$1 AND status='held'/);
  // No SD is ever created on the direct path.
  assert.doesNotMatch(svc, /INSERT INTO sales_declarations/);
});

test("[review-fix] dev-confirm is FAIL-CLOSED opt-in (default off, prod-blocked) + enqueues in-txn", () => {
  // Opt-in positive flag, never in production (the deployed config runs NODE_ENV=development).
  assert.match(svc, /MTS_ALLOW_DEV_PAYMENT_CONFIRM === "true" && process\.env\.NODE_ENV !== "production"/);
  assert.match(svc, /if \(!devPaymentConfirmEnabled\(\)\) return \{ paid: false, reason: "dev_confirm_disabled" \}/);
  // Transactional outbox — enqueue passes the client (same txn as the mark-paid).
  assert.match(svc, /await enqueueOutbox\(\s*\{[\s\S]*"transport_permit_issue"[\s\S]*\},\s*client,\s*\)/);
  const routes = readFileSync(join(srcDir, "routes", "transport-movement-requests.ts"), "utf8");
  assert.match(routes, /if \(!devPaymentConfirmEnabled\(\)\) \{[\s\S]*status\(404\)/);
});

test("[review-fix] dev-confirm is own-company scoped (IDOR) + direct-only", () => {
  assert.match(svc, /Number\(tmr\.company_id\) !== Number\(actor\.companyId\)/);
  assert.match(svc, /reason: "forbidden"/);
  assert.match(svc, /tmr\.scenario_outcome !== "direct_permit"[\s\S]*reason: "not_direct_permit"/);
});

test("[review-fix] assessTransportTax refuses non-direct requests (no phantom billing)", () => {
  const tax = readFileSync(join(servicesDir, "flow04", "transport-tax.service.ts"), "utf8");
  assert.match(tax, /tmr\.scenario_outcome !== "direct_permit"[\s\S]*TAX_NOT_APPLICABLE/);
});

test("handlers registered at boot", () => {
  const index = readFileSync(join(srcDir, "index.ts"), "utf8");
  assert.match(index, /registerTransportPermitIssueHandler\(\)/);
});
