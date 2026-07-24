/**
 * Compare the set of companies surfaced by the three admin pages:
 *
 *   1) /company-management              → GET /api/companies   (companies table)
 *   2) /resource-calculation/create     → GET /api/companies   (same endpoint)
 *      …but client adds a `.filter(c => Boolean(c.nameLao))` defensive filter
 *   3) /quota-management                → GET /api/quota-summary
 *      …which unions company_id values found across quota_plans / quota_sales /
 *      calculations / permit_requests / sales_declarations plus the master
 *      `companies` table.
 *
 * Goal: tell the user whether the three pages display the SAME set of
 * companies or DIFFERENT sets, and quantify the gap if any.
 *
 * Usage: pnpm exec tsx --env-file=.env scripts/compare-company-sources.ts
 */
import { pool } from "../src/db";

(async () => {
  console.log("=".repeat(72));
  console.log("Compare company sources across admin pages");
  console.log("=".repeat(72));

  // ─── Source A: /api/companies (used by /company-management + /resource-calc) ──
  const companiesRows = await pool.query(
    `SELECT id, tin, name_lao, concession_name
       FROM companies
      WHERE (deleted IS NULL OR deleted = false)`,
  );
  const companiesSet = new Set<number>(
    companiesRows.rows.map((r) => Number(r.id)),
  );
  const companiesEmptyNameLao = companiesRows.rows.filter(
    (r) => !r.name_lao || String(r.name_lao).trim() === "",
  );

  // /resource-calculation/create applies an extra client-side filter:
  // `.filter(c => Boolean(c.nameLao))` — so rows whose name_lao is null/empty
  // disappear from its dropdown even though the API returned them.
  const resourceCalcSet = new Set<number>(
    companiesRows.rows
      .filter((r) => r.name_lao && String(r.name_lao).trim() !== "")
      .map((r) => Number(r.id)),
  );

  console.log("\n[A] /company-management — /api/companies");
  console.log(`    rows returned: ${companiesSet.size}`);
  console.log(`    rows with empty name_lao: ${companiesEmptyNameLao.length}`);
  if (companiesEmptyNameLao.length > 0) {
    console.log("    ⚠️  these rows would be HIDDEN from /resource-calculation/create");
    companiesEmptyNameLao.slice(0, 5).forEach((r) => {
      console.log(`        id=${r.id}, tin=${r.tin}, concession=${r.concession_name}`);
    });
  }

  console.log("\n[B] /resource-calculation/create — same endpoint + client filter");
  console.log(`    effective rows visible in search: ${resourceCalcSet.size}`);

  // ─── Source C: /api/quota-summary ─────────────────────────────────────────
  // The endpoint lists every (company × year × mineral) bucket found across
  // 5 operational tables + the companies table itself. For a fair "set of
  // companies" comparison we collect distinct company_id values across all
  // of them. company_id can be null on operational rows that never matched
  // a master record — those are surfaced under synthetic identifiers.
  const operational = await pool.query(
    `
    SELECT DISTINCT company_id
      FROM (
        SELECT company_id FROM quota_plans
        UNION ALL SELECT company_id FROM quota_sales
        UNION ALL SELECT company_id FROM calculations
        UNION ALL SELECT company_id FROM permit_requests
        UNION ALL SELECT company_id FROM sales_declarations
      ) AS u
     WHERE company_id IS NOT NULL
    `,
  );
  const opCompanyIds = new Set<number>(
    operational.rows.map((r) => Number(r.company_id)),
  );

  // Orphan rows: operational rows with no company_id linked yet
  const orphan = await pool.query(
    `
    SELECT 'quota_plans' AS src, COUNT(*)::int AS n FROM quota_plans WHERE company_id IS NULL
    UNION ALL SELECT 'quota_sales', COUNT(*)::int FROM quota_sales WHERE company_id IS NULL
    UNION ALL SELECT 'calculations', COUNT(*)::int FROM calculations WHERE company_id IS NULL
    UNION ALL SELECT 'permit_requests', COUNT(*)::int FROM permit_requests WHERE company_id IS NULL
    UNION ALL SELECT 'sales_declarations', COUNT(*)::int FROM sales_declarations WHERE company_id IS NULL
    `,
  );

  // quota-summary's "synthetic" row count: operational rows without a master.
  // /quota-management's UI bands them by (tin, company_name) so the practical
  // count is at most that many extra "companies" the user sees.
  const syntheticDistinct = await pool.query(
    `
    SELECT COUNT(DISTINCT COALESCE(tin, '') || '|' || COALESCE(company_name, ''))::int AS n
      FROM (
        SELECT tin, company_name FROM quota_plans WHERE company_id IS NULL
        UNION ALL SELECT tin, company_name FROM quota_sales WHERE company_id IS NULL
        UNION ALL SELECT company_tin AS tin, company AS company_name FROM calculations WHERE company_id IS NULL
        UNION ALL SELECT company_tin AS tin, company AS company_name FROM permit_requests WHERE company_id IS NULL
      ) AS u
    `,
  );

  console.log("\n[C] /quota-management — /api/quota-summary");
  console.log(
    `    distinct linked company_id across 5 operational tables: ${opCompanyIds.size}`,
  );
  console.log(
    `    distinct (tin|name) for ORPHAN operational rows (no company_id): ${syntheticDistinct.rows[0].n}`,
  );
  orphan.rows.forEach((r) => {
    if (r.n > 0) console.log(`        orphan ${r.src}: ${r.n} rows`);
  });

  // ─── Set comparisons ──────────────────────────────────────────────────────
  console.log("\n" + "=".repeat(72));
  console.log("Set comparison");
  console.log("=".repeat(72));

  // A ⟷ B (always equal in row count when companies have name_lao)
  const aMinusB = [...companiesSet].filter((id) => !resourceCalcSet.has(id));
  console.log(
    `\nA \\ B (in /company-management but NOT in /resource-calc search): ${aMinusB.length} ids`,
  );
  if (aMinusB.length > 0) console.log(`    ${aMinusB.slice(0, 10).join(", ")}`);

  // Companies visible to /quota-management via operational tables — every
  // company_id in opCompanyIds appears because at least one of its rows is
  // displayed. Those company_ids ALSO appear in /company-management iff
  // they exist in `companies`.
  const opLinkedInCompanies = [...opCompanyIds].filter((id) =>
    companiesSet.has(id),
  );
  const opLinkedNotInCompanies = [...opCompanyIds].filter(
    (id) => !companiesSet.has(id),
  );
  console.log(
    `\nC linked company_ids that EXIST in /company-management: ${opLinkedInCompanies.length}`,
  );
  console.log(
    `C linked company_ids MISSING from /company-management (deleted or weird): ${opLinkedNotInCompanies.length}`,
  );
  if (opLinkedNotInCompanies.length > 0) {
    console.log(`    ${opLinkedNotInCompanies.slice(0, 10).join(", ")}`);
  }

  const inAOnly = [...companiesSet].filter((id) => !opCompanyIds.has(id));
  console.log(
    `\nCompanies in /company-management but with ZERO operational rows (no quota/calc/permit yet): ${inAOnly.length}`,
  );

  console.log("\n" + "=".repeat(72));
  console.log("Bottom line");
  console.log("=".repeat(72));
  console.log(
    "  /company-management vs /resource-calculation/create: " +
      (aMinusB.length === 0 && companiesEmptyNameLao.length === 0
        ? "✅ identical company set"
        : `⚠️  differ by ${aMinusB.length + companiesEmptyNameLao.length} rows (empty name_lao filter)`),
  );
  console.log(
    "  /quota-management vs /company-management: " +
      (opLinkedNotInCompanies.length === 0 && syntheticDistinct.rows[0].n === 0
        ? "✅ /quota-management is a subset (only companies with quota/calc/permit/sales data)"
        : `⚠️  /quota-management may show ${syntheticDistinct.rows[0].n} ORPHAN companies (in operational tables, NOT in companies table)`),
  );

  await pool.end();
})();
