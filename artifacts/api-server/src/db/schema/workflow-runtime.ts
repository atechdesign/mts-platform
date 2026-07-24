import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * Shared workflow runtime foundation (Workflow v2 — Phase 0 / Task 0.2).
 *
 * Six greenfield, additive tables that every later flow (Annual Plan,
 * Quality Inspection, Movement Case) builds on:
 *   - workflow_events        append-only transition log (audit + projection source)
 *   - workflow_outbox        transactional outbox for durable side effects
 *   - payment_orders         provider-agnostic payment order aggregate
 *   - payment_order_events   append-only callback/poll/reversal/refund evidence
 *   - document_sequences     concurrency-safe per-type/year document numbering
 *   - workflow_attachments   private, hash-verified attachment registry (no public URL)
 *
 * Timestamps are TIMESTAMP WITH TIME ZONE per the Workflow v2 Global
 * Constraints (payment/event ordering must be timezone-safe). New UUIDs use
 * defaultRandom(); foreign keys to legacy integer/text tables intentionally
 * keep their legacy type and are therefore modelled as plain columns here.
 *
 * NOTE: the authoritative DDL that runs on boot is the idempotent self-heal in
 * src/lib/workflow-runtime-schema.ts (mirroring drizzle/0024_workflow_runtime_foundation.sql).
 * This Drizzle schema is the source of truth for query types + drizzle-zod and
 * MUST stay column-for-column and index-for-index consistent with that SQL.
 */

const tz = { withTimezone: true, mode: "string" } as const;

// ── workflow_events ─────────────────────────────────────────────────────────
export const workflowEventsTable = pgTable(
  "workflow_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    aggregateType: text("aggregate_type").notNull(),
    aggregateId: text("aggregate_id").notNull(),
    eventType: text("event_type").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    // Actor identity — nullable for system/provider-originated events.
    actorType: text("actor_type").notNull().default("user"), // user | system | provider
    actorUserId: integer("actor_user_id"),
    actorRole: text("actor_role"),
    comment: text("comment"),
    metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
    // Dedupe key for at-least-once emitters; unique when present.
    idempotencyKey: text("idempotency_key"),
    occurredAt: timestamp("occurred_at", tz).defaultNow().notNull(),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_workflow_events_aggregate").on(
      t.aggregateType,
      t.aggregateId,
      t.occurredAt,
    ),
    index("idx_workflow_events_type").on(t.eventType),
    uniqueIndex("uniq_workflow_events_idem")
      .on(t.idempotencyKey)
      .where(sql`${t.idempotencyKey} IS NOT NULL`),
  ],
);

// ── workflow_outbox ─────────────────────────────────────────────────────────
export const workflowOutboxTable = pgTable(
  "workflow_outbox",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // Business dedupe key — e.g. `sd:<id>:calculation`, `annual:<id>:certificate`.
    eventKey: text("event_key").notNull().unique(),
    eventType: text("event_type").notNull(),
    aggregateType: text("aggregate_type").notNull(),
    aggregateId: text("aggregate_id").notNull(),
    // Redacted payload — NEVER store tokens/HMAC/QR secret/signature images.
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    status: text("status").notNull().default("pending"), // pending | processing | completed | failed | dead_letter
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(10),
    availableAt: timestamp("available_at", tz).defaultNow().notNull(),
    lockedAt: timestamp("locked_at", tz),
    lockedBy: text("locked_by"),
    lastError: text("last_error"),
    completedAt: timestamp("completed_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    // Claim query hits (status, available_at); partial keeps it small.
    index("idx_workflow_outbox_claim")
      .on(t.status, t.availableAt)
      .where(sql`${t.status} IN ('pending', 'processing')`),
    index("idx_workflow_outbox_aggregate").on(t.aggregateType, t.aggregateId),
  ],
);

