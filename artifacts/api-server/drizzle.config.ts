import { defineConfig } from "drizzle-kit";
import path from "path";
import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";

import * as dotenv from "dotenv";
dotenv.config({ path: path.join(__dirname, ".env") });

import * as schema from "./src/db/schema/index";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL, ensure the database is provisioned");
}

// Only let drizzle-kit push consider tables that are actually declared in our
// schema. The live database still has many legacy/retired tables (some with
// real data) that predate the current schema and are no longer referenced in
// code. Without this filter, `drizzle-kit push` introspects the ENTIRE public
// schema and can pair those legacy tables up with newly added ones as
// "rename" candidates — which it may resolve by silently dropping the legacy
// table (with data) instead of just creating the new one. Scoping
// `tablesFilter` to exactly the table names present in code means push only
// ever diffs against tables we actually manage, so unrelated legacy tables
// are left untouched no matter what.
const managedTableNames = Object.values(schema)
  .filter((value): value is PgTable => is(value, PgTable))
  .map((table) => getTableName(table));

export default defineConfig({
  schema: path.join(__dirname, "./src/db/schema/index.ts"),
  out: path.join(__dirname, "./drizzle"),
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
  tablesFilter: managedTableNames,
});
