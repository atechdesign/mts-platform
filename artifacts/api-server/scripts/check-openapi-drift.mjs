import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import YAML from "yaml";

/**
 * OpenAPI fragment drift check (Workflow v2 Task 0.1).
 *
 * Fails when a fragment under api-spec/fragments/ defines a schema that is NOT
 * present in the assembled api-spec/openapi.yaml — i.e. someone edited a
 * fragment without re-running the assembler. Additive by design (assembler
 * keeps the main version on collision), so it never false-fails on the existing
 * duplicate-schema fragments. Run after `openapi:assemble`.
 */
const specDir = path.resolve(import.meta.dirname, "..", "api-spec");
const main = YAML.parse(
  fs.readFileSync(path.join(specDir, "openapi.yaml"), "utf-8"),
);
const mainSchemas = new Set(Object.keys(main?.components?.schemas ?? {}));
const mainParams = new Set(Object.keys(main?.components?.parameters ?? {}));

const fragDir = path.join(specDir, "fragments");
const fragments = fs
  .readdirSync(fragDir)
  .filter((f) => f.endsWith(".yaml"))
  .sort();

const missing = [];
let checkedSchemas = 0;
let checkedParams = 0;
for (const file of fragments) {
  const frag = YAML.parse(fs.readFileSync(path.join(fragDir, file), "utf-8"));
  for (const name of Object.keys(frag?.schemas ?? {})) {
    checkedSchemas += 1;
    if (!mainSchemas.has(name)) missing.push(`schema ${name} (from ${file})`);
  }
  for (const name of Object.keys(frag?.parameters ?? {})) {
    checkedParams += 1;
    if (!mainParams.has(name)) missing.push(`parameter ${name} (from ${file})`);
  }
}

assert.equal(
  missing.length,
  0,
  `OpenAPI drift detected — a fragment changed without re-assembly. Run\n` +
    `  node --import tsx scripts/assemble-openapi.ts\n` +
    `Missing from openapi.yaml:\n  ${missing.join("\n  ")}`,
);

// Sanity: assembly preserved the document shell + content.
assert.equal(main.openapi, "3.1.0", "openapi.yaml lost its version header");
assert.ok(
  Object.keys(main.paths ?? {}).length > 100,
  "openapi.yaml paths look truncated",
);

// Workflow v2 shared contract must be present.
for (const s of [
  "WorkflowV2SuccessEnvelope",
  "WorkflowV2ListEnvelope",
  "WorkflowV2Error",
  "AnnualPaymentOrderStatus",
  "MovementPhysicalStatus",
]) {
  assert.ok(mainSchemas.has(s), `missing shared Workflow v2 schema: ${s}`);
}
for (const p of ["IdempotencyKeyHeader", "ExpectedVersionQuery"]) {
  assert.ok(mainParams.has(p), `missing shared Workflow v2 parameter: ${p}`);
}

console.log(
  `OpenAPI fragment drift check passed: ${checkedSchemas} fragment schemas + ${checkedParams} parameters present in openapi.yaml (${mainSchemas.size} schemas, ${Object.keys(main.paths ?? {}).length} paths total).`,
);
