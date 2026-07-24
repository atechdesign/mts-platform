import { db } from "../../src/db/index";
import { sql } from "drizzle-orm";

const query = sql`
CREATE TABLE IF NOT EXISTS "hr_employees" (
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
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "hr_employees_emp_code_unique" UNIQUE("emp_code")
);

CREATE TABLE IF NOT EXISTS "hr_foreign_workers" (
	"id" serial PRIMARY KEY NOT NULL,
	"emp_id" integer,
	"passport_no" varchar(100),
	"visa_type" varchar(50),
	"visa_expiry" timestamp,
	"work_permit_no" varchar(100),
	"work_permit_expiry" timestamp,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "production_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"year" integer NOT NULL,
	"mineral_type" varchar(100),
	"planned_volume" numeric(15, 2),
	"unit" varchar(50) DEFAULT 'ໂຕນ',
	"status" varchar(50) DEFAULT 'Pending',
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "production_actuals" (
	"id" serial PRIMARY KEY NOT NULL,
	"plan_id" integer,
	"month" integer NOT NULL,
	"actual_volume" numeric(15, 2),
	"recorded_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "mineral_quality" (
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

DO $$ BEGIN
 ALTER TABLE "hr_employees" ADD CONSTRAINT "hr_employees_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "hr_foreign_workers" ADD CONSTRAINT "hr_foreign_workers_emp_id_hr_employees_id_fk" FOREIGN KEY ("emp_id") REFERENCES "public"."hr_employees"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "production_plans" ADD CONSTRAINT "production_plans_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "production_actuals" ADD CONSTRAINT "production_actuals_plan_id_production_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."production_plans"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "mineral_quality" ADD CONSTRAINT "mineral_quality_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
`;

async function main() {
  await db.execute(query);
  console.log("HR & Production tables created successfully.");
  process.exit(0);
}
main().catch(console.error);
