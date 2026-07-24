import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const read = (relativePath) => readFileSync(join(srcRoot, relativePath), "utf8");

const companyNavSource = read("company/companyNav.ts");
const moduleConfigSource = read("lib/moduleConfig.ts");

const removedCompanyMenuRoutes = [
  "/licenses",
  "/production-monitoring",
  "/e-permit",
  "/tax-declaration",
  "/company-wallet",
  "/reports",
  // Removed from the company portal (2026-07).
  "/transport-movement-request",
  "/transport-manifest",
  "/tracking",
  "/machinery-tracking",
];

function assertRouteAbsentFromArraySource(source, arrayName, route) {
  const escapedRoute = route.replaceAll("/", "\\/");
  assert.doesNotMatch(
    source,
    new RegExp(`${arrayName}[\\s\\S]*["']${escapedRoute}["']`),
    `${route} must not be allowed by ${arrayName}`,
  );
}

for (const route of removedCompanyMenuRoutes) {
  assert.doesNotMatch(
    companyNavSource,
    new RegExp(`to:\\s*["']${route.replaceAll("/", "\\/")}["']`),
    `${route} must not be rendered in the company sidebar navigation`,
  );
  assertRouteAbsentFromArraySource(moduleConfigSource, "COMPANY_PORTAL_ROUTES", route);
}

console.log("Removed company portal menu routes stay out of the sidebar defaults.");
