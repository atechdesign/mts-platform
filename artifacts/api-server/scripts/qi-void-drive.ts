/**
 * Live drive for quality-inspection VOID + supersede (Task 3.3-tail).
 * Prod-guarded; runs against the local dev DB.
 *   node --import tsx --env-file=.env scripts/qi-void-drive.ts
 *
 * Proves: void a passed inspection → reopen (held reservation preserved) +
 * supersede; void a failed inspection → reservation RE-HELD (availability
 * re-checked); re-hold refused when over-committed; void BLOCKED once issued /
 * signed / paid; no-active-inspection + reason guards.
 */
import assert from "node:assert/strict";

const DB = process.env.DATABASE_URL ?? "";
if (/mts_prod_db|:5555/.test(DB)) {
  console.error("REFUSING to run against production DB:", DB);
  process.exit(2);
}

async function main() {
  const { pool } = await import("../src/db");
  const { ensureQualityInspectionSchema } = await import("../src/lib/quality-inspection-schema");
  const { ensureWorkflowRuntimeSchema } = await import("../src/lib/workflow-runtime-schema");
  const { voidInspection } = await import("../src/services/quality-inspection-results.service");

  await ensureWorkflowRuntimeSchema();
  await ensureQualityInspectionSchema();

  const officer = { id: 999101, role: "super_admin", companyId: null } as const;
  const reqIds: string[] = [];
  const planIds: number[] = [];

  async function seedPlan(qtyTotal: number): Promise<number> {
    const id = (
      await pool.query(
        `INSERT INTO quota_sales (year, tin, company_name, qty_total) VALUES (2026,'VOID-DRIVE','Void Drive Co',$1) RETURNING id`,
        [qtyTotal],
      )
    ).rows[0].id as number;
    planIds.push(id);
    return id;
  }

  async function seed(opts: {
    requestStatus: string;
    resultOutcome?: string;
    issuanceStatus?: string;
    signatureStatus?: string;
    reservation?: "held" | "released";
    salesPlanId?: number | null;
    paid?: boolean;
    withInspection?: boolean;
  }): Promise<string> {
    const reqId = (
      await pool.query(
        `INSERT INTO quality_inspection_requests
           (company_id, request_status, lot_number, mineral_normalized, unit, requested_quantity,
            result_outcome, issuance_status, sales_plan_id, submitted_by_user_id, current_revision_no)
         VALUES (1,$1,'QI-VOID-'||floor(random()*1e9)::text,'gold','ton',100,$2,$3,$4,$5,1) RETURNING id`,
        [opts.requestStatus, opts.resultOutcome ?? "pending", opts.issuanceStatus ?? "not_ready", opts.salesPlanId ?? null, officer.id],
      )
    ).rows[0].id as string;
    reqIds.push(reqId);
    if (opts.withInspection !== false) {
      await pool.query(
        `INSERT INTO quality_inspections (request_id, inspector_user_id, overall_outcome, signature_status, started_at)
         VALUES ($1,$2,$3,$4,now())`,
        [reqId, officer.id, opts.resultOutcome ?? "pending", opts.signatureStatus ?? "unsigned"],
      );
    }
    if (opts.reservation && opts.salesPlanId != null) {
      await pool.query(
        `INSERT INTO sales_plan_reservations (request_id, sales_plan_id, quantity, status, released_at)
         VALUES ($1,$2,100,$3,$4)`,
        [reqId, opts.salesPlanId, opts.reservation, opts.reservation === "released" ? new Date().toISOString() : null],
      );
    }
    if (opts.paid) {
      const po = (
        await pool.query(
          `INSERT INTO payment_orders (purpose, entity_type, entity_id, provider, idempotency_key, amount, status)
           VALUES ('quality_inspection_fee','quality_inspection_request',$1,'manual_dev','void-drive-'||$1,100,'paid') RETURNING id`,
          [reqId],
        )
      ).rows[0].id;
      await pool.query(`UPDATE quality_inspection_requests SET quality_payment_order_id=$2 WHERE id=$1`, [reqId, po]);
    }
    return reqId;
  }

  try {
    // 1) void a PASSED inspection → reopen; held reservation preserved (not re-held)
    const p1 = await seedPlan(1000);
    const r1 = await seed({ requestStatus: "completed", resultOutcome: "passed", issuanceStatus: "pending", reservation: "held", salesPlanId: p1 });
    const v1 = await voidInspection(officer, r1, { reason: "wrong sample, re-test" });
    assert.equal(v1.requestStatus, "waiting_inspection");
    assert.equal(v1.reHeldReservation, false);
    const insp1 = (await pool.query(`SELECT voided, void_reason, voided_by FROM quality_inspections WHERE request_id=$1`, [r1])).rows[0];
    assert.equal(insp1.voided, true);
    assert.match(insp1.void_reason, /wrong sample/);
    assert.equal(Number(insp1.voided_by), officer.id);
    assert.equal((await pool.query(`SELECT status FROM sales_plan_reservations WHERE request_id=$1`, [r1])).rows[0].status, "held");
    const req1 = (await pool.query(`SELECT request_status, result_outcome, issuance_status FROM quality_inspection_requests WHERE id=$1`, [r1])).rows[0];
    assert.deepEqual([req1.request_status, req1.result_outcome, req1.issuance_status], ["waiting_inspection", "pending", "not_ready"]);
    console.log("✓ void passed → reopened; held reservation preserved");

    // 1b) supersede: the freed unique slot lets a fresh active inspection be created, with lineage
    const sup = (
      await pool.query(
        `INSERT INTO quality_inspections (request_id, inspector_user_id, overall_outcome, started_at, supersedes_inspection_id)
         SELECT $1,$2,'pending',now(),id FROM quality_inspections WHERE request_id=$1 AND voided=true LIMIT 1
         RETURNING id, supersedes_inspection_id`,
        [r1, officer.id],
      )
    ).rows[0];
    assert.ok(sup.id && sup.supersedes_inspection_id, "superseding inspection created with lineage");
    console.log("✓ supersede: fresh active inspection created (slot freed) + supersedes link");

    // 2) void a FAILED inspection → reservation RE-HELD
    const p2 = await seedPlan(1000);
    const r2 = await seed({ requestStatus: "completed", resultOutcome: "failed", issuanceStatus: "not_ready", reservation: "released", salesPlanId: p2 });
    const v2 = await voidInspection(officer, r2, { reason: "wrong FAIL, re-inspect" });
    assert.equal(v2.reHeldReservation, true);
    const resv2 = (await pool.query(`SELECT status, released_at FROM sales_plan_reservations WHERE request_id=$1`, [r2])).rows[0];
    assert.equal(resv2.status, "held");
    assert.equal(resv2.released_at, null);
    console.log("✓ void failed → reservation RE-HELD (no quota leak)");

    // 2b) re-hold refused when the plan is over-committed (availability re-checked)
    const p3 = await seedPlan(50); // < 100 requested
    const r3 = await seed({ requestStatus: "completed", resultOutcome: "failed", issuanceStatus: "not_ready", reservation: "released", salesPlanId: p3 });
    await assert.rejects(() => voidInspection(officer, r3, { reason: "re-inspect over" }), /exceeds the available sales-plan balance/);
    console.log("✓ re-hold refused when over-committed");

    // 2c) a CONSUMED reservation reaching void is refused (fail-closed defense)
    const p9 = await seedPlan(1000);
    const r9 = await seed({ requestStatus: "completed", resultOutcome: "passed", issuanceStatus: "pending", reservation: "held", salesPlanId: p9 });
    await pool.query(`UPDATE sales_plan_reservations SET status='consumed' WHERE request_id=$1`, [r9]);
    await assert.rejects(() => voidInspection(officer, r9, { reason: "consumed edge" }), (e: unknown) => (e as { code?: string }).code === "QI_RESULT_NOT_VOIDABLE");
    console.log("✓ consumed reservation → void refused (fail-closed)");

    // 3–5) blocked once irreversible downstream fired
    const r4 = await seed({ requestStatus: "completed", resultOutcome: "passed", issuanceStatus: "issued" });
    await assert.rejects(() => voidInspection(officer, r4, { reason: "nope" }), (e: unknown) => (e as { code?: string }).code === "QI_RESULT_NOT_VOIDABLE");
    const r5 = await seed({ requestStatus: "completed", resultOutcome: "passed", issuanceStatus: "pending", signatureStatus: "signed" });
    await assert.rejects(() => voidInspection(officer, r5, { reason: "nope" }), (e: unknown) => (e as { code?: string }).code === "QI_RESULT_NOT_VOIDABLE");
    const r6 = await seed({ requestStatus: "completed", resultOutcome: "passed", issuanceStatus: "pending", paid: true });
    await assert.rejects(() => voidInspection(officer, r6, { reason: "nope" }), (e: unknown) => (e as { code?: string }).code === "QI_RESULT_NOT_VOIDABLE");
    console.log("✓ blocked: SD issued / signed / fee paid");

    // 6) no active inspection → 409
    const r7 = await seed({ requestStatus: "waiting_inspection", withInspection: false });
    await assert.rejects(() => voidInspection(officer, r7, { reason: "x reason" }), (e: unknown) => (e as { code?: string }).code === "QI_NO_ACTIVE_INSPECTION");
    console.log("✓ no active inspection → 409");

    // 7) reason required
    const p8 = await seedPlan(1000);
    const r8 = await seed({ requestStatus: "completed", resultOutcome: "passed", issuanceStatus: "pending", reservation: "held", salesPlanId: p8 });
    await assert.rejects(() => voidInspection(officer, r8, { reason: "   " }), (e: unknown) => (e as { code?: string }).code === "QI_REASON_REQUIRED");
    console.log("✓ reason required");

    console.log("\nqi-void-drive: ALL PASSED");
  } finally {
    for (const id of reqIds) {
      await pool.query(`DELETE FROM sales_plan_reservations WHERE request_id=$1`, [id]).catch(() => {});
      await pool.query(`DELETE FROM payment_orders WHERE entity_id=$1`, [id]).catch(() => {});
      await pool.query(`DELETE FROM quality_inspection_requests WHERE id=$1`, [id]).catch(() => {});
    }
    for (const id of planIds) await pool.query(`DELETE FROM quota_sales WHERE id=$1`, [id]).catch(() => {});
    await pool.end();
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("qi-void-drive FAILED:", e);
    process.exit(1);
  },
);
