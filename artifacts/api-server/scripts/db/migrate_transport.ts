import pg from "pg";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  console.log("Starting DB schema updates for transport...");
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS "transport_checkpoints" (
        "id" varchar(50) PRIMARY KEY NOT NULL,
        "name" varchar(255) NOT NULL,
        "name_en" varchar(255),
        "country" varchar(100),
        "region" varchar(100),
        "officers" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    console.log("transport_checkpoints table created/exists.");

    // Alter transport_permits
    await client.query(`
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "company_name" varchar(255);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "plate" varchar(50);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "driver_license" varchar(100);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "mineral_type_en" varchar(100);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "origin" varchar(255);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "destination_checkpoint_id" varchar(50);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "concession" varchar(255);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "permit_date" varchar(20);
      ALTER TABLE "transport_permits" ADD COLUMN IF NOT EXISTS "arrival_time" varchar(20);
    `);
    console.log("transport_permits table altered.");

  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
