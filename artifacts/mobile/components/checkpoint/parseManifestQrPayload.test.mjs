import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(__dirname, "parseManifestQrPayload.ts");
const source = readFileSync(sourcePath, "utf8");

const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", outputText);
run(module, module.exports);

const { parseManifestQrPayload } = module.exports;

assert.deepEqual(parseManifestQrPayload("QTM-2026-001"), {
  kind: "manifest_id",
  manifestId: "QTM-2026-001",
  raw: "QTM-2026-001",
});

assert.deepEqual(
  parseManifestQrPayload('{"type":"transport_manifest","manifestId":"QTM-2026-002"}'),
  {
    kind: "manifest_id",
    manifestId: "QTM-2026-002",
    raw: '{"type":"transport_manifest","manifestId":"QTM-2026-002"}',
  },
);

assert.deepEqual(
  parseManifestQrPayload("http://localhost:3000/verify/signed-token"),
  {
    kind: "verify_token",
    token: "signed-token",
    raw: "http://localhost:3000/verify/signed-token",
  },
);

assert.deepEqual(parseManifestQrPayload(""), { kind: "invalid", raw: "" });
