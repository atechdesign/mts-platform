// Web port of mts-app-v3 components/checkpoint/parseManifestQrPayload.ts — kept
// byte-for-byte compatible so the /checkpoint-officer QR box accepts the exact
// same inputs the mobile scanner does: a raw QTM manifest id, a JSON QR payload,
// or a signed /verify/<token> URL.

export type ParsedManifestQrPayload =
  | { kind: "manifest_id"; manifestId: string; raw: string }
  | { kind: "verify_token"; token: string; raw: string }
  | { kind: "invalid"; raw: string };

function clean(value: unknown): string {
  return String(value ?? "").trim();
}

function parseJsonPayload(raw: string): ParsedManifestQrPayload | null {
  if (!raw.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const type = clean(parsed.type ?? parsed.kind).toLowerCase();
    const manifestId = clean(
      parsed.manifestId ?? parsed.manifest_id ?? parsed.id ?? parsed.code,
    );
    if (
      manifestId &&
      (type === "transport_manifest" || type === "manifest" || !type)
    ) {
      return { kind: "manifest_id", manifestId, raw };
    }
  } catch {
    return null;
  }
  return null;
}

function parseVerifyUrl(raw: string): ParsedManifestQrPayload | null {
  const text = clean(raw);
  if (!text) return null;
  try {
    const url = new URL(text);
    const parts = url.pathname.split("/").filter(Boolean);
    const verifyIndex = parts.findIndex((part) => part === "verify");
    const token = verifyIndex >= 0 ? clean(parts[verifyIndex + 1]) : "";
    if (token) return { kind: "verify_token", token, raw };
  } catch {
    const match = /\/verify\/([^/?#]+)/.exec(text);
    if (match?.[1]) return { kind: "verify_token", token: match[1], raw };
  }
  return null;
}

export function parseManifestQrPayload(
  value: unknown,
): ParsedManifestQrPayload {
  const raw = clean(value);
  if (!raw) return { kind: "invalid", raw };

  const jsonPayload = parseJsonPayload(raw);
  if (jsonPayload) return jsonPayload;

  const verifyUrl = parseVerifyUrl(raw);
  if (verifyUrl) return verifyUrl;

  return { kind: "manifest_id", manifestId: raw, raw };
}
