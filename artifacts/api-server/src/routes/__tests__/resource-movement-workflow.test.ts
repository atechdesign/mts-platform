import test from "node:test";
import assert from "node:assert/strict";
import {
  AWAITING_CALCULATION,
  RESOURCE_MOVEMENT_STATUSES,
  collapseCompanyCalcStatus,
  companyCalcStatusLabelLao,
  RESOURCE_MOVEMENT_SIGNERS,
  departmentForSigner,
  pinnedApproverEmailsByKeyword,
} from "../../lib/resource-movement-workflow";

/**
 * AI-267 — locks the spec invariants the engine did not already carry:
 * the awaiting_calculation entry state, the company 3-status collapse (no
 * internal-signature leak), and the cross-department signer binding.
 */

test("awaiting_calculation is part of the contract status set", () => {
  assert.equal(AWAITING_CALCULATION, "awaiting_calculation");
  assert.ok(RESOURCE_MOVEMENT_STATUSES.includes("awaiting_calculation"));
  assert.equal(RESOURCE_MOVEMENT_STATUSES.length, 7);
});

test("company collapse hides internal signing states behind awaiting_calculation", () => {
  for (const internal of [
    "awaiting_calculation",
    "pending",
    "pending_officer",
    "pending_section_head",
    "pending_dept_head",
    "pending_director",
    "draft",
  ]) {
    assert.equal(
      collapseCompanyCalcStatus(internal),
      "awaiting_calculation",
      `${internal} must not leak an internal signing step to the company`,
    );
  }
});

test("company collapse surfaces payment and issuance buckets", () => {
  assert.equal(collapseCompanyCalcStatus("pending_payment"), "pending_payment");
  for (const issued of [
    "issued",
    "approved",
    "pending_issuance",
    "pending_commitment_approval",
    "pending_permit",
  ]) {
    assert.equal(collapseCompanyCalcStatus(issued), "issued");
  }
  assert.equal(collapseCompanyCalcStatus("rejected"), "rejected");
  assert.equal(collapseCompanyCalcStatus("cancelled"), "rejected");
});

test("collapse is total — unknown/empty defaults to awaiting_calculation", () => {
  assert.equal(collapseCompanyCalcStatus(undefined), "awaiting_calculation");
  assert.equal(collapseCompanyCalcStatus(""), "awaiting_calculation");
  assert.equal(collapseCompanyCalcStatus("something_new"), "awaiting_calculation");
});

test("company status labels match the requester's three-state screen", () => {
  assert.equal(
    companyCalcStatusLabelLao("awaiting_calculation"),
    "ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  );
  assert.equal(companyCalcStatusLabelLao("pending_payment"), "ລໍຖ້າຊຳລະ");
  assert.equal(
    companyCalcStatusLabelLao("issued"),
    "ອອກໃບຢັ້ງຢືນ ແລະ ໜັງສືເຄື່ອນຍ້າຍແລ້ວ",
  );
});

test("signer chain binds the correct cross-department authorities", () => {
  const byKey = Object.fromEntries(
    RESOURCE_MOVEMENT_SIGNERS.map((b) => [b.key, b]),
  );
  // ໜັງສືຄິດໄລ່: asset → tax → tax
  assert.equal(byKey.calculator.department, "asset");
  assert.equal(byKey.dept_head.department, "tax");
  assert.equal(byKey.director.department, "tax");
  // ໃບຢັ້ງຢືນມອບພັນທະ signed by tax; ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍ signed by asset.
  assert.equal(byKey.commitment_certificate.department, "tax");
  assert.equal(byKey.movement_certificate.department, "asset");
  // Three human signatures before payment; two auto certs after.
  assert.equal(RESOURCE_MOVEMENT_SIGNERS.filter((b) => b.humanSign).length, 3);
});

test("departmentForSigner resolves the owning ກົມ", () => {
  assert.equal(departmentForSigner("calculator")?.nameLao, "ກົມຄຸ້ມຄອງຊັບສິນ");
  assert.equal(departmentForSigner("director")?.nameLao, "ກົມສ່ວຍສາອາກອນ");
  assert.equal(
    departmentForSigner("movement_certificate")?.nameLao,
    "ກົມຄຸ້ມຄອງຊັບສິນ",
  );
  assert.equal(departmentForSigner("nope" as never), null);
});

test("pinnedApproverEmailsByKeyword pins each human step to its department users", () => {
  const users = [
    { email: "Asset@mts.test", role: "asset_director", department: "ກົມຄຸ້ມຄອງຊັບສິນ" },
    { email: "tax@mts.test", role: "tax_director", department: "ກົມສ່ວຍສາອາກອນ" },
    { email: "customs@mts.test", role: "customs_director", department: "ກົມພາສີ" },
  ];
  const pins = pinnedApproverEmailsByKeyword(users);
  const byKeyword = Object.fromEntries(pins.map((p) => [p.matchKeyword, p.emails]));
  // calculator (asset) → ວິຊາການ keyword
  assert.deepEqual(byKeyword["ວິຊາການ"], ["asset@mts.test"]);
  // dept_head + director (tax)
  assert.deepEqual(byKeyword["ຫົວໜ້າພະແນກ"], ["tax@mts.test"]);
  assert.deepEqual(byKeyword["ອອກໜັງສືຄິດໄລ່"], ["tax@mts.test"]);
  // customs is never pinned into this flow.
  assert.ok(!JSON.stringify(pins).includes("customs@mts.test"));
});
