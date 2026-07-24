import crypto from "node:crypto";

/**
 * Public document-verification tokens.
 *
 * Each printed document (the official ใບ rendered in mts-admin-v3) carries a QR
 * code whose URL embeds one of these tokens. The token is an HMAC-signed
 * reference to a specific document — NOT a bearer credential; it grants no
 * privileges, it only lets the public /verify page resolve which document to
 * display. Signing makes the QR path non-forgeable and needs no DB column.
 */
const TOKEN_VERSION = "1";

export type VerifyDocType =
  | "cal"
  | "sales"
  | "taxris"
  | "cer"
  | "mov"
  | "manifest";

export const VERIFY_DOC_TYPES: readonly VerifyDocType[] = [
  "cal",
  "sales",
  "taxris",
  "cer",
  "mov",
  "manifest",
];

function getSecret(): string {
  const secret = process.env.VERIFY_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "VERIFY_SECRET/JWT_SECRET is not set — cannot sign verification tokens",
    );
  }
  return secret;
}

function signRef(ref: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(ref)
    .digest("base64url")
    .slice(0, 24);
}

function encodeRef(docType: VerifyDocType, entityId: string): string {
  return `${TOKEN_VERSION}.${docType}.${entityId}`;
}

/** Opaque, URL-safe token: `base64url(ref).<tag>`. */
export function makeVerifyToken(
  docType: VerifyDocType,
  entityId: string,
): string {
  const ref = encodeRef(docType, entityId);
  const payload = Buffer.from(ref, "utf8").toString("base64url");
  return `${payload}.${signRef(ref)}`;
}

/** Validate a token; returns null on any tampering/malformed input (fail closed). */
export function parseVerifyToken(
  token: string | null | undefined,
): { docType: VerifyDocType; entityId: string } | null {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 2) return null;
  const [payload, tag] = parts;
  if (!payload || !tag) return null;

  let ref: string;
  try {
    ref = Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const expected = signRef(ref);
  if (
    expected.length !== tag.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(tag))
  ) {
    return null;
  }

  const [version, docType, ...rest] = ref.split(".");
  if (version !== TOKEN_VERSION) return null;
  const entityId = rest.join(".");
  if (!docType || !entityId) return null;
  if (!VERIFY_DOC_TYPES.includes(docType as VerifyDocType)) return null;

  return { docType: docType as VerifyDocType, entityId };
}

/**
 * Public origin of the portal's /verify route, e.g. https://portal.mts.la/verify.
 * Set PUBLIC_VERIFY_BASE_URL to the mts-portal-v3 public origin + "/verify".
 */
export function verifyBaseUrl(): string {
  return (
    process.env.PUBLIC_VERIFY_BASE_URL || "http://localhost:3000/verify"
  ).replace(/\/+$/, "");
}

export function buildVerifyUrl(
  docType: VerifyDocType,
  entityId: string,
): string {
  return `${verifyBaseUrl()}/${makeVerifyToken(docType, entityId)}`;
}

/** Attached to a document payload so the printed QR can render. */
export interface VerifyRef {
  token: string;
  url: string;
  code: string | null;
}

export function buildVerifyRef(
  docType: VerifyDocType,
  entityId: string,
  code?: string | null,
): VerifyRef {
  const token = makeVerifyToken(docType, entityId);
  return { token, url: `${verifyBaseUrl()}/${token}`, code: code ?? null };
}
