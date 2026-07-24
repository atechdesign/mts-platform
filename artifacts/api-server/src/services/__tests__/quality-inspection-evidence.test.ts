import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = dirname(dirname(__dirname)); // .../mts-api-v3/src
const read = (p: string) => readFileSync(join(src, p), "utf8");

test("evidence service reuses the private attachment pipeline (no reinvention)", () => {
  const svc = read("services/quality-inspection-evidence.service.ts");
  assert.match(svc, /registerAttachment/, "uploads via registerAttachment (hash + private store)");
  assert.match(svc, /readAttachmentContent/, "downloads via readAttachmentContent (re-hash / tamper detection)");
  assert.match(svc, /softDeleteAttachment/, "removes via softDeleteAttachment (bytes retained)");
  assert.match(svc, /quality_inspection_files/, "links into the quality_inspection_files table");
  assert.match(svc, /resourceType:\s*"quality_inspection"/);
  assert.match(svc, /allowedMimeTypes/, "restricts to an evidence MIME allow-list");
});

test("evidence writes are gated to the assigned officer + in-progress inspection", () => {
  const svc = read("services/quality-inspection-evidence.service.ts");
  // write gate: status must be inspection_in_progress AND actor is the inspector
  assert.match(svc, /request_status !== "inspection_in_progress"/);
  assert.match(svc, /actor\.id !== insp\.inspector_user_id/);
  assert.match(svc, /Only the assigned officer may manage inspection evidence/);
  // upload + remove both call the write gate
  const gateCalls = (svc.match(/requireEditableInspection\(actor, requestId\)/g) ?? []).length;
  assert.ok(gateCalls >= 2, `upload + remove both gate (found ${gateCalls})`);
});

test("evidence never serves unverified bytes (tamper detection on read)", () => {
  const svc = read("services/quality-inspection-evidence.service.ts");
  // download returns the re-hashing readAttachmentContent (never a bare storage read)
  assert.match(svc, /return readAttachmentContent\(String\(row\.attachment_id\)/);
  // list returns metadata (byteSize/mimeType/sha256) only, not raw bytes
  const listBody = svc.slice(
    svc.indexOf("export async function listEvidence"),
    svc.indexOf("/** Fetch verified bytes"),
  );
  assert.match(listBody, /byteSize:/);
  assert.doesNotMatch(listBody, /readAttachmentContent\(|privateAttachmentStorage/);
});

test("evidence routes are permission + flag gated and use in-memory multer", () => {
  const routes = read("routes/quality-inspections.ts");
  assert.match(routes, /multer\.memoryStorage\(\)/, "buffer-capable multer (disk multer has no .buffer)");
  assert.match(routes, /"\/quality-inspection-requests\/:id\/evidence"/);
  assert.match(routes, /"\/quality-inspection-requests\/:id\/evidence\/:fileId\/download"/);
  // POST + DELETE require the execute permission; GETs use readFlag
  assert.match(
    routes,
    /router\.post\(\s*"\/quality-inspection-requests\/:id\/evidence",\s*requireAuth,\s*requirePermission\(WORKFLOW_PERMISSION_KEYS\.QUALITY_INSPECTION_EXECUTE\)/,
  );
  assert.match(
    routes,
    /router\.delete\(\s*"\/quality-inspection-requests\/:id\/evidence\/:fileId",\s*requireAuth,\s*requirePermission\(WORKFLOW_PERMISSION_KEYS\.QUALITY_INSPECTION_EXECUTE\)/,
  );
  // downloads set safe headers (nosniff/attachment) via buildDownloadHeaders
  assert.match(routes, /buildDownloadHeaders/);
});
