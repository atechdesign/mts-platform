import {
  pgTable,
  serial,
  text,
  numeric,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const mineralRoyaltyRatesTable = pgTable(
  "mineral_royalty_rates",
  {
    id: serial("id").primaryKey(),
    legalArticle: text("legal_article").notNull(),
    groupNo: text("group_no").notNull(),
    code: text("code").notNull().unique(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    rate: numeric("rate", { precision: 6, scale: 4 }).notNull(),
    rateUnit: text("rate_unit").notNull().default("percent"),
    quantityUnit: text("quantity_unit").notNull().default("ton"),
    priceBasis: text("price_basis").default(""),
    defaultPriceUsd: numeric("default_price_usd", { precision: 12, scale: 2 }),
    defaultPriceSource: text("default_price_source").default(""),
    note: text("note").default(""),
    legacyCode: text("legacy_code").default(""),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").default(0),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    royaltyArticleIdx: index("royalty_article_idx").on(t.legalArticle),
    royaltyGroupIdx: index("royalty_group_idx").on(t.groupNo),
    royaltyActiveIdx: index("royalty_active_idx").on(t.isActive),
    royaltyLegacyIdx: index("royalty_legacy_code_idx").on(t.legacyCode),
  }),
);

export const coalPriceTiersTable = pgTable(
  "coal_price_tiers",
  {
    id: serial("id").primaryKey(),
    coalType: text("coal_type").notNull(),
    coalTypeLao: text("coal_type_lao").notNull(),
    kcalMin: integer("kcal_min").notNull(),
    kcalMax: integer("kcal_max"),
    priceDomesticUsd: numeric("price_domestic_usd", {
      precision: 12,
      scale: 2,
    }).notNull(),
    priceExportUsd: numeric("price_export_usd", {
      precision: 12,
      scale: 2,
    }).notNull(),
    tierOrder: integer("tier_order").notNull(),
    isBenchmark: boolean("is_benchmark").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    coalTypeKcalIdx: uniqueIndex("coal_type_kcal_idx").on(
      t.coalType,
      t.tierOrder,
    ),
    coalActiveIdx: index("coal_active_idx").on(t.isActive),
  }),
);

export const priceSourceReferencesTable = pgTable(
  "price_source_references",
  {
    id: serial("id").primaryKey(),
    mineralCode: text("mineral_code").notNull(),
    mineralNameLao: text("mineral_name_lao").notNull(),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url").notNull(),
    priority: integer("priority").notNull().default(1),
    note: text("note").default(""),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    priceSourceMineralIdx: index("price_source_mineral_idx").on(t.mineralCode),
  }),
);

export const mineralSpecialConditionsTable = pgTable(
  "mineral_special_conditions",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    conditionType: text("condition_type").notNull(),
    mineralCodes: jsonb("mineral_codes").notNull().default([]),
    nameLao: text("name_lao").notNull(),
    description: text("description").default(""),
    logic: jsonb("logic").notNull().default({}),
    sourceRef: text("source_ref").default(""),
    isImplemented: boolean("is_implemented").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").default(0),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => ({
    specialConditionTypeIdx: index("special_condition_type_idx").on(
      t.conditionType,
    ),
  }),
);
