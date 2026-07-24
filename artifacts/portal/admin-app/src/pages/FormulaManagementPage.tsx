import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import { Switch } from "@admin/components/ui/switch";
import { Badge } from "@admin/components/ui/badge";
import { useToast } from "@admin/hooks/use-toast";
import { useLanguage } from "@admin/lib/useLanguage";
import { apiRequest, queryClient } from "@admin/lib/queryClient";
import { normalizeSearchText } from "@admin/lib/searchText";
import { NumberInput } from "@admin/components/NumberInput";
import {
  CalculatorIcon,
  SaveIcon,
  PlusIcon,
  Trash2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  InfoIcon,
  CopyIcon,
  RotateCcwIcon,
  GripVerticalIcon,
  XIcon,
  LandmarkIcon,
  MapPinIcon,
  LinkIcon,
  TargetIcon,
} from "lucide-react";
import {
  PRICE_PRESETS,
  CUSTOM_PRESET_ID,
  findPresetByConfig,
  type PricePreset,
} from "@admin/lib/pricePresets";
import { PriceTargetPickerDialog } from "@admin/components/PriceTargetPickerDialog";
import {
  getIronOreConfig,
  saveIronOreConfig,
  resetIronOreConfig,
  type IronOreConfig,
} from "@admin/lib/ironOreConfig";
import {
  MINERAL_CATEGORIES,
  RESOURCE_MINERALS,
  calculateResourceFormula,
  type ResourceMineral,
} from "@admin/lib/resourceFormula";
import {
  useMineralRates,
  useCoalPriceTiers,
  useSpecialConditions,
  useToggleMineralVisibility,
  type MineralWithStatus,
} from "@admin/hooks/useMineralRates";
import {
  DEFAULT_CONCESSION_FEE_POLICY,
  type ConcessionFeePolicy,
  computePenaltyUSD,
  computeDueDate,
} from "@admin/lib/useConcessionFeePolicy";
import {
  OFFICIAL_PRICE_DEFAULTS,
  getDefaultAdditionalFeeRate,
} from "@admin/lib/formulaConfig";
import { useTabParam } from "@admin/hooks/useTabParam";
import { formatNumber } from "@admin/lib/utils";


// URL slugs for the `?tab=` query param (default first).
const FORMULA_TAB_SLUGS = [
  "resource",
  "concession",
  "concession-policy",
  "iron-ore",
  "coal-tier",
  "special-conditions",
] as const;

type Lang = "lo" | "en";
function t(entry: { lo: string; en: string }, lang: Lang) {
  return entry[lang] || entry.lo;
}

const L = {
  pageTitle: { lo: "ຈັດການສູດຄຳນວນ", en: "Formula Management" },
  pageDesc: {
    lo: "ກຳນົດສູດຄຳນວນຄ່າຊັບພະຍາກອນຂອງແຮ່ທາດແຕ່ລະປະເພດ",
    en: "Define resource fee calculation formulas for each mineral type",
  },
  searchPlaceholder: { lo: "ຄົ້ນຫາແຮ່ທາດ...", en: "Search mineral..." },
  allCategories: { lo: "ທຸກໝວດ", en: "All Categories" },
  formulaSteps: { lo: "ຂັ້ນຕອນສູດຄຳນວນ", en: "Formula Steps" },
  royaltyRate: { lo: "ອັດຕາຄ່າຊັບພະຍາກອນ", en: "Royalty Rate" },
  additionalFeeRate: { lo: "ຄ່າ fee ເພີ່ມ", en: "Additional Fee" },
  effectiveResourceRate: { lo: "ອັດຕາລວມທີ່ນຳໃຊ້", en: "Total Applied Rate" },
  moistureFactor: { lo: "ຕົວຄູນຄວາມຊຸ່ມ", en: "Moisture Factor" },
  save: { lo: "ບັນທຶກ", en: "Save" },
  saving: { lo: "ກຳລັງບັນທຶກ...", en: "Saving..." },
  saved: { lo: "ບັນທຶກສຳເລັດ", en: "Saved successfully" },
  savedDesc: {
    lo: "ສູດຄຳນວນໄດ້ຖືກອັບເດດແລ້ວ",
    en: "Formula configuration updated",
  },
  resetDefault: { lo: "ຣີເຊັດ", en: "Reset" },
  addStep: { lo: "ເພີ່ມຂັ້ນຕອນ", en: "Add Step" },
  stepLabel: { lo: "ຂັ້ນຕອນ", en: "Step" },
  stepName: { lo: "ຊື່ຂັ້ນຕອນ", en: "Step Name" },
  stepFormula: { lo: "ສູດ", en: "Formula" },
  stepColor: { lo: "ສີ", en: "Color" },
  enabled: { lo: "ເປີດໃຊ້", en: "Enabled" },
  preview: { lo: "ຕົວຢ່າງການຄຳນວນ", en: "Calculation Preview" },
  minerals: { lo: "ແຮ່ທາດ", en: "Minerals" },
  selected: { lo: "ເລືອກແລ້ວ", en: "Selected" },
  noFormula: { lo: "ຍັງບໍ່ມີສູດຄຳນວນ", en: "No formula configured" },
  copyFrom: { lo: "ຄັດລອກຈາກ", en: "Copy from" },
  unit: { lo: "ຫົວໜ່ວຍ", en: "Unit" },
  pricingNote: {
    lo: "ໝາຍເຫດ: ລາຄາ ແລະ ປະລິມານຕົວຢ່າງ",
    en: "Note: Sample price and quantity",
  },
  errorTitle: { lo: "ເກີດຂໍ້ຜິດພາດ", en: "Error" },
  concessionFee: { lo: "ສູດຄິດໄລ່ຄ່າສຳປະທານ", en: "Concession Fee Formula" },
  concessionRate: {
    lo: "ອັດຕາຄ່າສຳປະທານ (USD/Ha)",
    en: "Concession Rate (USD/Ha)",
  },
  concessionArea: { lo: "ເນື້ອທີ່ (Ha)", en: "Area (Ha)" },
  concessionTotal: { lo: "ຄ່າສຳປະທານລວມ", en: "Total Concession Fee" },
  concessionPreview: { lo: "ຕົວຢ່າງຄ່າສຳປະທານ", en: "Concession Fee Preview" },
  concessionEnabled: { lo: "ເປີດໃຊ້ຄ່າສຳປະທານ", en: "Enable Concession Fee" },
  tabResource: { lo: "ສູດຄ່າຊັບພະຍາກອນ", en: "Resource Fee Formula" },
  tabConcession: { lo: "ສູດຄ່າສຳປະທານ", en: "Concession Fee Formula" },
  tabConcessionPolicy: {
    lo: "ກົດປັບໃໝຄ່າສຳປະທານ",
    en: "Concession Fee Policy",
  },
  tabIronOre: { lo: "ສູດຄິດໄລ່ແຮ່ເຫຼັກ", en: "Iron Ore Formula" },
  tabCoalTier: { lo: "ລາຄາຖ່ານຫີນ Tier", en: "Coal Price Tiers" },
  tabSpecialConditions: { lo: "ເງື່ອນໄຂພິເສດ", en: "Special Conditions" },
  policyTitle: {
    lo: "ກົດຄິດໄລ່ ຄ່າສຳປະທານ ແລະ ຄ່າປັບໃໝ",
    en: "Concession Fee Billing & Penalty Policy",
  },
  policyDesc: {
    lo: "ຕັ້ງຄ່າໄລຍະອອກໃບແຈ້ງ, ອັດຕາປັບໃໝ, ແລະ ຖານຄຳນວນ. ການແກ້ໄຂບ່ອນນີ້ມີຜົນຕໍ່ /concession-project ທັນທີ.",
    en: "Configure invoice lead time, penalty rate, and computation base. Saved here applies to /concession-project immediately.",
  },
  policyLeadMonths: {
    lo: "ອອກໃບແຈ້ງລ່ວງໜ້າ (ເດືອນ ກ່ອນວັນທີສັນຍາ)",
    en: "Notice lead time (months before contract start)",
  },
  policyPenaltyRate: {
    lo: "ອັດຕາປັບໃໝ (%/ເດືອນ)",
    en: "Penalty rate (%/month)",
  },
  policyPenaltyBase: {
    lo: "ຖານຄຳນວນປັບໃໝ",
    en: "Penalty base",
  },
  policyBaseTotal: { lo: "ມູນຄ່າສັນຍາເຕັມ", en: "Total contract value" },
  policyBaseOutstanding: { lo: "ຍອດຄ້າງຊຳລະ", en: "Outstanding amount" },
  policyBaseAnnual: { lo: "ຄ່າປະຈຳປີ", en: "Annual fee" },
  policyPenaltyStart: {
    lo: "ປັບໃໝເລີ່ມຄິດ",
    en: "Penalty starts at",
  },
  policyStartContract: {
    lo: "ວັນທີສັນຍາ (default)",
    en: "Contract start (default)",
  },
  policyStartDue: {
    lo: "ວັນກຳນົດຊຳລະ (= ສັນຍາ − leadMonths)",
    en: "Due date (= contractStart − leadMonths)",
  },
  policyStartDuePlus: {
    lo: "ຫຼັງໄລຍະຜ່ອນຜັນ (= ວັນທີສັນຍາ)",
    en: "After grace period (= contractStart)",
  },
  policyMonthBasis: {
    lo: "ວິທີນັບເດືອນ",
    en: "Month counting basis",
  },
  policyBasis30: {
    lo: "30 ມື້ = 1 ເດືອນ",
    en: "30 days = 1 month",
  },
  policyBasisCalendar: {
    lo: "ເດືອນປະຕິທິນ",
    en: "Calendar months",
  },
  policyCapEnabled: {
    lo: "ມີຂອບເຂດປັບໃໝ (Cap)",
    en: "Penalty cap",
  },
  policyCapPct: {
    lo: "ຂອບເຂດສູງສຸດ (% ຂອງ base)",
    en: "Maximum cap (% of base)",
  },
  policyExchangeRate: {
    lo: "ອັດຕາແລກປ່ຽນ USD → LAK",
    en: "USD → LAK exchange rate",
  },
  policyPreview: {
    lo: "ຕົວຢ່າງການຄຳນວນ",
    en: "Calculation preview",
  },
  policyPreviewContract: {
    lo: "ວັນທີສັນຍາ",
    en: "Contract start",
  },
  policyPreviewDue: {
    lo: "ກຳນົດຊຳລະ",
    en: "Due date",
  },
  policyPreviewValue: {
    lo: "ມູນຄ່າສັນຍາຕົວຢ່າງ (ໂດລາ)",
    en: "Sample contract value (USD)",
  },
  policyPreviewMonths: {
    lo: "ຈຳນວນເດືອນຄ້າງ",
    en: "Months overdue",
  },
  policyPreviewPenalty: {
    lo: "ຄ່າປັບໃໝສະສົມ",
    en: "Accrued penalty",
  },
  ironOreTitle: {
    lo: "ສູດຄິດໄລ່ສຳລັບແຮ່ເຫຼັກ",
    en: "Iron Ore Calculation Formula",
  },
  ironOreDesc: {
    lo: "ກຳນົດຊ່ວງຄຸນນະພາບ ແລະ ຄ່າລາຄາສຳລັບການຄິດໄລ່ແຮ່ເຫຼັກ",
    en: "Configure quality ranges and pricing for iron ore calculations",
  },
  ironOreFormula: {
    lo: "ລາຄາຕາມ 6 band × (1 - ຄວາມຊຸ່ມ × 0.5 / 100)",
    en: "6-band quality price × (1 - moisture × 0.5 / 100)",
  },
  ironOreUpdated: { lo: "ອັບເດດລ່າສຸດ", en: "Last Updated" },
  ironOreSave: { lo: "ບັນທຶກການຕັ້ງຄ່າ", en: "Save Configuration" },
  ironOreReset: { lo: "ຕັ້ງຄ່າເລີ່ມຕົ້ນ", en: "Reset to Default" },
  ironOreMinQuality: { lo: "ຄຸນະພາບຕ່ຳສຸດ (%)", en: "Min Quality (%)" },
  ironOreMaxQuality: { lo: "ຄຸນະພາບສູງສຸດ (%)", en: "Max Quality (%)" },
  ironOreFallbackPrice: { lo: "ລາຄາສຳຮອງ (ໂດລາ)", en: "Fallback Price (USD)" },
  ironOreSourceName: { lo: "ຊື່ແຫຼ່ງຂໍ້ມູນ", en: "Source Name" },
  ironOreSourceUrl: { lo: "URL ແຫຼ່ງລາຄາ", en: "Price Source URL" },
  priceSourceUrl: { lo: "URL ແຫຼ່ງລາຄາ", en: "Price Source URL" },
  priceSourceUrlHint: {
    lo: "ໃຊ້ເປັນ \"ອ້າງອີງຕາມ\" ໃນໜັງສືຄິດໄລ່",
    en: "Used as \"reference source\" in calculation letter",
  },
  priceSelector: {
    lo: "CSS Selector (optional) — ໃຊ້ສຳລັບ Capture & OCR",
    en: "CSS Selector (optional) — for Capture & OCR",
  },
  priceSelectorHint: {
    lo: "ຖ້າຕັ້ງ: capture ສະເພາະ element ນັ້ນ ເທົ່ານັ້ນ. ຖ້າວ່າງ: capture ໜ້າເຕັມ.",
    en: "If set: capture only that element. Empty: full-page screenshot.",
  },
  priceRange: {
    lo: "ຊ່ວງລາຄາທີ່ຄາດໄວ້ (Min / Max)",
    en: "Expected Price Range (Min / Max)",
  },
  priceRangeHint: {
    lo: "ໃຊ້ກັນ OCR ຜິດ — ຄ່າທີ່ນອກຊ່ວງຈະຖືກ greyed-out. ວ່າງ = ໃຊ້ຄ່າມາດຕະຖານ.",
    en: "Used to flag OCR misreads — out-of-range values get greyed out. Empty = use built-in defaults.",
  },
  priceRangeMinPlaceholder: { lo: "Min", en: "Min" },
  priceRangeMaxPlaceholder: { lo: "Max", en: "Max" },
  pricePreset: {
    lo: "ໃຊ້ preset ສຳເລັດຮູບ",
    en: "Use Preset",
  },
  pricePresetCustom: {
    lo: "ກຳນົດເອງ (ພິມ URL + Selector)",
    en: "Custom (manual URL + Selector)",
  },
  pricePresetHint: {
    lo: "ເລືອກ preset ແລ້ວ URL + CSS Selector ຈະຖືກເຕີມໃຫ້",
    en: "Picking a preset fills URL + CSS Selector",
  },
  priceTargetLabel: {
    lo: "ຄ່າເປົ້າໝາຍ (Pin จาก Capture)",
    en: "Target Value (pinned from capture)",
  },
  priceTargetHint: {
    lo: "Capture ຄັ້ງຕໍ່ໄປຈະເລືອກຄ່າທີ່ໃກ້ກັບເປົ້າໝາຍນີ້ — ກົດ \"ເລືອກຈາກໜ້າຈິງ\" ເພື່ອປັກໝຸດ",
    en: "Future captures will pick the candidate closest to this value — click \"Pick from screenshot\" to pin",
  },
  pickFromScreenshot: {
    lo: "🎯 ເລືອກຈາກໜ້າຈິງ",
    en: "🎯 Pick from screenshot",
  },
  officialPriceEnabled: {
    lo: "ໃຊ້ລາຄາທີ່ກຳນົດເອງ",
    en: "Use Fixed Price",
  },
  officialPrice: {
    lo: "ລາຄາທີ່ກຳນົດ (ໂດລາ)",
    en: "Fixed Price (USD)",
  },
  officialPriceSource: {
    lo: "ຊື່ແຫຼ່ງ (ສຳລັບໜັງສືອ້າງອີງ)",
    en: "Source Name (for reference letter)",
  },
  officialPriceHint: {
    lo: "ເມື່ອເປີດ: ຄ່ານີ້ຈະຖືກໃຊ້ເປັນຄ່າເລີ່ມຕົ້ນຂອງ ລາຄາຕະຫຼາດ ໃນໜ້າຄິດໄລ່ — ຜູ້ໃຊ້ສາມາດກົດປຸ່ມ Refresh ເພື່ອໃຊ້ລາຄາສົດແທນ",
    en: "When enabled: this price is used as the default for ລາຄາຕະຫຼາດ in the calc page — users can still hit Refresh to pull a live price.",
  },
  ironOreOpen: { lo: "ເປີດ ↗", en: "Open ↗" },
  ironOreActive: { lo: "ເປີດໃຊ້ງານ", en: "Active" },
  ironOreInactive: { lo: "ປິດໃຊ້ງານ", en: "Inactive" },
  concessionRatePerCategory: {
    lo: "ອັດຕາຄ່າສຳປະທານຕາມໝວດແຮ່ທາດ",
    en: "Concession Rate by Mineral Category",
  },
  concessionFormulaDesc: {
    lo: "ສູດ: ເນື້ອທີ່ (Ha) × ອັດຕາຄ່າສຳປະທານ (USD/Ha) = ຄ່າສຳປະທານລວມ",
    en: "Formula: Area (Ha) x Concession Rate (USD/Ha) = Total Concession Fee",
  },
  category: { lo: "ໝວດແຮ່ທາດ", en: "Category" },
  rate: { lo: "ອັດຕາ (USD/Ha)", en: "Rate (USD/Ha)" },
  sampleResult: { lo: "ຕົວຢ່າງ", en: "Sample" },
};

