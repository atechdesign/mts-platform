/**
 * Human-readable role labels.
 *
 * The backend stores canonical role ids (e.g. "operator_admin"). The UI should
 * never surface the raw id to end users, so map ids → friendly bilingual
 * labels. Unknown ids fall back to a prettified form ("foo_bar" → "Foo Bar").
 *
 * NOTE: the admin SPA (admin-app) keeps its own copy of this map because the
 * two builds cannot share imports. Keep them in sync.
 */
const ROLE_LABELS: Record<string, { lo: string; en: string }> = {
  super_admin: { lo: "ຜູ້ດູແລລະບົບສູງສຸດ", en: "Super Admin" },
  admin: { lo: "ຜູ້ດູແລລະບົບ", en: "Admin" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  operator_admin: { lo: "ຜູ້ດູແລບໍລິສັດ", en: "Company Admin" },
  company_admin: { lo: "ຜູ້ດູແລບໍລິສັດ", en: "Company Admin" },
  company_user: { lo: "ຜູ້ໃຊ້ບໍລິສັດ", en: "Company User" },
  gov: { lo: "ລັດຖະບານ", en: "Government" },
  minister: { lo: "ລັດຖະມົນຕີ", en: "Minister" },
  vice_minister: { lo: "ຮອງລັດຖະມົນຕີ", en: "Vice Minister" },
  director_general: { lo: "ຫົວໜ້າກົມ", en: "Director General" },
  deputy_director: { lo: "ຮອງຫົວໜ້າກົມ", en: "Deputy Director" },
  section_head: { lo: "ຫົວໜ້າພະແນກ", en: "Section Head" },
  officer: { lo: "ພະນັກງານ", en: "Officer" },
  manager: { lo: "ຜູ້ຈັດການ", en: "Manager" },
  viewer: { lo: "ຜູ້ເບິ່ງ", en: "Viewer" },
  asset_director: { lo: "ຫົວໜ້າກົມຊັບສິນ", en: "Asset Director" },
  tax_director: { lo: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ", en: "Tax Director" },
  geology_director: { lo: "ຫົວໜ້າກົມທໍລະນີສາດ", en: "Geology Director" },
  technical_analyst: { lo: "ວິຊາການຄິດໄລ່", en: "Technical Analyst" },
  import_export_head: { lo: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ", en: "Import-Export Head" },
  applicant: { lo: "ຜູ້ຍື່ນຄຳຮ້ອງ", en: "Applicant" },
};

const COMPANY_ROLE_ALIASES: Record<string, string> = {
  company: "company_user",
  company_user: "company_user",
  company_admin: "company_admin",
  operator_admin: "company_admin",
};

export function normalizeCompanyRole(
  role: string | null | undefined,
): string {
  const key = (role ?? "").toString().trim();
  if (!key) return "";
  return COMPANY_ROLE_ALIASES[key] ?? key;
}

export function isCompanyRole(role: string | null | undefined): boolean {
  const key = (role ?? "").toString().trim();
  return Boolean(key && COMPANY_ROLE_ALIASES[key]);
}

function prettify(raw: string): string {
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/**
 * @param role  Canonical role id OR an already-friendly label.
 * @param lang  "lo" | "en" (or any i18n language string; non-"en" → Lao).
 */
export function roleLabel(
  role: string | null | undefined,
  lang: string = "lo",
): string {
  const key = (role ?? "").toString().trim();
  if (!key) return "";
  const hit = ROLE_LABELS[key];
  if (hit) return lang === "en" ? hit.en : hit.lo;
  // Not a known id — assume it's already a display label and show as-is,
  // unless it looks like a snake/kebab id, in which case prettify it.
  return /[_-]/.test(key) ? prettify(key) : key;
}
