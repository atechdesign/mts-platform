import "dotenv/config";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  companiesTable,
  concessionProjectsTable,
  customsDeclarationsTable,
  db,
  govRevenueConcessionFeesTable,
  govRevenueFeesTable,
  govRevenueFinesTable,
  govRevenueResourcesTable,
  govRevenueTaxesTable,
  hasDatabase,
  pool,
  quotaPlansTable,
  quotaSalesTable,
} from "../src/db";
import {
  type ImportTarget,
  type PreparedImportJob,
  prepareRealJsonImport,
} from "./src/real-json-import";

type RunImportOptions = {
  dataDir?: string;
  dryRun?: boolean;
  purgeBeforeImport?: boolean;
};

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(scriptPath), "..");
const defaultDataDir = path.join(repoRoot, "data/json");
const chunkSize = 500;
const replaceableTables = [
  "audit_logs",
  "billing_notices",
  "calculations",
  "companies",
  "company_documents",
  "concession_fees",
  "concession_projects",
  "customs_declarations",
  "gov_revenue_concession_fees",
  "gov_revenue_fees",
  "gov_revenue_fines",
  "gov_revenue_resources",
  "gov_revenue_taxes",
  "hr_employees",
  "hr_foreign_workers",
  "hr_hiring_plans",
  "internal_attendance",
  "internal_kpi_data",
  "internal_ot_requests",
  "licenses",
  "mineral_quality",
  "mineral_resource_fees",
  "mineral_resource_summary",
  "notification_logs",
  "notifications",
  "permit_requests",
  "production_actuals",
  "production_plans",
  "quota_plans",
  "quota_sales",
  "sales_declarations",
  "stockpile_transactions",
  "stockpile_zones",
  "stockpiles",
  "tax_assessments",
  "taxris_invoices",
  "transport_permits",
  "transport_routes",
  "transport_vehicles",
] as const;
const seededPageConfigKeys = [
  "alert_system_page",
  "border_gate_page",
  "discrepancy_report_page",
  "epermit_page",
  "fund_management_page",
  "heavy_machinery_page",
  "invoicing_page",
  "prepaid_tax_page",
  "route_locking_page",
  "transport_manifest_page",
] as const;

// Environment variables are loaded via import "dotenv/config" at the top of the file

const tableMap: Record<ImportTarget, any> = {
  companies: companiesTable,
  concession_projects: concessionProjectsTable,
  quota_plans: quotaPlansTable,
  quota_sales: quotaSalesTable,
  gov_revenue_taxes: govRevenueTaxesTable,
  gov_revenue_concession_fees: govRevenueConcessionFeesTable,
  gov_revenue_resources: govRevenueResourcesTable,
  gov_revenue_fees: govRevenueFeesTable,
  gov_revenue_fines: govRevenueFinesTable,
  customs_declarations: customsDeclarationsTable,
};

function printJobPlan(job: PreparedImportJob): void {
  const status = job.blocked ? "blocked" : job.rows.length === 0 ? "empty" : "ready";
  console.log(
    `[plan] ${job.sourceFile} -> ${job.target} | rows=${job.rows.length} | skipped=${job.skippedRows} | status=${status}`,
  );

  for (const warning of job.warnings) {
    console.log(`  [warn] ${warning}`);
  }
}

