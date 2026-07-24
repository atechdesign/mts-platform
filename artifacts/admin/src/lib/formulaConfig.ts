export interface MineralFormulaRuntimeConfig {
  royaltyRate?: number;
  additionalFeeRate?: number;
  moistureFactor?: number;
  unit?: string;
  officialPriceEnabled?: boolean;
  officialPrice?: number;
  officialPriceSource?: string;
  /** URL ແຫຼ່ງລາຄາ — used as the "ອ້າງອີງຕາມ" reference in royalty calculation letters. */
  priceSourceUrl?: string;
  /** Optional CSS selector. When set, the Capture & OCR flow at
   * /resource-calculation/create screenshots only that element instead
   * of the full page. Reduces OCR noise on pages with many numbers
   * (e.g. ".summary-price" on LME). */
  priceSelector?: string;
  /** Lower bound of the plausible market price for this mineral (in the
   * mineral's natural unit — USD/oz for precious metals, USD/ton for
   * others). Capture & OCR uses this to flag/grey-out candidates that
   * are obviously misreads (e.g. OCR returns 9325 for Gold spot when
   * the real value is ~4500). Leave empty to skip range checks. */
  priceMin?: number;
  /** Upper bound of the plausible market price — see [[priceMin]]. */
  priceMax?: number;
  /** "Anchor" price the admin picked from a previous OCR run via the
   * visual picker in /formula-management. Capture & OCR uses this to
   * disambiguate among in-range candidates — picks the one closest to
   * this value. Survives daily price drift because the closest match
   * usually still wins. Reset/repick by opening the picker dialog. */
  priceTargetValue?: number;
  ironSourceEnabled?: boolean;
  ironSourceA?: number;
  ironSourceB?: number;
  ironSourceC?: number;
  ironSource62C?: number;
  ironSource58?: number;
}

export type FormulaConfigPayload = Record<
  string,
  MineralFormulaRuntimeConfig | Record<string, unknown> | unknown
>;

export interface OfficialPriceConfig {
  price: number;
  source: string;
}

export interface IronSourceConfig {
  sourceA: number;
  sourceB: number;
  sourceC: number;
  source62C?: number;
  source58: number;
  source: string;
}

export const FORMULA_CONFIG_API = "/api/system-config/formula_config";

const DEFAULT_ADDITIONAL_FEE_RATE = 3;

const ADDITIONAL_FEE_RATE_DEFAULTS: Record<string, number> = {
  // Grade A
  gold: 1,
  rare_earth: 1,

  // Grade B
  potash: 1.5,
  lignite: 1.5,
  sub_bituminous: 1.5,
  bituminous: 1.5,
  anthracite: 1.5,
  peat: 1.5,

  // Grade C
  iron: 2,
  iron_ore: 2,
  copper: 2,
  refined_copper: 2,
  copper_ore: 2,
  silver: 2,
  platinum: 2,
  precious_metal_ores: 2,
  cement: 2,
  limestone: 2,
  chlorides: 2,
  magnesium_salt: 2,
  table_salt: 2,
  bromine_salt: 2,
  lead: 2,
  lead_unwrought: 2,
  tin: 2,
  tin_ore: 2,
};

export function getDefaultAdditionalFeeRate(mineralType: string): number {
  return (
    ADDITIONAL_FEE_RATE_DEFAULTS[mineralType] ??
    DEFAULT_ADDITIONAL_FEE_RATE
  );
}

export const OFFICIAL_PRICE_DEFAULTS: Record<string, OfficialPriceConfig> = {
  potash: {
    price: 299,
    source: "ສູດຄິດໄລ່ແຮ່ເກຶອ.xlsx",
  },
  bituminous: {
    price: 60,
    source: "ສັງລມວມສູດຄິດໄລ່ແຮ່ທາດປີ 2026.xlsx / ຖ່ານຫີນ",
  },
};

/** Expected market-price ranges per mineral, in the mineral's natural
 * unit (USD/oz for precious metals, USD/ton for others). Used by the
 * Capture & OCR flow on /resource-calculation/create to filter out
 * obvious OCR misreads from the candidate list. Admin overrides via
 * `priceMin` / `priceMax` in /formula-management take precedence; this
 * is just the safety net so the feature works for minerals that
 * haven't been configured yet. */
export const MINERAL_PRICE_RANGE_DEFAULTS: Record<
  string,
  { min: number; max: number }
