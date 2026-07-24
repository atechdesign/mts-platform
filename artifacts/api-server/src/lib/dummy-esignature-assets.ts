export const DUMMY_ESIGNATURE_MARKER = "mts-dummy-esignature-v1";

type UserSeedLike = {
  id?: number | string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  category?: string | null;
  status?: string | null;
  approval_status?: string | null;
};

type DummySignatureInput = {
  id: number | string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
};

type DummyStampInput = {
  id: number | string;
  role?: string | null;
};

const ONE_PIXEL_SIGNATURE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

const DUMMY_APPROVER_ROLE_HINTS = [
  "admin",
  "director",
  "minister",
  "officer",
  "head",
  "approver",
  "technical_analyst",
  "tax",
  "asset",
  "customs",
  "geology",
];

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function dataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function asciiLabel(input: DummySignatureInput): string {
  const fromEmail = text(input.email).split("@")[0].replace(/[._-]+/g, " ");
  const fromName = text(input.name).replace(/[^\w ]+/g, " ").trim();
  const fallback = text(input.role) || `approver ${input.id}`;
  const raw = fromName || fromEmail || fallback;
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1, 12))
    .join(" ");
}

export function buildDummySignatureDataUrl(input: DummySignatureInput): string {
  const seed = hashSeed(`${input.id}:${input.email || ""}:${input.role || ""}`);
  const y1 = 58 + (seed % 13);
  const y2 = 45 + (seed % 9);
  const y3 = 73 + (seed % 11);
  const label = escapeXml(asciiLabel(input));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="180" viewBox="0 0 520 180">
<metadata>${DUMMY_ESIGNATURE_MARKER}</metadata>
<rect width="520" height="180" fill="none"/>
<path d="M28 ${y1} C76 ${y2}, 96 ${y3}, 132 ${y1} S198 ${y2}, 236 ${y1} C282 ${y3}, 305 ${y2}, 346 ${y1} S432 ${y2}, 492 ${y1}" fill="none" stroke="#143b8f" stroke-width="8" stroke-linecap="round"/>
<path d="M58 112 C108 96, 136 128, 182 109 C226 90, 248 124, 292 106 C336 88, 364 122, 458 101" fill="none" stroke="#0f766e" stroke-width="4" stroke-linecap="round" opacity="0.82"/>
<text x="260" y="158" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#1e3a8a">${label}</text>
</svg>`;
  return dataUrl(svg);
}

export function buildDummyStampDataUrl(input: DummyStampInput): string {
  const role = escapeXml((text(input.role) || "MTS APPROVER").toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
<metadata>${DUMMY_ESIGNATURE_MARKER}</metadata>
<rect width="360" height="360" fill="none"/>
<circle cx="180" cy="180" r="146" fill="none" stroke="#e75480" stroke-width="11" opacity="0.82"/>
<circle cx="180" cy="180" r="119" fill="none" stroke="#e75480" stroke-width="5" opacity="0.72"/>
<circle cx="180" cy="180" r="68" fill="#ffe4ef" stroke="#e75480" stroke-width="5" opacity="0.62"/>
<path d="M180 99 L207 191 L180 174 L153 191 Z" fill="none" stroke="#e75480" stroke-width="7" stroke-linejoin="round" opacity="0.82"/>
<path d="M118 226 C144 206, 161 207, 180 226 C199 207, 216 206, 242 226" fill="none" stroke="#e75480" stroke-width="7" stroke-linecap="round" opacity="0.72"/>
<text x="180" y="76" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#e75480">MTS DUMMY SEAL</text>
<text x="180" y="294" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#e75480">${role}</text>
<text x="64" y="190" text-anchor="middle" font-family="Arial, sans-serif" font-size="38" font-weight="700" fill="#e75480">*</text>
<text x="296" y="190" text-anchor="middle" font-family="Arial, sans-serif" font-size="38" font-weight="700" fill="#e75480">*</text>
</svg>`;
  return dataUrl(svg);
}

export function isMissingOrPlaceholderSignature(value: unknown): boolean {
  const v = text(value);
  if (!v) return true;
  if (v.includes(DUMMY_ESIGNATURE_MARKER)) return true;
  if (decodedSvgIncludesMarker(v)) return true;
  if (v === ONE_PIXEL_SIGNATURE) return true;
  return v.startsWith("data:image/") && v.length < 200;
}

export function isMissingOrPlaceholderStamp(value: unknown): boolean {
  const v = text(value);
  if (!v) return true;
  return v.includes(DUMMY_ESIGNATURE_MARKER) || decodedSvgIncludesMarker(v);
}

function decodedSvgIncludesMarker(value: string): boolean {
  const prefix = "data:image/svg+xml;base64,";
  if (!value.startsWith(prefix)) return false;
  try {
    const decoded = Buffer.from(value.slice(prefix.length), "base64").toString(
      "utf8",
    );
    return decoded.includes(DUMMY_ESIGNATURE_MARKER);
  } catch {
    return false;
  }
}

export function shouldSeedDummyESignatureForUser(user: UserSeedLike): boolean {
  const status = text(user.status).toLowerCase() || "active";
  const approval = text(user.approval_status).toLowerCase() || "approved";
  if (status !== "active" || approval !== "approved") return false;

  const role = text(user.role).toLowerCase();
  const category = text(user.category).toLowerCase();
  const governmentLike =
    category === "government" ||
    category === "admin" ||
    role === "super_admin" ||
    role === "admin";
  if (!governmentLike) return false;
  return DUMMY_APPROVER_ROLE_HINTS.some((hint) => role.includes(hint));
}

export function normalizeOtpContactPatch(user: UserSeedLike): {
  email?: string;
  phone?: string;
} {
  const id = Number(user.id);
  const safeId = Number.isFinite(id) && id > 0 ? Math.trunc(id) : 0;
  const patch: { email?: string; phone?: string } = {};
  if (!text(user.email)) {
    patch.email = `dummy-approver-${safeId || "unknown"}@mts.local`;
  }
  if (!text(user.phone)) {
    patch.phone = `0205551${String(safeId).padStart(4, "0").slice(-4)}`;
  }
  return patch;
}
