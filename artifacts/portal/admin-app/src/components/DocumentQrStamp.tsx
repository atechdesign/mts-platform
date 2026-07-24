import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { useDynamicLogo } from "@admin/lib/useDynamicLogo";

/**
 * Small QR stamp printed in the bottom-right of every official document, with
 * the MTS logo (the SAME dynamic logo shown in the sidebar — custom or default)
 * in the centre so a citizen recognises it as a genuine MTS code at a glance.
 * Still phone-scannable: error-correction level H (~30% recovery) tolerates the
 * centre mark (kept to ~27% with a white clear-zone). Falls back to an "MTS"
 * wordmark until the logo image has decoded (or if it fails to load).
 *
 * Generation is SYNCHRONOUS (QRCode.create → manual canvas → PNG data URL) so
 * the PDF/print export — which captures the DOM only ~2 animation frames after
 * mounting the document — always gets a complete QR. The logo image is loaded
 * once and cached at module level; once decoded, drawImage stays synchronous.
 * PNG (not inline <svg>) is required so html2canvas renders it.
 */
export interface DocumentQrStampProps {
  /** Full URL to encode (the document's `verify.<type>.url`). */
  url: string;
  /** Human-readable document number shown under the QR. */
  code?: string | null;
  /** QR module size in px (default 88 — scannable at typical print scale). */
  size?: number;
  /** `corner` pins it bottom-right; `inline` renders as a normal block. */
  variant?: "corner" | "inline";
  /** Caption above the QR. Defaults to a Lao "scan to verify" hint. */
  label?: string;
  /**
   * Date the QR / document was created — shown small under the code. Accepts a
   * Date, an ISO/epoch value, or day-first "DD/MM/YYYY" text. Defaults to the
   * render date (i.e. when this copy was generated) when omitted.
   */
  createdAt?: string | number | Date;
  className?: string;
}

const BRAND = "#4338ca"; // MTS indigo

/** Format a date as day-first DD/MM/YYYY (Lao convention); fall back to today. */
function formatQrDate(input?: string | number | Date): string {
  let d: Date;
  if (input == null || input === "") {
    d = new Date();
  } else if (input instanceof Date) {
    d = input;
  } else if (
    typeof input === "string" &&
    /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(input.trim())
  ) {
    // Already day-first text (concession/permit dates) — parse explicitly so
    // new Date() doesn't misread DD/MM as MM/DD.
    const [dd, mm, yyyy] = input.trim().split("/").map(Number);
    d = new Date(yyyy, mm - 1, dd);
  } else {
    d = new Date(input);
  }
  if (Number.isNaN(d.getTime())) d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

// ── Logo cache: load each logo URL once (the dynamic logo is a large data URL)
// and reuse the decoded image across every stamp on the page. ──────────────────
type LogoEntry = {
  img: HTMLImageElement | null;
  ready: boolean;
  waiters: Set<() => void>;
};
const logoCache = new Map<string, LogoEntry>();
function getLogo(url: string): LogoEntry {
  const existing = logoCache.get(url);
  if (existing) return existing;
  const entry: LogoEntry = { img: null, ready: false, waiters: new Set() };
  logoCache.set(url, entry);
  const settle = (img: HTMLImageElement | null) => {
    entry.img = img;
    entry.ready = true;
    entry.waiters.forEach((f) => f());
    entry.waiters.clear();
  };
  if (typeof window !== "undefined" && url) {
    const img = new Image();
    img.onload = () => settle(img);
    img.onerror = () => settle(null); // fall back to the "MTS" wordmark
    img.src = url;
  } else {
    settle(null);
  }
  return entry;
}

function roundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: number,
  radius: number,
) {
  ctx.fillStyle = "#ffffff";
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, side, side, radius);
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.round(side * 0.05));
    ctx.strokeStyle = BRAND;
    ctx.beginPath();
    ctx.roundRect(x, y, side, side, radius);
    ctx.stroke();
  } else {
    ctx.fillRect(x, y, side, side);
  }
}

