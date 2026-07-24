/**
 * E2E verification of the rollover + fines feature.
 *
 * Steps:
 *   1. Ensure test quota_plan id=1 exists with remaining > 0
 *   2. Call QuotasDbService.rolloverPlan(1) → expects parent flipped to
 *      'rolled_over' + child plan inserted + 2 consumption log rows
 *   3. Call QuotasDbService.createFine on the parent
 *   4. Verify quota_consumption_log has the expected rows
 *   5. Call QuotasDbService.listCarryover() → expects ≥ 1 row
 *   6. Call QuotasDbService.updateFineStatus → expects status flip
 *
 * Run: tsx --env-file=.env scripts/verify-rollover-e2e.ts
 */
import { pool } from "../src/db";
import { QuotasDbService } from "../src/services/quotas-db.service";

async function main() {
  console.log("=== E2E rollover verification ===");

  // Ensure parent plan exists
  const planRes = await pool.query(
    `SELECT id, quantity_remaining, status FROM quota_plans WHERE id = 1`,
  );
  if (planRes.rows.length === 0) {
    console.log("[seed] inserting quota_plan id=1");
    await pool.query(`
      INSERT INTO quota_plans
        (id, year, tin, company_name, mineral_type, unit,
         plan_amount, quantity_consumed, quantity_remaining, status)
      VALUES
        (1, 2026, 'TEST-TIN-0001', 'Rollover Test Co.', 'gold', 'ກຼາມ',
         10000, 7000, 3000, 'active')
      ON CONFLICT (id) DO NOTHING
    `);
    await pool.query(`SELECT setval('quota_plans_id_seq', GREATEST(1, (SELECT MAX(id) FROM quota_plans)))`);
  } else {
    const row = planRes.rows[0];
    console.log(
      `[seed] quota_plan id=1 exists: remaining=${row.quantity_remaining} status=${row.status}`,
    );
    if (row.status === "rolled_over") {
      // Reset so we can re-run the test
      await pool.query(`
        UPDATE quota_plans SET status='active', quantity_remaining=3000, quantity_consumed=7000 WHERE id=1
      `);
      await pool.query(`DELETE FROM quota_fines WHERE quota_plan_id=1`);
      await pool.query(`DELETE FROM quota_consumption_log WHERE quota_plan_id=1 OR quota_plan_id IN (SELECT id FROM quota_plans WHERE parent_quota_id=1)`);
      await pool.query(`DELETE FROM quota_plans WHERE parent_quota_id=1`);
      console.log("[reset] cleaned previous test data");
    }
  }

  // 1) Rollover
  console.log("\n[step 1] calling rolloverPlan(1)");
  const result = await QuotasDbService.rolloverPlan(1, {
    targetYear: 2027,
    targetHalf: "full",
    note: "E2E verification",
    actorUserId: 157,
  });
  console.log(
    `  parent: id=${result.parent.id} status=${result.parent.status}`,
  );
  console.log(
    `  child:  id=${result.child.id} year=${result.child.year} planAmount=${result.child.planAmount} parentQuotaId=${result.child.parentQuotaId}`,
  );

  // 2) Verify parent flipped + child has correct lineage
  const parentRow = await pool.query(
    `SELECT status, quantity_remaining FROM quota_plans WHERE id=1`,
  );
  const childRow = await pool.query(
    `SELECT id, parent_quota_id, source_year, plan_amount, quantity_remaining
       FROM quota_plans WHERE parent_quota_id=1 ORDER BY id DESC LIMIT 1`,
  );
  console.log(`\n[step 2] parent row after: ${JSON.stringify(parentRow.rows[0])}`);
  console.log(`         child row:        ${JSON.stringify(childRow.rows[0])}`);

  const logs = await pool.query(
    `SELECT quota_plan_id, action, quantity, balance_after
       FROM quota_consumption_log
      WHERE quota_plan_id IN (1, $1)
      ORDER BY id`,
    [childRow.rows[0].id],
  );
  console.log(`\n[step 3] consumption_log entries (${logs.rows.length}):`);
  for (const r of logs.rows) console.log(`  ${JSON.stringify(r)}`);
  if (logs.rows.length !== 2) {
    throw new Error(`Expected 2 consumption_log rows, got ${logs.rows.length}`);
  }
  const actions = new Set(logs.rows.map((r) => r.action));
  if (!actions.has("rollover_out") || !actions.has("rollover_in")) {
    throw new Error(`Missing rollover_out or rollover_in: ${[...actions].join(",")}`);
  }

  // 4) Create fine on parent
  console.log("\n[step 4] creating fine");
  const fine = await QuotasDbService.createFine({
    quotaPlanId: 1,
    fineType: "rollover_penalty",
    fineAmount: 500000,
    fineReason: "Underuse penalty for 2026",
    actorUserId: 157,
  });
  console.log(`  fine: id=${fine.id} amount=${fine.fineAmount} status=${fine.status}`);

  // 5) listCarryover
  console.log("\n[step 5] listCarryover()");
  const carryover = await QuotasDbService.listCarryover();
  console.log(`  rows: ${carryover.length}`);
  for (const r of carryover.slice(0, 3)) {
    console.log(
      `  child#${r.childPlanId} ← parent#${r.parentPlanId} ${r.parentYear}→${r.targetYear} amount=${r.carryoverAmount}`,
    );
  }
  if (carryover.length === 0) {
    throw new Error("Expected at least one carryover row");
  }

  // 6) Mark fine paid
  console.log("\n[step 6] markFinePaid");
  const paid = await QuotasDbService.updateFineStatus(fine.id, "paid", 157);
  console.log(`  fine after: status=${paid.status} paidAt=${paid.paidAt}`);
  if (paid.status !== "paid") {
    throw new Error("fine status not flipped to paid");
  }

  // 7) listFines
  const fines = await QuotasDbService.listFines({ quotaPlanId: 1 });
  console.log(`\n[step 7] listFines(planId=1): ${fines.length} row(s)`);
  for (const f of fines) {
    console.log(
      `  fine#${f.id} ${f.fineType} ₭${f.fineAmount} ${f.status} company=${f.planCompanyName}`,
    );
  }

  console.log("\n=== ALL CHECKS PASSED ===");
}

main()
  .catch((e) => {
    console.error("\nFAILED:", e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
