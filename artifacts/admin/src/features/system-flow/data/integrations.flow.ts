// ການເຊື່ອມຕໍ່ພາຍນອກ — hub-and-spoke around the MTS API (:5001).
// Pure external services (TAXRIS, BCEL, LAOFIDA, OpenAI) are app:"api";
// spokes that ARE admin pages (LIFMIS, CMS, GPS, Weighbridge, IoT, Starlink)
// reuse moduleConfig nameLao verbatim and deep-link via pageRoute.
// Every endpoint/table verified against mts-api-v3:
//   routes/taxris-sandbox.ts, taxris-demo.ts, bcel.ts, laofida.ts,
//   ai-ocr-extract.ts, ai-chat.ts, ai-knowledge.ts, portal-lifmis.ts,
//   portal-cms-integration.ts, portal-gps.ts, portal-weighbridge.ts,
//   portal-iot.ts, portal-internet-starlink.ts, lib/laofida-scheduler.ts.
// NOTE: /api/lifmis/sync and /api/cms/sync are server-side STUBS (respond
// `stub: true`) — annotated in the node descriptions, not hidden.

import type { FlowDefinition } from "../types";

export const integrationsFlow: FlowDefinition = {
  id: "integrations",
  title: { lo: "ການເຊື່ອມຕໍ່ພາຍນອກ", en: "External Integrations" },
  description: {
    lo: "ທຸກລະບົບພາຍນອກ ເຊື່ອມເຂົ້າ-ອອກຜ່ານ MTS API :5001 ຈຸດດຽວ: TAXRIS, BCEL, LAOFIDA, OpenAI, LIFMIS, CMS, GPS, ຊິງຊັ່ງ, IoT, Starlink",
    en: "Every external system connects through the single MTS API hub (:5001): TAXRIS, BCEL, LAOFIDA, OpenAI, LIFMIS, CMS, GPS, weighbridge, IoT, Starlink.",
  },
  category: "module",
  lanes: ["system", "external", "officer"],
  nodes: [
    {
      id: "ix-hub",
      label: { lo: "MTS API :5001", en: "MTS API :5001" },
      description: {
        lo: "ສູນກາງການເຊື່ອມຕໍ່ — Express 5 + Drizzle, ທຸກ router ຖືກ mount ໃຕ້ /api; ການເຊື່ອມພາຍນອກທັງ inbound (callback, ອຸປະກອນສົ່ງຂໍ້ມູນເຂົ້າ) ແລະ outbound (ສ້າງໜີ້, scrape, cron sync) ຜ່ານຈຸດນີ້ໝົດ",
        en: "Integration hub — Express 5 + Drizzle; every router mounts under /api. All inbound (callbacks, device pushes) and outbound (debt creation, scraping, cron syncs) traffic passes through here.",
      },
      actor: "system",
      app: "api",
      step: 2,
    },
    {
      id: "ix-taxris-sandbox",
      kind: "external",
      label: { lo: "TAXRIS Sandbox (ໜີ້ພາສີ)", en: "TAXRIS Sandbox (Tax Debt)" },
      description: {
        lo: "Outbound: ສ້າງໜີ້ພາສີດ້ວຍ Bearer token (TAXRIS_SANDBOX_BASE_URL) ແລະ poll ສະຖານະບິນ. Inbound: callback POST /api/v1/ris/update-status ອັບເດດ taxris_sandbox_debts ເທົ່ານັ້ນ — calculations.taxris_status='paid' ແມ່ນເຈົ້າໜ້າທີ່ບັນທຶກຜ່ານ UI (PATCH /api/calculations/:id)",
        en: "Outbound: creates the tax debt with a Bearer token and polls bill status. Inbound: the POST /api/v1/ris/update-status callback updates taxris_sandbox_debts only — calculations.taxris_status='paid' is recorded by officers via the UI (PATCH /api/calculations/:id).",
      },
      actor: "external",
      app: "api",
      step: 0,
      laneOffset: 0,
      apiEndpoints: [
        "POST /api/taxris-sandbox/calculations/:id/create-debt",
        "POST /api/taxris-sandbox/records/:id/poll-status",
        "GET /api/taxris-sandbox/calculations/:id/payload-preview",
        "POST /api/v1/ris/update-status (callback)",
      ],
      dbTables: ["taxris_sandbox_debts", "taxris_api_logs"],
      gates: [
        {
          lo: "Callback ຕ້ອງມີ x-api-key ກົງກັບ TAXRIS_MTS_API_KEY (401 ຖ້າຜິດ)",
          en: "Callback requires x-api-key matching TAXRIS_MTS_API_KEY (401 otherwise)",
        },
        {
          lo: "Source IP ຕ້ອງຢູ່ໃນ TAXRIS_CALLBACK_ALLOWED_IPS (403 ຖ້າບໍ່ຢູ່)",
          en: "Source IP must be in TAXRIS_CALLBACK_ALLOWED_IPS (403 otherwise)",
        },
      ],
      linkToFlow: "payment",
      liveStat: {
        source: "calculations",
        count: (rows) => rows.filter((r) => r.status === "pending_payment").length,
        label: { lo: "ລໍຖ້າຊຳລະ", en: "awaiting payment" },
      },
    },
    {
      id: "ix-taxris-demo",
      kind: "external",
      label: { lo: "TAXRIS Demo (ຈຳລອງ)", en: "TAXRIS Demo (Simulated)" },
      description: {
        lo: "ເສັ້ນທາງສາທິດ — ບໍ່ແຕະ gateway ຕົວຈິງ: ສົ່ງໃບແຈ້ງພາສີເຂົ້າ taxris_invoices ໄດ້ trackingNumber ແລ້ວຈຳລອງການຊຳລະພາຍໃນລະບົບເອງ",
        en: "Demo path — never touches the real gateway: submits an invoice into taxris_invoices, returns a trackingNumber, then simulates the payment internally.",
      },
      actor: "external",
      app: "api",
      step: 0,
      laneOffset: 1,
      apiEndpoints: [
        "POST /api/taxris/submit-invoice",
        "GET /api/taxris/status/:trackingNumber",
        "POST /api/taxris/simulate-payment/:trackingNumber",
      ],
      dbTables: ["taxris_invoices"],
    },
    {
      id: "ix-bcel",
      kind: "external",
      label: { lo: "ອັດຕາແລກປ່ຽນ BCEL", en: "BCEL FX Rate" },
      description: {
        lo: "Outbound on-demand: scrape ໜ້າເວັບ bcel.com.la ອ່ານ usd_buy/usd_sell — cache ໃນ memory 15 ນາທີ; ຖ້າດຶງລົ້ມເຫຼວ ໃຊ້ຄ່າເກົ່າ (stale: true), ບໍ່ມີ cache ເລີຍຈຶ່ງຕອບ 502 — ບໍ່ມີຕາຕະລາງ DB",
        en: "Outbound on-demand: scrapes bcel.com.la for usd_buy/usd_sell — 15-minute in-memory cache; on fetch failure serves the stale value (stale: true), responds 502 only when no cache exists — no DB table.",
      },
      actor: "external",
      app: "api",
      step: 1,
      laneOffset: 0,
      apiEndpoints: ["GET /api/bcel/exchange-rate"],
    },
    {
      id: "ix-laofida",
      kind: "external",
      label: { lo: "LAOFIDA Sync ປະຈຳວັນ", en: "LAOFIDA Daily Sync" },
      description: {
        lo: "Cron startLaofidaScheduler (src/lib/laofida-scheduler.ts) ດຶງ TaxPayInfo (ຄ່າເລີ່ມຕົ້ນ 02:00) ແລະ SmartTax (03:00) ເຂົ້າຕາຕະລາງ laofida_* — ເວລາ/ປີ/stage ປັບໄດ້ ແລະ ບັນທຶກໃນ laofida_scheduler_config; ກົດ sync ດ້ວຍມືກໍໄດ້",
        en: "The startLaofidaScheduler cron (src/lib/laofida-scheduler.ts) pulls TaxPayInfo (default 02:00) and SmartTax (03:00) into the laofida_* tables — schedule/years/stages are configurable and persisted in laofida_scheduler_config; manual sync also available.",
      },
      actor: "external",
      app: "api",
      step: 1,
      laneOffset: 1,
      apiEndpoints: [
        "POST /api/laofida/sync/tax-pay-info",
        "POST /api/laofida/sync/smarttax",
      ],
      dbTables: [
        "laofida_smarttax",
        "laofida_filing_info",
        "laofida_sync_logs",
        "laofida_scheduler_config",
      ],
    },
    {
      id: "ix-openai",
      kind: "external",
      label: { lo: "OpenAI (OCR + Chatbot)", en: "OpenAI (OCR + Chatbot)" },
      description: {
        lo: "Outbound: ສົ່ງຮູບເອກະສານໄປສະກັດຂໍ້ມູນ (OCR) ແລະ ສົ່ງ prompt ຂອງ chatbot — ໃຊ້ OpenAI SDK, ສະຫຼັບ provider ໄດ້ຜ່ານ AI_INTEGRATIONS_OPENAI_BASE_URL (ຮອງຮັບ OpenRouter); ບົດສົນທະນາຖືກ log ໄວ້ກວດສອບ",
        en: "Outbound: sends document images for OCR extraction and chatbot prompts — via the OpenAI SDK; provider is swappable through AI_INTEGRATIONS_OPENAI_BASE_URL (OpenRouter-compatible). Conversations are logged for review.",
      },
      actor: "external",
      app: "api",
      step: 2,
      laneOffset: 0,
      apiEndpoints: ["POST /api/ai/ocr-extract", "POST /api/ai/chat"],
      dbTables: ["ai_chat_logs", "ai_unanswered_questions"],
    },
    {
      id: "ix-lifmis",
      kind: "external",
      label: { lo: "ເຊື່ອມລະບົບ LIFMIS (ການເງິນ)", en: "LIFMIS Integration" },
      description: {
        lo: "ໃບຮັບເງິນ LIFMIS ຖືກບັນທຶກເຂົ້າ lifmis_receipts ຜ່ານ API — ແຕ່ POST /api/lifmis/sync ຍັງເປັນ stub (ຕອບ stub: true, ຂຽນແຕ່ lifmis_sync_logs) — adapter ຕົວຈິງຍັງບໍ່ທັນເຊື່ອມ",
        en: "LIFMIS receipts are recorded into lifmis_receipts via the API — but POST /api/lifmis/sync is still a stub (responds stub: true, writes only lifmis_sync_logs); the real adapter is not wired yet.",
      },
      actor: "external",
      app: "admin",
      step: 2,
      laneOffset: 1,
      pageRoute: "/lifmis-integration",
      apiEndpoints: [
        "POST /api/lifmis/sync",
        "GET /api/lifmis/receipts",
        "GET /api/lifmis/dashboard-summary",
      ],
      dbTables: ["lifmis_settings", "lifmis_sync_logs", "lifmis_receipts"],
    },
    {
      id: "ix-cms",
      kind: "external",
      label: { lo: "ເຊື່ອມລະບົບ CMS (Bank Transfer)", en: "CMS Integration" },
      description: {
        lo: "ສອບທານພັນທະສົ່ງອອກ ທຽບກັບຍອດແລກປ່ຽນຜ່ານທະນາຄານ — API ເກັບ cms_content + cms_sync_logs ແຕ່ POST /api/cms/sync ຍັງເປັນ stub (stub: true); ໜ້າ admin v1 ຍັງສະແດງຂໍ້ມູນ mock",
        en: "Reconciles export obligations against bank-exchanged amounts — the API stores cms_content + cms_sync_logs but POST /api/cms/sync is still a stub (stub: true); the admin page v1 renders mock data.",
      },
      actor: "external",
      app: "admin",
      step: 3,
      laneOffset: 0,
      pageRoute: "/cms-integration",
      apiEndpoints: [
        "GET /api/cms/content",
        "PUT /api/cms/content",
        "POST /api/cms/sync",
        "GET /api/cms/sync/logs",
      ],
      dbTables: ["cms_content", "cms_sync_logs"],
    },
    {
      id: "ix-gps",
      kind: "external",
      label: { lo: "ເຊື່ອມຕໍ່ GPS", en: "GPS Integration" },
      description: {
        lo: "Inbound: ອຸປະກອນ GPS ຂອງລົດບັນທຸກ ສົ່ງພິກັດເຂົ້າ POST /api/gps/points — ລົງທະບຽນອຸປະກອນໃນ gps_devices ແລ້ວຕິດຕາມຕຳແໜ່ງຫຼ້າສຸດຕໍ່ຄັນ",
        en: "Inbound: truck GPS devices push coordinates to POST /api/gps/points — devices register in gps_devices and the latest position per device is queryable.",
      },
      actor: "external",
      app: "admin",
      step: 3,
      laneOffset: 1,
      pageRoute: "/gps-integration",
      apiEndpoints: [
        "GET /api/gps/devices",
        "POST /api/gps/points",
        "GET /api/gps/points/:deviceId/latest",
      ],
      dbTables: ["gps_devices", "gps_points"],
    },
    {
      id: "ix-weighbridge",
      kind: "external",
      label: { lo: "ເຊື່ອມຕໍ່ຊິງຊັ່ງ", en: "Weighbridge Integration" },
      description: {
        lo: "Inbound: ດ່ານຊິງຊັ່ງ ສົ່ງບັນທຶກນ້ຳໜັກເຂົ້າ POST /api/weighbridge/records — ປະຕູຊັ່ງລົງທະບຽນໃນ weighbridge_gates, ມີ summary ສຳລັບ dashboard",
        en: "Inbound: weighbridge gates push weighing records to POST /api/weighbridge/records — gates register in weighbridge_gates; a summary endpoint feeds dashboards.",
      },
      actor: "external",
      app: "admin",
      step: 4,
      laneOffset: 0,
      pageRoute: "/weighbridge-integration",
      apiEndpoints: [
        "GET /api/weighbridge/gates",
        "POST /api/weighbridge/records",
        "GET /api/weighbridge/summary",
      ],
      dbTables: ["weighbridge_gates", "weighbridge_records"],
    },
    {
      id: "ix-iot",
      kind: "external",
      label: { lo: "ອຸປະກອນ IoT", en: "IoT Devices" },
      description: {
        lo: "Inbound: ເຊັນເຊີ/ອຸປະກອນ IoT ສົ່ງ telemetry ເຂົ້າ POST /api/iot/telemetry — ອຸປະກອນລົງທະບຽນໃນ iot_devices ແລ້ວເບິ່ງປະຫວັດຄ່າວັດແທກຕໍ່ເຄື່ອງ",
        en: "Inbound: IoT sensors push telemetry to POST /api/iot/telemetry — devices register in iot_devices and per-device readings are queryable.",
      },
      actor: "external",
      app: "admin",
      step: 4,
      laneOffset: 1,
      pageRoute: "/iot-devices",
      apiEndpoints: [
        "GET /api/iot/devices",
        "POST /api/iot/telemetry",
        "GET /api/iot/telemetry/:deviceId",
      ],
      dbTables: ["iot_devices", "iot_telemetry"],
    },
    {
      id: "ix-starlink",
      kind: "external",
      label: { lo: "ອິນເຕີເນັດ & Starlink", en: "Internet & Starlink" },
      description: {
        lo: "Inbound: terminal Starlink ປະຈຳຈຸດຫ່າງໄກ ສົ່ງຂໍ້ມູນການນຳໃຊ້ເຂົ້າ POST /api/starlink/usage — ຈຸດຕິດຕັ້ງລົງທະບຽນໃນ starlink_sites, ປະຫວັດການນຳໃຊ້ຢູ່ starlink_usage_logs",
        en: "Inbound: Starlink terminals at remote sites push usage data to POST /api/starlink/usage — sites register in starlink_sites; usage history lives in starlink_usage_logs.",
      },
      actor: "external",
      app: "admin",
      step: 5,
      laneOffset: 0,
      pageRoute: "/internet-starlink",
      apiEndpoints: [
        "GET /api/starlink/sites",
        "POST /api/starlink/usage",
        "GET /api/starlink/usage/:terminalId",
      ],
      dbTables: ["starlink_sites", "starlink_usage_logs"],
    },
    {
      id: "ix-integration-monitor",
      label: { lo: "ເຊື່ອມຕໍ່ລະບົບອື່ນ", en: "Connect to Other Systems" },
      description: {
        lo: "ໜ້າຕິດຕາມການ sync LAOFIDA: ສະຖານະ refetch ທຸກ 8 ວິນາທີ, ເບິ່ງ stage ສຳປະທານ ແລະ ເປີດ/ປິດ auto-sync ຂອງ cron ປະຈຳວັນ",
        en: "LAOFIDA sync monitoring page: status refetched every 8 seconds, concession stages listed, and the daily cron auto-sync toggled on/off.",
      },
      actor: "officer",
      app: "admin",
      step: 1,
      pageRoute: "/customs-integration",
      apiEndpoints: [
        "GET /api/laofida/status",
        "GET /api/laofida/concession-stages",
        "POST /api/laofida/auto-sync",
      ],
      dbTables: ["laofida_sync_logs", "laofida_scheduler_config"],
    },
    {
      id: "ix-ai-knowledge",
      label: { lo: "ຄຸ້ມຄອງຄວາມຮູ້ AI", en: "AI Knowledge Management" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ດູແລຄັງຄວາມຮູ້ຂອງ chatbot: ເພີ່ມ/ແກ້/ເຜີຍແຜ່ຄຳຖາມ-ຄຳຕອບ ແລະ ກວດຄຳຖາມທີ່ AI ຕອບບໍ່ໄດ້ ຈາກ log ການສົນທະນາ",
        en: "Officers curate the chatbot knowledge base: add/edit/publish Q&A entries and review questions the AI could not answer, sourced from chat logs.",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      pageRoute: "/ai-knowledge",
      apiEndpoints: [
        "GET /api/ai-knowledge",
        "POST /api/ai-knowledge/:id/publish",
        "GET /api/ai-knowledge/unanswered/list",
      ],
      dbTables: ["ai_knowledge_entries", "ai_unanswered_questions", "ai_chat_logs"],
    },
  ],
  edges: [
    {
      source: "ix-hub",
      target: "ix-taxris-sandbox",
      label: {
        lo: "DebtData payload ຖືກສົ່ງອອກໄປ TAXRIS sandbox (Bearer token) — create-debt / poll-status",
        en: "DebtData payload sent outbound to the TAXRIS sandbox (Bearer token) — create-debt / poll-status",
      },
      kind: "data",
    },
    {
      source: "ix-taxris-sandbox",
      target: "ix-hub",
      label: {
        lo: "ຜົນຊຳລະ ຖືກສົ່ງກັບເຂົ້າ POST /api/v1/ris/update-status → taxris_sandbox_debts (inbound)",
        en: "Payment result posted inbound to /api/v1/ris/update-status → taxris_sandbox_debts",
      },
      kind: "status",
    },
    {
      source: "ix-hub",
      target: "ix-taxris-demo",
      label: {
        lo: "ໃບແຈ້ງພາສີ demo ຖືກບັນທຶກໄປ taxris_invoices ແລ້ວຈຳລອງຊຳລະ (simulate-payment)",
        en: "Demo invoice recorded into taxris_invoices, then payment simulated",
      },
      kind: "data",
    },
    {
      source: "ix-bcel",
      target: "ix-hub",
      label: {
        lo: "ອັດຕາ USD/LAK ຖືກ scrape ເຂົ້າ cache ຂອງ MTS API (TTL 15 ນາທີ + stale fallback)",
        en: "USD/LAK rate scraped into the MTS API cache (15-min TTL + stale fallback)",
      },
      kind: "data",
    },
    {
      source: "ix-hub",
      target: "ix-laofida",
      label: {
        lo: "Cron 02:00 / 03:00 ເອີ້ນ sync tax-pay-info / smarttax ໄປ LAOFIDA ອັດຕະໂນມັດ",
        en: "Cron at 02:00 / 03:00 automatically triggers tax-pay-info / smarttax syncs against LAOFIDA",
      },
      kind: "trigger",
    },
    {
      source: "ix-laofida",
      target: "ix-hub",
      label: {
        lo: "TaxPayInfo / SmartTax ຖືກບັນທຶກໄປ laofida_smarttax + laofida_filing_info (inbound)",
        en: "TaxPayInfo / SmartTax rows stored inbound into laofida_smarttax + laofida_filing_info",
      },
      kind: "data",
    },
    {
      source: "ix-hub",
      target: "ix-openai",
      label: {
        lo: "ຮູບເອກະສານ + prompt ຖືກສົ່ງອອກໄປ OpenAI — ຜົນ OCR/ຄຳຕອບ ສົ່ງກັບເຂົ້າ MTS",
        en: "Document images + prompts sent outbound to OpenAI — OCR results/answers returned to MTS",
      },
      kind: "data",
    },
    {
      source: "ix-lifmis",
      target: "ix-hub",
      label: {
        lo: "ໃບຮັບເງິນ ຖືກບັນທຶກເຂົ້າ lifmis_receipts — /api/lifmis/sync ຍັງເປັນ stub (stub: true)",
        en: "Receipts recorded into lifmis_receipts — /api/lifmis/sync is still a stub (stub: true)",
      },
      kind: "data",
    },
    {
      source: "ix-cms",
      target: "ix-hub",
      label: {
        lo: "ເນື້ອຫາ + ຜົນ sync ຖືກບັນທຶກໄປ cms_content / cms_sync_logs — adapter ທະນາຄານຍັງເປັນ stub",
        en: "Content + sync results stored into cms_content / cms_sync_logs — the bank adapter is still a stub",
      },
      kind: "data",
    },
    {
      source: "ix-gps",
      target: "ix-hub",
      label: {
        lo: "ພິກັດລົດບັນທຸກ ຖືກສົ່ງເຂົ້າ POST /api/gps/points → gps_points (inbound)",
        en: "Truck coordinates pushed inbound to POST /api/gps/points → gps_points",
      },
      kind: "data",
    },
    {
      source: "ix-weighbridge",
      target: "ix-hub",
      label: {
        lo: "ບັນທຶກນ້ຳໜັກ ຖືກສົ່ງເຂົ້າ POST /api/weighbridge/records → weighbridge_records (inbound)",
        en: "Weighing records pushed inbound to POST /api/weighbridge/records → weighbridge_records",
      },
      kind: "data",
    },
    {
      source: "ix-iot",
      target: "ix-hub",
      label: {
        lo: "Telemetry ຖືກສົ່ງເຂົ້າ POST /api/iot/telemetry → iot_telemetry (inbound)",
        en: "Telemetry pushed inbound to POST /api/iot/telemetry → iot_telemetry",
      },
      kind: "data",
    },
    {
      source: "ix-starlink",
      target: "ix-hub",
      label: {
        lo: "ຂໍ້ມູນການນຳໃຊ້ ຖືກສົ່ງເຂົ້າ POST /api/starlink/usage → starlink_usage_logs (inbound)",
        en: "Usage data pushed inbound to POST /api/starlink/usage → starlink_usage_logs",
      },
      kind: "data",
    },
    {
      source: "ix-integration-monitor",
      target: "ix-hub",
      label: {
        lo: "ຄຳສັ່ງ auto-sync ON/OFF ຖືກສົ່ງໄປ POST /api/laofida/auto-sync — ສະຖານະດຶງຄືນທຸກ 8 ວິນາທີ",
        en: "Auto-sync ON/OFF sent to POST /api/laofida/auto-sync — status polled every 8 seconds",
      },
      kind: "trigger",
    },
    {
      source: "ix-ai-knowledge",
      target: "ix-hub",
      label: {
        lo: "ຄຳຖາມ-ຄຳຕອບ KB ຖືກບັນທຶກໄປ ai_knowledge_entries — /api/ai/chat ດຶງໄປເປັນບໍລິບົດ ແລະ log ກັບມາໃຫ້ກວດ",
        en: "KB entries stored into ai_knowledge_entries — /api/ai/chat uses them as context and logs flow back for review",
      },
      kind: "data",
    },
  ],
};
