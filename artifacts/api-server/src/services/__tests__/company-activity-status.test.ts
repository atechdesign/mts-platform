import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { buildCompanyActivityStatusMap } from "../company-activity-status.service.ts";

test("keeps UNION activity_date values in a single text type", () => {
  const source = readFileSync(
    new URL("../company-activity-status.service.ts", import.meta.url),
    "utf8",
  );

  assert.match(
    source,
    /COALESCE\(receipt_date, reg_date\)::text AS activity_date/,
    "customs activity_date must be text so it can UNION with revenue payment_date text",
  );
  assert.doesNotMatch(
    source,
    /COALESCE\(receipt_date, reg_date\)::date AS activity_date/,
    "customs activity_date must not stay date while revenue branches return text",
  );
});

test("classifies companies with current-year or previous-year movement as active", () => {
  const result = buildCompanyActivityStatusMap(
    [
      { id: 1, tin: " 111 ", nameLao: "Active Current" },
      { id: 2, tin: "222", nameLao: "Active Previous" },
    ],
    [
      {
        tin: "111",
        source: "taxes",
        year: 2026,
        amount: 1000,
        activityDate: "2026-03-10",
      },
      {
        tin: "222",
        source: "resources",
        year: 2025,
        amount: 2500,
        activityDate: "2026-01-04",
      },
    ],
    2026,
  );

  assert.deepEqual(result.acceptedYears, [2026, 2025]);
  assert.equal(result.data["111"].activityStatus, "active");
  assert.equal(result.data["111"].lastActivityYear, 2026);
  assert.deepEqual(result.data["111"].sources, ["taxes"]);
  assert.equal(result.data["222"].activityStatus, "active");
  assert.equal(result.data["222"].lastActivityYear, 2025);
  assert.deepEqual(result.data["222"].sources, ["resources"]);
  assert.equal(result.summary.active, 2);
});

test("ignores old-year, zero-amount, and customs import-only movement", () => {
  const result = buildCompanyActivityStatusMap(
    [
      { id: 3, tin: "333", nameLao: "Old Only" },
      { id: 4, tin: "444", nameLao: "Zero Only" },
      { id: 5, tin: "555", nameLao: "Import Only" },
    ],
    [
      {
        tin: "333",
        source: "fees",
        year: 2024,
        amount: 9000,
        activityDate: "2024-12-31",
      },
      {
        tin: "444",
        source: "fines",
        year: 2026,
        amount: 0,
        activityDate: "2026-05-01",
      },
      {
        tin: "555",
        source: "customs",
        year: 2026,
        amount: 7000,
        activityDate: "2026-04-01",
        declarationType: "IMP",
      },
    ],
    2026,
  );

  assert.equal(result.data["333"].activityStatus, "no_activity");
  assert.equal(result.data["444"].activityStatus, "no_activity");
  assert.equal(result.data["555"].activityStatus, "no_activity");
  assert.equal(result.summary.active, 0);
  assert.equal(result.summary.noActivity, 3);
});

test("aggregates sources, totals, latest date, and missing TIN summary", () => {
  const result = buildCompanyActivityStatusMap(
    [
      { id: 6, tin: "666", nameLao: "Multi Source" },
      { id: 7, tin: " ", nameLao: "Missing Tin" },
    ],
    [
      {
        tin: "666",
        source: "taxes",
        year: 2025,
        amount: "1200.50",
        activityDate: "2025-08-02",
      },
      {
        tin: "666",
        source: "concession_fees",
        year: 2026,
        amount: 3000,
        activityDate: "2026-02-15",
      },
      {
        tin: "666",
        source: "customs",
        year: 2026,
        amount: 500,
        activityDate: "2026-01-10",
        declarationType: "EXP",
      },
    ],
    2026,
  );

  assert.equal(result.data["666"].activityStatus, "active");
  assert.equal(result.data["666"].lastActivityDate, "2026-02-15");
  assert.equal(result.data["666"].lastActivitySource, "concession_fees");
  assert.equal(result.data["666"].recordCount, 3);
  assert.equal(result.data["666"].totalAmount, 4700.5);
  assert.deepEqual(result.data["666"].sources, [
    "concession_fees",
    "customs",
    "taxes",
  ]);
  assert.equal(result.summary.missingTin, 1);
});

test("summary counts company rows even when TIN values are duplicated", () => {
  const result = buildCompanyActivityStatusMap(
    [
      { id: 8, tin: "777", nameLao: "Duplicate Active A" },
      { id: 9, tin: "777", nameLao: "Duplicate Active B" },
      { id: 10, tin: "888", nameLao: "No Activity" },
    ],
    [
      {
        tin: "777",
        source: "taxes",
        year: 2026,
        amount: 1000,
        activityDate: "2026-03-10",
      },
    ],
    2026,
  );

  assert.equal(Object.keys(result.data).length, 2);
  assert.equal(result.data["777"].activityStatus, "active");
  assert.equal(result.data["888"].activityStatus, "no_activity");
  assert.equal(result.summary.active, 2);
  assert.equal(result.summary.noActivity, 1);
  assert.equal(result.summary.missingTin, 0);
});
