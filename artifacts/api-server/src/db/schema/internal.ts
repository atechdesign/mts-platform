import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

// ── Attendance ──────────────────────────────────────────────────────────────

export const attendanceTable = pgTable(
  "internal_attendance",
  {
    id: serial("id").primaryKey(),
    staffId: text("staff_id").notNull(),
    staffName: text("staff_name").default(""),
    month: text("month").notNull(),
    daysPresent: integer("days_present").default(0),
    daysAbsent: integer("days_absent").default(0),
    daysLeave: integer("days_leave").default(0),
    data: jsonb("data"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_attend_staff").on(t.staffId),
    index("idx_attend_month").on(t.month),
  ],
);

// ── OT Requests ─────────────────────────────────────────────────────────────

export const otRequestsTable = pgTable(
  "internal_ot_requests",
  {
    id: serial("id").primaryKey(),
    staffId: text("staff_id").notNull(),
    staffName: text("staff_name").default(""),
    date: text("date").default(""),
    hours: numeric("hours").default("0"),
    reason: text("reason").default(""),
    status: text("status").notNull().default("pending"), // pending | approved | rejected
    approvedBy: text("approved_by"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_ot_staff").on(t.staffId),
    index("idx_ot_status").on(t.status),
  ],
);

// ── KPI Data ────────────────────────────────────────────────────────────────

export const kpiDataTable = pgTable(
  "internal_kpi_data",
  {
    id: serial("id").primaryKey(),
    staffId: text("staff_id").notNull(),
    staffName: text("staff_name").default(""),
    quarter: text("quarter").default(""),
    score: numeric("score").default("0"),
    target: numeric("target").default("0"),
    data: jsonb("data"),
    approved: integer("approved").default(0), // 0 = no, 1 = yes
    approvedAt: text("approved_at"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_kpi_staff").on(t.staffId),
    index("idx_kpi_quarter").on(t.quarter),
  ],
);
