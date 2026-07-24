import { useQuery } from "@tanstack/react-query";
import { useBcelRate } from "@/hooks/useBcelRate";
import { formatLaoDate } from "@/lib/datetime";
import {
  buildTopObligationPayers,
  type ObligationCategory,
  type ObligationRevenueRow,
  type TopObligationPayer,
} from "./overviewObligationPayers";
const QUERY_LIMIT = "10000";

type RevenueRow = {
  tin?: string | null;
  companyName?: string | null;
  nameLao?: string | null;
  amount?: number | string | null;
  payAmt?: number | string | null;
  paymentDate?: string | null;
  filingType?: string | null;
  categoryName?: string | null;
  minerals?: string | null;
  province?: string | null;
};

type CustomsRow = {
  tin?: string | null;
  companyName?: string | null;
  declarationType?: string | null;
  invoiceAmountFcx?: number | string | null;
  invoiceAmountNmu?: number | string | null;
  invoice_amount_nmu?: number | string | null;
  totalTax?: number | string | null;
  total_tax?: number | string | null;
  cdAmount?: number | string | null;
  vatAmount?: number | string | null;
  excAmount?: number | string | null;
  exdAmount?: number | string | null;
  btAmount?: number | string | null;
  edrAmount?: number | string | null;
  customsOffice?: string | null;
  cuoCod?: string | null;
  goodsDescription?: string | null;
  gdsDsc?: string | null;
  quantity?: number | string | null;
  quantityUnit?: string | null;
  hsCode?: string | null;
  tarHsc?: string | null;
  receiptDate?: string | null;
  regDate?: string | null;
};

type RevenueBucket = {
  lak: number;
  usd: number;
};

type MineralBreakdownItem = {
  id: number;
  label: string;
  taxes: number;
  royalty: number;
  concession: number;
  otherRevenue: number;
  total: number;
  sharePercentage: number;
};

type DashboardData = {
  fees_and_taxes: {
    taxes: RevenueBucket;
    resource: RevenueBucket;
    customs: RevenueBucket;
    fees: RevenueBucket;
    concession: RevenueBucket;
    fines_others: RevenueBucket;
  };
  sale_summary: {
    sale_today: {
      total_sale: number;
      export_sale: number;
      domestic_sale: number;
      date_label: string;
    };
    ytd: {
      total_sale: number;
      export_sale: number;
      domestic_sale: number;
      year_label: string;
    };
    total_sale_month: Array<{
      month: string;
      total_sale: number;
    }>;
    export_vs_domestics_month: Array<{
      month: string;
      export_total: number;
      domestic_total: number;
    }>;
  };
  top_export_products: Array<{
    code: string;
    name: string;
    total: number;
    percent: number;
    quantity: number;
    unit: string;
  }>;
  top_export_companies: Array<{
    company_name: string;
    tin: string | null;
    export_total: number;
  }>;
  top_export_customs_offices: Array<{
    ide_cuo_nam: string;
    export_total: number;
  }>;
  top_concession_payers: Array<{
    rank: number;
    name: string;
    total: number;
  }>;
  top_obligation_payers: TopObligationPayer[];
  chart_taxes_fee: Array<{
    company: string;
    concessions: number;
    naturalResourceFee: number;
    otherTaxes: number;
    total: number;
  }>;
  top_violators: Array<{
    name: string;
    tin: string | null;
    amount: number;
  }>;
  top_paid: Array<{
    name: string;
    tin: string | null;
    amount: number;
  }>;
  province_revenue_breakdown: Array<{
    province: string;
    taxes: number;
    royalty: number;
    concession: number;
    fees: number;
    fines: number;
    totalLak: number;
    companies: number;
    sharePercentage: number;
  }>;
  mineral_revenue_breakdown: MineralBreakdownItem[];
};

const emptyBucket = (): RevenueBucket => ({
  lak: 0,
  usd: 0,
});

const toNumber = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toText = (value: unknown): string => String(value ?? "").trim();

const toBucket = (lak: number, rate: number): RevenueBucket => ({
  lak,
  usd: rate > 0 ? lak / rate : 0,
});

const revenueAmount = (row: RevenueRow): number => {
  return toNumber(row.amount ?? row.payAmt);
};

const customsValueInLak = (row: CustomsRow, rate: number): number => {
  const fcx = toNumber(row.invoiceAmountFcx);
  if (fcx > 0) return fcx * rate;
  return toNumber(row.invoiceAmountNmu);
};

