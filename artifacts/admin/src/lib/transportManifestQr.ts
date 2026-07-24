import QRCode from "qrcode";

export type ManifestQrVerifyRef = {
  token?: string | null;
  url?: string | null;
  code?: string | null;
};

export type ManifestQrSource = {
  id: string;
  verify?: {
    manifest?: ManifestQrVerifyRef | null;
  } | null;
  declaredWeight?: number | string | null;
  actualWeight?: number | string | null;
  ePermitRef?: string | null;
  checkpointId?: string | null;
  createdAt?: string | null;
};

function trimOrNull(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text || null;
}

export function buildManifestQrValue(manifest: ManifestQrSource): string {
  const signedUrl = trimOrNull(manifest.verify?.manifest?.url);
  if (signedUrl) return signedUrl;

  return JSON.stringify({
    type: "transport_manifest",
    manifestId: manifest.id,
    declaredWeight: manifest.declaredWeight ?? null,
    actualWeight: manifest.actualWeight ?? null,
    ePermitRef: manifest.ePermitRef ?? null,
    checkpointId: manifest.checkpointId ?? null,
    createdAt: manifest.createdAt ?? null,
  });
}

export function escapeManifestQrHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderQrSvgMarkup(
  value: string,
  size = 120,
  fg = "#1e1b4b",
  bg = "#ffffff",
): string {
  const text = String(value ?? "").trim() || " ";
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const data = qr.modules.data;
  const quiet = 2;
  const dim = count + quiet * 2;
  const cell = size / dim;
  const rects: string[] = [];

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!data[r * count + c]) continue;
      rects.push(
        `<rect x="${(c + quiet) * cell}" y="${(r + quiet) * cell}" width="${cell}" height="${cell}" fill="${escapeManifestQrHtml(fg)}"/>`,
      );
    }
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="${escapeManifestQrHtml(bg)}"/>${rects.join("")}</svg>`;
}
