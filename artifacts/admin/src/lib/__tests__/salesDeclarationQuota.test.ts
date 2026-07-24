import test from "node:test";
import assert from "node:assert/strict";

import {
  buildSalesDeclarationQuotaPayload,
  buildSelectedSalesPlanQuota,
  filterAnnualQuotasForDeclaration,
  filterSalesPlansForDeclaration,
  formatAnnualQuotaOptionLabel,
  formatSalesPlanOptionLabel,
  normalizeSalesPlanUnit,
} from "../salesDeclarationQuota";

const annualQuotas = [
  {
    id: 3,
    companyId: 2581,
    companyName: "AIDC ຂຸດຂົນໄດ້ຈຳກັດ",
    year: 2026,
    mineralType: "ແຮ່ເຫຼັກ",
    approvalStatus: "approved",
    status: "active",
    certNo: "AQ-2026-003",
    unit: "ໂຕນ",
    planAmount: "1500",
    quantityRemaining: "500",
  },
  {
    id: 4,
    companyId: 2581,
    companyName: "AIDC ຂຸດຂົນໄດ້ຈຳກັດ",
    year: 2026,
    mineralType: "ຖ່ານຫີນ",
    approvalStatus: "pending_review",
    status: "active",
    planAmount: "800",
  },
  {
    id: 5,
    companyId: 9999,
    companyName: "Other",
    year: 2026,
    mineralType: "ແຮ່ເຫຼັກ",
    approvalStatus: "approved",
    status: "active",
    planAmount: "700",
  },
];

const plans = [
  {
    id: 10,
    quotaPlanId: 3,
    companyId: 2581,
    companyName: "AIDC ຂຸດຂົນໄດ້ຈຳກັດ",
    year: 2026,
    mineralType: "ແຮ່ເຫຼັກ",
    approvalStatus: "approved",
    decisionNo: "SP-AIDC-001",
    unit: "ໂຕນ",
    qtyTotal: "1000",
  },
  {
    id: 11,
    quotaPlanId: 3,
    companyId: 2581,
    companyName: "AIDC ຂຸດຂົນໄດ້ຈຳກັດ",
    year: 2026,
    mineralType: "ຖ່ານຫີນ",
    approvalStatus: "pending",
    qtyTotal: "500",
  },
  {
    id: 12,
    quotaPlanId: 6,
    companyId: 2581,
    companyName: "AIDC ຂຸດຂົນໄດ້ຈຳກັດ",
    year: 2025,
    mineralType: "ແຮ່ເຫຼັກ",
    approvalStatus: "approved",
    qtyTotal: "700",
  },
  {
    id: 13,
    quotaPlanId: 5,
    companyId: 9999,
    companyName: "Other",
    year: 2026,
    mineralType: "ແຮ່ເຫຼັກ",
    approvalStatus: "approved",
    qtyTotal: "900",
  },
];

test("filterAnnualQuotasForDeclaration keeps only approved same-company same-year active annual quotas", () => {
  const filtered = filterAnnualQuotasForDeclaration(annualQuotas, {
    companyId: 2581,
    year: 2026,
  });

  assert.deepEqual(
    filtered.map((quota) => quota.id),
    [3],
  );
});

test("filterSalesPlansForDeclaration can require the selected annual quota", () => {
  const filtered = filterSalesPlansForDeclaration(plans, {
    companyId: 2581,
    year: 2026,
    annualQuotaId: 3,
  });

  assert.deepEqual(
    filtered.map((plan) => plan.id),
    [10],
  );
});

test("filterSalesPlansForDeclaration keeps only approved same-company same-year plans", () => {
  const filtered = filterSalesPlansForDeclaration(plans, {
    companyId: 2581,
    year: 2026,
  });

  assert.deepEqual(
    filtered.map((plan) => plan.id),
    [10],
  );
});

test("filterSalesPlansForDeclaration optionally narrows by mineral", () => {
  const filtered = filterSalesPlansForDeclaration(plans, {
    companyId: 2581,
    year: 2026,
    mineralType: "ແຮ່ເຫຼັກ",
  });

  assert.deepEqual(
    filtered.map((plan) => plan.id),
    [10],
  );
});

test("buildSelectedSalesPlanQuota calculates declared and remaining quantities", () => {
  const quota = buildSelectedSalesPlanQuota({
    salesPlan: plans[0],
    declarations: [
      { id: 1, salesPlanId: 10, volume: "200", approvalStatus: "approved" },
      { id: 2, salesPlanId: 10, volume: "150", approvalStatus: "pending_review" },
      { id: 3, salesPlanId: 10, volume: "50", approvalStatus: "rejected" },
      { id: 4, salesPlanId: 12, volume: "300", approvalStatus: "approved" },
    ],
    requestedVolume: 400,
  });

  assert.deepEqual(quota, {
    planQuantity: 1000,
    declaredQuantity: 350,
    remainingQuantity: 650,
    requestedQuantity: 400,
    remainingAfterRequest: 250,
    exceedsRemaining: false,
    unit: "ton",
  });
});

test("buildSelectedSalesPlanQuota flags requests that exceed remaining quota", () => {
  const quota = buildSelectedSalesPlanQuota({
    salesPlan: plans[0],
    declarations: [{ id: 1, salesPlanId: 10, volume: "900", approvalStatus: "approved" }],
    requestedVolume: 200,
  });

  assert.equal(quota.exceedsRemaining, true);
  assert.equal(quota.remainingQuantity, 100);
  assert.equal(quota.remainingAfterRequest, 0);
});

test("buildSalesDeclarationQuotaPayload links declaration to the selected sales plan", () => {
  assert.deepEqual(buildSalesDeclarationQuotaPayload(plans[0], 3), {
    salesPlanId: 10,
    quotaSaleId: 10,
    annualQuotaId: 3,
    requireApprovedSalesPlan: true,
    companyId: 2581,
    mineralType: "ແຮ່ເຫຼັກ",
    unit: "ton",
  });
});

test("formatAnnualQuotaOptionLabel includes annual quota context for the picker", () => {
  assert.equal(
    formatAnnualQuotaOptionLabel(annualQuotas[0]),
    "AQ-2026-003 · ແຮ່ເຫຼັກ · 1,500 ton · ຄົງເຫຼືອ 500 ton",
  );
});

test("formatSalesPlanOptionLabel includes quota context for the picker", () => {
  const label = formatSalesPlanOptionLabel(plans[0], {
    planQuantity: 1000,
    declaredQuantity: 350,
    remainingQuantity: 650,
  });

  assert.equal(
    label,
    "SP-AIDC-001 · ແຮ່ເຫຼັກ · 1,000 ton · ຄົງເຫຼືອ 650 ton",
  );
});

test("normalizeSalesPlanUnit maps Lao tonne labels to the declaration unit code", () => {
  assert.equal(normalizeSalesPlanUnit("ໂຕນ"), "ton");
  assert.equal(normalizeSalesPlanUnit("ກິໂລ"), "kg");
  assert.equal(normalizeSalesPlanUnit("oz"), "oz");
});
