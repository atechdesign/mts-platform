import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@admin/lib/useLanguage";

export interface MasterDataItem {
  id: number;
  category: string;
  code: string;
  nameLao: string;
  nameEn: string;
  data?: any;
  sortOrder: number;
  isActive: boolean;
}

/**
 * Fetch master_data rows by category.
 * Returns bilingual label helper based on current language.
 */
export function useMasterDataCategory(category: string) {
  const { language } = useLanguage();

  const { data: items = [], isLoading } = useQuery<MasterDataItem[]>({
    queryKey: ["/api/master-data", category],
    queryFn: async () => {
      const res = await fetch(
        `/api/master-data?category=${encodeURIComponent(category)}`,
        { credentials: "include" },
      );
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 5 * 60_000, // 5 min — reference data changes rarely
  });

  const label = (codeOrName: string): string => {
    const item =
      items.find((i) => i.code === codeOrName) ||
      items.find((i) => i.nameLao === codeOrName) ||
      items.find((i) => i.nameEn === codeOrName);
    if (!item) return codeOrName;
    return language === "lo" ? item.nameLao : item.nameEn;
  };

  const options = items
    .filter((i) => i.isActive)
    .map((i) => ({
      value: i.nameLao,
      label: language === "lo" ? i.nameLao : i.nameEn,
    }));

  const byCode = new Map(items.map((i) => [i.code, i]));

  return { items, options, label, byCode, isLoading };
}

// Convenience hooks for common categories
export const useRevenueTypes = () => useMasterDataCategory("revenue_type");
export const useTaxTypes = () => useMasterDataCategory("tax_type");
export const useFeeTypes = () => useMasterDataCategory("fee_type");
export const useMinerals = () => useMasterDataCategory("mineral");
export const useMineralCategories = () => useMasterDataCategory("mineral_category");
export const useProvinces = () => useMasterDataCategory("province");
export const useBusinessTypes = () => useMasterDataCategory("business_type");
export const useProjectStages = () => useMasterDataCategory("project_stage");
export const useCurrencies = () => useMasterDataCategory("currency");