> = {
  gold: { min: 1500, max: 6000 },
  silver: { min: 15, max: 100 },
  platinum: { min: 800, max: 2500 },
  iron: { min: 50, max: 300 },
  potash: { min: 200, max: 800 },
  copper: { min: 5000, max: 15000 },
  zinc: { min: 1500, max: 5000 },
  lead: { min: 1500, max: 4000 },
  tin: { min: 15000, max: 50000 },
  nickel: { min: 10000, max: 35000 },
  bituminous: { min: 30, max: 200 },
  coal: { min: 30, max: 200 },
};

export const OFFICIAL_IRON_SOURCE_DEFAULT: IronSourceConfig = {
  sourceA: 117.02,
  sourceB: 99.81,
  sourceC: 99.81,
  source62C: 107.91,
  source58: 93.35,
  source: "ສັງລມວມສູດຄິດໄລ່ແຮ່ທາດປີ 2026.xlsx / ແຮ່ເຫຼັກ",
};

const toFiniteNumber = (value: unknown): number | undefined => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function normalizeFormulaConfig(raw: unknown): FormulaConfigPayload {
  if (!isObject(raw)) return {};
  if ("error" in raw && Object.keys(raw).length === 1) return {};

  return Object.fromEntries(
    Object.entries(raw).filter(([key, value]) => {
      if (key.startsWith("__")) return true;
      return isObject(value);
    }),
  );
}

export async function fetchFormulaConfig(): Promise<FormulaConfigPayload> {
  try {
    const res = await fetch(FORMULA_CONFIG_API, { credentials: "include" });
    if (!res.ok) return {};
    return normalizeFormulaConfig(await res.json());
  } catch {
    return {};
  }
}

export function getDefaultRuntimeFormulaConfig(
  mineralType: string,
): MineralFormulaRuntimeConfig {
  const official = OFFICIAL_PRICE_DEFAULTS[mineralType];
  const additionalFeeRate = getDefaultAdditionalFeeRate(mineralType);
  if (mineralType === "iron") {
    return {
      additionalFeeRate,
      ironSourceEnabled: true,
      ironSourceA: OFFICIAL_IRON_SOURCE_DEFAULT.sourceA,
      ironSourceB: OFFICIAL_IRON_SOURCE_DEFAULT.sourceB,
      ironSourceC: OFFICIAL_IRON_SOURCE_DEFAULT.sourceC,
      ironSource62C: OFFICIAL_IRON_SOURCE_DEFAULT.source62C,
      ironSource58: OFFICIAL_IRON_SOURCE_DEFAULT.source58,
      officialPriceSource: OFFICIAL_IRON_SOURCE_DEFAULT.source,
    };
  }
  if (!official) return { additionalFeeRate };
  return {
    additionalFeeRate,
    officialPriceEnabled: true,
    officialPrice: official.price,
    officialPriceSource: official.source,
  };
}

export function getMineralRuntimeFormulaConfig(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): MineralFormulaRuntimeConfig {
  const raw = isObject(config?.[mineralType]) ? config[mineralType] : {};
  const merged = {
    ...getDefaultRuntimeFormulaConfig(mineralType),
    ...(raw as Record<string, unknown>),
  };

  return {
    royaltyRate: toFiniteNumber(merged.royaltyRate),
    additionalFeeRate:
      toFiniteNumber(merged.additionalFeeRate) ??
      getDefaultAdditionalFeeRate(mineralType),
    moistureFactor: toFiniteNumber(merged.moistureFactor),
    unit: typeof merged.unit === "string" ? merged.unit : undefined,
    officialPriceEnabled:
      typeof merged.officialPriceEnabled === "boolean"
        ? merged.officialPriceEnabled
        : undefined,
    officialPrice: toFiniteNumber(merged.officialPrice),
    officialPriceSource:
      typeof merged.officialPriceSource === "string"
        ? merged.officialPriceSource
        : undefined,
    priceSourceUrl:
      typeof merged.priceSourceUrl === "string"
        ? merged.priceSourceUrl
        : undefined,
    priceSelector:
      typeof merged.priceSelector === "string"
        ? merged.priceSelector
        : undefined,
    priceMin: toFiniteNumber(merged.priceMin),
    priceMax: toFiniteNumber(merged.priceMax),
    priceTargetValue: toFiniteNumber(merged.priceTargetValue),
    ironSourceEnabled:
      typeof merged.ironSourceEnabled === "boolean"
        ? merged.ironSourceEnabled
        : undefined,
    ironSourceA: toFiniteNumber(merged.ironSourceA),
    ironSourceB: toFiniteNumber(merged.ironSourceB),
    ironSourceC: toFiniteNumber(merged.ironSourceC),
    ironSource62C: toFiniteNumber(merged.ironSource62C),
    ironSource58: toFiniteNumber(merged.ironSource58),
  };
}

