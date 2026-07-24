import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  CheckCircleIcon,
  PlusIcon,
  Trash2Icon,
  LockIcon,
  HomeIcon,
  PlaneIcon,
  PickaxeIcon,
  FactoryIcon,
  FileTextIcon,
  TrendingUpIcon,
  CalendarIcon,
  LayersIcon,
  ClipboardCheckIcon,
  ListChecksIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { fetchAllPages } from "@admin/lib/companyCompliance";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { MINERAL_TYPE_OPTIONS } from "@admin/lib/resourceFormula";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { MultiAddPicker } from "@admin/components/MultiAddPicker";
import { formatNumber } from "@admin/lib/utils";


/**
 * CreateAnnualQuotaForm — full-page annual mining-quota plan form.
 *
 * Mirrors the official permit layout: project details, company/operator,
 * investment & reserves, licenses, proposed annual budget, and the
 * quarterly grids (Mining / Production / Sales-Domestic / Sales-Export),
 * the annual obligations table (LAK/THB/USD), workforce + salary plans,
 * and the environment / social plan.
 *
 * Persistence: the entire form is stored as a JSON blob in the `remark`
 * field of one quota_sales record PER mineral that appears in the sales
 * grids (so the plan shows in the Annual Quota list and can be reopened in
 * View Full Details). Headline quantities go to the real columns.
 */

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);
const toNum = (s: any) => Number(String(s ?? "").replace(/,/g, "")) || 0;

/* ─── Plan matrix types (mirrors CreateSalesPlanForm) ──────────────
 *
 * The portal annual-quota matrix is fixed to Q1-Q4. Each quarter keeps
 * ore quantity, pithead cost, and a sales destination. The shape stays
 * compatible with the existing serializer by preserving periods + rows. */
interface PeriodCell {
  qty: string;
  val: string;
  dest: string;
}
interface PlanRow {
  id: string;
  mineral: string;
  unit: string;
  party: string;
  grade: string;
  cells: Record<string, PeriodCell>;
}
interface Period {
  id: string;
  name: string;
}
interface PlanState {
  currency: string;
  periods: Period[];
  rows: PlanRow[];
}

const QUARTER_PERIODS: Period[] = [
  { id: "q1", name: "Q1" },
  { id: "q2", name: "Q2" },
  { id: "q3", name: "Q3" },
  { id: "q4", name: "Q4" },
];
const newPlanRow = (): PlanRow => ({
  id: Math.random().toString(36).slice(2, 9),
  mineral: "",
  unit: "ໂຕນ",
  party: "",
  grade: "",
  cells: {},
});
const emptyPeriodCell = (): PeriodCell => ({ qty: "", val: "", dest: "" });
const newPlanState = (currency: string): PlanState => ({
  currency,
  periods: QUARTER_PERIODS.map((period) => ({ ...period })),
  rows: [newPlanRow()],
});

const fmtPlanNum = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) && x !== 0
    ? x.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "0";
};

const UNIT_OPTIONS = [
  { value: "ໂຕນ", labelLo: "ໂຕນ", labelEn: "Tonnes" },
  { value: "ກິໂລ", labelLo: "ກິໂລ", labelEn: "Kilograms" },
  { value: "ແກລລອນ", labelLo: "ແກລລອນ", labelEn: "Gallons" },
];
const CURRENCY_OPTIONS = [
  { value: "USD", labelLo: "$ (USD)", labelEn: "$ (USD)" },
  { value: "LAK", labelLo: "ກີບ (LAK)", labelEn: "Kip (LAK)" },
  { value: "THB", labelLo: "ບາດ (THB)", labelEn: "Baht (THB)" },
  { value: "CNY", labelLo: "ຢວນ (CNY)", labelEn: "Yuan (CNY)" },
];
const CCY_SHORT: Record<string, string> = {
  LAK: "ກີບ",
  THB: "ບາດ",
  USD: "USD",
  CNY: "ຢວນ",
};
const EMPTY_COMPANIES: any[] = [];
const EMPTY_CONCESSION_PROJECTS: any[] = [];
const EMPTY_QUOTA_ROWS: any[] = [];
const EMPTY_COUNTRY_ROWS: CountryRefRow[] = [];
const EMPTY_UNIT_ROWS: UnitRefRow[] = [];
const EMPTY_COMPANY_MACHINERY_ROWS: CompanyMachineryRef[] = [];
const EMPTY_COMPANY_EMPLOYEE_ROWS: CompanyEmployeeRef[] = [];

interface CountryRefRow {
  id?: number;
  code?: string;
  nameLao?: string;
  nameEn?: string;
  status?: string;
  isActive?: boolean;
}

interface UnitRefRow {
  id?: number;
  code?: string;
  nameLao?: string;
  nameEn?: string;
  displayOrder?: number;
  status?: string;
  isActive?: boolean;
}

interface CompanyMachineryRef {
  id?: number | string;
  companyId?: number | string | null;
  company_id?: number | string | null;
  companyName?: string | null;
  companyTin?: string | null;
  company_tin?: string | null;
  concessionProjectId?: number | string | null;
  concession_project_id?: number | string | null;
  name?: string | null;
  brand?: string | null;
  model?: string | null;
  year?: number | string | null;
  serialNo?: string | null;
  serial_no?: string | null;
  registrationNo?: string | null;
  registration_no?: string | null;
  assetType?: string | null;
  asset_type?: string | null;
  capacityTons?: number | string | null;
  capacity_tons?: number | string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  currentContract?: {
    contractNumber?: string | null;
    contractYear?: number | string | null;
    status?: string | null;
  } | null;
}

interface CompanyEmployeeRef {
  id?: number | string;
  empCode?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  companyId?: number | string | null;
  company_id?: number | string | null;
  department?: string | null;
  position?: string | null;
  nationality?: string | null;
  status?: string | null;
  salaryAmount?: number | string | null;
  currency?: string | null;
  verifyStatus?: string | null;
  category?: string | null;
  subType?: string | null;
  role?: string | null;
}

const normalizeCompareText = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase();

const toPositiveProjectId = (value: unknown): number | null => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const toPositiveCompanyId = (value: unknown): number | null => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const machineryOptionValue = (row: CompanyMachineryRef): string =>
  String(row.id ?? "").trim();

const machineryConcessionProjectId = (
  row: CompanyMachineryRef,
): number | null =>
  toPositiveProjectId(row.concessionProjectId ?? row.concession_project_id);

const machineryAssetTypeLabel = (row: CompanyMachineryRef, lang: Lang): string => {
  const assetType = String(row.assetType ?? row.asset_type ?? "equipment");
  if (assetType === "truck") return t("ລົດບັນທຸກ", "Truck", lang);
  if (assetType === "vehicle") return t("ພາຫະນະ", "Vehicle", lang);
  return t("ເຄື່ອງຈັກໜັກ", "Heavy machinery", lang);
};

const machineryMachineType = (row: CompanyMachineryRef, lang: Lang): string =>
  String(row.name ?? "").trim() || machineryAssetTypeLabel(row, lang);

const machineryBrandModel = (row: CompanyMachineryRef): string =>
  [row.brand, row.model, row.year]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" / ");

const machineryRegistrationNo = (row: CompanyMachineryRef): string =>
  String(
    row.registrationNo ??
      row.registration_no ??
      row.serialNo ??
      row.serial_no ??
      "",
  ).trim();

const machineryCapacity = (row: CompanyMachineryRef): string => {
  const capacity = Number(row.capacityTons ?? row.capacity_tons);
  return Number.isFinite(capacity) && capacity > 0
    ? `${formatNumber(capacity)} ໂຕນ`
    : "";
};

const concessionProjectDisplayName = (project: any): string =>
  String(
    project?.extras?.projectLabel ||
      project?.extras?.concessionName ||
      project?.concessionName ||
      project?.description ||
      project?.name ||
      "",
  ).trim();

const machineryWorkSite = (
  row: CompanyMachineryRef,
  projects: any[],
): string => {
  const projectId = machineryConcessionProjectId(row);
  const project = projectId
    ? projects.find((item) => Number(item?.id) === projectId)
    : null;
  const projectName = concessionProjectDisplayName(project);
  if (projectName) return projectName;
  return [project?.village, project?.district, project?.province]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(", ");
};

const machineryNote = (row: CompanyMachineryRef, lang: Lang): string => {
  const contract = row.currentContract;
  const contractNumber = String(contract?.contractNumber ?? "").trim();
  const contractYear = String(contract?.contractYear ?? "").trim();
  if (contractNumber) {
    return contractYear
      ? `${t("ສັນຍາ", "Contract", lang)} ${contractNumber} (${contractYear})`
      : `${t("ສັນຍາ", "Contract", lang)} ${contractNumber}`;
  }
  return String(row.approvalStatus ?? row.approval_status ?? "").trim();
};

const machineryOptionLabel = (
  row: CompanyMachineryRef,
  lang: Lang,
  projects: any[],
): string => {
  const type = machineryMachineType(row, lang);
  const brand = machineryBrandModel(row);
  const serial = machineryRegistrationNo(row);
  const site = machineryWorkSite(row, projects);
  return [type, brand, serial, site]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" — ");
};

const parseQuotaNote = (row: any): any | null => {
  const raw = row?.note ?? row?.remark ?? row?.comment;
  if (raw && typeof raw === "object") return raw;
  if (typeof raw !== "string" || raw.trim() === "") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const readConcessionProjectIdsFromQuotaRow = (row: any): number[] => {
  const note = parseQuotaNote(row);
  const project = note?.annualPlan?.project ?? note?.project ?? {};
  const rawValues = [
    row?.concessionProjectId,
    row?.concession_project_id,
    ...(Array.isArray(row?.concessionProjectIds) ? row.concessionProjectIds : []),
    ...(Array.isArray(row?.concession_project_ids) ? row.concession_project_ids : []),
    project?.projectId,
    project?.id,
    note?.annualPlan?.projectId,
    note?.projectId,
  ];

  return Array.from(
    new Set(
      rawValues
        .map(toPositiveProjectId)
        .filter((id): id is number => id !== null),
    ),
  );
};

const quotaRowYear = (row: any): number | null => {
  const note = parseQuotaNote(row);
  const raw =
    row?.year ??
    row?.planYear ??
    row?.plan_year ??
    note?.annualPlan?.project?.year ??
    note?.period;
  const year = Number(raw);
  return Number.isInteger(year) && year > 0 ? year : null;
};

const positiveAmount = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const isRejectedOrCancelledQuotaRow = (row: any): boolean => {
  const statuses = [
    row?.approval,
    row?.approvalStatus,
    row?.approval_status,
    row?.status,
    row?.planStatus,
    row?.plan_status,
    row?.reviewStatus,
    row?.review_status,
  ].map((value) =>
    String(value ?? "")
      .trim()
      .toLowerCase(),
  );

  return statuses.some((status) =>
    ["rejected", "cancelled", "canceled"].includes(status),
  );
};

const hasAnnualQuotaUsageSignal = (row: any): boolean => {
  if (String(row?._recordType ?? "") === "quota_plan") return true;
  if (String(row?._recordType ?? "") === "annual_plan_application") return true;
  return (
    positiveAmount(row?.annual) > 0 ||
    positiveAmount(row?.planAmount ?? row?.plan_amount) > 0 ||
    positiveAmount(row?.salesPlanQty ?? row?.sales_plan_qty) > 0 ||
    positiveAmount(row?.declaration) > 0 ||
    positiveAmount(row?.transport) > 0 ||
    positiveAmount(row?.used) > 0 ||
    positiveAmount(row?.quantityConsumed ?? row?.quantity_consumed) > 0
  );
};

const OBLIGATION_ROWS: { key: string; lo: string; en: string }[] = [
  { key: "landRent", lo: "ຄ່າເຊົ່າທີ່ດິນ", en: "Land rent" },
  { key: "royalty", lo: "ຄ່າຊັບພະຍາກອນ", en: "Royalty" },
  { key: "vat", lo: "ອາກອນມູນຄ່າເພີ່ມ", en: "VAT" },
  { key: "corpTax", lo: "ອາກອນກຳໄລນິຕິບຸກຄົນ", en: "Corporate tax" },
  { key: "personTax", lo: "ອາກອນລາຍໄດ້ຈາກເງິນເດືອນ", en: "Personnel income tax" },
  { key: "dividend", lo: "ເງິນປັນຜົນ", en: "Dividend" },
  { key: "dividendTax", lo: "ອາກອນເງິນປັນຜົນ", en: "Dividend Tax" },
  { key: "profitTax", lo: "ອາກອນກຳໄລ", en: "Profit tax" },
  { key: "vatExploit", lo: "ຄ່າອາກອນມູນຄ່າເພີ່ມຂອງຂຸດຄົ້ນ", en: "VAT on Exploitation" },
  { key: "transportTax", lo: "ອາກອນຂົນສົ່ງ", en: "Transport tax" },
  { key: "exportDuty", lo: "ພາສີສົ່ງອອກ", en: "Export duty" },
  { key: "contractTax", lo: "ອັນຕະໂມງເໝົາ", en: "Contract tax" },
  { key: "other", lo: "ການໃຊ້ຈ່າຍອື່ນໆ (ຖ້າມີ)", en: "Other expenses" },
  { key: "trainingFund", lo: "ກອງທຶນຝຶກອົບຮົມ", en: "Training Fund" },
  { key: "pmFund", lo: "ກອງທຶນຄຸ້ມຄອງໂຄງການ", en: "Project Management Fund" },
  { key: "socialFund", lo: "ກອງທຶນພັດທະນາສັງຄົມ", en: "Social Development Fund" },
  { key: "envFund", lo: "ກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ", en: "Environment Protection Fund" },
  { key: "communityFund", lo: "ກອງທຶນພັດທະນາຊຸມຊົນ", en: "Community Development Fund" },
];

const STAFF_ROWS: { key: string; lo: string; en: string }[] = [
  { key: "management", lo: "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ", en: "Management & Administration staff" },
  { key: "technical", lo: "ພະນັກງານວິຊາການ", en: "Technical & Professional Staff" },
  { key: "workers", lo: "ກຳມະກອນ", en: "Workers" },
  { key: "daily", lo: "ກຳມະກອນລາຍວັນ", en: "Daily Workers" },
];

const ANNUAL_QUOTA_DRAFT_STORAGE_VERSION = 1;

type BudgetPeriod = { id: string; label: string; amount: string };
type ObligationCurrency = "LAK" | "THB" | "USD";
type ObligationCell = {
  amount: string;
  currency: ObligationCurrency;
  rateToLak: number;
};

interface HeavyMachineryRow {
  id: string;
  machineryId: string;
  machineType: string;
  brandModel: string;
  registrationNo: string;
  capacity: string;
  quantity: string;
  workSite: string;
  note: string;
}

interface WorkforceRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  category: string;
  nationality: string;
  position: string;
  role: string;
  monthlySalary: string;
  currency: string;
  note: string;
}

interface RelatedDocument {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  uploadedAt?: string;
  status: "uploading" | "uploaded" | "failed";
  error?: string;
}

interface AnnualQuotaDraft {
  version: number;
  savedAt: string;
  f: Record<string, string>;
  budgetPeriods: BudgetPeriod[];
  salesPlan: PlanState;
  mining: PlanState;
  production: PlanState;
  domestic: PlanState;
  exportPlan: PlanState;
  heavyMachineryRows: HeavyMachineryRow[];
  workforceRows: WorkforceRow[];
  relatedDocuments: RelatedDocument[];
  obligations: Record<string, ObligationCell>;
  staff: Record<string, Record<string, string>>;
  salary: Record<string, Record<string, string>>;
}

const annualQuotaDraftStorageKey = ({
  companyScope,
  editCompany,
  editYear,
}: {
  companyScope: string;
  editCompany: string;
  editYear: string;
}): string =>
  [
    "mts-portal",
    "annual-quota-create",
    `v${ANNUAL_QUOTA_DRAFT_STORAGE_VERSION}`,
    companyScope || "unknown",
    editCompany || "new",
    editYear || "current",
  ].join(":");

