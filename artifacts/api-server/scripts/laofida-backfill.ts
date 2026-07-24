/**
 * One-time 3-year backfill of the LaoFIDA page tables. DRY by default.
 *
 *   # dry-run (no writes):
 *   node_modules/.bin/tsx --env-file=.env scripts/laofida-backfill.ts
 *   # real run (DESTRUCTIVE — truncates the phase's tables first):
 *   CONFIRM=1 PHASE=revenue node_modules/.bin/tsx --env-file=.env scripts/laofida-backfill.ts
 *   CONFIRM=1 PHASE=customs node_modules/.bin/tsx --env-file=.env scripts/laofida-backfill.ts
 *
 * Env: PHASE=both|revenue|customs (default both)
 *      REV_YEARS=2023,2024,2025,2026  FROM_DATE=2023-06-12  TO_DATE=YYYY-MM-DD
 *      CONFIRM=1 (write + truncate)   SKIP_TRUNCATE=1 (write but don't truncate)
 */
import { pool } from "../src/db";
import {
  syncRevenue,
  syncCustomsByTin,
  ensurePageIndexes,
  truncatePageTables,
  type RevenueBucket,
} from "../src/lib/laofida-page-sync";

const PHASE = (process.env.PHASE || "both").toLowerCase();
const REV_YEARS = (process.env.REV_YEARS || "2023,2024,2025,2026")
  .split(",")
  .map((s) => Number(s.trim()))
  .filter(Boolean);
const FROM = process.env.FROM_DATE || "2023-06-12";
const TO = process.env.TO_DATE || new Date().toISOString().slice(0, 10);
const CONFIRM = process.env.CONFIRM === "1";
const SKIP_TRUNCATE = process.env.SKIP_TRUNCATE === "1";
const REV_TABLES: RevenueBucket[] = ["taxes", "resources", "fees", "concession", "fines"];

async function main() {
  console.log(
    `Backfill | PHASE=${PHASE} | revenue years=${REV_YEARS.join(",")} | customs ${FROM}..${TO} | CONFIRM=${CONFIRM}`,
  );
  if (!CONFIRM) console.log("** DRY-RUN ** (no truncate, no writes).\n");

  if (CONFIRM && !SKIP_TRUNCATE) {
    const toTrunc: ("customs" | RevenueBucket)[] =
      PHASE === "customs"
        ? ["customs"]
        : PHASE === "revenue"
          ? REV_TABLES
          : ["customs", ...REV_TABLES];
    console.log("TRUNCATE:", toTrunc.join(", "));
    await truncatePageTables(toTrunc);
  }
  if (CONFIRM) await ensurePageIndexes();

  if (PHASE !== "customs") {
    console.log("== REVENUE backfill ==");
    const rev = await syncRevenue({
      years: REV_YEARS,
      dryRun: !CONFIRM,
      concurrency: 6,
      onProgress: (d, t, s) => {
        if (d % 200 === 0 || d === t)
          console.log(
            `  rev ${d}/${t} | taxes=${s.perBucket.taxes!.rows} res=${s.perBucket.resources!.rows} fee=${s.perBucket.fees!.rows} conc=${s.perBucket.concession!.rows} fine=${s.perBucket.fines!.rows} err=${s.errors}`,
          );
      },
    });
    console.log("REVENUE done:", JSON.stringify(rev.perBucket));
    console.log(
      "  unmapped acc_cd:",
      Object.keys(rev.unmapped).length,
      JSON.stringify(rev.unmapped),
    );
    console.log("  errors:", rev.errors, "detailLines:", rev.detailLines);
  }

  if (PHASE !== "revenue") {
    console.log("== CUSTOMS backfill (per-TIN) ==");
    const cust = await syncCustomsByTin({
      fromDate: FROM,
      toDate: TO,
      dryRun: !CONFIRM,
      concurrency: Number(process.env.CUST_CONCURRENCY) || 6,
      timeoutMs: Number(process.env.CUST_TIMEOUT_MS) || 15000,
      onProgress: (d, t, s) => {
        if (d % 200 === 0 || d === t)
          console.log(
            `  cust ${d}/${t} | seen=${s.rowsSeen} kept=${s.rowsKept} written=${s.rowsWritten} noData=${s.noData} err=${s.errors}`,
          );
      },
    });
    console.log("CUSTOMS done:", JSON.stringify(cust));
  }

  await pool.end();
  process.exit(0);
}

main().catch((e) => {
  console.error("BACKFILL FAILED:", e);
  process.exit(1);
});
