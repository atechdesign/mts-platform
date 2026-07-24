/**
 * statusLabels — audience-neutral localization for the raw status enums the API
 * stores (document workflow, mineral movement / e-permit, transport manifest,
 * fleet / machinery). Company-facing pages render these directly, so without a
 * lookup the raw snake_case token (`in_transit`, `pending_review`, …) leaks to
 * end users. `localizeStatus` maps known values to lo/en and prettifies unknown
 * ones so a bare token never reaches the UI.
 *
 * For the approval chain that deliberately COLLAPSES intermediate gates for
 * company users (draft → submitted → manager_review → … → approved all shown as
 * "ກຳລັງດຳເນີນການ / In Progress"), use `getStatusDisplay` in
 * ./workflowStatusMap.ts instead — that is a different, PRD-mandated concern.
 */

export const STATUS_LABELS: Record<string, { lo: string; en: string }> = {
  // Generic / document lifecycle
  draft: { lo: "ຮ່າງ", en: "Draft" },
  submitted: { lo: "ສົ່ງແລ້ວ", en: "Submitted" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  waiting: { lo: "ລໍຖ້າ", en: "Waiting" },
  processing: { lo: "ກຳລັງດຳເນີນການ", en: "Processing" },
  in_progress: { lo: "ກຳລັງດຳເນີນການ", en: "In Progress" },
  under_review: { lo: "ກຳລັງກວດສອບ", en: "Under Review" },
  review: { lo: "ກຳລັງກວດສອບ", en: "Under Review" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled" },
  canceled: { lo: "ຍົກເລີກ", en: "Cancelled" },
  completed: { lo: "ສຳເລັດ", en: "Completed" },
  closed: { lo: "ປິດແລ້ວ", en: "Closed" },
  verified: { lo: "ຢັ້ງຢືນແລ້ວ", en: "Verified" },
  issued: { lo: "ອອກໃບແລ້ວ", en: "Issued" },
  paid: { lo: "ຊຳລະແລ້ວ", en: "Paid" },
  unpaid: { lo: "ຍັງບໍ່ຊຳລະ", en: "Unpaid" },
  expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
  flagged: { lo: "ຖືກໝາຍ", en: "Flagged" },

  // Mineral movement / e-permit (keep meaning in sync with STATUS_CONFIG in
  // pages/EPermitPageGov.tsx)
  pending_review: { lo: "ລໍຖ້າອະນຸມັດ", en: "Waiting Approval" },
  pending_permit: { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ", en: "Awaiting Certificate" },
  in_transit: { lo: "ກຳລັງເຄື່ອນຍ້າຍ", en: "In Transit" },
  arrived_checkpoint: { lo: "ມາຮອດດ່ານ", en: "Arrived at Checkpoint" },
  arrived: { lo: "ມາຮອດແລ້ວ", en: "Arrived" },
  exported: { lo: "ສົ່ງອອກສຳເລັດ", en: "Exported" },

  // Fleet / machinery / vehicle
  active: { lo: "ໃຊ້ງານຢູ່", en: "Active" },
  inactive: { lo: "ບໍ່ໄດ້ໃຊ້ງານ", en: "Inactive" },
  idle: { lo: "ຫວ່າງ", en: "Idle" },
  in_use: { lo: "ກຳລັງໃຊ້ງານ", en: "In Use" },
  available: { lo: "ພ້ອມໃຊ້ງານ", en: "Available" },
  maintenance: { lo: "ບຳລຸງຮັກສາ", en: "Maintenance" },
  repair: { lo: "ກຳລັງສ້ອມແປງ", en: "Under Repair" },
  broken: { lo: "ເສຍ", en: "Broken" },
};

/**
 * Localize a raw status value. Known enums map to lo/en; unknown values are
 * prettified (in_transit → "In transit") so a snake_case token never leaks.
 * Empty / nullish → "—".
 */
export function localizeStatus(value: unknown, isLo: boolean): string {
  const key = String(value ?? "").trim().toLowerCase();
  if (!key) return "—";
  const entry = STATUS_LABELS[key];
  if (entry) return isLo ? entry.lo : entry.en;
  return String(value)
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}
