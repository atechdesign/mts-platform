// ການຂົນສົ່ງ ແລະ ດ່ານກວດ — manifest seeding, QR checkpoint scans, transit status.
// Every endpoint/table/status verified against mts-api-v3:
//   routes/permits.ts (POST /permits/:id/issue seeds MNF-<id>, PATCH /permits/:id/status
//   + canTransitionPermitStatus), routes/transport.ts (mounted at /api/transport),
//   routes/transport-data.ts (/transport-manifests, /checkpoint-scans),
//   services/transport.service.ts (transport_permits / transport_checkpoints; getTracking
//   is still a placeholder returning empty datasets),
//   controllers/quotas.controller.ts (GET /quota-summary derives ເຄື່ອນຍ້າຍ (T) from
//   permit_requests via shouldCountTransport — NOT from transport_manifests).
// Admin /transport-manifest page stores its list in the system_config blob
// 'transport_manifest_page' (dual storage) — annotated, not hidden.

import type { FlowDefinition } from "../types";

export const transportFlow: FlowDefinition = {
  id: "transport",
  title: { lo: "ການຂົນສົ່ງ ແລະ ດ່ານກວດ", en: "Transport, Manifest & Checkpoint" },
  description: {
    lo: "ຫຼັງອອກ E-Permit: seed ໃບກຳກັບ MNF-<id> ອັດຕະໂນມັດ → ອອກໃບກຳກັບ + QR → ສະແກນຢູ່ດ່ານກວດ → ສະຖານະ permit ເຄື່ອນຈາກ in_transit ຈົນ completed/exported",
    en: "After e-permit issuance: auto-seed manifest MNF-<id> → issue manifest + QR → checkpoint scans → permit status moves from in_transit to completed/exported.",
  },
  category: "module",
  lanes: ["company", "officer", "system"],
  nodes: [
    {
      id: "tr-issue",
      label: { lo: "ການເຄື່ອນຍ້າຍແຮ່ທາດ (E-Permit)", en: "Mineral Movement (E-Permit)" },
      description: {
        lo: "ອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍຈາກໜ້າ E-Permit — POST /api/permits/:id/issue ປ່ຽນ permit ຈາກ pending_permit ເປັນ in_transit ແລະ ເລີ່ມຂາການຂົນສົ່ງ",
        en: "Issue the movement certificate from the e-permit page — POST /api/permits/:id/issue moves the permit from pending_permit to in_transit and starts the transport leg.",
      },
      actor: "officer",
      app: "admin",
      step: 0,
      pageRoute: "/e-permit",
      apiEndpoints: ["POST /api/permits/:id/issue", "PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests"],
      gates: [
        {
          lo: "ຕ້ອງມີໃບເຊັນສົດ (signed_document) — ບໍ່ມີ → error missing_signed_document",
          en: "Requires the wet-signed document — otherwise error missing_signed_document",
        },
        { lo: "TaxRIS ຕ້ອງ paid ກ່ອນອອກ", en: "TaxRIS must be paid before issuance" },
      ],
      linkToFlow: "epermit",
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "pending_permit").length,
        label: { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ", en: "awaiting issuance" },
      },
    },
    {
      id: "tr-seed",
      label: { lo: "Seed ໃບກຳກັບ MNF-<id> (ອັດຕະໂນມັດ)", en: "Auto-seed Manifest MNF-<id>" },
      description: {
        lo: "ພາຍໃນ POST /api/permits/:id/issue ລະບົບ insert ໃບກຳກັບ MNF-<permitId> ໜຶ່ງແຖວຕໍ່ permit (ON CONFLICT DO NOTHING — idempotent) — ໃນການໃຊ້ງານຕົວຈິງ ນີ້ແມ່ນເສັ້ນທາງດຽວທີ່ຕື່ມຂໍ້ມູນໃສ່ transport_manifests (POST /api/transport-manifests ມີຢູ່ ແຕ່ບໍ່ມີແອັບໃດເອີ້ນ)",
        en: "Inside POST /api/permits/:id/issue the system inserts one MNF-<permitId> manifest row per issued permit (ON CONFLICT DO NOTHING — idempotent) — in practice the only path that populates transport_manifests (a generic POST /api/transport-manifests endpoint exists but no app calls it).",
      },
      actor: "system",
      app: "api",
      step: 1,
      apiEndpoints: ["POST /api/permits/:id/issue"],
      dbTables: ["transport_manifests"],
    },
    {
      id: "tr-manifest-page",
      label: { lo: "ອອກໃບກຳກັບການຂົນສົ່ງ", en: "Transport Manifest (QR)" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ອອກໃບກຳກັບ + QR ສຳລັບລົດບັນທຸກ — ໝາຍເຫດ dual storage: ລາຍການຂອງໜ້ານີ້ຖືກເກັບເປັນ blob ໃນ system_config key 'transport_manifest_page' ບໍ່ແມ່ນຕາຕະລາງ transport_manifests",
        en: "Officer issues the manifest + QR for the truck — dual-storage note: this page keeps its list as a system_config blob under key 'transport_manifest_page', not in the transport_manifests table.",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      pageRoute: "/transport-manifest",
      apiEndpoints: [
        "GET /api/system-config/:key",
        "PUT /api/system-config/:key",
        "GET /api/permits",
        "GET /api/transport/checkpoint-officer",
      ],
      dbTables: ["system_config"],
    },
    {
      id: "tr-mobile-manifest",
      label: { lo: "ເບິ່ງໃບກຳກັບໃນມືຖື", en: "Mobile Manifest View" },
      description: {
        lo: "ຜູ້ປະກອບການ/ຄົນຂັບ ເບິ່ງໃບກຳກັບ MNF-… ສົດໆ ໃນແອັບມືຖື (ໜ້າ transport-manifest ແລະ dashboard ຂອງ operator)",
        en: "Operators/drivers view live MNF-… manifests in the mobile app (transport-manifest screen and the operator dashboard).",
      },
      actor: "company",
      app: "mobile",
      step: 3,
      apiEndpoints: ["GET /api/transport-manifests"],
      dbTables: ["transport_manifests"],
    },
    {
      id: "tr-checkpoint-station",
      label: { lo: "ໜ້າທີ່ດ່ານກວດ", en: "Checkpoint Officer Station" },
      description: {
        lo: "ສະແກນ QR / ກວດລົດ-ສິນຄ້າຢູ່ດ່ານ — ບັນທຶກຜ່ານດ່ານດ້ວຍ POST /api/checkpoint-scans ແລະ ອັບເດດກະດານດ່ານ transport_permits (waiting, in_transit, arrived_checkpoint, exported, mismatch)",
        en: "Scan the QR / inspect truck & cargo at the checkpoint — passage recorded via POST /api/checkpoint-scans and the station board transport_permits updated (waiting, in_transit, arrived_checkpoint, exported, mismatch).",
      },
      actor: "officer",
      app: "admin",
      step: 4,
      pageRoute: "/checkpoint-officer",
      apiEndpoints: [
        "GET /api/transport/checkpoint-officer",
        "POST /api/checkpoint-scans",
        "PATCH /api/transport/permits/:permitNo/status",
      ],
      dbTables: ["transport_checkpoints", "transport_permits", "checkpoint_scan_logs"],
    },
    {
      id: "tr-scan-log",
      label: { lo: "ບັນທຶກການສະແກນດ່ານ", en: "Checkpoint Scan Log" },
      description: {
        lo: "ທຸກການສະແກນ ຖືກ insert ໄປ checkpoint_scan_logs (manifest_id, ເຈົ້າໜ້າທີ່, ດ່ານ, ຜົນ) — ຄົ້ນຄືນຕາມ manifestId ໄດ້",
        en: "Every scan is inserted into checkpoint_scan_logs (manifest_id, officer, checkpoint, result) — queryable per manifestId.",
      },
      actor: "system",
      app: "api",
      step: 5,
      apiEndpoints: ["POST /api/checkpoint-scans", "GET /api/checkpoint-scans"],
      dbTables: ["checkpoint_scan_logs"],
    },
    {
      id: "tr-mobile-duties",
      label: { lo: "ໜ້າທີ່ດ່ານກວດ (ມືຖື)", en: "Checkpoint Duties (Mobile)" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ຕິດຕາມບັນທຶກສະແກນສົດໆ ໃນມືຖື (refetch ທຸກ 30 ວິນາທີ; ຖ້າ DB ຫວ່າງ ໃຊ້ຂໍ້ມູນຕົວຢ່າງ) — ການບັນທຶກສະແກນຕົວຈິງເຮັດຜ່ານໜ້າ admin",
        en: "Officers monitor the live scan log on mobile (30-second refetch; falls back to seed data when the DB is empty) — actual scan recording happens on the admin page.",
      },
      actor: "officer",
      app: "mobile",
      step: 6,
      apiEndpoints: ["GET /api/checkpoint-scans"],
      dbTables: ["checkpoint_scan_logs"],
    },
    {
      id: "tr-permit-status",
      label: { lo: "ສະຖານະ permit ລະຫວ່າງທາງ", en: "Permit Transit Status" },
      description: {
        lo: "ບັນທຶກທາງການ permit_requests ປ່ຽນຜ່ານ PATCH /api/permits/:id/status: in_transit → arrived_checkpoint → completed/exported — server ກວດເສັ້ນທາງດ້ວຍ canTransitionPermitStatus",
        en: "The official permit_requests record advances via PATCH /api/permits/:id/status: in_transit → arrived_checkpoint → completed/exported — the server validates each move with canTransitionPermitStatus.",
      },
      actor: "system",
      app: "api",
      step: 6,
      apiEndpoints: ["PATCH /api/permits/:id/status", "GET /api/permits"],
      dbTables: ["permit_requests"],
      gates: [
        {
          lo: "ປ່ຽນສະຖານະໄດ້ສະເພາະເສັ້ນທາງທີ່ canTransitionPermitStatus ອະນຸຍາດ — ນອກນັ້ນ → 409",
          en: "Only transitions allowed by canTransitionPermitStatus — anything else → 409",
        },
        {
          lo: "ຜູ້ເອີ້ນຕ້ອງເປັນຜູ້ອະນຸມັດ (requireAuth + requireApprover)",
          en: "Caller must be an approver (requireAuth + requireApprover)",
        },
      ],
      liveStat: {
        source: "permits",
        count: (rows) =>
          rows.filter((r) => r.status === "in_transit" || r.status === "arrived_checkpoint").length,
        label: { lo: "ກຳລັງເຄື່ອນຍ້າຍ", en: "in transit" },
      },
    },
    {
      id: "tr-tracking",
      label: { lo: "ຕິດຕາມການຂົນສົ່ງ", en: "Transport Tracking Dashboard" },
      description: {
        lo: "ໜ້າຕິດຕາມ (/transportation, /vehicle-tracking) ດຶງ GET /api/transport/tracking — ປັດຈຸບັນ endpoint ຍັງເປັນ placeholder ສົ່ງຄືນ dataset ເປົ່າ",
        en: "Tracking pages (/transportation, /vehicle-tracking) call GET /api/transport/tracking — currently a placeholder endpoint returning empty datasets.",
      },
      actor: "officer",
      app: "admin",
      step: 7,
      pageRoute: "/transportation",
      apiEndpoints: ["GET /api/transport/tracking"],
    },
    {
      id: "tr-quota-count",
      label: { lo: "ນັບຍອດເຄື່ອນຍ້າຍ (T)", en: "Movement Total (T)" },
      description: {
        lo: "GET /api/quota-summary ນັບຍອດ ເຄື່ອນຍ້າຍ (T) ໃນໜ້າຄຸ້ມຄອງໂຄຕ້າ ຈາກແຖວ permit_requests (ສະຖານະ pending_permit → in_transit → arrived_checkpoint → completed/exported) ລວມຕາມ (ບໍລິສັດ × ແຮ່ທາດ) — ບໍ່ແມ່ນຈາກຕາຕະລາງ transport_manifests",
        en: "GET /api/quota-summary derives the movement total (T) on the quota page from permit_requests rows (statuses pending_permit through completed/exported) aggregated by (company × mineral) — not from the transport_manifests table.",
      },
      actor: "system",
      app: "api",
      step: 7,
      apiEndpoints: ["GET /api/quota-summary"],
      dbTables: ["permit_requests"],
      linkToFlow: "stock",
    },
  ],
  edges: [
    {
      source: "tr-issue",
      target: "tr-seed",
      label: {
        lo: "ອອກ permit ແລ້ວ → MNF-<id> ຖືກ seed ໄປ transport_manifests (idempotent)",
        en: "Issuance auto-seeds MNF-<id> into transport_manifests (idempotent)",
      },
      kind: "trigger",
    },
    {
      source: "tr-issue",
      target: "tr-manifest-page",
      label: {
        lo: "ຂໍ້ມູນ permit ຖືກດຶງໄປສ້າງໃບກຳກັບ + QR",
        en: "Permit data feeds manifest + QR creation",
      },
      kind: "data",
    },
    {
      source: "tr-issue",
      target: "tr-permit-status",
      label: {
        lo: "ອອກໃບຢັ້ງຢືນແລ້ວ permit ປ່ຽນເປັນ in_transit",
        en: "On issuance the permit becomes in_transit",
      },
      kind: "status",
    },
    {
      source: "tr-seed",
      target: "tr-mobile-manifest",
      label: {
        lo: "ແຖວ MNF ຖືກສົ່ງໄປສະແດງໃນແອັບມືຖື",
        en: "MNF rows are served to the mobile app",
      },
      kind: "data",
    },
    {
      source: "tr-permit-status",
      target: "tr-quota-count",
      label: {
        lo: "ແຖວ permit (pending_permit → exported) ຖືກນັບເຂົ້າຍອດ ເຄື່ອນຍ້າຍ (T)",
        en: "Permit rows (pending_permit through exported) count toward the movement total (T)",
      },
      kind: "data",
    },
    {
      source: "tr-manifest-page",
      target: "tr-checkpoint-station",
      label: {
        lo: "QR + ທະບຽນລົດ ຖືກສະແກນຢູ່ດ່ານກວດ",
        en: "QR + plate scanned at the checkpoint",
      },
      kind: "data",
    },
    {
      source: "tr-mobile-manifest",
      target: "tr-checkpoint-station",
      label: {
        lo: "ຄົນຂັບສະແດງໃບກຳກັບ MNF ໃຫ້ເຈົ້າໜ້າທີ່ດ່ານ",
        en: "The driver presents the MNF manifest to the checkpoint officer",
      },
      kind: "data",
    },
    {
      source: "tr-checkpoint-station",
      target: "tr-scan-log",
      label: {
        lo: "ຜົນສະແກນ ຖືກບັນທຶກໄປ checkpoint_scan_logs",
        en: "Scan results are recorded into checkpoint_scan_logs",
      },
      kind: "data",
    },
    {
      source: "tr-scan-log",
      target: "tr-mobile-duties",
      label: {
        lo: "ບັນທຶກສະແກນ ຖືກດຶງໄປສະແດງໃນມືຖື (ທຸກ 30 ວິນາທີ)",
        en: "The scan log streams to mobile (30-second refresh)",
      },
      kind: "data",
    },
    {
      source: "tr-checkpoint-station",
      target: "tr-permit-status",
      label: {
        lo: "ຮອດດ່ານ/ສຳເລັດ → ສະຖານະ permit ຖືກອັບເດດ (arrived_checkpoint, completed, exported)",
        en: "Arrival/completion advances the permit status (arrived_checkpoint, completed, exported)",
      },
      kind: "status",
    },
    {
      source: "tr-permit-status",
      target: "tr-tracking",
      label: {
        lo: "ສະຖານະການເຄື່ອນຍ້າຍ ປ້ອນໜ້າຕິດຕາມ (endpoint ຍັງເປັນ placeholder)",
        en: "Transit status feeds the tracking pages (endpoint still a placeholder)",
      },
      kind: "data",
    },
  ],
};
