import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "CreateAnnualQuotaForm.tsx"), "utf8");

assert.match(
  source,
  /const name\s*=\s*p\.extras\?\.projectLabel\s*\|\|\s*p\.extras\?\.concessionName\s*\|\|\s*p\.concessionName\s*\|\|\s*p\.description\s*\|\|\s*p\.companyName\s*\|\|\s*`Project \$\{p\.id\}`;/,
  "annual quota project picker should prefer seeded project labels before verbose descriptions",
);

console.log("Create annual quota project label source checks passed");
