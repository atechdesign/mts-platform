import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("src/pages/AnnualPlanReviewPage.tsx", "utf8");
const quotaDetail = readFileSync("src/pages/QuotaFullDetailPage.tsx", "utf8");

assert.match(
  page,
  /import \{ WorkflowPaymentStepCard \} from "@\/components\/workflow\/WorkflowPaymentStepCard"/,
  "AnnualPlanReview should render the annual-plan payment QR step after approval",
);
assert.match(
  page,
  /interface PaymentView[\s\S]*id:\s*string[\s\S]*qrPayload:\s*string \| null/,
  "AnnualPlanReview payment view should keep payment order id and QR payload",
);
assert.match(
  page,
  /`\/api\/annual-plan-applications\/\$\{openId\}\/payment`/,
  "AnnualPlanReview should read annual-plan payment state for the open approved application",
);
assert.match(
  page,
  /apiRequest\("POST", `\/api\/annual-plan-applications\/\$\{openId\}\/payment-session`\)/,
  "AnnualPlanReview should create/reuse the annual-plan payment QR session",
);
assert.match(
  page,
  /apiRequest\("POST", `\/api\/dev\/payment-orders\/\$\{payment\.id\}\/confirm`\)/,
  "AnnualPlanReview should support the existing dev/admin paid confirmation path",
);
assert.match(
  page,
  /title="Annual Plan fee"[\s\S]*qrValue=\{payment\?\.qrPayload/,
  "AnnualPlanReview should pass the annual-plan QR payload into the payment card",
);
assert.match(
  page,
  /decision === "approve"[\s\S]*qc\.invalidateQueries\(\{ queryKey: \["\/api\/annual-plan-applications", openId, "payment"\] \}\)/,
  "After approve, AnnualPlanReview should keep the dialog on the approved application and refresh the payment gate",
);

assert.match(
  quotaDetail,
  /qualityReadiness\?\.ready/,
  "Quota detail quality button should stay gated by issued certificate readiness",
);

console.log("annual plan review payment gate guards passed");
