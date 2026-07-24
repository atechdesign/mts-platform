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

export function isOfficialDocumentNumber(
  value: string | null | undefined,
  templateKey?: OfficialDocumentTemplateKey,
): boolean {
  const normalized = String(value ?? "").trim();
  const match = normalized.match(OFFICIAL_DOCUMENT_PATTERN);
  if (!match) {
    return false;
  }
  if (!templateKey) {
    return true;
  }
  const template = TEMPLATE_CODES[templateKey];
  return (
    match[3].toUpperCase() === template.unitCode &&
    match[4].toUpperCase() === template.typeCode
  );
}

export function normalizeOfficialDocumentNumber(
  value: string | null | undefined,
  dateLike: string | Date | null | undefined,
  templateKey: OfficialDocumentTemplateKey,
): string {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    return "";
  }

  const officialMatch = normalized.match(OFFICIAL_DOCUMENT_PATTERN);
  if (officialMatch) {
    const sequence = Number.parseInt(officialMatch[1], 10);
    const yearFragment = officialMatch[2];
    const template = TEMPLATE_CODES[templateKey];
    return `${padSequence(sequence)}/${yearFragment}-MTS-${template.unitCode}/${template.typeCode}`;
  }

  const legacyBillingMatch = normalized.match(LEGACY_BILLING_NOTICE_PATTERN);
  if (legacyBillingMatch) {
    const sequence = Number.parseInt(legacyBillingMatch[2], 10);
    const yearFragment = legacyBillingMatch[1].slice(-2);
    const template = TEMPLATE_CODES[templateKey];
    return `${padSequence(sequence)}/${yearFragment}-MTS-${template.unitCode}/${template.typeCode}`;
  }

  const sequence = extractDocumentSequence(normalized);
  if (!sequence) {
    return normalized;
  }

  return formatOfficialDocumentNumber(sequence, dateLike, templateKey);
}
