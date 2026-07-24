import {
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

// Registration requests submitted by prospective operators from the public
// portal. The track_id is a short opaque code the operator uses to check
// status without authenticating.
export const registerRequestsTable = pgTable("register_requests", {
  id: serial("id").primaryKey(),
  trackId: text("track_id").notNull().unique(),
  businessId: text("business_id"),
  businessData: jsonb("business_data").$type<Record<string, unknown>>(),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  status: text("status").notNull().default("pending"),
  reviewerNotes: text("reviewer_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// One-time codes for phone/email verification during registration.
// Codes expire after 10 minutes and are marked used after successful verify.
export const otpCodesTable = pgTable("otp_codes", {
  id: serial("id").primaryKey(),
  contact: text("contact").notNull(),
  channel: text("channel").notNull(),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
