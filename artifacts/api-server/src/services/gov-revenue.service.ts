import { db } from "../db";
import {
  govRevenueTaxesTable,
  govRevenueConcessionFeesTable,
  govRevenueResourcesTable,
  govRevenueFeesTable,
  govRevenueFinesTable,
  concessionProjectsTable,
  companiesTable,
} from "../db/schema";
import { eq, and, sql, or, ilike, desc, isNull, gte, lte } from "drizzle-orm";

type RevenueFilters = {
  year?: number;
  tin?: string;
  search?: string;
  type?: string;
  /** Inclusive ISO date bounds (YYYY-MM-DD). payment_date is stored as
   *  dashed-ISO text, so lexical >=/<= comparison is chronological. */
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
};

export class GovRevenueService {
  private static activeCompanyJoin(baseTinColumn: any) {
    return and(
      eq(baseTinColumn, companiesTable.tin),
      or(isNull(companiesTable.deleted), eq(companiesTable.deleted, false)),
    );
  }

  private static buildSearchCondition(search: string | undefined, columns: any[]) {
    const term = search?.trim();
    if (!term) return null;
    const like = `%${term}%`;
    return or(...columns.map((column) => ilike(column, like)));
  }

  private static buildTypeCondition(type: string | undefined, columns: any[]) {
    const term = type?.trim();
    if (!term) return null;
    const like = `%${term}%`;
    return or(...columns.map((column) => ilike(column, like)));
  }

  /** Build inclusive date-range conditions on a dashed-ISO text date column.
   *  payment_date is stored as "YYYY-MM-DD", so plain lexical >=/<= is
   *  chronological. Returns [] when neither bound is set. */
  private static buildDateRangeConditions(dateColumn: any, filters: RevenueFilters) {
    const out: any[] = [];
    const start = filters.startDate?.trim();
    const end = filters.endDate?.trim();
    if (start) out.push(gte(dateColumn, start));
    if (end) out.push(lte(dateColumn, end));
    return out;
  }

  private static applyPaging(query: any, filters: RevenueFilters) {
    if (filters.limit) query = query.limit(filters.limit);
    if (filters.offset) query = query.offset(filters.offset);
    return query;
  }

  private static latestConcessionProvince(baseTinColumn: any) {
    return sql<string | null>`(
      select nullif(btrim(${concessionProjectsTable.province}), '')
      from ${concessionProjectsTable}
      where ${concessionProjectsTable.tin} = ${baseTinColumn}
        and nullif(btrim(${concessionProjectsTable.province}), '') is not null
      order by ${concessionProjectsTable.id} desc
      limit 1
    )`;
  }

  private static latestConcessionMineral(baseTinColumn: any) {
    return sql<string | null>`(
      select nullif(btrim(${concessionProjectsTable.mineralType}), '')
      from ${concessionProjectsTable}
      where ${concessionProjectsTable.tin} = ${baseTinColumn}
        and nullif(btrim(${concessionProjectsTable.mineralType}), '') is not null
      order by ${concessionProjectsTable.id} desc
      limit 1
    )`;
  }

  private static latestActiveCompanyField(baseTinColumn: any, field: any) {
    // Qualify the outer correlation column explicitly. Drizzle's sql`` template
    // emits bare column names, so ${baseTinColumn} alone renders as "tin" and
    // PostgreSQL binds it to companies.tin inside the subquery (always-true
    // self-match), making this subquery uncorrelated and returning the same
    // company for every outer row.
    const outerTable = baseTinColumn?.table?._?.name ?? baseTinColumn?.table?.[Symbol.for("drizzle:Name")];
    const outerColumn = baseTinColumn?.name;
    const correlation = outerTable && outerColumn
      ? sql.raw(`"${outerTable}"."${outerColumn}"`)
      : baseTinColumn;
    return sql<string | null>`(
      select nullif(btrim(${field}), '')
      from ${companiesTable}
      where ${companiesTable.tin} = ${correlation}
        and (${companiesTable.deleted} is null or ${companiesTable.deleted} = false)
        and nullif(btrim(${field}), '') is not null
      order by ${companiesTable.updatedAt} desc nulls last, ${companiesTable.id} desc
      limit 1
    )`;
  }

