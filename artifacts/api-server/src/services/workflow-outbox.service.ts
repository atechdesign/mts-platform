import type { Pool, PoolClient } from "pg";
import { asc, inArray } from "drizzle-orm";
import { db, pool } from "../db";
import { redactSecrets, redactErrorMessage } from "../lib/workflow-redaction";
import {
  nextRetry,
  DEFAULT_LOCK_LEASE_MS,
  type BackoffOptions,
  type OutboxRetryDecision,
} from "../lib/workflow-outbox-policy";
import {
  workflowOutboxTable,
  type WorkflowOutboxJob,
} from "../db/schema/workflow-runtime";

type Queryable = Pick<Pool | PoolClient, "query">;

export interface EnqueueOutboxInput {
  /** Business dedupe key — enqueueing the same effect twice is a no-op. */
  eventKey: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload?: Record<string, unknown>;
  availableAt?: Date | null;
}

export interface EnqueueOutboxResult {
  id: string;
  deduped: boolean;
}

/**
 * Enqueue a durable side effect. Call with the SAME `client` as the business
 * transaction that produced it (transactional outbox) so the job is only
 * visible if the state change committed. Payload is redacted before persist.
 */
export async function enqueueOutbox(
  input: EnqueueOutboxInput,
  client?: Queryable,
): Promise<EnqueueOutboxResult> {
  const runner: Queryable = client ?? pool;
  const payload = JSON.stringify(redactSecrets(input.payload ?? {}));

  const inserted = await runner.query(
    `INSERT INTO workflow_outbox
       (event_key, event_type, aggregate_type, aggregate_id, payload, available_at)
     VALUES ($1,$2,$3,$4,$5::jsonb, COALESCE($6::timestamptz, now()))
     ON CONFLICT (event_key) DO NOTHING
     RETURNING id`,
    [
      input.eventKey,
      input.eventType,
      input.aggregateType,
      input.aggregateId,
      payload,
      input.availableAt ? input.availableAt.toISOString() : null,
    ],
  );
  if (inserted.rows[0]?.id) {
    return { id: inserted.rows[0].id as string, deduped: false };
  }
  const existing = await runner.query(
    `SELECT id FROM workflow_outbox WHERE event_key = $1 LIMIT 1`,
    [input.eventKey],
  );
  return { id: existing.rows[0].id as string, deduped: true };
}

/**
 * Atomically claim up to `limit` due jobs for one worker instance. Uses
 * `FOR UPDATE SKIP LOCKED` so concurrent workers never grab the same row, and
 * reclaims jobs stuck in `processing` past the lease (crashed-worker recovery).
 * Claimed rows are flipped to `processing` and stamped with the worker id.
 */
