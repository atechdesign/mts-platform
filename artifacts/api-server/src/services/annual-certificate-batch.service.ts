import type { Pool, PoolClient } from "pg";
import { enqueueOutbox, resetOutboxToPendingByEventKey } from "./workflow-outbox.service";

type Queryable = Pick<Pool | PoolClient, "query">;

/**
 * Safe batch auto-sign / certificate-issuance RETRY operations (Task 1.7).
 *
 * This is NOT bulk business approval. Each item independently re-checks the same
 * gates the single-issuance path enforces (approved review + verified paid child
 * + not-already-issued + optimistic version + cohort) and then only ever RE-QUEUES
 * the deterministic `annual:<id>:certificate` outbox job. The worker's
 * `issueAnnualPlanCertificate` stays the final authority (it re-verifies signer +
 * approved + paid), so the batch can never set approved/paid/signed, replace a
 * human OTP, or issue an unsigned certificate. It is per-item (never all-or-
 * nothing) and idempotent: a duplicate item / re-run reuses the same outbox job
 * and never mints a second certificate, signature or document number.
 */

export const MAX_CERT_BATCH = 100;

export type BatchItemStatus = "accepted" | "already_issued" | "blocked" | "failed";

export interface BatchItemInput {
  applicationId: string;
  expectedVersion?: number;
  idempotencyKey?: string;
}

export interface BatchItemResult {
  applicationId: string;
  status: BatchItemStatus;
  reason?: string;
}

export class BatchTooLargeError extends Error {
  code = "VALIDATION_ERROR";
  status = 400;
  constructor() {
    super(`A batch may contain at most ${MAX_CERT_BATCH} items`);
  }
}

interface AppEligibilityRow {
  exists: boolean;
  companyId: number | null;
  reviewStatus: string | null;
  lockVersion: number | null;
  paymentStatus: string | null;
  certStatus: string | null;
}

export type Eligibility =
  | { kind: "already_issued" }
  | { kind: "blocked"; reason: string }
  | { kind: "eligible" };

/**
 * Pure eligibility decision for one application. Mirrors the single-issuance
 * gates so the batch can never enqueue something that would bypass them.
 */
export function classifyEligibility(
  row: AppEligibilityRow,
  expectedVersion?: number,
): Eligibility {
  if (!row.exists) return { kind: "blocked", reason: "not_found" };
  if (row.certStatus === "issued") return { kind: "already_issued" };
  if (row.reviewStatus !== "approved") return { kind: "blocked", reason: "not_approved" };
  if (row.paymentStatus !== "paid") return { kind: "blocked", reason: "not_paid" };
  if (expectedVersion != null && row.lockVersion !== expectedVersion) {
    return { kind: "blocked", reason: "stale_version" };
  }
  return { kind: "eligible" };
}

async function loadEligibilityRow(
  runner: Queryable,
  applicationId: string,
): Promise<AppEligibilityRow> {
  if (!/^[0-9a-fA-F-]{36}$/.test(applicationId)) {
    return { exists: false, companyId: null, reviewStatus: null, lockVersion: null, paymentStatus: null, certStatus: null };
  }
  const res = await runner.query(
    `SELECT a.company_id, a.review_status, a.lock_version,
            p.status AS payment_status, c.status AS cert_status
       FROM annual_plan_applications a
       LEFT JOIN payment_orders p ON p.id = a.current_payment_order_id
       LEFT JOIN annual_plan_certificates c ON c.application_id = a.id
      WHERE a.id = $1 AND a.deleted_at IS NULL`,
    [applicationId],
  );
  const r = res.rows[0];
  if (!r) {
    return { exists: false, companyId: null, reviewStatus: null, lockVersion: null, paymentStatus: null, certStatus: null };
  }
  return {
    exists: true,
    companyId: r.company_id ?? null,
    reviewStatus: r.review_status ?? null,
    lockVersion: r.lock_version ?? null,
    paymentStatus: r.payment_status ?? null,
    certStatus: r.cert_status ?? null,
  };
}

export interface BatchOptions {
  // Cohort guard (canary rollout): return false to block an application whose
  // company is outside the enabled cohort. Omitted → all cohorts allowed.
  isCohortEnabled?: (companyId: number | null) => Promise<boolean> | boolean;
}

/**
 * Process a retry batch. Each item is independent — a blocked/failed item never
 * aborts the others, and the returned array is 1:1 with the input (duplicate
 * ids simply converge on the same idempotent outcome).
 */
export async function retryCertificateBatch(
  runner: Queryable,
  items: BatchItemInput[],
  opts: BatchOptions = {},
): Promise<BatchItemResult[]> {
  if (items.length > MAX_CERT_BATCH) throw new BatchTooLargeError();

  const results: BatchItemResult[] = [];
  for (const item of items) {
    try {
      const row = await loadEligibilityRow(runner, item.applicationId);
      const decision = classifyEligibility(row, item.expectedVersion);

      if (decision.kind === "already_issued") {
        results.push({ applicationId: item.applicationId, status: "already_issued" });
        continue;
      }
      if (decision.kind === "blocked") {
        results.push({ applicationId: item.applicationId, status: "blocked", reason: decision.reason });
        continue;
      }
      // Cohort guard (never bypasses the worker; just narrows scope).
      if (opts.isCohortEnabled) {
        const allowed = await opts.isCohortEnabled(row.companyId);
        if (!allowed) {
          results.push({ applicationId: item.applicationId, status: "blocked", reason: "cohort_disabled" });
          continue;
        }
      }

      // Re-queue the deterministic certificate job. Enqueue-if-absent (dedup by
      // event_key), else reset a failed/dead-lettered job back to pending.
      const eventKey = `annual:${item.applicationId}:certificate`;
      const enq = await enqueueOutbox(
        {
          eventKey,
          eventType: "annual_plan_certificate",
          aggregateType: "annual_plan_application",
          aggregateId: item.applicationId,
        },
        runner,
      );
      if (!enq.deduped) {
        results.push({ applicationId: item.applicationId, status: "accepted", reason: "enqueued" });
      } else {
        const reset = await resetOutboxToPendingByEventKey(eventKey, runner);
        results.push({
          applicationId: item.applicationId,
          status: "accepted",
          reason: reset === "reset" ? "retried" : "already_queued",
        });
      }
    } catch {
      // Never leak a raw DB error; keep the batch going.
      results.push({ applicationId: item.applicationId, status: "failed", reason: "internal_error" });
    }
  }
  return results;
}
