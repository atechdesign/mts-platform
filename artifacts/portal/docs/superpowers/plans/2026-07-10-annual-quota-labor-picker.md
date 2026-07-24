# Annual Quota Labor Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace annual-quota section 4 manual workforce aggregates with a company-scoped individual employee picker and seed 10 deterministic dummy employees for each of the six requested companies.

**Architecture:** Reuse the authenticated `/api/hr/employees` endpoint already backing `/labor-management`, then store employee-linked editable snapshots inside the existing `annualPlan.workforcePlan` JSON. Add a pure deterministic seed builder plus a transactional CLI runner in `mts-api-v3`; no API route, database schema, auth, or approval workflow changes are required.

**Tech Stack:** React 18, TypeScript 5.9, TanStack Query, Wouter admin SPA, Express 5, PostgreSQL, Drizzle schema types, `pg`, Node test runner, source-level `.mjs` guards.

## Global Constraints

- Preserve all existing uncommitted portal changes, especially the checked machinery picker behavior in `CreateAnnualQuotaForm.tsx`, `SearchableDropdown.tsx`, and `CreateAnnualQuotaHeavyMachineryPicker.test.mjs`.
- Scope employee reads by the annual-plan company id and retain the backend's existing company-side authorization enforcement.
- Do not add gender fields or invent gender-derived values; `hr_employees` has no gender column.
- Do not change quota API payload columns, approval workflow behavior, routes, or database schemas.
- Keep historical aggregate `annualPlan.workforcePlan` JSON untouched.
- Seed only exact TINs `9990000001`, `9990000002`, `185589021900`, `363118484900`, `DOC1234`, and `TR-0001`.
- Seed exactly 10 deterministic dummy employees per target company: eight Lao and two foreign, all `Active` and `verified`.
- Never delete labor rows or update non-dummy employee codes.
- Update root, portal, and API `.vibecode/2026-07-10.md` journals after verification.

---

## File map

### `mts-portal-v3`

- Create `admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs`: source guard for employee loading, selection, serialization, error states, and section 4 markup.
- Modify `admin-app/src/components/CreateAnnualQuotaForm.tsx`: employee types/mappers/query/state, section 4 picker/table, and sanitized workforce serialization.
- Preserve `admin-app/src/components/SearchableDropdown.tsx`: shared `checked` option support already present in the working tree.
- Preserve and run `admin-app/src/components/CreateAnnualQuotaHeavyMachineryPicker.test.mjs`: regression coverage for section 3.
- Modify `.vibecode/2026-07-10.md`: portal session record.

### `mts-api-v3`

- Create `scripts/src/dummy-labor-employees.ts`: pure constants, target validation, deterministic code/profile generation, and idempotent missing-row calculation.
- Create `scripts/src/dummy-labor-employees.test.mjs`: Node tests for exact target scope, 8/2 category mix, and rerun behavior.
- Create `scripts/seed-dummy-labor-employees-per-company.ts`: read/dry-run/write orchestration and one transaction for employee plus foreign-worker rows.
- Modify `.vibecode/2026-07-10.md`: API/data session record.

### Monorepo root

- Modify `.vibecode/2026-07-10.md`: cross-project summary and exact DB scope.

---

### Task 1: Build the portal employee picker with TDD

**Files:**
- Create: `mts-portal-v3/admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs`
- Modify: `mts-portal-v3/admin-app/src/components/CreateAnnualQuotaForm.tsx`
- Preserve: `mts-portal-v3/admin-app/src/components/SearchableDropdown.tsx`
- Test: `mts-portal-v3/admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs`

**Interfaces:**
- Consumes: `GET /api/hr/employees?companyId=<number>` returning `{ status: "ok", data: CompanyEmployeeRef[] }`; `SearchableDropdown` options `{ value, label, checked? }`; the existing `machineryCompanyId` resolved from company/session state.
- Produces: `WorkforceRow`, `workforceRowFromSource(employee, lang)`, one `workforce-multi-picker`, and sanitized `annualPlan.workforcePlan` snapshots containing `employeeId`, `employeeCode`, `employeeName`, `category`, `nationality`, `position`, `role`, `monthlySalary`, `currency`, and `note`.

- [ ] **Step 1: Write the failing source guard**

Create `admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs` with:

```js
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
  /companyEmployeeDropdownOptions\.length === 0[\s\S]*?\/labor-management/,
  "empty state should direct users to labor management",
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
```

- [ ] **Step 2: Run the guard and confirm RED**

Run from `mts-portal-v3`:

```bash
node admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs
```

Expected: FAIL at the first assertion because `CompanyEmployeeRef` does not exist.

- [ ] **Step 3: Add employee source types and pure mapping helpers**

