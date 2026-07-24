import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "ConcessionProjectPageGov.tsx"), "utf8");

assert.match(
  source,
  /const\s+projectLabel\s*=\s*item\.concessionName\s*\?\?\s*item\.extras\?\.projectLabel\s*\?\?\s*item\.extras\?\.concessionName\s*\?\?\s*item\.companyName\s*\?\?\s*""/,
  "concession project rows should display seeded extras.projectLabel before falling back to companyName",
);

assert.match(
  source,
  /concessionName:\s*projectLabel/,
  "normalized concession rows should assign concessionName from the resolved projectLabel",
);

console.log("Concession project dummy label source checks passed");
