// ການຕັດສະຕັອກໂຄຕ້າ — THE deduction map. "ຕັດສະຕັອກ" ບໍ່ແມ່ນເຫດການດຽວ
// ແຕ່ເປັນ 3 ບັນຊີແຍກກັນ:
//   (1) sales_declarations — auto-insert ເມື່ອ calc → approved (3 ຈຸດ trigger
//       ໃນ calculations.ts PATCH/:id, POST/:id/complete ແລະ permits.ts POST/:id/issue)
//       + lazy backfill ໃນ GET /api/quota-summary
//   (2) quota_plans.quantity_consumed/remaining — refreshPlanBalance() ຄິດໃໝ່
//       ທຸກ CRUD ຂອງ quota_sales + ບັນທຶກ quota_consumption_log
//   (3) transport_manifests MNF-<permitId> — seed ຕອນອອກ permit; ຖັນ T ໃນ
//       /quota-summary ນັບຈາກ permit_requests (shouldCountTransport)
// Every endpoint/table/status verified against mts-api-v3
// (quotas.controller.ts, calculations.ts, permits.ts, stockpiles.ts,
// mineral-ledger.ts, transport-data.ts, config.ts).

import type { FlowDefinition } from "../types";

export const stockFlow: FlowDefinition = {
  id: "stock",
  title: {
    lo: "ການຕັດສະຕັອກໂຄຕ້າ ແລະ ບັນຊີແຮ່",
    en: "Quota Stock Deduction & Inventory",
  },
  description: {
    lo: "3 ບັນຊີຕັດສະຕັອກ: ແຈ້ງຈຳໜ່າຍອັດຕະໂນມັດ (calc approved), ຍອດຄົງເຫຼືອແຜນໂຄຕ້າ (quota_sales CRUD), ຍອດເຄື່ອນຍ້າຍ (permit issue) — ບວກບັນຊີແຮ່ ແລະ ລານພັກແຮ່",
    en: "The 3 deduction ledgers: auto sales declarations on calc approval, quota plan balance on quota_sales CRUD, transport count on permit issue — plus the mineral ledger and stockyard inventories.",
  },
  category: "module",
  lanes: ["officer", "director", "system"],
  nodes: [
    {
      id: "st-sales-crud",
      label: { lo: "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ", en: "Quota & Sales Management" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ ບັນທຶກ/ແກ້ໄຂ/ລຶບ ແຜນຈຳໜ່າຍ (quota_sales) — ທຸກການຂຽນແມ່ນຈຸດເລີ່ມຂອງບັນຊີທີ 2: ຍອດຄົງເຫຼືອແຜນໂຄຕ້າ",
        en: "Officers create/update/delete sales-plan rows (quota_sales) — every write kicks off ledger #2: the quota plan balance.",
      },
      actor: "officer",
      app: "admin",
      step: 0,
      pageRoute: "/quota-management",
      apiEndpoints: [
        "POST /api/quota-sales",
        "PUT /api/quota-sales/:id",
        "DELETE /api/quota-sales/:id",
      ],
      dbTables: ["quota_sales", "quota_plans"],
      gates: [
        {
          lo: "validateQuotaCapacity: qty_total ລວມຕ້ອງບໍ່ເກີນ plan_amount — ຖ້າເກີນ → 409 QUOTA_OVERFLOW",
          en: "validateQuotaCapacity: total qty_total must not exceed plan_amount — otherwise 409 QUOTA_OVERFLOW.",
        },
      ],
    },
    {
      id: "st-legacy-deduct",
      kind: "status",
      label: { lo: "⚠ ຕັດໂຄຕ້າແບບເກົ່າ (ບໍ່ໄດ້ໃຊ້)", en: "⚠ Legacy Quota Deduct (unused)" },
      description: {
        lo: "POST /api/quotas/:id/deduct ຍັງມີຢູ່ໃນ API ແຕ່ບໍ່ມີ frontend ໃດເອີ້ນ — insert ແຖວ quota_sales (decision_no DEDUCT-<ts>) ໂດຍບໍ່ຜ່ານ validateQuotaCapacity, ບໍ່ refreshPlanBalance ແລະ ບໍ່ລົງ quota_consumption_log",
        en: "POST /api/quotas/:id/deduct still exists but has no frontend caller — inserts a quota_sales row (decision_no DEDUCT-<ts>) bypassing validateQuotaCapacity, refreshPlanBalance and the consumption log.",
      },
      actor: "system",
      app: "api",
      step: 0,
      apiEndpoints: ["POST /api/quotas/:id/deduct"],
      dbTables: ["quota_plans", "quota_sales"],
      color: "#94a3b8",
    },
    {
      id: "st-balance",
      label: { lo: "ຄິດຍອດແຜນໂຄຕ້າໃໝ່ (ບັນຊີ 2)", en: "Recompute Plan Balance (Ledger 2)" },
      description: {
        lo: "refreshPlanBalance() ແລ່ນຫຼັງທຸກ CRUD: ລວມ qty_total ຂອງ quota_sales ໃນແຜນ → ອັບເດດ quantity_consumed / quantity_remaining ໃນ quota_plans; ຖ້າໃຊ້ຄົບ plan_amount → status ປ່ຽນເປັນ exhausted ອັດຕະໂນມັດ",
        en: "refreshPlanBalance() runs after every CRUD: sums the plan's quota_sales qty_total → updates quota_plans quantity_consumed / quantity_remaining; when consumption reaches plan_amount the status flips to exhausted automatically.",
      },
      actor: "system",
      app: "api",
      step: 1,
      dbTables: ["quota_plans"],
    },
    {
      id: "st-calc-approved",
      label: { lo: "ການຄິດໄລ່ → approved (3 ຈຸດ trigger)", en: "Calculation → approved (3 triggers)" },
      description: {
        lo: "calc ກາຍເປັນ approved ໄດ້ 3 ທາງ: PATCH /api/calculations/:id (ຂັ້ນສຸດທ້າຍຂອງ workflow), POST /api/calculations/:id/complete ແລະ ພາຍໃນ POST /api/permits/:id/issue — ທຸກທາງເອີ້ນ ensureSalesDeclarationForCalculation; ຖ້າຖອນ approved ຄືນ declaration ຖືກລຶບອອກນຳ",
        en: "A calc reaches approved via 3 paths: PATCH /api/calculations/:id (final workflow step), POST /api/calculations/:id/complete, and inside POST /api/permits/:id/issue — each calls ensureSalesDeclarationForCalculation; rolling an approved calc back deletes its declaration again.",
      },
      actor: "director",
      app: "admin",
      step: 1,
      pageRoute: "/resource-calculation",
      apiEndpoints: [
        "PATCH /api/calculations/:id",
        "POST /api/calculations/:id/complete",
      ],
      dbTables: ["calculations"],
      gates: [
        {
          lo: "assertCalcWithinSalesPlan: Σ ປະລິມານ calc approved (ບໍລິສັດ × ແຮ່ × ປີ) ຕ້ອງບໍ່ເກີນແຜນຈຳໜ່າຍ — ຖ້າເກີນ → 400 quota_overflow",
          en: "assertCalcWithinSalesPlan: total approved-calc qty (company × mineral × year) must stay within the sales plan — otherwise 400 quota_overflow.",
        },
        {
          lo: "/complete ຂັ້ນສຸດທ້າຍ ຕ້ອງມີຫຼັກຖານເຊັນ OTP ແລະ TaxRIS paid/ref",
          en: "/complete's final step requires OTP signature proof and TaxRIS paid/ref.",
        },
      ],
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "approved").length,
        label: { lo: "approved (ມີ declaration)", en: "approved (declared)" },
      },
    },
    {
      id: "st-conslog",
      label: { lo: "ບັນທຶກປະຫວັດການຕັດ", en: "Consumption Log" },
      description: {
        lo: "ທຸກການປ່ຽນຍອດ ຖືກລົງບັນຊີໃນ quota_consumption_log ພ້ອມ balance_after — action: sale_allocate, manual_adjust, sale_reverse, rollover_in, rollover_out (best-effort, ບໍ່ rollback ທຸລະກຳຫຼັກ)",
        en: "Every balance change is journaled to quota_consumption_log with balance_after — actions: sale_allocate, manual_adjust, sale_reverse, rollover_in, rollover_out (best-effort; never rolls back the parent transaction).",
      },
      actor: "system",
      app: "api",
      step: 2,
      dbTables: ["quota_consumption_log"],
    },
    {
      id: "st-declaration",
      label: { lo: "ແຈ້ງຈຳໜ່າຍອັດຕະໂນມັດ (ບັນຊີ 1)", en: "Auto Sales Declaration (Ledger 1)" },
      description: {
        lo: "ensureSalesDeclarationForCalculation ບັນທຶກແຖວ sales_declarations ໜຶ່ງແຖວຕໍ່ກຸ່ມແຮ່ — idempotent ດ້ວຍ shipment_id CALC-<calcId>[:<idx>] + ON CONFLICT DO NOTHING ຈຶ່ງເອີ້ນຊ້ຳໄດ້ໂດຍບໍ່ນັບສອງເທື່ອ",
        en: "ensureSalesDeclarationForCalculation inserts one sales_declarations row per mineral group — idempotent via shipment_id CALC-<calcId>[:<idx>] + ON CONFLICT DO NOTHING, so retries never double-count.",
      },
      actor: "system",
      app: "api",
      step: 2,
      laneOffset: 1,
      dbTables: ["sales_declarations"],
    },
    {
      id: "st-permit-issue",
      label: { lo: "ອອກໃບຢັ້ງຢືນເຄື່ອນຍ້າຍ", en: "Issue Movement Certificate" },
      description: {
        lo: "POST /api/permits/:id/issue: permit → in_transit + ອອກເລກທີໃບຢັ້ງຢືນ — ເປັນທັງຈຸດ trigger ທີ 3 ຂອງ declaration ແລະ ຈຸດ seed ໃບກຳກັບ MNF-<permitId> (ບັນຊີ 3)",
        en: "POST /api/permits/:id/issue: permit → in_transit + certificate number issued — both the 3rd declaration trigger and the seed point for manifest MNF-<permitId> (ledger 3).",
      },
      actor: "director",
      app: "admin",
      step: 3,
      pageRoute: "/e-permit",
      apiEndpoints: ["POST /api/permits/:id/issue"],
      dbTables: ["permit_requests"],
      gates: [
        {
          lo: "ຕ້ອງມີໃບເຊັນສົດ (signed_document) — ຖ້າບໍ່ມີ → 400 missing_signed_document",
          en: "Requires the wet-signed document — otherwise 400 missing_signed_document.",
        },
        {
          lo: "TaxRIS ຕ້ອງ paid (calcTaxrisIsPaid) — ຖ້າຍັງ → 409",
          en: "TaxRIS must be paid (calcTaxrisIsPaid) — otherwise 409.",
        },
      ],
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "pending_permit").length,
        label: { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ", en: "awaiting issuance" },
      },
    },
    {
      id: "st-manifest-seed",
      label: { lo: "Seed ໃບກຳກັບ MNF (ບັນຊີ 3)", en: "Seed Manifest MNF (Ledger 3)" },
      description: {
        lo: "ອອກ permit ແລ້ວ ລະບົບ insert ໃບກຳກັບ MNF-<permitId> ໃສ່ transport_manifests (ON CONFLICT (id) DO NOTHING — ກົດ /issue ຊ້ຳບໍ່ນັບສອງ); ອ່ານຄືນຜ່ານ GET /api/transport-manifests",
        en: "On permit issue the system inserts manifest MNF-<permitId> into transport_manifests (ON CONFLICT (id) DO NOTHING — a retried /issue never double-counts); read back via GET /api/transport-manifests.",
      },
      actor: "system",
      app: "api",
      step: 4,
      apiEndpoints: ["GET /api/transport-manifests"],
      dbTables: ["transport_manifests"],
      liveStat: {
        source: "permits",
        count: (rows) =>
          rows.filter((r) =>
            ["in_transit", "arrived_checkpoint", "completed", "exported"].includes(
              String(r.status),
            ),
          ).length,
        label: { lo: "permit ທີ່ອອກແລ້ວ (ມີ MNF)", en: "issued permits (seeded)" },
      },
    },
    {
      id: "st-summary",
      label: { lo: "ສະຫຼຸບໂຄຕ້າ + Lazy Backfill", en: "Quota Summary + Lazy Backfill" },
      description: {
        lo: "GET /api/quota-summary ສັງລວມທັງ 3 ບັນຊີເປັນແຖວ (ບໍລິສັດ × ແຮ່ × ປີ): annual, ແຜນຈຳໜ່າຍ, ແຈ້ງຈຳໜ່າຍ, ເຄື່ອນຍ້າຍ (T ນັບຈາກ permit_requests ສະຖານະ pending_permit→exported), ຄົງເຫຼືອ — ກ່ອນຕອບ ຈະ backfill declaration ຂອງ calc approved ເກົ່າທີ່ຍັງຂາດ",
        en: "GET /api/quota-summary folds all 3 ledgers into rows (company × mineral × year): annual, sales plan, declarations, transport (T counts permit_requests in pending_permit→exported), remaining — and backfills missing declarations for older approved calcs before responding.",
      },
      actor: "system",
      app: "api",
      step: 5,
      apiEndpoints: ["GET /api/quota-summary"],
      dbTables: [
        "quota_plans",
        "quota_sales",
        "calculations",
        "permit_requests",
        "sales_declarations",
      ],
    },
    {
      id: "st-manifest-page",
      label: { lo: "ອອກໃບກຳກັບການຂົນສົ່ງ", en: "Transport Manifest (QR)" },
      description: {
        lo: "ໜ້າໃບກຳກັບສ້າງລາຍການຈາກ permit ທີ່ອອກແລ້ວ — ⚠ ເກັບ list ຂອງຕົນຊ້ຳໃນ system_config key transport_manifest_page (dual storage ກັບຕາຕະລາງ transport_manifests) ເຊິ່ງ /quota-management ໃຊ້ນັບລົດຕົ້ນທາງ/ປາຍທາງ",
        en: "The manifest page builds its list from issued permits — ⚠ it also persists its own list in the system_config key transport_manifest_page (dual storage beside the transport_manifests table), which /quota-management reads for origin/destination truck counts.",
      },
      actor: "officer",
      app: "admin",
      step: 5,
      pageRoute: "/transport-manifest",
      apiEndpoints: [
        "GET /api/permits",
        "GET /api/system-config/:key",
      ],
      dbTables: ["permit_requests", "system_config"],
    },
    {
      id: "st-ledger",
      label: { lo: "ບັນຊີແຮ່ທາດ", en: "Mineral Ledger" },
      description: {
        lo: "ບັນຊີ ເຂົ້າ/ອອກ ຂອງແຮ່ (qty_in / qty_out) + ການຈອງ — summary ສະແດງ stock ຢັ້ງຢືນແລ້ວ, in transit, reserved ແລະ quotaBalance ທີ່ດຶງຈາກ quota_plans (plan_amount − quantity_consumed ຂອງແຜນ active ປີນີ້)",
        en: "Mineral in/out ledger (qty_in / qty_out) plus reservations — its summary shows verified stock, in-transit, reserved and a quotaBalance pulled from quota_plans (plan_amount − quantity_consumed of this year's active plans).",
      },
      actor: "officer",
      app: "admin",
      step: 6,
      pageRoute: "/mineral-ledger",
      apiEndpoints: [
        "GET /api/mineral-ledger",
        "GET /api/mineral-ledger/summary",
        "POST /api/mineral-ledger",
        "POST /api/mineral-ledger/:id/adjust",
      ],
      dbTables: ["mineral_ledger_transactions", "mineral_ledger_reservations", "quota_plans"],
    },
    {
      id: "st-stockyard",
      label: { lo: "ລານພັກແຮ່ທາດ", en: "Mineral Stockyard" },
      description: {
        lo: "ສະຕັອກລານພັກແຍກເປັນ zone — ທຸລະກຳ ເຂົ້າ/ອອກ ປັບ current_amount ຂອງ zone ແບບ atomic (lock FOR UPDATE) — ເປັນບັນຊີຍ່ອຍຂອງລານ ບໍ່ໄດ້ຕັດໂຄຕ້າ",
        en: "Stockyard inventory split into zones — in/out transactions adjust the zone's current_amount atomically (FOR UPDATE lock) — a yard-level sub-ledger that does not deduct quota.",
      },
      actor: "officer",
      app: "admin",
      step: 6,
      laneOffset: 1,
      pageRoute: "/stockyard",
      apiEndpoints: [
        "GET /api/stockpiles",
        "GET /api/stockpiles/:yardId/zones",
        "GET /api/stockpiles/:yardId/transactions",
        "POST /api/stockpiles/:yardId/zones/:zoneId/transactions",
      ],
      dbTables: ["stockpiles", "stockpile_zones", "stockpile_transactions"],
      gates: [
        {
          lo: "ການນຳອອກ ຕ້ອງບໍ່ເຮັດໃຫ້ current_amount ຂອງ zone ຕິດລົບ — ຖ້າເກີນ → 400",
          en: "An out-flow must not drive the zone's current_amount negative — otherwise 400.",
        },
      ],
    },
  ],
  edges: [
    // ── Ledger 2: quota plan balance ──
    {
      source: "st-sales-crud",
      target: "st-balance",
      label: {
        lo: "qty_total ຂອງ quota_sales ຖືກສັງລວມໃໝ່ໄປ quota_plans (refreshPlanBalance)",
        en: "quota_sales qty_total is re-aggregated into quota_plans (refreshPlanBalance)",
      },
      kind: "trigger",
    },
    {
      source: "st-balance",
      target: "st-conslog",
      label: {
        lo: "action sale_allocate / manual_adjust / sale_reverse ຖືກບັນທຶກໄປ quota_consumption_log",
        en: "sale_allocate / manual_adjust / sale_reverse actions are journaled to quota_consumption_log",
      },
      kind: "trigger",
    },
    {
      source: "st-balance",
      target: "st-summary",
      label: {
        lo: "quantity_remaining + status exhausted ຖືກສົ່ງໄປສະຫຼຸບໂຄຕ້າ",
        en: "quantity_remaining + exhausted status feed the quota summary",
      },
      kind: "status",
    },
    // ── Ledger 1: auto sales declarations ──
    {
      source: "st-permit-issue",
      target: "st-calc-approved",
      label: {
        lo: "POST /issue ປ່ຽນ calc ໄປ approved ອັດຕະໂນມັດ (ຈຸດ trigger ທີ 3)",
        en: "POST /issue auto-advances the calc to approved (3rd trigger point)",
      },
      kind: "trigger",
    },
    {
      source: "st-calc-approved",
      target: "st-declaration",
      label: {
        lo: "calc approved → ແຈ້ງຈຳໜ່າຍ shipment_id CALC-<id> ຖືກບັນທຶກໄປ sales_declarations",
        en: "calc approved → declaration shipment_id CALC-<id> auto-recorded into sales_declarations",
      },
      kind: "trigger",
    },
    {
      source: "st-declaration",
      target: "st-summary",
      label: {
        lo: "ຍອດ volume ຖືກນັບໄປຖັນ ແຈ້ງຈຳໜ່າຍ ແລະ ຄົງເຫຼືອ",
        en: "Declared volume counts toward the declaration and remaining columns",
      },
      kind: "data",
    },
    {
      source: "st-summary",
      target: "st-declaration",
      label: {
        lo: "ທຸກຄັ້ງທີ່ເປີດສະຫຼຸບ declaration ທີ່ຂາດ ຖືກ backfill ໄປ sales_declarations",
        en: "Each summary call lazily backfills missing declarations into sales_declarations",
      },
      kind: "trigger",
    },
    // ── Ledger 3: transport count ──
    {
      source: "st-permit-issue",
      target: "st-manifest-seed",
      label: {
        lo: "ອອກໃບຢັ້ງຢືນແລ້ວ MNF-<permitId> ຖືກ seed ໄປ transport_manifests",
        en: "On issuance MNF-<permitId> is seeded into transport_manifests",
      },
      kind: "trigger",
    },
    {
      source: "st-permit-issue",
      target: "st-summary",
      label: {
        lo: "ຍອດ permit (pending_permit → exported) ຖືກນັບໄປຖັນ ເຄື່ອນຍ້າຍ (T)",
        en: "Permit qty (pending_permit → exported) counts into the transport (T) column",
      },
      kind: "data",
    },
    {
      source: "st-permit-issue",
      target: "st-manifest-page",
      label: {
        lo: "permit ທີ່ອອກແລ້ວ ຖືກດຶງຜ່ານ GET /api/permits ໄປສ້າງລາຍການໃບກຳກັບ",
        en: "Issued permits are pulled via GET /api/permits to build the manifest list",
      },
      kind: "data",
    },
    // ── Convergence + side ledgers ──
    {
      source: "st-summary",
      target: "st-sales-crud",
      label: {
        lo: "ສະຫຼຸບ annual / ແຈ້ງຈຳໜ່າຍ / T / ຄົງເຫຼືອ ຖືກສົ່ງໄປຕາຕະລາງໜ້າຄຸ້ມຄອງໂຄຕ້າ",
        en: "Annual / declared / T / remaining roll-ups feed the quota management table",
      },
      kind: "data",
    },
    {
      source: "st-legacy-deduct",
      target: "st-summary",
      label: {
        lo: "ແຖວ quota_sales (DEDUCT-<ts>) ຖືກນັບໄປສະຫຼຸບ — ຂ້າມ guard ແລະ consumption log",
        en: "Its quota_sales row (DEDUCT-<ts>) still counts in the summary — bypassing the guard and consumption log",
      },
      kind: "data",
    },
    {
      source: "st-balance",
      target: "st-ledger",
      label: {
        lo: "plan_amount − quantity_consumed ຂອງແຜນ active ຖືກສົ່ງໄປ quotaBalance ໃນ summary ບັນຊີແຮ່",
        en: "plan_amount − quantity_consumed of active plans feeds quotaBalance in the ledger summary",
      },
      kind: "data",
    },
  ],
};
