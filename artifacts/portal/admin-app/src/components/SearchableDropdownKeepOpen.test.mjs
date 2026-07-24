import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dropdownSource = readFileSync(join(__dirname, "SearchableDropdown.tsx"), "utf8");
const annualFormSource = readFileSync(join(__dirname, "CreateAnnualQuotaForm.tsx"), "utf8");

assert.match(
  dropdownSource,
  /closeOnSelect\?:\s*boolean/,
  "SearchableDropdown should expose an opt-in closeOnSelect prop",
);
assert.match(
  dropdownSource,
  /closeOnSelect\s*=\s*true/,
  "SearchableDropdown should keep the existing single-select default of closing after selection",
);
assert.match(
  dropdownSource,
  /onChange\(filtered\[highlightIdx\]\.value\);\s*if \(closeOnSelect\) setOpen\(false\);/,
  "keyboard selection should only close the dropdown when closeOnSelect is true",
);
assert.match(
  dropdownSource,
  /onChange\(opt\.value\);\s*if \(closeOnSelect\) setOpen\(false\);/,
  "mouse selection should only close the dropdown when closeOnSelect is true",
);

const dropdownBlocks = annualFormSource.match(/<SearchableDropdown[\s\S]*?\/>/g) ?? [];
const hasKeepOpenPicker = (testId) =>
  dropdownBlocks.some(
    (block) =>
      block.includes(`data-testid="${testId}"`) &&
      block.includes("closeOnSelect={false}"),
  );

assert.ok(
  hasKeepOpenPicker("heavy-machinery-multi-picker"),
  "annual quota heavy machinery multi-picker should stay open after selecting an option",
);
assert.ok(
  hasKeepOpenPicker("workforce-multi-picker"),
  "annual quota workforce multi-picker should stay open after selecting an option",
);

console.log("SearchableDropdown keep-open source checks passed");
