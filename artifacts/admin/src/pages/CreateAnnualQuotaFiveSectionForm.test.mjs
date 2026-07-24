import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const createAnnualQuotaForm = readFileSync(
  join(__dirname, "../components/CreateAnnualQuotaForm.tsx"),
  "utf8",
);

assert.doesNotMatch(
  createAnnualQuotaForm,
  /ApprovalWorkflowStepper/,
  "create annual quota form should not render the approval workflow step bar",
);
assert.doesNotMatch(
  createAnnualQuotaForm,
  /WIZARD_STEPS|currentStep ===|wizard-step-|wizard-btn-(back|next)/,
  "create annual quota form should not render the old wizard stepper or step-only panels",
);

[
  "ພາກທີ 1: ລາຍລະອຽດໂຄງການ",
  "ພາກທີ 2: ແຜນການຈຳໜ່າຍ",
  "ພາກທີ 3: ແຜນການນຳໃຊ້ກົນຈັກໜັກ",
  "ພາກທີ 4: ແຜນການນຳໃຊ້ແຮງງານ",
  "ພາກທີ 5: ເອກະສານທີ່ກ່ຽວຂ້ອງ",
].forEach((label) => {
  assert.match(
    createAnnualQuotaForm,
    new RegExp(label),
    `create annual quota form should render ${label}`,
  );
});

assert.match(
  createAnnualQuotaForm,
  /id="sec-sales-plan"[\s\S]*renderPlanMatrix\(salesPlan,\s*setSalesPlan,\s*\{[\s\S]*partyMode:\s*"none"/,
  "section 2 should reuse the mining-style matrix as the sales plan below project details",
);
assert.match(
  createAnnualQuotaForm,
  /const \[heavyMachineryRows,\s*setHeavyMachineryRows\]/,
  "section 3 should keep dynamic heavy machinery rows in form state",
);
assert.match(
  createAnnualQuotaForm,
  /const \[workforceRows,\s*setWorkforceRows\]/,
  "section 4 should keep dynamic workforce rows in form state",
);
assert.match(
  createAnnualQuotaForm,
  /const \[relatedDocuments,\s*setRelatedDocuments\]/,
  "section 5 should keep uploaded document metadata in form state",
);
assert.match(
  createAnnualQuotaForm,
  /type="file"[\s\S]*multiple/,
  "related documents uploader should allow selecting multiple files",
);
const fullPlanBlock = createAnnualQuotaForm.match(
  /const fullPlan = \{[\s\S]*?\n    \};/,
);
assert.ok(fullPlanBlock, "create annual quota form should build a fullPlan payload");
assert.match(
  fullPlanBlock[0],
  /salesPlan:\s*serializedSalesPlan/,
  "section 2 sales plan should be serialized into the annualPlan payload",
);
assert.match(
  fullPlanBlock[0],
  /heavyMachinery:\s*heavyMachineryRows/,
  "section 3 heavy machinery rows should be serialized into the annualPlan payload",
);
assert.match(
  fullPlanBlock[0],
  /workforcePlan:\s*workforceRows/,
  "section 4 workforce rows should be serialized into the annualPlan payload",
);
assert.match(
  fullPlanBlock[0],
  /relatedDocuments/,
  "section 5 related documents should be serialized into the annualPlan payload",
);
assert.match(
  createAnnualQuotaForm,
  /apiRequest\("POST", "\/api\/annual-plan-applications", \{[\s\S]*intent:\s*"submit"[\s\S]*fullPlan[\s\S]*allocations/,
  "create annual quota form should submit a Flow 01 annual-plan application for review",
);
assert.doesNotMatch(
  createAnnualQuotaForm,
  /fetch\("\/api\/quota-plans"[\s\S]*method:\s*"POST"|fetch\("\/api\/quota-sales"[\s\S]*method:\s*"POST"/,
  "create annual quota form should not bypass approval by writing approved legacy quota rows directly",
);

assert.match(
  createAnnualQuotaForm,
  /const EMPTY_COMPANIES: any\[\] = \[\];/,
  "company query should use a stable module-level empty array fallback",
);
assert.match(
  createAnnualQuotaForm,
  /const EMPTY_CONCESSION_PROJECTS: any\[\] = \[\];/,
  "concession project query should use a stable module-level empty array fallback",
);
assert.doesNotMatch(
  createAnnualQuotaForm,
  /data:\s*(companies|concessionProjects)\s*=\s*\[\]/,
  "React Query data fallbacks should not create new [] references on every render",
);
[
  "annualYearOptions",
  "pickerProjectOptions",
  "currencyDropdownOptions",
  "mineralTypeDropdownOptions",
  "unitDropdownOptions",
  "exportCountryDropdownOptions",
].forEach((name) => {
  assert.match(
    createAnnualQuotaForm,
    new RegExp(`const ${name} = useMemo\\(`),
    `${name} should memoize dropdown options so SearchableDropdown does not receive a new array every render`,
  );
});
assert.match(
  createAnnualQuotaForm,
  /options=\{pickerProjectOptions\}[\s\S]*?data-testid="select-annual-project"/,
  "project dropdown should use memoized project options",
);
assert.match(
  createAnnualQuotaForm,
  /options=\{annualYearOptions\}[\s\S]*?data-testid="select-annual-year"/,
  "annual year dropdown should use memoized year options",
);
[
  "currencyDropdownOptions",
  "mineralTypeDropdownOptions",
  "unitDropdownOptions",
  "exportCountryDropdownOptions",
].forEach((name) => {
  assert.match(
    createAnnualQuotaForm,
    new RegExp(`options=\\{${name}\\}`),
    `${name} should be passed directly to SearchableDropdown`,
  );
});

console.log("Create annual quota five-section source checks passed");
