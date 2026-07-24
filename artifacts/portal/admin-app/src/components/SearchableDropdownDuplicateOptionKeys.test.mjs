import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "SearchableDropdown.tsx"), "utf8");

assert.match(
  source,
  /const optionRenderKey = \(opt: DropdownOption, idx: number\): string =>[\s\S]*?idx/,
  "SearchableDropdown should build a React render key that remains unique when API option values repeat",
);

assert.match(
  source,
  /key=\{optionRenderKey\(opt,\s*idx\)\}/,
  "SearchableDropdown option rows should not use opt.value directly as the React key",
);

assert.doesNotMatch(
  source,
  /key=\{opt\.value\}/,
  "SearchableDropdown must not use opt.value as the sole key because Lao location/country labels can repeat",
);

console.log("SearchableDropdown duplicate option key source checks passed");
