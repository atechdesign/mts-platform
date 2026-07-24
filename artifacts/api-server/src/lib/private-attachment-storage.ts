import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

/**
 * Private attachment storage adapter (Phase 0 / Task 0.2).
 *
 * Sale contracts, inspection evidence and generated certificates must NEVER be
 * served from the public `public/uploads` tree. This adapter stores them under
 * a private root (default `private-storage/workflow-attachments`, override with
 * WORKFLOW_ATTACHMENT_DIR) with restrictive file permissions and no public URL:
 * downloads always go through an authenticated route that streams the bytes.
 *
 * Keys are DETERMINISTIC and IMMUTABLE — derived from resource + kind + content
 * hash — so a retried upload/render reuses the same key and content, which makes
 * certificate re-issue and evidence re-upload idempotent. A default local
 * implementation is exported; an object-storage backend can implement the same
 * `PrivateAttachmentStorage` interface later without touching callers.
 */

export const DEFAULT_MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

const PRIVATE_ROOT = path.resolve(
  process.cwd(),
  process.env.WORKFLOW_ATTACHMENT_DIR ?? "private-storage/workflow-attachments",
);

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "text/plain": ".txt",
  "text/csv": ".csv",
  "application/zip": ".zip",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
};

const ALLOWED_EXT = new Set(Object.values(EXT_BY_MIME));
const SHA256_RE = /^[a-f0-9]{64}$/;
const SAFE_KEY_RE = /^[A-Za-z0-9._\-/]+$/;

export interface BuildKeyInput {
  resourceType: string;
  resourceId: string;
  kind: string;
  /** Lowercase hex SHA-256 of the content — makes the key content-addressed. */
  sha256: string;
  originalFilename?: string | null;
  mimeType?: string | null;
}

export interface PrivateAttachmentStorage {
  buildKey(input: BuildKeyInput): string;
  write(key: string, bytes: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
  root(): string;
}

export function sanitizeSegment(value: string): string {
  const cleaned = String(value ?? "")
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/^\.+/, "_") // never let a segment start with dots
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : "_";
}

export function safeExtension(
  originalFilename?: string | null,
  mimeType?: string | null,
): string {
  const fromName = originalFilename
    ? path.extname(originalFilename).toLowerCase()
    : "";
  if (fromName && ALLOWED_EXT.has(fromName)) return fromName;
  if (mimeType && EXT_BY_MIME[mimeType]) return EXT_BY_MIME[mimeType];
  return ".bin";
}

/** Throw on any key that could escape the private root (path traversal). */
export function assertSafeKey(key: string): void {
  if (
    !key ||
    key.includes("..") ||
    key.includes("\0") ||
    key.startsWith("/") ||
    key.includes("\\") ||
    !SAFE_KEY_RE.test(key)
  ) {
    throw new Error(`Unsafe attachment storage key: ${JSON.stringify(key)}`);
  }
}

let tmpCounter = 0;

class LocalPrivateStorage implements PrivateAttachmentStorage {
  root(): string {
    return PRIVATE_ROOT;
  }

  buildKey(input: BuildKeyInput): string {
    if (!SHA256_RE.test(input.sha256)) {
      throw new Error("buildKey requires a lowercase hex SHA-256");
    }
    const ext = safeExtension(input.originalFilename, input.mimeType);
    return [
      sanitizeSegment(input.resourceType),
      sanitizeSegment(input.resourceId),
      sanitizeSegment(input.kind),
      `${input.sha256}${ext}`,
    ].join("/");
  }

  private resolve(key: string): string {
    assertSafeKey(key);
    const resolved = path.resolve(PRIVATE_ROOT, key);
    if (resolved !== PRIVATE_ROOT && !resolved.startsWith(PRIVATE_ROOT + path.sep)) {
      throw new Error(`Attachment key escapes private root: ${key}`);
    }
    return resolved;
  }

  async write(key: string, bytes: Buffer): Promise<void> {
    const dest = this.resolve(key);
    await fsp.mkdir(path.dirname(dest), { recursive: true, mode: 0o700 });
    // Atomic write via temp + rename so a crash never leaves a partial file at
    // the deterministic key (which callers treat as authoritative-if-present).
    tmpCounter = (tmpCounter + 1) % Number.MAX_SAFE_INTEGER;
    const tmp = `${dest}.tmp-${process.pid}-${tmpCounter}`;
    await fsp.writeFile(tmp, bytes, { mode: 0o600 });
    await fsp.rename(tmp, dest);
  }

  async read(key: string): Promise<Buffer> {
    return fsp.readFile(this.resolve(key));
  }

  async exists(key: string): Promise<boolean> {
    try {
      await fsp.access(this.resolve(key), fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async remove(key: string): Promise<void> {
    try {
      await fsp.unlink(this.resolve(key));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }
}

export const privateAttachmentStorage: PrivateAttachmentStorage =
  new LocalPrivateStorage();

/**
 * Safe download headers for streaming a private attachment: forces `nosniff`,
 * never lets the browser render inline unless explicitly asked, and encodes the
 * filename so it cannot inject header characters.
 */
export function buildDownloadHeaders(opts: {
  filename?: string | null;
  mimeType?: string | null;
  disposition?: "attachment" | "inline";
}): Record<string, string> {
  const disposition = opts.disposition ?? "attachment";
  const rawName = (opts.filename ?? "download").replace(/[\r\n"\\]/g, "_");
  const asciiName = rawName.replace(/[^\x20-\x7e]/g, "_");
  return {
    "Content-Type": opts.mimeType || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(rawName)}`,
    "Cache-Control": "private, no-store",
  };
}

/**
 * Verify a file's real type from its magic bytes — never trust the client MIME
 * or extension alone. Returns the canonical MIME or null for unrecognized types.
 */
export function sniffMimeType(buffer: Buffer): string | null {
  if (buffer.length < 4) return null;
  const b = buffer;

  // PDF: "%PDF"
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
    return "application/pdf";
  }
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return "image/png";
  }
  // JPEG
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "image/jpeg";
  }
  // GIF
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) {
    return "image/gif";
  }
  // WEBP: "RIFF"...."WEBP"
  if (
    b.length >= 12 &&
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  // ZIP container (also DOCX/XLSX): "PK\x03\x04" — caller narrows by extension.
  if (b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07)) {
    return "application/zip";
  }
  return null;
}
