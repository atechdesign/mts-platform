import { db } from "../../src/db/index";
import { sql } from "drizzle-orm";

const query = sql`
CREATE TABLE IF NOT EXISTS "transport_vehicles" (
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

CREATE TABLE IF NOT EXISTS "transport_routes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"origin" varchar(255),
	"destination" varchar(255),
	"distance_km" numeric(10, 2),
	"estimated_hours" numeric(5, 2),
	"status" varchar(50) DEFAULT 'ເປີດ',
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "transport_permits" (
	"id" serial PRIMARY KEY NOT NULL,
	"permit_no" varchar(100) NOT NULL,
	"vehicle_id" integer,
	"route_id" integer,
	"driver_name" varchar(255),
	"mineral_type" varchar(100),
	"quantity" numeric(15, 2),
	"unit" varchar(20) DEFAULT 'ໂຕນ',
	"status" varchar(50) DEFAULT 'ລໍຖ້າ',
	"issued_at" timestamp,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

DO $$ BEGIN
 ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "transport_permits" ADD CONSTRAINT "transport_permits_vehicle_id_transport_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "transport_permits" ADD CONSTRAINT "transport_permits_route_id_transport_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
`;

async function main() {
  await db.execute(query);
  console.log("Transport tables created successfully.");
  process.exit(0);
}
main().catch(console.error);
