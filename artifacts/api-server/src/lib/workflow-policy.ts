export class WorkflowPolicyError extends Error {
  code: string;
  remaining?: number;

  constructor(message: string, code: string, extra?: { remaining?: number }) {
    super(message);
    this.name = "WorkflowPolicyError";
    this.code = code;
    this.remaining = extra?.remaining;
  }
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function normalizeMineralName(value: unknown): string {
  const v = String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  switch (v) {
    case "gold":
    case "ຄໍາ":
    case "ຄຳ":
    case "ທອງຄຳ":
    case "ທອງຄໍາ":
      return "gold";
    case "copper":
    case "ທອງແດງ":
      return "copper";
    case "iron":
    case "iron ore":
    case "ເຫຼັກ":
    case "ແຮ່ເຫຼັກ":
      return "iron";
    case "coal":
    case "ຖ່ານຫີນ":
      return "coal";
    case "potash":
    case "ໂພແທດ":
    case "ເກືອໂປຕັສ":
      return "potash";
    case "tin":
    case "ຊືນ":
    case "ກົ່ວ":
      return "tin";
    case "zinc":
    case "ສັງກະສີ":
      return "zinc";
    default:
      return v;
  }
}

export function mineralAllowedByConcession(
  requestedMineral: unknown,
  allowedMinerals: unknown,
): boolean {
  const requested = normalizeMineralName(requestedMineral);
  const allowed = Array.isArray(allowedMinerals) ? allowedMinerals : [];
  if (!requested || allowed.length === 0) return true;
  return allowed.some((m) => normalizeMineralName(m) === requested);
}

export function isApprovedWorkflowStatus(value: unknown): boolean {
  return String(value ?? "").trim().toLowerCase() === "approved";
}

export function isActiveQuotaPlanStatus(value: unknown): boolean {
  return String(value ?? "active").trim().toLowerCase() === "active";
}

export function getQuotaSaleRequestedTotal(input: Record<string, unknown>): number {
  const explicit = toNumber(input.qtyTotal ?? input.qty_total);
  if (explicit > 0) return explicit;
  return toNumber(input.qtyExport ?? input.qty_export) + toNumber(input.qtyDomestic ?? input.qty_domestic);
}

export function assertPositiveQuotaSaleRequest(input: Record<string, unknown>): number {
  const requested = getQuotaSaleRequestedTotal(input);
  if (!Number.isFinite(requested) || requested <= 0) {
    throw new WorkflowPolicyError(
      "Sales plan quantity must be greater than zero",
      "QUOTA_AMOUNT_REQUIRED",
    );
  }
  return requested;
}

export function assertQuotaSaleWithinRemaining(
  input: Record<string, unknown>,
  remainingValue: unknown,
): number {
  const requested = assertPositiveQuotaSaleRequest(input);
  const remaining = toNumber(remainingValue);
  if (Number.isFinite(remaining) && remaining >= 0 && requested > remaining) {
    throw new WorkflowPolicyError(
      `QUOTA_OVERFLOW: requested ${requested.toLocaleString()} exceeds remaining ${remaining.toLocaleString()}`,
      "QUOTA_OVERFLOW",
      { remaining },
    );
  }
  return requested;
}