const customsTax = (row: CustomsRow): number => {
  const invoiceAmountNmu = row.invoice_amount_nmu ?? row.invoiceAmountNmu;
  if (
    invoiceAmountNmu !== null &&
    invoiceAmountNmu !== undefined &&
    invoiceAmountNmu !== ""
  ) {
    return toNumber(invoiceAmountNmu);
  }

  const directTax = row.total_tax ?? row.totalTax;
  if (directTax !== null && directTax !== undefined && directTax !== "") {
    return toNumber(directTax);
  }

  return (
    toNumber(row.cdAmount) +
    toNumber(row.vatAmount) +
    toNumber(row.excAmount) +
    toNumber(row.exdAmount) +
    toNumber(row.btAmount) +
    toNumber(row.edrAmount)
  );
};

const companyLabel = (row: { companyName?: string | null; nameLao?: string | null; tin?: string | null }): string => {
  return toText(row.companyName) || toText(row.nameLao) || toText(row.tin) || "Unknown";
};

const customsDate = (row: CustomsRow): string => {
  return toText(row.receiptDate) || toText(row.regDate);
};

const monthKeyFromDate = (value: string): string => {
  if (!value) return "";
  const normalized = value.slice(0, 7);
  return /^\d{4}-\d{2}$/.test(normalized) ? normalized : "";
};

const formatTradeDateLabel = (value: string): string => {
  return formatLaoDate(value) || toText(value);
};

const tradeDateTime = (value: string): number => {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
};

const tradeDateYear = (value: string): number => {
  const label = formatTradeDateLabel(value);
  const year = Number(label.slice(-4));
  if (Number.isFinite(year)) return year;
  const fallbackYear = Number(toText(value).slice(0, 4));
  return Number.isFinite(fallbackYear) ? fallbackYear : 0;
};

const isSameTradeDate = (left: string, right: string): boolean => {
  const leftLabel = formatTradeDateLabel(left);
  const rightLabel = formatTradeDateLabel(right);
  return !!leftLabel && leftLabel === rightLabel;
};

const normalizeMineralKeys = (value: unknown): string[] => {
  const text = toText(value);
  if (!text) return [];

  const parts = text
    .split(/[,;/|]+/g)
    .map((item) => item.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [text];
  }

  return Array.from(new Set(parts));
};

