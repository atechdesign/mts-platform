import { useEffect, useMemo, useState } from "react";
import { NumberInput } from "@/components/NumberInput";
import {
  convertUnit,
  formatConversionFactor,
  getUnitFamily,
} from "@/lib/unitConversion";

// Renders one NumberInput per allowed unit. Inputs in the same family
// as baseUnit stay linked (typing in any one re-derives the others).
// Inputs in a different family render as independent fields that don't
// participate in the conversion — useful when the master-data admin
// has allowed e.g. both kg (mass) and L (volume) for the same mineral.

export type UnitInputClusterProps = {
  /** Canonical value, in baseUnit, as a raw numeric string ("16.08"). */
  baseValue: string;
  /** Unit that baseValue is denominated in. */
  baseUnit: string;
  /** Every unit the operator may type into. baseUnit must appear in this list. */
  allowedUnits: string[];
  /** Fires with the new baseValue (in baseUnit) when any field changes. */
  onChange: (nextBaseValue: string) => void;
  /** Optional: independent (cross-family) field values, keyed by unit. */
  extraValues?: Record<string, string>;
  /** Fires when a cross-family field changes. */
  onExtraChange?: (unit: string, value: string) => void;
  /** Test id prefix — each input gets `${testIdPrefix}-${unit}`. */
  testIdPrefix?: string;
};