In `CreateAnnualQuotaForm.tsx`, add `EMPTY_COMPANY_EMPLOYEE_ROWS`, replace the old aggregate `WorkforceRow`, and add these source helpers near the machinery helpers:

```tsx
const EMPTY_COMPANY_EMPLOYEE_ROWS: CompanyEmployeeRef[] = [];

interface CompanyEmployeeRef {
  id?: number | string;
  empCode?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  companyId?: number | string | null;
  company_id?: number | string | null;
  department?: string | null;
  position?: string | null;
  nationality?: string | null;
  status?: string | null;
  salaryAmount?: number | string | null;
  currency?: string | null;
  verifyStatus?: string | null;
  category?: string | null;
  subType?: string | null;
  role?: string | null;
}

interface WorkforceRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  category: string;
  nationality: string;
  position: string;
  role: string;
  monthlySalary: string;
  currency: string;
  note: string;
}

const employeeOptionValue = (row: CompanyEmployeeRef): string =>
  String(row.id ?? "").trim();

const employeeFullName = (row: CompanyEmployeeRef): string =>
  [row.firstName, row.lastName]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" ");

const employeeCategoryLabel = (row: CompanyEmployeeRef, lang: Lang): string =>
  String(row.category ?? "").toLowerCase() === "foreign"
    ? t("ຕ່າງປະເທດ", "Foreign", lang)
    : t("ລາວ", "Lao", lang);

const employeeOptionLabel = (row: CompanyEmployeeRef, lang: Lang): string =>
  [
    row.empCode,
    employeeFullName(row),
    row.position || row.role,
    `${String(row.nationality ?? "").trim()} / ${employeeCategoryLabel(row, lang)}`,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" — ");

const workforceRowFromSource = (
  row: CompanyEmployeeRef,
  lang: Lang,
): WorkforceRow => ({
  id: rowId(),
  employeeId: employeeOptionValue(row),
  employeeCode: String(row.empCode ?? "").trim(),
  employeeName: employeeFullName(row),
  category: employeeCategoryLabel(row, lang),
  nationality: String(row.nationality ?? "").trim(),
  position: String(row.position ?? "").trim(),
  role: String(row.role ?? row.subType ?? "").trim(),
  monthlySalary: String(row.salaryAmount ?? "").trim(),
  currency: String(row.currency ?? "LAK").trim() || "LAK",
  note: String(row.verifyStatus ?? row.status ?? "").trim(),
});
```

Delete `newWorkforceRow()` and `workforceTotal()` because individual source rows no longer use aggregate headcounts.

- [ ] **Step 4: Add company-scoped query, selection state, and serialization**

Add the query after the existing machinery query, replace the initial workforce state, and add selection derivations/handlers:

```tsx
const {
  data: companyEmployeesData,
  isError: companyEmployeesError,
  refetch: refetchCompanyEmployees,
} = useQuery<CompanyEmployeeRef[]>({
  queryKey: ["/api/hr/employees", "create-annual", machineryCompanyId],
  queryFn: async () => {
    const params = new URLSearchParams();
    if (machineryCompanyId) {
      params.set("companyId", String(machineryCompanyId));
    }
    const res = await fetch(
      `/api/hr/employees?${params.toString()}`,
      { credentials: "include" },
    );
    if (!res.ok) throw new Error(`employees ${res.status}`);
    const body = await res.json();
    return Array.isArray(body) ? body : (body?.data ?? []);
  },
  enabled: Boolean(machineryCompanyId),
  staleTime: 30_000,
});

const companyEmployees = companyEmployeesData ?? EMPTY_COMPANY_EMPLOYEE_ROWS;
const companyEmployeeRows = useMemo(
  () =>
    companyEmployees.filter((row) => {
      const rowCompanyId = toPositiveCompanyId(row.companyId ?? row.company_id);
      return !rowCompanyId || rowCompanyId === machineryCompanyId;
    }),
  [companyEmployees, machineryCompanyId],
);

const [workforceRows, setWorkforceRows] = useState<WorkforceRow[]>(() => []);
const [workforcePickerValue, setWorkforcePickerValue] = useState("");

const selectedWorkforceEmployeeIds = useMemo(
  () => new Set(workforceRows.map((row) => row.employeeId).filter(Boolean)),
  [workforceRows],
);
const companyEmployeeDropdownOptions = useMemo(
  () =>
    companyEmployeeRows
      .map((row) => {
        const value = employeeOptionValue(row);
        const label = employeeOptionLabel(row, lang);
        const selected = selectedWorkforceEmployeeIds.has(value);
        return {
          value,
          checked: selected,
          label: selected
            ? `${label} — ${t("ເລືອກແລ້ວ", "Selected", lang)}`
            : label,
        };
      })
      .filter((option) => option.value && option.label),
  [companyEmployeeRows, lang, selectedWorkforceEmployeeIds],
);

function addWorkforceFromSelect(employeeId: string) {
  const selected = companyEmployeeRows.find(
    (row) => employeeOptionValue(row) === employeeId,
  );
  if (!selected || !employeeId) {
    setWorkforcePickerValue("");
    return;
  }
  setWorkforceRows((prev) => {
    const alreadySelected = prev.some((row) => row.employeeId === employeeId);
    if (alreadySelected) {
      return prev.filter((row) => row.employeeId !== employeeId);
    }
    return [...prev, workforceRowFromSource(selected, lang)];
  });
  setWorkforcePickerValue("");
}

const removeWorkforceRow = (id: string) =>
  setWorkforceRows((prev) => prev.filter((row) => row.id !== id));

const updateWorkforceRow = (
  id: string,
  key: "position" | "role" | "monthlySalary" | "currency" | "note",
  value: string,
) =>
  setWorkforceRows((prev) =>
    prev.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
  );
```

