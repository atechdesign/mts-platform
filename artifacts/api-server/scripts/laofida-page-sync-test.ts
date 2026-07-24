/**
 * Dry-run test for laofida-page-sync (NO DB writes).
 * Run: node_modules/.bin/tsx --env-file=.env scripts/laofida-page-sync-test.ts
 */
import { pool } from "../src/db";
import {
  syncRevenue,
  syncCustoms,
  getOurTins,
  routeAccCd,
} from "../src/lib/laofida-page-sync";

async function main() {
  const ours = await getOurTins();
  console.log(`our company TINs: ${ours.size}`);

  // 1) REVENUE dry-run on a few TINs known to have data
  const testTins = [
    "103218216900",
    "117108643000",
    "120860385000",
    "127075981900",
    "133543772000",
  ];
  console.log(`\n=== REVENUE dry-run (${testTins.length} TINs x 2024,2025) ===`);
  const rev = await syncRevenue({
    years: [2025, 2024],
    tins: testTins,
    dryRun: true,
  });
  console.log("filings:", rev.filings, "detailLines:", rev.detailLines, "errors:", rev.errors);
  console.log("perBucket (rows | amount):");
  for (const [b, v] of Object.entries(rev.perBucket)) {
    console.log(`  ${b.padEnd(11)} rows=${String(v.rows).padEnd(5)} amount=${v.amount.toLocaleString()}`);
  }
  const unmapped = Object.entries(rev.unmapped);
  console.log(`unmapped acc_cd (${unmapped.length}):`);
  for (const [cd, v] of unmapped) {
    console.log(`  ${cd}  ${v.name}  rows=${v.rows} amount=${v.amount.toLocaleString()}`);
  }

  // sanity: show routing of the acc_cd codes we discovered
  console.log("\n=== routing spot-check ===");
  for (const cd of ["80100200", "81200200", "81500400", "81600116", "82100500", "82400100", "83100100", "83300000", "85100000"]) {
    console.log(`  ${cd} -> ${routeAccCd(cd)}`);
  }

  // 2) CUSTOMS dry-run for one day (blank-tin, filter to our TINs)
  console.log("\n=== CUSTOMS dry-run (2024-09-19, IM+EX, blank-tin) ===");
  const cust = await syncCustoms({
    fromDate: "2024-09-19",
    toDate: "2024-09-19",
    dryRun: true,
  });
  console.log(
    `days=${cust.days} rowsSeen=${cust.rowsSeen} rowsKept(our TINs)=${cust.rowsKept} errors=${cust.errors}`,
  );

  await pool.end();
  process.exit(0);
}

main().catch((e) => {
  console.error("TEST FAILED:", e);
  process.exit(1);
});
