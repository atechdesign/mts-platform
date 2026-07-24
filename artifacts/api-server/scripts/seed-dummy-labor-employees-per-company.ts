import "dotenv/config";

import type { PoolClient } from "pg";

import { hasDatabase, pool } from "../src/db";
import {
  DUMMY_EMPLOYEE_PREFIX,
  EMPLOYEES_PER_COMPANY,
  TARGET_COMPANY_TINS,
  type CompanyLaborSeedSource,
  type DummyLaborSeedRow,
  buildDummyLaborRows,
  findMissingTargetTins,
} from "./src/dummy-labor-employees";

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function loadTargetCompanies(): Promise<CompanyLaborSeedSource[]> {
  const result = await pool.query(
    `SELECT id, tin, name_lao AS "nameLao"
       FROM companies
      WHERE coalesce(deleted, false) = false
        AND tin = ANY($1::text[])
      ORDER BY id ASC`,
    [[...TARGET_COMPANY_TINS]],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    tin: String(row.tin ?? "").trim(),
    nameLao: String(row.nameLao ?? "").trim(),
  }));
}

async function loadExistingCodes(
  companyIds: number[],
): Promise<Map<number, Set<string>>> {
  const result = await pool.query(
    `SELECT company_id, emp_code
       FROM hr_employees
      WHERE company_id = ANY($1::int[])
        AND emp_code LIKE $2`,
    [companyIds, `${DUMMY_EMPLOYEE_PREFIX}-%`],
  );
  const byCompany = new Map<number, Set<string>>();
  for (const row of result.rows) {
    const companyId = Number(row.company_id);
    if (!byCompany.has(companyId)) byCompany.set(companyId, new Set());
    byCompany.get(companyId)!.add(String(row.emp_code));
  }
  return byCompany;
}

async function insertEmployee(
  client: PoolClient,
  row: DummyLaborSeedRow,
): Promise<number> {
  const result = await client.query(
    `INSERT INTO hr_employees
       (emp_code, first_name, last_name, company_id, department, position,
        nationality, status, joined_at, salary_amount, currency, verify_status,
        category, sub_type, role)
     VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     ON CONFLICT (emp_code) DO NOTHING
     RETURNING id`,
    [
      row.empCode,
      row.firstName,
      row.lastName,
      row.companyId,
      row.department,
      row.position,
      row.nationality,
      row.status,
      row.joinedAt,
      row.salaryAmount,
      row.currency,
      row.verifyStatus,
      row.category,
      row.subType,
      row.role,
    ],
  );
  return result.rowCount ?? 0;
}

async function ensureForeignDetails(
  client: PoolClient,
  row: DummyLaborSeedRow,
): Promise<void> {
  if (!row.foreignDetails) return;
  const employee = await client.query(
    `SELECT id FROM hr_employees WHERE emp_code = $1`,
    [row.empCode],
  );
  if (employee.rowCount !== 1) {
    throw new Error(`Seed employee not found after insert: ${row.empCode}`);
  }
  const empId = Number(employee.rows[0].id);
  const existing = await client.query(
    `SELECT id FROM hr_foreign_workers WHERE emp_id = $1 ORDER BY id ASC LIMIT 1`,
    [empId],
  );
  const values = [
    row.foreignDetails.passportNo,
    row.foreignDetails.visaType,
    row.foreignDetails.visaExpiry,
    row.foreignDetails.workPermitNo,
    row.foreignDetails.workPermitExpiry,
  ];
  if (existing.rowCount) {
    await client.query(
      `UPDATE hr_foreign_workers
          SET passport_no = $2,
              visa_type = $3,
              visa_expiry = $4,
              work_permit_no = $5,
              work_permit_expiry = $6
        WHERE id = $1`,
      [Number(existing.rows[0].id), ...values],
    );
    return;
  }
  await client.query(
    `INSERT INTO hr_foreign_workers
       (emp_id, passport_no, visa_type, visa_expiry, work_permit_no, work_permit_expiry)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [empId, ...values],
  );
}

async function main(): Promise<void> {
  if (!hasDatabase) {
    throw new Error("DATABASE_URL is not configured — check .env");
  }
  const write = hasFlag("--write");
  const dryRun = hasFlag("--dry-run") || !write;
  const companies = await loadTargetCompanies();
  const missingTins = findMissingTargetTins(companies);
  if (missingTins.length > 0) {
    throw new Error(`Missing target companies: ${missingTins.join(", ")}`);
  }
  const existingByCompany = await loadExistingCodes(
    companies.map((company) => company.id),
  );
  const allDesiredRows = companies.flatMap((company) =>
    buildDummyLaborRows(company, new Set()),
  );
  const rowsToCreate = companies.flatMap((company) =>
    buildDummyLaborRows(
      company,
      existingByCompany.get(company.id) ?? new Set(),
    ),
  );
  const summary = {
    dryRun,
    targetTins: [...TARGET_COMPANY_TINS],
    targetCompanies: companies.length,
    existingDummyEmployees: [...existingByCompany.values()].reduce(
      (sum, codes) => sum + codes.size,
      0,
    ),
    employeesPerCompany: EMPLOYEES_PER_COMPANY,
    rowsToCreate: rowsToCreate.length,
    foreignRowsToEnsure: allDesiredRows.filter((row) => row.foreignDetails).length,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (dryRun) {
    console.log("[seed] Dry run only. Re-run with --write to apply rows.");
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let inserted = 0;
    for (const row of rowsToCreate) {
      inserted += await insertEmployee(client, row);
    }
    for (const row of allDesiredRows) {
      await ensureForeignDetails(client, row);
    }
    await client.query("COMMIT");
    console.log(
      `[seed] Inserted ${inserted} employee row(s) and ensured ${summary.foreignRowsToEnsure} foreign detail row(s).`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error) => {
    console.error("[seed] FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
