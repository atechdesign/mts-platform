/**
 * Quality-inspection evidence (Task 3.3-tail). Wires the existing private,
 * content-addressed attachment pipeline (`workflow-attachments.service` +
 * `private-attachment-storage`) to the purpose-built `quality_inspection_files`
 * link table. Evidence is PER-INSPECTION, addable/removable ONLY while the
 * inspection is in progress and ONLY by the assigned officer. Bytes are hashed
 * on write and re-hashed on read (tamper detection lives in the attachment
 * service — this module never serves unverified bytes).
 */
import { pool } from "../db";
import { appendWorkflowEvent } from "./workflow-events.service";
import {
  Actor,
  QIRNotFoundError,
  QIRForbiddenError,
  QIRConflictError,
} from "./quality-inspections.service";
import {
  registerAttachment,
  readAttachmentContent,
  softDeleteAttachment,
  AttachmentNotFoundError,
} from "./workflow-attachments.service";
import type { WorkflowAttachment } from "../db/schema/workflow-runtime";
import {
  EVIDENCE_ALLOWED_MIME,
  EVIDENCE_KIND,
  normalizeEvidenceGps,
  normalizeCapturedAt,
} from "../lib/quality-inspection-evidence";

const AGG = "quality_inspection_request";

export interface EvidenceView {
  id: string;
  attachmentId: string;
  filename: string | null;
  mimeType: string;
  byteSize: number;
  sha256: string | null;
  gps: unknown;
  capturedAt: string | null;
  deviceId: string | null;
  createdAt: string;
}

export interface UploadEvidenceInput {
  bytes: Buffer;
  filename?: string | null;
  declaredMime?: string | null;
  capturedAt?: unknown;
  deviceId?: string | null;
  gps?: unknown;
}

/** Write gate: active in-progress inspection owned by the acting officer. */
async function requireEditableInspection(actor: Actor, requestId: string): Promise<string> {
  const req = (
    await pool.query(
      `SELECT id, request_status FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL`,
      [requestId],
    )
  ).rows[0];
  if (!req) throw new QIRNotFoundError();
  const insp = (
    await pool.query(
      `SELECT id, inspector_user_id FROM quality_inspections WHERE request_id=$1 AND voided=false`,
      [requestId],
    )
  ).rows[0];
  if (!insp) throw new QIRConflictError("No active inspection for this request");
  if (req.request_status !== "inspection_in_progress") {
    throw new QIRConflictError(`Cannot modify evidence from status '${req.request_status}'`);
  }
  if (actor.id == null || actor.id !== insp.inspector_user_id) {
    throw new QIRForbiddenError("Only the assigned officer may manage inspection evidence");
  }
  return String(insp.id);
}

/** Read scope: government reads any; a company sees only its own request. */
async function resolveReadableInspection(actor: Actor, requestId: string): Promise<string | null> {
  const req = (
    await pool.query(
      `SELECT id, company_id FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL`,
      [requestId],
    )
  ).rows[0];
  if (!req) throw new QIRNotFoundError();
  if (actor.companyId != null && req.company_id !== actor.companyId) throw new QIRNotFoundError();
  const insp = (
    await pool.query(`SELECT id FROM quality_inspections WHERE request_id=$1 AND voided=false`, [requestId])
  ).rows[0];
  return insp ? String(insp.id) : null;
}

async function evidenceView(fileId: string): Promise<EvidenceView> {
  const r = (
    await pool.query(
      `SELECT f.id, f.attachment_id, f.sha256, f.captured_at, f.device_id, f.gps, f.created_at,
              a.original_filename, a.mime_type, a.byte_size
         FROM quality_inspection_files f
         JOIN workflow_attachments a ON a.id = f.attachment_id
        WHERE f.id = $1`,
      [fileId],
    )
  ).rows[0];
  return {
    id: r.id,
    attachmentId: r.attachment_id,
    filename: r.original_filename ?? null,
    mimeType: r.mime_type,
    byteSize: r.byte_size,
    sha256: r.sha256 ?? null,
    gps: r.gps ?? null,
    capturedAt: r.captured_at ?? null,
    deviceId: r.device_id ?? null,
    createdAt: r.created_at,
  };
}

