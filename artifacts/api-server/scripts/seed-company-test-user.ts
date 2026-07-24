/**
 * Seed a company-role test user linked to AIDC TECHNOLOGY CO., LTD.
 *
 * After running:
 *   email:    company-aidc@mts.test
 *   password: company123
 *   role:     company  (NOT in GOVERNMENT_ROLES → will be force-scoped)
 *
 * The user is wired to AIDC via BOTH paths that resolve-company.ts checks:
 *   1. system_users.email == companies.email   (email-match path)
 *   2. system_users.companyName == companies.nameLao (fallback path)
 *
 * Run: pnpm exec tsx --env-file=.env scripts/seed-company-test-user.ts
 */
import { db, pool } from "../src/db";
import { systemUsersTable } from "../src/db/schema/admin";
import { companiesTable } from "../src/db/schema/companies";
import { hashPassword } from "../src/lib/auth";
import { eq } from "drizzle-orm";

const EMAIL = "company-aidc@mts.test";
const PASSWORD = "company123";

async function main() {
  // 1. Pick the company with most operational data (best for verifying scoping
  //    — empty companies wouldn't surface the difference between "see all"
  //    vs "see only mine"). In current seed: id=5 (SAKAI MINING) has 1 calc + 1 permit.
  const topRes = await pool.query(`
    SELECT c.id, c.tin, c.name_lao, c.name_english, c.email
    FROM companies c
    WHERE (c.deleted IS NULL OR c.deleted = false)
    ORDER BY (
      (SELECT count(*) FROM calculations WHERE company_id = c.id)
      + (SELECT count(*) FROM quota_plans WHERE company_id = c.id)
      + (SELECT count(*) FROM permit_requests WHERE company_id = c.id)
    ) DESC, c.id ASC
    LIMIT 1
  `);
  const topRow = topRes.rows[0];
  if (!topRow) {
    console.error("❌ No companies found in DB. Aborting.");
    process.exit(1);
  }
  const company = {
    id: Number(topRow.id),
    tin: topRow.tin as string | null,
    nameLao: topRow.name_lao as string,
    nameEnglish: topRow.name_english as string | null,
    email: topRow.email as string | null,
  };

  console.log("✓ Matched company:", {
    id: company.id,
    tin: company.tin,
    nameLao: company.nameLao,
    nameEnglish: company.nameEnglish,
    email: company.email,
  });

  // 2. Make sure companies.email == EMAIL so resolveCompanyForUser's email-path works
  if (company.email !== EMAIL) {
    console.log(`✓ Setting companies.email='${EMAIL}' on company id=${company.id}`);
    await db
      .update(companiesTable)
      .set({ email: EMAIL })
      .where(eq(companiesTable.id, company.id));
  }

  // 3. Upsert system_user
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
        role: "company",
        category: "company",
        approvalStatus: "approved",
        companyName: company.nameLao,
        status: "active",
      })
      .where(eq(systemUsersTable.email, EMAIL));
    console.log(`✓ Updated existing system_user id=${existing[0].id}`);
  } else {
    const [created] = await db
      .insert(systemUsersTable)
      .values({
        name: "AIDC Test Company User",
        email: EMAIL,
        role: "company",
        category: "company",
        approvalStatus: "approved",
        status: "active",
        companyName: company.nameLao,
        passwordHash,
      })
      .returning();
    console.log(`✓ Created new system_user id=${created.id}`);
  }

  console.log("\n────────────────────────────────────────────");
  console.log("✅ Company-role test user ready:");
  console.log(`   Email:    ${EMAIL}`);
  console.log(`   Password: ${PASSWORD}`);
  console.log(`   Linked to: ${company.nameLao} (id=${company.id}, tin=${company.tin})`);
  console.log("────────────────────────────────────────────");
  console.log("\nNext: logout admin → login with above creds → check that:");
  console.log("  GET /api/companies              → returns 1 row (AIDC only)");
  console.log("  GET /api/companies/:otherId     → 403 FORBIDDEN");
  console.log("  GET /api/calculations           → only AIDC's calculations");
  console.log("  Badge '99+' on ຂໍ້ມູນບໍລິສັດ      → drops to 1 (or 0 after seen)");

  await pool.end();
}

main().catch((e) => {
  console.error("❌ Error:", e);
  process.exit(1);
});
