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

const requestedLaoLabel = "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ";
const oldMenuLabel = 'language === "lo" ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement"';
const oldPageTitle = 'lang === "lo" ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement"';

const ePermitPage = read("pages/EPermitPage.tsx");
const sidebarSection = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const detailPage = read("pages/ResourceCalculationDetailPage.tsx");

assert.doesNotMatch(
  sidebarSection,
  /to:\s*"\/e-permit"/,
  "the standalone /e-permit sidebar entry should stay removed",
);

assert.doesNotMatch(
  sidebarSection,
  new RegExp(oldMenuLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  "the sidebar should not keep the old Lao e-permit menu label",
);

assert.match(
  sidebarSection,
  new RegExp(`language === "lo"\\s*\\? "${requestedLaoLabel}"`, "u"),
  "the /resource-calculation sidebar menu label should use the requested Lao wording",
);

assert.match(
  ePermitPage,
  new RegExp(`lang === "lo" \\? "${requestedLaoLabel}" : "Mineral Movement"`),
  "the /e-permit page title should use the requested Lao wording",
);

assert.doesNotMatch(
  ePermitPage,
  new RegExp(oldPageTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  "the page title should not keep the old Lao e-permit wording",
);

assert.match(
  ePermitPage,
  new RegExp(`\\? "${requestedLaoLabel} ແລະ ກວດກາຕາມດ່ານ"`),
  "the /e-permit breadcrumb detail label should use the requested Lao wording",
);

assert.match(
  ePermitPage,
  /ຄຸ້ມຄອງ ແລະ ຕິດຕາມຄຳຮ້ອງຂໍເຄື່ອນຍ້າຍແຮ່ທາດ/,
  "the /e-permit subtitle should describe tracking movement requests with the requested Lao wording",
);

assert.match(
  detailPage,
  /data-testid="tab-doc-movement"/,
  "the e-permit detail surface should be available as the fifth resource-calculation document tab",
);

assert.doesNotMatch(
  ePermitPage,
  /\{ key: "route", lo: "ຕົ້ນທາງ → ປາຍທາງ", en: "Route" \}/,
  "the /e-permit column settings should not expose the route column",
);

assert.doesNotMatch(
  ePermitPage,
  /\{lang === "lo" \? "ຕົ້ນທາງ → ປາຍທາງ" : "Route"\}/,
  "the /e-permit list table should not render the route column header",
);

assert.doesNotMatch(
  ePermitPage,
  /<span className="truncate max-w-\[70px\]">\s*\{mr\.origin\}\s*<\/span>[\s\S]{0,300}<span className="truncate max-w-\[70px\]">\s*\{mr\.destination\}\s*<\/span>/,
  "the /e-permit list table should not render origin/destination route cells",
);

console.log("E-permit Lao label guards passed");
