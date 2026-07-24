/**
 * Pre-canned URL + CSS-selector combos for the Capture & OCR feature.
 *
 * IMPORTANT: the upstream OCR service at OCR_API_BASE supports exact
 * class selectors (`.foo`) but NOT attribute selectors
 * (`[class*="foo"]`) — we probed it returning 0 candidates for the
 * attribute form. Since hashed class names like
 * `TickerOverlay_pricePill__2zn5G` change on every kitco deploy, we
 * use EMPTY selectors for kitco presets and rely on the client-side
 * range filter + pinned target value (see formulaConfig.priceMin /
 * priceMax / priceTargetValue) to pick the right candidate out of
 * the full-page OCR result. That combination is more robust than any
 * brittle selector.
 */

export interface PricePreset {
  id: string;
  label: { lo: string; en: string };
  url: string;
  /** Optional. Empty selector = capture full page. */
  selector?: string;
  /** Suggests which mineral types this preset is meant for. UI uses this
   * to highlight matching presets when admin is editing a specific
   * mineral, but the user can still pick any preset for any mineral. */
  mineralHints?: string[];
}

export const CUSTOM_PRESET_ID = "__custom__";

export const PRICE_PRESETS: PricePreset[] = [
  {
    id: "kitco_gold",
    label: { lo: "Kitco — Gold (ໜ້າຫຼັກ)", en: "Kitco — Gold (homepage)" },
    url: "https://www.kitco.com",
    selector: "",
    mineralHints: ["gold"],
  },
  {
    id: "kitco_silver",
    label: { lo: "Kitco — Silver", en: "Kitco — Silver" },
    url: "https://www.kitco.com/silver",
    selector: "",
    mineralHints: ["silver"],
  },
  {
    id: "kitco_platinum",
    label: { lo: "Kitco — Platinum", en: "Kitco — Platinum" },
    url: "https://www.kitco.com/platinum",
    selector: "",
    mineralHints: ["platinum"],
  },
  {
    id: "kitco_palladium",
    label: { lo: "Kitco — Palladium", en: "Kitco — Palladium" },
    url: "https://www.kitco.com/palladium",
    selector: "",
    mineralHints: ["palladium"],
  },
  {
    id: "lme_copper",
    label: { lo: "LME — Copper (ທອງແດງ)", en: "LME — Copper" },
    url: "https://www.lme.com/Metals/Non-ferrous/LME-Copper",
    selector: "",
    mineralHints: ["copper"],
  },
  {
    id: "lme_zinc",
    label: { lo: "LME — Zinc (ສັງກະສີ)", en: "LME — Zinc" },
    url: "https://www.lme.com/Metals/Non-ferrous/LME-Zinc",
    selector: "",
    mineralHints: ["zinc"],
  },
  {
    id: "sunsirs_potash",
    label: { lo: "Sunsirs — Potash (KCl)", en: "Sunsirs — Potash (KCl)" },
    url: "https://www.sunsirs.com/uk/prodetail-955.html",
    selector: "",
    mineralHints: ["potash"],
  },
];

export function findPresetByConfig(
  url: string | undefined,
  selector: string | undefined,
): PricePreset | undefined {
  if (!url) return undefined;
  const normUrl = url.replace(/\/+$/, "").toLowerCase();
  const normSel = (selector ?? "").trim();
  return PRICE_PRESETS.find((p) => {
    const pUrl = p.url.replace(/\/+$/, "").toLowerCase();
    const pSel = (p.selector ?? "").trim();
    return pUrl === normUrl && pSel === normSel;
  });
}

export function presetsForMineral(mineralType: string): PricePreset[] {
  return PRICE_PRESETS.filter(
    (p) => !p.mineralHints || p.mineralHints.includes(mineralType),
  );
}
