// ── Flow 01 · 3-lane approval model (Company → Department → Ministry) ─────────
//
// Pure, framework-free derivation for the annual-plan approval board. Given the
// three independent status axes the backend exposes on
// GET /api/annual-plan-applications/:id (review + payment + certificate), this
// produces the diagram's 4-step workflow tracker and each lane's action chips.
//
// Kept dependency-free so it can be unit-reasoned in isolation; the React board
// (AnnualPlanLaneBoard.tsx) is a thin presentational layer over this model.

/** Review axis — annual_plan_applications.reviewStatus. */
export type ReviewStatus =
  | "draft"
  | "pending_review"
  | "changes_requested"
  | "rejected"
  | "approved"
  | "cancelled";

/** Payment axis — payment order status (GET /:id/payment). */
export type PaymentStatus =
  | "created"
  | "pending"
  | "paid"
  | "failed"
  | "expired"
  | "cancelled"
  | "late_payment"
  | "refunded";

/** Certificate axis — annual_plan_certificates.status. */
export type CertificateStatus =
  | "not_ready"
  | "generating"
  | "issued"
  | "failed"
  | "revoked";

/** Per-step lifecycle state used to colour the tracker. */
export type LaneStepStatus = "done" | "current" | "attention" | "rejected" | "waiting";

export interface LaneStep {
  no: 1 | 2 | 3 | 4;
  key: "submit" | "review" | "payment" | "certificate";
  /** Who owns the step (matches the diagram lane). */
  actor: "company" | "department" | "ministry";
  labelLo: string;
  labelEn: string;
  status: LaneStepStatus;
  /** "Workflow Status" text shown to the right of the step in the diagram. */
  statusLo: string;
  statusEn: string;
  /** Step 4 is system-driven (Auto); the rest are actor On-Click steps. */
  auto: boolean;
}

export type ActionTone = "primary" | "danger" | "warning" | "success" | "neutral";

export interface LaneAction {
  key: string;
  labelLo: string;
  labelEn: string;
  /** On-Click (actor-initiated) vs Auto (system-driven). Drives the red/blue badge. */
  mode: "onclick" | "auto";
  tone: ActionTone;
  /** Whether the action is a legal transition in the current state. */
  available: boolean;
}

export interface LanePillState {
  labelLo: string;
  labelEn: string;
  tone: ActionTone;
}

export interface LaneModel {
  reviewStatus: ReviewStatus;
  paymentStatus: PaymentStatus | null;
  certificateStatus: CertificateStatus | null;
  paid: boolean;
  issued: boolean;
  steps: LaneStep[];
  /** Company lane (บໍລິສัດ). */
  company: { pill: LanePillState; actions: LaneAction[] };
  /** Department of Geology & Mines lane (ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່). */
  department: { actions: LaneAction[] };
  /** Ministry of Industry & Commerce lane (ກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ). */
  ministry: { actions: LaneAction[] };
}

export interface LaneModelInput {
  reviewStatus: string;
  submittedAt?: string | null;
  paymentStatus?: string | null;
  certificateStatus?: string | null;
}

const asReview = (s: string): ReviewStatus =>
  (["draft", "pending_review", "changes_requested", "rejected", "approved", "cancelled"] as const).includes(
    s as ReviewStatus,
  )
    ? (s as ReviewStatus)
    : "draft";

/**
 * Derive the full 3-lane board model from the three status axes.
 *
 * The four tracker steps mirror the Flow-01 diagram:
 *   1. Company submits the annual plan          (บໍລິສັດ)
 *   2. Department reviews / approves            (ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່)
 *   3. Company pays the annual fee via QR       (ຊຳລະຄ່າແຜນປະຈຳປີ)
 *   4. Certificate + Minister auto-signature    (Auto)
 */
