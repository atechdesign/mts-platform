// Shared registry + resolver for vehicle licence-plate countries.
//
// The country is captured on the company_vehicles record (VehicleFormModal),
// but plates are displayed across many surfaces (manifest details, e-permit,
// tax declaration, checkpoint) that pull the plate string from unrelated
// tables. `resolvePlateCountryCode` gives every surface one consistent way to
// decide which flag to show:
//   1. an explicit stored ISO2 code (authoritative),
//   2. a cross-company fleet lookup keyed by the plate string,
//   3. a Lao-script heuristic (Lao plates carry Lao letters → LA),
//   4. otherwise undefined (no flag).

export type PlateCountryCode = "LA" | "TH" | "VN" | "CN" | "KH" | "MM";

export interface PlateCountryDef {
  code: PlateCountryCode;
  laoName: string;
  enName: string;
}

/** Laos + Greater-Mekong-Subregion neighbours — realistic cross-border origins. */
export const PLATE_COUNTRIES: PlateCountryDef[] = [
  { code: "LA", laoName: "ລາວ", enName: "Laos" },
  { code: "TH", laoName: "ໄທ", enName: "Thailand" },
  { code: "VN", laoName: "ຫວຽດນາມ", enName: "Vietnam" },
  { code: "CN", laoName: "ຈີນ", enName: "China" },
  { code: "KH", laoName: "ກຳປູເຈຍ", enName: "Cambodia" },
  { code: "MM", laoName: "ມຽນມາ", enName: "Myanmar" },
];

export const DEFAULT_PLATE_COUNTRY: PlateCountryCode = "LA";

const BY_CODE = new Map<string, PlateCountryDef>(
  PLATE_COUNTRIES.map((c) => [c.code, c]),
);

export function getPlateCountry(
  code?: string | null,
): PlateCountryDef | undefined {
  if (!code) return undefined;
  return BY_CODE.get(String(code).trim().toUpperCase());
}

/** "ລາວ · Laos" style label for tooltips / dropdown options. */
export function plateCountryLabel(code?: string | null): string {
  const c = getPlateCountry(code);
  return c ? `${c.laoName} · ${c.enName}` : "";
}

/** Stable key for matching plate strings across data sources (NFKC, no spaces, upper). */
export function normalizePlateKey(plate?: string | null): string {
  return String(plate ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .toUpperCase();
}

/** Lao Unicode block U+0E80–U+0EFF — Lao licence plates carry Lao letters. */
const LAO_SCRIPT_RE = /[຀-໿]/;

export function looksLikeLaoPlate(plate?: string | null): boolean {
  return !!plate && LAO_SCRIPT_RE.test(plate);
}

/**
 * Resolve the ISO2 country code whose flag should sit next to a plate.
 * Priority: explicit stored code → fleet lookup → Lao-script heuristic → none.
 */
export function resolvePlateCountryCode(opts: {
  explicit?: string | null;
  plate?: string | null;
  lookup?: (plate: string) => string | null | undefined;
}): PlateCountryCode | undefined {
  const explicit = getPlateCountry(opts.explicit);
  if (explicit) return explicit.code;

  if (opts.lookup && opts.plate) {
    const found = getPlateCountry(opts.lookup(opts.plate));
    if (found) return found.code;
  }

  if (looksLikeLaoPlate(opts.plate)) return "LA";
  return undefined;
}