// ── payment_orders ──────────────────────────────────────────────────────────
export const paymentOrdersTable = pgTable(
  "payment_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    purpose: text("purpose").notNull(), // annual_plan_fee | resource_payment | manifest_tax
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    companyId: integer("company_id"),
    provider: text("provider").notNull(), // taxris | manual_dev | ...
    // One open order per (entity + version); server-computed.
    idempotencyKey: text("idempotency_key").notNull().unique(),
    amount: numeric("amount", { precision: 20, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("LAK"),
    providerReference: text("provider_reference"),
    providerEventId: text("provider_event_id"),
    // The QR the user scans — shown in UI, never a secret, but logs redact it.
    qrPayload: text("qr_payload"),
    qrUrl: text("qr_url"),
    status: text("status").notNull().default("created"), // created|pending|paid|failed|expired|cancelled|late_payment|refunded
    expiresAt: timestamp("expires_at", tz),
    paidAt: timestamp("paid_at", tz),
    cancelledAt: timestamp("cancelled_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_payment_orders_entity").on(t.entityType, t.entityId),
    index("idx_payment_orders_status").on(t.status, t.expiresAt),
    index("idx_payment_orders_company").on(t.companyId),
  ],
);

// ── payment_order_events ────────────────────────────────────────────────────
export const paymentOrderEventsTable = pgTable(
  "payment_order_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentOrderId: uuid("payment_order_id")
      .notNull()
      .references(() => paymentOrdersTable.id, { onDelete: "cascade" }),
    source: text("source").notNull(), // callback | poll | reversal | refund | manual_dev
    // Provider identifiers — unique when present so duplicate events are no-ops.
    providerEventId: text("provider_event_id"),
    providerTransactionRef: text("provider_transaction_ref"),
    normalizedStatus: text("normalized_status").notNull(),
    verificationResult: text("verification_result").notNull(), // verified | unverified | rejected
    // SHA-256 of the raw provider payload — evidence without storing secrets.
    payloadHash: text("payload_hash"),
    amount: numeric("amount", { precision: 20, scale: 2 }),
    currency: text("currency"),
    occurredAt: timestamp("occurred_at", tz).defaultNow().notNull(),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_poe_order").on(t.paymentOrderId, t.occurredAt),
    uniqueIndex("uniq_poe_event")
      .on(t.providerEventId)
      .where(sql`${t.providerEventId} IS NOT NULL`),
    uniqueIndex("uniq_poe_txn")
      .on(t.providerTransactionRef)
      .where(sql`${t.providerTransactionRef} IS NOT NULL`),
  ],
);

// ── document_sequences ──────────────────────────────────────────────────────
export const documentSequencesTable = pgTable(
  "document_sequences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    docType: text("doc_type").notNull(), // annual_plan_certificate | sales_declaration | obl | epermit
    year: integer("year").notNull(),
    counter: integer("counter").notNull().default(0),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uniq_document_sequences_type_year").on(t.docType, t.year),
  ],
);

// ── workflow_attachments ────────────────────────────────────────────────────
export const workflowAttachmentsTable = pgTable(
  "workflow_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    kind: text("kind").notNull(), // supporting_document | sale_contract | evidence_photo | certificate_pdf
    // Deterministic, immutable, PRIVATE storage key — no permanent public URL.
    storageKey: text("storage_key").notNull().unique(),
    originalFilename: text("original_filename"),
    mimeType: text("mime_type").notNull(), // verified against magic bytes
    byteSize: integer("byte_size").notNull(),
    sha256: text("sha256").notNull(),
    status: text("status").notNull().default("active"), // active | deleted | quarantined
    uploadedBy: integer("uploaded_by"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", tz),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_workflow_attachments_resource").on(
      t.resourceType,
      t.resourceId,
      t.status,
    ),
    index("idx_workflow_attachments_sha256").on(t.sha256),
  ],
);

// Inferred types for services (select/insert shapes).
export type WorkflowEvent = typeof workflowEventsTable.$inferSelect;
export type NewWorkflowEvent = typeof workflowEventsTable.$inferInsert;
export type WorkflowOutboxJob = typeof workflowOutboxTable.$inferSelect;
export type NewWorkflowOutboxJob = typeof workflowOutboxTable.$inferInsert;
export type PaymentOrder = typeof paymentOrdersTable.$inferSelect;
export type NewPaymentOrder = typeof paymentOrdersTable.$inferInsert;
export type PaymentOrderEvent = typeof paymentOrderEventsTable.$inferSelect;
export type NewPaymentOrderEvent = typeof paymentOrderEventsTable.$inferInsert;
export type DocumentSequence = typeof documentSequencesTable.$inferSelect;
export type WorkflowAttachment = typeof workflowAttachmentsTable.$inferSelect;
export type NewWorkflowAttachment = typeof workflowAttachmentsTable.$inferInsert;
