import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "DateRangeFilter.tsx"), "utf8");

assert.match(
  source,
  /grid grid-cols-\[220px_minmax\(0,1fr\)\]/,
  "DateRangeFilter should reserve enough width for long preset range labels",
);

assert.match(
  source,
  /rounded-lg text-xs flex items-center justify-between gap-2 min-w-0 transition-colors/,
  "DateRangeFilter preset rows should allow children to shrink without wrapping the row",
);

assert.match(
  source,
  /<span className="min-w-0 truncate">\{lo \? p\.lo : p\.en\}<\/span>/,
  "DateRangeFilter preset labels should truncate before pushing the date range to a new line",
);

assert.match(
  source,
  /text-\[10px\] tabular-nums shrink-0 whitespace-nowrap text-right/,
  "DateRangeFilter preset date range metadata should stay on one line",
);

console.log("DateRangeFilter layout source checks passed");