/** Encode `text` to a PNG data URL synchronously, with the MTS logo centred. */
function qrPngDataUrl(
  text: string,
  displaySize: number,
  logo: HTMLImageElement | null,
): string {
  const qr = QRCode.create(text, { errorCorrectionLevel: "H" });
  const count = qr.modules.size;
  const data = qr.modules.data;
  const quiet = 2;
  const dim = count + quiet * 2;
  const scale = Math.max(2, Math.ceil((displaySize * 3) / dim));
  const px = dim * scale;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = "#000000";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (data[r * count + c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }

  // Centre mark on a white clear-zone (level H tolerates the occlusion).
  const box = Math.round(px * 0.27);
  const bx = Math.round((px - box) / 2);
  roundedBox(ctx, bx, bx, box, Math.round(box * 0.22));

  if (logo && logo.width > 0 && logo.height > 0) {
    const inner = box - Math.round(box * 0.2);
    const ar = logo.width / logo.height;
    const lw = ar >= 1 ? inner : inner * ar;
    const lh = ar >= 1 ? inner / ar : inner;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      logo,
      Math.round((px - lw) / 2),
      Math.round((px - lh) / 2),
      lw,
      lh,
    );
  } else {
    // Fallback wordmark while the logo decodes / if it fails to load.
    ctx.fillStyle = BRAND;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let fs = box * 0.5;
    const fontOf = (s: number) =>
      `800 ${s}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.font = fontOf(fs);
    const w = ctx.measureText("MTS").width;
    if (w > 0) fs = Math.min(fs, (box * 0.74 * fs) / w);
    ctx.font = fontOf(Math.round(fs));
    ctx.fillText("MTS", px / 2, px / 2 + fs * 0.04);
  }

  return canvas.toDataURL("image/png");
}

export function DocumentQrStamp({
  url,
  code,
  size = 88,
  variant = "corner",
  label = "ສະແກນເພື່ອກວດສອບ",
  createdAt,
  className = "",
}: DocumentQrStampProps) {
  const createdLabel = formatQrDate(createdAt);
  const logoUrl = useDynamicLogo();
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const entry = getLogo(logoUrl);
    const apply = () => {
      if (!cancelled) setLogoImg(entry.img);
    };
    if (entry.ready) apply();
    else entry.waiters.add(apply);
    return () => {
      cancelled = true;
      logoCache.get(logoUrl)?.waiters.delete(apply);
    };
  }, [logoUrl]);

  const dataUrl = useMemo(() => {
    if (!url) return "";
    try {
      return qrPngDataUrl(url, size, logoImg);
    } catch {
      return "";
    }
  }, [url, size, logoImg]);

  if (!url || !dataUrl) return null;

  const positionStyle =
    variant === "corner"
      ? ({ position: "absolute", right: 16, bottom: 16 } as const)
      : ({ display: "inline-flex" } as const);

  return (
    <div
      data-qr-stamp
      className={className}
      style={{
        ...positionStyle,
        flexDirection: "column",
        alignItems: "center",
        gap: 2,
        padding: 6,
        background: "#ffffff",
        color: "#000000",
        colorScheme: "light",
        border: "1px solid #e2e8f0",
        borderRadius: 6,
        pointerEvents: "none",
        zIndex: 5,
      }}
    >
      {label ? (
        <span
          style={{
            fontSize: 7,
            lineHeight: 1.1,
            letterSpacing: 0.2,
            color: "#475569",
            maxWidth: size + 8,
            textAlign: "center",
          }}
        >
          {label}
        </span>
      ) : null}
      <img
        src={dataUrl}
        alt={`QR ${code ?? url}`}
        width={size}
        height={size}
        style={{ width: size, height: size, display: "block" }}
      />
      {code ? (
        <span
          style={{
            fontSize: 8,
            lineHeight: 1.15,
            fontFamily:
              "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            color: "#0f172a",
            maxWidth: size + 12,
            textAlign: "center",
            wordBreak: "break-all",
          }}
        >
          {code}
        </span>
      ) : null}
      <span
        style={{
          fontSize: 7,
          lineHeight: 1.1,
          letterSpacing: 0.2,
          color: "#94a3b8",
          maxWidth: size + 12,
          textAlign: "center",
        }}
      >
        ສ້າງ QR: {createdLabel}
      </span>
    </div>
  );
}

export default DocumentQrStamp;
