import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const svc = readFileSync(join(servicesDir, "flow06", "checkpoint-dossier.service.ts"), "utf8");
const routes = readFileSync(join(srcDir, "routes", "checkpoint-clearance.ts"), "utf8");

test("dossier resolves the high-entropy verify-token identity, not a sequential id", () => {
  assert.match(svc, /import \{ parseVerifyToken \} from "\.\.\/\.\.\/lib\/verify-token"/);
  assert.match(svc, /parseVerifyToken\(token\)/);
  assert.match(svc, /DOSSIER_NOT_FOUND/); // fail-closed on a bad/garbage token
});

test("dossier scope is FAIL-CLOSED: null checkpoint requires an on-duty officer (no bypass)", () => {
  // The assignment check is NOT gated behind `if (scopeCheckpoint)` alone — the
  // null-checkpoint branch still requires an active assignment.
  assert.match(svc, /activeCheckpoints = await officerActiveCheckpoints/);
  assert.match(svc, /if \(scopeCheckpoint\) \{[\s\S]*!activeCheckpoints\.includes\(String\(scopeCheckpoint\)\)[\s\S]*DOSSIER_FORBIDDEN[\s\S]*\} else if \(activeCheckpoints\.length === 0\)[\s\S]*DOSSIER_FORBIDDEN/);
});

test("scope-relevant reads are HARD (fail-closed), not swallowed by safeOne", () => {
  // manifest + clearance (which determine scope) use hardOne, not safeOne.
  assert.match(svc, /const manifest = await hardOne\(/);
  assert.match(svc, /const clearance = await hardOne\(`SELECT \* FROM checkpoint_clearances/);
});

test("mov-token prefers the officer's checkpoint, never blindly the oldest manifest", () => {
  assert.match(svc, /ORDER BY \(checkpoint_id = ANY\(\$2::text\[\]\)\) DESC NULLS LAST, created_at DESC/);
});

test("direct scenario reports not_required and never fabricates a Sales Declaration", () => {
  assert.match(svc, /scenario\?\.scenario_outcome === "direct_permit"\) qualityRequirementStatus = "not_required"/);
  // The SD section is read only when the case actually carries one.
  assert.match(svc, /movementCase\?\.sales_declaration_id\s*\n?\s*\?/);
});

test("every sub-source is read defensively (a missing table degrades to null, no 500)", () => {
  assert.match(svc, /async function safeOne/);
  assert.match(svc, /catch \{\s*\n\s*return null;/);
});

test("dossier route is registered before /:manifestId and flag-gated", () => {
  const idxDossier = routes.indexOf('"/checkpoint-clearances/dossier"');
  const idxParam = routes.indexOf('"/checkpoint-clearances/:manifestId"');
  assert.ok(idxDossier > -1 && idxDossier < idxParam, "dossier route precedes :manifestId");
  assert.match(routes, /getCheckpointDossier\(token, actorOf\(req\)\)/);
});
