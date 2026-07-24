/**
 * Diagnostic: why is a company that appears on /quota-management not findable
 * via the /resource-calculation/create company-search box?
 *
 * Trigger case: TIN 940351843900 (ບໍລິສັດ ບໍ່ຄຳຄຳເກີດ-ແສມອຸດົມ ຈຳກັດຜູ້ດຽວ)
 *
 * Hypothesis matrix:
 *   A. Row missing from `companies` table entirely        → sync never ran for it
 *   B. Row exists but `deleted = true`                    → soft-deleted
 *   C. Row exists but `name_lao` is empty/null            → client filter strips it
 *   D. Row exists & has name_lao but search NFKC mismatch → escapes substring match
 *
 * Usage: pnpm exec tsx --env-file=.env scripts/diagnose-company-search.ts
 */
import { pool } from "../src/db";

const TARGET_TIN = "940351843900";
const TARGET_NAME_FRAGMENT = "ບໍ່ຄຳຄຳເກີດ";

(async () => {
  console.log("=".repeat(70));
  console.log("Diagnose company search visibility");
  console.log("Target TIN:", TARGET_TIN);
  console.log("Target name fragment:", TARGET_NAME_FRAGMENT);
  console.log("=".repeat(70));

  // 1. Check companies table for any row matching tin OR name fragment
  const companiesRows = await pool.query(
    `SELECT id, tin, name_lao, concession_name, name_english,
            license_no, business_reg_no, deleted, status
       FROM companies
      WHERE tin = $1
         OR name_lao ILIKE $2
         OR concession_name ILIKE $2
      ORDER BY id ASC`,
    [TARGET_TIN, `%${TARGET_NAME_FRAGMENT}%`],
  );

  console.log(
    `\n[1] companies table — found ${companiesRows.rows.length} matching rows:`,
  );
  if (companiesRows.rows.length === 0) {
    console.log("    ❌ NO MATCH — sync hasn't created the company row");
  } else {
    companiesRows.rows.forEach((r, i) => {
      console.log(`    Row ${i + 1}:`);
      console.log(`      id=${r.id}`);
      console.log(`      tin=${JSON.stringify(r.tin)}`);
      console.log(`      name_lao=${JSON.stringify(r.name_lao)}`);
      console.log(`      concession_name=${JSON.stringify(r.concession_name)}`);
      console.log(`      name_english=${JSON.stringify(r.name_english)}`);
      console.log(`      license_no=${JSON.stringify(r.license_no)}`);
      console.log(`      business_reg_no=${JSON.stringify(r.business_reg_no)}`);
      console.log(`      deleted=${r.deleted}, status=${r.status}`);
      if (!r.name_lao || String(r.name_lao).trim() === "") {
        console.log(
          "      ⚠️  name_lao is EMPTY — client filter at CreateResourceCalculationPage.tsx:3298 will drop this row",
        );
      }
      if (r.deleted === true) {
        console.log("      ⚠️  deleted=true — backend filters it out");
      }
    });
  }

  // 2. Check ALL operational tables for this TIN
  const tables = [
    {
      table: "quota_plans",
      tinCol: "tin",
      nameCol: "company_name",
      idCol: "company_id",
    },
    {
      table: "quota_sales",
      tinCol: "tin",
      nameCol: "company_name",
      idCol: "company_id",
    },
    {
      table: "calculations",
      tinCol: "company_tin",
      nameCol: "company",
      idCol: "company_id",
    },
    {
      table: "permit_requests",
      tinCol: "company_tin",
      nameCol: "company",
      idCol: "company_id",
    },
    {
      table: "sales_declarations",
      tinCol: null,
      nameCol: null,
      idCol: "company_id",
    },
  ];

  for (const t of tables) {
    try {
      const whereTin = t.tinCol ? `${t.tinCol} = $1` : "false";
      const whereId = `${t.idCol} = 120`;
      const selectCols = t.tinCol
        ? `id, ${t.tinCol} AS tin, ${t.nameCol} AS company_name, ${t.idCol} AS company_id`
        : `id, ${t.idCol} AS company_id`;
      const r = await pool.query(
        `SELECT ${selectCols} FROM ${t.table} WHERE ${whereTin} OR ${whereId} LIMIT 5`,
        [TARGET_TIN],
      );
      console.log(`\n[2.${t.table}] — ${r.rows.length} rows linked to id=120 or TIN:`);
      r.rows.forEach((row) => {
        console.log(`    ${JSON.stringify(row)}`);
      });
    } catch (e: any) {
      console.log(`    skip ${t.table}: ${e.message?.slice(0, 80)}`);
    }
  }

  // 3. Count totals to gauge scale
  const totalCompanies = await pool.query(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE coalesce(name_lao,'') = '')::int AS empty_name_lao,
            COUNT(*) FILTER (WHERE deleted = true)::int AS deleted_rows
       FROM companies`,
  );
  console.log("\n[3] companies table summary:");
  console.log(`    total rows: ${totalCompanies.rows[0].total}`);
  console.log(
    `    rows with empty name_lao: ${totalCompanies.rows[0].empty_name_lao}`,
  );
  console.log(`    soft-deleted rows: ${totalCompanies.rows[0].deleted_rows}`);

  // 4. Find ALL companies with empty name_lao but non-empty concession_name —
  //    these are the rows that get filtered out by client-side filter at
  //    CreateResourceCalculationPage.tsx:3298.
  const ghostRows = await pool.query(
    `SELECT id, tin, concession_name, name_lao
       FROM companies
      WHERE coalesce(name_lao,'') = ''
        AND coalesce(concession_name,'') <> ''
        AND (deleted IS NULL OR deleted = false)
      ORDER BY id ASC
      LIMIT 20`,
  );
  console.log(
    `\n[4] companies with empty name_lao but non-empty concession_name (first 20):`,
  );
  console.log(`    ${ghostRows.rows.length} ghost rows`);
  ghostRows.rows.forEach((r, i) => {
    console.log(
      `    ${i + 1}. id=${r.id}, tin=${JSON.stringify(r.tin)}, concession=${JSON.stringify(r.concession_name)}`,
    );
  });

  await pool.end();
})();
