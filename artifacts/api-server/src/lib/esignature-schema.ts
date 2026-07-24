import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the e-signature approval feature.
 *
 * Follows the same hand-written-idempotent-SQL + runtime self-heal idiom as
 * ensureWorkflowLineageSchema (src/lib/workflow-schema.ts): this repo applies
 * schema changes with `ADD COLUMN / CREATE TABLE IF NOT EXISTS` on boot so a
 * cold/un-migrated DB heals itself and `db.select()` never 500s on a missing
 * column. Each statement group is wrapped so a single failure never aborts boot.
 *
 * Heals:
 *   - system_users signature/stamp columns (base64 data URLs, like profile_image)
 *   - approval_otp_challenges table + its binding index
 *   - permit_requests.e_signature jsonb (permit-side approval snapshot)
 */
let ready: Promise<void> | null = null;

export function ensureESignatureSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[esignature-schema] ${label} failed (soft)`);
      }
    };

    await run(
      "system_users.signature",
      `ALTER TABLE system_users
         ADD COLUMN IF NOT EXISTS signature_image text,
         ADD COLUMN IF NOT EXISTS signature_kind text,
         ADD COLUMN IF NOT EXISTS stamp_image text,
         ADD COLUMN IF NOT EXISTS signature_updated_at timestamptz`,
    );

    await run(
      "approval_otp_challenges",
      `CREATE TABLE IF NOT EXISTS approval_otp_challenges (
         id serial PRIMARY KEY,
         approver_user_id integer NOT NULL,
         doc_type text NOT NULL,
         entity_id text NOT NULL,
         step_index integer NOT NULL DEFAULT 0,
         channel text NOT NULL,
         contact text NOT NULL,
         code_hash text NOT NULL,
         expires_at timestamptz NOT NULL,
         consumed_at timestamptz,
         attempts integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
    );

    await run(
      "idx_aoc_binding",
      `CREATE INDEX IF NOT EXISTS idx_aoc_binding
         ON approval_otp_challenges (approver_user_id, doc_type, entity_id, step_index)`,
    );

    await run(
      "permit_requests.e_signature",
      `ALTER TABLE permit_requests
         ADD COLUMN IF NOT EXISTS e_signature jsonb`,
    );

    await run(
      "quota_approval_records.e_signature",
      `ALTER TABLE quota_approval_records
         ADD COLUMN IF NOT EXISTS e_signature jsonb`,
    );

    logger.info(
      "[esignature-schema] signature columns + approval_otp_challenges ensured",
    );
  })().catch((err) => {
    ready = null;
    logger.warn(
      { err },
      "[esignature-schema] ensureESignatureSchema failed (soft)",
    );
  });
  return ready;
}
