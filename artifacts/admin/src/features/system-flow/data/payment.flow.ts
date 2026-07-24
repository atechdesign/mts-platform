// ການຊຳລະພາສີ — TaxRIS sandbox + BCEL + demo branch.
// Verified against mts-api-v3: routes/taxris-sandbox.ts (payload-preview :468,
// create-debt :513, poll-status :653, callback :748), routes/bcel.ts (scrape +
// 15-min cache), routes/taxris-demo.ts (taxris_invoices), routes/calculations.ts
// (PATCH :id, legacy commitment-notice endpoint, TaxRIS paid/ref gate),
// routes/tax-declarations.ts (CRUD on tax_declarations — useTaxDeclarations is
// API-backed now, not localStorage).
// Key nuance preserved on purpose: the TaxRIS callback updates
// taxris_sandbox_debts ONLY — calculations.taxris_status='paid' is recorded by
// the officer through the admin UI (PATCH /api/calculations/:id).

import type { FlowDefinition } from "../types";

export const paymentFlow: FlowDefinition = {
  id: "payment",
  title: { lo: "ການຊຳລະພາສີ TAXRIS / BCEL", en: "Tax Payment (TaxRIS / BCEL)" },
  description: {
    lo: "ເສັ້ນທາງຊຳລະພາສີ: ກວດ payload (ອັດຕາ BCEL ອ້າງອີງ) → ສ້າງໜີ້ໃນ TaxRIS sandbox → poll/callback → ເຈົ້າໜ້າທີ່ບັນທຶກ paid/ref → ອະນຸມັດມອບພັນທະ → ການແຈ້ງພາສີ (ມີສາຍ Demo ຄູ່ຂະໜານ)",
    en: "Tax payment path: payload preview (BCEL rate as reference) → create debt in the TaxRIS sandbox → poll/callback → officer records paid/ref → obligation approval → tax declaration (with a parallel demo branch).",
  },
  category: "module",
  lanes: ["officer", "director", "system", "external"],
  nodes: [
    {
      id: "tx-bcel",
      kind: "external",
      label: { lo: "ອັດຕາແລກປ່ຽນ BCEL", en: "BCEL FX Rate" },
      description: {
        lo: "Scrape ອັດຕາ USD/LAK (ຊື້/ຂາຍ) ຈາກໜ້າເວັບ BCEL — cache ໃນ memory 15 ນາທີ; ຖ້າດຶງໃໝ່ບໍ່ໄດ້ ໃຊ້ຄ່າ cache ເກົ່າພ້ອມ warning",
        en: "Scrapes the USD/LAK buy/sell rate from the BCEL homepage — 15-minute in-memory cache; falls back to stale cache with a warning when the fetch fails.",
      },
      actor: "external",
      app: "api",
      step: 0,
      apiEndpoints: ["GET /api/bcel/exchange-rate"],
    },
    {
      id: "tx-preview",
      label: { lo: "ກວດ Payload ກ່ອນສົ່ງ (Preview)", en: "Payload Preview" },
      description: {
        lo: "ສ້າງ payload TaxRIS ຈາກການຄິດໄລ່ (tin, company_name, document_number, hs_code, mineral_items, exchange_rate) ແລ້ວລາຍງານ ready/missingFields — exchange_rate ເຈົ້າໜ້າທີ່ປ້ອນເອງ (default 21000 ຫຼື env TAXRIS_SANDBOX_EXCHANGE_RATE)",
        en: "Builds the TaxRIS payload from the calculation (tin, company_name, document_number, hs_code, mineral_items, exchange_rate) and reports ready/missingFields — the exchange rate is officer-entered (default 21000 or env TAXRIS_SANDBOX_EXCHANGE_RATE).",
      },
      actor: "officer",
      app: "admin",
      step: 1,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["GET /api/taxris-sandbox/calculations/:id/payload-preview"],
      dbTables: ["calculations"],
    },
    {
      id: "tx-create-debt",
      label: { lo: "ສ້າງໜີ້ພາສີ (create-debt)", en: "Create Tax Debt" },
      description: {
        lo: "ສົ່ງ payload ໄປ TaxRIS sandbox ດ້ວຍ Bearer token — ຜົນຖືກ upsert ໃສ່ taxris_sandbox_debts (status PENDING / duplicate / failed / draft) ແລະ ທຸກ request/response ຖືກ log ໃສ່ taxris_api_logs",
        en: "Submits the payload to the TaxRIS sandbox with a Bearer token — the result is upserted into taxris_sandbox_debts (status PENDING / duplicate / failed / draft) and every request/response is logged to taxris_api_logs.",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      laneOffset: 0,
      pageRoute: "/resource-calculation",
      apiEndpoints: [
        "POST /api/taxris-sandbox/calculations/:id/create-debt",
        "GET /api/taxris-sandbox/calculations/:id/records",
      ],
      dbTables: ["taxris_sandbox_debts", "taxris_api_logs"],
      gates: [
        {
          lo: "payload ຕ້ອງ ready — ຖ້າຂາດ field ໄດ້ 400 + ບັນທຶກ record ເປັນ draft",
          en: "Payload must be ready — missing fields return 400 and record a draft",
        },
        {
          lo: "ຕ້ອງຕັ້ງຄ່າ TAXRIS_SANDBOX_BASE_URL + TAXRIS_SANDBOX_API_TOKEN",
          en: "TAXRIS_SANDBOX_BASE_URL + TAXRIS_SANDBOX_API_TOKEN must be configured",
        },
      ],
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_payment").length,
        label: { lo: "ລໍຖ້າຊຳລະ", en: "awaiting payment" },
      },
    },
    {
      id: "tx-demo-invoice",
      label: { lo: "Demo: ສົ່ງ Invoice", en: "Demo: Submit Invoice" },
      description: {
        lo: "ສາຍ Demo (ບໍ່ແມ່ນ sandbox ຈິງ) — ສ້າງແຖວ taxris_invoices ພ້ອມເລກຕິດຕາມ TRX-<ປີ>-<ເລກ>; ສົ່ງຊ້ຳຈະຄືນ invoice ເດີມຂອງ calculation ນັ້ນ",
        en: "Demo branch (not the real sandbox) — creates a taxris_invoices row with tracking number TRX-<year>-<id>; resubmitting returns the calculation's existing invoice.",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      laneOffset: 1,
      pageRoute: "/resource-calculation",
      apiEndpoints: [
        "POST /api/taxris/submit-invoice",
        "GET /api/taxris/status/:trackingNumber",
      ],
      dbTables: ["taxris_invoices"],
    },
    {
      id: "tx-taxris",
      kind: "external",
      label: { lo: "TaxRIS Sandbox", en: "TaxRIS Sandbox" },
      description: {
        lo: "ລະບົບພາສີພາຍນອກ — ຮັບໜີ້ທີ່ POST ມາທີ່ /api/mineral-fee/v1/create-debt ແລ້ວຄືນ ris_debt_id + bill_id; ການຊຳລະຕົວຈິງເກີດຢູ່ຝັ່ງ TaxRIS/ທະນາຄານ",
        en: "External tax system — receives the debt POSTed to /api/mineral-fee/v1/create-debt and returns ris_debt_id + bill_id; the actual payment happens on the TaxRIS/bank side.",
      },
      actor: "external",
      app: "api",
      step: 2,
      dbTables: ["taxris_sandbox_debts"],
    },
    {
      id: "tx-poll",
      label: { lo: "Poll ສະຖານະ Bill", en: "Poll Bill Status" },
      description: {
        lo: "ດຶງສະຖານະ bill ຈາກ sandbox ດ້ວຍ bill_id ແລ້ວບັນທຶກ status / paid_at / receipt_number ໃສ່ taxris_sandbox_debts — ການ poll ແຕ່ລະຄັ້ງຖືກ log (direction=polling)",
        en: "Fetches the bill status from the sandbox by bill_id and saves status / paid_at / receipt_number into taxris_sandbox_debts — every poll is logged (direction=polling).",
      },
      actor: "officer",
      app: "admin",
      step: 3,
      laneOffset: 0,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["POST /api/taxris-sandbox/records/:id/poll-status"],
      dbTables: ["taxris_sandbox_debts", "taxris_api_logs"],
      gates: [
        {
          lo: "record ຕ້ອງມີ bill_id ກ່ອນ poll (ບໍ່ມີ → 400)",
          en: "The record must already have a bill_id (otherwise 400)",
        },
      ],
    },
    {
      id: "tx-demo-pay",
      label: { lo: "Demo: ຈຳລອງການຊຳລະ", en: "Demo: Simulate Payment" },
      description: {
        lo: "ສາຍ Demo — ປ່ຽນ invoice ເປັນ paid ພ້ອມ paymentRef PAY-BCEL-<ເລກ>; ຈາກນັ້ນ UI ບັນທຶກຜົນໃສ່ການຄິດໄລ່ເອງ",
        en: "Demo branch — flips the invoice to paid with paymentRef PAY-BCEL-<n>; the UI then records the result on the calculation itself.",
      },
      actor: "officer",
      app: "admin",
      step: 3,
      laneOffset: 1,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["POST /api/taxris/simulate-payment/:trackingNumber"],
      dbTables: ["taxris_invoices"],
    },
    {
      id: "tx-callback",
      label: { lo: "Callback ຈາກ TaxRIS", en: "TaxRIS Callback" },
      description: {
        lo: "Endpoint ຮັບແຈ້ງຜົນຈາກ TaxRIS — ອັບເດດ taxris_sandbox_debts ເທົ່ານັ້ນ (status, bill_id, paid_at, receipt_number, bank_reference); ບໍ່ແຕະ calculations — ເຈົ້າໜ້າທີ່ບັນທຶກ paid ໃສ່ການຄິດໄລ່ຜ່ານ UI ຕ່າງຫາກ",
        en: "Inbound endpoint for TaxRIS notifications — updates taxris_sandbox_debts ONLY (status, bill_id, paid_at, receipt_number, bank_reference); it never touches calculations — officers record paid on the calculation via the UI separately.",
      },
      actor: "system",
      app: "api",
      step: 3,
      apiEndpoints: ["POST /api/v1/ris/update-status"],
      dbTables: ["taxris_sandbox_debts", "taxris_api_logs"],
      gates: [
        { lo: "x-api-key ຕ້ອງຖືກຕ້ອງ (ບໍ່ຖືກ → 401)", en: "x-api-key must be valid (else 401)" },
        { lo: "IP ຕົ້ນທາງຕ້ອງຢູ່ໃນ allowlist (ບໍ່ຢູ່ → 403)", en: "Source IP must be in the allowlist (else 403)" },
        {
          lo: "ຕ້ອງມີ mts_reference_id ຫຼື bill_id (ບໍ່ມີ → 400)",
          en: "mts_reference_id or bill_id is required (else 400)",
        },
      ],
    },
    {
      id: "tx-mark-paid",
      label: { lo: "ບັນທຶກຊຳລະໃສ່ການຄິດໄລ່", en: "Record Paid on Calculation" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ບັນທຶກ taxrisStatus='paid' (+ paidAt, paymentRef) ໃສ່ການຄິດໄລ່ — field calculations.taxris_status ນີ້ແມ່ນ gate ທີ່ E-Permit ກວດ (calcTaxrisIsPaid) ກ່ອນອະນຸມັດ/ອອກໃບຢັ້ງຢືນ",
        en: "The officer records taxrisStatus='paid' (+ paidAt, paymentRef) on the calculation — calculations.taxris_status is the gate E-Permit checks (calcTaxrisIsPaid) before approval/issuance.",
      },
      actor: "officer",
      app: "admin",
      step: 4,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
    },
    {
      id: "tx-confirm-payment",
      label: { lo: "ຢືນຢັນຊຳລະ TaxRIS", en: "Confirm TaxRIS Payment" },
      description: {
        lo: "ຢືນຢັນວ່າ taxris_status='paid' ແລະມີ paymentRef/barcode ແລ້ວ; flow ໃໝ່ບໍ່ຕ້ອງແນບໄຟລ໌ໃບແຈ້ງມອບ",
        en: "Confirms taxris_status='paid' with paymentRef/barcode; the new flow does not require attaching a commitment-notice file.",
      },
      actor: "officer",
      app: "admin",
      step: 5,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "ຕ້ອງມີ TaxRIS paid/ref ກ່ອນໄປຂັ້ນອອກໃບຢັ້ງຢືນ",
          en: "TaxRIS paid/ref must exist before moving to the obligation certificate step",
        },
      ],
    },
    {
      id: "tx-commitment-approve",
      label: { lo: "ອະນຸມັດຂັ້ນມອບພັນທະ", en: "Approve Obligation Step" },
      description: {
        lo: "ຫົວໜ້າອະນຸມັດຂັ້ນ ອອກໃບຢັ້ງຢືນການມອບພັນທະ ຫຼັງ TaxRIS paid/ref ຖືກບັນທຶກ; ຜ່ານແລ້ວ calc ກາຍເປັນ approved",
        en: "The director approves the obligation-certificate step after TaxRIS paid/ref is recorded; once through, the calc becomes approved.",
      },
      actor: "director",
      app: "admin",
      step: 6,
      pageRoute: "/resource-calculation",
      apiEndpoints: ["PATCH /api/calculations/:id"],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "ຕ້ອງມີ TaxRIS paid/ref ກ່ອນ",
          en: "TaxRIS paid/ref must exist first",
        },
      ],
      linkToFlow: "calculation",
      liveStat: {
        source: "calculations",
        count: (rows) =>
          rows.filter((r) => r.status === "pending_commitment_approval").length,
        label: { lo: "ລໍຖ້າອະນຸມັດມອບພັນທະ", en: "awaiting obligation approval" },
      },
    },
    {
      id: "tx-tax-declaration",
      label: { lo: "ພາສີໃນລາຍລະອຽດຂົນສົ່ງ", en: "Manifest Tax Workflow" },
      description: {
        lo: "ຂັ້ນພາສີຢູ່ໃນ detail ຂອງ /transport-manifest — ອະນຸມັດ manifest ແລ້ວ backend ສ້າງ tax_declarations ຕໍ່ລົດ, ກົມພາສີກວດ/ອະນຸມັດ, ບໍລິສັດສະແກນ QR ເພື່ອຊຳລະ ແລະ officer verify-payment ກ່ອນໄປກວດ/ຂົນສົ່ງຕໍ່",
        en: "The tax step now lives inside /transport-manifest detail: approving a manifest lets the backend create per-truck tax_declarations, customs reviews/approves it, the company scans the QR to pay, and officers verify payment before inspection/transport continues.",
      },
      actor: "officer",
      app: "admin",
      step: 7,
      pageRoute: "/transport-manifest",
      apiEndpoints: [
        "GET /api/tax-declarations",
        "POST /api/tax-declarations/:id/review",
        "POST /api/tax-declarations/:id/verify-payment",
      ],
      dbTables: ["transport_manifests", "tax_declarations"],
      linkToFlow: "transport",
    },
  ],
  edges: [
    {
      source: "tx-bcel",
      target: "tx-preview",
      label: {
        lo: "ອັດຕາ USD/LAK ຖືກໃຊ້ອ້າງອີງຄ່າ exchange_rate (ເຈົ້າໜ້າທີ່ປ້ອນເອງ)",
        en: "The USD/LAK rate informs the officer-entered exchange_rate",
      },
      kind: "data",
    },
    {
      source: "tx-preview",
      target: "tx-create-debt",
      label: {
        lo: "payload ທີ່ ready ຖືກສົ່ງໄປສ້າງໜີ້ (mts_reference_id, mineral_items, total_payable_lak)",
        en: "The ready payload is submitted to create the debt",
      },
      kind: "data",
    },
    {
      source: "tx-create-debt",
      target: "tx-taxris",
      label: {
        lo: "payload ຖືກ POST ໄປ /api/mineral-fee/v1/create-debt (Bearer token)",
        en: "Payload POSTed to /api/mineral-fee/v1/create-debt (Bearer token)",
      },
      kind: "data",
    },
    {
      source: "tx-taxris",
      target: "tx-poll",
      label: {
        lo: "ສະຖານະ bill (PAID, receipt_number) ຖືກດຶງມາບັນທຶກໃສ່ taxris_sandbox_debts",
        en: "Bill status (PAID, receipt_number) is pulled into taxris_sandbox_debts",
      },
      kind: "data",
    },
    {
      source: "tx-taxris",
      target: "tx-callback",
      label: {
        lo: "event payment.completed ຖືກສົ່ງມາທີ່ /api/v1/ris/update-status",
        en: "A payment.completed event is sent to /api/v1/ris/update-status",
      },
      kind: "trigger",
    },
    {
      source: "tx-poll",
      target: "tx-mark-paid",
      label: {
        lo: "ເຫັນ PAID ຈາກການ poll → ເຈົ້າໜ້າທີ່ບັນທຶກ paid ໃສ່ calc",
        en: "PAID seen via polling → officer records paid on the calc",
      },
      kind: "status",
    },
    {
      source: "tx-callback",
      target: "tx-mark-paid",
      label: {
        lo: "debts ປ່ຽນເປັນ paid ແລ້ວ — calc ຍັງບໍ່ປ່ຽນຈົນເຈົ້າໜ້າທີ່ບັນທຶກຜ່ານ UI",
        en: "Debts flip to paid — the calc only changes once the officer records it via the UI",
      },
      kind: "status",
    },
    {
      source: "tx-demo-invoice",
      target: "tx-demo-pay",
      label: {
        lo: "invoice TRX-… ຖືກຈຳລອງຊຳລະ → paid + PAY-BCEL-…",
        en: "Invoice TRX-… is simulated paid → paid + PAY-BCEL-…",
      },
      kind: "trigger",
    },
    {
      source: "tx-demo-pay",
      target: "tx-mark-paid",
      label: {
        lo: "ຜົນ paid (taxrisStatus, paymentRef) ຖືກບັນທຶກໃສ່ calc",
        en: "The paid result (taxrisStatus, paymentRef) is recorded on the calc",
      },
      kind: "status",
    },
    {
      source: "tx-mark-paid",
      target: "tx-confirm-payment",
      label: {
        lo: "taxris_status='paid' → ຢືນຢັນ paid/ref",
        en: "taxris_status='paid' → confirm paid/ref",
      },
      kind: "status",
    },
    {
      source: "tx-confirm-payment",
      target: "tx-commitment-approve",
      label: {
        lo: "ມີ paid/ref ແລ້ວ ຂັ້ນມອບພັນທະຈຶ່ງໄປຕໍ່ໄດ້",
        en: "With paid/ref in place the obligation step can proceed",
      },
      kind: "status",
    },
    {
      source: "tx-commitment-approve",
      target: "tx-tax-declaration",
      label: {
        lo: "calc approved → ອອກໃບຢັ້ງຢືນເຄື່ອນຍ້າຍ → ແຈ້ງພາສີຕໍ່ໃບຢັ້ງຢືນ",
        en: "Calc approved → movement certificate issued → declaration per certificate",
      },
      kind: "status",
    },
  ],
};
