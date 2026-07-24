import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

function loadTsModule(relPath) {
  const source = read(relPath);
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: relPath,
  }).outputText;
  const exports = {};
  const sandbox = {
    exports,
    module: { exports },
    console,
  };
  vm.runInNewContext(compiled, sandbox, { filename: relPath });
  return sandbox.module.exports;
}

const quotaDetailData = loadTsModule("lib/quotaFullDetailData.ts");
const quotaDetailPage = read("pages/QuotaFullDetailPage.tsx");

const {
  selectQuotaDetailRows,
  parseAnnualPlanFromRemark,
  buildLegacyAnnualPlan,
  normalizeQuotaDetailLookupValue,
} = quotaDetailData;

assert.equal(
  normalizeQuotaDetailLookupValue("ບໍ່ຄຳ \u200Bຄຳເກີດ"),
  normalizeQuotaDetailLookupValue("ບໍ່ຄຳ ຄຳເກີດ"),
  "quota detail lookup should ignore zero-width characters",
);

const legacyCompanyFromUrl =
  "ບໍລິສັດ ບໍ່ຄຳ ຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ";
const legacySaleRow = {
  id: 6,
  tin: "940351843900",
  year: 2026,
  companyName: "ບໍລິສັດ ບໍ່ຄຳຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ",
  mineralType: "ຄໍາ",
  qtyExport: "120000",
  qtyDomestic: "53000",
  qtyTotal: "173000",
  unit: "ໂຕນ",
  remark: "",
};
const aidcSaleRow = {
  id: 35,
  tin: "9990000001",
  year: 2026,
  companyName: "ບໍລິສັດ AIDC ຂຸດຄົ້ນແຮ່ ຈຳກັດ",
  mineralType: "ແຮ່ເຫຼັກ",
  qtyTotal: "30000",
  remark: JSON.stringify({ annualPlan: { source: "annual_quota_plan" } }),
};

const matchedLegacySales = selectQuotaDetailRows(
  [aidcSaleRow, legacySaleRow],
  {
    tin: "940351843900",
    company: legacyCompanyFromUrl,
    year: "2026",
  },
);

assert.deepEqual(
  matchedLegacySales.map((row) => row.id),
  [6],
  "quota detail should match legacy rows by TIN/year before exact company name",
);

const matchedLegacySalesByNameOnly = selectQuotaDetailRows(
  [aidcSaleRow, legacySaleRow],
  {
    company: legacyCompanyFromUrl,
    year: "2026",
  },
);

assert.deepEqual(
  matchedLegacySalesByNameOnly.map((row) => row.id),
  [6],
  "quota detail should still match legacy company names when only whitespace differs",
);

assert.equal(
  parseAnnualPlanFromRemark(matchedLegacySales),
  null,
  "legacy sales rows without remark.annualPlan should not pretend to have a full annual plan blob",
);

const legacyPlan = buildLegacyAnnualPlan({
  plans: [
    {
      id: 41,
      tin: "940351843900",
      year: 2026,
      companyName: "ບໍລິສັດ ບໍ່ຄຳຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ",
      concessionArea: "ເຂດສຳປະທານ",
      mineralType: "ຄໍາ",
      planAmount: "173000",
      unit: "ໂຕນ",
    },
  ],
  salesRows: matchedLegacySales,
  companyName: legacyCompanyFromUrl,
  companyTin: "940351843900",
  year: "2026",
});

assert.ok(legacyPlan, "legacy quota records should build a fallback detail plan");
assert.equal(legacyPlan.source, "legacy_quota_records");
assert.equal(legacyPlan.project.company, legacyCompanyFromUrl);
assert.equal(legacyPlan.project.year, "2026");
assert.equal(legacyPlan.mining.rows[0].mineral, "ຄໍາ");
assert.equal(legacyPlan.mining.rows[0].total.qty, 173000);
assert.equal(legacyPlan.sales.export.rows[0].total.qty, 120000);
assert.equal(legacyPlan.sales.domestic.rows[0].total.qty, 53000);

assert.match(
  quotaDetailPage,
  /selectQuotaDetailRows/,
  "QuotaFullDetailPage should use the shared quota detail row matcher",
);

assert.match(
  quotaDetailPage,
  /buildLegacyAnnualPlan/,
  "QuotaFullDetailPage should build a read-only fallback for legacy quota records",
);

assert.match(
  quotaDetailPage,
  /detailPlan/,
  "QuotaFullDetailPage should render from either a full annual plan or a legacy fallback detail plan",
);

assert.doesNotMatch(
  quotaDetailPage,
  /String\(r\.companyName \|\| ""\)\.trim\(\) === company\.trim\(\)/,
  "QuotaFullDetailPage should not depend on exact company-name equality for detail lookup",
);

console.log("Quota full detail legacy fallback guards passed");
