import { calculateIronOreActualPrice } from "@/lib/ironOreConfig";

export type QuantityUnit = "ton" | "gram" | "oz";

export type ResourceFormulaMode =
  | "iron"
  | "gold"
  | "precious"
  | "concentrate"
  | "direct";

export interface ResourceMineral {
  value: string;
  labelLo: string;
  labelEn: string;
  rate: number;
  category: string;
  unit: string;
  // ── Master-data overrides for unit handling ────────────────────────
  // baseUnit: the canonical unit used for storage + pricing. Defaults
  //   to `unit` when missing. Required to be in allowedUnits.
  // allowedUnits: which units the operator may enter in the calc form.
  //   Same-family units (mass↔mass, volume↔volume) get linked via
  //   convertUnit; cross-family units render as independent inputs.
  //   When undefined, falls back to [unit].
  baseUnit?: string;
  allowedUnits?: string[];
  // ── Default fixed price (USD/unit) ────────────────────────────────
  // Populated from `mineral_royalty_rates.default_price_usd` via the
  // import script for minerals with a documented fixed price in the
  // raw-data summary. Used by FormulaManagementPage as the initial
  // value for "ລາຄາທີ່ກຳນົດ (ໂດລາ)" — overrides the legacy hardcoded
  // OFFICIAL_PRICE_DEFAULTS in lib/formulaConfig.ts.
  defaultPriceUsd?: number;
  defaultPriceSource?: string;
}

export interface ResourceFormulaStep {
  id: string;
  nameLo: string;
  nameEn: string;
  formula: string;
  calc: string;
  result: string;
  color: string;
}

export interface ResourceFormulaInput {
  mineralType: string;
  marketPrice: number;
  quality?: number;
  moisture?: number;
  quantity?: number;
  quantityUnit?: QuantityUnit;
  rateOverride?: number;
  moistureFactor?: number;
}

export interface ResourceFormulaResult {
  mode: ResourceFormulaMode;
  unitPrice: number;
  quantityInPricingUnit: number;
  salesValue: number;
  resourceFee: number;
  rate: number;
  steps: ResourceFormulaStep[];
}

// Excel gold sheet converts gram to troy oz and uses the 12% cell rate directly.
export const TROY_OZ_TO_GRAM = 31.1035;

export const MINERAL_CATEGORIES: { value: string; lo: string; en: string }[] = [
  {
    value: "precious_stones",
    lo: "ແກ້ວປະເສີດ ແລະ ຢົກ",
    en: "Precious Stones & Jade",
  },
  { value: "semi_precious", lo: "ເຄີ່ງແກ້ວປະເສີດ", en: "Semi-Precious Stones" },
  { value: "precious_metals", lo: "ໂລຫະປະເສີດ", en: "Precious Metals" },
  { value: "base_metals", lo: "ໂລຫະພື້ນຖານ", en: "Base Metals" },
  { value: "iron_alloys", lo: "ເຫຼັກ ແລະ ໂລຫະປະສົມ", en: "Iron & Alloys" },
  { value: "rare_metals", lo: "ໂລຫະທີ່ມີໜ້ອຍ", en: "Rare Metals" },
  {
    value: "salt_chemical",
    lo: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
    en: "Salt & Chemical Minerals",
  },
  { value: "industrial", lo: "ແຮ່ທາດອຸດສາຫະກໍາ", en: "Industrial Minerals" },
  {
    value: "earth_stone",
    lo: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    en: "Industrial Earth/Stone",
  },
  { value: "decorative", lo: "ຫີນປະດັບ", en: "Decorative Stones" },
  { value: "coal", lo: "ຖ່ານຫີນ", en: "Coal" },
  { value: "oil_gas", lo: "ນໍ້າມັນ ແລະ ອາຍແກັດ", en: "Oil & Natural Gas" },
  { value: "construction", lo: "ແຮ່ທາດກໍ່ສ້າງ", en: "Construction Minerals" },
  { value: "forest_products", lo: "ເຄື່ອງປ່າຂອງດົງ", en: "Forest Products (Article 6)" },
  { value: "electricity", lo: "ໂຄງການໄຟຟ້າ", en: "Electricity Projects (Article 7)" },
  { value: "water", lo: "ນໍ້າທໍາມະຊາດ", en: "Natural Water (Article 8)" },
];

