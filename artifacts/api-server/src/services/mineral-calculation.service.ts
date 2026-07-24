import { db } from "../db";
import {
  mineralRoyaltyRatesTable,
  coalPriceTiersTable,
  priceSourceReferencesTable,
  mineralSpecialConditionsTable,
} from "../db/schema";
import { eq, and, lte, gte, isNull, or, asc } from "drizzle-orm";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

const TTL_LONG = 3600;

const GRAM_PER_TROY_OZ = 31.1035;

export type MarketType = "domestic" | "export";
export type CoalType =
  | "lignite"
  | "sub_bituminous"
  | "bituminous"
  | "anthracite"
  | "peat"
  | "oil_shale";
export type RareEarthForm = "dried" | "preliminary" | "oxide";
export type Grade = "A" | "B" | "C" | "D" | "E" | "high" | "common" | "white" | "gray";

export interface CalculationInput {
  mineralCode: string;
  quantity: number;
  quantityUnit?: "ton" | "m3" | "oz" | "gram" | "kg" | "kwh" | "liter" | "piece" | "tree" | "carat";
  quality?: number;
  moisture?: number;
  marketPrice?: number;
  marketType?: MarketType;
  calorific?: number;
  grade?: Grade;
  rareEarthForm?: RareEarthForm;
  isConcentrate?: boolean;
  gramsPerTon?: number;
  isCompound?: boolean;
  brPercentInCompound?: number;
  goldPurity?: number;
  weightGrams?: number;
}

export interface CalculationResult {
  mineralCode: string;
  mineralNameLao: string;
  legalArticle: string;
  ratePercent: number;
  rateUnit: string;
  inputs: CalculationInput;
  effectivePrice: number;
  effectivePriceSource: string;
  quantityNormalized: number;
  quantityUnitUsed: string;
  qualityFactor: number;
  moistureFactor: number;
  salesValueUsd: number;
  resourceFeeUsd: number;
  resourceFeeLak?: number;
  appliedConditions: string[];
  notes: string[];
  warnings: string[];
}

interface RoyaltyRow {
  code: string;
  legacyCode: string;
  legalArticle: string;
  groupNo: string;
  nameLao: string;
  nameEn: string;
  rate: number;
  rateUnit: string;
  quantityUnit: string;
  priceBasis: string;
  note: string;
  isActive: boolean;
}

export class MineralCalculationService {
  // ====================================================================
  // Lookups (cached)
  // ====================================================================

  static async listRoyaltyRates(filter?: {
    article?: string;
    group?: string;
    includeInactive?: boolean;
  }) {
    const key = `mts:minerals:rates:${filter?.article ?? "all"}:${filter?.group ?? "all"}:${filter?.includeInactive ? "all" : "active"}`;
    return cache.getOrSet(
      key,
      async () => {
        const conditions = [];
        if (!filter?.includeInactive)
          conditions.push(eq(mineralRoyaltyRatesTable.isActive, true));
        if (filter?.article)
          conditions.push(eq(mineralRoyaltyRatesTable.legalArticle, filter.article));
        if (filter?.group)
          conditions.push(eq(mineralRoyaltyRatesTable.groupNo, filter.group));

        return db
          .select()
          .from(mineralRoyaltyRatesTable)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(asc(mineralRoyaltyRatesTable.sortOrder));
      },
      { tags: [CACHE_TAGS.MINERALS], ttl: TTL_LONG },
    );
  }