  static async getTaxes(filters: RevenueFilters = {}) {
    const fallbackProvince = GovRevenueService.latestConcessionProvince(
      govRevenueTaxesTable.tin,
    );
    const fallbackMinerals = GovRevenueService.latestConcessionMineral(
      govRevenueTaxesTable.tin,
    );

    let query: any = db
      .select({
        id: govRevenueTaxesTable.id,
        year: govRevenueTaxesTable.year,
        tin: govRevenueTaxesTable.tin,
        barcode: govRevenueTaxesTable.barcode,
        filingType: govRevenueTaxesTable.filingType,
        categoryCode: govRevenueTaxesTable.categoryCode,
        categoryName: govRevenueTaxesTable.categoryName,
        amount: govRevenueTaxesTable.amount,
        paymentDate: govRevenueTaxesTable.paymentDate,
        paymentRef: govRevenueTaxesTable.paymentRef,
        taxCode: govRevenueTaxesTable.taxCode,
        taxDetail: govRevenueTaxesTable.taxDetail,
        detail: govRevenueTaxesTable.detail,
        createdAt: govRevenueTaxesTable.createdAt,
        companyName: companiesTable.nameLao,
        province: sql<string | null>`coalesce(nullif(btrim(${companiesTable.province}), ''), ${fallbackProvince})`.as(
          "province",
        ),
        minerals: sql<string | null>`coalesce(nullif(btrim(${companiesTable.minerals}), ''), ${fallbackMinerals})`.as(
          "minerals",
        ),
      })
      .from(govRevenueTaxesTable)
      .leftJoin(
        companiesTable,
        GovRevenueService.activeCompanyJoin(govRevenueTaxesTable.tin),
      );
    const conditions: any[] = [];
    if (filters.year) conditions.push(eq(govRevenueTaxesTable.year, filters.year));
    if (filters.tin) conditions.push(eq(govRevenueTaxesTable.tin, filters.tin));
    conditions.push(...GovRevenueService.buildDateRangeConditions(govRevenueTaxesTable.paymentDate, filters));

    const searchCondition = GovRevenueService.buildSearchCondition(filters.search, [
      govRevenueTaxesTable.tin,
      govRevenueTaxesTable.barcode,
      govRevenueTaxesTable.filingType,
      govRevenueTaxesTable.categoryName,
      govRevenueTaxesTable.paymentRef,
      govRevenueTaxesTable.taxCode,
      govRevenueTaxesTable.detail,
      companiesTable.nameLao,
      companiesTable.province,
      companiesTable.minerals,
    ]);
    if (searchCondition) conditions.push(searchCondition);

    const typeCondition = GovRevenueService.buildTypeCondition(filters.type, [
      govRevenueTaxesTable.filingType,
      govRevenueTaxesTable.categoryName,
      govRevenueTaxesTable.taxCode,
    ]);
    if (typeCondition) conditions.push(typeCondition);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    query = query.orderBy(
      sql`${govRevenueTaxesTable.paymentDate} DESC NULLS LAST`,
      desc(govRevenueTaxesTable.id),
    );
    return await GovRevenueService.applyPaging(query, filters);
  }

  static async getConcessionFees(filters: RevenueFilters = {}) {
    let query: any = db
      .select({
        id: govRevenueConcessionFeesTable.id,
        year: govRevenueConcessionFeesTable.year,
        tin: govRevenueConcessionFeesTable.tin,
        barcode: govRevenueConcessionFeesTable.barcode,
        filingType: govRevenueConcessionFeesTable.filingType,
        categoryCode: govRevenueConcessionFeesTable.categoryCode,
        categoryName: govRevenueConcessionFeesTable.categoryName,
        amount: govRevenueConcessionFeesTable.amount,
        paymentDate: govRevenueConcessionFeesTable.paymentDate,
        paymentRef: govRevenueConcessionFeesTable.paymentRef,
        taxCode: govRevenueConcessionFeesTable.taxCode,
        taxDetail: govRevenueConcessionFeesTable.taxDetail,
        detail: govRevenueConcessionFeesTable.detail,
        createdAt: govRevenueConcessionFeesTable.createdAt,
        companyName: companiesTable.nameLao,
        province: companiesTable.province,
        minerals: companiesTable.minerals,
        companyArea: companiesTable.area,
        landLeaseRateLak: companiesTable.landLeaseRateLak,
        landLeaseExpiry: companiesTable.landLeaseExpiry,
        landLeaseNo: companiesTable.landLeaseNo,
      })
      .from(govRevenueConcessionFeesTable)
      .leftJoin(
        companiesTable,
        GovRevenueService.activeCompanyJoin(govRevenueConcessionFeesTable.tin),
      );
    const conditions: any[] = [];
    if (filters.year) {
      conditions.push(eq(govRevenueConcessionFeesTable.year, filters.year));
    }
    if (filters.tin) {
      conditions.push(eq(govRevenueConcessionFeesTable.tin, filters.tin));
    }
    conditions.push(...GovRevenueService.buildDateRangeConditions(govRevenueConcessionFeesTable.paymentDate, filters));

    const searchCondition = GovRevenueService.buildSearchCondition(filters.search, [
      govRevenueConcessionFeesTable.tin,
      govRevenueConcessionFeesTable.barcode,
      govRevenueConcessionFeesTable.filingType,
      govRevenueConcessionFeesTable.categoryName,
      govRevenueConcessionFeesTable.paymentRef,
      govRevenueConcessionFeesTable.taxCode,
      govRevenueConcessionFeesTable.detail,
      companiesTable.nameLao,
      companiesTable.province,
      companiesTable.minerals,
      companiesTable.landLeaseNo,
    ]);
    if (searchCondition) conditions.push(searchCondition);

    const typeCondition = GovRevenueService.buildTypeCondition(filters.type, [
      govRevenueConcessionFeesTable.filingType,
      govRevenueConcessionFeesTable.categoryName,
      companiesTable.province,
      companiesTable.minerals,
    ]);
    if (typeCondition) conditions.push(typeCondition);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    query = query.orderBy(
      sql`${govRevenueConcessionFeesTable.paymentDate} DESC NULLS LAST`,
      desc(govRevenueConcessionFeesTable.id),
    );
    return await GovRevenueService.applyPaging(query, filters);
  }

