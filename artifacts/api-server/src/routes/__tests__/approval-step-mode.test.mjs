import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const servicesDir = join(srcDir, "services");

const workflowsService = readFileSync(
  join(servicesDir, "workflows.service.ts"),
  "utf8",
);
const quotasService = readFileSync(
  join(servicesDir, "quotas-db.service.ts"),
  "utf8",
);
const productionService = readFileSync(
  join(servicesDir, "production.service.ts"),
  "utf8",
);
const permitsRoute = readFileSync(join(routesDir, "permits.ts"), "utf8");
const calculationsRoute = readFileSync(
  join(routesDir, "calculations.ts"),
  "utf8",
);

assert.match(
  workflowsService,
  /stepType\?:[^;]*"auto"/s,
  "WorkflowStep must accept persisted approval-workflow steps with stepType='auto'",
);

assert.match(
  quotasService,
  /advancePastAutoWorkflowSteps/,
  "quota_plan/quota_sale review must advance through auto steps instead of parking on them",
);

assert.match(
  quotasService,
  /actorRole:\s*"system"[\s\S]*comment:\s*"Auto-approved workflow step"/,
  "quota auto-advance should leave system approval records in the audit timeline",
);

assert.match(
  productionService,
  /advancePastAutoWorkflowSteps/,
  "sales_declaration approval must advance through auto steps instead of parking on them",
);

assert.match(
  permitsRoute,
  /deriveCalcStatusForStep/,
  "post-payment calculation settlement must derive the status for the first manual step it reaches",
);

assert.match(
  permitsRoute,
  /statusType:\s*"pending"[\s\S]*status:\s*"ກຳລັງດຳເນີນການ"/,
  "post-payment calculation settlement must mark a manual OBL/E-Permit step pending for the existing approval page",
);

assert.match(
  calculationsRoute,
  /settleCalculationAfterPayment/,
  "manual calc approval should re-run post-payment settlement so following auto steps can still issue documents",
);

assert.doesNotMatch(
  permitsRoute,
  /if \(calc\.status === "approved"\) return \{ ok: true \};/,
  "post-payment settlement must not skip an already-approved paid calculation before reconciling its movement permit",
);

assert.match(
  permitsRoute,
  /calc\.status === "approved"[\s\S]*ensureIssuedPermitForCalc\(calc, directorSig\)/,
  "post-payment settlement should reconcile a missing issued permit for approved paid calculations with auto movement steps",
);

assert.match(
  permitsRoute,
  /"completed"[\s\S]*"exported"/,
  "auto permit creation should treat completed/exported permits as existing linkage to avoid duplicate permits",
);

assert.match(
  calculationsRoute,
  /WorkflowsService\.getForModule\("resource_calculation"\)/,
  "new resource-calculation snapshots must read the active DB workflow configured by /approval-workflow",
);

assert.doesNotMatch(
  calculationsRoute,
  /const workflowSteps = getDefaultResourceCalculationSteps\(\)\.map/,
  "resource-calculation creation must not ignore the DB workflow by mapping the hardcoded default directly",
);

console.log("Approval step mode source checks passed");
