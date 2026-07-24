export type OfficialDocumentTemplateKey =
  | "royalty_calculation"
  | "royalty_certificate"
  | "movement_permit"
  | "concession_notice"
  | "other_obligation_notice"
  | "concession_certificate"
  | "other_obligation_certificate";

type TemplateCode = {
  typeCode: "CAL" | "CER" | "MOV" | "NOT";
  unitCode: "TAX" | "SPD";
};

const TEMPLATE_CODES: Record<OfficialDocumentTemplateKey, TemplateCode> = {
  royalty_calculation: { unitCode: "TAX", typeCode: "CAL" },
  royalty_certificate: { unitCode: "TAX", typeCode: "CER" },
  movement_permit: { unitCode: "SPD", typeCode: "MOV" },
  concession_notice: { unitCode: "SPD", typeCode: "NOT" },
  other_obligation_notice: { unitCode: "SPD", typeCode: "NOT" },
  concession_certificate: { unitCode: "SPD", typeCode: "CER" },
  other_obligation_certificate: { unitCode: "SPD", typeCode: "CER" },
};

const OFFICIAL_DOCUMENT_PATTERN =
  /^(\d{1,5})\/(\d{2})-MTS-(TAX|SPD)\/(CAL|CER|MOV|NOT)$/i;
const LEGACY_BILLING_NOTICE_PATTERN = /^BN-(\d{4})-(\d{3,5})\/(FD|CC)$/i;

function toDate(value?: string | Date | null): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

function padSequence(sequence: number): string {
  return Math.max(1, Math.trunc(sequence)).toString().padStart(5, "0");
}

function getYearFragment(value?: string | Date | null): string {
  return String(toDate(value).getFullYear()).slice(-2);
}

function extractTrailingSequenceFromId(value?: string | null): number | null {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    return null;
  }
  const groups = normalized.match(/\d+/g);
  if (!groups || groups.length === 0) {
    return null;
  }
  return Number.parseInt(groups[groups.length - 1], 10);
}

export function formatOfficialDocumentNumber(
  sequence: number,
  dateLike: string | Date | null | undefined,
  templateKey: OfficialDocumentTemplateKey,
): string {
  const template = TEMPLATE_CODES[templateKey];
  return `${padSequence(sequence)}/${getYearFragment(dateLike)}-MTS-${template.unitCode}/${template.typeCode}`;
}

export function extractDocumentSequence(value?: string | null): number | null {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    return null;
  }

  const officialMatch = normalized.match(OFFICIAL_DOCUMENT_PATTERN);
  if (officialMatch) {
    return Number.parseInt(officialMatch[1], 10);
  }

  const legacyBillingMatch = normalized.match(LEGACY_BILLING_NOTICE_PATTERN);
  if (legacyBillingMatch) {
    return Number.parseInt(legacyBillingMatch[2], 10);
  }

  const slashMatch = normalized.match(/^(\d{1,5})\//);
  if (slashMatch) {
    return Number.parseInt(slashMatch[1], 10);
  }

  if (/^\d+$/.test(normalized)) {
    return Number.parseInt(normalized, 10);
  }

  return null;
}

export function resolveOfficialDocumentNumber({
  raw,
  dateLike,
  fallbackId,
  templateKey,
}: {
  raw?: string | null;
  dateLike?: string | Date | null;
  fallbackId?: string | null;
  templateKey: OfficialDocumentTemplateKey;
}): string {
  const normalized = String(raw ?? "").trim();
  const template = TEMPLATE_CODES[templateKey];
  const officialMatch = normalized.match(OFFICIAL_DOCUMENT_PATTERN);

  if (officialMatch) {
    const sequence = Number.parseInt(officialMatch[1], 10);
    const yearFragment = officialMatch[2];
    return `${padSequence(sequence)}/${yearFragment}-MTS-${template.unitCode}/${template.typeCode}`;
  }

  const legacyBillingMatch = normalized.match(LEGACY_BILLING_NOTICE_PATTERN);
  if (legacyBillingMatch) {
    const sequence = Number.parseInt(legacyBillingMatch[2], 10);
    const yearFragment = legacyBillingMatch[1].slice(-2);
    return `${padSequence(sequence)}/${yearFragment}-MTS-${template.unitCode}/${template.typeCode}`;
  }

  const sequence =
    extractDocumentSequence(normalized) ||
    extractTrailingSequenceFromId(fallbackId);
  if (!sequence) {
    return "";
  }

  return formatOfficialDocumentNumber(sequence, dateLike, templateKey);
}

export function getCalculationDocumentNumbers(calc: {
  createdAt?: string | null;
  documentNumber?: string | null;
  id?: string | null;
}) {
  return {
    calculationNumber: resolveOfficialDocumentNumber({
      raw: calc.documentNumber,
      dateLike: calc.createdAt,
      fallbackId: calc.id,
      templateKey: "royalty_calculation",
    }),
    royaltyCertificateNumber: resolveOfficialDocumentNumber({
      raw: calc.documentNumber,
      dateLike: calc.createdAt,
      fallbackId: calc.id,
      templateKey: "royalty_certificate",
    }),
  };
}

export function getMovementPermitDocumentNumber(permit: {
  createdAt?: string | null;
  id?: string | null;
  movementCertNumber?: string | null;
  permitDate?: string | null;
  requestDate?: string | null;
}): string {
  return resolveOfficialDocumentNumber({
    raw: permit.movementCertNumber,
    dateLike: permit.permitDate || permit.requestDate || permit.createdAt,
    fallbackId: permit.id,
    templateKey: "movement_permit",
  });
}

export function getBillingNoticeDocumentNumber(notice: {
  id?: string | null;
  issueDate?: string | null;
  type?: "concession" | "fund" | null;
}): string {
  return resolveOfficialDocumentNumber({
    raw: notice.id,
    dateLike: notice.issueDate,
    fallbackId: notice.id,
    templateKey:
      notice.type === "fund"
        ? "other_obligation_notice"
        : "concession_notice",
  });
}

export function getSpdCertificateDocumentNumber(input: {
  certificateNumber?: string | null;
  certificateDate?: string | null;
  noticeNumber?: string | null;
  noticeDate?: string | null;
  type?: "concession" | "fund" | null;
}): string {
  return resolveOfficialDocumentNumber({
    raw: input.certificateNumber || input.noticeNumber,
    dateLike: input.certificateDate || input.noticeDate,
    fallbackId: input.noticeNumber,
    templateKey:
      input.type === "fund"
        ? "other_obligation_certificate"
        : "concession_certificate",
  });
}

export function sanitizeDocumentNumberForFilename(value?: string | null): string {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    return "document";
  }
  return normalized.replace(/[\\/:*?"<>|]/g, "-");
}

/**
 * Editable PREVIEW default for free-text reference numbers — the company
 * proposal letter, the royalty receipt, and the sale-purchase contract.
 * Mirrors the placeholder formats shown in the forms (e.g. MOF-2026-1234,
 * RCPT-2026-1234, CTR-2026-1234). These are convenience defaults the user
 * overwrites with the real document number; real allocation/uniqueness
 * should be enforced by the API on submit.
 */
export function makeReferenceNumber(prefix: string): string {
  const year = new Date().getFullYear();
  const seq = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}-${year}-${seq}`;
}
