import { test } from "node:test";
import assert from "node:assert/strict";

import {
  WorkflowPolicyError,
  assertPositiveQuotaSaleRequest,
  assertQuotaSaleWithinRemaining,
  getQuotaSaleRequestedTotal,
  isActiveQuotaPlanStatus,
  mineralAllowedByConcession,
  normalizeMineralName,
} from "../workflow-policy.ts";

test("normalizes Lao and English mineral aliases used by concession/quota gates", () => {
  assert.equal(normalizeMineralName("ຄໍາ"), "gold");
  assert.equal(normalizeMineralName("ທອງຄຳ"), "gold");
  assert.equal(normalizeMineralName(" Iron Ore "), "iron");
  assert.equal(normalizeMineralName("ແຮ່ເຫຼັກ"), "iron");
  assert.equal(normalizeMineralName("ເກືອໂປຕັສ"), "potash");
});

test("accepts minerals only when they are inside the approved concession list", () => {
  assert.equal(mineralAllowedByConcession("iron", ["ແຮ່ເຫຼັກ", "gold"]), true);
  assert.equal(mineralAllowedByConcession("copper", ["ແຮ່ເຫຼັກ", "gold"]), false);
  assert.equal(mineralAllowedByConcession("copper", []), true);
  assert.equal(mineralAllowedByConcession("", ["gold"]), true);
});

test("derives quota sale requested total from explicit or split quantities", () => {
  assert.equal(getQuotaSaleRequestedTotal({ qtyTotal: "1,500.5" }), 1500.5);
  assert.equal(getQuotaSaleRequestedTotal({ qtyExport: "100", qtyDomestic: 25 }), 125);
});

test("rejects zero or blank quota sale requests", () => {
  assert.throws(
    () => assertPositiveQuotaSaleRequest({ qtyExport: "", qtyDomestic: 0 }),
    (err) =>
      err instanceof WorkflowPolicyError &&
      err.code === "QUOTA_AMOUNT_REQUIRED",
  );
});

test("rejects sales plan allocation beyond annual-quota remaining balance", () => {
  assert.throws(
    () => assertQuotaSaleWithinRemaining({ qtyTotal: 101 }, 100),
    (err) =>
      err instanceof WorkflowPolicyError &&
      err.code === "QUOTA_OVERFLOW" &&
      err.remaining === 100,
  );
  assert.equal(assertQuotaSaleWithinRemaining({ qtyExport: 40, qtyDomestic: 60 }, 100), 100);
});

test("annual quota parent must be active, not exhausted or cancelled", () => {
  assert.equal(isActiveQuotaPlanStatus("active"), true);
  assert.equal(isActiveQuotaPlanStatus(undefined), true);
  assert.equal(isActiveQuotaPlanStatus("exhausted"), false);
  assert.equal(isActiveQuotaPlanStatus("cancelled"), false);
});
