import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ResourceMineral } from "@admin/lib/resourceFormula";

export interface ApiRoyaltyRate {
  code: string;
  legacyCode?: string;
  legalArticle: string;
  groupNo: string;
  nameLao: string;
  nameEn: string | null;
  rate: string | number;
  rateUnit: string;
  quantityUnit: string;
  priceBasis: string | null;
  /** Default fixed price in USD/unit — set during raw-data import for
   * minerals with a documented fixed price (e.g. limestone $15/t,
   * pagodite Grade-A $4500/t). Numeric strings from PostgreSQL NUMERIC. */
  defaultPriceUsd: string | number | null;
  /** Provenance for default_price_usd — e.g. "summary-formula.md §8.10". */
  defaultPriceSource: string | null;
  note: string | null;
  sortOrder: number | null;
  isActive: boolean;
}

const GROUP_TO_CATEGORY: Record<string, string> = {
  "5A_G1": "precious_stones",
  "5A_G2": "semi_precious",
  "5A_G3": "precious_metals",
  "5A_G4": "base_metals",
  "5A_G5": "iron_alloys",
  "5A_G6": "rare_metals",
  "5A_G7": "salt_chemical",
  "5A_G8": "industrial",
  "5A_G9": "earth_stone",
  "5A_G10": "decorative",
  "5A_G11": "coal",
  "5A_G12": "oil_gas",
  "5B": "construction",
  "6": "forest_products",
  "7": "electricity",
  "8": "water",
};

const UNIT_TO_FRONTEND: Record<string, string> = {
  ton: "t",
  m3: "m3",
  oz: "oz",
  gram: "g",
  kg: "kg",
  carat: "ct",
  liter: "l",
  piece: "pc",
  tree: "tree",
  kwh: "kWh",
};

export type MineralWithStatus = ResourceMineral & { isActive: boolean; code: string };

export function apiToResourceMineral(r: ApiRoyaltyRate): MineralWithStatus {
  const value = r.legacyCode && r.legacyCode !== "" ? r.legacyCode : r.code.toLowerCase();
  const defaultPrice =
    r.defaultPriceUsd != null && r.defaultPriceUsd !== ""
      ? Number(r.defaultPriceUsd)
      : undefined;
  return {
    value,
    labelLo: r.nameLao,
    labelEn: r.nameEn ?? "",
    rate: Number(r.rate),
    category: GROUP_TO_CATEGORY[r.groupNo] ?? "other",
    unit: UNIT_TO_FRONTEND[r.quantityUnit] ?? r.quantityUnit,
    isActive: r.isActive,
    code: r.code,
    defaultPriceUsd:
      defaultPrice != null && Number.isFinite(defaultPrice) && defaultPrice > 0
        ? defaultPrice
        : undefined,
    defaultPriceSource: r.defaultPriceSource?.trim() || undefined,
  };
}

export function useMineralRates(opts?: { includeInactive?: boolean }) {
  const includeInactive = opts?.includeInactive === true;
  return useQuery<MineralWithStatus[]>({
    queryKey: ["/assets/api/mineral-calculation/rates", { includeInactive }],
    queryFn: async () => {
      const url = includeInactive
        ? "/assets/api/mineral-calculation/rates?includeInactive=true"
        : "/assets/api/mineral-calculation/rates";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load mineral rates");
      const json = await res.json();
      const rows: ApiRoyaltyRate[] = json.data ?? [];
      return rows.map(apiToResourceMineral);
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function useToggleMineralVisibility() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { code: string; isActive: boolean }) => {
      const res = await fetch(
        `/api/mineral-calculation/rates/${encodeURIComponent(input.code)}/visibility`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: input.isActive }),
          credentials: "include",
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to update visibility");
      }
      return (await res.json()).data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/assets/api/mineral-calculation/rates"] });
    },
  });
}

export interface CoalPriceTier {
  id: number;
  coalType: string;
  coalTypeLao: string;
  kcalMin: number;
  kcalMax: number | null;
  priceDomesticUsd: string;
  priceExportUsd: string;
  tierOrder: number;
  isBenchmark: boolean;
}

export function useCoalPriceTiers() {
  return useQuery<CoalPriceTier[]>({
    queryKey: ["/assets/api/mineral-calculation/coal-tiers"],
    queryFn: async () => {
      const res = await fetch("/assets/api/mineral-calculation/coal-tiers", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load coal tiers");
      const json = await res.json();
      return json.data ?? [];
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function useSpecialConditions() {
  return useQuery<
    {
      id: number;
      code: string;
      conditionType: string;
      nameLao: string;
      description: string;
      mineralCodes: string[];
      logic: Record<string, unknown>;
      sourceRef: string;
      isImplemented: boolean;
    }[]
  >({
    queryKey: ["/assets/api/mineral-calculation/special-conditions"],
    queryFn: async () => {
      const res = await fetch("/assets/api/mineral-calculation/special-conditions", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load special conditions");
      const json = await res.json();
      return json.data ?? [];
    },
    staleTime: 60 * 60 * 1000,
  });
}
