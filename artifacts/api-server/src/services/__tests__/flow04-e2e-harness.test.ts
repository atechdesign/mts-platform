import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
// src/services/__tests__ → repo root is three up.
const root = dirname(dirname(dirname(__dirname)));
const e2e = readFileSync(join(root, "scripts", "flow04-e2e.ts"), "utf8");

test("the Flow 04 E2E harness hard-refuses a production DB target", () => {
  assert.match(e2e, /if \(\/mts_prod_db\|:5555\/\.test\(SCRATCH\)\) \{[\s\S]*process\.exit\(2\)/);
});

test("it exercises BOTH scenarios end-to-end through the real services", () => {
  assert.match(e2e, /Scenario 1: DIRECT/);
  assert.match(e2e, /Scenario 2: QUALITY/);
  // direct path → shared issuer + direct_permit consume + zero SDs
  assert.match(e2e, /issueDirectTransportPermit/);
  assert.match(e2e, /ZERO Sales Declarations on the direct path/);
  // quality path → shared reservation child + parent backfill
  assert.match(e2e, /ensureTransportQualityChild/);
  assert.match(e2e, /parent request backfilled with the child SD/);
});

test("it is wired as a runnable package script", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(pkg.scripts["flow04:e2e"], "node --import tsx ./scripts/flow04-e2e.ts");
});

test("Flow 05 + Flow 06 E2E harnesses exist, are prod-guarded, and are wired", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  for (const flow of ["flow05", "flow06"]) {
    const src = readFileSync(join(root, "scripts", `${flow}-e2e.ts`), "utf8");
    assert.match(src, /if \(\/mts_prod_db\|:5555\/\.test\(SCRATCH\)\) \{[\s\S]*process\.exit\(2\)/, `${flow} prod-guard`);
    assert.equal(pkg.scripts[`${flow}:e2e`], `node --import tsx ./scripts/${flow}-e2e.ts`, `${flow} script wired`);
  }
});
