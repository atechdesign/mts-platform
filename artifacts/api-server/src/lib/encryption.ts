/**
 * encryption — symmetric AES-256-GCM for at-rest secrets we must later
 * decrypt server-side (e.g. Quick-Login auto-login passwords).
 *
 * Format on disk: "<iv-hex>:<tag-hex>:<ciphertext-hex>"
 *   • iv:  12 bytes (96-bit), unique per encryption call
 *   • tag: 16 bytes auth tag from GCM
 *   • ciphertext: variable length
 *
 * Key: read from env QUICK_LOGIN_ENC_KEY — must be 32 raw bytes (64 hex chars).
 * Generate one with:  openssl rand -hex 32
 *
 * Loud failure if the key is missing/malformed — refuse to silently encrypt
 * with a weak fallback. Callers should let the error propagate to the route
 * handler so the admin sees "encryption misconfigured" instead of a 500.
 */
import crypto from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;

let cachedKey: Buffer | null = null;

function getKey(): Buffer {
  if (cachedKey) return cachedKey;
  const hex = process.env.QUICK_LOGIN_ENC_KEY;
  if (!hex) {
    throw new Error(
      "QUICK_LOGIN_ENC_KEY is not set — generate one with `openssl rand -hex 32` and add to .env",
    );
  }
  const key = Buffer.from(hex.trim(), "hex");
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `QUICK_LOGIN_ENC_KEY must be ${KEY_BYTES} bytes (${KEY_BYTES * 2} hex chars), got ${key.length} bytes`,
    );
  }
  cachedKey = key;
  return key;
}

export function encryptSecret(plain: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${ciphertext.toString("hex")}`;
}

export function decryptSecret(blob: string): string {
  const key = getKey();
  const parts = blob.split(":");
  if (parts.length !== 3) {
    throw new Error("decryptSecret: malformed blob (expected iv:tag:ciphertext)");
  }
  const [ivHex, tagHex, ctHex] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const ct = Buffer.from(ctHex, "hex");
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
  return plain.toString("utf8");
}
