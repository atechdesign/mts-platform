import type { ESignatureSnapshot, WorkflowStep } from "./calculation-workflow";

/**
 * Helpers for placing an OTP-verified e-signature onto a printed document.
 *
 * The signature slot is chosen from the APPROVING STEP's role (only the actual
 * approver's slot is filled — the other signature columns stay blank). The
 * calculation letter (CAL) reads its signature from the calc-letter approval
 * step; the obligation certificate (OBL) from the commitment-approval step.
 */
export type LetterColumn = "director" | "section" | "creator";

const CANONICAL_TO_COLUMN: Record<string, LetterColumn> = {
  director_general: "director",
  section_head: "section",
  officer: "creator",
};

/** Canonicalize a role label (mirrors ResourceCalculationDetailPage.ROLE_CANONICAL). */
function canonicalRole(role: string | undefined): string {
  if (!role) return "";
  const r = role.trim();
  if (r === "ຫົວໜ້າກົມ" || r === "ຜູ້ອຳນວຍການກົມ" || r === "Director General")
    return "director_general";
  if (r === "ຫົວໜ້າພະແນກ" || r === "Section Head") return "section_head";
  if (
    r === "ວິຊາການ" ||
    r === "ວິຊາການຄິດໄລ່" ||
    r.includes("ເຈົ້າໜ້າທີ") ||
    r.toLowerCase().includes("officer")
  )
    return "officer";
  return r.toLowerCase().replace(/\s+/g, "_");
}

export function roleToLetterColumn(role: string | undefined): LetterColumn | null {
  return CANONICAL_TO_COLUMN[canonicalRole(role)] ?? null;
}

function isCommitmentAction(action: string): boolean {
  const a = action || "";
  return a.includes("ມອບພັນທະ") || a.includes("ໃບຢັ້ງຢືນການມອບ");
}

export interface InjectedSignature {
  column: LetterColumn;
  signatureImage: string;
  stampImage?: string;
  approverName: string;
  signedAt: string;
}

function toInjected(step: WorkflowStep | undefined): InjectedSignature | null {
  const es: ESignatureSnapshot | undefined = step?.eSignature;
  if (!es?.signatureImage) return null;
  // Prefer the step's role for the column; fall back to the snapshot's role.
  const column =
    roleToLetterColumn(step?.role) || roleToLetterColumn(es.approverRole) || "director";
  return {
    column,
    signatureImage: es.signatureImage,
    stampImage: es.stampImage,
    approverName: es.approverName,
    signedAt: es.signedAt,
  };
}

/** E-signature to render on the calculation letter (CAL). */
export function getCalcLetterSignature(
  steps: WorkflowStep[] | undefined,
): InjectedSignature | null {
  if (!Array.isArray(steps)) return null;
  const step = steps.find(
    (s) => s?.eSignature?.signatureImage && !isCommitmentAction(s.action || ""),
  );
  return toInjected(step);
}

/**
 * ALL e-signatures to render on the calculation letter (CAL), keyed by column.
 * Unlike getCalcLetterSignature (single, legacy), this collects every OTP-signed
 * approve step so the three signature columns (creator / section / director)
 * fill independently as each official signs. Commitment (OBL) and system/auto
 * steps are excluded — only manual OTP approve steps sign the letter.
 */
export function getCalcLetterSignatures(
  steps: WorkflowStep[] | undefined,
): Partial<Record<LetterColumn, InjectedSignature>> {
  const out: Partial<Record<LetterColumn, InjectedSignature>> = {};
  if (!Array.isArray(steps)) return out;
  for (const step of steps) {
    if (!step?.eSignature?.signatureImage) continue;
    if (isCommitmentAction(step.action || "")) continue;
    if (step.stepType && step.stepType !== "approve") continue;
    const inj = toInjected(step);
    if (inj && !out[inj.column]) out[inj.column] = inj;
  }
  return out;
}

/** E-signature to render on the obligation certificate (OBL). */
export function getObligationSignature(
  steps: WorkflowStep[] | undefined,
): InjectedSignature | null {
  if (!Array.isArray(steps)) return null;
  const step = steps.find(
    (s) => s?.eSignature?.signatureImage && isCommitmentAction(s.action || ""),
  );
  return toInjected(step);
}

/** Short DD/MM/YYYY for the signed-on line under an injected signature. */
export function formatSignedDate(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}
