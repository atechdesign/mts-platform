import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(__dirname, "overviewObligationPayers.ts");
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

const { buildTopObligationPayers } = module.exports;

const rows = [
  {
    tin: "100 200",
    amount: "900",
    companyName: "100 200",
    obligationCategory: "taxes",
  },
  { tin: "100200", amount: 600, obligationCategory: "royalty" },
  { tin: "100200", amount: 25, obligationCategory: "fees" },
  {
    tin: "300",
    amount: 700,
    companyName: "Beta Mining",
    obligationCategory: "customs",
  },
  {
    tin: "400",
    amount: "0",
    companyName: "Ignored Zero",
    obligationCategory: "fines",
  },
  { tin: "", amount: 200, companyName: "No TIN Co" },
  ...Array.from({ length: 11 }, (_, index) => ({
    tin: `50${index}`,
    amount: 100 + index,
    companyName: `Small Co ${index}`,
    obligationCategory: "concession",
  })),
];

const payers = buildTopObligationPayers(
  rows,
  new Map([
    ["100200", "Alpha Mining"],
    ["300", "Beta From Map"],
  ]),
);

assert.equal(payers[0].name, "Alpha Mining");
assert.equal(payers[0].tin, "100 200");
assert.equal(payers[0].taxes, 900);
assert.equal(payers[0].royalty, 600);
assert.equal(payers[0].fees, 25);
assert.equal(payers[0].customs, 0);
assert.equal(payers[0].total, 1525);
assert.equal(payers[1].name, "Beta Mining");
assert.equal(payers[1].customs, 700);
assert.equal(payers[1].total, 700);
assert.equal(payers.length, 14);
assert.ok(payers.every((payer, index) => payer.rank === index + 1));
assert.ok(payers.every((payer) => payer.total > 0));
