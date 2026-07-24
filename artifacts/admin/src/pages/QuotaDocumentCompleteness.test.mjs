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

const quotaDetailPage = read("pages/QuotaFullDetailPage.tsx");
const annualQuotaLetter = read("components/AnnualQuotaLetter.tsx");
const salesPlanDetailPage = read("pages/SalesPlanDetailPage.tsx");
const salesPlanLetter = read("components/SalesPlanLetter.tsx");
const salesDeclarationDetailPage = read("pages/SalesDeclarationDetailPage.tsx");
const salesDeclarationLetter = read("components/SalesDeclarationLetter.tsx");
const taxDeclarationDetailPage = read("pages/TaxDeclarationDetailPage.tsx");
const taxDeclarationLetter = read("components/TaxDeclarationLetter.tsx");
const documentPreviewPager = read("components/DocumentPreviewPager.tsx");

function assertA4DocumentScaffold(source, name) {
  assert.match(
    source,
    /width: fitPage \? "190mm" : undefined/,
    `${name} should render at the printable A4 content width`,
  );

  assert.match(
    source,
    /minHeight: fitPage \? "277mm" : undefined/,
    `${name} should reserve the printable A4 content height`,
  );

  assert.match(
    source,
    /mts-doc-page-break/,
    `${name} should include explicit page-break markers for long documents`,
  );
}

function assertA4SinglePageDocumentScaffold(source, name) {
  assert.match(
    source,
    /width: fitPage \? "190mm" : undefined/,
    `${name} should render at the printable A4 content width`,
  );

  assert.match(
    source,
    /maxWidth: fitPage \? "190mm" : undefined/,
    `${name} should cap the printable A4 content width`,
  );

  assert.match(
    source,
    /minHeight: fitPage \? "277mm" : undefined/,
    `${name} should reserve the printable A4 content height`,
  );
}

