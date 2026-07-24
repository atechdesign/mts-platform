import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const libDir = dirname(__dirname);
const srcDir = dirname(libDir);

const schemaSql = readFileSync(join(libDir, "transport-movement-schema.ts"), "utf8");

test("self-heal creates the three Flow 04 tables", () => {
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS transport_scenario_rules/);
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS transport_movement_requests/);
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS transport_movement_request_revisions/);
});

test("at most one PUBLISHED rule version per key (default-closed policy needs it)", () => {
  assert.match(
    schemaSql,
    /CREATE UNIQUE INDEX IF NOT EXISTS uniq_scenario_published_key[\s\S]*WHERE status = 'published'/,
  );
});

test("sales_plan_reservations is made source-aware additively (never destructive)", () => {
  assert.match(schemaSql, /ALTER TABLE sales_plan_reservations/);
  assert.match(schemaSql, /ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'standalone_quality'/);
  assert.match(schemaSql, /ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid/);
  assert.match(schemaSql, /ADD COLUMN IF NOT EXISTS consumed_by_type text/);
  // A direct-permit request owns at most one reservation.
  assert.match(
    schemaSql,
    /CREATE UNIQUE INDEX IF NOT EXISTS uniq_reservation_transport_request[\s\S]*WHERE transport_movement_request_id IS NOT NULL/,
  );
});

test("schema is wired into boot (import + create + awaited)", () => {
  const index = readFileSync(join(srcDir, "index.ts"), "utf8");
  assert.match(index, /import \{ ensureTransportMovementSchema \} from "\.\/lib\/transport-movement-schema"/);
  assert.match(index, /const transportMovementReady = ensureTransportMovementSchema\(\)/);
  assert.match(index, /await transportMovementReady/);
});

test("drizzle table barrel re-exports the new schema module", () => {
  const barrel = readFileSync(join(srcDir, "db", "schema", "index.ts"), "utf8");
  assert.match(barrel, /export \* from "\.\/transport-movement-requests"/);
});