const defaultBudgetPeriods = (): BudgetPeriod[] => [
  { id: "p1", label: "ງວດ 1", amount: "" },
  { id: "p2", label: "ງວດ 2", amount: "" },
  { id: "p3", label: "ງວດ 3", amount: "" },
  { id: "p4", label: "ງວດ 4", amount: "" },
];

const defaultObligations = (): Record<string, ObligationCell> =>
  Object.fromEntries(
    OBLIGATION_ROWS.map((o) => [
      o.key,
      { amount: "", currency: "LAK" as ObligationCurrency, rateToLak: 1 },
    ]),
  );

const defaultStaffRows = (): Record<string, Record<string, string>> =>
  Object.fromEntries(
    STAFF_ROWS.map((r) => [
      r.key,
      {
        laoLocalM: "",
        laoLocalF: "",
        laoOtherM: "",
        laoOtherF: "",
        expatM: "",
        expatF: "",
      },
    ]),
  );

const defaultSalaryRows = (): Record<string, Record<string, string>> =>
  Object.fromEntries(
    STAFF_ROWS.map((r) => [
      r.key,
      {
        totalSalary: "",
        expatMin: "",
        expatMax: "",
        expatAvg: "",
        laoMin: "",
        laoMax: "",
        laoAvg: "",
        expatMinCcy: "LAK",
        expatMaxCcy: "LAK",
        expatAvgCcy: "LAK",
        laoMinCcy: "LAK",
        laoMaxCcy: "LAK",
        laoAvgCcy: "LAK",
      },
    ]),
  );

const rowId = () => Math.random().toString(36).slice(2, 9);
const heavyMachineryRowFromSource = (
  row: CompanyMachineryRef,
  machineryId: string,
  lang: Lang,
  projects: any[],
): HeavyMachineryRow => ({
  id: rowId(),
  machineryId,
  machineType: machineryMachineType(row, lang),
  brandModel: machineryBrandModel(row),
  registrationNo: machineryRegistrationNo(row),
  capacity: machineryCapacity(row),
  quantity: "1",
  workSite: machineryWorkSite(row, projects),
  note: machineryNote(row, lang),
});

const employeeOptionValue = (row: CompanyEmployeeRef): string =>
  String(row.id ?? "").trim();

const employeeFullName = (row: CompanyEmployeeRef): string =>
  [row.firstName, row.lastName]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" ");

const employeeCategoryLabel = (row: CompanyEmployeeRef, lang: Lang): string =>
  String(row.category ?? "").toLowerCase() === "foreign"
    ? t("ຕ່າງປະເທດ", "Foreign", lang)
    : t("ລາວ", "Lao", lang);

const employeeOptionLabel = (row: CompanyEmployeeRef, lang: Lang): string =>
  [
    row.empCode,
    employeeFullName(row),
    row.position || row.role,
    `${String(row.nationality ?? "").trim()} / ${employeeCategoryLabel(row, lang)}`,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" — ");

const workforceRowFromSource = (
  row: CompanyEmployeeRef,
  lang: Lang,
): WorkforceRow => ({
  id: rowId(),
  employeeId: employeeOptionValue(row),
  employeeCode: String(row.empCode ?? "").trim(),
  employeeName: employeeFullName(row),
  category: employeeCategoryLabel(row, lang),
  nationality: String(row.nationality ?? "").trim(),
  position: String(row.position ?? "").trim(),
  role: String(row.role ?? row.subType ?? "").trim(),
  monthlySalary: String(row.salaryAmount ?? "").trim(),
  currency: String(row.currency ?? "LAK").trim() || "LAK",
  note: String(row.verifyStatus ?? row.status ?? "").trim(),
});

/* ─── Section card helper (mirrors CreateSalesDeclarationForm) ──────
 *  Renders a section card with a tinted icon box + title + optional
 *  subtitle. The outer card border is tinted to match the section's
 *  tone, so the four section tones (indigo / emerald / amber / violet)
 *  visually segment the form for fast scanning.
 *  ──────────────────────────────────────────────────────────────── */

type SectionTone =
  | "indigo"
  | "emerald"
  | "amber"
  | "violet"
  | "cyan"
  | "sky"
  | "rose"
  | "slate";

const SECTION_TONES: Record<
  SectionTone,
  { bg: string; border: string; icon: string }
> = {
  indigo: {
    bg: "bg-[#eef2ff]",
    border: "border-[#deddff]",
    icon: "text-[#4f46e5]",
  },
  emerald: {
    bg: "bg-[#ecfdf5]",
    border: "border-[#a7f3d0]",
    icon: "text-[#059669]",
  },
  amber: {
    bg: "bg-[#fffbeb]",
    border: "border-[#fde68a]",
    icon: "text-[#d97706]",
  },
  violet: {
    bg: "bg-[#f5f3ff]",
    border: "border-[#ddd6fe]",
    icon: "text-[#7c3aed]",
  },
  cyan: {
    bg: "bg-[#ecfeff]",
    border: "border-[#a5f3fc]",
    icon: "text-[#0891b2]",
  },
  sky: {
    bg: "bg-[#eff6ff]",
    border: "border-[#bfdbfe]",
    icon: "text-[#2563eb]",
  },
  rose: {
    bg: "bg-[#fff1f2]",
    border: "border-[#fecdd3]",
    icon: "text-[#e11d48]",
  },
  slate: {
    bg: "bg-[#f1f5f9]",
    border: "border-[#cbd5e1]",
    icon: "text-[#475569]",
  },
};

interface FormSectionProps {
  /** DOM id so the left-side section navigator can scroll-anchor to it. */
  id?: string;
  icon: any;
  title: string;
  subtitle?: string;
  tone?: SectionTone;
  children: React.ReactNode;
}

