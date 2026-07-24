/**
 * Seed a COMPANY user linked to "ບໍລິສັດ ສະໄກ ຂຸດຄົ້ນບໍ່ແຮ່ ຈຳກັດ" so it can log
 * into mts-portal-v3 and see only that company's data.
 *
 *   email:    company-sakai@mts.test
 *   password: Company@123
 *   role:     operator_admin   (company admin — manages own company's users)
 *
 * Run (from mts-api-v3):
 *   pnpm exec tsx --env-file=.env scripts/seed-company-sakai.ts
 *
 * Optional overrides:
 *   COMPANY_NAME="..."  EMAIL="..."  PASSWORD="..."  pnpm exec tsx --env-file=.env scripts/seed-company-sakai.ts
 */
import { db, pool } from "../src/db";
import { systemUsersTable } from "../src/db/schema/admin";
import { hashPassword } from "../src/lib/auth";
import { eq } from "drizzle-orm";

const COMPANY_NAME = process.env.COMPANY_NAME || "ບໍລິສັດ ສະໄກ ຂຸດຄົ້ນບໍ່ແຮ່ ຈຳກັດ";
const COMPANY_TOKEN = process.env.COMPANY_TOKEN || "ສະໄກ"; // distinctive word for fuzzy match
const EMAIL = process.env.EMAIL || "company-sakai@mts.test";
const PASSWORD = process.env.PASSWORD || "Company@123";

async function main() {
  // Find the company. Try exact name, then a space-insensitive match, then a
  // fuzzy ILIKE on the distinctive token — Lao names often differ only by
  // spacing, so we normalize whitespace on both sides.
  const res = await pool.query(
    `SELECT id, name_lao FROM companies
      WHERE (deleted IS NULL OR deleted = false)
        AND (
          name_lao = $1
          OR regexp_replace(coalesce(name_lao,''), '[[:space:]]+', '', 'g')
             = regexp_replace($1, '[[:space:]]+', '', 'g')
          OR name_lao ILIKE $2
        )
      ORDER BY id ASC
      LIMIT 1`,
    [COMPANY_NAME, `%${COMPANY_TOKEN}%`],
  );
  const company = res.rows[0];
  if (!company) {
    console.error(
      `❌ ไม่พบบริษัทชื่อ "${COMPANY_NAME}" (หรือคำว่า "${COMPANY_TOKEN}") ในตาราง companies`,
    );
    console.error(
      "   ตรวจชื่อบริษัทด้วย: psql \"$DATABASE_URL\" -c \"SELECT id, name_lao FROM companies WHERE name_lao ILIKE '%ສະໄກ%';\"",
    );
    console.error(
      "   หรือสั่งระบุชื่อเอง: COMPANY_NAME='ชื่อเต็ม' pnpm exec tsx --env-file=.env scripts/seed-company-sakai.ts",
    );
    await pool.end();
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
        name: "ສະໄກ Company Admin",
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
  console.log("✅ Company user ready (login to mts-portal-v3):");
  console.log(`   Email:    ${EMAIL}`);
  console.log(`   Password: ${PASSWORD}`);
  console.log(`   Role:     operator_admin`);
  console.log(`   Company:  ${company.name_lao} (company_id=${companyId})`);
  console.log("────────────────────────────────────────────");

  await pool.end();
}

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
