import { Router } from "express";
import { db, companiesTable, pool } from "../db";
import { companyVehicleDocumentsTable, companyVehiclesTable } from "../db/schema";
import {
  eq,
  and,
  isNull,
  or,
  ilike,
  desc,
  asc,
  sql,
  getTableColumns,
  type SQL,
} from "drizzle-orm";
import { parsePagination, buildPaginationMeta } from "../lib/pagination";
import { okPaginated } from "../lib/api-response";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { requireAuth } from "../middlewares/require-auth";
import {
  resolveCompanyForUser,
  isGovernmentRole,
} from "../lib/resolve-company";
import {
  getCompanyMenuAccess,
  sanitizeCompanyMenuAccess,
} from "../lib/company-menu-access";
import { requireApprover, canonicalRoleId } from "../middlewares/require-role";
import { writeAuditLog } from "./audit-logs";
import { CompanyActivityStatusController } from "../controllers/company-activity-status.controller";
import {
  normalizeCompanyVehicleDocumentInput,
  normalizeCompanyVehicleDocumentPatch,
  normalizeCompanyVehicleInput,
  normalizeCompanyVehiclePatch,
} from "../lib/company-vehicle-input";
import { ensureTransportQueueSchema } from "../lib/transport-queue-schema";

const router = Router();

const COMPANY_SORTABLE = {
  id: companiesTable.id,
  createdAt: companiesTable.createdAt,
  nameLao: companiesTable.nameLao,
  tin: companiesTable.tin,
  stage: companiesTable.stage,
  province: companiesTable.province,
} as const;
const COMPANY_SORTABLE_KEYS = Object.keys(
  COMPANY_SORTABLE,
) as (keyof typeof COMPANY_SORTABLE)[];
const TRANSPORT_COMPANY_STAGE = "transport_company";

// Shared cleaner for the comma-separated minerals string. Accepts
// either an array (admin UI's typical payload) or a string (legacy
// callers or the stored column). Normalizes the Lao "am" vowel to
// its two-char form, strips any legacy " +N" suffix that an older
// UI baked in, trims each entry, drops empties, and dedupes — so
// storage (POST/PATCH writes) and read-side (mapRow) produce the
// same canonical set, keeping the chip lists on /quota-management
// and /resource-calculation/create consistent.
function cleanMineralsToArray(input: unknown): string[] {
  if (input == null || input === "") return [];
  const arr = Array.isArray(input) ? input : String(input).split(",");
  const cleaned = arr
    .map((entry) =>
      String(entry ?? "")
        .replace(/ຳ/g, "ໍາ")
        .replace(/\s*\+\d+\s*$/u, "")
        .trim(),
    )
    .filter((s) => s.length > 0);
  return Array.from(new Set(cleaned));
}

function cleanMineralsForStorage(input: unknown): string {
  return cleanMineralsToArray(input).join(", ");
}

const COMPANY_SYNC_TTL_MS = 5 * 60 * 1000;
let companySyncInFlight: Promise<void> | null = null;
let companySyncLastCompletedAt = 0;
let suppressAutoSyncLogged = false;

