import assert from "node:assert/strict";
import test from "node:test";

import {
  PROJECTS_PER_COMPANY,
  SEED_KEY,
  buildDummyConcessionRows,
  parseMinerals,
} from "./dummy-concession-projects.ts";

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const seedScriptSource = readFileSync(
  join(__dirname, "..", "seed-dummy-concession-projects-per-company.ts"),
  "utf8",
);

const sampleCompany = {
  id: 5,
  tin: "363118484900",
  nameLao: "ບໍລິສັດ ສະໄກຂຸດຄົ້ນບໍ່ແຮ່ ຈຳກັດ",
  companyType: "mining",
  minerals: "ຄໍາ - ເງິນ, ທອງ",
  area: "15000",
  rentRate: "120000",
  projectValue: "5000000",
  currency: "ໂດລາ",
  province: "ນະຄອນຫຼວງວຽງຈັນ",
  district: "ສັງທອງ",
  village: "ສະໄກ",
  latitude: "18.201",
  longitude: "102.102",
  contractDate: "01/01/2025",
  contractExpiry: "31/12/2030",
};

test("parseMinerals splits mixed separators and drops blanks", () => {
  assert.deepEqual(parseMinerals("ຄໍາ - ເງິນ, ທອງ / ກົ່ວ"), [
    "ຄໍາ",
    "ເງິນ",
    "ທອງ",
    "ກົ່ວ",
  ]);
});

test("buildDummyConcessionRows creates ten company-aligned approved dummy projects", () => {
  const rows = buildDummyConcessionRows(sampleCompany, new Set());

  assert.equal(rows.length, PROJECTS_PER_COMPANY);
  assert.equal(PROJECTS_PER_COMPANY, 10);
  assert.equal(rows[0].companyId, sampleCompany.id);
  assert.equal(rows[0].tin, sampleCompany.tin);
  assert.equal(rows[0].companyName, sampleCompany.nameLao);
  assert.equal(rows[0].province, sampleCompany.province);
  assert.equal(rows[0].district, sampleCompany.district);
  assert.equal(rows[0].village, sampleCompany.village);
  assert.equal(rows[0].approvalStatus, "approved");
  assert.equal(rows[0].mineralType, "ຄໍາ");
  assert.deepEqual(rows[0].mineralsAllowed, ["ຄໍາ", "ເງິນ", "ທອງ"]);
  assert.equal(rows[0].extras.seedKey, SEED_KEY);
  assert.equal(rows[0].extras.seedIndex, 1);
  assert.equal(rows[0].extras.sourceCompanyId, sampleCompany.id);
  assert.equal(rows[0].extras.sourceCompanyTin, sampleCompany.tin);
  assert.equal(rows[0].extras.dummy, true);
  assert.match(rows[0].description, /ສະໄກ/);
  assert.doesNotMatch(rows[0].description, /ສອດຄ່ອງກັບບໍລິສັດ/);
  assert.doesNotMatch(rows[0].extras.projectLabel, /ສອດຄ່ອງກັບບໍລິສັດ/);
});

test("buildDummyConcessionRows skips existing seed indexes for idempotent reruns", () => {
  const rows = buildDummyConcessionRows(sampleCompany, new Set([1, 3]));

  assert.deepEqual(
    rows.map((row) => row.extras.seedIndex),
    [2, 4, 5, 6, 7, 8, 9, 10],
  );
});

test("seed script supports targeting specific company TINs", () => {
  assert.match(seedScriptSource, /DUMMY_CONCESSION_TARGET_TINS/);
  assert.match(seedScriptSource, /tin = ANY\(\$1::text\[\]\)/);
  assert.match(seedScriptSource, /targetTins/);
});
