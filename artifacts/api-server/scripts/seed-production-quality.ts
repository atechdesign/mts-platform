/**
 * Seed production_plans + production_actuals + mineral_quality from REAL
 * concession projects (real company, mineral, province). These three
 * tables are empty in dev, so the /production-monitoring, /production
 * (actuals), and /mineral-quality pages fall back to hardcoded mock.
 * This gives them coherent data tied to entities that actually exist.
 *
 *   pnpm tsx scripts/seed-production-quality.ts            # seed if empty
 *   MTS_FORCE_RESEED=1 pnpm tsx scripts/seed-production-quality.ts  # wipe + reseed
 *
 * Idempotent: skips if any of the 3 tables already has rows (unless
 * MTS_FORCE_RESEED=1, which deletes all rows in the 3 tables first).
 */
import { isNotNull, eq, and } from "drizzle-orm";
import { db } from "../src/db";
import {
  concessionProjectsTable,
  productionPlansTable,
  productionActualsTable,
  mineralQualityTable,
} from "../src/db/schema";

const FORCE = process.env.MTS_FORCE_RESEED === "1";
const YEAR = 2026;
const THROUGH_MONTH = 6; // seed Jan..Jun 2026 (current = June 2026)
const MAX_CONCESSIONS = 50;

// Deterministic-ish PRNG so re-runs with FORCE produce stable-ish data.
let _seed = 1337;
function rnd(): number {
  _seed = (_seed * 1103515245 + 12345) & 0x7fffffff;
  return _seed / 0x7fffffff;
}
const randBetween = (lo: number, hi: number) => lo + rnd() * (hi - lo);
const round2 = (n: number) => Number(n.toFixed(2));
const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];

// Mineral → realistic quality profile (grade %, moisture %, impurities %).
// Keyed by a Lao substring of the mineral name; first match wins.
const MINERAL_PROFILES: { match: string; grade: [number, number]; moisture: [number, number]; impurities: [number, number] }[] = [
  { match: "ຄໍາ", grade: [85, 99.5], moisture: [0.5, 3], impurities: [0.2, 2] }, // gold
  { match: "ຄຳ", grade: [85, 99.5], moisture: [0.5, 3], impurities: [0.2, 2] },
  { match: "ເງິນ", grade: [88, 99], moisture: [0.5, 3], impurities: [0.5, 3] }, // silver
  { match: "ເງີນ", grade: [88, 99], moisture: [0.5, 3], impurities: [0.5, 3] },
  { match: "ທອງ", grade: [18, 35], moisture: [3, 9], impurities: [2, 8] }, // copper
  { match: "ເຫຼັກ", grade: [52, 66], moisture: [4, 10], impurities: [3, 10] }, // iron
  { match: "ຖ່ານ", grade: [58, 76], moisture: [6, 14], impurities: [4, 14] }, // coal
  { match: "ສັງກະສີ", grade: [40, 58], moisture: [3, 8], impurities: [3, 9] }, // zinc
  { match: "ໂປຕາສ", grade: [55, 75], moisture: [2, 7], impurities: [2, 8] }, // potash
  { match: "ບົກໄຊ", grade: [40, 55], moisture: [5, 12], impurities: [4, 12] }, // bauxite
];
const DEFAULT_PROFILE = { grade: [60, 92] as [number, number], moisture: [2, 10] as [number, number], impurities: [1, 7] as [number, number] };

function profileFor(mineral: string) {
  for (const p of MINERAL_PROFILES) if (mineral.includes(p.match)) return p;
  return DEFAULT_PROFILE;
}

// Split a dirty multi-mineral string ("ຄໍາ, ເຫຼັກ" / "ຄໍາ-ເງິນ-ທອງ") into clean tokens.
function splitMinerals(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[,/\-–]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 3);
}

const LAB_NAMES = [
  "ສູນວິເຄາະແຮ່ທາດແຫ່ງຊາດ",
  "ຫ້ອງທົດລອງ ກົມທໍລະນີສາດ ແລະ ແຮ່ທາດ",
  "ສູນກວດສອບຄຸນນະພາບແຮ່ ສປປ ລາວ",
];
const PLAN_STATUS = "Active";

