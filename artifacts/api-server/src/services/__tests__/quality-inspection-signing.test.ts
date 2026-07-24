import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Task 3.5 (signing slice) — invariant guards for the technical auto-sign. The
 * end-to-end behaviour (sign → SD, no-signer retry, failed=terminal) is proven
 * by the live-DB drive; these lock the safety rules a regression could break.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const read = (p: string) => readFileSync(p, "utf8");

test("signing resolves the quality_inspection_result authority and never signs without one", () => {
  const svc = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  assert.match(svc, /quality_inspection_result/);
  assert.match(svc, /resolveActiveSigner/);
  // No signer → failed + retry (throw in the handler), never an unsigned result.
  assert.match(svc, /signature_status='failed'/);
  assert.match(svc, /reason: "no_signer"/);
});

test("only passed + paid + signed triggers the Sales Declaration job", () => {
  const svc = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  // Verified paid is a precondition.
  assert.match(svc, /status !== "paid"/);
  // Passed → enqueue SD; failed is terminal (no enqueue in the failed branch).
  assert.match(svc, /if \(outcome === "passed"\)/);
  assert.match(svc, /qi:\$\{requestId\}:sales_declaration/);
  // Idempotent: an already-signed result is a no-op.
  assert.match(svc, /signature_status === "signed"/);
});

test("signing snapshots an immutable signer + unsigned/signed hashes (PDF deferred)", () => {
  const svc = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  assert.match(svc, /unsigned_hash=\$7, signed_hash=\$8/);
  assert.match(svc, /signed_artifact_key/);
  assert.match(svc, /idempotencyKey: `quality:\$\{requestId\}:signed`/);
  // The 3 assay measurement groups are part of the signed snapshot (→ signed hash).
  assert.match(svc, /measurementGroups: insp\.measurement_groups/);
});

test("the technical-sign handler is registered and retries until signable", () => {
  const svc = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  assert.match(svc, /registerOutboxHandler\("quality_technical_sign"/);
  assert.match(svc, /throw new Error\(`quality result not signable yet/);
  const index = read(join(dirname(servicesDir), "index.ts"));
  assert.match(index, /registerQualityTechnicalSignHandler\(\)/);
});

test("getSignedResult is scoped and never leaks raw signature/stamp images", () => {
  const svc = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  assert.match(svc, /getSignedResult/);
  // Own-company scope; foreign masked as 404.
  assert.match(svc, /company_id !== actor\.companyId/);
  assert.match(svc, /Signed result not found/);
  // The returned view exposes the content hash + signer identity, never images.
  const view = svc.slice(svc.indexOf("export interface SignedResultView"), svc.indexOf("export interface SignedResultView") + 400);
  assert.match(view, /signedHash/);
  assert.doesNotMatch(view, /signatureImage|stampImage/);
  // The route is wired behind the read flag.
  const routes = read(join(dirname(servicesDir), "routes", "quality-inspections.ts"));
  assert.match(routes, /signed-result/);
});

test("signed-result document artifact is scoped and never leaks private signing assets", () => {
  const svc = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  const artifactBlock =
    svc.match(/export async function renderQualitySignedResultArtifact[\s\S]*?\/\*\* Register the outbox handler/)?.[0] ?? "";
  assert.ok(artifactBlock, "renderQualitySignedResultArtifact block should parse");
  assert.match(artifactBlock, /getSignedResult\(actor, requestId\)/);
  assert.match(artifactBlock, /renderOfficialHtmlArtifact/);
  assert.match(artifactBlock, /signedHash/);
  assert.doesNotMatch(artifactBlock, /signature_image|stamp_image|signed_artifact_key/i);

  const routes = read(join(dirname(servicesDir), "routes", "quality-inspections.ts"));
  assert.match(routes, /\/quality-inspection-requests\/:id\/signed-result\/document/);
  assert.match(routes, /renderQualitySignedResultArtifact/);
  assert.match(routes, /Content-Type", "text\/html; charset=utf-8"/);
  assert.match(routes, /Content-Disposition"/);
});
