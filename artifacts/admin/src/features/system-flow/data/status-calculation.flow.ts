// ສະຖານະ: ການຄິດໄລ່ — the calculation status state machine.
// Status enum verified against CalculationStatus in
// mts-api-v3/src/routes/calculations-workflow.ts (and calculations.ts:73-81).
// Lao labels = STATUS_CFG in mts-admin-v3/src/pages/ResourceCalculationPage.tsx.
// NOTE: the server does NOT restrict calc status transitions — the UI drives
// them via PATCH /api/calculations/:id; the server enforces only the two
// document gates (missing_signed_document, legacy missing_commitment_notice) plus
// the permit-issuance path that flips pending_permit → approved.

import type { FlowDefinition } from "../types";

export const statusCalculationFlow: FlowDefinition = {
  id: "status-calculation",
  title: { lo: "ສະຖານະ: ການຄິດໄລ່", en: "Statuses: Calculation" },
  description: {
    lo: "ເສັ້ນທາງສະຖານະຂອງການຄິດໄລ່: draft → pending → pending_director → pending_payment → pending_commitment_approval → pending_permit → approved (+ rejected, cancelled) — ຂັບເຄື່ອນຜ່ານ PATCH /api/calculations/:id; server ບັງຄັບສະເພາະ gate ເອກະສານ",
    en: "Calculation status path: draft → pending → pending_director → pending_payment → pending_commitment_approval → pending_permit → approved (+ rejected, cancelled) — driven via PATCH /api/calculations/:id; the server enforces only document gates.",
  },
  category: "status",
  nodes: [
    {
      id: "cs-draft",
      kind: "status",
      label: { lo: "ຮ່າງ", en: "draft" },
      description: {
        lo: "ບັນທຶກຮ່າງ — ຍັງບໍ່ໄດ້ສົ່ງເຂົ້າ workflow 5 ຂັ້ນ; ແກ້ໄຂ/ລຶບໄດ້ອິດສະຫຼະ",
        en: "Saved draft — not yet submitted into the 5-step workflow; freely editable.",
      },
      actor: "officer",
      app: "admin",
      step: 0,
      laneOffset: 1,
      apiEndpoints: ["POST /api/calculations", "PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      color: "#94a3b8",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "draft").length,
        label: { lo: "ຮ່າງຄ້າງຢູ່", en: "drafts" },
      },
    },
    {
      id: "cs-pending",
      kind: "status",
      label: { lo: "ລໍຖ້າ ຫົວໜ້າພະແນກ", en: "pending" },
      description: {
        lo: "ສົ່ງເຂົ້າ workflow ແລ້ວ — ຢູ່ຂັ້ນຮັບ ແລະ ບັນທຶກໜັງສື / ກວດສອບ ໂດຍຫົວໜ້າພະແນກ",
        en: "Submitted into the workflow — at the receive/record and review steps handled by the section head.",
      },
      actor: "officer",
      app: "admin",
      step: 1,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      color: "#f59e0b",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending").length,
        label: { lo: "ລໍຖ້າຫົວໜ້າພະແນກ", en: "pending section head" },
      },
    },
    {
      id: "cs-pending-director",
      kind: "status",
      label: { lo: "ລໍຖ້າ ຫົວໜ້າກົມ", en: "pending_director" },
      description: {
        lo: "ກວດສອບແລ້ວ ສົ່ງຕໍ່ໃຫ້ຫົວໜ້າກົມອະນຸມັດ ແລະ ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
        en: "Reviewed and forwarded to the department director to approve and issue the sales notice.",
      },
      actor: "director",
      app: "admin",
      step: 2,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      color: "#f59e0b",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_director").length,
        label: { lo: "ລໍຖ້າຫົວໜ້າກົມ", en: "pending director" },
      },
    },
    {
      id: "cs-pending-payment",
      kind: "status",
      label: { lo: "ລໍຖ້າຈ່າຍ TaxRIS", en: "pending_payment" },
      description: {
        lo: "ໜັງສືແຈ້ງຈຳໜ່າຍອອກແລ້ວ — ລໍຖ້າບໍລິສັດຊຳລະພາສີຜ່ານ TaxRIS; ເຈົ້າໜ້າທີ່ບັນທຶກ taxris_status='paid' ຜ່ານ UI",
        en: "Sales notice issued — awaiting tax payment via TaxRIS; officers record taxris_status='paid' through the UI.",
      },
      actor: "external",
      app: "api",
      step: 3,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "ເຂົ້າສະຖານະນີ້ໄດ້ ຕ້ອງມີເອກະສານເຊັນຂັ້ນອອກໜັງສືແຈ້ງຈຳໜ່າຍ (error: missing_signed_document)",
          en: "Entry requires the signed sales-notice document (error: missing_signed_document).",
        },
      ],
      color: "#f59e0b",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_payment").length,
        label: { lo: "ລໍຖ້າຊຳລະ", en: "awaiting payment" },
      },
    },
    {
      id: "cs-pending-commitment",
      kind: "status",
      label: { lo: "ລໍຖ້າອອກໃບມອບພັນທະ", en: "pending_commitment_approval" },
      description: {
        lo: "ຊຳລະແລ້ວ — ລໍຖ້າຫົວໜ້າກົມອອກໃບຢັ້ງຢືນການມອບພັນທະ (ຕ້ອງມີໃບແຈ້ງມອບຈາກ TaxRIS ກ່ອນ)",
        en: "Paid — awaiting the director's obligation certificate (requires the TaxRIS commitment notice first).",
      },
      actor: "director",
      app: "admin",
      step: 4,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      color: "#f59e0b",
      liveStat: {
        source: "calculations",
        count: (rows) =>
          rows.filter((r) => r.status === "pending_commitment_approval").length,
        label: { lo: "ລໍຖ້າໃບມອບພັນທະ", en: "awaiting obligation cert" },
      },
    },
    {
      id: "cs-pending-permit",
      kind: "status",
      label: { lo: "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍ", en: "pending_permit" },
      description: {
        lo: "ສົ່ງຕໍ່ໃຫ້ E-Permit — syncCalculationToPendingPermit ຕັ້ງສະຖານະນີ້ເມື່ອ permit ຖືກອະນຸມັດ; ລໍຖ້າອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ",
        en: "Handed to E-Permit — syncCalculationToPendingPermit sets this status when the permit is approved; awaiting movement-certificate issuance.",
      },
      actor: "system",
      app: "api",
      step: 5,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/calculations/:id", "PATCH /api/permits/:id/status"],
      dbTables: ["calculations", "permit_requests"],
      gates: [
        {
          lo: "ເຂົ້າສະຖານະນີ້ໄດ້ ຕ້ອງມີ TaxRIS paid/ref ຖືກບັນທຶກແລ້ວ",
          en: "Entry requires TaxRIS paid/ref to be recorded.",
        },
      ],
      color: "#f59e0b",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_permit").length,
        label: { lo: "ລໍຖ້າ E-Permit", en: "awaiting permit" },
      },
    },
    {
      id: "cs-approved",
      kind: "status",
      label: { lo: "ສຳເລັດ", en: "approved" },
      description: {
        lo: "ສຳເລັດທຸກຂັ້ນ (status_label='ອະນຸມັດແລ້ວ') — ລະບົບບັນທຶກ sales_declarations shipment_id='CALC-<id>' ອັດຕະໂນມັດ ເພື່ອນັບເຂົ້າການໃຊ້ໂຄຕ້າ",
        en: "All steps complete (status_label='ອະນຸມັດແລ້ວ') — the system auto-records sales_declarations shipment_id='CALC-<id>' so quota utilization updates.",
      },
      actor: "system",
      app: "api",
      step: 6,
      laneOffset: 1,
      apiEndpoints: [
        "POST /api/calculations/:id/complete",
        "POST /api/permits/:id/issue",
      ],
      dbTables: ["calculations", "sales_declarations"],
      gates: [
        {
          lo: "ເສັ້ນທາງ permit: ຕ້ອງມີ signed_document + TaxRIS paid ກ່ອນ POST /issue",
          en: "Permit path: requires signed_document + TaxRIS paid before POST /issue.",
        },
      ],
      color: "#16a34a",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "approved").length,
        label: { lo: "ສຳເລັດແລ້ວ", en: "approved" },
      },
    },
    {
      id: "cs-rejected",
      kind: "status",
      label: { lo: "ປະຕິເສດ", en: "rejected" },
      description: {
        lo: "ຖືກປະຕິເສດ (status_label='ຖືກປະຕິເສດ') — ໂດຍຜູ້ອະນຸມັດໃນ UI ຫຼື ເມື່ອ E-Permit ປະຕິເສດຄຳຮ້ອງ (getPermitClosureMeta)",
        en: "Rejected (status_label='ຖືກປະຕິເສດ') — by an approver in the UI, or when E-Permit rejects the request (getPermitClosureMeta).",
      },
      actor: "director",
      app: "admin",
      step: 3,
      laneOffset: 3,
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      color: "#dc2626",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "rejected").length,
        label: { lo: "ຖືກປະຕິເສດ", en: "rejected" },
      },
    },
    {
      id: "cs-cancelled",
      kind: "status",
      label: { lo: "ຍົກເລີກ", en: "cancelled" },
      description: {
        lo: "ຍົກເລີກ (status_label='ຍົກເລີກແລ້ວ') — ໂດຍ UI ຫຼື ເມື່ອ E-Permit ຍົກເລີກຄຳຮ້ອງ (syncCalculationAfterPermitClosure)",
        en: "Cancelled (status_label='ຍົກເລີກແລ້ວ') — via the UI, or when the E-Permit request is cancelled (syncCalculationAfterPermitClosure).",
      },
      actor: "officer",
      app: "admin",
      step: 5,
      laneOffset: 3,
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      color: "#dc2626",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "cancelled").length,
        label: { lo: "ຍົກເລີກແລ້ວ", en: "cancelled" },
      },
    },
  ],
  edges: [
    {
      source: "cs-draft",
      target: "cs-pending",
      label: {
        lo: "ເຈົ້າໜ້າທີ່ ສົ່ງເຂົ້າ workflow ຜ່ານ PATCH /api/calculations/:id",
        en: "Officer submits into the workflow via PATCH /api/calculations/:id",
      },
      kind: "status",
    },
    {
      source: "cs-pending",
      target: "cs-pending-director",
      label: {
        lo: "ຫົວໜ້າພະແນກ ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ ໄປ ຫົວໜ້າກົມ",
        en: "Section head reviews and forwards to the director",
      },
      kind: "status",
    },
    {
      source: "cs-pending-director",
      target: "cs-pending-payment",
      label: {
        lo: "ຫົວໜ້າກົມ ອອກໜັງສືແຈ້ງຈຳໜ່າຍ — ຕ້ອງມີເອກະສານເຊັນ ບໍ່ດັ່ງນັ້ນ missing_signed_document",
        en: "Director issues the sales notice — requires the signed doc, else missing_signed_document",
      },
      kind: "status",
    },
    {
      source: "cs-pending-payment",
      target: "cs-pending-commitment",
      label: {
        lo: "ການຊຳລະ TaxRIS ຖືກບັນທຶກ (taxris_status='paid') ໄປ ຂັ້ນມອບພັນທະ",
        en: "TaxRIS payment recorded (taxris_status='paid') → obligation step",
      },
      kind: "status",
    },
    {
      source: "cs-pending-commitment",
      target: "cs-pending-permit",
      label: {
        lo: "ອອກໃບຢັ້ງຢືນການມອບພັນທະ — ຕ້ອງມີ TaxRIS paid/ref",
        en: "Obligation certificate issued — requires TaxRIS paid/ref",
      },
      kind: "status",
    },
    {
      source: "cs-pending-permit",
      target: "cs-approved",
      label: {
        lo: "POST /api/permits/:id/issue (ຫຼື PATCH ຂັ້ນສຸດທ້າຍ / POST /complete) ປ່ຽນເປັນ approved + ບັນທຶກ sales_declarations",
        en: "POST /api/permits/:id/issue (or final-step PATCH / POST /complete) flips to approved + records the sales declaration",
      },
      kind: "status",
    },
    {
      source: "cs-pending-director",
      target: "cs-rejected",
      label: {
        lo: "ຜູ້ອະນຸມັດ ປະຕິເສດ ຜ່ານ UI",
        en: "Approver rejects via the UI",
      },
      kind: "status",
    },
    {
      source: "cs-pending-permit",
      target: "cs-rejected",
      label: {
        lo: "E-Permit ປະຕິເສດຄຳຮ້ອງ → calc ຖືກປ່ຽນເປັນ rejected ອັດຕະໂນມັດ",
        en: "E-Permit rejection auto-flips the calc to rejected",
      },
      kind: "trigger",
    },
    {
      source: "cs-pending-permit",
      target: "cs-cancelled",
      label: {
        lo: "E-Permit ຍົກເລີກຄຳຮ້ອງ → calc ຖືກປ່ຽນເປັນ cancelled ອັດຕະໂນມັດ",
        en: "E-Permit cancellation auto-flips the calc to cancelled",
      },
      kind: "trigger",
    },
    {
      source: "cs-approved",
      target: "cs-draft",
      label: {
        lo: "Admin ຍ້ອນກັບ approved → ສະຖານະອື່ນ — sales_declarations CALC-<id> ຖືກລຶບອອກ ເພື່ອບໍ່ນັບໂຄຕ້າຄ້າງ",
        en: "Admin rollback out of approved — the CALC-<id> sales declaration is deleted so it stops counting toward quota",
      },
      kind: "status",
    },
  ],
};
