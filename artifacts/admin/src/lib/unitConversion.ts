// Unit conversion — single source of truth for the calculator and any
// future module that needs to translate quantities between display
// units. Units are grouped into "families"; conversion only happens
// within a family. Cross-family conversion returns null on purpose so
// the UI can render each cross-family input as an independent field
// instead of pretending it has a defensible mass↔volume relationship.

export type UnitFamily = "mass" | "volume" | "count" | "unknown";

// Canonical factor table: how many of the canonical unit fit in one
// of the named unit. Mass canonical = gram; volume canonical = litre.
// Adding a new unit means: pick its family, write the factor relative
// to the family's canonical, done.
const MASS_TO_GRAM: Record<string, number> = {
  g: 1,
  gram: 1,
  kg: 1_000,
  t: 1_000_000, // metric ton
  ton: 1_000_000,
  // Troy ounce — operational rounded value matching TROY_OZ_TO_GRAM in
  // resourceFormula.ts. Using the LBMA-exact 31.1034768 made derived g
  // values render as 31.103477, which contradicts the in-app reference
  // text "1 oz = 31.1035 g" and the raw-ore divisor used elsewhere.
  oz: 31.1035,
  ounce: 31.1035,
  ct: 0.2, // carat
  carat: 0.2,
};

const VOLUME_TO_LITRE: Record<string, number> = {
  L: 1,
  l: 1,
  litre: 1,
  liter: 1,
  ml: 0.001,
  "m3": 1_000,
  "m³": 1_000,
  cubic_meter: 1_000,
};

const MASS_UNITS = new Set(Object.keys(MASS_TO_GRAM));
const VOLUME_UNITS = new Set(Object.keys(VOLUME_TO_LITRE));

export function getUnitFamily(unit: string | null | undefined): UnitFamily {
  if (!unit) return "unknown";
  if (MASS_UNITS.has(unit)) return "mass";
  if (VOLUME_UNITS.has(unit)) return "volume";
  // "unit" / "pcs" / "count" all map to count family — no conversion
  // possible but allowed as a valid family for grouping.
  if (unit === "unit" || unit === "pcs" || unit === "count") return "count";
  return "unknown";
}

// Convert a numeric value between two units in the same family.
// Returns null if the units are in different families (caller renders
// the field as independent), or if either unit is unknown.
export function convertUnit(
  value: number,
  fromUnit: string,
  toUnit: string,
): number | null {
  if (!Number.isFinite(value)) return null;
  if (fromUnit === toUnit) return value;
  const fromFamily = getUnitFamily(fromUnit);
  const toFamily = getUnitFamily(toUnit);
  if (fromFamily !== toFamily) return null;
  if (fromFamily === "mass") {
    const grams = value * (MASS_TO_GRAM[fromUnit] ?? 0);
    const target = MASS_TO_GRAM[toUnit];
    if (!target) return null;
    return grams / target;
  }
  if (fromFamily === "volume") {
    const litres = value * (VOLUME_TO_LITRE[fromUnit] ?? 0);
    const target = VOLUME_TO_LITRE[toUnit];
    if (!target) return null;
    return litres / target;
  }
  // count / unknown family: no inter-unit conversion defined.
  return null;
}

// Convenience — format the conversion factor between two same-family
// units as a display string ("1 oz = 31.1035 g"). Used by the UI to
// show users the factor that powered the auto-fill.
export function formatConversionFactor(
  fromUnit: string,
  toUnit: string,
): string | null {
  const factor = convertUnit(1, fromUnit, toUnit);
  if (factor === null) return null;
  return `1 ${fromUnit} = ${Number(factor.toFixed(6))} ${toUnit}`;
}
