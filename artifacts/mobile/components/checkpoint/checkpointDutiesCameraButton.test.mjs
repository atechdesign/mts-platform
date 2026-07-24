import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../../app/checkpoint-duties.tsx", import.meta.url),
  "utf8",
);

assert.match(
  source,
  /Open camera/,
  "checkpoint scan entry must show a visible Open camera label",
);

assert.match(
  source,
  /ເປີດກ້ອງ/,
  "checkpoint scan entry must show a visible Lao camera label",
);

assert.doesNotMatch(
  source,
  /Platform\.OS === "web"[\s\S]{0,120}scanInputRef\.current\?\.focus\(\);[\s\S]{0,80}return;/,
  "web users must not be silently redirected to manual input instead of opening the scanner",
);

assert.match(
  source,
  /<CameraView[\s\S]*barcodeScannerSettings=\{\{ barcodeTypes: \["qr"\] \}\}/,
  "scanner modal must keep QR barcode scanning enabled",
);