  static async getResources(filters: RevenueFilters = {}) {
    const companyNameExpr = GovRevenueService.latestActiveCompanyField(
      govRevenueResourcesTable.tin,
      companiesTable.nameLao,
    );
    const provinceExpr = GovRevenueService.latestActiveCompanyField(
      govRevenueResourcesTable.tin,
      companiesTable.province,
    );
    const mineralsExpr = GovRevenueService.latestActiveCompanyField(
      govRevenueResourcesTable.tin,
      companiesTable.minerals,
    );

    let query: any = db
      .select({
        id: govRevenueResourcesTable.id,
        year: govRevenueResourcesTable.year,
        tin: govRevenueResourcesTable.tin,
        barcode: govRevenueResourcesTable.barcode,
        categoryCode: govRevenueResourcesTable.categoryCode,
        categoryName: govRevenueResourcesTable.categoryName,
        amount: govRevenueResourcesTable.amount,
        paymentDate: govRevenueResourcesTable.paymentDate,
        paymentRef: govRevenueResourcesTable.paymentRef,
        taxCode: govRevenueResourcesTable.taxCode,
        taxDetail: govRevenueResourcesTable.taxDetail,
        detail: govRevenueResourcesTable.detail,
        createdAt: govRevenueResourcesTable.createdAt,
        companyName: companyNameExpr.as("companyName"),
        province: provinceExpr.as("province"),
        minerals: mineralsExpr.as("minerals"),
      })
      .from(govRevenueResourcesTable);
    const conditions: any[] = [];
    if (filters.year) conditions.push(eq(govRevenueResourcesTable.year, filters.year));
    if (filters.tin) conditions.push(eq(govRevenueResourcesTable.tin, filters.tin));
    conditions.push(...GovRevenueService.buildDateRangeConditions(govRevenueResourcesTable.paymentDate, filters));

    const searchCondition = GovRevenueService.buildSearchCondition(filters.search, [
      govRevenueResourcesTable.tin,
      govRevenueResourcesTable.barcode,
      govRevenueResourcesTable.categoryName,
      govRevenueResourcesTable.paymentRef,
      govRevenueResourcesTable.taxCode,
      govRevenueResourcesTable.detail,
      companyNameExpr,
      provinceExpr,
      mineralsExpr,
    ]);
    if (searchCondition) conditions.push(searchCondition);

    const typeCondition = GovRevenueService.buildTypeCondition(filters.type, [
      govRevenueResourcesTable.categoryName,
      govRevenueResourcesTable.taxCode,
      provinceExpr,
      mineralsExpr,
    ]);
    if (typeCondition) conditions.push(typeCondition);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    query = query.orderBy(
      sql`${govRevenueResourcesTable.paymentDate} DESC NULLS LAST`,
      desc(govRevenueResourcesTable.id),
    );
    return await GovRevenueService.applyPaging(query, filters);
  }

  static async getFees(filters: RevenueFilters = {}) {
    let query: any = db
      .select({
        id: govRevenueFeesTable.id,
        year: govRevenueFeesTable.year,
        tin: govRevenueFeesTable.tin,
        barcode: govRevenueFeesTable.barcode,
        categoryCode: govRevenueFeesTable.categoryCode,
        categoryName: govRevenueFeesTable.categoryName,
        amount: govRevenueFeesTable.amount,
        paymentDate: govRevenueFeesTable.paymentDate,
        paymentRef: govRevenueFeesTable.paymentRef,
        taxCode: govRevenueFeesTable.taxCode,
        detail: govRevenueFeesTable.detail,
        createdAt: govRevenueFeesTable.createdAt,
        companyName: companiesTable.nameLao,
        province: companiesTable.province,
        minerals: companiesTable.minerals,
      })
      .from(govRevenueFeesTable)
      .leftJoin(
        companiesTable,
        GovRevenueService.activeCompanyJoin(govRevenueFeesTable.tin),
      );
    const conditions: any[] = [];
    if (filters.year) conditions.push(eq(govRevenueFeesTable.year, filters.year));
    if (filters.tin) conditions.push(eq(govRevenueFeesTable.tin, filters.tin));
    conditions.push(...GovRevenueService.buildDateRangeConditions(govRevenueFeesTable.paymentDate, filters));

    const searchCondition = GovRevenueService.buildSearchCondition(filters.search, [
      govRevenueFeesTable.tin,
      govRevenueFeesTable.barcode,
      govRevenueFeesTable.categoryName,
      govRevenueFeesTable.paymentRef,
      govRevenueFeesTable.taxCode,
      govRevenueFeesTable.detail,
      companiesTable.nameLao,
      companiesTable.province,
      companiesTable.minerals,
    ]);
    if (searchCondition) conditions.push(searchCondition);

    const typeCondition = GovRevenueService.buildTypeCondition(filters.type, [
      govRevenueFeesTable.categoryName,
      govRevenueFeesTable.taxCode,
      govRevenueFeesTable.detail,
    ]);
    if (typeCondition) conditions.push(typeCondition);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    query = query.orderBy(
      sql`${govRevenueFeesTable.paymentDate} DESC NULLS LAST`,
      desc(govRevenueFeesTable.id),
    );
    return await GovRevenueService.applyPaging(query, filters);
  }

