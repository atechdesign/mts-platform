import {
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

// Free-form key/value bag for landing-page content (hero text, contact info,
// "about" sections). Reads are public; writes are admin-only.
export const portalInfoTable = pgTable("portal_info", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: jsonb("value").$type<Record<string, unknown>>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// News / announcements shown on the public landing page.
export const portalNewsTable = pgTable("portal_news", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  titleEn: text("title_en"),
  summary: text("summary"),
  body: text("body"),
  coverImage: text("cover_image"),
  publish: boolean("publish").notNull().default(false),
  publishAt: timestamp("publish_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
