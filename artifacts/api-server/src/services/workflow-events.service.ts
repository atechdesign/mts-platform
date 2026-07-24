import type { Pool, PoolClient } from "pg";
import { and, asc, eq } from "drizzle-orm";
import { db, pool } from "../db";
import { redactSecrets } from "../lib/workflow-redaction";
import {
  workflowEventsTable,
  type WorkflowEvent,
} from "../db/schema/workflow-runtime";

type Queryable = Pick<Pool | PoolClient, "query">;

export interface AppendWorkflowEventInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  actorType?: "user" | "system" | "provider";
  actorUserId?: number | null;
  actorRole?: string | null;
  comment?: string | null;
  metadata?: Record<string, unknown>;
  /** When set, a repeated append with the same key is a no-op (deduped). */
  idempotencyKey?: string | null;
}

export interface AppendWorkflowEventResult {
  id: string;
  deduped: boolean;
}

/**
 * Append an immutable workflow event. Pass `client` to enlist in the caller's
 * transaction so the event and the state change it records commit together.
 * With an idempotencyKey a duplicate append returns the existing row id and
 * deduped=true — safe under retry/replay. Metadata is redacted before persist.
 */
export async function appendWorkflowEvent(
  input: AppendWorkflowEventInput,
  client?: Queryable,
): Promise<AppendWorkflowEventResult> {
  const runner: Queryable = client ?? pool;
  const metadata = JSON.stringify(redactSecrets(input.metadata ?? {}));
  const actorType = input.actorType ?? "user";

  if (input.idempotencyKey) {
    const inserted = await runner.query(
      `INSERT INTO workflow_events
         (aggregate_type, aggregate_id, event_type, from_status, to_status,
          actor_type, actor_user_id, actor_role, comment, metadata, idempotency_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)
       ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL
       DO NOTHING
       RETURNING id`,
      [
        input.aggregateType,
        input.aggregateId,
        input.eventType,
        input.fromStatus ?? null,
        input.toStatus ?? null,
        actorType,
        input.actorUserId ?? null,
        input.actorRole ?? null,
        input.comment ?? null,
        metadata,
        input.idempotencyKey,
      ],
    );
    if (inserted.rows[0]?.id) {
      return { id: inserted.rows[0].id as string, deduped: false };
    }
    const existing = await runner.query(
      `SELECT id FROM workflow_events WHERE idempotency_key = $1 LIMIT 1`,
      [input.idempotencyKey],
    );
    return { id: existing.rows[0].id as string, deduped: true };
  }

  const res = await runner.query(
    `INSERT INTO workflow_events
       (aggregate_type, aggregate_id, event_type, from_status, to_status,
        actor_type, actor_user_id, actor_role, comment, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)
     RETURNING id`,
    [
      input.aggregateType,
      input.aggregateId,
      input.eventType,
      input.fromStatus ?? null,
      input.toStatus ?? null,
      actorType,
      input.actorUserId ?? null,
      input.actorRole ?? null,
      input.comment ?? null,
      metadata,
    ],
  );
  return { id: res.rows[0].id as string, deduped: false };
}

/** Ordered, immutable event history for one aggregate (projection source). */
export async function listWorkflowEvents(
  aggregateType: string,
  aggregateId: string,
): Promise<WorkflowEvent[]> {
  return db
    .select()
    .from(workflowEventsTable)
    .where(
      and(
        eq(workflowEventsTable.aggregateType, aggregateType),
        eq(workflowEventsTable.aggregateId, aggregateId),
      ),
    )
    .orderBy(asc(workflowEventsTable.occurredAt), asc(workflowEventsTable.createdAt));
}