async function purgeDummyData(dryRun: boolean): Promise<void> {
  console.log(
    `Purge mode: ${
      dryRun ? "dry run" : "replace existing dummy/business data before import"
    }`,
  );
  console.log(`Preserving access tables: system_users, role_permissions, user_passwords`);

  if (dryRun) {
    console.log(
      `[purge-plan] truncate tables: ${replaceableTables.join(", ")}`,
    );
    console.log(
      "[purge-plan] delete seeded rows from role_permissions, approval_workflows, formulas, system_config",
    );
    console.log(
      "[purge-plan] keep user_passwords only for emails that still exist in system_users",
    );
    return;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      `TRUNCATE TABLE ${replaceableTables.join(", ")} RESTART IDENTITY CASCADE`,
    );
    await client.query(
      `DELETE FROM role_permissions WHERE role_name LIKE 'seed_role_%'`,
    );
    await client.query(
      `DELETE FROM approval_workflows WHERE module_id LIKE 'seed_module_%'`,
    );
    await client.query(`DELETE FROM formulas WHERE code LIKE 'SEED_FORMULA_%'`);
    await client.query(
      `DELETE FROM system_config
       WHERE key LIKE 'seed.extra.%'
          OR key = ANY($1::text[])`,
      [seededPageConfigKeys],
    );
    await client.query(
      `DELETE FROM user_passwords up
       WHERE up.email LIKE 'seed.user.%'
          OR NOT EXISTS (
            SELECT 1
            FROM system_users su
            WHERE lower(su.email) = lower(up.email)
          )`,
    );
    await client.query("COMMIT");
    console.log("[purge] completed");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function chunkInsert(table: any, rows: Record<string, unknown>[]): Promise<void> {
  for (let index = 0; index < rows.length; index += chunkSize) {
    const chunk = rows.slice(index, index + chunkSize);
    await db.insert(table).values(chunk);
  }
}

async function loadCompanyIdByTin(): Promise<Map<string, number>> {
  const rows = await db
    .select({
      id: companiesTable.id,
      tin: companiesTable.tin,
    })
    .from(companiesTable);

  const companyIdByTin = new Map<string, number>();

  for (const row of rows) {
    const tin = typeof row.tin === "string" ? row.tin.trim() : "";
    if (!tin) continue;
    if (!companyIdByTin.has(tin)) {
      companyIdByTin.set(tin, row.id);
    }
  }

  return companyIdByTin;
}

function attachCompanyIds(
  job: PreparedImportJob,
  companyIdByTin: Map<string, number>,
): PreparedImportJob {
  if (job.target !== "quota_plans" && job.target !== "quota_sales") {
    return job;
  }

  const rows = job.rows.map((row) => {
    const tin = typeof row.tin === "string" ? row.tin.trim() : "";
    const companyId = tin ? companyIdByTin.get(tin) : undefined;
    if (!companyId) return row;
    return {
      ...row,
      companyId,
    };
  });

  return {
    ...job,
    rows,
  };
}

async function importJob(
  job: PreparedImportJob,
  companyIdByTin: Map<string, number>,
  dryRun: boolean,
): Promise<number> {
  const finalJob = attachCompanyIds(job, companyIdByTin);
  printJobPlan(finalJob);

  if (finalJob.blocked || finalJob.rows.length === 0) {
    return 0;
  }

  if (dryRun) {
    return finalJob.rows.length;
  }

  await chunkInsert(tableMap[finalJob.target], finalJob.rows);
  console.log(`[done] inserted ${finalJob.rows.length} row(s) into ${finalJob.target}`);
  return finalJob.rows.length;
}

export async function runJsonImport(options: RunImportOptions = {}): Promise<void> {
  const dataDir = options.dataDir ?? defaultDataDir;
  const dryRun = options.dryRun ?? process.env.MTS_IMPORT_DRY_RUN === "1";
  const purgeBeforeImport =
    options.purgeBeforeImport ?? process.env.MTS_IMPORT_PURGE_BEFORE === "1";
  const plan = prepareRealJsonImport(dataDir);

  console.log(`Starting real JSON import${dryRun ? " (dry run)" : ""}...`);
  console.log(`Data directory: ${dataDir}`);
  console.log(
    `Mode: ${
      purgeBeforeImport ? "replace-existing" : "append-only"
    }`,
  );

  for (const warning of plan.warnings) {
    console.log(`[preflight] ${warning}`);
  }

  if (!dryRun && !hasDatabase) {
    throw new Error("DATABASE_URL is required for non-dry-run import.");
  }

  if (purgeBeforeImport) {
    await purgeDummyData(dryRun);
  }

  const companiesJob = plan.jobs.find((job) => job.target === "companies");
  const remainingJobs = plan.jobs.filter((job) => job.target !== "companies");
  let importedRows = 0;

  if (companiesJob) {
    importedRows += await importJob(companiesJob, new Map<string, number>(), dryRun);
  }

  const companyIdByTin =
    dryRun || !hasDatabase ? new Map<string, number>() : await loadCompanyIdByTin();

  for (const job of remainingJobs) {
    importedRows += await importJob(job, companyIdByTin, dryRun);
  }

  console.log(`Import finished. ${dryRun ? "Planned" : "Inserted"} rows: ${importedRows}`);

  // Wipe every cache entry we own — the bulk import has potentially touched
  // every table the cache layer indexes, so a wholesale flush is safer than
  // hand-picking tags.
  if (!dryRun && hasDatabase) {
    try {
      const { cache } = await import("../src/lib/cache.js");
      const deleted = await cache.flushPrefix("mts:");
      console.log(`Cache flushed: ${deleted} keys`);
    } catch (err) {
      console.warn("Cache flush skipped:", (err as Error).message);
    }
  }
}

async function main(): Promise<void> {
  await runJsonImport();
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";

if (import.meta.url === invokedPath) {
  main().catch((error: unknown) => {
    if (error instanceof Error) {
      console.error("Import failed:", error.message);
    } else {
      console.error("Import failed:", error);
    }
    process.exit(1);
  });
}