  static async getFines(filters: RevenueFilters = {}) {
    let query: any = db
      .select({
        id: govRevenueFinesTable.id,
        year: govRevenueFinesTable.year,
        tin: govRevenueFinesTable.tin,
        barcode: govRevenueFinesTable.barcode,
        categoryCode: govRevenueFinesTable.categoryCode,
        categoryName: govRevenueFinesTable.categoryName,
        amount: govRevenueFinesTable.amount,
        paymentDate: govRevenueFinesTable.paymentDate,
        paymentRef: govRevenueFinesTable.paymentRef,
        taxCode: govRevenueFinesTable.taxCode,
        detail: govRevenueFinesTable.detail,
        createdAt: govRevenueFinesTable.createdAt,
        companyName: companiesTable.nameLao,
        province: companiesTable.province,
        minerals: companiesTable.minerals,
      })
      .from(govRevenueFinesTable)
      .leftJoin(
        companiesTable,
        GovRevenueService.activeCompanyJoin(govRevenueFinesTable.tin),
      );
    const conditions: any[] = [];
    if (filters.year) conditions.push(eq(govRevenueFinesTable.year, filters.year));
    if (filters.tin) conditions.push(eq(govRevenueFinesTable.tin, filters.tin));
    conditions.push(...GovRevenueService.buildDateRangeConditions(govRevenueFinesTable.paymentDate, filters));

    const searchCondition = GovRevenueService.buildSearchCondition(filters.search, [
      govRevenueFinesTable.tin,
      govRevenueFinesTable.barcode,
      govRevenueFinesTable.categoryName,
      govRevenueFinesTable.paymentRef,
      govRevenueFinesTable.taxCode,
      govRevenueFinesTable.detail,
      companiesTable.nameLao,
      companiesTable.province,
      companiesTable.minerals,
    ]);
    if (searchCondition) conditions.push(searchCondition);

    const typeCondition = GovRevenueService.buildTypeCondition(filters.type, [
      govRevenueFinesTable.categoryName,
      govRevenueFinesTable.taxCode,
      govRevenueFinesTable.detail,
    ]);
    if (typeCondition) conditions.push(typeCondition);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    query = query.orderBy(
      sql`${govRevenueFinesTable.paymentDate} DESC NULLS LAST`,
      desc(govRevenueFinesTable.id),
    );
    return await GovRevenueService.applyPaging(query, filters);
  }

  /**
   * Universal fetch for all revenues aggregated by category and year
   */
  static async getSummaryStats(
    filters: { year?: number; startDate?: string; endDate?: string } | number = {},
  ) {
    // Back-compat: callers may still pass a bare year number.
    const f = typeof filters === "number" ? { year: filters } : filters;
    const cond = (yearCol: any, dateCol: any) => {
      const parts: any[] = [];
      if (f.year) parts.push(eq(yearCol, f.year));
      if (f.startDate?.trim()) parts.push(gte(dateCol, f.startDate.trim()));
      if (f.endDate?.trim()) parts.push(lte(dateCol, f.endDate.trim()));
      return parts.length ? and(...parts) : undefined;
    };
    const sumOf = async (table: any, yearCol: any, dateCol: any) => {
      const c = cond(yearCol, dateCol);
      const base = db.select({ total: sql<number>`sum(amount)` }).from(table);
      const rows = c ? await base.where(c) : await base;
      return Number(rows[0]?.total || 0);
    };

    const [taxes, concessions, resources, fees, fines] = await Promise.all([
      sumOf(govRevenueTaxesTable, govRevenueTaxesTable.year, govRevenueTaxesTable.paymentDate),
      sumOf(govRevenueConcessionFeesTable, govRevenueConcessionFeesTable.year, govRevenueConcessionFeesTable.paymentDate),
      sumOf(govRevenueResourcesTable, govRevenueResourcesTable.year, govRevenueResourcesTable.paymentDate),
      sumOf(govRevenueFeesTable, govRevenueFeesTable.year, govRevenueFeesTable.paymentDate),
      sumOf(govRevenueFinesTable, govRevenueFinesTable.year, govRevenueFinesTable.paymentDate),
    ]);

    return { taxes, concessions, resources, fees, fines };
  }