Immediately before `fullPlan`, sanitize UI row ids:

```tsx
const serializedWorkforce = workforceRows.map(({ id, ...row }) => row);
```

Then change the payload field to:

```tsx
workforcePlan: serializedWorkforce,
```

- [ ] **Step 5: Replace section 4 with picker, states, and selected table**

Replace the existing `FormSection id="sec-workforce-plan"` block with:

```tsx
<FormSection
  id="sec-workforce-plan"
  tone="slate"
  icon={ListChecksIcon}
  title={t(
    "ພາກທີ 4: ແຜນການນຳໃຊ້ແຮງງານ",
    "§4 Workforce Usage Plan",
    lang,
  )}
  subtitle={t(
    "ເລືອກພະນັກງານຈາກຂໍ້ມູນຈັດການແຮງງານຂອງບໍລິສັດ",
    "Select employees from the company's labor-management records",
    lang,
  )}
>
  <div className="space-y-3">
    {companyEmployeesError && (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-medium text-red-700">
        <span>{t("ໂຫຼດຂໍ້ມູນແຮງງານບໍ່ສຳເລັດ", "Unable to load employees", lang)}</span>
        <button
          type="button"
          onClick={() => void refetchCompanyEmployees()}
          className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold hover:bg-red-50"
        >
          {t("ລອງໃໝ່", "Retry", lang)}
        </button>
      </div>
    )}
    {!companyEmployeesError && companyEmployeeDropdownOptions.length === 0 && (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
        {t(
          "ບໍ່ພົບພະນັກງານຂອງບໍລິສັດນີ້ — ກະລຸນາເພີ່ມຂໍ້ມູນທີ່ /labor-management",
          "No company employees found — add records at /labor-management",
          lang,
        )}
      </div>
    )}
    {!companyEmployeesError && companyEmployeeDropdownOptions.length > 0 && (
      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        <label className="mb-1 block text-xs font-semibold text-[#64748b]">
          {t("ເລືອກພະນັກງານຂອງບໍລິສັດ", "Select company employees", lang)}
        </label>
        <SearchableDropdown
          options={companyEmployeeDropdownOptions}
          value={workforcePickerValue}
          onChange={(value) => addWorkforceFromSelect(value)}
          placeholder={t("ເລືອກພະນັກງານ...", "Select employee...", lang)}
          disabled={companyEmployeeDropdownOptions.length === 0}
          portal
          data-testid="workforce-multi-picker"
        />
        {selectedWorkforceEmployeeIds.size >= companyEmployeeDropdownOptions.length &&
          workforceRows.length > 0 && (
            <p className="mt-2 text-[11px] font-medium text-slate-700">
              {t(
                "ເລືອກພະນັກງານຂອງບໍລິສັດນີ້ຄົບແລ້ວ",
                "All company employees are selected",
                lang,
              )}
            </p>
          )}
      </div>
    )}
    {workforceRows.length > 0 && (
      <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] bg-white">
        <table
          className="w-full min-w-[1540px] text-xs"
          data-testid="workforce-selected-table"
        >
          <thead className="bg-[#f8fafc] text-[#64748b]">
            <tr>
              <th className="w-[48px] px-2 py-2" />
              <th className="w-[64px] px-2 py-2 text-left font-semibold">{t("ລຳດັບ", "No.", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ລະຫັດ", "Employee code", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ຊື່ພະນັກງານ", "Employee name", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ປະເພດ", "Category", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ສັນຊາດ", "Nationality", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ຕຳແໜ່ງ", "Position", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ໜ້າວຽກ", "Work role", lang)}</th>
              <th className="px-2 py-2 text-right font-semibold">{t("ເງິນເດືອນ/ເດືອນ", "Monthly salary", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ສະກຸນເງິນ", "Currency", lang)}</th>
              <th className="px-2 py-2 text-left font-semibold">{t("ໝາຍເຫດ", "Note", lang)}</th>
            </tr>
          </thead>
          <tbody>
            {workforceRows.map((row, idx) => (
              <tr key={row.id} className="border-t border-[#eef0f5]">
                <td className="px-2 py-2 align-middle">
                  <button
                    type="button"
                    onClick={() => removeWorkforceRow(row.id)}
                    className="inline-flex size-8 items-center justify-center rounded-lg text-[#dc2626] hover:bg-[#fef2f2]"
                    aria-label="Remove workforce employee"
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                </td>
                <td className="px-2 py-2 font-semibold text-[#475569]">{idx + 1}</td>
                <td className="px-2 py-2 font-mono text-[#475569]">{row.employeeCode || "—"}</td>
                <td className="px-2 py-2 font-semibold text-[#1e293b]">{row.employeeName || "—"}</td>
                <td className="px-2 py-2 text-[#475569]">{row.category || "—"}</td>
                <td className="px-2 py-2 text-[#475569]">{row.nationality || "—"}</td>
                <td className="px-2 py-2">
                  <input className={`${input} min-w-[170px]`} value={row.position} onChange={(e) => updateWorkforceRow(row.id, "position", e.target.value)} />
                </td>
                <td className="px-2 py-2">
                  <input className={`${input} min-w-[170px]`} value={row.role} onChange={(e) => updateWorkforceRow(row.id, "role", e.target.value)} />
                </td>
                <td className="px-2 py-2">
                  <input className={`${input} min-w-[150px] text-right tabular-nums`} type="number" inputMode="decimal" value={row.monthlySalary} onChange={(e) => updateWorkforceRow(row.id, "monthlySalary", e.target.value)} />
                </td>
                <td className="px-2 py-2">
                  <select className={`${input} min-w-[100px]`} value={row.currency} onChange={(e) => updateWorkforceRow(row.id, "currency", e.target.value)}>
                    {CURRENCY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.value}</option>
                    ))}
                  </select>
                </td>
                <td className="px-2 py-2">
                  <input className={`${input} min-w-[220px]`} value={row.note} onChange={(e) => updateWorkforceRow(row.id, "note", e.target.value)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
</FormSection>
```

