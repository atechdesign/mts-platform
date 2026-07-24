import type { ReactNode } from "react";
import {
  getPlateCountry,
  plateCountryLabel,
  resolvePlateCountryCode,
  type PlateCountryCode,
} from "@admin/lib/plateCountries";
import { usePlateCountryLookup } from "@admin/hooks/usePlateCountryLookup";

// Inline SVG flags (not emoji / not flagcdn) so they render identically on
// Windows and offline behind the government firewall. viewBox is 30×20 (3:2).

function star(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  rotationDeg = -90,
  spikes = 5,
): string {
  const pts: string[] = [];
  const step = Math.PI / spikes;
  let a = (rotationDeg * Math.PI) / 180;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
    a += step;
  }
  return pts.join(" ");
}

const VN_STAR = star(15, 10, 5.2, 2.05);
const CN_BIG = star(6, 5.2, 3.1, 1.25);
const CN_SMALL = [
  star(11.5, 2.0, 1.0, 0.4, -60),
  star(13.6, 4.1, 1.0, 0.4, -40),
  star(13.6, 6.9, 1.0, 0.4, -20),
  star(11.5, 9.0, 1.0, 0.4, 0),
];
const MM_STAR = star(15, 10.6, 5.6, 2.2);

const FLAGS: Record<PlateCountryCode, ReactNode> = {
  LA: (
    <>
      <rect width="30" height="20" fill="#ce1126" />
      <rect y="5" width="30" height="10" fill="#002868" />
      <circle cx="15" cy="10" r="4" fill="#ffffff" />
    </>
  ),
  TH: (
    <>
      <rect width="30" height="20" fill="#a51931" />
      <rect y="3.33" width="30" height="13.34" fill="#f4f5f8" />
      <rect y="6.67" width="30" height="6.66" fill="#2d2a4a" />
    </>
  ),
  VN: (
    <>
      <rect width="30" height="20" fill="#da251d" />
      <polygon points={VN_STAR} fill="#ffff00" />
    </>
  ),
  CN: (
    <>
      <rect width="30" height="20" fill="#de2910" />
      <polygon points={CN_BIG} fill="#ffde00" />
      {CN_SMALL.map((p, i) => (
        <polygon key={i} points={p} fill="#ffde00" />
      ))}
    </>
  ),
  KH: (
    <>
      <rect width="30" height="20" fill="#032ea1" />
      <rect y="5" width="30" height="10" fill="#e00025" />
      <g fill="#ffffff">
        <rect x="9.5" y="12.3" width="11" height="1.2" />
        <rect x="14.25" y="6.6" width="1.5" height="5.7" />
        <rect x="10.7" y="9.1" width="1.4" height="3.2" />
        <rect x="17.9" y="9.1" width="1.4" height="3.2" />
        <polygon points="13.7,6.6 16.3,6.6 15,4.4" />
        <polygon points="10.35,9.1 12.45,9.1 11.4,7.4" />
        <polygon points="17.55,9.1 19.65,9.1 18.6,7.4" />
      </g>
    </>
  ),
  MM: (
    <>
      <rect width="30" height="20" fill="#fecb00" />
      <rect y="6.67" width="30" height="13.33" fill="#34b233" />
      <rect y="13.33" width="30" height="6.67" fill="#ea2839" />
      <polygon points={MM_STAR} fill="#ffffff" />
    </>
  ),
};

export interface PlateCountryFlagProps {
  /** Explicit stored ISO2 code (authoritative when present). */
  code?: string | null;
  /** Plate string — used for the Lao-script heuristic fallback. */
  plate?: string | null;
  /** Rendered height in px (width = 1.5×). */
  size?: number;
  className?: string;
  showTooltip?: boolean;
}

/**
 * Renders the flag for a plate's country, or nothing when it can't be resolved.
 * Resolution: explicit `code` → Lao-script heuristic on `plate`.
 */
export function PlateCountryFlag({
  code,
  plate,
  size = 14,
  className = "",
  showTooltip = true,
}: PlateCountryFlagProps) {
  const resolved = resolvePlateCountryCode({ explicit: code, plate });
  const country = getPlateCountry(resolved);
  if (!country) return null;
  const label = plateCountryLabel(country.code);
  return (
    <span
      role="img"
      aria-label={label}
      title={showTooltip ? label : undefined}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[2px] align-middle ring-1 ring-black/10 dark:ring-white/20 ${className}`}
      style={{ width: size * 1.5, height: size, lineHeight: 0 }}
    >
      <svg
        viewBox="0 0 30 20"
        width={size * 1.5}
        height={size}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {FLAGS[country.code]}
      </svg>
    </span>
  );
}

/**
 * Same as PlateCountryFlag but also consults the cross-company fleet so a plate
 * explicitly tagged (e.g. Thai) shows its flag on manifests / permits /
 * checkpoints even though those records don't carry a country field.
 */
export function FleetPlateFlag({ code, plate, ...rest }: PlateCountryFlagProps) {
  const lookup = usePlateCountryLookup();
  const resolved = resolvePlateCountryCode({ explicit: code, plate, lookup });
  return <PlateCountryFlag code={resolved} {...rest} />;
}
