/**
 * Tests for the calc-letter signature placement helpers.
 *
 * getCalcLetterSignatures must fill ALL THREE columns independently from the
 * three OTP-signed approve steps (officer→creator, section_head→section,
 * director→director), and must NOT leak the commitment (OBL) / auto signatures
 * into the letter. getObligationSignature reads the commitment signature only.
 *
 * Run (uses the api workspace's tsx loader — imports here are all relative):
 *   cd mts-api-v3 && node --import tsx --test \
 *     ../mts-admin-v3/src/lib/__tests__/eSignature.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  getCalcLetterSignatures,
  getObligationSignature,
} from "../eSignature.ts";

const sig = (
  id: string,
  role: string,
  signatureImage: string,
  stampImage: string,
) => ({
  approverUserId: id,
  approverName: `Signer ${id}`,
  approverRole: role,
  signatureImage,
  stampImage,
  signedAt: "2026-07-07T00:00:00.000Z",
  otpChannel: "sms" as const,
  otpContactMasked: "***",
});

const step = (
  role: string,
  stepType: any,
  eSignature: any,
  action = "",
): any => ({
  action,
  name: "x",
  role,
  status: "",
  statusType: "completed",
  avatar: "",
  stepType,
  eSignature,
});

test("getCalcLetterSignatures fills all 3 columns from the 3 OTP approve steps", () => {
  const steps = [
    step("ຜູ້ຍື່ນຄຳຮ້ອງ", "creator", undefined, "ສ້າງໜັງສືຄິດໄລ່"),
    step(
      "ວິຊາການຄິດໄລ່",
      "approve",
      sig("1", "ວິຊາການຄິດໄລ່", "data:sig1", "data:stamp1"),
      "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່",
    ),
    step(
      "ຫົວໜ້າພະແນກ",
      "approve",
      sig("2", "ຫົວໜ້າພະແນກ", "data:sig2", "data:stamp2"),
      "ຫົວໜ້າພະແນກ ໜັງສືຄິດໄລ່",
    ),
    step(
      "ຫົວໜ້າກົມ",
      "approve",
      sig("3", "ຫົວໜ້າກົມ", "data:sig3", "data:stamp3"),
      "ອອກໜັງສືຄິດໄລ່",
    ),
    step("API (TaxRIS)", "api", undefined, "ອອກ QR Code ຊຳລະ"),
    // OBL + E-Permit auto steps carry the director's signature but must be
    // excluded from the LETTER signatures.
    step(
      "ລະບົບ (ອັດຕະໂນມັດ)",
      "auto",
      sig("3", "ຫົວໜ້າກົມ", "data:sigOBL", "data:stampOBL"),
      "ໃບຢັ້ງຢືນການມອບພັນທະ",
    ),
    step(
      "ລະບົບ (ອັດຕະໂນມັດ)",
      "auto",
      sig("3", "ຫົວໜ້າກົມ", "data:sigMOV", "data:stampMOV"),
      "ອອກໜັງສືເຄື່ອນຍ້າຍ",
    ),
  ];
  const cols = getCalcLetterSignatures(steps);
  assert.equal(cols.creator?.signatureImage, "data:sig1");
  assert.equal(cols.section?.signatureImage, "data:sig2");
  // director column comes from the APPROVE step, not the auto OBL/movement step.
  assert.equal(cols.director?.signatureImage, "data:sig3");
  assert.ok(
    cols.creator?.stampImage &&
      cols.section?.stampImage &&
      cols.director?.stampImage,
    "all three columns must carry a stamp",
  );
});

test("getObligationSignature reads only the commitment (OBL) signature", () => {
  const steps = [
    step(
      "ຫົວໜ້າກົມ",
      "approve",
      sig("3", "ຫົວໜ້າກົມ", "data:sigD", "data:stampD"),
      "ອອກໜັງສືຄິດໄລ່",
    ),
    step(
      "ລະບົບ (ອັດຕະໂນມັດ)",
      "auto",
      sig("3", "ຫົວໜ້າກົມ", "data:sigOBL", "data:stampOBL"),
      "ໃບຢັ້ງຢືນການມອບພັນທະ",
    ),
  ];
  assert.equal(getObligationSignature(steps)?.signatureImage, "data:sigOBL");
  // The director's calc-letter column is the approve step, not the OBL step.
  assert.equal(getCalcLetterSignatures(steps).director?.signatureImage, "data:sigD");
});
