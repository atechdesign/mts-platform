import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// Operator-submitted verification packets: copies of business docs, owner
// identity, concession area coordinates, etc. Reviewed by ministry staff
// before the company is marked verified in the companies table.
export const companyVerificationsTable = pgTable("company_verifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  companyId: integer("company_id"),
  tin: text("tin"),
  companyData: jsonb("company_data").$type<Record<string, unknown>>(),
  sections: jsonb("sections").$type<Record<string, unknown>>(),
  locationDetails: jsonb("location_details").$type<Record<string, unknown>>(),
  status: text("status").notNull().default("pending"),
  reviewerNotes: text("reviewer_notes"),
  submittedAt: timestamp("submitted_at").defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
