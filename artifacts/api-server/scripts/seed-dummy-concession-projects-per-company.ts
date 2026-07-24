/**
 * Seed approved dummy concession projects for every active company with a TIN.
 *
 * Purpose:
 * - Give the portal/admin `/concession-project` page realistic per-company
 *   project volume without changing API contracts or UI fallbacks.
 * - Keep rows tied to the real company id/TIN/name/location/mineral fields.
 *
 * Idempotent:
 * - Each row is tagged with extras.seedKey + extras.seedIndex.
 * - Re-running creates only missing seed indexes per company.
 *
 * Run from mts-api-v3:
 *   pnpm exec tsx --env-file=.env scripts/seed-dummy-concession-projects-per-company.ts --dry-run
 *   pnpm exec tsx --env-file=.env scripts/seed-dummy-concession-projects-per-company.ts --write
 */
import "dotenv/config";

import { db, hasDatabase, pool } from "../src/db";
import { concessionProjectsTable } from "../src/db/schema";
import { cache } from "../src/lib/cache";
import { CACHE_TAGS } from "../src/lib/cache-tags";
import {
  PROJECTS_PER_COMPANY,
  SEED_KEY,
  type CompanySeedSource,
  buildDummyConcessionRows,
} from "./src/dummy-concession-projects";

const BATCH_SIZE = 500;

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

function parsePositiveIntEnv(name: string): number | null {
  const raw = process.env[name];
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function parseTargetTinsEnv(): string[] {
  return String(process.env.DUMMY_CONCESSION_TARGET_TINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

async function ensureExtrasColumn() {
  await pool.query(
    `ALTER TABLE concession_projects
       ADD COLUMN IF NOT EXISTS extras JSONB NOT NULL DEFAULT '{}'::jsonb`,
  );
}

async function loadCompanies(
  limit: number | null,
  targetTins: string[],
): Promise<CompanySeedSource[]> {
  const targetTinFilter =
    targetTins.length > 0 ? `AND tin = ANY($1::text[])` : "";
  const limitClause = limit ? `LIMIT ${limit}` : "";
  const params = targetTins.length > 0 ? [targetTins] : [];
  const result = await pool.query(
    `SELECT
       id,
       nullif(btrim(coalesce(tin, '')), '') AS "tin",
       name_lao AS "nameLao",
       company_type AS "companyType",
       minerals,
       area,
       rent_rate AS "rentRate",
       project_value AS "projectValue",
       currency,
       province,
       district,
       village,
       latitude,
       longitude,
       contract_date AS "contractDate",
       contract_expiry AS "contractExpiry",
       transfer_to_province AS "transferToProvince"
     FROM companies
     WHERE coalesce(deleted, false) = false
       ${targetTinFilter}
     ORDER BY id ASC
     ${limitClause}`,
    params,
  );
  return result.rows;
}

async function loadExistingSeedIndexes(): Promise<{
  byCompany: Map<number, Set<number>>;
  rowCount: number;
}> {
  const result = await pool.query(
    `SELECT
       company_id,
       nullif(extras->>'seedIndex', '')::int AS seed_index
     FROM concession_projects
     WHERE extras->>'seedKey' = $1
       AND company_id IS NOT NULL
       AND nullif(extras->>'seedIndex', '') IS NOT NULL`,
    [SEED_KEY],
  );

  const byCompany = new Map<number, Set<number>>();
  for (const row of result.rows) {
    const companyId = Number(row.company_id);
    const seedIndex = Number(row.seed_index);
    if (!Number.isInteger(companyId) || !Number.isInteger(seedIndex)) continue;
    if (!byCompany.has(companyId)) byCompany.set(companyId, new Set());
    byCompany.get(companyId)!.add(seedIndex);
  }
  return { byCompany, rowCount: result.rows.length };
}

async function insertInBatches(rows: ReturnType<typeof buildDummyConcessionRows>) {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const result = await db
      .insert(concessionProjectsTable)
      .values(chunk)
      .returning({ id: concessionProjectsTable.id });
    inserted += result.length;
  }
  return inserted;
}

async function main() {
  if (!hasDatabase) {
    throw new Error("DATABASE_URL is not configured — check .env");
  }

  const write = hasFlag("--write");
  const dryRun = hasFlag("--dry-run") || !write;
  const limit = parsePositiveIntEnv("DUMMY_CONCESSION_COMPANY_LIMIT");
  const targetTins = parseTargetTinsEnv();

  await ensureExtrasColumn();

  const companies = await loadCompanies(limit, targetTins);
  const existingSeedIndexes = await loadExistingSeedIndexes();
  const existingByCompany = existingSeedIndexes.byCompany;
  const rowsToCreate = companies.flatMap((company) =>
    buildDummyConcessionRows(
      company,
      existingByCompany.get(Number(company.id)) ?? new Set(),
    ),
  );

  const companiesWithTin = companies.filter((company) =>
    Boolean(String(company.tin ?? "").trim()),
  ).length;
  const skippedNoTin = companies.length - companiesWithTin;
  const companiesAlreadyComplete = companies.filter(
    (company) =>
      (existingByCompany.get(Number(company.id))?.size ?? 0) >=
      PROJECTS_PER_COMPANY,
  ).length;

  const summary = {
    dryRun,
    seedKey: SEED_KEY,
    targetTins,
    companiesScanned: companies.length,
    eligibleCompaniesWithTin: companiesWithTin,
    skippedCompaniesWithoutTin: skippedNoTin,
    existingSeedRows: existingSeedIndexes.rowCount,
    companiesAlreadyComplete,
    projectsPerCompany: PROJECTS_PER_COMPANY,
    rowsToCreate: rowsToCreate.length,
    sampleRows: rowsToCreate.slice(0, 5).map((row) => ({
      companyId: row.companyId,
      tin: row.tin,
      companyName: row.companyName,
      seedIndex: row.extras.seedIndex,
      mineralType: row.mineralType,
      province: row.province,
    })),
  };

  console.log(JSON.stringify(summary, null, 2));

  if (dryRun) {
    console.log("[seed] Dry run only. Re-run with --write to insert rows.");
    return;
  }

  if (rowsToCreate.length === 0) {
    console.log("[seed] Nothing to insert.");
    return;
  }

  const inserted = await insertInBatches(rowsToCreate);
  await cache.invalidate(CACHE_TAGS.CONCESSIONS);

  console.log(
    `[seed] Inserted ${inserted} dummy concession project row(s) with seedKey=${SEED_KEY}.`,
  );
}

main()
  .catch((err) => {
    console.error("[seed] FAILED:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
    process.exit(process.exitCode ?? 0);
  });
