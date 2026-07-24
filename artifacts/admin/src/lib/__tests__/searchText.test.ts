/**
 * Tests for compactNormalize / compactIncludes — the whitespace+hyphen-tolerant
 * matchers added to handle data-source-variant company names.
 *
 * The motivating real-world case:
 *
 *   companies.name_lao         = "ບໍລິສັດ ບໍ່ຄຳ ຄຳເກີດແສນອຸດົມ ຈຳກັດ"
 *   quota_sales.company_name   = "ບໍລິສັດ ບໍ່ຄຳຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ"
 *
 * /quota-management surfaces the operational variant; users copy that value
 * into /resource-calculation/create's company-search box; the existing strict
 * substring search (via normalizeSearchText) misses the master row because
 * spacing, the hyphen, and the "ຜູ້ດຽວ" suffix differ.
 *
 * compactIncludes must match BOTH directions and still reject obviously
 * unrelated company names so we don't introduce false positives.
 *
 * Run from mts-admin-v3:
 *   node --import tsx --test src/lib/__tests__/searchText.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  compactIncludes,
  compactNormalize,
  normalizeSearchText,
  searchTextIncludes,
} from "../searchText.ts";

const MASTER_NAME = "ບໍລິສັດ ບໍ່ຄຳ ຄຳເກີດແສນອຸດົມ ຈຳກັດ";
const OPERATIONAL_NAME = "ບໍລິສັດ ບໍ່ຄຳຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ";

test("normalizeSearchText: strict substring MISSES across whitespace/hyphen variants — documents the original bug", () => {
  // The very gap compactIncludes exists to close: strict normalize cannot
  // bridge the formatting difference between master and operational names.
  assert.equal(
    searchTextIncludes(MASTER_NAME, OPERATIONAL_NAME),
    false,
    "user-pasted operational name should NOT find master via strict match",
  );
  assert.equal(
    searchTextIncludes(OPERATIONAL_NAME, MASTER_NAME),
    false,
    "and master should NOT find operational either",
  );
});

test("compactNormalize: strips whitespace + hyphens + dots, preserves Lao letters", () => {
  // NFKC decomposes the Lao "ຳ" ligature into "ໍ" + "າ" — that's deliberate:
  // it lets the same name compare equal across input methods that emit
  // either form. We assert the decomposed form here to lock that contract in.
  assert.equal(
    compactNormalize(MASTER_NAME),
    "ບໍລິສັດບໍ່ຄໍາຄໍາເກີດແສນອຸດົມຈໍາກັດ",
  );
  assert.equal(
    compactNormalize(OPERATIONAL_NAME),
    "ບໍລິສັດບໍ່ຄໍາຄໍາເກີດແສນອຸດົມຈໍາກັດຜູ້ດຽວ",
  );
  // Master is a prefix of operational after compacting — drives the match.
  const m = compactNormalize(MASTER_NAME);
  const o = compactNormalize(OPERATIONAL_NAME);
  assert.ok(
    o.startsWith(m),
    "operational compacts to master + ຜູ້ດຽວ suffix",
  );
});

test("compactNormalize: handles English punctuation and en/em dashes", () => {
  assert.equal(compactNormalize("Foo – Bar — Baz"), "foobarbaz");
  assert.equal(compactNormalize("A.B.C/D,E_F"), "abcdef");
  assert.equal(compactNormalize("  multiple   spaces  "), "multiplespaces");
});

test("compactIncludes: matches the master/operational pair in both directions", () => {
  assert.equal(
    compactIncludes(MASTER_NAME, OPERATIONAL_NAME),
    true,
    "needle=operational, haystack=master — operational has extra suffix",
  );
  assert.equal(
    compactIncludes(OPERATIONAL_NAME, MASTER_NAME),
    true,
    "needle=master, haystack=operational — symmetry must hold",
  );
});

test("compactIncludes: matches partial user input against either variant", () => {
  // User types just the distinctive part (mid-name fragment)
  assert.equal(compactIncludes(MASTER_NAME, "ຄຳເກີດແສນອຸດົມ"), true);
  assert.equal(compactIncludes(OPERATIONAL_NAME, "ຄຳເກີດແສນອຸດົມ"), true);
  // User types with their own spacing differences
  assert.equal(compactIncludes(MASTER_NAME, "ບໍ່ຄຳຄຳເກີດ"), true);
});

test("compactIncludes: rejects short queries to avoid matching everything", () => {
  // 4 chars: below the 6-char default minimum
  assert.equal(compactIncludes(MASTER_NAME, "ບໍລິ"), false);
  assert.equal(compactIncludes(MASTER_NAME, ""), false);
  assert.equal(compactIncludes(MASTER_NAME, "   "), false);
});

test("compactIncludes: rejects empty / nullish haystack", () => {
  assert.equal(compactIncludes("", OPERATIONAL_NAME), false);
  assert.equal(compactIncludes(null, OPERATIONAL_NAME), false);
  assert.equal(compactIncludes(undefined, OPERATIONAL_NAME), false);
});

test("compactIncludes: does NOT false-match unrelated companies sharing only stop-word vocabulary", () => {
  // Two unrelated companies whose only overlap is generic Lao corporate words.
  // After compacting, neither embeds the other.
  const otherCo = "ບໍລິສັດ ໄມ້ແປກຄຳລາວ ບໍ່ແຮ່ ຈຳກັດ";
  assert.equal(
    compactIncludes(otherCo, OPERATIONAL_NAME),
    false,
    "different distinctive nouns should not cross-match",
  );
  assert.equal(
    compactIncludes(OPERATIONAL_NAME, otherCo),
    false,
  );
});

test("compactIncludes: honors custom minLength", () => {
  // With minLength=4 the 4-char query is acceptable; "ບໍລິ" compacts to 4 chars
  // and does appear in master.
  assert.equal(compactIncludes(MASTER_NAME, "ບໍລິ", 4), true);
});

test("compactNormalize: stable on NFKC normalization", () => {
  // The Lao ໍາ sequence sometimes encodes as ຳ. NFKC should resolve them to the
  // same compact form so cross-encoding doesn't break matching.
  const decomposed = "ບໍລິສັດ ບໍ່ຄຳ".normalize("NFD");
  const composed = "ບໍລິສັດ ບໍ່ຄຳ".normalize("NFC");
  assert.equal(compactNormalize(decomposed), compactNormalize(composed));
});