const fetchRows = async <T>(endpoint: string): Promise<T[]> => {
  const res = await fetch(endpoint, { credentials: "include" });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${endpoint}: ${res.status}`);
  }

  const json = await res.json();
  return Array.isArray(json?.data) ? json.data : [];
};

const settledRows = async <T>(endpoint: string): Promise<T[]> => {
  try {
    return await fetchRows<T>(endpoint);
  } catch (err) {
    console.warn(`[OverviewDashboard] ${endpoint}`, err);
    return [];
  }
};

const sumRevenueRows = (rows: RevenueRow[]): number => {
  return rows.reduce((sum, row) => sum + revenueAmount(row), 0);
};

export const buildTradeSummary = (customsRows: CustomsRow[], rate: number) => {
  const latestDate = customsRows.reduce((latest, row) => {
    const date = customsDate(row);
    if (!date) return latest;
    if (!latest) return date;
    return tradeDateTime(date) > tradeDateTime(latest) ? date : latest;
  }, "");

  const latestYear = customsRows.reduce((maxYear, row) => {
    const year = tradeDateYear(customsDate(row));
    return Number.isFinite(year) ? Math.max(maxYear, year) : maxYear;
  }, 0);

  const latestDateRows = latestDate
    ? customsRows.filter((row) => isSameTradeDate(customsDate(row), latestDate))
    : [];
  const latestYearRows = latestYear
    ? customsRows.filter((row) => tradeDateYear(customsDate(row)) === latestYear)
    : [];

  const totalSaleMonthMap = new Map<string, number>();
  const exportImportMonthMap = new Map<
    string,
    { exportTotal: number; importTotal: number; total: number }
  >();

  customsRows.forEach((row) => {
    const date = customsDate(row);
    const monthKey = monthKeyFromDate(date);
    if (!monthKey) return;

    const type = toText(row.declarationType);
    const value = customsValueInLak(row, rate);

    totalSaleMonthMap.set(monthKey, (totalSaleMonthMap.get(monthKey) ?? 0) + value);

    const current = exportImportMonthMap.get(monthKey) ?? {
      exportTotal: 0,
      importTotal: 0,
      total: 0,
    };

    current.total += value;
    if (type.startsWith("EX")) current.exportTotal += value;
    if (type.startsWith("IM")) current.importTotal += value;
    exportImportMonthMap.set(monthKey, current);
  });

  const summarizeTrade = (rows: CustomsRow[]) => {
    return rows.reduce(
      (acc, row) => {
        const type = toText(row.declarationType);
        const value = customsValueInLak(row, rate);
        acc.total += value;
        if (type.startsWith("EX")) acc.export += value;
        if (type.startsWith("IM")) acc.import += value;
        return acc;
      },
      { total: 0, export: 0, import: 0 },
    );
  };

  const latestDateSummary = summarizeTrade(latestDateRows);
  const latestYearSummary = summarizeTrade(latestYearRows);

  return {
    sale_today: {
      total_sale: latestDateSummary.total,
      export_sale: latestDateSummary.export,
      domestic_sale: latestDateSummary.import,
      date_label: latestDate ? formatTradeDateLabel(latestDate) : "-",
    },
    ytd: {
      total_sale: latestYearSummary.total,
      export_sale: latestYearSummary.export,
      domestic_sale: latestYearSummary.import,
      year_label: latestYear ? String(latestYear) : "-",
    },
    total_sale_month: Array.from(totalSaleMonthMap.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([month, totalSale]) => ({
        month,
        total_sale: totalSale,
      })),
    export_vs_domestics_month: Array.from(exportImportMonthMap.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([month, values]) => ({
        month,
        export_total: values.exportTotal,
        domestic_total: values.importTotal,
      })),
  };
};

/**
 * Customs goods-description fields concatenate the mineral type with a
 * verbose shipment count (e.g. "ໂລຫະຄຳສຳເລັດຮູບ(ແທ່ງຄຳສຳເລັດຮູບ)
 * ຈຳນວນ:14 ກ່ອງ: 27 ແທ່ງ: 8,803.58 ອອນ ໝັງສືແຈ້ງການຈຳຫນາຍ..."). The
 * dashboard only needs the mineral *type*, so we trim everything from
 * the first occurrence of any "shipment chatter" marker.
 *
 * Heuristic list, applied in `min(index)` order:
 *   - any opening parenthesis  (Lao or ASCII)
 *   - any digit                 (counts, percentages, dates)
 *   - " ຈຳນວນ"                  (Lao "quantity")
 *   - any ASCII letter          (codes like INV:SPN-0573)
 *
 * If none of these markers appear, the raw string is returned trimmed.
 */
const shortenMineralName = (raw: string) => {
  if (!raw) return raw;
  const cutoffs: number[] = [];
  const pushIfFound = (needle: string) => {
    const i = raw.indexOf(needle);
    if (i > 0) cutoffs.push(i);
  };
  pushIfFound(" ຈຳນວນ");
  pushIfFound(" ຈໍານວນ"); // alternative spelling with ໍ
  // Cut at any open paren — handles "ໂລຫະຄຳສຳເລັດຮູບ(ແທ່ງ..."
  pushIfFound("(");
  pushIfFound("（"); // full-width paren just in case
  // Cut at the first digit anywhere in the string. Mineral *names*
  // don't contain digits, so the first digit always marks the start
  // of shipment metadata. Catches "ແຮ່ທອງແດງເຂັ້ມຂຸ້ນ 18.73%" plus
  // anything followed by counts/dates.
  const digitMatch = raw.match(/\d/);
  if (digitMatch && (digitMatch.index ?? -1) > 0) {
    cutoffs.push(digitMatch.index!);
  }
  // Cut at the first ASCII letter sequence (INV:SPN-0573 etc.).
  const asciiMatch = raw.match(/[A-Za-z]{2,}/);
  if (asciiMatch && (asciiMatch.index ?? -1) > 0) {
    cutoffs.push(asciiMatch.index!);
  }
  if (cutoffs.length === 0) return raw.trim();
  // Slice at the earliest cut, then strip any trailing punctuation
  // /whitespace that was attached to the preceding word.
  return raw.slice(0, Math.min(...cutoffs)).replace(/[\s,:;.()]+$/, "").trim();
};

const buildTopExportProducts = (customsRows: CustomsRow[], rate: number) => {
  const exportRows = customsRows.filter((row) =>
    toText(row.declarationType).startsWith("EX"),
  );

  const grouped = new Map<
    string,
    {
      code: string;
      name: string;
      total: number;
      // Declared quantity summed per unit code (KGM/NAR/MTQ/…). Kept
      // per-unit because a few HS codes mix units and adding e.g. kg to
      // pieces is meaningless — at display time we surface the dominant
      // unit's total only.
      quantityByUnit: Map<string, number>;
    }
  >();

  exportRows.forEach((row) => {
    const code = toText(row.hsCode) || toText(row.tarHsc) || "UNCATEGORIZED";
    const rawName =
      toText(row.goodsDescription) || toText(row.gdsDsc) || code;
    const name = shortenMineralName(rawName) || code;
    const current =
      grouped.get(code) ?? { code, name, total: 0, quantityByUnit: new Map() };
    current.total += customsValueInLak(row, rate);
    const qty = toNumber(row.quantity);
    if (qty > 0) {
      const unit = toText(row.quantityUnit);
      current.quantityByUnit.set(
        unit,
        (current.quantityByUnit.get(unit) ?? 0) + qty,
      );
    }
    if (!current.name || current.name === "UNCATEGORIZED") {
      current.name = name;
    }
    grouped.set(code, current);
  });

  const totalValue = Array.from(grouped.values()).reduce(
    (sum, row) => sum + row.total,
    0,
  );

  // Pick the unit carrying the largest summed quantity as the
  // representative one; never add across incompatible units.
  const dominantQuantity = (byUnit: Map<string, number>) => {
    let quantity = 0;
    let unit = "";
    byUnit.forEach((q, u) => {
      if (q > quantity) {
        quantity = q;
        unit = u;
      }
    });
    return { quantity, unit };
  };

  // Cap raised to 50: the dashboard table is now scrollable, so the
  // user can browse past the headline 6 without re-fetching.
  return Array.from(grouped.values())
    .sort((left, right) => right.total - left.total)
    .slice(0, 50)
    .map((row) => {
      const { quantity, unit } = dominantQuantity(row.quantityByUnit);
      return {
        code: row.code,
        name: row.name,
        total: row.total,
        percent: totalValue > 0 ? (row.total / totalValue) * 100 : 0,
        quantity,
        unit,
      };
    });
};

const buildTopExportCompanies = (
  customsRows: CustomsRow[],
  rate: number,
  /** TIN → Lao company name. Customs rows often arrive without
   * companyName/nameLao populated (just the TIN), so we look the
   * real name up here instead of falling back to the TIN string. */
  tinToName: Map<string, string>,
) => {
  const exportRows = customsRows.filter((row) =>
    toText(row.declarationType).startsWith("EX"),
  );

  const grouped = new Map<
    string,
    { company_name: string; tin: string | null; export_total: number }
  >();

  exportRows.forEach((row) => {
    const tinText = toText(row.tin);
    // Whitespace-normalised TIN, used as the lookup key against the
    // companies map (which is also normalised). Trivial format
    // differences ("455 303449900" etc.) no longer break matching.
    const tinKey = tinText.replace(/\s+/g, "");
    const key = tinText || companyLabel(row);
    // Resolution: find a name that is NOT just the TIN. Returns null
    // when there's nothing real — the UI then falls back to the TIN
    // string itself on its own (this empty-vs-TIN distinction is what
    // makes the "upgrade in place" step below actually fire).
    const customsName = toText(row.companyName);
    const mapName = tinKey ? tinToName.get(tinKey) ?? null : null;
    const candidates = [customsName, mapName].filter(
      (n): n is string => !!n && n.replace(/\s+/g, "") !== tinKey,
    );
    const realName = candidates[0] ?? null;

    const current = grouped.get(key) ?? {
      company_name: realName ?? "",
      tin: tinText || null,
      export_total: 0,
    };
    // Upgrade in place — first row to bring a real name wins, even if
    // earlier rows for this TIN had only the TIN.
    if (!current.company_name && realName) {
      current.company_name = realName;
    }
    current.export_total += customsValueInLak(row, rate);
    grouped.set(key, current);
  });

  return Array.from(grouped.values())
    .sort((left, right) => right.export_total - left.export_total)
    .slice(0, 50);
};

const buildTopExportCustomsOffices = (customsRows: CustomsRow[], rate: number) => {
  const exportRows = customsRows.filter((row) =>
    toText(row.declarationType).startsWith("EX"),
  );

  const grouped = new Map<string, { ide_cuo_nam: string; export_total: number }>();

  exportRows.forEach((row) => {
    const label = toText(row.customsOffice) || toText(row.cuoCod);
    if (!label) return;

    const current = grouped.get(label) ?? {
      ide_cuo_nam: label,
      export_total: 0,
    };
    current.export_total += customsValueInLak(row, rate);
    grouped.set(label, current);
  });

  // Cap raised 10 → 50 so the scrollable card can show every office.
  return Array.from(grouped.values())
    .sort((left, right) => right.export_total - left.export_total)
    .slice(0, 50);
};

const buildTopConcessionPayers = (rows: RevenueRow[]) => {
  const grouped = new Map<string, { name: string; total: number }>();

  rows.forEach((row) => {
    const key = toText(row.tin) || companyLabel(row);
    const current = grouped.get(key) ?? {
      name: companyLabel(row),
      total: 0,
    };
    current.total += revenueAmount(row);
    grouped.set(key, current);
  });

  return Array.from(grouped.values())
    .sort((left, right) => right.total - left.total)
    .slice(0, 10)
    .map((row, index) => ({
      rank: index + 1,
      name: row.name,
      total: row.total,
    }));
};

const buildChartTaxesFee = (taxRows: RevenueRow[], royaltyRows: RevenueRow[], concessionRows: RevenueRow[]) => {
  const grouped = new Map<
    string,
    {
      company: string;
      concessions: number;
      naturalResourceFee: number;
      otherTaxes: number;
      total: number;
    }
  >();

  const ensureCompany = (row: RevenueRow) => {
    const key = toText(row.tin) || companyLabel(row);
    const current = grouped.get(key) ?? {
      company: companyLabel(row),
      concessions: 0,
      naturalResourceFee: 0,
      otherTaxes: 0,
      total: 0,
    };
    grouped.set(key, current);
    return current;
  };

  taxRows.forEach((row) => {
    const current = ensureCompany(row);
    current.otherTaxes += revenueAmount(row) / 1_000_000_000;
  });

  royaltyRows.forEach((row) => {
    const current = ensureCompany(row);
    current.naturalResourceFee += revenueAmount(row) / 1_000_000_000;
  });

  concessionRows.forEach((row) => {
    const current = ensureCompany(row);
    current.concessions += revenueAmount(row) / 1_000_000_000;
  });

  return Array.from(grouped.values())
    .map((row) => ({
      ...row,
      total: row.concessions + row.naturalResourceFee + row.otherTaxes,
    }))
    .sort((left, right) => right.total - left.total)
    .slice(0, 12);
};

const buildViolations = (
  fineRows: RevenueRow[],
  tinToName: Map<string, string>,
) => {
  // Group by TIN so each row is a company with (a) its raw violation
  // case count and (b) its paid penalty total. Each map value carries
  // both metrics so the two cards can rank the same companies by
  // different dimensions.
  const byCompany = new Map<
    string,
    { name: string; tin: string | null; cases: number; amount: number }
  >();

  fineRows.forEach((row) => {
    const tinText = toText(row.tin);
    const tinKey = tinText.replace(/\s+/g, "");
    const key = tinKey || companyLabel(row);
    const customsName = toText(row.companyName);
    const mapName = tinKey ? tinToName.get(tinKey) ?? null : null;
    const candidates = [customsName, mapName].filter(
      (n): n is string => !!n && n.replace(/\s+/g, "") !== tinKey,
    );
    const realName = candidates[0] ?? null;

    const current = byCompany.get(key) ?? {
      name: realName ?? "",
      tin: tinText || null,
      cases: 0,
      amount: 0,
    };
    // Upgrade — first row to bring a real name claims the group.
    if (!current.name && realName) {
      current.name = realName;
    }
    current.cases += 1;
    current.amount += revenueAmount(row);
    byCompany.set(key, current);
  });

  const companies = Array.from(byCompany.values());

  return {
    // Cap raised 10 → 50 so the dashboard cards can scroll past the
    // headline top 10.
    top_violators: [...companies]
      .sort((left, right) => right.cases - left.cases)
      .slice(0, 50)
      .map((c) => ({ name: c.name, tin: c.tin, amount: c.cases })),
    top_paid: [...companies]
      .sort((left, right) => right.amount - left.amount)
      .slice(0, 50)
      .map((c) => ({ name: c.name, tin: c.tin, amount: c.amount })),
  };
};

const buildMineralRevenueBreakdown = (
  taxRows: RevenueRow[],
  royaltyRows: RevenueRow[],
  concessionRows: RevenueRow[],
  feeRows: RevenueRow[],
  fineRows: RevenueRow[],
): MineralBreakdownItem[] => {
  const grouped = new Map<
    string,
    {
      label: string;
      taxes: number;
      royalty: number;
      concession: number;
      otherRevenue: number;
      total: number;
    }
  >();

  const addRow = (
    rows: RevenueRow[],
    key: "taxes" | "royalty" | "concession" | "otherRevenue",
  ) => {
    rows.forEach((row) => {
      const mineralLabels = normalizeMineralKeys(row.minerals);
      const categoryLabels = normalizeMineralKeys(row.categoryName);
      const filingLabels = normalizeMineralKeys(row.filingType);

      let resolvedLabels = mineralLabels;
      if (resolvedLabels.length === 0) resolvedLabels = categoryLabels;
      if (resolvedLabels.length === 0) resolvedLabels = filingLabels;
      if (resolvedLabels.length === 0) {
        resolvedLabels = [
          toText(row.categoryName) || toText(row.filingType) || "Unknown",
        ];
      }

      resolvedLabels.forEach((label) => {
        const current = grouped.get(label) ?? {
          label,
          taxes: 0,
          royalty: 0,
          concession: 0,
          otherRevenue: 0,
          total: 0,
        };
        current[key] += revenueAmount(row);
        grouped.set(label, current);
      });
    });
  };

  addRow(taxRows, "taxes");
  addRow(royaltyRows, "royalty");
  addRow(concessionRows, "concession");
  addRow(feeRows, "otherRevenue");
  addRow(fineRows, "otherRevenue");

  const totalRevenue = Array.from(grouped.values()).reduce(
    (sum, row) =>
      sum + row.taxes + row.royalty + row.concession + row.otherRevenue,
    0,
  );

  return Array.from(grouped.values())
    .map((row, index) => {
      const total =
        row.taxes + row.royalty + row.concession + row.otherRevenue;
      return {
        id: index + 1,
        label: row.label,
        taxes: row.taxes,
        royalty: row.royalty,
        concession: row.concession,
        otherRevenue: row.otherRevenue,
        total,
        sharePercentage:
          totalRevenue > 0 ? Math.round((total / totalRevenue) * 100) : 0,
      };
    })
    .sort((left, right) => right.total - left.total)
    .slice(0, 12);
};

const buildProvinceRevenueBreakdown = (
  taxRows: RevenueRow[],
  royaltyRows: RevenueRow[],
  concessionRows: RevenueRow[],
  feeRows: RevenueRow[],
  fineRows: RevenueRow[],
) => {
  const grouped = new Map<
    string,
    {
      province: string;
      taxes: number;
      royalty: number;
      concession: number;
      fees: number;
      fines: number;
      companies: Set<string>;
    }
  >();

  const addRows = (
    rows: RevenueRow[],
    key: "taxes" | "royalty" | "concession" | "fees" | "fines",
  ) => {
    rows.forEach((row) => {
      const province = toText(row.province);
      if (!province) return;

      const current = grouped.get(province) ?? {
        province,
        taxes: 0,
        royalty: 0,
        concession: 0,
        fees: 0,
        fines: 0,
        companies: new Set<string>(),
      };

      current[key] += revenueAmount(row);
      if (toText(row.tin)) current.companies.add(toText(row.tin));
      grouped.set(province, current);
    });
  };

  addRows(taxRows, "taxes");
  addRows(royaltyRows, "royalty");
  addRows(concessionRows, "concession");
  addRows(feeRows, "fees");
  addRows(fineRows, "fines");

  const grandTotal = Array.from(grouped.values()).reduce((sum, row) => {
    return sum + row.taxes + row.royalty + row.concession + row.fees + row.fines;
  }, 0);

  return Array.from(grouped.values())
    .map((row) => {
      const totalLak =
        row.taxes + row.royalty + row.concession + row.fees + row.fines;
      return {
        province: row.province,
        taxes: row.taxes,
        royalty: row.royalty,
        concession: row.concession,
        fees: row.fees,
        fines: row.fines,
        totalLak,
        companies: row.companies.size,
        sharePercentage:
          grandTotal > 0 ? Math.round((totalLak / grandTotal) * 100) : 0,
      };
    })
    .sort((left, right) => right.totalLak - left.totalLak);
};

const emptyDashboardData = (): DashboardData => ({
  fees_and_taxes: {
    taxes: emptyBucket(),
    resource: emptyBucket(),
    customs: emptyBucket(),
    fees: emptyBucket(),
    concession: emptyBucket(),
    fines_others: emptyBucket(),
  },
  sale_summary: {
    sale_today: {
      total_sale: 0,
      export_sale: 0,
      domestic_sale: 0,
      date_label: "-",
    },
    ytd: {
      total_sale: 0,
      export_sale: 0,
      domestic_sale: 0,
      year_label: "-",
    },
    total_sale_month: [],
    export_vs_domestics_month: [],
  },
  top_export_products: [],
  top_export_companies: [],
  top_export_customs_offices: [],
  top_concession_payers: [],
  top_obligation_payers: [],
  chart_taxes_fee: [],
  top_violators: [],
  top_paid: [],
  province_revenue_breakdown: [],
  mineral_revenue_breakdown: [],
});

/* Free-text search haystacks — date filtering is now done server-side via
 * startDate/endDate, so the only client-side filter left is the search box. */
const revenueSearchHaystack = (row: RevenueRow): string =>
  `${toText(row.companyName)} ${toText(row.nameLao)} ${toText(row.tin)} ${toText(
    row.minerals,
  )} ${toText(row.categoryName)}`.toLowerCase();

const customsSearchHaystack = (row: CustomsRow): string =>
  `${toText(row.companyName)} ${toText(row.tin)} ${toText(
    row.goodsDescription,
  )} ${toText(row.gdsDsc)} ${toText(row.customsOffice)}`.toLowerCase();

export function useDashboardSummary(
  opts: { startDate?: string; endDate?: string; search?: string } = {},
) {
  const { startDate, endDate, search = "" } = opts;
  const searchTerm = search.trim().toLowerCase();
  const bcelRate = useBcelRate();
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: [
      "overview-dashboard-composed",
      startDate,
      endDate,
      searchTerm,
      bcelRate,
    ],
    queryFn: async () => {
      // Real date-range filter pushed to the API (day precision); "" = no bound.
      const dateQs = () => {
        const q = new URLSearchParams({ limit: QUERY_LIMIT });
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);
        return q.toString();
      };
      const [
        rawTaxRows,
        rawCustomsRows,
        rawRoyaltyRows,
        rawFeeRows,
        rawConcessionRows,
        rawFineRows,
        rawCompanies,
      ] = await Promise.all([
        settledRows<RevenueRow>(`/api/gov-revenue/taxes?${dateQs()}`),
        settledRows<CustomsRow>(`/api/customs?${dateQs()}`),
        settledRows<RevenueRow>(`/api/gov-revenue/resources?${dateQs()}`),
        settledRows<RevenueRow>(`/api/gov-revenue/fees?${dateQs()}`),
        settledRows<RevenueRow>(`/api/gov-revenue/concession-fees?${dateQs()}`),
        settledRows<RevenueRow>(`/api/gov-revenue/fines?${dateQs()}`),
        // Dedicated TIN → name lookup endpoint that bypasses every
        // cache layer (60-sec backend cache on /api/companies, React
        // Query, etc.) and the auth-scope reducer. Reads direct from
        // the companies table and only returns rows where the
        // resolved name is a REAL name (not the TIN itself echoed
        // back as the auto-seed sometimes does). The dashboard's
        // resolver can then treat any TIN missing from this list as
        // genuinely unresolved.
        (async () => {
          try {
            const res = await fetch(`/api/companies/tin-name-map`, {
              credentials: "include",
            });
            if (!res.ok) return [];
            const json = await res.json();
            const rows = Array.isArray(json?.data) ? json.data : [];
            // Shape: [{ tin, name }] — reshape to the previous lookup
            // input shape so the map builder below stays the same.
            return rows.map((r: { tin: string; name: string }) => ({
              tin: r.tin,
              nameLao: r.name,
            }));
          } catch (err) {
            console.warn(
              "[OverviewDashboard] /api/companies/tin-name-map",
              err,
            );
            return [];
          }
        })(),
      ]);

      // Build the TIN → name map once, share it with all builders that
      // need it. The companies API returns `nameLao` and
      // `concessionName`; either is a real name. TINs are normalised
      // (whitespace stripped) on both sides of the lookup so trivial
      // format differences don't break matches.
      //
      // BUG FIX: skip names that are themselves just the TIN. The
      // auto-seed seeds `name_lao = tin` for orphan customs rows, so
      // without this filter the map appears full but every entry
      // resolves back to the TIN string — defeating the whole point of
      // the lookup.
      const tinToCompanyName = new Map<string, string>();
      rawCompanies.forEach((c: any) => {
        const tin = toText(c.tin).replace(/\s+/g, "");
        if (!tin) return;
        const candidates = [
          toText(c.nameLao),
          toText(c.concessionName),
          toText(c.companyName),
          toText(c.nameEn),
        ].filter((n) => n && n.replace(/\s+/g, "") !== tin);
        if (candidates.length === 0) return;
        tinToCompanyName.set(tin, candidates[0]);
      });

      // Date is already filtered by the API; apply the search box (if any)
      // client-side across all datasets so every card/chart reflects it.
      const applySearch = <T,>(rows: T[], hay: (r: T) => string): T[] =>
        searchTerm ? rows.filter((r) => hay(r).includes(searchTerm)) : rows;
      const taxRows = applySearch(rawTaxRows, revenueSearchHaystack);
      const customsRows = applySearch(rawCustomsRows, customsSearchHaystack);
      const royaltyRows = applySearch(rawRoyaltyRows, revenueSearchHaystack);
      const feeRows = applySearch(rawFeeRows, revenueSearchHaystack);
      const concessionRows = applySearch(rawConcessionRows, revenueSearchHaystack);
      const fineRows = applySearch(rawFineRows, revenueSearchHaystack);

      const taxesLak = sumRevenueRows(taxRows);
      const royaltyLak = sumRevenueRows(royaltyRows);
      const feesLak = sumRevenueRows(feeRows);
      const concessionLak = sumRevenueRows(concessionRows);
      const finesLak = sumRevenueRows(fineRows);
      const customsLak = customsRows.reduce(
        (sum, row) => sum + customsTax(row),
        0,
      );
      const customsObligationRows: ObligationRevenueRow[] = customsRows.map(
        (row) => ({
          tin: row.tin,
          companyName: row.companyName,
          amount: customsTax(row),
          obligationCategory: "customs",
        }),
      );
      const withObligationCategory = (
        rows: RevenueRow[],
        obligationCategory: ObligationCategory,
      ): ObligationRevenueRow[] =>
        rows.map((row) => ({
          ...row,
          obligationCategory,
        }));
      const obligationRows: ObligationRevenueRow[] = [
        ...withObligationCategory(taxRows, "taxes"),
        ...withObligationCategory(royaltyRows, "royalty"),
        ...withObligationCategory(feeRows, "fees"),
        ...withObligationCategory(concessionRows, "concession"),
        ...withObligationCategory(fineRows, "fines"),
        ...customsObligationRows,
      ];

      return {
        fees_and_taxes: {
          taxes: toBucket(taxesLak, bcelRate),
          resource: toBucket(royaltyLak, bcelRate),
          customs: toBucket(customsLak, bcelRate),
          fees: toBucket(feesLak, bcelRate),
          concession: toBucket(concessionLak, bcelRate),
          fines_others: toBucket(finesLak, bcelRate),
        },
        sale_summary: buildTradeSummary(customsRows, bcelRate),
        top_export_products: buildTopExportProducts(customsRows, bcelRate),
        top_export_companies: buildTopExportCompanies(
          customsRows,
          bcelRate,
          tinToCompanyName,
        ),
        top_export_customs_offices: buildTopExportCustomsOffices(
          customsRows,
          bcelRate,
        ),
        top_concession_payers: buildTopConcessionPayers(concessionRows),
        top_obligation_payers: buildTopObligationPayers(
          obligationRows,
          tinToCompanyName,
        ),
        chart_taxes_fee: buildChartTaxesFee(
          taxRows,
          royaltyRows,
          concessionRows,
        ),
        ...buildViolations(fineRows, tinToCompanyName),
        province_revenue_breakdown: buildProvinceRevenueBreakdown(
          taxRows,
          royaltyRows,
          concessionRows,
          feeRows,
          fineRows,
        ),
        mineral_revenue_breakdown: buildMineralRevenueBreakdown(
          taxRows,
          royaltyRows,
          concessionRows,
          feeRows,
          fineRows,
        ),
      };
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return {
    dashboardData: data ?? emptyDashboardData(),
    isLoading,
  };
}
