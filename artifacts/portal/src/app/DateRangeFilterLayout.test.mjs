import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(
  resolve("admin-app/src/components/DateRangeFilter.tsx"),
  "utf8",
);

assert.match(
  source,
  /grid grid-cols-\[220px_minmax\(0,1fr\)\]/,
  "Portal admin-app DateRangeFilter should reserve enough width for long preset range labels",
);

assert.match(
  source,
  /rounded-lg text-xs flex items-center justify-between gap-2 min-w-0 transition-colors/,
  "Portal admin-app DateRangeFilter preset rows should allow children to shrink without wrapping the row",
);

assert.match(
  source,
  /<span className="min-w-0 truncate">\{lo \? p\.lo : p\.en\}<\/span>/,
  "Portal admin-app DateRangeFilter preset labels should truncate before pushing the date range to a new line",
);

assert.match(
  source,
  /text-\[10px\] tabular-nums shrink-0 whitespace-nowrap text-right/,
  "Portal admin-app DateRangeFilter preset date range metadata should stay on one line",
);

console.log("Portal admin-app DateRangeFilter layout source checks passed");