export const RESOURCE_MINERALS: ResourceMineral[] = [
  { value: "diamond", labelLo: "ເພັດ", labelEn: "Diamond", rate: 13, category: "precious_stones", unit: "ct" },
  { value: "ruby", labelLo: "ຣູບີ", labelEn: "Ruby", rate: 13, category: "precious_stones", unit: "ct" },
  { value: "sapphire", labelLo: "ຊັບຟາຍ", labelEn: "Sapphire", rate: 13, category: "precious_stones", unit: "ct" },
  { value: "morladok", labelLo: "ມໍລະດົກ", labelEn: "Morladok", rate: 13, category: "precious_stones", unit: "ct" },
  { value: "jade", labelLo: "ຢົກ", labelEn: "Jade", rate: 13, category: "precious_stones", unit: "kg" },
  { value: "pearl", labelLo: "ມຸກ", labelEn: "Pearl", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "alexandrite", labelLo: "ອາເລັງຊັງໄຣດ", labelEn: "Alexandrite", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "aeroid", labelLo: "ອາເອໂຣອິດ", labelEn: "Aeroid", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "rhodolite", labelLo: "ໂຣໂດໄຣດ", labelEn: "Rhodolite", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "pyrope", labelLo: "ປີຣົກ", labelEn: "Pyrope", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "beryl", labelLo: "ເບຣີກ", labelEn: "Beryl", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "spinel", labelLo: "ສະປີແນນ", labelEn: "Spinel", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "quartz", labelLo: "ກວັດສ (ແກ້ວນາງຝານ)", labelEn: "Quartz", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "amethyst", labelLo: "ອາເມຕິສ", labelEn: "Amethyst", rate: 10, category: "semi_precious", unit: "ct" },
  { value: "silver", labelLo: "ເງີນ", labelEn: "Silver", rate: 12, category: "precious_metals", unit: "oz" },
  { value: "gold", labelLo: "ຄໍາ", labelEn: "Gold", rate: 12, category: "precious_metals", unit: "oz", baseUnit: "oz", allowedUnits: ["g", "oz", "t"] },
  { value: "platinum", labelLo: "ປລາຕີນ", labelEn: "Platinum", rate: 12, category: "precious_metals", unit: "oz" },
  { value: "copper", labelLo: "ທອງ", labelEn: "Copper", rate: 9, category: "base_metals", unit: "t" },
  { value: "tin", labelLo: "ຊືນ", labelEn: "Tin", rate: 9, category: "base_metals", unit: "t" },
  { value: "lead", labelLo: "ກົ່ວ", labelEn: "Lead", rate: 9, category: "base_metals", unit: "t" },
  { value: "zinc", labelLo: "ສັງກະສີ", labelEn: "Zinc", rate: 9, category: "base_metals", unit: "t" },
  { value: "aluminum", labelLo: "ອາລູມີນຽມ", labelEn: "Aluminum", rate: 9, category: "base_metals", unit: "t" },
  { value: "iron", labelLo: "ເຫຼັກ", labelEn: "Iron", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "titanium", labelLo: "ຕີຕານ", labelEn: "Titanium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "manganese", labelLo: "ມັງການ", labelEn: "Manganese", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "chromium", labelLo: "ໂກຼມ", labelEn: "Chromium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "vanadium", labelLo: "ວານາດຽມ", labelEn: "Vanadium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "nickel", labelLo: "ນິແກນ", labelEn: "Nickel", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "cobalt", labelLo: "ໂຄບານ", labelEn: "Cobalt", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "molybdenum", labelLo: "ໂມລິບແດນ", labelEn: "Molybdenum", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "tungsten", labelLo: "ຕັງສະແຕນ", labelEn: "Tungsten", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "antimony", labelLo: "ອັງຕີມອນ", labelEn: "Antimony", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "arsenic", labelLo: "ອັກເຊນິກ", labelEn: "Arsenic", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "beryllium", labelLo: "ເບຣິລຽມ", labelEn: "Beryllium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "cadmium", labelLo: "ແຄັດມຽມ", labelEn: "Cadmium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "bismuth", labelLo: "ບີສມຸດ", labelEn: "Bismuth", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "magnesium", labelLo: "ແມັກນິຊຽມ", labelEn: "Magnesium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "barium_metal", labelLo: "ບາຫຼອດ", labelEn: "Barium", rate: 10, category: "iron_alloys", unit: "t" },
  { value: "rhenium_selenium", labelLo: "ຣີດຽມ ແລະ ຊິລີນຽມ", labelEn: "Rhenium & Selenium", rate: 10, category: "rare_metals", unit: "t" },
  { value: "columbium", labelLo: "ໂຄຣຸມບຽມ", labelEn: "Columbium", rate: 10, category: "rare_metals", unit: "t" },
  { value: "thorium", labelLo: "ໂທທານຽມ", labelEn: "Thorium", rate: 10, category: "rare_metals", unit: "t" },
  { value: "zirconium", labelLo: "ເຊີໂກນຽມ", labelEn: "Zirconium", rate: 10, category: "rare_metals", unit: "t" },
  { value: "rare_earth", labelLo: "ແຮ່ທາດຫາຍາກ", labelEn: "Rare Earth", rate: 20, category: "rare_metals", unit: "t" },
  { value: "gypsum", labelLo: "ຫີນກາວ", labelEn: "Gypsum", rate: 4, category: "salt_chemical", unit: "t" },
  { value: "anhydrite", labelLo: "ອານຣີໄດຣ", labelEn: "Anhydrite", rate: 4, category: "salt_chemical", unit: "t" },
  { value: "magnesium_salt", labelLo: "ເກືອມັກເຍ", labelEn: "Magnesium Salt", rate: 4, category: "salt_chemical", unit: "t" },
  { value: "potash", labelLo: "ເກືອໂປຕັສ", labelEn: "Potash", rate: 5, category: "salt_chemical", unit: "t" },
  { value: "table_salt", labelLo: "ເກືອກີນ", labelEn: "Table Salt", rate: 2, category: "salt_chemical", unit: "t" },
  { value: "bromine_salt", labelLo: "ເກືອໂບຣມ", labelEn: "Bromine Salt", rate: 7, category: "salt_chemical", unit: "t" },
  { value: "fluorite", labelLo: "ຟລູອໍໄຣຕ", labelEn: "Fluorite", rate: 7, category: "industrial", unit: "t" },
  { value: "barite", labelLo: "ບາໄຣຕ", labelEn: "Barite", rate: 7, category: "industrial", unit: "t" },
  { value: "phosphorite", labelLo: "ຟົດຟໍໄຣຕ", labelEn: "Phosphorite", rate: 7, category: "industrial", unit: "t" },
  { value: "mica", labelLo: "ໄມກາ", labelEn: "Mica", rate: 7, category: "industrial", unit: "t" },
  { value: "limestone", labelLo: "ຫີນປູນ", labelEn: "Limestone", rate: 4, category: "earth_stone", unit: "t" },
  { value: "dolomite", labelLo: "ຫີນໂດໂລໂມຕ", labelEn: "Dolomite", rate: 4, category: "earth_stone", unit: "t" },
  { value: "magnesite", labelLo: "ມາເຍໄຊບ", labelEn: "Magnesite", rate: 4, category: "earth_stone", unit: "t" },
  { value: "laterite", labelLo: "ຫີນລາເຕຣິດ", labelEn: "Laterite", rate: 4, category: "earth_stone", unit: "t" },
  { value: "clay", labelLo: "ດິນໜຽວ", labelEn: "Clay", rate: 4, category: "earth_stone", unit: "t" },
  { value: "kaolin", labelLo: "ດີນກາວແລງ", labelEn: "Kaolin", rate: 4, category: "earth_stone", unit: "t" },
  { value: "tuff", labelLo: "ຕູຟ", labelEn: "Tuff", rate: 4, category: "earth_stone", unit: "t" },
  { value: "asbestos", labelLo: "ອາສເບສໂຕສ", labelEn: "Asbestos", rate: 4, category: "earth_stone", unit: "t" },
  { value: "glass_sand", labelLo: "ຊາຍຜະລິດແກ້ວ", labelEn: "Glass Sand", rate: 4, category: "earth_stone", unit: "t" },
  { value: "talc", labelLo: "ຕານຄ", labelEn: "Talc", rate: 4, category: "earth_stone", unit: "t" },
  { value: "alunite", labelLo: "ອາລູໄນຕ", labelEn: "Alunite", rate: 4, category: "earth_stone", unit: "t" },
  { value: "ore_stone", labelLo: "ຫີນແຮ່", labelEn: "Ore Stone", rate: 4, category: "earth_stone", unit: "t" },
  { value: "granite", labelLo: "ຫີນກຣາໄນຕ", labelEn: "Granite", rate: 4, category: "decorative", unit: "m3" },
  { value: "diorite", labelLo: "ຫີນໄດໂອໄຣ", labelEn: "Diorite", rate: 4, category: "decorative", unit: "m3" },
  { value: "gabbro", labelLo: "ຫີນກາບໂປຼ", labelEn: "Gabbro", rate: 4, category: "decorative", unit: "m3" },
  { value: "rhyolite", labelLo: "ຫີນໄຣໂອໄຣສ", labelEn: "Rhyolite", rate: 4, category: "decorative", unit: "m3" },
  { value: "flagstone", labelLo: "ຫີນແຜ່ນ", labelEn: "Flagstone", rate: 4, category: "decorative", unit: "m3" },
  { value: "garnet", labelLo: "ຫີນການິດ", labelEn: "Garnet", rate: 6, category: "decorative", unit: "m3" },
  { value: "marble", labelLo: "ຫີນອ່ອນ", labelEn: "Marble", rate: 6, category: "decorative", unit: "m3" },
  { value: "gneiss", labelLo: "ຫີນໄນ", labelEn: "Gneiss", rate: 6, category: "decorative", unit: "m3" },
  { value: "slate", labelLo: "ຫີນສະເລດ", labelEn: "Slate", rate: 6, category: "decorative", unit: "m3" },
  { value: "pagodite", labelLo: "ປາໂກໄດຕ", labelEn: "Pagodite", rate: 7, category: "decorative", unit: "m3" },
  { value: "lignite", labelLo: "ລິກໄນ", labelEn: "Lignite", rate: 6, category: "coal", unit: "t" },
  { value: "sub_bituminous", labelLo: "ຊັບບີທູມີນັດ", labelEn: "Sub-bituminous", rate: 6, category: "coal", unit: "t" },
  { value: "bituminous", labelLo: "ບີທູມິນັດ", labelEn: "Bituminous", rate: 6, category: "coal", unit: "t" },
  { value: "anthracite", labelLo: "ແອນຕຣາໄຊ", labelEn: "Anthracite", rate: 6, category: "coal", unit: "t" },
  { value: "peat", labelLo: "ຖ່ານຕົມ", labelEn: "Peat", rate: 2, category: "coal", unit: "t" },
  { value: "oil_shale", labelLo: "ຫີນນໍ້ມັນ", labelEn: "Oil Shale", rate: 3, category: "oil_gas", unit: "t" },
  { value: "black_soil", labelLo: "ດິນດໍາ", labelEn: "Black Soil", rate: 4, category: "construction", unit: "m3" },
  { value: "red_soil", labelLo: "ດິນແດງ", labelEn: "Red Soil", rate: 4, category: "construction", unit: "m3" },
  { value: "clay2", labelLo: "ດິນໜຽວ", labelEn: "Clay", rate: 4, category: "construction", unit: "m3" },
  { value: "sand", labelLo: "ຊາຍ", labelEn: "Sand", rate: 4, category: "construction", unit: "m3" },
  { value: "gravel", labelLo: "ຫີນແຮ່", labelEn: "Gravel", rate: 4, category: "construction", unit: "m3" },
  { value: "river_stone", labelLo: "ຫີນຫາດ", labelEn: "River Stone", rate: 4, category: "construction", unit: "m3" },
  { value: "rock", labelLo: "ຫີນຜາ", labelEn: "Rock", rate: 4, category: "construction", unit: "m3" },
  { value: "dolomite2", labelLo: "ຫີນໂດໂລໄມຕ", labelEn: "Dolomite", rate: 4, category: "construction", unit: "m3" },
  { value: "granite_diorite", labelLo: "ກຣາໄນຕ-ໄດໂອໄຣ", labelEn: "Granite-Diorite", rate: 4, category: "construction", unit: "m3" },
  { value: "basalt", labelLo: "ຫີນບາຊານ", labelEn: "Basalt", rate: 4, category: "construction", unit: "m3" },
  { value: "sandstone", labelLo: "ຫີນຊາຍ", labelEn: "Sandstone", rate: 4, category: "construction", unit: "m3" },
];

