import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const annualReview = readFileSync("src/pages/AnnualPlanReviewPage.tsx", "utf8");
const annualRegister = readFileSync("src/pages/AnnualPlanCertificateRegisterPage.tsx", "utf8");
const quotaManagement = readFileSync("src/pages/QuotaManagementPage.tsx", "utf8");
const qualityReview = readFileSync("src/pages/QualityInspectionReviewPage.tsx", "utf8");
const qualityExecution = readFileSync("src/pages/QualityInspectionExecutionPage.tsx", "utf8");
const transportReview = readFileSync("src/pages/TransportMovementReviewPage.tsx", "utf8");
const flow05Monitoring = readFileSync("src/pages/Flow05MonitoringPage.tsx", "utf8");
const flow06Clearance = readFileSync("src/pages/Flow06CheckpointClearancePage.tsx", "utf8");

assert.match(
  annualReview,
  /const EMPTY_ANNUAL_PLAN_INBOX_ROWS: InboxRow\[\] = \[\];/,
  "AnnualPlanReviewPage should define a module-level stable empty inbox array",
);
assert.match(
  annualReview,
  /const rows = inboxQ\.data \?\? EMPTY_ANNUAL_PLAN_INBOX_ROWS;/,
  "AnnualPlanReviewPage should not allocate [] while inbox data is loading",
);
assert.doesNotMatch(
  annualReview,
  /const rows = inboxQ\.data \?\? \[\];/,
  "AnnualPlanReviewPage must avoid unstable [] fallback before useQueries",
);

assert.match(
  annualRegister,
  /const EMPTY_ANNUAL_CERTIFICATE_REGISTER_ROWS: CertificateRegisterRow\[\] = \[\];/,
  "AnnualPlanCertificateRegisterPage should define a module-level stable empty register array",
);
assert.match(
  annualRegister,
  /const rows = query\.data\?\.data \?\? EMPTY_ANNUAL_CERTIFICATE_REGISTER_ROWS;/,
  "AnnualPlanCertificateRegisterPage should not allocate [] while register data is loading",
);

assert.match(
  quotaManagement,
  /const EMPTY_DB_SALES_DECLARATIONS: any\[\] = \[\];/,
  "QuotaManagementPage should define a stable empty fallback for declaration rows",
);
assert.match(
  quotaManagement,
  /const \{ data: dbSalesDeclarations = EMPTY_DB_SALES_DECLARATIONS \} = useQuery<any\[\]>/,
  "QuotaManagementPage should not allocate [] before syncing declaration rows to state",
);
assert.doesNotMatch(
  quotaManagement,
  /const \{ data: dbSalesDeclarations = \[\] \}/,
  "QuotaManagementPage must avoid unstable declaration fallback arrays",
);
assert.match(
  quotaManagement,
  /const EMPTY_DB_QUOTA_SALES: any\[\] = \[\];/,
  "QuotaManagementPage should define a stable empty fallback for quota-sales rows",
);
assert.match(
  quotaManagement,
  /const \{ data: dbQuotaSales = EMPTY_DB_QUOTA_SALES, isLoading: salesPlansLoading \} = useQuery<\s*any\[\]\s*>/,
  "QuotaManagementPage should not allocate [] before syncing sales-plan rows to state",
);
assert.doesNotMatch(
  quotaManagement,
  /const \{ data: dbQuotaSales = \[\]/,
  "QuotaManagementPage must avoid unstable quota-sales fallback arrays",
);

assert.match(
  qualityReview,
  /const EMPTY_QUALITY_REVIEW_INBOX_ROWS: QiRow\[\] = \[\];/,
  "QualityInspectionReviewPage should define a module-level stable empty inbox array",
);
assert.match(
  qualityReview,
  /const rows = inboxQ\.data \?\? EMPTY_QUALITY_REVIEW_INBOX_ROWS;/,
  "QualityInspectionReviewPage should not allocate [] before useQueries",
);

assert.match(
  qualityExecution,
  /const EMPTY_QUALITY_EXECUTION_ROWS: ExecutionRow\[\] = \[\];/,
  "QualityInspectionExecutionPage should define a module-level stable empty execution array",
);
assert.match(
  qualityExecution,
  /const rows = inboxQ\.data \?\? EMPTY_QUALITY_EXECUTION_ROWS;/,
  "QualityInspectionExecutionPage should not allocate [] before selection effects",
);

assert.match(
  transportReview,
  /const EMPTY_TRANSPORT_MOVEMENT_ROWS: InboxRow\[\] = \[\];/,
  "TransportMovementReviewPage should define a module-level stable empty inbox array",
);
assert.match(
  transportReview,
  /const rows = inboxQ\.data \?\? EMPTY_TRANSPORT_MOVEMENT_ROWS;/,
  "TransportMovementReviewPage should not allocate [] while inbox data is loading",
);

assert.match(
  flow05Monitoring,
  /const EMPTY_MONITORING_INCIDENTS: IncidentRow\[\] = \[\];/,
  "Flow05MonitoringPage should define stable empty incidents",
);
assert.match(
  flow05Monitoring,
  /const incidents = incidentsQ\.data\?\.incidents \?\? EMPTY_MONITORING_INCIDENTS;/,
  "Flow05MonitoringPage should not allocate [] while incidents are loading",
);

assert.match(
  flow06Clearance,
  /const EMPTY_CHECKPOINT_CLEARANCES: InboxRow\[\] = \[\];/,
  "Flow06CheckpointClearancePage should define stable empty clearance rows",
);
assert.match(
  flow06Clearance,
  /const clearances = inboxQ\.data\?\.clearances \?\? EMPTY_CHECKPOINT_CLEARANCES;/,
  "Flow06CheckpointClearancePage should not allocate [] while inbox data is loading",
);

console.log("workflow embedded stable fallback guards passed");
