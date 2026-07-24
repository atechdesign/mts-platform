import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const createForm = readFileSync(
  join(__dirname, "../components/CreateSalesDeclarationForm.tsx"),
  "utf8",
);
const quotaManagement = readFileSync(
  join(__dirname, "QuotaManagementPage.tsx"),
  "utf8",
);

assert.match(
  createForm,
  /from "@\/lib\/salesDeclarationQuota"/,
  "CreateSalesDeclarationForm should use the shared sales-plan quota helper",
);

assert.match(
  createForm,
  /\/api\/quota-sales/,
  "CreateSalesDeclarationForm should load sales plans from quota management",
);

assert.match(
  createForm,
  /\/api\/quota-plans/,
  "CreateSalesDeclarationForm should load annual quota plans after company selection",
);

assert.match(
  createForm,
  /selectedAnnualQuotaId/,
  "CreateSalesDeclarationForm should require an annual quota selection before the sales plan selection",
);

assert.match(
  createForm,
  /filterSalesPlansForDeclaration\([^]*annualQuotaId:\s*selectedAnnualQuotaId/,
  "CreateSalesDeclarationForm should filter sales plans by the selected annual quota",
);

assert.match(
  createForm,
  /buildSalesDeclarationQuotaPayload\(\s*selectedSalesPlan,\s*selectedAnnualQuotaId,?\s*\)/,
  "CreateSalesDeclarationForm submit payload should include the selected salesPlanId and annualQuotaId",
);

assert.match(
  createForm,
  /selectedPlanQuota\.remainingAfterRequest/,
  "CreateSalesDeclarationForm should show remaining quota after this request",
);

assert.match(
  quotaManagement,
  /salesPlanId:\s*selectedApprovedSalesPlan\.raw\?\.id/,
  "QuotaManagementPage declaration shortcut should link to quota_sales.id",
);

assert.match(
  quotaManagement,
  /requireApprovedSalesPlan:\s*true/,
  "QuotaManagementPage declaration shortcut should force backend sales-plan validation",
);

console.log("Sales declaration sales-plan linkage source checks passed");