export const MINERAL_TYPE_OPTIONS = RESOURCE_MINERALS.map((m) => ({
  value: m.value,
  label: m.labelLo,
  rate: m.rate,
}));

const MINERAL_ALIAS_MAP: Record<string, string> = {
  ເງິນ: "silver",
  ເງີນ: "silver",
  ທອງຄຳ: "gold",
  ຄໍາ: "gold",
  ຄຳ: "gold",
  ທອງແດງ: "copper",
  ທອງ: "copper",
  ຊືນ: "tin",
  ແຮ່ດີບຸກ: "tin",
  ກົ່ວ: "lead",
  ກົວ: "lead",
  "ກົ່ວ-ຊືນ": "lead",
  "ກົ່ວ-ແຮ່ຕິດພັນ": "lead",
  ສັງກະສີ: "zinc",
  ແຮ່ສັງກະສີ: "zinc",
  ເຫຼັກ: "iron",
  ແຮ່ເຫຼັກ: "iron",
  ຖ່ານຫີນ: "bituminous",
  coal: "bituminous",
  ແຮ່ໂລຫະພື້ນຖານ: "iron",
  ແຮ່ກວັກ: "quartz",
  ກວັກ: "quartz",
  ກວັກຊິດ: "quartz",
  ບົກຊິດ: "aluminum",
  ແຮ່ລາເຕຣິດ: "laterite",
  ຫີນອ່ອນມາໂບ: "marble",
  ຫີນມາໂບ: "marble",
  ຫີນອ່ອນປາໂກດິດ: "pagodite",
  ຫີນກຣານິດ: "granite",
  ຫີນບາຊາຣ: "basalt",
  ເກືອໂປຕາສ: "potash",
  ເກືອໂປຕັສ: "potash",
  ບາຣິດ: "barite",
  ເຣນຽມ: "rhenium_selenium",
  ນໍ້າມັນ: "oil_shale",
  ອາຍແກສ: "oil_shale",
  ແຮ່ຕິດພັນ: "lead",
  ແຮ່ຕິພັນ: "lead",
};