- [ ] **Step 6: Run portal source guards**

Run from `mts-portal-v3`:

```bash
node admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs
node admin-app/src/components/CreateAnnualQuotaHeavyMachineryPicker.test.mjs
node admin-app/src/components/CreateAnnualQuotaMatrixDropdownPortal.test.mjs
node admin-app/src/components/CreateAnnualQuotaPortalWorkflow.test.mjs
node admin-app/src/components/CreateAnnualQuotaNumberFormatting.test.mjs
node admin-app/src/pages/QuotaManagementPortalTabs.test.mjs
node admin-app/src/company/companyWorkflowParity.test.mjs
```

Expected: every command prints its passed message and exits 0.

- [ ] **Step 7: Build and type-check Portal**

Run:

```bash
npm run build
npm run type-check
git diff --check
```

Expected: build and type-check exit 0; `git diff --check` prints nothing.

- [ ] **Step 8: Commit the portal picker deliberately**

Inspect `git diff` first and preserve the existing machinery-picker edits. Stage only these feature-related files:

```bash
git add admin-app/src/components/CreateAnnualQuotaForm.tsx admin-app/src/components/CreateAnnualQuotaLaborPicker.test.mjs admin-app/src/components/CreateAnnualQuotaHeavyMachineryPicker.test.mjs admin-app/src/components/SearchableDropdown.tsx
git commit -m "feat: source annual quota labor from company employees"
```

Expected: one portal commit containing section 3 checked-state preservation plus section 4 employee picker changes; no unrelated page files.

---

### Task 2: Add the deterministic labor seed builder with TDD

**Files:**
- Create: `mts-api-v3/scripts/src/dummy-labor-employees.ts`
- Create: `mts-api-v3/scripts/src/dummy-labor-employees.test.mjs`

**Interfaces:**
- Produces: `TARGET_COMPANY_TINS`, `EMPLOYEES_PER_COMPANY`, `DUMMY_EMPLOYEE_PREFIX`, `CompanyLaborSeedSource`, `DummyLaborSeedRow`, `employeeCodeFor(tin, index)`, `findMissingTargetTins(companies)`, and `buildDummyLaborRows(company, existingCodes)`.
- Consumed by: Task 3 CLI runner.

- [ ] **Step 1: Write the failing builder tests**

