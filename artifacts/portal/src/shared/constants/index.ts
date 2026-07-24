// API Endpoints
export const API_ENDPOINTS = {
  EXPORTS: "/api/exports",
  DATA_SOURCES: "/api/data-sources",
  TEMPLATES: "/api/templates",
  HISTORY: "/api/history",
  AUTH: "/api/auth",
  DASHBOARD: "/api/dashboard",
  SYSTEM: "/api/system",
} as const;

// Export Configuration
export const EXPORT_CONFIG = {
  MAX_FILE_SIZE: 30 * 1024 * 1024, // 30MB
  MAX_RECORD_COUNT: 1000000, // 1M records
  SUPPORTED_FORMATS: ["csv", "excel", "json", "xml", "pdf"] as const,
  DEFAULT_PAGE_SIZE: 25,
  MAX_PAGE_SIZE: 100,
} as const;

// Pagination Constants
export const DEFAULT_PAGINATION = {
  LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

// Data Source Types
export const DATA_SOURCE_TYPES = {
  MYSQL: "mysql",
  POSTGRESQL: "postgresql",
  MONGODB: "mongodb",
  API: "api",
  FILE: "file",
} as const;

// Export Status
export const EXPORT_STATUS = {
  PENDING: "pending",
  RUNNING: "running",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
} as const;

// User Roles
export const USER_ROLES = {
  ADMIN: "admin",
  OPERATOR: "operator",
  VIEWER: "viewer",
} as const;

// Languages
export enum Language {
  LAOTION = "lo",
  ENGLISH = "en",
}

export const LANGUAGES = {
  LAOTION: Language.LAOTION,
  ENGLISH: Language.ENGLISH,
} as const;

export const SUPPORTED_LANGUAGES = [
  { code: "lo" as const, name: "Lao", nativeName: "ລາວ" },
  { code: "en" as const, name: "English", nativeName: "English" },
];

// Theme Configuration
export const THEME_CONFIG = {
  SPACING: 8, // 8px base unit
  BORDER_RADIUS: 8,
  BREAKPOINTS: {
    XS: 0,
    SM: 600,
    MD: 900,
    LG: 1200,
    XL: 1536,
  },
} as const;

// Colors
export const COLORS = {
  PRIMARY: "#1976d2",
  SECONDARY: "#dc004e",
  SUCCESS: "#4caf50",
  WARNING: "#ff9800",
  ERROR: "#f44336",
  INFO: "#2196f3",
} as const;

export const CURRENCY_LIST = ["LAK", "THB", "USD"] as const;
export const BANK_LIST = [
  {
    name: "ທະນາຄານການຄ້າຕ່າງປະເທດລາວ ມະຫາຊົນ",
    name_en: "Banque pour le Commerce Exterieur Lao Public (BCEL)",
  },
  {
    name: "ທະນາຄານພັດທະນາລາວ",
    name_en: "Lao Development Bank (LDB)",
  },
  {
    name: "ທະນາຄານສົ່ງເສີມກະສິກຳ",
    name_en: "Agricultural Promotion Bank (APB)",
  },
  {
    name: "ທະນາຄານຮ່ວມພັດທະນາ",
    name_en: "Joint Development Bank (JDB)",
  },
  {
    name: "ທະນາຄານພົງສະຫວັນ",
    name_en: "Phongsavanh Bank",
  },
  {
    name: "ທະນາຄານ ເອັສທີ",
    name_en: "ST Bank",
  },
  {
    name: "ທະນາຄານອິນໂດຈີນ",
    name_en: "Indochina Bank",
  },
  {
    name: "ທະນາຄານລາວ-ຫວຽດ",
    name_en: "Lao-Viet Bank",
  },
  {
    name: "ທະນາຄານ ບີໄອຊີ ລາວ",
    name_en: "BIC Bank Lao",
  },
  {
    name: "ທະນາຄານ ມາຣູຮັນ ເຈແປນ ລາວ",
    name_en: "Maruhan Japan Bank Lao",
  },
  {
    name: "ທະນາຄານ ເອຊີລີດາ ລາວ",
    name_en: "ACLEDA Bank Lao",
  },
  {
    name: "ທະນາຄານກະສິກອນໄທ",
    name_en: "Kasikornbank",
  },
  {
    name: "ທະນາຄານກຣຸງເທບ",
    name_en: "Bangkok Bank",
  },
  {
    name: "ທະນາຄານໄທພານິດ",
    name_en: "Siam Commercial Bank (SCB)",
  },
  {
    name: "ທະນາຄານອຸດສາຫະກຳ ແລະ ການຄ້າຈີນ",
    name_en: "Industrial and Commercial Bank of China (ICBC)",
  },
  {
    name: "ທະນາຄານແຫ່ງປະເທດຈີນ",
    name_en: "Bank of China",
  },
  {
    name: "ທະນາຄານ ຮ່ວມທຸລະກິດ ລາວ-ຈີນ",
    name_en: "Lao-China Bank",
  },
  {
    name: "ທະນາຄານ ຫວຽດຕິນ",
    name_en: "VietinBank",
  },
  {
    name: "ທະນາຄານ ຊາຄອມແບັງ ລາວ",
    name_en: "Sacombank Lao",
  },
] as const;
export const BANK_ACCOUNT_TYPES = [
  "Savings",
  "Current",
  "Fixed Deposit",
] as const;

// ຂັ້ນຕອນຂອງໂຄງການ
export const PROJECT_STEPS = [
  "ການວາງແຜນ",
  "ການອອກແບບ",
  "ການພັດທະນາ",
  "ການທົດສອບ",
  "ການນຳໃຊ້",
  "ການປຸ້ງແປງ",
] as const;
// list of continents
export const CONTINENTS = [
  { name: "ອາຊີ", name_en: "Asia" },
  { name: "ອາຟຣິກາ", name_en: "Africa" },
  { name: "ເອີຣົບ", name_en: "Europe" },
  { name: "ອາເມລິກາເໜືອ", name_en: "North America" },
  { name: "ອາເມລິກາໃຕ້", name_en: "South America" },
  { name: "ໂອເຊອານີ", name_en: "Oceania" },
  { name: "ອັງຕາກຕິກ", name_en: "Antarctica" },
] as const;