// Lazy auto-seeder. Called on every GET /companies and /companies/count to
// keep the master `companies` list aligned with operational tables (quota_plans,
// quota_sales, calculations, permit_requests) — it INSERTs a `companies` row
// (note='Auto-synced from quota/calculation/permit data') for any TIN/name
// that appears in operational data but isn't yet in `companies`.
//
// **Bulk-import escape hatch — SUPPRESS_AUTO_SYNC=1**
// When operators run `mts-raw-data/mts-optimize-data/sql/clean_and_reload.py`
// they TRUNCATE+reseed `companies` with the curated 191-row master list.
// Within ~60s the very next admin page load (or /companies/count poll) would
// re-INSERT the operational rows on top, dirtying the master count back up
// (191 → 220 in the original incident — see plan-insert-optimize-data.md §3).
// Set `SUPPRESS_AUTO_SYNC=1` in the Node process env BEFORE running the
// reload so the function short-circuits. Unset it (or set to anything else)
// to restore normal behavior.
async function syncCompaniesFromOperationalData(
  options: { force?: boolean } = {},
): Promise<void> {
  if (process.env.SUPPRESS_AUTO_SYNC === "1") {
    if (!suppressAutoSyncLogged) {
      console.log(
        "[companies] Auto-sync skipped: SUPPRESS_AUTO_SYNC=1 (operator-driven bulk import in progress)",
      );
      suppressAutoSyncLogged = true;
    }
    return;
  }

  const force = options.force === true;
  if (
    !force &&
    companySyncLastCompletedAt > 0 &&
    Date.now() - companySyncLastCompletedAt < COMPANY_SYNC_TTL_MS
  ) {
    return;
  }

  if (companySyncInFlight) {
    await companySyncInFlight;
    return;
  }

  companySyncInFlight = (async () => {
    // Ensure owner/identity columns exist
    await pool.query(`
      ALTER TABLE companies
      ADD COLUMN IF NOT EXISTS owner_first_name text,
      ADD COLUMN IF NOT EXISTS owner_last_name text,
      ADD COLUMN IF NOT EXISTS owner_phone text,
      ADD COLUMN IF NOT EXISTS owner_phone_code text,
      ADD COLUMN IF NOT EXISTS owner_address text,
      ADD COLUMN IF NOT EXISTS identity_type text,
      ADD COLUMN IF NOT EXISTS identity_no text,
      ADD COLUMN IF NOT EXISTS identity_expiry text,
      ADD COLUMN IF NOT EXISTS identity_issue_date text,
      ADD COLUMN IF NOT EXISTS name_english text,
      ADD COLUMN IF NOT EXISTS menu_access jsonb,
      ADD COLUMN IF NOT EXISTS company_type text DEFAULT 'mining'
    `);
    await pool.query(`
      ALTER TABLE quota_plans
      ADD COLUMN IF NOT EXISTS company_id integer
    `);
    await pool.query(`
      ALTER TABLE quota_sales
      ADD COLUMN IF NOT EXISTS company_id integer
    `);
    await pool.query(`
      ALTER TABLE calculations
      ADD COLUMN IF NOT EXISTS company_id integer
    `);
    await pool.query(`
      ALTER TABLE permit_requests
      ADD COLUMN IF NOT EXISTS company_id integer
    `);

    await pool.query(`
      WITH operational_company_seeds AS (
        SELECT
          NULLIF(trim(coalesce(tin, '')), '') AS tin,
          trim(coalesce(company_name, '')) AS company_name,
          NULLIF(trim(coalesce(mineral_type, '')), '') AS mineral_type
        FROM quota_plans
        UNION ALL
        SELECT
          NULLIF(trim(coalesce(tin, '')), '') AS tin,
          trim(coalesce(company_name, '')) AS company_name,
          NULLIF(trim(coalesce(mineral_type, '')), '') AS mineral_type
        FROM quota_sales
        UNION ALL
        SELECT
          NULLIF(trim(coalesce(company_tin, '')), '') AS tin,
          trim(coalesce(company, '')) AS company_name,
          NULLIF(trim(coalesce(mineral, '')), '') AS mineral_type
        FROM calculations
        UNION ALL
        SELECT
          NULLIF(trim(coalesce(company_tin, '')), '') AS tin,
          trim(coalesce(company, '')) AS company_name,
          NULLIF(trim(coalesce(mineral, '')), '') AS mineral_type
        FROM permit_requests
        UNION ALL
        -- Customs declarations are a major source of exporter TINs.
        -- Without this branch, TINs that ONLY appear on customs rows
        -- never make it into the companies table, and the Top
        -- Exporters / Top Violators dashboards fall back to displaying
        -- raw TINs because there's no name to resolve them to.
        --
        -- NOTE 2026-06: the table is customs_declarations, not
        -- customs — the previous reference here silently failed
        -- (Postgres errored out, swallowed by the catch around the
        -- auto-seed), so orphan customs TINs never got their name
        -- written into companies. Fixing it restores the original
        -- design intent.
        SELECT
          NULLIF(trim(coalesce(tin, '')), '') AS tin,
          trim(coalesce(company_name, '')) AS company_name,
          NULL::text AS mineral_type
        FROM customs_declarations
        WHERE coalesce(tin, '') <> ''
      ),
      grouped_operational_companies AS (
        SELECT
          tin,
          company_name,
          string_agg(DISTINCT mineral_type, ', ') FILTER (
            WHERE mineral_type IS NOT NULL
          ) AS minerals
        FROM operational_company_seeds
        WHERE company_name <> ''
        GROUP BY tin, company_name
      )
      INSERT INTO companies (
        tin,
        business_reg_no,
        concession_name,
        name_lao,
        minerals,
        note,
        status,
        status_type,
        deleted
      )
      SELECT
        seed.tin,
        seed.tin,
        seed.company_name,
        seed.company_name,
        seed.minerals,
        'Auto-synced from quota/calculation/permit data',
        'active',
        'active',
        false
      FROM grouped_operational_companies seed
      WHERE NOT EXISTS (
        SELECT 1
        FROM companies c
        WHERE (seed.tin IS NOT NULL AND c.tin = seed.tin)
           OR lower(trim(regexp_replace(coalesce(c.name_lao, ''), '[[:space:]]+', ' ', 'g')))
              = lower(trim(regexp_replace(seed.company_name, '[[:space:]]+', ' ', 'g')))
           OR lower(trim(regexp_replace(coalesce(c.concession_name, ''), '[[:space:]]+', ' ', 'g')))
              = lower(trim(regexp_replace(seed.company_name, '[[:space:]]+', ' ', 'g')))
      )
    `);

    await pool.query(`
      WITH duplicate_companies AS (
        SELECT
          tin,
          MIN(id) AS canonical_id,
          ARRAY_AGG(id) AS duplicate_ids
        FROM companies
        WHERE coalesce(tin, '') <> ''
          AND (deleted IS NULL OR deleted = false)
        GROUP BY tin
        HAVING COUNT(*) > 1
      )
      UPDATE quota_plans qp
         SET company_id = dc.canonical_id
        FROM duplicate_companies dc
       WHERE qp.company_id = ANY(dc.duplicate_ids)
         AND qp.company_id <> dc.canonical_id
    `);
    await pool.query(`
      WITH duplicate_companies AS (
        SELECT
          tin,
          MIN(id) AS canonical_id,
          ARRAY_AGG(id) AS duplicate_ids
        FROM companies
        WHERE coalesce(tin, '') <> ''
          AND (deleted IS NULL OR deleted = false)
        GROUP BY tin
        HAVING COUNT(*) > 1
      )
      UPDATE quota_sales qs
         SET company_id = dc.canonical_id
        FROM duplicate_companies dc
       WHERE qs.company_id = ANY(dc.duplicate_ids)
         AND qs.company_id <> dc.canonical_id
    `);
    await pool.query(`
      WITH duplicate_companies AS (
        SELECT
          tin,
          MIN(id) AS canonical_id,
          ARRAY_AGG(id) AS duplicate_ids
        FROM companies
        WHERE coalesce(tin, '') <> ''
          AND (deleted IS NULL OR deleted = false)
        GROUP BY tin
        HAVING COUNT(*) > 1
      )
      UPDATE calculations calc
         SET company_id = dc.canonical_id
        FROM duplicate_companies dc
       WHERE calc.company_id = ANY(dc.duplicate_ids)
         AND calc.company_id <> dc.canonical_id
    `);
    await pool.query(`
      WITH duplicate_companies AS (
        SELECT
          tin,
          MIN(id) AS canonical_id,
          ARRAY_AGG(id) AS duplicate_ids
        FROM companies
        WHERE coalesce(tin, '') <> ''
          AND (deleted IS NULL OR deleted = false)
        GROUP BY tin
        HAVING COUNT(*) > 1
      )
      UPDATE permit_requests p
         SET company_id = dc.canonical_id
        FROM duplicate_companies dc
       WHERE p.company_id = ANY(dc.duplicate_ids)
         AND p.company_id <> dc.canonical_id
    `);
    await pool.query(`
      WITH duplicate_companies AS (
        SELECT
          tin,
          MIN(id) AS canonical_id,
          ARRAY_AGG(id) AS duplicate_ids
        FROM companies
        WHERE coalesce(tin, '') <> ''
          AND (deleted IS NULL OR deleted = false)
        GROUP BY tin
        HAVING COUNT(*) > 1
      )
      UPDATE sales_declarations sd
         SET company_id = dc.canonical_id
        FROM duplicate_companies dc
       WHERE sd.company_id = ANY(dc.duplicate_ids)
         AND sd.company_id <> dc.canonical_id
    `);
    await pool.query(`
      UPDATE quota_plans qp
         SET company_id = c.id
        FROM companies c
       WHERE qp.company_id IS NULL
         AND (
           (coalesce(qp.tin, '') <> '' AND c.tin = qp.tin) OR
           lower(c.name_lao) = lower(qp.company_name) OR
           lower(coalesce(c.concession_name, '')) = lower(qp.company_name)
         )
    `);
    await pool.query(`
      UPDATE quota_sales qs
         SET company_id = c.id
        FROM companies c
       WHERE qs.company_id IS NULL
         AND (
           (coalesce(qs.tin, '') <> '' AND c.tin = qs.tin) OR
           lower(c.name_lao) = lower(qs.company_name) OR
           lower(coalesce(c.concession_name, '')) = lower(qs.company_name)
         )
    `);
    await pool.query(`
      UPDATE calculations calc
         SET company_id = c.id
        FROM companies c
       WHERE calc.company_id IS NULL
         AND (
           (coalesce(calc.company_tin, '') <> '' AND c.tin = calc.company_tin) OR
           lower(c.name_lao) = lower(calc.company) OR
           lower(coalesce(c.concession_name, '')) = lower(calc.company)
         )
    `);
    await pool.query(`
      UPDATE permit_requests p
         SET company_id = calc.company_id
        FROM calculations calc
       WHERE p.company_id IS NULL
         AND replace(p.calculation_id, '#', '') = replace(calc.id, '#', '')
         AND calc.company_id IS NOT NULL
    `);
    await pool.query(`
      UPDATE permit_requests p
         SET company_id = c.id
        FROM companies c
       WHERE p.company_id IS NULL
         AND (
           (coalesce(p.company_tin, '') <> '' AND c.tin = p.company_tin) OR
           lower(c.name_lao) = lower(p.company) OR
           lower(coalesce(c.concession_name, '')) = lower(p.company)
         )
    `);
    // Link concession_projects to companies via TIN
    await pool.query(`
      ALTER TABLE concession_projects ADD COLUMN IF NOT EXISTS company_id integer
    `);
    await pool.query(`
      UPDATE concession_projects cp
         SET company_id = c.id
        FROM companies c
       WHERE cp.tin = c.tin AND cp.company_id IS NULL
         AND c.tin IS NOT NULL AND c.tin != ''
    `);

    // Backfill minerals on existing companies whose column is empty.
    // Source: concession_projects — the authoritative "rights to mine"
    // record (one row per concession agreement, listing the mineral
    // the company is licensed to extract). This is intentionally NOT
    // the same set as quota_plans/quota_sales/calculations, which only
    // reflect minerals where quotas/declarations have actually been
    // recorded, not the full rights-to-mine list.
    //
    // The INSERT above only seeds NEW rows; companies already present
    // (manually entered or seeded earlier without minerals) would keep
    // an empty minerals string forever, causing
    // /resource-calculation/create's "ລາຍການແຮ່ທາດທີ່ມີສິດຂຸດຄົ້ນ" list
    // to render empty. We run this AFTER the concession_projects ↔
    // companies linkage above so company_id is populated, and only
    // touch rows where minerals is NULL/blank so any manually-curated
    // value is preserved.
    await pool.query(`
      WITH concession_minerals AS (
        SELECT
          company_id,
          string_agg(DISTINCT trim(mineral_type), ', ') AS minerals
        FROM concession_projects
        WHERE company_id IS NOT NULL
          AND mineral_type IS NOT NULL
          AND trim(mineral_type) <> ''
        GROUP BY company_id
      )
      UPDATE companies c
         SET minerals = cm.minerals
        FROM concession_minerals cm
       WHERE c.id = cm.company_id
         AND (c.minerals IS NULL OR trim(c.minerals) = '')
    `);
  })();

  try {
    await companySyncInFlight;
    companySyncLastCompletedAt = Date.now();
  } finally {
    companySyncInFlight = null;
  }
}

