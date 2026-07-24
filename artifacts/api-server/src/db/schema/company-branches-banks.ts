import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  timestamp,
  numeric,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

/**
 * Local branch offices ("ຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ") attached to a parent
 * company. The head-office address lives on companies.address/village/
 * district/province; this table is ONLY the additional local branches the
 * company operates. Multiple rows per company are allowed.
 */
export const companyBranchOfficesTable = pgTable("company_branch_offices", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .references(() => companiesTable.id, { onDelete: "cascade" })
    .notNull(),
  // Human-readable label for the branch (e.g. "AIDC Champasack").
  name: varchar("name", { length: 255 }).notNull(),
  address: text("address"),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  // Optional GPS pair for map rendering. Stored as numeric to allow
  // standard arithmetic; null when the branch wasn't pinned on the map.
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

/**
 * Bank accounts owned by a company. Two flavours are stored in the same
 * table and distinguished by `account_type`:
 *   - "transaction" — operational accounts used for imports/exports.
 *   - "guarantee"   — accounts holding the regulatory deposit.
 *
 * `status` follows the workflow_status_map convention (approved / pending
 * / rejected) so the same status chip helper renders correctly.
 */
export const companyBankAccountsTable = pgTable("company_bank_accounts", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .references(() => companiesTable.id, { onDelete: "cascade" })
    .notNull(),
  accountType: varchar("account_type", { length: 30 }).notNull(),
  bankName: varchar("bank_name", { length: 255 }).notNull(),
  bankLogoUrl: text("bank_logo_url"),
  accountHolderName: varchar("account_holder_name", { length: 255 }),
  accountNumber: varchar("account_number", { length: 100 }),
  // 3-letter ISO code (LAK, USD, THB, …). Free text so non-standard
  // codes work too. Empty string allowed for unspecified.
  currency: varchar("currency", { length: 10 }),
  status: varchar("status", { length: 30 }).default("pending"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
