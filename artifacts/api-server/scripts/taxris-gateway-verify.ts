/**
 * Verify the calc → barcode mapping (and optionally fire a create) using the
 * SAME libs the route uses.
 *   pnpm exec tsx --env-file=.env scripts/taxris-gateway-verify.ts preview [ID]
 *   pnpm exec tsx --env-file=.env scripts/taxris-gateway-verify.ts create  [ID]
 * `create` fills the gap/master-code fields with test values (mirroring the
 * proven example) + keeps RMK = the MTS id as a traceable marker.
 */
import {
  getCalculationRow,
  buildBarcodePayload,
  loadMasterMaps,
} from "../src/lib/taxris-map";
import {
  createNaturalResourceBarCode,
  resolveHashKey,
} from "../src/lib/taxris-gateway";

const GAP_OVERRIDES: Record<string, unknown> = {
  EXP_DOC_NO: "20260615",
  EXP_DOC_DD: "20260615",
  MIN_SAL_TP: "01",
  MIN_EXP_NAT_TP: "JP",
  MIN_EXP_BORDER: "0.00",
  MIN_TRSPORT_TP: "02",
  MIN_TRAIN_ST: "02",
  PAY_TP: "03",
  mineralDefaults: { MIN_TP: "02", MIN_UNIT: "01 " },
};

async function main(): Promise<void> {
  const mode = process.argv[2] === "create" ? "create" : "preview";
  const id = process.argv[3] ?? "MTS-96410";

  const calc = await getCalculationRow(id);
  if (!calc) {
    console.error(`Calculation ${id} not found`);
    process.exit(1);
  }
  console.log(`calc ${calc.id} — ${calc.company} (TIN ${calc.company_tin})`);
  console.log(`create cred present: ${Boolean(resolveHashKey("createBarcode"))}`);
  console.log("─".repeat(64));

  const maps = await loadMasterMaps();

  if (mode === "preview") {
    const p = buildBarcodePayload(calc, {}, maps);
    console.log("PAYLOAD:\n" + JSON.stringify(p.payload, null, 2));
    console.log("─".repeat(64));
    console.log("missingFields:", p.missingFields.join(", ") || "(none)");
    console.log("unknownCodes :", p.unknownCodes.join(", ") || "(none)");
    console.log("warnings     :", p.warnings.join(" | ") || "(none)");
    process.exit(0);
  }

  // create mode — fill gaps, confirm complete, then fire one create.
  const p = buildBarcodePayload(calc, GAP_OVERRIDES, maps);
  console.log("FILLED PAYLOAD:\n" + JSON.stringify(p.payload, null, 2));
  console.log("─".repeat(64));
  console.log("missingFields:", p.missingFields.join(", ") || "(none)");
  if (p.missingFields.length) {
    console.warn("⚠️  still missing required fields — sending anyway to learn gateway enforcement");
  }
  console.log("─".repeat(64));
  const r = await createNaturalResourceBarCode(
    p.payload as unknown as Record<string, unknown>,
    String(calc.id).replace(/^#/, ""),
  );
  console.log(`HTTP ${r.httpStatus} CD=${r.result?.CD} MSG=${r.result?.MSG} ok=${r.ok}`);
  console.log("raw:\n" + JSON.stringify(r.raw, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
