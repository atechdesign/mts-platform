import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "CustomsPage.tsx"), "utf8");

assert.ok(
  source.includes('q.set("type", "EX")'),
  "Customs page should force /api/customs to export declarations while import data is hidden",
);

assert.ok(
  !source.includes('id: "import"'),
  "Customs page tab list should not expose the Import Duty tab",
);

assert.ok(
  !source.includes('value: "IM" as const'),
  "Customs page type filter should not expose the Import (IM) option",
);
