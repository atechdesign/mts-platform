import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(__dirname, "useDashboardSummary.ts");
const source = readFileSync(sourcePath, "utf8");

const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const requireStub = (id) => {
  if (id === "@tanstack/react-query") return { useQuery: () => ({}) };
  if (id === "@/hooks/useBcelRate") return { useBcelRate: () => 22000 };
  if (id === "@/lib/datetime") {
    return {
      formatLaoDate: (value) => {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        return date
          .toLocaleDateString("en-GB", { timeZone: "Asia/Vientiane" })
          .replace(/\//g, "-");
      },
    };
  }
  if (id === "./overviewObligationPayers") {
    return { buildTopObligationPayers: () => [] };
  }
  throw new Error(`Unexpected require: ${id}`);
};
const run = new Function("module", "exports", "require", outputText);
run(module, module.exports, requireStub);

const { buildTradeSummary } = module.exports;

assert.equal(typeof buildTradeSummary, "function");

const summary = buildTradeSummary(
  [
    {
      declarationType: "EX",
      invoiceAmountNmu: "121770000000000",
      receiptDate: "2026-07-02T00:00:00.000Z",
    },
    {
      declarationType: "IM",
      invoiceAmountNmu: "3000000000",
      receiptDate: "2026-07-01",
    },
  ],
  22000,
);

assert.equal(summary.sale_today.date_label, "02-07-2026");
assert.equal(summary.sale_today.total_sale, 121770000000000);
assert.equal(summary.sale_today.export_sale, 121770000000000);
