import { db } from "../../src/db/index";
import { sql } from "drizzle-orm";

const query = sql`
CREATE TABLE IF NOT EXISTS "stockpiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"location" varchar(255) NOT NULL,
	"staff" varchar(100),
	"cctv_id" varchar(100),
	"company_id" integer,
	"company_name" varchar(255),
	"alert" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "stockpile_zones" (
	"id" serial PRIMARY KEY NOT NULL,
	"stockpile_id" integer NOT NULL,
	"zone_code" varchar(50) NOT NULL,
	"mineral_type" varchar(100) NOT NULL,
	"grade" numeric(5, 2),
	"capacity" numeric(15, 2) NOT NULL,
	"current_amount" numeric(15, 2) DEFAULT '0',
	"status" varchar(50) DEFAULT 'ປົກກະຕິ',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "stockpile_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"stockpile_id" integer NOT NULL,
	"zone_id" integer NOT NULL,
	"truck_plate" varchar(50),
	"action" varchar(20) NOT NULL,
	"quantity" numeric(15, 2) NOT NULL,
	"transaction_time" timestamp DEFAULT now() NOT NULL,
	"driver_name" varchar(100),
	"notes" varchar(255),
	"created_at" timestamp DEFAULT now()
);

DO $$ BEGIN
 ALTER TABLE "stockpiles" ADD CONSTRAINT "stockpiles_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "stockpile_zones" ADD CONSTRAINT "stockpile_zones_stockpile_id_stockpiles_id_fk" FOREIGN KEY ("stockpile_id") REFERENCES "public"."stockpiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "stockpile_transactions" ADD CONSTRAINT "stockpile_transactions_stockpile_id_stockpiles_id_fk" FOREIGN KEY ("stockpile_id") REFERENCES "public"."stockpiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "stockpile_transactions" ADD CONSTRAINT "stockpile_transactions_zone_id_stockpile_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."stockpile_zones"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
`;

async function main() {
  await db.execute(query);
  console.log("Tables created successfully.");
  process.exit(0);
}
main().catch(console.error);
