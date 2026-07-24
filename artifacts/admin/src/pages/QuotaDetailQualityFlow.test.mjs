import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const quotaDetail = readFileSync("src/pages/QuotaFullDetailPage.tsx", "utf8");
const quotaManagement = readFileSync("src/pages/QuotaManagementPage.tsx", "utf8");

assert.doesNotMatch(
  quotaManagement,
  /Annual Plan fee|annual-plan fees|payment status and certificate register/i,
  "annual quota page should not keep the old annual-plan payment gate copy",
);

assert.match(
  quotaDetail,
  /apiRequest/,
  "quota detail should use the authenticated API client for quality handoff",
);
assert.match(
  quotaDetail,
  /queryKey:\s*\[\s*"\/api\/annual-plan-applications",\s*readinessApplicationId,\s*"quality-inspection-readiness"\s*\]/,
  "quota detail should fetch annual-plan quality readiness by application id",
);
assert.match(
  quotaDetail,
  /`\/api\/annual-plan-applications\/\$\{readinessApplicationId\}\/quality-inspection-readiness`/,
  "quota detail should call the annual-plan readiness endpoint",
);
assert.match(
  quotaDetail,
  /const qualityHandoffTarget = useMemo/,
  "quota detail should compute a single quality handoff target from readiness and approved sales plan rows",
);
assert.match(
  quotaDetail,
  /apiRequest\("POST", "\/api\/quality-inspection-requests", \{[\s\S]*certificateId:[\s\S]*allocationId:[\s\S]*salesPlanId:[\s\S]*requestedQuantity:/,
  "quota detail should create Flow 02 quality requests from certificate/allocation/sales-plan lineage",
);
assert.match(
  quotaDetail,
  /data-testid="button-send-quality-inspection"/,
  "quota detail should expose a send-to-quality-inspection button after certificate readiness",
);
assert.match(
  quotaDetail,
  /ສົ່ງກວດຄຸນນະພາບ/,
  "quota detail should use the requested Lao CTA label",
);
assert.match(
  quotaDetail,
  /setLoc\(`\/mineral-quality-control\?requestId=\$\{encodeURIComponent\(createdId\)\}`\)/,
  "after creating the quality request, quota detail should deep-link to the mineral quality workflow",
);

console.log("quota detail quality flow guards passed");
