/**
 * Pure-logic tests for deriving permit transport data from a calculation.
 *
 * Run from mts-api-v3:
 *   node --import tsx --test src/routes/__tests__/permits-transport.test.ts
 *
 * No DB/network — exercises the exported deriveTransportFromCalc helper which
 * carries OCR'd route data (calculations.transport_prefill + dedicated columns)
 * onto the permit so the movement certificate shows a real origin → destination.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { deriveTransportFromCalc } from "../permits-transport.ts";

test("extracts origin and destination from transport_prefill object", () => {
  const result = deriveTransportFromCalc({
    transport_prefill: {
      origin: "ບ້ານໜອງກະປາດ, ເມືອງບົວລະພາ, ແຂວງຄຳມ່ວນ",
      destination: "ສປປ ລາວ",
    },
  });
  assert.deepEqual(result, {
    origin: "ບ້ານໜອງກະປາດ, ເມືອງບົວລະພາ, ແຂວງຄຳມ່ວນ",
    destination: "ສປປ ລາວ",
  });
});

test("parses transport_prefill when it arrives as a JSON string", () => {
  const result = deriveTransportFromCalc({
    transport_prefill: '{"origin":"ບໍ່ຄຳ ເມືອງX","destination":"ດ່ານບໍ່ເຕັນ"}',
  });
  assert.equal(result.origin, "ບໍ່ຄຳ ເມືອງX");
  assert.equal(result.destination, "ດ່ານບໍ່ເຕັນ");
});

test("falls back to origin_village/district/province when prefill origin missing", () => {
  const result = deriveTransportFromCalc({
    transport_prefill: { destination: "ສປປ ລາວ" },
    origin_village: "ບ້ານໜອງກະປາດ",
    origin_district: "ເມືອງບົວລະພາ",
    origin_province: "ແຂວງຄຳມ່ວນ",
  });
  assert.equal(result.origin, "ບ້ານໜອງກະປາດ, ເມືອງບົວລະພາ, ແຂວງຄຳມ່ວນ");
  assert.equal(result.destination, "ສປປ ລາວ");
});

test("falls back to destination_country then export_checkpoint for destination", () => {
  const fromCountry = deriveTransportFromCalc({
    transport_prefill: { origin: "A" },
    destination_country: "ສປ ຈີນ",
    export_checkpoint: "ດ່ານບໍ່ເຕັນ",
  });
  assert.equal(fromCountry.destination, "ສປ ຈີນ");

  const fromCheckpoint = deriveTransportFromCalc({
    transport_prefill: { origin: "A" },
    export_checkpoint: "ດ່ານບໍ່ເຕັນ",
  });
  assert.equal(fromCheckpoint.destination, "ດ່ານບໍ່ເຕັນ");
});

test("returns empty strings when nothing is available", () => {
  assert.deepEqual(deriveTransportFromCalc({}), { origin: "", destination: "" });
  assert.deepEqual(deriveTransportFromCalc({ transport_prefill: null }), {
    origin: "",
    destination: "",
  });
});

test("ignores blank/whitespace prefill values and trims", () => {
  const result = deriveTransportFromCalc({
    transport_prefill: { origin: "  ", destination: "  ສປປ ລາວ  " },
    origin_village: "ບ້ານໜອງກະປາດ",
  });
  // blank prefill origin → fall through to village
  assert.equal(result.origin, "ບ້ານໜອງກະປາດ");
  assert.equal(result.destination, "ສປປ ລາວ");
});