interface FormulaStep {
  id: string;
  nameLo: string;
  nameEn: string;
  formula: string;
  color: string;
  enabled: boolean;
}

interface MineralFormula {
  mineralValue: string;
  royaltyRate: number;
  additionalFeeRate: number;
  moistureFactor: number;
  unit: string;
  steps: FormulaStep[];
  concessionEnabled: boolean;
  concessionRate: number;
  priceSourceUrl?: string;
  // Optional CSS selector. When set, the Capture & OCR flow at
  // /resource-calculation/create screenshots only that element instead
  // of the full page — reduces OCR noise on busy sites (e.g. LME).
  priceSelector?: string;
  // Plausible market-price range. Capture & OCR uses this to grey-out
  // obvious misreads (e.g. OCR returns "9325" for Gold spot when the
  // real value is ~4500). Leave both empty to fall back to the defaults
  // baked into lib/formulaConfig.ts (MINERAL_PRICE_RANGE_DEFAULTS).
  priceMin?: number;
  priceMax?: number;
  // Pinned "target" price from the visual picker. Capture & OCR breaks
  // ties among in-range candidates by picking the one closest to this
  // anchor — so a one-time pick survives daily price drift.
  priceTargetValue?: number;
  // Fixed/official price — used as the default for ລາຄາຕະຫຼາດ on
  // /resource-calculation/create when the admin wants to pin a price
  // for a mineral that doesn't have a live feed (e.g. ເພັດ, potash).
  // Read-side: getOfficialPriceConfig in lib/formulaConfig.ts gates on
  // both fields; the calc page falls back to LME/Kitco/default when
  // these are absent so existing minerals stay unaffected.
  officialPriceEnabled?: boolean;
  officialPrice?: number;
  officialPriceSource?: string;
}

interface ConcessionConfig {
  rates: Record<string, number>;
  sampleArea: number;
}

interface FormulaConfig {
  [mineralValue: string]: MineralFormula;
}

interface FullConfig {
  formulas: FormulaConfig;
  concession: ConcessionConfig;
}

