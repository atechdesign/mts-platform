/**
 * Resource-calculation MOVEMENT workflow (AI-267) — pure, DB-free helpers.
 *
 * The 5-step movement-tracking flow (ໂມດູນຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ) reuses the
 * existing resource-calculation engine (`calculations-workflow.ts` +
 * `calculations.ts` + the Flow 03 outbox issuers). This module encodes ONLY the
 * new, spec-locked invariants that the engine did not already carry:
 *
 *   1. the `awaiting_calculation` entry state and the contract status set that
 *      spans the admin + company portals;
 *   2. the company-facing 3-status collapse (the company never sees the internal
 *      per-department signing steps — only ລໍຖ້າຄິດໄລ່ / ລໍຖ້າຊຳລະ / ອອກໃບຢັ້ງຢືນແລ້ວ);
 *   3. the cross-department signer binding per step (the generic 3-signer engine
 *      is department-agnostic; this pins each signature to the correct ກົມ).
 *
 * Kept pure so it is unit-testable without a DB / express and can be imported by
 * both the trigger handler and the company-scoped read route. Spec source: AI-266
 * requester confirmation (2026-07-14) + AI-267 description.
 */

/** The full contract status set, shared by admin + company portals. */
export const RESOURCE_MOVEMENT_STATUSES = [
  "awaiting_calculation",
  "pending_dept_head",
  "pending_director",
  "pending_payment",
  "pending_issuance",
  "issued",
  "rejected",
] as const;

export type ResourceMovementStatus = (typeof RESOURCE_MOVEMENT_STATUSES)[number];

/** New entry state created by the quality-control trigger (ລໍຖ້າຄິດໄລ່). */
export const AWAITING_CALCULATION = "awaiting_calculation";

/** The three states a company user is ever allowed to see (per requester UI). */
export type CompanyCalcStatus =
  | "awaiting_calculation"
  | "pending_payment"
  | "issued"
  | "rejected";

/**
 * Collapse an internal engine status (the richer `CalculationStatus` set used by
 * the admin workflow — pending_officer / pending_section_head / pending_director
 * / pending_commitment_approval / pending_permit / approved / …) down to the
 * single bucket a company is allowed to see. This is the guard that stops the
 * portal from leaking which department is currently signing inside a ກົມ.
 */
export function collapseCompanyCalcStatus(
  internalStatus: string | null | undefined,
): CompanyCalcStatus {
  const s = String(internalStatus ?? "").trim().toLowerCase();
  switch (s) {
    // Terminal / rejected — surfaced as-is so the company knows it stopped.
    case "rejected":
    case "cancelled":
      return "rejected";
    // Post-payment issuance + done → the company sees "certificates issued".
    case "issued":
    case "approved":
    case "pending_issuance":
    case "pending_commitment_approval":
    case "pending_permit":
      return "issued";
    // The one state where the company must act (scan QR / pay).
    case "pending_payment":
      return "pending_payment";
    // Everything before payment (awaiting calc + the three internal signatures)
    // collapses to a single "waiting for the department to calculate" bucket.
    case "awaiting_calculation":
    case "pending":
    case "pending_officer":
    case "pending_dept_head":
    case "pending_section_head":
    case "pending_director":
    case "draft":
    default:
      return "awaiting_calculation";
  }
}

/** Lao label for a collapsed company status (mirrors the requester's screen). */
export function companyCalcStatusLabelLao(status: CompanyCalcStatus): string {
  switch (status) {
    case "pending_payment":
      return "ລໍຖ້າຊຳລະ";
    case "issued":
      return "ອອກໃບຢັ້ງຢືນ ແລະ ໜັງສືເຄື່ອນຍ້າຍແລ້ວ";
    case "rejected":
      return "ຖືກປະຕິເສດ";
    case "awaiting_calculation":
    default:
      return "ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ";
  }
}

/** The two government departments (ກົມ) that own signatures in this flow. */
export const RESOURCE_MOVEMENT_DEPARTMENTS = {
  /** ກົມຄຸ້ມຄອງຊັບສິນ — State Assets. Owns calculation + movement certificate. */
  asset: { key: "asset", nameLao: "ກົມຄຸ້ມຄອງຊັບສິນ", ownerRole: "asset_director" },
  /** ກົມສ່ວຍສາອາກອນ — Tax/Revenue. Owns dept-head + director + commitment cert. */
  tax: { key: "tax", nameLao: "ກົມສ່ວຍສາອາກອນ", ownerRole: "tax_director" },
} as const;