function assertA4PrintAndPdfScaffold(source, name) {
  assert.match(
    source,
    /const margin = 10/,
    `${name} PDF download should use the same 10mm margin as browser print`,
  );

  assert.match(
    source,
    /\.mts-printable-doc \{ width: 190mm !important; max-width: 190mm !important;/,
    `${name} print popup should force the document to A4 content width`,
  );

  assert.match(
    source,
    /\.mts-doc-page-break \{ break-before: page; page-break-before: always; \}/,
    `${name} print popup should respect explicit page breaks`,
  );
}

assertA4DocumentScaffold(annualQuotaLetter, "AnnualQuotaLetter");
assertA4DocumentScaffold(salesPlanLetter, "SalesPlanLetter");
assertA4SinglePageDocumentScaffold(
  salesDeclarationLetter,
  "SalesDeclarationLetter",
);
assertA4SinglePageDocumentScaffold(
  taxDeclarationLetter,
  "TaxDeclarationLetter",
);
assertA4PrintAndPdfScaffold(quotaDetailPage, "QuotaFullDetailPage");
assertA4PrintAndPdfScaffold(salesPlanDetailPage, "SalesPlanDetailPage");
assertA4PrintAndPdfScaffold(
  salesDeclarationDetailPage,
  "SalesDeclarationDetailPage",
);
assertA4PrintAndPdfScaffold(
  taxDeclarationDetailPage,
  "TaxDeclarationDetailPage",
);

assert.match(
  documentPreviewPager,
  /data-testid="document-preview-pager"/,
  "DocumentPreviewPager should expose a stable preview pager test id",
);

assert.match(
  documentPreviewPager,
  /data-testid="document-preview-prev"/,
  "DocumentPreviewPager should render a previous-page control",
);

assert.match(
  documentPreviewPager,
  /data-testid="document-preview-next"/,
  "DocumentPreviewPager should render a next-page control",
);

assert.match(
  documentPreviewPager,
  /data-testid="document-preview-counter"/,
  "DocumentPreviewPager should render a visible page counter",
);

assert.match(
  annualQuotaLetter,
  /export type AnnualQuotaPreviewPage/,
  "AnnualQuotaLetter should expose explicit preview-page segments",
);

assert.match(
  annualQuotaLetter,
  /previewPage\?: AnnualQuotaPreviewPage/,
  "AnnualQuotaLetter should be renderable one preview page at a time",
);

assert.match(
  salesPlanLetter,
  /export type SalesPlanPreviewPage/,
  "SalesPlanLetter should expose explicit preview-page segments",
);

assert.match(
  salesPlanLetter,
  /previewPage\?: SalesPlanPreviewPage/,
  "SalesPlanLetter should be renderable one preview page at a time",
);

assert.match(
  quotaDetailPage,
  /DocumentPreviewPager/,
  "QuotaFullDetailPage should use the shared preview pager",
);

[
  'previewPage="main"',
  'previewPage="appendixProject"',
  'previewPage="appendixPlan"',
  'previewPage="appendixCompliance"',
].forEach((needle) => {
  assert.ok(
    quotaDetailPage.includes(needle),
    `QuotaFullDetailPage should include ${needle} in the paged preview`,
  );
});

assert.match(
  quotaDetailPage,
  /aria-hidden="true"[\s\S]*ref=\{letterRef\}/,
  "QuotaFullDetailPage should keep a full offscreen document for print/PDF capture",
);

assert.match(
  salesPlanDetailPage,
  /DocumentPreviewPager/,
  "SalesPlanDetailPage should use the shared preview pager",
);

['previewPage="main"', 'previewPage="lines"'].forEach((needle) => {
  assert.ok(
    salesPlanDetailPage.includes(needle),
    `SalesPlanDetailPage should include ${needle} in the paged preview`,
  );
});

assert.match(
  salesPlanDetailPage,
  /aria-hidden="true"[\s\S]*ref=\{letterRef\}/,
  "SalesPlanDetailPage should keep a full offscreen document for print/PDF capture",
);

assert.match(
  salesDeclarationDetailPage,
  /DocumentPreviewPager/,
  "SalesDeclarationDetailPage should use the shared preview pager",
);

assert.match(
  salesDeclarationDetailPage,
  /salesDeclarationPreviewPages/,
  "SalesDeclarationDetailPage should build explicit preview pages",
);

assert.match(
  salesDeclarationDetailPage,
  /aria-hidden="true"[\s\S]*ref=\{letterRef\}/,
  "SalesDeclarationDetailPage should keep a full offscreen document for print/PDF capture",
);

assert.match(
  taxDeclarationDetailPage,
  /DocumentPreviewPager/,
  "TaxDeclarationDetailPage should use the shared preview pager",
);

assert.match(
  taxDeclarationDetailPage,
  /taxDeclarationPreviewPages/,
  "TaxDeclarationDetailPage should build explicit preview pages",
);

assert.match(
  taxDeclarationDetailPage,
  /aria-hidden="true"[\s\S]*ref=\{letterRef\}/,
  "TaxDeclarationDetailPage should keep a full offscreen document for print/PDF capture",
);

assert.match(
  annualQuotaLetter,
  /annualPlan\?: unknown/,
  "AnnualQuotaLetterRecord should carry the full annualPlan blob used by the detail page",
);

assert.match(
  quotaDetailPage,
  /annualPlan,\s*\n\s*rows: letterRows/,
  "QuotaFullDetailPage should pass annualPlan into the printable annual quota document",
);

[
  "ພາກທີ 1: ລາຍລະອຽດໂຄງການ",
  "ພາກທີ 2: ແຜນງົບປະມານ",
  "ພາກທີ 3: ປະເພດບໍ່ແຮ່ ແລະ ການປຸງແຕ່ງ",
  "ພາກທີ 4: ແຜນການຂຸດຄົ້ນ",
  "ພາກທີ 5: ແຜນການຜະລິດ",
  "ພາກທີ 6: ແຜນການຈຳໜ່າຍ",
  "ພາກທີ 7: ແຜນປະຕິບັດພັນທະຕໍ່ລັດ",
  "ພາກທີ 8: ແຜນການໃຊ້ແຮງງານ",
  "ພາກທີ 9: ແຜນປົກປັກສິ່ງແວດລ້ອມ",
].forEach((label) => {
  assert.match(
    annualQuotaLetter,
    new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `AnnualQuotaLetter should render ${label} inside the printable document`,
  );
});

assert.match(
  annualQuotaLetter,
  /renderPlanMatrixAppendix/,
  "AnnualQuotaLetter should render plan matrix data inside the printable document",
);

assert.match(
  annualQuotaLetter,
  /renderObligationsAppendix/,
  "AnnualQuotaLetter should render obligations data inside the printable document",
);

assert.match(
  annualQuotaLetter,
  /renderWorkforceAppendix/,
  "AnnualQuotaLetter should render workforce and salary data inside the printable document",
);

assert.match(
  salesPlanLetter,
  /status\?: string \| null/,
  "SalesPlanLetterRecord should carry the status shown on the sales-plan detail page",
);

assert.match(
  salesPlanLetter,
  /lineCount\?: number \| null/,
  "SalesPlanLetterRecord should carry the line count shown on the sales-plan detail page",
);

assert.match(
  salesPlanDetailPage,
  /status: built\.status/,
  "SalesPlanDetailPage should pass the current status into the printable sales-plan document",
);

assert.match(
  salesPlanDetailPage,
  /lineCount: built\.lines\.length/,
  "SalesPlanDetailPage should pass the visible line count into the printable sales-plan document",
);

assert.match(
  salesPlanLetter,
  /ຂໍ້ມູນສະຖານະແຜນການຈຳໜ່າຍ/,
  "SalesPlanLetter should print the same status snapshot data shown beside the preview",
);

assert.match(
  salesPlanLetter,
  /<th style=\{th\}>#<\/th>/,
  "SalesPlanLetter line-item table should include the visible row number column",
);

console.log("Quota and sales-plan document completeness guards passed");