export function getEffectiveResourceRate(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
  fallbackRoyaltyRate: number,
): number {
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  const royaltyRate =
    runtime.royaltyRate != null
      ? Math.max(0, runtime.royaltyRate)
      : Math.max(0, fallbackRoyaltyRate);
  const additionalFeeRate =
    runtime.additionalFeeRate != null
      ? Math.max(0, runtime.additionalFeeRate)
      : getDefaultAdditionalFeeRate(mineralType);
  return Number((royaltyRate + additionalFeeRate).toFixed(4));
}

export function getOfficialPriceConfig(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): OfficialPriceConfig | null {
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  // Treat a set price as the strong signal of intent: if the admin
  // typed a number, they want it used. Only an *explicit* OFF toggle
  // suppresses the price — `undefined` (toggle never touched) is
  // treated as enabled. This avoids the common pitfall where admins
  // enter a price but forget to flip the toggle, then wonder why the
  // calc page still shows the live API rate.
  if (runtime.officialPriceEnabled === false) return null;
  if (runtime.officialPrice == null || runtime.officialPrice <= 0) return null;
  return {
    price: runtime.officialPrice,
    source: runtime.officialPriceSource || "Formula Management",
  };
}

/**
 * Get the price source URL configured per mineral. Used as the "ອ້າງອີງຕາມ"
 * reference in the royalty calculation letter AND as the "ດູລາຄາລ່າສຸດ"
 * link on /resource-calculation/create.
 *
 * Returns a fully-qualified absolute URL (auto-prepends `https://` when
 * the admin omitted the protocol — common when typing "www.lme.com" or
 * pasting a hostname) or `null` if the input is empty or unparseable.
 * Centralising the cleanup here means every consumer (letter print,
 * create page, etc.) gets the same safe behaviour without each one
 * re-implementing protocol guessing.
 */
export function getPriceSourceUrl(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): string | null {
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  const raw = runtime.priceSourceUrl?.trim();
  if (!raw) return null;

  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
    ? raw
    : `https://${raw}`;

  try {
    return new URL(withProtocol).toString();
  } catch {
    return null;
  }
}

/** Returns the configured CSS selector for the mineral's price element,
 * or null when none is set. Consumed by the Capture & OCR flow so it
 * can screenshot only the price node instead of the full page. */
export function getPriceSelector(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): string | null {
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  const raw = runtime.priceSelector?.trim();
  return raw || null;
}

/** Returns the expected market-price range for this mineral. Admin
 * overrides (priceMin/priceMax in /formula-management) win; falls back
 * to [[MINERAL_PRICE_RANGE_DEFAULTS]] for known minerals; returns null
 * when no range is known (caller should skip range filtering). The
 * Capture & OCR flow uses this to split candidates into in-range vs
 * out-of-range and pick a sane primary even when the upstream OCR
 * service guesses wrong. */
export function getPriceRange(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): { min: number; max: number } | null {
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  const fallback = MINERAL_PRICE_RANGE_DEFAULTS[mineralType];
  const min =
    runtime.priceMin != null && runtime.priceMin > 0
      ? runtime.priceMin
      : fallback?.min;
  const max =
    runtime.priceMax != null && runtime.priceMax > 0
      ? runtime.priceMax
      : fallback?.max;
  if (min == null || max == null || min >= max) return null;
  return { min, max };
}

/** Returns the admin's pinned "target" price for the mineral or null
 * when none is set. Capture & OCR uses this to break ties among
 * in-range candidates — picks the one closest to the target. */
export function getPriceTargetValue(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): number | null {
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  if (runtime.priceTargetValue == null || runtime.priceTargetValue <= 0) {
    return null;
  }
  return runtime.priceTargetValue;
}

export function getIronSourceConfig(
  config: FormulaConfigPayload | undefined,
  mineralType: string,
): IronSourceConfig | null {
  if (mineralType !== "iron") return null;
  const runtime = getMineralRuntimeFormulaConfig(config, mineralType);
  if (!runtime.ironSourceEnabled) return null;
  if (
    runtime.ironSourceA == null ||
    runtime.ironSourceB == null ||
    runtime.ironSourceC == null ||
    runtime.ironSource58 == null
  ) {
    return null;
  }
  return {
    sourceA: runtime.ironSourceA,
    sourceB: runtime.ironSourceB,
    sourceC: runtime.ironSourceC,
    source62C: runtime.ironSource62C,
    source58: runtime.ironSource58,
    source: runtime.officialPriceSource || OFFICIAL_IRON_SOURCE_DEFAULT.source,
  };
}
