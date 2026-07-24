import os from "node:os";
import type { PoolClient } from "pg";
import { pool } from "../db";
import { logger } from "./logger";
import { redactErrorMessage } from "./workflow-redaction";
import {
  claimOutboxBatch,
  deferOutboxJob,
  markOutboxCompleted,
  markOutboxFailed,
} from "../services/workflow-outbox.service";
import type { WorkflowOutboxJob } from "../db/schema/workflow-runtime";

/**
 * Durable outbox worker (Phase 0 / Task 0.2).
 *
 * Polls `workflow_outbox`, dispatches each due job to its registered handler,
 * and applies the completion / backoff-retry / dead-letter policy. Two layers
 * keep it safe under multiple API instances:
 *   1. a session-level advisory lock (`pg_try_advisory_lock`) elects a single
 *      primary loop cluster-wide, so we don't poll from every instance; and
 *   2. `claimOutboxBatch` uses `FOR UPDATE SKIP LOCKED`, so even accidental
 *      concurrent loops never process the same row twice.
 *
 * Handlers are registered by downstream phases; Phase 0 ships none, so the
 * worker idles harmlessly (jobs with no handler are deferred, never
 * dead-lettered). Disabled entirely with `WORKFLOW_OUTBOX_ENABLED=false`.
 */

export type OutboxHandler = (job: WorkflowOutboxJob) => Promise<void>;

// Fixed key for the single-instance advisory lock ("MTS workflow outbox").
const OUTBOX_ADVISORY_LOCK_KEY = 8531001;
const POLL_INTERVAL_MS = Number(process.env.WORKFLOW_OUTBOX_POLL_MS ?? 5000);
const BATCH_SIZE = Number(process.env.WORKFLOW_OUTBOX_BATCH ?? 10);
const NO_HANDLER_DEFER_MS = 60_000;

const WORKER_ID = `${os.hostname()}:${process.pid}`;
const handlers = new Map<string, OutboxHandler>();

let timer: ReturnType<typeof setInterval> | null = null;
let lockClient: PoolClient | null = null;
let ticking = false;

/** Register the handler for an outbox event type (downstream phases call this). */
export function registerOutboxHandler(
  eventType: string,
  handler: OutboxHandler,
): void {
  if (handlers.has(eventType)) {
    logger.warn({ eventType }, "[workflow-outbox] handler override");
  }
  handlers.set(eventType, handler);
}

/** Test/ops helper — drop all registered handlers. */
export function clearOutboxHandlers(): void {
  handlers.clear();
}

/** Worker runs unless explicitly disabled — infra flag, not a business flag. */
export function outboxWorkerEnabled(): boolean {
  return process.env.WORKFLOW_OUTBOX_ENABLED !== "false";
}

async function acquirePrimaryLock(): Promise<boolean> {
  const client = await pool.connect();
  try {
    const res = await client.query(
      `SELECT pg_try_advisory_lock($1) AS locked`,
      [OUTBOX_ADVISORY_LOCK_KEY],
    );
    if (res.rows[0]?.locked) {
      lockClient = client; // hold the connection so the session lock persists
      return true;
    }
    client.release();
    return false;
  } catch (err) {
    client.release();
    logger.warn({ err }, "[workflow-outbox] advisory lock attempt failed");
    return false;
  }
}

/**
 * Process one batch: claim due jobs, dispatch to handlers, and record the
 * outcome. Exported so ops/tests can drive a single deterministic tick.
 */
export async function processOutboxOnce(): Promise<{
  processed: number;
  failed: number;
  deferred: number;
}> {
  const jobs = await claimOutboxBatch(WORKER_ID, BATCH_SIZE);
  let processed = 0;
  let failed = 0;
  let deferred = 0;

  for (const job of jobs) {
    const handler = handlers.get(job.eventType);
    if (!handler) {
      await deferOutboxJob(job.id, NO_HANDLER_DEFER_MS);
      deferred += 1;
      logger.warn(
        { eventType: job.eventType, id: job.id },
        "[workflow-outbox] no handler registered; deferred",
      );
      continue;
    }
    try {
      await handler(job);
      await markOutboxCompleted(job.id);
      processed += 1;
    } catch (err) {
      const decision = await markOutboxFailed(
        { id: job.id, attempts: job.attempts },
        err,
      );
      failed += 1;
      logger.error(
        {
          id: job.id,
          eventType: job.eventType,
          attempts: decision.attempts,
          status: decision.status,
          err: redactErrorMessage(err),
        },
        "[workflow-outbox] job failed",
      );
    }
  }
  return { processed, failed, deferred };
}

async function tick(): Promise<void> {
  if (ticking) return; // never overlap ticks
  ticking = true;
  try {
    if (!lockClient) {
      const acquired = await acquirePrimaryLock();
      if (!acquired) return; // another instance is primary this round
    }
    await processOutboxOnce();
  } catch (err) {
    logger.error({ err }, "[workflow-outbox] tick error");
  } finally {
    ticking = false;
  }
}

/**
 * Start the poll loop after `app.listen`. Non-blocking: readiness never waits on
 * it, and `unref()` keeps it from holding the event loop open on its own.
 */
export function startWorkflowOutboxWorker(): void {
  if (timer) return;
  if (!outboxWorkerEnabled()) {
    logger.info(
      "[workflow-outbox] worker disabled (WORKFLOW_OUTBOX_ENABLED=false)",
    );
    return;
  }
  logger.info(
    { workerId: WORKER_ID, pollMs: POLL_INTERVAL_MS },
    "[workflow-outbox] worker starting",
  );
  timer = setInterval(() => {
    void tick();
  }, POLL_INTERVAL_MS);
  if (typeof timer.unref === "function") timer.unref();
}

/** Stop the loop and release the advisory lock (graceful shutdown / tests). */
export async function stopWorkflowOutboxWorker(): Promise<void> {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  if (lockClient) {
    try {
      await lockClient.query(`SELECT pg_advisory_unlock($1)`, [
        OUTBOX_ADVISORY_LOCK_KEY,
      ]);
    } catch (err) {
      logger.warn({ err }, "[workflow-outbox] advisory unlock failed");
    } finally {
      lockClient.release();
      lockClient = null;
    }
  }
}
