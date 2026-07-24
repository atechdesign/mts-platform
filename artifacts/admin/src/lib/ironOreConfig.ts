import { apiRequest } from "@/lib/queryClient";

export interface IronOreQualityRange {
  id: string;
  label: string;
  minQuality: number;
  maxQuality: number;
  sourceUrl: string;
  sourceName: string;
  fallbackPrice: number;
  isActive: boolean;
}

export interface IronOreConfig {
  ranges: IronOreQualityRange[];
  formulaDescription: string;
  updatedAt: string;
}

export interface IronOrePriceResponse {
  price: number;
  sourceA: number;
  sourceB: number;
  sourceC: number;
  source58: number;
  avg: number;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  qualityRange: string;
  formula: string;
  source: string;
  fromCache?: boolean;
  error?: string;
}

const DEFAULT_CONFIG: IronOreConfig = {
  ranges: [
    {
      id: "range-65-plus",
      label: "ຄຸນະພາບ ≥65%",
      minQuality: 65,
      maxQuality: 100,
      sourceUrl: "https://www.metal.com/Iron-Ore/201804260006",
      sourceName: "Metal.com (65% Fe+)",
      fallbackPrice: 118.5,
      isActive: true,
    },
    {
      id: "range-62-65",
      label: "ຄຸນະພາບ 62% - <65%",
      minQuality: 62,
      maxQuality: 64.99,
      sourceUrl:
        "https://markets.ft.com/data/commodities/tearsheet/summary?c=Iron+ore",
      sourceName: "FT Markets (62% Fe CFR)",
      fallbackPrice: 100.06,
      isActive: true,
    },
    {
      id: "range-58-62",
      label: "ຄຸນະພາບ 58% - <62%",
      minQuality: 58,
      maxQuality: 61.99,
      sourceUrl: "https://www.metal.com/Iron-Ore/201804260001",
      sourceName: "Metal.com (58% Fe Fines)",
      fallbackPrice: 92.4,
      isActive: true,
    },
    {
      id: "range-55-58",
      label: "ຄຸນະພາບ 55% - <58%",
      minQuality: 55,
      maxQuality: 57.99,
      sourceUrl: "https://www.metal.com/Iron-Ore/201804260001",
      sourceName: "Derived from 58% Fe",
      fallbackPrice: 85.2,
      isActive: true,
    },
    {
      id: "range-50-55",
      label: "ຄຸນະພາບ 50% - <55%",
      minQuality: 50,
      maxQuality: 54.99,
      sourceUrl: "https://www.metal.com/Iron-Ore/201804260001",
      sourceName: "Derived from 55% Fe",
      fallbackPrice: 72.4,
      isActive: true,
    },
    {
      id: "range-under-50",
      label: "ຄຸນະພາບ <50%",
      minQuality: 1,
      maxQuality: 49.99,
      sourceUrl: "https://www.metal.com/Iron-Ore/201804260001",
      sourceName: "Derived under 50% Fe",
      fallbackPrice: 58,
      isActive: true,
    },
  ],
  formulaDescription:
    "6 bands: ≥65, 62-<65, 58-<62, 55-<58, 50-<55, <50. " +
    "ລາຄາຄຳນວນຕົວຈິງ = ລາຄາຕາມ band × (1 - ຊຸ່ມ × 0.5 / 100)",
  updatedAt: new Date().toISOString(),
};

// ─── Default fallback source prices (USD/tonne) ───────────────────────────────
export const IRON_ORE_FALLBACK = {
  sourceA: 118.5, // 65% Fe+
  sourceB: 100.06, // 62% Fe CFR source 1
  sourceC: 98.75, // 62% Fe CFR source 2
  source58: 92.4, // 58% Fe fines
} as const;

export type IronOreTier = 1 | 2 | 3 | 4 | 5 | 6;

function getIronOreDerivedPrices(
  source65: number,
  avg62: number,
  source58: number,
): {
  discount62To65: number;
  discount58To62: number;
  avgDiscount: number;
  source55: number;
  source50: number;
} {
  const discount62To65 = source65 > 0 ? 1 - avg62 / source65 : 0;
  const discount58To62 = avg62 > 0 ? 1 - source58 / avg62 : 0;
  const avgDiscount = (discount62To65 + discount58To62) / 2;
  const source55 = source58 * (1 - avgDiscount);
  const source50 = source55 * (1 - avgDiscount * 1.4);
  return {
    discount62To65,
    discount58To62,
    avgDiscount,
    source55,
    source50,
  };
}

