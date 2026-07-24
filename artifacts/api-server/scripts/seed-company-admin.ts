/**
 * Seed a COMPANY ADMIN test user (role operator_admin) linked to a real
 * company WITH company_id set — so it can immediately use the portal's
 * company-scoped features: /company-users and /access-permissions.
 *
 * After running:
 *   email:    company-admin@mts.test
 *   password: Company@123
 *   role:     operator_admin   (company admin — manages own company's users)
 *
 * Run (from mts-api-v3):
 *   pnpm exec tsx --env-file=.env scripts/seed-company-admin.ts
 *
 * Optional: target a specific company by id —
 *   COMPANY_ID=5 pnpm exec tsx --env-file=.env scripts/seed-company-admin.ts
 */
import { db, pool } from "../src/db";
import { systemUsersTable } from "../src/db/schema/admin";
import { hashPassword } from "../src/lib/auth";
import { eq } from "drizzle-orm";

const EMAIL = "company-admin@mts.test";
const PASSWORD = "Company@123";

async function main() {
  // Pick the target company: explicit COMPANY_ID, else the one with the most
  // operational data (best for testing), else the lowest id.
  const wantId = process.env.COMPANY_ID ? Number(process.env.COMPANY_ID) : null;
  const res = await pool.query(
    wantId
      ? `SELECT id, name_lao FROM companies WHERE id = $1 LIMIT 1`
      : `SELECT c.id, c.name_lao
           FROM companies c
          WHERE (c.deleted IS NULL OR c.deleted = false)
          ORDER BY (
            (SELECT count(*) FROM calculations  WHERE company_id = c.id)
          + (SELECT count(*) FROM quota_plans   WHERE company_id = c.id)
          + (SELECT count(*) FROM permit_requests WHERE company_id = c.id)
          ) DESC, c.id ASC
          LIMIT 1`,
    wantId ? [wantId] : [],
  );
  const company = res.rows[0];
  if (!company) {
    console.error("No company found. Create a company first (or set COMPANY_ID).");
    process.exit(1);
  }
  const companyId = Number(company.id);
  const passwordHash = hashPassword(PASSWORD);

  const existing = await db
    .select()
    .from(systemUsersTable)
    .where(eq(systemUsersTable.email, EMAIL))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(systemUsersTable)
      .set({
        passwordHash,
        role: "operator_admin",
        category: "operator",
        approvalStatus: "approved",
        status: "active",
        companyId,
        companyName: company.name_lao,
      })
      .where(eq(systemUsersTable.email, EMAIL));
    console.log(`Updated existing user id=${existing[0].id}`);
  } else {
    const [created] = await db
      .insert(systemUsersTable)
      .values({
        name: "Company Admin (test)",
        email: EMAIL,
        role: "operator_admin",
        category: "operator",
        approvalStatus: "approved",
        status: "active",
        companyId,
        companyName: company.name_lao,
        passwordHash,
      })
      .returning();
    console.log(`Created user id=${created.id}`);
  }

  console.log("\n────────────────────────────────────────────");
  console.log("✅ Company admin test user ready (for the portal):");
  console.log(`   Email:    ${EMAIL}`);
  console.log(`   Password: ${PASSWORD}`);
  console.log(`   Role:     operator_admin`);
  console.log(`   Company:  ${company.name_lao} (company_id=${companyId})`);
  console.log("────────────────────────────────────────────");
  console.log("\nLogin to mts-portal-v3 with this account, then open:");
  console.log("  /company-users      → manage your company's users");
  console.log("  /access-permissions → set per-user portal access");

  await pool.end();
}

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