// Batched lookup of each company's most-recently-uploaded logo. Run once
// per list response so the table can render the real logo image (with
// fallback to a placeholder icon handled by <CompanyAvatar> on the FE).
// Mutates the input rows by attaching a `logoUrl` property.
async function attachLogoUrls(rows: any[]): Promise<void> {
  if (!rows || rows.length === 0) return;
  try {
    const ids = rows.map((r) => r.id).filter((id) => Number.isFinite(id));
    if (ids.length === 0) return;
    const { rows: docs } = await pool.query(
      `SELECT DISTINCT ON (company_id) company_id, file_url
         FROM company_documents
        WHERE company_id = ANY($1::int[])
          AND doc_type = 'logo'
        ORDER BY company_id, uploaded_at DESC, id DESC`,
      [ids],
    );
    const byId = new Map<number, string>();
    for (const d of docs) {
      if (d.file_url) byId.set(Number(d.company_id), String(d.file_url));
    }
    for (const r of rows) {
      const url = byId.get(Number(r.id));
      r.logoUrl = url || null;
    }
  } catch (e: any) {
    // company_documents may not exist on a fresh DB — soft-fail without
    // breaking the list response.
    console.warn("[companies] attachLogoUrls skipped:", e?.message);
  }
}

function mapRow(row: any) {
  return {
    id: row.id,
    logoUrl: row.logoUrl ?? null,
    tin: row.tin || "",
    enterpriseNumber: row.businessRegNo || row.licenseNo || row.tin || "",
    businessRegNo: row.businessRegNo || "",
    registeredDate:
      row.businessRegDate || row.licenseDate || row.contractDate || "",
    concessionName: row.concessionName || row.nameLao,
    nameLao: row.nameLao,
    nameEn: row.concessionName || row.nameLao,
    investCountry: row.investCountry || "",
    investCompany: row.investCompany || "",
    investRatio: row.investRatio || "",
    licenseNo: row.licenseNo || "",
    licenseDate: row.licenseDate || "",
    capitalKip: row.capitalKip || "",
    capitalUsd: row.capitalUsd || "",
    currency: row.currency || "",
    rentRate: row.rentRate ? Number(row.rentRate) : null,
    projectValue: row.projectValue ? Number(row.projectValue) : null,
    address: row.address || "",
    website: row.website || "",
    email: row.email || "",
    director: row.director || "",
    phone: row.phone || "",
    coordinator: row.coordinator || "",
    phone2: row.phone2 || "",
    stage: row.stage || "",
    companyType: row.companyType || "mining",
    taxRegistrationDate: row.contractDate || row.businessRegDate || "",
    taxStatus: row.status || row.stage || "",
    vatStatus: row.investCompany || "",
    // Normalize/dedupe the stored comma-separated string before
    // serving it. The same helper is used in POST/PATCH so the wire
    // shape and storage shape stay aligned (no Lao-am variants, no
    // " +N" residue, no duplicates).
    minerals: cleanMineralsToArray(row.minerals),
    area: row.area ? Number(row.area) : 0,
    village: row.village || "",
    district: row.district || "",
    province: row.province || "",
    latitude: row.latitude || "",
    longitude: row.longitude || "",
    contractDate: row.contractDate || "",
    contractExpiry: row.contractExpiry || "",
    renewal1: row.renewal1 || "",
    renewal2: row.renewal2 || "",
    transferToProvince: row.transferToProvince || "",
    permitAgreement: row.permitAgreement || "",
    permitNo: row.permitNo || "",
    permitDate: row.permitDate || "",
    permitPeriod: row.permitPeriod || "",
    permitExpiry: row.permitExpiry || "",
    permitRenewalNo: row.permitRenewalNo || "",
    permitRenewalDate: row.permitRenewalDate || "",
    permitRenewalPeriod: row.permitRenewalPeriod || "",
    permitRenewalExpiry: row.permitRenewalExpiry || "",
    fundManagement: row.fundManagement ? Number(row.fundManagement) : null,
    fundTraining: row.fundTraining ? Number(row.fundTraining) : null,
    fundLocalDev: row.fundLocalDev ? Number(row.fundLocalDev) : null,
    fundSocialDev: row.fundSocialDev ? Number(row.fundSocialDev) : null,
    fundEnvironment: row.fundEnvironment ? Number(row.fundEnvironment) : null,
    fundMonitoring: row.fundMonitoring ? Number(row.fundMonitoring) : null,
    landLeaseNo: row.landLeaseNo || "",
    landLeaseDate: row.landLeaseDate || "",
    landLeaseExpiry: row.landLeaseExpiry || "",
    landLeaseRateLak: row.landLeaseRateLak
      ? Number(row.landLeaseRateLak)
      : null,
    businessRegDate: row.businessRegDate || "",
    businessRegExpiry: row.businessRegExpiry || "",
    lifecycleStage: row.lifecycleStage || "",
    ownerFirstName: row.ownerFirstName || "",
    ownerLastName: row.ownerLastName || "",
    ownerPhone: row.ownerPhone || "",
    ownerPhoneCode: row.ownerPhoneCode || "",
    ownerAddress: row.ownerAddress || "",
    identityType: row.identityType || "",
    identityNo: row.identityNo || "",
    identityExpiry: row.identityExpiry || "",
    identityIssueDate: row.identityIssueDate || "",
    nameEnglish: row.nameEnglish || row.concessionName || row.nameLao,
    evaluation: row.evaluation || "",
    note: row.note || "",
    status: row.status || "active",
    statusType: row.statusType || "active",
    deleted: row.deleted || false,
    // Surface timestamp columns so the admin list can render
    // "วันที่อับเดด / ส้าง" column and sort the table by latest edit.
    createdAt: row.createdAt
      ? row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt)
      : null,
    updatedAt: row.updatedAt
      ? row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : String(row.updatedAt)
      : null,
  };
}

