export type GovRevenueCategoryRow = {
  categoryName?: string | null;
  categoryCode?: string | number | null;
  taxCode?: string | number | null;
};

const INVISIBLE_TEXT = /[\u00ad\u200b-\u200d\ufeff]/g;

export function normalizeRevenueText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFC")
    .replace(INVISIBLE_TEXT, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getRevenueAccountCode(row: GovRevenueCategoryRow): string {
  return String(row.taxCode ?? row.categoryCode ?? "").replace(/\D/g, "");
}

export function getRevenueAccountPrefix(
  row: GovRevenueCategoryRow,
  length = 3,
): string {
  return getRevenueAccountCode(row).slice(0, length);
}

export function isGovRevenueFineRow(row: GovRevenueCategoryRow): boolean {
  const code = getRevenueAccountCode(row);
  const prefix2 = code.slice(0, 2);
  const prefix3 = code.slice(0, 3);
  const category = normalizeRevenueText(row.categoryName);

  return (
    prefix2 === "85" ||
    prefix3 === "834" ||
    code === "83200300" ||
    category.includes("ປັບ") ||
    category.includes("ຮິບ") ||
    category.includes("ຮີບ")
  );
}

export function isGovRevenueOtherRevenueRow(
  row: GovRevenueCategoryRow,
): boolean {
  const prefix3 = getRevenueAccountPrefix(row, 3);
  const category = normalizeRevenueText(row.categoryName);

  return prefix3 === "873" || category.includes("ລາຍຮັບອື່ນ");
}

export function isGovRevenueServiceRow(row: GovRevenueCategoryRow): boolean {
  const prefix3 = getRevenueAccountPrefix(row, 3);
  const category = normalizeRevenueText(row.categoryName);

  return (
    prefix3 === "832" ||
    prefix3 === "837" ||
    category.includes("ຄ່າບໍລິການ") ||
    category.includes("ບໍລິການເຕັກນິກ") ||
    category.includes("ວິຊາການ") ||
    category.includes("ສຳຫລວດ") ||
    category.includes("ສຳຫຼວດ") ||
    category.includes("ສໍາຫຼວດ")
  );
}
