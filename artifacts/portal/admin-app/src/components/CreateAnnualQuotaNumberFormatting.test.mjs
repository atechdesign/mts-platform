import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "CreateAnnualQuotaForm.tsx"), "utf8");

assert.match(
  source,
  /formatNumber\(p\.concessionArea\)\} Hectare/,
  "selected project concessionArea should be formatted before appending Hectare",
);

assert.match(
  source,
  /formatNumber\(p\.area\)\} Hectare/,
  "selected project fallback area should be formatted before appending Hectare",
);

assert.doesNotMatch(
  source,
  /\$\{p\.(?:concessionArea|area)\} Hectare/,
  "selected project area must not render raw numeric strings like 15000 Hectare",
);

assert.doesNotMatch(
  source,
  /workforceTotal\(row\)\.toLocaleString/,
  "workforce row total should use shared formatNumber helper",
);

assert.doesNotMatch(
  source,
  /FX_TO_LAK\.(?:USD|THB)\.toLocaleString\(\)/,
  "reference FX rates should use shared formatNumber helper",
);

console.log("Create annual quota number formatting source checks passed");