function FormSection({
  id,
  icon: Icon,
  title,
  subtitle,
  tone = "indigo",
  children,
}: FormSectionProps) {
  const palette = SECTION_TONES[tone];
  return (
    <section
      id={id}
      // scroll-mt offsets the sticky toolbar (~120px) so anchor jumps
      // don't bury the section header under it.
      className={`scroll-mt-[140px] bg-white dark:bg-[#1a1d2e] rounded-2xl border ${palette.border} p-5 sm:p-6`}
    >
      <header className="flex items-start gap-3 mb-4">
        <div
          className={`size-9 rounded-xl ${palette.bg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${palette.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-[#94a3b8] mt-0.5">{subtitle}</p>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}


export default function CreateAnnualQuotaForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();
  const back = () => setLoc("/quota-management?tab=annualQuota");
  const myCompany = useMyCompany();
  const companyLocked = myCompany.isCompanyUser;

  const { data: companiesData } = useQuery<any[]>({
    queryKey: ["/api/companies", "create-annual"],
    // `?pageSize=500` was clamped to 100 by the API, so the company dropdown
    // saw only 100 of ~2,570. Walk every page in parallel.
    queryFn: () => fetchAllPages<any>("/api/companies"),
  });
  const companies = companiesData ?? EMPTY_COMPANIES;

  // Concession projects — used as the source of truth for project details
  // (project number, mineral type, area, contract period, location, status).
  // API caps pageSize at 100; fetch every page in parallel instead of the old
  // serial page-by-page walk.
  const { data: concessionProjectsData } = useQuery<any[]>({
    queryKey: ["/api/concession-projects", "create-annual"],
    queryFn: () => fetchAllPages<any>("/api/concession-projects"),
  });
  const concessionProjects = concessionProjectsData ?? EMPTY_CONCESSION_PROJECTS;

  const { data: quotaSummaryData } = useQuery<any[]>({
    queryKey: ["/api/quota-summary", "create-annual"],
    queryFn: async () => {
      const res = await fetch("/api/quota-summary", {
        credentials: "include",
      });
      if (!res.ok) return [];
      return (await res.json()).data ?? [];
    },
    staleTime: 0,
    refetchOnMount: "always",
  });
  const quotaSummaryRows = quotaSummaryData ?? EMPTY_QUOTA_ROWS;

  const { data: myAnnualQuotaRequestsData } = useQuery<any[]>({
    queryKey: ["/api/annual-plan-applications/me", "create-annual"],
    queryFn: async () => {
      const res = await fetch("/api/annual-plan-applications/me?pageSize=50", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const rows = (await res.json()).data ?? [];
      return rows.map((row: any) => ({
        ...row,
        _recordType: "annual_plan_application",
      }));
    },
    staleTime: 0,
    refetchOnMount: "always",
  });
  const myAnnualQuotaRequests =
    myAnnualQuotaRequestsData ?? EMPTY_QUOTA_ROWS;

  const { data: countryRowsData } = useQuery<CountryRefRow[]>({
    queryKey: ["/api/master-data/countries", "active", "annual-quota-destination"],
    queryFn: async () => {
      const res = await fetch("/api/master-data/countries?activeOnly=1", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const body = await res.json();
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
  });
  const countryRows = countryRowsData ?? EMPTY_COUNTRY_ROWS;

  const { data: unitRowsData } = useQuery<UnitRefRow[]>({
    queryKey: ["/api/master-data/units", "active", "annual-quota-unit"],
    queryFn: async () => {
      const res = await fetch("/api/master-data/units?activeOnly=1", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const body = await res.json();
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
  });
  const unitRows = unitRowsData ?? EMPTY_UNIT_ROWS;

  const currencyDropdownOptions = useMemo(
    () =>
      CURRENCY_OPTIONS.map((o) => ({
        value: o.value,
        label: lang === "lo" ? o.labelLo : o.labelEn,
      })),
    [lang],
  );
  const mineralTypeDropdownOptions = useMemo(
    () =>
      MINERAL_TYPE_OPTIONS.map((m: any) => ({
        value: m.label,
        label: m.label,
      })),
    [],
  );
  const unitDropdownOptions = useMemo(() => {
    // Prefer the DB-backed units master data (/master-data?tab=units).
    // Fall back to the hardcoded list only when the fetch is empty
    // (API down / not seeded) so the form always has usable options.
    const fromDb = unitRows
      .filter((u) => u.isActive !== false && u.status !== "inactive")
      .map((u) => {
        const nameLao = String(u.nameLao || "").trim();
        const nameEn = String(u.nameEn || "").trim();
        const code = String(u.code || "").trim();
        // Keep value as the Lao name so stored quota rows stay stable
        // and backward-compatible with the legacy default ("ໂຕນ").
        const value = nameLao || nameEn || code;
        const label = lang === "lo" ? value : nameEn || nameLao || code;
        return { value, label };
      })
      .filter((o) => o.value);
    if (fromDb.length > 0) return fromDb;
    return UNIT_OPTIONS.map((o) => ({
      value: o.value,
      label: lang === "lo" ? o.labelLo : o.labelEn,
    }));
  }, [unitRows, lang]);
  const countryDestinationDropdownOptions = useMemo(
    () => [
      { value: "ພາຍໃນ", label: "ພາຍໃນ" },
      ...countryRows
        .filter((country) => country.isActive !== false && country.status !== "inactive")
        .map((country) => {
          const nameLao = String(country.nameLao || "").trim();
          const nameEn = String(country.nameEn || "").trim();
          const code = String(country.code || "").trim();
          const label = nameLao || nameEn || code;
          return { value: label, label };
        })
        .filter((option) => option.value),
    ],
    [countryRows],
  );

  // ── Edit-mode detection ───────────────────────────────────────────
  // ?editCompany=&editYear=&editTin= identify an existing annual quota
  // record to pre-populate. Same query-param contract as
  // CreateSalesPlanForm, so the QuotaManagementPage row action can
  // route here exactly the same way it routes to the sales form.
  const editCompany = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("editCompany") || ""
        : "",
    [],
  );
  const editYear = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("editYear") || ""
        : "",
    [],
  );
  const editTin = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("editTin") || ""
        : "",
    [],
  );
  const isEdit = !!editCompany;
  const [editHydrated, setEditHydrated] = useState(false);
  const annualQuotaDraftStorageKeyValue = useMemo(() => {
    const companyScope = companyLocked
      ? String(myCompany.companyId ?? myCompany.tin ?? "company")
      : "operator";
    return annualQuotaDraftStorageKey({
      companyScope,
      editCompany,
      editYear,
    });
  }, [companyLocked, editCompany, editYear, myCompany.companyId, myCompany.tin]);
  const [draftHydrated, setDraftHydrated] = useState(false);

  const [saving, setSaving] = useState(false);
  const [f, setF] = useState<Record<string, string>>({
    projectId: "",
    projectName: "",
    location: "",
    area: "",
    company: "",
    headOffice: "",
    localOffice: "",
    telHead: "",
    faxHead: "",
    emailHead: "",
    contactHead: "",
    telLocal: "",
    faxLocal: "",
    emailLocal: "",
    contactLocal: "",
    enterpriseType: "",
    sharePercent: "",
    country: "",
    investmentCost: "",
    investmentValue: "",
    contractSigning: "",
    productionStart: "",
    totalReserves: "",
    totalReservesQty: "",
    remainingReserves: "",
    remainingReservesQty: "",
    projectStage: "",
    constructionLicense: "",
    constructionIssued: "",
    constructionExpiry: "",
    miningLicense: "",
    miningIssued: "",
    miningExpiry: "",
    mineralsProduced: "",
    year: String(new Date().getFullYear()),
    budgetTotal: "",
    budgetQ1: "",
    budgetQ2: "",
    budgetQ3: "",
    budgetQ4: "",
    environment: "",
    safety: "",
    otherPlans: "",
    // ── ປະເພດບໍ່ແຮ່ — mineral production specifications (11 fields).
    estimatedOreVolume: "",
    estimatedWasteVolume: "",
    soilOreRatio: "",
    preProcessingQuality: "",
    postProcessingQuality: "",
    waterUsedProcessing: "",
    waterReusedAfterTreatment: "",
    wastewaterDischarged: "",
    tailingsVolume: "",
    estimatedExcavationArea: "",
    estimatedRehabilitationArea: "",
  });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!companyLocked) return;
    const accountCompanyName = String(myCompany.companyName ?? "").trim();
    if (!accountCompanyName) return;
    setF((prev) =>
      prev.company === accountCompanyName
        ? prev
        : { ...prev, company: accountCompanyName },
    );
  }, [companyLocked, myCompany.companyName]);

  // ── ແຜນງົບປະມານ — dynamic period rows ──
  // Starts with 4 quarters; user can add or remove rows. The Total
  // budget row at the bottom is computed live from the period amounts
  // (read-only display, not an editable field).
  const [budgetPeriods, setBudgetPeriods] =
    useState<BudgetPeriod[]>(defaultBudgetPeriods);
  const budgetTotalComputed = useMemo(
    () =>
      budgetPeriods.reduce(
        (acc, p) => acc + (parseFloat(p.amount) || 0),
        0,
      ),
    [budgetPeriods],
  );
  const addBudgetPeriod = () =>
    setBudgetPeriods((prev) => [
      ...prev,
      {
        id: `p${Date.now()}`,
        label: `ງວດ ${prev.length + 1}`,
        amount: "",
      },
    ]);
  const removeBudgetPeriod = (id: string) =>
    setBudgetPeriods((prev) => prev.filter((p) => p.id !== id));
  const updateBudgetPeriod = (
    id: string,
    field: "label" | "amount",
    value: string,
  ) =>
    setBudgetPeriods((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    );

  // ── Plan-matrix state ─────────────────────────────────────────────
  // The redesigned form uses one visible matrix for the sales plan. The
  // legacy matrices stay in state so older serializers/readers keep the
  // same object shape, but they are no longer rendered in this page.
  const [salesPlan, setSalesPlan] = useState<PlanState>(() =>
    newPlanState("USD"),
  );
  const [mining, setMining] = useState<PlanState>(() => newPlanState("LAK"));
  const [production, setProduction] = useState<PlanState>(() =>
    newPlanState("LAK"),
  );
  const [domestic, setDomestic] = useState<PlanState>(() => newPlanState("LAK"));
  const [exportPlan, setExportPlan] = useState<PlanState>(() =>
    newPlanState("USD"),
  );
  const [heavyMachineryRows, setHeavyMachineryRows] = useState<
    HeavyMachineryRow[]
  >(() => []);
  const [workforceRows, setWorkforceRows] = useState<WorkforceRow[]>(() => []);
  const [relatedDocuments, setRelatedDocuments] = useState<RelatedDocument[]>(
    [],
  );
  const [uploadingDocuments, setUploadingDocuments] = useState(false);

  // ── Obligations: single currency per row ──────────────────────────
  // Each row stores { amount, currency } plus a snapshot of the FX
  // rate used at entry time (for audit trail). Database stores
  // amount + currency + rate; UI shows live LAK equivalent next to
  // the input so the user can sanity-check.
  // Static fallback rates. When a live BCEL rate hook is wired into
  // this form, swap these constants for the live values and the rest
  // of the UI keeps working unchanged.
  const FX_TO_LAK: Record<ObligationCurrency, number> = {
    LAK: 1,
    THB: 600,
    USD: 21500,
  };
  const [obligations, setObligations] =
    useState<Record<string, ObligationCell>>(defaultObligations);
  // Compute the LAK equivalent for a row. Used in the UI to render
  // "(≈ X LAK)" next to the amount input. Stays a pure derivation —
  // not stored in form state.
  const obligationLakEquivalent = (cell: ObligationCell | undefined) => {
    if (!cell) return 0;
    const n = parseFloat(cell.amount);
    if (!Number.isFinite(n)) return 0;
    return n * (cell.rateToLak || FX_TO_LAK[cell.currency] || 1);
  };
  const [staff, setStaff] =
    useState<Record<string, Record<string, string>>>(defaultStaffRows);
  const [salary, setSalary] =
    useState<Record<string, Record<string, string>>>(defaultSalaryRows);

  useEffect(() => {
    if (draftHydrated) return;
    try {
      const raw = localStorage.getItem(annualQuotaDraftStorageKeyValue);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<AnnualQuotaDraft>;
        if (draft.version === ANNUAL_QUOTA_DRAFT_STORAGE_VERSION) {
          if (draft.f) setF((prev) => ({ ...prev, ...draft.f }));
          if (Array.isArray(draft.budgetPeriods))
            setBudgetPeriods(draft.budgetPeriods);
          if (draft.salesPlan) setSalesPlan(draft.salesPlan);
          if (draft.mining) setMining(draft.mining);
          if (draft.production) setProduction(draft.production);
          if (draft.domestic) setDomestic(draft.domestic);
          if (draft.exportPlan) setExportPlan(draft.exportPlan);
          if (Array.isArray(draft.heavyMachineryRows))
            setHeavyMachineryRows(draft.heavyMachineryRows);
          if (Array.isArray(draft.workforceRows))
            setWorkforceRows(draft.workforceRows);
          if (Array.isArray(draft.relatedDocuments))
            setRelatedDocuments(draft.relatedDocuments);
          if (draft.obligations) setObligations(draft.obligations);
          if (draft.staff) setStaff(draft.staff);
          if (draft.salary) setSalary(draft.salary);
        }
      }
    } catch (error) {
      console.warn("Unable to restore annual quota draft", error);
    } finally {
      setDraftHydrated(true);
    }
  }, [annualQuotaDraftStorageKeyValue, draftHydrated]);

  const draftPayload = useMemo<AnnualQuotaDraft>(
    () => ({
      version: ANNUAL_QUOTA_DRAFT_STORAGE_VERSION,
      savedAt: new Date().toISOString(),
      f,
      budgetPeriods,
      salesPlan,
      mining,
      production,
      domestic,
      exportPlan,
      heavyMachineryRows,
      workforceRows,
      relatedDocuments: relatedDocuments.filter((doc) => doc.status !== "uploading"),
      obligations,
      staff,
      salary,
    }),
    [
      budgetPeriods,
      domestic,
      exportPlan,
      f,
      heavyMachineryRows,
      mining,
      obligations,
      production,
      relatedDocuments,
      salary,
      salesPlan,
      staff,
      workforceRows,
    ],
  );

  useEffect(() => {
    if (!draftHydrated) return;
    try {
      localStorage.setItem(annualQuotaDraftStorageKeyValue, JSON.stringify(draftPayload));
    } catch (error) {
      console.warn("Unable to save annual quota draft", error);
    }
  }, [annualQuotaDraftStorageKeyValue, draftHydrated, draftPayload]);

  const removeHeavyMachineryRow = (id: string) =>
    setHeavyMachineryRows((prev) => prev.filter((row) => row.id !== id));
  const updateHeavyMachineryRow = (
    id: string,
    key: keyof Omit<HeavyMachineryRow, "id">,
    value: string,
  ) =>
    setHeavyMachineryRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    );

  function addManyHeavyMachinery(machineryIds: string[]) {
    setHeavyMachineryRows((prev) => {
      const existing = new Set(prev.map((row) => row.machineryId));
      const additions = machineryIds
        .filter((id) => id.trim() && !existing.has(id))
        .map((id) => {
          const source = companyMachineryRows.find(
            (row) => machineryOptionValue(row) === id,
          );
          return source
            ? heavyMachineryRowFromSource(
                source,
                id,
                lang,
                scopedConcessionProjects,
              )
            : null;
        })
        .filter((row): row is HeavyMachineryRow => row !== null);
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }

  function addManyWorkforce(employeeIds: string[]) {
    setWorkforceRows((prev) => {
      const existing = new Set(prev.map((row) => row.employeeId));
      const additions = employeeIds
        .filter((id) => id.trim() && !existing.has(id))
        .map((id) => {
          const source = companyEmployeeRows.find(
            (row) => employeeOptionValue(row) === id,
          );
          return source ? workforceRowFromSource(source, lang) : null;
        })
        .filter((row): row is WorkforceRow => row !== null);
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }

  const removeWorkforceRow = (id: string) =>
    setWorkforceRows((prev) => prev.filter((row) => row.id !== id));
  const updateWorkforceRow = (
    id: string,
    key: "position" | "role" | "monthlySalary" | "currency" | "note",
    value: string,
  ) =>
    setWorkforceRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    );

  const handleRelatedDocumentFiles = async (
    files: FileList | File[] | null,
  ) => {
    const selected = Array.from(files || []);
    if (selected.length === 0) return;
    if (selected.length > 10) {
      toast({
        variant: "destructive",
        description: t(
          "ອັບໂຫຼດໄດ້ສູງສຸດ 10 ໄຟລ໌ຕໍ່ຄັ້ງ",
          "Upload up to 10 files at a time",
          lang,
        ),
      });
      return;
    }

    const pending: RelatedDocument[] = selected.map((file) => ({
      id: rowId(),
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
      status: "uploading",
    }));
    setRelatedDocuments((prev) => [...prev, ...pending]);
    setUploadingDocuments(true);
    try {
      const fd = new FormData();
      selected.forEach((file) => fd.append("files", file));
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { urls?: string[] };
      const urls = json.urls || [];
      setRelatedDocuments((prev) =>
        prev.map((doc) => {
          const index = pending.findIndex((p) => p.id === doc.id);
          if (index < 0) return doc;
          return {
            ...doc,
            url: urls[index],
            uploadedAt: new Date().toISOString(),
            status: urls[index] ? "uploaded" : "failed",
            error: urls[index] ? undefined : "Empty upload response",
          };
        }),
      );
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message
          : t("ອັບໂຫຼດບໍ່ສຳເລັດ", "Upload failed", lang);
      setRelatedDocuments((prev) =>
        prev.map((doc) =>
          pending.some((p) => p.id === doc.id)
            ? { ...doc, status: "failed", error: message }
            : doc,
        ),
      );
      toast({ variant: "destructive", description: message });
    } finally {
      setUploadingDocuments(false);
    }
  };
  const removeRelatedDocument = (id: string) =>
    setRelatedDocuments((prev) => prev.filter((doc) => doc.id !== id));

  const companyRec = useMemo(() => {
    if (companyLocked && myCompany.companyId != null) {
      const ownId = Number(myCompany.companyId);
      const matched = companies.find(
        (c) =>
          Number(c.id ?? c.companyId ?? c.company_id) === ownId ||
          (myCompany.tin &&
            String(c.tin ?? "").trim() === String(myCompany.tin).trim()),
      );
      return (
        matched ?? {
          id: ownId,
          tin: myCompany.tin ?? "",
          nameLao: myCompany.companyName ?? f.company,
          companyName: myCompany.companyName ?? f.company,
        }
      );
    }
    return companies.find(
      (c) => (c.nameLao || c.name_lao || c.nameEnglish) === f.company,
    );
  }, [
    companies,
    companyLocked,
    f.company,
    myCompany.companyId,
    myCompany.companyName,
    myCompany.tin,
  ]);

  const machineryCompanyId = useMemo(
    () =>
      toPositiveCompanyId(
        companyRec?.id ??
          companyRec?.companyId ??
          companyRec?.company_id ??
          myCompany.companyId,
      ),
    [companyRec, myCompany.companyId],
  );

  useEffect(() => {
    setWorkforceRows([]);
  }, [machineryCompanyId]);

  const { data: companyMachineriesData } = useQuery<CompanyMachineryRef[]>({
    queryKey: ["/api/company-machineries", "create-annual", machineryCompanyId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (machineryCompanyId) {
        params.set("companyId", String(machineryCompanyId));
      }
      const res = await fetch(
        params.toString()
          ? `/api/company-machineries?${params.toString()}`
          : "/api/company-machineries",
        { credentials: "include" },
      );
      if (!res.ok) return [];
      const body = await res.json();
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
    enabled: Boolean(machineryCompanyId || companyLocked || f.company),
    staleTime: 30_000,
  });
  const companyMachineries =
    companyMachineriesData ?? EMPTY_COMPANY_MACHINERY_ROWS;

  const {
    data: companyEmployeesData,
    isLoading: companyEmployeesLoading,
    isError: companyEmployeesError,
    refetch: refetchCompanyEmployees,
  } = useQuery<CompanyEmployeeRef[]>({
    queryKey: ["/api/hr/employees", "create-annual", machineryCompanyId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (machineryCompanyId) {
        params.set("companyId", String(machineryCompanyId));
      }
      const res = await fetch(
        `/api/hr/employees?${params.toString()}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error(`employees ${res.status}`);
      const body = await res.json();
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
    enabled: Boolean(machineryCompanyId),
    staleTime: 30_000,
  });

  const companyEmployees = companyEmployeesData ?? EMPTY_COMPANY_EMPLOYEE_ROWS;
  const companyEmployeeRows = useMemo(
    () =>
      companyEmployees.filter((row) => {
        const rowCompanyId = toPositiveCompanyId(row.companyId ?? row.company_id);
        return !rowCompanyId || rowCompanyId === machineryCompanyId;
      }),
    [companyEmployees, machineryCompanyId],
  );

  const selectedWorkforceEmployeeIds = useMemo(
    () => new Set(workforceRows.map((row) => row.employeeId).filter(Boolean)),
    [workforceRows],
  );
  const companyEmployeeDropdownOptions = useMemo(
    () =>
      companyEmployeeRows
        .map((row) => {
          const value = employeeOptionValue(row);
          return {
            value,
            label: employeeOptionLabel(row, lang),
            added: selectedWorkforceEmployeeIds.has(value),
          };
        })
        .filter((option) => option.value && option.label),
    [companyEmployeeRows, lang, selectedWorkforceEmployeeIds],
  );

  const scopedConcessionProjects = useMemo(() => {
    if (!companyLocked) return concessionProjects;
    const ownCompanyId = Number(myCompany.companyId);
    const hasOwnCompanyId = Number.isFinite(ownCompanyId);
    const ownTin = String(myCompany.tin ?? "").trim();
    const ownCompanyName = String(myCompany.companyName ?? f.company ?? "")
      .trim()
      .toLowerCase();

    return concessionProjects.filter((p) => {
      const projectCompanyId = Number(
        p.companyId ?? p.company_id ?? p.company?.id,
      );
      const projectTin = String(
        p.tin ?? p.companyTin ?? p.company_tin ?? "",
      ).trim();
      const projectCompanyName = String(
        p.companyName ?? p.nameLao ?? p.name_lao ?? "",
      )
        .trim()
        .toLowerCase();

      if (
        hasOwnCompanyId &&
        Number.isFinite(projectCompanyId) &&
        projectCompanyId === ownCompanyId
      ) {
        return true;
      }
      if (ownTin && projectTin && projectTin === ownTin) return true;
      return Boolean(ownCompanyName && projectCompanyName === ownCompanyName);
    });
  }, [
    companyLocked,
    concessionProjects,
    f.company,
    myCompany.companyId,
    myCompany.companyName,
    myCompany.tin,
  ]);

  const companyMachineryRows = useMemo(() => {
    const selectedCompanyId = toPositiveCompanyId(
      companyRec?.id ??
        companyRec?.companyId ??
        companyRec?.company_id ??
        myCompany.companyId,
    );
    const selectedTin = String(companyRec?.tin ?? myCompany.tin ?? "").trim();
    const selectedCompanyName = normalizeCompareText(
      companyRec?.nameLao ??
        companyRec?.name_lao ??
        companyRec?.companyName ??
        companyRec?.nameEnglish ??
        myCompany.companyName ??
        f.company,
    );

    return companyMachineries.filter((row) => {
      const rowCompanyId = toPositiveCompanyId(row.companyId ?? row.company_id);
      if (selectedCompanyId && rowCompanyId) {
        return selectedCompanyId === rowCompanyId;
      }

      const rowTin = String(row.companyTin ?? row.company_tin ?? "").trim();
      if (selectedTin && rowTin) return selectedTin === rowTin;

      const rowCompanyName = normalizeCompareText(row.companyName);
      if (selectedCompanyName && rowCompanyName) {
        return selectedCompanyName === rowCompanyName;
      }

      return companyLocked && !rowCompanyId && !rowTin && !rowCompanyName;
    });
  }, [
    companyLocked,
    companyMachineries,
    companyRec,
    f.company,
    myCompany.companyId,
    myCompany.companyName,
    myCompany.tin,
  ]);

  const selectedHeavyMachineryIds = useMemo(
    () =>
      new Set(
        heavyMachineryRows
          .map((row) => row.machineryId)
          .filter((id) => id.trim()),
      ),
    [heavyMachineryRows],
  );
  const companyMachineryDropdownOptions = useMemo(
    () =>
      companyMachineryRows
        .map((row) => {
          const value = machineryOptionValue(row);
          return {
            value,
            label: machineryOptionLabel(row, lang, scopedConcessionProjects),
            added: selectedHeavyMachineryIds.has(value),
          };
        })
        .filter((option) => option.value && option.label),
    [companyMachineryRows, lang, scopedConcessionProjects, selectedHeavyMachineryIds],
  );

  const quotaRowMatchesCompany = (row: any): boolean => {
    if (!companyLocked) return true;

    const ownCompanyId = Number(myCompany.companyId);
    const rowCompanyId = Number(row?.companyId ?? row?.company_id);
    if (
      Number.isFinite(ownCompanyId) &&
      Number.isFinite(rowCompanyId) &&
      rowCompanyId === ownCompanyId
    ) {
      return true;
    }

    const ownTin = String(myCompany.tin ?? "").trim();
    const rowTin = String(row?.tin ?? row?.companyTin ?? row?.company_tin ?? "")
      .trim();
    if (ownTin && rowTin && rowTin === ownTin) return true;

    const ownCompanyName = String(myCompany.companyName ?? f.company ?? "")
      .trim()
      .toLowerCase();
    const rowCompanyName = String(
      row?.company ??
        row?.companyName ??
        row?.company_name ??
        row?.nameLao ??
        row?.name_lao ??
        "",
    )
      .trim()
      .toLowerCase();
    if (ownCompanyName && rowCompanyName && rowCompanyName === ownCompanyName) {
      return true;
    }

    // Company endpoints may already be scoped and can omit company fields.
    // Keep such rows usable for project-id filtering instead of treating
    // missing metadata as proof that they belong to another company.
    return !rowCompanyId && !rowTin && !rowCompanyName;
  };

  const usedConcessionProjectIds = useMemo(() => {
    const targetYear = Number(f.year) || new Date().getFullYear();
    const ids = new Set<number>();
    const rows = [...quotaSummaryRows, ...myAnnualQuotaRequests];

    rows.forEach((row) => {
      if (isRejectedOrCancelledQuotaRow(row)) return;
      if (!quotaRowMatchesCompany(row)) return;
      const year = quotaRowYear(row);
      if (year != null && year !== targetYear) return;
      if (!hasAnnualQuotaUsageSignal(row)) return;

      readConcessionProjectIdsFromQuotaRow(row).forEach((projectId) =>
        ids.add(projectId),
      );
    });

    return ids;
  }, [
    companyLocked,
    f.company,
    f.year,
    myAnnualQuotaRequests,
    myCompany.companyId,
    myCompany.companyName,
    myCompany.tin,
    quotaSummaryRows,
  ]);

  // Projects available for the picker — filtered by selected company so
  // users only see projects belonging to the chosen company. Falls back to
  // all projects when no company is selected yet.
  const companyProjects = useMemo(() => {
    if (!f.company) return scopedConcessionProjects;
    const target = String(f.company).trim().toLowerCase();
    return scopedConcessionProjects.filter((p) => {
      const a = String(p.companyName || p.nameLao || "").trim().toLowerCase();
      const b = String(p.concessionName || "").trim().toLowerCase();
      return a === target || b === target;
    });
  }, [f.company, scopedConcessionProjects]);

  // Picker only offers APPROVED concession projects — annual quota can only be
  // tied to an approved project (the API gate rejects otherwise with 409).
  // Only EXCLUDE projects that are explicitly non-approved, so legacy rows
  // (schema default 'approved') and any serialization that omits the field
  // still show. The full `concessionProjects` list is kept for id-lookups so a
  // previously-selected row never silently disappears from the form.
  const pickerProjects = useMemo(
    () =>
      companyProjects.filter(
        (p) =>
          String(p.approvalStatus ?? "approved") === "approved" &&
          !usedConcessionProjectIds.has(Number(p.id)),
      ),
    [companyProjects, usedConcessionProjectIds],
  );
  const hasApprovedCompanyProjects = useMemo(
    () =>
      companyProjects.some(
        (p) => String(p.approvalStatus ?? "approved") === "approved",
      ),
    [companyProjects],
  );
  const projectPickerPlaceholder =
    pickerProjects.length === 0
      ? hasApprovedCompanyProjects
        ? t(
            "ບໍ່ມີໂຄງການສຳປະທານທີ່ຍັງບໍ່ຖືກໃຊ້ໃນແຜນປະຈຳປີ",
            "No unused concession projects for this annual plan",
            lang,
          )
        : t(
            "ບໍ່ພົບໂຄງການສຳປະທານທີ່ອະນຸມັດແລ້ວ",
            "No approved concession projects",
            lang,
          )
      : t(
          "ເລືອກໂຄງການສຳປະທານ...",
          "Select concession project...",
          lang,
        );
  const pickerProjectOptions = useMemo(
    () =>
      pickerProjects.map((p) => {
        // Label = the project's "concession name". The actual human name lives
        // in `description` for most rows, matching the project overview page.
        const name =
          p.extras?.projectLabel ||
          p.extras?.concessionName ||
          p.concessionName ||
          p.description ||
          p.companyName ||
          `Project ${p.id}`;
        return {
          value: String(p.id),
          label: name,
        };
      }),
    [pickerProjects],
  );

  const selectedProject = useMemo(
    () =>
      scopedConcessionProjects.find((p) => String(p.id) === String(f.projectId)) ||
      null,
    [scopedConcessionProjects, f.projectId],
  );

  // ── Concession-locked minerals ────────────────────────────────────
  // A concession may only sell the minerals it is licensed for, so once a
  // project is picked §2 auto-selects those minerals and the picker locks.
  const normalizeMineralKey = (v: unknown) =>
    String(v ?? "")
      .normalize("NFKC")
      .trim()
      .replace(/^ແຮ່\s*/u, "");
  const allowedMinerals = useMemo(() => {
    if (!selectedProject) return [] as string[];
    const rawList: string[] =
      Array.isArray(selectedProject.mineralsAllowed) &&
      selectedProject.mineralsAllowed.length > 0
        ? selectedProject.mineralsAllowed.map((m: any) =>
            String(m?.name ?? m?.nameLao ?? m ?? ""),
          )
        : String(selectedProject.mineralType || "").split(/[,;]+/);
    const out: string[] = [];
    for (const raw of rawList) {
      const key = normalizeMineralKey(raw);
      if (!key) continue;
      // Map to the dropdown's canonical value when one matches (ຄຳ ↔ ຄໍາ,
      // ແຮ່ເຫຼັກ ↔ ເຫຼັກ); otherwise keep the concession's own label.
      const opt = mineralTypeDropdownOptions.find(
        (o: any) => normalizeMineralKey(o.value) === key,
      );
      const value = opt ? String(opt.value) : String(raw).trim();
      if (value && !out.includes(value)) out.push(value);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProject, mineralTypeDropdownOptions]);
  const mineralsLocked = allowedMinerals.length > 0;

  // Auto-select: one §2 row per licensed mineral. Rows for allowed minerals
  // keep whatever quantities were already typed; others are dropped since
  // the backend rejects them anyway (ANNUAL_PLAN_MINERAL_NOT_ALLOWED).
  useEffect(() => {
    if (!mineralsLocked) return;
    setSalesPlan((prev) => {
      const keep = prev.rows.filter((r) => allowedMinerals.includes(r.mineral));
      const missing = allowedMinerals.filter(
        (m) => !keep.some((r) => r.mineral === m),
      );
      const rows = [...keep, ...missing.map((m) => ({ ...newPlanRow(), mineral: m }))];
      return { ...prev, rows: rows.length > 0 ? rows : prev.rows };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mineralsLocked, allowedMinerals.join("|")]);

  // Auto-fill manual project-detail fields whenever the picker selection
  // changes, so save() keeps writing the same shape as before. Falls back
  // to empty strings when no project is chosen.
  const pickProject = (id: string) => {
    const p = scopedConcessionProjects.find((x) => String(x.id) === String(id));
    // When id is empty (user clicked the X clear button) we wipe every
    // field that pickProject auto-fills so the form returns to a clean
    // state, not a half-cleared one. Previously `company` would stick
    // around because `prev.company` was preserved when `p` was undefined.
    const isClearing = !id || !p;
    setF((prev) => ({
      ...prev,
      projectId: id,
      projectName: isClearing
        ? ""
        : p?.extras?.projectLabel ||
          p?.extras?.concessionName ||
          p?.concessionName ||
          p?.companyName ||
          "",
      // Auto-fill company from the selected project so downstream consumers
      // (save payload, projectInfo card, validation) still see a company.
      // The visible Company picker was removed at the user's request to
      // simplify the form — the project picker now lists every concession
      // project and implicitly identifies its parent company.
      company: companyLocked
        ? prev.company
        : isClearing
          ? ""
          : p?.companyName || prev.company,
      location: isClearing
        ? ""
        : [p?.village, p?.district, p?.province].filter(Boolean).join(", "),
      area: isClearing
        ? ""
        : p?.concessionArea != null
          ? String(p.concessionArea)
          : p?.area != null
            ? String(p.area)
            : "",
      mineralsProduced: isClearing ? "" : String(p?.mineralType || ""),
      contractSigning: isClearing
        ? ""
        : String(p?.signDate || p?.contractDate || ""),
    }));
  };

  // ── Edit hydration ──
  // When the form is opened in edit mode (?editCompany=...), find the
  // matching concession project by company name + (optionally) TIN and
  // pre-fill the project picker + year. Runs once after the project
  // list arrives. The deeper grid rows (mining/production/sales/etc.)
  // are intentionally left at their defaults until a backend GET for
  // the saved plan is wired — see the trade-off note in the response.
  useEffect(() => {
    if (!isEdit || editHydrated) return;
    if (concessionProjects.length === 0) return;
    const wantName = editCompany.trim().toLowerCase();
    const wantTin = editTin.trim();
    const match = concessionProjects.find((p: any) => {
      const cname = String(p.companyName || "").trim().toLowerCase();
      const ctin = String(p.tin || "").trim();
      if (wantTin && ctin === wantTin) return true;
      return !!wantName && cname === wantName;
    });
    if (match) {
      pickProject(String(match.id));
    }
    if (editYear) {
      setF((prev) => ({ ...prev, year: editYear }));
    }
    setEditHydrated(true);
  }, [
    isEdit,
    editHydrated,
    concessionProjects,
    editCompany,
    editTin,
    editYear,
  ]);

  // Project metadata for the read-only display panel. Mirrors the
  // "ຂໍ້ມູນໂຄງການສຳປະທານ" section on ConcessionProjectDetailPage so the
  // shape stays consistent across the two surfaces.
  const projectInfo = useMemo(() => {
    const p = selectedProject;
    if (!p) return null;

    // Date formatter that returns em-dash instead of "Invalid Date" when
    // the source field is missing or unparseable.
    const fmtDate = (d: any) => {
      if (!d) return "—";
      const date = new Date(String(d));
      return isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("en-GB").replace(/\//g, "/");
    };
    const startRaw = p.signDate || p.contractDate;
    const endRaw = p.endDate || p.contractExpiry;
    const period =
      startRaw || endRaw ? `${fmtDate(startRaw)} — ${fmtDate(endRaw)}` : "—";

    const location = [p.village, p.district, p.province]
      .filter(Boolean)
      .join(", ");

    // Status — date-aware resolver matching the concession-project list.
    // Explicit closed/suspended flags win; otherwise expiry vs today
    // decides ດຳເນີນການຢູ່ vs ໝົດອາຍຸ. The legacy `pending` bucket no
    // longer exists, so it collapses to ດຳເນີນການຢູ່ per the recent
    // refactor.
    const explicit = String(
      p.projectStatus || p.lifecycle || p.status || "",
    )
      .trim()
      .toLowerCase();
    const resolveStatus = (): string => {
      if (explicit === "closed" || p.closed === true) return "ປິດໂຄງການ";
      if (explicit === "suspended" || explicit === "paused" || p.suspended === true)
        return "ພັກການຊົ່ວຄາວ";
      const expiry = endRaw ? new Date(String(endRaw)) : null;
      if (expiry && !isNaN(expiry.getTime()) && expiry.getTime() < Date.now())
        return "ໝົດອາຍຸ";
      return "ດຳເນີນການຢູ່";
    };
    const status = resolveStatus();
    // Pill colour driven by the resolved label so the chip matches the
    // text — green for active, red for expired, etc.
    const statusStyle =
      status === "ໝົດອາຍຸ"
        ? { bg: "bg-[#fef2f2]", color: "text-[#dc2626]", dot: "bg-[#dc2626]" }
        : status === "ພັກການຊົ່ວຄາວ"
          ? { bg: "bg-[#fff7ed]", color: "text-[#ea580c]", dot: "bg-[#ea580c]" }
          : status === "ປິດໂຄງການ"
            ? { bg: "bg-[#f1f5f9]", color: "text-[#475569]", dot: "bg-[#475569]" }
            : { bg: "bg-[#dcfce7]", color: "text-[#16a34a]", dot: "bg-[#16a34a]" };

    return {
      code: p.projectNumber || p.projectCode || p.estCode || p.code || p.id,
      mineralType: String(p.mineralType || "—"),
      period,
      stage: String(p.activity || p.stage || "—"),
      concessionName:
        p.extras?.projectLabel ||
        p.extras?.concessionName ||
        p.concessionName ||
        p.companyName ||
        "—",
      area:
        p.concessionArea != null
          ? `${formatNumber(p.concessionArea)} Hectare`
          : p.area != null
            ? `${formatNumber(p.area)} Hectare`
            : "—",
      location: location || "—",
      status,
      statusStyle,
    };
  }, [selectedProject]);

  // ── styles ──
  const input =
    "w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs outline-none focus:border-[#4f46e5]";
  const cell =
    "w-[70px] h-8 px-2 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs text-right tabular-nums outline-none focus:border-[#4f46e5]";
  const card =
    "bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5";
  const sectionTitle =
    "text-sm font-bold text-[#1e293b] dark:text-white mb-3 flex items-center gap-2";

  const labeled = (key: string, lo: string, en: string, full = false) => (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
        {t(lo, en, lang)}
      </label>
      <input
        className={input + " h-10"}
        value={f[key] || ""}
        onChange={(e) => set(key, e.target.value)}
      />
    </div>
  );


  // ── Plan-matrix helpers (shared mutation logic) ──
  // The portal annual-quota table is fixed to Q1-Q4, so only rows and
  // cell values can change. The period list remains stable for submit.
  const addRowTo = (setter: React.Dispatch<React.SetStateAction<PlanState>>) =>
    setter((prev) => ({ ...prev, rows: [...prev.rows, newPlanRow()] }));
  const removeRowFrom = (
    setter: React.Dispatch<React.SetStateAction<PlanState>>,
    plan: PlanState,
    id: string,
  ) => {
    if (plan.rows.length <= 1) {
      toast({
        variant: "destructive",
        description: t("ຕ້ອງມີຢ່າງໜ້ອຍ 1 ແຖວ", "At least one row is required", lang),
      });
      return;
    }
    setter((prev) => ({ ...prev, rows: prev.rows.filter((r) => r.id !== id) }));
  };
  const setRowField = (
    setter: React.Dispatch<React.SetStateAction<PlanState>>,
    rowId: string,
    field: "mineral" | "unit" | "party" | "grade",
    v: string,
  ) =>
    setter((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [field]: v } : r)),
    }));
  const setPlanCell = (
    setter: React.Dispatch<React.SetStateAction<PlanState>>,
    rowId: string,
    periodId: string,
    field: keyof PeriodCell,
    v: string,
  ) =>
    setter((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => {
        if (r.id !== rowId) return r;
        const existing = r.cells[periodId] || emptyPeriodCell();
        return {
          ...r,
          cells: { ...r.cells, [periodId]: { ...existing, [field]: v } },
        };
      }),
    }));
  const rowTotals = (row: PlanRow, periods: Period[]) => {
    let qty = 0;
    let val = 0;
    for (const p of periods) {
      const c = row.cells[p.id] || emptyPeriodCell();
      qty += toNum(c.qty);
      val += toNum(c.val);
    }
    return { qty, val };
  };

  // ── PlanMatrix renderer (fixed Q1-Q4 annual quota grid) ──
  // Inline render function so it has lexical access to lang/toast through
  // the surrounding closure. The visible portal section follows the
  // requested quarter layout: Mineral / Unit / Auto Total / Quarter /
  // Ore Qty / Pithead Cost / Sales Destination.
  const renderPlanMatrix = (
    plan: PlanState,
    setPlan: React.Dispatch<React.SetStateAction<PlanState>>,
    opts: {
      tone: "cyan" | "violet" | "sky" | "amber";
      partyMode: "none" | "text" | "country";
      partyLabel?: string;
      partyPlaceholder?: string;
      /** Mineral column fixed by the concession — read-only, no add/remove. */
      lockMinerals?: boolean;
    },
  ) => {
    const ccyLabel = CCY_SHORT[plan.currency] || plan.currency;
    const accent =
      opts.tone === "cyan"
        ? {
            addBtn: "border-cyan-300 bg-cyan-50/50 text-cyan-700",
            totalHeader: "bg-cyan-50 text-cyan-700",
            totalCell: "bg-cyan-50/60",
          }
        : opts.tone === "violet"
          ? {
              addBtn: "border-violet-300 bg-violet-50/50 text-violet-700",
              totalHeader: "bg-violet-50 text-violet-700",
              totalCell: "bg-violet-50/60",
            }
          : opts.tone === "sky"
            ? {
                addBtn: "border-sky-300 bg-sky-50/50 text-sky-700",
                totalHeader: "bg-sky-50 text-sky-700",
                totalCell: "bg-sky-50/60",
              }
            : {
                addBtn: "border-amber-300 bg-amber-50/50 text-amber-700",
                totalHeader: "bg-amber-50 text-amber-700",
                totalCell: "bg-amber-50/60",
              };
    const cellInput =
      "w-full h-9 px-2 rounded-md border border-[#cbd5e1] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-right tabular-nums outline-none focus:border-[#0891b2] focus:ring-1 focus:ring-[#67e8f9]/60";

    return (
      <>
        <div className="mb-3 w-full max-w-[220px]">
          <label className="mb-1.5 block text-xs font-semibold text-[#64748b]">
            {t("ເລືອກສະກຸນເງິນ", "Select currency", lang)}
          </label>
          <div>
            <SearchableDropdown
              value={plan.currency}
              onChange={(v) => setPlan((p) => ({ ...p, currency: v }))}
              searchable={false}
              options={currencyDropdownOptions}
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
          <table className="w-full min-w-[1080px] border-collapse text-sm">
            <thead>
              <tr className="bg-[#f8fbff]">
                <th
                  className="px-3 py-3 border-b border-r border-[#e2e8f0] font-semibold text-[#1e293b] text-center min-w-[170px]"
                >
                  <span className="block">ແຮ່ທາດ</span>
                </th>
                <th
                  className="px-3 py-3 border-b border-r border-[#e2e8f0] font-semibold text-[#1e293b] text-center min-w-[130px]"
                >
                  <span className="block">ຫົວໜ່ວຍ</span>
                </th>
                <th
                  className={`px-3 py-3 border-b border-r border-[#e2e8f0] font-semibold text-center min-w-[160px] ${accent.totalHeader}`}
                >
                  <span className="block">ລວມປະລິມານ</span>
                  <span className="block text-xs font-normal">(ອັດຕະໂນມັດ)</span>
                </th>
                <th className="px-3 py-3 border-b border-r border-[#e2e8f0] font-semibold text-[#1e293b] text-center min-w-[110px]">
                  <span className="block">ໄຕມາດ</span>
                </th>
                <th className="px-3 py-3 border-b border-r border-[#e2e8f0] font-semibold text-[#1e293b] text-center min-w-[150px]">
                  <span className="block">ປະລິມານແຮ່</span>
                </th>
                <th className="px-3 py-3 border-b border-r border-[#e2e8f0] font-semibold text-[#1e293b] text-center min-w-[150px]">
                  <span className="block">
                    ຕົ້ນທຶນໜ້າບໍ່ ({ccyLabel})
                  </span>
                </th>
                <th className="px-3 py-3 border-b border-[#e2e8f0] font-semibold text-[#1e293b] text-center min-w-[220px]">
                  <span className="block">ປາຍທາງການຈຳໜ່າຍ</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {plan.rows.map((row) => {
                const totals = rowTotals(row, plan.periods);
                return (
                  <Fragment2 key={row.id}>
                    {plan.periods.map((p, idx) => {
                      const cellValue = row.cells[p.id] || emptyPeriodCell();
                      const striped = idx % 2 === 1 ? "bg-[#f8fafc]" : "bg-white";
                      return (
                        <tr key={`${row.id}-${p.id}`} className={striped}>
                          {idx === 0 && (
                            <td
                              rowSpan={plan.periods.length}
                              className="align-middle px-3 py-2 border-b border-r border-[#e2e8f0] bg-white"
                            >
                              <div className="flex items-center gap-2">
                                {opts.lockMinerals ? (
                                  <div
                                    className="min-w-[135px] flex-1 flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-sm text-[#334155]"
                                    data-testid="locked-mineral-cell"
                                    title={t(
                                      "ແຮ່ທາດຖືກກຳນົດຕາມໂຄງການສຳປະທານ",
                                      "Mineral fixed by the concession",
                                      lang,
                                    )}
                                  >
                                    <LockIcon className="size-3.5 shrink-0 text-[#94a3b8]" />
                                    <span className="truncate">{row.mineral || "—"}</span>
                                  </div>
                                ) : (
                                  <>
                                    <div className="min-w-[135px] flex-1">
                                      <SearchableDropdown
                                        portal
                                        value={row.mineral}
                                        onChange={(v) =>
                                          setRowField(setPlan, row.id, "mineral", v)
                                        }
                                        placeholder={t("ເລືອກ...", "Select...", lang)}
                                        options={mineralTypeDropdownOptions}
                                      />
                                    </div>
                                    {plan.rows.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => removeRowFrom(setPlan, plan, row.id)}
                                        className="shrink-0 text-[#ef4444] hover:bg-red-50 rounded p-1 transition-colors"
                                        aria-label="remove-row"
                                      >
                                        <Trash2Icon className="size-3.5" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          )}
                          {idx === 0 && (
                            <td
                              rowSpan={plan.periods.length}
                              className="align-middle px-3 py-2 border-b border-r border-[#e2e8f0] bg-white"
                            >
                              <SearchableDropdown
                                portal
                                value={row.unit}
                                onChange={(v) =>
                                  setRowField(setPlan, row.id, "unit", v)
                                }
                                searchable={false}
                                options={unitDropdownOptions}
                              />
                            </td>
                          )}
                          {idx === 0 && (
                            <td
                              rowSpan={plan.periods.length}
                              className={`align-middle px-3 py-2 border-b border-r border-[#e2e8f0] text-center ${accent.totalCell}`}
                            >
                              <div className="text-2xl font-semibold tabular-nums text-[#0f172a]">
                                {fmtPlanNum(totals.qty)}
                              </div>
                              <div className="text-xs font-medium text-[#334155]">
                                {row.unit || t("ໂຕນ", "Tonnes", lang)}
                              </div>
                              <div className="text-xs text-[#64748b]">
                                (ອັດຕະໂນມັດ)
                              </div>
                            </td>
                          )}
                          <td className="px-3 py-2 border-b border-r border-[#e2e8f0] text-center font-semibold text-[#0f172a]">
                            {p.name}
                          </td>
                          <td className="px-3 py-2 border-b border-r border-[#e2e8f0]">
                            <input
                              className={cellInput}
                              value={cellValue.qty}
                              onChange={(e) =>
                                setPlanCell(
                                  setPlan,
                                  row.id,
                                  p.id,
                                  "qty",
                                  e.target.value,
                                )
                              }
                              placeholder="0"
                            />
                          </td>
                          <td className="px-3 py-2 border-b border-r border-[#e2e8f0]">
                            <input
                              className={cellInput}
                              value={cellValue.val}
                              onChange={(e) =>
                                setPlanCell(
                                  setPlan,
                                  row.id,
                                  p.id,
                                  "val",
                                  e.target.value,
                                )
                              }
                              placeholder="0"
                            />
                          </td>
                          <td className="px-3 py-2 border-b border-[#e2e8f0]">
                            <SearchableDropdown
                              portal
                              value={cellValue.dest}
                              onChange={(v) =>
                                setPlanCell(
                                  setPlan,
                                  row.id,
                                  p.id,
                                  "dest",
                                  v,
                                )
                              }
                              placeholder={t("ເລືອກ...", "Select...", lang)}
                              searchable={false}
                              clearable
                              options={countryDestinationDropdownOptions}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment2>
                );
              })}
            </tbody>
          </table>
        </div>

        {opts.lockMinerals ? (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#64748b]">
            <LockIcon className="size-3.5" />
            {t(
              "ແຮ່ທາດຖືກກຳນົດອັດຕະໂນມັດຕາມສິດຂອງໂຄງການສຳປະທານ — ບໍ່ສາມາດເລືອກເພີ່ມໄດ້",
              "Minerals are fixed by the concession licence — cannot be changed",
              lang,
            )}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => addRowTo(setPlan)}
            className={`mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed ${accent.addBtn} px-4 py-2 text-xs font-semibold hover:opacity-80 transition-opacity`}
          >
            <PlusIcon className="size-3.5" />
            {t("ເພີ່ມແຖວແຮ່ທາດ", "Add mineral row", lang)}
          </button>
        )}
      </>
    );
  };

  // ── save ──
  const handleSave = async () => {
    if (!f.company) {
      toast({ variant: "destructive", description: t("ກະລຸນາເລືອກບໍລິສັດ", "Select a company", lang) });
      return;
    }
    if (f.projectId && usedConcessionProjectIds.has(Number(f.projectId))) {
      toast({
        variant: "destructive",
        description: t(
          "ໂຄງການສຳປະທານນີ້ຖືກໃຊ້ໃນແຜນໂຄຕ້າປະຈຳປີແລ້ວ",
          "This concession project has already been used in an annual quota plan",
          lang,
        ),
      });
      return;
    }
    const concessionProjectId = Number(f.projectId);
    if (!Number.isInteger(concessionProjectId) || concessionProjectId <= 0) {
      toast({
        variant: "destructive",
        description: t(
          "ກະລຸນາເລືອກໂຄງການສຳປະທານ",
          "Select a concession project",
          lang,
        ),
      });
      return;
    }
    const yr = Number(f.year) || new Date().getFullYear();
    // Serialize each plan into a portable shape: currency + periods +
    // byPeriod cells per row. This matches what CreateSalesPlanForm
    // writes into remark.grid, so the View Full Details reader can
    // hydrate both forms with the same code path.
    const serializePlan = (p: PlanState) => ({
      currency: p.currency,
      periods: p.periods.map((x) => x.name),
      rows: p.rows.map((r) => {
        const tot = rowTotals(r, p.periods);
        return {
          mineral: r.mineral,
          unit: r.unit,
          party: r.party,
          grade: r.grade,
          total: tot,
          byPeriod: p.periods.map((pe) => {
            const c = r.cells[pe.id] || emptyPeriodCell();
            return { period: pe.name, qty: c.qty, val: c.val, dest: c.dest };
          }),
        };
      }),
    });
    const serializedSalesPlan = serializePlan(salesPlan);
    const serializedHeavyMachinery = heavyMachineryRows.map((row) => ({
      id: row.id,
      machineType: row.machineType,
      brandModel: row.brandModel,
      registrationNo: row.registrationNo,
      capacity: row.capacity,
      quantity: row.quantity,
      workSite: row.workSite,
      note: row.note,
    }));
    const serializedWorkforce = workforceRows.map(({ id, ...row }) => row);
    const fullPlan = {
      source: "annual_quota_plan",
      project: f,
      budget: { total: f.budgetTotal, q: [f.budgetQ1, f.budgetQ2, f.budgetQ3, f.budgetQ4] },
      salesPlan: serializedSalesPlan,
      // Backward-compatible aliases: readers that still expect the old
      // annual-plan shape can resolve the visible sales matrix from
      // `mining` or `sales.domestic` without an API/schema change.
      mining: serializedSalesPlan,
      production: serializePlan(production),
      sales: {
        domestic: serializedSalesPlan,
        export: serializePlan(exportPlan),
      },
      obligations,
      staff,
      salary,
      heavyMachinery: serializedHeavyMachinery,
      workforcePlan: serializedWorkforce,
      relatedDocuments,
    };
    // ── Build per-mineral quota_plan records (THE ANNUAL PLAN) ───────
    //
    // The previous implementation skipped this step entirely and wrote
    // straight to quota_sales (the SALES PLAN sub-table), so the
    // annualQuota tab never saw a parent row — the form looked like it
    // worked, but the /api/quota-summary endpoint reads quota_plans as
    // its anchor for "annual quota", and no rows ever materialized
    // there. The redesigned page has one visible sales-plan matrix, so
    // that grid is now the canonical source for the annual plan amount.
    const minerals = new Set<string>();
    const planByMineral: Record<
      string,
      { unit: string; planAmount: number }
    > = {};
    const accumulate = (
      rows: PlanRow[],
      periods: PlanState["periods"],
      mode: "set" | "add",
    ) => {
      for (const row of rows) {
        const mineral = (row.mineral || "").trim();
        if (!mineral) continue;
        const totals = rowTotals(row, periods);
        if (!Number.isFinite(totals.qty) || totals.qty <= 0) continue;
        minerals.add(mineral);
        const prev = planByMineral[mineral];
        if (mode === "set" || !prev) {
          planByMineral[mineral] = {
            unit: row.unit || prev?.unit || "ໂຕນ",
            planAmount:
              mode === "set" ? totals.qty : (prev?.planAmount || 0) + totals.qty,
          };
        } else {
          // Additive mode (sales-fallback path): sum across rows + plans
          planByMineral[mineral] = {
            unit: prev.unit || row.unit || "ໂຕນ",
            planAmount: prev.planAmount + totals.qty,
          };
        }
      }
    };
    const salesPlanHasAnyQty = salesPlan.rows.some((r) => {
      const tot = rowTotals(r, salesPlan.periods);
      return r.mineral && tot.qty > 0;
    });
    if (salesPlanHasAnyQty) {
      accumulate(salesPlan.rows, salesPlan.periods, "set");
    }

    if (minerals.size === 0) {
      toast({
        variant: "destructive",
        description: t(
          "ກະລຸນາໃສ່ແຜນຈຳໜ່າຍຢ່າງໜ້ອຍ 1 ແຮ່",
          "Add at least one mineral row in the sales plan",
          lang,
        ),
      });
      return;
    }

    const annualPlanAllocations = Array.from(minerals).map((mineral) => {
      const planInfo = planByMineral[mineral];
      return {
        mineral,
        unit: planInfo?.unit || "ໂຕນ",
        periodId: "annual",
        requestedQuantity: String(planInfo?.planAmount || 0),
      };
    });

    setSaving(true);
    try {
      const annualPlanBody = {
        intent: "submit",
        concessionProjectId,
        planYear: yr,
        fullPlan,
        allocations: annualPlanAllocations,
      };
      const planRes = await fetch("/api/annual-plan-applications", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(annualPlanBody),
      });
      if (!planRes.ok) {
        const body = await planRes.json().catch(() => null);
        throw new Error(
          body?.message ||
            body?.error ||
            body?.code ||
            "Failed to submit annual quota request",
        );
      }

      // Invalidate every query the annualQuota tab + sales tab read
      // from, so the new row appears immediately on navigation back.
      await qc.invalidateQueries({ queryKey: ["/api/quota-plans"] });
      await qc.invalidateQueries({ queryKey: ["/api/quota-sales"] });
      await qc.invalidateQueries({ queryKey: ["/api/quota-summary"] });
      await qc.invalidateQueries({ queryKey: ["/api/annual-plan-applications/me", "create-annual"] });
      toast({
        variant: "success",
        description: t(
          "ຍື່ນແຜນໂຄຕ້າປະຈຳປີແລ້ວ — ລໍຖ້າການອະນຸມັດ",
          "Annual quota plan submitted — pending approval.",
          lang,
        ),
      });
      try {
        localStorage.removeItem(annualQuotaDraftStorageKeyValue);
      } catch (error) {
        console.warn("Unable to clear annual quota draft", error);
      }
      back();
    } catch (e) {
      toast({
        variant: "destructive",
        description: e instanceof Error ? e.message : "Failed",
      });
    } finally {
      setSaving(false);
    }
  };

  const oblInput = "w-full h-8 px-2 rounded border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs text-right tabular-nums outline-none focus:border-[#4f46e5]";

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Header — Breadcrumb + actions row styled to match
          CreateSalesDeclarationForm: ChevronRight separators,
          text-sm #64748b font, ChevronLeft back button. */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ການດຳເນີນງານ", "Operations", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ຄຸ້ມຄອງໂຄຕ້າ", "Quota Management", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {isEdit
              ? t("ແກ້ໄຂແຜນໂຄຕ້າປະຈຳປີ", "Edit Annual Quota Plan", lang)
              : t("ສ້າງແຜນໂຄຕ້າປະຈຳປີ", "New Annual Quota Plan", lang)}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={back}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] flex items-center justify-center transition-colors"
            aria-label="Back"
          >
            <ChevronLeftIcon className="size-5 text-[#4f46e5]" />
          </button>
          <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[24px] leading-[1.334]">
            {t("ສ້າງແຜນໂຄຕ້າປະຈຳປີ", "New Annual Quota Plan", lang)}
          </h1>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button onClick={back} className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-sm font-semibold text-[#334155] flex items-center">
              <XIcon className="size-4" /> <span className="hidden sm:inline">{t("ຍົກເລີກ", "Cancel", lang)}</span>
            </button>
            <button onClick={handleSave} disabled={saving} className="h-9 px-4 gap-2 rounded-xl border border-[#c7d2fe] bg-[#eef2ff] hover:bg-[#e0e7ff] text-sm font-semibold text-[#4f46e5] flex items-center disabled:opacity-60">
              <CheckCircleIcon className="size-4" /> <span className="hidden sm:inline">{saving ? t("ກຳລັງຍື່ນ...", "Submitting...", lang) : t("ຍື່ນແຜນ", "Submit Plan", lang)}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Single-column body — the annual plan now scrolls through
          five visible sections without a separate step/status rail. ── */}
      <div className="px-6 py-5 w-full">
        <div className="mx-auto max-w-[1480px]">
          <div className="flex-1 min-w-0 space-y-5">
        {/* §1 Project Details */}
        <FormSection
          id="sec-project"
          tone="indigo"
          icon={FileTextIcon}
          title={t("ພາກທີ 1: ລາຍລະອຽດໂຄງການ", "§1 Project Details", lang)}
          subtitle={t(
            "ເລືອກໂຄງການສຳປະທານ — ບໍລິສັດ ແລະ ຂໍ້ມູນສຳຄັນຈະຖືກດຶງມາໃຫ້ອັດຕະໂນມັດ",
            "Pick the concession project — company info auto-fills",
            lang,
          )}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/*
              Portal company users cannot choose another company. The backend
              also overwrites companyId/tin from the authenticated user, but
              showing the locked company here keeps the workflow legible.
            */}
            {companyLocked && (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {t("ບໍລິສັດ *", "Company *", lang)}
                </label>
                <div
                  className="flex h-10 items-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 text-sm text-[#1e293b] dark:border-[#2d3348] dark:bg-[#16192a] dark:text-white"
                  data-testid="locked-annual-company"
                >
                  {f.company ||
                    (myCompany.isLoading
                      ? t("ກຳລັງໂຫຼດບໍລິສັດ...", "Loading company...", lang)
                      : "—")}
                </div>
                <p className="mt-1 text-[11px] text-[#94a3b8]">
                  {t(
                    "ບໍລິສັດຖືກກຳນົດຕາມບັນຊີຂອງທ່ານ",
                    "Company is fixed to your account",
                    lang,
                  )}
                </p>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                {t("ໂຄງການສຳປະທານ *", "Concession Project *", lang)}
              </label>
              <SearchableDropdown
                value={f.projectId}
                onChange={(v) => pickProject(v)}
                clearable
                placeholder={projectPickerPlaceholder}
                options={pickerProjectOptions}
                data-testid="select-annual-project"
              />
            </div>
            {/* Project read-only details — auto-filled from selected
                concession project. Falls back to empty state when no
                project is picked yet. */}
            {projectInfo && (
              <div
                className="sm:col-span-2 mt-1 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#16192a] p-4"
                data-testid="annual-project-details"
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="flex items-center gap-2">
                    <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                      <CheckCircleIcon className="size-4 text-[#4f46e5]" />
                    </span>
                    <h4 className="font-bold text-[#202020] dark:text-white text-sm">
                      {t(
                        "ຂໍ້ມູນໂຄງການສຳປະທານ",
                        "Concession Project Information",
                        lang,
                      )}
                    </h4>
                  </div>
                  {/* Status pill — colour + label driven by the resolved
                      status (date-aware). Replaces the previous "active"
                      raw string with the proper Lao lifecycle label. */}
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${projectInfo.statusStyle.bg} ${projectInfo.statusStyle.color}`}
                  >
                    <span className={`size-1.5 rounded-full ${projectInfo.statusStyle.dot}`} />
                    {projectInfo.status}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  <div>
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t(
                        "ເລກທີໂຄງການສຳປະທານ",
                        "Concession project no.",
                        lang,
                      )}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white font-mono font-bold">
                      {projectInfo.code}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t("ຊື່ໂຄງການສຳປະທານ", "Concession project name", lang)}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white font-medium">
                      {projectInfo.concessionName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t("ປະເພດແຮ່ທາດ", "Mineral type", lang)}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white">
                      {projectInfo.mineralType}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t(
                        "ຂະໜາດເນື້ອທີ່ສຳປະທານ",
                        "Concession area",
                        lang,
                      )}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white font-medium">
                      {formatNumber(projectInfo.area)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t(
                        "ໄລຍະເວລາຂອງໂຄງການ",
                        "Project period",
                        lang,
                      )}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white">
                      {projectInfo.period}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t("ກິດຈະການ", "Activity", lang)}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white">
                      {projectInfo.stage}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t(
                        "ທີ່ຕັ້ງໂຄງການສຳປະທານ",
                        "Project location",
                        lang,
                      )}
                    </p>
                    <p className="text-xs text-[#202020] dark:text-white">
                      {projectInfo.location}
                    </p>
                  </div>
                  {/* Status field — mirrors the pill at the top so the
                      lifecycle state appears alongside every other piece
                      of project metadata, matching the detail page. */}
                  <div className="sm:col-span-2">
                    <p className="text-[10px] text-[#94a3b8] mb-0.5">
                      {t(
                        "ສະຖານະຂອງໂຄງການ",
                        "Project status",
                        lang,
                      )}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${projectInfo.statusStyle.bg} ${projectInfo.statusStyle.color}`}
                    >
                      <span className={`size-1.5 rounded-full ${projectInfo.statusStyle.dot}`} />
                      {projectInfo.status}
                    </span>
                  </div>
                </div>
              </div>
            )}
            {/*
              Head/Local office address + contact fields were removed from this
              section: they're already captured on the Company Detail page, so
              repeating them here was redundant and cluttered the form. The
              Project Details section now keeps only Company, Concession Project,
              and the read-only project info card.
            */}
          </div>
        </FormSection>

        <FormSection
          id="sec-sales-plan"
          tone="cyan"
          icon={TrendingUpIcon}
          title={t("ພາກທີ 2: ແຜນການຈຳໜ່າຍ", "§2 Sales Plan", lang)}
          subtitle={t(
            "ກຳນົດປະລິມານ ຕົ້ນທຶນໜ້າບໍ່ ແລະ ປາຍທາງຈຳໜ່າຍແຍກຕາມໄຕມາດ",
            "Planned ore quantity, pithead cost, and sales destination by quarter",
            lang,
          )}
        >
          {renderPlanMatrix(salesPlan, setSalesPlan, {
            tone: "cyan",
            partyMode: "none",
            lockMinerals: mineralsLocked,
          })}
        </FormSection>

        <FormSection
          id="sec-heavy-machinery"
          tone="amber"
          icon={PickaxeIcon}
          title={t(
            "ພາກທີ 3: ແຜນການນຳໃຊ້ກົນຈັກໜັກ",
            "§3 Heavy Machinery Usage Plan",
            lang,
          )}
          subtitle={t(
            "ສ້າງລາຍການກົນຈັກ, ຈຳນວນ, ຄວາມສາມາດ ແລະ ຈຸດນຳໃຊ້",
            "Create machinery items, quantity, capacity and work site",
            lang,
          )}
        >
          <div className="space-y-3">
            {companyMachineryDropdownOptions.length === 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-700">
                {t(
                  "ບໍ່ພົບກົນຈັກໜັກຂອງບໍລິສັດນີ້",
                  "No heavy machinery records found for this company",
                  lang,
                )}
              </div>
            )}
            {companyMachineryDropdownOptions.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                <MultiAddPicker
                  options={companyMachineryDropdownOptions}
                  onAdd={addManyHeavyMachinery}
                  tone="amber"
                  triggerLabel={t(
                    "ເລືອກກົນຈັກຂອງບໍລິສັດ",
                    "Select company machinery",
                    lang,
                  )}
                  addButtonLabel={(n) =>
                    n > 0
                      ? t(`ເພີ່ມ ${n} ລາຍການ`, `Add ${n} item(s)`, lang)
                      : t("ເພີ່ມ", "Add", lang)
                  }
                  searchPlaceholder={t(
                    "ຄົ້ນຫາກົນຈັກ...",
                    "Search machinery...",
                    lang,
                  )}
                  selectAllLabel={t("ເລືອກທັງໝົດ", "Select all", lang)}
                  clearLabel={t("ລ້າງ", "Clear", lang)}
                  addedTag={t("ເພີ່ມແລ້ວ", "Added", lang)}
                  noMatchText={t("ບໍ່ພົບກົນຈັກ", "No machinery found", lang)}
                  testId="heavy-machinery-multi-picker"
                />
                {selectedHeavyMachineryIds.size >=
                  companyMachineryDropdownOptions.length &&
                  heavyMachineryRows.length > 0 && (
                    <p className="mt-2 text-[11px] font-medium text-amber-700">
                      {t(
                        "ເລືອກກົນຈັກຂອງບໍລິສັດນີ້ຄົບແລ້ວ",
                        "All company machinery records are selected",
                        lang,
                      )}
                    </p>
                  )}
              </div>
            )}
            {heavyMachineryRows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] bg-white">
                <table
                  className="w-full min-w-[1360px] text-xs"
                  data-testid="heavy-machinery-selected-table"
                >
                  <thead className="bg-[#f8fafc] text-[#64748b]">
                    <tr>
                      <th className="w-[48px] px-2 py-2" />
                      <th className="w-[64px] px-2 py-2 text-left font-semibold">
                        {t("ລຳດັບ", "No.", lang)}
                      </th>
                      <th className="px-2 py-2 text-left font-semibold">
                        {t("ປະເພດກົນຈັກ", "Machine type", lang)}
                      </th>
                      <th className="px-2 py-2 text-left font-semibold">
                        {t("ຍີ່ຫໍ້ / ລຸ້ນ", "Brand / model", lang)}
                      </th>
                      <th className="px-2 py-2 text-left font-semibold">
                        {t("ທະບຽນ / Serial No.", "Plate / serial no.", lang)}
                      </th>
                      <th className="px-2 py-2 text-right font-semibold">
                        {t("ຈຳນວນ", "Quantity", lang)}
                      </th>
                      <th className="px-2 py-2 text-left font-semibold">
                        {t("ຄວາມສາມາດ", "Capacity", lang)}
                      </th>
                      <th className="px-2 py-2 text-left font-semibold">
                        {t("ສະຖານທີ່ນຳໃຊ້", "Work site", lang)}
                      </th>
                      <th className="px-2 py-2 text-left font-semibold">
                        {t("ໝາຍເຫດ", "Note", lang)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {heavyMachineryRows.map((row, idx) => (
                      <tr key={row.id} className="border-t border-[#eef0f5]">
                        <td className="px-2 py-2 align-middle">
                          <button
                            type="button"
                            onClick={() => removeHeavyMachineryRow(row.id)}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-[#dc2626] hover:bg-[#fef2f2]"
                            aria-label="Remove machinery"
                          >
                            <Trash2Icon className="size-4" />
                          </button>
                        </td>
                        <td className="px-2 py-2 align-middle font-semibold text-[#475569]">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[190px]`}
                            value={row.machineType}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "machineType",
                                e.target.value,
                              )
                            }
                            placeholder={t(
                              "ລົດຂຸດ, ລົດຕັກ...",
                              "Excavator, loader...",
                              lang,
                            )}
                          />
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[190px]`}
                            value={row.brandModel}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "brandModel",
                                e.target.value,
                              )
                            }
                          />
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[190px]`}
                            value={row.registrationNo}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "registrationNo",
                                e.target.value,
                              )
                            }
                          />
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[100px] text-right tabular-nums`}
                            value={row.quantity}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "quantity",
                                e.target.value,
                              )
                            }
                            type="number"
                            inputMode="numeric"
                            placeholder="0"
                          />
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[150px]`}
                            value={row.capacity}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "capacity",
                                e.target.value,
                              )
                            }
                            placeholder={t(
                              "ເຊັ່ນ 20 ໂຕນ",
                              "e.g. 20 tonnes",
                              lang,
                            )}
                          />
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[220px]`}
                            value={row.workSite}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "workSite",
                                e.target.value,
                              )
                            }
                          />
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <input
                            className={`${input} min-w-[260px]`}
                            value={row.note}
                            onChange={(e) =>
                              updateHeavyMachineryRow(
                                row.id,
                                "note",
                                e.target.value,
                              )
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </FormSection>

        <FormSection
          id="sec-workforce-plan"
          tone="slate"
          icon={ListChecksIcon}
          title={t(
            "ພາກທີ 4: ແຜນການນຳໃຊ້ແຮງງານ",
            "§4 Workforce Usage Plan",
            lang,
          )}
          subtitle={t(
            "ເລືອກພະນັກງານຈາກຂໍ້ມູນຈັດການແຮງງານຂອງບໍລິສັດ",
            "Select employees from the company's labor-management records",
            lang,
          )}
        >
          <div className="space-y-3">
            {companyEmployeesLoading && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                {t("ກຳລັງໂຫຼດຂໍ້ມູນແຮງງານ...", "Loading employees...", lang)}
              </div>
            )}
            {companyEmployeesError && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-medium text-red-700">
                <span>{t("ໂຫຼດຂໍ້ມູນແຮງງານບໍ່ສຳເລັດ", "Unable to load employees", lang)}</span>
                <button
                  type="button"
                  onClick={() => void refetchCompanyEmployees()}
                  className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold hover:bg-red-50"
                >
                  {t("ລອງໃໝ່", "Retry", lang)}
                </button>
              </div>
            )}
            {!companyEmployeesLoading && !companyEmployeesError && companyEmployeeDropdownOptions.length === 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                {t(
                  "ບໍ່ພົບພະນັກງານຂອງບໍລິສັດນີ້ — ກະລຸນາເພີ່ມຂໍ້ມູນທີ່ /labor-management",
                  "No company employees found — add records at /labor-management",
                  lang,
                )}
              </div>
            )}
            {!companyEmployeesError && companyEmployeeDropdownOptions.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <MultiAddPicker
                  options={companyEmployeeDropdownOptions}
                  onAdd={addManyWorkforce}
                  tone="slate"
                  triggerLabel={t(
                    "ເລືອກພະນັກງານຂອງບໍລິສັດ",
                    "Select company employees",
                    lang,
                  )}
                  addButtonLabel={(n) =>
                    n > 0
                      ? t(`ເພີ່ມ ${n} ຄົນ`, `Add ${n} employee(s)`, lang)
                      : t("ເພີ່ມ", "Add", lang)
                  }
                  searchPlaceholder={t(
                    "ຄົ້ນຫາພະນັກງານ...",
                    "Search employees...",
                    lang,
                  )}
                  selectAllLabel={t("ເລືອກທັງໝົດ", "Select all", lang)}
                  clearLabel={t("ລ້າງ", "Clear", lang)}
                  addedTag={t("ເພີ່ມແລ້ວ", "Added", lang)}
                  noMatchText={t("ບໍ່ພົບພະນັກງານ", "No employees found", lang)}
                  testId="workforce-multi-picker"
                />
                {selectedWorkforceEmployeeIds.size >= companyEmployeeDropdownOptions.length &&
                  workforceRows.length > 0 && (
                    <p className="mt-2 text-[11px] font-medium text-slate-700">
                      {t(
                        "ເລືອກພະນັກງານຂອງບໍລິສັດນີ້ຄົບແລ້ວ",
                        "All company employees are selected",
                        lang,
                      )}
                    </p>
                  )}
              </div>
            )}
            {workforceRows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] bg-white">
                <table
                  className="w-full min-w-[1540px] text-xs"
                  data-testid="workforce-selected-table"
                >
                  <thead className="bg-[#f8fafc] text-[#64748b]">
                    <tr>
                      <th className="w-[48px] px-2 py-2" />
                      <th className="w-[64px] px-2 py-2 text-left font-semibold">{t("ລຳດັບ", "No.", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ລະຫັດ", "Employee code", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ຊື່ພະນັກງານ", "Employee name", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ປະເພດ", "Category", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ສັນຊາດ", "Nationality", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ຕຳແໜ່ງ", "Position", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ໜ້າວຽກ", "Work role", lang)}</th>
                      <th className="px-2 py-2 text-right font-semibold">{t("ເງິນເດືອນ/ເດືອນ", "Monthly salary", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ສະກຸນເງິນ", "Currency", lang)}</th>
                      <th className="px-2 py-2 text-left font-semibold">{t("ໝາຍເຫດ", "Note", lang)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workforceRows.map((row, idx) => (
                      <tr key={row.id} className="border-t border-[#eef0f5]">
                        <td className="px-2 py-2 align-middle">
                          <button
                            type="button"
                            onClick={() => removeWorkforceRow(row.id)}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-[#dc2626] hover:bg-[#fef2f2]"
                            aria-label="Remove workforce employee"
                          >
                            <Trash2Icon className="size-4" />
                          </button>
                        </td>
                        <td className="px-2 py-2 font-semibold text-[#475569]">{idx + 1}</td>
                        <td className="px-2 py-2 font-mono text-[#475569]">{row.employeeCode || "—"}</td>
                        <td className="px-2 py-2 font-semibold text-[#1e293b]">{row.employeeName || "—"}</td>
                        <td className="px-2 py-2 text-[#475569]">{row.category || "—"}</td>
                        <td className="px-2 py-2 text-[#475569]">{row.nationality || "—"}</td>
                        <td className="px-2 py-2">
                          <input className={`${input} min-w-[170px]`} value={row.position} onChange={(e) => updateWorkforceRow(row.id, "position", e.target.value)} />
                        </td>
                        <td className="px-2 py-2">
                          <input className={`${input} min-w-[170px]`} value={row.role} onChange={(e) => updateWorkforceRow(row.id, "role", e.target.value)} />
                        </td>
                        <td className="px-2 py-2">
                          <input className={`${input} min-w-[150px] text-right tabular-nums`} type="number" inputMode="decimal" value={row.monthlySalary} onChange={(e) => updateWorkforceRow(row.id, "monthlySalary", e.target.value)} />
                        </td>
                        <td className="px-2 py-2">
                          <select className={`${input} min-w-[100px]`} value={row.currency} onChange={(e) => updateWorkforceRow(row.id, "currency", e.target.value)}>
                            {CURRENCY_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.value}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2">
                          <input className={`${input} min-w-[220px]`} value={row.note} onChange={(e) => updateWorkforceRow(row.id, "note", e.target.value)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </FormSection>

        <FormSection
          id="sec-related-documents"
          tone="sky"
          icon={FileTextIcon}
          title={t(
            "ພາກທີ 5: ເອກະສານທີ່ກ່ຽວຂ້ອງ",
            "§5 Related Documents",
            lang,
          )}
          subtitle={t(
            "ອັບໂຫຼດເອກະສານ PDF, ຮູບພາບ ຫຼື Office ຫຼາຍໄຟລ໌ໄດ້",
            "Upload multiple PDF, image or Office files",
            lang,
          )}
        >
          <label className="flex min-h-[132px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-sky-300 bg-sky-50/50 px-4 py-5 text-center text-sky-700 hover:bg-sky-50">
            <FileTextIcon className="mb-2 size-8" />
            <span className="text-sm font-semibold">
              {uploadingDocuments
                ? t("ກຳລັງອັບໂຫຼດ...", "Uploading...", lang)
                : t("ກົດເພື່ອເລືອກຫຼາຍໄຟລ໌", "Click to select multiple files", lang)}
            </span>
            <span className="mt-1 text-xs text-sky-700/70">
              PDF, JPG, PNG, DOCX, XLSX
            </span>
            <input
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,image/*"
              className="hidden"
              disabled={uploadingDocuments}
              onChange={(e) => {
                handleRelatedDocumentFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>

          {relatedDocuments.length > 0 && (
            <div className="mt-4 space-y-2">
              {relatedDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#e2e8f0] bg-[#fafbfd] px-3 py-2 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <FileTextIcon className="size-4 shrink-0 text-sky-600" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1e293b]">
                        {doc.name}
                      </p>
                      <p className="text-[10px] text-[#94a3b8]">
                        {formatNumber(doc.size / 1024, { maxDecimals: 1 })}{" "}
                        KB
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      doc.status === "uploaded"
                        ? "bg-emerald-50 text-emerald-700"
                        : doc.status === "failed"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {doc.status === "uploaded"
                      ? t("ອັບໂຫຼດແລ້ວ", "Uploaded", lang)
                      : doc.status === "failed"
                        ? t("ບໍ່ສຳເລັດ", "Failed", lang)
                        : t("ກຳລັງອັບໂຫຼດ", "Uploading", lang)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRelatedDocument(doc.id)}
                    className="inline-flex size-8 items-center justify-center rounded-lg text-[#dc2626] hover:bg-[#fef2f2]"
                    aria-label="Remove document"
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </FormSection>

        {false && <>
        {/* §2 ແຜນງົບປະມານ — dynamic budget periods */}
        <FormSection
          id="sec-budget"
          tone="emerald"
          icon={CalendarIcon}
          title={t("ພາກທີ 2: ແຜນງົບປະມານ", "§2 Budget Plan", lang)}
          subtitle={t(
            "ກຳນົດງົບປະມານແຍກຕາມງວດ",
            "Set the budget per period",
            lang,
          )}
        >
          {/* Period table — single-column layout: each row stretches
              full width with editable label + amount + trash. The
              Total Budget row sits at the bottom of the table. */}
          <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#12141f] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-medium w-[60px]">
                    #
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-medium">
                    {t("ງວດ", "Period", lang)}
                  </th>
                  <th className="text-right py-2.5 px-3 text-[#64748b] font-medium">
                    {t("ງົບປະມານ (LAK)", "Amount (LAK)", lang)}
                  </th>
                  <th className="w-[40px]" />
                </tr>
              </thead>
              <tbody>
                {budgetPeriods.map((p, idx) => (
                  <tr
                    key={p.id}
                    className="border-b border-[#e2e8f0] dark:border-[#2d3348] last:border-b-0"
                  >
                    <td className="py-2 px-3 text-[#475569] dark:text-[#94a3b8]">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={p.label}
                        onChange={(e) =>
                          updateBudgetPeriod(p.id, "label", e.target.value)
                        }
                        className="w-full h-8 px-2 rounded-md border border-[#e2e8f0] bg-white text-xs focus:border-[#4f46e5] focus:outline-none"
                        data-testid={`input-budget-period-label-${p.id}`}
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.01"
                        value={p.amount}
                        onChange={(e) =>
                          updateBudgetPeriod(p.id, "amount", e.target.value)
                        }
                        className="w-full h-8 px-2 rounded-md border border-[#e2e8f0] bg-white text-xs text-right tabular-nums focus:border-[#4f46e5] focus:outline-none"
                        data-testid={`input-budget-period-amount-${p.id}`}
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeBudgetPeriod(p.id)}
                        disabled={budgetPeriods.length <= 1}
                        className="inline-flex items-center justify-center size-7 rounded-md text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Remove period"
                        data-testid={`button-remove-budget-period-${p.id}`}
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {/* Total row — read-only, sums every period amount. */}
                <tr className="bg-[#f8fafc] dark:bg-[#12141f] font-semibold">
                  <td className="py-2.5 px-3" />
                  <td className="py-2.5 px-3 text-[#1e293b] dark:text-white">
                    {t("ງົບປະມານທັງຫມົດ", "Total Budget", lang)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#4f46e5] tabular-nums">
                    {formatNumber(budgetTotalComputed)}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={addBudgetPeriod}
            className="mt-3 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#c7c6ef] bg-white hover:bg-[#f5f3ff] text-[#4f46e5] text-xs font-semibold transition-colors"
            data-testid="button-add-budget-period"
          >
            <PlusIcon className="size-3.5" />
            {t("ເພີ່ມງວດ", "Add period", lang)}
          </button>
        </FormSection>
        </>}

        {/* ── Step 2: Mineral Specs ── */}
        {false && <>
        {/* §3 ປະເພດບໍ່ແຮ່ — Mineral production specifications */}
        <FormSection
          id="sec-minerals"
          tone="amber"
          icon={LayersIcon}
          title={t(
            "ພາກທີ 3: ປະເພດບໍ່ແຮ່ ແລະ ການປຸງແຕ່ງ",
            "§3 Mineral Production Specifications",
            lang,
          )}
          subtitle={t(
            "ປະລິມານ, ຄຸນນະພາບ, ນໍ້າທີ່ໃຊ້ ແລະ ເນື້ອທີ່ຂຸດຄົ້ນ",
            "Volume, grade, water use and excavation area",
            lang,
          )}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {labeled(
              "estimatedOreVolume",
              "ຄາດຄະເນບໍລິມາດແຮ່ທີ່ຈະຂຸດຄົ້ນ (ໂຕນ/ປີ)",
              "Estimated ore volume (tons/year)",
            )}
            {labeled(
              "estimatedWasteVolume",
              "ຄາດຄະເນປະລິມານດິນເຟືອຍ (ມ3/ປີ)",
              "Estimated waste rock volume (m3/year)",
            )}
            {labeled(
              "soilOreRatio",
              "ອັດຕາສ່ວນດິນ ແຮ່ ແລະ ດິນເຟືອຍ (ມ3/ໂຕນ)",
              "Soil / ore / waste ratio (m3/ton)",
            )}
            {labeled(
              "preProcessingQuality",
              "ຄຸນນະພາບຂອງແຮ່ ກ່ອນປຸງແຕ່ງ (%, ກຣາມ/ໂຕນ)",
              "Pre-processing quality (%, g/ton)",
            )}
            {labeled(
              "postProcessingQuality",
              "ຄຸນນະພາບຂອງແຮ່ຫລັງປຸງແຕ່ງ (%, ກຣາມ/ໂຕນ)",
              "Post-processing quality (%, g/ton)",
            )}
            {labeled(
              "waterUsedProcessing",
              "ບໍລິມາດນໍ້າທີ່ໃຊ້ເຂົ້າໃນການປຸງແຕ່ງ (ມ3/ປີ)",
              "Water used in processing (m3/year)",
            )}
            {labeled(
              "waterReusedAfterTreatment",
              "ບໍລິມາດນໍ້າທີ່ຈະໃຊ້ພາຍຫຼັງການບໍາບັດຄືນ (ມ3/ປີ)",
              "Water reused after treatment (m3/year)",
            )}
            {labeled(
              "wastewaterDischarged",
              "ບໍລິມາດນໍ້າເສຍທີ່ຈະປ່ອຍອອກໂຮງງານ (ມ3/ປີ)",
              "Wastewater discharged (m3/year)",
            )}
            {labeled(
              "tailingsVolume",
              "ບໍລິມາດຂອງສິ່ງເສດເຫລືອ ຫາງແຮ່ (ໂຕນ/ປີ)",
              "Tailings volume (tons/year)",
            )}
            {labeled(
              "estimatedExcavationArea",
              "ຄາດຄະເນເນື້ອທີ່ ທີ່ຈະຂຸດຄົ້ນ (ມ2/ປີ)",
              "Estimated excavation area (m2/year)",
            )}
            {labeled(
              "estimatedRehabilitationArea",
              "ຄາດຄະເນແຜນການຈະປົວແປງເນື້ອທີ່ຂຸດຄົ້ນ (ມ2/ປີ)",
              "Estimated rehabilitation area (m2/year)",
              true,
            )}
          </div>
        </FormSection>
        </>}

        {/* ── Step 3: Mining + Production ── */}
        {false && <>
        {/* ── §4 ແຜນການຂຸດຄົ້ນ — Mining Plan ── */}
        <FormSection
          id="sec-mining"
          tone="cyan"
          icon={PickaxeIcon}
          title={t("ພາກທີ 4: ແຜນການຂຸດຄົ້ນ", "§4 Mining Plan", lang)}
          subtitle={t(
            "ປະລິມານທີ່ຈະຂຸດຄົ້ນແຍກຕາມຊະນິດແຮ່ ແລະ ງວດ",
            "Mining volumes per mineral and per period",
            lang,
          )}
        >
          {renderPlanMatrix(mining, setMining, {
            tone: "cyan",
            partyMode: "none",
          })}
        </FormSection>

        {/* §5 Production plan */}
        <FormSection
          id="sec-production"
          tone="violet"
          icon={FactoryIcon}
          title={t("ພາກທີ 5: ແຜນການຜະລິດ", "§5 Production Plan", lang)}
          subtitle={t(
            "ປະລິມານທີ່ຈະຜະລິດ (ຫຼັງປຸງແຕ່ງ) ຕາມງວດ",
            "Processed output per mineral and per period",
            lang,
          )}
        >
          {renderPlanMatrix(production, setProduction, {
            tone: "violet",
            partyMode: "none",
          })}
        </FormSection>
        </>}

        {/* ── Step 4: Sales Plan ── */}
        {false && <>
        {/* §6 Sales plan — domestic + export grouped under one card */}
        <FormSection
          id="sec-sales"
          tone="sky"
          icon={TrendingUpIcon}
          title={t("ພາກທີ 6: ແຜນການຈຳໜ່າຍ", "§6 Sales Plan", lang)}
          subtitle={t(
            "ແຜນຂາຍພາຍໃນປະເທດ ແລະ ສົ່ງອອກໄປຕ່າງປະເທດ",
            "Domestic sales and export sub-plans",
            lang,
          )}
        >
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-1.5 mb-3 text-[#0284c7] font-semibold text-xs">
                <HomeIcon className="w-4 h-4" />{" "}
                {t("ແຜນຂາຍພາຍໃນ", "Domestic Plan", lang)}
              </div>
              {renderPlanMatrix(domestic, setDomestic, {
                tone: "sky",
                partyMode: "text",
                partyLabel: t("ຈຳໜ່າຍໃຫ້ບໍລິສັດ", "Sell to company", lang),
                partyPlaceholder: t("ບໍລິສັດ...", "Company...", lang),
              })}
            </div>
            <div className="border-t border-dashed border-[#e2e8f0] pt-6">
              <div className="flex items-center gap-1.5 mb-3 text-[#d97706] font-semibold text-xs">
                <PlaneIcon className="w-4 h-4" />{" "}
                {t("ແຜນສົ່ງອອກ", "Export Plan", lang)}
              </div>
              {renderPlanMatrix(exportPlan, setExportPlan, {
                tone: "amber",
                partyMode: "country",
                partyLabel: t("ສົ່ງອອກໄປປະເທດ", "Export to country", lang),
                partyPlaceholder: t("-- ປະເທດ --", "-- Country --", lang),
              })}
            </div>
          </div>
        </FormSection>
        </>}

        {/* ── Step 5: Obligations ── */}
        {false && <>
        {/* §7 Obligations */}
        <FormSection
          id="sec-obligations"
          tone="rose"
          icon={ClipboardCheckIcon}
          title={t(
            "ພາກທີ 7: ແຜນປະຕິບັດພັນທະຕໍ່ລັດ",
            "§7 Expected Annual Obligations",
            lang,
          )}
          subtitle={t(
            "ພາສີ, ຄ່າພາກຫຼວງ ແລະ ພັນທະອື່ນໆ ພ້ອມມູນຄ່າທຽບເທົ່າເປັນກີບ",
            "Royalties, taxes and obligations with live LAK equivalent",
            lang,
          )}
        >
          {/* Bulk-set default currency.
              Selecting a value here applies it to every row in one
              click — saves the user from changing the per-row
              dropdown N times. Per-row dropdowns below still work
              as overrides for mixed-currency cases (e.g. royalty in
              USD while VAT stays LAK). */}
          <div className="flex flex-wrap items-center gap-2 mb-3 px-3 py-2.5 rounded-xl bg-rose-50/60 border border-rose-200">
            <span className="text-xs font-semibold text-rose-700">
              {t("ສະກຸນເງິນເລີ່ມຕົ້ນ", "Default currency", lang)}:
            </span>
            <div className="min-w-[140px]">
              <SearchableDropdown
                value="__placeholder__"
                onChange={(v) => {
                  const nextCurrency = v as ObligationCurrency;
                  setObligations((prev) => {
                    const next: typeof prev = { ...prev };
                    for (const o of OBLIGATION_ROWS) {
                      next[o.key] = {
                        ...prev[o.key],
                        currency: nextCurrency,
                        rateToLak: FX_TO_LAK[nextCurrency],
                      };
                    }
                    return next;
                  });
                }}
                searchable={false}
                options={[
                  {
                    value: "__placeholder__",
                    label: t(
                      "-- ໃຊ້ກັບທຸກແຖວ --",
                      "-- Apply to all rows --",
                      lang,
                    ),
                  },
                  { value: "LAK", label: "LAK" },
                  { value: "THB", label: "THB" },
                  { value: "USD", label: "USD" },
                ]}
                data-testid="select-obligation-default-currency"
              />
            </div>
            <span className="text-[11px] text-rose-700/80 ml-1">
              {t(
                "ປ່ຽນຄັ້ງດຽວ — ໃຊ້ກັບທຸກແຖວ",
                "Change once — applies to every row",
                lang,
              )}
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
            {/* Single-currency-per-row design: each row has one Amount
                input + one currency dropdown + a read-only LAK
                equivalent computed live from `obligationLakEquivalent`.
                Storing { amount, currency, rateToLak } lets us preserve
                the audit trail (what the company actually filed) while
                rolling up reports in LAK from the equivalent. */}
            <table className="w-full text-xs min-w-[640px]">
              <thead className="bg-[#f8fafc] dark:bg-[#12141f] text-[#64748b]">
                <tr>
                  <th className="text-left py-2 px-3 font-medium">{t("ປະເພດພັນທະ", "Item", lang)}</th>
                  <th className="text-right py-2 px-3 font-medium">{t("ຈຳນວນເງິນ", "Amount", lang)}</th>
                  <th className="text-left py-2 px-3 font-medium w-[100px]">{t("ສະກຸນເງິນ", "Currency", lang)}</th>
                  <th className="text-right py-2 px-3 font-medium">{t("ເທົ່າກັບ (LAK)", "Equivalent (LAK)", lang)}</th>
                </tr>
              </thead>
              <tbody>
                {OBLIGATION_ROWS.map((o, i) => {
                  const cell = obligations[o.key];
                  const lakEq = obligationLakEquivalent(cell);
                  return (
                    <tr key={o.key} className={`border-t border-[#f1f5f9] dark:border-[#1e293b] ${i % 2 === 1 ? "bg-[#f8fafc]/50 dark:bg-[#12141f]/40" : ""}`}>
                      <td className="py-1.5 px-3 text-[#1e293b] dark:text-gray-200">{t(o.lo, o.en, lang)}</td>
                      <td className="py-1.5 px-2">
                        <input
                          className={oblInput}
                          value={cell?.amount ?? ""}
                          onChange={(e) =>
                            setObligations((p) => ({
                              ...p,
                              [o.key]: {
                                ...p[o.key],
                                amount: e.target.value,
                                // Refresh the rate snapshot every time
                                // the amount changes so an old stored
                                // rate doesn't silently outlast a
                                // currency change.
                                rateToLak:
                                  FX_TO_LAK[p[o.key]?.currency || "LAK"],
                              },
                            }))
                          }
                          placeholder="0"
                          data-testid={`input-obligation-amount-${o.key}`}
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <select
                          className="w-full h-8 px-1.5 rounded border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs outline-none focus:border-[#4f46e5]"
                          value={cell?.currency || "LAK"}
                          onChange={(e) => {
                            const nextCurrency = e.target.value as ObligationCurrency;
                            setObligations((p) => ({
                              ...p,
                              [o.key]: {
                                ...p[o.key],
                                currency: nextCurrency,
                                rateToLak: FX_TO_LAK[nextCurrency],
                              },
                            }));
                          }}
                          data-testid={`select-obligation-currency-${o.key}`}
                        >
                          <option value="LAK">LAK</option>
                          <option value="THB">THB</option>
                          <option value="USD">USD</option>
                        </select>
                      </td>
                      <td className="py-1.5 px-3 text-right text-[10px] text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                        {cell?.amount && lakEq > 0 ? (
                          <span>
                            ≈{" "}
                            <span className="font-semibold text-[#4f46e5]">
                              {formatNumber(lakEq, { maxDecimals: 0 })}
                            </span>{" "}
                            LAK
                          </span>
                        ) : (
                          <span className="text-[#cbd5e1]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {/* Footer — grand total in LAK across every row. */}
              <tfoot>
                <tr className="border-t-2 border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f] font-semibold">
                  <td className="py-2 px-3" colSpan={3}>
                    {t("ລວມທັງໝົດ (LAK)", "Total (LAK)", lang)}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums text-[#4f46e5]">
                    {formatNumber(
                      OBLIGATION_ROWS.reduce(
                        (acc, o) => acc + obligationLakEquivalent(obligations[o.key]),
                        0,
                      ),
                      { maxDecimals: 0 },
                    )}{" "}
                    LAK
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {/* Static reference rates — replace with a live BCEL hook
              when ready. Shown below the table so the user knows the
              basis for the LAK equivalents. */}
          <p className="mt-2 text-[10px] text-[#94a3b8] dark:text-[#64748b]">
            {t(
              `ອັດຕາແລກປ່ຽນອ້າງອີງ: 1 USD ≈ ${formatNumber(FX_TO_LAK.USD)} LAK · 1 THB ≈ ${formatNumber(FX_TO_LAK.THB)} LAK`,
              `Reference rates: 1 USD ≈ ${formatNumber(FX_TO_LAK.USD)} LAK · 1 THB ≈ ${formatNumber(FX_TO_LAK.THB)} LAK`,
              lang,
            )}
          </p>
        </FormSection>
        </>}

        {/* ── Step 6: Workforce + Salary + ESG ── */}
        {false && <>
        {/* §8 ແຜນການໃຊ້ແຮງງານ ແລະ ການໃຊ້ຈ່າຍຄ່າແຮງງານ — ──
            Merged workforce + salary into one section, with a
            nested-card layout per role. Each role surfaces two
            sub-cards: ຄົນລາວ (in/out-province × M/F counts + 3
            salary tiers with currency) and ຄົນຕ່າງປະເທດ (M/F counts
            + 3 salary tiers with currency). This replaces the
            previous flat 6-column workforce table + 7-column
            salary table, matching the user's spec. */}
        <FormSection
          id="sec-workforce"
          tone="slate"
          icon={ListChecksIcon}
          title={t(
            "ພາກທີ 8: ແຜນການໃຊ້ແຮງງານ ແລະ ການໃຊ້ຈ່າຍຄ່າແຮງງານ",
            "§8 Workforce & Payroll Plan",
            lang,
          )}
          subtitle={t(
            "ຈຳນວນແຮງງານແຍກຕາມສັນຊາດ, ສະຖານທີ່ປະຈຳການ ແລະ ຄ່າຈ້າງປະຈຳເດືອນ",
            "Headcount by nationality, work location and monthly salary tiers",
            lang,
          )}
        >
          <div className="space-y-6">
            {STAFF_ROWS.map((r, i) => {
              const numLabel = `${i + 1}.`;
              const countInput = (key: string) => (
                <input
                  className={`${input} h-10 w-full text-right tabular-nums`}
                  value={staff[r.key]?.[key] ?? ""}
                  onChange={(e) =>
                    setStaff((p) => ({
                      ...p,
                      [r.key]: { ...p[r.key], [key]: e.target.value },
                    }))
                  }
                  placeholder="0"
                  type="number"
                  inputMode="numeric"
                />
              );
              // Salary tier = small currency dropdown + amount input.
              // Currency lives at salary[role][`${key}Ccy`] and the
              // amount at salary[role][key].
              const salaryInput = (key: string) => {
                const ccyKey = `${key}Ccy`;
                const ccy = salary[r.key]?.[ccyKey] || "LAK";
                return (
                  <div className="flex gap-1.5">
                    <div className="w-[88px] shrink-0">
                      <SearchableDropdown
                        value={ccy}
                        onChange={(v) =>
                          setSalary((p) => ({
                            ...p,
                            [r.key]: { ...p[r.key], [ccyKey]: v },
                          }))
                        }
                        searchable={false}
                        options={[
                          { value: "LAK", label: "LAK" },
                          { value: "THB", label: "THB" },
                          { value: "USD", label: "USD" },
                        ]}
                      />
                    </div>
                    <input
                      className={`${input} h-10 flex-1 min-w-0 text-right tabular-nums`}
                      value={salary[r.key]?.[key] ?? ""}
                      onChange={(e) =>
                        setSalary((p) => ({
                          ...p,
                          [r.key]: { ...p[r.key], [key]: e.target.value },
                        }))
                      }
                      placeholder="0"
                      type="number"
                      inputMode="decimal"
                    />
                  </div>
                );
              };
              const fieldLabel = (text: string, req?: boolean) => (
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {text}
                  {req && <span className="text-[#dc2626] ml-1">*</span>}
                </label>
              );
              const subBlockTitle = (text: string) => (
                <p className="text-xs font-semibold text-[#1e293b] mb-2">
                  {text}
                </p>
              );
              return (
                <div
                  key={r.key}
                  className="rounded-2xl border border-[#e2e8f0] bg-[#fafbfd]/40 p-4 sm:p-5"
                >
                  {/* Role header */}
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-[#4f46e5] font-bold text-sm tabular-nums">
                      {numLabel}
                    </span>
                    <h3 className="text-sm font-semibold text-[#1e293b]">
                      {t(r.lo, r.en, lang)}
                    </h3>
                  </div>

                  {/* Sub-card: ຄົນລາວ */}
                  <div className="bg-white rounded-xl border border-[#e2e8f0] p-4 mb-3">
                    {subBlockTitle(t("ຄົນລາວ", "Lao Nationality", lang))}

                    {/* In-province */}
                    <div className="mb-4">
                      <p className="text-[11px] font-medium text-[#64748b] mb-2">
                        {t(
                          "ຄົນລາວ (ນະຄອນເມືອງ ທີ່ແຂວງທີ່ໂຄງການຕັ້ງຢູ່)",
                          "Lao — same province as project site",
                          lang,
                        )}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          {fieldLabel(
                            t("ຈຳນວນຜູ້ຍິງ", "Women", lang),
                            true,
                          )}
                          {countInput("laoLocalF")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ຈຳນວນຜູ້ຊາຍ", "Men", lang),
                            true,
                          )}
                          {countInput("laoLocalM")}
                        </div>
                      </div>
                    </div>

                    {/* Out-of-province */}
                    <div className="mb-4">
                      <p className="text-[11px] font-medium text-[#64748b] mb-2">
                        {t(
                          "ຄົນລາວ (ນະຄອນເມືອງ ທີ່ແຂວງອື່ນ)",
                          "Lao — other provinces",
                          lang,
                        )}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          {fieldLabel(
                            t("ຈຳນວນຜູ້ຍິງ", "Women", lang),
                            true,
                          )}
                          {countInput("laoOtherF")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ຈຳນວນຜູ້ຊາຍ", "Men", lang),
                            true,
                          )}
                          {countInput("laoOtherM")}
                        </div>
                      </div>
                    </div>

                    {/* Salary tiers */}
                    <div>
                      <p className="text-[11px] font-medium text-[#64748b] mb-2">
                        {t("ການຈ່າຍເງິນເດືອນ", "Monthly salary", lang)}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          {fieldLabel(
                            t("ເງິນເດືອນຕ່ຳສຸດ", "Minimum", lang),
                          )}
                          {salaryInput("laoMin")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ເງິນເດືອນສູງສຸດ", "Maximum", lang),
                          )}
                          {salaryInput("laoMax")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ເງິນເດືອນສະເລ່ຍ", "Average", lang),
                          )}
                          {salaryInput("laoAvg")}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Sub-card: ຄົນຕ່າງປະເທດ */}
                  <div className="bg-white rounded-xl border border-[#e2e8f0] p-4">
                    {subBlockTitle(
                      t("ຄົນຕ່າງປະເທດ", "Expatriates", lang),
                    )}

                    {/* Counts */}
                    <div className="mb-4">
                      <p className="text-[11px] font-medium text-[#64748b] mb-2">
                        {t("ຈຳນວນຄົນຕ່າງປະເທດ", "Expatriate count", lang)}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          {fieldLabel(
                            t("ຈຳນວນຜູ້ຊາຍ", "Men", lang),
                            true,
                          )}
                          {countInput("expatM")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ຈຳນວນຜູ້ຍິງ", "Women", lang),
                            true,
                          )}
                          {countInput("expatF")}
                        </div>
                      </div>
                    </div>

                    {/* Salary tiers */}
                    <div>
                      <p className="text-[11px] font-medium text-[#64748b] mb-2">
                        {t("ການຈ່າຍເງິນເດືອນ", "Monthly salary", lang)}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          {fieldLabel(
                            t("ເງິນເດືອນຕ່ຳສຸດ", "Minimum", lang),
                          )}
                          {salaryInput("expatMin")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ເງິນເດືອນສູງສຸດ", "Maximum", lang),
                          )}
                          {salaryInput("expatMax")}
                        </div>
                        <div>
                          {fieldLabel(
                            t("ເງິນເດືອນສະເລ່ຍ", "Average", lang),
                          )}
                          {salaryInput("expatAvg")}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>

        {/* §9 Environment & Social — own card */}
        <FormSection
          id="sec-environment"
          tone="cyan"
          icon={ListChecksIcon}
          title={t(
            "ພາກທີ 9: ແຜນປົກປັກສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ",
            "§9 Environment & Social Protection Plan",
            lang,
          )}
          subtitle={t(
            "ຄຳໝັ້ນສັນຍາດ້ານສິ່ງແວດລ້ອມ, ຄວາມປອດໄພ ແລະ ສັງຄົມ",
            "Environmental, safety and social commitments",
            lang,
          )}
        >
          <div className="space-y-4">
            {[
              { k: "environment", lo: "ສິ່ງແວດລ້ອມ", en: "Environment" },
              { k: "safety", lo: "ຄວາມປອດໄພ ແລະ ສຸຂະພາບ", en: "Occupational Safety & Health" },
              { k: "otherPlans", lo: "ແຜນການອື່ນໆ (ຖ້າມີ)", en: "Other Plans (if any)" },
            ].map((s) => (
              <div key={s.k}>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">{t(s.lo, s.en, lang)}</label>
                <textarea
                  className="w-full min-h-[88px] px-3 py-2 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs outline-none focus:border-[#4f46e5] resize-y"
                  value={f[s.k] || ""}
                  onChange={(e) => set(s.k, e.target.value)}
                />
              </div>
            ))}
          </div>
        </FormSection>
        </>}

        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#1e293b]">
              {t("ກວດກາຂໍ້ມູນ 5 ພາກສ່ວນແລ້ວຍື່ນແຜນ", "Review the 5 sections and submit the plan", lang)}
            </p>
            <p className="mt-0.5 text-xs text-[#94a3b8]">
              {t(
                "ລະບົບຈະສ້າງລາຍການແຜນຕາມແຮ່ທີ່ຢູ່ໃນພາກແຜນການຈຳໜ່າຍ",
                "The system creates plan records from minerals in the sales plan section",
                lang,
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || uploadingDocuments}
            className="h-11 px-5 gap-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-bold flex items-center justify-center disabled:opacity-60"
            data-testid="button-save-annual-quota"
          >
            <CheckCircleIcon className="size-4" />
            {saving
              ? t("ກຳລັງຍື່ນ...", "Submitting...", lang)
              : isEdit
                ? t("ຍື່ນການແກ້ໄຂ", "Submit Changes", lang)
                : t("ຍື່ນແຜນ", "Submit Plan", lang)}
          </button>
        </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Small fragment wrapper so we can `key` pairs of <th>/<td> siblings
// inside the PlanMatrix loops (React's <> shorthand can't take a key).
function Fragment2({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
