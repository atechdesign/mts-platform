// ວົງຈອນໂຄຕ້າ — annual/sales requests, approval workflow, active plan,
// consumption ledger, auto-exhaustion, year-end rollover and fines.
// Every endpoint/table/status verified against mts-api-v3:
//   src/routes/quotas.ts, src/controllers/quotas.controller.ts,
//   src/services/quotas-db.service.ts, src/db/schema/quotas.ts.

import type { FlowDefinition } from "../types";

export const quotaFlow: FlowDefinition = {
  id: "quota",
  title: { lo: "ວົງຈອນໂຄຕ້າ", en: "Quota Lifecycle" },
  description: {
    lo: "ຍື່ນຄຳຮ້ອງ (Portal) → ກວດສອບອະນຸມັດ → ແຜນ active → ຕັດຍອດ quota_sales → exhausted (ອັດຕະໂນມັດ) → rollover ຂ້າມປີ + ຄ່າປັບ",
    en: "Portal request → review/approval → active plan → quota_sales consumption → auto-exhaustion → year-end rollover + fines.",
  },
  category: "module",
  lanes: ["company", "officer", "director", "system"],
  nodes: [
    {
      id: "qt-annual-request",
      label: { lo: "ຍື່ນຄຳຮ້ອງແຜນໂຄຕ້າປະຈຳປີ", en: "Submit Annual Quota Request" },
      description: {
        lo: "ບໍລິສັດຍື່ນແຜນໂຄຕ້າປະຈຳປີຜ່ານ Portal — Zod whitelist ປະຕິເສດ field ທີ່ server ຄຸ້ມຄອງ, ບັງຄັບ companyId/tin ຕາມບໍລິສັດຂອງຜູ້ຍື່ນ (ຍົກເວັ້ນ role ລັດຍື່ນແທນໄດ້) ແລ້ວບັນທຶກ status=pending + approval_status=pending_review ພ້ອມ record 'submit' (module quota_request)",
        en: "Company submits the annual plan via the portal — a Zod whitelist rejects server-managed fields, companyId/tin are forced to the caller's company (government roles may submit on behalf), then the row is saved with status=pending + approval_status=pending_review plus a 'submit' record (module quota_request).",
      },
      actor: "company",
      app: "portal",
      step: 0,
      laneOffset: 0,
      apiEndpoints: ["POST /api/quota-requests"],
      dbTables: ["quota_plans", "quota_approval_records"],
    },
    {
      id: "qt-sales-request",
      label: { lo: "ຍື່ນແຜນການຈຳໜ່າຍ", en: "Submit Sales Plan Request" },
      description: {
        lo: "ຍື່ນແຜນການຈຳໜ່າຍ (quota_sale) ດ້ວຍການກວດສອບ ແລະ workflow ດຽວກັນກັບແຜນປະຈຳປີ — ທັງສອງແບບຄຳຮ້ອງໃຊ້ workflow ຂອງ module quota_request ຮ່ວມກັນ (ຮວມເປັນອັນດຽວແລ້ວ) ແລະ ເຂົ້າຄິວ approval_status=pending_review ເຊັ່ນດຽວກັນ",
        en: "Submits the sales plan (quota_sale) with the same validation and workflow as the annual plan — both request kinds now resolve against the single merged quota_request module and are queued as approval_status=pending_review.",
      },
      actor: "company",
      app: "portal",
      step: 0,
      laneOffset: 1,
      apiEndpoints: ["POST /api/quota-sales-requests"],
      dbTables: ["quota_sales", "quota_approval_records"],
    },
    {
      id: "qt-my-requests",
      label: { lo: "ຕິດຕາມຄຳຮ້ອງຂອງຂ້ອຍ", en: "Track My Requests" },
      description: {
        lo: "ບໍລິສັດເບິ່ງຄຳຮ້ອງທີ່ຕົນຍື່ນ (ກອງຕາມ submitted_by_user_id) ພ້ອມ timeline ການອະນຸມັດ — ໄດ້ຮັບແຈ້ງເຕືອນເມື່ອຖືກອະນຸມັດ / ປະຕິເສດ / ສົ່ງຄືນແກ້ໄຂ",
        en: "Company views its own submissions (filtered by submitted_by_user_id) with the approval timeline — and is notified on approval / rejection / revision request.",
      },
      actor: "company",
      app: "portal",
      step: 2,
      apiEndpoints: ["GET /api/quota-requests/me", "GET /api/quota-requests/:id"],
      dbTables: ["quota_plans", "quota_sales", "quota_approval_records"],
    },
    {
      id: "qt-inbox",
      label: { lo: "ການອະນຸມັດ", en: "Approval Management" },
      description: {
        lo: "ກ່ອງຄິວຄຳຮ້ອງ — ລວມ quota_plan + quota_sale ທີ່ approval_status=pending_review ແລະ role ຂອງຜູ້ໃຊ້ປັດຈຸບັນສາມາດດຳເນີນການຕາມຂັ້ນ workflow (inboxForRole)",
        en: "The request queue — quota_plan + quota_sale rows at approval_status=pending_review that the current user's role can act on per workflow step (inboxForRole).",
      },
      actor: "officer",
      app: "admin",
      step: 1,
      pageRoute: "/approval-management",
      apiEndpoints: ["GET /api/quota-requests/inbox", "GET /api/quota-requests/:id"],
      dbTables: ["quota_plans", "quota_sales", "quota_approval_records"],
      liveStat: {
        source: "quotaInbox",
        count: (rows) => rows.length,
        label: { lo: "ຄຳຮ້ອງລໍຖ້າກວດ", en: "requests pending review" },
      },
    },
    {
      id: "qt-review",
      label: { lo: "ຂັ້ນຕອນອະນຸມັດ", en: "Approval Workflow" },
      description: {
        lo: "ຜູ້ອະນຸມັດດຳເນີນການຕາມຂັ້ນ workflow: approve ເລື່ອນ step ຕໍ່ໄປ (ຂັ້ນສຸດທ້າຍ → approved), reject → rejected (ແຜນກາຍເປັນ cancelled), request_revision → revision_requested (step ກັບ 0) — ທຸກ action ບັນທຶກລົງ quota_approval_records ໃນ transaction ດຽວ",
        en: "Approvers act per workflow step: approve advances the step (final step → approved), reject → rejected (plan becomes cancelled), request_revision → revision_requested (step resets to 0) — every action is appended to quota_approval_records in one transaction.",
      },
      actor: "director",
      app: "admin",
      step: 2,
      pageRoute: "/approval-workflow",
      apiEndpoints: [
        "POST /api/quota-requests/:id/review",
        "POST /api/quota-requests/:id/comment",
      ],
      dbTables: ["quota_approval_records", "quota_plans", "quota_sales"],
      gates: [
        {
          lo: "ຕ້ອງເປັນ role ຜູ້ອະນຸມັດ ແລະ ກົງກັບ approverRoles ຂອງ step ປັດຈຸບັນ",
          en: "Caller must be an approver role matching the current step's approverRoles",
        },
        {
          lo: "ດຳເນີນການໄດ້ສະເພາະ approval_status = pending_review ຫຼື revision_requested (ບໍ່ດັ່ງນັ້ນ 409 INVALID_STATE)",
          en: "Only allowed while approval_status is pending_review or revision_requested (else 409 INVALID_STATE)",
        },
        {
          lo: "ຄຳຮ້ອງທີ່ບໍ່ມີ workflow ຕິດຢູ່ ຖືກປະຕິເສດ (409 WORKFLOW_MISSING)",
          en: "Requests without an attached workflow are refused (409 WORKFLOW_MISSING)",
        },
      ],
    },
    {
      id: "qt-direct-create",
      label: { lo: "ສ້າງແຜນໂຄຕ້າໂດຍກົງ (admin)", en: "Direct Plan Create (admin)" },
      description: {
        lo: "ທາງລັດສະເພາະ super_admin/admin — ສ້າງ/ແກ້ໄຂ/ລຶບ quota_plans ໂດຍກົງ ບໍ່ຜ່ານ workflow ອະນຸມັດ (ເສັ້ນທາງປົກກະຕິຂອງບໍລິສັດແມ່ນ POST /api/quota-requests)",
        en: "Admin-only bypass — creates/updates/deletes quota_plans directly without the approval workflow (the normal company path is POST /api/quota-requests).",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      laneOffset: 0,
      apiEndpoints: [
        "POST /api/quota-plans",
        "PUT /api/quota-plans/:id",
        "DELETE /api/quota-plans/:id",
      ],
      dbTables: ["quota_plans"],
      gates: [
        {
          lo: "ສະເພາະ role super_admin ຫຼື admin ເທົ່ານັ້ນ",
          en: "Restricted to super_admin or admin roles",
        },
      ],
    },
    {
      id: "qt-plan-active",
      label: { lo: "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ", en: "Quota & Sales Management" },
      description: {
        lo: "ໜ້າ admin ຄຸ້ມຄອງແຜນ active — ເບິ່ງ plan_amount / quantity_consumed / quantity_remaining ຕໍ່ແຜນ, ສະຫຼຸບຜ່ານ quota-summary ແລະ ສະຫຼັບສະຖານະ active|cancelled ໄດ້ (approver)",
        en: "The admin page for active plans — shows plan_amount / quantity_consumed / quantity_remaining per plan, aggregates via quota-summary, and lets approvers toggle status active|cancelled.",
      },
      actor: "officer",
      app: "admin",
      step: 3,
      pageRoute: "/quota-management",
      apiEndpoints: [
        "GET /api/quota-plans",
        "GET /api/quota-summary",
        "PATCH /api/quota-plans/:id/status",
      ],
      dbTables: ["quota_plans"],
    },
    {
      id: "qt-consume",
      label: { lo: "ຕັດຍອດໂຄຕ້າ (ອັດຕະໂນມັດ)", en: "Quota Consumption (auto)" },
      description: {
        lo: "ທຸກ CRUD ຂອງ quota_sales → refreshPlanBalance() ຄິດ quantity_consumed/quantity_remaining ຄືນໃໝ່ ແລະ ບັນທຶກ sale_allocate / manual_adjust / sale_reverse ລົງ quota_consumption_log — legacy POST /api/quotas/:id/deduct ຍັງຢູ່ ແຕ່ບໍ່ມີ frontend ເອີ້ນໃຊ້",
        en: "Every quota_sales CRUD → refreshPlanBalance() recomputes quantity_consumed/quantity_remaining and logs sale_allocate / manual_adjust / sale_reverse into quota_consumption_log — the legacy POST /api/quotas/:id/deduct endpoint remains but has no frontend caller.",
      },
      actor: "system",
      app: "api",
      step: 4,
      apiEndpoints: [
        "POST /api/quota-sales",
        "PUT /api/quota-sales/:id",
        "DELETE /api/quota-sales/:id",
      ],
      dbTables: ["quota_sales", "quota_consumption_log", "quota_plans"],
      gates: [
        {
          lo: "validateQuotaCapacity: ຍອດລວມເກີນ plan_amount → 409 QUOTA_OVERFLOW",
          en: "validateQuotaCapacity: totals exceeding plan_amount → 409 QUOTA_OVERFLOW",
        },
        {
          lo: "ສ້າງ/ແກ້ໄຂ quota_sales ໂດຍກົງ ສະເພາະ super_admin/admin",
          en: "Direct quota_sales create/update is super_admin/admin only",
        },
      ],
      linkToFlow: "stock",
    },
    {
      id: "qt-exhausted",
      kind: "status",
      label: { lo: "ໂຄຕ້າໝົດ (exhausted)", en: "Quota Exhausted" },
      description: {
        lo: "ສະຖານະອັດຕະໂນມັດ — refreshPlanBalance() ປ່ຽນ status ເປັນ exhausted ເມື່ອຍອດ consumed ≥ plan_amount (ແລະ ກັບເປັນ active ຄືນ ຖ້າຍອດຫຼຸດລົງ) — ບໍ່ມີ endpoint ສະເພາະ",
        en: "An automatic state — refreshPlanBalance() flips status to exhausted when consumed ≥ plan_amount (and back to active if it drops) — there is no dedicated endpoint.",
      },
      actor: "system",
      app: "api",
      step: 5,
      dbTables: ["quota_plans"],
    },
    {
      id: "qt-rollover",
      label: { lo: "ໂອນຍອດເຫຼືອຂ້າມປີ (Rollover)", en: "Year-End Rollover" },
      description: {
        lo: "ກວາດ quantity_remaining ຂອງແຜນແມ່ໄປສ້າງແຜນລູກປີໃໝ່ (h1|h2|full) ໃນ transaction ດຽວ (FOR UPDATE lock) — ບັນທຶກ rollover_out (ແມ່) + rollover_in (ລູກ) ລົງ quota_consumption_log; ແມ່ກາຍເປັນ rolled_over, remaining=0",
        en: "Sweeps the parent plan's quantity_remaining into a new child plan (h1|h2|full) in one transaction (FOR UPDATE lock) — logging rollover_out (parent) + rollover_in (child) into quota_consumption_log; the parent becomes rolled_over with remaining=0.",
      },
      actor: "director",
      app: "admin",
      step: 6,
      apiEndpoints: [
        "POST /api/quota-plans/:id/rollover",
        "GET /api/quota-plans/carryover",
      ],
      dbTables: ["quota_plans", "quota_consumption_log"],
      gates: [
        {
          lo: "ຕ້ອງເປັນ role ຜູ້ອະນຸມັດ (requireApprover)",
          en: "Approver role required (requireApprover)",
        },
        {
          lo: "ແຜນແມ່ rolled_over ແລ້ວ → 409 ALREADY_ROLLED_OVER",
          en: "Parent already rolled over → 409 ALREADY_ROLLED_OVER",
        },
        {
          lo: "ບໍ່ມີຍອດເຫຼືອ (remaining ≤ 0) → 409 NO_BALANCE",
          en: "No remaining balance (≤ 0) → 409 NO_BALANCE",
        },
      ],
    },
    {
      id: "qt-fines",
      label: { lo: "ຄ່າປັບໃໝໂຄຕ້າ", en: "Quota Fines" },
      description: {
        lo: "ສ້າງຄ່າປັບຕິດກັບແຜນໂຄຕ້າ (default ສະກຸນ LAK, status=pending) ແລ້ວປ່ຽນສະຖານະເປັນ paid | waived | pending — paid/waived ຕັ້ງ paid_at ອັດຕະໂນມັດ; ບໍລິສັດເຫັນສະເພາະຄ່າປັບຂອງຕົນ",
        en: "Creates fines attached to a quota plan (default LAK, status=pending), then transitions them to paid | waived | pending — paid/waived stamps paid_at; companies only see their own fines.",
      },
      actor: "director",
      app: "admin",
      step: 7,
      apiEndpoints: [
        "POST /api/quota-fines",
        "GET /api/quota-fines",
        "PATCH /api/quota-fines/:id/status",
      ],
      dbTables: ["quota_fines", "quota_plans"],
      gates: [
        {
          lo: "ສ້າງ ແລະ ປ່ຽນສະຖານະຄ່າປັບ ສະເພາະ role ຜູ້ອະນຸມັດ (requireApprover)",
          en: "Creating and transitioning fines requires an approver role (requireApprover)",
        },
      ],
    },
  ],
  edges: [
    {
      source: "qt-annual-request",
      target: "qt-inbox",
      label: {
        lo: "ຄຳຮ້ອງ quota_plan (approval_status=pending_review) ຖືກສົ່ງເຂົ້າຄິວ inbox",
        en: "quota_plan request (approval_status=pending_review) enters the inbox queue",
      },
      kind: "data",
    },
    {
      source: "qt-sales-request",
      target: "qt-inbox",
      label: {
        lo: "ຄຳຮ້ອງ quota_sale ຖືກສົ່ງເຂົ້າຄິວ inbox ດຽວກັນ",
        en: "quota_sale request enters the same inbox queue",
      },
      kind: "data",
    },
    {
      source: "qt-inbox",
      target: "qt-review",
      label: {
        lo: "ຄຳຮ້ອງຕາມຂັ້ນ workflow ຖືກສົ່ງໃຫ້ຜູ້ອະນຸມັດແຕ່ລະ role",
        en: "Requests are routed to approvers per workflow-step role",
      },
      kind: "data",
    },
    {
      source: "qt-review",
      target: "qt-my-requests",
      label: {
        lo: "ຜົນ approve / reject / request_revision ຖືກແຈ້ງເຕືອນກັບຜູ້ຍື່ນ",
        en: "approve / reject / request_revision outcome notifies the submitter",
      },
      kind: "status",
    },
    {
      source: "qt-review",
      target: "qt-plan-active",
      label: {
        lo: "ອະນຸມັດຂັ້ນສຸດທ້າຍ → status=active ແລະ quantity_remaining ຖືກຕັ້ງ = plan_amount",
        en: "Final approval → status=active and quantity_remaining seeded = plan_amount",
      },
      kind: "trigger",
    },
    {
      source: "qt-direct-create",
      target: "qt-plan-active",
      label: {
        lo: "ແຜນຖືກສ້າງກົງເຂົ້າ quota_plans — ຂ້າມ workflow ອະນຸມັດ",
        en: "Plan written directly into quota_plans — bypasses the approval workflow",
      },
      kind: "data",
    },
    {
      source: "qt-plan-active",
      target: "qt-consume",
      label: {
        lo: "ລາຍການ quota_sales ຖືກຕັດອອກຈາກແຜນ (guard QUOTA_OVERFLOW)",
        en: "quota_sales rows are deducted from the plan (QUOTA_OVERFLOW guard)",
      },
      kind: "data",
    },
    {
      source: "qt-consume",
      target: "qt-exhausted",
      label: {
        lo: "consumed ≥ plan_amount → status ຖືກປ່ຽນເປັນ exhausted ອັດຕະໂນມັດ",
        en: "consumed ≥ plan_amount flips status to exhausted automatically",
      },
      kind: "status",
    },
    {
      source: "qt-plan-active",
      target: "qt-rollover",
      label: {
        lo: "ຍອດ quantity_remaining ທ້າຍປີ ຖືກກວາດໄປຫາແຜນລູກ (rollover_out)",
        en: "Year-end quantity_remaining is swept to the child plan (rollover_out)",
      },
      kind: "data",
    },
    {
      source: "qt-rollover",
      target: "qt-plan-active",
      label: {
        lo: "ແຜນລູກປີໃໝ່ ຖືກສ້າງເປັນ active (rollover_in) — ແຜນແມ່ກາຍເປັນ rolled_over",
        en: "New-year child plan created active (rollover_in) — parent becomes rolled_over",
      },
      kind: "trigger",
    },
    {
      source: "qt-rollover",
      target: "qt-fines",
      label: {
        lo: "fineAmount ທີ່ລະບຸມາພ້ອມ ຖືກສ້າງເປັນຄ່າປັບ rollover_penalty",
        en: "An optional fineAmount creates a rollover_penalty fine",
      },
      kind: "trigger",
    },
  ],
};