Create `scripts/src/dummy-labor-employees.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";

import {
  DUMMY_EMPLOYEE_PREFIX,
  EMPLOYEES_PER_COMPANY,
  TARGET_COMPANY_TINS,
  buildDummyLaborRows,
  employeeCodeFor,
  findMissingTargetTins,
} from "./dummy-labor-employees.ts";

const company = {
  id: 2580,
  tin: "9990000001",
  nameLao: "ບໍລິສັດ AIDC ຂຸດຄົ້ນແຮ່ ຈຳກັດ",
};

test("target scope is exactly the six requested TINs", () => {
  assert.deepEqual(TARGET_COMPANY_TINS, [
    "9990000001",
    "9990000002",
    "185589021900",
    "363118484900",
    "DOC1234",
    "TR-0001",
  ]);
});

test("buildDummyLaborRows creates ten verified employees with an 8/2 category mix", () => {
  const rows = buildDummyLaborRows(company, new Set());
  assert.equal(rows.length, EMPLOYEES_PER_COMPANY);
  assert.equal(rows.filter((row) => row.category === "lao").length, 8);
  assert.equal(rows.filter((row) => row.category === "foreign").length, 2);
  assert.ok(rows.every((row) => row.companyId === company.id));
  assert.ok(rows.every((row) => row.status === "Active"));
  assert.ok(rows.every((row) => row.verifyStatus === "verified"));
  assert.ok(rows.every((row) => row.empCode.startsWith(DUMMY_EMPLOYEE_PREFIX)));
  assert.equal(rows.filter((row) => row.foreignDetails).length, 2);
});

test("buildDummyLaborRows skips existing deterministic employee codes", () => {
  const existing = new Set([
    employeeCodeFor(company.tin, 1),
    employeeCodeFor(company.tin, 9),
  ]);
  const rows = buildDummyLaborRows(company, existing);
  assert.equal(rows.length, 8);
  assert.ok(!rows.some((row) => existing.has(row.empCode)));
});

test("findMissingTargetTins reports only absent exact targets", () => {
  const companies = TARGET_COMPANY_TINS.slice(0, 5).map((tin, index) => ({
    id: index + 1,
    tin,
    nameLao: tin,
  }));
  assert.deepEqual(findMissingTargetTins(companies), ["TR-0001"]);
});
```

- [ ] **Step 2: Run builder tests and confirm RED**

Run from `mts-api-v3`:

```bash
node --import tsx scripts/src/dummy-labor-employees.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `dummy-labor-employees.ts`.

- [ ] **Step 3: Implement the pure deterministic builder**

Create `scripts/src/dummy-labor-employees.ts` with these exact exported contracts:

```ts
export const DUMMY_EMPLOYEE_PREFIX = "MTS-DMY-LAB";
export const EMPLOYEES_PER_COMPANY = 10;
export const TARGET_COMPANY_TINS = [
  "9990000001",
  "9990000002",
  "185589021900",
  "363118484900",
  "DOC1234",
  "TR-0001",
] as const;

export type CompanyLaborSeedSource = {
  id: number;
  tin: string;
  nameLao: string;
};

type ForeignDetails = {
  passportNo: string;
  visaType: string;
  visaExpiry: Date;
  workPermitNo: string;
  workPermitExpiry: Date;
};

export type DummyLaborSeedRow = {
  seedIndex: number;
  empCode: string;
  firstName: string;
  lastName: string;
  companyId: number;
  department: string;
  position: string;
  nationality: string;
  status: "Active";
  joinedAt: Date;
  salaryAmount: string;
  currency: "LAK";
  verifyStatus: "verified";
  category: "lao" | "foreign";
  subType: string;
  role: string;
  foreignDetails: ForeignDetails | null;
};

const PROFILES = [
  ["ຄຳພອນ", "ສີສຸວັນ", "ບໍລິຫານ", "ຜູ້ຈັດການ", "ຄຸ້ມຄອງ", "management", "9500000"],
  ["ນາລີ", "ພົມມະຈັນ", "ບັນຊີ", "ນັກບັນຊີ", "ການເງິນ", "technical", "7200000"],
  ["ສົມພອນ", "ແກ້ວມະນີ", "ຜະລິດ", "ຫົວໜ້າຜະລິດ", "ຄວບຄຸມຜະລິດ", "technical", "8000000"],
  ["ວິໄລ", "ຈັນທະວົງ", "ຄວາມປອດໄພ", "ຈປ. ວິຊາຊີບ", "ຄວາມປອດໄພ", "technical", "7500000"],
  ["ບຸນມີ", "ໄຊຍະສິດ", "ຂຸດຄົ້ນ", "ພະນັກງານຂຸດຄົ້ນ", "ຂຸດຄົ້ນ", "workers", "5200000"],
  ["ຄຳແພງ", "ພັນທະວົງ", "ຊ່າງ", "ຊ່າງກົນຈັກ", "ບຳລຸງຮັກສາ", "workers", "6000000"],
  ["ສຸກສະຫວັນ", "ອິນທະວົງ", "ຂົນສົ່ງ", "ພະນັກງານຂັບລົດ", "ຂົນສົ່ງ", "workers", "5500000"],
  ["ຈັນດາ", "ສຸລິຍະ", "ທົ່ວໄປ", "ພະນັກງານທົ່ວໄປ", "ສະໜັບສະໜູນ", "daily", "4200000"],
  ["Wei", "Li", "ວິສະວະກຳ", "ວິສະວະກອນບໍ່ແຮ່", "ວິສະວະກຳ", "technical", "12000000"],
  ["An", "Nguyen", "ເຕັກນິກ", "ຊ່າງເຕັກນິກ", "ບຳລຸງຮັກສາ", "technical", "10500000"],
] as const;