export const MINERAL_LAO_TO_VALUE: Record<string, string> = {
  ...Object.fromEntries(RESOURCE_MINERALS.map((m) => [m.labelLo, m.value])),
  ...Object.fromEntries(RESOURCE_MINERALS.map((m) => [m.value, m.value])),
  ...MINERAL_ALIAS_MAP,
};

export const DEFAULT_MARKET_PRICES: Record<string, number> = {
  diamond: 50000,
  ruby: 15000,
  sapphire: 12000,
  morladok: 8000,
  jade: 10000,
  pearl: 5000,
  silver: 28.92,
  gold: 2325.5,
  platinum: 980,
  copper: 8430.13,
  tin: 28818,
  lead: 2150,
  zinc: 2680,
  nickel: 16094,
  aluminum: 2350,
  iron: 112.75,
  potash: 280,
  table_salt: 25,
  magnesium_salt: 40,
  bromine_salt: 60,
  limestone: 15,
  granite: 25,
  basalt: 18,
  sand: 12,
  rock: 12,
  lignite: 45,
  sub_bituminous: 60,
  bituminous: 60,
  anthracite: 180,
  peat: 20,
  oil_shale: 35,
  rare_earth: 45000,
};

const CONCENTRATE_MINERALS = new Set([
  "copper",
  "tin",
  "lead",
  "zinc",
  "aluminum",
  "nickel",
  "titanium",
  "manganese",
  "chromium",
  "vanadium",
  "cobalt",
  "molybdenum",
  "tungsten",
  "antimony",
  "arsenic",
  "beryllium",
  "cadmium",
  "bismuth",
  "magnesium",
  "barium_metal",
  "rhenium_selenium",
  "columbium",
  "thorium",
  "zirconium",
  "rare_earth",
]);