export type ResourceMovementDepartmentKey =
  keyof typeof RESOURCE_MOVEMENT_DEPARTMENTS;

/**
 * Per-step department binding for the ໜັງສືຄິດໄລ່ signature chain and the two
 * auto-issued certificates. `matchAction` locates the engine step by KEYWORD
 * (never by array index — see the calculations-workflow.ts regression guard).
 */
export interface ResourceMovementSignerBinding {
  /** Stable identifier for the signature slot. */
  key:
    | "calculator"
    | "dept_head"
    | "director"
    | "commitment_certificate"
    | "movement_certificate";
  /** Lao position that signs this slot. */
  positionLao: string;
  /** Which ກົມ this signer belongs to. */
  department: ResourceMovementDepartmentKey;
  /** Substring that identifies the engine step's action/role for this slot. */
  matchKeyword: string;
  /** Whether a human OTP e-sign is required (auto certs are stamped post-pay). */
  humanSign: boolean;
}

/**
 * Locked signer chain (AI-266 requester confirmation):
 *   ໜັງສືຄິດໄລ່: ຜູ້ຄິດໄລ່ (asset) → ຫົວໜ້າພະແນກ (tax) → ຫົວໜ້າກົມ (tax)
 *   ໃບຢັ້ງຢືນມອບພັນທະ:  ຫົວໜ້າກົມ ກົມສ່ວຍສາອາກອນ (tax)   — auto after payment
 *   ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍ: ຫົວໜ້າກົມ ກົມຄຸ້ມຄອງຊັບສິນ (asset) — auto after payment
 */
export const RESOURCE_MOVEMENT_SIGNERS: ResourceMovementSignerBinding[] = [
  {
    key: "calculator",
    positionLao: "ຜູ້ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    department: "asset",
    matchKeyword: "ວິຊາການ",
    humanSign: true,
  },
  {
    key: "dept_head",
    positionLao: "ຫົວໜ້າພະແນກ",
    department: "tax",
    matchKeyword: "ຫົວໜ້າພະແນກ",
    humanSign: true,
  },
  {
    key: "director",
    positionLao: "ຫົວໜ້າກົມ",
    department: "tax",
    matchKeyword: "ອອກໜັງສືຄິດໄລ່",
    humanSign: true,
  },
  {
    key: "commitment_certificate",
    positionLao: "ຫົວໜ້າກົມ ກົມສ່ວຍສາອາກອນ",
    department: "tax",
    matchKeyword: "ມອບພັນທະ",
    humanSign: false,
  },
  {
    key: "movement_certificate",
    positionLao: "ຫົວໜ້າກົມ ກົມຄຸ້ມຄອງຊັບສິນ",
    department: "asset",
    matchKeyword: "ເຄື່ອນຍ້າຍ",
    humanSign: false,
  },
];

/** Department owning a given signer slot (spec lookup for approver pinning). */
export function departmentForSigner(
  key: ResourceMovementSignerBinding["key"],
): (typeof RESOURCE_MOVEMENT_DEPARTMENTS)[ResourceMovementDepartmentKey] | null {
  const binding = RESOURCE_MOVEMENT_SIGNERS.find((b) => b.key === key);
  if (!binding) return null;
  return RESOURCE_MOVEMENT_DEPARTMENTS[binding.department];
}

/**
 * Given the enrolled government users (id/email/role/department), return the
 * approver e-mails that should be pinned onto each HUMAN signature step, keyed
 * by the engine-step keyword. A step with no matching user is left unpinned so
 * the engine's role-based fallback still applies (never blocks the flow).
 */
export interface EnrolledGovUser {
  email: string;
  role?: string | null;
  department?: string | null;
}

export function pinnedApproverEmailsByKeyword(
  users: readonly EnrolledGovUser[],
): Array<{ matchKeyword: string; emails: string[] }> {
  return RESOURCE_MOVEMENT_SIGNERS.filter((b) => b.humanSign).map((binding) => {
    const dept = RESOURCE_MOVEMENT_DEPARTMENTS[binding.department];
    const emails = users
      .filter((u) => {
        const role = String(u.role ?? "").trim().toLowerCase();
        const deptName = String(u.department ?? "").trim();
        return role === dept.ownerRole || deptName === dept.nameLao;
      })
      .map((u) => String(u.email ?? "").trim().toLowerCase())
      .filter(Boolean);
    return { matchKeyword: binding.matchKeyword, emails: Array.from(new Set(emails)) };
  });
}
