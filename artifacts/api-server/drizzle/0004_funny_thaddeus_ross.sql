CREATE TABLE "tax_assessments" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"tax_type" varchar(100),
	"assessed_amount" numeric(15, 2),
	"paid_amount" numeric(15, 2) DEFAULT '0',
	"balance" numeric(15, 2),
	"due_date" timestamp,
	"status" varchar(50) DEFAULT 'pending',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "transport_checkpoints" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"country" varchar(100),
	"region" varchar(100),
	"officers" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "transport_permits" (
	"id" serial PRIMARY KEY NOT NULL,
	"permit_no" varchar(100) NOT NULL,
	"company_name" varchar(255),
	"vehicle_id" integer,
	"plate" varchar(50),
	"route_id" integer,
	"driver_name" varchar(255),
	"driver_license" varchar(100),
	"mineral_type" varchar(100),
	"mineral_type_en" varchar(100),
	"quantity" numeric(15, 2),
	"unit" varchar(20) DEFAULT 'ໂຕນ',
	"origin" varchar(255),
	"destination_checkpoint_id" varchar(50),
	"status" varchar(50) DEFAULT 'waiting',
	"concession" varchar(255),
	"permit_date" varchar(20),
	"arrival_time" varchar(20),
	"issued_at" timestamp,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "transport_routes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"origin" varchar(255),
	"destination" varchar(255),
	"distance_km" numeric(10, 2),
	"estimated_hours" numeric(5, 2),
	"status" varchar(50) DEFAULT 'ເປີດ',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "transport_vehicles" (
	"id" serial PRIMARY KEY NOT NULL,
	"plate" varchar(50) NOT NULL,
	"type" varchar(100),
	"capacity" numeric(15, 2),
	"company_id" integer,
	"company_name" varchar(255),
	"status" varchar(50) DEFAULT 'ວ່າງ',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "hr_employees" (
	"id" serial PRIMARY KEY NOT NULL,
	"emp_code" varchar(50) NOT NULL,
	"first_name" varchar(100) NOT NULL,
	"last_name" varchar(100) NOT NULL,
	"company_id" integer,
	"department" varchar(100),
	"position" varchar(100),
	"nationality" varchar(50) DEFAULT 'Lao',
	"status" varchar(50) DEFAULT 'Active',
	"joined_at" timestamp,
	"salary_amount" numeric(15, 2),
	"currency" varchar(10) DEFAULT 'LAK',
	"verify_status" varchar(50) DEFAULT 'pending',
	"category" varchar(50),
	"sub_type" varchar(100),
	"role" varchar(100),
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "hr_employees_emp_code_unique" UNIQUE("emp_code")
);
--> statement-breakpoint
CREATE TABLE "hr_foreign_workers" (
	"id" serial PRIMARY KEY NOT NULL,
	"emp_id" integer,
	"passport_no" varchar(100),
	"visa_type" varchar(50),
	"visa_expiry" timestamp,
	"work_permit_no" varchar(100),
	"work_permit_expiry" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "hr_hiring_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"department" varchar(100),
	"need" integer DEFAULT 0,
	"deadline" varchar(50),
	"status" varchar(50) DEFAULT 'pending',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "mineral_quality" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"mineral_type" varchar(100),
	"grade" numeric(5, 2),
	"moisture" numeric(5, 2),
	"impurities" numeric(5, 2),
	"sample_date" timestamp,
	"lab_name" varchar(255),
	"status" varchar(50) DEFAULT 'Passed',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "production_actuals" (
	"id" serial PRIMARY KEY NOT NULL,
	"plan_id" integer,
	"month" integer NOT NULL,
	"actual_volume" numeric(15, 2),
	"recorded_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "production_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"year" integer NOT NULL,
	"mineral_type" varchar(100),
	"planned_volume" numeric(15, 2),
	"unit" varchar(50) DEFAULT 'ໂຕນ',
	"status" varchar(50) DEFAULT 'Pending',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "sales_declarations" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"mineral_type" varchar(100),
	"volume" numeric(15, 2),
	"buyer_type" varchar(50),
	"buyer_name" varchar(255),
	"price" numeric(15, 2),
	"total_value" numeric(15, 2),
	"shipment_id" varchar(100),
	"sale_date" timestamp,
	"status" varchar(50) DEFAULT 'pending',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "tax_assessments" ADD CONSTRAINT "tax_assessments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_permits" ADD CONSTRAINT "transport_permits_vehicle_id_transport_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_permits" ADD CONSTRAINT "transport_permits_route_id_transport_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_permits" ADD CONSTRAINT "transport_permits_destination_checkpoint_id_transport_checkpoints_id_fk" FOREIGN KEY ("destination_checkpoint_id") REFERENCES "public"."transport_checkpoints"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_employees" ADD CONSTRAINT "hr_employees_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_foreign_workers" ADD CONSTRAINT "hr_foreign_workers_emp_id_hr_employees_id_fk" FOREIGN KEY ("emp_id") REFERENCES "public"."hr_employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_hiring_plans" ADD CONSTRAINT "hr_hiring_plans_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mineral_quality" ADD CONSTRAINT "mineral_quality_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_actuals" ADD CONSTRAINT "production_actuals_plan_id_production_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."production_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_plans" ADD CONSTRAINT "production_plans_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_declarations" ADD CONSTRAINT "sales_declarations_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;