/**
 * Migration: เพิ่ม `default_price_usd` + `default_price_source` ใน
 * `mineral_royalty_rates` แล้ว seed ราคาคงที่จากไฟล์ raw data
 * (`mts-raw-data/formula/summary-formula.md` section 8.7-8.11, 9.7-9.8).
 *
 * ทำไม:
 *   FormulaManagementPage ต้องการ `officialPrice` ต่อแร่ แต่ตอน import
 *   ครั้งแรก เก็บราคา fixed ใน `mineral_special_conditions.logic` (JSONB)
 *   ซึ่งหน้า UI ไม่ได้อ่าน → ราคา fixed ของ limestone/gypsum/garnet/marble/
 *   pagodite/quartz/beryl/lateritic/barite ไม่โผล่บนหน้า /formula-management
 *
 * Run: pnpm exec tsx --env-file=.env scripts/migrate-add-mineral-default-prices.ts
 *
 * Idempotent: ใช้ `ADD COLUMN IF NOT EXISTS` + `UPDATE ... WHERE legacy_code = ...`
 * รันซ้ำได้ปลอดภัย
 */
import { pool } from "../src/db";
import { cache } from "../src/lib/cache";
import { CACHE_TAGS } from "../src/lib/cache-tags";

interface DefaultPrice {
  legacyCode: string;
  priceUsd: number;
  source: string;
  note: string;
}

// อ้างอิงจาก mts-raw-data/formula/summary-formula.md
// เลือก default ที่เหมาะสมต่อ 1 แร่ (เกรด/ฟอร์มย่อยอยู่ใน mineral_special_conditions)
//
// source = ชื่อไฟล์ raw จริงในโฟลเดอร์ formula/ — จะถูกพิมพ์ลงใน
//   "ໜັງສືອ້າງອີງ" ของหน้าคิดไลค่าซับພະຍາກອນ ดังนั้นต้องเป็นชื่อทางการที่
//   เจ้าหน้าที่ ກສອ ใช้สื่อสารกับบริษัท ไม่ใช่ path ของ internal markdown
const RAW_PRICE_TABLE =
  "20260430_ອັດຕາຄໍາຊັບພະຍາກອນທໍາມະຊາດແຍກແຕ່ລະທາດ ແລະ ລາຄາ.xlsx (Sheet ລາຄາ)";

