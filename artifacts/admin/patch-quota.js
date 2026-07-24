const fs = require("fs");

let content = fs.readFileSync("src/pages/QuotaManagementPage.tsx", "utf-8");

// 1. Add import (we can just add it below imports)
if (!content.includes("import salesPlan2025Raw")) {
  content = content.replace(
    "import {",
    'import salesPlan2025Raw from "../../../../../data/json/ການຈໍາໜ່າຍ2025.json";\nimport {',
  );
}

// 2. Replace annualQuotas
const quotaDefIdx = content.indexOf("const annualQuotas = [");
if (quotaDefIdx !== -1) {
  const replaceEndIdx = content.indexOf("];", quotaDefIdx) + 2;
  const newQuotaDef = `const annualQuotas = salesPlan2025Raw.map((r, i) => {
  const planAmt = parseFloat((r.PlanAmount || "").toString().replace(/,/g, '')) || 0;
  // mock used as 70-90% to have some visual usage
  const usedAmt = planAmt * (0.5 + Math.random() * 0.4); 

  return {
    id: i + 1 + 100,
    company: r.Company || "ບໍ່ລະບຸຊື່ບໍລິສັດ",
    companyEn: "",
    mineral: r.Mineral || "ບໍ່ລະບຸແຮ່ທາດ",
    mineralEn: "",
    concession: r.Concession || "",
    agreementNo: r.AgreementNo,
    agreementDate: r.AgreementDate,
    certNo: r.CertNo,
    certDate: r.CertDate,
    unit: r.Unit || "ບໍ່ລະບຸຫົວໜ່ວຍ",
    annual: planAmt,
    used: usedAmt,
    approval: "approved" as const,
    approvedBy: "API / Mapped",
    approvedDate: (r.CertDate || r.AgreementDate || "2025-01-01"),
    q: [planAmt * 0.25, planAmt * 0.25, planAmt * 0.25, planAmt * 0.25],
    note: r.Note
  };
});`;
  content =
    content.substring(0, quotaDefIdx) +
    newQuotaDef +
    content.substring(replaceEndIdx);
}

// 3. Update ProgressBar
content = content.replace(
  'function QuotaProgressBar({ allocated, used, lang }: { allocated: number; used: number; lang: "lo" | "en" }) {',
  'function QuotaProgressBar({ allocated, used, lang, unit }: { allocated: number; used: number; lang: "lo" | "en"; unit?: string; }) {',
);

content = content.replace(
  /<span className="text-\\[#64748b\\]">{used.toLocaleString\(\)} \/ {allocated.toLocaleString\(\)} {t\(lb.tons, lang\)}<\/span>/g,
  '<span className="text-[#64748b]">{used.toLocaleString()} / {allocated.toLocaleString()} {unit || t(lb.tons, lang)}</span>',
);

// We need to pass unit inside components calling QuotaProgressBar
content = content.replace(
  /<QuotaProgressBar allocated=\{row.annual\} used=\{row.used\} lang=\{language\} \/>/g,
  "<QuotaProgressBar allocated={row.annual} used={row.used} lang={language} unit={row.unit} />",
);
content = content.replace(
  /<QuotaProgressBar allocated=\{q.annual\} used=\{q.used\} lang=\{language\} \/>/g,
  "<QuotaProgressBar allocated={q.annual} used={q.used} lang={language} unit={q.unit} />",
);
content = content.replace(
  /<QuotaProgressBar allocated=\{detailRow.annual\} used=\{detailRow.used\} lang=\{language\} \/>/g,
  "<QuotaProgressBar allocated={detailRow.annual} used={detailRow.used} lang={language} unit={detailRow.unit} />",
);

fs.writeFileSync("src/pages/QuotaManagementPage.tsx", content);
