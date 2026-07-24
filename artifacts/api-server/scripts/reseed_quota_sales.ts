/**
 * Wipe + reseed the quota_sales table from the canonical JSON file
 * stored in the Files folder.
 *
 *   Input:  /Users/atechdesign/Documents/ATech-Project/MTS-Project/Files/ແຜນການຈຳໜ່າຍ.json
 *
 * The JSON file's field names are slightly different from the DB
 * schema; this script maps:
 *
 *   JSON field        DB column
 *   ─────────────     ──────────────
 *   no                seqNo
 *   qtaExport         qtyExport
 *   qtaDomestic       qtyDomestic
 *   qtaTotal          qtyTotal
 *
 * The JSON also carries `status`, `executed`, `qtaRemaining` fields
 * that DON'T exist in the DB schema yet — they are SKIPPED on insert.
 * The frontend forces every row to status "approved" anyway (see
 * parsedSalesPlans in QuotaManagementPage), and executed/remaining
 * are nice-to-have columns that the UI gracefully renders as "-" when
 * null. Add them to the schema later if needed.
 *
 * Usage:
 *   cd mts-api-v3 && pnpm tsx scripts/reseed_quota_sales.ts
 */
import { readFileSync } from "node:fs";
import { db, quotaSalesTable } from "../src/db";

const JSON_PATH =
  "/Users/atechdesign/Documents/ATech-Project/MTS-Project/Files/ແຜນການຈຳໜ່າຍ.json";

interface JsonRow {
  id: number;
  year: number;
  tin: string | null;
  no: string | null;
  companyName: string;
  concessionArea: string | null;
  mineralType: string | null;
  decisionNo: string | null;
  decisionDate: string | null;
  certNo: string | null;
  certDate: string | null;
  unit: string | null;
  qtaExport: number | null;
  qtaDomestic: number | null;
  qtaTotal: number | null;
  status?: string;
  executed?: number | null;
  qtaRemaining?: number | null;
  remark: string | null;
}

async function main() {
  console.log(`Reading ${JSON_PATH}`);
  const raw = readFileSync(JSON_PATH, "utf-8");
  const rows = JSON.parse(raw) as JsonRow[];
  console.log(`Loaded ${rows.length} rows from JSON`);

  // ── 1. WIPE ──
  // Use `.where(eq(1,1))`-style trick — drizzle's delete() without
  // a where clause throws by default. Simpler: cast to any and call
  // .delete(table) which deletes everything.
  console.log("Deleting all existing quota_sales rows…");
  const deleted = await db.delete(quotaSalesTable).returning({
    id: quotaSalesTable.id,
  });
  console.log(`  deleted ${deleted.length} rows`);

  // ── 2. RESEED ──
  console.log("Inserting fresh rows…");
  const payload = rows.map((r) => ({
    // companyId left null — backfilled later by matching tin
    year: Number(r.year) || 0,
    tin: String(r.tin ?? ""),
    seqNo: r.no ?? null,
    companyName: String(r.companyName ?? ""),
    concessionArea: r.concessionArea,
    mineralType: r.mineralType,
    decisionNo: r.decisionNo,
    decisionDate: r.decisionDate,
    certNo: r.certNo,
    certDate: r.certDate,
    unit: r.unit ?? "ກຼາມ",
    qtyExport: r.qtaExport != null ? String(r.qtaExport) : null,
    qtyDomestic: r.qtaDomestic != null ? String(r.qtaDomestic) : null,
    qtyTotal: r.qtaTotal != null ? String(r.qtaTotal) : null,
    remark: r.remark,
  }));

  // Insert in chunks to avoid query-size limits (postgres tops out
  // around 1k parameters; 226 × 14 cols is fine but stay safe).
  const CHUNK = 100;
  let inserted = 0;
  for (let i = 0; i < payload.length; i += CHUNK) {
    const slice = payload.slice(i, i + CHUNK);
    const result = await db.insert(quotaSalesTable).values(slice).returning({
      id: quotaSalesTable.id,
    });
    inserted += result.length;
    console.log(`  inserted batch ${i / CHUNK + 1} → ${result.length} rows`);
  }
  console.log(`Done — ${inserted} rows now in quota_sales`);

  // Invalidate quota caches so the next reader sees the fresh seed
  try {
    const { cache } = await import("../src/lib/cache.js");
    const { CACHE_TAGS } = await import("../src/lib/cache-tags.js");
    await cache.invalidate([CACHE_TAGS.QUOTAS, CACHE_TAGS.QUOTA_SALES]);
    console.log("Cache invalidated: quotas, quota-sales");
  } catch (err) {
    console.warn("Cache invalidate skipped:", (err as Error).message);
  }

  // ── Summary ──
  const byYear: Record<number, number> = {};
  for (const r of rows) {
    byYear[r.year] = (byYear[r.year] || 0) + 1;
  }
  console.log("By year:", byYear);
}

main()
  .catch((err) => {
    console.error("[reseed_quota_sales] FAILED:", err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
