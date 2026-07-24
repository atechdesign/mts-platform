// ການເຄື່ອນຍ້າຍແຮ່ທາດ (E-Permit) — from paid calculation to issued movement
// certificate. Every endpoint/table/status verified against
// mts-api-v3/src/routes/permits.ts + permits-transport.ts + permits-gates.ts.

import type { FlowDefinition } from "../types";

export const epermitFlow: FlowDefinition = {
  id: "epermit",
  title: {
    lo: "ການເຄື່ອນຍ້າຍແຮ່ທາດ (E-Permit)",
    en: "E-Permit & Movement Certificate",
  },
  description: {
    lo: "ເສັ້ນທາງອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ: ການຄິດໄລ່ທີ່ຊຳລະແລ້ວ → ສ້າງຄຳຂໍ → ກວດສອບ → ອັບໂຫຼດໃບເຊັນສົດ → ອອກໃບຢັ້ງຢືນ + seed ໃບກຳກັບ MNF-<id>",
    en: "Issuance path: paid calculation → permit request → review → wet-signed upload → certificate issuance + auto-seeded MNF-<id> manifest.",
  },
  category: "module",
  lanes: ["officer", "director", "system"],
  nodes: [
    {
      id: "ep-candidates",
      label: { lo: "ການເຄື່ອນຍ້າຍແຮ່ທາດ (E-Permit)", en: "Mineral Movement (E-Permit)" },
      description: {
        lo: "ໜ້າ E-Permit ສະແດງລາຍການການຄິດໄລ່ທີ່ພ້ອມຂໍເຄື່ອນຍ້າຍ — ສະເພາະ calc ທີ່ status=pending_permit ແລະ taxris_status=paid ແລະ ຍັງບໍ່ມີ permit ທີ່ຍັງເຄື່ອນໄຫວຢູ່",
        en: "The E-Permit page lists calculations ready for movement — only calcs with status=pending_permit and taxris_status=paid that have no active permit yet.",
      },
      actor: "officer",
      app: "admin",
      step: 0,
      pageRoute: "/e-permit",
      apiEndpoints: ["GET /api/e-permit/payment-certificates"],
      dbTables: ["calculations", "permit_requests"],
      linkToFlow: "payment",
      liveStat: {
        source: "paymentCerts",
        count: (rows) => rows.length,
        label: { lo: "ລໍຖ້າສ້າງຄຳຂໍ", en: "paid calcs awaiting permit" },
      },
    },
    {
      id: "ep-create",
      label: { lo: "ສ້າງຄຳຂໍເຄື່ອນຍ້າຍ", en: "Create Movement Request" },
      description: {
        lo: "ສ້າງ permit_requests ຈາກການຄິດໄລ່ — ຕົ້ນທາງ/ປາຍທາງ ຖືກ copy ມາຈາກ calc (deriveTransportFromCalc: transport_prefill ຫຼື origin_village/district/province + destination_country/export_checkpoint); ທະບຽນລົດ/ຄົນຂັບ ປະໄວ້ຫວ່າງ — ເລີ່ມທີ່ status=pending_review",
        en: "Inserts a permit_requests row from the calculation — origin/destination are copied from the calc by deriveTransportFromCalc (transport_prefill or origin_village/district/province + destination_country/export_checkpoint); plate/driver stay empty. Starts at status=pending_review.",
      },
      actor: "officer",
      app: "admin",
      step: 1,
      pageRoute: "/e-permit",
      apiEndpoints: ["POST /api/permits"],
      dbTables: ["permit_requests", "calculations"],
      gates: [
        {
          lo: "calc ຕ້ອງ pending_permit (ຫຼື approved + source=auto_from_calculation) — ບໍ່ດັ່ງນັ້ນ 409",
          en: "Calc must be pending_permit (or approved + source=auto_from_calculation) — otherwise 409",
        },
        {
          lo: "ມີ permit ທີ່ຍັງເຄື່ອນໄຫວຢູ່ແລ້ວ (pending_review/pending_permit/in_transit/arrived_checkpoint) → 409",
          en: "An active permit (pending_review/pending_permit/in_transit/arrived_checkpoint) already exists → 409",
        },
      ],
    },
    {
      id: "ep-sync-calc",
      label: { lo: "Sync ການຄິດໄລ່ → pending_permit", en: "Sync Calculation → pending_permit" },
      description: {
        lo: "syncCalculationToPendingPermit ປັບ workflow ຂອງການຄິດໄລ່ໃຫ້ເປັນ pending_permit ພ້ອມ comment ເລກທີຄຳຂໍ — ຖືກເອີ້ນທັງຕອນສ້າງຄຳຂໍ ແລະ ຕອນອະນຸມັດ",
        en: "syncCalculationToPendingPermit advances the calculation workflow to pending_permit with the permit id in the comment — fired on both request creation and approval.",
      },
      actor: "system",
      app: "api",
      step: 1,
      dbTables: ["calculations"],
      linkToFlow: "calculation",
    },
    {
      id: "ep-review",
      label: { lo: "ກວດສອບ ແລະ ອະນຸມັດຄຳຂໍ", en: "Review & Approve Request" },
      description: {
        lo: "ຜູ້ອະນຸມັດປ່ຽນສະຖານະ pending_review → pending_permit (ຫຼື rejected/cancelled) — ປະຕິເສດ/ຍົກເລີກ ຈະ sync ປິດ workflow ຂອງ calc ຄືນ",
        en: "An approver moves pending_review → pending_permit (or rejected/cancelled) — rejection/cancellation syncs the calc workflow closed.",
      },
      actor: "director",
      app: "admin",
      step: 2,
      pageRoute: "/e-permit",
      apiEndpoints: ["PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests", "calculations"],
      gates: [
        {
          lo: "TaxRIS ຕ້ອງ paid ກ່ອນອະນຸມັດເປັນ pending_permit — ບໍ່ດັ່ງນັ້ນ 409",
          en: "TaxRIS must be paid before approving to pending_permit — otherwise 409",
        },
        {
          lo: "ປ່ຽນສະຖານະໄດ້ສະເພາະ pending_review → pending_permit/rejected/cancelled (canTransitionPermitStatus)",
          en: "Only pending_review → pending_permit/rejected/cancelled is allowed (canTransitionPermitStatus)",
        },
        {
          lo: "ສະເພາະຜູ້ມີສິດອະນຸມັດ (requireAuth + requireApprover)",
          en: "Approver roles only (requireAuth + requireApprover)",
        },
      ],
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "pending_review").length,
        label: { lo: "ຄຳຂໍລໍຖ້າກວດ", en: "permits pending review" },
      },
    },
    {
      id: "ep-upload-signed",
      label: { lo: "ອັບໂຫຼດໃບເຊັນ + ປະທັບຕາ", en: "Upload Wet-Signed Certificate" },
      description: {
        lo: "ອັບໂຫຼດ scan ໃບຢັ້ງຢືນທີ່ເຊັນ ແລະ ປະທັບຕາແລ້ວ (signed_document jsonb) — ເປັນເງື່ອນໄຂບັງຄັບກ່ອນອອກໃບຢັ້ງຢືນ ຈົນກວ່າ E-Signature ຈະມາແທນ",
        en: "Uploads the signed + stamped certificate scan (signed_document jsonb) — a hard prerequisite for issuance until E-Signature integration ships.",
      },
      actor: "officer",
      app: "admin",
      step: 3,
      pageRoute: "/e-permit",
      apiEndpoints: [
        "POST /api/permits/:id/signed-document",
        "DELETE /api/permits/:id/signed-document",
      ],
      dbTables: ["permit_requests"],
      gates: [
        {
          lo: "ອັບໂຫຼດໄດ້ສະເພາະຊ່ວງ pending_review ຫຼື pending_permit — ບໍ່ດັ່ງນັ້ນ 409 permit_not_in_upload_window",
          en: "Upload window is pending_review or pending_permit only — otherwise 409 permit_not_in_upload_window",
        },
        {
          lo: "ຮັບສະເພາະ PDF, PNG, JPG, WebP (invalid_mime)",
          en: "PDF, PNG, JPG, WebP only (invalid_mime)",
        },
      ],
    },
    {
      id: "ep-issue",
      label: { lo: "ອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ", en: "Issue Movement Certificate" },
      description: {
        lo: "ອອກໃບຢັ້ງຢືນ: permit → in_transit, ບັນທຶກ permit_date ແລະ ອອກເລກທີ movement_cert_number ອັດຕະໂນມັດ (generateNextMovementPermitNumber)",
        en: "Issues the certificate: permit → in_transit, stamps permit_date and assigns movement_cert_number (generateNextMovementPermitNumber).",
      },
      actor: "director",
      app: "admin",
      step: 4,
      pageRoute: "/e-permit",
      apiEndpoints: ["POST /api/permits/:id/issue"],
      dbTables: ["permit_requests"],
      gates: [
        {
          lo: "ຕ້ອງມີ signed_document ກ່ອນ — ບໍ່ດັ່ງນັ້ນ 400 missing_signed_document",
          en: "signed_document is required — otherwise 400 missing_signed_document",
        },
        {
          lo: "TaxRIS ຕ້ອງ paid (ກວດຊ້ຳ defense-in-depth) — ບໍ່ດັ່ງນັ້ນ 409",
          en: "TaxRIS must be paid (re-checked, defense-in-depth) — otherwise 409",
        },
        {
          lo: "permit ຕ້ອງຢູ່ pending_permit ເທົ່ານັ້ນ (in_transit ຊ້ຳ = idempotent)",
          en: "Permit must be pending_permit (repeat call on in_transit is idempotent)",
        },
        {
          lo: "ສະເພາະຜູ້ມີສິດອະນຸມັດ (requireAuth + requireApprover)",
          en: "Approver roles only (requireAuth + requireApprover)",
        },
      ],
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "pending_permit").length,
        label: { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ", en: "awaiting issuance" },
      },
    },
    {
      id: "ep-seed-manifest",
      label: { lo: "Seed ໃບກຳກັບ + ປິດ workflow", en: "Seed Manifest + Close Workflow" },
      description: {
        lo: "ຫຼັງອອກໃບ: seed transport_manifests MNF-<permitId> (idempotent, ON CONFLICT DO NOTHING) ແລະ completeCalculationAfterPermitIssue ປັບ calc → approved ພ້ອມບັນທຶກ sales_declarations ອັດຕະໂນມັດ",
        en: "After issuance: seeds transport_manifests row MNF-<permitId> (idempotent, ON CONFLICT DO NOTHING) and completeCalculationAfterPermitIssue sets the calc → approved, auto-recording the sales declaration.",
      },
      actor: "system",
      app: "api",
      step: 5,
      dbTables: ["transport_manifests", "calculations", "sales_declarations"],
      linkToFlow: "transport",
    },
    {
      id: "ep-document",
      label: { lo: "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ (ເອກະສານ)", en: "Movement Certificate Document" },
      description: {
        lo: "ໜ້າເອກະສານ (/e-permit/<id>/document) ດຶງ permit + ຂໍ້ມູນສົ່ງອອກຈາກ calculation ມາປະກອບໃບຢັ້ງຢືນ — ພິມ/ດາວໂຫຼດ PDF ໄດ້",
        en: "The document page (/e-permit/<id>/document) binds the permit plus export fields from the calculation into the certificate — printable / PDF download.",
      },
      actor: "officer",
      app: "admin",
      step: 6,
      apiEndpoints: [
        "GET /api/permits/:id",
        "GET /api/calculations/:id",
        "GET /api/movement-requests/:id",
      ],
      dbTables: ["permit_requests", "calculations"],
    },
  ],
  edges: [
    {
      source: "ep-candidates",
      target: "ep-create",
      label: {
        lo: "calc (pending_permit + taxris_status=paid) ຖືກເລືອກ ໄປສ້າງຄຳຂໍ",
        en: "A paid pending_permit calc is picked to create the request",
      },
      kind: "data",
    },
    {
      source: "ep-create",
      target: "ep-sync-calc",
      label: {
        lo: "ສ້າງຄຳຂໍແລ້ວ → ສະຖານະ calc ຖືກປັບ ໄປ pending_permit ອັດຕະໂນມັດ",
        en: "Request created → calc auto-advanced to pending_permit",
      },
      kind: "trigger",
    },
    {
      source: "ep-create",
      target: "ep-review",
      label: {
        lo: "ຄຳຂໍ (status=pending_review) ຖືກສົ່ງ ໄປຄິວກວດສອບ",
        en: "The request (status=pending_review) enters the review queue",
      },
      kind: "data",
    },
    {
      source: "ep-review",
      target: "ep-sync-calc",
      label: {
        lo: "ອະນຸມັດແລ້ວ → workflow ຂອງ calc ຖືກ sync ໄປ pending_permit ອີກຄັ້ງ",
        en: "Approved → the calc workflow is re-synced to pending_permit",
      },
      kind: "trigger",
    },
    {
      source: "ep-review",
      target: "ep-upload-signed",
      label: {
        lo: "permit → pending_permit — ລໍຖ້າໃບເຊັນສົດກ່ອນອອກໃບ",
        en: "Permit → pending_permit — awaiting the wet-signed scan before issuance",
      },
      kind: "status",
    },
    {
      source: "ep-upload-signed",
      target: "ep-issue",
      label: {
        lo: "signed_document ຖືກບັນທຶກ ໃສ່ permit_requests — ປົດລັອກການອອກໃບ",
        en: "signed_document saved on permit_requests — unlocks issuance",
      },
      kind: "data",
    },
    {
      source: "ep-issue",
      target: "ep-seed-manifest",
      label: {
        lo: "ອອກໃບແລ້ວ → MNF-<id> + sales_declarations ຖືກສ້າງ ອັດຕະໂນມັດ",
        en: "Issued → MNF-<id> manifest + sales declaration auto-created",
      },
      kind: "trigger",
    },
    {
      source: "ep-issue",
      target: "ep-document",
      label: {
        lo: "permit (movement_cert_number) + calculation ຖືກສະແດງ ເປັນເອກະສານໃບຢັ້ງຢືນ",
        en: "Permit (movement_cert_number) + calculation render as the certificate document",
      },
      kind: "data",
    },
  ],
};
