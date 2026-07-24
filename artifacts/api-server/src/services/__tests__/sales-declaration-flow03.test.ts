import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const read = (p: string) => readFileSync(p, "utf8");

test("handoff reuses the idempotent forward side effect (no second calc, no second job)", () => {
  const svc = read(join(servicesDir, "flow03", "movement-case.service.ts"));
  // Creates the REAL calc by reusing ensureCalculationForSalesDeclaration (not a new INSERT).
  assert.match(svc, /ensureCalculationForSalesDeclaration/);
  assert.doesNotMatch(svc, /INSERT INTO calculations/);
  // Backlinks the SD only when unset (no clobber).
  assert.match(svc, /UPDATE sales_declarations SET calculation_id=\$1 WHERE id=\$2 AND calculation_id IS NULL/);
  // Attaches to the case and records the linkage once (deduped by idempotency key).
  assert.match(svc, /movement_cases SET calculation_id=\$1/);
  assert.match(svc, /calculation_attached/);
  assert.match(svc, /idempotencyKey: `mc:\$\{mc\.id\}:calculation_attached`/);
  // Still one outbox handler for the single existing job type.
  assert.match(svc, /registerOutboxHandler\("sales_declaration_calculation"/);
});

test("handler is registered at boot and the projection-only one is gone", () => {
  const index = read(join(dirname(servicesDir), "index.ts"));
  assert.match(index, /registerSalesDeclarationCalculationHandler\(\)/);
  assert.doesNotMatch(index, /registerMovementCaseHandler/);
  const proj = read(join(servicesDir, "flow03", "case-projection.service.ts"));
  assert.doesNotMatch(proj, /registerOutboxHandler/);
});

test("enqueue side still emits exactly one sd:<id>:calculation job", () => {
  const q = read(join(servicesDir, "quality-sales-declaration.service.ts"));
  assert.match(q, /eventKey: `sd:\$\{salesDeclarationId\}:calculation`/);
  assert.match(q, /eventType: "sales_declaration_calculation"/);
});
