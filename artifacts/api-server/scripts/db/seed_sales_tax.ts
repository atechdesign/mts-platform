import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import path from "path";

config({ path: "../../.env" });

const { Client } = pg;

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await client.connect();
  
  await client.query(`
    CREATE TABLE IF NOT EXISTS sales_declarations (
      id SERIAL PRIMARY KEY,
      company_id INTEGER REFERENCES companies(id),
      mineral_type VARCHAR(100),
      volume NUMERIC(15,2),
      buyer_type VARCHAR(50),
      buyer_name VARCHAR(255),
      price NUMERIC(15,2),
      total_value NUMERIC(15,2),
      shipment_id VARCHAR(100),
      sale_date TIMESTAMP,
      status VARCHAR(50) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  await client.query(`
    CREATE TABLE IF NOT EXISTS tax_assessments (
      id SERIAL PRIMARY KEY,
      company_id INTEGER REFERENCES companies(id),
      tax_type VARCHAR(100),
      assessed_amount NUMERIC(15,2),
      paid_amount NUMERIC(15,2) DEFAULT 0,
      balance NUMERIC(15,2),
      due_date TIMESTAMP,
      status VARCHAR(50) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log("Tables created via raw SQL.");

  const db = drizzle(client);

  console.log("Seeding Sales Declarations...");
  await client.query(`
    INSERT INTO sales_declarations (company_id, mineral_type, volume, buyer_type, buyer_name, price, total_value, shipment_id, sale_date, status)
    VALUES 
      (1, 'gold', 5200, 'export', 'China Gold Corp', 1850, 9620000, 'SHP-2026-0041', '2026-03-10', 'confirmed'),
      (2, 'copper', 12500, 'export', 'Vietnam Steel', 280, 3500000, 'SHP-2026-0042', '2026-03-08', 'confirmed'),
      (3, 'iron', 8000, 'domestic', 'ໂຮງງານເຫຼັກລາວ', 120, 960000, 'SHP-2026-0043', '2026-03-05', 'pending'),
      (5, 'coal', 15000, 'export', 'Thai Power Co.', 95, 1425000, 'SHP-2026-0044', '2026-03-01', 'confirmed'),
      (4, 'zinc', 6500, 'export', 'Yunnan Metals', 310, 2015000, 'SHP-2026-0045', '2026-02-28', 'confirmed')
    ON CONFLICT DO NOTHING;
  `);

  console.log("Seeding Tax Assessments...");
  await client.query(`
    INSERT INTO tax_assessments (company_id, tax_type, assessed_amount, paid_amount, balance, due_date, status)
    VALUES 
      (1, 'profit', 3200000, 3200000, 0, '2025-12-15', 'paid'),
      (3, 'profit', 2800000, 2100000, 700000, '2025-12-10', 'partial'),
      (2, 'vat', 1950000, 1950000, 0, '2025-12-08', 'paid'),
      (5, 'income', 1500000, 0, 1500000, '2025-11-30', 'overdue'),
      (4, 'export', 980000, 980000, 0, '2025-12-12', 'paid'),
      (4, 'profit', 750000, 750000, 0, '2025-12-05', 'paid'),
      (6, 'vat', 620000, 310000, 310000, '2025-12-20', 'partial'),
      (8, 'income', 450000, 0, 450000, '2025-11-25', 'overdue')
    ON CONFLICT DO NOTHING;
  `);

  console.log("Seeding completed successfully.");
  await client.end();
}

main().catch(console.error);
