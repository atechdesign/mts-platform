/**
 * Master Data Reference — currencies + activity stages.
 *
 * Two small lookup tables that back the master-data admin tabs:
 *   - currencies        : ISO 4217 codes seeded from
 *                         Master Data/ຂໍ້ມູນສະກຸນເງິນ.xlsx (95 rows)
 *   - activity_stages   : concession-project lifecycle (ຊອກຄົ້ນ →
 *                         ສຳຫຼວດ → ວິພາກ → ກໍ່ສ້າງ → ຂຸດຄົ້ນ)
 *
 * Naming follows the existing reference-data convention
 * (mineral_royalty_rates etc): snake_case columns, camelCase TS
 * fields, bilingue name_lao / name_en, is_active flag, sort_order
 * integer, timestamps. `code` is unique per table.
 *
 * `activity_stages.is_canonical` flags the five seeded lifecycle
 * stages so the admin UI can show a "ຫຼັກ" badge and warn before
 * deleting them (deleting a canonical stage would break the
 * concession-project page's stage chip rendering).
 */
import {
  pgTable,
  serial,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const currenciesTable = pgTable(
  "currencies",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    iconKey: text("icon_key"),
    iconColor: text("icon_color"),
    iconBgColor: text("icon_bg_color"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    currenciesCodeUq: uniqueIndex("currencies_code_uq").on(t.code),
    currenciesActiveIdx: index("currencies_active_idx").on(t.isActive),
    currenciesOrderIdx: index("currencies_order_idx").on(t.displayOrder),
  }),
);

export const stationsTable = pgTable(
  "stations",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    stationsCodeUq: uniqueIndex("stations_code_uq").on(t.code),
    stationsActiveIdx: index("stations_active_idx").on(t.isActive),
    stationsOrderIdx: index("stations_order_idx").on(t.displayOrder),
  }),
);

export const checkpointsTable = pgTable(
  "checkpoints",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 32 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    checkpointsCodeUq: uniqueIndex("checkpoints_code_uq").on(t.code),
    checkpointsActiveIdx: index("checkpoints_active_idx").on(t.isActive),
    checkpointsOrderIdx: index("checkpoints_order_idx").on(t.displayOrder),
  }),
);

// ─────────────────────────────────────────────────────────────────────
// Reference tables that share the (code, nameLao, nameEn, displayOrder,
// isActive) shape. Seeded from xlsx files in Master Data/.
// ─────────────────────────────────────────────────────────────────────

export const countriesTable = pgTable(
  "countries",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    countriesCodeUq: uniqueIndex("countries_code_uq").on(t.code),
    countriesActiveIdx: index("countries_active_idx").on(t.isActive),
    countriesOrderIdx: index("countries_order_idx").on(t.displayOrder),
  }),
);

export const unitsTable = pgTable(
  "units",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    unitsCodeUq: uniqueIndex("units_code_uq").on(t.code),
    unitsActiveIdx: index("units_active_idx").on(t.isActive),
    unitsOrderIdx: index("units_order_idx").on(t.displayOrder),
  }),
);

export const mineralTypesTable = pgTable(
  "mineral_types",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    // UI icon presentation (badge on mineral pickers/lists).
    iconKey: text("icon_key"),
    iconColor: text("icon_color"),
    iconBgColor: text("icon_bg_color"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    mineralTypesCodeUq: uniqueIndex("mineral_types_code_uq").on(t.code),
    mineralTypesActiveIdx: index("mineral_types_active_idx").on(t.isActive),
    mineralTypesOrderIdx: index("mineral_types_order_idx").on(t.displayOrder),
  }),
);

export const transportTypesTable = pgTable(
  "transport_types",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    transportTypesCodeUq: uniqueIndex("transport_types_code_uq").on(t.code),
    transportTypesActiveIdx: index("transport_types_active_idx").on(t.isActive),
    transportTypesOrderIdx: index("transport_types_order_idx").on(t.displayOrder),
  }),
);

// Addresses — hierarchical (province → district → village) seeded from
// "Master Data/ຂໍ້ມູນທີ່ຢູ່.xlsx" (18 provinces + 148 districts + 12971
// villages = 13137 rows). `parent_code` references this table's own
// `code` so the hierarchy is self-referential. Level is stored as a
// short string ("province" / "district" / "village") rather than an
// enum to keep migrations simple.
export const addressesTable = pgTable(
  "addresses",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    parentCode: varchar("parent_code", { length: 16 }),
    level: varchar("level", { length: 16 }).notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    addressesCodeUq: uniqueIndex("addresses_code_uq").on(t.code),
    addressesParentIdx: index("addresses_parent_idx").on(t.parentCode),
    addressesLevelIdx: index("addresses_level_idx").on(t.level),
    addressesActiveIdx: index("addresses_active_idx").on(t.isActive),
  }),
);

export const activityStagesTable = pgTable(
  "activity_stages",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 32 }).notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    category: text("category").default(""),
    description: text("description").default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isCanonical: boolean("is_canonical").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    activityStagesCodeUq: uniqueIndex("activity_stages_code_uq").on(t.code),
    activityStagesNameLaoIdx: index("activity_stages_name_lao_idx").on(
      t.nameLao,
    ),
    activityStagesActiveIdx: index("activity_stages_active_idx").on(
      t.isActive,
    ),
    activityStagesOrderIdx: index("activity_stages_order_idx").on(
      t.displayOrder,
    ),
  }),
);
