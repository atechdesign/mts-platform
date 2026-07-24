/**
 * Flow 06 (export checkpoint) END-TO-END integration harness — Phase 13.
 *
 *   MTS_E2E_SCRATCH_DB_URL=postgresql://postgres@127.0.0.1:5432/mts_wf_verify \
 *     node --import tsx scripts/flow06-e2e.ts       (pnpm flow06:e2e)
 *
 * Proves the officer journey composes end-to-end:
 *   assign officer → arrival(assignment-gated) → inspect FAIL → held
 *   → reinspect PASS → export_cleared → exit → export_exited (ZERO stockyard)
 * plus the scope guards (unassigned refused, wrong checkpoint refused).
 *
 * SAFETY: refuses a prod target (mts_prod_db / :5555); scratch DB only.
 */

const SCRATCH = process.env.MTS_E2E_SCRATCH_DB_URL ?? "postgresql://postgres@127.0.0.1:5432/mts_wf_verify";
if (/mts_prod_db|:5555/.test(SCRATCH)) {
  console.error("REFUSING to run: the E2E target looks like production.");
  process.exit(2);
}
process.env.DATABASE_URL = SCRATCH;

const { pool } = await import("../src/db");
const { ensureWorkflowRuntimeSchema } = await import("../src/lib/workflow-runtime-schema");
const { ensureCheckpointClearanceSchema } = await import("../src/lib/checkpoint-clearance-schema");
const asg = await import("../src/services/flow06/checkpoint-assignment.service");
const clr = await import("../src/services/flow06/checkpoint-clearance.service");

let failures = 0;
const check = (cond: boolean, msg: string) => {
  if (cond) console.log("  ✓ " + msg);
  else { console.error("  ✗ " + msg); failures++; }
};
const officer = { id: 42, role: "checkpoint_officer" };
const other = { id: 43, role: "checkpoint_officer" };
const stranger = { id: 99, role: "checkpoint_officer" };
const admin = { id: 1, role: "admin" };
const CP = "CP-EXPORT";
const MAN = "MNF-E2E-1";

for (const t of ["checkpoint_clearances", "checkpoint_officer_assignments", "checkpoint_clearance_events", "checkpoint_inspections", "checkpoint_checklist_templates", "checkpoint_inspection_items", "transport_manifests"]) {
  await pool.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
}
await pool.query(`CREATE TABLE transport_manifests (id text PRIMARY KEY, plate text, checkpoint_id text, status text)`);
await pool.query(`INSERT INTO transport_manifests (id, plate, checkpoint_id, status) VALUES ('${MAN}','ABC 1','${CP}','in_transit')`);
await ensureWorkflowRuntimeSchema();
await ensureCheckpointClearanceSchema();
await asg.createAssignment({ officerUserId: 42, checkpointId: CP }, admin);
await asg.createAssignment({ officerUserId: 43, checkpointId: "CP-OTHER" }, admin);
await pool.query(
  `INSERT INTO checkpoint_checklist_templates (id, name_lao, name_en, version, checkpoint_code, is_active, is_default, items)
     VALUES ('tpl_e2e','ດ່ານ','Export',1,$1,true,false,$2::jsonb)`,
  [CP, JSON.stringify([
    { key: "qr_valid", labelLao: "QR", inputType: "pass_fail", required: true, blocksClearanceOnFail: true },
    { key: "weight_ok", labelLao: "ນ້ຳໜັກ", inputType: "pass_fail", required: true, blocksClearanceOnFail: true },
  ])],
);

console.log("\n━━ Flow 06 officer journey ━━");
// Scope guards.
let una = "";
try { await clr.recordArrival(MAN, CP, stranger, { idempotencyKey: "k" }); } catch (e: any) { una = e.code; }
check(una === "CHECKPOINT_ASSIGNMENT_REQUIRED", "unassigned officer refused at arrival");

const arr = await clr.recordArrival(MAN, CP, officer, { idempotencyKey: "arr-1" });
check(arr.status === "arrived", "assigned officer records arrival");

let mism = "";
try { await clr.submitInspection(MAN, other, { checkpointId: "CP-OTHER", answers: {}, idempotencyKey: "x" }); } catch (e: any) { mism = e.code; }
check(mism === "CHECKPOINT_MISMATCH", "officer at a different checkpoint is refused (cross-checkpoint guard)");

// Inspect FAIL (blocking item fails with evidence) → held.
const held = await clr.submitInspection(MAN, officer, {
  checkpointId: CP,
  answers: { qr_valid: { result: "pass" }, weight_ok: { result: "fail", notes: "overweight" } },
  idempotencyKey: "insp-1",
});
check(held.status === "held", "blocking fail → held (immutable attempt #1)");

// Reinspect PASS → export_cleared.
const cleared = await clr.submitInspection(MAN, officer, {
  checkpointId: CP,
  answers: { qr_valid: { result: "pass" }, weight_ok: { result: "pass" } },
  idempotencyKey: "insp-2",
});
check(cleared.status === "export_cleared", "reinspection PASS → export_cleared");
const attempts = (await pool.query(`SELECT COUNT(*) c FROM checkpoint_inspections WHERE manifest_id=$1`, [MAN])).rows[0].c;
check(Number(attempts) === 2, "two immutable inspection attempts recorded (fail then pass)");

// Exit → export_exited, ZERO stockyard.
const beforeStatus = (await pool.query(`SELECT status FROM transport_manifests WHERE id=$1`, [MAN])).rows[0].status;
const exited = await clr.recordExit(MAN, CP, officer, { idempotencyKey: "exit-1" });
check(exited.status === "export_exited", "cleared clearance → export_exited");
const afterStatus = (await pool.query(`SELECT status FROM transport_manifests WHERE id=$1`, [MAN])).rows[0].status;
check(afterStatus === beforeStatus && afterStatus === "in_transit", "manifest status UNTOUCHED (zero stockyard side-effect)");

// Officer inbox reflects the journey.
const inbox = await clr.getCheckpointInbox(officer);
check(inbox.clearances.length === 1 && inbox.clearances[0].status === "export_exited", "officer inbox shows the exited clearance");

console.log(failures === 0 ? "\n✅ Flow 06 E2E PASSED (officer journey composes end-to-end)" : `\n❌ Flow 06 E2E FAILED (${failures} checks)`);
process.exit(failures === 0 ? 0 : 1);
