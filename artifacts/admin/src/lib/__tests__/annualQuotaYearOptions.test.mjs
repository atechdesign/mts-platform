import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(__dirname, "../annualQuotaYearOptions.ts");
const source = readFileSync(sourcePath, "utf8");

const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", outputText);
run(module, module.exports);

const { buildAnnualQuotaYearOptions } = module.exports;

assert.deepEqual(buildAnnualQuotaYearOptions(2026), [
  "2026",
  "2027",
  "2028",
  "2029",
]);

const options = buildAnnualQuotaYearOptions(2026);
assert.equal(options.includes("2025"), false);
assert.equal(options.includes("2024"), false);
