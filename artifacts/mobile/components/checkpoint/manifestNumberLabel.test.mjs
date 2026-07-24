import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// When the checkpoint officer scans a transport-manifest QR they must be able to
// read (and copy) two distinct, clearly labeled numbers — not bare codes:
//   • ໃບຂົນສົ່ງ / Transport manifest no. — the QTM-2026-xxx trip document (manifest.id)
//   • ໃບເລື່ອນຍ້າຍ / Movement permit no. — the 00001/26-MTS-SPD/MOV official permit
//     number the officer also sees on the admin e-permit page. The API already
//     ships it in the document bundle; it used to be fetched but never shown.

const dossier = readFileSync(
  new URL("./ManifestDossierCard.tsx", import.meta.url),
  "utf8",
);
const resultSheet = readFileSync(
  new URL("./InspectionResultSheet.tsx", import.meta.url),
  "utf8",
);

// ── Transport manifest number (QTM) is labeled on both scan surfaces ──────────
for (const [name, source] of [
  ["ManifestDossierCard", dossier],
  ["InspectionResultSheet", resultSheet],
]) {
  assert.match(
    source,
    /ເລກທີ່ໃບຂົນສົ່ງ/,
    `${name} must label the transport manifest number in Lao (ເລກທີ່ໃບຂົນສົ່ງ)`,
  );
  assert.match(
    source,
    /Transport manifest no\./,
    `${name} must label the transport manifest number in English`,
  );
}

// The QTM manifest number must NOT be mislabeled as the movement permit — those
// are two different documents in this system.
assert.doesNotMatch(
  resultSheet,
  /ໃບເລື່ອນຍ້າຍ/,
  "result sheet shows the QTM manifest id, so it must not label it ໃບເລື່ອນຍ້າຍ",
);

// ── Movement permit number (…/MOV) is surfaced in the dossier ─────────────────
assert.match(
  dossier,
  /ໃບເລື່ອນຍ້າຍ/,
  "dossier must label the movement permit number in Lao (ໃບເລື່ອນຍ້າຍ)",
);
assert.match(
  dossier,
  /Movement permit no\./,
  "dossier must label the movement permit number in English",
);
// It must render the actual permit number, not just use it as a React key.
assert.match(
  dossier,
  /movementPermitNo/,
  "dossier must render the resolved movement permit number value",
);
assert.match(
  dossier,
  /permit\.movement_cert_number/,
  "dossier must read the movement permit number from the bundle permit row",
);

// ── The numbers render as selectable (copyable) values ───────────────────────
assert.match(
  dossier,
  /selectable>\s*\{firstText\(manifest\.id\)\}/,
  "dossier must render manifest.id as a selectable value",
);
assert.match(
  resultSheet,
  /styles\.subtitle\} selectable>[\s\S]*manifestId/,
  "result sheet must render the manifest id as a selectable value",
);

console.log("manifestNumberLabel: OK");
