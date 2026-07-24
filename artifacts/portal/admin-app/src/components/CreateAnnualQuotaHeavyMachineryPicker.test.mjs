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
  /interface HeavyMachineryRow[\s\S]*?machineryId:\s*string/,
  "heavy machinery form rows should keep the selected source machinery id",
);
assert.match(
  formSource,
  /params\.set\("companyId",\s*String\(machineryCompanyId\)\)[\s\S]*?`\/api\/company-machineries\?\$\{params\.toString\(\)\}`/,
  "section 3 should load company machinery rows from /api/company-machineries with companyId filtering",
);
assert.match(
  formSource,
  /queryKey:\s*\[\s*"\/api\/company-machineries",\s*"create-annual"/,
  "company machinery picker data should have its own create-annual query key",
);
assert.match(
  formSource,
  /companyMachineryDropdownOptions/,
  "section 3 should build dropdown options from company machinery rows",
);
assert.match(
  formSource,
  /const \[heavyMachineryRows,\s*setHeavyMachineryRows\] = useState<[\s\S]*?\(\(\) => \[\]\)/,
  "section 3 selected machinery list should start empty and be driven by the picker",
);
assert.match(
  formSource,
  /const \[heavyMachineryPickerValue,\s*setHeavyMachineryPickerValue\] = useState\(""\)/,
  "section 3 should use one picker value instead of one picker per row",
);
assert.match(
  formSource,
  /selectedHeavyMachineryIds[\s\S]*?label:\s*selectedHeavyMachineryIds\.has\(value\)[\s\S]*?ເລືອກແລ້ວ/,
  "section 3 should keep selected machinery in the dropdown and mark it as selected",
);
assert.match(
  formSource,
  /checked:\s*selectedHeavyMachineryIds\.has\(value\)/,
  "selected machinery dropdown options should carry a checked flag for the menu icon",
);
assert.doesNotMatch(
  formSource,
  /availableCompanyMachineryDropdownOptions/,
  "section 3 should not hide already-selected machinery from the picker",
);
assert.match(
  dropdownSource,
  /export interface DropdownOption[\s\S]*?checked\?:\s*boolean/,
  "SearchableDropdown options should support checked markers independent from the current value",
);
assert.match(
  dropdownSource,
  /const isChecked = isSelected \|\| Boolean\(opt\.checked\)/,
  "SearchableDropdown should treat checked options as visually checked",
);
assert.match(
  dropdownSource,
  /aria-selected=\{isChecked\}/,
  "SearchableDropdown should expose persistent checked options as selected to assistive technology",
);
assert.match(
  dropdownSource,
  /data-checked=\{isChecked\}[\s\S]*?\{isChecked && \([\s\S]*?<CheckIcon/,
  "SearchableDropdown should render a check icon for checked options",
);
assert.match(
  formSource,
  /const heavyMachineryRowFromSource[\s\S]*?machineryId[\s\S]*?machineType[\s\S]*?brandModel[\s\S]*?registrationNo[\s\S]*?capacity[\s\S]*?workSite/,
  "selected machinery rows should be auto-filled from the company machinery source",
);
assert.match(
  formSource,
  /function addHeavyMachineryFromSelect[\s\S]*?const alreadySelected = prev\.some\([\s\S]*?row\.machineryId === machineryId[\s\S]*?if \(alreadySelected\) \{[\s\S]*?return prev\.filter\(\(row\) => row\.machineryId !== machineryId\);[\s\S]*?\[[\s\S]*?\.\.\.prev[\s\S]*?heavyMachineryRowFromSource[\s\S]*?setHeavyMachineryPickerValue\(""\)/,
  "selecting one machinery should append it, and selecting the same checked machinery again should remove it",
);
assert.match(
  formSource,
  /const serializedHeavyMachinery = heavyMachineryRows\.map\(\(row\) => \(\{[\s\S]*?machineType: row\.machineType[\s\S]*?note: row\.note[\s\S]*?\}\)\)/,
  "section 3 should serialize only the submitted machinery fields and keep the picker source id UI-only",
);
assert.match(
  formSource,
  /heavyMachinery:\s*serializedHeavyMachinery/,
  "annual quota payload should use the sanitized heavy machinery rows",
);
assert.doesNotMatch(
  formSource,
  /heavyMachinery:\s*heavyMachineryRows/,
  "annual quota payload should not submit the UI-only machineryId field",
);

const sectionStart = formSource.indexOf('id="sec-heavy-machinery"');
const sectionEnd = formSource.indexOf('id="sec-workforce-plan"', sectionStart);
assert.ok(sectionStart >= 0, "section 3 should exist");
assert.ok(sectionEnd > sectionStart, "section 3 should end before section 4");

const sectionSource = formSource.slice(sectionStart, sectionEnd);
assert.match(
  sectionSource,
  /<SearchableDropdown[\s\S]*?options=\{companyMachineryDropdownOptions\}[\s\S]*?value=\{heavyMachineryPickerValue\}[\s\S]*?onChange=\{\(value\) => addHeavyMachineryFromSelect\(value\)\}[\s\S]*?portal/,
  "section 3 should render one portaled machinery picker with all options and selected markers",
);
assert.match(
  sectionSource,
  /data-testid="heavy-machinery-multi-picker"/,
  "section 3 single machinery picker should expose a stable test id",
);
assert.match(
  sectionSource,
  /companyMachineryDropdownOptions\.length === 0/,
  "section 3 should show an empty state when the selected company has no machinery records",
);
assert.doesNotMatch(
  sectionSource,
  /onClick=\{addHeavyMachineryRow\}|ເພີ່ມກົນຈັກ|Add machinery/,
  "section 3 should not render the manual add-machinery button",
);
assert.doesNotMatch(
  sectionSource,
  /value=\{row\.machineryId\}|data-testid=\{`heavy-machinery-picker-\$\{idx\}`\}/,
  "section 3 should not render a machinery picker inside each selected list item",
);
assert.match(
  sectionSource,
  /<table[\s\S]*?data-testid="heavy-machinery-selected-table"[\s\S]*?<tbody>[\s\S]*?heavyMachineryRows\.map\(\(row, idx\) => \([\s\S]*?<tr[\s\S]*?key=\{row\.id\}[\s\S]*?<td[\s\S]*?<button[\s\S]*?onClick=\{\(\) => removeHeavyMachineryRow\(row\.id\)\}[\s\S]*?aria-label="Remove machinery"/,
  "selected machinery should render as one table row per item with a delete button at the front",
);
assert.doesNotMatch(
  sectionSource,
  /rounded-xl border border-\[#e2e8f0\] bg-\[#fafbfd\] p-3[\s\S]*?\{t\("ກົນຈັກ", "Machine", lang\)\}/,
  "selected machinery should no longer render as separate card blocks",
);

console.log("Create annual quota heavy machinery picker source checks passed");
