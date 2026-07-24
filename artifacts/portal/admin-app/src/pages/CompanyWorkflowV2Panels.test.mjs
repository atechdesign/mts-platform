import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = __dirname;
const srcDir = dirname(pagesDir);
const read = (path) => readFileSync(path, "utf8");

const quotaPage = read(join(pagesDir, "QuotaManagementPage.tsx"));
const quotaDetailPagePath = join(pagesDir, "QuotaManagementDetailPage.tsx");
const quotaDetailPage = existsSync(quotaDetailPagePath)
  ? read(quotaDetailPagePath)
  : "";
const createAnnualForm = read(join(srcDir, "components/CreateAnnualQuotaForm.tsx"));
const qualityPage = read(join(pagesDir, "MineralQualityPage.tsx"));
const qualityCreatePagePath = join(pagesDir, "MineralQualityCreatePage.tsx");
const qualityCreatePage = existsSync(qualityCreatePagePath)
  ? read(qualityCreatePagePath)
  : "";
const qualityPanel = read(
  join(srcDir, "components/quality-inspection/CompanyQualityInspectionWorkflowPanel.tsx"),
);
const appSource = read(join(srcDir, "App.tsx"));
const moduleConfigSource = read(join(srcDir, "lib/moduleConfig.ts"));

assert.doesNotMatch(
  quotaPage,
  /CompanyAnnualPlanWorkflowPanel/,
  "quota-management should not render a separate Flow 01 request panel; requests belong on /quota-management/create-annual",
);
assert.match(
  createAnnualForm,
  /fetch\("\/api\/annual-plan-applications"/,
  "create-annual should submit annual quota requests through the Flow 01 annual-plan application route",
);
assert.doesNotMatch(
  createAnnualForm,
  /fetch\("\/api\/quota-requests"/,
  "create-annual should not keep submitting through the legacy quota-requests workflow",
);
assert.doesNotMatch(
  quotaPage,
  /WorkflowPaymentStepCard|Annual Plan fee|annual-plan-payment-step/,
  "quota-management list page should not render the Annual Plan fee payment card; payment belongs on the item detail page",
);
assert.match(
  quotaPage,
  /navigateQuotaDetail/,
  "quota-management rows should navigate to a dedicated quota item detail page",
);
assert.match(
  quotaPage,
  /\/quota-management\/quota-detail\?/,
  "quota-management row navigation should target /quota-management/quota-detail with query identity",
);
assert.ok(
  existsSync(quotaDetailPagePath),
  "quota-management item detail should live on a dedicated QuotaManagementDetailPage",
);
assert.match(
  quotaDetailPage,
  /WorkflowPaymentStepCard/,
  "quota detail page should render the Annual Plan fee QR/payment card",
);
assert.match(
  quotaDetailPage,
  /data-testid="annual-quota-workflow-rail"/,
  "quota detail page should render a workflow side rail like resource-calculation detail",
);
assert.match(
  quotaDetailPage,
  /data-testid="annual-plan-detail-payment-step"/,
  "quota detail page should expose a stable test id around the Annual Plan fee payment card",
);
assert.match(
  quotaDetailPage,
  /\/api\/annual-plan-applications\/me\?pageSize=50/,
  "quota detail page should load the company's annual-plan applications for QR/payment state",
);
assert.match(
  quotaDetailPage,
  /\/api\/annual-plan-applications\/\$\{encodeURIComponent\(annualApplication\.id\)\}\/payment-session/,
  "quota detail page should be able to create Annual Plan fee QR sessions",
);
assert.match(
  quotaDetailPage,
  /buildAnnualPaymentUrl/,
  "quota detail page should convert Annual Plan payment tokens into public /taxris-payment links",
);
assert.match(
  quotaDetailPage,
  /paymentLink=\{annualPaymentPublicUrl\}/,
  "quota detail page should pass a public payment link into the QR card",
);
assert.match(
  quotaDetailPage,
  /const readyToActivate = paid && hasCertificate/,
  "quota detail workflow should wait for both payment and certificate before starting quota activation",
);
assert.match(
  quotaDetailPage,
  /const activated = readyToActivate && row\?\.approvalStatus === "approved"/,
  "quota detail workflow should activate quota only after payment, certificate, and quota approval are all present",
);
assert.doesNotMatch(
  quotaDetailPage,
  /state:\s*row\?\.approvalStatus === "approved"\s*\?\s*"completed"\s*:\s*"pending"/,
  "quota detail workflow should not mark the activation step completed from quota approval alone",
);
assert.match(
  quotaDetailPage,
  /\/api\/dev\/payment-orders\/\$\{encodeURIComponent\(annualPaymentOrderId\)\}\/confirm/,
  "quota detail page should keep the local/dev payment confirmation path",
);
assert.match(
  appSource,
  /import \{ QuotaManagementDetailPage \} from "@admin\/pages\/QuotaManagementDetailPage"/,
  "App should import the quota-management item detail page",
);
assert.match(
  appSource,
  /path="\/quota-management\/quota-detail"[\s\S]*?component=\{QuotaManagementDetailPage\}/,
  "App should route /quota-management/quota-detail to the quota item detail page",
);
assert.match(
  moduleConfigSource,
  /COMPANY_PORTAL_ROUTES[\s\S]*"\/quota-management\/quota-detail"/,
  "company portal route allow-list should include /quota-management/quota-detail",
);
assert.match(
  quotaPage,
  /\/api\/annual-plan-applications\/me\?pageSize=50/,
  "quota-management should load the company's annual-plan applications for the payment gate",
);
assert.doesNotMatch(
  quotaPage,
  /\/api\/annual-plan-applications\/\$\{encodeURIComponent\(annualApplication\.id\)\}\/payment-session/,
  "quota-management list page should not create Annual Plan fee QR sessions",
);
assert.doesNotMatch(
  quotaPage,
  /\/api\/dev\/payment-orders\/\$\{encodeURIComponent\(annualPaymentOrderId\)\}\/confirm/,
  "quota-management list page should not expose local/dev payment confirmation",
);
assert.match(
  quotaPage,
  /annual-plan-certificates\/\$\{encodeURIComponent\(r\.annualCertificateId\)\}\/document/,
  "quota-management should expose scoped annual certificate document downloads in the existing quota UI",
);
assert.match(
  quotaPage,
  /data-testid=\{`company-annual-certificate-document-\$\{r\.annualCertificateId\}`\}/,
  "annual certificate document link should have a stable test id",
);

assert.doesNotMatch(
  qualityPage,
  /CompanyQualityInspectionWorkflowPanel/,
  "mineral-quality should not render the Flow 02 quality-inspection form panel; this route is a stats/history surface",
);
assert.doesNotMatch(
  qualityPage,
  /apiJson\("\/api\/production\/mineral-quality",\s*\{\s*method:\s*"POST"/s,
  "mineral-quality should not submit quality results directly from the list page",
);
assert.doesNotMatch(
  qualityPage,
  /setForm|createMutation|inputMode="decimal"|ຟອມສົ່ງຜົນກວດ|Quality Result Form/,
  "mineral-quality should not show an inline quality submission form",
);
assert.match(
  qualityPage,
  /<KpiCard/,
  "mineral-quality should keep card stats on the page",
);
assert.match(
  qualityPage,
  /Quality history|ປະຫວັດຜົນກວດ/,
  "mineral-quality should keep the quality history list on the page",
);
assert.match(
  qualityPage,
  /navigate\("\/mineral-quality\/create"\)/,
  "mineral-quality list page should provide a button that navigates to the separate quality submission form",
);
assert.match(
  qualityPage,
  /data-testid="btn-create-mineral-quality"/,
  "mineral-quality create button should have a stable test id",
);
assert.ok(
  existsSync(qualityCreatePagePath),
  "mineral-quality create form should live on a separate MineralQualityCreatePage",
);
assert.match(
  qualityCreatePage,
  /apiJson\("\/api\/quality-inspection-requests",\s*\{\s*method:\s*"POST"/s,
  "mineral-quality create page should create Flow 02 quality inspection requests",
);
assert.match(
  qualityCreatePage,
  /\/api\/quality-inspection-requests\/\$\{encodeURIComponent\(requestId\)\}\/submit/,
  "mineral-quality create page should submit the draft request so it appears in the Admin review inbox",
);
assert.doesNotMatch(
  qualityCreatePage,
  /\/api\/production\/mineral-quality/,
  "mineral-quality create page should not use the legacy mineral-quality endpoint",
);
assert.match(
  qualityCreatePage,
  /quality-inspection-readiness/,
  "mineral-quality create page should use annual certificate readiness before allowing Flow 02 submission",
);
assert.match(
  qualityCreatePage,
  /\/api\/quota-sales/,
  "mineral-quality create page should let the company choose an approved sales plan for Flow 02 lineage",
);
assert.match(
  qualityCreatePage,
  /requestedQuantity:[\s\S]*certificateId:[\s\S]*allocationId:[\s\S]*salesPlanId:/,
  "mineral-quality create payload should include requested quantity and strong lineage IDs",
);
assert.match(
  qualityCreatePage,
  /myCompany\.companyId[\s\S]*myCompany\.tin/,
  "mineral-quality create page should keep choices scoped to the signed-in company id and TIN",
);
assert.match(
  qualityCreatePage,
  /navigate\("\/mineral-quality"\)/,
  "mineral-quality create page should return to the list page after submit or cancel",
);
assert.match(
  qualityPage,
  /\/api\/quality-inspection-requests\/me\?pageSize=50/,
  "mineral-quality list page should show the company's Flow 02 quality inspection requests",
);
assert.doesNotMatch(
  qualityPage,
  /\/api\/production\/mineral-quality/,
  "mineral-quality list page should not read the legacy mineral-quality endpoint",
);
assert.match(
  qualityPage,
  /quality-payment-session/,
  "mineral-quality list page should expose quality-fee QR/payment-session actions for completed inspections",
);
assert.match(
  qualityPage,
  /signed-result\/document/,
  "mineral-quality list page should expose the signed quality result document after issuance",
);
assert.match(
  appSource,
  /import \{ MineralQualityCreatePage \} from "@admin\/pages\/MineralQualityCreatePage"/,
  "App should import the mineral-quality create page",
);
assert.match(
  appSource,
  /path="\/mineral-quality\/create"[\s\S]*?component=\{MineralQualityCreatePage\}/,
  "App should route /mineral-quality/create to the create form page",
);
assert.match(
  moduleConfigSource,
  /COMPANY_PORTAL_ROUTES[\s\S]*"\/mineral-quality\/create"/,
  "company portal route allow-list should include /mineral-quality/create",
);
assert.match(
  qualityPanel,
  /\/api\/quality-inspection-requests\/me/,
  "quality panel should use company-scoped quality inspection requests",
);
assert.match(
  qualityPanel,
  /quality-payment-session/,
  "quality panel should expose quality-fee payment-session creation",
);
assert.match(
  qualityPanel,
  /signed-result/,
  "quality panel should expose signed-result status",
);
assert.match(
  qualityPanel,
  /quality-inspection-requests\/\$\{encodeURIComponent\(requestId\)\}\/signed-result\/document/,
  "quality panel should expose scoped signed-result document downloads in the existing quality UI",
);
assert.match(
  qualityPanel,
  /data-testid=\{`company-quality-signed-result-document-\$\{requestId\}`\}/,
  "quality signed-result document link should have a stable test id",
);
