/**
 * Secret redaction for Workflow v2 (Phase 0 / Task 0.2).
 *
 * Every value written to `workflow_outbox.payload`, `workflow_events.metadata`
 * or an error log (`workflow_outbox.last_error`) passes through here first so a
 * provider token, HMAC, QR secret, OTP code or base64 signature/stamp image can
 * never be persisted or logged in the clear. Pure + dependency-free so it is
 * unit-testable without a DB.
 */

// Redact a key when its normalized form contains any of these substrings.
const SECRET_KEY_SUBSTRINGS = [
  "password",
  "passwd",
  "secret", // clientsecret, secretkey, ...
  "token", // accesstoken, refreshtoken, ...
  "authorization",
  "hmac",
  "otpcode",
  "codehash",
  "qrsecret",
  "apikey",
  "privatekey",
  "credential",
  "bearer",
];

// Redact a key when its normalized form EXACTLY matches one of these — used for
// image/asset fields where a substring rule would also nuke safe siblings such
// as `signatureHash` or `signerName`.
const SECRET_KEY_EXACT = new Set([
  "signature",
  "signatureimage",
  "stamp",
  "stampimage",
  "otp",
]);

const REDACTED = "[redacted]";
const MAX_DEPTH = 8;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSecretKey(key: string): boolean {
  const norm = normalizeKey(key);
  if (SECRET_KEY_EXACT.has(norm)) return true;
  return SECRET_KEY_SUBSTRINGS.some((needle) => norm.includes(needle));
}

const DATA_URL_RE = /^data:[^;,]*;base64,/i;
const JWT_RE = /^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/;
// A long unbroken run of base64/hex — signature images, blobs, raw payloads.
const LONG_BLOB_RE = /^[A-Za-z0-9+/=_-]{200,}$/;

function redactString(value: string): string {
  if (DATA_URL_RE.test(value)) return "[redacted:data-url]";
  if (JWT_RE.test(value)) return "[redacted:jwt]";
  if (LONG_BLOB_RE.test(value)) return "[redacted:blob]";
  return value;
}

/**
 * Deep-redact a JSON-serialisable value. Returns a new value of the same shape
 * with secret-keyed and secret-looking fields replaced by a marker; the input
 * is never mutated. Non-plain values (functions, symbols) are dropped to
 * `null` so the result stays JSON-safe.
 */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;

  if (typeof value === "string") return redactString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object") return null; // function / symbol

  if (depth >= MAX_DEPTH) return "[redacted:max-depth]";

  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    out[key] = isSecretKey(key) ? REDACTED : redactSecrets(child, depth + 1);
  }
  return out;
}

// Inline-secret scrubbers for free-text error strings.
const ERROR_SCRUBBERS: Array<[RegExp, string]> = [
  [/bearer\s+[A-Za-z0-9._-]+/gi, "bearer [redacted]"],
  [/data:[^;,\s]*;base64,[A-Za-z0-9+/=]+/gi, "[redacted:data-url]"],
  [/[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[redacted:jwt]"],
  // Long hex/base64 runs (HMAC digests, signature blobs).
  [/\b[A-Fa-f0-9]{40,}\b/g, "[redacted:hex]"],
  [/[A-Za-z0-9+/=_-]{200,}/g, "[redacted:blob]"],
];

/**
 * Scrub inline secrets from a free-text error message so a provider SDK error
 * that echoes a token/signature never reaches `last_error` or the log file.
 */
export function redactErrorMessage(message: unknown): string {
  const text =
    message instanceof Error
      ? message.message
      : typeof message === "string"
        ? message
        : String(message ?? "");
  return ERROR_SCRUBBERS.reduce(
    (acc, [re, replacement]) => acc.replace(re, replacement),
    text,
  );
}
