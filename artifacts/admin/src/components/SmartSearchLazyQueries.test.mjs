import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const smartSearch = readFileSync(join(__dirname, "SmartSearch.tsx"), "utf8");

for (const queryKey of [
  'queryKey: ["/api/companies"]',
  'queryKey: ["/api/calculations"]',
]) {
  const block = smartSearch.match(
    new RegExp(`${queryKey.replaceAll("/", "\\/").replaceAll("[", "\\[").replaceAll("]", "\\]")}([\\s\\S]*?)\\n  \\}\\);`),
  );
  assert.ok(block, `${queryKey} query block should parse`);
  assert.match(
    block[0],
    /enabled:\s*open/,
    `${queryKey} should fetch only while the global search palette is open`,
  );
}

for (const queryKey of [
  'queryKey: ["smart-search:permits"]',
  'queryKey: ["smart-search:manifests"]',
]) {
  const block = smartSearch.match(
    new RegExp(`${queryKey.replaceAll("/", "\\/").replaceAll("[", "\\[").replaceAll("]", "\\]")}([\\s\\S]*?)\\n  \\}\\);`),
  );
  assert.ok(block, `${queryKey} query block should parse`);
  assert.match(
    block[0],
    /enabled:\s*open/,
    `${queryKey} should remain lazy while the global search palette is closed`,
  );
}

console.log("SmartSearch lazy query source checks passed");