function codeTin(tin: string): string {
  return tin.toUpperCase().replace(/[^A-Z0-9]+/g, "");
}

export function employeeCodeFor(tin: string, index: number): string {
  return `${DUMMY_EMPLOYEE_PREFIX}-${codeTin(tin)}-${String(index).padStart(2, "0")}`;
}

export function findMissingTargetTins(
  companies: readonly CompanyLaborSeedSource[],
): string[] {
  const found = new Set(companies.map((company) => company.tin.trim()));
  return TARGET_COMPANY_TINS.filter((tin) => !found.has(tin));
}

export function buildDummyLaborRows(
  company: CompanyLaborSeedSource,
  existingCodes: ReadonlySet<string>,
): DummyLaborSeedRow[] {
  return PROFILES.flatMap((profile, zeroIndex) => {
    const seedIndex = zeroIndex + 1;
    const empCode = employeeCodeFor(company.tin, seedIndex);
    if (existingCodes.has(empCode)) return [];
    const foreign = seedIndex > 8;
    const nationality = seedIndex === 9 ? "Chinese" : seedIndex === 10 ? "Vietnamese" : "Lao";
    const foreignDetails = foreign
      ? {
          passportNo: `DUMMY-PASS-${codeTin(company.tin)}-${seedIndex}`,
          visaType: "DUMMY-WORK",
          visaExpiry: new Date("2027-12-31T00:00:00.000Z"),
          workPermitNo: `DUMMY-WP-${codeTin(company.tin)}-${seedIndex}`,
          workPermitExpiry: new Date("2027-12-31T00:00:00.000Z"),
        }
      : null;
    return [{
      seedIndex,
      empCode,
      firstName: profile[0],
      lastName: profile[1],
      companyId: company.id,
      department: profile[2],
      position: profile[3],
      nationality,
      status: "Active",
      joinedAt: new Date(`2026-${String(seedIndex).padStart(2, "0")}-01T00:00:00.000Z`),
      salaryAmount: profile[6],
      currency: "LAK",
      verifyStatus: "verified",
      category: foreign ? "foreign" : "lao",
      subType: profile[4],
      role: profile[5],
      foreignDetails,
    }];
  });
}
```

- [ ] **Step 4: Run tests and confirm GREEN**

```bash
node --import tsx scripts/src/dummy-labor-employees.test.mjs
```

Expected: four passing Node tests, zero failures.

- [ ] **Step 5: Commit the pure builder**

```bash
git add scripts/src/dummy-labor-employees.ts scripts/src/dummy-labor-employees.test.mjs
git commit -m "test: define deterministic dummy labor seed"
```

Expected: one API-repository commit containing only the builder and its tests.

---

### Task 3: Add and execute the transactional seed runner

**Files:**
- Create: `mts-api-v3/scripts/seed-dummy-labor-employees-per-company.ts`
- Reuse: `mts-api-v3/scripts/src/dummy-labor-employees.ts`

**Interfaces:**
- Consumes: all Task 2 exports plus `pool`/`hasDatabase` from `src/db/index.ts`.
- Produces: CLI flags `--dry-run` and `--write`; JSON summary fields `dryRun`, `targetTins`, `targetCompanies`, `existingDummyEmployees`, `employeesPerCompany`, `rowsToCreate`, `foreignRowsToEnsure`.

- [ ] **Step 1: Create the runner**

Create `scripts/seed-dummy-labor-employees-per-company.ts`:

```ts
import "dotenv/config";

import type { PoolClient } from "pg";

import { hasDatabase, pool } from "../src/db";
import {
  DUMMY_EMPLOYEE_PREFIX,
  EMPLOYEES_PER_COMPANY,
  TARGET_COMPANY_TINS,
  type CompanyLaborSeedSource,
  type DummyLaborSeedRow,
  buildDummyLaborRows,
  findMissingTargetTins,
} from "./src/dummy-labor-employees";

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function loadTargetCompanies(): Promise<CompanyLaborSeedSource[]> {
  const result = await pool.query(
    `SELECT id, tin, name_lao AS "nameLao"
       FROM companies
      WHERE coalesce(deleted, false) = false
        AND tin = ANY($1::text[])
      ORDER BY id ASC`,
    [[...TARGET_COMPANY_TINS]],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    tin: String(row.tin ?? "").trim(),
    nameLao: String(row.nameLao ?? "").trim(),
  }));
}

