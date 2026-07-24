import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const page = readFileSync(
  path.join(root, "src/app/taxris-payment/[token]/page.tsx"),
  "utf8",
);
const button = readFileSync(
  path.join(root, "src/app/taxris-payment/[token]/ConfirmTaxrisPaymentButton.tsx"),
  "utf8",
);

assert.match(
  page,
  /payment\.payment\?\.title/,
  "public payment page should use the generic payment order title when present",
);
assert.match(
  page,
  /MTS Payment/,
  "public payment page should label generic payment orders as MTS payments",
);
assert.match(
  button,
  /payment\?:/,
  "client confirmation payload type should accept generic payment-order metadata",
);

console.log("TaxRIS public payment page source checks passed");
