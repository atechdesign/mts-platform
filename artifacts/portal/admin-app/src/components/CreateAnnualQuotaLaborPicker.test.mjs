import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const formSource = readFileSync(
  join(__dirname, "CreateAnnualQuotaForm.tsx"),
  "utf8",
);

assert.match(
  formSource,
  /interface CompanyEmployeeRef[\s\S]*?empCode[\s\S]*?companyId[\s\S]*?salaryAmount[\s\S]*?verifyStatus/,
  "annual quota form should define the labor-management employee source shape",
);
assert.match(
  formSource,
  /queryKey:\s*\[\s*"\/api\/hr\/employees",\s*"create-annual",\s*machineryCompanyId[\s\S]*?params\.set\("companyId",\s*String\(machineryCompanyId\)\)[\s\S]*?`\/api\/hr\/employees\?\$\{params\.toString\(\)\}`/,
  "section 4 should load employees for the resolved annual-plan company",
);
assert.match(
  formSource,
  /data:\s*companyEmployeesData,[\s\S]*?isLoading:\s*companyEmployeesLoading,[\s\S]*?isError:\s*companyEmployeesError/,
  "section 4 should expose employee loading separately from empty and error states",
);
assert.match(
  formSource,
  /const workforceRowFromSource[\s\S]*?employeeId[\s\S]*?employeeCode[\s\S]*?employeeName[\s\S]*?nationality[\s\S]*?monthlySalary[\s\S]*?currency/,
  "selected employees should become editable workforce snapshots",
);
assert.match(
  formSource,
  /const \[workforceRows,\s*setWorkforceRows\] = useState<[\s\S]*?\(\(\) => \[\]\)/,
  "workforce selection should start empty",
);
assert.match(
  formSource,
  /const \[workforcePickerValue,\s*setWorkforcePickerValue\] = useState\(""\)/,
  "section 4 should use one picker value",
);
assert.match(
  formSource,
  /useEffect\(\(\) => \{\s*setWorkforceRows\(\[\]\);\s*setWorkforcePickerValue\(""\);\s*\}, \[machineryCompanyId\]\);/,
  "changing or clearing the resolved annual-plan company should reset workforce selection exactly once per company id change",
);
assert.match(
  formSource,
  /selectedWorkforceEmployeeIds[\s\S]*?checked:\s*selectedWorkforceEmployeeIds\.has\(value\)[\s\S]*?ເລືອກແລ້ວ/,
  "selected employees should remain visible with checked markers",
);
assert.match(
  formSource,
  /function addWorkforceFromSelect[\s\S]*?alreadySelected[\s\S]*?return prev\.filter\(\(row\) => row\.employeeId !== employeeId\)[\s\S]*?workforceRowFromSource[\s\S]*?setWorkforcePickerValue\(""\)/,
  "selecting an employee should toggle the snapshot and reset the picker",
);
assert.match(
  formSource,
  /const serializedWorkforce = workforceRows\.map\(\(\{ id, \.\.\.row \}\) => row\)[\s\S]*?workforcePlan:\s*serializedWorkforce/,
  "save should remove only the UI row id and retain source employee lineage",
);

const sectionStart = formSource.indexOf('id="sec-workforce-plan"');
const sectionEnd = formSource.indexOf('id="sec-related-documents"', sectionStart);
assert.ok(sectionStart >= 0, "section 4 should exist");
assert.ok(sectionEnd > sectionStart, "section 4 should end before section 5");
const sectionSource = formSource.slice(sectionStart, sectionEnd);

assert.match(
  sectionSource,
  /<SearchableDropdown[\s\S]*?options=\{companyEmployeeDropdownOptions\}[\s\S]*?value=\{workforcePickerValue\}[\s\S]*?addWorkforceFromSelect[\s\S]*?portal[\s\S]*?data-testid="workforce-multi-picker"/,
  "section 4 should render one portaled employee picker",
);
assert.match(
  sectionSource,
  /companyEmployeesError[\s\S]*?refetchCompanyEmployees/,
  "employee request failures should render a retry action",
);
assert.match(
  sectionSource,
  /companyEmployeesLoading && \([\s\S]*?Loading employees[\s\S]*?\{!companyEmployeesLoading && !companyEmployeesError && companyEmployeeDropdownOptions\.length === 0[\s\S]*?\/labor-management/,
  "loading should render before a loading-gated empty state that directs users to labor management",
);
assert.match(
  sectionSource,
  /data-testid="workforce-selected-table"[\s\S]*?workforceRows\.map\(\(row, idx\)[\s\S]*?removeWorkforceRow\(row\.id\)/,
  "selected employees should render in a removable table",
);
assert.doesNotMatch(
  sectionSource,
  /addWorkforceRow|ເພີ່ມແຮງງານ|laoMale|laoFemale|foreignMale|foreignFemale/,
  "section 4 should not retain manual aggregate entry controls",
);

console.log("Create annual quota labor picker source checks passed");
