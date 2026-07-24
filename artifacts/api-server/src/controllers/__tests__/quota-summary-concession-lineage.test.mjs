import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "../quotas.controller.ts"), "utf8");

assert.match(
  source,
  /concessionProjectIds\??:\s*number\[\]/,
  "QuotaSummaryRow should expose every linked concession project id, not only company/mineral aggregates",
);
assert.match(
  source,
  /concessionProjectId:\s*Number\(plan\.concession_project_id\)/,
  "quota summary plan rows should seed concessionProjectId from quota_plans.concession_project_id",
);
assert.match(
  source,
  /concessionProjectId:\s*Number\(sale\.concession_project_id\)/,
  "quota summary sales rows should seed concessionProjectId from quota_sales.concession_project_id",
);
assert.match(
  source,
  /concessionProjectId:\s*Number\(manifest\.concession_project_id\)/,
  "quota summary movement rows should seed concessionProjectId from transport_manifests.concession_project_id",
);
assert.match(
  source,
  /concessionProjectIds:\s*row\.concessionProjectIds/,
  "quota summary response should emit concessionProjectIds for the admin concession-project page",
);

console.log("Quota summary concession lineage contract passed");
