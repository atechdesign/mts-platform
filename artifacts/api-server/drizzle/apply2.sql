CREATE TABLE IF NOT EXISTS "companies" (
	"id" serial PRIMARY KEY NOT NULL,
	"tin" text,
	"business_reg_no" text,
	"concession_name" text,
	"name_lao" text NOT NULL,
	"invest_country" text,
	"invest_company" text,
	"invest_ratio" text,
	"license_no" text,
	"license_date" text,
	"capital_kip" text,
	"capital_usd" text,
	"currency" text,
	"rent_rate" numeric,
	"project_value" numeric,
	"address" text,
	"website" text,
	"email" text,
	"director" text,
	"phone" text,
	"coordinator" text,
	"phone2" text,
	"stage" text,
	"minerals" text,
	"area" numeric,
	"village" text,
	"district" text,
	"province" text,
	"latitude" text,
	"longitude" text,
	"contract_date" text,
	"contract_expiry" text,
	"renewal1" text,
	"renewal2" text,
	"transfer_to_province" text,
	"permit_agreement" text,
	"permit_no" text,
	"permit_date" text,
	"permit_period" text,
	"permit_expiry" text,
	"permit_renewal_no" text,
	"permit_renewal_date" text,
	"permit_renewal_period" text,
	"permit_renewal_expiry" text,
	"fund_management" numeric,
	"fund_training" numeric,
	"fund_local_dev" numeric,
	"fund_social_dev" numeric,
	"fund_environment" numeric,
	"fund_monitoring" numeric,
	"land_lease_no" text,
	"land_lease_date" text,
	"land_lease_expiry" text,
	"land_lease_rate_lak" numeric,
	"business_reg_date" text,
	"business_reg_expiry" text,
	"lifecycle_stage" text,
	"evaluation" text,
	"note" text,
	"status" text DEFAULT 'active',
	"status_type" text DEFAULT 'active',
	"deleted" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "company_documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"doc_type" text NOT NULL,
	"doc_name" text,
	"file_url" text,
	"file_size" integer,
	"mime_type" text,
	"uploaded_at" timestamp DEFAULT now(),
	"uploaded_by" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "licenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"company_name" text,
	"license_title" text NOT NULL,
	"license_type" text NOT NULL,
	"license_no" text,
	"issued_date" text,
	"expiry_date" text,
	"renewal_date" text,
	"issued_by" text,
	"province" text,
	"minerals" text,
	"area" numeric,
	"fee_amount_lak" numeric,
	"fee_amount_usd" numeric,
	"file_url" text,
	"note" text,
	"status" text DEFAULT 'active',
	"deleted" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "laofida_company_info" (
	"id" serial PRIMARY KEY NOT NULL,
	"tin" text NOT NULL,
	"co_nm" text,
	"hp_no" text,
	"nat_tp" text,
	"road_nm" text,
	"taxr_fam_nm" text,
	"taxr_gv_nm" text,
	"tel_no" text,
	"unit_no" text,
	"busn_opr_stat_tp" text,
	"source_api" text NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "laofida_filing_info" (
	"id" serial PRIMARY KEY NOT NULL,
	"tin" text NOT NULL,
	"year" integer,
	"barcd" text,
	"filing_type" text,
	"pay_amt" numeric,
	"payment_date" date,
	"payment_ref" text,
	"fetched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "laofida_smarttax" (
	"id" serial PRIMARY KEY NOT NULL,
	"tin" text NOT NULL,
	"type" text NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"instance_id" text,
	"ide_cuo_cod" text,
	"ide_cuo_nam" text,
	"ide_typ_sad" text,
	"ide_reg_nbr" text,
	"ide_reg_dat" timestamp,
	"ide_rcp_nbr" text,
	"ide_rcp_dat" timestamp,
	"ide_ast_nbr" text,
	"ide_ast_dat" timestamp,
	"cmp_con_cod" text,
	"cmp_nam" text,
	"dec_cod" text,
	"tar_hsc" text,
	"gds_dsc_v" text,
	"tar_sup_qty" numeric,
	"tar_sup_cod" text,
	"vit_wgt_grs" numeric,
	"vit_wgt_net" numeric,
	"gen_cty_ept_cod" text,
	"gen_cty_des_cod" text,
	"gds_org_cty" text,
	"cdrat" numeric,
	"cd" numeric,
	"excrat" numeric,
	"exc" numeric,
	"vatrat" numeric,
	"vat" numeric,
	"btrat" numeric,
	"bt" numeric,
	"totaltax" numeric,
	"total" numeric,
	"vit_inv_amt_fcx" numeric,
	"vit_inv_amt_nmu" numeric,
	"vgs_inv_cur_cod" text,
	"vgs_inv_cur_rat" numeric,
	"status" text,
	"ide_man" text,
	"modified_on" timestamp,
	"fetched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "laofida_sync_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_type" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"total_tins" integer DEFAULT 0,
	"processed_tins" integer DEFAULT 0,
	"success_count" integer DEFAULT 0,
	"error_count" integer DEFAULT 0,
	"error_details" text,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"finished_at" timestamp,
	"triggered_by" text DEFAULT 'scheduler'
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "laofida_tax_detail" (
	"id" serial PRIMARY KEY NOT NULL,
	"filing_id" integer,
	"tin" text NOT NULL,
	"barcd" text,
	"year" integer,
	"tax_type_code" text,
	"tax_type_name" text,
	"period_from" date,
	"period_to" date,
	"base_amount" numeric,
	"tax_rate" numeric,
	"tax_amount" numeric,
	"penalty_amount" numeric,
	"interest_amount" numeric,
	"total_amount" numeric,
	"currency" text DEFAULT 'LAK',
	"due_date" date,
	"paid_date" date,
	"status" text,
	"ref_no" text,
	"raw_data" text,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "approval_workflows" (
	"id" serial PRIMARY KEY NOT NULL,
	"module_id" text NOT NULL,
	"name_lao" text NOT NULL,
	"name_en" text DEFAULT '',
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "formulas" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name_lao" text NOT NULL,
	"name_en" text DEFAULT '',
	"formula" text NOT NULL,
	"variables" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"module_id" text DEFAULT 'quota_permit' NOT NULL,
	"description" text DEFAULT '',
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "formulas_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "master_data" (
	"id" serial PRIMARY KEY NOT NULL,
	"category" text NOT NULL,
	"code" text NOT NULL,
	"name_lao" text NOT NULL,
	"name_en" text DEFAULT '',
	"data" jsonb,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organization_entities" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"name_lao" text NOT NULL,
	"name_en" text DEFAULT '',
	"code" text DEFAULT '',
	"parent_id" text,
	"level" integer,
	"sort_order" integer DEFAULT 0,
	"status" text DEFAULT 'active' NOT NULL,
	"data" jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "role_permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"role_name" text NOT NULL,
	"display_name_lao" text NOT NULL,
	"display_name_en" text DEFAULT '',
	"module_access" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"menu_access" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "role_permissions_role_name_unique" UNIQUE("role_name")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_config" (
	"key" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"staff_id" text,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"role" text DEFAULT 'ວິຊາການ' NOT NULL,
	"department" text DEFAULT '',
	"phone" text DEFAULT '',
	"status" text DEFAULT 'active' NOT NULL,
	"last_login" text DEFAULT '-',
	"profile_image" text,
	"category" text DEFAULT 'government' NOT NULL,
	"approval_status" text DEFAULT 'approved' NOT NULL,
	"company_name" text DEFAULT '',
	"registered_at" text,
	"user_menu_access" jsonb,
	"password_hash" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "system_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "laofida_tax_detail" ADD CONSTRAINT "laofida_tax_detail_filing_id_laofida_filing_info_id_fk" FOREIGN KEY ("filing_id") REFERENCES "public"."laofida_filing_info"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_laofida_company_tin" ON "laofida_company_info" USING btree ("tin");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_laofida_filing_tin" ON "laofida_filing_info" USING btree ("tin");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_laofida_filing_year" ON "laofida_filing_info" USING btree ("year");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_stax_tin" ON "laofida_smarttax" USING btree ("tin");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_stax_type" ON "laofida_smarttax" USING btree ("type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_stax_cuo" ON "laofida_smarttax" USING btree ("ide_cuo_cod");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_tax_detail_filing_id" ON "laofida_tax_detail" USING btree ("filing_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_tax_detail_tin" ON "laofida_tax_detail" USING btree ("tin");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_tax_detail_barcd" ON "laofida_tax_detail" USING btree ("barcd");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_tax_detail_year" ON "laofida_tax_detail" USING btree ("year");