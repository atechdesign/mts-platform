import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

// Document/certificate layout templates — edited via the ຈັດການເທັມເພຼດເອກະສານ
// admin page (WYSIWYG page-builder). Mirrors the Public-Works platform's
// `document_templates` table (artifacts/public-works) 1:1 so the two systems
// share the same shape; this table is MTS's own copy, not a shared DB.
export const documentTemplatesTable = pgTable(
  "document_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateName: text("template_name").notNull(), // e.g. "ໃບຢັ້ງຢືນອະນຸມັດແຜນປະຈຳປີ"
    moduleType: text("module_type").notNull(), // matches approval_workflows.module (e.g. "resource_calculation")
    filePathOrHtml: text("file_path_or_html").notNull().default(""), // HTML layout with {{token}} placeholders
    paperSize: text("paper_size").notNull().default("A4"), // A4 | A3 | B5 | Legal | Letter
    orientation: text("orientation").notNull().default("portrait"), // portrait | landscape
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_doc_templates_module").on(table.moduleType),
    index("idx_doc_templates_active").on(table.isActive),
  ],
);

export type DocumentTemplate = typeof documentTemplatesTable.$inferSelect;
export type NewDocumentTemplate = typeof documentTemplatesTable.$inferInsert;