const DEFAULT_STEPS: FormulaStep[] = [
  {
    id: "moisture_deduction",
    nameLo: "ຫັກຄ່າຄວາມຊຸ່ມ",
    nameEn: "Moisture Deduction",
    formula: "marketPrice × moisture% × 0.5 / 100",
    color: "#dc2626",
    enabled: true,
  },
  {
    id: "price_after_moisture",
    nameLo: "ລາຄາຫຼັງຫັກຊຸ່ມ",
    nameEn: "Price After Moisture",
    formula: "marketPrice − moistureDeduction",
    color: "#2563eb",
    enabled: true,
  },
  {
    id: "actual_price",
    nameLo: "ລາຄາຄຳນວນຕົວຈິງ",
    nameEn: "Actual Price",
    formula: "(marketPrice − moistureDeduction) × quality%",
    color: "#059669",
    enabled: true,
  },
  {
    id: "sales_value",
    nameLo: "ມູນຄ່າຈຳໜ່າຍ",
    nameEn: "Sales Value",
    formula: "actualPrice × quantity",
    color: "#0ea5e9",
    enabled: true,
  },
  {
    id: "resource_fee",
    nameLo: "ລວມມູນຄ່າ",
    nameEn: "Resource Fee",
    formula: "salesValue × royaltyRate%",
    color: "#dc2626",
    enabled: true,
  },
];

function getDefaultFormula(m: ResourceMineral): MineralFormula {
  // Priority: DB-imported price (from `mineral_royalty_rates.default_price_usd`
  // seeded by scripts/migrate-add-mineral-default-prices.ts) > hardcoded
  // OFFICIAL_PRICE_DEFAULTS fallback. The DB source covers the full set of
  // documented fixed-price minerals (limestone, garnet, marble, pagodite,
  // quartz, beryl, gypsum, barite, kaolin, …); the fallback only kicks in
  // for environments where the migration hasn't run yet.
  const hardcoded = OFFICIAL_PRICE_DEFAULTS[m.value];
  const price = m.defaultPriceUsd ?? hardcoded?.price;
  const source = m.defaultPriceSource ?? hardcoded?.source;
  const hasPrice = price != null && price > 0;
  return {
    mineralValue: m.value,
    royaltyRate: m.rate,
    additionalFeeRate: getDefaultAdditionalFeeRate(m.value),
    moistureFactor: 0.5,
    unit: m.unit,
    steps: DEFAULT_STEPS.map((s) => ({ ...s })),
    concessionEnabled: true,
    concessionRate: DEFAULT_CONCESSION_RATES[m.category] ?? 3,
    officialPriceEnabled: hasPrice ? true : undefined,
    officialPrice: hasPrice ? price : undefined,
    officialPriceSource: hasPrice ? source : undefined,
  };
}

const DEFAULT_CONCESSION_RATES: Record<string, number> = {
  precious_stones: 15,
  semi_precious: 10,
  precious_metals: 20,
  base_metals: 8,
  iron_alloys: 6,
  rare_metals: 12,
  salt_chemical: 4,
  industrial: 5,
  earth_stone: 3,
  decorative: 4,
  coal: 5,
  oil_gas: 15,
  construction: 2,
};

function computePreview(
  mineralValue: string,
  formula: MineralFormula,
  samplePrice: number,
  sampleQuality: number,
  sampleMoisture: number,
  sampleQty: number,
) {
  const quantityUnit =
    formula.unit === "oz" ? "oz" : formula.unit === "g" ? "gram" : "ton";
  return calculateResourceFormula({
    mineralType: mineralValue,
    marketPrice: samplePrice,
    quality: sampleQuality,
    moisture: sampleMoisture,
    quantity: sampleQty,
    quantityUnit,
    rateOverride: getFormulaEffectiveRate(formula),
    moistureFactor: formula.moistureFactor,
  }).steps;
}

function getFormulaEffectiveRate(
  formula: Pick<MineralFormula, "royaltyRate" | "additionalFeeRate">,
): number {
  const royaltyRate = Number.isFinite(formula.royaltyRate)
    ? Math.max(0, formula.royaltyRate)
    : 0;
  const additionalFeeRate = Number.isFinite(formula.additionalFeeRate)
    ? Math.max(0, formula.additionalFeeRate)
    : 0;
  return Number((royaltyRate + additionalFeeRate).toFixed(4));
}

