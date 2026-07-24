import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db, pool } from "../db";
import {
  workflowAttachmentsTable,
  type WorkflowAttachment,
} from "../db/schema/workflow-runtime";
import {
  privateAttachmentStorage,
  sniffMimeType,
  DEFAULT_MAX_ATTACHMENT_BYTES,
} from "../lib/private-attachment-storage";

export class AttachmentValidationError extends Error {
  code = "ATTACHMENT_INVALID";
  status = 422;
  constructor(message: string) {
    super(message);
  }
}

export class AttachmentNotFoundError extends Error {
  code = "ATTACHMENT_NOT_FOUND";
  status = 404;
  constructor() {
    super("Attachment not found");
  }
}

/**
 * Domain gate the caller supplies: it must confirm the acting user owns the
 * resource AND the resource is in a state that accepts this attachment mutation
 * (e.g. draft/changes_requested). It throws to deny — the service never stores
 * or reveals bytes without it. Ownership is enforced at the API, not by hiding
 * a button in the UI.
 */
export type AttachmentAuthorize = (
  attachment?: WorkflowAttachment,
) => Promise<void> | void;

export interface RegisterAttachmentInput {
  resourceType: string;
  resourceId: string;
  kind: string;
  bytes: Buffer;
  originalFilename?: string | null;
  declaredMimeType?: string | null;
  uploadedBy?: number | null;
  createdBy?: string | null;
  maxBytes?: number;
  /** When set, the sniffed MIME must be in this allow-list. */
  allowedMimeTypes?: string[];
}

/**
 * Validate (size + magic-byte MIME), hash, store privately and register an
 * attachment. Idempotent by content: the deterministic storage key means the
 * same file re-uploaded to the same resource/kind returns the existing row
 * (re-activating it if it was soft-deleted) instead of duplicating.
 */
export async function registerAttachment(
  input: RegisterAttachmentInput,
  authorize: AttachmentAuthorize,
): Promise<WorkflowAttachment> {
  await authorize();

  const maxBytes = input.maxBytes ?? DEFAULT_MAX_ATTACHMENT_BYTES;
  if (input.bytes.length === 0) {
    throw new AttachmentValidationError("Empty file");
  }
  if (input.bytes.length > maxBytes) {
    throw new AttachmentValidationError(
      `File exceeds the ${maxBytes}-byte limit`,
    );
  }

  const sniffed = sniffMimeType(input.bytes);
  if (!sniffed) {
    throw new AttachmentValidationError("Unrecognized or unsupported file type");
  }
  if (input.allowedMimeTypes && !input.allowedMimeTypes.includes(sniffed)) {
    throw new AttachmentValidationError(`File type ${sniffed} is not allowed`);
  }
  if (
    input.declaredMimeType &&
    !mimeMatches(input.declaredMimeType, sniffed)
  ) {
    throw new AttachmentValidationError(
      `Declared type ${input.declaredMimeType} does not match file content (${sniffed})`,
    );
  }

  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const storageKey = privateAttachmentStorage.buildKey({
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    kind: input.kind,
    sha256,
    originalFilename: input.originalFilename,
    mimeType: sniffed,
  });

  await privateAttachmentStorage.write(storageKey, input.bytes);

  const inserted = await pool.query(
    `INSERT INTO workflow_attachments
       (resource_type, resource_id, kind, storage_key, original_filename,
        mime_type, byte_size, sha256, status, uploaded_by, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9,$10)
     ON CONFLICT (storage_key)
     DO UPDATE SET status = 'active', deleted_at = null, updated_at = now()
     RETURNING id`,
    [
      input.resourceType,
      input.resourceId,
      input.kind,
      storageKey,
      input.originalFilename ?? null,
      sniffed,
      input.bytes.length,
      sha256,
      input.uploadedBy ?? null,
      input.createdBy ?? null,
    ],
  );
  const attachment = await getAttachment(inserted.rows[0].id as string);
  return attachment!;
}

export async function getAttachment(
  id: string,
): Promise<WorkflowAttachment | null> {
  const rows = await db
    .select()
    .from(workflowAttachmentsTable)
    .where(eq(workflowAttachmentsTable.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export interface ListAttachmentsOptions {
  kind?: string;
  includeDeleted?: boolean;
}

export async function listAttachments(
  resourceType: string,
  resourceId: string,
  opts: ListAttachmentsOptions = {},
): Promise<WorkflowAttachment[]> {
  const filters = [
    eq(workflowAttachmentsTable.resourceType, resourceType),
    eq(workflowAttachmentsTable.resourceId, resourceId),
  ];
  if (opts.kind) filters.push(eq(workflowAttachmentsTable.kind, opts.kind));
  if (!opts.includeDeleted) {
    filters.push(eq(workflowAttachmentsTable.status, "active"));
  }
  return db
    .select()
    .from(workflowAttachmentsTable)
    .where(and(...filters))
    .orderBy(desc(workflowAttachmentsTable.createdAt));
}

/**
 * Read an active attachment's bytes after the domain gate approves, verifying
 * the stored SHA-256 against the actual bytes so a tampered/corrupted file is
 * rejected rather than served. The route streams the result with
 * {@link buildDownloadHeaders}; there is no public URL.
 */
export async function readAttachmentContent(
  id: string,
  authorize: AttachmentAuthorize,
): Promise<{ attachment: WorkflowAttachment; bytes: Buffer }> {
  const attachment = await getAttachment(id);
  if (!attachment || attachment.status !== "active") {
    throw new AttachmentNotFoundError();
  }
  await authorize(attachment);

  const bytes = await privateAttachmentStorage.read(attachment.storageKey);
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== attachment.sha256) {
    throw new AttachmentValidationError("Attachment failed its integrity check");
  }
  return { attachment, bytes };
}

/** Soft-delete a pre-submit attachment (DB state only; bytes retained for the
 * orphan-cleanup job). Evidence/legal artifacts are never hard-deleted here. */
export async function softDeleteAttachment(
  id: string,
  authorize: AttachmentAuthorize,
  updatedBy?: string | null,
): Promise<void> {
  const attachment = await getAttachment(id);
  if (!attachment || attachment.status === "deleted") {
    throw new AttachmentNotFoundError();
  }
  await authorize(attachment);
  await pool.query(
    `UPDATE workflow_attachments
        SET status = 'deleted', deleted_at = now(), updated_by = $2, updated_at = now()
      WHERE id = $1`,
    [id, updatedBy ?? null],
  );
}

/** Flag an attachment as quarantined (malware-scan hook result). */
export async function quarantineAttachment(
  id: string,
  updatedBy?: string | null,
): Promise<void> {
  await pool.query(
    `UPDATE workflow_attachments
        SET status = 'quarantined', updated_by = $2, updated_at = now()
      WHERE id = $1`,
    [id, updatedBy ?? null],
  );
}

// ZIP-container office formats share the PK magic; accept a declared office
// type whose real bytes sniff as application/zip.
const ZIP_OFFICE_TYPES = new Set([
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

function mimeMatches(declared: string, sniffed: string): boolean {
  const d = declared.trim().toLowerCase();
  if (d === sniffed) return true;
  if (d === "application/octet-stream") return true; // generic client default
  if ((d === "image/jpg" || d === "image/pjpeg") && sniffed === "image/jpeg") {
    return true;
  }
  if (sniffed === "application/zip" && ZIP_OFFICE_TYPES.has(d)) return true;
  return false;
}
