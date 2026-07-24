/**
 * Seed the `mineral_royalty_rates` table from the mineral catalog
 * (scripts/mineral-catalog.json — generated from the admin app's
 * RESOURCE_MINERALS list in mts-admin-v3/src/lib/resourceFormula.ts).
 *
 * This table backs GET /api/mineral-calculation/rates, which powers the
 * /formula-management page in mts-admin-v3. Without these rows the API
 * returns an empty list and the page shows no minerals.
 *
 * Idempotent: re-running UPSERTs by `code`. The `is_active` flag is
 * intentionally NOT overwritten on conflict, so an admin's visibility
 * toggles survive a re-seed.
 *
 * Run from the mts-api-v3 root:
 *   pnpm exec tsx --env-file=.env scripts/seed-mineral-royalty-rates.ts
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { db, pool } from "../src/db";
import { mineralRoyaltyRatesTable } from "../src/db/schema/minerals";

const scriptDir = dirname(fileURLToPath(import.meta.url));

interface CatalogRow {
  value: string;
  labelLo: string;
  labelEn: string;
  rate: number;
  category: string;
  unit: string;
}

// category → tax group (mirror of GROUP_TO_CATEGORY in
// mts-admin-v3/src/hooks/useMineralRates.ts, reversed)
const CATEGORY_TO_GROUP: Record<string, string> = {
  precious_stones: "5A_G1",
  semi_precious: "5A_G2",
  precious_metals: "5A_G3",
  base_metals: "5A_G4",
  iron_alloys: "5A_G5",
  rare_metals: "5A_G6",
  salt_chemical: "5A_G7",
  industrial: "5A_G8",
  earth_stone: "5A_G9",
  decorative: "5A_G10",
  coal: "5A_G11",
  oil_gas: "5A_G12",
  construction: "5B",
  forest_products: "6",
  electricity: "7",
  water: "8",
};

// frontend unit → DB quantity_unit (reverse of UNIT_TO_FRONTEND)
const UNIT_TO_DB: Record<string, string> = {
  t: "ton",
  m3: "m3",
  oz: "oz",
  g: "gram",
  kg: "kg",
  ct: "carat",
  l: "liter",
  pc: "piece",
  tree: "tree",
  kWh: "kwh",
};

function articleFromGroup(group: string): string {
  if (group.startsWith("5A")) return "5A";
  return group; // "5B" | "6" | "7" | "8"
}

async function main() {
  const catalog: CatalogRow[] = JSON.parse(
    readFileSync(join(scriptDir, "mineral-catalog.json"), "utf-8"),
  );

  for (let i = 0; i < catalog.length; i++) {
    const m = catalog[i];
    const group = CATEGORY_TO_GROUP[m.category] ?? "5A_G8";
    const row = {
      legalArticle: articleFromGroup(group),
      groupNo: group,
      code: m.value,
      nameLao: m.labelLo,
      nameEn: m.labelEn,
      rate: String(m.rate),
      rateUnit: "percent",
      quantityUnit: UNIT_TO_DB[m.unit] ?? m.unit,
      priceBasis: "",
      note: "",
      legacyCode: "",
      isActive: true,
      sortOrder: i,
    };

    await db
      .insert(mineralRoyaltyRatesTable)
      .values(row)
      .onConflictDoUpdate({
        target: mineralRoyaltyRatesTable.code,
        // NB: deliberately omit `isActive` so admin visibility toggles
        // are preserved across re-seeds.
        set: {
          legalArticle: row.legalArticle,
          groupNo: row.groupNo,
          nameLao: row.nameLao,
          nameEn: row.nameEn,
          rate: row.rate,
          rateUnit: row.rateUnit,
          quantityUnit: row.quantityUnit,
          sortOrder: row.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  const total = (
    await pool.query("SELECT count(*)::int AS count FROM mineral_royalty_rates")
  ).rows[0]?.count;

  console.log(
    `Upserted ${catalog.length} minerals. mineral_royalty_rates now has ${total} rows.`,
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
