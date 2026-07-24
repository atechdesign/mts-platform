import { test } from "node:test";
import assert from "node:assert/strict";

import {
  VERIFY_DOC_TYPES,
  buildVerifyRef,
  parseVerifyToken,
} from "../verify-token.ts";

test("manifest is a supported signed verification document type", () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-for-manifest-verify";

  assert.ok(VERIFY_DOC_TYPES.includes("manifest"));

  const ref = buildVerifyRef("manifest", "QTM-2026-001", "QTM-2026-001");
  assert.match(ref.url, /\/verify\//);
  assert.equal(ref.code, "QTM-2026-001");

  const parsed = parseVerifyToken(ref.token);
  assert.deepEqual(parsed, {
    docType: "manifest",
    entityId: "QTM-2026-001",
  });
});
