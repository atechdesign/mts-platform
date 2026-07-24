import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const overviewSource = readFileSync(
  join(__dirname, "ResourceMovementWorkflowOverview.tsx"),
  "utf8",
);
const approvalPageSource = readFileSync(
  join(__dirname, "../pages/ApprovalWorkflowPage.tsx"),
  "utf8",
);
const statusCfgSource = readFileSync(
  join(__dirname, "../pages/ResourceCalculationPage.tsx"),
  "utf8",
);
const calcWorkflowSource = readFileSync(
  join(__dirname, "../lib/calculation-workflow.ts"),
  "utf8",
);
const statusMapSource = readFileSync(
  join(__dirname, "../lib/workflowStatusMap.ts"),
  "utf8",
);

// ── The 5 contract statuses (mirrors resource-movement-workflow.ts) must all
//    appear in the overview so the /approval-workflow page shows the full chain.
for (const status of [
  "awaiting_calculation",
  "pending_dept_head",
  "pending_director",
  "pending_payment",
  "issued",
]) {
  assert.ok(
    overviewSource.includes(`"${status}"`),
    `overview missing status ${status}`,
  );
}

// ── Both signing departments must be represented (cross-department chain).
assert.ok(
  overviewSource.includes("ກົມຄຸ້ມຄອງຊັບສິນ"),
  "overview missing State Assets dept (asset)",
);
assert.ok(
  overviewSource.includes("ກົມສ່ວຍສາອາກອນ"),
  "overview missing Tax dept",
);

// ── The 4 spec-locked documents must be documented across the steps.
for (const doc of [
  "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  "ຫຼັກຖານຊຳລະ TaxRIS",
  "ໃບຢັ້ງຢືນການມອບພັນທະ",
  "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ",
]) {
  assert.ok(overviewSource.includes(doc), `overview missing document ${doc}`);
}

// ── Signature order on the calculation letter: 1/3 → 2/3 → 3/3.
for (const sig of ["ເຊັນ 1/3", "ເຊັນ 2/3", "ເຊັນ 3/3"]) {
  assert.ok(overviewSource.includes(sig), `overview missing signature slot ${sig}`);
}

// ── The overview must actually be mounted on the /approval-workflow page.
assert.ok(
  approvalPageSource.includes("ResourceMovementWorkflowOverview"),
  "ApprovalWorkflowPage does not mount ResourceMovementWorkflowOverview",
);

// ── awaiting_calculation must be wired through the status layer.
assert.ok(
  /awaiting_calculation/.test(calcWorkflowSource),
  "CalculationStatus union missing awaiting_calculation",
);
assert.ok(
  statusCfgSource.includes('awaiting_calculation: {') ||
    statusCfgSource.includes('"awaiting_calculation"') ||
    statusCfgSource.includes("value: \"awaiting_calculation\""),
  "ResourceCalculationPage missing awaiting_calculation status/filter entry",
);
assert.ok(
  statusMapSource.includes("awaiting_calculation:"),
  "workflowStatusMap missing awaiting_calculation row",
);

console.log("ResourceMovementWorkflowOverview: all assertions passed");
