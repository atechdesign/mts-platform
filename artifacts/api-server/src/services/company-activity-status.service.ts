import { pool } from "../db";

export type ActivitySourceKey =
  | "customs"
  | "taxes"
  | "resources"
  | "fees"
  | "concession_fees"
  | "fines";

export type CompanyActivityStatus =
  | "active"
  | "no_activity"
  | "missing_tin";

export interface CompanyActivityCompany {
  id: number | string;
  tin?: string | null;
  nameLao?: string | null;
  name_lao?: string | null;
}

export interface CompanyActivityMovement {
  tin?: string | null;
  source: ActivitySourceKey;
  year?: number | string | null;
  amount?: number | string | null;
  activityDate?: string | Date | null;
  declarationType?: string | null;
}

export interface CompanyActivityStatusItem {
  tin: string;
  activityStatus: CompanyActivityStatus;
  labelLo: string;
  labelEn: string;
  lastActivityDate: string | null;
  lastActivityYear: number | null;
  lastActivitySource: ActivitySourceKey | null;
  sources: ActivitySourceKey[];
  recordCount: number;
  totalAmount: number;
}

export interface CompanyActivityStatusResult {
  year: number;
  acceptedYears: [number, number];
  data: Record<string, CompanyActivityStatusItem>;
  summary: {
    active: number;
    noActivity: number;
    missingTin: number;
  };
}

type MutableActivityItem = CompanyActivityStatusItem & {
  sourceSet: Set<ActivitySourceKey>;
};

function normalizeTin(value: unknown): string {
  return String(value ?? "").trim();
}

