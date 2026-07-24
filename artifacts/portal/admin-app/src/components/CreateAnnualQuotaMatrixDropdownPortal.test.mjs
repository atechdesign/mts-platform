import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const read = (relativePath) => readFileSync(join(srcRoot, relativePath), "utf8");

const formSource = read("components/CreateAnnualQuotaForm.tsx");
const dropdownSource = read("components/SearchableDropdown.tsx");

assert.match(
  formSource,
  /const CURRENCY_OPTIONS = \[\s*\{\s*value:\s*"USD",\s*labelLo:\s*"\$ \(USD\)",\s*labelEn:\s*"\$ \(USD\)"\s*\}[\s\S]*?\{\s*value:\s*"LAK"/,
  "currency dropdown options should put the dollar option before LAK",
);
assert.match(
  formSource,
  /const \[salesPlan,\s*setSalesPlan\] = useState<PlanState>\(\(\) =>\s*newPlanState\("USD"\)/,
  "section 2 sales plan should default its visible currency selector to dollars",
);
assert.match(
  formSource,
  /const QUARTER_PERIODS[\s\S]*?Q1[\s\S]*?Q2[\s\S]*?Q3[\s\S]*?Q4/,
  "annual quota matrix should use fixed Q1-Q4 quarter rows",
);
assert.match(
  formSource,
  /periods:\s*QUARTER_PERIODS\.map/,
  "new plan state should initialize from the fixed quarter period list",
);

assert.match(
  dropdownSource,
  /createPortal/,
  "SearchableDropdown should render portal dropdowns outside clipped scroll containers",
);
assert.match(
  dropdownSource,
  /portal\?:\s*boolean/,
  "SearchableDropdown should expose an opt-in portal prop",
);
assert.match(
  dropdownSource,
  /dropdownRef\.current[\s\S]*?contains\(e\.target as Node\)/,
  "portal dropdown clicks should be treated as inside clicks",
);

const renderPlanMatrixStart = formSource.indexOf("const renderPlanMatrix =");
const handleSaveStart = formSource.indexOf("  // ── save ──", renderPlanMatrixStart);
assert.ok(renderPlanMatrixStart >= 0, "CreateAnnualQuotaForm should define renderPlanMatrix");
assert.ok(handleSaveStart > renderPlanMatrixStart, "renderPlanMatrix block should end before save section");

const matrixSource = formSource.slice(renderPlanMatrixStart, handleSaveStart);
assert.doesNotMatch(
  matrixSource,
  /ຄຸນນະພາບ|Grade|row\.grade|setRowField\(setPlan,\s*row\.id,\s*"grade"/,
  "annual quota matrix should not render the quality/grade column",
);
assert.doesNotMatch(
  matrixSource,
  /addPeriodTo|removePeriodFrom|ເພີ່ມງວດ|ງວດ\s*[12]|remove-period/,
  "annual quota matrix should not expose dynamic period chips or add/remove period controls",
);
assert.match(
  matrixSource,
  /ປະລິມານແຮ່[\s\S]*?ຕົ້ນທຶນໜ້າບໍ່[\s\S]*?ປາຍທາງການຈຳໜ່າຍ/,
  "annual quota matrix should render Lao-only quarter columns for ore quantity, pithead cost, and sales destination",
);
assert.doesNotMatch(
  matrixSource,
  /ຕົ້ນທຶນຫົວບໍ່/,
  "pithead cost header should use ຕົ້ນທຶນໜ້າບໍ່",
);
assert.doesNotMatch(
  matrixSource,
  />\s*(Mineral|Unit|Quarter|Ore Qty|Pithead Cost|Sales Destination)\s*<\/span>/,
  "annual quota matrix headers should not show English sublabels under Lao labels",
);
assert.match(
  matrixSource,
  /rowSpan=\{plan\.periods\.length\}/,
  "mineral, unit, and total cells should span the fixed quarter rows",
);
assert.match(
  matrixSource,
  /countryDestinationDropdownOptions/,
  "annual quota matrix should render country-backed sales destination dropdowns per quarter",
);
assert.match(formSource, /interface PeriodCell[\s\S]*?dest:\s*string/, "plan cells should store the selected sales destination");
assert.match(
  formSource,
  /return \{ period: pe\.name, qty: c\.qty, val: c\.val, dest: c\.dest \}/,
  "serialized plan cells should persist the selected sales destination",
);
assert.match(
  formSource,
  /\/api\/master-data\/countries\?activeOnly=1/,
  "sales destination options should load active countries from master data",
);
assert.match(
  formSource,
  /value:\s*"ພາຍໃນ"[\s\S]*?\.\.\.countryRows/,
  "sales destination options should add ພາຍໃນ before country rows",
);
assert.doesNotMatch(
  formSource,
  /const SALES_DESTINATION_OPTIONS/,
  "sales destination options should not be a hard-coded static list",
);
assert.doesNotMatch(
  matrixSource,
  /aria-label="total-volume"|cellInputReadonly \+ " w-\[180px\]"/,
  "annual quota matrix should not render the separate Total Volume card below the table",
);

const tableDropdowns = matrixSource.match(/<SearchableDropdown[\s\S]*?\/>/g) ?? [];
assert.ok(
  tableDropdowns.length >= 3,
  "renderPlanMatrix should include mineral/unit/sales destination dropdowns",
);
for (const dropdown of tableDropdowns) {
  if (/currencyDropdownOptions/.test(dropdown)) continue;
  assert.match(
    dropdown,
    /\bportal\b/,
    "matrix cell dropdowns should opt into portal rendering to avoid scroll clipping",
  );
}

console.log("Create annual quota matrix dropdown portal source checks passed");
