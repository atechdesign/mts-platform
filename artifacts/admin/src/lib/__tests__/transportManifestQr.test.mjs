import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const sourcePath = join(__dirname, "../transportManifestQr.ts");
const source = readFileSync(sourcePath, "utf8");

const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    esModuleInterop: true,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", "require", outputText);
run(module, module.exports, require);

const {
  buildManifestQrValue,
  renderQrSvgMarkup,
} = module.exports;

const signedUrl = "http://localhost:3000/verify/signed-token";
assert.equal(
  buildManifestQrValue({
    id: "QTM-2026-001",
    verify: { manifest: { url: signedUrl, token: "signed-token", code: "QTM-2026-001" } },
  }),
  signedUrl,
);

const legacyValue = buildManifestQrValue({
  id: "QTM-2026-002",
  declaredWeight: 20,
  checkpointId: "CP-SVK",
});
assert.match(legacyValue, /"type":"transport_manifest"/);
assert.match(legacyValue, /"manifestId":"QTM-2026-002"/);

const svg = renderQrSvgMarkup(signedUrl, 96);
assert.match(svg, /^<svg /);
assert.match(svg, /shape-rendering="crispEdges"/);
assert.ok(svg.includes("<rect"), "rendered QR should contain real QR modules");

const pageSource = readFileSync(
  join(__dirname, "../../pages/TransportManifestPage.tsx"),
  "utf8",
);
assert.equal(
  pageSource.includes("Array.from({ length: 21 }"),
  false,
  "TransportManifestPage print flow must not use the old fake 21x21 QR pattern",
);