export const isPreciousMetal = (mineralType: string): boolean =>
  mineralType === "gold" || mineralType === "silver" || mineralType === "platinum";

export const isGoldMineral = (mineralType: string): boolean =>
  mineralType === "gold";

export const isLmeMineral = (mineralType: string): boolean =>
  ["zinc", "copper", "lead", "tin", "nickel"].includes(mineralType);

export const isPotashMineral = (mineralType: string): boolean =>
  ["potash", "table_salt", "magnesium_salt", "bromine_salt"].includes(mineralType);

export const isConcentrateMineral = (mineralType: string): boolean =>
  CONCENTRATE_MINERALS.has(mineralType);

export const isDirectPricingMineral = (mineralType: string): boolean => {
  const mineral = getMineral(mineralType);
  if (!mineral) return false;
  return (
    isPotashMineral(mineralType) ||
    ["coal", "oil_gas", "construction", "decorative", "industrial", "earth_stone", "precious_stones", "semi_precious"].includes(
      mineral.category,
    )
  );
};

export const isCustomPricingMineral = (mineralType: string): boolean =>
  !isGoldMineral(mineralType) &&
  !isLmeMineral(mineralType) &&
  mineralType !== "iron" &&
  mineralType !== "silver" &&
  !isPotashMineral(mineralType);

export const getMineral = (mineralType: string): ResourceMineral | undefined =>
  RESOURCE_MINERALS.find((m) => m.value === mineralType);

export const getRate = (mineralType: string): number =>
  getMineral(mineralType)?.rate ?? 0;

export const getMineralLabel = (mineralType: string): string =>
  getMineral(mineralType)?.labelLo ?? "";

export const getDefaultUnit = (mineralType: string): QuantityUnit =>
  isPreciousMetal(mineralType) ? "oz" : "ton";

export const getUnitLabel = (unit: QuantityUnit): string => {
  switch (unit) {
    case "gram":
      return "ກຣາມ (g)";
    case "oz":
      return "ອອນ (oz)";
    default:
      return "ໂຕນ";
  }
};

export const getUnitShort = (unit: QuantityUnit): string => {
  switch (unit) {
    case "gram":
      return "g";
    case "oz":
      return "oz";
    default:
      return "ໂຕນ";
  }
};

export const getQtyInPricingUnit = (
  mineralType: string,
  quantity: number,
  quantityUnit: QuantityUnit = getDefaultUnit(mineralType),
): number => {
  if (isGoldMineral(mineralType)) return quantity;
  if (isPreciousMetal(mineralType)) {
    return quantityUnit === "gram" ? quantity / TROY_OZ_TO_GRAM : quantity;
  }
  return quantity;
};