function toFiniteAmount(value: unknown): number {
  const n = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function toYear(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
}

function toDateKey(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  const s = String(value).trim();
  if (!s) return null;
  const datePart = s.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (datePart) return datePart;
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function isExportCustomsMovement(movement: CompanyActivityMovement): boolean {
  if (movement.source !== "customs") return true;
  const declarationType = String(movement.declarationType ?? "").trim();
  return declarationType === "" || declarationType.toUpperCase().startsWith("EX");
}

function createEmptyActivityItem(tin: string): MutableActivityItem {
  return {
    tin,
    activityStatus: "no_activity",
    labelLo: "ບໍ່ມີການເຄື່ອນໄຫວ",
    labelEn: "No activity",
    lastActivityDate: null,
    lastActivityYear: null,
    lastActivitySource: null,
    sources: [],
    sourceSet: new Set<ActivitySourceKey>(),
    recordCount: 0,
    totalAmount: 0,
  };
}

function activateItem(
  item: MutableActivityItem,
  movement: CompanyActivityMovement,
  year: number,
  amount: number,
): void {
  item.activityStatus = "active";
  item.labelLo = "ດຳເນີນງານ";
  item.labelEn = "Active";
  item.recordCount += 1;
  item.totalAmount = Number((item.totalAmount + amount).toFixed(2));
  item.sourceSet.add(movement.source);

  const activityDate = toDateKey(movement.activityDate);
  const currentDate = item.lastActivityDate;
  if (
    activityDate &&
    (!currentDate || activityDate > currentDate)
  ) {
    item.lastActivityDate = activityDate;
    item.lastActivityYear = year;
    item.lastActivitySource = movement.source;
  } else if (!item.lastActivityYear) {
    item.lastActivityYear = year;
    item.lastActivitySource = movement.source;
  }
}

export function buildCompanyActivityStatusMap(
  companies: CompanyActivityCompany[],
  movements: CompanyActivityMovement[],
  year: number,
): CompanyActivityStatusResult {
  const acceptedYears: [number, number] = [year, year - 1];
  const working: Record<string, MutableActivityItem> = {};

  for (const company of companies) {
    const tin = normalizeTin(company.tin);
    if (!tin) continue;
    if (!working[tin]) {
      working[tin] = createEmptyActivityItem(tin);
    }
  }

  for (const movement of movements) {
    const tin = normalizeTin(movement.tin);
    const item = tin ? working[tin] : undefined;
    if (!item) continue;

    const movementYear = toYear(movement.year);
    if (!movementYear || !acceptedYears.includes(movementYear)) continue;

    const amount = toFiniteAmount(movement.amount);
    if (amount <= 0) continue;
    if (!isExportCustomsMovement(movement)) continue;

    activateItem(item, movement, movementYear, amount);
  }

  const data: Record<string, CompanyActivityStatusItem> = {};
  for (const [tin, item] of Object.entries(working)) {
    const { sourceSet, ...publicItem } = item;
    publicItem.sources = Array.from(sourceSet).sort();
    data[tin] = publicItem;
  }

  let active = 0;
  let noActivity = 0;
  let missingTin = 0;
  for (const company of companies) {
    const tin = normalizeTin(company.tin);
    if (!tin) {
      missingTin += 1;
      continue;
    }

    if (working[tin]?.activityStatus === "active") active += 1;
    else noActivity += 1;
  }

  return {
    year,
    acceptedYears,
    data,
    summary: {
      active,
      noActivity,
      missingTin,
    },
  };
}

export class CompanyActivityStatusService {
  static async getCompanyActivityStatus(
    year: number,
  ): Promise<CompanyActivityStatusResult> {
    const acceptedYears: [number, number] = [year, year - 1];

    const [companiesResult, movementsResult] = await Promise.all([
      pool.query<CompanyActivityCompany>(
        `SELECT id, tin, name_lao
           FROM companies
          WHERE deleted IS NULL OR deleted = false`,
      ),
      pool.query<{
        tin: string | null;
        source: ActivitySourceKey;
        year: number | null;
        amount: string | number | null;
        activity_date: string | Date | null;
        declaration_type: string | null;
      }>(
        `
        SELECT
          trim(tin) AS tin,
          'customs'::text AS source,
          year,
          COALESCE(
            invoice_amount_nmu,
            total_tax,
            COALESCE(cd_amount, 0) +
            COALESCE(vat_amount, 0) +
            COALESCE(exc_amount, 0) +
            COALESCE(exd_amount, 0) +
            COALESCE(bt_amount, 0) +
            COALESCE(edr_amount, 0),
            0
          ) AS amount,
          COALESCE(receipt_date, reg_date)::text AS activity_date,
          declaration_type
        FROM customs_declarations
        WHERE year = ANY($1::int[])
          AND coalesce(trim(tin), '') <> ''
          AND declaration_type ILIKE 'EX%'

        UNION ALL

        SELECT trim(tin), 'taxes'::text, year, amount, NULLIF(payment_date, '')::text, NULL::text
        FROM gov_revenue_taxes
        WHERE year = ANY($1::int[])
          AND coalesce(trim(tin), '') <> ''

        UNION ALL

        SELECT trim(tin), 'resources'::text, year, amount, NULLIF(payment_date, '')::text, NULL::text
        FROM gov_revenue_resources
        WHERE year = ANY($1::int[])
          AND coalesce(trim(tin), '') <> ''

        UNION ALL

        SELECT trim(tin), 'fees'::text, year, amount, NULLIF(payment_date, '')::text, NULL::text
        FROM gov_revenue_fees
        WHERE year = ANY($1::int[])
          AND coalesce(trim(tin), '') <> ''

        UNION ALL

        SELECT trim(tin), 'concession_fees'::text, year, amount, NULLIF(payment_date, '')::text, NULL::text
        FROM gov_revenue_concession_fees
        WHERE year = ANY($1::int[])
          AND coalesce(trim(tin), '') <> ''

        UNION ALL

        SELECT trim(tin), 'fines'::text, year, amount, NULLIF(payment_date, '')::text, NULL::text
        FROM gov_revenue_fines
        WHERE year = ANY($1::int[])
          AND coalesce(trim(tin), '') <> ''
        `,
        [acceptedYears],
      ),
    ]);

    const movements: CompanyActivityMovement[] = movementsResult.rows.map((row) => ({
      tin: row.tin,
      source: row.source,
      year: row.year,
      amount: row.amount,
      activityDate: row.activity_date,
      declarationType: row.declaration_type,
    }));

    return buildCompanyActivityStatusMap(companiesResult.rows, movements, year);
  }
}
