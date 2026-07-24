import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Task 1.4 source guards — behavioural coverage is the live-DB drive.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("certificate issuance requires approved + paid status and never issues unsigned", () => {
  const svc = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  const issueBlock =
    svc.match(/export async function issueAnnualPlanCertificate[\s\S]*?export interface CertificateView/)?.[0] ?? "";
  assert.ok(issueBlock, "issueAnnualPlanCertificate block should parse");
  assert.match(issueBlock, /review_status !== "approved"/);
  assert.match(
    issueBlock,
    /current_payment_order_id[\s\S]*status[\s\S]*=== "paid"[\s\S]*reason: "not_paid"/,
    "Flow 01 certificate issuance must wait for verified annual-plan payment",
  );
  assert.match(issueBlock, /resolveActiveSigner/);
  assert.match(issueBlock, /isAnnualPlanMinisterSigner\(resolvedSigner\.role\)/);
  assert.match(issueBlock, /"signer_not_minister"/);
  assert.match(issueBlock, /reason: "no_signer"/);
});

test("approving an annual plan does not enqueue certificate issuance before payment", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.doesNotMatch(svc, /import\s+\{\s*enqueueOutbox\s*\}\s+from\s+"\.\/workflow-outbox\.service"/);
  const reviewBlock =
    svc.match(/export async function reviewApplication[\s\S]*?return getApplicationDetail\(actor, id\);/)?.[0] ?? "";
  assert.ok(reviewBlock, "reviewApplication block should parse");
  assert.doesNotMatch(
    reviewBlock,
    /eventType:\s*"annual_plan_certificate"|eventKey:\s*`annual:\$\{id\}:certificate`|enqueueOutbox/,
    "approve path must wait for verified payment before the certificate outbox job is enqueued",
  );
});

test("issuance activates one quota_plan per app+mineral and backlinks allocations", () => {
  const svc = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  assert.match(svc, /INSERT INTO quota_plans/);
  assert.match(svc, /ON CONFLICT \(annual_plan_application_id, mineral_type\)/);
  assert.match(svc, /approval_status='approved'/);
  assert.match(svc, /UPDATE annual_plan_allocations SET quota_plan_id/);
  assert.match(svc, /allocateDocumentNumber/);
});

test("public verify selects only safe fields (no signature/stamp)", () => {
  const svc = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  assert.match(
    svc,
    /SELECT certificate_number, status, signer_name, signer_role, issued_at, document_hash\s*\n?\s*FROM annual_plan_certificates WHERE verification_token_hash/,
  );
});

test("annual certificate exposes a scoped downloadable artifact without private signing assets", () => {
  const routes = read(join(srcDir, "routes", "annual-plan-certificates.ts"));
  const documentIdx = routes.indexOf('"/annual-plan-certificates/:id/document"');
  const detailIdx = routes.indexOf('"/annual-plan-certificates/:id"');
  assert.ok(documentIdx > -1, "document route should exist");
  assert.ok(detailIdx > -1, "detail route should exist");
  assert.ok(documentIdx < detailIdx, "document route must precede generic :id detail route");
  assert.match(routes, /renderAnnualPlanCertificateArtifact/);
  assert.match(routes, /Content-Type", "text\/html; charset=utf-8"/);
  assert.match(routes, /Content-Disposition"/);

  const svc = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  const artifactBlock =
    svc.match(/export async function renderAnnualPlanCertificateArtifact[\s\S]*?export class CertificateRevokeError/)?.[0] ?? "";
  assert.ok(artifactBlock, "renderAnnualPlanCertificateArtifact block should parse");
  assert.match(artifactBlock, /getCertificate\(actor, certificateId\)/);
  assert.match(artifactBlock, /renderOfficialHtmlArtifact/);
  assert.match(
    svc,
    /ANNUAL_PLAN_DOCUMENT_TITLE[\s\S]*"ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ"/,
    "Annual artifact must use the official quota-plan approval document title",
  );
  assert.match(artifactBlock, /title:\s*ANNUAL_PLAN_DOCUMENT_TITLE/);
  assert.match(
    artifactBlock,
    /signerRole:\s*annualPlanSignerAuthorityLabel\(cert\.signerRole\)/,
    "Annual artifact must display the minister authority label, not a raw generic role",
  );
  assert.match(svc, /ANNUAL_PLAN_MINISTER_AUTHORITY/);
  assert.match(artifactBlock, /documentHash/);
  assert.doesNotMatch(artifactBlock, /signature_image|stamp_image|verification_token_hash/i);
});

test("minister register is permission-gated and exposes only safe register metadata", () => {
  const routes = read(join(srcDir, "routes", "annual-plan-certificates.ts"));
  const registerIdx = routes.indexOf('"/annual-plan-certificates/register"');
  const detailIdx = routes.indexOf('"/annual-plan-certificates/:id"');
  assert.ok(registerIdx > -1, "register route should exist");
  assert.ok(detailIdx > -1, "detail route should exist");
  assert.ok(registerIdx < detailIdx, "static register route must precede :id route");
  assert.match(routes, /ANNUAL_PLAN_MINISTER_REGISTER_READ/);
  assert.match(routes, /okPaginated/);

  const svc = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  assert.match(svc, /listCertificateRegister/);
  assert.match(svc, /CertificateRegisterRow/);
  const registerBlock =
    svc.match(
      /export async function listCertificateRegister[\s\S]*?\n}\n\n\/\*\* Scoped certificate detail/,
    )?.[0] ?? "";
  assert.ok(registerBlock, "listCertificateRegister block should parse");
  assert.doesNotMatch(
    registerBlock,
    /signature_image/i,
    "minister register must not select signature images",
  );
  assert.doesNotMatch(
    registerBlock,
    /stamp_image/i,
    "minister register must not select stamp images",
  );
  assert.doesNotMatch(
    registerBlock,
    /verification_token_hash/i,
    "minister register must not select verification token hashes",
  );
});

test("signer needs enrolled signature + stamp; overlap rejected via tstzrange", () => {
  const sa = read(join(servicesDir, "annual-plan-signing-authority.service.ts"));
  assert.match(sa, /!row\.signature_image \|\| !row\.stamp_image/);
  assert.match(sa, /SIGNING_AUTHORITY_OVERLAP/);
  assert.match(sa, /tstzrange/);
});

test("certificate handler is registered; routes expose public verify + gated revoke/config", () => {
  const svc = read(join(servicesDir, "annual-plan-certificate.service.ts"));
  assert.match(svc, /registerOutboxHandler\("annual_plan_certificate"/);
  const sa = read(join(servicesDir, "annual-plan-signing-authority.service.ts"));
  assert.match(sa, /assertSigningAuthorityPreflight/);
  assert.match(sa, /annual_plan_certificate/);
  assert.match(sa, /ANNUAL_PLAN_SIGNER_MUST_BE_MINISTER/);
  assert.match(sa, /signature_image/);
  assert.match(sa, /stamp_image/);
  const routes = read(join(srcDir, "routes", "annual-plan-certificates.ts"));
  assert.match(routes, /\/verify\/annual-plan-certificates\/:token/);
  assert.match(routes, /ANNUAL_PLAN_CERTIFICATE_REVOKE/);
  assert.match(routes, /ANNUAL_PLAN_SIGNING_AUTHORITY_CONFIGURE/);
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /registerAnnualPlanCertificateHandler\(\)/);
});
