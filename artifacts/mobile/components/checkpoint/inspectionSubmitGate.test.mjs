import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Transpile the pure gate module (its only import is `import type`, elided by
// transpileModule) and load it as CommonJS.
const source = readFileSync(join(__dirname, "inspectionSubmitGate.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const module = { exports: {} };
new Function("module", "exports", outputText)(module, module.exports);
const { evaluateInspectionSubmitGate } = module.exports;

const template = {
  id: "tpl-1",
  version: 1,
  items: [
    { key: "qr_valid", labelLao: "QR ຖືກຕ້ອງ", labelEn: "QR valid", required: true },
    { key: "plate", labelLao: "ປ້າຍທະບຽນ", labelEn: "Plate matches", required: true },
    { key: "photo", labelLao: "ຮູບ", labelEn: "Photo", required: false },
  ],
};

const allNa = {
  qr_valid: { key: "qr_valid", result: "na" },
  plate: { key: "plate", result: "na" },
  photo: { key: "photo", result: "na" },
};
const allPass = {
  qr_valid: { key: "qr_valid", result: "pass" },
  plate: { key: "plate", result: "pass" },
  photo: { key: "photo", result: "na" }, // not required — still N/A is fine
};

// 1. Default all-N/A: both required items missing, submit blocked.
const gateNa = evaluateInspectionSubmitGate({
  template,
  answers: allNa,
  finalResult: "hold",
  notes: "",
  lo: true,
});
assert.equal(gateNa.canSubmit, false, "all-N/A must block submit");
assert.equal(gateNa.missingRequired.length, 2, "both required items are missing");
assert.deepEqual(gateNa.missingRequired, ["QR ຖືກຕ້ອງ", "ປ້າຍທະບຽນ"], "Lao labels when lo=true");

// 2. English labels when lo=false.
const gateEn = evaluateInspectionSubmitGate({
  template,
  answers: allNa,
  finalResult: "hold",
  notes: "",
  lo: false,
});
assert.deepEqual(gateEn.missingRequired, ["QR valid", "Plate matches"], "English labels when lo=false");

// 3. All required marked (pass) + hold result → submit allowed.
const gatePass = evaluateInspectionSubmitGate({
  template,
  answers: allPass,
  finalResult: "hold",
  notes: "",
  lo: true,
});
assert.equal(gatePass.canSubmit, true, "all required answered → submit allowed");
assert.equal(gatePass.missingRequired.length, 0, "nothing missing");

// 4. Fail result without a note → blocked by needsFailNote (not by missing).
const gateFailNoNote = evaluateInspectionSubmitGate({
  template,
  answers: allPass,
  finalResult: "fail",
  notes: "   ",
  lo: true,
});
assert.equal(gateFailNoNote.needsFailNote, true, "fail + blank note requires a note");
assert.equal(gateFailNoNote.canSubmit, false, "fail without note must block submit");

// 5. Fail result with a note → allowed.
const gateFailWithNote = evaluateInspectionSubmitGate({
  template,
  answers: allPass,
  finalResult: "fail",
  notes: "ນ້ຳໜັກເກີນ",
  lo: true,
});
assert.equal(gateFailWithNote.canSubmit, true, "fail with note → submit allowed");

// 6. No manifest/template resolved yet → never submittable.
const gateNoTemplate = evaluateInspectionSubmitGate({
  template: null,
  answers: {},
  finalResult: "hold",
  notes: "",
  lo: true,
});
assert.equal(gateNoTemplate.canSubmit, false, "no template → cannot submit");
assert.equal(gateNoTemplate.missingRequired.length, 0, "no template → no missing list");

// 7. The screen must actually consume the gate: disabled + inline hint, and it
//    must NOT fall back to the old `disabled={submitting}` behaviour.
const screen = readFileSync(join(__dirname, "../../app/checkpoint-duties.tsx"), "utf8");
assert.match(screen, /evaluateInspectionSubmitGate\(/, "screen must use the gate helper");
assert.match(screen, /disabled=\{!canSubmit\}/, "submit button must be disabled until canSubmit");
assert.match(screen, /styles\.submitHint\b/, "screen must render an inline hint (not just Alert)");
assert.doesNotMatch(
  screen,
  /onPress=\{submitInspection\}[\s\S]{0,120}disabled=\{submitting\}/,
  "submit button must not regress to disabled={submitting}",
);

console.log("inspectionSubmitGate: all assertions passed");
