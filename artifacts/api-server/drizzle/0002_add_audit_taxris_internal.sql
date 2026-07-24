-- Migration: Add audit_logs, taxris_invoices, internal_attendance, internal_ot_requests, internal_kpi_data tables

-- ── Audit Logs ──────────────────────────────────────────────────────────────
CREATE TABLE "audit_logs" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL,
    "user_name" text NOT NULL,
    "action" text NOT NULL,
    "module_name" text NOT NULL,
    "module_label" text DEFAULT '',
    "record_id" text DEFAULT '',
    "field_name" text DEFAULT '',
    "old_value" text DEFAULT '',
    "new_value" text DEFAULT '',
    "ip_address" text DEFAULT '0.0.0.0',
    "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_audit_user" ON "audit_logs" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "idx_audit_action" ON "audit_logs" USING btree ("action");
--> statement-breakpoint
CREATE INDEX "idx_audit_module" ON "audit_logs" USING btree ("module_name");
--> statement-breakpoint
CREATE INDEX "idx_audit_created" ON "audit_logs" USING btree ("created_at");

-- ── TaxRIS Invoices ─────────────────────────────────────────────────────────
--> statement-breakpoint
CREATE TABLE "taxris_invoices" (
    "id" serial PRIMARY KEY NOT NULL,
    "tracking_number" text NOT NULL,
    "calculation_id" text NOT NULL,
    "company" text DEFAULT '',
    "company_tin" text DEFAULT '',
    "mineral" text DEFAULT '',
    "amount" numeric DEFAULT '0',
    "currency" text DEFAULT 'LAK',
    "status" text DEFAULT 'pending' NOT NULL,
    "submitted_at" timestamp DEFAULT now() NOT NULL,
    "paid_at" timestamp,
    "payment_ref" text,
    CONSTRAINT "taxris_invoices_tracking_number_unique" UNIQUE ("tracking_number")
);
--> statement-breakpoint
CREATE INDEX "idx_taxris_tracking" ON "taxris_invoices" USING btree ("tracking_number");
--> statement-breakpoint
CREATE INDEX "idx_taxris_calc_id" ON "taxris_invoices" USING btree ("calculation_id");
--> statement-breakpoint
CREATE INDEX "idx_taxris_status" ON "taxris_invoices" USING btree ("status");

-- ── Internal Attendance ─────────────────────────────────────────────────────
--> statement-breakpoint
CREATE TABLE "internal_attendance" (
    "id" serial PRIMARY KEY NOT NULL,
    "staff_id" text NOT NULL,
    "staff_name" text DEFAULT '',
    "month" text NOT NULL,
    "days_present" integer DEFAULT 0,
    "days_absent" integer DEFAULT 0,
    "days_leave" integer DEFAULT 0,
    "data" jsonb,
    "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_attend_staff" ON "internal_attendance" USING btree ("staff_id");
--> statement-breakpoint
CREATE INDEX "idx_attend_month" ON "internal_attendance" USING btree ("month");

-- ── Internal OT Requests ────────────────────────────────────────────────────
--> statement-breakpoint
CREATE TABLE "internal_ot_requests" (
    "id" serial PRIMARY KEY NOT NULL,
    "staff_id" text NOT NULL,
    "staff_name" text DEFAULT '',
    "date" text DEFAULT '',
    "hours" numeric DEFAULT '0',
    "reason" text DEFAULT '',
    "status" text DEFAULT 'pending' NOT NULL,
    "approved_by" text,
    "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_ot_staff" ON "internal_ot_requests" USING btree ("staff_id");
--> statement-breakpoint
CREATE INDEX "idx_ot_status" ON "internal_ot_requests" USING btree ("status");

-- ── Internal KPI Data ───────────────────────────────────────────────────────
--> statement-breakpoint
CREATE TABLE "internal_kpi_data" (
    "id" serial PRIMARY KEY NOT NULL,
    "staff_id" text NOT NULL,
    "staff_name" text DEFAULT '',
    "quarter" text DEFAULT '',
    "score" numeric DEFAULT '0',
    "target" numeric DEFAULT '0',
    "data" jsonb,
    "approved" integer DEFAULT 0,
    "approved_at" text,
    "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_kpi_staff" ON "internal_kpi_data" USING btree ("staff_id");
--> statement-breakpoint
CREATE INDEX "idx_kpi_quarter" ON "internal_kpi_data" USING btree ("quarter");