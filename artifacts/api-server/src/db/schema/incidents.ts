import {
  pgTable,
  text,
  integer,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const incidentReportsTable = pgTable(
  "incident_reports",
  {
    id: text("id").primaryKey(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    reportedBy: text("reported_by").notNull(),
    reportedByEmail: text("reported_by_email"),
    reportedByUserId: integer("reported_by_user_id"),
    type: text("type").notNull(),
    urgency: text("urgency").notNull().default("normal"),
    status: text("status").notNull().default("pending"),
    description: text("description").notNull().default(""),
    location: jsonb("location"),
    locationLabel: text("location_label"),
    companyId: text("company_id"),
    companyName: text("company_name"),
    projectId: text("project_id"),
    projectName: text("project_name"),
    ministryId: text("ministry_id"),
    photoUrls: jsonb("photo_urls").notNull().default([]),
    readBy: jsonb("read_by").notNull().default({}),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index("incident_status_idx").on(t.status),
    typeIdx: index("incident_type_idx").on(t.type),
    ministryIdx: index("incident_ministry_idx").on(t.ministryId),
  }),
);
