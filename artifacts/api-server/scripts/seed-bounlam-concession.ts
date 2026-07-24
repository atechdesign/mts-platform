// One-off seed: give the imported company "ບໍລິສັດ ບຸນລ້ຳ" (id 2575) an
// approved concession project so the company-side pages that gate on
// "ສຳປະທານທີ່ອະນຸມັດ" (production-monitoring / mineral-quality / heavy-machinery)
// have something to work with.
//
// We insert DIRECTLY via the Drizzle client rather than POST /api/concession-projects
// because the create endpoint strips `approvalStatus` (sanitizeConcessionInput)
// and the real approval workflow requires an approved company_verification packet,
// which this imported company doesn't have. Idempotent: skips if 2575 already
// owns a concession. After insert we invalidate the CONCESSIONS cache tag so the
// running API serves the new row immediately.
//
// Run:  npx tsx --env-file=.env scripts/seed-bounlam-concession.ts

import "dotenv/config";
import { and, eq, or } from "drizzle-orm";

import { concessionProjectsTable, db, hasDatabase } from "../src/db";
import { cache } from "../src/lib/cache";
import { CACHE_TAGS } from "../src/lib/cache-tags";

const COMPANY_ID = 2575;
const TIN = "185589021900";
const COMPANY_NAME = "ບໍລິສັດ ບຸນລ້ຳ ຂົນສົ່ງຈຳກັດຜູ້ດຽວ";

async function main() {
  if (!hasDatabase) {
    throw new Error("DATABASE_URL is not configured — check .env");
  }

  // Idempotency guard — match by company_id OR tin so re-runs never duplicate.
  const existing = await db
    .select({ id: concessionProjectsTable.id })
    .from(concessionProjectsTable)
    .where(
      or(
        eq(concessionProjectsTable.companyId, COMPANY_ID),
        eq(concessionProjectsTable.tin, TIN),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    console.log(
      `[seed] Bounlam (${COMPANY_ID}) already has concession #${existing[0].id} — nothing to do.`,
    );
    return;
  }

  const [row] = await db
    .insert(concessionProjectsTable)
    .values({
      tin: TIN,
      companyId: COMPANY_ID,
      companyName: COMPANY_NAME,
      businessType: "ຂຸດຄົ້ນແຮ່ທາດ",
      activity: "ຂຸດຄົ້ນ ແລະ ປຸງແຕ່ງແຮ່ທາດ",
      mineralType: "ຖ່ານຫີນ",
      mineralsAllowed: ["ຖ່ານຫີນ"],
      concessionArea: "150",
      rentRatePerHa: "120000",
      projectValue: "5000000",
      currency: "ໂດລາ",
      province: "ວຽງຈັນ",
      district: "ໄຊທານີ",
      village: "ບ້ານ ໂພນສະຫວ່າງ",
      // Day-first text dates (DD/MM/YYYY) — see concession date convention.
      signDate: "01/01/2025",
      endDate: "31/12/2030",
      description: "ໂຄງການສຳປະທານທົດລອງ (seed) ສຳລັບ ບໍລິສັດ ບຸນລ້ຳ",
      approvalStatus: "approved",
      approvedAt: new Date(),
    })
    .returning();

  await cache.invalidate(CACHE_TAGS.CONCESSIONS);

  console.log(
    `[seed] Created approved concession #${row.id} for Bounlam (${COMPANY_ID}).`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[seed] FAILED:", err);
    process.exit(1);
  });
