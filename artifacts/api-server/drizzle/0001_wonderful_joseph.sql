CREATE TABLE "gov_revenue_concession_fees" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"barcode" text,
	"filing_type" text,
	"category_code" text,
	"category_name" text,
	"amount" numeric NOT NULL,
	"payment_date" text,
	"payment_ref" text,
	"tax_code" text,
	"tax_detail" text,
	"detail" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gov_revenue_fees" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"barcode" text,
	"category_code" text,
	"category_name" text,
	"amount" numeric NOT NULL,
	"payment_date" text,
	"payment_ref" text,
	"tax_code" text,
	"detail" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gov_revenue_fines" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"barcode" text,
	"category_code" text,
	"category_name" text,
	"amount" numeric NOT NULL,
	"payment_date" text,
	"payment_ref" text,
	"tax_code" text,
	"detail" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gov_revenue_resources" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"barcode" text,
	"category_code" text,
	"category_name" text,
	"amount" numeric NOT NULL,
	"payment_date" text,
	"payment_ref" text,
	"tax_code" text,
	"tax_detail" text,
	"detail" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gov_revenue_taxes" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"barcode" text,
	"filing_type" text,
	"category_code" text,
	"category_name" text,
	"amount" numeric NOT NULL,
	"payment_date" text,
	"payment_ref" text,
	"tax_code" text,
	"tax_detail" text,
	"detail" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "concession_projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"tin" text NOT NULL,
	"company_name" text NOT NULL,
	"business_type" text,
	"activity" text,
	"mineral_type" text,
	"concession_area" numeric,
	"rent_rate_per_ha" numeric,
	"project_value" numeric,
	"currency" text DEFAULT 'ໂດລາ',
	"province" text,
	"district" text,
	"village" text,
	"latitude" numeric,
	"longitude" numeric,
	"sign_date" text,
	"end_date" text,
	"transfer_to_province" text,
	"description" text,
	"polygon" jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "quota_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"seq_no" text,
	"company_name" text NOT NULL,
	"concession_area" text,
	"mineral_type" text,
	"agreement_no" text,
	"agreement_date" text,
	"cert_no" text,
	"cert_date" text,
	"unit" text DEFAULT 'ກຼາມ',
	"plan_amount" numeric,
	"note" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "quota_sales" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"seq_no" text,
	"company_name" text NOT NULL,
	"concession_area" text,
	"mineral_type" text,
	"decision_no" text,
	"decision_date" text,
	"cert_no" text,
	"cert_date" text,
	"unit" text DEFAULT 'ກຼາມ',
	"qty_export" numeric,
	"qty_domestic" numeric,
	"qty_total" numeric,
	"remark" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "customs_declarations" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"tin" text NOT NULL,
	"instance_id" text,
	"customs_office" text,
	"declaration_type" text,
	"reg_number" text,
	"reg_date" timestamp,
	"company_name" text,
	"importer_name" text,
	"location_info" text,
	"vehicle_type" text,
	"vehicle_plate" text,
	"origin_country" text,
	"destination_country" text,
	"goods_description" text,
	"gross_weight" numeric,
	"net_weight" numeric,
	"hs_code" text,
	"hs_ext" text,
	"quantity" numeric,
	"quantity_unit" text,
	"cd_rate" numeric,
	"cd_amount" numeric,
	"exc_rate" numeric,
	"exc_amount" numeric,
	"vat_rate" numeric,
	"vat_amount" numeric,
	"bt_rate" numeric,
	"bt_amount" numeric,
	"exd_rate" numeric,
	"exd_amount" numeric,
	"edr_rate" numeric,
	"edr_amount" numeric,
	"total_tax" numeric,
	"invoice_amount_fcx" numeric,
	"invoice_amount_nmu" numeric,
	"currency_code" text,
	"currency_rate" numeric,
	"status" text,
	"receipt_number" text,
	"receipt_date" timestamp,
	"assessment_number" text,
	"assessment_date" timestamp,
	"exporter_code" text,
	"exporter_name" text,
	"raw_data" jsonb,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_grcf_year" ON "gov_revenue_concession_fees" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_grcf_tin" ON "gov_revenue_concession_fees" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_grf_year" ON "gov_revenue_fees" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_grfi_year" ON "gov_revenue_fines" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_grfi_tin" ON "gov_revenue_fines" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_grr_year" ON "gov_revenue_resources" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_grr_tin" ON "gov_revenue_resources" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_grt_year" ON "gov_revenue_taxes" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_grt_tin" ON "gov_revenue_taxes" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_grt_cat" ON "gov_revenue_taxes" USING btree ("category_code");--> statement-breakpoint
CREATE INDEX "idx_cp_tin" ON "concession_projects" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_cp_province" ON "concession_projects" USING btree ("province");--> statement-breakpoint
CREATE INDEX "idx_qp_year" ON "quota_plans" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_qp_tin" ON "quota_plans" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_qs_year" ON "quota_sales" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_qs_tin" ON "quota_sales" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_cd_year" ON "customs_declarations" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_cd_tin" ON "customs_declarations" USING btree ("tin");--> statement-breakpoint
CREATE INDEX "idx_cd_office" ON "customs_declarations" USING btree ("customs_office");--> statement-breakpoint
CREATE INDEX "idx_cd_type" ON "customs_declarations" USING btree ("declaration_type");--> statement-breakpoint
CREATE INDEX "idx_cd_hs" ON "customs_declarations" USING btree ("hs_code");