export async function claimOutboxBatch(
  workerId: string,
  limit = 10,
  leaseMs: number = DEFAULT_LOCK_LEASE_MS,
): Promise<WorkflowOutboxJob[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const claimed = await client.query(
      `SELECT id FROM workflow_outbox
        WHERE (status = 'pending' AND available_at <= now())
           OR (status = 'processing' AND locked_at IS NOT NULL
               AND locked_at < now() - ($2 || ' milliseconds')::interval)
        ORDER BY available_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT $1`,
      [limit, String(leaseMs)],
    );
    const ids = claimed.rows.map((r) => r.id as string);
    if (ids.length === 0) {
      await client.query("COMMIT");
      return [];
    }
    await client.query(
      `UPDATE workflow_outbox
          SET status = 'processing', locked_at = now(), locked_by = $2, updated_at = now()
        WHERE id = ANY($1::uuid[])`,
      [ids, workerId],
    );
    await client.query("COMMIT");
    return db
      .select()
      .from(workflowOutboxTable)
      .where(inArray(workflowOutboxTable.id, ids))
      .orderBy(asc(workflowOutboxTable.availableAt));
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Mark a job done. Pass `client` to commit with the effect's own transaction. */
export async function markOutboxCompleted(
  id: string,
  client?: Queryable,
): Promise<void> {
  const runner: Queryable = client ?? pool;
  await runner.query(
    `UPDATE workflow_outbox
        SET status = 'completed', completed_at = now(),
            locked_at = null, locked_by = null, last_error = null, updated_at = now()
      WHERE id = $1`,
    [id],
  );
}

/**
 * Record a failed delivery: apply exponential backoff and dead-letter after the
 * attempt cap (via the pure {@link nextRetry} policy). The error is redacted
 * before it lands in `last_error`. Returns the retry decision for logging/tests.
 */
export async function markOutboxFailed(
  job: { id: string; attempts: number },
  error: unknown,
  opts: BackoffOptions & { maxAttempts?: number } = {},
  now: Date = new Date(),
): Promise<OutboxRetryDecision> {
  const decision = nextRetry(job.attempts, now, opts);
  const lastError = redactErrorMessage(error).slice(0, 2000);
  await pool.query(
    `UPDATE workflow_outbox
        SET status = $2, attempts = $3, available_at = $4::timestamptz,
            last_error = $5, locked_at = null, locked_by = null, updated_at = now()
      WHERE id = $1`,
    [
      job.id,
      decision.status,
      decision.attempts,
      decision.availableAt.toISOString(),
      lastError,
    ],
  );
  return decision;
}

/** Release jobs abandoned in `processing` past the lease back to `pending`. */
export async function recoverStaleOutboxLocks(
  leaseMs: number = DEFAULT_LOCK_LEASE_MS,
): Promise<number> {
  const res = await pool.query(
    `UPDATE workflow_outbox
        SET status = 'pending', locked_at = null, locked_by = null, updated_at = now()
      WHERE status = 'processing' AND locked_at IS NOT NULL
        AND locked_at < now() - ($1 || ' milliseconds')::interval`,
    [String(leaseMs)],
  );
  return res.rowCount ?? 0;
}

/**
 * Push a claimed job back to `pending` with a delay WITHOUT counting a failed
 * attempt — used when no handler is registered for the event type yet (e.g. a
 * job enqueued before its handler is deployed). It must not consume the
 * dead-letter budget, so this is deliberately separate from markOutboxFailed.
 */
export async function deferOutboxJob(
  id: string,
  delayMs: number,
): Promise<void> {
  await pool.query(
    `UPDATE workflow_outbox
        SET status = 'pending', locked_at = null, locked_by = null,
            available_at = now() + ($2 || ' milliseconds')::interval, updated_at = now()
      WHERE id = $1`,
    [id, String(delayMs)],
  );
}

/**
 * Manually re-queue a failed/dead-letter/stuck job (ops action). Resets the
 * attempt budget so a manually-intervened job gets a fresh set of retries.
 * Returns false when the id doesn't exist or isn't in a retryable state — this
 * only re-queues delivery; it never changes a business decision.
 */
export async function retryOutboxJob(id: string): Promise<boolean> {
  const res = await pool.query(
    `UPDATE workflow_outbox
        SET status = 'pending', attempts = 0, available_at = now(),
            locked_at = null, locked_by = null, updated_at = now()
      WHERE id = $1 AND status IN ('dead_letter', 'failed', 'processing')`,
    [id],
  );
  return (res.rowCount ?? 0) > 0;
}

/**
 * Reset a job identified by its deterministic `event_key` back to pending so the
 * worker re-processes it (used by safe automation-retry batches — Task 1.7). Only
 * a dead-lettered/failed/stuck-processing job is reset; a pending/processing job
 * is left as-is (`already_active`) and a missing key is `absent`. Accepts a
 * runner so a caller can scope it to one transaction/test.
 */
export async function resetOutboxToPendingByEventKey(
  eventKey: string,
  runner: Queryable = pool,
): Promise<"reset" | "already_active" | "absent"> {
  const upd = await runner.query(
    `UPDATE workflow_outbox
        SET status = 'pending', attempts = 0, available_at = now(),
            locked_at = null, locked_by = null, updated_at = now()
      WHERE event_key = $1 AND status IN ('dead_letter', 'failed', 'processing')
      RETURNING id`,
    [eventKey],
  );
  if ((upd.rowCount ?? 0) > 0) return "reset";
  const found = await runner.query(
    `SELECT 1 FROM workflow_outbox WHERE event_key = $1 LIMIT 1`,
    [eventKey],
  );
  return (found.rowCount ?? 0) > 0 ? "already_active" : "absent";
}

/** Count of jobs by status — backs the ops outbox summary endpoint. */
export async function getOutboxSummary(): Promise<Record<string, number>> {
  const res = await pool.query(
    `SELECT status, count(*)::int AS n FROM workflow_outbox GROUP BY status`,
  );
  const out: Record<string, number> = {};
  for (const row of res.rows) out[row.status as string] = row.n as number;
  return out;
}