export function FormulaManagementPage() {
  const { language: lang } = useLanguage();
  const { toast } = useToast();

  // Load minerals from API including inactive ones (admin manages visibility here)
  const { data: dynamicMinerals, isLoading: ratesLoading } = useMineralRates({
    includeInactive: true,
  });
  const fallbackMinerals: MineralWithStatus[] = RESOURCE_MINERALS.map((m) => ({
    ...m,
    isActive: true,
    code: m.value,
  }));
  // Fall back to the static catalog when the API returns nothing. `??` only
  // catches null/undefined, so an empty array from an unseeded
  // `mineral_royalty_rates` table would otherwise render an empty page.
  const ALL_MINERALS: MineralWithStatus[] =
    dynamicMinerals && dynamicMinerals.length > 0
      ? dynamicMinerals
      : fallbackMinerals;

  // Toggle mutation for visibility
  const toggleVisibility = useToggleMineralVisibility();

  // Also load coal tiers + special conditions for new sections
  const { data: coalTiers = [] } = useCoalPriceTiers();
  const { data: specialConditions = [] } = useSpecialConditions();
  const [activeTab, setActiveTab] = useTabParam(FORMULA_TAB_SLUGS);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedMineral, setSelectedMineral] = useState<string | null>(null);
  const [formulas, setFormulas] = useState<FormulaConfig>({});
  const [hasChanges, setHasChanges] = useState(false);
  const [expandedMineral, setExpandedMineral] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [concessionRates, setConcessionRates] = useState<
    Record<string, number>
  >({ __global__: 5 });
  const [ironConfig, setIronConfig] = useState<IronOreConfig>({
    ranges: [],
    formulaDescription: "",
    updatedAt: "",
  });

  // ── Concession Fee Policy state ───────────────────────────────────
  const [policy, setPolicy] = useState<ConcessionFeePolicy>(
    DEFAULT_CONCESSION_FEE_POLICY,
  );
  const [policyDirty, setPolicyDirty] = useState(false);
  const [policySampleValue, setPolicySampleValue] = useState(1_000_000);
  const [policySampleStart, setPolicySampleStart] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 4); // 4 months ago → ~1 month overdue
    return d.toISOString().slice(0, 10);
  });

  useEffect(() => {
    getIronOreConfig().then(setIronConfig);
  }, []);

  // Load saved concession policy (falls back to defaults if endpoint
  // returns nothing or errors).
  useEffect(() => {
    fetch("/api/system-config/concession_fee_policy", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data === "object") {
          setPolicy({ ...DEFAULT_CONCESSION_FEE_POLICY, ...data });
        }
      })
      .catch(() => {
        // Network error — keep defaults. Non-fatal.
      });
  }, []);

  const policySaveMutation = useMutation({
    mutationFn: async (next: ConcessionFeePolicy) => {
      const payload = { ...next, updatedAt: new Date().toISOString() };
      await apiRequest(
        "PUT",
        "/api/system-config/concession_fee_policy",
        payload,
      );
      return payload;
    },
    onSuccess: (saved) => {
      setPolicy(saved);
      setPolicyDirty(false);
      queryClient.invalidateQueries({
        queryKey: ["/api/system-config", "concession_fee_policy"],
      });
      toast({
        variant: "success",
        title: t(L.saved, lang),
        description: t(L.savedDesc, lang),
      });
    },
    onError: (err: any) => {
      toast({
        title: t(L.errorTitle, lang),
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const updatePolicy = (patch: Partial<ConcessionFeePolicy>) => {
    setPolicy((prev) => ({ ...prev, ...patch }));
    setPolicyDirty(true);
  };

  const [samplePrice, setSamplePrice] = useState(2325.5);
  const [sampleQuality, setSampleQuality] = useState(65);
  const [sampleMoisture, setSampleMoisture] = useState(8);
  const [sampleQty, setSampleQty] = useState(100);
  const [sampleArea, setSampleArea] = useState(4533);

  const { data: savedConfig, isLoading } = useQuery<FormulaConfig>({
    queryKey: ["/api/system-config", "formula_config"],
    queryFn: async () => {
      const res = await fetch("/api/system-config/formula_config", { credentials: "include" });
      const data = await res.json();
      return data || {};
    },
  });

  useEffect(() => {
    if (savedConfig && Object.keys(savedConfig).length > 0) {
      const { __concession_rates__, ...mineralFormulas } = savedConfig as any;
      setFormulas(mineralFormulas);
      if (__concession_rates__) {
        setConcessionRates({
          ...DEFAULT_CONCESSION_RATES,
          ...__concession_rates__,
        });
      }
    }
  }, [savedConfig]);

  const saveMutation = useMutation({
    mutationFn: async (data: FormulaConfig) => {
      const payload = { ...data, __concession_rates__: concessionRates };
      await apiRequest("PUT", "/api/system-config/formula_config", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/system-config", "formula_config"],
      });
      setHasChanges(false);
      toast({ variant: "success", title: t(L.saved, lang), description: t(L.savedDesc, lang) });
    },
    onError: (err: any) => {
      toast({
        title: t(L.errorTitle, lang),
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const filteredMinerals = useMemo(() => {
    return ALL_MINERALS.filter((m) => {
      const matchSearch =
        !search ||
        m.labelLo.includes(search) ||
        normalizeSearchText(m.labelEn).includes(normalizeSearchText(search)) ||
        m.value.includes(normalizeSearchText(search));
      const matchCategory =
        categoryFilter === "all" || m.category === categoryFilter;
      return matchSearch && matchCategory;
    });
  }, [search, categoryFilter, ALL_MINERALS]);

  const getFormula = (mineralValue: string): MineralFormula => {
    const m = ALL_MINERALS.find((x) => x.value === mineralValue);
    const defaults = m
      ? getDefaultFormula(m)
      : getDefaultFormula(ALL_MINERALS[0]);
    if (formulas[mineralValue]) {
      return {
        ...defaults,
        ...formulas[mineralValue],
        additionalFeeRate:
          formulas[mineralValue].additionalFeeRate ??
          defaults.additionalFeeRate,
        concessionEnabled:
          formulas[mineralValue].concessionEnabled ??
          defaults.concessionEnabled,
        concessionRate:
          formulas[mineralValue].concessionRate ?? defaults.concessionRate,
      };
    }
    return defaults;
  };

  const updateFormula = (
    mineralValue: string,
    updates: Partial<MineralFormula>,
  ) => {
    setFormulas((prev) => {
      const existing = prev[mineralValue] || getFormula(mineralValue);
      return { ...prev, [mineralValue]: { ...existing, ...updates } };
    });
    setHasChanges(true);
  };

  const updateStep = (
    mineralValue: string,
    stepIndex: number,
    updates: Partial<FormulaStep>,
  ) => {
    const f = getFormula(mineralValue);
    const newSteps = f.steps.map((s, i) =>
      i === stepIndex ? { ...s, ...updates } : s,
    );
    updateFormula(mineralValue, { steps: newSteps });
  };

  const addStep = (mineralValue: string) => {
    const f = getFormula(mineralValue);
    const newStep: FormulaStep = {
      id: `custom_${Date.now()}`,
      nameLo: "ຂັ້ນຕອນໃໝ່",
      nameEn: "New Step",
      formula: "",
      color: "#6b7280",
      enabled: true,
    };
    updateFormula(mineralValue, { steps: [...f.steps, newStep] });
  };

  const removeStep = (mineralValue: string, stepIndex: number) => {
    const f = getFormula(mineralValue);
    updateFormula(mineralValue, {
      steps: f.steps.filter((_, i) => i !== stepIndex),
    });
  };

  const updateConcessionRate = (category: string, rate: number) => {
    setConcessionRates((prev) => ({ ...prev, [category]: rate }));
    setHasChanges(true);
  };

  const copyFormula = (from: string, to: string) => {
    const source = getFormula(from);
    const target = ALL_MINERALS.find((m) => m.value === to);
    if (!target) return;
    updateFormula(to, {
      steps: source.steps.map((s) => ({ ...s })),
      moistureFactor: source.moistureFactor,
    });
  };

  const resetFormula = (mineralValue: string) => {
    const m = ALL_MINERALS.find((x) => x.value === mineralValue);
    if (!m) return;
    setFormulas((prev) => {
      const next = { ...prev };
      delete next[mineralValue];
      return next;
    });
    setHasChanges(true);
  };

  const currentFormula = selectedMineral ? getFormula(selectedMineral) : null;
  const currentMineral = selectedMineral
    ? ALL_MINERALS.find((m) => m.value === selectedMineral)
    : null;

  if (isLoading) {
    return (
      <div className="pt-[64px] min-h-screen bg-[#f8f9fc] dark:bg-[#0f1117] flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="pt-[64px] min-h-screen bg-[#f8f9fc] dark:bg-[#0f1117]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0f1117]/95 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#4f46e5] flex items-center justify-center">
              <CalculatorIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1
                className="text-lg font-bold text-gray-900 dark:text-white "
                data-testid="text-page-title"
              >
                {t(L.pageTitle, lang)}
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 ">
                {t(L.pageDesc, lang)}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => {
              if (activeTab === "concession-policy") {
                policySaveMutation.mutate(policy);
              } else {
                saveMutation.mutate(formulas);
              }
            }}
            disabled={
              activeTab === "concession-policy"
                ? !policyDirty || policySaveMutation.isPending
                : !hasChanges || saveMutation.isPending
            }
            className="gap-1.5 text-xs bg-[#4f46e5] hover:bg-[#4338ca]"
            data-testid="button-save-formulas"
          >
            <SaveIcon className="w-3.5 h-3.5" />
            {(
              activeTab === "concession-policy"
                ? policySaveMutation.isPending
                : saveMutation.isPending
            )
              ? t(L.saving, lang)
              : t(L.save, lang)}
          </Button>
        </div>
      </div>
      <div className="px-6 py-6">
        <div className="flex gap-1 mb-4 bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-1">
          <button
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === "resource" ? "bg-[#4f46e5] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
            onClick={() => setActiveTab("resource")}
            data-testid="tab-resource"
          >
            <CalculatorIcon className="w-4 h-4" />
            {t(L.tabResource, lang)}
          </button>
          <button
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === "concession" ? "bg-[#059669] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
            onClick={() => setActiveTab("concession")}
            data-testid="tab-concession"
          >
            <LandmarkIcon className="w-4 h-4" />
            {t(L.tabConcession, lang)}
          </button>
          <button
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === "concession-policy" ? "bg-[#dc2626] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
            onClick={() => setActiveTab("concession-policy")}
            data-testid="tab-concession-policy"
          >
            <InfoIcon className="w-4 h-4" />
            {t(L.tabConcessionPolicy, lang)}
          </button>
          <button
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === "iron-ore" ? "bg-[#d97706] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
            onClick={() => setActiveTab("iron-ore")}
            data-testid="tab-iron-ore"
          >
            <CalculatorIcon className="w-4 h-4" />
            {t(L.tabIronOre, lang)}
          </button>
          <button
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === "coal-tier" ? "bg-[#7c3aed] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
            onClick={() => setActiveTab("coal-tier")}
            data-testid="tab-coal-tier"
          >
            <CalculatorIcon className="w-4 h-4" />
            {t(L.tabCoalTier, lang)}
          </button>
          <button
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === "special-conditions" ? "bg-[#0ea5e9] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
            onClick={() => setActiveTab("special-conditions")}
            data-testid="tab-special-conditions"
          >
            <InfoIcon className="w-4 h-4" />
            {t(L.tabSpecialConditions, lang)}
          </button>
        </div>

        {activeTab === "resource" ? (
          <div className="flex gap-5">
            <div className="w-[320px] flex-shrink-0">
              <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] overflow-hidden">
                <div className="p-3 border-b border-gray-100 dark:border-[#2d3348]">
                  <div className="relative mb-2">
                    <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t(L.searchPlaceholder, lang)}
                      className="pl-8 h-8 text-xs"
                      data-testid="input-search-mineral"
                    />
                  </div>
                  <Select
                    value={categoryFilter}
                    onValueChange={setCategoryFilter}
                  >
                    <SelectTrigger
                      className="h-8 text-xs"
                      data-testid="select-category"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {t(L.allCategories, lang)}
                      </SelectItem>
                      {MINERAL_CATEGORIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {lang === "en" ? c.en : c.lo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="max-h-[calc(100vh-280px)] overflow-y-auto">
                  {MINERAL_CATEGORIES.filter(
                    (c) =>
                      categoryFilter === "all" || c.value === categoryFilter,
                  ).map((cat) => {
                    const minerals = filteredMinerals.filter(
                      (m) => m.category === cat.value,
                    );
                    if (minerals.length === 0) return null;
                    const isExpanded =
                      expandedMineral === cat.value || categoryFilter !== "all";
                    return (
                      <div key={cat.value}>
                        <button
                          className="flex items-center gap-1.5 w-full px-3 py-2 text-left border-b border-gray-50 dark:border-[#2d3348] hover:bg-gray-50 dark:hover:bg-[#16192a]"
                          onClick={() =>
                            setExpandedMineral(
                              isExpanded && categoryFilter === "all"
                                ? null
                                : cat.value,
                            )
                          }
                          data-testid={`cat-toggle-${cat.value}`}
                        >
                          {isExpanded ? (
                            <ChevronDownIcon className="w-3.5 h-3.5 text-gray-400" />
                          ) : (
                            <ChevronRightIcon className="w-3.5 h-3.5 text-gray-400" />
                          )}
                          <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex-1 ">
                            {lang === "en" ? cat.en : cat.lo}
                          </span>
                          <Badge
                            variant="secondary"
                            className="text-[9px] px-1.5 py-0"
                          >
                            {minerals.length}
                          </Badge>
                        </button>
                        {isExpanded &&
                          minerals.map((m) => {
                            const isSelected = selectedMineral === m.value;
                            const hasCustom = !!formulas[m.value];
                            const isVisibilityActive = m.isActive !== false;
                            const formula = getFormula(m.value);
                            const effectiveRate =
                              getFormulaEffectiveRate(formula);
                            return (
                              <div
                                key={m.value}
                                className={`flex items-stretch w-full transition-colors ${isSelected ? "bg-[#f0eeff] dark:bg-[#312e5f]" : "hover:bg-gray-50 dark:hover:bg-[#16192a]"}`}
                                data-testid={`mineral-row-${m.value}`}
                              >
                                <button
                                  className="flex items-center gap-2 flex-1 min-w-0 px-4 py-2 text-left"
                                  onClick={() => setSelectedMineral(m.value)}
                                  data-testid={`mineral-${m.value}`}
                                >
                                  <div className="flex-1 min-w-0">
                                    <div
                                      className={`text-xs font-medium truncate ${isSelected ? "text-[#4f46e5]" : isVisibilityActive ? "text-gray-700 dark:text-gray-300" : "text-gray-400 line-through"}`}
                                    >
                                      {lang === "en" ? m.labelEn : m.labelLo}
                                    </div>
                                    <div className="text-[10px] text-gray-400">
                                      {formula.royaltyRate}% +{" "}
                                      {formula.additionalFeeRate}% ={" "}
                                      {effectiveRate}% | {m.unit}
                                    </div>
                                  </div>
                                  {hasCustom && (
                                    <Badge className="text-[8px] px-1 py-0 bg-[#4f46e5]/10 text-[#4f46e5] border-0">
                                      Custom
                                    </Badge>
                                  )}
                                </button>
                                <div
                                  className="flex items-center pr-3"
                                  title={
                                    isVisibilityActive
                                      ? lang === "lo"
                                        ? "ເຫັນໃນລາຍການເລືອກ"
                                        : "Visible in dropdown"
                                      : lang === "lo"
                                      ? "ເຊື່ອງຈາກລາຍການເລືອກ"
                                      : "Hidden from dropdown"
                                  }
                                >
                                  <Switch
                                    checked={isVisibilityActive}
                                    onCheckedChange={(checked) => {
                                      if (!m.code) return;
                                      toggleVisibility.mutate(
                                        { code: m.code, isActive: checked },
                                        {
                                          onError: (err: any) =>
                                            toast({
                                              title: t(L.errorTitle, lang),
                                              description: err?.message ?? "Update failed",
                                              variant: "destructive",
                                            }),
                                        },
                                      );
                                    }}
                                    disabled={toggleVisibility.isPending}
                                    data-testid={`toggle-${m.value}`}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              {!selectedMineral ? (
                <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-12 text-center">
                  <CalculatorIcon className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-sm text-gray-400 ">
                    {t(L.noFormula, lang)}
                  </p>
                  <p className="text-xs text-gray-300 mt-1 ">
                    {lang === "lo"
                      ? "ເລືອກແຮ່ທາດຈາກລາຍການຊ້າຍ"
                      : "Select a mineral from the list"}
                  </p>
                </div>
              ) : currentFormula && currentMineral ? (
                <div className="space-y-4">
                  <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2
                          className="text-base font-bold text-gray-900 dark:text-white "
                          data-testid="text-mineral-name"
                        >
                          {lang === "en"
                            ? currentMineral.labelEn
                            : currentMineral.labelLo}
                        </h2>
                        <p className="text-xs text-gray-400">
                          {lang === "en"
                            ? currentMineral.labelLo
                            : currentMineral.labelEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[11px] h-7 gap-1"
                          onClick={() => resetFormula(selectedMineral)}
                          data-testid="button-reset-formula"
                        >
                          <RotateCcwIcon className="w-3 h-3" />
                          {t(L.resetDefault, lang)}
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
                      <div>
                        <Label className="text-[11px] text-gray-500 ">
                          {t(L.royaltyRate, lang)} (%)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={currentFormula.royaltyRate}
                          onChange={(e) =>
                            updateFormula(selectedMineral, {
                              royaltyRate: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="mt-1 text-sm h-9"
                          data-testid="input-royalty-rate"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-gray-500 ">
                          {t(L.additionalFeeRate, lang)} (%)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={currentFormula.additionalFeeRate}
                          onChange={(e) =>
                            updateFormula(selectedMineral, {
                              additionalFeeRate:
                                parseFloat(e.target.value) || 0,
                            })
                          }
                          className="mt-1 text-sm h-9"
                          data-testid="input-additional-fee-rate"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-gray-500 ">
                          {t(L.effectiveResourceRate, lang)} (%)
                        </Label>
                        <div
                          className="mt-1 h-9 rounded-md border border-gray-200 dark:border-[#2d3348] bg-gray-50 dark:bg-[#0f1117] px-3 flex items-center text-sm font-semibold text-gray-800 dark:text-gray-100"
                          data-testid="text-effective-resource-rate"
                        >
                          {getFormulaEffectiveRate(currentFormula)}%
                        </div>
                      </div>
                      <div>
                        <Label className="text-[11px] text-gray-500 ">
                          {t(L.moistureFactor, lang)}
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={1}
                          step={0.05}
                          value={currentFormula.moistureFactor}
                          onChange={(e) =>
                            updateFormula(selectedMineral, {
                              moistureFactor: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="mt-1 text-sm h-9"
                          data-testid="input-moisture-factor"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-gray-500 ">
                          {t(L.unit, lang)}
                        </Label>
                        <Input
                          value={currentFormula.unit}
                          onChange={(e) =>
                            updateFormula(selectedMineral, {
                              unit: e.target.value,
                            })
                          }
                          className="mt-1 text-sm h-9"
                          data-testid="input-unit"
                        />
                      </div>
                    </div>

                    {/* Fixed price block — admin pins a USD value that
                        will pre-fill ລາຄາຕະຫຼາດ on the calc page when
                        enabled. Sits above the URL block because price
                        is the primary signal; the URL is a secondary
                        affordance to refresh against a live source. */}
                    <div className="mb-4 rounded-lg border border-gray-100 dark:border-[#2d3348] p-3">
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-[11px] text-gray-500">
                          {t(L.officialPriceEnabled, lang)}
                        </Label>
                        <Switch
                          checked={!!currentFormula.officialPriceEnabled}
                          onCheckedChange={(v) =>
                            updateFormula(selectedMineral, {
                              officialPriceEnabled: v,
                            })
                          }
                          data-testid="switch-official-price-enabled"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                        <div>
                          <Label className="text-[11px] text-gray-500">
                            {t(L.officialPrice, lang)}
                          </Label>
                          <NumberInput
                            value={
                              currentFormula.officialPrice != null
                                ? String(currentFormula.officialPrice)
                                : ""
                            }
                            onChange={(raw) => {
                              const parsed =
                                raw === "" ? undefined : Number(raw);
                              // Auto-enable the toggle when a usable
                              // price is entered, but only if the admin
                              // hasn't explicitly turned it off. This
                              // saves a click and matches admin intent —
                              // typing a price means "use this price".
                              const shouldAutoEnable =
                                parsed != null &&
                                parsed > 0 &&
                                currentFormula.officialPriceEnabled !== true;
                              updateFormula(selectedMineral, {
                                officialPrice: parsed,
                                ...(shouldAutoEnable
                                  ? { officialPriceEnabled: true }
                                  : {}),
                              });
                            }}
                            allowDecimals
                            decimalPlaces={2}
                            placeholder="0.00"
                            className="mt-1 text-sm h-9 w-full px-3 rounded-md border border-input bg-background"
                            data-testid="input-official-price"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-gray-500">
                            {t(L.officialPriceSource, lang)}
                          </Label>
                          <Input
                            value={currentFormula.officialPriceSource ?? ""}
                            onChange={(e) =>
                              updateFormula(selectedMineral, {
                                officialPriceSource: e.target.value,
                              })
                            }
                            placeholder="ກະຊວງການເງິນ"
                            className="mt-1 text-sm h-9"
                            data-testid="input-official-price-source"
                          />
                        </div>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2">
                        {t(L.officialPriceHint, lang)}
                      </p>
                    </div>

                    <div className="mb-4">
                      <Label className="text-[11px] text-gray-500">
                        {t(L.pricePreset, lang)}
                      </Label>
                      {(() => {
                        const matched = findPresetByConfig(
                          currentFormula.priceSourceUrl,
                          currentFormula.priceSelector,
                        );
                        const currentValue = matched?.id ?? CUSTOM_PRESET_ID;
                        return (
                          <Select
                            value={currentValue}
                            onValueChange={(value) => {
                              if (value === CUSTOM_PRESET_ID) return;
                              const preset = PRICE_PRESETS.find(
                                (p) => p.id === value,
                              );
                              if (!preset) return;
                              updateFormula(selectedMineral, {
                                priceSourceUrl: preset.url,
                                priceSelector: preset.selector ?? "",
                              });
                            }}
                          >
                            <SelectTrigger
                              className="mt-1 text-sm h-9"
                              data-testid="select-price-preset"
                            >
                              <SelectValue
                                placeholder={t(L.pricePresetCustom, lang)}
                              />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={CUSTOM_PRESET_ID}>
                                {t(L.pricePresetCustom, lang)}
                              </SelectItem>
                              {PRICE_PRESETS.map((p) => {
                                const isSuggested =
                                  !p.mineralHints ||
                                  p.mineralHints.includes(selectedMineral);
                                return (
                                  <SelectItem
                                    key={p.id}
                                    value={p.id}
                                    data-testid={`preset-option-${p.id}`}
                                  >
                                    <span className="flex items-center gap-2">
                                      <span>{t(p.label, lang)}</span>
                                      {isSuggested && (
                                        <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                          ✓
                                        </span>
                                      )}
                                    </span>
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        );
                      })()}
                      <p className="text-[10px] text-gray-400 mt-1">
                        {t(L.pricePresetHint, lang)}
                      </p>
                    </div>

                    <div className="mb-4">
                      <Label className="text-[11px] text-gray-500">
                        {t(L.priceSourceUrl, lang)}
                      </Label>
                      <div className="flex items-center gap-2 mt-1">
                        <LinkIcon className="w-4 h-4 text-gray-400 shrink-0" />
                        <Input
                          type="url"
                          value={currentFormula.priceSourceUrl ?? ""}
                          onChange={(e) =>
                            updateFormula(selectedMineral, {
                              priceSourceUrl: e.target.value,
                            })
                          }
                          placeholder="https://www.lme.com"
                          className="flex-1 text-sm h-9"
                          data-testid="input-price-source-url"
                        />
                        {currentFormula.priceSourceUrl?.trim() && (
                          <a
                            href={currentFormula.priceSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#4f46e5] hover:underline text-xs shrink-0"
                          >
                            {t(L.ironOreOpen, lang)}
                          </a>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {t(L.priceSourceUrlHint, lang)}
                      </p>
                    </div>

                    <div className="mb-4">
                      <Label className="text-[11px] text-gray-500">
                        {t(L.priceSelector, lang)}
                      </Label>
                      <Input
                        value={currentFormula.priceSelector ?? ""}
                        onChange={(e) =>
                          updateFormula(selectedMineral, {
                            priceSelector: e.target.value,
                          })
                        }
                        placeholder=".summary-price, #price-value"
                        className="mt-1 text-sm h-9 font-mono"
                        data-testid="input-price-selector"
                      />
                      <p className="text-[10px] text-gray-400 mt-1">
                        {t(L.priceSelectorHint, lang)}
                      </p>
                    </div>

                    <div className="mb-4">
                      <Label className="text-[11px] text-gray-500">
                        {t(L.priceTargetLabel, lang)}
                      </Label>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 flex items-center gap-2 px-3 py-1.5 h-9 rounded-md border border-gray-200 dark:border-[#2d3348] bg-gray-50 dark:bg-[#0f1117]">
                          {currentFormula.priceTargetValue != null &&
                          currentFormula.priceTargetValue > 0 ? (
                            <>
                              <span className="text-base" aria-hidden="true">
                                📌
                              </span>
                              <span className="text-sm font-semibold tabular-nums text-[#1e293b] dark:text-white">
                                {currentFormula.priceTargetValue.toLocaleString()}
                              </span>
                            </>
                          ) : (
                            <span className="text-xs text-gray-400 italic">
                              ຍັງບໍ່ໄດ້ປັກໝຸດ
                            </span>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPickerOpen(true)}
                          disabled={!currentFormula.priceSourceUrl?.trim()}
                          className="h-9 gap-1.5 text-xs whitespace-nowrap"
                          data-testid="button-open-target-picker"
                        >
                          <TargetIcon className="w-3.5 h-3.5" />
                          {t(L.pickFromScreenshot, lang)}
                        </Button>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {t(L.priceTargetHint, lang)}
                      </p>
                    </div>

                    <PriceTargetPickerDialog
                      open={pickerOpen}
                      onOpenChange={setPickerOpen}
                      url={currentFormula.priceSourceUrl ?? ""}
                      selector={currentFormula.priceSelector}
                      currentTarget={currentFormula.priceTargetValue ?? null}
                      mineralLabel={
                        RESOURCE_MINERALS.find(
                          (m) => m.value === selectedMineral,
                        )?.labelLo
                      }
                      onPick={(value) => {
                        updateFormula(selectedMineral, {
                          // 0 from the "Clear target" button → strip the
                          // target so getPriceTargetValue() returns null
                          // and Capture & OCR falls back to first-in-range.
                          priceTargetValue: value > 0 ? value : undefined,
                        });
                      }}
                    />

                    <div className="mb-4">
                      <Label className="text-[11px] text-gray-500">
                        {t(L.priceRange, lang)}
                      </Label>
                      <div className="flex items-center gap-2 mt-1">
                        <Input
                          type="number"
                          inputMode="decimal"
                          value={
                            currentFormula.priceMin != null
                              ? String(currentFormula.priceMin)
                              : ""
                          }
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const parsed = raw === "" ? undefined : Number(raw);
                            updateFormula(selectedMineral, {
                              priceMin:
                                parsed != null && Number.isFinite(parsed)
                                  ? parsed
                                  : undefined,
                            });
                          }}
                          placeholder={t(L.priceRangeMinPlaceholder, lang)}
                          className="flex-1 text-sm h-9 tabular-nums"
                          data-testid="input-price-min"
                        />
                        <span className="text-gray-400 text-sm">—</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          value={
                            currentFormula.priceMax != null
                              ? String(currentFormula.priceMax)
                              : ""
                          }
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const parsed = raw === "" ? undefined : Number(raw);
                            updateFormula(selectedMineral, {
                              priceMax:
                                parsed != null && Number.isFinite(parsed)
                                  ? parsed
                                  : undefined,
                            });
                          }}
                          placeholder={t(L.priceRangeMaxPlaceholder, lang)}
                          className="flex-1 text-sm h-9 tabular-nums"
                          data-testid="input-price-max"
                        />
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {t(L.priceRangeHint, lang)}
                      </p>
                    </div>

                    <div className="border-t border-gray-100 dark:border-[#2d3348] pt-3">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider ">
                          {t(L.formulaSteps, lang)}
                        </h3>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[11px] h-7 gap-1"
                          onClick={() => addStep(selectedMineral)}
                          data-testid="button-add-step"
                        >
                          <PlusIcon className="w-3 h-3" />
                          {t(L.addStep, lang)}
                        </Button>
                      </div>

                      <div className="space-y-2">
                        {currentFormula.steps.map((step, idx) => (
                          <div
                            key={step.id}
                            className={`border rounded-lg p-3 ${step.enabled ? "border-gray-200 dark:border-[#2d3348] bg-white dark:bg-[#12141f]" : "border-gray-100 dark:border-[#1e2235] bg-gray-50 dark:bg-[#0f1117] opacity-60"}`}
                            data-testid={`step-${step.id}`}
                          >
                            <div className="flex items-center gap-2 mb-2">
                              <GripVerticalIcon className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" />
                              <Badge
                                variant="outline"
                                className="text-[9px] px-1.5 py-0"
                              >
                                #{idx + 1}
                              </Badge>
                              <div className="flex-1 flex items-center gap-2">
                                <input
                                  type="color"
                                  value={step.color}
                                  onChange={(e) =>
                                    updateStep(selectedMineral, idx, {
                                      color: e.target.value,
                                    })
                                  }
                                  className="w-5 h-5 rounded border-0 cursor-pointer"
                                />
                                <Input
                                  value={
                                    lang === "en" ? step.nameEn : step.nameLo
                                  }
                                  onChange={(e) =>
                                    updateStep(
                                      selectedMineral,
                                      idx,
                                      lang === "en"
                                        ? { nameEn: e.target.value }
                                        : { nameLo: e.target.value },
                                    )
                                  }
                                  className="h-7 text-xs flex-1"
                                  data-testid={`input-step-name-${idx}`}
                                />
                              </div>
                              <Switch
                                checked={step.enabled}
                                onCheckedChange={(v) =>
                                  updateStep(selectedMineral, idx, {
                                    enabled: v,
                                  })
                                }
                                data-testid={`switch-step-${idx}`}
                              />
                              {idx >= 6 && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="w-7 h-7 text-red-400"
                                  onClick={() =>
                                    removeStep(selectedMineral, idx)
                                  }
                                  data-testid={`button-remove-step-${idx}`}
                                >
                                  <Trash2Icon className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                            <div className="pl-6">
                              <Label className="text-[10px] text-gray-400">
                                {t(L.stepFormula, lang)}
                              </Label>
                              <Input
                                value={step.formula}
                                onChange={(e) =>
                                  updateStep(selectedMineral, idx, {
                                    formula: e.target.value,
                                  })
                                }
                                className="h-7 text-xs font-mono mt-0.5"
                                data-testid={`input-step-formula-${idx}`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <InfoIcon className="w-4 h-4 text-[#4f46e5]" />
                      <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider ">
                        {t(L.preview, lang)}
                      </h3>
                    </div>

                    <div className="grid grid-cols-4 gap-2 mb-4">
                      <div>
                        <Label className="text-[10px] text-gray-400">
                          {lang === "lo" ? "ລາຄາ ($)" : "Price ($)"}
                        </Label>
                        <NumberInput
                          value={samplePrice}
                          onChange={(v) => setSamplePrice(parseFloat(v) || 0)}
                          className="flex h-7 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring mt-0.5"
                          data-testid="input-sample-price"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] text-gray-400">
                          {lang === "lo" ? "ຄຸນນະພາບ (%)" : "Quality (%)"}
                        </Label>
                        <Input
                          type="number"
                          value={sampleQuality}
                          onChange={(e) =>
                            setSampleQuality(parseFloat(e.target.value) || 0)
                          }
                          className="h-7 text-xs mt-0.5"
                          data-testid="input-sample-quality"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] text-gray-400">
                          {lang === "lo" ? "ຄວາມຊຸ່ມ (%)" : "Moisture (%)"}
                        </Label>
                        <Input
                          type="number"
                          value={sampleMoisture}
                          onChange={(e) =>
                            setSampleMoisture(parseFloat(e.target.value) || 0)
                          }
                          className="h-7 text-xs mt-0.5"
                          data-testid="input-sample-moisture"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] text-gray-400">
                          {lang === "lo" ? "ປະລິມານ" : "Quantity"} (
                          {currentFormula.unit})
                        </Label>
                        <NumberInput
                          value={sampleQty}
                          onChange={(v) => setSampleQty(parseFloat(v) || 0)}
                          className="flex h-7 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring mt-0.5"
                          data-testid="input-sample-qty"
                        />
                      </div>
                    </div>

                    <div className="bg-[#f8f9fc] dark:bg-[#0f1117] rounded-lg p-4 border border-gray-100 dark:border-[#2d3348]">
                      <div className="text-sm font-bold text-gray-800 dark:text-gray-200 mb-3 ">
                        {lang === "lo" ? "ສູດຄຳນວນ" : "Formula"} —{" "}
                        {lang === "en"
                          ? currentMineral.labelEn
                          : currentMineral.labelLo}
                      </div>
                      <div className="space-y-2">
                        {computePreview(
                          currentMineral.value,
                          currentFormula,
                          samplePrice,
                          sampleQuality,
                          sampleMoisture,
                          sampleQty,
                        ).map((row, idx) => {
                          const configuredStep = currentFormula.steps.find(
                            (s) => s.id === row.id,
                          );
                          if (configuredStep && !configuredStep.enabled)
                            return null;
                          return (
                            <div
                              key={idx}
                              className="flex items-baseline gap-2 text-sm "
                            >
                              <span className="text-gray-600 dark:text-gray-400 min-w-[160px]">
                                {lang === "en" ? row.nameEn : row.nameLo}:
                              </span>
                              <span className="text-gray-500 dark:text-gray-400 font-mono text-xs">
                                {row.calc}
                              </span>
                              <span className="text-gray-400 mx-1">=</span>
                              <span
                                className="font-semibold font-mono"
                                style={{ color: row.color }}
                                data-testid={`preview-result-${idx}`}
                              >
                                {row.result}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-gray-400 mt-3 italic">
                        {t(L.pricingNote, lang)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : activeTab === "concession" ? (
          <div className="max-w-[600px] mx-auto space-y-4">
            <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-6">
              <div className="flex items-center gap-2 mb-1">
                <LandmarkIcon className="w-5 h-5 text-[#059669]" />
                <h2 className="text-base font-bold text-gray-900 dark:text-white ">
                  {t(L.tabConcession, lang)}
                </h2>
              </div>
              <p className="text-xs text-gray-400 mb-5 ">
                {t(L.concessionFormulaDesc, lang)}
              </p>

              <div className="grid grid-cols-2 gap-4 mb-5">
                <div>
                  <Label className="text-[11px] text-gray-500 ">
                    {t(L.concessionRate, lang)}
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.5}
                    value={concessionRates["__global__"] ?? 5}
                    onChange={(e) =>
                      updateConcessionRate(
                        "__global__",
                        parseFloat(e.target.value) || 0,
                      )
                    }
                    className="mt-1 text-lg h-12 font-semibold"
                    data-testid="input-concession-rate-global"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500 ">
                    {t(L.concessionArea, lang)}
                  </Label>
                  <NumberInput
                    value={sampleArea}
                    onChange={(v) => setSampleArea(parseFloat(v) || 0)}
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring mt-1 text-lg h-12"
                    data-testid="input-concession-sample-area"
                  />
                </div>
              </div>

              <div className="bg-[#f0fdf4] dark:bg-[#0f1f17] rounded-lg p-5 border border-[#bbf7d0] dark:border-[#14532d]">
                <div className="flex items-center gap-2 mb-4">
                  <InfoIcon className="w-4 h-4 text-[#059669]" />
                  <h3 className="text-xs font-semibold text-[#059669] uppercase tracking-wider ">
                    {t(L.concessionPreview, lang)}
                  </h3>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm ">
                    <span className="text-gray-600 dark:text-gray-400">
                      {lang === "lo" ? "ເນື້ອທີ່ສຳປະທານ" : "Concession Area"}
                    </span>
                    <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                      {sampleArea.toLocaleString()} ha
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm ">
                    <span className="text-gray-600 dark:text-gray-400">
                      {t(L.concessionRate, lang)}
                    </span>
                    <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                      ${concessionRates["__global__"] ?? 5} /ha
                    </span>
                  </div>
                  <div className="border-t border-[#bbf7d0] dark:border-[#14532d] my-2" />
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-300 ">
                      {t(L.concessionTotal, lang)}
                    </span>
                    <span
                      className="text-xl font-bold font-mono text-[#059669]"
                      data-testid="preview-concession-total"
                    >
                      $
                      {(
                        sampleArea * (concessionRates["__global__"] ?? 5)
                      ).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="text-center">
                    <span className="font-mono text-xs text-gray-500 dark:text-gray-400">
                      {sampleArea.toLocaleString()} ha x $
                      {concessionRates["__global__"] ?? 5}/ha = $
                      {(
                        sampleArea * (concessionRates["__global__"] ?? 5)
                      ).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === "concession-policy" ? (
          <div className="max-w-[760px] mx-auto space-y-4">
            <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-6">
              <div className="flex items-center gap-2 mb-1">
                <LandmarkIcon className="w-5 h-5 text-[#dc2626]" />
                <h2 className="text-base font-bold text-gray-900 dark:text-white ">
                  {t(L.policyTitle, lang)}
                </h2>
              </div>
              <p className="text-xs text-gray-400 mb-5 ">
                {t(L.policyDesc, lang)}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyLeadMonths, lang)}
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={policy.noticeLeadMonths}
                    onChange={(e) =>
                      updatePolicy({
                        noticeLeadMonths: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="mt-1 h-10 text-sm"
                    data-testid="input-policy-lead-months"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyPenaltyRate, lang)}
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    value={policy.penaltyRatePctPerMonth}
                    onChange={(e) =>
                      updatePolicy({
                        penaltyRatePctPerMonth:
                          parseFloat(e.target.value) || 0,
                      })
                    }
                    className="mt-1 h-10 text-sm"
                    data-testid="input-policy-penalty-rate"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyPenaltyBase, lang)}
                  </Label>
                  <Select
                    value={policy.penaltyBase}
                    onValueChange={(v) =>
                      updatePolicy({
                        penaltyBase: v as ConcessionFeePolicy["penaltyBase"],
                      })
                    }
                  >
                    <SelectTrigger
                      className="mt-1 h-10 text-sm"
                      data-testid="select-policy-base"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="total">
                        {t(L.policyBaseTotal, lang)}
                      </SelectItem>
                      <SelectItem value="outstanding">
                        {t(L.policyBaseOutstanding, lang)}
                      </SelectItem>
                      <SelectItem value="annual">
                        {t(L.policyBaseAnnual, lang)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyPenaltyStart, lang)}
                  </Label>
                  <Select
                    value={policy.penaltyStartFrom}
                    onValueChange={(v) =>
                      updatePolicy({
                        penaltyStartFrom:
                          v as ConcessionFeePolicy["penaltyStartFrom"],
                      })
                    }
                  >
                    <SelectTrigger
                      className="mt-1 h-10 text-sm"
                      data-testid="select-policy-start"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contract_start">
                        {t(L.policyStartContract, lang)}
                      </SelectItem>
                      <SelectItem value="due_date">
                        {t(L.policyStartDue, lang)}
                      </SelectItem>
                      <SelectItem value="due_date_plus">
                        {t(L.policyStartDuePlus, lang)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyMonthBasis, lang)}
                  </Label>
                  <Select
                    value={policy.penaltyMonthBasis}
                    onValueChange={(v) =>
                      updatePolicy({
                        penaltyMonthBasis:
                          v as ConcessionFeePolicy["penaltyMonthBasis"],
                      })
                    }
                  >
                    <SelectTrigger
                      className="mt-1 h-10 text-sm"
                      data-testid="select-policy-basis"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30days">
                        {t(L.policyBasis30, lang)}
                      </SelectItem>
                      <SelectItem value="calendar">
                        {t(L.policyBasisCalendar, lang)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyExchangeRate, lang)}
                  </Label>
                  <NumberInput
                    value={policy.usdToLakRate}
                    onChange={(v) =>
                      updatePolicy({
                        usdToLakRate: parseFloat(v) || 0,
                      })
                    }
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring mt-1 h-10 text-sm"
                    data-testid="input-policy-fx"
                  />
                </div>
              </div>

              <div className="mt-5 pt-5 border-t border-gray-100 dark:border-[#2d3348]">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {t(L.policyCapEnabled, lang)}
                  </Label>
                  <Switch
                    checked={policy.penaltyCapEnabled}
                    onCheckedChange={(v) =>
                      updatePolicy({ penaltyCapEnabled: v })
                    }
                    data-testid="switch-policy-cap"
                  />
                </div>
                {policy.penaltyCapEnabled && (
                  <div className="mt-3">
                    <Label className="text-[11px] text-gray-500">
                      {t(L.policyCapPct, lang)}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      value={policy.penaltyCapPct}
                      onChange={(e) =>
                        updatePolicy({
                          penaltyCapPct: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="mt-1 h-10 text-sm"
                      data-testid="input-policy-cap-pct"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Preview ─────────────────────────────────────── */}
            <div className="bg-[#fef2f2] dark:bg-[#2a0f10] rounded-xl border border-[#fca5a5] dark:border-[#7f1d1d] p-5">
              <div className="flex items-center gap-2 mb-4">
                <InfoIcon className="w-4 h-4 text-[#dc2626]" />
                <h3 className="text-xs font-semibold text-[#dc2626] uppercase tracking-wider">
                  {t(L.policyPreview, lang)}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyPreviewContract, lang)}
                  </Label>
                  <Input
                    type="date"
                    value={policySampleStart}
                    onChange={(e) => setPolicySampleStart(e.target.value)}
                    className="mt-1 h-9 text-sm"
                    data-testid="input-policy-sample-start"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-gray-500">
                    {t(L.policyPreviewValue, lang)}
                  </Label>
                  <NumberInput
                    value={policySampleValue}
                    onChange={(v) =>
                      setPolicySampleValue(parseFloat(v) || 0)
                    }
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring mt-1 h-9 text-sm"
                    data-testid="input-policy-sample-value"
                  />
                </div>
              </div>
              {(() => {
                const due = computeDueDate(
                  policySampleStart,
                  policy.noticeLeadMonths,
                );
                const r = computePenaltyUSD({
                  contractStart: policySampleStart,
                  totalValueUSD: policySampleValue,
                  policy,
                });
                const lak = r.penaltyUSD * policy.usdToLakRate;
                return (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">
                        {t(L.policyPreviewDue, lang)}
                      </span>
                      <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                        {due.toISOString().slice(0, 10)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">
                        {t(L.policyPreviewMonths, lang)}
                      </span>
                      <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                        {r.monthsLate.toFixed(2)}
                      </span>
                    </div>
                    <div className="border-t border-[#fca5a5] dark:border-[#7f1d1d] my-2" />
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                        {t(L.policyPreviewPenalty, lang)}
                        {r.capped && (
                          <Badge className="ml-2 bg-[#fde68a] text-[#92400e] text-[10px] px-1.5 py-0">
                            CAP
                          </Badge>
                        )}
                      </span>
                      <div className="text-right">
                        <div className="text-xl font-bold font-mono text-[#dc2626]">
                          ₭{" "}
                          {lak.toLocaleString(undefined, {
                            minimumFractionDigits: lak % 1 !== 0 ? 2 : 0,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <div className="text-[10px] font-mono text-gray-500">
                          ${" "}
                          {r.penaltyUSD.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        ) : activeTab === "iron-ore" ? (
          <div className="max-w-[800px] mx-auto space-y-4">
            <div className="bg-[#fefce8] border border-[#fbbf24] rounded-xl p-4">
              <h3 className="font-bold text-[#92400e] text-sm mb-1">
                {t(L.ironOreTitle, lang)}
              </h3>
              <p className="text-xs text-[#b45309]">
                {ironConfig.formulaDescription}
              </p>
              <p className="text-[10px] text-[#92400e] mt-1">
                {t(L.ironOreFormula, lang)}
              </p>
            </div>

            <div className="space-y-4">
              {ironConfig.ranges.map((range, idx) => (
                <div
                  key={range.id}
                  className={`bg-white dark:bg-[#1a1d2e] border rounded-xl p-5 ${range.isActive ? "border-gray-200 dark:border-[#2d3348]" : "border-[#fca5a5] bg-[#fef2f2]"}`}
                  data-testid={`iron-range-${range.id}`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#d97706] to-[#b45309] flex items-center justify-center text-white text-xs font-bold">
                        {idx + 1}
                      </span>
                      <h4 className="font-bold text-gray-900 dark:text-white text-sm">
                        {range.label}
                      </h4>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <span className="text-xs text-gray-500">
                        {range.isActive
                          ? t(L.ironOreActive, lang)
                          : t(L.ironOreInactive, lang)}
                      </span>
                      <button
                        className={`w-10 h-5 rounded-full transition-colors relative ${range.isActive ? "bg-[#d97706]" : "bg-gray-300 dark:bg-gray-600"}`}
                        onClick={() =>
                          setIronConfig((prev) => ({
                            ...prev,
                            ranges: prev.ranges.map((r) =>
                              r.id === range.id
                                ? { ...r, isActive: !r.isActive }
                                : r,
                            ),
                          }))
                        }
                        data-testid={`toggle-range-${range.id}`}
                      >
                        <div
                          className="w-4 h-4 bg-white dark:bg-[#1a1d2e] rounded-full absolute top-0.5 transition-all"
                          style={{ left: range.isActive ? "22px" : "2px" }}
                        />
                      </button>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">
                        {t(L.ironOreMinQuality, lang)}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={range.minQuality}
                        onChange={(e) =>
                          setIronConfig((prev) => ({
                            ...prev,
                            ranges: prev.ranges.map((r) =>
                              r.id === range.id
                                ? {
                                    ...r,
                                    minQuality: parseFloat(e.target.value) || 0,
                                  }
                                : r,
                            ),
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#d97706]/20"
                        data-testid={`input-min-quality-${range.id}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">
                        {t(L.ironOreMaxQuality, lang)}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={range.maxQuality}
                        onChange={(e) =>
                          setIronConfig((prev) => ({
                            ...prev,
                            ranges: prev.ranges.map((r) =>
                              r.id === range.id
                                ? {
                                    ...r,
                                    maxQuality: parseFloat(e.target.value) || 0,
                                  }
                                : r,
                            ),
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#d97706]/20"
                        data-testid={`input-max-quality-${range.id}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">
                        {t(L.ironOreFallbackPrice, lang)}
                      </label>
                      <NumberInput
                        value={range.fallbackPrice}
                        onChange={(v) =>
                          setIronConfig((prev) => ({
                            ...prev,
                            ranges: prev.ranges.map((r) =>
                              r.id === range.id
                                ? {
                                    ...r,
                                    fallbackPrice: parseFloat(v) || 0,
                                  }
                                : r,
                            ),
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#d97706]/20"
                        data-testid={`input-fallback-price-${range.id}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">
                        {t(L.ironOreSourceName, lang)}
                      </label>
                      <input
                        type="text"
                        value={range.sourceName}
                        onChange={(e) =>
                          setIronConfig((prev) => ({
                            ...prev,
                            ranges: prev.ranges.map((r) =>
                              r.id === range.id
                                ? { ...r, sourceName: e.target.value }
                                : r,
                            ),
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#d97706]/20"
                        data-testid={`input-source-name-${range.id}`}
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="text-xs text-gray-500 block mb-1">
                      {t(L.ironOreSourceUrl, lang)}
                    </label>
                    <div className="flex items-center gap-2">
                      <LinkIcon className="w-4 h-4 text-gray-400 shrink-0" />
                      <input
                        type="url"
                        value={range.sourceUrl}
                        onChange={(e) =>
                          setIronConfig((prev) => ({
                            ...prev,
                            ranges: prev.ranges.map((r) =>
                              r.id === range.id
                                ? { ...r, sourceUrl: e.target.value }
                                : r,
                            ),
                          }))
                        }
                        className="flex-1 h-9 px-3 rounded-lg border border-gray-200 dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#d97706]/20 "
                        data-testid={`input-source-url-${range.id}`}
                      />
                      <a
                        href={range.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#d97706] hover:underline text-xs shrink-0"
                      >
                        {t(L.ironOreOpen, lang)}
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 justify-end">
              <Button
                variant="outline"
                className="h-9 gap-2 rounded-lg px-4"
                onClick={async () => {
                  const fresh = await resetIronOreConfig();
                  setIronConfig(fresh);
                }}
                data-testid="button-reset-iron-config"
              >
                <RotateCcwIcon className="w-4 h-4" />
                <span className="text-sm">{t(L.ironOreReset, lang)}</span>
              </Button>
              <Button
                className="h-9 gap-2 rounded-lg bg-[#d97706] hover:bg-[#b45309] text-white px-6"
                onClick={async () => {
                  await saveIronOreConfig(ironConfig);
                  toast({
                    variant: "success",
                    title: t(L.saved, lang),
                    description: t(L.savedDesc, lang),
                  });
                }}
                data-testid="button-save-iron-config"
              >
                <SaveIcon className="w-4 h-4" />
                <span className="text-sm">{t(L.ironOreSave, lang)}</span>
              </Button>
            </div>

            {ironConfig.updatedAt && (
              <div className="bg-gray-50 dark:bg-[#1a1d2e] border border-gray-200 dark:border-[#2d3348] rounded-xl p-4">
                <p className="text-xs text-gray-400 mb-1">
                  {t(L.ironOreUpdated, lang)}
                </p>
                <p className="text-xs text-gray-700 dark:text-white">
                  {new Date(ironConfig.updatedAt).toLocaleString("en-GB")}
                </p>
              </div>
            )}
          </div>
        ) : activeTab === "coal-tier" ? (
          <div className="max-w-[1100px] mx-auto space-y-4">
            <div className="bg-[#faf5ff] border border-[#a78bfa] rounded-xl p-4">
              <h3 className="font-bold text-[#5b21b6] text-sm mb-1">
                {lang === "lo"
                  ? "ຕາຕະລາງລາຄາຖ່ານຫີນ Tier (ດຶງມາຈາກ DB)"
                  : "Coal Price Tier Table (Live from DB)"}
              </h3>
              <p className="text-xs text-[#6d28d9]">
                {lang === "lo"
                  ? "6 ຊະນິດ × 12 tier × ພາຍໃນ/ສົ່ງອອກ. Benchmark: 5001-5500 kcal @ $60/t (ພາຍໃນ)"
                  : "6 coal types × 12 tiers × domestic/export. Benchmark: 5001-5500 kcal @ $60/t (domestic)"}
              </p>
            </div>
            {Object.entries(
              coalTiers.reduce<Record<string, typeof coalTiers>>((acc, t) => {
                (acc[t.coalType] ??= []).push(t);
                return acc;
              }, {}),
            ).map(([coalType, tiers]) => (
              <div
                key={coalType}
                className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] overflow-hidden"
              >
                <div className="bg-gray-50 dark:bg-[#16192a] px-4 py-2.5 border-b border-gray-100 dark:border-[#2d3348]">
                  <h4 className="text-sm font-bold text-gray-800 dark:text-white">
                    {tiers[0]?.coalTypeLao} ({coalType})
                  </h4>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 dark:bg-[#16192a]">
                    <tr className="text-gray-500">
                      <th className="px-3 py-2 text-left">kcal/kg</th>
                      <th className="px-3 py-2 text-right">
                        {lang === "lo" ? "ພາຍໃນ ($/t)" : "Domestic ($/t)"}
                      </th>
                      <th className="px-3 py-2 text-right">
                        {lang === "lo" ? "ສົ່ງອອກ ($/t)" : "Export ($/t)"}
                      </th>
                      <th className="px-3 py-2 text-center">Tier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tiers.map((t) => (
                      <tr
                        key={t.id}
                        className={`border-t border-gray-100 dark:border-[#2d3348] ${
                          t.isBenchmark ? "bg-yellow-50 dark:bg-yellow-900/20" : ""
                        }`}
                      >
                        <td className="px-3 py-1.5">
                          {t.kcalMax === null
                            ? `>${t.kcalMin - 1}`
                            : `${t.kcalMin}-${t.kcalMax}`}
                          {t.isBenchmark && (
                            <Badge variant="outline" className="ml-2 text-[10px]">
                              benchmark
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          ${formatNumber(t.priceDomesticUsd)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          ${formatNumber(t.priceExportUsd)}
                        </td>
                        <td className="px-3 py-1.5 text-center text-gray-400">
                          {t.tierOrder}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
            {coalTiers.length === 0 && (
              <div className="text-center text-gray-400 py-8 text-sm">
                {lang === "lo"
                  ? "ກຳລັງໂຫລດ... ຫຼື ບໍ່ມີຂໍ້ມູນ"
                  : "Loading... or no data"}
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-[1100px] mx-auto space-y-3">
            <div className="bg-[#f0f9ff] border border-[#7dd3fc] rounded-xl p-4">
              <h3 className="font-bold text-[#075985] text-sm mb-1">
                {lang === "lo"
                  ? "ເງື່ອນໄຂພິເສດທັງ 16 ກໍລະນີ"
                  : "All 16 Special Conditions"}
              </h3>
              <p className="text-xs text-[#0369a1]">
                {lang === "lo"
                  ? "Pin pricing, interpolation, dual-unit, moisture deduction, ແລະ ອື່ນໆ — ດຶງມາຈາກຕາຕະລາງ mineral_special_conditions"
                  : "Pin pricing, interpolation, dual-unit, moisture deduction, etc. — from mineral_special_conditions table"}
              </p>
            </div>
            {specialConditions.map((c) => (
              <div
                key={c.id}
                className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                        {c.nameLao}
                      </h4>
                      <Badge
                        variant={c.isImplemented ? "default" : "outline"}
                        className="text-[10px]"
                      >
                        {c.isImplemented
                          ? lang === "lo"
                            ? "Implement ແລ້ວ"
                            : "Implemented"
                          : lang === "lo"
                          ? "ຍັງບໍ່ Implement"
                          : "Not Implemented"}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {c.conditionType}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mb-2">
                      {c.description}
                    </p>
                    {c.mineralCodes && c.mineralCodes.length > 0 && (
                      <div className="flex gap-1 flex-wrap mb-2">
                        {c.mineralCodes.map((mc) => (
                          <Badge
                            key={mc}
                            variant="secondary"
                            className="text-[10px] font-mono"
                          >
                            {mc}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {c.sourceRef && (
                      <p className="text-[10px] text-gray-400 italic">
                        ref: {c.sourceRef}
                      </p>
                    )}
                  </div>
                  <code className="text-[10px] font-mono text-gray-400 px-1.5 py-0.5 bg-gray-50 dark:bg-[#16192a] rounded">
                    {c.code}
                  </code>
                </div>
                {Object.keys(c.logic ?? {}).length > 0 && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
                      {lang === "lo" ? "ເບິ່ງ logic" : "View logic"}
                    </summary>
                    <pre className="mt-2 p-2 bg-gray-50 dark:bg-[#16192a] rounded text-[10px] overflow-x-auto">
                      {JSON.stringify(c.logic, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            ))}
            {specialConditions.length === 0 && (
              <div className="text-center text-gray-400 py-8 text-sm">
                {lang === "lo"
                  ? "ກຳລັງໂຫລດ... ຫຼື ບໍ່ມີຂໍ້ມູນ"
                  : "Loading... or no data"}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
