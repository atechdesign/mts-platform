import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const apiRoot = join(__dirname, "../../..");

function read(relPath) {
  const filePath = join(apiRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

const routeSource = read("src/routes/company-machineries.ts");
const schemaSource = read("src/db/schema/machineries.ts");

assert.match(
  schemaSource,
  /companyMachineryContractsTable/,
  "machinery schema should define a yearly contract history table",
);

assert.match(
  schemaSource,
  /pgTable\("company_machinery_contracts"/,
  "contract rows should persist in company_machinery_contracts",
);

assert.match(
  routeSource,
  /CREATE TABLE IF NOT EXISTS company_machinery_contracts/,
  "runtime table sync should create the contract history table",
);

assert.match(
  routeSource,
  /attachCurrentContracts/,
  "GET /api/company-machineries should attach the current contract to each row",
);

assert.match(
  routeSource,
  /currentContract/,
  "company-machineries list response should expose currentContract as an additive field",
);

assert.match(
  routeSource,
  /router\.get\("\/:id\/contracts"/,
  "API should expose machinery contract history by machinery id",
);

assert.match(
  routeSource,
  /router\.post\("\/:id\/contracts"/,
  "API should expose yearly contract renewal creation by machinery id",
);

assert.match(
  routeSource,
  /contractYear/,
  "contract renewal payload should normalize a yearly contract year",
);

assert.match(
  routeSource,
  /CONFLICT/,
  "duplicate yearly contracts should return a conflict-style error",
);

console.log("Company machinery yearly contract API guards passed");
