import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

const listPage = read("pages/ResourceCalculationPage.tsx");
const createPage = read("pages/CreateResourceCalculationPage.tsx");

assert.match(
  listPage,
  /label: "ລາຍການຕິດຕາມທັງໝົດ"/,
  "summary total card should describe movement-tracking rows, not only calculations",
);

assert.match(
  listPage,
  /ຕິດຕາມຄຳຮ້ອງ, ການຊຳລະ TaxRIS, ໃບອະນຸຍາດ ແລະ ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍຕາມ workflow/,
  "page subtitle should align with the movement-tracking menu",
);

assert.match(
  listPage,
  /data-testid="button-create-calculation"[\s\S]*?ສ້າງຄຳຮ້ອງ[\s\S]*?ເຄື່ອນຍ້າຍແຮ່ທາດ/,
  "primary create button should say it creates a movement request",
);

assert.doesNotMatch(
  listPage,
  /data-testid="button-create-calculation"[\s\S]{0,240}?ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ/,
  "primary create button should not use the old resource-calculation wording",
);

assert.match(
  listPage,
  /AI ວິເຄາະການເຄື່ອນຍ້າຍ/,
  "AI checker title should use movement wording",
);

assert.match(
  listPage,
  /"Workflow — ການເຄື່ອນຍ້າຍ"/,
  "empty workflow panel title should use movement wording",
);

assert.match(
  listPage,
  /"ຂັ້ນຕອນ Workflow — ການເຄື່ອນຍ້າຍ"/,
  "workflow popup title should use movement wording",
);

assert.match(
  listPage,
  /XLSX\.utils\.book_append_sheet\(wb, ws, "ຕິດຕາມການເຄື່ອນຍ້າຍ"\)/,
  "export sheet name should match the movement-tracking page",
);

assert.match(
  listPage,
  /`MTS_ຕິດຕາມການເຄື່ອນຍ້າຍ_\$\{new Date\(\)\.toISOString\(\)\.slice\(0, 10\)\}\.xlsx`/,
  "export filename should match the movement-tracking page",
);

assert.match(
  listPage,
  /ລຶບຄຳຮ້ອງເຄື່ອນຍ້າຍ/,
  "delete dialog title should use movement-request wording",
);

assert.match(
  createPage,
  /<Link to="\/resource-calculation">[\s\S]*?ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ/,
  "create page breadcrumb should point back to the movement-tracking menu",
);

assert.match(
  createPage,
  /\{isEditMode \? "ແກ້ໄຂຄຳຮ້ອງເຄື່ອນຍ້າຍ" : "ສ້າງຄຳຮ້ອງເຄື່ອນຍ້າຍ"\}/,
  "create page breadcrumb current label should use movement-request wording",
);

assert.match(
  createPage,
  /"ແກ້ໄຂຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ທາດ"/,
  "create page edit title should use movement-request wording",
);

assert.match(
  createPage,
  /"ສ້າງຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ທາດ"/,
  "create page title should use movement-request wording",
);

assert.match(
  createPage,
  /data-testid="button-submit-calculation"[\s\S]*?ຢືນຢັນຄຳຮ້ອງ ແລະ ສົ່ງເຂົ້າ Workflow/,
  "create page submit button should submit a movement request into workflow",
);

console.log("ResourceCalculationMovementCopy: all assertions passed");
