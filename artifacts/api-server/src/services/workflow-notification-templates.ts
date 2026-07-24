/**
 * Workflow v2 notification templates (Phase 0 / Task 0.3).
 *
 * Stable event keys → Lao/English copy + per-app deep links (Appendix C.4).
 * Pure + dependency-free so rendering is unit-testable. The dispatcher redacts
 * params before they reach here, but templates still only read whitelisted,
 * non-sensitive fields (ids, counts, names) — never a token/secret/amount blob.
 *
 * NOTE: the Lao/English strings here are PLACEHOLDER copy that the Phase 2/4/6
 * UX work finalizes with proper localization. What is stable is the event-key
 * set, the render interface and the deep-link map.
 */

export type NotificationAudience =
  | "company"
  | "dgm"
  | "officer"
  | "ops"
  | "state_assets"
  | "government";

export interface NotificationDeepLinks {
  admin?: string;
  portal?: string;
  app?: string;
}

export interface RenderedNotification {
  title: string;
  body: string;
}

export interface NotificationTemplate {
  key: string;
  audience: NotificationAudience;
  render(params: Record<string, unknown>, locale: "lo" | "en"): RenderedNotification;
  deepLink(params: Record<string, unknown>): NotificationDeepLinks;
}

const str = (v: unknown, fallback = ""): string =>
  v === null || v === undefined ? fallback : String(v);

function make(
  key: string,
  audience: NotificationAudience,
  lo: (p: Record<string, unknown>) => RenderedNotification,
  en: (p: Record<string, unknown>) => RenderedNotification,
  deepLink: (p: Record<string, unknown>) => NotificationDeepLinks,
): NotificationTemplate {
  return {
    key,
    audience,
    render: (p, locale) => (locale === "en" ? en(p) : lo(p)),
    deepLink,
  };
}