// ─── Local 6-band calculation (mirrors API logic) ─────────────────────────────
export function computeIronOreTierPrice(
  sourceA: number,
  sourceB: number,
  sourceC: number,
  quality: number,
  source58: number = IRON_ORE_FALLBACK.source58,
  source62C: number = sourceC,
): {
  price: number;
  tier: IronOreTier;
  tierLabel: string;
  avg: number;
  formulaText: string;
} {
  const avg = (sourceB + sourceC + source62C) / 3;
  const { avgDiscount, source55, source50 } = getIronOreDerivedPrices(
    sourceA,
    avg,
    source58,
  );

  if (quality >= 65) {
    const price = sourceA * (quality / 65);
    return {
      price,
      tier: 1,
      tierLabel: "ຄຸນະພາບ ≥65%",
      avg,
      formulaText:
        `ລາຄາ = Source 65 × q/65\n` +
        `     = $${sourceA.toFixed(2)} × ${quality.toFixed(2)}/65\n` +
        `     = $${price.toFixed(2)}`,
    };
  }

  if (quality >= 62) {
    const price = avg + ((sourceA - avg) / 3) * (quality - 62);
    return {
      price,
      tier: 2,
      tierLabel: "ຄຸນະພາບ 62% - <65%",
      avg,
      formulaText:
        `avg62 = ($${sourceB.toFixed(2)}+$${sourceC.toFixed(2)}+$${source62C.toFixed(2)})/3 = $${avg.toFixed(2)}\n` +
        `ລາຄາ = avg62 + (Source65-avg62)/3 × (${quality.toFixed(2)}-62)\n` +
        `     = $${price.toFixed(2)}`,
    };
  }

  if (quality >= 58) {
    const price = source58 + ((avg - source58) / 4) * (quality - 58);
    return {
      price,
      tier: 3,
      tierLabel: "ຄຸນະພາບ 58% - <62%",
      avg,
      formulaText:
        `ລາຄາ = Source58 + (avg62-Source58)/4 × (${quality.toFixed(2)}-58)\n` +
        `     = $${source58.toFixed(2)} + $${((avg - source58) / 4).toFixed(2)} × ${(quality - 58).toFixed(2)}\n` +
        `     = $${price.toFixed(2)}`,
    };
  }

  if (quality >= 55) {
    const price = source55 + ((source58 - source55) / 3) * (quality - 55);
    return {
      price,
      tier: 4,
      tierLabel: "ຄຸນະພາບ 55% - <58%",
      avg,
      formulaText:
        `avg discount = ${(avgDiscount * 100).toFixed(2)}%, Source55 = $${source55.toFixed(2)}\n` +
        `ລາຄາ = Source55 + (Source58-Source55)/3 × (${quality.toFixed(2)}-55)\n` +
        `     = $${price.toFixed(2)}`,
    };
  }

  if (quality >= 50) {
    const price = source50 + ((source55 - source50) / 5) * (quality - 50);
    return {
      price,
      tier: 5,
      tierLabel: "ຄຸນະພາບ 50% - <55%",
      avg,
      formulaText:
        `Source50 = $${source50.toFixed(2)}, Source55 = $${source55.toFixed(2)}\n` +
        `ລາຄາ = Source50 + (Source55-Source50)/5 × (${quality.toFixed(2)}-50)\n` +
        `     = $${price.toFixed(2)}`,
    };
  }

  const price = source50 + (source50 / 50) * (quality - 50);
  return {
    price,
    tier: 6,
    tierLabel: "ຄຸນະພາບ <50%",
    avg,
    formulaText:
      `Source50 = $${source50.toFixed(2)}\n` +
      `ລາຄາ = Source50 + Source50/50 × (${quality.toFixed(2)}-50)\n` +
      `     = $${price.toFixed(2)}`,
  };
}

// ─── Apply moisture deduction ─────────────────────────────────────────────────
export function calculateIronOreActualPrice(
  qualityPrice: number,
  moisturePercent: number,
): number {
  const moistureAdj = moisturePercent * 0.5;
  return qualityPrice - (qualityPrice * moistureAdj) / 100;
}