  /**
   * Like getSummaryStats, but splits the fees bucket into fees vs services
   * and the fines bucket into fines vs other-revenue — mirroring the 8
   * ລາຍຮັບພາກລັດ sidebar menus. Classification rules match the admin's
   * src/lib/govRevenueCategoryFilters.ts (account-code prefixes + Lao
   * category keywords). Splits always sum back to the base buckets so the
   * grand total is unchanged.
   */
  static async getSummaryStatsDetailed(
    filters: { year?: number; startDate?: string; endDate?: string } = {},
  ) {
    const base = await this.getSummaryStats(filters);
    const f = filters;
    const cond = (yearCol: any, dateCol: any) => {
      const parts: any[] = [];
      if (f.year) parts.push(eq(yearCol, f.year));
      if (f.startDate?.trim()) parts.push(gte(dateCol, f.startDate.trim()));
      if (f.endDate?.trim()) parts.push(lte(dateCol, f.endDate.trim()));
      return parts.length ? and(...parts) : undefined;
    };
    const sumWhere = async (table: any, caseExpr: any, c: any) => {
      const q = db.select({ total: caseExpr }).from(table);
      const rows = c ? await q.where(c) : await q;
      return Number(rows[0]?.total || 0);
    };

    // services — inside gov_revenue_fees (prefix 832/837 or service keywords)
    const svcExpr = sql<number>`coalesce(sum(case when
      substring(regexp_replace(coalesce(${govRevenueFeesTable.taxCode}, ${govRevenueFeesTable.categoryCode}, ''), '\\D', '', 'g') from 1 for 3) in ('832','837')
      or coalesce(${govRevenueFeesTable.categoryName}, '') ~ '(ຄ່າບໍລິການ|ບໍລິການເຕັກນິກ|ວິຊາການ|ສຳຫລວດ|ສຳຫຼວດ|ສໍາຫຼວດ)'
      then ${govRevenueFeesTable.amount} end), 0)`;
    // other revenue (prefix 873 or ລາຍຮັບອື່ນ) — the /other-revenue page reads
    // these rows from the FEES bucket, but sum both tables so a row filed
    // under fines is never dropped.
    const othFeesExpr = sql<number>`coalesce(sum(case when
      substring(regexp_replace(coalesce(${govRevenueFeesTable.taxCode}, ${govRevenueFeesTable.categoryCode}, ''), '\\D', '', 'g') from 1 for 3) = '873'
      or coalesce(${govRevenueFeesTable.categoryName}, '') like '%ລາຍຮັບອື່ນ%'
      then ${govRevenueFeesTable.amount} end), 0)`;
    const othFinesExpr = sql<number>`coalesce(sum(case when
      substring(regexp_replace(coalesce(${govRevenueFinesTable.taxCode}, ${govRevenueFinesTable.categoryCode}, ''), '\\D', '', 'g') from 1 for 3) = '873'
      or coalesce(${govRevenueFinesTable.categoryName}, '') like '%ລາຍຮັບອື່ນ%'
      then ${govRevenueFinesTable.amount} end), 0)`;

    const [services, othersFees, othersFines] = await Promise.all([
      sumWhere(govRevenueFeesTable, svcExpr, cond(govRevenueFeesTable.year, govRevenueFeesTable.paymentDate)),
      sumWhere(govRevenueFeesTable, othFeesExpr, cond(govRevenueFeesTable.year, govRevenueFeesTable.paymentDate)),
      sumWhere(govRevenueFinesTable, othFinesExpr, cond(govRevenueFinesTable.year, govRevenueFinesTable.paymentDate)),
    ]);

    return {
      ...base,
      services,
      others: othersFees + othersFines,
      fees: Math.max(0, base.fees - services - othersFees),
      fines: Math.max(0, base.fines - othersFines),
    };
  }

