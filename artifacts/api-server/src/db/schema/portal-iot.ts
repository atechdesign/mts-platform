import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// IoT device registry — any non-GPS sensor / actuator at a mine site:
// temperature, dust, vibration, gate, weight scale telemetry, etc.
export const iotDevicesTable = pgTable("iot_devices", {
  id: serial("id").primaryKey(),
  deviceId: text("device_id").notNull().unique(),
  type: text("type").notNull(),
  label: text("label"),
  siteId: integer("site_id"),
  companyId: integer("company_id"),
  location: text("location"),
  status: text("status").notNull().default("active"),
  lastSeenAt: timestamp("last_seen_at"),
  config: jsonb("config").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const iotTelemetryTable = pgTable("iot_telemetry", {
  id: serial("id").primaryKey(),
  deviceId: text("device_id").notNull(),
  metric: text("metric").notNull(),
  value: text("value"),
  unit: text("unit"),
  payload: jsonb("payload").$type<Record<string, unknown>>(),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
});
