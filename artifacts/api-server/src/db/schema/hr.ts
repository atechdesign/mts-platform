import {
  pgTable,
  serial,
  varchar,
  integer,
  timestamp,
  numeric,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const employeesTable = pgTable("hr_employees", {
  id: serial("id").primaryKey(),
  empCode: varchar("emp_code", { length: 50 }).notNull().unique(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  companyId: integer("company_id").references(() => companiesTable.id),
  department: varchar("department", { length: 100 }),
  position: varchar("position", { length: 100 }),
  nationality: varchar("nationality", { length: 50 }).default("Lao"),
  status: varchar("status", { length: 50 }).default("Active"),
  joinedAt: timestamp("joined_at"),
  salaryAmount: numeric("salary_amount", { precision: 15, scale: 2 }),
  currency: varchar("currency", { length: 10 }).default("LAK"),
  verifyStatus: varchar("verify_status", { length: 50 }).default("pending"),
  category: varchar("category", { length: 50 }),
  subType: varchar("sub_type", { length: 100 }),
  role: varchar("role", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const foreignWorkersTable = pgTable("hr_foreign_workers", {
  id: serial("id").primaryKey(),
  empId: integer("emp_id").references(() => employeesTable.id),
  passportNo: varchar("passport_no", { length: 100 }),
  visaType: varchar("visa_type", { length: 50 }),
  visaExpiry: timestamp("visa_expiry"),
  workPermitNo: varchar("work_permit_no", { length: 100 }),
  workPermitExpiry: timestamp("work_permit_expiry"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const hiringPlansTable = pgTable("hr_hiring_plans", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  department: varchar("department", { length: 100 }),
  need: integer("need").default(0),
  deadline: varchar("deadline", { length: 50 }),
  status: varchar("status", { length: 50 }).default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});
