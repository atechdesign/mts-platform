import { useQuery } from "@tanstack/react-query";

const USD_TO_LAK = 21_700;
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
  }>;
  top_export_companies: Array<{
    company_name: string;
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
  chart_taxes_fee: Array<{
    company: string;
    concessions: number;
    naturalResourceFee: number;
    otherTaxes: number;
    total: number;
  }>;
  top_violators: Array<{
    name: string;
    amount: number;
  }>;
  top_paid: Array<{
    name: string;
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

const toBucket = (lak: number): RevenueBucket => ({
  lak,
  usd: lak / USD_TO_LAK,
});

const revenueAmount = (row: RevenueRow): number => {
  return toNumber(row.amount ?? row.payAmt);
};

const customsValue = (row: CustomsRow): number => {
  return toNumber(row.invoiceAmountFcx ?? row.invoiceAmountNmu);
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
  const res = await fetch(endpoint);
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

const buildTradeSummary = (customsRows: CustomsRow[]) => {
  const latestDate = customsRows.reduce((latest, row) => {
    const date = customsDate(row);
    return date > latest ? date : latest;
  }, "");

  const latestYear = customsRows.reduce((maxYear, row) => {
    const year = Number(customsDate(row).slice(0, 4));
    return Number.isFinite(year) ? Math.max(maxYear, year) : maxYear;
  }, 0);

  const latestDateRows = latestDate
    ? customsRows.filter((row) => customsDate(row) === latestDate)
    : [];
  const latestYearRows = latestYear
    ? customsRows.filter((row) => customsDate(row).startsWith(String(latestYear)))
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
    const value = customsValue(row);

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
        const value = customsValue(row);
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
      date_label: latestDate || "-",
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

const buildTopExportProducts = (customsRows: CustomsRow[]) => {
  const exportRows = customsRows.filter((row) =>
    toText(row.declarationType).startsWith("EX"),
  );

  const grouped = new Map<
    string,
    { code: string; name: string; total: number }
  >();

  exportRows.forEach((row) => {
    const code = toText(row.hsCode) || toText(row.tarHsc) || "UNCATEGORIZED";
    const name =
      toText(row.goodsDescription) || toText(row.gdsDsc) || code;
    const current = grouped.get(code) ?? { code, name, total: 0 };
    current.total += customsValue(row);
    if (!current.name || current.name === "UNCATEGORIZED") {
      current.name = name;
    }
    grouped.set(code, current);
  });

  const totalValue = Array.from(grouped.values()).reduce(
    (sum, row) => sum + row.total,
    0,
  );

  return Array.from(grouped.values())
    .sort((left, right) => right.total - left.total)
    .slice(0, 10)
    .map((row) => ({
      ...row,
      percent: totalValue > 0 ? (row.total / totalValue) * 100 : 0,
    }));
};

const buildTopExportCompanies = (customsRows: CustomsRow[]) => {
  const exportRows = customsRows.filter((row) =>
    toText(row.declarationType).startsWith("EX"),
  );

  const grouped = new Map<string, { company_name: string; export_total: number }>();

  exportRows.forEach((row) => {
    const key = toText(row.tin) || companyLabel(row);
    const current = grouped.get(key) ?? {
      company_name: companyLabel(row),
      export_total: 0,
    };
    current.export_total += customsValue(row);
    grouped.set(key, current);
  });

  return Array.from(grouped.values())
    .sort((left, right) => right.export_total - left.export_total)
    .slice(0, 10);
};

const buildTopExportCustomsOffices = (customsRows: CustomsRow[]) => {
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
    current.export_total += customsValue(row);
    grouped.set(label, current);
  });

  return Array.from(grouped.values())
    .sort((left, right) => right.export_total - left.export_total)
    .slice(0, 10);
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

const buildViolations = (fineRows: RevenueRow[]) => {
  const typeMap = new Map<string, number>();
  const companyMap = new Map<string, { name: string; amount: number }>();

  fineRows.forEach((row) => {
    const violationName =
      toText(row.filingType) || toText(row.categoryName) || "Unknown";
    typeMap.set(violationName, (typeMap.get(violationName) ?? 0) + 1);

    const key = toText(row.tin) || companyLabel(row);
    const current = companyMap.get(key) ?? {
      name: companyLabel(row),
      amount: 0,
    };
    current.amount += revenueAmount(row);
    companyMap.set(key, current);
  });

  return {
    top_violators: Array.from(typeMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((left, right) => right.amount - left.amount)
      .slice(0, 10),
    top_paid: Array.from(companyMap.values())
      .sort((left, right) => right.amount - left.amount)
      .slice(0, 10),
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
  chart_taxes_fee: [],
  top_violators: [],
  top_paid: [],
  province_revenue_breakdown: [],
  mineral_revenue_breakdown: [],
});

export function useDashboardSummary() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["overview-dashboard-composed"],
    queryFn: async () => {
      const [
        taxRows,
        customsRows,
        royaltyRows,
        feeRows,
        concessionRows,
        fineRows,
      ] = await Promise.all([
        settledRows<RevenueRow>(`/api/gov-revenue/taxes?limit=${QUERY_LIMIT}`),
        settledRows<CustomsRow>(`/api/customs?limit=${QUERY_LIMIT}`),
        settledRows<RevenueRow>(`/api/gov-revenue/resources?limit=${QUERY_LIMIT}`),
        settledRows<RevenueRow>(`/api/gov-revenue/fees?limit=${QUERY_LIMIT}`),
        settledRows<RevenueRow>(
          `/api/gov-revenue/concession-fees?limit=${QUERY_LIMIT}`,
        ),
        settledRows<RevenueRow>(`/api/gov-revenue/fines?limit=${QUERY_LIMIT}`),
      ]);

      const taxesLak = sumRevenueRows(taxRows);
      const royaltyLak = sumRevenueRows(royaltyRows);
      const feesLak = sumRevenueRows(feeRows);
      const concessionLak = sumRevenueRows(concessionRows);
      const finesLak = sumRevenueRows(fineRows);
      const customsLak = customsRows.reduce(
        (sum, row) => sum + customsTax(row),
        0,
      );

      return {
        fees_and_taxes: {
          taxes: toBucket(taxesLak),
          resource: toBucket(royaltyLak),
          customs: toBucket(customsLak),
          fees: toBucket(feesLak),
          concession: toBucket(concessionLak),
          fines_others: toBucket(finesLak),
        },
        sale_summary: buildTradeSummary(customsRows),
        top_export_products: buildTopExportProducts(customsRows),
        top_export_companies: buildTopExportCompanies(customsRows),
        top_export_customs_offices: buildTopExportCustomsOffices(customsRows),
        top_concession_payers: buildTopConcessionPayers(concessionRows),
        chart_taxes_fee: buildChartTaxesFee(
          taxRows,
          royaltyRows,
          concessionRows,
        ),
        ...buildViolations(fineRows),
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
