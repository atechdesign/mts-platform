import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  numeric,
  jsonb,
} from "drizzle-orm/pg-core";

// Starlink / connectivity terminals deployed at remote mine sites.
export const starlinkSitesTable = pgTable("starlink_sites", {
  id: serial("id").primaryKey(),
  siteName: text("site_name").notNull(),
  terminalId: text("terminal_id").unique(),
  companyId: integer("company_id"),
  status: text("status").notNull().default("offline"),
  lastOnlineAt: timestamp("last_online_at"),
  signalStrength: numeric("signal_strength"),
  monthlyUsageGb: numeric("monthly_usage_gb"),
  lat: numeric("lat", { precision: 10, scale: 7 }),
  lng: numeric("lng", { precision: 10, scale: 7 }),
  notes: text("notes"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const starlinkUsageLogsTable = pgTable("starlink_usage_logs", {
  id: serial("id").primaryKey(),
  terminalId: text("terminal_id").notNull(),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  downloadMb: numeric("download_mb"),
  uploadMb: numeric("upload_mb"),
  status: text("status"),
});
