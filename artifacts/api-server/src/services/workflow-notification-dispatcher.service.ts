import { pool } from "../db";
import { logger } from "../lib/logger";
import { redactSecrets } from "../lib/workflow-redaction";
import { registerOutboxHandler } from "../lib/workflow-outbox-worker";
import {
  getNotificationTemplate,
  type NotificationTemplate,
} from "./workflow-notification-templates";
import type { WorkflowOutboxJob } from "../db/schema/workflow-runtime";

/**
 * Workflow v2 notification dispatcher (Phase 0 / Task 0.3).
 *
 * Renders a stable-keyed template, drops cross-company recipients, dedupes by
 * (event + aggregate + recipient) via a unique index, and records each
 * notification. Runs as an outbox handler so delivery is durable; a
 * notification failure is ISOLATED and never rolls back the business
 * transaction that produced it. Params are redacted before rendering/persist.
 *
 * The `workflow_notifications` table is created by ensureWorkflowRuntimeSchema
 * (Task 0.2 self-heal) — same runtime foundation.
 */

export interface NotificationRecipient {
  userId: number;
  /** null/undefined = government/no company scope. */
  companyId?: number | null;
  locale?: "lo" | "en";
}

export interface DispatchNotificationInput {
  eventKey: string;
  recipients: NotificationRecipient[];
  params?: Record<string, unknown>;
  aggregateType: string;
  aggregateId: string;
  /** When a company id, company recipients not matching it are dropped. */
  companyScope?: number | null;
}

export interface DispatchResult {
  sent: number;
  deduped: number;
  skipped: number;
}

/** Pure: stable dedupe key — one notification per event+aggregate+recipient. */
export function buildNotificationDedupeKey(
  eventKey: string,
  aggregateType: string,
  aggregateId: string,
  userId: number,
): string {
  return `${eventKey}:${aggregateType}:${aggregateId}:${userId}`;
}

/** Pure: keep the first entry per userId (a recipient can't be notified twice). */
export function dedupeRecipientsByUser(
  recipients: NotificationRecipient[],
): NotificationRecipient[] {
  const seen = new Set<number>();
  const out: NotificationRecipient[] = [];
  for (const r of recipients) {
    if (seen.has(r.userId)) continue;
    seen.add(r.userId);
    out.push(r);
  }
  return out;
}

/**
 * Pure: split recipients by company scope. Government recipients (no companyId)
 * always pass; a company recipient must match the scope. Prevents leaking a
 * company's workflow event to another company.
 */
export function filterRecipientsByScope(
  recipients: NotificationRecipient[],
  companyScope?: number | null,
): { allowed: NotificationRecipient[]; rejected: NotificationRecipient[] } {
  if (companyScope == null) return { allowed: recipients, rejected: [] };
  const allowed: NotificationRecipient[] = [];
  const rejected: NotificationRecipient[] = [];
  for (const r of recipients) {
    if (r.companyId == null || r.companyId === companyScope) allowed.push(r);
    else rejected.push(r);
  }
  return { allowed, rejected };
}

export async function dispatchWorkflowNotification(
  input: DispatchNotificationInput,
): Promise<DispatchResult> {
  const template: NotificationTemplate | undefined = getNotificationTemplate(
    input.eventKey,
  );
  if (!template) {
    logger.warn(
      { eventKey: input.eventKey },
      "[workflow-notifications] unknown event key",
    );
    return { sent: 0, deduped: 0, skipped: input.recipients.length };
  }

  const { allowed, rejected } = filterRecipientsByScope(
    dedupeRecipientsByUser(input.recipients ?? []),
    input.companyScope,
  );
  const safeParams = redactSecrets(input.params ?? {}) as Record<string, unknown>;
  const deepLink = template.deepLink(safeParams);

  let sent = 0;
  let deduped = 0;
  for (const r of allowed) {
    const locale = r.locale ?? "lo";
    const rendered = template.render(safeParams, locale);
    const dedupeKey = buildNotificationDedupeKey(
      input.eventKey,
      input.aggregateType,
      input.aggregateId,
      r.userId,
    );
    try {
      const res = await pool.query(
        `INSERT INTO workflow_notifications
           (event_key, recipient_user_id, aggregate_type, aggregate_id,
            company_id, locale, title, body, deep_link, dedupe_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)
         ON CONFLICT (dedupe_key) DO NOTHING
         RETURNING id`,
        [
          input.eventKey,
          r.userId,
          input.aggregateType,
          input.aggregateId,
          r.companyId ?? null,
          locale,
          rendered.title,
          rendered.body,
          JSON.stringify(deepLink),
          dedupeKey,
        ],
      );
      if (res.rows[0]?.id) sent += 1;
      else deduped += 1;
    } catch (err) {
      // NEVER let a notification failure roll back the business transaction.
      logger.error(
        { err, eventKey: input.eventKey, userId: r.userId },
        "[workflow-notifications] insert failed (isolated)",
      );
    }
  }
  return { sent, deduped, skipped: rejected.length };
}

/** Register the outbox handler so notifications flow through the durable outbox. */
export function registerWorkflowNotificationHandler(): void {
  registerOutboxHandler("workflow_notification", async (job: WorkflowOutboxJob) => {
    await dispatchWorkflowNotification(
      job.payload as unknown as DispatchNotificationInput,
    );
  });
}
