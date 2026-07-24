import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "SmartSearch.tsx"), "utf8");

assert.match(
  source,
  /import\s+\{\s*createPortal\s*\}\s+from\s+["']react-dom["']/,
  "SmartSearch must import createPortal from react-dom",
);

assert.match(
  source,
  /createPortal\([\s\S]*document\.body[\s\S]*\)/,
  "SmartSearch overlay must be portaled to document.body so it escapes the header/sidebar stacking context",
);

assert.match(
  source,
  /(?:data-testid="smart-search-overlay"[\s\S]*z-\[9999\])|(?:z-\[9999\][\s\S]*data-testid="smart-search-overlay")/,
  "SmartSearch overlay must use the same high modal layer as shared dialogs",
);