  /**
   * Server-side aggregates for a revenue page — replaces the old "fetch 10k
   * rows and aggregate in the browser" path. Aggregates per-TIN first (no
   * company join) to avoid row multiplication from duplicate-TIN companies,
   * then resolves company name/province from a deduped company map in JS.
   */
  static async getAggregates(
    tableKey: "taxes" | "resources" | "fees" | "concession" | "fines",
    filters: { year?: number; startDate?: string; endDate?: string } = {},
  ) {
    const TBL: Record<string, string> = {
      taxes: "gov_revenue_taxes",
      resources: "gov_revenue_resources",
      fees: "gov_revenue_fees",
      concession: "gov_revenue_concession_fees",
      fines: "gov_revenue_fines",
    };
    const tbl = TBL[tableKey];
    if (!tbl) throw new Error(`unknown revenue table: ${tableKey}`);
    const t = sql.raw(`"${tbl}"`);
    // Compose the period filter from year and/or an inclusive date range.
    // payment_date is stored inconsistently — some rows are dashed ISO
    // (YYYY-MM-DD), others compact (YYYYMMDD). Normalize both the column and
    // the bounds to digits-only (compact) so the lexical >=/<= stays
    // chronological regardless of which shape a row/param uses.
    const digitsOnly = sql`regexp_replace(payment_date, '[^0-9]', '', 'g')`;
    const filterParts: any[] = [];
    if (filters.year) filterParts.push(sql`year = ${filters.year}`);
    if (filters.startDate?.trim())
      filterParts.push(sql`${digitsOnly} >= ${filters.startDate.trim().replace(/\D/g, "")}`);
    if (filters.endDate?.trim())
      filterParts.push(sql`${digitsOnly} <= ${filters.endDate.trim().replace(/\D/g, "")}`);
    const yc = filterParts.length
      ? sql`WHERE ${sql.join(filterParts, sql` AND `)}`
      : sql``;
    const ycA = filterParts.length
      ? sql`AND ${sql.join(filterParts, sql` AND `)}`
      : sql``;
    // The "type" tab field: taxes/concession use filing_type, the rest category_name.
    const typeCol = sql.raw(
      tableKey === "taxes" || tableKey === "concession"
        ? "filing_type"
        : "category_name",
    );

    const [byTinRes, byYearRes, byMonthRes, byCatRes, byTypeRes, compRes] =
      await Promise.all([
        db.execute(
          sql`SELECT tin, COALESCE(SUM(amount::numeric),0) AS amt, COUNT(*) AS cnt FROM ${t} ${yc} GROUP BY tin`,
        ),
        db.execute(
          sql`SELECT year, COALESCE(SUM(amount::numeric),0) AS amt, COUNT(*) AS cnt FROM ${t} ${yc} GROUP BY year ORDER BY year`,
        ),
        db.execute(
          // Month key, robust to both dashed (YYYY-MM-DD) and compact
          // (YYYYMMDD) payment_date text. Rows in neither shape are excluded.
          sql`SELECT (CASE
                WHEN payment_date ~ '^[0-9]{4}-[0-9]{2}' THEN substring(payment_date,1,7)
                WHEN payment_date ~ '^[0-9]{8}$' THEN substring(payment_date,1,4)||'-'||substring(payment_date,5,2)
              END) AS m,
              COALESCE(SUM(amount::numeric),0) AS amt, COUNT(*) AS cnt
              FROM ${t}
              WHERE (payment_date ~ '^[0-9]{4}-[0-9]{2}' OR payment_date ~ '^[0-9]{8}$') ${ycA}
              GROUP BY 1 ORDER BY 1`,
        ),
        db.execute(
          sql`SELECT COALESCE(NULLIF(btrim(category_name),''),'(ບໍ່ລະບຸ)') AS cat, COALESCE(SUM(amount::numeric),0) AS amt, COUNT(*) AS cnt FROM ${t} ${yc} GROUP BY 1 ORDER BY amt DESC`,
        ),
        db.execute(
          sql`SELECT COALESCE(NULLIF(btrim(${typeCol}),''),'(ບໍ່ລະບຸ)') AS typ, COALESCE(SUM(amount::numeric),0) AS amt, COUNT(*) AS cnt FROM ${t} ${yc} GROUP BY 1 ORDER BY amt DESC`,
        ),
        db.execute(
          sql`SELECT DISTINCT ON (tin) tin, name_lao, province, minerals FROM companies WHERE tin IS NOT NULL AND tin <> '' AND (deleted IS NULL OR deleted = false) ORDER BY tin, updated_at DESC NULLS LAST, id DESC`,
        ),
      ]);

    const byTin = (byTinRes.rows as any[]).map((r) => ({
      tin: r.tin as string,
      amount: Number(r.amt),
      count: Number(r.cnt),
    }));
    const cmap = new Map<
      string,
      { name: string | null; province: string | null; minerals: string | null }
    >();
    for (const r of compRes.rows as any[]) {
      const prov = r.province && String(r.province).trim() ? String(r.province).trim() : null;
      const min = r.minerals && String(r.minerals).trim() ? String(r.minerals).trim() : null;
      cmap.set(r.tin, { name: r.name_lao ?? null, province: prov, minerals: min });
    }

    const totals = {
      amount: byTin.reduce((a, b) => a + b.amount, 0),
      count: byTin.reduce((a, b) => a + b.count, 0),
      companies: byTin.length,
    };
    const topCompanies = [...byTin]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map((x) => ({
        tin: x.tin,
        companyName: cmap.get(x.tin)?.name ?? null,
        amount: x.amount,
        count: x.count,
      }));
    const provAgg = new Map<string, { amount: number; count: number; companies: number }>();
    const minAgg = new Map<string, { amount: number; count: number; companies: number }>();
    for (const x of byTin) {
      const p = cmap.get(x.tin)?.province ?? "(ບໍ່ລະບຸ)";
      const pe = provAgg.get(p) ?? { amount: 0, count: 0, companies: 0 };
      pe.amount += x.amount;
      pe.count += x.count;
      pe.companies += 1;
      provAgg.set(p, pe);
      const mn = cmap.get(x.tin)?.minerals ?? "(ບໍ່ລະບຸ)";
      const me = minAgg.get(mn) ?? { amount: 0, count: 0, companies: 0 };
      me.amount += x.amount;
      me.count += x.count;
      me.companies += 1;
      minAgg.set(mn, me);
    }
    const byProvince = [...provAgg.entries()]
      .map(([province, v]) => ({ province, amount: v.amount, count: v.count, companies: v.companies }))
      .sort((a, b) => b.amount - a.amount);
    const byMineral = [...minAgg.entries()]
      .map(([mineral, v]) => ({ mineral, amount: v.amount, count: v.count, companies: v.companies }))
      .sort((a, b) => b.amount - a.amount);

    return {
      totals,
      byYear: (byYearRes.rows as any[]).map((r) => ({
        year: Number(r.year),
        amount: Number(r.amt),
        count: Number(r.cnt),
      })),
      byMonth: (byMonthRes.rows as any[]).map((r) => ({
        month: r.m as string,
        amount: Number(r.amt),
        count: Number(r.cnt),
      })),
      byCategory: (byCatRes.rows as any[]).map((r) => ({
        category: r.cat as string,
        amount: Number(r.amt),
        count: Number(r.cnt),
      })),
      byType: (byTypeRes.rows as any[]).map((r) => ({
        type: r.typ as string,
        amount: Number(r.amt),
        count: Number(r.cnt),
      })),
      byProvince,
      byMineral,
      topCompanies,
    };
  }