/** Upload one evidence file for an in-progress inspection (assigned officer only). */
export async function uploadEvidence(
  actor: Actor,
  requestId: string,
  input: UploadEvidenceInput,
): Promise<EvidenceView> {
  const inspectionId = await requireEditableInspection(actor, requestId);
  const gps = normalizeEvidenceGps(input.gps);
  const capturedAt = normalizeCapturedAt(input.capturedAt, Date.now());

  // registerAttachment validates size + magic-byte MIME, hashes, stores under a
  // content-addressed key, and inserts workflow_attachments. Idempotent by bytes.
  const attachment: WorkflowAttachment = await registerAttachment(
    {
      resourceType: "quality_inspection",
      resourceId: inspectionId,
      kind: EVIDENCE_KIND,
      bytes: input.bytes,
      originalFilename: input.filename ?? null,
      declaredMimeType: input.declaredMime ?? null,
      uploadedBy: actor.id ?? null,
      allowedMimeTypes: [...EVIDENCE_ALLOWED_MIME],
    },
    () => {
      /* gate already enforced by requireEditableInspection above */
    },
  );

  // Content-idempotency: identical bytes reuse the SAME attachment row, so the
  // link INSERT is race-safe via the (inspection_id, attachment_id) unique index
  // (ON CONFLICT DO NOTHING). The link row + its audit event are written in ONE
  // transaction so a partial failure can't leave a link without an event.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ins = await client.query(
      `INSERT INTO quality_inspection_files
         (inspection_id, attachment_id, sha256, captured_at, device_id, gps)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (inspection_id, attachment_id) DO NOTHING
       RETURNING id`,
      [
        inspectionId,
        attachment.id,
        attachment.sha256,
        capturedAt ? capturedAt.toISOString() : null,
        input.deviceId ?? null,
        gps ? JSON.stringify(gps) : null,
      ],
    );
    if (ins.rows[0]) {
      await appendWorkflowEvent(
        {
          aggregateType: AGG,
          aggregateId: requestId,
          eventType: "evidence_uploaded",
          actorType: "user",
          actorUserId: actor.id ?? null,
          actorRole: actor.role,
          metadata: { inspectionId, fileId: ins.rows[0].id, attachmentId: attachment.id, sha256: attachment.sha256, hasGps: !!gps },
        },
        client,
      );
      await client.query("COMMIT");
      return evidenceView(ins.rows[0].id);
    }
    await client.query("ROLLBACK");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  // Conflict → the same file already exists for this inspection; return it.
  const existing = (
    await pool.query(
      `SELECT id FROM quality_inspection_files WHERE inspection_id=$1 AND attachment_id=$2`,
      [inspectionId, attachment.id],
    )
  ).rows[0];
  return evidenceView(existing.id);
}

/** List active evidence metadata (never bytes) for a request's inspection. */
export async function listEvidence(actor: Actor, requestId: string): Promise<EvidenceView[]> {
  const inspectionId = await resolveReadableInspection(actor, requestId);
  if (!inspectionId) return [];
  const rows = (
    await pool.query(
      `SELECT f.id, f.attachment_id, f.sha256, f.captured_at, f.device_id, f.gps, f.created_at,
              a.original_filename, a.mime_type, a.byte_size
         FROM quality_inspection_files f
         JOIN workflow_attachments a ON a.id = f.attachment_id
        WHERE f.inspection_id = $1 AND a.status = 'active'
        ORDER BY f.created_at DESC`,
      [inspectionId],
    )
  ).rows;
  return rows.map((r) => ({
    id: r.id,
    attachmentId: r.attachment_id,
    filename: r.original_filename ?? null,
    mimeType: r.mime_type,
    byteSize: r.byte_size,
    sha256: r.sha256 ?? null,
    gps: r.gps ?? null,
    capturedAt: r.captured_at ?? null,
    deviceId: r.device_id ?? null,
    createdAt: r.created_at,
  }));
}

/** Fetch verified bytes for streaming. readAttachmentContent RE-HASHES and
 * throws AttachmentValidationError (422) on a tamper mismatch — never serves
 * unverified bytes. */
export async function downloadEvidence(
  actor: Actor,
  requestId: string,
  fileId: string,
): Promise<{ attachment: WorkflowAttachment; bytes: Buffer }> {
  const inspectionId = await resolveReadableInspection(actor, requestId);
  if (!inspectionId) throw new QIRNotFoundError();
  const row = (
    await pool.query(
      `SELECT attachment_id FROM quality_inspection_files WHERE id=$1 AND inspection_id=$2`,
      [fileId, inspectionId],
    )
  ).rows[0];
  if (!row?.attachment_id) throw new QIRNotFoundError();
  return readAttachmentContent(String(row.attachment_id), () => {
    /* read authorization already established by resolveReadableInspection */
  });
}

/** Remove evidence (in-progress + assignee only). Soft-deletes the attachment
 * (bytes retained for audit) and drops the link row. */
export async function removeEvidence(
  actor: Actor,
  requestId: string,
  fileId: string,
): Promise<{ id: string; removed: true }> {
  const inspectionId = await requireEditableInspection(actor, requestId);
  const row = (
    await pool.query(
      `SELECT attachment_id FROM quality_inspection_files WHERE id=$1 AND inspection_id=$2`,
      [fileId, inspectionId],
    )
  ).rows[0];
  if (!row?.attachment_id) throw new QIRNotFoundError();
  // Drop the LINK row first (always succeeds → a link can never be stranded),
  // then soft-delete the shared attachment ONLY when no other link references it
  // (the attachment is content-addressed and may back several link rows).
  await pool.query(`DELETE FROM quality_inspection_files WHERE id=$1`, [fileId]);
  const stillLinked = (
    await pool.query(`SELECT 1 FROM quality_inspection_files WHERE attachment_id=$1 LIMIT 1`, [row.attachment_id])
  ).rows[0];
  if (!stillLinked) {
    try {
      await softDeleteAttachment(String(row.attachment_id), () => {}, `user:${actor.id ?? "?"}`);
    } catch (e) {
      if (!(e instanceof AttachmentNotFoundError)) throw e; // already soft-deleted → no-op
    }
  }
  await appendWorkflowEvent({
    aggregateType: AGG,
    aggregateId: requestId,
    eventType: "evidence_removed",
    actorType: "user",
    actorUserId: actor.id ?? null,
    actorRole: actor.role,
    metadata: { inspectionId, fileId, attachmentId: row.attachment_id },
  });
  return { id: fileId, removed: true };
}