// Pagination is opt-in to preserve backward compatibility with legacy
// admin pages that fetch the full list. When the client sends `page`,
// `pageSize`, or `search` query params, the response switches to the
// standard envelope { status, data, pagination }. Without those params,
// the response is the legacy raw array (mapRow rows).
const hasPaginationParams = (q: Record<string, unknown>) =>
  q.page !== undefined ||
  q.pageSize !== undefined ||
  q.search !== undefined ||
  q.sort !== undefined ||
  q.stage !== undefined;

router.get("/companies", requireAuth, async (req, res) => {
  try {
    const requestedStage =
      typeof req.query.stage === "string" ? req.query.stage.trim() : "";
    const listingTransportCompanies =
      requestedStage.toLowerCase() === TRANSPORT_COMPANY_STAGE;

    // Company scoping — non-government roles can ONLY see their own company.
    // Resolved via email/name match in resolve-company.ts.
    // Exception: company users may list transport-company providers for
    // manifest vehicle selection; they still cannot list other mining owners.
    let scopedCompanyId: number | undefined;
    if (req.user && !isGovernmentRole(req.user.role) && !listingTransportCompanies) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        return res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
      }
      scopedCompanyId = company.id;
    }

    await syncCompaniesFromOperationalData({ force: req.query.sync === "1" });

    const notDeleted = or(
      eq(companiesTable.deleted, false),
      isNull(companiesTable.deleted),
    ) as SQL;
    const baseConditions: SQL[] = [notDeleted];
    if (scopedCompanyId !== undefined) {
      baseConditions.push(eq(companiesTable.id, scopedCompanyId));
    }
    if (requestedStage) {
      baseConditions.push(eq(companiesTable.stage, requestedStage));
    }
    const baseWhere = and(...baseConditions);

    if (!hasPaginationParams(req.query as Record<string, unknown>)) {
      const cacheKey =
        scopedCompanyId !== undefined
          ? `mts:companies:list:scoped:${scopedCompanyId}`
          : "mts:companies:list:all";
      const rows = await cache.getOrSet(
        cacheKey,
        async () => {
          const r = await db.select().from(companiesTable).where(baseWhere);
          return r;
        },
        { tags: [CACHE_TAGS.COMPANIES], ttl: 60 },
      );
      // Attach the latest logo URL from company_documents so the list
      // table can render the actual company logo instead of a placeholder
      // icon. One batched lookup per request.
      await attachLogoUrls(rows);
      return res.json(rows.map(mapRow));
    }

    const params = parsePagination(req, {
      sortable: COMPANY_SORTABLE_KEYS,
      defaultSort: "createdAt",
      defaultOrder: "desc",
    });

    let whereClause: SQL | undefined = baseWhere;
    if (params.search) {
      const s = `%${params.search}%`;
      const searchClause = or(
        ilike(companiesTable.nameLao, s),
        ilike(companiesTable.concessionName, s),
        ilike(companiesTable.nameEnglish, s),
        ilike(companiesTable.tin, s),
        ilike(companiesTable.businessRegNo, s),
        ilike(companiesTable.province, s),
        ilike(companiesTable.district, s),
      );
      whereClause = searchClause ? and(baseWhere, searchClause) : baseWhere;
    }

    const sortCol =
      COMPANY_SORTABLE[
        (params.sort ?? "createdAt") as keyof typeof COMPANY_SORTABLE
      ] ?? companiesTable.createdAt;
    const orderClause = params.order === "asc" ? asc(sortCol) : desc(sortCol);

    const cacheKey = `mts:companies:list:${cache.hashKey({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search,
      stage: requestedStage,
      sort: params.sort,
      order: params.order,
      scopedCompanyId,
    })}`;

    const { rows, total } = await cache.getOrSet(
      cacheKey,
      async () => {
        const [rRows, rCount] = await Promise.all([
          db
            .select()
            .from(companiesTable)
            .where(whereClause)
            .orderBy(orderClause)
            .limit(params.pageSize)
            .offset(params.offset),
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(companiesTable)
            .where(whereClause),
        ]);
        return { rows: rRows, total: Number(rCount[0]?.count ?? 0) };
      },
      { tags: [CACHE_TAGS.COMPANIES], ttl: 60 },
    );

    await attachLogoUrls(rows);

    return res.json(
      okPaginated(rows.map(mapRow), buildPaginationMeta(total, params)),
    );
  } catch (err) {
    console.error("GET /companies error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

/**
 * GET /companies/tin-name-map
 *
 * Lightweight, cache-free TIN → name lookup used by the overview
 * dashboard. Reads directly from the table with a hand-written SQL
 * query that:
 *
 *   - Skips deleted rows.
 *   - Returns name_lao OR concession_name (whichever is populated,
 *     name_lao wins).
 *   - Excludes rows where the resolved name equals the TIN itself
 *     (placeholder rows created by the auto-seed for orphan customs
 *     TINs). The dashboard then knows those are "really" unresolved
 *     and can fall back to the TIN string for display.
 *
 * No auth scoping — every government dashboard user needs the
 * complete map, and the response only exposes TIN+name (no sensitive
 * fields).
 */
router.get("/companies/tin-name-map", async (_req, res) => {
  try {
    // Two-source resolver:
    //   priority 1 — companies table (real registry name); skip rows
    //                where name_lao = tin (auto-seeded placeholders).
    //   priority 2 — customs_declarations (the same field the dashboard
    //                already groups exporters by); fills the gap for
    //                TINs that exist in customs but never got a real
    //                name written into companies.
    // DISTINCT ON (tin) picks the row with the lowest source_priority
    // per TIN, so a real registry name always wins over a customs
    // snapshot when both exist.
    const result = await pool.query(
      `WITH ranked AS (
         SELECT
           trim(tin) AS tin,
           COALESCE(NULLIF(trim(name_lao), ''), NULLIF(trim(concession_name), '')) AS name,
           1 AS source_priority
         FROM companies
         WHERE (deleted IS NULL OR deleted = false)
           AND coalesce(trim(tin), '') <> ''
           AND COALESCE(NULLIF(trim(name_lao), ''), NULLIF(trim(concession_name), '')) IS NOT NULL
           AND COALESCE(NULLIF(trim(name_lao), ''), NULLIF(trim(concession_name), '')) <> trim(tin)

         UNION ALL

         SELECT
           trim(tin) AS tin,
           COALESCE(
             NULLIF(trim(company_name), ''),
             NULLIF(trim(exporter_name), ''),
             NULLIF(trim(importer_name), '')
           ) AS name,
           2 AS source_priority
         FROM customs_declarations
         WHERE coalesce(trim(tin), '') <> ''
           AND COALESCE(
             NULLIF(trim(company_name), ''),
             NULLIF(trim(exporter_name), ''),
             NULLIF(trim(importer_name), '')
           ) IS NOT NULL
           AND COALESCE(
             NULLIF(trim(company_name), ''),
             NULLIF(trim(exporter_name), ''),
             NULLIF(trim(importer_name), '')
           ) <> trim(tin)
       )
       SELECT DISTINCT ON (tin) tin, name
       FROM ranked
       ORDER BY tin, source_priority ASC, name ASC`,
    );
    return res.json({
      status: "ok",
      data: result.rows.map((r) => ({ tin: r.tin, name: r.name })),
    });
  } catch (err) {
    console.error("GET /companies/tin-name-map error:", err);
    return res.status(500).json({ status: "error", message: "Database error" });
  }
});

router.get("/companies/count", requireAuth, async (req, res) => {
  try {
    let scopedCompanyId: number | undefined;
    if (req.user && !isGovernmentRole(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        return res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
      }
      scopedCompanyId = company.id;
    }
    await syncCompaniesFromOperationalData();
    const notDeleted = or(
      eq(companiesTable.deleted, false),
      isNull(companiesTable.deleted),
    );
    const where =
      scopedCompanyId !== undefined
        ? and(notDeleted, eq(companiesTable.id, scopedCompanyId))
        : notDeleted;
    const rows = await db.select().from(companiesTable).where(where);
    return res.json({ count: rows.length });
  } catch (err) {
    console.error("GET /companies/count error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

router.get(
  "/companies/activity-status",
  requireAuth,
  CompanyActivityStatusController.getActivityStatus,
);

router.get("/companies/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

    // Company-role users can only access their own company record.
    if (req.user && !isGovernmentRole(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        return res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
      }
      if (company.id !== id) {
        return res.status(403).json({
          error: "Forbidden — cannot view another company's record",
          code: "FORBIDDEN",
        });
      }
    }

    const row = await cache.getOrSet(
      `mts:companies:id:${id}`,
      async () => {
        const rows = await db
          .select()
          .from(companiesTable)
          .where(eq(companiesTable.id, id));
        return rows[0] ?? null;
      },
      { tags: [CACHE_TAGS.COMPANIES], ttl: 300 },
    );
    if (!row) return res.status(404).json({ error: "Not found" });

    // Keep the detail response in sync with the list response: uploaded
    // company logos live in company_documents, not on the companies row.
    const rowsWithLogo = [{ ...row }];
    await attachLogoUrls(rowsWithLogo);
    return res.json(mapRow(rowsWithLogo[0]));
  } catch (err) {
    console.error("GET /companies/:id error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// Coerce an incoming form value to a value safe for a Postgres NUMERIC
// column. The create form binds numeric inputs to string state, so an empty
// input arrives as `""` — Postgres rejects that with "invalid input syntax
// for type numeric" (this was the 500 the user was hitting). Returns null
// for anything that isn't a real number string.
function numericOrNull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (s === "") return null;
  // Strip commas the UI may have inserted as a thousands separator
  const cleaned = s.replace(/,/g, "");
  if (cleaned === "" || cleaned === "-" || Number.isNaN(Number(cleaned))) {
    return null;
  }
  return cleaned;
}

// Empty-string → null helper for plain text columns. Keeping nulls instead
// of "" is what the detail page expects when it tests `field ? ... : "—"`
// to decide whether to render a value.
function textOrNull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return s === "" ? null : s;
}

router.post("/companies", requireAuth, async (req, res) => {
  try {
    const body = req.body;
    const minerals = cleanMineralsForStorage(body.minerals);

    // Required field — the FE already toasts when missing, but defend at
    // the API too so the DB error doesn't bubble back as a confusing 500.
    if (!body.nameLao || String(body.nameLao).trim() === "") {
      res.status(400).json({ error: "nameLao is required" });
      return;
    }

    const inserted = await db
      .insert(companiesTable)
      .values({
        tin: textOrNull(body.tin),
        businessRegNo: textOrNull(body.businessRegNo),
        // businessRegDate / businessRegExpiry were missing from the
        // original insert — silently dropped on create even though the
        // schema + form both have them. Wire them up here so the values
        // the user fills on the create page actually persist.
        businessRegDate: textOrNull(body.businessRegDate),
        businessRegExpiry: textOrNull(body.businessRegExpiry),
        concessionName: textOrNull(body.concessionName),
        nameLao: String(body.nameLao).trim(),
        investCountry: textOrNull(body.investCountry),
        investCompany: textOrNull(body.investCompany),
        investRatio: textOrNull(body.investRatio),
        licenseNo: textOrNull(body.licenseNo),
        licenseDate: textOrNull(body.licenseDate),
        capitalKip: textOrNull(body.capitalKip),
        capitalUsd: textOrNull(body.capitalUsd),
        currency: textOrNull(body.currency),
        rentRate: numericOrNull(body.rentRate),
        projectValue: numericOrNull(body.projectValue),
        address: textOrNull(body.address),
        website: textOrNull(body.website),
        email: textOrNull(body.email),
        director: textOrNull(body.director),
        phone: textOrNull(body.phone),
        coordinator: textOrNull(body.coordinator),
        phone2: textOrNull(body.phone2),
        stage: textOrNull(body.stage),
        minerals,
        area: numericOrNull(body.area),
        village: textOrNull(body.village),
        district: textOrNull(body.district),
        province: textOrNull(body.province),
        latitude: textOrNull(body.latitude),
        longitude: textOrNull(body.longitude),
        contractDate: textOrNull(body.contractDate),
        contractExpiry: textOrNull(body.contractExpiry),
        renewal1: textOrNull(body.renewal1),
        renewal2: textOrNull(body.renewal2),
        transferToProvince: textOrNull(body.transferToProvince),
        permitAgreement: textOrNull(body.permitAgreement),
        permitNo: textOrNull(body.permitNo),
        permitDate: textOrNull(body.permitDate),
        permitPeriod: textOrNull(body.permitPeriod),
        permitExpiry: textOrNull(body.permitExpiry),
        permitRenewalNo: textOrNull(body.permitRenewalNo),
        permitRenewalDate: textOrNull(body.permitRenewalDate),
        permitRenewalPeriod: textOrNull(body.permitRenewalPeriod),
        permitRenewalExpiry: textOrNull(body.permitRenewalExpiry),
        fundManagement: numericOrNull(body.fundManagement),
        fundTraining: numericOrNull(body.fundTraining),
        fundLocalDev: numericOrNull(body.fundLocalDev),
        fundSocialDev: numericOrNull(body.fundSocialDev),
        fundEnvironment: numericOrNull(body.fundEnvironment),
        fundMonitoring: numericOrNull(body.fundMonitoring),
        landLeaseNo: textOrNull(body.landLeaseNo),
        landLeaseDate: textOrNull(body.landLeaseDate),
        landLeaseExpiry: textOrNull(body.landLeaseExpiry),
        landLeaseRateLak: numericOrNull(body.landLeaseRateLak),
        ownerFirstName: textOrNull(body.ownerFirstName),
        ownerLastName: textOrNull(body.ownerLastName),
        ownerPhone: textOrNull(body.ownerPhone),
        ownerPhoneCode: textOrNull(body.ownerPhoneCode),
        ownerAddress: textOrNull(body.ownerAddress),
        identityType: textOrNull(body.identityType),
        identityNo: textOrNull(body.identityNo),
        identityExpiry: textOrNull(body.identityExpiry),
        identityIssueDate: textOrNull(body.identityIssueDate),
        nameEnglish: textOrNull(body.nameEnglish),
        evaluation: textOrNull(body.evaluation),
        note: textOrNull(body.note),
        status: body.status || "active",
        statusType: body.statusType || "active",
        deleted: false,
      })
      .returning();
    await cache.invalidate(CACHE_TAGS.COMPANIES);
    res.status(201).json(mapRow(inserted[0]));
  } catch (err: any) {
    // Include the Postgres error detail in the response so the FE toast
    // shows something more actionable than "Database error". Keep the
    // console.error too so the API logs still have the full stack.
    console.error("POST /companies error:", err);
    res.status(500).json({
      error: "Database error",
      detail: err?.message || String(err),
      code: err?.code,
    });
  }
});

router.patch("/companies/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);

    // A company-portal caller may only edit its OWN company record. Government
    // roles may edit any company.
    if (req.user && !isGovernmentRole(req.user.role)) {
      const own = await resolveCompanyForUser(req.user.id);
      if (!own || own.id !== id) {
        return res.status(403).json({ error: "forbidden" });
      }
    }

    const body = req.body;
    const updateData: any = { ...body };
    if ("minerals" in updateData) {
      updateData.minerals = cleanMineralsForStorage(updateData.minerals);
    }
    if (updateData.area != null) updateData.area = String(updateData.area);
    if (updateData.rentRate != null)
      updateData.rentRate = String(updateData.rentRate);
    if (updateData.projectValue != null)
      updateData.projectValue = String(updateData.projectValue);

    const updated = await db
      .update(companiesTable)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(companiesTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "Not found" });
    await cache.invalidate(CACHE_TAGS.COMPANIES);
    return res.json(mapRow(updated[0]));
  } catch (err) {
    console.error("PATCH /companies/:id error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// ─── Per-company portal menu override ────────────────────────────────────────
// GET /companies/:id/menu-access — read the override the admin set for a company
// (null = no customization → the company follows the portal role baseline).
router.get("/companies/:id/menu-access", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "Invalid company id" });
    }
    const menuAccess = await getCompanyMenuAccess(id);
    return res.json({ companyId: id, menuAccess });
  } catch (err) {
    console.error("GET /companies/:id/menu-access error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// PUT /companies/:id/menu-access — set (or clear) a company's portal menu
// override. Body: { menuAccess: [{ route, canView }] | null }. Sending null /
// [] clears the override so the company reverts to the default baseline.
router.put("/companies/:id/menu-access", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "Invalid company id" });
    }
    const menuAccess = sanitizeCompanyMenuAccess(req.body?.menuAccess);
    const updated = await db
      .update(companiesTable)
      .set({ menuAccess: menuAccess as unknown as never, updatedAt: new Date() })
      .where(eq(companiesTable.id, id))
      .returning({ id: companiesTable.id, menuAccess: companiesTable.menuAccess });
    if (!updated.length) {
      return res.status(404).json({ error: "Company not found" });
    }
    await cache.invalidate(CACHE_TAGS.COMPANIES);
    return res.json({
      companyId: id,
      menuAccess: sanitizeCompanyMenuAccess(updated[0].menuAccess),
    });
  } catch (err) {
    console.error("PUT /companies/:id/menu-access error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// POST /companies/:id/mark-verified — admin turnkey business verification
// (final-workflow §2 Note + 2.2). Lets an admin-added company become fully
// verified from the back office WITHOUT the portal self-submit flow: sets
// status_type='verified' AND upserts an APPROVED company_verifications record
// so the concession-approval gate (findApprovedVerificationId) passes — the
// company can then create quota / sales declarations.
router.post(
  "/companies/:id/mark-verified",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      if (!Number.isFinite(id)) {
        return res.status(400).json({ error: "Invalid company id" });
      }
      const { rows: cRows } = await pool.query(
        `SELECT id, tin FROM companies WHERE id = $1 LIMIT 1`,
        [id],
      );
      const company = cRows[0];
      if (!company) return res.status(404).json({ error: "Company not found" });

      // Idempotent: reuse an existing approved verification if one is present.
      const tin = String(company.tin ?? "");
      const existing = await pool.query(
        `SELECT id FROM company_verifications
          WHERE status = 'approved'
            AND (company_id = $1 OR ($2 <> '' AND tin = $2))
          LIMIT 1`,
        [id, tin],
      );
      let verificationId: number | null = existing.rows[0]?.id ?? null;
      if (!verificationId) {
        const ins = await pool.query(
          `INSERT INTO company_verifications
             (company_id, tin, status, reviewer_notes,
              submitted_at, reviewed_at, created_at, updated_at)
           VALUES ($1, $2, 'approved', $3, now(), now(), now(), now())
           RETURNING id`,
          [
            id,
            company.tin ?? null,
            "Admin direct verification (back-office turnkey)",
          ],
        );
        verificationId = ins.rows[0]?.id ?? null;
      }

      await db
        .update(companiesTable)
        .set({ statusType: "verified", updatedAt: new Date() })
        .where(eq(companiesTable.id, id));
      await cache.invalidate(CACHE_TAGS.COMPANIES);

      writeAuditLog(
        {
          userId: String((req.user as any)?.id ?? "system"),
          userName: (req.user as any)?.email ?? "system",
          action: "MARK_VERIFIED",
          moduleName: "companies",
          moduleLabel: "Companies",
          recordId: String(id),
          fieldName: "status_type",
          oldValue: "active",
          newValue: "verified",
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );

      return res.json({
        success: true,
        companyId: id,
        verificationId,
        statusType: "verified",
      });
    } catch (e: any) {
      console.error("POST /companies/:id/mark-verified error:", e);
      return res.status(500).json({ error: e.message });
    }
  },
);

router.delete(
  "/companies/:id",
  requireAuth,
  requireApprover(),
  async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    // ?hard=true removes the row from the DB outright (CASCADE drops
    // attached documents/vehicles via the FK definitions). Default is
    // soft-delete so existing UI that toggles "deleted=true" still works.
    // A destructive purge is admin-only — an approver/officer may soft-delete
    // but must not be able to permanently drop a company + its FK cascade.
    const hard = String(req.query?.hard ?? "").toLowerCase() === "true";
    if (hard) {
      const canPurge = ["super_admin", "admin"].includes(
        canonicalRoleId(req.user?.role),
      );
      if (!canPurge) {
        res
          .status(403)
          .json({ error: "Forbidden — hard delete is admin-only" });
        return;
      }
    }
    if (hard) {
      const deleted = await db
        .delete(companiesTable)
        .where(eq(companiesTable.id, id))
        .returning();
      if (deleted.length === 0) {
        res.status(404).json({ error: "Company not found" });
        return;
      }
      await cache.invalidate(CACHE_TAGS.COMPANIES);
      res.status(200).json({ success: true, hard: true, id });
      return;
    }
    await db
      .update(companiesTable)
      .set({ deleted: true, updatedAt: new Date() })
      .where(eq(companiesTable.id, id));
    await cache.invalidate(CACHE_TAGS.COMPANIES);
    res.status(204).send();
  } catch (err: any) {
    console.error("DELETE /companies/:id error:", err);
    res.status(500).json({
      error: "Database error",
      detail: err?.message || String(err),
      code: err?.code,
    });
  }
});

// ─── COMPANY VEHICLES ────────────────────────────────────────────────────────

let companyVehiclesFleetColumnsReady = false;

async function ensureCompanyVehiclesFleetColumns() {
  if (companyVehiclesFleetColumnsReady) return;
  await pool.query(`
    ALTER TABLE company_vehicles
      ADD COLUMN IF NOT EXISTS max_weight_ton numeric(10,2),
      ADD COLUMN IF NOT EXISTS plate_country text,
      ADD COLUMN IF NOT EXISTS driver_phone text,
      ADD COLUMN IF NOT EXISTS driver_license text,
      ADD COLUMN IF NOT EXISTS driver_license_expiry text,
      ADD COLUMN IF NOT EXISTS gps_enabled boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS gps_imei text,
      ADD COLUMN IF NOT EXISTS gps_provider text,
      ADD COLUMN IF NOT EXISTS gps_status text DEFAULT 'offline',
      ADD COLUMN IF NOT EXISTS current_lat numeric(10,6),
      ADD COLUMN IF NOT EXISTS current_lng numeric(10,6),
      ADD COLUMN IF NOT EXISTS speed_kph numeric(10,2),
      ADD COLUMN IF NOT EXISTS last_seen timestamp
  `);
  await ensureTransportQueueSchema();
  companyVehiclesFleetColumnsReady = true;
}

function mapVehicleDocumentRow(row: any) {
  return {
    id: Number(row.id),
    companyVehicleId: Number(row.company_vehicle_id ?? row.companyVehicleId),
    documentType: row.document_type ?? row.documentType ?? "other",
    documentNumber: row.document_number ?? row.documentNumber ?? null,
    issuedDate: row.issued_date ?? row.issuedDate ?? null,
    expiryDate: row.expiry_date ?? row.expiryDate ?? null,
    fileUrl: row.file_url ?? row.fileUrl ?? null,
    status: row.status ?? "active",
    notes: row.notes ?? null,
    createdAt: row.created_at ?? row.createdAt ?? null,
    updatedAt: row.updated_at ?? row.updatedAt ?? null,
  };
}

async function attachVehicleDocuments<T extends Record<string, any>>(
  rows: T[],
): Promise<Array<T & { documents: ReturnType<typeof mapVehicleDocumentRow>[] }>> {
  if (!rows.length) return rows.map((row) => ({ ...row, documents: [] }));

  const ids = rows
    .map((row) => Number(row.id))
    .filter((id) => Number.isFinite(id));
  if (!ids.length) return rows.map((row) => ({ ...row, documents: [] }));

  const docs = await pool.query(
    `SELECT *
       FROM company_vehicle_documents
      WHERE company_vehicle_id = ANY($1::int[])
      ORDER BY expiry_date ASC NULLS LAST, id ASC`,
    [ids],
  );
  const docsByVehicle = new Map<number, ReturnType<typeof mapVehicleDocumentRow>[]>();
  for (const doc of docs.rows) {
    const mapped = mapVehicleDocumentRow(doc);
    const bucket = docsByVehicle.get(mapped.companyVehicleId) ?? [];
    bucket.push(mapped);
    docsByVehicle.set(mapped.companyVehicleId, bucket);
  }

  return rows.map((row) => ({
    ...row,
    documents: docsByVehicle.get(Number(row.id)) ?? [],
  }));
}

async function assertVehicleBelongsToCompany(companyId: number, vehicleId: number) {
  const rows = await db
    .select()
    .from(companyVehiclesTable)
    .where(
      and(
        eq(companyVehiclesTable.id, vehicleId),
        eq(companyVehiclesTable.companyId, companyId),
      ),
    );
  return rows[0] ?? null;
}

async function isTransportCompanyVehicleScope(companyId: number): Promise<boolean> {
  const rows = await db
    .select({
      stage: companiesTable.stage,
      companyType: companiesTable.companyType,
    })
    .from(companiesTable)
    .where(
      and(
        eq(companiesTable.id, companyId),
        or(eq(companiesTable.deleted, false), isNull(companiesTable.deleted)),
      ),
    )
    .limit(1);
  // Canonical company_type='transport' OR the legacy transport_company stage.
  return (
    String(rows[0]?.companyType ?? "").trim().toLowerCase() === "transport" ||
    String(rows[0]?.stage ?? "").trim().toLowerCase() === TRANSPORT_COMPANY_STAGE
  );
}

/**
 * Guard the `/companies/:id/vehicles*` routes: a company-portal caller may only
 * act on vehicles/documents under its OWN company id. Government roles pass
 * through. Returns `null` when allowed, or `{status,error}` to send otherwise.
 * (Cross-company transport-operator reads use GET /company-vehicles, which has
 * its own transport-scope allowance — these per-:id write routes stay strict.)
 */
async function guardOwnCompanyParam(
  req: { user?: { id: string; role: string } },
  companyId: number,
): Promise<{ status: number; error: string } | null> {
  if (isGovernmentRole(req.user?.role)) return null;
  const own = await resolveCompanyForUser(req.user?.id ?? "");
  if (!own) return { status: 400, error: "COMPANY_NOT_RESOLVED" };
  if (own.id !== companyId) return { status: 403, error: "forbidden" };
  return null;
}

router.get("/company-vehicles", requireAuth, async (req, res) => {
  try {
    await ensureCompanyVehiclesFleetColumns();
    const rawCompanyId = req.query.companyId;
    let companyId =
      rawCompanyId == null || rawCompanyId === ""
        ? null
        : Number.parseInt(String(rawCompanyId), 10);
    if (rawCompanyId != null && rawCompanyId !== "" && !Number.isFinite(companyId)) {
      return res.status(400).json({ error: "Invalid companyId" });
    }
    if (!isGovernmentRole(req.user?.role)) {
      const company = await resolveCompanyForUser(req.user?.id ?? "");
      if (!company) {
        return res.status(400).json({
          error: "COMPANY_NOT_RESOLVED",
          message: "User is not linked to a company",
        });
      }
      if (
        companyId != null &&
        companyId !== company.id &&
        !(await isTransportCompanyVehicleScope(companyId))
      ) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "Selected vehicle company is not available",
        });
      }
      companyId = companyId != null && companyId !== company.id ? companyId : company.id;
    }

    const baseQuery = db
      .select({
        ...getTableColumns(companyVehiclesTable),
        companyName: companiesTable.nameLao,
        companyTin: companiesTable.tin,
      })
      .from(companyVehiclesTable)
      .leftJoin(companiesTable, eq(companyVehiclesTable.companyId, companiesTable.id));

    const rows = companyId
      ? await baseQuery.where(eq(companyVehiclesTable.companyId, companyId))
      : await baseQuery;
    const withDocuments = await attachVehicleDocuments(rows);
    return res.json({ status: "ok", data: withDocuments });
  } catch (err) {
    console.error("GET /company-vehicles error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

router.get("/companies/:id/vehicles", requireAuth, async (req, res) => {
  try {
    await ensureCompanyVehiclesFleetColumns();
    const companyId = parseInt(String(req.params.id), 10);
    if (isNaN(companyId)) return res.status(400).json({ error: "Invalid id" });
    const denied = await guardOwnCompanyParam(req, companyId);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    const rows = await db
      .select()
      .from(companyVehiclesTable)
      .where(eq(companyVehiclesTable.companyId, companyId));
    return res.json(await attachVehicleDocuments(rows));
  } catch (err) {
    console.error("GET /companies/:id/vehicles error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

router.post("/companies/:id/vehicles", requireAuth, async (req, res) => {
  try {
    await ensureCompanyVehiclesFleetColumns();
    const companyId = parseInt(String(req.params.id), 10);
    if (isNaN(companyId)) return res.status(400).json({ error: "Invalid id" });
    const denied = await guardOwnCompanyParam(req, companyId);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    const input = normalizeCompanyVehicleInput(req.body ?? {}, companyId);
    const inserted = await db
      .insert(companyVehiclesTable)
      .values(input)
      .returning();
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    await cache.invalidate(CACHE_TAGS.TRANSPORT);
    return res.status(201).json(inserted[0]);
  } catch (err) {
    console.error("POST /companies/:id/vehicles error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

router.patch("/companies/:id/vehicles/:vid", requireAuth, async (req, res) => {
  try {
    await ensureCompanyVehiclesFleetColumns();
    const companyId = parseInt(String(req.params.id), 10);
    if (isNaN(companyId)) return res.status(400).json({ error: "Invalid id" });
    const vid = parseInt(String(req.params.vid), 10);
    if (isNaN(vid)) return res.status(400).json({ error: "Invalid vid" });
    const denied = await guardOwnCompanyParam(req, companyId);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    const patch = normalizeCompanyVehiclePatch(req.body ?? {});
    const updated = await db
      .update(companyVehiclesTable)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(
          eq(companyVehiclesTable.id, vid),
          eq(companyVehiclesTable.companyId, companyId),
        ),
      )
      .returning();
    if (!updated.length) return res.status(404).json({ error: "Not found" });
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    await cache.invalidate(CACHE_TAGS.TRANSPORT);
    return res.json(updated[0]);
  } catch (err) {
    console.error("PATCH /companies/:id/vehicles/:vid error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

router.delete("/companies/:id/vehicles/:vid", requireAuth, async (req, res) => {
  try {
    await ensureCompanyVehiclesFleetColumns();
    const companyId = parseInt(String(req.params.id), 10);
    if (isNaN(companyId)) return res.status(400).json({ error: "Invalid id" });
    const vid = parseInt(String(req.params.vid), 10);
    if (isNaN(vid)) return res.status(400).json({ error: "Invalid vid" });
    const denied = await guardOwnCompanyParam(req, companyId);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    await db
      .delete(companyVehiclesTable)
      .where(
        and(
          eq(companyVehiclesTable.id, vid),
          eq(companyVehiclesTable.companyId, companyId),
        ),
      );
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    await cache.invalidate(CACHE_TAGS.TRANSPORT);
    return res.status(204).send();
  } catch (err) {
    console.error("DELETE /companies/:id/vehicles/:vid error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

router.post(
  "/companies/:id/vehicles/:vid/documents",
  requireAuth,
  async (req, res) => {
    try {
      await ensureCompanyVehiclesFleetColumns();
      const companyId = parseInt(String(req.params.id), 10);
      const vehicleId = parseInt(String(req.params.vid), 10);
      if (!Number.isFinite(companyId)) {
        return res.status(400).json({ error: "Invalid id" });
      }
      if (!Number.isFinite(vehicleId)) {
        return res.status(400).json({ error: "Invalid vid" });
      }
      const paramDenied = await guardOwnCompanyParam(req, companyId);
      if (paramDenied)
        return res
          .status(paramDenied.status)
          .json({ error: paramDenied.error });
      const vehicle = await assertVehicleBelongsToCompany(companyId, vehicleId);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });

      const input = normalizeCompanyVehicleDocumentInput(
        req.body ?? {},
        vehicleId,
      );
      const inserted = await db
        .insert(companyVehicleDocumentsTable)
        .values(input)
        .returning();
      await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
      await cache.invalidate(CACHE_TAGS.TRANSPORT);
      return res.status(201).json(mapVehicleDocumentRow(inserted[0]));
    } catch (err) {
      console.error("POST /companies/:id/vehicles/:vid/documents error:", err);
      return res.status(500).json({ error: "Database error" });
    }
  },
);

router.patch(
  "/companies/:id/vehicles/:vid/documents/:docId",
  requireAuth,
  async (req, res) => {
    try {
      await ensureCompanyVehiclesFleetColumns();
      const companyId = parseInt(String(req.params.id), 10);
      const vehicleId = parseInt(String(req.params.vid), 10);
      const docId = parseInt(String(req.params.docId), 10);
      if (!Number.isFinite(companyId)) {
        return res.status(400).json({ error: "Invalid id" });
      }
      if (!Number.isFinite(vehicleId)) {
        return res.status(400).json({ error: "Invalid vid" });
      }
      if (!Number.isFinite(docId)) {
        return res.status(400).json({ error: "Invalid docId" });
      }
      const paramDenied = await guardOwnCompanyParam(req, companyId);
      if (paramDenied)
        return res
          .status(paramDenied.status)
          .json({ error: paramDenied.error });
      const vehicle = await assertVehicleBelongsToCompany(companyId, vehicleId);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });

      const patch = normalizeCompanyVehicleDocumentPatch(req.body ?? {});
      const updated = await db
        .update(companyVehicleDocumentsTable)
        .set({ ...patch, updatedAt: new Date() })
        .where(
          and(
            eq(companyVehicleDocumentsTable.id, docId),
            eq(companyVehicleDocumentsTable.companyVehicleId, vehicleId),
          ),
        )
        .returning();
      if (!updated.length) return res.status(404).json({ error: "Not found" });
      await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
      await cache.invalidate(CACHE_TAGS.TRANSPORT);
      return res.json(mapVehicleDocumentRow(updated[0]));
    } catch (err) {
      console.error("PATCH /companies/:id/vehicles/:vid/documents/:docId error:", err);
      return res.status(500).json({ error: "Database error" });
    }
  },
);

router.delete(
  "/companies/:id/vehicles/:vid/documents/:docId",
  requireAuth,
  async (req, res) => {
    try {
      await ensureCompanyVehiclesFleetColumns();
      const companyId = parseInt(String(req.params.id), 10);
      const vehicleId = parseInt(String(req.params.vid), 10);
      const docId = parseInt(String(req.params.docId), 10);
      if (!Number.isFinite(companyId)) {
        return res.status(400).json({ error: "Invalid id" });
      }
      if (!Number.isFinite(vehicleId)) {
        return res.status(400).json({ error: "Invalid vid" });
      }
      if (!Number.isFinite(docId)) {
        return res.status(400).json({ error: "Invalid docId" });
      }
      const paramDenied = await guardOwnCompanyParam(req, companyId);
      if (paramDenied)
        return res
          .status(paramDenied.status)
          .json({ error: paramDenied.error });
      const vehicle = await assertVehicleBelongsToCompany(companyId, vehicleId);
      if (!vehicle) return res.status(404).json({ error: "Vehicle not found" });

      await db
        .delete(companyVehicleDocumentsTable)
        .where(
          and(
            eq(companyVehicleDocumentsTable.id, docId),
            eq(companyVehicleDocumentsTable.companyVehicleId, vehicleId),
          ),
        );
      await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
      await cache.invalidate(CACHE_TAGS.TRANSPORT);
      return res.status(204).send();
    } catch (err) {
      console.error("DELETE /companies/:id/vehicles/:vid/documents/:docId error:", err);
      return res.status(500).json({ error: "Database error" });
    }
  },
);

export default router;
