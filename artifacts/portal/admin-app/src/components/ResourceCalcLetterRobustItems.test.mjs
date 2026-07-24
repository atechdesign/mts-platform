import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "..");
const letterSource = readFileSync(
  join(__dirname, "ResourceCalcLetter.tsx"),
  "utf8",
);
const storeSource = readFileSync(
  join(srcDir, "lib/calculationStore.ts"),
  "utf8",
);

assert.match(
  letterSource,
  /const items = Array\.isArray\(calc\.items\)\s*\?\s*calc\.items\s*:\s*\[\]/,
  "ResourceCalcLetter must normalize missing legacy calc.items to an empty array before rendering",
);

assert.match(
  letterSource,
  /const firstItem = items\[0\]/,
  "ResourceCalcLetter should read the first row through the normalized items array",
);

assert.doesNotMatch(
  letterSource,
  /calc\.items\[(?:0|\d+)\]/,
  "ResourceCalcLetter must not index calc.items directly because legacy Portal calculations may omit items",
);

assert.doesNotMatch(
  letterSource,
  /calc\.items\.reduce/,
  "ResourceCalcLetter must not reduce calc.items directly because legacy Portal calculations may omit items",
);

assert.match(
  letterSource,
  /calc\.mineral\s*\|\|\s*firstItem\?\.mineralLabel/,
  "ResourceCalcLetter should fall back to calc.mineral when item rows are missing",
);

assert.match(
  storeSource,
  /items:\s*Array\.isArray\(calc\.items\)\s*\?\s*calc\.items\s*:\s*\[\]/,
  "calculationStore must normalize API records with missing items before detail components render",
);

console.log("ResourceCalcLetter missing-items source checks passed");
