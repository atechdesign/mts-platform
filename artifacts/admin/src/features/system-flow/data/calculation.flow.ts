// ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ + OCR — upload sales notice → AI extract → 5-step
// approval workflow (RC_WORKFLOW_STEPS) → complete → printable document.
// Every endpoint/table/status verified against mts-api-v3:
//   routes/calculations.ts (POST :921, PATCH :1129, /complete :1404,
//   signed-document :1525, commitment-notice :1662),
//   routes/calculations-workflow.ts (CalculationStatus :118),
//   routes/ai-ocr-extract.ts (:124), routes/taxris-sandbox.ts (:513)
// and admin src/lib/approvalWorkflowData.ts (RC_WORKFLOW_STEPS :63).

import type { FlowDefinition } from "../types";

export const calculationFlow: FlowDefinition = {
  id: "calculation",
  title: {
    lo: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ + OCR",
    en: "Resource Calculation, OCR & Approval",
  },
  description: {
    lo: "ອັບໂຫຼດໜັງສືແຈ້ງການຈຳໜ່າຍ → AI ສະກັດຂໍ້ມູນ → workflow 5 ຂັ້ນ (ຮັບໜັງສື → ກວດສອບ → ອອກໜັງສື → ມອບພັນທະ) → ປິດສຳເລັດ → ເອກະສານສິ່ງພິມ",
    en: "Upload the mineral sales notice → AI extraction → 5-step workflow (receive → review → issue notice → obligation) → complete → printable document.",
  },
  category: "module",
  lanes: ["company", "officer", "director", "system"],
  nodes: [
    {
      id: "cal-notice",
      label: {
        lo: "ສົ່ງຂໍ້ມູນເຂົ້າລະບົບ (ໜັງສືແຈ້ງການຈຳໜ່າຍ)",
        en: "Submit the Mineral Sales Notice",
      },
      description: {
        lo: "ຂັ້ນ 1/5 — ຕາງໜ້າບໍລິສັດ (ຜູ້ຍື່ນຄຳຮ້ອງ) ນຳສົ່ງໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ເຂົ້າລະບົບເພື່ອເລີ່ມການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
        en: "Step 1/5 — the company representative (applicant) submits the mineral sales notice that starts the royalty calculation.",
      },
      actor: "company",
      app: "admin",
      step: 0,
    },
    {
      id: "cal-ocr",
      label: { lo: "AI OCR ສະກັດຂໍ້ມູນຈາກໜັງສື", en: "AI OCR Extraction" },
      description: {
        lo: "OpenAI ອ່ານຂໍ້ຄວາມ OCR (ລາວ+ອັງກິດ) ແລ້ວສະກັດ documentNumber, contractNumber, mineralType, quantity, origin/destination, exportCheckpoint, hsCode, batchNumber ພ້ອມ confidence ຕໍ່ field",
        en: "OpenAI reads the OCR text (Lao + English) and extracts documentNumber, contractNumber, mineralType, quantity, origin/destination, exportCheckpoint, hsCode, batchNumber with per-field confidence.",
      },
      actor: "system",
      app: "api",
      step: 1,
      apiEndpoints: ["POST /api/ai/ocr-extract"],
    },
    {
      id: "cal-create",
      label: { lo: "ສ້າງການຄິດໄລ່ (ຟອມ prefill)", en: "Create Calculation (prefilled form)" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ກວດຄືນຂໍ້ມູນທີ່ AI prefill ແລ້ວບັນທຶກ — ຂໍ້ມູນຂົນສົ່ງເກັບໃນ transport_prefill (jsonb) + ຖັນ origin_village / origin_district / origin_province / export_checkpoint ແບບ denormalized",
        en: "The officer reviews the AI-prefilled values and saves — transport data lands in transport_prefill (jsonb) plus denormalized origin_village / origin_district / origin_province / export_checkpoint columns.",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      pageRoute: "/resource-calculation/create",
      apiEndpoints: ["POST /api/calculations"],
      dbTables: ["calculations"],
    },
    {
      id: "cal-step2",
      label: { lo: "ຮັບ ແລະ ບັນທຶກໜັງສື", en: "Receive & Register the Notice" },
      description: {
        lo: "ຂັ້ນ 2/5 — ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ ຮັບໜັງສື ແລະ ບັນທຶກເຂົ້າລະບົບ — ອັບເດດ workflow_steps ຜ່ານ PATCH",
        en: "Step 2/5 — the import-export unit head receives and registers the notice — workflow_steps updated via PATCH.",
      },
      actor: "officer",
      app: "admin",
      step: 3,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending").length,
        label: { lo: "ລໍຖ້າຮັບ/ກວດສອບ", en: "pending review" },
        thresholds: { warnAt: 5, criticalAt: 15 },
      },
    },
    {
      id: "cal-step3",
      label: { lo: "ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ", en: "Review & Forward for Approval" },
      description: {
        lo: "ຂັ້ນ 3/5 — ຫົວໜ້າພະແນກ ກວດສອບຄວາມຖືກຕ້ອງຂອງການຄິດໄລ່ ແລ້ວສົ່ງຕໍ່ໃຫ້ຫົວໜ້າກົມອະນຸມັດ",
        en: "Step 3/5 — the division head verifies the calculation and forwards it to the department director for approval.",
      },
      actor: "officer",
      app: "admin",
      step: 4,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
    },
    {
      id: "cal-step4",
      label: { lo: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ", en: "Issue the Sales Notice" },
      description: {
        lo: "ຂັ້ນ 4/5 — ຫົວໜ້າກົມ ອອກໜັງສືແຈ້ງຈຳໜ່າຍ — ຕ້ອງອັບໂຫຼດໃບເຊັນ+ປະທັບຕາ ໃສ່ step ກ່ອນປິດຂັ້ນນີ້",
        en: "Step 4/5 — the department director issues the sales notice — the wet-signed document must be uploaded to the step before it can be completed.",
      },
      actor: "director",
      app: "admin",
      step: 5,
      pageRoute: "/resource-calculation",
      apiEndpoints: [
        "PATCH /api/calculations/:id",
        "POST /api/calculations/:id/steps/:stepIndex/signed-document",
      ],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "ບໍ່ມີ signed_document → server ປະຕິເສດ 400 missing_signed_document",
          en: "No signed_document → server rejects with 400 missing_signed_document",
        },
      ],
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_director").length,
        label: { lo: "ລໍຖ້າຫົວໜ້າກົມ", en: "awaiting director" },
        thresholds: { warnAt: 5, criticalAt: 15 },
      },
    },
    {
      id: "cal-taxris",
      kind: "external",
      label: { lo: "ສ້າງໜີ້ TaxRIS ແລະ ລໍຖ້າຊຳລະ", en: "TaxRIS Debt & Payment Wait" },
      description: {
        lo: "ໜີ້ພາສີຖືກສ້າງໃນ TaxRIS sandbox — ບໍລິສັດຊຳລະແລ້ວຈຶ່ງໄດ້ໃບແຈ້ງມອບ; ເຈົ້າໜ້າທີ່ບັນທຶກ taxris_status=paid ໃສ່ການຄິດໄລ່ຜ່ານ UI",
        en: "The tax debt is created in the TaxRIS sandbox — once the company pays, the commitment notice is issued; officers record taxris_status=paid on the calculation via the UI.",
      },
      actor: "external",
      lane: "system",
      app: "api",
      step: 6,
      apiEndpoints: ["POST /api/taxris-sandbox/calculations/:id/create-debt"],
      dbTables: ["taxris_sandbox_debts"],
      linkToFlow: "payment",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_payment").length,
        label: { lo: "ລໍຖ້າຊຳລະ", en: "awaiting payment" },
        thresholds: { warnAt: 5, criticalAt: 15 },
      },
    },
    {
      id: "cal-step5",
      label: { lo: "ອອກໃບຢັ້ງຢືນການມອບພັນທະ", en: "Issue the Obligation Certificate" },
      description: {
        lo: "ຂັ້ນ 5/5 — ຫົວໜ້າກົມ ອອກໃບຢັ້ງຢືນການມອບພັນທະ — ຕ້ອງມີໃບແຈ້ງມອບຈາກ TaxRIS ອັບໂຫຼດໃສ່ step ກ່ອນ",
        en: "Step 5/5 — the department director issues the obligation certificate — the TaxRIS commitment notice must be uploaded to the step first.",
      },
      actor: "director",
      app: "admin",
      step: 7,
      pageRoute: "/resource-calculation",
      apiEndpoints: [
        "PATCH /api/calculations/:id",
      ],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "ບໍ່ມີ TaxRIS paid/ref → ຍັງອອກໃບຢັ້ງຢືນບໍ່ໄດ້",
          en: "No TaxRIS paid/ref → obligation certificate cannot be issued yet",
        },
      ],
      liveStat: {
        source: "calculations",
        count: (rows) =>
          rows.filter((r) => r.status === "pending_commitment_approval").length,
        label: { lo: "ລໍຖ້າມອບພັນທະ", en: "awaiting obligation step" },
        thresholds: { warnAt: 5, criticalAt: 15 },
      },
    },
    {
      id: "cal-complete",
      label: { lo: "ປິດສຳເລັດການຄິດໄລ່ (approved)", en: "Complete the Calculation" },
      description: {
        lo: "ຜູ້ອະນຸມັດກົດສຳເລັດ — server ປິດ step ສຸດທ້າຍ ແລະ ຕັ້ງ status=approved; ກວດເພດານແຜນຈຳໜ່າຍ (assertCalcWithinSalesPlan) ກ່ອນທຸກຄັ້ງ",
        en: "An approver completes the record — the server closes the final step and sets status=approved, after checking the sales-plan ceiling (assertCalcWithinSalesPlan).",
      },
      actor: "director",
      app: "admin",
      step: 8,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["POST /api/calculations/:id/complete"],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "status ຕ້ອງເປັນ pending_permit — ບໍ່ດັ່ງນັ້ນ 409",
          en: "Status must be pending_permit — otherwise 409",
        },
        {
          lo: "Σ(ປະລິມານ calc approved) ເກີນແຜນຈຳໜ່າຍ → 400 QUOTA_OVERFLOW",
          en: "Σ(approved calc qty) exceeding the sales plan → 400 QUOTA_OVERFLOW",
        },
        {
          lo: "ຂັ້ນສຸດທ້າຍຕ້ອງມີ signed_document + ໃບແຈ້ງມອບ ກ່ອນປິດ",
          en: "The final step needs its signed document + commitment notice before closing",
        },
      ],
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_permit").length,
        label: { lo: "ລໍຖ້າປິດສຳເລັດ", en: "awaiting completion" },
        thresholds: { warnAt: 5, criticalAt: 15 },
      },
    },
    {
      id: "cal-declaration",
      label: { lo: "ບັນທຶກແຈ້ງຈຳໜ່າຍອັດຕະໂນມັດ", en: "Auto Sales Declaration" },
      description: {
        lo: "ເມື່ອ calc ກາຍເປັນ approved — ລະບົບ insert sales_declarations (shipment_id=CALC-<id>) ອັດຕະໂນມັດ ເພື່ອເພີ່ມຍອດແຈ້ງຈຳໜ່າຍ ແລະ ຫຼຸດຄົງເຫຼືອໃນ /quota-management",
        en: "When the calc turns approved, the system auto-inserts sales_declarations (shipment_id=CALC-<id>) — raising declared utilization and lowering the remaining quota on /quota-management.",
      },
      actor: "system",
      app: "api",
      step: 9,
      apiEndpoints: ["GET /api/quota-summary"],
      dbTables: ["sales_declarations"],
      linkToFlow: "stock",
    },
    {
      id: "cal-document",
      label: { lo: "ເອກະສານສິ່ງພິມການຄິດໄລ່", en: "Printable Calculation Document" },
      description: {
        lo: "ການຄິດໄລ່ approved ເປີດເປັນເອກະສານສິ່ງພິມ (ໜ້າ /resource-calculation/:id/document) — ໃຊ້ພິມ/ເກັບເຂົ້າແຟ້ມທາງການ",
        en: "The approved calculation opens as a printable document (the /resource-calculation/:id/document page) for printing and official filing.",
      },
      actor: "officer",
      app: "admin",
      step: 9,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["GET /api/calculations/:id"],
      dbTables: ["calculations"],
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "approved").length,
        label: { lo: "ອະນຸມັດແລ້ວ", en: "approved" },
      },
    },
  ],
  edges: [
    {
      source: "cal-notice",
      target: "cal-ocr",
      label: {
        lo: "ຂໍ້ຄວາມ OCR ຈາກໜັງສືແຈ້ງຈຳໜ່າຍ ຖືກສົ່ງໄປ POST /api/ai/ocr-extract",
        en: "OCR text from the sales notice is sent to POST /api/ai/ocr-extract",
      },
      kind: "data",
    },
    {
      source: "cal-ocr",
      target: "cal-create",
      label: {
        lo: "documentNumber, mineralType, quantity, origin/destination ຖືກ prefill ໄປໃສ່ຟອມສ້າງ",
        en: "documentNumber, mineralType, quantity, origin/destination are prefilled into the create form",
      },
      kind: "data",
    },
    {
      source: "cal-create",
      target: "cal-step2",
      label: {
        lo: "ການຄິດໄລ່ໃໝ່ + transport_prefill ຖືກບັນທຶກໄປເຂົ້າຄິວ workflow 5 ຂັ້ນ",
        en: "The new calculation + transport_prefill is saved into the 5-step workflow queue",
      },
      kind: "data",
    },
    {
      source: "cal-step2",
      target: "cal-step3",
      label: {
        lo: "ຂັ້ນຮັບໜັງສື completed → workflow_steps ຖືກອັບເດດໄປຂັ້ນກວດສອບ",
        en: "Receive step completed → workflow_steps advances to the review step",
      },
      kind: "status",
    },
    {
      source: "cal-step3",
      target: "cal-step4",
      label: {
        lo: "status ຖືກປ່ຽນໄປ pending_director ເພື່ອລໍຖ້າຫົວໜ້າກົມ",
        en: "Status moves to pending_director awaiting the department director",
      },
      kind: "status",
    },
    {
      source: "cal-step4",
      target: "cal-taxris",
      label: {
        lo: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍແລ້ວ → ໜີ້ພາສີຖືກສ້າງໄປ TaxRIS (status=pending_payment)",
        en: "Sales notice issued → the tax debt is created in TaxRIS (status=pending_payment)",
      },
      kind: "trigger",
    },
    {
      source: "cal-taxris",
      target: "cal-step5",
      label: {
        lo: "ຊຳລະແລ້ວ → ໃບແຈ້ງມອບ ຖືກອັບໂຫຼດໄປຂັ້ນມອບພັນທະ (pending_commitment_approval)",
        en: "Paid → the commitment notice is uploaded to the obligation step (pending_commitment_approval)",
      },
      kind: "status",
    },
    {
      source: "cal-step5",
      target: "cal-complete",
      label: {
        lo: "ມອບພັນທະສຳເລັດ → status ຖືກປ່ຽນໄປ pending_permit ລໍຖ້າປິດສຳເລັດ",
        en: "Obligation step done → status moves to pending_permit awaiting completion",
      },
      kind: "status",
    },
    {
      source: "cal-complete",
      target: "cal-declaration",
      label: {
        lo: "status=approved → sales_declarations (shipment_id=CALC-<id>) ຖືກບັນທຶກໄປບັນຊີໂຄຕ້າອັດຕະໂນມັດ",
        en: "status=approved → sales_declarations (shipment_id=CALC-<id>) auto-recorded into the quota ledger",
      },
      kind: "trigger",
    },
    {
      source: "cal-complete",
      target: "cal-document",
      label: {
        lo: "ການຄິດໄລ່ approved ຖືກສ້າງໄປເປັນເອກະສານສິ່ງພິມ",
        en: "The approved calculation is rendered as the printable document",
      },
      kind: "data",
    },
  ],
};
