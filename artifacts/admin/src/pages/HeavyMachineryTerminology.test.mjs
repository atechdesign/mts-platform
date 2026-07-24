import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");
const oldTerm = ["ເຄື່ອງ", "ຈັກ"].join("");
const newTerm = "ກົນຈັກໜັກ";
const sourceExtensions = new Set([".ts", ".tsx"]);

function collectSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      return collectSourceFiles(entryPath);
    }

    if (!entry.isFile() || !sourceExtensions.has(extname(entry.name))) {
      return [];
    }

    return [entryPath];
  });
}

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

const oldTermMatches = collectSourceFiles(srcRoot)
  .map((filePath) => ({
    relPath: relative(srcRoot, filePath),
    source: readFileSync(filePath, "utf8"),
  }))
  .filter(({ source }) => source.includes(oldTerm))
  .map(({ relPath }) => relPath);

assert.deepEqual(
  oldTermMatches,
  [],
  `Admin Lao machinery wording should use ${newTerm}. Old wording remains in: ${oldTermMatches.join(", ")}`,
);

const keySources = [
  "pages/HeavyMachineryPage.tsx",
  "pages/HeavyMachineryDetailPage.tsx",
  "components/CreateHeavyMachineryForm.tsx",
  "components/CompanyMachinerySection.tsx",
  "pages/reports/MachineryContractRenewalReport.tsx",
  "pages/sections/MinistryOfFinanceDashboardSection.tsx",
];

for (const relPath of keySources) {
  assert.ok(
    read(relPath).includes(newTerm),
    `${relPath} should show the approved Lao machinery wording`,
  );
}

console.log("Heavy machinery Lao terminology guards passed");
