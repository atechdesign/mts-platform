import { pool } from "../src/db";
import { syncCustomsByTin } from "../src/lib/laofida-page-sync";

async function main() {
  const tins = [
    "455303449900", "580761167900", "870423527000", "446300760900", // known customs
    "000000000000", "111111111111", // likely no data -> timeout
  ];
  console.log(`per-TIN DRY test, ${tins.length} TINs (4 known + 2 miss)`);
  const t0 = Date.now();
  const s = await syncCustomsByTin({
    fromDate: "2023-06-12",
    toDate: "2026-06-12",
    tins,
    dryRun: true,
    concurrency: 3,
    timeoutMs: 15000,
    onProgress: (d, t, x) =>
      console.log(`  ${d}/${t} seen=${x.rowsSeen} kept=${x.rowsKept} noData=${x.noData} err=${x.errors}`),
  });
  console.log("RESULT:", JSON.stringify(s), `in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await pool.end();
  process.exit(0);
}
main().catch((e) => {
  console.error("TEST FAILED:", e);
  process.exit(1);
});