export const getFormulaMode = (mineralType: string): ResourceFormulaMode => {
  if (mineralType === "iron") return "iron";
  if (isGoldMineral(mineralType)) return "gold";
  if (isPreciousMetal(mineralType)) return "precious";
  if (isConcentrateMineral(mineralType)) return "concentrate";
  return "direct";
};

const money = (value: number): string =>
  `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const qtyText = (value: number, unit: string): string =>
  `${value.toLocaleString("en-US", {
    maximumFractionDigits: 4,
  })} ${unit}`;

export function calculateResourceFormula(
  input: ResourceFormulaInput,
): ResourceFormulaResult {
  const mineralType = input.mineralType;
  const mode = getFormulaMode(mineralType);
  const marketPrice = Number.isFinite(input.marketPrice) ? input.marketPrice : 0;
  const quality = Number.isFinite(input.quality ?? 0) ? input.quality ?? 0 : 0;
  const moisture = Number.isFinite(input.moisture ?? 0) ? input.moisture ?? 0 : 0;
  const quantity = Number.isFinite(input.quantity ?? 0) ? input.quantity ?? 0 : 0;
  const moistureFactor = input.moistureFactor ?? 0.5;
  const rate = input.rateOverride ?? getRate(mineralType);
  const quantityUnit = input.quantityUnit ?? getDefaultUnit(mineralType);
  const quantityInPricingUnit = getQtyInPricingUnit(
    mineralType,
    quantity,
    quantityUnit,
  );

  const moisturePercent = moisture * moistureFactor;
  const moistureDeduction = (marketPrice * moisturePercent) / 100;
  const priceAfterMoisture = marketPrice - moistureDeduction;

  // Quality factor: when user hasn't entered a quality value (0 or blank)
  // we treat it as 100% so the form still shows a meaningful price on first
  // render. The form's quality input drives this — non-zero values reduce
  // the actual price proportionally (e.g. 75% pure gold = 75% of price).
  const qualityFactor = quality > 0 ? quality / 100 : 1;

  let unitPrice = 0;
  if (mode === "iron") {
    unitPrice = calculateIronOreActualPrice(marketPrice, moisture);
  } else if (mode === "concentrate") {
    // Use the shared qualityFactor (blank/zero quality → 100%) like the
    // gold/precious/direct branch below. Using raw `quality / 100` here made
    // a blank quality collapse unitPrice → 0 and silently produce a $0
    // resource fee for concentrate minerals (copper, tin, lead, zinc, …).
    unitPrice = priceAfterMoisture * qualityFactor;
  } else {
    // Canonical formula declared in FormulaManagementPage.DEFAULT_STEPS:
    //   actualPrice = (marketPrice − moistureDeduction) × quality%
    // Applies to gold, precious (silver/platinum), and direct-pricing
    // minerals. Empty/zero quality falls back to 1 so non-graded materials
    // (sand, rock, construction) behave unchanged when both fields blank.
    unitPrice = priceAfterMoisture * qualityFactor;
  }

  const salesValue = unitPrice * quantityInPricingUnit;
  const resourceFee = salesValue * (rate / 100);
  const steps = buildResourceFormulaSteps({
    mineralType,
    mode,
    marketPrice,
    quality,
    moisture,
    moistureFactor,
    moisturePercent,
    moistureDeduction,
    priceAfterMoisture,
    unitPrice,
    quantity: quantityInPricingUnit,
    quantityUnit,
    salesValue,
    resourceFee,
    rate,
  });

  return {
    mode,
    unitPrice,
    quantityInPricingUnit,
    salesValue,
    resourceFee,
    rate,
    steps,
  };
}

function buildResourceFormulaSteps(input: {
  mineralType: string;
  mode: ResourceFormulaMode;
  marketPrice: number;
  quality: number;
  moisture: number;
  moistureFactor: number;
  moisturePercent: number;
  moistureDeduction: number;
  priceAfterMoisture: number;
  unitPrice: number;
  quantity: number;
  quantityUnit: QuantityUnit;
  salesValue: number;
  resourceFee: number;
  rate: number;
}): ResourceFormulaStep[] {
  const pricingUnit =
    input.mode === "gold" || input.mode === "precious"
      ? "oz"
      : getMineral(input.mineralType)?.unit ?? getUnitShort(input.quantityUnit);

  const salesUnit =
    input.mode === "gold" || input.mode === "precious"
      ? "oz"
      : getMineral(input.mineralType)?.unit ?? "t";

  if (input.mode === "direct") {
    const directQualityDisplay = input.quality > 0 ? input.quality : 100;
    return [
      {
        id: "moisture_deduction",
        nameLo: "ຫັກຄ່າຄວາມຊຸ່ມ",
        nameEn: "Moisture Deduction",
        formula: "marketPrice x moisture x 0.5 / 100",
        calc: `${money(input.marketPrice)} x ${input.moisture}% x ${input.moistureFactor}`,
        result: money(input.moistureDeduction),
        color: "#dc2626",
      },
      {
        id: "price_after_moisture",
        nameLo: "ລາຄາຫຼັງຫັກຊຸ່ມ",
        nameEn: "Price After Moisture",
        formula: "marketPrice - moistureDeduction",
        calc: `${money(input.marketPrice)} - ${money(input.moistureDeduction)}`,
        result: money(input.priceAfterMoisture),
        color: "#2563eb",
      },
      {
        id: "actual_price",
        nameLo: "ລາຄາຄຳນວນຕົວຈິງ",
        nameEn: "Actual Price",
        formula: "(marketPrice - moistureDeduction) x quality / 100",
        calc: `${money(input.priceAfterMoisture)} x ${directQualityDisplay}% / ${pricingUnit}`,
        result: money(input.unitPrice),
        color: "#059669",
      },
      {
        id: "sales_value",
        nameLo: "ມູນຄ່າຈຳໜ່າຍ",
        nameEn: "Sales Value",
        formula: "actualPrice x quantity",
        calc: `${money(input.unitPrice)} x ${qtyText(input.quantity, salesUnit)}`,
        result: money(input.salesValue),
        color: "#0ea5e9",
      },
      {
        id: "resource_fee",
        nameLo: "ຄ່າຊັບພະຍາກອນ",
        nameEn: "Resource Fee",
        formula: "salesValue x rate%",
        calc: `${money(input.salesValue)} x ${input.rate}%`,
        result: money(input.resourceFee),
        color: "#dc2626",
      },
    ];
  }

  if (input.mode === "iron") {
    return [
      {
        id: "quality_price",
        nameLo: "ລາຄາຕາມຄຸນະພາບ",
        nameEn: "Quality Price",
        formula: "ironOreBandPrice",
        calc: `${money(input.marketPrice)} / t`,
        result: money(input.marketPrice),
        color: "#7c3aed",
      },
      {
        id: "moisture_deduction",
        nameLo: "ຫັກຄ່າຄວາມຊຸ່ມ",
        nameEn: "Moisture Deduction",
        formula: "qualityPrice x moisture x 0.5 / 100",
        calc: `${money(input.marketPrice)} x ${input.moisture}% x ${input.moistureFactor}`,
        result: money(input.moistureDeduction),
        color: "#dc2626",
      },
      {
        id: "actual_price",
        nameLo: "ລາຄາຄຳນວນຕົວຈິງ",
        nameEn: "Actual Price",
        formula: "qualityPrice - moistureDeduction",
        calc: `${money(input.marketPrice)} - ${money(input.moistureDeduction)}`,
        result: money(input.unitPrice),
        color: "#059669",
      },
      {
        id: "sales_value",
        nameLo: "ມູນຄ່າຈຳໜ່າຍ",
        nameEn: "Sales Value",
        formula: "actualPrice x quantity",
        calc: `${money(input.unitPrice)} x ${qtyText(input.quantity, "t")}`,
        result: money(input.salesValue),
        color: "#0ea5e9",
      },
      {
        id: "resource_fee",
        nameLo: "ຄ່າຊັບພະຍາກອນ",
        nameEn: "Resource Fee",
        formula: "salesValue x rate%",
        calc: `${money(input.salesValue)} x ${input.rate}%`,
        result: money(input.resourceFee),
        color: "#dc2626",
      },
    ];
  }

  if (input.mode === "gold") {
    const goldQualityDisplay = input.quality > 0 ? input.quality : 100;
    return [
      {
        id: "moisture_deduction",
        nameLo: "ຫັກຄ່າຄວາມຊຸ່ມ",
        nameEn: "Moisture Deduction",
        formula: "marketPrice x moisture x 0.5 / 100",
        calc: `${money(input.marketPrice)} x ${input.moisture}% x ${input.moistureFactor}`,
        result: money(input.moistureDeduction),
        color: "#dc2626",
      },
      {
        id: "price_after_moisture",
        nameLo: "ລາຄາຄຳຫຼັງຫັກຊຸ່ມ",
        nameEn: "Gold Price After Moisture",
        formula: "marketPrice - moistureDeduction",
        calc: `${money(input.marketPrice)} - ${money(input.moistureDeduction)}`,
        result: money(input.priceAfterMoisture),
        color: "#d97706",
      },
      {
        id: "actual_price",
        nameLo: "ລາຄາຄຳນວນຕົວຈິງ",
        nameEn: "Actual Price",
        formula: "(marketPrice - moistureDeduction) x quality / 100",
        calc: `${money(input.priceAfterMoisture)} x ${goldQualityDisplay}%`,
        result: money(input.unitPrice),
        color: "#059669",
      },
      {
        id: "sales_value",
        nameLo: "ມູນຄ່າຈຳໜ່າຍ",
        nameEn: "Sales Value",
        formula: "actualPrice x quantityOz",
        calc: `${money(input.unitPrice)} x ${qtyText(input.quantity, "oz")}`,
        result: money(input.salesValue),
        color: "#0ea5e9",
      },
      {
        id: "resource_fee",
        nameLo: "ຄ່າຊັບພະຍາກອນ",
        nameEn: "Resource Fee",
        formula: "salesValue x rate%",
        calc: `${money(input.salesValue)} x ${input.rate}%`,
        result: money(input.resourceFee),
        color: "#dc2626",
      },
    ];
  }

  if (input.mode === "precious") {
    const preciousQualityDisplay = input.quality > 0 ? input.quality : 100;
    return [
      {
        id: "moisture_deduction",
        nameLo: "ຫັກຄ່າຄວາມຊຸ່ມ",
        nameEn: "Moisture Deduction",
        formula: "marketPrice x moisture x 0.5 / 100",
        calc: `${money(input.marketPrice)} x ${input.moisture}% x ${input.moistureFactor}`,
        result: money(input.moistureDeduction),
        color: "#dc2626",
      },
      {
        id: "price_after_moisture",
        nameLo: "ລາຄາຫຼັງຫັກຊຸ່ມ",
        nameEn: "Price After Moisture",
        formula: "marketPrice - moistureDeduction",
        calc: `${money(input.marketPrice)} - ${money(input.moistureDeduction)}`,
        result: money(input.priceAfterMoisture),
        color: "#2563eb",
      },
      {
        id: "actual_price",
        nameLo: "ລາຄາຄຳນວນຕົວຈິງ",
        nameEn: "Actual Price",
        formula: "(marketPrice - moistureDeduction) x quality / 100",
        calc: `${money(input.priceAfterMoisture)} x ${preciousQualityDisplay}% / oz`,
        result: money(input.unitPrice),
        color: "#059669",
      },
      {
        id: "sales_value",
        nameLo: "ມູນຄ່າຈຳໜ່າຍ",
        nameEn: "Sales Value",
        formula: "actualPrice x quantityOz",
        calc: `${money(input.unitPrice)} x ${qtyText(input.quantity, "oz")}`,
        result: money(input.salesValue),
        color: "#0ea5e9",
      },
      {
        id: "resource_fee",
        nameLo: "ຄ່າຊັບພະຍາກອນ",
        nameEn: "Resource Fee",
        formula: "salesValue x rate%",
        calc: `${money(input.salesValue)} x ${input.rate}%`,
        result: money(input.resourceFee),
        color: "#dc2626",
      },
    ];
  }

  return [
    {
      id: "moisture_deduction",
      nameLo: "ຫັກຄ່າຄວາມຊຸ່ມ",
      nameEn: "Moisture Deduction",
      formula: "marketPrice x moisture x 0.5 / 100",
      calc: `${money(input.marketPrice)} x ${input.moisture}% x ${input.moistureFactor}`,
      result: money(input.moistureDeduction),
      color: "#dc2626",
    },
    {
      id: "price_after_moisture",
      nameLo: "ລາຄາຫຼັງຫັກຊຸ່ມ",
      nameEn: "Price After Moisture",
      formula: "marketPrice - moistureDeduction",
      calc: `${money(input.marketPrice)} - ${money(input.moistureDeduction)}`,
      result: money(input.priceAfterMoisture),
      color: "#2563eb",
    },
    {
      id: "actual_price",
      nameLo: "ລາຄາຄຳນວນຕົວຈິງ",
      nameEn: "Actual Price",
      formula: "(marketPrice - marketPrice x moisture x 0.5 / 100) x quality / 100",
      calc: `${money(input.priceAfterMoisture)} x ${input.quality}%`,
      result: money(input.unitPrice),
      color: "#059669",
    },
    {
      id: "sales_value",
      nameLo: "ມູນຄ່າຈຳໜ່າຍ",
      nameEn: "Sales Value",
      formula: "actualPrice x quantity",
      calc: `${money(input.unitPrice)} x ${qtyText(input.quantity, salesUnit)}`,
      result: money(input.salesValue),
      color: "#0ea5e9",
    },
    {
      id: "resource_fee",
      nameLo: "ຄ່າຊັບພະຍາກອນ",
      nameEn: "Resource Fee",
      formula: "salesValue x rate%",
      calc: `${money(input.salesValue)} x ${input.rate}%`,
      result: money(input.resourceFee),
      color: "#dc2626",
    },
  ];
}