async function loadExistingCodes(
  companyIds: number[],
): Promise<Map<number, Set<string>>> {
  const result = await pool.query(
    `SELECT company_id, emp_code
       FROM hr_employees
      WHERE company_id = ANY($1::int[])
        AND emp_code LIKE $2`,
    [companyIds, `${DUMMY_EMPLOYEE_PREFIX}-%`],
  );
  const byCompany = new Map<number, Set<string>>();
  for (const row of result.rows) {
    const companyId = Number(row.company_id);
    if (!byCompany.has(companyId)) byCompany.set(companyId, new Set());
    byCompany.get(companyId)!.add(String(row.emp_code));
  }
  return byCompany;
}

async function insertEmployee(
  client: PoolClient,
  row: DummyLaborSeedRow,
): Promise<number> {
  const result = await client.query(
    `INSERT INTO hr_employees
       (emp_code, first_name, last_name, company_id, department, position,
        nationality, status, joined_at, salary_amount, currency, verify_status,
        category, sub_type, role)
     VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     ON CONFLICT (emp_code) DO NOTHING
     RETURNING id`,
    [
      row.empCode,
      row.firstName,
      row.lastName,
      row.companyId,
      row.department,
      row.position,
      row.nationality,
      row.status,
      row.joinedAt,
      row.salaryAmount,
      row.currency,
      row.verifyStatus,
      row.category,
      row.subType,
      row.role,
    ],
  );
  return result.rowCount ?? 0;
}

