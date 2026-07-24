import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const sourcePath = join(__dirname, "../companyActivityStatus.ts");

assert.ok(existsSync(sourcePath), "companyActivityStatus helper should exist");

const { outputText } = ts.transpileModule(readFileSync(sourcePath, "utf8"), {
  compilerOptions: {
    esModuleInterop: true,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", "require", outputText);
run(module, module.exports, require);

const {
  buildCompanyActivityStatusMap,
  countCompanyActivityStatuses,
  getCompanyActivityBadgeMeta,
  getCompanyActivityDetailText,
  resolveCompanyActivityStatus,
} = module.exports;

const response = {
  status: "ok",
  year: 2026,
  acceptedYears: [2026, 2025],
  data: {
    "111": {
      tin: "111",
      activityStatus: "active",
      labelLo: "ດຳເນີນງານ",
      labelEn: "Active",
      lastActivityDate: "2026-03-10",
      lastActivityYear: 2026,
      lastActivitySource: "taxes",
      sources: ["taxes"],
      recordCount: 1,
      totalAmount: 1000,
    },
  },
  summary: { active: 1, noActivity: 1, missingTin: 1 },
};

const map = buildCompanyActivityStatusMap(response);

assert.equal(
  resolveCompanyActivityStatus({ id: 1, tin: " 111 ", stage: "ລະງັບ" }, map)
    .activityStatus,
  "active",
  "activity API should win by trimmed TIN even when stage looks inactive",
);

assert.equal(
  resolveCompanyActivityStatus({ id: 2, tin: "", stage: "ຂຸດຄົ້ນ" }, map)
    .activityStatus,
  "missing_tin",
  "missing TIN cannot be matched safely",
);

assert.equal(
  resolveCompanyActivityStatus({ id: 3, tin: "333", stage: "ຂຸດຄົ້ນ" }, map)
    .activityStatus,
  "no_activity",
  "known TIN without API row should be treated as no activity",
);

assert.equal(
  resolveCompanyActivityStatus(
    { id: 4, tin: "444", stage: "ຂຸດຄົ້ນ" },
    {},
    true,
  ).activityStatus,
  "unknown",
  "unavailable activity API must not derive active status from the old stage",
);

assert.equal(
  resolveCompanyActivityStatus(
    { id: 5, tin: "555", stage: "ຍົກເລີກ" },
    {},
    true,
  ).activityStatus,
  "unknown",
  "unavailable activity API must not derive no-activity status from the old stage",
);

assert.equal(getCompanyActivityBadgeMeta("active").labelLo, "ດຳເນີນງານ");
assert.equal(
  getCompanyActivityBadgeMeta("no_activity").labelLo,
  "ບໍ່ມີການເຄື່ອນໄຫວ",
);
assert.equal(getCompanyActivityBadgeMeta("missing_tin").labelLo, "ບໍ່ມີ TIN");
assert.equal(getCompanyActivityBadgeMeta("unknown").labelLo, "ກຳລັງກວດສອບ");

assert.equal(
  getCompanyActivityDetailText(
    resolveCompanyActivityStatus(
      { id: 4, tin: "444", stage: "ຂຸດຄົ້ນ" },
      {},
      true,
    ),
  ),
  "ກຳລັງກວດສອບການຊຳລະ",
);

assert.deepEqual(
  countCompanyActivityStatuses(
    [
      { id: 1, tin: "111", stage: "ລະງັບ" },
      { id: 2, tin: "222", stage: "ຂຸດຄົ້ນ" },
      { id: 3, tin: "", stage: "ຂຸດຄົ້ນ" },
    ],
    map,
  ),
  { active: 1, noActivity: 1, missingTin: 1, unknown: 0 },
);

assert.deepEqual(
  countCompanyActivityStatuses(
    [
      { id: 4, tin: "444", stage: "ຂຸດຄົ້ນ" },
      { id: 5, tin: "555", stage: "ຍົກເລີກ" },
      { id: 6, tin: "", stage: "ຂຸດຄົ້ນ" },
    ],
    {},
    true,
  ),
  { active: 0, noActivity: 0, missingTin: 1, unknown: 2 },
);

console.log("Company activity status helpers passed");