export function deriveLaneModel(input: LaneModelInput): LaneModel {
  const reviewStatus = asReview(input.reviewStatus);
  const paymentStatus = (input.paymentStatus as PaymentStatus | null) ?? null;
  const certificateStatus = (input.certificateStatus as CertificateStatus | null) ?? null;

  const submitted = Boolean(input.submittedAt) || reviewStatus !== "draft";
  const approved = reviewStatus === "approved";
  const rejected = reviewStatus === "rejected";
  const cancelled = reviewStatus === "cancelled";
  const pending = reviewStatus === "pending_review";
  const changesRequested = reviewStatus === "changes_requested";
  const paid = paymentStatus === "paid";
  const issued = certificateStatus === "issued";

  // ── Step 1 · Company submit ────────────────────────────────────────────────
  const step1: LaneStep = {
    no: 1,
    key: "submit",
    actor: "company",
    labelLo: "ບໍລິສັດ — ຍື່ນໃບສະໝັກແຜນປະຈຳປີ",
    labelEn: "Company — submit annual plan",
    auto: false,
    ...(submitted
      ? { status: "done" as LaneStepStatus, statusLo: "ສົ່ງເລື່ອງຢື່ນແລ້ວ", statusEn: "Submitted" }
      : changesRequested
        ? { status: "current" as LaneStepStatus, statusLo: "ລໍຖ້າສົ່ງຄືນ", statusEn: "Awaiting resubmit" }
        : { status: "waiting" as LaneStepStatus, statusLo: "ຮ່າງ", statusEn: "Draft" }),
  };

  // ── Step 2 · Department review ─────────────────────────────────────────────
  const step2: LaneStep = {
    no: 2,
    key: "review",
    actor: "department",
    labelLo: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່ — ອະນຸມັດແຜນ",
    labelEn: "Dept. of Geology & Mines — approve plan",
    auto: false,
    ...(rejected
      ? { status: "rejected" as LaneStepStatus, statusLo: "ປະຕິເສດແລ້ວ", statusEn: "Rejected" }
      : approved || paid || issued
        ? { status: "done" as LaneStepStatus, statusLo: "ອະນຸມັດແລ້ວ", statusEn: "Approved" }
        : changesRequested
          ? { status: "attention" as LaneStepStatus, statusLo: "ແຈ້ງແກ້ໄຂ", statusEn: "Revision requested" }
          : pending
            ? { status: "current" as LaneStepStatus, statusLo: "ລໍຖ້າການອະນຸມັດ", statusEn: "Awaiting approval" }
            : { status: "waiting" as LaneStepStatus, statusLo: "ຍັງບໍ່ຮອດ", statusEn: "Not yet" }),
  };

  // ── Step 3 · Payment (QR) ──────────────────────────────────────────────────
  const paymentTrouble = paymentStatus === "failed" || paymentStatus === "expired" || paymentStatus === "late_payment";
  const step3: LaneStep = {
    no: 3,
    key: "payment",
    actor: "company",
    labelLo: "ຊຳລະຄ່າແຜນປະຈຳປີ (QR)",
    labelEn: "Pay annual-plan fee (QR)",
    auto: false,
    ...(paid
      ? { status: "done" as LaneStepStatus, statusLo: "ຈ່າຍແລ້ວ", statusEn: "Paid" }
      : !approved
        ? { status: "waiting" as LaneStepStatus, statusLo: "ຍັງບໍ່ຮອດ", statusEn: "Not yet" }
        : paymentTrouble
          ? { status: "attention" as LaneStepStatus, statusLo: "ຕ້ອງ QR ໃໝ່", statusEn: "New QR needed" }
          : { status: "current" as LaneStepStatus, statusLo: "ລໍຖ້າການຊຳລະ", statusEn: "Awaiting payment" }),
  };

  // ── Step 4 · Certificate + Minister auto-signature (Auto) ───────────────────
  const step4: LaneStep = {
    no: 4,
    key: "certificate",
    actor: "ministry",
    labelLo: "ອອກໃບຢັ້ງຢືນ + ລົງລາຍເຊັນ (ອັດຕະໂນມັດ)",
    labelEn: "Issue certificate + auto-signature",
    auto: true,
    ...(issued
      ? { status: "done" as LaneStepStatus, statusLo: "ອອກໃບຢັ້ງຢືນແລ້ວ", statusEn: "Certificate issued" }
      : certificateStatus === "failed"
        ? { status: "attention" as LaneStepStatus, statusLo: "ອອກໃບບໍ່ສຳເລັດ", statusEn: "Issue failed" }
        : paid
          ? { status: "current" as LaneStepStatus, statusLo: "ກຳລັງອອກໃບ", statusEn: "Generating" }
          : { status: "waiting" as LaneStepStatus, statusLo: "ຍັງບໍ່ຮອດ", statusEn: "Not yet" }),
  };

  // ── Company lane pill (overall company-facing status) ───────────────────────
  const companyPill: LanePillState = issued
    ? { labelLo: "ອອກໃບຢັ້ງຢືນແຜນປະຈຳປີແລ້ວ", labelEn: "Plan certificate issued", tone: "success" }
    : paid
      ? { labelLo: "ຈ່າຍແລ້ວ — ລໍຖ້າໃບຢັ້ງຢືນ", labelEn: "Paid — awaiting certificate", tone: "primary" }
      : approved
        ? { labelLo: "ລໍຖ້າການຊຳລະເງິນ", labelEn: "Awaiting payment", tone: "warning" }
        : rejected
          ? { labelLo: "ຖືກປະຕິເສດ", labelEn: "Rejected", tone: "danger" }
          : cancelled
            ? { labelLo: "ຍົກເລີກແລ້ວ", labelEn: "Cancelled", tone: "neutral" }
            : changesRequested
              ? { labelLo: "ຕ້ອງແກ້ໄຂ ແລະ ສົ່ງຄືນ", labelEn: "Revision requested", tone: "warning" }
              : pending
                ? { labelLo: "ລໍຖ້າອະນຸມັດແຜນປະຈຳປີ", labelEn: "Awaiting plan approval", tone: "warning" }
                : { labelLo: "ຮ່າງ", labelEn: "Draft", tone: "neutral" };

  // T8 cancel is legal from any pre-terminal, pre-payment state.
  const cancellable = reviewStatus === "draft" || pending || changesRequested || rejected;

  const company: LaneModel["company"] = {
    pill: companyPill,
    actions: [
      {
        key: "create",
        labelLo: "+ ສ້າງແຜນປະຈຳປີ",
        labelEn: "+ Create annual plan",
        mode: "onclick",
        tone: "primary",
        available: reviewStatus === "draft",
      },
      {
        key: "submit",
        labelLo: changesRequested || rejected ? "ສົ່ງຄືນ (Resubmit)" : "ສົ່ງແຜນ (Submit)",
        labelEn: changesRequested || rejected ? "Resubmit" : "Submit",
        mode: "onclick",
        tone: "primary",
        available: reviewStatus === "draft" || changesRequested || rejected,
      },
      {
        key: "cancel",
        labelLo: "ຍົກເລີກແຜນ",
        labelEn: "Cancel plan",
        mode: "onclick",
        tone: "danger",
        available: cancellable,
      },
      {
        key: "pay",
        labelLo: "ຊຳລະເງິນ (QR)",
        labelEn: "Pay via QR",
        mode: "onclick",
        tone: "warning",
        available: approved && !paid,
      },
    ],
  };

  const department: LaneModel["department"] = {
    actions: [
      { key: "approve", labelLo: "ອະນຸມັດ", labelEn: "Approve", mode: "onclick", tone: "success", available: pending },
      { key: "reject", labelLo: "ປະຕິເສດ", labelEn: "Reject", mode: "onclick", tone: "danger", available: pending },
      {
        key: "request_changes",
        labelLo: "ແຈ້ງແກ້ໄຂ",
        labelEn: "Request revision",
        mode: "onclick",
        tone: "warning",
        available: pending,
      },
    ],
  };

  const ministry: LaneModel["ministry"] = {
    actions: [
      {
        key: "auto_sign",
        labelLo: "ລົງລາຍເຊັນອັດຕະໂນມັດ",
        labelEn: "Auto-signature",
        mode: "auto",
        tone: "primary",
        // System-driven once the fee is paid; "active" while it runs, "done" once issued.
        available: paid,
      },
    ],
  };

  return {
    reviewStatus,
    paymentStatus,
    certificateStatus,
    paid,
    issued,
    steps: [step1, step2, step3, step4],
    company,
    department,
    ministry,
  };
}