  static async setVisibility(code: string, isActive: boolean) {
    const result = await db
      .update(mineralRoyaltyRatesTable)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(mineralRoyaltyRatesTable.code, code))
      .returning();
    await cache.invalidate(CACHE_TAGS.MINERALS);
    return result[0] ?? null;
  }

  static async patchRate(
    code: string,
    fields: {
      rate?: string;
      quantityUnit?: string;
      priceBasis?: string;
      note?: string;
    },
  ) {
    const result = await db
      .update(mineralRoyaltyRatesTable)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(mineralRoyaltyRatesTable.code, code))
      .returning();
    await cache.invalidate(CACHE_TAGS.MINERALS);
    return result[0] ?? null;
  }

  static async getRoyaltyByCode(code: string): Promise<RoyaltyRow | null> {
    const key = `mts:minerals:rate:${code}`;
    return cache.getOrSet(
      key,
      async () => {
        const rows = await db
          .select()
          .from(mineralRoyaltyRatesTable)
          .where(eq(mineralRoyaltyRatesTable.code, code))
          .limit(1);
        if (!rows[0]) return null;
        const r = rows[0];
        return {
          code: r.code,
          legacyCode: r.legacyCode ?? "",
          legalArticle: r.legalArticle,
          groupNo: r.groupNo,
          nameLao: r.nameLao,
          nameEn: r.nameEn ?? "",
          rate: Number(r.rate),
          rateUnit: r.rateUnit,
          quantityUnit: r.quantityUnit,
          priceBasis: r.priceBasis ?? "",
          note: r.note ?? "",
          isActive: r.isActive,
        };
      },
      { tags: [CACHE_TAGS.MINERALS], ttl: TTL_LONG },
    );
  }

  static async listAllCoalTiers() {
    const key = `mts:minerals:coal-tiers:all`;
    return cache.getOrSet(
      key,
      async () =>
        db
          .select()
          .from(coalPriceTiersTable)
          .where(eq(coalPriceTiersTable.isActive, true))
          .orderBy(asc(coalPriceTiersTable.coalType), asc(coalPriceTiersTable.tierOrder)),
      { tags: [CACHE_TAGS.MINERALS], ttl: TTL_LONG },
    );
  }

  static async getCoalTier(
    coalType: CoalType,
    kcal: number,
  ): Promise<{
    priceDomesticUsd: number;
    priceExportUsd: number;
    tierOrder: number;
    kcalMin: number;
    kcalMax: number | null;
  } | null> {
    const rows = await db
      .select()
      .from(coalPriceTiersTable)
      .where(
        and(
          eq(coalPriceTiersTable.coalType, coalType),
          lte(coalPriceTiersTable.kcalMin, kcal),
          or(isNull(coalPriceTiersTable.kcalMax), gte(coalPriceTiersTable.kcalMax, kcal)),
          eq(coalPriceTiersTable.isActive, true),
        ),
      )
      .limit(1);
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      priceDomesticUsd: Number(r.priceDomesticUsd),
      priceExportUsd: Number(r.priceExportUsd),
      tierOrder: r.tierOrder,
      kcalMin: r.kcalMin,
      kcalMax: r.kcalMax,
    };
  }

  static async listSpecialConditions(conditionType?: string) {
    const key = `mts:minerals:special:${conditionType ?? "all"}`;
    return cache.getOrSet(
      key,
      async () => {
        const conditions = [eq(mineralSpecialConditionsTable.isActive, true)];
        if (conditionType)
          conditions.push(eq(mineralSpecialConditionsTable.conditionType, conditionType));
        return db
          .select()
          .from(mineralSpecialConditionsTable)
          .where(and(...conditions))
          .orderBy(asc(mineralSpecialConditionsTable.sortOrder));
      },
      { tags: [CACHE_TAGS.MINERALS], ttl: TTL_LONG },
    );
  }

  static async listPriceSources(mineralCode?: string) {
    const conditions = [eq(priceSourceReferencesTable.isActive, true)];
    if (mineralCode)
      conditions.push(eq(priceSourceReferencesTable.mineralCode, mineralCode));
    return db
      .select()
      .from(priceSourceReferencesTable)
      .where(and(...conditions))
      .orderBy(asc(priceSourceReferencesTable.priority));
  }

  // ====================================================================
  // Calculation engine
  // ====================================================================

  static async calculate(input: CalculationInput): Promise<CalculationResult> {
    const royalty = await MineralCalculationService.getRoyaltyByCode(input.mineralCode);
    if (!royalty) {
      throw new Error(`Royalty rate not found for code: ${input.mineralCode}`);
    }

    const notes: string[] = [];
    const warnings: string[] = [];
    const applied: string[] = [];

    // ---- 1. Determine effective price ----
    let effectivePrice = input.marketPrice ?? 0;
    let priceSource = "user_input";

    // Coal tier lookup
    if (royalty.groupNo === "5A_G11" && input.calorific) {
      const coalType = MineralCalculationService.mineralCodeToCoalType(input.mineralCode);
      if (coalType) {
        const tier = await MineralCalculationService.getCoalTier(coalType, input.calorific);
        if (tier) {
          const market: MarketType = input.marketType ?? "domestic";
          effectivePrice =
            market === "export" ? tier.priceExportUsd : tier.priceDomesticUsd;
          priceSource = `coal_tier:${coalType}:${tier.kcalMin}-${tier.kcalMax ?? "+"}:${market}`;
          notes.push(
            `ໃຊ້ລາຄາ tier ${tier.kcalMin}-${tier.kcalMax ?? "+"} kcal (${market}) = $${effectivePrice}`,
          );
          applied.push("SC_COAL_TIER_LOOKUP");
          // Coal ±30% market adjustment placeholder
          warnings.push(
            "SC_COAL_MARKET_ADJ: ກວດສອບ market @5500 kcal ປ່ຽນແປງ >±30% ຫຼື ບໍ່ (ບໍ່ໄດ້ implement ໃນ engine)",
          );
        }
      }
    }

    // Bauxite for Aluminum concentrate
    if (input.mineralCode === "MIN_4_5" && input.isConcentrate) {
      notes.push(
        "SC_BAUXITE_FOR_AL: ສຳລັບອາລູມີນຽມເຂັ້ມຂຸ້ນ → ໃຊ້ລາຄາ Bauxite (metal.com) ບໍ່ໃຊ່ LME Al",
      );
      applied.push("SC_BAUXITE_FOR_AL");
      priceSource = "bauxite_metal_com";
    }

    // Dual unit (Quartz, Marble)
    if (
      (input.mineralCode === "MIN_2_8" || input.mineralCode === "MIN_10_2") &&
      input.quantityUnit
    ) {
      const isM3 = input.quantityUnit === "m3";
      if (input.mineralCode === "MIN_2_8") {
        const high = input.grade === "high";
        effectivePrice = isM3 ? (high ? 150 : 90) : high ? 60 : 35;
        applied.push("SC_DUAL_UNIT_QUARTZ");
      } else {
        const white = input.grade === "white";
        effectivePrice = isM3 ? (white ? 150 : 90) : white ? 60 : 35;
        applied.push("SC_DUAL_UNIT_MARBLE");
      }
      priceSource = `fixed_${isM3 ? "per_m3" : "per_ton"}`;
      notes.push(`Dual-unit: ${input.quantityUnit} → $${effectivePrice}`);
    }

    // Pagodite grades A-E
    if (input.mineralCode === "MIN_10_5" && input.grade) {
      const gradePrices: Record<string, number> = {
        A: 4500,
        B: 4000,
        C: 3500,
        D: 3000,
        E: 2800,
      };
      const p = gradePrices[input.grade];
      if (p) {
        effectivePrice = p;
        priceSource = `pagodite_grade_${input.grade}`;
        applied.push("SC_PAGODITE_GRADES");
        notes.push(`Pagodite Grade ${input.grade} → $${p}/t`);
      }
    }

    // Iron Pin pricing + interpolation
    if (input.mineralCode === "MIN_5_1" && input.quality !== undefined) {
      const q = input.quality;
      if (q >= 65) {
        applied.push("SC_PIN_IRON_HIGH");
        notes.push(`Iron quality ${q}% ≥ 65% → Pin ທີ່ 65% benchmark`);
      } else if (q < 58) {
        applied.push("SC_PIN_IRON_LOW");
        notes.push(`Iron quality ${q}% < 58% → Pin ທີ່ 58% benchmark`);
      } else {
        applied.push("SC_IRON_INTERP");
        notes.push(`Iron quality ${q}% → linear interpolation 58-65%`);
      }
    }

    if (effectivePrice <= 0) {
      warnings.push("ບໍ່ມີລາຄາ — ກະລຸນາສົ່ງ marketPrice ຫຼື ໃຫ້ DB ມີ coal_price_tier");
    }

    // ---- 2. Quality factor ----
    let qualityFactor = 1;

    if (input.mineralCode === "MIN_5_1" && input.quality !== undefined) {
      qualityFactor = MineralCalculationService.ironQualityFactor(input.quality);
    } else if (input.mineralCode === "MIN_5_3" && input.quality !== undefined) {
      // Manganese 32-46% interpolation
      const q = Math.max(32, Math.min(46, input.quality));
      qualityFactor = q / 46;
      applied.push("SC_INTERP_MN");
      notes.push(`Mn ${input.quality}% (clamped ${q}%) → factor ${qualityFactor.toFixed(4)}`);
    } else if (input.mineralCode === "MIN_3_2" && input.goldPurity !== undefined) {
      // Gold purity adjustment
      qualityFactor = input.goldPurity / 99.99;
      applied.push("SC_GOLD_PURITY_ADJ");
      notes.push(`Gold purity ${input.goldPurity}% / 99.99 = ${qualityFactor.toFixed(6)}`);
    } else if (royalty.groupNo === "5A_G4" && input.quality !== undefined) {
      // Base metal concentrate: quality % as factor
      qualityFactor = input.quality / 100;
      notes.push(`Concentrate grade ${input.quality}% → factor ${qualityFactor.toFixed(4)}`);
    } else if (input.mineralCode === "MIN_7_6" && input.isCompound && input.brPercentInCompound) {
      // Bromide only
      qualityFactor = input.brPercentInCompound / 100;
      applied.push("SC_BROMIDE_ONLY");
      notes.push(
        `Bromide ${input.brPercentInCompound}% in compound → effective factor ${qualityFactor}`,
      );
    }

    // ---- 3. Moisture factor (50% deduction) ----
    let moistureFactor = 1;
    if (
      input.moisture !== undefined &&
      input.moisture > 0 &&
      ["5A_G4", "5A_G5", "5A_G6"].includes(royalty.groupNo)
    ) {
      moistureFactor = 1 - input.moisture / 100 / 2;
      applied.push("SC_MOISTURE_DEDUCTION");
      notes.push(
        `ຫັກຄວາມຊຸ່ມ ${input.moisture}% × 50% → factor ${moistureFactor.toFixed(4)}`,
      );
    }

    // ---- 4. Quantity normalization (g → oz for gold bar) ----
    let quantity = input.quantity;
    let unitUsed = input.quantityUnit ?? royalty.quantityUnit;

    if (input.mineralCode === "MIN_3_2" && input.weightGrams) {
      quantity = input.weightGrams / GRAM_PER_TROY_OZ;
      unitUsed = "oz";
      notes.push(`Gold ${input.weightGrams}g ÷ ${GRAM_PER_TROY_OZ} = ${quantity.toFixed(4)} oz`);
    } else if (input.mineralCode === "MIN_3_2" && input.gramsPerTon && input.quantity) {
      const totalGrams = input.quantity * input.gramsPerTon;
      quantity = totalGrams / GRAM_PER_TROY_OZ;
      unitUsed = "oz";
      notes.push(
        `Gold concentrate ${input.quantity}t × ${input.gramsPerTon}g/t = ${totalGrams}g → ${quantity.toFixed(4)} oz`,
      );
    }

    // Rare earth forms (flag only — needs external price by form)
    if (input.mineralCode === "MIN_6_12") {
      const form = input.rareEarthForm ?? "preliminary";
      const priceMap: Record<RareEarthForm, string> = {
        dried: "Re Carbonate",
        preliminary: "Rare-Earth Mineral",
        oxide: "Rare Earth Oxide",
      };
      notes.push(
        `Rare Earth form: ${form} → use ${priceMap[form]} price (provided by marketPrice input)`,
      );
      applied.push("SC_RARE_EARTH_FORMS");
      if (form !== "oxide") {
        notes.push("SC_RARE_EARTH_NO_SPLIT: ໃຊ້ລາຄາສະເລ່ຍ × ບໍລິມາດທັງໝົດ ບໍ່ແຍກປະເພດທາດ");
        applied.push("SC_RARE_EARTH_NO_SPLIT");
      }
    }

    // ---- 5. Compute sales value + resource fee ----
    const salesValueUsd = quantity * effectivePrice * qualityFactor * moistureFactor;
    let resourceFeeUsd = 0;
    let resourceFeeLak: number | undefined;

    if (royalty.rateUnit === "percent") {
      resourceFeeUsd = salesValueUsd * (royalty.rate / 100);
    } else if (royalty.rateUnit === "lak_per_m3") {
      // Article 8 water — fee is in LAK directly
      resourceFeeLak = quantity * royalty.rate;
      notes.push(`Water royalty: ${quantity} m³ × ${royalty.rate} LAK/m³ = ${resourceFeeLak} LAK`);
    } else if (royalty.rateUnit === "negotiable") {
      warnings.push(
        "Article 5/ກ-12 (Oil & Gas): rate is negotiable case-by-case. Not auto-computed.",
      );
    }

    return {
      mineralCode: royalty.code,
      mineralNameLao: royalty.nameLao,
      legalArticle: royalty.legalArticle,
      ratePercent: royalty.rate,
      rateUnit: royalty.rateUnit,
      inputs: input,
      effectivePrice,
      effectivePriceSource: priceSource,
      quantityNormalized: quantity,
      quantityUnitUsed: unitUsed,
      qualityFactor,
      moistureFactor,
      salesValueUsd,
      resourceFeeUsd,
      resourceFeeLak,
      appliedConditions: applied,
      notes,
      warnings,
    };
  }

  // ====================================================================
  // Internal helpers
  // ====================================================================

  private static ironQualityFactor(q: number): number {
    // Pin >65 or <58, else interpolate
    if (q >= 65) return 65 / 65;
    if (q < 58) return 58 / 65;
    return q / 65;
  }

  private static mineralCodeToCoalType(code: string): CoalType | null {
    const map: Record<string, CoalType> = {
      MIN_11_1: "lignite",
      MIN_11_2: "sub_bituminous",
      MIN_11_3: "bituminous",
      MIN_11_4: "anthracite",
      MIN_11_5: "peat",
      MIN_11_6: "oil_shale",
    };
    return map[code] ?? null;
  }
}
