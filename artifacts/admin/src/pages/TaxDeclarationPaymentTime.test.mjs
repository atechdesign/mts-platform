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

const taxPage = read("pages/TaxDeclarationPage.tsx");

assert.match(
  taxPage,
  /import \{ formatLaoDateTime \} from "@\/lib\/datetime";/,
  "tax declaration page should use the shared Lao timezone date-time formatter",
);

assert.match(
  taxPage,
  /t\("ເວລາໃນການຊຳລະ", "Payment Time"\)/,
  "tax declaration table should include a payment time column header",
);

assert.match(
  taxPage,
  /const paidAtLabel = formatLaoDateTime\(d\.paidAt\);/,
  "tax declaration rows should format paidAt once per row",
);

assert.match(
  taxPage,
  /data-testid=\{`tax-decl-paid-at-\$\{d\.id\}`\}/,
  "tax declaration rows should expose a stable payment time cell test id",
);

assert.match(
  taxPage,
  /colSpan=\{10\}/,
  "tax declaration empty state should span the new payment-time column",
);

console.log("Tax declaration payment time column guards passed");