async function ensureForeignDetails(
  client: PoolClient,
  row: DummyLaborSeedRow,
): Promise<void> {
  if (!row.foreignDetails) return;
  const employee = await client.query(
    `SELECT id FROM hr_employees WHERE emp_code = $1`,
    [row.empCode],
  );
  if (employee.rowCount !== 1) {
    throw new Error(`Seed employee not found after insert: ${row.empCode}`);
  }
  const empId = Number(employee.rows[0].id);
  const existing = await client.query(
    `SELECT id FROM hr_foreign_workers WHERE emp_id = $1 ORDER BY id ASC LIMIT 1`,
    [empId],
  );
  const values = [
    row.foreignDetails.passportNo,
    row.foreignDetails.visaType,
    row.foreignDetails.visaExpiry,
    row.foreignDetails.workPermitNo,
    row.foreignDetails.workPermitExpiry,
  ];
  if (existing.rowCount) {
    await client.query(
      `UPDATE hr_foreign_workers
          SET passport_no = $2,
              visa_type = $3,
              visa_expiry = $4,
              work_permit_no = $5,
              work_permit_expiry = $6
        WHERE id = $1`,
      [Number(existing.rows[0].id), ...values],
    );
    return;
  }
  await client.query(
    `INSERT INTO hr_foreign_workers
       (emp_id, passport_no, visa_type, visa_expiry, work_permit_no, work_permit_expiry)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [empId, ...values],
  );
}

async function main(): Promise<void> {
  if (!hasDatabase) {
    throw new Error("DATABASE_URL is not configured — check .env");
  }
  const write = hasFlag("--write");
  const dryRun = hasFlag("--dry-run") || !write;
  const companies = await loadTargetCompanies();
  const missingTins = findMissingTargetTins(companies);
  if (missingTins.length > 0) {
    throw new Error(`Missing target companies: ${missingTins.join(", ")}`);
  }
  const existingByCompany = await loadExistingCodes(
    companies.map((company) => company.id),
  );
  const allDesiredRows = companies.flatMap((company) =>
    buildDummyLaborRows(company, new Set()),
  );
  const rowsToCreate = companies.flatMap((company) =>
    buildDummyLaborRows(
      company,
      existingByCompany.get(company.id) ?? new Set(),
    ),
  );
  const summary = {
    dryRun,
    targetTins: [...TARGET_COMPANY_TINS],
    targetCompanies: companies.length,
    existingDummyEmployees: [...existingByCompany.values()].reduce(
      (sum, codes) => sum + codes.size,
      0,
    ),
    employeesPerCompany: EMPLOYEES_PER_COMPANY,
    rowsToCreate: rowsToCreate.length,
    foreignRowsToEnsure: allDesiredRows.filter((row) => row.foreignDetails).length,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (dryRun) {
    console.log("[seed] Dry run only. Re-run with --write to apply rows.");
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let inserted = 0;
    for (const row of rowsToCreate) {
      inserted += await insertEmployee(client, row);
    }
    for (const row of allDesiredRows) {
      await ensureForeignDetails(client, row);
    }
    await client.query("COMMIT");
    console.log(
      `[seed] Inserted ${inserted} employee row(s) and ensured ${summary.foreignRowsToEnsure} foreign detail row(s).`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error) => {
    console.error("[seed] FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
```

- [ ] **Step 2: Re-run unit tests and run dry-run**

```bash
node --import tsx scripts/src/dummy-labor-employees.test.mjs
./node_modules/.bin/tsx --env-file=.env scripts/seed-dummy-labor-employees-per-company.ts --dry-run
```

Expected before the write:

```text
targetCompanies: 6
employeesPerCompany: 10
rowsToCreate: 60
foreignRowsToEnsure: 12
```

- [ ] **Step 3: Execute the authorized local DB write**

```bash
./node_modules/.bin/tsx --env-file=.env scripts/seed-dummy-labor-employees-per-company.ts --write
```

Expected: transaction commits 60 `hr_employees` rows and ensures 12 `hr_foreign_workers` rows.

- [ ] **Step 4: Verify idempotency and exact DB scope**

Run the dry-run again:

```bash
./node_modules/.bin/tsx --env-file=.env scripts/seed-dummy-labor-employees-per-company.ts --dry-run
```

Expected: `rowsToCreate: 0`, six target companies, and 60 existing dummy employees.

Then query by exact TIN and reserved code prefix:

```sql
SELECT c.tin,
       count(e.id) AS dummy_employees,
       count(fw.id) FILTER (WHERE e.category = 'foreign') AS foreign_details
FROM companies c
LEFT JOIN hr_employees e
  ON e.company_id = c.id
 AND e.emp_code LIKE 'MTS-DMY-LAB-%'
LEFT JOIN hr_foreign_workers fw ON fw.emp_id = e.id
WHERE c.tin = ANY(ARRAY[
  '9990000001','9990000002','185589021900',
  '363118484900','DOC1234','TR-0001'
])
GROUP BY c.tin
ORDER BY c.tin;
```

Expected: six rows, each with `dummy_employees = 10` and `foreign_details = 2`.

- [ ] **Step 5: Run API verification**

```bash
node --import tsx scripts/src/dummy-labor-employees.test.mjs
npm run typecheck
npm run build
git diff --check
```

Expected: all exit 0; `git diff --check` prints nothing.

- [ ] **Step 6: Commit the runner**

```bash
git add scripts/seed-dummy-labor-employees-per-company.ts
git commit -m "feat: seed company labor management dummy data"
```

Expected: one API-repository commit containing only the transactional runner.

---

### Task 4: Runtime verification and journals

**Files:**
- Modify: `mts-portal-v3/.vibecode/2026-07-10.md`
- Create or modify: `mts-api-v3/.vibecode/2026-07-10.md`
- Modify: `.vibecode/2026-07-10.md`

**Interfaces:**
- Consumes: completed Portal and API work plus the local runtime on ports 3000/5001.
- Produces: fresh browser/runtime evidence and self-contained handoff journals.

- [ ] **Step 1: Start or reuse local API and Portal**

Confirm listeners first. Start only missing services with their existing scripts and configured ports. Do not terminate unrelated processes.

- [ ] **Step 2: Verify `/labor-management` in an authenticated target-company session**

Use the in-app browser to open `http://localhost:3000/labor-management`. Verify the logged-in company sees exactly its 10 dummy employees, with eight Lao, two foreign, active statuses, and verified badges. Capture a screenshot if visual evidence is useful.

- [ ] **Step 3: Verify annual quota section 4 interaction**

Open `http://localhost:3000/quota-management/create-annual`, scroll to section 4, and verify:

- one searchable employee picker appears;
- the picker shows the same 10 company employees;
- selecting two employees creates two table rows;
- reopening the picker shows checks plus the selected label;
- selecting one checked employee removes it;
- section 3 machinery picker still behaves the same;
- no employee from another company appears.

- [ ] **Step 4: Append journal entries with exact DB scope**

Use the required session format. Include:

- Goal, work completed, decisions and reasons;
- Portal/API files touched;
- no API/schema/auth/workflow contract changes;
- exact six TIN filters;
- inserted/verified counts: 60 employee rows, 12 foreign detail rows, 10/2 per company;
- all source tests, builds, type-checks, DB queries, and browser paths;
- next-session actions only if any visual/runtime check remains.

- [ ] **Step 5: Final hygiene check**

Run in both subprojects:

```bash
git status --short
git diff --check
```

Expected: only intended journal/root files remain uncommitted, or each intended subproject journal is committed deliberately. No unrelated user changes are discarded.

- [ ] **Step 6: Commit subproject journals without touching root non-repo files**

In each subproject repository, stage only its journal file and commit with:

```bash
git commit -m "docs: record annual quota labor picker work"
```

The monorepo-root journal remains a workspace handoff artifact because the root directory is not a git repository.
