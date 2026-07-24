/**
 * Live drive for quality-inspection evidence (Task 3.3-tail) — the end-to-end
 * "tampered-file evidence test". Prod-guarded; runs against the local dev DB.
 *
 *   node --import tsx scripts/qi-evidence-drive.ts
 *
 * Proves: upload → list → download (hash OK) → tamper the stored bytes →
 * download now REJECTS on the integrity re-hash → remove.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const DB = process.env.DATABASE_URL ?? "";
if (/mts_prod_db|:5555/.test(DB)) {
  console.error("REFUSING to run against production DB:", DB);
  process.exit(2);
}

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function main() {
  const { pool } = await import("../src/db");
  const { ensureQualityInspectionSchema } = await import("../src/lib/quality-inspection-schema");
  const { ensureWorkflowRuntimeSchema } = await import("../src/lib/workflow-runtime-schema");
  const { privateAttachmentStorage } = await import("../src/lib/private-attachment-storage");
  const evidence = await import("../src/services/quality-inspection-evidence.service");
  const { AttachmentValidationError } = await import("../src/services/workflow-attachments.service");

  await ensureWorkflowRuntimeSchema();
  await ensureQualityInspectionSchema();

  const officer = { id: 999001, role: "super_admin", companyId: null } as const;

  // Fixture: a request in inspection_in_progress + an active inspection owned by officer.
  const requestId = (
    await pool.query(
      `INSERT INTO quality_inspection_requests (company_id, request_status, lot_number, mineral_normalized, unit, requested_quantity, submitted_by_user_id, current_revision_no)
       VALUES (1, 'inspection_in_progress', 'QI-EV-DRIVE', 'gold', 'ton', 1.0, $1, 1) RETURNING id`,
      [officer.id],
    )
  ).rows[0].id as string;
  const inspectionId = (
    await pool.query(
      `INSERT INTO quality_inspections (request_id, inspector_user_id, overall_outcome, started_at)
       VALUES ($1, $2, 'pending', now()) RETURNING id`,
      [requestId, officer.id],
    )
  ).rows[0].id as string;

  try {
    // 1) upload
    const view = await evidence.uploadEvidence(officer, requestId, {
      bytes: PNG_1x1,
      filename: "site-photo.png",
      declaredMime: "image/png",
      capturedAt: new Date(Date.now() - 60_000).toISOString(),
      deviceId: "drive-cam-1",
      gps: { lat: 17.97, lng: 102.6, accuracyM: 6 },
    });
    const expectedSha = createHash("sha256").update(PNG_1x1).digest("hex");
    assert.equal(view.sha256, expectedSha, "stored sha256 matches file bytes");
    assert.equal(view.mimeType, "image/png", "sniffed mime is png");
    assert.deepEqual(view.gps, { lat: 17.97, lng: 102.6, accuracyM: 6 }, "gps persisted");
    console.log("✓ upload: sha256 + mime + gps recorded");

    // 2) list
    const list = await evidence.listEvidence(officer, requestId);
    assert.equal(list.length, 1, "one evidence row listed");
    assert.equal(list[0].id, view.id);
    console.log("✓ list: 1 evidence file");

    // idempotent re-upload of identical bytes → same file row, no duplicate
    const view2 = await evidence.uploadEvidence(officer, requestId, { bytes: PNG_1x1, filename: "again.png", declaredMime: "image/png" });
    assert.equal(view2.id, view.id, "re-upload of identical bytes is idempotent");
    assert.equal((await evidence.listEvidence(officer, requestId)).length, 1, "still one row");
    console.log("✓ idempotent re-upload (content-addressed)");

    // 3) download — integrity OK
    const dl = await evidence.downloadEvidence(officer, requestId, view.id);
    assert.ok(dl.bytes.equals(PNG_1x1), "downloaded bytes equal the original");
    console.log("✓ download: bytes verified against stored hash");

    // 4) TAMPER: overwrite the stored bytes at the content-addressed key
    const storageKey = dl.attachment.storageKey;
    await privateAttachmentStorage.write(storageKey, Buffer.from("tampered-bytes-not-the-original-image"));
    await assert.rejects(
      () => evidence.downloadEvidence(officer, requestId, view.id),
      (e) => e instanceof AttachmentValidationError,
      "tampered file must fail the integrity re-hash",
    );
    console.log("✓ tamper detected: download rejects on hash mismatch");

    // 5) remove
    const removed = await evidence.removeEvidence(officer, requestId, view.id);
    assert.equal(removed.removed, true);
    assert.equal((await evidence.listEvidence(officer, requestId)).length, 0, "evidence removed");
    console.log("✓ remove: soft-deleted + unlinked");

    // gate: a non-assignee cannot upload
    await assert.rejects(
      () => evidence.uploadEvidence({ id: 999002, role: "super_admin", companyId: null }, requestId, { bytes: PNG_1x1, declaredMime: "image/png" }),
      /assigned officer/i,
      "non-assignee upload is forbidden",
    );
    console.log("✓ gate: non-assignee upload forbidden");

    console.log("\nqi-evidence-drive: ALL PASSED");
  } finally {
    // cleanup fixture (CASCADE removes inspection + files)
    await pool.query(`DELETE FROM quality_inspection_requests WHERE id=$1`, [requestId]);
    await pool.end();
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("qi-evidence-drive FAILED:", e);
    process.exit(1);
  },
);
