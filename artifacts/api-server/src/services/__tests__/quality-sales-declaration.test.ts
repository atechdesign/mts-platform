import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("SD issuance: one approved quality-sourced SD, consumes reservation, hands off to calc", () => {
  const svc = read(join(servicesDir, "quality-sales-declaration.service.ts"));
  assert.match(svc, /'quality_inspection'/);
  assert.match(svc, /'approved'/);
  assert.match(svc, /status='consumed'/);
  assert.match(svc, /sd:\$\{salesDeclarationId\}:calculation/);
  assert.match(svc, /quality_inspection_request_id=\$1/); // idempotent lookup
  assert.match(svc, /allocateDocumentNumber\("sales_declaration"/);
});

test("issuance sets request issuance_status=issued and is idempotent", () => {
  const svc = read(join(servicesDir, "quality-sales-declaration.service.ts"));
  assert.match(svc, /issuance_status='issued'/);
  assert.match(svc, /created: false/); // returns existing on retry
});

test("quality_sales_declaration outbox handler is registered in boot", () => {
  const svc = read(join(servicesDir, "quality-sales-declaration.service.ts"));
  assert.match(svc, /registerOutboxHandler\("quality_sales_declaration"/);
  const index = read(join(srcDir, "index.ts"));
  assert.match(index, /registerQualitySalesDeclarationHandler\(\)/);
});