export function UnitInputCluster({
  baseValue,
  baseUnit,
  allowedUnits,
  onChange,
  extraValues,
  onExtraChange,
  testIdPrefix = "unit-input",
}: UnitInputClusterProps) {
  // Dedupe + ensure baseUnit is first.
  // Exception: for the gold mass pair (g/gram + oz), render gram on the
  // left because operators write LBMA assay sheets g-first even though
  // oz is the pricing base.
  const units = useMemo(() => {
    const set = new Set<string>([baseUnit, ...allowedUnits]);
    const arr = Array.from(set);
    const hasGram = arr.includes("g") || arr.includes("gram");
    const hasOz = arr.includes("oz");
    if (hasGram && hasOz) {
      return arr.sort((a, b) => {
        const aIsG = a === "g" || a === "gram";
        const bIsG = b === "g" || b === "gram";
        if (aIsG && !bIsG) return -1;
        if (!aIsG && bIsG) return 1;
        return 0;
      });
    }
    return arr;
  }, [allowedUnits, baseUnit]);

  const baseNum = parseFloat(baseValue);
  const baseFamily = getUnitFamily(baseUnit);

  // While the user is actively typing in a non-base unit, mirror their
  // raw string here. Without this, every keystroke round-trips through
  // baseUnit and the derived value overwrites what was typed — trailing
  // dots get stripped ("1." → "1") and rounding drift surfaces ("10" g
  // → 10/31.1035 oz → 9.999988 g).
  const [editingUnit, setEditingUnit] = useState<string | null>(null);
  const [editingRaw, setEditingRaw] = useState<string>("");

  // Helper — given a unit, compute the display value:
  //   currently editing → user's raw typed string
  //   same family       → derive from baseValue via convertUnit
  //   different family  → look up in extraValues
  //
  // Display precision is capped at 6 decimals for every unit (including
  // the base) — this matches the NumberInput's decimalPlaces, so the
  // input never rejects keystrokes on a value it just rendered. The
  // base is stored at 10-decimal precision (see handleChange) which
  // keeps round-trip drift (g→oz→g) below 1e-6, so the rounded display
  // shows the user's clean input ("20") instead of "20.000002".
  const formatForDisplay = (n: number): string => {
    if (!Number.isFinite(n)) return "";
    return Number(n.toFixed(6)).toString();
  };
  const valueFor = (unit: string): string => {
    if (editingUnit === unit) return editingRaw;
    if (unit === baseUnit) {
      if (!Number.isFinite(baseNum) || baseValue === "") return baseValue;
      return formatForDisplay(baseNum);
    }
    const family = getUnitFamily(unit);
    if (family === baseFamily) {
      if (!Number.isFinite(baseNum) || baseValue === "") return "";
      const converted = convertUnit(baseNum, baseUnit, unit);
      if (converted === null) return "";
      return formatForDisplay(converted);
    }
    return extraValues?.[unit] ?? "";
  };

  const handleChange = (unit: string, raw: string) => {
    setEditingUnit(unit);
    setEditingRaw(raw);

    if (unit === baseUnit) {
      onChange(raw);
      return;
    }
    const family = getUnitFamily(unit);
    if (family === baseFamily) {
      // Same-family edit: convert back to baseUnit and propagate.
      if (raw === "") {
        onChange("");
        return;
      }
      const parsed = parseFloat(raw);
      if (!Number.isFinite(parsed)) return;
      const inBase = convertUnit(parsed, unit, baseUnit);
      if (inBase === null) return;
      // Store at 10-decimal precision so the round-trip back to this
      // unit drifts below the 6-decimal display floor — without this,
      // typing "20" in g and tabbing away would display "20.000002"
      // because the stored 6-decimal oz value re-converts with drift.
      onChange(Number(inBase.toFixed(10)).toString());
      return;
    }
    // Cross-family: store independently via the extras callback.
    onExtraChange?.(unit, raw);
  };

  const handleBlur = (unit: string) => {
    setEditingUnit((cur) => (cur === unit ? null : cur));
    setEditingRaw("");
  };

  // If the unit the user was editing is no longer rendered (mineral
  // type changed, allowedUnits shrunk via master-data override, etc.),
  // drop the stale editing state so it doesn't shadow a real value.
  useEffect(() => {
    if (editingUnit && !units.includes(editingUnit)) {
      setEditingUnit(null);
      setEditingRaw("");
    }
  }, [units, editingUnit]);

  const linkedUnits = units.filter(
    (u) => getUnitFamily(u) === baseFamily && getUnitFamily(u) !== "unknown",
  );
  const helperText = useMemo(() => {
    if (linkedUnits.length < 2) return null;
    // Express factors with the base unit on the left (e.g. "1 oz =
    // 31.1035 g") since baseUnit is the canonical reference — reading
    // "1 base = X other" mirrors how the helper's trailing clause
    // labels base as the source of truth.
    const factors: string[] = [];
    for (const u of linkedUnits) {
      if (u === baseUnit) continue;
      const f = formatConversionFactor(baseUnit, u);
      if (f) factors.push(f);
    }
    if (factors.length === 0) return null;
    return `${factors.join(" · ")} · ການຄຳນວນໃຊ້ຄ່າ ${baseUnit} ເປັນຫຼັກ`;
  }, [linkedUnits, baseUnit]);

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`grid gap-2 ${
          units.length === 1
            ? "grid-cols-1"
            : units.length === 2
              ? "grid-cols-2"
              : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        {units.map((unit) => {
          const isBase = unit === baseUnit;
          const family = getUnitFamily(unit);
          const isLinked = family === baseFamily;
          const isCrossFamily = !isLinked;
          return (
            <div key={unit} className="relative">
              <NumberInput
                value={valueFor(unit)}
                onChange={(raw) => handleChange(unit, raw)}
                onBlur={() => handleBlur(unit)}
                allowDecimals
                decimalPlaces={6}
                placeholder="0.00"
                className={`w-full h-10 pl-3 pr-10 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  isBase
                    ? "border-[#4f46e5] bg-[#f8f9ff] dark:bg-[#1a1d3e] text-[#4f46e5] dark:text-[#a5b4fc] font-semibold focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                    : isCrossFamily
                      ? "border-[#fcd34d] bg-[#fffbeb] dark:bg-[#1f1a0e] text-[#92400e] focus:ring-[#f59e0b]/20 focus:border-[#f59e0b]"
                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#202020] dark:text-[#e2e8f0] focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                }`}
                data-testid={`${testIdPrefix}-${unit}`}
                title={
                  isCrossFamily
                    ? `ຫົວໜ່ວຍຄົນລະຄອບຄົວ (${family}) — ບໍ່ກ່ຽວຂ້ອງກັບ ${baseUnit}`
                    : undefined
                }
              />
              <span
                className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium pointer-events-none ${
                  isBase
                    ? "text-[#4f46e5]"
                    : isCrossFamily
                      ? "text-[#92400e]"
                      : "text-[#94a3b8]"
                }`}
              >
                {unit}
              </span>
            </div>
          );
        })}
      </div>
      {helperText && (
        <p className="text-[10px] text-[#94a3b8]">{helperText}</p>
      )}
    </div>
  );
}