// ─── Full Iron Ore formula text (for tooltip) ─────────────────────────────────
export function getIronOreFormulaSteps(
  sourceA: number,
  sourceB: number,
  sourceC: number,
  quality: number,
  moisture: number,
  quantity: number,
  source58: number = IRON_ORE_FALLBACK.source58,
): string[] {
  const {
    price: qPrice,
    tierLabel,
    formulaText,
  } = computeIronOreTierPrice(sourceA, sourceB, sourceC, quality, source58);
  const moistureAdj = moisture * 0.5;
  const moistureDeduct = (qPrice * moistureAdj) / 100;
  const actualPrice = qPrice - moistureDeduct;
  const salesValue = actualPrice * quantity;

  return [
    `📊 ${tierLabel}`,
    ``,
    `ລາຄາຕາມຄຸນະພາບ:`,
    ...formulaText.split("\n"),
    ``,
    `ຫັກຄ່າຄວາມຊຸ່ມ: $${qPrice.toFixed(2)} × (${moisture}% × 0.5) = $${moistureDeduct.toFixed(2)}`,
    `ລາຄາຄຳນວນຕົວຈິງ: $${qPrice.toFixed(2)} − $${moistureDeduct.toFixed(2)} = $${actualPrice.toFixed(2)}`,
    ...(quantity > 0
      ? [
          `ມູນຄ່າຈຳໜ່າຍ: $${actualPrice.toFixed(2)} × ${quantity.toLocaleString()} ໂຕນ = $${salesValue.toFixed(2)}`,
        ]
      : []),
  ];
}

export function getDefaultIronOreConfig(): IronOreConfig {
  return { ...DEFAULT_CONFIG, updatedAt: new Date().toISOString() };
}

export async function getIronOreConfig(): Promise<IronOreConfig> {
  try {
    const res = await fetch("/api/iron-ore-config", { credentials: "include" });
    if (!res.ok) throw new Error("Failed to fetch");
    const data = await res.json();
    if (
      data &&
      data.ranges &&
      Array.isArray(data.ranges) &&
      data.ranges.length > 0
    ) {
      if (data.ranges.length >= 6) {
        return data;
      }
      return { ...DEFAULT_CONFIG };
    }
  } catch (err) { console.warn("[Ignored Error]", err); }
  return { ...DEFAULT_CONFIG };
}

export async function saveIronOreConfig(config: IronOreConfig): Promise<void> {
  config.updatedAt = new Date().toISOString();
  await apiRequest("PUT", "/api/iron-ore-config", config);
}

export async function resetIronOreConfig(): Promise<IronOreConfig> {
  const config = { ...DEFAULT_CONFIG, updatedAt: new Date().toISOString() };
  await apiRequest("PUT", "/api/iron-ore-config", config);
  return config;
}

export function getQualityRangeForIron(
  quality: number,
  config?: IronOreConfig,
): IronOreQualityRange | null {
  const cfg = config || DEFAULT_CONFIG;
  for (const range of cfg.ranges) {
    if (
      range.isActive &&
      quality >= range.minQuality &&
      quality <= range.maxQuality
    ) {
      return range;
    }
  }
  return null;
}

export function isIronMineral(mineralType: string): boolean {
  return mineralType === "iron";
}

export async function fetchIronOrePrice(
  quality: number,
): Promise<IronOrePriceResponse> {
  try {
    const res = await fetch(`/api/iron-ore-price?quality=${quality}`, { credentials: "include" });
    if (!res.ok) throw new Error("API error");
    const data = (await res.json()) as IronOrePriceResponse;
    return data;
  } catch {
    // Offline fallback: compute locally
    const { sourceA, sourceB, sourceC, source58 } = IRON_ORE_FALLBACK;
    const { price, tier, tierLabel, avg, formulaText } =
      computeIronOreTierPrice(sourceA, sourceB, sourceC, quality, source58);
    return {
      price,
      sourceA,
      sourceB,
      sourceC,
      source58,
      avg,
      tier,
      qualityRange: tierLabel,
      formula: formulaText,
      source: "Default (offline)",
      error: "ບໍ່ສາມາດເຊື່ອມຕໍ່ API ໄດ້ — ໃຊ້ລາຄາສຳຮອງ",
    };
  }
}
