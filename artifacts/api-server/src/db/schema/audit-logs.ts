import { pgTable, serial, text, timestamp, index } from "drizzle-orm/pg-core";

export const auditLogsTable = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    userName: text("user_name").notNull(),
    action: text("action").notNull(),
    moduleName: text("module_name").notNull(),
    moduleLabel: text("module_label").default(""),
    recordId: text("record_id").default(""),
    fieldName: text("field_name").default(""),
    oldValue: text("old_value").default(""),
    newValue: text("new_value").default(""),
    ipAddress: text("ip_address").default("0.0.0.0"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("idx_audit_user").on(t.userId),
    index("idx_audit_action").on(t.action),
    index("idx_audit_module").on(t.moduleName),
    index("idx_audit_created").on(t.createdAt),
  ],
);

export type AuditLog = typeof auditLogsTable.$inferSelect;
