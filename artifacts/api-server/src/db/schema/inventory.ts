import {
  pgTable,
  serial,
  varchar,
  timestamp,
  numeric,
  integer,
  text,
  boolean,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";
import { stockpilesTable } from "./stockpiles";

/**
 * Inventory Ledger — append-only transaction log per company × mineral.
 *
 * Each row is a balance-changing event (IN = production / inbound transfer,
 * OUT = sale / outbound shipment). `permitRef` ties each movement to the
 * upstream document (production permit, sales declaration, transport
 * manifest) so the ledger can be reconciled against the workflow side.
 * Current stock is computed via SUM(qty * sign(type)) GROUP BY company,
 * mineral, stockpile — see /api/inventory/summary in routes.
 */
export const inventoryLedgerTable = pgTable("inventory_ledger", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .references(() => companiesTable.id)
    .notNull(),
  // Snapshot of company name at the time of the transaction so the row
  // remains readable if the company record is later renamed.
  companyName: varchar("company_name", { length: 255 }),
  // Mineral identity. Free-text label matching the canonical mineral types
  // used elsewhere (ທອງຄຳ, ທອງແດງ, ດີບຸກ, …) — no FK because minerals are
  // currently a static dictionary not a table.
  mineralType: varchar("mineral_type", { length: 100 }).notNull(),
  // Quantity in tons (positive number; direction is encoded by `type`).
  qty: numeric("qty", { precision: 15, scale: 3 }).notNull(),
  unit: varchar("unit", { length: 20 }).default("ໂຕນ"),
  // IN  — material added to inventory (production output, inter-yard transfer in)
  // OUT — material removed from inventory (sale, transport out, loss)
  type: varchar("type", { length: 10 }).notNull(),
  // Upstream document number this movement is tied to (production permit,
  // sales-declaration decision number, transport manifest id). Free text so
  // legacy formats don't break.
  permitRef: varchar("permit_ref", { length: 100 }),
  // Optional stockpile location — null when the movement is not yard-scoped
  // (e.g. office-level inventory adjustments).
  stockpileId: integer("stockpile_id").references(() => stockpilesTable.id),
  stockpileName: varchar("stockpile_name", { length: 255 }),
  // Movement timestamp (defaults to insert time; mutable so back-dated
  // entries are possible).
  occurredAt: timestamp("occurred_at").defaultNow().notNull(),
  // Workflow status of this movement. Most entries are "approved" at write
  // time (recorded by the gov officer / system); pending entries exist when
  // a company self-reports a movement and is waiting for verification.
  status: varchar("status", { length: 30 }).default("approved"),
  note: text("note"),
  createdBy: varchar("created_by", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

/**
 * Company Permissions — per-company menu ceiling.
 *
 * Government sets which modules each company is allowed to expose in their
 * portal. Company admins can then grant their own staff access ONLY to
 * modules where `is_enabled = true`. This is the row-level cap that
 * implements "delegated admin under government-set boundaries".
 */
export const companyPermissionsTable = pgTable("company_permissions", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .references(() => companiesTable.id)
    .notNull(),
  // Canonical menu/route key as defined in moduleConfig.ts (e.g.
  // "inventory", "quota-management", "stockyard"). Free text to keep the
  // schema stable across module additions.
  moduleKey: varchar("module_key", { length: 100 }).notNull(),
  isEnabled: boolean("is_enabled").default(true).notNull(),
  // Optional metadata describing why this module is enabled/disabled — for
  // audit trail readability.
  reason: text("reason"),
  updatedBy: varchar("updated_by", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

/**
 * Workflow Status Map — translation table that lets the same underlying
 * status render differently for admin vs portal audiences.
 *
 * Admin sees the full chain (Draft → Submitted → Manager Review → Director
 * Approval → Approved). Portal collapses the pre-approval stages into a
 * single "In Progress" so company users see a simpler view + can't game the
 * intermediate gates. Seeded by migration; CRUD via routes for admins.
 */
export const workflowStatusMapTable = pgTable("workflow_status_map", {
  id: serial("id").primaryKey(),
  systemStatus: varchar("system_status", { length: 50 }).notNull().unique(),
  displayStatusAdminLo: varchar("display_status_admin_lo", { length: 100 }),
  displayStatusAdminEn: varchar("display_status_admin_en", { length: 100 }),
  displayStatusPortalLo: varchar("display_status_portal_lo", { length: 100 }),
  displayStatusPortalEn: varchar("display_status_portal_en", { length: 100 }),
  // Hex colour or tailwind colour token used for status chip tinting on both
  // sides. Stored once so the colour stays consistent across the app.
  colorAdmin: varchar("color_admin", { length: 30 }),
  colorPortal: varchar("color_portal", { length: 30 }),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
