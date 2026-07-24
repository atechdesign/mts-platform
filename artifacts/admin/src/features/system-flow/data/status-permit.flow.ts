// ສະຖານະ: E-Permit — the permit status state machine, transcribed VERBATIM
// from canTransitionPermitStatus in mts-api-v3/src/routes/permits.ts:559:
//   pending_review     → pending_permit | rejected | cancelled
//   pending_permit     → rejected | cancelled   (+ in_transit ONLY via POST /issue)
//   in_transit         → arrived_checkpoint | completed | exported
//   arrived_checkpoint → completed | exported
//   rejected / completed / cancelled / exported = terminal
// Lao labels = STATUS_CONFIG in mts-admin-v3/src/pages/EPermitPage.tsx.

import type { FlowDefinition } from "../types";

export const statusPermitFlow: FlowDefinition = {
  id: "status-permit",
  title: { lo: "ສະຖານະ: E-Permit", en: "Statuses: Permit" },
  description: {
    lo: "ເສັ້ນທາງສະຖານະການເຄື່ອນຍ້າຍແຮ່ທາດ: pending_review → pending_permit → in_transit → arrived_checkpoint → completed/exported — server ບັງຄັບທຸກ transition ຜ່ານ canTransitionPermitStatus (409 ຖ້ານອກຕາຕະລາງ)",
    en: "Mineral movement status path: pending_review → pending_permit → in_transit → arrived_checkpoint → completed/exported — every transition is server-enforced by canTransitionPermitStatus (409 otherwise).",
  },
  category: "status",
  nodes: [
    {
      id: "ps-pending-review",
      kind: "status",
      label: { lo: "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ", en: "pending_review" },
      description: {
        lo: "ຄຳຂໍເຄື່ອນຍ້າຍຖືກສ້າງຈາກການຄິດໄລ່ (ຕົ້ນທາງ/ປາຍທາງ copy ມາໂດຍ deriveTransportFromCalc) — ລໍຖ້າເຈົ້າໜ້າທີ່ກວດ",
        en: "Movement request created from the calculation (origin/destination copied by deriveTransportFromCalc) — awaiting officer review.",
      },
      actor: "officer",
      app: "admin",
      step: 0,
      laneOffset: 1,
      apiEndpoints: ["POST /api/permits", "PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests"],
      color: "#f59e0b",
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "pending_review").length,
        label: { lo: "ລໍຖ້າກວດ", en: "pending review" },
      },
    },
    {
      id: "ps-pending-permit",
      kind: "status",
      label: { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ", en: "pending_permit" },
      description: {
        lo: "ອະນຸມັດແລ້ວ — ລໍຖ້າອັບໂຫຼດໃບເຊັນສົດ ແລະ ອອກເລກທີໃບຢັ້ງຢືນ; calculation ຖືກ sync ເປັນ pending_permit ພ້ອມກັນ",
        en: "Approved — awaiting the wet-signed certificate upload and issuance; the backing calculation is synced to pending_permit.",
      },
      actor: "director",
      app: "admin",
      step: 1,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests", "calculations"],
      gates: [
        {
          lo: "ເຂົ້າສະຖານະນີ້ໄດ້ ຕ້ອງ TaxRIS paid (calcTaxrisIsPaid — ບໍ່ດັ່ງນັ້ນ 409)",
          en: "Entry requires TaxRIS paid (calcTaxrisIsPaid — else 409).",
        },
      ],
      color: "#f59e0b",
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "pending_permit").length,
        label: { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ", en: "awaiting issuance" },
      },
    },
    {
      id: "ps-in-transit",
      kind: "status",
      label: { lo: "ກຳລັງເຄື່ອນຍ້າຍ", en: "in_transit" },
      description: {
        lo: "ໃບຢັ້ງຢືນອອກແລ້ວ ລົດກຳລັງເຄື່ອນຍ້າຍ — ການອອກ seed ໃບກຳກັບ MNF-<permitId> ໃນ transport_manifests ອັດຕະໂນມັດ",
        en: "Certificate issued, truck in transit — issuance auto-seeds manifest MNF-<permitId> in transport_manifests.",
      },
      actor: "system",
      app: "api",
      step: 2,
      laneOffset: 1,
      apiEndpoints: ["POST /api/permits/:id/issue"],
      dbTables: ["permit_requests", "transport_manifests"],
      gates: [
        {
          lo: "ເຂົ້າໄດ້ສະເພາະຜ່ານ POST /issue: ຕ້ອງມີ signed_document (error: missing_signed_document) + TaxRIS paid",
          en: "Entry only via POST /issue: requires signed_document (error: missing_signed_document) + TaxRIS paid.",
        },
      ],
      color: "#0ea5e9",
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "in_transit").length,
        label: { lo: "ກຳລັງເຄື່ອນຍ້າຍ", en: "in transit" },
      },
    },
    {
      id: "ps-arrived",
      kind: "status",
      label: { lo: "ມາຮອດດ່ານ", en: "arrived_checkpoint" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ດ່ານສະແກນ QR ຈາກມືຖື ບັນທຶກການມາຮອດ — ຍັງເດີນທາງຕໍ່ໄປດ່ານອື່ນ ຫຼື ປິດງານໄດ້",
        en: "Checkpoint officers scan the QR on mobile and record arrival — may continue to further checkpoints or close out.",
      },
      actor: "officer",
      app: "mobile",
      step: 3,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/permits/:id/status", "POST /api/checkpoint-scans"],
      dbTables: ["permit_requests", "checkpoint_scan_logs"],
      color: "#f59e0b",
      liveStat: {
        source: "permits",
        count: (rows) => rows.filter((r) => r.status === "arrived_checkpoint").length,
        label: { lo: "ຢູ່ດ່ານກວດ", en: "at checkpoint" },
      },
    },
    {
      id: "ps-completed",
      kind: "status",
      label: { lo: "ເຄື່ອນຍ້າຍສຳເລັດ", en: "completed" },
      description: {
        lo: "ການເຄື່ອນຍ້າຍພາຍໃນປະເທດສຳເລັດ — ສະຖານະສິ້ນສຸດ (terminal)",
        en: "Domestic movement complete — terminal status.",
      },
      actor: "officer",
      app: "mobile",
      step: 4,
      laneOffset: 1,
      apiEndpoints: ["PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests"],
      color: "#16a34a",
    },
    {
      id: "ps-exported",
      kind: "status",
      label: { lo: "ສົ່ງອອກສຳເລັດ", en: "exported" },
      description: {
        lo: "ສິນຄ້າອອກນອກປະເທດແລ້ວ — ສະຖານະສິ້ນສຸດ (terminal)",
        en: "Cargo exported out of the country — terminal status.",
      },
      actor: "officer",
      app: "mobile",
      step: 4,
      laneOffset: 2,
      apiEndpoints: ["PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests"],
      color: "#7c3aed",
    },
    {
      id: "ps-rejected",
      kind: "status",
      label: { lo: "ປະຕິເສດອອກໃບອະນູຍາດເຄື່ອນຍ້າຍ", en: "rejected" },
      description: {
        lo: "ຖືກປະຕິເສດ — ສະຖານະສິ້ນສຸດ; calculation ທີ່ກ່ຽວຂ້ອງຖືກປ່ຽນເປັນ rejected ດ້ວຍ",
        en: "Rejected — terminal; the backing calculation is flipped to rejected as well.",
      },
      actor: "officer",
      app: "admin",
      step: 1,
      laneOffset: 3,
      apiEndpoints: ["PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests", "calculations"],
      color: "#dc2626",
    },
    {
      id: "ps-cancelled",
      kind: "status",
      label: { lo: "ຍົກເລີກ", en: "cancelled" },
      description: {
        lo: "ຍົກເລີກ — ສະຖານະສິ້ນສຸດ; calculation ທີ່ກ່ຽວຂ້ອງຖືກປ່ຽນເປັນ cancelled ດ້ວຍ",
        en: "Cancelled — terminal; the backing calculation is flipped to cancelled as well.",
      },
      actor: "officer",
      app: "admin",
      step: 2,
      laneOffset: 3,
      apiEndpoints: ["PATCH /api/permits/:id/status"],
      dbTables: ["permit_requests", "calculations"],
      color: "#dc2626",
    },
  ],
  edges: [
    {
      source: "ps-pending-review",
      target: "ps-pending-permit",
      label: {
        lo: "ເຈົ້າໜ້າທີ່ ອະນຸມັດ ຜ່ານ PATCH /status — ຕ້ອງ TaxRIS paid; calc ຖືກ sync ໄປ pending_permit",
        en: "Officer approves via PATCH /status — requires TaxRIS paid; the calc syncs to pending_permit",
      },
      kind: "status",
    },
    {
      source: "ps-pending-review",
      target: "ps-rejected",
      label: { lo: "ເຈົ້າໜ້າທີ່ ປະຕິເສດຄຳຂໍ", en: "Officer rejects the request" },
      kind: "status",
    },
    {
      source: "ps-pending-review",
      target: "ps-cancelled",
      label: { lo: "ຄຳຂໍ ຖືກຍົກເລີກ", en: "Request is cancelled" },
      kind: "status",
    },
    {
      source: "ps-pending-permit",
      target: "ps-in-transit",
      label: {
        lo: "ຜ່ານ POST /issue ເທົ່ານັ້ນ — ຕ້ອງມີ signed_document + TaxRIS paid; seed ໃບກຳກັບ MNF-<permitId>",
        en: "Via POST /issue ONLY — requires signed_document + TaxRIS paid; seeds manifest MNF-<permitId>",
      },
      kind: "trigger",
    },
    {
      source: "ps-pending-permit",
      target: "ps-rejected",
      label: { lo: "ຫົວໜ້າກົມ ປະຕິເສດກ່ອນອອກໃບຢັ້ງຢືນ", en: "Director rejects before issuance" },
      kind: "status",
    },
    {
      source: "ps-pending-permit",
      target: "ps-cancelled",
      label: { lo: "ຄຳຂໍ ຖືກຍົກເລີກກ່ອນອອກໃບຢັ້ງຢືນ", en: "Request cancelled before issuance" },
      kind: "status",
    },
    {
      source: "ps-in-transit",
      target: "ps-arrived",
      label: {
        lo: "ການສະແກນຢູ່ດ່ານ ຖືກບັນທຶກ ໄປ arrived_checkpoint",
        en: "Checkpoint scan recorded → arrived_checkpoint",
      },
      kind: "status",
    },
    {
      source: "ps-in-transit",
      target: "ps-completed",
      label: { lo: "ຮອດປາຍທາງ ໂດຍບໍ່ຜ່ານດ່ານ → completed", en: "Reaches destination without a checkpoint stop → completed" },
      kind: "status",
    },
    {
      source: "ps-in-transit",
      target: "ps-exported",
      label: { lo: "ອອກຊາຍແດນ ໂດຍກົງ → exported", en: "Crosses the border directly → exported" },
      kind: "status",
    },
    {
      source: "ps-arrived",
      target: "ps-completed",
      label: { lo: "ຜ່ານດ່ານ ແລ້ວຮອດປາຍທາງ → completed", en: "Cleared the checkpoint and reached destination → completed" },
      kind: "status",
    },
    {
      source: "ps-arrived",
      target: "ps-exported",
      label: { lo: "ຜ່ານດ່ານ ແລ້ວອອກຊາຍແດນ → exported", en: "Cleared the checkpoint and exported → exported" },
      kind: "status",
    },
  ],
};
