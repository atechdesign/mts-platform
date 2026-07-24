export type CurrentAuthUser = {
  name?: string | null;
  role?: string | null;
  roleKey?: string | null;
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
  department?: string | null;
  category?: string | null;
  companyName?: string | null;
  companyId?: number | string | null;
};

export type CurrentUserDisplay = {
  profileName: string;
  roleLabel: string;
  organizationLabel: string;
};

const DEFAULT_ORGANIZATION_LABEL = {
  lo: "ລະບົບຕິດຕາມແຮ່ທາດ",
  en: "Mineral Tracking System",
};

const DEFAULT_PROFILE_NAME = {
  lo: "ຜູ້ໃຊ້ລະບົບ",
  en: "System User",
};

const ROLE_LABELS: Record<string, { lo: string; en: string }> = {
  super_admin: { lo: "ຜູ້ດູແລລະບົບສູງສຸດ", en: "Super Admin" },
  admin: { lo: "ຜູ້ດູແລລະບົບ", en: "Admin" },
  officer: { lo: "ພະນັກງານ", en: "Officer" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  company_admin: { lo: "ຜູ້ດູແລບໍລິສັດ", en: "Company Admin" },
  company_user: { lo: "ຜູ້ໃຊ້ບໍລິສັດ", en: "Company User" },
  operator_admin: {
    lo: "ຜູ້ດູແລຜູ້ປະກອບການ",
    en: "Operator Admin",
  },
  checkpoint_officer: {
    lo: "ເຈົ້າໜ້າທີ່ດ່ານ",
    en: "Checkpoint Officer",
  },
  wim_officer: {
    lo: "ພະນັກງານ WIM",
    en: "WIM Officer",
  },
  asset_director: {
    lo: "ຫົວໜ້າກົມຊັບສິນ",
    en: "Asset Director",
  },
  customs_director: {
    lo: "ຫົວໜ້າກົມພາສີ",
    en: "Customs Director",
  },
  geology_director: {
    lo: "ຫົວໜ້າກົມບໍ່ແຮ່",
    en: "Mines Director",
  },
  tax_director: {
    lo: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
    en: "Tax Director",
  },
};

const COMPANY_CATEGORIES = new Set(["company", "mining", "operator", "transport"]);
const COMPANY_ROLES = new Set([
  "company",
  "company_admin",
  "company_user",
  "operator_admin",
]);

function cleanText(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

function preferredLanguage(lang: string): "lo" | "en" {
  return lang === "en" ? "en" : "lo";
}

function prettifyRole(raw: string): string {
  const key = raw.trim();
  if (!key) return "";
  if (key.startsWith("custom_")) {
    const parts = key.split("_").filter(Boolean);
    if (parts.length >= 3) {
      return prettifyRole(parts.slice(1, -1).join("_"));
    }
  }
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

function hasCompanyScope(user: CurrentAuthUser): boolean {
  const category = cleanText(user.category).toLowerCase();
  if (COMPANY_CATEGORIES.has(category)) return true;

  const role = cleanText(user.role || user.roleKey);
  if (COMPANY_ROLES.has(role)) return true;

  const companyId = user.companyId == null ? "" : String(user.companyId).trim();
  return companyId.length > 0;
}

export function roleDisplayLabel(
  user: CurrentAuthUser | null | undefined,
  lang: string = "lo",
): string {
  if (!user) return "";
  const resolvedLang = preferredLanguage(lang);
  const lao = cleanText(user.roleDisplayLao);
  const en = cleanText(user.roleDisplayEn);
  if (resolvedLang === "en" && en) return en;
  if (resolvedLang === "lo" && lao) return lao;
  if (lao) return lao;
  if (en) return en;

  const role = cleanText(user.role || user.roleKey);
  const mapped = ROLE_LABELS[role];
  if (mapped) return mapped[resolvedLang] || mapped.lo || mapped.en;

  return prettifyRole(role);
}

export function systemTitleLabel(lang: string = "lo"): string {
  const resolvedLang = preferredLanguage(lang);
  return DEFAULT_ORGANIZATION_LABEL[resolvedLang];
}

export function resolveCurrentUserDisplay(
  user: CurrentAuthUser | null | undefined,
  lang: string = "lo",
): CurrentUserDisplay {
  const resolvedLang = preferredLanguage(lang);
  const profileName =
    cleanText(user?.name) || DEFAULT_PROFILE_NAME[resolvedLang];
  const roleLabel =
    roleDisplayLabel(user, lang) ||
    (resolvedLang === "en" ? "Officer" : "ວິຊາການ");

  const companyName = cleanText(user?.companyName);
  const department = cleanText(user?.department);
  const organizationLabel =
    user && hasCompanyScope(user) && companyName
      ? companyName
      : department || roleLabel || DEFAULT_ORGANIZATION_LABEL[resolvedLang];

  return {
    profileName,
    roleLabel,
    organizationLabel,
  };
}
