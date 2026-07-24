import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = dirname(dirname(__dirname));
const read = (p: string) => readFileSync(join(src, p), "utf8");

const svc = read("services/quality-inspection-results.service.ts");
const routes = read("routes/quality-inspections.ts");

function fn(name: string): string {
  const start = svc.indexOf(`export async function ${name}`);
  assert.ok(start >= 0, `missing ${name}`);
  const next = svc.indexOf("\nexport async function ", start + 1);
  return svc.slice(start, next === -1 ? undefined : next);
}

test("saveResultDraft locks the request row FIRST (shared lock hierarchy → no AB-BA deadlock with void)", () => {
  const body = fn("saveResultDraft");
  const reqLock = body.indexOf("FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE");
  const leaseCall = body.indexOf("enforceLease(client, requestId");
  assert.ok(reqLock >= 0, "draft must lock the request row");
  assert.ok(reqLock < leaseCall, "the request lock must precede the session lock (enforceLease)");
});

test("saveResultDraft enforces the lease and uses the timestamp-guarded UPSERT (no blind DELETE+INSERT)", () => {
  const body = fn("saveResultDraft");
  assert.match(body, /enforceLease\(client, requestId, \{/);
  assert.match(body, /ON CONFLICT \(inspection_id, item_key\) DO UPDATE/);
  // last-writer-by-intent guard on the conflict update
  assert.match(body, /EXCLUDED\.client_updated_at >= quality_inspection_items\.client_updated_at/);
  // the old unconditional per-key replace is gone
  assert.doesNotMatch(body, /DELETE FROM quality_inspection_items WHERE inspection_id=\$1 AND item_key=\$2/);
});

test("completeInspection is offline-idempotent: resolves BEFORE the status-flip and early-returns without re-writing", () => {
  const body = fn("completeInspection");
  assert.match(body, /resolveIdempotentComplete\(\{/);
  // the idempotent branch commits + re-reads, and must sit before the completion UPDATE
  const idemIdx = body.indexOf("resolveIdempotentComplete");
  const flipIdx = body.indexOf("request_status='completed'");
  assert.ok(idemIdx >= 0 && flipIdx >= 0 && idemIdx < flipIdx, "idempotency check must precede the status flip");
  // the return path re-reads rather than re-running side effects
  assert.match(body, /if \(resolution === "return"\)[\s\S]*?return getResult\(actor, requestId\)/);
  // and it enforces the lease before deriving the outcome
  assert.match(body, /enforceLease\(client, requestId, \{/);
});

test("completeInspection still guards ownership + closes exactly one session on the real completion path", () => {
  const body = fn("completeInspection");
  assert.match(body, /Only the assigned officer may complete this inspection/);
  assert.match(body, /quality_inspection_sessions SET closed_at=now\(\) WHERE request_id=\$1 AND closed_at IS NULL/);
});

test("enforceLease is opt-in (bypassed with no coords), locks the open session, and throws coded 409s", () => {
  const helper = svc.slice(svc.indexOf("async function enforceLease"), svc.indexOf("export interface InspectionView"));
  assert.match(helper, /if \(!leaseCoordsPresent\(claim\)\) return;/);
  assert.match(helper, /WHERE request_id=\$1 AND closed_at IS NULL FOR UPDATE/);
  assert.match(helper, /evaluateLeaseGuard\(/);
  assert.match(helper, /throw leaseErrorFor\(decision\)/);
});

test("getResult echoes the live open lease coordinates for offline re-sync", () => {
  const body = fn("getResult");
  assert.match(body, /FROM quality_inspection_sessions\s*\n?\s*WHERE request_id=\$1 AND closed_at IS NULL/);
  assert.match(body, /session: sess \? \{ id: sess\.id, baseServerVersion: sess\.base_server_version, expiresAt: sess\.expires_at \}/);
});

test("routes thread the optional offline-lease body fields into the service (backward-compatible)", () => {
  // draft forwards items, measurementGroups, the lease coords, and the assay client-ts
  assert.match(routes, /saveResultDraft\(\s*actorOf\(req\),\s*String\(req\.params\.id\),\s*req\.body\?\.items \?\? \[\],\s*req\.body\?\.measurementGroups,/);
  assert.match(routes, /req\.body\?\.measurementGroupsClientUpdatedAt \?\? null,/);
  // complete tolerates an absent body via ?. and forwards inspectionId for idempotency
  assert.match(routes, /completeInspection\(actorOf\(req\), String\(req\.params\.id\), \{[\s\S]*?inspectionId: req\.body\?\.inspectionId \?\? null,/);
});

test("self-heal is dup-safe: column added on its own; dedup precedes the unique-index build", () => {
  const schema = read("lib/quality-inspection-schema.ts");
  // ADD COLUMN must NOT share a batch with the CREATE UNIQUE INDEX (a failed index
  // build would otherwise silently revert the column → draft saves 500).
  const addColRun = schema.indexOf('"quality_inspection_items.client_updated_at"');
  const uniqRun = schema.indexOf('"quality_inspection_items.uniq_inspection_item"');
  assert.ok(addColRun >= 0 && uniqRun >= 0 && addColRun < uniqRun, "column + unique index are separate run() calls");
  const uniqBlock = schema.slice(uniqRun, uniqRun + 600);
  const dedup = uniqBlock.indexOf("DELETE FROM quality_inspection_items a");
  const createIdx = uniqBlock.indexOf("CREATE UNIQUE INDEX IF NOT EXISTS uniq_qii_inspection_item");
  assert.ok(dedup >= 0 && createIdx >= 0 && dedup < createIdx, "legacy dupes are removed BEFORE the unique index is built");
});

test("draft item type carries the optional client edit timestamp", () => {
  assert.match(svc, /clientUpdatedAt\?: string \| null;/);
  // bad/absent timestamps degrade to NULL (today's overwrite) — never a 500 from a bad cast
  assert.match(svc, /function toIsoOrNull\(v: unknown\): string \| null/);
});

test("review#1: the assay-group merge is timestamp-guarded (out-of-order replay can't clobber newer measurements)", () => {
  const body = fn("saveResultDraft");
  assert.match(body, /measurement_groups_client_updated_at = \$3::timestamptz/);
  assert.match(body, /\$3::timestamptz >= measurement_groups_client_updated_at/);
});

test("review#2: getResult echoes the lease ONLY to the assignee (not the inspected company)", () => {
  const body = fn("getResult");
  assert.match(body, /actor\.id == null\s*\?\s*null/);
  assert.match(body, /AND assignee_user_id=\$2/);
});

test("review#3: toIsoOrNull accepts epoch numbers/numeric strings (guard not silently disabled)", () => {
  assert.match(svc, /\/\^\\d\+\$\/\.test\(s\)/);
  assert.match(svc, /Number\(s\) < 1e12 \? Number\(s\) \* 1000 : Number\(s\)/);
});
