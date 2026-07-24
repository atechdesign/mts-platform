import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const approval = readFileSync("src/pages/ApprovalManagementPage.tsx", "utf8");
const quota = readFileSync("src/pages/QuotaManagementPage.tsx", "utf8");
const canonical = readFileSync("src/pages/WorkflowCanonicalEmbedding.test.mjs", "utf8");

assert.match(
  approval,
  /import\s+\{\s*AnnualPlanReviewPage\s*\}\s+from\s+"\.\/AnnualPlanReviewPage";/,
  "approval-management should import the annual plan review workflow panel",
);
assert.match(
  approval,
  /import\s+\{\s*fetchAllPages\s*\}\s+from\s+"@\/lib\/fetchAllPages";/,
  "approval-management should reuse the annual review paginated inbox source for counts",
);
assert.match(
  approval,
  /function useAnnualPlanApplicationsInbox\(\)[\s\S]*fetchAllPages<AnnualPlanApplicationInboxRow>\(\s*"\/api\/annual-plan-applications\/inbox",?\s*\)/,
  "approval-management should count quota_plan from /api/annual-plan-applications/inbox",
);
assert.match(
  approval,
  /const annualPlanApplications = useAnnualPlanApplicationsInbox\(\);/,
  "approval-management should fetch annual-plan application count from the real review inbox",
);
assert.match(
  approval,
  /quota_plan:\s*annualPlanApplications\.data\?\.length \?\? 0/,
  "quota_plan badge/count should use the same inbox as AnnualPlanReviewPage",
);
assert.doesNotMatch(
  approval,
  /const quotaPlans = useQuotaInbox\("quota_plan"\);/,
  "approval-management should not keep the old quota_plan inbox query for the moved annual review tab",
);

assert.match(
  approval,
  /data-testid="approval-tab-rail"/,
  "approval-management should expose a single segmented tab rail",
);
assert.match(
  approval,
  /data-testid="approval-tab-rail"[\s\S]*?className="[^"]*\bp-1\b[^"]*\bbg-white\b[^"]*\bborder\b[^"]*\brounded-xl\b/,
  "approval-management tabs should use the same segmented rail chrome as quota management",
);

assert.match(
  approval,
  /labelLo:\s*"ທົບທວນແຜນຄວາມຕ້ອງການປະຈຳປີ"/,
  "quota_plan tab should use the annual demand-plan review wording",
);

const quotaPlanContent = approval.match(
  /\{activeTab === "quota_plan" && \([\s\S]*?\)\}\s*\{activeTab === "quota_sale"/,
);
assert.ok(quotaPlanContent, "approval-management quota_plan content block should parse");
assert.match(
  quotaPlanContent[0],
  /data-testid="approval-annual-plan-review-panel"/,
  "quota_plan tab should expose the embedded annual review panel",
);
assert.match(
  quotaPlanContent[0],
  /<AnnualPlanReviewPage\s+embedded\s*\/>/,
  "quota_plan tab should render the real annual plan review workflow",
);
assert.doesNotMatch(
  quotaPlanContent[0],
  /<QuotaTab\b/,
  "quota_plan tab should no longer render the legacy quota inbox table",
);

assert.doesNotMatch(
  quota,
  /<AnnualPlanReviewPage\s+embedded\s*\/>/,
  "quota-management annual tab should no longer render the annual review card",
);
assert.doesNotMatch(
  quota,
  /import\s+\{\s*AnnualPlanReviewPage\s*\}/,
  "quota-management should not import the annual review workflow panel anymore",
);
assert.doesNotMatch(
  quota,
  /<AnnualPlanCertificateRegisterPage\s+embedded\s*\/>/,
  "quota-management should not keep the annual certificate register card",
);

assert.match(
  canonical,
  /approval: read\("pages\/ApprovalManagementPage\.tsx"\)/,
  "canonical embedding guard should include approval-management",
);
assert.match(
  canonical,
  /assert\.match\(files\.approval,\s*\/<AnnualPlanReviewPage\\s\+embedded\\s\*\\\/>/,
  "canonical embedding guard should expect annual review in approval-management",
);
assert.doesNotMatch(
  canonical,
  /assert\.match\(files\.quota,\s*\/<AnnualPlanReviewPage\\s\+embedded\\s\*\\\/>/,
  "canonical embedding guard should no longer expect annual review in quota-management",
);

console.log("approval quota-plan embedding guards passed");
