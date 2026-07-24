import {
  pgTable,
  serial,
  integer,
  text,
  varchar,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

// Unified task table for the Inbox/Tasks surface.
//
// Stores BOTH manual tasks the user creates ("ສ້າງເອງ") and
// system-generated tasks emitted by the event bus
// ("ລະບົບ-ອະນຸມັດ" / "ລະບົບ-ສັນຍານເຕືອນ"). The `source` column is what
// the TasksPage filter keys off. `targetUrl` lets a system-generated
// task deep-link back into the originating module
// (e.g. /sales-declaration/123?highlight=123).
//
// Per-user scoping: `ownerEmail` is the assignee. Internal/Gov staff
// see tasks where they're the owner OR system tasks routed to their
// role. Company users see their own tasks plus system tasks targeted at
// their company.
export const tasksTable = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").default(""),
    status: varchar("status", { length: 32 }).notNull().default("open"),
    priority: varchar("priority", { length: 16 }).notNull().default("normal"),
    // Source dimension: "manual" | "system:approval" | "system:alert"
    source: varchar("source", { length: 32 }).notNull().default("manual"),
    project: text("project").default(""),
    assignee: text("assignee").default(""),
    ownerEmail: varchar("owner_email", { length: 255 }).default(""),
    due: timestamp("due"),
    // Free-form list — stored as JSONB so the frontend can roundtrip
    // labels without a join table. Keep payloads small.
    tags: jsonb("tags").default([]),
    // Deep-link target. When set, the task row gets a "Go to source"
    // button that navigates to this URL.
    targetUrl: text("target_url").default(""),
    targetLabel: text("target_label").default(""),
    // Reverse pointer for the auto-close logic: when an SD is approved
    // or deleted, we look up tasks by (sourceModule, sourceRefId) and
    // mark them done.
    sourceModule: varchar("source_module", { length: 64 }).default(""),
    sourceRefId: integer("source_ref_id"),
    // Idempotency keys for the event-bus-driven system task generator.
    sourceKey: text("source_key"),
    sourceEventId: text("source_event_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
  },
  (t) => [
    index("idx_tasks_owner").on(t.ownerEmail),
    index("idx_tasks_status").on(t.status),
    index("idx_tasks_source").on(t.source),
    index("idx_tasks_source_ref").on(t.sourceModule, t.sourceRefId),
  ],
);

export type TaskRow = typeof tasksTable.$inferSelect;
export type NewTaskRow = typeof tasksTable.$inferInsert;
