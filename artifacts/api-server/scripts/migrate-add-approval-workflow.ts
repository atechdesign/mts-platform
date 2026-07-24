/**
 * One-off migration: extend quota_plans + quota_sales with approval
 * workflow fields, and create the quota_approval_records audit table.
 *
 * Idempotent — uses ADD COLUMN IF NOT EXISTS + CREATE TABLE IF NOT EXISTS,
 * and seeds approvalStatus='approved' for existing rows so the current
 * data continues to behave as "already approved" allocations.
 *
 * Run: tsx --env-file=.env scripts/migrate-add-approval-workflow.ts
 */
import { pool } from "../src/db";

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // ── quota_plans extensions ──────────────────────────────────────
    await client.query(`
      ALTER TABLE quota_plans
        ADD COLUMN IF NOT EXISTS approval_status      TEXT DEFAULT 'approved',
        ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS submitted_at         TIMESTAMP,
        ADD COLUMN IF NOT EXISTS workflow_id          INTEGER,
        ADD COLUMN IF NOT EXISTS current_step         INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS approved_by_user_id  INTEGER,
        ADD COLUMN IF NOT EXISTS approved_at          TIMESTAMP,
        ADD COLUMN IF NOT EXISTS rejection_reason     TEXT
    `);

    // Seed existing rows so legacy data keeps showing as "approved"
    await client.query(`
      UPDATE quota_plans
         SET approval_status = 'approved'
       WHERE approval_status IS NULL
    `);

    await client.query(`CREATE INDEX IF NOT EXISTS idx_qp_approval_status ON quota_plans (approval_status)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_qp_submitted_by    ON quota_plans (submitted_by_user_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_qp_workflow        ON quota_plans (workflow_id)`);

    // ── quota_sales extensions ──────────────────────────────────────
    await client.query(`
      ALTER TABLE quota_sales
        ADD COLUMN IF NOT EXISTS approval_status      TEXT DEFAULT 'approved',
        ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS submitted_at         TIMESTAMP,
        ADD COLUMN IF NOT EXISTS workflow_id          INTEGER,
        ADD COLUMN IF NOT EXISTS current_step         INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS approved_by_user_id  INTEGER,
        ADD COLUMN IF NOT EXISTS approved_at          TIMESTAMP,
        ADD COLUMN IF NOT EXISTS rejection_reason     TEXT
    `);

    await client.query(`
      UPDATE quota_sales
         SET approval_status = 'approved'
       WHERE approval_status IS NULL
    `);

    await client.query(`CREATE INDEX IF NOT EXISTS idx_qs_approval_status ON quota_sales (approval_status)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_qs_submitted_by    ON quota_sales (submitted_by_user_id)`);

    // ── quota_approval_records table ────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS quota_approval_records (
        id           SERIAL PRIMARY KEY,
        record_type  TEXT NOT NULL,
        record_id    INTEGER NOT NULL,
        workflow_id  INTEGER,
        step_index   INTEGER NOT NULL DEFAULT 0,
        step_name    TEXT,
        action       TEXT NOT NULL,
        actor_user_id INTEGER,
        actor_role   TEXT,
        actor_name   TEXT,
        comment      TEXT,
        created_at   TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(`CREATE INDEX IF NOT EXISTS idx_qar_record   ON quota_approval_records (record_type, record_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_qar_workflow ON quota_approval_records (workflow_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_qar_actor    ON quota_approval_records (actor_user_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_qar_created  ON quota_approval_records (created_at)`);

    await client.query("COMMIT");
    console.log(
      "[migrate-add-approval-workflow] OK — columns added, indexes created, legacy rows tagged 'approved'",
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
  console.error("[migrate-add-approval-workflow] FAILED:", e);
  process.exit(1);
});