  static async getTaxOverviewSummary() {
    // Attempt DB fetch or fallback to simulated structure
    const TAX_BY_TYPE = [
      { name: "ອາກອນກຳໄລ", nameEn: "Profit Tax", value: 42, color: "#4f46e5" },
      { name: "ອາກອນລາຍໄດ້", nameEn: "Income Tax", value: 25, color: "#7c3aed" },
      { name: "ອາກອນມູນຄ່າເພີ່ມ", nameEn: "VAT", value: 19, color: "#06b6d4" },
      { name: "ອາກອນສົ່ງອອກ", nameEn: "Export Tax", value: 14, color: "#f59e0b" },
    ];
    
    const MONTHLY_COLLECTION = [
      { month: "ມ.ກ.", monthEn: "Jan", target: 3800000, collected: 3500000 },
      { month: "ກ.ພ.", monthEn: "Feb", target: 3800000, collected: 3700000 },
      { month: "ມີ.ນ.", monthEn: "Mar", target: 3800000, collected: 3200000 },
      { month: "ເມ.ສ.", monthEn: "Apr", target: 3800000, collected: 4100000 },
      { month: "ພ.ພ.", monthEn: "May", target: 3800000, collected: 3600000 },
      { month: "ມິ.ຖ.", monthEn: "Jun", target: 3800000, collected: 4200000 },
      { month: "ກ.ລ.", monthEn: "Jul", target: 3800000, collected: 3400000 },
      { month: "ສ.ຫ.", monthEn: "Aug", target: 3800000, collected: 3900000 },
      { month: "ກ.ຍ.", monthEn: "Sep", target: 3800000, collected: 4000000 },
      { month: "ຕ.ລ.", monthEn: "Oct", target: 3800000, collected: 3550000 },
      { month: "ພ.ຈ.", monthEn: "Nov", target: 3800000, collected: 4100000 },
      { month: "ທ.ວ.", monthEn: "Dec", target: 3800000, collected: 3700000 },
    ];
    
    const TAX_TREND = [
      { month: "ມ.ກ.", monthEn: "Jan", profitTax: 1500000, incomeTax: 900000, vat: 700000, exportTax: 500000 },
      { month: "ກ.ພ.", monthEn: "Feb", profitTax: 1600000, incomeTax: 950000, vat: 720000, exportTax: 480000 },
      { month: "ມີ.ນ.", monthEn: "Mar", profitTax: 1400000, incomeTax: 850000, vat: 680000, exportTax: 520000 },
      { month: "ເມ.ສ.", monthEn: "Apr", profitTax: 1750000, incomeTax: 1000000, vat: 800000, exportTax: 550000 },
      { month: "ພ.ພ.", monthEn: "May", profitTax: 1550000, incomeTax: 920000, vat: 750000, exportTax: 480000 },
      { month: "ມິ.ຖ.", monthEn: "Jun", profitTax: 1800000, incomeTax: 1050000, vat: 820000, exportTax: 530000 },
      { month: "ກ.ລ.", monthEn: "Jul", profitTax: 1450000, incomeTax: 880000, vat: 690000, exportTax: 460000 },
      { month: "ສ.ຫ.", monthEn: "Aug", profitTax: 1650000, incomeTax: 960000, vat: 780000, exportTax: 510000 },
      { month: "ກ.ຍ.", monthEn: "Sep", profitTax: 1700000, incomeTax: 1000000, vat: 800000, exportTax: 500000 },
      { month: "ຕ.ລ.", monthEn: "Oct", profitTax: 1500000, incomeTax: 900000, vat: 720000, exportTax: 480000 },
      { month: "ພ.ຈ.", monthEn: "Nov", profitTax: 1850000, incomeTax: 1100000, vat: 850000, exportTax: 560000 },
      { month: "ທ.ວ.", monthEn: "Dec", profitTax: 1600000, incomeTax: 940000, vat: 760000, exportTax: 510000 },
    ];

    return { TAX_BY_TYPE, MONTHLY_COLLECTION, TAX_TREND };
  }

  static async getAnalyticsAI() {
    const REVENUE = [
      { key: "customs", lo: "ພາສີ", en: "Customs", lak: 238300000000, color: "#0891b2" },
      { key: "taxes", lo: "ອາກອນ", en: "Tax", lak: 7310000000000000, color: "#4f46e5" },
      { key: "royalty", lo: "ຄ່າຊັບພະຍາກອນ", en: "Royalty", lak: 5093876909919, color: "#059669" },
      { key: "fees", lo: "ຄ່າທຳນຽມ ແລະ ຄ່າບໍລິການ", en: "Fees & Services", lak: 10440000000, color: "#d97706" },
      { key: "concession", lo: "ຄ່າສຳປະທານ", en: "Concession", lak: 14110000000000, color: "#7c3aed" },
      { key: "fines_others", lo: "ຄ່າປັບໄໝ ແລະ ລາຍຮັບອື່ນໆ", en: "Fines & Others", lak: 90643000000, color: "#dc2626" },
    ];
    return { REVENUE };
  }

