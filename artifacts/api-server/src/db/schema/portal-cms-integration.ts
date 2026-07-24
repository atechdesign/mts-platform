import {
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

// External CMS integration: page-keyed content blobs synced from an external
// CMS service (separate from portal_info which holds inline landing content).
// Distinct from portal-cms.ts — that one is for the portal's own landing
// content, this is for integrating with an upstream CMS (e.g. Strapi, Sanity).
export const cmsContentTable = pgTable("cms_content", {
  id: serial("id").primaryKey(),
  pageKey: text("page_key").notNull().unique(),
  title: text("title"),
  content: jsonb("content").$type<Record<string, unknown>>(),
  externalId: text("external_id"),
  version: text("version"),
  published: boolean("published").notNull().default(false),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const cmsSyncLogsTable = pgTable("cms_sync_logs", {
  id: serial("id").primaryKey(),
  pageKey: text("page_key"),
  status: text("status").notNull(),
  message: text("message"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
});
