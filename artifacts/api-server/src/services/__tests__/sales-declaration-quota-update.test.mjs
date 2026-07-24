import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const productionService = readFileSync(
  join(servicesDir, "production.service.ts"),
  "utf8",
);
const controllersDir = join(dirname(servicesDir), "controllers");
const productionController = readFileSync(
  join(controllersDir, "production.controller.ts"),
  "utf8",
);

assert.match(
  productionService,
  /excludeDeclarationId\?:\s*number/,
  "sales-plan quota validation should exclude the declaration being edited",
);

assert.match(
  productionService,
  /id\s*<>\s*\$2/,
  "sales-plan used-volume query should ignore the current declaration on update",
);

assert.match(
  productionService,
  /SALES_PLAN_ANNUAL_QUOTA_MISMATCH/,
  "sales-plan validation should reject an annual quota that does not own the selected sales plan",
);

assert.match(
  productionService,
  /updateSalesDeclaration[\s\S]*resolveApprovedSalesPlanForDeclaration\([^]*excludeDeclarationId:\s*id/,
  "updateSalesDeclaration should reuse the approved sales-plan quota validation",
);

assert.match(
  productionService,
  /patch\.salesPlanId\s*=\s*salesPlan\.id/,
  "updateSalesDeclaration should patch the selected sales plan lineage",
);

assert.match(
  productionService,
  /patch\.annualQuotaId\s*=\s*salesPlan\.quotaPlanId/,
  "updateSalesDeclaration should patch the selected annual quota lineage",
);

assert.match(
  productionController,
  /SALES_PLAN_ANNUAL_QUOTA_MISMATCH/,
  "update/create sales declaration controller should return a business error for annual quota mismatch",
);

console.log("Sales declaration quota update source checks passed");
