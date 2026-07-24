import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// System-emitted alerts (separate from user-facing notifications). These
// represent operational events: quota threshold reached, integration sync
// failure, suspicious activity, etc. Notifications are derived from these.
export const alertsTable = pgTable("alerts", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  severity: text("severity").notNull().default("info"),
  title: text("title").notNull(),
  message: text("message"),
  source: text("source"),
  targetRole: text("target_role"),
  targetUserId: integer("target_user_id"),
  status: text("status").notNull().default("new"),
  data: jsonb("data").$type<Record<string, unknown>>(),
  acknowledgedAt: timestamp("acknowledged_at"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
