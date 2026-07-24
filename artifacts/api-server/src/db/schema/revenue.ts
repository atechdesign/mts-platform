import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const govRevenueTaxesTable = pgTable(
  "gov_revenue_taxes",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    barcode: text("barcode"),
    filingType: text("filing_type"),
    categoryCode: text("category_code"),
    categoryName: text("category_name"),
    amount: numeric("amount").notNull(),
    paymentDate: text("payment_date"),
    paymentRef: text("payment_ref"),
    taxCode: text("tax_code"),
    taxDetail: text("tax_detail"),
    detail: text("detail"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_grt_year").on(t.year),
    index("idx_grt_tin").on(t.tin),
    index("idx_grt_cat").on(t.categoryCode),
  ],
);

export const govRevenueConcessionFeesTable = pgTable(
  "gov_revenue_concession_fees",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    barcode: text("barcode"),
    filingType: text("filing_type"),
    categoryCode: text("category_code"),
    categoryName: text("category_name"),
    amount: numeric("amount").notNull(),
    paymentDate: text("payment_date"),
    paymentRef: text("payment_ref"),
    taxCode: text("tax_code"),
    taxDetail: text("tax_detail"),
    detail: text("detail"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_grcf_year").on(t.year),
    index("idx_grcf_tin").on(t.tin),
  ],
);

export const govRevenueResourcesTable = pgTable(
  "gov_revenue_resources",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    barcode: text("barcode"),
    categoryCode: text("category_code"),
    categoryName: text("category_name"),
    amount: numeric("amount").notNull(),
    paymentDate: text("payment_date"),
    paymentRef: text("payment_ref"),
    taxCode: text("tax_code"),
    taxDetail: text("tax_detail"),
    detail: text("detail"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_grr_year").on(t.year),
    index("idx_grr_tin").on(t.tin),
  ],
);

export const govRevenueFeesTable = pgTable(
  "gov_revenue_fees",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    barcode: text("barcode"),
    categoryCode: text("category_code"),
    categoryName: text("category_name"),
    amount: numeric("amount").notNull(),
    paymentDate: text("payment_date"),
    paymentRef: text("payment_ref"),
    taxCode: text("tax_code"),
    detail: text("detail"),
    sourceModule: text("source_module"),
    sourceRefId: text("source_ref_id"),
    paymentStatus: text("payment_status").default("pending"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [index("idx_grf_year").on(t.year)],
);

export const govRevenueFinesTable = pgTable(
  "gov_revenue_fines",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    barcode: text("barcode"),
    categoryCode: text("category_code"),
    categoryName: text("category_name"),
    amount: numeric("amount").notNull(),
    paymentDate: text("payment_date"),
    paymentRef: text("payment_ref"),
    taxCode: text("tax_code"),
    detail: text("detail"),
    sourceModule: text("source_module"),
    sourceRefId: text("source_ref_id"),
    paymentStatus: text("payment_status").notNull().default("pending"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_grfi_year").on(t.year),
    index("idx_grfi_tin").on(t.tin),
  ],
);
