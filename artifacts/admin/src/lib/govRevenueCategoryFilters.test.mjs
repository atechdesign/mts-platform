import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

async function importTs(relPath) {
  const source = read(relPath);
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    },
  }).outputText;
  const encoded = Buffer.from(compiled, "utf8").toString("base64");
  return import(`data:text/javascript;base64,${encoded}`);
}

const filters = await importTs("lib/govRevenueCategoryFilters.ts");
const {
  isGovRevenueFineRow,
  isGovRevenueOtherRevenueRow,
  isGovRevenueServiceRow,
} = filters;

assert.equal(
  isGovRevenueFineRow({
    taxCode: "85100000",
    categoryName: "ລາຍ​ຮັບ​ຄ່າ​ປັບ​ໃໝ ຈາກ​ຂະແໜງ​ສ່ວຍສາອາກອນ",
  }),
  true,
  "real 851 fine categories should appear on /fines-penalties",
);

assert.equal(
  isGovRevenueFineRow({
    taxCode: "83200300",
    categoryName: "ລາຍຮັບຮີບຈາກໂຄງການບໍ່ປະຕິບັດຕາມສັນຍາ",
  }),
  true,
  "the LaoFIDA 83200300 override should stay visible on /fines-penalties",
);

assert.equal(
  isGovRevenueOtherRevenueRow({
    taxCode: "87300300",
    categoryName: "ລາຍຮັບອື່ນໆ ຈາກຊັບສິນຂອງລັດ",
  }),
  true,
  "real 873 other-revenue categories should appear on /other-revenue",
);

assert.equal(
  isGovRevenueServiceRow({
    taxCode: "83209900",
    categoryName: "ຄ່າສໍາຫຼວດ ແລະ ການຂຸດຄົ້ນ ອື່ນ",
  }),
  true,
  "real 832 survey/exploration service categories should appear on /services",
);

assert.equal(
  isGovRevenueServiceRow({
    taxCode: "83700100",
    categoryName: "ລາຍ​ຮັບ ວິຊາການ",
  }),
  true,
  "real 837 technical revenue should appear on /services",
);

assert.equal(
  isGovRevenueServiceRow({
    taxCode: "82100500",
    categoryName: "ຄ່າ​ຈົດ​ທະ­ບຽນ ເອ­ກະ­ສານອື່ນໆ",
  }),
  false,
  "registration fees should stay on /fees-services rather than /services",
);

const finesPage = read("pages/FinesAndPenaltiesPage.tsx");
const feesServicesPage = read("pages/FeesServicesPage.tsx");

assert.match(
  finesPage,
  /isGovRevenueOtherRevenueRow/,
  "/other-revenue should use account/category classification instead of exact Lao category matching",
);

assert.match(
  finesPage,
  /revenueApiGroup\s*=\s*isOtherRevenuePage\s*\?\s*"fees"\s*:\s*"fines"/,
  "/other-revenue should read the fees bucket where real 873 rows live",
);

assert.doesNotMatch(
  finesPage,
  /String\(r\.categoryName \?\? ""\)\.trim\(\) !== lockedCategory/,
  "locked revenue pages should not drop live rows by exact category-name equality",
);

assert.match(
  feesServicesPage,
  /isGovRevenueServiceRow/,
  "/services should classify current service rows by account/category rules",
);

assert.doesNotMatch(
  feesServicesPage,
  /SERVICE_CATEGORIES\.includes/,
  "/services should not wait for future exact category names before showing data",
);

console.log("Gov revenue category filters passed");