export const WORKFLOW_NOTIFICATION_TEMPLATES: Record<string, NotificationTemplate> = {
  "annual_plan.submitted": make(
    "annual_plan.submitted",
    "dgm",
    (p) => ({ title: "ແຜນປະຈຳປີໃໝ່ລໍຖ້າພິຈາລະນາ", body: `ບໍລິສັດ ${str(p.companyName, "—")} ສົ່ງແຜນປະຈຳປີ ${str(p.planYear)} ເພື່ອພິຈາລະນາ` }),
    (p) => ({ title: "New annual plan awaiting review", body: `${str(p.companyName, "A company")} submitted the ${str(p.planYear)} annual plan for review` }),
    (p) => ({ admin: `/approval-management?tab=annual_plan&id=${str(p.applicationId)}` }),
  ),
  "annual_plan.changes_requested": make(
    "annual_plan.changes_requested",
    "company",
    () => ({ title: "ຕ້ອງແກ້ໄຂແຜນປະຈຳປີ", body: "ກົມທໍລະນີສາດຂໍໃຫ້ແກ້ໄຂບາງລາຍການໃນແຜນປະຈຳປີຂອງທ່ານ ແລ້ວສົ່ງຄືນ" }),
    () => ({ title: "Annual plan changes requested", body: "DGM requested changes to your annual plan — review the highlighted fields and resubmit" }),
    (p) => ({ portal: `/quota/my-requests/${str(p.applicationId)}`, app: `/annual-plan-detail?id=${str(p.applicationId)}` }),
  ),
  "annual_plan.rejected": make(
    "annual_plan.rejected",
    "company",
    () => ({ title: "ແຜນປະຈຳປີຖືກປະຕິເສດ", body: "ແຜນປະຈຳປີຂອງທ່ານຖືກປະຕິເສດ — ເບິ່ງເຫດຜົນໃນລາຍລະອຽດ" }),
    () => ({ title: "Annual plan rejected", body: "Your annual plan was rejected — see the reason in the detail view" }),
    (p) => ({ portal: `/quota/my-requests/${str(p.applicationId)}` }),
  ),
  "annual_plan.payment_qr_issued": make(
    "annual_plan.payment_qr_issued",
    "company",
    () => ({ title: "QR ຊຳລະຄ່າທຳນຽມພ້ອມແລ້ວ", body: "ແຜນປະຈຳປີໄດ້ຮັບການອະນຸມັດ — ກະລຸນາຊຳລະຄ່າທຳນຽມຜ່ານ QR ກ່ອນໝົດອາຍຸ" }),
    () => ({ title: "Payment QR ready", body: "Your annual plan is approved — pay the fee via the QR before it expires" }),
    (p) => ({ portal: `/quota/my-requests/${str(p.applicationId)}`, app: `/payments` }),
  ),
  "annual_plan.paid_signer_unavailable": make(
    "annual_plan.paid_signer_unavailable",
    "ops",
    (p) => ({ title: "ຊຳລະແລ້ວແຕ່ບໍ່ມີຜູ້ເຊັນ", body: `ແຜນ ${str(p.applicationId)} ຊຳລະແລ້ວແຕ່ບໍ່ພົບຜູ້ມີສິດເຊັນ — ຕ້ອງແກ້ໄຂ` }),
    (p) => ({ title: "Paid but no signer", body: `Application ${str(p.applicationId)} is paid but no active signer was found — needs attention` }),
    (p) => ({ admin: `/annual-plan?id=${str(p.applicationId)}` }),
  ),
  "annual_plan.certificate_issued": make(
    "annual_plan.certificate_issued",
    "company",
    () => ({ title: "ອອກໃບຮັບຮອງແຜນປະຈຳປີແລ້ວ", body: "ໃບຮັບຮອງຖືກອອກແລ້ວ — ດາວໂຫຼດ/ກວດສອບ ແລະ ສ້າງແຜນຈຳໜ່າຍ ເພື່ອສົ່ງກວດຄຸນນະພາບ" }),
    () => ({ title: "Annual certificate issued", body: "Your certificate is issued — download/verify it and proceed to a Sales Plan + quality inspection" }),
    (p) => ({ portal: `/quota/my-requests/${str(p.applicationId)}`, app: `/annual-plan-certificate?id=${str(p.certificateId)}` }),
  ),
  "quality.request_submitted": make(
    "quality.request_submitted",
    "dgm",
    (p) => ({ title: "ຄຳຂໍກວດຄຸນນະພາບໃໝ່", body: `ບໍລິສັດ ${str(p.companyName, "—")} ຂໍກວດຄຸນນະພາບ — ລໍຖ້ານັດໝາຍ` }),
    (p) => ({ title: "New quality inspection request", body: `${str(p.companyName, "A company")} requested a quality inspection — schedule an appointment` }),
    (p) => ({ admin: `/quality-inspections/${str(p.requestId)}` }),
  ),
  "quality.appointment_scheduled": make(
    "quality.appointment_scheduled",
    "company",
    (p) => ({ title: "ນັດໝາຍກວດຄຸນນະພາບ", body: `ນັດກວດຄຸນນະພາບ: ${str(p.scheduledAt)} ທີ່ ${str(p.location, "—")}` }),
    (p) => ({ title: "Inspection scheduled", body: `Quality inspection scheduled for ${str(p.scheduledAt)} at ${str(p.location, "—")}` }),
    (p) => ({ portal: `/quality-inspections/${str(p.requestId)}`, app: `/quality-inspection-detail?id=${str(p.requestId)}` }),
  ),
  "quality.inspection_assigned": make(
    "quality.inspection_assigned",
    "officer",
    (p) => ({ title: "ໄດ້ຮັບມອບໝາຍໃຫ້ກວດຄຸນນະພາບ", body: `ທ່ານໄດ້ຮັບມອບໝາຍໃຫ້ກວດຄຸນນະພາບ ${str(p.requestId)} — ດາວໂຫຼດ dossier ກ່ອນລົງພາກສະໜາມ` }),
    (p) => ({ title: "Inspection assigned", body: `You're assigned to inspection ${str(p.requestId)} — download the offline dossier before fieldwork` }),
    (p) => ({ app: `/quality-inspection-detail?id=${str(p.requestId)}` }),
  ),
  "sales_declaration.issued": make(
    "sales_declaration.issued",
    "company",
    () => ({ title: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍແລ້ວ", body: "ຜ່ານການກວດຄຸນນະພາບ — ລະບົບອອກໜັງສືແຈ້ງຈຳໜ່າຍ ແລະ ເລີ່ມການຄິດໄລ່ຄ່າຊັບພະຍາກອນ" }),
    () => ({ title: "Sales Declaration issued", body: "Inspection passed — a Sales Declaration was issued and the resource calculation has started" }),
    (p) => ({ portal: `/sales-declarations/${str(p.salesDeclarationId)}`, admin: `/sales-declarations/${str(p.salesDeclarationId)}` }),
  ),
  "movement.status_changed": make(
    "movement.status_changed",
    "company",
    (p) => ({ title: "ສະຖານະການເຄື່ອນຍ້າຍປ່ຽນ", body: `ໃບກຳກັບ ${str(p.manifestId)}: ${str(p.physicalStatus)}` }),
    (p) => ({ title: "Movement status changed", body: `Manifest ${str(p.manifestId)}: ${str(p.physicalStatus)}` }),
    (p) => ({ portal: `/transport-manifest?id=${str(p.manifestId)}`, app: `/trip-tracking?id=${str(p.manifestId)}` }),
  ),

  // ── Flow 04 — Conditional Transport Authorization (Appendix C.4/C.5) ────────
  "transport_movement.scenario_decided": make(
    "transport_movement.scenario_decided",
    "company",
    (p) => ({ title: "ຜົນຕັດສິນເສັ້ນທາງການຂົນສົ່ງ", body: `ຄຳຂໍ ${str(p.requestId)}: ${str(p.scenario)} (ກົດລະບຽບ v${str(p.ruleVersion)}) — ດຳເນີນຂັ້ນຕໍ່ໄປ` }),
    (p) => ({ title: "Transport scenario decided", body: `Request ${str(p.requestId)}: ${str(p.scenario)} (rule v${str(p.ruleVersion)}) — see the next prerequisite` }),
    (p) => ({ portal: `/transport-requests/${str(p.requestId)}`, app: `/transport-request-detail?id=${str(p.requestId)}` }),
  ),
  "transport_movement.changes_requested": make(
    "transport_movement.changes_requested",
    "company",
    () => ({ title: "ຕ້ອງແກ້ໄຂຄຳຂໍຂົນສົ່ງ", body: "ລັດຖະການຂໍໃຫ້ແກ້ໄຂຂໍ້ເທັດຈິງບາງລາຍການ ແລ້ວສົ່ງຄືນ" }),
    () => ({ title: "Transport request changes requested", body: "Government requested changes to your request facts — edit and resubmit" }),
    (p) => ({ portal: `/transport-requests/${str(p.requestId)}` }),
  ),
  "transport_tax.qr_issued": make(
    "transport_tax.qr_issued",
    "company",
    () => ({ title: "QR ຊຳລະຄ່າພາສີຂົນສົ່ງພ້ອມແລ້ວ", body: "ກະລຸນາຊຳລະຄ່າພາສີການອະນຸຍາດຂົນສົ່ງຜ່ານ QR ກ່ອນໝົດອາຍຸ" }),
    () => ({ title: "Transport tax QR ready", body: "Pay the transport-authorization tax via the QR before it expires" }),
    (p) => ({ portal: `/transport-requests/${str(p.requestId)}`, app: `/payments` }),
  ),
  "movement_epermit.issued": make(
    "movement_epermit.issued",
    "company",
    (p) => ({ title: "ອອກ E-Permit ແລ້ວ", body: `ໃບອະນຸຍາດເຄື່ອນຍ້າຍ (E-Permit) ${str(p.permitId)} ຖືກອອກແລ້ວ — ຍັງບໍ່ໄດ້ໝາຍວ່າ ອອກເດີນທາງ` }),
    (p) => ({ title: "E-Permit issued", body: `Movement E-Permit ${str(p.permitId)} issued — issuance is not departure` }),
    (p) => ({ portal: `/transport-requests/${str(p.requestId)}`, app: `/epermit-detail?id=${str(p.permitId)}` }),
  ),

  // ── Flow 05 — Three-dimension Monitoring (advisory only, no auto-hold) ──────
  "monitoring_alert.opened": make(
    "monitoring_alert.opened",
    "government",
    (p) => ({ title: `ແຈ້ງເຕືອນຕິດຕາມ (${str(p.severity)})`, body: `ພົບເຫດການ ${str(p.alertType)} ຢູ່ ${str(p.subject, "—")} — ຮັບຮູ້/ແກ້ໄຂ (ບໍ່ໄດ້ກັກລົດອັດຕະໂນມັດ)` }),
    (p) => ({ title: `Monitoring alert (${str(p.severity)})`, body: `${str(p.alertType)} detected on ${str(p.subject, "—")} — acknowledge/resolve (no automatic hold)` }),
    (p) => ({ admin: `/iot-monitoring?alert=${str(p.alertId)}`, portal: `/monitoring?alert=${str(p.alertId)}` }),
  ),

  // ── Flow 06 — Export Checkpoint Verification ────────────────────────────────
  "checkpoint.arrived": make(
    "checkpoint.arrived",
    "company",
    (p) => ({ title: "ລົດຮອດດ່ານແລ້ວ", body: `ໃບກຳກັບ ${str(p.manifestId)} ຮອດດ່ານ ${str(p.checkpointName, "—")} — ລໍຖ້າກວດ` }),
    (p) => ({ title: "Vehicle arrived at checkpoint", body: `Manifest ${str(p.manifestId)} arrived at ${str(p.checkpointName, "—")} — awaiting inspection` }),
    (p) => ({ portal: `/transport-manifest?id=${str(p.manifestId)}`, app: `/trip-tracking?id=${str(p.manifestId)}` }),
  ),
  "checkpoint.held": make(
    "checkpoint.held",
    "company",
    (p) => ({ title: "ຖືກກັກທີ່ດ່ານ", body: `ໃບກຳກັບ ${str(p.manifestId)} ຖືກກັກ — ເບິ່ງເຫດຜົນ ແລະ ການດຳເນີນທີ່ຕ້ອງການ` }),
    (p) => ({ title: "Held at checkpoint", body: `Manifest ${str(p.manifestId)} is held — see the reason and required action` }),
    (p) => ({ portal: `/transport-manifest?id=${str(p.manifestId)}`, app: `/trip-tracking?id=${str(p.manifestId)}` }),
  ),
  "checkpoint.export_cleared": make(
    "checkpoint.export_cleared",
    "company",
    (p) => ({ title: "ຜ່ານດ່ານສົ່ງອອກແລ້ວ", body: `ໃບກຳກັບ ${str(p.manifestId)} ຜ່ານການກວດປ່ອຍທີ່ດ່ານສົ່ງອອກ — ລໍຖ້າຢືນຢັນ ອອກດ່ານ` }),
    (p) => ({ title: "Export cleared", body: `Manifest ${str(p.manifestId)} cleared the export checkpoint — awaiting the separate exit confirmation` }),
    (p) => ({ portal: `/transport-manifest?id=${str(p.manifestId)}`, app: `/trip-tracking?id=${str(p.manifestId)}` }),
  ),
  "checkpoint.export_exited": make(
    "checkpoint.export_exited",
    "company",
    (p) => ({ title: "ອອກດ່ານສົ່ງອອກແລ້ວ", body: `ໃບກຳກັບ ${str(p.manifestId)} ອອກດ່ານສົ່ງອອກແລ້ວ (export_exited) — ບໍ່ໄດ້ໝາຍວ່າ ຮອດປາຍທາງ` }),
    (p) => ({ title: "Export exited", body: `Manifest ${str(p.manifestId)} has exited the export checkpoint (not destination arrival)` }),
    (p) => ({ portal: `/transport-manifest?id=${str(p.manifestId)}`, app: `/trip-tracking?id=${str(p.manifestId)}` }),
  ),
};

export function getNotificationTemplate(
  eventKey: string,
): NotificationTemplate | undefined {
  return WORKFLOW_NOTIFICATION_TEMPLATES[eventKey];
}
