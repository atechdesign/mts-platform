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
