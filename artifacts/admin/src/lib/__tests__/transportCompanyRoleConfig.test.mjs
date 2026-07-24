import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const moduleConfig = readFileSync(join(__dirname, "../moduleConfig.ts"), "utf8");

assert.match(
  moduleConfig,
  /ບໍລິສັດຂົນສົ່ງ:\s*"transport_company"/,
  "role label map should expose the private transport-company role",
);

assert.match(
  moduleConfig,
  /"Transport Company":\s*"transport_company"/,
  "English role label should resolve to transport_company",
);

assert.match(
  moduleConfig,
  /"transport_company"/,
  "transport_company should be treated as a built-in role key",
);

assert.match(
  moduleConfig,
  /transport_company:\s*\[\s*"dashboard",\s*"logistics"\s*\]/,
  "transport_company fallback modules should be dashboard + logistics",
);

assert.match(
  moduleConfig,
  /transport_director:\s*\[\s*"dashboard",\s*"logistics"\s*\]/,
  "transport_director can remain available for future government transport authority use",
);

console.log("Transport company role config source checks passed");
