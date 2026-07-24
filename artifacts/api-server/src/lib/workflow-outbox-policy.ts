/**
 * Outbox retry / dead-letter / stale-lock policy (Phase 0 / Task 0.2).
 *
 * Pure decision logic extracted from the worker so the durability rules —
 * exponential backoff, dead-letter after N attempts, stale-lock recovery — are
 * unit-testable without a DB. The worker (src/lib/workflow-outbox-worker.ts)
 * owns the SQL that enforces single-instance claim (`FOR UPDATE SKIP LOCKED`)
 * and applies these decisions.
 */

/** A job is dead-lettered once this many delivery attempts have failed. */
export const DEAD_LETTER_MAX_ATTEMPTS = 10;

/** Default lease before a locked-but-abandoned job is reclaimable. */
export const DEFAULT_LOCK_LEASE_MS = 5 * 60 * 1000; // 5 min

export interface BackoffOptions {
  /** Delay after the first failed attempt. */
  baseMs?: number;
  /** Multiplier per attempt. */
  factor?: number;
  /** Hard cap so backoff never runs away. */
  maxMs?: number;
  /**
   * Fractional jitter in [0, 1]. 0 (default) is deterministic — required for
   * stable tests; the worker passes a small positive ratio in production to
   * avoid thundering-herd retries. Jitter only ever *reduces* the delay.
   */
  jitterRatio?: number;
  /** Injectable randomness for jitter; defaults to Math.random. */
  random?: () => number;
}

const DEFAULTS = {
  baseMs: 1_000,
  factor: 2,
  maxMs: 5 * 60 * 1_000, // 5 min cap
  jitterRatio: 0,
} as const;

/**
 * Exponential backoff for the Nth attempt (1-based). Attempt 1 → baseMs,
 * attempt 2 → baseMs*factor, … capped at maxMs. Result is an integer ≥ 0.
 */
export function computeBackoffMs(
  attempt: number,
  opts: BackoffOptions = {},
): number {
  const baseMs = opts.baseMs ?? DEFAULTS.baseMs;
  const factor = opts.factor ?? DEFAULTS.factor;
  const maxMs = opts.maxMs ?? DEFAULTS.maxMs;
  const jitterRatio = clamp(opts.jitterRatio ?? DEFAULTS.jitterRatio, 0, 1);
  const random = opts.random ?? Math.random;

  const n = Math.max(1, Math.floor(attempt));
  const raw = baseMs * Math.pow(factor, n - 1);
  const capped = Math.min(maxMs, raw);
  const jitter = jitterRatio > 0 ? capped * jitterRatio * random() : 0;
  return Math.max(0, Math.round(capped - jitter));
}

export interface OutboxRetryDecision {
  attempts: number;
  status: "pending" | "dead_letter";
  availableAt: Date;
  backoffMs: number;
}

/**
 * Decide what happens to a job after a failed delivery. `currentAttempts` is
 * the count BEFORE this failure; the returned `attempts` includes it. Once
 * `attempts` reaches `maxAttempts` the job is dead-lettered and not rescheduled.
 */
export function nextRetry(
  currentAttempts: number,
  now: Date,
  opts: BackoffOptions & { maxAttempts?: number } = {},
): OutboxRetryDecision {
  const maxAttempts = opts.maxAttempts ?? DEAD_LETTER_MAX_ATTEMPTS;
  const attempts = Math.max(0, Math.floor(currentAttempts)) + 1;

  if (attempts >= maxAttempts) {
    return { attempts, status: "dead_letter", availableAt: now, backoffMs: 0 };
  }

  const backoffMs = computeBackoffMs(attempts, opts);
  return {
    attempts,
    status: "pending",
    availableAt: new Date(now.getTime() + backoffMs),
    backoffMs,
  };
}

/**
 * A locked job is reclaimable when its lock is older than the lease — this
 * recovers work abandoned by a crashed/killed worker without double-running a
 * job whose worker is still alive within the lease window.
 */
export function isLockStale(
  lockedAt: Date | null | undefined,
  now: Date,
  leaseMs: number = DEFAULT_LOCK_LEASE_MS,
): boolean {
  if (!lockedAt) return false;
  return now.getTime() - lockedAt.getTime() > leaseMs;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
