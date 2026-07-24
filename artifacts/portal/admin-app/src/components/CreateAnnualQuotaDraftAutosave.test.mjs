import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "CreateAnnualQuotaForm.tsx"), "utf8");

assert.match(
  source,
  /const ANNUAL_QUOTA_DRAFT_STORAGE_VERSION = 1/,
  "annual quota create form should version its browser draft payload",
);

assert.match(
  source,
  /const annualQuotaDraftStorageKey = \([\s\S]*?companyScope[\s\S]*?editCompany[\s\S]*?editYear[\s\S]*?\)/,
  "annual quota create form should build a company/edit scoped draft storage key",
);

assert.match(
  source,
  /localStorage\.getItem\(annualQuotaDraftStorageKeyValue\)[\s\S]*?setF\([\s\S]*?setBudgetPeriods\([\s\S]*?setSalesPlan\([\s\S]*?setHeavyMachineryRows\([\s\S]*?setWorkforceRows\(/,
  "annual quota create form should restore the full draft state from localStorage after a browser refresh",
);

assert.match(
  source,
  /localStorage\.setItem\(annualQuotaDraftStorageKeyValue,\s*JSON\.stringify\(draftPayload\)\)/,
  "annual quota create form should autosave the draft payload to localStorage",
);

assert.match(
  source,
  /localStorage\.removeItem\(annualQuotaDraftStorageKeyValue\)[\s\S]*?back\(\)/,
  "annual quota create form should clear the saved draft after a successful submission before leaving the page",
);

assert.match(
  source,
  /relatedDocuments:\s*relatedDocuments\.filter\(\(doc\) => doc\.status !== "uploading"\)/,
  "annual quota draft should not persist in-flight upload placeholders",
);

console.log("Create annual quota draft autosave source checks passed");
