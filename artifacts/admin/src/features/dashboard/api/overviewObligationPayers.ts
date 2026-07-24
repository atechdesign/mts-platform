export type ObligationCategory =
  | "customs"
  | "taxes"
  | "royalty"
  | "fees"
  | "concession"
  | "fines";

export type ObligationRevenueRow = {
  tin?: string | null;
  companyName?: string | null;
  nameLao?: string | null;
  amount?: number | string | null;
  payAmt?: number | string | null;
  obligationCategory?: ObligationCategory;
};

export type TopObligationPayer = {
  rank: number;
  name: string;
  tin: string | null;
  customs: number;
  taxes: number;
  royalty: number;
  fees: number;
  concession: number;
  fines: number;
  total: number;
};

const toText = (value: unknown): string => String(value ?? "").trim();

const toNumber = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizedTin = (tin: unknown): string => toText(tin).replace(/\s+/g, "");

const looksLikeTinName = (name: string, tinKey: string): boolean => {
  return !!tinKey && name.replace(/\s+/g, "") === tinKey;
};

const companyLabel = (
  row: ObligationRevenueRow,
  tinToName: Map<string, string>,
): string => {
  const tinKey = normalizedTin(row.tin);
  const rowCandidates = [toText(row.companyName), toText(row.nameLao)].filter(
    (name) => name && !looksLikeTinName(name, tinKey),
  );
  if (rowCandidates.length > 0) return rowCandidates[0];

  const mappedName = tinKey ? toText(tinToName.get(tinKey)) : "";
  if (mappedName && !looksLikeTinName(mappedName, tinKey)) return mappedName;

  return toText(row.tin) || "Unknown";
};

const revenueAmount = (row: ObligationRevenueRow): number => {
  return toNumber(row.amount ?? row.payAmt);
};

export function buildTopObligationPayers(
  rows: ReadonlyArray<ObligationRevenueRow>,
  tinToName: Map<string, string>,
  limit = 50,
): TopObligationPayer[] {
  const grouped = new Map<
    string,
    {
      name: string;
      tin: string | null;
      customs: number;
      taxes: number;
      royalty: number;
      fees: number;
      concession: number;
      fines: number;
      total: number;
    }
  >();

  rows.forEach((row) => {
    const amount = revenueAmount(row);
    if (amount <= 0) return;

    const tinText = toText(row.tin);
    const tinKey = normalizedTin(tinText);
    const key = tinKey || companyLabel(row, tinToName);
    const resolvedName = companyLabel(row, tinToName);
    const current = grouped.get(key) ?? {
      name: resolvedName,
      tin: tinText || null,
      customs: 0,
      taxes: 0,
      royalty: 0,
      fees: 0,
      concession: 0,
      fines: 0,
      total: 0,
    };

    if (
      current.name === current.tin ||
      current.name === "Unknown" ||
      looksLikeTinName(current.name, tinKey)
    ) {
      current.name = resolvedName;
    }
    if (!current.tin && tinText) current.tin = tinText;
    const category = row.obligationCategory ?? "taxes";
    current[category] += amount;
    current.total += amount;
    grouped.set(key, current);
  });

  return Array.from(grouped.values())
    .sort((left, right) => right.total - left.total)
    .slice(0, limit)
    .map((row, index) => ({
      rank: index + 1,
      name: row.name,
      tin: row.tin,
      customs: row.customs,
      taxes: row.taxes,
      royalty: row.royalty,
      fees: row.fees,
      concession: row.concession,
      fines: row.fines,
      total: row.total,
    }));
}