async function main() {
  const [pc] = await db.select({ c: productionPlansTable.id }).from(productionPlansTable).limit(1);
  const [ac] = await db.select({ c: productionActualsTable.id }).from(productionActualsTable).limit(1);
  const [qc] = await db.select({ c: mineralQualityTable.id }).from(mineralQualityTable).limit(1);
  const hasData = !!(pc || ac || qc);

  if (hasData && !FORCE) {
    console.log("⏭  production/quality tables already have rows — skipping (set MTS_FORCE_RESEED=1 to wipe + reseed).");
    process.exit(0);
  }
  if (hasData && FORCE) {
    console.log("🗑  MTS_FORCE_RESEED=1 — clearing production_actuals, production_plans, mineral_quality …");
    await db.delete(productionActualsTable);
    await db.delete(productionPlansTable);
    await db.delete(mineralQualityTable);
  }

  // Real concessions that have a linked company + a mineral.
  const concessions = await db
    .select({
      id: concessionProjectsTable.id,
      companyId: concessionProjectsTable.companyId,
      mineralType: concessionProjectsTable.mineralType,
      province: concessionProjectsTable.province,
    })
    .from(concessionProjectsTable)
    .where(and(isNotNull(concessionProjectsTable.companyId), eq(concessionProjectsTable.approvalStatus, "approved")))
    .limit(MAX_CONCESSIONS);

  const usable = concessions.filter((c) => splitMinerals(c.mineralType).length > 0);
  console.log(`📋 ${usable.length} real concessions (company + mineral) → seeding …`);

  let nPlans = 0,
    nActuals = 0,
    nQuality = 0;

  for (const c of usable) {
    const minerals = splitMinerals(c.mineralType);
    const primary = minerals[0];
    const companyId = c.companyId!;
    const concessionProjectId = c.id;

    // ── Annual plan ──
    const plannedVolume = round2(randBetween(6000, 60000));
    const [plan] = await db
      .insert(productionPlansTable)
      .values({
        companyId,
        concessionProjectId,
        year: YEAR,
        mineralType: primary,
        plannedVolume: String(plannedVolume),
        unit: "ໂຕນ",
        status: PLAN_STATUS,
        approvalStatus: "approved",
        submittedAt: new Date(YEAR, 0, 10),
        approvedAt: new Date(YEAR, 0, 15),
      })
      .returning({ id: productionPlansTable.id });
    nPlans++;

    // ── Monthly actuals (Jan..THROUGH_MONTH) ──
    const monthlyTarget = plannedVolume / 12;
    for (let m = 1; m <= THROUGH_MONTH; m++) {
      const actualVolume = round2(monthlyTarget * randBetween(0.78, 1.18));
      // Most months approved; the latest 1–2 months may still be pending
      // review so the approve/reject workflow on the page is demonstrable.
      const pending = m >= THROUGH_MONTH - 1 && rnd() < 0.5;
      await db.insert(productionActualsTable).values({
        planId: plan.id,
        companyId,
        concessionProjectId,
        month: m,
        actualVolume: String(actualVolume),
        approvalStatus: pending ? "pending_review" : "approved",
        submittedAt: new Date(YEAR, m - 1, 28),
        approvedAt: pending ? null : new Date(YEAR, m, 2),
        recordedAt: new Date(YEAR, m - 1, 28),
      });
      nActuals++;
    }

    // ── Quality samples (1 per listed mineral, up to 2) ──
    for (const mineral of minerals.slice(0, 2)) {
      const prof = profileFor(mineral);
      const grade = round2(randBetween(prof.grade[0], prof.grade[1]));
      const sampleMonth = Math.floor(randBetween(1, THROUGH_MONTH + 1));
      const pending = rnd() < 0.25;
      await db.insert(mineralQualityTable).values({
        companyId,
        concessionProjectId,
        mineralType: mineral,
        grade: String(grade),
        moisture: String(round2(randBetween(prof.moisture[0], prof.moisture[1]))),
        impurities: String(round2(randBetween(prof.impurities[0], prof.impurities[1]))),
        sampleDate: new Date(YEAR, sampleMonth - 1, Math.floor(randBetween(2, 27))),
        labName: pick(LAB_NAMES),
        status: grade >= 60 ? "Passed" : "Review",
        approvalStatus: pending ? "pending_review" : "approved",
        submittedAt: new Date(YEAR, sampleMonth - 1, 26),
        approvedAt: pending ? null : new Date(YEAR, sampleMonth - 1, 28),
      });
      nQuality++;
    }
  }

  console.log(`✅ Seeded: ${nPlans} plans · ${nActuals} actuals · ${nQuality} quality samples`);
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ seed-production-quality failed:", err);
  process.exit(1);
});
