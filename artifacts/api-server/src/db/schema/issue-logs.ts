import { pgTable, text, jsonb, timestamp, integer, index } from "drizzle-orm/pg-core";

export const issueLogsTable = pgTable(
  "issue_logs",
  {
    id: text("id").primaryKey(),
    moduleKey: text("module_key").notNull(),
    title: text("title").notNull(),
    description: text("description").default(""),
    status: text("status").notNull().default("open"),
    priority: text("priority").notNull().default("medium"),
    createdBy: text("created_by").notNull(),
    createdByUserId: integer("created_by_user_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    comments: jsonb("comments").notNull().default([]),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    moduleIdx: index("issue_log_module_idx").on(t.moduleKey),
    statusIdx: index("issue_log_status_idx").on(t.status),
  }),
);