  static async getFeesOverview() {
    const MONTHLY_FEE_DATA = [
      { month: "Jan", concession: 980000, environmental: 650000, service: 240000 },
      { month: "Feb", concession: 1050000, environmental: 700000, service: 260000 },
      { month: "Mar", concession: 1120000, environmental: 720000, service: 280000 },
      { month: "Apr", concession: 1080000, environmental: 680000, service: 250000 },
      { month: "May", concession: 1150000, environmental: 750000, service: 290000 },
      { month: "Jun", concession: 1100000, environmental: 710000, service: 270000 },
      { month: "Jul", concession: 1200000, environmental: 780000, service: 300000 },
      { month: "Aug", concession: 1080000, environmental: 690000, service: 260000 },
      { month: "Sep", concession: 1050000, environmental: 720000, service: 280000 },
      { month: "Oct", concession: 1100000, environmental: 740000, service: 270000 },
      { month: "Nov", concession: 1000000, environmental: 680000, service: 250000 },
      { month: "Dec", concession: 890000, environmental: 580000, service: 250000 },
    ];
    
    const FEE_BY_TYPE = [
      { name: "Concession", nameLo: "ສຳປະທານ", value: 12800000, color: "#4f46e5" },
      { name: "Environmental", nameLo: "ສິ່ງແວດລ້ອມ", value: 8500000, color: "#16a34a" },
      { name: "Service/License", nameLo: "ບໍລິການ/ໃບອະນຸຍາດ", value: 3200000, color: "#d97706" },
    ];
    
    const QUARTERLY_TREND = [
      { quarter: "Q1 2023", total: 5200000 },
      { quarter: "Q2 2023", total: 5600000 },
      { quarter: "Q3 2023", total: 5400000 },
      { quarter: "Q4 2023", total: 5800000 },
      { quarter: "Q1 2024", total: 5900000 },
      { quarter: "Q2 2024", total: 6200000 },
      { quarter: "Q3 2024", total: 6100000 },
      { quarter: "Q4 2024", total: 6300000 },
    ];
    
    const FEE_ASSESSMENT_RECORDS = [
      { id: 1, company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", feeType: "Concession", feeTypeLo: "ສຳປະທານ", assessed: 1200000, paid: 1200000, balance: 0, dueDate: "2024-03-15", status: "paid" },
      { id: 2, company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", feeType: "Environmental", feeTypeLo: "ສິ່ງແວດລ້ອມ", assessed: 850000, paid: 850000, balance: 0, dueDate: "2024-03-20", status: "paid" },
      { id: 3, company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", feeType: "Concession", feeTypeLo: "ສຳປະທານ", assessed: 950000, paid: 600000, balance: 350000, dueDate: "2024-04-01", status: "partial" },
      { id: 4, company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ", feeType: "Service", feeTypeLo: "ບໍລິການ", assessed: 420000, paid: 420000, balance: 0, dueDate: "2024-03-25", status: "paid" },
      { id: 5, company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", feeType: "Environmental", feeTypeLo: "ສິ່ງແວດລ້ອມ", assessed: 680000, paid: 0, balance: 680000, dueDate: "2024-02-28", status: "overdue" },
      { id: 6, company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", feeType: "Concession", feeTypeLo: "ສຳປະທານ", assessed: 780000, paid: 780000, balance: 0, dueDate: "2024-04-10", status: "paid" },
      { id: 7, company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ", feeType: "Service", feeTypeLo: "ບໍລິການ", assessed: 350000, paid: 200000, balance: 150000, dueDate: "2024-03-30", status: "partial" },
      { id: 8, company: "ບໍລິສັດ ບົວລະພາ ໂກນ", feeType: "Environmental", feeTypeLo: "ສິ່ງແວດລ້ອມ", assessed: 520000, paid: 0, balance: 520000, dueDate: "2024-02-15", status: "overdue" },
    ];
    
    const COMPANY_FEE_SUMMARY = [
      { id: 1, company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", concession: 1200000, environmental: 850000, service: 320000, total: 2370000, status: "current" },
      { id: 2, company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", concession: 980000, environmental: 720000, service: 280000, total: 1980000, status: "current" },
      { id: 3, company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", concession: 950000, environmental: 580000, service: 250000, total: 1780000, status: "partial" },
      { id: 4, company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ", concession: 860000, environmental: 450000, service: 420000, total: 1730000, status: "current" },
      { id: 5, company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", concession: 780000, environmental: 680000, service: 180000, total: 1640000, status: "overdue" },
      { id: 6, company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", concession: 720000, environmental: 520000, service: 210000, total: 1450000, status: "current" },
    ];

    return { MONTHLY_FEE_DATA, FEE_BY_TYPE, QUARTERLY_TREND, FEE_ASSESSMENT_RECORDS, COMPANY_FEE_SUMMARY };
  }
}
