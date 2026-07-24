import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const read = (relativePath) => readFileSync(join(srcRoot, relativePath), "utf8");

const formSource = read("components/CreateAnnualQuotaForm.tsx");

assert.match(
  formSource,
  /year:\s*String\(new Date\(\)\.getFullYear\(\)\)/,
  "portal annual quota form should default submissions to the current year",
);
assert.doesNotMatch(
  formSource,
  /select-annual-year|annualYearOptions|buildAnnualQuotaYearOptions/,
  "portal annual quota create page should not render a plan-year selector because it only creates the current year",
);

assert.match(
  formSource,
  /useMyCompany/,
  "portal annual quota form should derive company scope from useMyCompany",
);
assert.match(
  formSource,
  /companyLocked/,
  "portal annual quota form should render the company as a locked account-scoped field",
);

[
  "ພາກທີ 1: ລາຍລະອຽດໂຄງການ",
  "ພາກທີ 2: ແຜນການຈຳໜ່າຍ",
  "ພາກທີ 3: ແຜນການນຳໃຊ້ກົນຈັກໜັກ",
  "ພາກທີ 4: ແຜນການນຳໃຊ້ແຮງງານ",
  "ພາກທີ 5: ເອກະສານທີ່ກ່ຽວຂ້ອງ",
].forEach((label) => {
  assert.match(
    formSource,
    new RegExp(label),
    `portal annual quota form should include admin five-section label: ${label}`,
  );
});

assert.doesNotMatch(
  formSource,
  /annual-investment-details|ຂໍ້ມູນການລົງທຶນ|Investment Information/,
  "portal annual quota create page should not render the investment information section",
);

assert.match(
  formSource,
  /fetch\("\/api\/annual-plan-applications"/,
  "portal annual quota submissions should enter Flow 01 through /api/annual-plan-applications",
);
assert.doesNotMatch(
  formSource,
  /fetch\("\/api\/quota-requests"/,
  "portal annual quota submissions should not use the legacy quota-requests workflow",
);
assert.match(
  formSource,
  /fetch\("\/api\/quota-summary"/,
  "portal annual quota form should load quota summary to hide already-used concession projects",
);
assert.match(
  formSource,
  /fetch\("\/api\/annual-plan-applications\/me\?pageSize=50"/,
  "portal annual quota form should load the company's own annual plan applications",
);
assert.match(
  formSource,
  /usedConcessionProjectIds/,
  "portal annual quota form should build a used concession project id set",
);
assert.match(
  formSource,
  /!usedConcessionProjectIds\.has\(Number\(p\.id\)\)/,
  "portal annual quota project picker should exclude already-used concession projects",
);
assert.match(
  formSource,
  /usedConcessionProjectIds\.has\(Number\(f\.projectId\)\)/,
  "portal annual quota submit should guard against a stale selected project that has already been used",
);
assert.match(
  formSource,
  /ບໍ່ມີໂຄງການສຳປະທານທີ່ຍັງບໍ່ຖືກໃຊ້ໃນແຜນປະຈຳປີ|No unused concession projects/,
  "portal annual quota picker should explain when every approved project has already been used",
);
assert.match(
  formSource,
  /readConcessionProjectIdsFromQuotaRow/,
  "portal annual quota project usage filter should read project ids from quota rows and request notes",
);
assert.doesNotMatch(
  formSource,
  /fetch\("\/api\/quota-plans"[\s\S]*?method:\s*"POST"/,
  "portal annual quota form must not directly create approved quota_plans",
);
assert.doesNotMatch(
  formSource,
  /fetch\("\/api\/quota-sales"[\s\S]*?method:\s*"POST"/,
  "portal annual quota form must not directly create quota_sales child rows before approval",
);
assert.doesNotMatch(
  formSource,
  /approvalStatus:\s*"approved"/,
  "portal request payload must not smuggle approved status into workflow submission",
);

assert.match(
  formSource,
  /intent:\s*"submit"/,
  "portal annual quota application should be submitted for Admin review",
);
assert.match(
  formSource,
  /allocations:\s*annualPlanAllocations/,
  "portal annual quota application should send load-bearing annual-plan allocations",
);
assert.match(
  formSource,
  /fullPlan,\s*\n\s*allocations:\s*annualPlanAllocations/,
  "portal annual quota application should persist the full admin annualPlan payload",
);
assert.match(
  formSource,
  /await qc\.invalidateQueries\(\{ queryKey:\s*\["\/api\/quota-summary"\] \}\)/,
  "portal submit should refresh quota summary caches after request submission",
);
assert.match(
  formSource,
  /await qc\.invalidateQueries\(\{ queryKey:\s*\["\/api\/annual-plan-applications\/me", "create-annual"\] \}\)/,
  "portal submit should refresh the annual-plan application cache after request submission",
);

console.log("Create annual quota portal workflow source checks passed");
