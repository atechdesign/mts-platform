export type QuotaDetailRecord = Record<string, unknown>;

export type QuotaDetailLookup = {
  tin?: string | number | null;
  company?: string | null;
  year?: string | number | null;
};

export type BuildLegacyAnnualPlanArgs = {
  plans: QuotaDetailRecord[];
  salesRows: QuotaDetailRecord[];
  companyName: string;
  companyTin: string;
  year: string;
};

type LegacyPlanRow = {
  mineral: string;
  unit: string;
  party?: string;
  grade: string;
  total: { qty: number; val: number };
  byPeriod: Array<{ period: string; qty: string; val: string }>;
};

function textValue(row: QuotaDetailRecord | null | undefined, keys: string[]) {
  if (!row) return "";
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return "";
}

function numberValue(
  row: QuotaDetailRecord | null | undefined,
  keys: string[],
) {
  const raw = textValue(row, keys).replace(/,/g, "");
  if (!raw) return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeQuotaDetailLookupValue(value: unknown) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function compactQuotaDetailLookupValue(value: unknown) {
  return normalizeQuotaDetailLookupValue(value).replace(/\s+/g, "");
}

function sameYear(row: QuotaDetailRecord, year: QuotaDetailLookup["year"]) {
  if (year === null || year === undefined || year === "") return true;
  return String(textValue(row, ["year"])) === String(year);
}

function companyNameOf(row: QuotaDetailRecord) {
  return textValue(row, [
    "companyName",
    "company_name",
    "company",
    "nameLao",
    "name_lao",
    "nameEnglish",
    "name_english",
  ]);
}

export function selectQuotaDetailRows(
  rows: QuotaDetailRecord[],
  lookup: QuotaDetailLookup,
) {
  const byYear = rows.filter((row) => sameYear(row, lookup.year));
  const tinKey = normalizeQuotaDetailLookupValue(lookup.tin);
  if (tinKey) {
    const byTin = byYear.filter(
      (row) =>
        normalizeQuotaDetailLookupValue(textValue(row, ["tin"])) === tinKey,
    );
    if (byTin.length > 0) return byTin;
  }

  const companyKey = normalizeQuotaDetailLookupValue(lookup.company);
  if (companyKey) {
    const compactCompanyKey = compactQuotaDetailLookupValue(lookup.company);
    const byCompany = byYear.filter(
      (row) =>
        normalizeQuotaDetailLookupValue(companyNameOf(row)) === companyKey ||
        compactQuotaDetailLookupValue(companyNameOf(row)) === compactCompanyKey,
    );
    if (byCompany.length > 0) return byCompany;
  }

  return [];
}

export function parseAnnualPlanFromRemark(rows: QuotaDetailRecord[]) {
  for (const row of rows) {
    try {
      const meta = JSON.parse(textValue(row, ["remark"]) || "{}");
      if (meta?.annualPlan && typeof meta.annualPlan === "object") {
        return meta.annualPlan;
      }
    } catch {
      /* ignore legacy free-text remarks */
    }
  }
  return null;
}

function makeLegacyPlanRow(
  row: QuotaDetailRecord,
  qtyKeys: string[],
): LegacyPlanRow | null {
  const qty = numberValue(row, qtyKeys);
  if (qty <= 0) return null;
  return {
    mineral: textValue(row, ["mineralType", "mineral_type", "mineral"]) || "—",
    unit: textValue(row, ["unit"]) || "ໂຕນ",
    party: textValue(row, ["party", "buyer"]) || "",
    grade: textValue(row, ["grade"]) || "",
    total: { qty, val: 0 },
    byPeriod: [],
  };
}

function compactRows(rows: Array<LegacyPlanRow | null>) {
  return rows.filter((row): row is LegacyPlanRow => row !== null);
}

export function buildLegacyAnnualPlan(args: BuildLegacyAnnualPlanArgs) {
  const planRows = compactRows(
    args.plans.map((row) =>
      makeLegacyPlanRow(row, [
        "planAmount",
        "plan_amount",
        "annual",
        "qtyTotal",
        "qty_total",
      ]),
    ),
  );
  const exportRows = compactRows(
    args.salesRows.map((row) =>
      makeLegacyPlanRow(row, ["qtyExport", "qty_export"]),
    ),
  );
  const domesticRows = compactRows(
    args.salesRows.map((row) =>
      makeLegacyPlanRow(row, ["qtyDomestic", "qty_domestic"]),
    ),
  );
  const salesTotalRows = compactRows(
    args.salesRows.map((row) =>
      makeLegacyPlanRow(row, ["qtyTotal", "qty_total"]),
    ),
  );
  const miningRows = planRows.length > 0 ? planRows : salesTotalRows;

  if (
    miningRows.length === 0 &&
    exportRows.length === 0 &&
    domesticRows.length === 0
  ) {
    return null;
  }

  const primary = args.plans[0] || args.salesRows[0] || {};
  const companyName = args.companyName || companyNameOf(primary) || "—";
  const companyTin = args.companyTin || textValue(primary, ["tin"]);
  const planYear = args.year || textValue(primary, ["year"]);
  const location = textValue(primary, ["concessionArea", "concession_area"]);
  const fallbackDomesticRows =
    domesticRows.length === 0 && exportRows.length === 0
      ? salesTotalRows
      : domesticRows;

  return {
    source: "legacy_quota_records",
    project: {
      company: companyName,
      tin: companyTin,
      year: planYear,
      projectName: location,
      location,
    },
    budget: {},
    mining: {
      currency: "LAK",
      periods: [],
      rows: miningRows,
    },
    production: null,
    sales: {
      domestic:
        fallbackDomesticRows.length > 0
          ? { currency: "LAK", periods: [], rows: fallbackDomesticRows }
          : null,
      export:
        exportRows.length > 0
          ? { currency: "LAK", periods: [], rows: exportRows }
          : null,
    },
    obligations: {},
    staff: {},
    salary: {},
  };
}

export type ApplicationDetailAllocation = {
  mineralLabel?: string | null;
  mineralNormalized?: string | null;
  unit?: string | null;
  requestedQuantity?: string | number | null;
  active?: boolean;
};

export type BuildAnnualPlanFromApplicationArgs = {
  allocations: ApplicationDetailAllocation[];
  companyName: string;
  companyTin: string;
  year: string;
};

/**
 * Adapter for applications created through the newer annual-plan-applications
 * flow, which never writes a mirrored quota_plans/quota_sales row —
 * buildLegacyAnnualPlan has nothing to read for those, leaving the whole
 * dossier blank even though the application itself (and its allocations)
 * are real. Reads the application's own allocations instead. Deliberately
 * mirrors buildLegacyAnnualPlan's return shape so the existing dossier
 * renderer needs no changes.
 */
export function buildAnnualPlanFromApplicationDetail(
  args: BuildAnnualPlanFromApplicationArgs,
) {
  const rows = compactRows(
    args.allocations
      .filter((a) => a.active !== false)
      .map((a) => {
        const qty = Number(a.requestedQuantity ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) return null;
        return {
          mineral: a.mineralLabel || a.mineralNormalized || "—",
          unit: a.unit || "ໂຕນ",
          party: "",
          grade: "",
          total: { qty, val: 0 },
          byPeriod: [],
        };
      }),
  );

  if (rows.length === 0) return null;

  return {
    source: "annual_plan_application",
    project: {
      company: args.companyName,
      tin: args.companyTin,
      year: args.year,
      projectName: "",
      location: "",
    },
    budget: {},
    mining: { currency: "LAK", periods: [], rows },
    production: null,
    sales: { domestic: null, export: null },
    obligations: {},
    staff: {},
    salary: {},
  };
}
