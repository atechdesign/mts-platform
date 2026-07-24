import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

const orch = readFileSync(join(servicesDir, "flow04", "transport-quality-orchestration.service.ts"), "utf8");
const life = readFileSync(join(servicesDir, "flow04", "transport-movement-request.service.ts"), "utf8");

test("child creation is gated to accepted + quality_required only", () => {
  assert.match(orch, /tmr\.status !== "accepted"/);
  assert.match(orch, /tmr\.scenario_outcome !== "quality_required"/);
  assert.match(orch, /reason: "not_quality_required"/);
});

test("the child ATTACHES the parent reservation — re-points, never a second hold", () => {
  // The ONLY reservation write is an UPDATE re-pointing the existing held row.
  assert.match(orch, /UPDATE sales_plan_reservations\s*\n\s*SET request_id=\$2/);
  assert.doesNotMatch(orch, /INSERT INTO sales_plan_reservations/);
  assert.match(orch, /parent_reservation_missing/);
});

test("child is bound with source_type=transport_scenario and is idempotent", () => {
  assert.match(orch, /'transport_scenario'/);
  assert.match(orch, /tmr\.child_quality_request_id\)/);
  assert.match(orch, /reason: "already_created"/);
});

test("acceptance enqueues the correct branch transactionally", () => {
  // quality → child orchestration; direct → transport tax/permit (6.4).
  assert.match(life, /scenario_outcome === "quality_required"[\s\S]*eventKey: `tmr:\$\{id\}:quality`/);
  assert.match(life, /scenario_outcome === "direct_permit"[\s\S]*eventKey: `tmr:\$\{id\}:direct_permit`/);
  // Both enqueue inside the same client transaction as the accept.
  assert.match(life, /eventType: "transport_quality_child"/);
});

test("handler is registered at boot", () => {
  const index = readFileSync(join(srcDir, "index.ts"), "utf8");
  assert.match(index, /import \{ registerTransportQualityChildHandler \}/);
  assert.match(index, /registerTransportQualityChildHandler\(\)/);
});

test("[6.3 tail] child SD-issuance backfills the parent, guarded so the standalone path is a no-op", () => {
  const sd = readFileSync(join(servicesDir, "quality-sales-declaration.service.ts"), "utf8");
  // The backfill ONLY runs for a transport child — guarded by the parent id.
  assert.match(sd, /if \(req\.transport_movement_request_id\) \{/);
  assert.match(sd, /UPDATE transport_movement_requests\s*\n\s*SET sales_declaration_id=\$2/);
  assert.match(sd, /consumed_by_type='sales_declaration'/);
  assert.match(sd, /eventType: "quality_child_sd_issued"/);
});
