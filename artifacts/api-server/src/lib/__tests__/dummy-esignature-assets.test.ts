import test from "node:test";
import assert from "node:assert/strict";

import {
  buildDummySignatureDataUrl,
  buildDummyStampDataUrl,
  DUMMY_ESIGNATURE_MARKER,
  isMissingOrPlaceholderSignature,
  normalizeOtpContactPatch,
  shouldSeedDummyESignatureForUser,
} from "../dummy-esignature-assets";

const ONE_PIXEL_SIGNATURE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("dummy e-signature assets are deterministic displayable image data URLs", () => {
  const signature = buildDummySignatureDataUrl({
    id: 151,
    name: "Tax Director",
    email: "tax@mof.gov.la",
    role: "tax_director",
  });
  const stamp = buildDummyStampDataUrl({
    id: 151,
    role: "tax_director",
  });
  const decodeSvg = (dataUrl: string) =>
    Buffer.from(dataUrl.split(",", 2)[1], "base64").toString("utf8");

  assert.ok(signature.startsWith("data:image/svg+xml;base64,"));
  assert.ok(stamp.startsWith("data:image/svg+xml;base64,"));
  assert.ok(decodeSvg(signature).includes(DUMMY_ESIGNATURE_MARKER));
  assert.ok(decodeSvg(stamp).includes(DUMMY_ESIGNATURE_MARKER));
  assert.equal(
    buildDummySignatureDataUrl({
      id: 151,
      name: "Tax Director",
      email: "tax@mof.gov.la",
      role: "tax_director",
    }),
    signature,
  );
});

test("placeholder signatures are replaceable but real uploaded signatures are preserved", () => {
  assert.equal(isMissingOrPlaceholderSignature(null), true);
  assert.equal(isMissingOrPlaceholderSignature(""), true);
  assert.equal(isMissingOrPlaceholderSignature(ONE_PIXEL_SIGNATURE), true);
  assert.equal(
    isMissingOrPlaceholderSignature(
      "data:image/png;base64," + "a".repeat(5000),
    ),
    false,
  );
  assert.equal(
    isMissingOrPlaceholderSignature(
      `data:image/svg+xml;base64,${DUMMY_ESIGNATURE_MARKER}abc`,
    ),
    true,
  );
});

test("only active approved government/admin approvers are selected for dummy e-signatures", () => {
  assert.equal(
    shouldSeedDummyESignatureForUser({
      role: "tax_director",
      category: "government",
      status: "active",
      approval_status: "approved",
    }),
    true,
  );
  assert.equal(
    shouldSeedDummyESignatureForUser({
      role: "company_user",
      category: "company",
      status: "active",
      approval_status: "approved",
    }),
    false,
  );
  assert.equal(
    shouldSeedDummyESignatureForUser({
      role: "tax_director",
      category: "government",
      status: "inactive",
      approval_status: "approved",
    }),
    false,
  );
});

test("OTP contact patch fills missing phone/email without replacing existing contact", () => {
  assert.deepEqual(
    normalizeOtpContactPatch({
      id: 151,
      email: "tax@mof.gov.la",
      phone: "",
      name: "Tax Director",
    }),
    { phone: "02055510151" },
  );
  assert.deepEqual(
    normalizeOtpContactPatch({
      id: 152,
      email: "",
      phone: "",
      name: "Officer Test",
    }),
    { email: "dummy-approver-152@mts.local", phone: "02055510152" },
  );
  assert.deepEqual(
    normalizeOtpContactPatch({
      id: 153,
      email: "officer@mts.test",
      phone: "02099999999",
      name: "Officer Test",
    }),
    {},
  );
});
