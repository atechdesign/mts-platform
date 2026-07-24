// ສະຖານະ: ໂຄຕ້າ — TWO separate machines on one quota_plans row, plus fines:
//   approval_status (ກ່ອນອະນຸມັດ): pending_review → approved | rejected |
//     revision_requested — written by QuotasDbService.reviewRequest
//     (mts-api-v3/src/services/quotas-db.service.ts:787-810).
//   status (ຫຼັງອະນຸມັດ): active → exhausted (auto) | rolled_over | cancelled —
//     recomputed by refreshPlanBalance (quotas.controller.ts:1094) and
//     rolloverPlan (quotas-db.service.ts:366).
//   quota_fines.status: pending → paid | waived — PATCH /api/quota-fines/:id/status
//     (quotas.ts:675; the route also allows reverting to 'pending').
// Lao labels: portal quota/my-requests STATUS_CHIP (approval band) and
// mts-admin-v3 QuotaManagementPage `lb` map (lifecycle + fines).
// NOTE: schema comments also list approval_status 'draft', but no code path
// writes it (submit inserts pending_review directly) — omitted here.

import type { FlowDefinition } from "../types";

export const statusQuotaFlow: FlowDefinition = {
  id: "status-quota",
  title: { lo: "ສະຖານະ: ໂຄຕ້າ", en: "Statuses: Quota" },
  description: {
    lo: "ສອງກົນຈັກໜັກສະຖານະເທິງ quota_plans: approval_status (ແຖວເທິງ — ກ່ອນອະນຸມັດ) ແລະ status (ແຖວລຸ່ມ — ວົງຈອນຫຼັງອະນຸມັດ) + ສະຖານະຄ່າປັບ quota_fines",
    en: "Two state machines on quota_plans: approval_status (top band — pre-approval) and lifecycle status (bottom band — post-approval), plus the quota_fines chain.",
  },
  category: "status",
  nodes: [
    // ── Band 1: approval_status (quota_plans + quota_sales) ──────────────
    {
      id: "qs-ap-pending",
      kind: "status",
      label: { lo: "ລໍຖ້າທົບທວນ", en: "pending_review" },
      description: {
        lo: "ບໍລິສັດຍື່ນຜ່ານ Portal (POST /api/quota-requests, /api/quota-sales-requests) — ເຂົ້າຄິວທົບທວນ; approve ຂັ້ນກາງ ຍັງຄົງ pending_review (ເລື່ອນ current_step)",
        en: "Company submits via the portal (POST /api/quota-requests, /api/quota-sales-requests) — queued for review; an intermediate approve stays pending_review (advances current_step).",
      },
      actor: "company",
      app: "portal",
      step: 0,
      laneOffset: 0,
      apiEndpoints: ["POST /api/quota-requests", "POST /api/quota-sales-requests"],
      dbTables: ["quota_plans", "quota_sales", "quota_approval_records"],
      color: "#f59e0b",
      liveStat: {
        source: "quotaInbox",
        count: (rows) => rows.length,
        label: { lo: "ຄຳຮ້ອງລໍຖ້າທົບທວນ", en: "requests in inbox" },
      },
    },
    {
      id: "qs-ap-revision",
      kind: "status",
      label: { lo: "ສົ່ງກັບແກ້ໄຂ", en: "revision_requested" },
      description: {
        lo: "ຜູ້ອະນຸມັດສົ່ງກັບໃຫ້ແກ້ໄຂ (action=request_revision, current_step ກັບ 0) — ຍັງທົບທວນຕໍ່ໄດ້ຈາກສະຖານະນີ້ໂດຍກົງ",
        en: "Sent back for revision (action=request_revision, current_step reset to 0) — review actions remain allowed directly from this state.",
      },
      actor: "company",
      app: "portal",
      step: 1,
      laneOffset: 1,
      apiEndpoints: ["POST /api/quota-requests/:id/review"],
      dbTables: ["quota_plans", "quota_sales", "quota_approval_records"],
      color: "#f59e0b",
    },
    {
      id: "qs-ap-approved",
      kind: "status",
      label: { lo: "ອະນຸມັດແລ້ວ", en: "approved" },
      description: {
        lo: "approve ຂັ້ນສຸດທ້າຍ — ບັນທຶກ approved_by/approved_at; ສຳລັບ quota_plans ຍັງຕັ້ງ status='active' + seed quantity_remaining ດ້ວຍ",
        en: "Final-step approve — records approved_by/approved_at; for quota_plans it also sets status='active' and seeds quantity_remaining.",
      },
      actor: "director",
      app: "admin",
      step: 2,
      laneOffset: 0,
      apiEndpoints: ["POST /api/quota-requests/:id/review"],
      dbTables: ["quota_plans", "quota_sales"],
      gates: [
        {
          lo: "ດຳເນີນການໄດ້ສະເພາະ approval_status = pending_review ຫຼື revision_requested (409 INVALID_STATE) + role ຕ້ອງກົງ workflow step",
          en: "Only from pending_review or revision_requested (409 INVALID_STATE), and the actor role must match the workflow step.",
        },
      ],
      color: "#16a34a",
    },
    {
      id: "qs-ap-rejected",
      kind: "status",
      label: { lo: "ປະຕິເສດ", en: "rejected" },
      description: {
        lo: "action=reject — ບັນທຶກ rejection_reason; ສຳລັບ quota_plans ຕັ້ງ status='cancelled' ໃຫ້ແຖວນັ້ນບໍ່ active",
        en: "action=reject — records rejection_reason; for quota_plans it sets status='cancelled' so the row is visibly inactive.",
      },
      actor: "director",
      app: "admin",
      step: 2,
      laneOffset: 1,
      apiEndpoints: ["POST /api/quota-requests/:id/review"],
      dbTables: ["quota_plans", "quota_sales"],
      color: "#dc2626",
    },

    // ── Band 2: lifecycle status (quota_plans) ────────────────────────────
    {
      id: "qs-lc-active",
      kind: "status",
      label: { lo: "ໃຊ້ງານ", en: "active" },
      description: {
        lo: "ແຜນພ້ອມໃຊ້ — quantity_remaining ຖືກຄິດໃໝ່ໂດຍ refreshPlanBalance ທຸກຄັ້ງທີ່ quota_sales ມີ CRUD (log: sale_allocate / manual_adjust / sale_reverse)",
        en: "Plan in use — quantity_remaining is recomputed by refreshPlanBalance on every quota_sales CRUD (logged as sale_allocate / manual_adjust / sale_reverse).",
      },
      actor: "system",
      app: "api",
      step: 2,
      laneOffset: 2,
      apiEndpoints: ["GET /api/quota-summary"],
      dbTables: ["quota_plans", "quota_sales", "quota_consumption_log"],
      gates: [
        {
          lo: "validateQuotaCapacity ກັນຂາຍເກີນແຜນ — 409 QUOTA_OVERFLOW",
          en: "validateQuotaCapacity blocks over-allocation — 409 QUOTA_OVERFLOW.",
        },
      ],
      color: "#16a34a",
    },
    {
      id: "qs-lc-exhausted",
      kind: "status",
      label: { lo: "ໝົດແລ້ວ", en: "exhausted" },
      description: {
        lo: "ອັດຕະໂນມັດ — refreshPlanBalance ຕັ້ງ exhausted ເມື່ອ quantity_consumed >= plan_amount; ຖ້າຍອດຫຼຸດລົງ (ລຶບ/ແກ້ sale) ກັບໄປ active ເອງ",
        en: "Automatic — refreshPlanBalance sets exhausted when quantity_consumed >= plan_amount; if consumption drops (sale deleted/edited) it flips back to active.",
      },
      actor: "system",
      app: "api",
      step: 3,
      laneOffset: 2,
      dbTables: ["quota_plans"],
      color: "#ea580c",
    },
    {
      id: "qs-lc-rolled",
      kind: "status",
      label: { lo: "ຍົກຍອດໄປປີໃໝ່", en: "rolled_over" },
      description: {
        lo: "POST /api/quota-plans/:id/rollover — ແຜນແມ່ກາຍເປັນ rolled_over, ສ້າງແຜນລູກປີໃໝ່ + log rollover_out/rollover_in; ແຜນແມ່ໜຶ່ງມີລູກໄດ້ອັນດຽວ (unique index)",
        en: "POST /api/quota-plans/:id/rollover — the parent becomes rolled_over, a child plan is created with rollover_out/rollover_in logs; one child per parent (unique index).",
      },
      actor: "officer",
      app: "admin",
      step: 4,
      laneOffset: 2,
      apiEndpoints: ["POST /api/quota-plans/:id/rollover"],
      dbTables: ["quota_plans", "quota_consumption_log"],
      color: "#7c3aed",
    },
    {
      id: "qs-lc-cancelled",
      kind: "status",
      label: { lo: "ຍົກເລີກ", en: "cancelled" },
      description: {
        lo: "ແຜນຖືກປິດໃຊ້ — ຕັ້ງອັດຕະໂນມັດເມື່ອຄຳຮ້ອງຖືກ reject (reviewRequest)",
        en: "Plan deactivated — set automatically when the request is rejected (reviewRequest).",
      },
      actor: "system",
      app: "api",
      step: 3,
      laneOffset: 3,
      dbTables: ["quota_plans"],
      color: "#dc2626",
    },

    // ── Band 3: quota_fines.status ────────────────────────────────────────
    {
      id: "qs-fine-pending",
      kind: "status",
      label: { lo: "ລໍຖ້າຊຳລະ", en: "pending" },
      description: {
        lo: "ຄ່າປັບຖືກສ້າງ (default pending) — ຈາກ POST /api/quota-fines ຫຼື ອັດຕະໂນມັດຕອນ rollover ທີ່ມີ fineAmount (fine_type: underuse / late_report / manual / rollover_penalty)",
        en: "Fine created (default pending) — via POST /api/quota-fines or automatically during a rollover with fineAmount (fine_type: underuse / late_report / manual / rollover_penalty).",
      },
      actor: "officer",
      app: "admin",
      step: 5,
      laneOffset: 2,
      apiEndpoints: ["POST /api/quota-fines", "GET /api/quota-fines"],
      dbTables: ["quota_fines"],
      color: "#f59e0b",
    },
    {
      id: "qs-fine-paid",
      kind: "status",
      label: { lo: "ຊຳລະແລ້ວ", en: "paid" },
      description: {
        lo: "ຄ່າປັບຊຳລະແລ້ວ — paid_at ຖືກບັນທຶກ (audit action: PAY); route ຍັງອະນຸຍາດປ່ຽນກັບເປັນ pending ໄດ້",
        en: "Fine paid — paid_at recorded (audit action: PAY); the route also allows reverting to pending.",
      },
      actor: "officer",
      app: "admin",
      step: 6,
      laneOffset: 2,
      apiEndpoints: ["PATCH /api/quota-fines/:id/status"],
      dbTables: ["quota_fines"],
      color: "#16a34a",
    },
    {
      id: "qs-fine-waived",
      kind: "status",
      label: { lo: "ຍົກເວັ້ນແລ້ວ", en: "waived" },
      description: {
        lo: "ຍົກເວັ້ນຄ່າປັບ — paid_at ຖືກບັນທຶກ ແຕ່ຈຳນວນເງິນເກັບໄວ້ເພື່ອ audit (action: WAIVE)",
        en: "Fine waived — paid_at recorded but the amount is kept for audit (action: WAIVE).",
      },
      actor: "officer",
      app: "admin",
      step: 6,
      laneOffset: 3,
      apiEndpoints: ["PATCH /api/quota-fines/:id/status"],
      dbTables: ["quota_fines"],
      color: "#94a3b8",
    },
  ],
  edges: [
    // Band 1 — approval_status
    {
      source: "qs-ap-pending",
      target: "qs-ap-approved",
      label: {
        lo: "ຜູ້ອະນຸມັດ approve ຂັ້ນສຸດທ້າຍ ຜ່ານ POST /api/quota-requests/:id/review",
        en: "Approver approves the final step via POST /api/quota-requests/:id/review",
      },
      kind: "status",
    },
    {
      source: "qs-ap-pending",
      target: "qs-ap-rejected",
      label: { lo: "ຜູ້ອະນຸມັດ reject (ບັນທຶກ rejection_reason)", en: "Approver rejects (rejection_reason recorded)" },
      kind: "status",
    },
    {
      source: "qs-ap-pending",
      target: "qs-ap-revision",
      label: {
        lo: "ຜູ້ອະນຸມັດ request_revision — current_step ກັບ 0",
        en: "Approver requests revision — current_step resets to 0",
      },
      kind: "status",
    },
    {
      source: "qs-ap-revision",
      target: "qs-ap-approved",
      label: {
        lo: "ແກ້ໄຂແລ້ວ ທົບທວນຄືນ → approve ໄດ້ຈາກ revision_requested ໂດຍກົງ",
        en: "After revision, review again — approve is allowed directly from revision_requested",
      },
      kind: "status",
    },
    {
      source: "qs-ap-revision",
      target: "qs-ap-rejected",
      label: { lo: "ທົບທວນຄືນ → reject", en: "Re-review → reject" },
      kind: "status",
    },

    // Cross-band triggers (approval → lifecycle)
    {
      source: "qs-ap-approved",
      target: "qs-lc-active",
      label: {
        lo: "approve ຂັ້ນສຸດທ້າຍ ຕັ້ງ status='active' + seed quantity_remaining ອັດຕະໂນມັດ",
        en: "Final approve auto-sets status='active' and seeds quantity_remaining",
      },
      kind: "trigger",
    },
    {
      source: "qs-ap-rejected",
      target: "qs-lc-cancelled",
      label: {
        lo: "reject ຕັ້ງ quota_plans.status='cancelled' ອັດຕະໂນມັດ",
        en: "Reject auto-sets quota_plans.status='cancelled'",
      },
      kind: "trigger",
    },

    // Band 2 — lifecycle status
    {
      source: "qs-lc-active",
      target: "qs-lc-exhausted",
      label: {
        lo: "refreshPlanBalance ຕັ້ງ exhausted ເມື່ອ quantity_consumed >= plan_amount",
        en: "refreshPlanBalance sets exhausted when quantity_consumed >= plan_amount",
      },
      kind: "trigger",
    },
    {
      source: "qs-lc-exhausted",
      target: "qs-lc-active",
      label: {
        lo: "ຍອດໃຊ້ຫຼຸດລົງ (sale_reverse / manual_adjust) → ຄິດໃໝ່ກັບເປັນ active",
        en: "Consumption drops (sale_reverse / manual_adjust) → recomputed back to active",
      },
      kind: "trigger",
    },
    {
      source: "qs-lc-active",
      target: "qs-lc-rolled",
      label: {
        lo: "ຍອດເຫຼືອ ຖືກຍົກຍອດ ໄປແຜນປີໃໝ່ ຜ່ານ POST /api/quota-plans/:id/rollover",
        en: "Remaining balance is rolled over to a new-year plan via POST /api/quota-plans/:id/rollover",
      },
      kind: "status",
    },

    // Band 3 — quota_fines
    {
      source: "qs-lc-rolled",
      target: "qs-fine-pending",
      label: {
        lo: "rollover ທີ່ມີ fineAmount ສ້າງ quota_fines (fine_type=rollover_penalty) ອັດຕະໂນມັດ",
        en: "A rollover with fineAmount auto-creates a quota_fines row (fine_type=rollover_penalty)",
      },
      kind: "trigger",
    },
    {
      source: "qs-fine-pending",
      target: "qs-fine-paid",
      label: {
        lo: "ເຈົ້າໜ້າທີ່ບັນທຶກຊຳລະ ຜ່ານ PATCH /api/quota-fines/:id/status (PAY)",
        en: "Officer records payment via PATCH /api/quota-fines/:id/status (PAY)",
      },
      kind: "status",
    },
    {
      source: "qs-fine-pending",
      target: "qs-fine-waived",
      label: {
        lo: "ເຈົ້າໜ້າທີ່ຍົກເວັ້ນ ຜ່ານ PATCH /api/quota-fines/:id/status (WAIVE)",
        en: "Officer waives via PATCH /api/quota-fines/:id/status (WAIVE)",
      },
      kind: "status",
    },
  ],
};
