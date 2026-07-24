import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(__dirname, "CheckpointOfficerPage.tsx"), "utf8");

assert.match(
  page,
  /import\s+\{\s*DatePickerField\s*\}\s+from\s+"@\/components\/DatePickerField";/,
  "Checkpoint officer queue date filter should use the shared full-width date picker",
);

assert.match(
  page,
  /<div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-\[minmax\(220px,1fr\)_minmax\(180px,220px\)_minmax\(180px,220px\)_220px\] gap-3[^"]*">/,
  "Checkpoint officer filter toolbar should use stable grid columns instead of an overpacked flex row",
);

assert.match(
  page,
  /<div className="[^"]*w-full[^"]*min-w-\[200px\][^"]*">\s*<DatePickerField[\s\S]*?testId="checkpoint-queue-date"/,
  "Checkpoint officer queue date picker should reserve enough toolbar width",
);

assert.doesNotMatch(
  page,
  /<Input[\s\S]{0,240}type="date"[\s\S]{0,240}data-testid="checkpoint-queue-date"/,
  "Checkpoint officer queue date filter should not use native date input that clips in the toolbar",
);

console.log("Checkpoint officer date filter UI source checks passed");
