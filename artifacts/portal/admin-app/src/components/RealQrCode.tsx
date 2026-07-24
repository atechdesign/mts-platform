import { useMemo, type ReactElement } from "react";
import QRCode from "qrcode";

/**
 * Real, scannable QR code rendered as crisp SVG rects via the `qrcode` lib.
 *
 * Replaces the old hash-pattern placeholders that only *looked* like a QR but
 * decoded to nothing — this encodes the given `value` (a URL, verify link, or
 * JSON payload) into a genuine, phone-scannable code. Generation is synchronous
 * (QRCode.create) so it also survives html2canvas / PDF capture, and includes a
 * 2-module quiet zone so scanners lock on reliably.
 *
 * Kept in sync with mts-admin-v3/src/components/RealQrCode.tsx.
 */
export interface RealQrCodeProps {
  /** The string to encode (URL / verify link / JSON). */
  value: string;
  /** Rendered square size in px (default 160). */
  size?: number;
  /** Module (dark) colour. */
  fg?: string;
  /** Background (light) colour. */
  bg?: string;
  /** Error-correction level (default "M"). */
  ecc?: "L" | "M" | "Q" | "H";
  className?: string;
}

export function RealQrCode({
  value,
  size = 160,
  fg = "#1e1b4b",
  bg = "#ffffff",
  ecc = "M",
  className = "",
}: RealQrCodeProps) {
  const qr = useMemo(() => {
    const text = (value ?? "").trim() || " ";
    try {
      const q = QRCode.create(text, { errorCorrectionLevel: ecc });
      return { data: q.modules.data, count: q.modules.size };
    } catch {
      return null;
    }
  }, [value, ecc]);

  if (!qr) return null;

  const { data, count } = qr;
  const quiet = 2;
  const dim = count + quiet * 2;
  const cell = size / dim;
  const rects: ReactElement[] = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (data[r * count + c]) {
        rects.push(
          <rect
            key={`${r}-${c}`}
            x={(c + quiet) * cell}
            y={(r + quiet) * cell}
            width={cell}
            height={cell}
            fill={fg}
          />,
        );
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill={bg} />
      {rects}
    </svg>
  );
}

export default RealQrCode;
