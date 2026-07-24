import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const svc = readFileSync(join(servicesDir, "flow04", "transport-direct-permit.service.ts"), "utf8");

test("a direct-source case has no SD and is held at awaiting_transport_authorization", () => {
  assert.match(svc, /source_type[\s\S]*'direct_transport'[\s\S]*'awaiting_transport_authorization', 'not_assessed', 'planned'/);
  // The INSERT column list has no sales_declaration_id — the direct path has none.
  assert.doesNotMatch(svc, /sales_declaration_id/);
});

test("creation is gated to accepted + direct_permit and idempotent", () => {
  assert.match(svc, /tmr\.status !== "accepted"/);
  assert.match(svc, /tmr\.scenario_outcome !== "direct_permit"/);
  assert.match(svc, /reason: "not_direct_permit"/);
  assert.match(svc, /tmr\.movement_case_id\)/);
  assert.match(svc, /ON CONFLICT \(transport_movement_request_id\) WHERE transport_movement_request_id IS NOT NULL DO NOTHING/);
});

test("the parent request backlinks the case + handler is registered", () => {
  assert.match(svc, /SET movement_case_id=\$2, adopted_case_id=\$2/);
  const index = readFileSync(join(srcDir, "index.ts"), "utf8");
  assert.match(index, /registerTransportDirectPermitHandler\(\)/);
});

test("movement_cases is made source-aware + SD-nullable additively (real constraint)", () => {
  const flow03 = readFileSync(join(srcDir, "lib", "flow03-schema.ts"), "utf8");
  assert.match(flow03, /ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'quality_sales_declaration'/);
  assert.match(flow03, /ALTER COLUMN sales_declaration_id DROP NOT NULL/);
  assert.match(flow03, /uniq_mc_transport_request/);
});
