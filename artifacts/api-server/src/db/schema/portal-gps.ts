import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  numeric,
  jsonb,
} from "drizzle-orm/pg-core";

// GPS device registry: vehicles, mobile units, fixed trackers. One row per
// physical device. Position points go in gps_points.
export const gpsDevicesTable = pgTable("gps_devices", {
  id: serial("id").primaryKey(),
  deviceId: text("device_id").notNull().unique(),
  label: text("label"),
  vehicleId: integer("vehicle_id"),
  companyId: integer("company_id"),
  status: text("status").notNull().default("active"),
  lastSeenAt: timestamp("last_seen_at"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const gpsPointsTable = pgTable("gps_points", {
  id: serial("id").primaryKey(),
  deviceId: text("device_id").notNull(),
  lat: numeric("lat", { precision: 10, scale: 7 }).notNull(),
  lng: numeric("lng", { precision: 10, scale: 7 }).notNull(),
  speedKph: numeric("speed_kph"),
  headingDeg: numeric("heading_deg"),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  raw: jsonb("raw").$type<Record<string, unknown>>(),
});
