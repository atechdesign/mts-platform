/**
 * Tests for parseLaoAddress — the OCR-output → {village, district, province}
 * splitter used by the resource-calculation create flow.
 *
 * Run from mts-admin-v3:
 *   node --import tsx --test src/lib/__tests__/parseLaoAddress.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  parseLaoAddress,
  joinLaoAddress,
} from "../parseLaoAddress";

test("happy path — all three parts with prefixes + comma separator", () => {
  const out = parseLaoAddress(
    "ບ້ານຫ້ວຍຊາຍ, ເມືອງໄຊເສດຖາ, ແຂວງຄຳມ່ວນ",
  );
  assert.equal(out.village, "ຫ້ວຍຊາຍ");
  assert.equal(out.district, "ໄຊເສດຖາ");
  assert.equal(out.province, "ຄຳມ່ວນ");
});

test("happy path with internal spaces after prefixes", () => {
  const out = parseLaoAddress(
    "ບ້ານ ຫ້ວຍຊາຍ, ເມືອງ ໄຊເສດຖາ, ແຂວງ ຄຳມ່ວນ",
  );
  // Internal space is preserved as the leading char of the value — caller
  // already trims; this is acceptable noise.
  assert.equal(out.village?.trim(), "ຫ້ວຍຊາຍ");
  assert.equal(out.district?.trim(), "ໄຊເສດຖາ");
  assert.equal(out.province?.trim(), "ຄຳມ່ວນ");
});

test("strips leading ຢູ່ເຂດ noise", () => {
  const out = parseLaoAddress(
    "ຢູ່ເຂດ ບ້ານຫ້ວຍຊາຍ, ເມືອງໄຊເສດຖາ, ແຂວງຄຳມ່ວນ",
  );
  assert.equal(out.village, "ຫ້ວຍຊາຍ");
});

test("missing village — only district + province", () => {
  const out = parseLaoAddress("ເມືອງໄຊເສດຖາ, ແຂວງຄຳມ່ວນ");
  assert.equal(out.village, undefined);
  assert.equal(out.district, "ໄຊເສດຖາ");
  assert.equal(out.province, "ຄຳມ່ວນ");
});

test("province only", () => {
  const out = parseLaoAddress("ແຂວງຄຳມ່ວນ");
  assert.equal(out.village, undefined);
  assert.equal(out.district, undefined);
  assert.equal(out.province, "ຄຳມ່ວນ");
});

test("ນະຄອນຫຼວງ counts as province", () => {
  const out = parseLaoAddress("ນະຄອນຫຼວງວຽງຈັນ");
  assert.equal(out.province, "ວຽງຈັນ");
});

test("unclassified leading chunk falls into village slot", () => {
  // Real OCR sometimes drops the small "ບ້ານ" word from the leading chunk.
  // The parser should still assign the leftover to village in that case.
  const out = parseLaoAddress("ຫ້ວຍຊາຍ, ເມືອງໄຊເສດຖາ, ແຂວງຄຳມ່ວນ");
  assert.equal(out.village, "ຫ້ວຍຊາຍ");
  assert.equal(out.district, "ໄຊເສດຖາ");
  assert.equal(out.province, "ຄຳມ່ວນ");
});

test("semicolon separator works the same as comma", () => {
  const out = parseLaoAddress(
    "ບ້ານຫ້ວຍຊາຍ; ເມືອງໄຊເສດຖາ; ແຂວງຄຳມ່ວນ",
  );
  assert.equal(out.village, "ຫ້ວຍຊາຍ");
  assert.equal(out.district, "ໄຊເສດຖາ");
  assert.equal(out.province, "ຄຳມ່ວນ");
});

test("empty / null / undefined input returns empty object", () => {
  assert.deepEqual(parseLaoAddress(""), {});
  assert.deepEqual(parseLaoAddress(null), {});
  assert.deepEqual(parseLaoAddress(undefined), {});
  assert.deepEqual(parseLaoAddress("   "), {});
});

test("joinLaoAddress reverses parse for the happy path", () => {
  const original = "ບ້ານຫ້ວຍຊາຍ, ເມືອງໄຊເສດຖາ, ແຂວງຄຳມ່ວນ";
  const parts = parseLaoAddress(original);
  const back = joinLaoAddress(parts);
  assert.equal(back, original);
});

test("joinLaoAddress skips missing parts", () => {
  const joined = joinLaoAddress({ province: "ຄຳມ່ວນ" });
  assert.equal(joined, "ແຂວງຄຳມ່ວນ");
});