const DEFAULT_PRICES: DefaultPrice[] = [
  // กลุ่ม 2: เคิ่งแก้วประเสริฐ (section 8.7)
  {
    legacyCode: "quartz",
    priceUsd: 60,
    source: RAW_PRICE_TABLE,
    note: "ກວັດສ ຄຸນສູງ default ($60/t); ທົ່ວໄປ=$35; m³ variants in SC_DUAL_UNIT_QUARTZ",
  },
  {
    legacyCode: "beryl",
    priceUsd: 30,
    source: RAW_PRICE_TABLE,
    note: "ເບຣີກ ກ້ອນ default ($30/t); ຝຸ່ນ=$60 in SC_QUARTZ_GRADES",
  },

  // กลุ่ม 7: เกลือ/อีแวโพไรต์ (section 8.8 + 9.7)
  {
    legacyCode: "gypsum",
    priceUsd: 15,
    source: RAW_PRICE_TABLE,
    note: "ຫີນກາວ ກ້ອນ default ($15/t); ຝຸ່ນ=$40",
  },
  {
    legacyCode: "potash",
    priceUsd: 299,
    source: "ສູດຄິດໄລ່ແຮ່ເກຶອ.xlsx",
    note: "ເກືອໂປຕັສ — reference price from www.sunsirs.com (China)",
  },

  // กลุ่ม 8: แร่อุตสาหกรรม (section 9.8)
  {
    legacyCode: "barite",
    priceUsd: 30,
    source: "Web ຄໍານວນ(1).xlsx (Sheet Web)",
    note: "ບາຣິດ ກ້ອນ default ($30/t); ຝຸ່ນ=$60",
  },

  // กลุ่ม 9: ดินหิน (section 8.9)
  {
    legacyCode: "limestone",
    priceUsd: 15,
    source: RAW_PRICE_TABLE,
    note: "ຫີນປູນ",
  },
  {
    legacyCode: "kaolin",
    priceUsd: 150,
    source: RAW_PRICE_TABLE,
    note: "ດິນກາວແລງ ກ້ອນ default ($150/t); ຝຸ່ນ=$185",
  },

  // กลุ่ม 10: หินประดับ (section 8.10)
  {
    legacyCode: "garnet",
    priceUsd: 180,
    source: RAW_PRICE_TABLE,
    note: "ຫີນການິດ",
  },
  {
    legacyCode: "marble",
    priceUsd: 60,
    source: RAW_PRICE_TABLE,
    note: "ຫີນອ່ອນ ສີຂາວ default ($60/t); ສີເທົາ=$35; m³ variants in SC_DUAL_UNIT_MARBLE",
  },
  {
    legacyCode: "pagodite",
    priceUsd: 4500,
    source: RAW_PRICE_TABLE,
    note: "ປາໂກໄດຕ ເກຣດ A default ($4500/t); B=4000, C=3500, D=3000, E=2800 in SC_PAGODITE_GRADES",
  },

  // กลุ่ม 11: ถ่านหิน (section 8.11) — bituminous 5500 kcal domestic
  {
    legacyCode: "bituminous",
    priceUsd: 60,
    source: "ສູດຄິດໄລ່ແຮ່ຖ່ານຫີນ.xlsx (@5500 kcal ພາຍໃນ)",
    note: "ບີທູມິນັດ default; full 12-tier × 6 type × export/domestic in coal_price_tiers table",
  },
];

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // ── 1. เพิ่ม columns ──────────────────────────────────────────
    await client.query(`
      ALTER TABLE mineral_royalty_rates
        ADD COLUMN IF NOT EXISTS default_price_usd NUMERIC(12,2)
    `);
    await client.query(`
      ALTER TABLE mineral_royalty_rates
        ADD COLUMN IF NOT EXISTS default_price_source TEXT DEFAULT ''
    `);

    console.log("[migrate] OK — columns ensured");

    // ── 2. Seed ราคา + sync source ──────────────────────────────────
    // Source ใน DB จะ sync กับ script ทุกครั้ง (re-run = re-sync) เพื่อ
    // ให้ใช้ "ໜັງສືອ້າງອີງ" ตามชื่อไฟล์ raw ล่าสุด. ราคาใส่ครั้งเดียวเท่านั้น
    // — ถ้าแอดมินแก้ราคาผ่าน UI แล้ว เราจะไม่ทับ
    let priceUpdated = 0;
    let sourceSynced = 0;
    let skipped = 0;

    for (const dp of DEFAULT_PRICES) {
      const found = await client.query(
        `SELECT code, default_price_usd, default_price_source
           FROM mineral_royalty_rates WHERE legacy_code = $1`,
        [dp.legacyCode],
      );

      if (found.rows.length === 0) {
        console.warn(`[migrate] ⚠️  skip "${dp.legacyCode}" — no row found`);
        skipped++;
        continue;
      }

      const row = found.rows[0];
      const hasPrice = row.default_price_usd != null && Number(row.default_price_usd) > 0;
      const sourceChanged = (row.default_price_source ?? "") !== dp.source;

      if (hasPrice && !sourceChanged) {
        console.log(
          `[migrate] ⏭  skip "${dp.legacyCode}" — already $${row.default_price_usd} from "${dp.source.slice(0, 40)}…"`,
        );
        skipped++;
        continue;
      }

      // COALESCE: keep existing price if non-null; only fill when empty.
      // Source always synced to script value.
      await client.query(
        `UPDATE mineral_royalty_rates
           SET default_price_usd = COALESCE(default_price_usd, $1),
               default_price_source = $2,
               note = CASE
                 WHEN COALESCE(note, '') = '' THEN $3
                 ELSE note
               END,
               updated_at = NOW()
         WHERE legacy_code = $4`,
        [dp.priceUsd, dp.source, dp.note, dp.legacyCode],
      );

      if (!hasPrice) priceUpdated++;
      if (sourceChanged) sourceSynced++;

      const tags: string[] = [];
      if (!hasPrice) tags.push(`price=$${dp.priceUsd}`);
      if (sourceChanged) tags.push("source synced");
      console.log(
        `[migrate] ✓ "${dp.legacyCode}" (${row.code}) — ${tags.join(", ")}`,
      );
    }

    const updated = priceUpdated + sourceSynced;

    await client.query("COMMIT");
    console.log(
      `\n[migrate] DONE — price-new=${priceUpdated} source-sync=${sourceSynced} skipped=${skipped} total=${DEFAULT_PRICES.length}`,
    );

    // ── 2.5. Invalidate cache so the live API picks up new prices ─────
    // Without this, MineralCalculationService.listRoyaltyRates() keeps
    // serving stale rows from Redis (TTL_LONG=1h) and admins still see
    // empty officialPrice on /formula-management until restart.
    if (updated > 0) {
      try {
        await cache.invalidate(CACHE_TAGS.MINERALS);
        console.log("[migrate] ✓ MINERALS cache invalidated");
      } catch (e) {
        console.warn("[migrate] ⚠️  cache invalidate failed (non-fatal):", e);
      }
    }

    // ── 3. รายงานสถานะปัจจุบัน ───────────────────────────────────────
    const summary = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE default_price_usd IS NOT NULL) AS with_price,
        COUNT(*) FILTER (WHERE price_basis = 'fixed' AND default_price_usd IS NULL) AS fixed_no_price,
        COUNT(*) AS total
      FROM mineral_royalty_rates
    `);
    const { with_price, fixed_no_price, total } = summary.rows[0];
    console.log(
      `\n[migrate] DB stats: ${with_price}/${total} rows have default price (${fixed_no_price} 'fixed' rows still missing price)`,
    );
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[migrate-add-mineral-default-prices] FAILED:", e);
  process.exit(1);
});
