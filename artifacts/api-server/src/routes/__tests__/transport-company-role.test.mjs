import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const apiRoot = join(__dirname, "../../..");

const seedTransportRole = readFileSync(
  join(apiRoot, "scripts/seed-transport-role.ts"),
  "utf8",
);
const seedDepartmentRoles = readFileSync(
  join(apiRoot, "scripts/seed-department-roles.ts"),
  "utf8",
);
const transportDataRoute = readFileSync(
  join(apiRoot, "src/routes/transport-data.ts"),
  "utf8",
);
const companiesRoute = readFileSync(
  join(apiRoot, "src/routes/companies.ts"),
  "utf8",
);
const authRoute = readFileSync(join(apiRoot, "src/routes/auth.ts"), "utf8");
const resolveCompany = readFileSync(
  join(apiRoot, "src/lib/resolve-company.ts"),
  "utf8",
);

assert.match(
  seedTransportRole,
  /transport_company/,
  "transport seed should create a company-scoped transport_company role",
);

assert.match(
  seedTransportRole,
  /transport@mts\.test/,
  "transport seed should keep the requested transport@mts.test login",
);

assert.match(
  seedTransportRole,
  /category[\s\S]*transport/,
  "transport@mts.test should be a transport-category company account",
);

assert.match(
  seedTransportRole,
  /company_id|companyId/,
  "transport@mts.test should be linked to the sample transport company via company_id",
);

assert.match(
  seedTransportRole,
  /ສະບາຍດີ ຂົນສົ່ງ/,
  "transport seed should create the sample transport company",
);

assert.match(
  seedTransportRole,
  /driver_license/,
  "transport seed should insert sample driver-license data with the fleet rows",
);

assert.equal(
  [...seedTransportRole.matchAll(/plate_number:\s*"/g)].length,
  5,
  "transport seed should define five sample vehicles",
);

assert.equal(
  [...seedTransportRole.matchAll(/driver:\s*"/g)].length,
  5,
  "transport seed should define five sample drivers",
);

assert.match(
  seedTransportRole,
  /UPDATE company_vehicles[\s\S]*company_id = \$1/,
  "company vehicle updates should reference company_id parameter to avoid unused SQL parameters",
);

assert.doesNotMatch(
  seedDepartmentRoles,
  /email:\s*"transport@mts\.test"[\s\S]*role:\s*"transport_director"/,
  "department seed must not overwrite transport@mts.test back to a government transport_director",
);

assert.match(
  transportDataRoute,
  /TRANSPORT_COMPANY_ROLES/,
  "transport-data route should identify transport-company roles separately from government roles",
);

assert.match(
  transportDataRoute,
  /resolveTransportCompanyId/,
  "transport manifest queries should resolve the logged-in transport provider company",
);

assert.match(
  transportDataRoute,
  /company_vehicles[\s\S]*transportCompanyId|transportCompanyId[\s\S]*company_vehicles/,
  "manifest list/create logic should scope transport-company users through company_vehicles.company_id",
);

assert.match(
  companiesRoute,
  /isTransportCompanyVehicleScope/,
  "company vehicle listing should explicitly allow selected transport-company vehicle scope",
);

assert.match(
  companiesRoute,
  /stage[\s\S]*transport_company/,
  "company vehicle listing should only expose another company's fleet when that company is a transport company",
);

assert.match(
  transportDataRoute,
  /assertVehicleCompanyAllowedForBatch/,
  "manifest batch create should validate requested transportCompanyId before using its vehicles",
);

assert.match(
  transportDataRoute,
  /vehicleCompanyIds[\s\S]*companyId[\s\S]*requestedTransportCompanyId[\s\S]*vehicleCompanyIds\.push/,
  "manifest batch create should allow mixed owner + selected transport-company vehicles in one batch",
);

assert.match(
  transportDataRoute,
  /WHERE company_id = ANY\(\$1::int\[\]\)[\s\S]*id = ANY\(\$2::int\[\]\)/,
  "manifest batch vehicle lookup should fetch vehicles from every allowed vehicle-company id",
);

assert.match(
  transportDataRoute,
  /movement permit company or selected transport company/,
  "manifest batch mismatch errors should mention both allowed vehicle sources",
);

assert.match(
  transportDataRoute,
  /TRANSPORT_COMPANY_STAGE/,
  "manifest batch create should distinguish transport-company vehicle providers from permit-owner vehicles",
);

assert.match(
  transportDataRoute,
  /vehicle_company_id/,
  "transport manifest list should expose the selected truck owner's company id for internal/external vehicle display",
);

assert.match(
  transportDataRoute,
  /vehicle_company_name/,
  "transport manifest list should expose the selected truck owner's company name for vehicle detail modals",
);

assert.match(
  transportDataRoute,
  /tax_declarations[\s\S]*manifest_id = tm\.id/,
  "transport manifest list should join per-truck tax_declarations by manifest_id",
);

assert.match(
  transportDataRoute,
  /tax_payment_status/,
  "transport manifest list should expose per-truck tax payment status",
);

assert.match(
  authRoute,
  /TRANSPORT_ADMIN_ROLES/,
  "admin login gate should allow transport-category users only for transport admin roles",
);

assert.doesNotMatch(
  resolveCompany,
  /GOVERNMENT_ROLES[\s\S]*transport_company/,
  "transport_company must stay company-scoped, not government-scoped",
);

console.log("Transport company role source checks passed");
