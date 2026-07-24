# Annual Quota Labor Picker Design

**Date:** 2026-07-10

**Projects:** `mts-portal-v3`, `mts-api-v3`

**Status:** Approved approach A

## Goal

Replace the manual aggregate-entry UI in annual quota section 4 with a company-scoped employee picker backed by the same `hr_employees` data used by `/labor-management`. The interaction must match section 3's heavy-machinery picker: one searchable select, checked selected options, toggle-on/toggle-off selection, and an editable selected-items table.

Seed exactly 10 identifiable dummy employees for each of the six companies supplied by the user so the picker and `/labor-management` have realistic local data to exercise.

## Target companies

The seed is restricted to these exact TIN values:

| TIN | Current company |
|---|---|
| `9990000001` | ບໍລິສັດ AIDC ຂຸດຄົ້ນແຮ່ ຈຳກັດ |
| `9990000002` | ບໍລິສັດ AIDC ການຄ້າແຮ່ ຈຳກັດ |
| `185589021900` | ບໍລິສັດ ບຸນລ້ຳ ຂົນສົ່ງຈຳກັດຜູ້ດຽວ |
| `363118484900` | ບໍລິສັດ ສະໄກຂຸດຄົ້ນບໍ່ແຮ່ ຈຳກັດ |
| `DOC1234` | Document Upload Test |
| `TR-0001` | ສະບາຍດີ ຂົນສົ່ງ |

The verified pre-seed state on 2026-07-10 is zero `hr_employees` rows for every target company.

## Existing constraints

- `/labor-management` company CRUD is backed by authenticated `GET /api/hr/employees?companyId=<id>` and `hr_employees`.
- The API already forces company-side callers to their own company, ignoring a forged cross-company `companyId`.
- `hr_employees` does not store gender. The current manual Lao/foreign male/female columns cannot be populated truthfully from the source data and will not be retained in the new individual picker table.
- Annual plan details are stored as JSON inside the existing quota request `note`; no database column or approval workflow change is needed.
- Existing annual plan JSON may contain the old aggregate `workforcePlan` rows. This work will not rewrite historical requests.

## UI design

Section 4 will load employees for the resolved annual-plan company using the same company id already used by section 3.

The searchable dropdown option label will contain:

1. employee code;
2. full name;
3. position or role;
4. nationality/category.

Selected options remain visible, receive `checked: true`, and append the localized “selected” label. Selecting an unchecked option adds it. Selecting a checked option removes it. The picker resets after each action, matching the machinery interaction.

The selected table will contain:

- remove action and row number;
- employee code;
- full name;
- Lao/foreign category;
- nationality;
- position;
- work role/type;
- monthly salary and currency;
- note.

Identity fields are copied from the employee record when selected. Position, work role, salary, currency, and note remain editable as an annual-plan snapshot. Changes made later on `/labor-management` do not silently mutate a submitted quota request.

An empty company workforce displays a localized instruction to add employees from `/labor-management`. A failed employee request displays a distinct load-error state rather than falsely claiming the company has no employees.

## Data flow

1. `useMyCompany()` and the selected company record resolve the company id.
2. TanStack Query calls `GET /api/hr/employees?companyId=<id>` with credentials.
3. The API applies its existing company-scope guard and returns `{ status: "ok", data: Employee[] }`.
4. The form defensively filters returned rows to the resolved company when company identifiers are available.
5. Selecting a row creates an in-memory workforce snapshot with a stable source `employeeId` plus copied display/business fields.
6. Save removes the UI-only row id and writes sanitized snapshots to `annualPlan.workforcePlan` in the existing quota-request note.

No new API endpoint, database schema, route, authentication behavior, or approval workflow is introduced.

## Seed design

Add a durable API-repository seed builder, tests, and runner. The runner will support dry-run and explicit write modes.

- Resolve companies only by the six exact TINs above.
- Fail clearly if any target TIN is missing instead of attaching employees to an approximate name match.
- Generate 10 employees per company with deterministic employee codes using a reserved dummy prefix and normalized TIN.
- Use a deterministic mix of 8 Lao and 2 foreign employees per company, realistic mining/trading/transport positions, active status, verified state, LAK salary, and safe dummy-only permit identifiers for foreign rows.
- Upsert/top up by deterministic employee code so reruns cannot duplicate rows and do not overwrite unrelated real employees.
- Create or update the associated `hr_foreign_workers` record only for the two deterministic foreign employees.
- Report target companies, existing dummy count, rows to create/update, and final counts.

The write will affect only `hr_employees` and `hr_foreign_workers` rows with the reserved dummy employee-code prefix for the six target company ids.

## Error handling and safety

- Portal query failures produce an explicit retryable error state.
- Missing company identity disables the employee request and explains why no picker is available.
- Employee options without an id or usable label are excluded.
- Duplicate selections are prevented by source employee id.
- The seed uses a transaction and rolls back if a required company is absent or an insert fails.
- Seed reruns are idempotent and never delete labor records.
- Existing non-dummy employees are not updated, counted as seeded rows, or removed.

## Testing and verification

### Portal

- Add a failing source-level guard before implementation.
- Verify company-filtered `/api/hr/employees` loading.
- Verify the single portaled picker, checked selected options, toggle removal, auto-filled rows, and sanitized serialization.
- Verify no manual “add workforce” path remains in section 4.
- Update number-formatting expectations that refer to the removed aggregate total.
- Run relevant annual-quota source guards, `npm run build`, `npm run type-check`, and `git diff --check`.
- Browser-check an authenticated company at `/quota-management/create-annual` and `/labor-management`.

### API and data

- Add failing unit tests for deterministic target selection, row generation, and idempotent top-up behavior before implementing the seed builder.
- Run the seed in dry-run mode and confirm 60 rows are planned from the verified zero state.
- Run write mode once.
- Rerun dry-run and confirm zero additional rows are planned.
- Query the database by exact target TIN and dummy prefix, confirming 10 dummy employees per company and two foreign-worker detail rows per company.
- Run API typecheck/build and `git diff --check`.

## Non-goals

- Adding gender to `hr_employees`.
- Changing labor CRUD, company scoping, or approval permissions.
- Migrating historical aggregate workforce-plan JSON.
- Automatically syncing submitted annual-plan snapshots when employee master data changes.
- Seeding companies outside the six exact TINs.
