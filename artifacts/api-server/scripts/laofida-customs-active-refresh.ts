/**
 * Refresh customs for the active-customs TINs with a GENEROUS timeout, so
 * high-volume TINs that may have been cut off by the short backfill timeout get
 * their full history. Idempotent (ON CONFLICT). Fast (~few hundred calls).
 *   node_modules/.bin/tsx --env-file=.env scripts/laofida-customs-active-refresh.ts
 */
import { pool, db } from "../src/db";
import { sql } from "drizzle-orm";
import { syncCustomsByTin } from "../src/lib/laofida-page-sync";

async function main() {
  const r = await db.execute(
    sql`SELECT DISTINCT tin FROM customs_declarations WHERE tin IS NOT NULL AND tin <> ''`,
  );
  const tins = (r.rows as any[]).map((x) => x.tin as string);
  console.log(`refreshing ${tins.length} active-customs TINs (timeout 30s)`);
  const s = await syncCustomsByTin({
    fromDate: "2023-06-12",
    toDate: "2026-06-12",
    tins,
    dryRun: false,
    concurrency: 6,
    timeoutMs: 30000,
    onProgress: (d, t, x) => {
      if (d % 50 === 0 || d === t)
        console.log(
          `  ${d}/${t} seen=${x.rowsSeen} written=${x.rowsWritten} noData=${x.noData} err=${x.errors}`,
        );
    },
  });
  console.log("DONE:", JSON.stringify(s));
  await pool.end();
  process.exit(0);
}
main().catch((e) => {
  console.error("FAILED:", e);
  process.exit(1);
});
