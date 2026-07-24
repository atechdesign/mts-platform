import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = dirname(__dirname);
const read = (relativePath) => readFileSync(join(srcDir, relativePath), "utf8");

const files = {
  shell: read("components/WorkflowAdminPageShell.tsx"),
  approval: read("pages/ApprovalManagementPage.tsx"),
  quota: read("pages/QuotaManagementPage.tsx"),
  quality: read("pages/MineralQualityPage.tsx"),
  resource: read("pages/ResourceCalculationPage.tsx"),
  manifest: read("pages/TransportManifestPage.tsx"),
  checkpoint: read("pages/CheckpointOfficerPage.tsx"),
  annualReview: read("pages/AnnualPlanReviewPage.tsx"),
  annualRegister: read("pages/AnnualPlanCertificateRegisterPage.tsx"),
  qiReview: read("pages/QualityInspectionReviewPage.tsx"),
  qiExecution: read("pages/QualityInspectionExecutionPage.tsx"),
  transportReview: read("pages/TransportMovementReviewPage.tsx"),
  monitoring: read("pages/Flow05MonitoringPage.tsx"),
  ops: read("pages/WorkflowV2OpsPage.tsx"),
  readiness: read("pages/WorkflowV2ReadinessPage.tsx"),
  flow06: read("pages/Flow06CheckpointClearancePage.tsx"),
};

assert.match(files.shell, /embedded\?:\s*boolean/, "WorkflowAdminPageShell should support embedded rendering");

const embeddablePages = [
  ["AnnualPlanReviewPage", files.annualReview],
  ["AnnualPlanCertificateRegisterPage", files.annualRegister],
  ["QualityInspectionReviewPage", files.qiReview],
  ["QualityInspectionExecutionPage", files.qiExecution],
  ["TransportMovementReviewPage", files.transportReview],
  ["Flow05MonitoringPage", files.monitoring],
  ["WorkflowV2OpsPage", files.ops],
  ["WorkflowV2ReadinessPage", files.readiness],
  ["Flow06CheckpointClearancePage", files.flow06],
];

for (const [name, source] of embeddablePages) {
  assert.match(source, /embedded\s*=\s*false/, `${name} should default embedded=false`);
  assert.match(source, /<WorkflowAdminPageShell[\s\S]*embedded=\{embedded\}/, `${name} should pass embedded to WorkflowAdminPageShell`);
}

assert.match(files.approval, /import\s+\{\s*AnnualPlanReviewPage\s*\}/, "approval page should import the annual review workflow panel");
assert.match(files.approval, /data-testid="approval-annual-plan-review-panel"/, "approval quota_plan tab should expose the embedded annual review panel");
assert.match(files.approval, /<AnnualPlanReviewPage\s+embedded\s*\/>/, "approval page should render annual review embedded");
assert.doesNotMatch(files.quota, /import\s+\{\s*AnnualPlanReviewPage\s*\}/, "quota page should not import the annual review workflow panel");
assert.doesNotMatch(files.quota, /import\s+\{\s*AnnualPlanCertificateRegisterPage\s*\}/, "quota page should not import the annual certificate register panel");
assert.doesNotMatch(files.quota, /data-testid="quota-annual-workflow-panels"/, "quota annual tab should not expose the embedded workflow panel section");
assert.doesNotMatch(files.quota, /<AnnualPlanReviewPage\s+embedded\s*\/>/, "quota page should not render annual review embedded");
assert.doesNotMatch(files.quota, /<AnnualPlanCertificateRegisterPage\s+embedded\s*\/>/, "quota page should not render annual certificate register embedded");

assert.match(files.quality, /import\s+\{\s*QualityInspectionReviewPage\s*\}/, "mineral-quality page should import quality review");
assert.match(files.quality, /import\s+\{\s*QualityInspectionExecutionPage\s*\}/, "mineral-quality page should import quality execution");
assert.match(files.quality, /data-testid="mineral-quality-workflow-panels"/, "mineral-quality page should expose workflow panel section");
assert.match(files.quality, /<QualityInspectionReviewPage\s+embedded\s*\/>/, "mineral-quality page should render review embedded");
assert.match(files.quality, /<QualityInspectionExecutionPage\s+embedded\s*\/>/, "mineral-quality page should render execution embedded");

assert.doesNotMatch(files.resource, /import\s+\{\s*Flow05MonitoringPage\s*\}/, "resource-calculation page should not import Flow05 monitoring inline");
assert.doesNotMatch(files.resource, /import\s+\{\s*WorkflowV2OpsPage\s*\}/, "resource-calculation page should not import workflow ops inline");
assert.doesNotMatch(files.resource, /import\s+\{\s*WorkflowV2ReadinessPage\s*\}/, "resource-calculation page should not import workflow readiness inline");
assert.doesNotMatch(files.resource, /data-testid="resource-calculation-workflow-panels"/, "resource-calculation page should not expose the workflow panel section");
assert.doesNotMatch(files.resource, /<Flow05MonitoringPage\s+embedded\s*\/>/, "resource-calculation page should not render Flow05 monitoring embedded");
assert.doesNotMatch(files.resource, /<WorkflowV2OpsPage\s+embedded\s*\/>/, "resource-calculation page should not render ops embedded");
assert.doesNotMatch(files.resource, /<WorkflowV2ReadinessPage\s+embedded\s*\/>/, "resource-calculation page should not render readiness embedded");

assert.match(files.manifest, /import\s+\{\s*TransportMovementReviewPage\s*\}/, "transport-manifest page should import Flow04 review");
assert.match(files.manifest, /data-testid="transport-manifest-workflow-review-panel"/, "transport-manifest page should expose Flow04 review panel");
assert.match(files.manifest, /<TransportMovementReviewPage\s+embedded\s*\/>/, "transport-manifest page should render Flow04 review embedded");

const manifestReviewPanelStart = files.manifest.indexOf('data-testid="transport-manifest-workflow-review-panel"');
const manifestReviewEmbedStart = files.manifest.indexOf("<TransportMovementReviewPage embedded />", manifestReviewPanelStart);
assert.ok(manifestReviewPanelStart >= 0, "transport-manifest review panel marker should exist");
assert.ok(manifestReviewEmbedStart > manifestReviewPanelStart, "transport movement review should render inside the review panel");
const manifestReviewPanelIntro = files.manifest.slice(manifestReviewPanelStart, manifestReviewEmbedStart);
assert.doesNotMatch(
  manifestReviewPanelIntro,
  /WorkflowPaymentStepCard|Transport authorization tax|Payment API/,
  "transport-manifest list should not show the shared payment card above the Flow 04 review panel",
);

assert.match(files.checkpoint, /import\s+\{\s*Flow06CheckpointClearancePage\s*\}/, "checkpoint-officer page should import Flow06 clearance");
assert.match(files.checkpoint, /data-testid="checkpoint-officer-clearance-workflow-panel"/, "checkpoint-officer page should expose Flow06 clearance panel");
assert.match(files.checkpoint, /<Flow06CheckpointClearancePage\s+embedded\s*\/>/, "checkpoint-officer page should render Flow06 clearance embedded");

console.log("canonical workflow embedding guards passed");
