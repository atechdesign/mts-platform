import { Request, Response } from "express";
import {
  QuotasDbService,
  QUOTA_PLAN_SORTABLE,
  QUOTA_SALE_SORTABLE,
} from "../services/quotas-db.service";
import { db, pool } from "../db";
import { quotaPlansTable, quotaSalesTable } from "../db";
import { eq } from "drizzle-orm";
import { parsePagination } from "../lib/pagination";
import { okPaginated, fail } from "../lib/api-response";
import { normalizeMineralLabel } from "../routes/calculations";
import {
  resolveCompanyForUser,
  isGovernmentRole,
} from "../lib/resolve-company";

const COMPANY_PORTAL_ROLES = new Set([
  "company_user",
  "company_admin",
  "operator_admin",
  "operator",
]);

function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function shouldForceOwnCompany(role: string | undefined | null): boolean {
  return COMPANY_PORTAL_ROLES.has(canonicalRole(role)) || !isGovernmentRole(role);
}

type SalesPlanStatus = "pending" | "approved" | "rejected";

type SalesPlanRemarkMeta = {
  source: "sales_plan";
  status?: SalesPlanStatus;
  buyer?: string;
  salesType?: "export" | "domestic" | "mixed";
  period?: string;
  dgmNote?: string;
  submittedAt?: string;
};

type QuotaSummaryRow = {
  id: number;
  year: number;
  companyId?: number | null;
  tin: string;
  company: string;
  companyEn: string;
  mineral: string;
  mineralEn: string;
  concession: string;
  /** Concession project name from companies.concession_name (human-readable). */
  concessionName?: string;
  agreementNo: string;
  agreementDate: string;
  certNo: string;
  certDate: string;
  unit: string;
  annual: number;
  salesPlanQty: number;
  declaration: number;
  transport: number;
  used: number;
  remaining: number;
  approval: "approved" | "pending";
  approvedBy: string;
  approvedDate: string;
  q: [number, number, number, number];
  note?: string;
  source?: "plan" | "calculation" | "permit" | "declaration" | "company";
  sourceRef?: string;
  /** Linked concession project id when the summary row is sourced from a
   *  project-scoped quota/movement record. */
  concessionProjectId?: number | null;
  /** All linked concession project ids folded into this company/mineral/year
   *  summary row. A single summary row can merge multiple project rows. */
  concessionProjectIds?: number[];

  // ── Lineage fields (added 2026-04 for carryover/rollover support) ─
  /** Original year this allocation was first issued in. Equals `year`
   *  for new allocations; less than `year` if it's a carryover. */
  sourceYear?: number | null;
  /** quota_plans.id of the parent allocation (when this row is a
   *  rollover). Null for new allocations. */
  parentQuotaId?: number | null;
  /** 'h1' | 'h2' | 'full' — which calendar half this allocation covers. */
  half?: string | null;
  /** Lifecycle status: active | exhausted | rolled_over | cancelled. */
  planStatus?: string | null;
  /** Quantity already consumed by linked quota_sales rows. */
  quantityConsumed?: number;
  /** Quantity still available = planAmount − consumed. */
  quantityRemaining?: number;
  /** ISO timestamp of the underlying plan row's created_at. Falls back
   *  to cert_date / agreement_date if the plan predates created_at
   *  tracking. Frontend uses this to render the "ອັບເດດຫຼ້າສຸດ" column. */
  createdAt?: string | null;
  /** ISO timestamp of the latest edit across the merged plan rows. */
  updatedAt?: string | null;
};

type MutableQuotaSummaryRow = QuotaSummaryRow & {
  _sortTimestamp: number;
};

type MasterCompanyRecord = {
  id: number;
  tin: string;
  nameLao: string;
  concessionName: string;
};

function normalizeConcessionProjectId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function appendConcessionProjectId(
  row: MutableQuotaSummaryRow,
  value: unknown,
): void {
  const id = normalizeConcessionProjectId(value);
  if (id == null) return;
  if (!row.concessionProjectIds) row.concessionProjectIds = [];
  if (!row.concessionProjectIds.includes(id)) {
    row.concessionProjectIds.push(id);
  }
  if (row.concessionProjectId == null) {
    row.concessionProjectId = id;
  }
}

function normalizeQuotaLookupValue(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeQuotaMineralLookupValue(value: unknown): string {
  const normalized = normalizeQuotaLookupValue(value);
  if (!normalized) return "";

  // Mineral aliases — internal value, Lao labels (current + legacy spellings),
  // and English labels all collapse to the same canonical key. Without this
  // mapping, a calc stored as "zinc" never merges with a quota plan stored
  // as "ສັງກະສີ" and the declared-tons column reads 0. Add new minerals
  // here whenever a calc + plan can refer to the same metal in different
  // languages or spellings (this list mirrors apps/web/src/lib/resourceFormula.ts
  // for the metals users actually file calcs against).
  switch (normalized) {
    case "iron":
    case "iron ore":
    case "ເຫຼັກ":
    case "ແຮ່ເຫຼັກ":
      return "iron";
    case "gold":
    case "ຄໍາ":
    case "ຄຳ":
    case "ທອງຄຳ":
    case "ທອງຄໍາ":
      return "gold";
    case "copper":
    case "ທອງແດງ":
    case "ທອງ":
      return "copper";
    case "coal":
    case "ຖ່ານຫີນ":
      return "coal";
    case "potash":
    case "ໂພແທດ":
    case "ເກືອໂປຕັສ":
      return "potash";
    case "tin":
    case "ຊືນ":
      return "tin";
    case "lead":
    case "ກົ່ວ":
    case "ຕະກົ່ວ":
      return "lead";
    case "zinc":
    case "ສັງກະສີ":
      return "zinc";
    case "nickel":
    case "ນິແກນ":
    case "ນິກເກນ":
      return "nickel";
    case "silver":
    case "ເງີນ":
    case "ເງິນ":
      return "silver";
    case "aluminum":
    case "aluminium":
    case "ອາລູມີນຽມ":
      return "aluminum";
    case "platinum":
    case "ປລາຕີນ":
      return "platinum";
    case "diamond":
    case "ເພັດ":
      return "diamond";
    case "ruby":
    case "ຮູບີ":
    case "ທັບທິມ":
      return "ruby";
    case "sapphire":
    case "ຊັບຟາຍ":
    case "ໄພລິນ":
      return "sapphire";
    case "jade":
    case "ຍົກ":
      return "jade";
    case "pearl":
    case "ມຸກ":
      return "pearl";
    default:
      return normalized;
  }
}

function parseQuotaSalesPlanMeta(value: unknown): SalesPlanRemarkMeta | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as Partial<SalesPlanRemarkMeta>;
    if (parsed?.source !== "sales_plan") return null;
    return {
      source: "sales_plan",
      status:
        parsed.status === "approved" ||
          parsed.status === "rejected" ||
          parsed.status === "pending"
          ? parsed.status
          : "pending",
      buyer: typeof parsed.buyer === "string" ? parsed.buyer : "",
      salesType:
        parsed.salesType === "export" ||
          parsed.salesType === "domestic" ||
          parsed.salesType === "mixed"
          ? parsed.salesType
          : "domestic",
      period: typeof parsed.period === "string" ? parsed.period : "",
      dgmNote: typeof parsed.dgmNote === "string" ? parsed.dgmNote : "",
      submittedAt:
        typeof parsed.submittedAt === "string" ? parsed.submittedAt : "",
    };
  } catch {
    return null;
  }
}

function isQuotaSaleUsageRecord(value: {
  remark?: unknown;
  decision_no?: unknown;
  decisionNo?: unknown;
}): boolean {
  const remark = String(value.remark || "").trim().toLowerCase();
  const decisionNo = String(
    value.decision_no || value.decisionNo || "",
  ).trim().toUpperCase();

  return (
    decisionNo.startsWith("CALC-") ||
    decisionNo.startsWith("DEDUCT-") ||
    remark.includes("auto-deducted") ||
    remark.includes("backfilled from approved calculation")
  );
}

function parseCalcItems(value: unknown): Array<Record<string, unknown>> {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as Array<Record<string, unknown>>;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
}

function parseCalcQuantityValue(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const raw = String(value ?? "").trim();
  if (!raw) return 0;

  const match = raw.match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match) return 0;

  const parsed = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeSummaryDate(value: unknown): string {
  if (!value) return "";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? String(value).slice(0, 10)
    : parsed.toISOString().slice(0, 10);
}

function resolveSummaryYear(value: unknown, fallbackYear?: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  const normalizedDate = normalizeSummaryDate(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) {
    return Number(normalizedDate.slice(0, 4));
  }

  return fallbackYear || new Date().getFullYear();
}

function buildSummaryTinKey(
  year: unknown,
  tin: unknown,
  mineral: unknown,
): string {
  const normalizedTin = normalizeQuotaLookupValue(tin);
  const normalizedMineral = normalizeQuotaMineralLookupValue(mineral);
  const normalizedYear = String(year ?? "").trim();
  if (!normalizedYear || !normalizedTin || !normalizedMineral) return "";
  return `${normalizedYear}|${normalizedTin}|${normalizedMineral}`;
}

function buildSummaryCompanyKey(
  year: unknown,
  company: unknown,
  mineral: unknown,
): string {
  const normalizedCompany = normalizeQuotaLookupValue(company);
  const normalizedMineral = normalizeQuotaMineralLookupValue(mineral);
  const normalizedYear = String(year ?? "").trim();
  if (!normalizedYear || !normalizedCompany || !normalizedMineral) return "";
  return `${normalizedYear}|${normalizedCompany}|${normalizedMineral}`;
}

function buildSummaryCompanyIdKey(
  year: unknown,
  companyId: unknown,
  mineral: unknown,
): string {
  const normalizedCompanyId = Number(companyId);
  const normalizedMineral = normalizeQuotaMineralLookupValue(mineral);
  const normalizedYear = String(year ?? "").trim();
  if (
    !normalizedYear ||
    !Number.isFinite(normalizedCompanyId) ||
    normalizedCompanyId <= 0 ||
    !normalizedMineral
  ) {
    return "";
  }
  return `${normalizedYear}|${normalizedCompanyId}|${normalizedMineral}`;
}

function buildSummaryAnchorTinKey(tin: unknown, mineral: unknown): string {
  const normalizedTin = normalizeQuotaLookupValue(tin);
  const normalizedMineral = normalizeQuotaMineralLookupValue(mineral);
  if (!normalizedTin || !normalizedMineral) return "";
  return `${normalizedTin}|${normalizedMineral}`;
}

function buildSummaryAnchorCompanyKey(
  company: unknown,
  mineral: unknown,
): string {
  const normalizedCompany = normalizeQuotaLookupValue(company);
  const normalizedMineral = normalizeQuotaMineralLookupValue(mineral);
  if (!normalizedCompany || !normalizedMineral) return "";
  return `${normalizedCompany}|${normalizedMineral}`;
}

function buildSummaryAnchorCompanyIdKey(
  companyId: unknown,
  mineral: unknown,
): string {
  const normalizedCompanyId = Number(companyId);
  const normalizedMineral = normalizeQuotaMineralLookupValue(mineral);
  if (
    !Number.isFinite(normalizedCompanyId) ||
    normalizedCompanyId <= 0 ||
    !normalizedMineral
  ) {
    return "";
  }
  return `${normalizedCompanyId}|${normalizedMineral}`;
}

function buildMasterCompanyNameKeys(company: MasterCompanyRecord): string[] {
  return [company.nameLao, company.concessionName]
    .map((value) => normalizeQuotaLookupValue(value))
    .filter(Boolean);
}

function findMasterCompany(
  masterByTin: Map<string, MasterCompanyRecord>,
  masterByName: Map<string, MasterCompanyRecord>,
  seed: {
    companyId?: number | null;
    tin?: string;
    company?: string;
  },
): MasterCompanyRecord | null {
  const companyId = Number(seed.companyId);
  if (Number.isFinite(companyId) && companyId > 0) {
    for (const company of masterByTin.values()) {
      if (company.id === companyId) return company;
    }
  }

  const tinKey = normalizeQuotaLookupValue(seed.tin);
  if (tinKey && masterByTin.has(tinKey)) {
    return masterByTin.get(tinKey) || null;
  }

  const companyKey = normalizeQuotaLookupValue(seed.company);
  if (companyKey && masterByName.has(companyKey)) {
    return masterByName.get(companyKey) || null;
  }

  return null;
}

// Canonicalize a mineral label so an English-cased value (e.g. an auto-created
// CALC-SD-* row with mineral 'gold') doesn't fragment a company's summary into a
// separate row from its Lao-labeled ('ຄໍາ') calcs (P2#13). Maps the handful of
// English names that appear in real data to their Lao master label; otherwise
// returns the trimmed input verbatim.
const MINERAL_EN_TO_LAO: Record<string, string> = {
  gold: "ຄໍາ",
  silver: "ເງີນ",
  iron: "ເຫຼັກ",
  copper: "ທອງ",
  tin: "ກົ່ວ",
  zinc: "ສັງກະສີ",
  lignite: "ລິກໄນ",
  antimony: "ອັງຕີມອນ",
};
function canonMineral(value: unknown): string {
  const s = String(value ?? "").trim();
  if (!s) return s;
  return MINERAL_EN_TO_LAO[s.toLowerCase()] ?? s;
}

function canonicalizeSummarySeed(
  masterByTin: Map<string, MasterCompanyRecord>,
  masterByName: Map<string, MasterCompanyRecord>,
  seed: Pick<QuotaSummaryRow, "year" | "company" | "mineral"> &
    Partial<QuotaSummaryRow> & {
      _sortTimestamp?: number;
    },
) {
  // P2#13: canonicalize the mineral up front (before the master lookup) so it
  // applies whether or not the company resolves to a master record.
  const mineral = canonMineral(seed.mineral);
  const normSeed = {
    ...seed,
    mineral,
    mineralEn: seed.mineralEn ?? mineral,
  };
  const master = findMasterCompany(masterByTin, masterByName, normSeed);
  if (!master) return normSeed;

  return {
    ...normSeed,
    companyId: master.id,
    tin: String(master.tin || normSeed.tin || ""),
    company: master.nameLao || normSeed.company,
    companyEn: master.nameLao || String(normSeed.companyEn || "").trim() || normSeed.company,
    concession: String(normSeed.concession || master.concessionName || ""),
    concessionName: master.concessionName,
  };
}

function createSummaryRow(
  id: number,
  seed: Partial<QuotaSummaryRow> &
    Pick<QuotaSummaryRow, "year" | "company" | "mineral"> & {
      _sortTimestamp?: number;
    },
): MutableQuotaSummaryRow {
  const concessionProjectId = normalizeConcessionProjectId(
    seed.concessionProjectId,
  );

  return {
    id,
    year: seed.year,
    companyId:
      typeof seed.companyId === "number" && Number.isFinite(seed.companyId)
        ? seed.companyId
        : null,
    tin: String(seed.tin || ""),
    company: seed.company,
    companyEn: seed.companyEn || seed.company,
    mineral: seed.mineral,
    mineralEn: seed.mineralEn || seed.mineral,
    concession: String(seed.concession || ""),
    concessionName: String(seed.concessionName || ""),
    agreementNo: String(seed.agreementNo || ""),
    agreementDate: String(seed.agreementDate || ""),
    certNo: String(seed.certNo || ""),
    certDate: String(seed.certDate || ""),
    unit: String(seed.unit || "ໂຕນ"),
    annual: 0,
    salesPlanQty: 0,
    declaration: 0,
    transport: 0,
    used: 0,
    remaining: 0,
    approval: "pending",
    approvedBy: "Pending",
    approvedDate: "",
    q: [0, 0, 0, 0],
    note: seed.note,
    source: seed.source,
    sourceRef: seed.sourceRef,
    concessionProjectId,
    concessionProjectIds: concessionProjectId == null ? [] : [concessionProjectId],
    _sortTimestamp: seed._sortTimestamp || 0,
  };
}

function setCompanyIndex(
  map: Map<string, MutableQuotaSummaryRow | null>,
  key: string,
  row: MutableQuotaSummaryRow,
) {
  if (!key) return;
  const current = map.get(key);
  if (!current) {
    map.set(key, row);
    return;
  }
  if (current !== row) {
    map.set(key, null);
  }
}

function registerSummaryAnchor(
  row: MutableQuotaSummaryRow,
  companyIdMap: Map<string, MutableQuotaSummaryRow>,
  tinMap: Map<string, MutableQuotaSummaryRow>,
  companyMap: Map<string, MutableQuotaSummaryRow | null>,
) {
  if (row.annual <= 0 && row.salesPlanQty <= 0) return;

  const companyIdKey = buildSummaryAnchorCompanyIdKey(
    row.companyId,
    row.mineral,
  );
  const tinKey = buildSummaryAnchorTinKey(row.tin, row.mineral);
  const companyKey = buildSummaryAnchorCompanyKey(row.company, row.mineral);

  if (companyIdKey && !companyIdMap.has(companyIdKey)) {
    companyIdMap.set(companyIdKey, row);
  }
  if (tinKey && !tinMap.has(tinKey)) {
    tinMap.set(tinKey, row);
  }
  if (companyKey && !companyMap.has(companyKey)) {
    companyMap.set(companyKey, row);
  }
}

function findSummaryAnchor(
  companyIdMap: Map<string, MutableQuotaSummaryRow>,
  tinMap: Map<string, MutableQuotaSummaryRow>,
  companyMap: Map<string, MutableQuotaSummaryRow | null>,
  seed: {
    companyId?: number | null;
    tin?: string;
    company?: string;
    mineral: string;
  },
) {
  const companyIdKey = buildSummaryAnchorCompanyIdKey(
    seed.companyId,
    seed.mineral,
  );
  if (companyIdKey && companyIdMap.has(companyIdKey)) {
    return companyIdMap.get(companyIdKey) || null;
  }

  const tinKey = buildSummaryAnchorTinKey(seed.tin, seed.mineral);
  if (tinKey && tinMap.has(tinKey)) {
    return tinMap.get(tinKey) || null;
  }

  const companyKey = buildSummaryAnchorCompanyKey(seed.company, seed.mineral);
  return companyMap.get(companyKey) || null;
}

function findSummaryAnchorFallback(
  rows: MutableQuotaSummaryRow[],
  seed: {
    companyId?: number | null;
    tin?: string;
    company?: string;
    mineral: string;
  },
) {
  const normalizedCompanyId = Number(seed.companyId);
  const normalizedTin = normalizeQuotaLookupValue(seed.tin);
  const normalizedCompany = normalizeQuotaLookupValue(seed.company);
  const normalizedMineral = normalizeQuotaMineralLookupValue(seed.mineral);

  return (
    rows.find((row) => {
      if (row.annual <= 0 && row.salesPlanQty <= 0) return false;
      if (normalizeQuotaMineralLookupValue(row.mineral) !== normalizedMineral) {
        return false;
      }
      if (
        Number.isFinite(normalizedCompanyId) &&
        normalizedCompanyId > 0 &&
        row.companyId === normalizedCompanyId
      ) {
        return true;
      }
      if (normalizedTin && normalizeQuotaLookupValue(row.tin) === normalizedTin) {
        return true;
      }
      return normalizeQuotaLookupValue(row.company) === normalizedCompany;
    }) || null
  );
}

function registerSummaryRow(
  row: MutableQuotaSummaryRow,
  companyIdMap: Map<string, MutableQuotaSummaryRow>,
  tinMap: Map<string, MutableQuotaSummaryRow>,
  companyMap: Map<string, MutableQuotaSummaryRow | null>,
) {
  const companyIdKey = buildSummaryCompanyIdKey(
    row.year,
    row.companyId,
    row.mineral,
  );
  const tinKey = buildSummaryTinKey(row.year, row.tin, row.mineral);
  const companyKey = buildSummaryCompanyKey(row.year, row.company, row.mineral);

  if (companyIdKey) {
    companyIdMap.set(companyIdKey, row);
  }
  if (tinKey) {
    tinMap.set(tinKey, row);
  }
  setCompanyIndex(companyMap, companyKey, row);
}

function findSummaryRow(
  companyIdMap: Map<string, MutableQuotaSummaryRow>,
  tinMap: Map<string, MutableQuotaSummaryRow>,
  companyMap: Map<string, MutableQuotaSummaryRow | null>,
  seed: Pick<QuotaSummaryRow, "year" | "company" | "mineral"> & {
    companyId?: number | null;
    tin?: string;
  },
) {
  const companyIdKey = buildSummaryCompanyIdKey(
    seed.year,
    seed.companyId,
    seed.mineral,
  );
  if (companyIdKey && companyIdMap.has(companyIdKey)) {
    return companyIdMap.get(companyIdKey) || null;
  }

  const tinKey = buildSummaryTinKey(seed.year, seed.tin, seed.mineral);
  if (tinKey && tinMap.has(tinKey)) {
    return tinMap.get(tinKey) || null;
  }

  const companyKey = buildSummaryCompanyKey(
    seed.year,
    seed.company,
    seed.mineral,
  );
  const companyMatch = companyMap.get(companyKey);
  return companyMatch || null;
}

function syncSummaryMetadata(
  row: MutableQuotaSummaryRow,
  seed: Partial<QuotaSummaryRow> & { _sortTimestamp?: number },
) {
  if (
    typeof seed.companyId === "number" &&
    Number.isFinite(seed.companyId) &&
    !row.companyId
  ) {
    row.companyId = seed.companyId;
  }
  if (seed.tin && !row.tin) row.tin = String(seed.tin);
  if (seed.company && !row.company) row.company = seed.company;
  if (seed.companyEn && !row.companyEn) row.companyEn = seed.companyEn;
  if (seed.mineral && !row.mineral) row.mineral = seed.mineral;
  if (seed.mineralEn && !row.mineralEn) row.mineralEn = seed.mineralEn;
  if (seed.concession && (!row.concession || seed.concession.length > row.concession.length)) row.concession = seed.concession;
  if (seed.concessionName && (!row.concessionName || seed.concessionName.length > row.concessionName.length)) row.concessionName = seed.concessionName;
  if (seed.agreementNo && !row.agreementNo) row.agreementNo = seed.agreementNo;
  if (seed.agreementDate && !row.agreementDate) row.agreementDate = seed.agreementDate;
  if (seed.certNo && !row.certNo) row.certNo = seed.certNo;
  if (seed.certDate && !row.certDate) row.certDate = seed.certDate;
  if (seed.unit && !row.unit) row.unit = seed.unit;
  if (seed.note && !row.note) row.note = seed.note;
  if (seed.source && !row.source) row.source = seed.source;
  if (seed.sourceRef && !row.sourceRef) row.sourceRef = seed.sourceRef;
  appendConcessionProjectId(row, seed.concessionProjectId);
  seed.concessionProjectIds?.forEach((id) => appendConcessionProjectId(row, id));
  if (seed.approvedDate && !row.approvedDate) row.approvedDate = seed.approvedDate;
  if (seed.approvedBy && row.approvedBy === "Pending") {
    row.approvedBy = seed.approvedBy;
  }
  if ((seed._sortTimestamp || 0) > row._sortTimestamp) {
    row._sortTimestamp = seed._sortTimestamp || 0;
  }
}

function shouldCountCalculationDeclaration(status: unknown): boolean {
  // Approved calcs already produce a sales_declarations row via
  // backfillApprovedCalculationDeclarations, which the declaration loop in
  // getSummary counts. Counting them here too would double-up the qty.
  // Only "pending_permit" (in-flight) calcs still need to be surfaced as
  // tentative declarations.
  const normalized = String(status || "").trim().toLowerCase();
  return normalized === "pending_permit";
}

// (Removed shouldCountTransport: ເຄື່ອນຍ້າຍ now sums APPROVED transport-manifest
//  weights per truck instead of gating on permit status — see getSummary.)

function shouldIncludeQuotaCandidate(status: unknown): boolean {
  return !new Set(["draft", "cancelled", "rejected"]).has(
    String(status || "").trim().toLowerCase(),
  );
}

function buildQuotaDecisionNo(calculationId: string): string {
  const cleanId = String(calculationId || "").replace(/^#/, "").trim();
  if (!cleanId) {
    return `CALC-${Date.now()}`;
  }
  return cleanId.startsWith("CALC-") ? cleanId : `CALC-${cleanId}`;
}

function getCalcYear(calc: any): number {
  // The user picks a target period (year + quarter) in the create form;
  // that value lives in calc.calculation_year and is the source of truth
  // when allocating to a quota_plan. Fall back to the row's created_at
  // year only when the period column is missing (legacy rows pre-backfill).
  const explicitYear = Number(calc?.calculation_year);
  if (Number.isFinite(explicitYear) && explicitYear > 0) {
    return explicitYear;
  }
  const parsed = new Date(calc.created_at || Date.now());
  return Number.isNaN(parsed.getTime())
    ? new Date().getFullYear()
    : parsed.getFullYear();
}

export class QuotasController {
  private static quotaCompanySchemaReady: Promise<void> | null = null;

  private static parseId(raw: string | string[]): number {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return parseInt(value ?? "", 10);
  }

  private static parseStringParam(raw: string | string[]): string {
    return Array.isArray(raw) ? (raw[0] ?? "") : raw;
  }

  private static parseParams(req: Request) {
    const year = req.query.year
      ? parseInt(req.query.year as string)
      : undefined;
    const tin = req.query.tin as string | undefined;
    const search = req.query.search as string | undefined;
    const approvalStatus =
      typeof req.query.approvalStatus === "string"
        ? req.query.approvalStatus
        : undefined;
    return { year, tin, search, approvalStatus };
  }

  private static async ensureQuotaCompanySchema(): Promise<void> {
    if (!QuotasController.quotaCompanySchemaReady) {
      QuotasController.quotaCompanySchemaReady = (async () => {
        await pool.query(`
          ALTER TABLE quota_plans
          ADD COLUMN IF NOT EXISTS company_id integer
        `);
        await pool.query(`
          ALTER TABLE quota_sales
          ADD COLUMN IF NOT EXISTS company_id integer
        `);
        await pool.query(`
          ALTER TABLE calculations
          ADD COLUMN IF NOT EXISTS company_id integer
        `);
        await pool.query(`
          ALTER TABLE permit_requests
          ADD COLUMN IF NOT EXISTS company_id integer
        `);
        // Race-safe upsert key for backfillApprovedCalculationDeclarations.
        // Mirrors the index created in ensureCalculationSchema so this
        // path doesn't depend on calc routes being hit first.
        await pool.query(`
          CREATE UNIQUE INDEX IF NOT EXISTS sales_declarations_calc_shipment_unique
            ON sales_declarations (shipment_id)
            WHERE shipment_id LIKE 'CALC-%'
        `);

        // ── Quota lineage / carryover columns (added 2026-04) ────────
        // These are runtime ALTERs so dev environments don't need to
        // run `drizzle-kit push` separately. New columns are nullable
        // until backfilled in the next block.
        await pool.query(`
          ALTER TABLE quota_plans
          ADD COLUMN IF NOT EXISTS source_year integer,
          ADD COLUMN IF NOT EXISTS parent_quota_id integer
            REFERENCES quota_plans(id) ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS half text DEFAULT 'full',
          ADD COLUMN IF NOT EXISTS quantity_consumed numeric DEFAULT 0,
          ADD COLUMN IF NOT EXISTS quantity_remaining numeric,
          ADD COLUMN IF NOT EXISTS status text DEFAULT 'active'
        `);
        await pool.query(`
          ALTER TABLE quota_sales
          ADD COLUMN IF NOT EXISTS quota_plan_id integer
            REFERENCES quota_plans(id) ON DELETE RESTRICT
        `);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS quota_consumption_log (
            id serial PRIMARY KEY,
            quota_plan_id integer NOT NULL
              REFERENCES quota_plans(id) ON DELETE CASCADE,
            quota_sale_id integer
              REFERENCES quota_sales(id) ON DELETE SET NULL,
            action text NOT NULL,
            quantity numeric NOT NULL,
            balance_after numeric,
            reverse_of integer,
            actor_user_id integer,
            note text,
            created_at timestamp DEFAULT NOW() NOT NULL
          )
        `);
        await pool.query(
          `CREATE INDEX IF NOT EXISTS idx_qcl_plan
             ON quota_consumption_log(quota_plan_id)`,
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS idx_qcl_action
             ON quota_consumption_log(action)`,
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS idx_qp_source_year
             ON quota_plans(source_year)`,
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS idx_qp_parent
             ON quota_plans(parent_quota_id)`,
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS idx_qs_quota_plan
             ON quota_sales(quota_plan_id)`,
        );

        // ── Backfill: legacy rows without lineage data ───────────────
        await pool.query(`
          UPDATE quota_plans
          SET source_year = COALESCE(source_year, year),
              half = COALESCE(half, 'full'),
              quantity_consumed = COALESCE(quantity_consumed, 0),
              quantity_remaining = COALESCE(quantity_remaining, plan_amount),
              status = COALESCE(status, 'active')
          WHERE source_year IS NULL OR quantity_remaining IS NULL
        `);

        // ── Link existing quota_sales to quota_plans by tin+year+mineral ─
        await pool.query(`
          UPDATE quota_sales qs
          SET quota_plan_id = sub.plan_id
          FROM (
            SELECT DISTINCT ON (qs2.id)
              qs2.id AS sale_id,
              qp.id  AS plan_id
            FROM quota_sales qs2
            JOIN quota_plans qp
              ON qp.tin = qs2.tin
             AND qp.year = qs2.year
             AND COALESCE(qp.mineral_type, '') = COALESCE(qs2.mineral_type, '')
            WHERE qs2.quota_plan_id IS NULL
            ORDER BY qs2.id, qp.id
          ) sub
          WHERE qs.id = sub.sale_id
        `);

        // ── Recompute consumed/remaining from linked sales ───────────
        await pool.query(`
          WITH consumed AS (
            SELECT quota_plan_id,
                   COALESCE(SUM(qty_total::numeric), 0) AS total
              FROM quota_sales
             WHERE quota_plan_id IS NOT NULL
             GROUP BY quota_plan_id
          )
          UPDATE quota_plans qp
          SET quantity_consumed = COALESCE(c.total, 0),
              quantity_remaining =
                COALESCE(qp.plan_amount::numeric, 0) - COALESCE(c.total, 0),
              status = CASE
                WHEN COALESCE(c.total, 0) >= COALESCE(qp.plan_amount::numeric, 0)
                  AND COALESCE(qp.plan_amount::numeric, 0) > 0
                THEN 'exhausted'
                ELSE COALESCE(qp.status, 'active')
              END
          FROM consumed c
          WHERE qp.id = c.quota_plan_id
        `);
        await pool.query(`
          UPDATE quota_plans qp
             SET company_id = c.id
            FROM companies c
           WHERE qp.company_id IS NULL
             AND (
               (coalesce(qp.tin, '') <> '' AND c.tin = qp.tin) OR
               lower(c.name_lao) = lower(qp.company_name) OR
               lower(coalesce(c.concession_name, '')) = lower(qp.company_name)
             )
        `);
        await pool.query(`
          UPDATE quota_sales qs
             SET company_id = c.id
            FROM companies c
           WHERE qs.company_id IS NULL
             AND (
               (coalesce(qs.tin, '') <> '' AND c.tin = qs.tin) OR
               lower(c.name_lao) = lower(qs.company_name) OR
               lower(coalesce(c.concession_name, '')) = lower(qs.company_name)
             )
        `);
        await pool.query(`
          UPDATE calculations calc
             SET company_id = c.id
            FROM companies c
           WHERE calc.company_id IS NULL
             AND (
               (coalesce(calc.company_tin, '') <> '' AND c.tin = calc.company_tin) OR
               lower(c.name_lao) = lower(calc.company) OR
               lower(coalesce(c.concession_name, '')) = lower(calc.company)
             )
        `);
        await pool.query(`
          UPDATE permit_requests p
             SET company_id = calc.company_id
            FROM calculations calc
           WHERE p.company_id IS NULL
             AND replace(p.calculation_id, '#', '') = replace(calc.id, '#', '')
             AND calc.company_id IS NOT NULL
        `);
        await pool.query(`
          UPDATE permit_requests p
             SET company_id = c.id
            FROM companies c
           WHERE p.company_id IS NULL
             AND (
               (coalesce(p.company_tin, '') <> '' AND c.tin = p.company_tin) OR
               lower(c.name_lao) = lower(p.company) OR
               lower(coalesce(c.concession_name, '')) = lower(p.company)
             )
        `);
      })().catch((error) => {
        QuotasController.quotaCompanySchemaReady = null;
        throw error;
      });
    }

    await QuotasController.quotaCompanySchemaReady;
  }

  private static async resolveCompanyReference(seed: {
    companyId?: number | null;
    tin?: string | null;
    companyName?: string | null;
  }): Promise<{
    companyId: number | null;
    companyName: string;
    tin: string;
    concessionName: string;
  }> {
    const companyIdValue = Number(seed.companyId);
    const companyId =
      Number.isFinite(companyIdValue) && companyIdValue > 0
        ? companyIdValue
        : null;
    const tin = String(seed.tin || "").trim();
    const companyName = String(seed.companyName || "").trim();

    if (companyId) {
      const { rows } = await pool.query(
        `SELECT id, name_lao, concession_name, tin
           FROM companies
          WHERE id = $1
          LIMIT 1`,
        [companyId],
      );
      const company = rows[0];
      if (company) {
        return {
          companyId: Number(company.id),
          companyName: String(company.name_lao || companyName || "").trim(),
          tin: String(company.tin || tin || "").trim(),
          concessionName: String(company.concession_name || "").trim(),
        };
      }
    }

    if (!tin && !companyName) {
      return {
        companyId: null,
        companyName,
        tin,
        concessionName: "",
      };
    }

    const { rows } = await pool.query(
      `SELECT id, name_lao, concession_name, tin
         FROM companies
        WHERE (
          ($1 <> '' AND tin = $1) OR
          lower(name_lao) = lower($2) OR
          lower(coalesce(concession_name, '')) = lower($2)
        )
        ORDER BY CASE
          WHEN $1 <> '' AND tin = $1 THEN 0
          WHEN lower(name_lao) = lower($2) THEN 1
          ELSE 2
        END,
        id ASC
        LIMIT 1`,
      [tin, companyName],
    );
    const company = rows[0];

    if (!company) {
      return {
        companyId: null,
        companyName,
        tin,
        concessionName: "",
      };
    }

    return {
      companyId: Number(company.id),
      companyName: String(company.name_lao || companyName || "").trim(),
      tin: String(company.tin || tin || "").trim(),
      concessionName: String(company.concession_name || "").trim(),
    };
  }

  private static async normalizePlanPayload(
    payload: Record<string, any>,
    current?: Record<string, any> | null,
  ) {
    const merged = { ...(current || {}), ...payload };
    const companyRef = await QuotasController.resolveCompanyReference({
      companyId: merged.companyId,
      tin: merged.tin,
      companyName: merged.companyName,
    });

    return {
      ...payload,
      companyId: companyRef.companyId,
      tin: companyRef.tin || String(merged.tin || "").trim(),
      companyName:
        companyRef.companyName || String(merged.companyName || "").trim(),
      concessionArea:
        String(merged.concessionArea || "").trim() || companyRef.concessionName,
    };
  }

  private static async normalizeSalePayload(
    payload: Record<string, any>,
    current?: Record<string, any> | null,
  ): Promise<Record<string, any>> {
    const merged = { ...(current || {}), ...payload };
    const companyRef = await QuotasController.resolveCompanyReference({
      companyId: merged.companyId,
      tin: merged.tin,
      companyName: merged.companyName,
    });

    return {
      ...payload,
      companyId: companyRef.companyId,
      tin: companyRef.tin || String(merged.tin || "").trim(),
      companyName:
        companyRef.companyName || String(merged.companyName || "").trim(),
      concessionArea:
        String(merged.concessionArea || "").trim() || companyRef.concessionName,
    };
  }

  /**
   * Validate that creating/updating a quota_sale row will not push the
   * parent quota_plan beyond its planAmount. Excludes the row being
   * updated (currentSaleId) from the running consumed total.
   *
   * Throws an Error("QUOTA_OVERFLOW") on violation; pass-through on OK.
   */
  private static async validateQuotaCapacity(
    quotaPlanId: number | null | undefined,
    qtyTotal: number,
    currentSaleId?: number,
  ): Promise<void> {
    if (!quotaPlanId || !Number.isFinite(qtyTotal) || qtyTotal <= 0) return;
    const planRes = await pool.query(
      `SELECT plan_amount FROM quota_plans WHERE id = $1`,
      [quotaPlanId],
    );
    const planRow = planRes.rows[0];
    if (!planRow) {
      throw new Error(
        `Parent quota plan ${quotaPlanId} not found (cannot validate capacity)`,
      );
    }
    const planAmount = Number(planRow.plan_amount) || 0;
    if (planAmount <= 0) return; // nothing to enforce
    const consumedRes = await pool.query(
      `SELECT COALESCE(SUM(qty_total::numeric), 0) AS used
         FROM quota_sales
        WHERE quota_plan_id = $1
          AND ($2::int IS NULL OR id <> $2)`,
      [quotaPlanId, currentSaleId ?? null],
    );
    const used = Number(consumedRes.rows[0]?.used) || 0;
    const newTotal = used + qtyTotal;
    if (newTotal > planAmount) {
      const err = new Error(
        `QUOTA_OVERFLOW: requested ${qtyTotal.toLocaleString()} would push ` +
        `consumed ${newTotal.toLocaleString()} above plan ${planAmount.toLocaleString()} ` +
        `(remaining ${(planAmount - used).toLocaleString()})`,
      );
      (err as any).code = "QUOTA_OVERFLOW";
      (err as any).remaining = planAmount - used;
      throw err;
    }
  }

  /**
   * Phase 4 gate (ADR 0005): when a concession project is supplied on a quota,
   * it must be APPROVED and the mineral must be within its minerals_allowed.
   * Validate-if-provided — the admin form may not send the id yet, so this
   * does NOT hard-require it; once the id flows, the gate is enforced. Throws
   * coded errors the caller maps to 409.
   */
  private static async validateConcessionForQuota(
    concessionProjectId: number | null | undefined,
    mineralType: string | null | undefined,
  ): Promise<void> {
    const projectId = Number(concessionProjectId);
    if (!Number.isFinite(projectId) || projectId <= 0) return;
    const r = await pool.query(
      `SELECT approval_status, minerals_allowed FROM concession_projects WHERE id = $1`,
      [projectId],
    );
    const proj = r.rows[0];
    if (!proj) {
      const e: any = new Error(`Concession project ${projectId} not found`);
      e.code = "CONCESSION_INVALID";
      throw e;
    }
    if (String(proj.approval_status ?? "approved") !== "approved") {
      const e: any = new Error("Concession project is not approved");
      e.code = "CONCESSION_NOT_APPROVED";
      throw e;
    }
    const allowed: any[] = Array.isArray(proj.minerals_allowed)
      ? proj.minerals_allowed
      : [];
    if (allowed.length > 0 && mineralType) {
      const want = normalizeQuotaMineralLookupValue(
        String(mineralType),
      );
      const ok = allowed.some(
        (m) =>
          normalizeQuotaMineralLookupValue(String(m)) === want,
      );
      if (!ok) {
        const e: any = new Error(
          `Mineral "${mineralType}" is not within this concession project's allowed minerals`,
        );
        e.code = "MINERAL_NOT_ALLOWED";
        throw e;
      }
    }
  }

  /** True for the coded errors validateConcessionForQuota throws. */
  private static isConcessionGateError(err: any): boolean {
    return (
      err?.code === "CONCESSION_INVALID" ||
      err?.code === "CONCESSION_NOT_APPROVED" ||
      err?.code === "MINERAL_NOT_ALLOWED"
    );
  }

  /**
   * Recompute consumed/remaining + status for a quota plan after any
   * sale CRUD on it. Cheap (single aggregate query).
   */
  private static async refreshPlanBalance(
    quotaPlanId: number | null | undefined,
  ): Promise<void> {
    if (!quotaPlanId) return;
    await pool.query(
      `WITH consumed AS (
         SELECT COALESCE(SUM(qty_total::numeric), 0) AS total
           FROM quota_sales
          WHERE quota_plan_id = $1
       )
       UPDATE quota_plans qp
       SET quantity_consumed = (SELECT total FROM consumed),
           quantity_remaining = COALESCE(qp.plan_amount::numeric, 0) - (
             SELECT total FROM consumed
           ),
           status = CASE
             WHEN (SELECT total FROM consumed) >=
                  COALESCE(qp.plan_amount::numeric, 0)
              AND COALESCE(qp.plan_amount::numeric, 0) > 0
             THEN 'exhausted'
             WHEN qp.status = 'rolled_over'
             THEN 'rolled_over'
             ELSE 'active'
           END
       WHERE qp.id = $1`,
      [quotaPlanId],
    );
  }

  /** Append a row to quota_consumption_log. Best-effort — failures here
   *  don't roll back the parent transaction. */
  private static async logQuotaConsumption(args: {
    quotaPlanId: number | null | undefined;
    quotaSaleId?: number | null;
    action:
    | "sale_allocate"
    | "sale_reverse"
    | "manual_adjust"
    | "rollover_in"
    | "rollover_out";
    quantity: number;
    note?: string;
  }): Promise<void> {
    if (!args.quotaPlanId) return;
    try {
      const balRes = await pool.query(
        `SELECT quantity_remaining FROM quota_plans WHERE id = $1`,
        [args.quotaPlanId],
      );
      const balanceAfter = balRes.rows[0]?.quantity_remaining ?? null;
      await pool.query(
        `INSERT INTO quota_consumption_log
           (quota_plan_id, quota_sale_id, action, quantity, balance_after, note)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          args.quotaPlanId,
          args.quotaSaleId ?? null,
          args.action,
          args.quantity,
          balanceAfter,
          args.note ?? null,
        ],
      );
    } catch (err) {
      console.warn(
        "[quotas] consumption log write failed:",
        (err as Error).message,
      );
    }
  }

  static async getSummary(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      await QuotasController.backfillApprovedCalculationDeclarations();

      // Company scoping — non-government users only see their own company's
      // quota / sales / calculations / permits / declarations.
      let scopedCompanyId: number | undefined;
      if (req.user && shouldForceOwnCompany(req.user.role)) {
        const company = await resolveCompanyForUser(req.user.id);
        if (!company) {
          return res.status(400).json({
            error: "User is not linked to a company",
            code: "COMPANY_NOT_RESOLVED",
          });
        }
        scopedCompanyId = company.id;
      }

      const scopedSql = (alias: string) =>
        scopedCompanyId !== undefined
          ? `WHERE ${alias}.company_id = ${scopedCompanyId}`
          : "";
      const companyScopeSql =
        scopedCompanyId !== undefined ? `AND id = ${scopedCompanyId}` : "";

      const [
        planResult,
        salesResult,
        calculationResult,
        permitResult,
        manifestResult,
        declarationResult,
        companyResult,
      ] =
        await Promise.all([
          pool.query(
            `SELECT * FROM quota_plans qp ${scopedSql("qp")} ORDER BY created_at DESC NULLS LAST, id DESC`,
          ),
          pool.query(
            `SELECT * FROM quota_sales qs ${scopedSql("qs")} ORDER BY created_at DESC NULLS LAST, id DESC`,
          ),
          pool.query(
            `SELECT * FROM calculations cl ${scopedSql("cl")} ORDER BY created_at DESC NULLS LAST`,
          ),
          pool.query(
            `SELECT * FROM permit_requests pr ${scopedSql("pr")} ORDER BY created_at DESC NULLS LAST, id DESC`,
          ),
          pool.query(
            `SELECT * FROM transport_manifests tm ${scopedSql("tm")} ORDER BY created_at DESC NULLS LAST, id DESC`,
          ),
          pool.query(
            `SELECT sd.*, c.name_lao AS company_name
               FROM sales_declarations sd
               LEFT JOIN companies c ON c.id = sd.company_id
              ${scopedSql("sd")}
              ORDER BY sd.created_at DESC NULLS LAST, sd.id DESC`,
          ),
          pool.query(
            `SELECT id, tin, name_lao, concession_name
               FROM companies
              WHERE (deleted IS NULL OR deleted = false) ${companyScopeSql}
              ORDER BY id ASC`,
          ),
        ]);

      const summaryRows: MutableQuotaSummaryRow[] = [];
      const rowsByCompanyIdKey = new Map<string, MutableQuotaSummaryRow>();
      const rowsByTinKey = new Map<string, MutableQuotaSummaryRow>();
      const rowsByCompanyKey = new Map<string, MutableQuotaSummaryRow | null>();
      const anchorRowsByCompanyIdKey = new Map<string, MutableQuotaSummaryRow>();
      const anchorRowsByTinKey = new Map<string, MutableQuotaSummaryRow>();
      const anchorRowsByCompanyKey = new Map<
        string,
        MutableQuotaSummaryRow | null
      >();
      const masterByTin = new Map<string, MasterCompanyRecord>();
      const masterByName = new Map<string, MasterCompanyRecord>();
      let syntheticId = -1;

      const masterById = new Map<number, MasterCompanyRecord>();
      for (const company of companyResult.rows) {
        const master: MasterCompanyRecord = {
          id: Number(company.id),
          tin: String(company.tin || "").trim(),
          nameLao: String(company.name_lao || "").trim(),
          concessionName: String(company.concession_name || "").trim(),
        };

        if (master.id > 0) masterById.set(master.id, master);

        const tinKey = normalizeQuotaLookupValue(master.tin);
        if (tinKey && !masterByTin.has(tinKey)) {
          masterByTin.set(tinKey, master);
        }

        buildMasterCompanyNameKeys(master).forEach((nameKey) => {
          if (!masterByName.has(nameKey)) {
            masterByName.set(nameKey, master);
          }
        });
      }

      const ensureRow = (
        seed: Pick<QuotaSummaryRow, "year" | "company" | "mineral"> &
          Partial<QuotaSummaryRow> & {
            _sortTimestamp?: number;
          },
      ) => {
        const normalizedSeed = canonicalizeSummarySeed(
          masterByTin,
          masterByName,
          seed,
        );
        const matched = findSummaryRow(
          rowsByCompanyIdKey,
          rowsByTinKey,
          rowsByCompanyKey,
          {
            companyId: normalizedSeed.companyId,
            year: normalizedSeed.year,
            tin: normalizedSeed.tin,
            company: normalizedSeed.company,
            mineral: normalizedSeed.mineral,
          },
        );

        if (matched) {
          if (
            typeof normalizedSeed.id === "number" &&
            normalizedSeed.id > 0 &&
            matched.id < 0
          ) {
            matched.id = normalizedSeed.id;
          }
          syncSummaryMetadata(matched, normalizedSeed);
          registerSummaryRow(
            matched,
            rowsByCompanyIdKey,
            rowsByTinKey,
            rowsByCompanyKey,
          );
          registerSummaryAnchor(
            matched,
            anchorRowsByCompanyIdKey,
            anchorRowsByTinKey,
            anchorRowsByCompanyKey,
          );
          return matched;
        }

        const anchor =
          normalizedSeed.source === "plan"
            ? null
            : findSummaryAnchor(
              anchorRowsByCompanyIdKey,
              anchorRowsByTinKey,
              anchorRowsByCompanyKey,
              {
                companyId: normalizedSeed.companyId,
                tin: normalizedSeed.tin,
                company: normalizedSeed.company,
                mineral: normalizedSeed.mineral,
              },
            ) ||
            findSummaryAnchorFallback(summaryRows, {
              companyId: normalizedSeed.companyId,
              tin: normalizedSeed.tin,
              company: normalizedSeed.company,
              mineral: normalizedSeed.mineral,
            });

        if (anchor) {
          syncSummaryMetadata(anchor, normalizedSeed);
          registerSummaryRow(
            anchor,
            rowsByCompanyIdKey,
            rowsByTinKey,
            rowsByCompanyKey,
          );
          registerSummaryAnchor(
            anchor,
            anchorRowsByCompanyIdKey,
            anchorRowsByTinKey,
            anchorRowsByCompanyKey,
          );
          return anchor;
        }

        const row = createSummaryRow(
          typeof normalizedSeed.id === "number"
            ? normalizedSeed.id
            : syntheticId--,
          normalizedSeed,
        );
        summaryRows.push(row);
        registerSummaryRow(
          row,
          rowsByCompanyIdKey,
          rowsByTinKey,
          rowsByCompanyKey,
        );
        registerSummaryAnchor(
          row,
          anchorRowsByCompanyIdKey,
          anchorRowsByTinKey,
          anchorRowsByCompanyKey,
        );
        return row;
      };

      for (const plan of planResult.rows) {
        const year = Number(plan.year) || resolveSummaryYear(plan.created_at);
        // company_name may be null for portal-submitted plans (the portal form
        // only sends companyId/tin — not the name string). Fall back to the
        // masterById / masterByTin lookup so these rows are never skipped.
        let company = String(plan.company_name || "").trim();
        if (!company) {
          const cid = Number(plan.company_id);
          const tinKey = normalizeQuotaLookupValue(String(plan.tin || ""));
          const master =
            (cid > 0 ? masterById.get(cid) : undefined) ??
            (tinKey ? masterByTin.get(tinKey) : undefined);
          company = master?.nameLao ?? "";
        }
        const mineral = String(plan.mineral_type || "").trim();
        if (!company || !mineral) continue;

        const row = ensureRow({
          id: Number(plan.id) || undefined,
          year,
          companyId: Number(plan.company_id) || undefined,
          tin: String(plan.tin || ""),
          company,
          companyEn: company,
          mineral,
          mineralEn: mineral,
          concession: String(plan.concession_area || ""),
          agreementNo: String(plan.agreement_no || ""),
          agreementDate: String(plan.agreement_date || ""),
          certNo: String(plan.cert_no || ""),
          certDate: String(plan.cert_date || ""),
          unit: String(plan.unit || "ໂຕນ"),
          note: String(plan.note || ""),
          source: "plan",
          concessionProjectId: Number(plan.concession_project_id) || null,
          approvedDate: String(plan.cert_date || plan.agreement_date || ""),
          approvedBy:
            plan.cert_no || plan.cert_date ? "API / DB" : "Pending",
          // Surface created_at / updated_at directly so the frontend's
          // "ອັບເດດຫຼ້າສຸດ" column has a real timestamp to render.
          // Previously only `_sortTimestamp` was emitted (an internal
          // numeric for sorting) — the UI couldn't show date/time
          // because none of {updatedAt, updated_at, createdAt,
          // created_at} were on the row. Falls back to cert_date /
          // agreement_date when the plan has neither (legacy seeded
          // rows from before created_at was tracked).
          createdAt: plan.created_at
            ? new Date(plan.created_at).toISOString()
            : plan.cert_date
              ? new Date(plan.cert_date).toISOString()
              : plan.agreement_date
                ? new Date(plan.agreement_date).toISOString()
                : null,
          updatedAt: plan.updated_at
            ? new Date(plan.updated_at).toISOString()
            : plan.created_at
              ? new Date(plan.created_at).toISOString()
              : null,
          _sortTimestamp:
            Date.parse(String(plan.created_at || plan.cert_date || "")) || 0,
        });

        // Multiple plan rows can merge into a single summary row
        // (same company + mineral + year). Roll up the LATEST
        // updated_at across all of them so the UI surfaces the most
        // recent edit, not just the first plan we encountered.
        const planUpdatedIso = plan.updated_at
          ? new Date(plan.updated_at).toISOString()
          : null;
        if (
          planUpdatedIso &&
          (!row.updatedAt || planUpdatedIso > row.updatedAt)
        ) {
          row.updatedAt = planUpdatedIso;
        }

        row.annual += parseCalcQuantityValue(plan.plan_amount);
        row.certNo = row.certNo || String(plan.cert_no || "");
        row.certDate = row.certDate || String(plan.cert_date || "");
        row.approval = row.certNo || row.certDate ? "approved" : "pending";
        row.approvedBy =
          row.certNo || row.certDate ? "API / DB" : "Pending";
        row.approvedDate =
          row.approvedDate ||
          String(plan.cert_date || plan.agreement_date || "");

        // ── Lineage fields ────────────────────────────────────────
        if (plan.source_year != null) {
          row.sourceYear = Number(plan.source_year);
        } else if (row.sourceYear == null) {
          row.sourceYear = Number(plan.year) || row.year;
        }
        if (plan.parent_quota_id != null && row.parentQuotaId == null) {
          row.parentQuotaId = Number(plan.parent_quota_id);
        }
        if (plan.half && !row.half) row.half = String(plan.half);
        if (plan.status && !row.planStatus) {
          row.planStatus = String(plan.status);
        }
        if (plan.quantity_consumed != null) {
          row.quantityConsumed =
            (row.quantityConsumed ?? 0) +
            parseCalcQuantityValue(plan.quantity_consumed);
        }
        if (plan.quantity_remaining != null) {
          row.quantityRemaining =
            (row.quantityRemaining ?? 0) +
            parseCalcQuantityValue(plan.quantity_remaining);
        }
        registerSummaryAnchor(
          row,
          anchorRowsByCompanyIdKey,
          anchorRowsByTinKey,
          anchorRowsByCompanyKey,
        );
      }

      for (const sale of salesResult.rows) {
        const year = Number(sale.year) || resolveSummaryYear(sale.created_at);
        const company = String(sale.company_name || "").trim();
        const mineral = String(sale.mineral_type || "").trim();
        if (!company || !mineral) continue;

        const totalQty =
          parseCalcQuantityValue(sale.qty_total) ||
          parseCalcQuantityValue(sale.qty_export) +
          parseCalcQuantityValue(sale.qty_domestic);

        const row = ensureRow({
          year,
          companyId: Number(sale.company_id) || undefined,
          tin: String(sale.tin || ""),
          company,
          companyEn: company,
          mineral,
          mineralEn: mineral,
          concession: String(sale.concession_area || ""),
          unit: String(sale.unit || "ໂຕນ"),
          concessionProjectId: Number(sale.concession_project_id) || null,
          _sortTimestamp:
            Date.parse(String(sale.created_at || sale.decision_date || "")) || 0,
        });

        const meta = parseQuotaSalesPlanMeta(sale.remark);
        if (meta) {
          if (meta.status !== "rejected") {
            row.salesPlanQty += totalQty;
            registerSummaryAnchor(
              row,
              anchorRowsByCompanyIdKey,
              anchorRowsByTinKey,
              anchorRowsByCompanyKey,
            );
          }
          continue;
        }

        if (isQuotaSaleUsageRecord(sale)) {
          row.used += totalQty;
          continue;
        }

        row.salesPlanQty += totalQty;
        registerSummaryAnchor(
          row,
          anchorRowsByCompanyIdKey,
          anchorRowsByTinKey,
          anchorRowsByCompanyKey,
        );
      }

      for (const calc of calculationResult.rows) {
        if (!shouldIncludeQuotaCandidate(calc.status)) continue;

        const items = parseCalcItems(calc.items);
        const company = String(calc.company || "").trim();
        const mineral = String(
          calc.mineral || items[0]?.mineralType || "",
        ).trim();
        const qty =
          parseCalcQuantityValue(calc.quantity) ||
          parseCalcQuantityValue(items[0]?.quantity);
        if (!company || !mineral) continue;

        const row = ensureRow({
          year: getCalcYear(calc),
          companyId: Number(calc.company_id) || undefined,
          tin: String(calc.company_tin || ""),
          company,
          companyEn: String(calc.company_name_en || company),
          mineral,
          mineralEn: mineral,
          concession: String(
            items[0]?.contractNumber || calc.document_number || "",
          ),
          unit:
            items[0]?.quantityUnit === "gram"
              ? "ກຼາມ"
              : String(items[0]?.quantityUnit || "ໂຕນ"),
          note: `Discovered from ${calc.id} but no quota plan found yet`,
          source: "calculation",
          sourceRef: String(calc.id || ""),
          concessionProjectId: Number(calc.concession_project_id) || null,
          _sortTimestamp: Date.parse(String(calc.created_at || "")) || 0,
        });

        if (shouldCountCalculationDeclaration(calc.status) && qty > 0) {
          row.declaration += qty;
        }
      }

      for (const declaration of declarationResult.rows) {
        const status = String(declaration.status || "").trim().toLowerCase();
        if (status === "cancelled") continue;

        const company = String(declaration.company_name || "").trim();
        const mineral = String(declaration.mineral_type || "").trim();
        const qty = parseCalcQuantityValue(declaration.volume);
        if (!company || !mineral || qty <= 0) continue;

        const declYear = resolveSummaryYear(
          declaration.sale_date || declaration.created_at,
        );
        const declCompanyId = Number(declaration.company_id) || null;
        const declSeed = {
          year: declYear,
          companyId: declCompanyId,
          company,
          companyEn: company,
          mineral,
          mineralEn: mineral,
          source: "declaration" as const,
          sourceRef: declaration.id ? String(declaration.id) : undefined,
          concessionProjectId:
            Number(declaration.concession_project_id) || null,
          _sortTimestamp:
            Date.parse(
              String(declaration.sale_date || declaration.created_at || ""),
            ) || 0,
        };
        const canonical = canonicalizeSummarySeed(
          masterByTin,
          masterByName,
          declSeed,
        );
        // Year-strict lookup: declarations must land in the row for the
        // year they were recorded. Skipping ensureRow's cross-year anchor
        // fallback so a 2027 sale doesn't get merged into a 2025 plan row.
        let row = findSummaryRow(
          rowsByCompanyIdKey,
          rowsByTinKey,
          rowsByCompanyKey,
          {
            companyId: canonical.companyId ?? null,
            year: canonical.year,
            tin: canonical.tin,
            company: canonical.company,
            mineral: canonical.mineral,
          },
        );
        if (!row) {
          row = createSummaryRow(syntheticId--, canonical);
          summaryRows.push(row);
          registerSummaryRow(
            row,
            rowsByCompanyIdKey,
            rowsByTinKey,
            rowsByCompanyKey,
          );
        }

        appendConcessionProjectId(row, canonical.concessionProjectId);
        row.declaration += qty;
      }

      // Map calc.id → calculation_year so permits inherit their linked
      // calc's PERIOD year (not the permit's request_date year). This
      // mirrors the declaration-year alignment: a permit issued in 2026
      // against a 2025-period calc must aggregate into the 2025 plan row
      // on /quota-management, otherwise the ເຄື່ອນຍ້າຍ column stays 0 on
      // the plan row even though the calc is approved.
      const calcPlanYearById = new Map<string, number>();
      for (const calc of calculationResult.rows) {
        const cy = Number(calc.calculation_year);
        if (Number.isFinite(cy) && cy > 0) {
          calcPlanYearById.set(String(calc.id), cy);
        }
      }

      // ເຄື່ອນຍ້າຍ (transport) = ACTUAL per-truck movement, not permit intent.
      // Sum the declared_weight of APPROVED transport manifests (one row per
      // truck). A manifest whose ໃບກຳກັບ is approved means that truck is
      // dispatched/moving; pending_review/rejected/cancelled don't count.
      // This replaces the old permit.qty source so a permit only shows tonnage
      // once real ໃບກຳກັບ are issued for it (final-workflow §5–6, per-truck).
      for (const manifest of manifestResult.rows) {
        if (String(manifest.approval_status ?? "") !== "approved") continue;
        if (
          ["cancelled", "rejected"].includes(String(manifest.status ?? ""))
        )
          continue;

        const company = String(manifest.company || "").trim();
        const mineral = String(manifest.mineral || "").trim();
        const qty = parseCalcQuantityValue(manifest.declared_weight);
        if (!company || !mineral || qty <= 0) continue;

        const linkedPlanYear = calcPlanYearById.get(
          String(manifest.calculation_id ?? ""),
        );
        const fallbackYear = resolveSummaryYear(manifest.created_at);
        const manifestSeed = {
          year: linkedPlanYear || fallbackYear,
          companyId: Number(manifest.company_id) || null,
          tin: "",
          company,
          companyEn: company,
          mineral,
          mineralEn: mineral,
          concession: "",
          unit: "ໂຕນ",
          source: "permit" as const,
          sourceRef: String(manifest.id || ""),
          concessionProjectId: Number(manifest.concession_project_id) || null,
          _sortTimestamp: Date.parse(String(manifest.created_at || "")) || 0,
        };
        const canonical = canonicalizeSummarySeed(
          masterByTin,
          masterByName,
          manifestSeed,
        );
        // P1#10: year-strict, mirroring the declaration loop. A manifest must
        // land on the plan row for ITS OWN year — never get routed through
        // ensureRow's yearless anchor fallback, which made a 2025 truck inflate
        // the 2026 plan row's ເຄື່ອນຍ້າຍ.
        let row = findSummaryRow(
          rowsByCompanyIdKey,
          rowsByTinKey,
          rowsByCompanyKey,
          {
            companyId: canonical.companyId ?? null,
            year: canonical.year,
            tin: canonical.tin,
            company: canonical.company,
            mineral: canonical.mineral,
          },
        );
        if (!row) {
          row = createSummaryRow(syntheticId--, canonical);
          summaryRows.push(row);
          registerSummaryRow(
            row,
            rowsByCompanyIdKey,
            rowsByTinKey,
            rowsByCompanyKey,
          );
        }

        appendConcessionProjectId(row, canonical.concessionProjectId);
        row.transport += qty;
      }

      const data = summaryRows
        .map((row) => {
          const annual = Math.round(row.annual);
          const salesPlanQty = Math.round(row.salesPlanQty);
          const declaration = Math.round(row.declaration);
          const transport = Math.round(row.transport);
          const used = Math.round(row.used);
          // ຄົງເຫຼືອ = remaining sales-plan capacity. GAP7: clamp so it never
          // goes negative, and a company with NO sales plan (salesPlanQty=0)
          // reports 0 remaining instead of −declaration (the old nonsensical
          // value). Over-sale is surfaced by the utilization ≥100% warning, not
          // a negative remaining.
          //
          // P1#4 (KNOWN DATA-QUALITY LIMITATION): `declaration` is a raw sum of
          // source volumes WITHOUT unit conversion. We deliberately do NOT
          // normalize by qty_unit/declaration.unit because that column is dirty
          // in real data (gram/oz labels sit on tonnes-scale values), so a
          // code-side conversion would corrupt more than it fixes (see the
          // reverted toTons work). `remaining` is therefore only meaningful when
          // a company's contributing rows share one real unit. The durable fix
          // is to capture the unit via a dropdown (stored code) at data entry —
          // not a heuristic here. See docs/mts-bug-hunt-2026-06-28.md [4].
          const remaining =
            salesPlanQty > 0 ? Math.max(0, salesPlanQty - declaration) : 0;
          const approval =
            row.certNo || row.certDate ? "approved" : "pending";
          const approvedBy =
            approval === "approved"
              ? row.approvedBy || "API / DB"
              : annual > 0
                ? "Pending"
                : "Pending quota plan";

          return {
            id: row.id,
            year: row.year,
            companyId: row.companyId ?? null,
            tin: row.tin,
            company: row.company,
            companyEn: row.companyEn || row.company,
            mineral: row.mineral,
            mineralEn: row.mineralEn || row.mineral,
            concession: row.concession,
            agreementNo: row.agreementNo,
            agreementDate: row.agreementDate,
            certNo: row.certNo,
            certDate: row.certDate,
            unit: row.unit || "ໂຕນ",
            annual,
            salesPlanQty,
            declaration,
            transport,
            used,
            remaining,
            approval,
            approvedBy,
            approvedDate: row.approvedDate,
            q: [annual * 0.25, annual * 0.25, annual * 0.25, annual * 0.25] as [
              number,
              number,
              number,
              number,
            ],
            note: row.note,
            source: row.source,
            sourceRef: row.sourceRef,
            concessionProjectId: row.concessionProjectId ?? null,
            concessionProjectIds: row.concessionProjectIds ?? [],
            // Lineage fields — used by /quota-management UI to render
            // "Carryover" badge + show quota source year.
            sourceYear: row.sourceYear ?? row.year ?? null,
            parentQuotaId: row.parentQuotaId ?? null,
            half: row.half ?? null,
            planStatus: row.planStatus ?? null,
            // P3#24: two DISTINCT remaining figures are emitted on purpose —
            // keep them semantically separate, do not conflate in the UI:
            //  • `remaining`         = sales-plan capacity left this period
            //                          (salesPlanQty − declaration; computed above).
            //  • `quantityRemaining` = quota_plans.quantity_remaining, the
            //                          quota_sales-backed ledger balance.
            // They legitimately differ (different inputs); render the one that
            // matches the column's heading rather than treating either as "the"
            // remaining.
            quantityConsumed: Math.round(row.quantityConsumed ?? used),
            quantityRemaining: Math.round(row.quantityRemaining ?? remaining),
            isCarryover:
              row.sourceYear != null && row.sourceYear < row.year,
            _sortTimestamp: row._sortTimestamp,
          };
        })
        .sort((a, b) => {
          const aHasPlan = a.annual > 0 ? 1 : 0;
          const bHasPlan = b.annual > 0 ? 1 : 0;
          if (aHasPlan !== bHasPlan) return bHasPlan - aHasPlan;
          if (a.approval !== b.approval) {
            return a.approval === "approved" ? -1 : 1;
          }
          if (a.year !== b.year) return b.year - a.year;
          if (a._sortTimestamp !== b._sortTimestamp) {
            return b._sortTimestamp - a._sortTimestamp;
          }
          return (
            a.company.localeCompare(b.company) ||
            a.mineral.localeCompare(b.mineral)
          );
        })
        .map(({ _sortTimestamp, ...row }) => row);

      return res.json({ status: "ok", count: data.length, data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  // For every approved calculation, ensure matching sales_declarations
  // rows exist (one per mineral group in calc.items). Idempotent:
  // skipped when a row with the same shipment_id is already present.
  // Picks up calcs that were approved BEFORE the live /complete handler
  // began auto-recording declarations.
  private static async backfillApprovedCalculationDeclarations() {
    await QuotasController.ensureQuotaCompanySchema();
    const { rows: calcRows } = await pool.query(
      `SELECT id, company_id, company, company_tin, mineral, quantity, items,
              created_at, document_number, calculation_year, calculation_quarter,
              grand_total_numeric
         FROM calculations
        WHERE status = 'approved'
        ORDER BY created_at DESC`,
    );

    for (const calc of calcRows) {
      const items = parseCalcItems(calc.items);
      const company = String(calc.company || "").trim();
      const companyId = Number(calc.company_id) || null;
      const groups = QuotasController.buildDeclarationGroups(calc, items);

      if ((!company && !companyId) || groups.length === 0) {
        continue;
      }

      // Pin the declaration to the calc's PERIOD year (calculation_year)
      // so it aggregates against the correct quota_plan row on the
      // /quota-management Annual Quota tab. Without this, a calc whose
      // plan is for 2025 but is approved in 2026 lands its declaration in
      // a 2026 bucket — visually "lost" from the 2025 plan row. We keep
      // the calc's created_at month/day for audit so admins can still
      // tell roughly when the sale was recorded.
      const planYear = Number(calc.calculation_year);
      const baseDate = calc.created_at
        ? new Date(calc.created_at)
        : new Date();
      const saleDate =
        Number.isFinite(planYear) && planYear > 0
          ? new Date(
            Date.UTC(
              planYear,
              baseDate.getUTCMonth(),
              baseDate.getUTCDate(),
              baseDate.getUTCHours(),
              baseDate.getUTCMinutes(),
              baseDate.getUTCSeconds(),
            ),
          )
          : baseDate;
      const targetYear = saleDate.getUTCFullYear();
      const calcId = String(calc.id || "").replace(/^#/, "").trim();
      if (!calcId) continue;

      const tin = String(calc.company_tin || "").trim();
      const companyRef = await QuotasController.resolveCompanyReference({
        companyId,
        tin,
        companyName: company,
      });
      // sales_declarations.company_id has a FK to companies(id), so falling
      // back to the calc's own company_id is unsafe whenever the master
      // table has been rebuilt (e.g. after clean_and_reload.py — the
      // calc still carries a defunct id). When the reference cannot be
      // resolved against the current companies table, skip the backfill
      // for this calc rather than triggering a FK violation that crashes
      // the whole getSummary endpoint.
      const resolvedCompanyId = companyRef.companyId;
      if (!resolvedCompanyId) continue;

      // Retire the legacy unsplit row when this calc has multiple
      // mineral groups — that row carried the calc.quantity *sum*
      // (cross-mineral) and is replaced by per-mineral rows below.
      if (groups.length > 1) {
        await pool.query(
          `DELETE FROM sales_declarations WHERE shipment_id = $1`,
          [`CALC-${calcId}`],
        );
      }

      for (const g of groups) {
        const shipmentId = `CALC-${calcId}${g.suffix}`;
        const { rows: existingRows } = await pool.query(
          `SELECT id, sale_date FROM sales_declarations WHERE shipment_id = $1 LIMIT 1`,
          [shipmentId],
        );

        if (existingRows.length > 0) {
          // Sync sale_date if a prior backfill stamped it with the
          // wrong year (e.g. an interim version that used
          // calculation_year).
          const existingYear =
            existingRows[0].sale_date instanceof Date
              ? existingRows[0].sale_date.getUTCFullYear()
              : Number(String(existingRows[0].sale_date ?? "").slice(0, 4));
          if (existingYear !== targetYear) {
            await pool.query(
              `UPDATE sales_declarations SET sale_date = $1 WHERE id = $2`,
              [saleDate, existingRows[0].id],
            );
          }
          continue;
        }

        await pool.query(
          `INSERT INTO sales_declarations
            (company_id, mineral_type, volume, price, total_value, shipment_id, sale_date, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (shipment_id) WHERE shipment_id LIKE 'CALC-%' DO NOTHING`,
          [
            resolvedCompanyId,
            g.mineral,
            String(g.qty),
            String(g.price),
            String(g.totalValue),
            shipmentId,
            saleDate,
            "pending_tax",
          ],
        );
      }
    }
  }

  // Mirrors buildDeclarationGroups in routes/calculations.ts. Aggregates
  // calc.items by normalized mineral so each mineral gets its own row.
  // Single-mineral output keeps suffix "" so the resulting shipment_id
  // stays stable with rows inserted before multi-item handling.
  private static buildDeclarationGroups(
    calc: any,
    items: Array<Record<string, unknown>>,
  ): Array<{
    mineral: string;
    qty: number;
    price: number;
    totalValue: number;
    suffix: string;
  }> {
    if (items.length === 0) {
      const mineral = String(calc.mineral || "").trim();
      const qty = parseCalcQuantityValue(calc.quantity);
      if (!mineral || qty <= 0) return [];
      const totalValue = Number(calc.grand_total_numeric ?? 0) || 0;
      return [{ mineral, qty, price: 0, totalValue, suffix: "" }];
    }

    const groups = new Map<
      string,
      { mineral: string; qty: number; price: number; totalValue: number }
    >();
    for (const it of items) {
      const mineral = String(
        (it.mineralLabel as string) || (it.mineralType as string) || "",
      )
        .replace(/\s*\+\d+\s*$/u, "")
        .trim();
      const qty = parseCalcQuantityValue(it.quantity);
      if (!mineral || qty <= 0) continue;
      const itemPrice = Number(it.marketPrice ?? it.unitPrice ?? 0) || 0;
      const itemTotal =
        Number(it.totalValue ?? 0) || (itemPrice > 0 ? itemPrice * qty : 0);
      const existing = groups.get(mineral);
      if (existing) {
        existing.qty += qty;
        existing.totalValue += itemTotal;
      } else {
        groups.set(mineral, {
          mineral,
          qty,
          price: itemPrice,
          totalValue: itemTotal,
        });
      }
    }

    const list = Array.from(groups.values()).map((g) => ({ ...g, suffix: "" }));
    if (list.length <= 1) return list;
    return list.map((g, idx) => ({ ...g, suffix: `:${idx}` }));
  }

  static async getPlans(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const base = QuotasController.parseParams(req);
      const pagination = parsePagination(req, {
        sortable: QUOTA_PLAN_SORTABLE,
        defaultSort: "createdAt",
        defaultOrder: "desc",
      });

      // Company scoping — company roles can ONLY see their own company. For
      // government/officer callers we also honor an explicit companyId filter,
      // which the portal shadcn shell uses while MTS_SCOPE_BY_COMPANY is off.
      let scopedCompanyId: number | undefined = req.query.companyId
        ? Number(req.query.companyId)
        : undefined;
      if (scopedCompanyId !== undefined && !Number.isFinite(scopedCompanyId)) {
        scopedCompanyId = undefined;
      }
      if (req.user && shouldForceOwnCompany(req.user.role)) {
        const company = await resolveCompanyForUser(req.user.id);
        if (!company) {
          return res.status(400).json({
            error: "User is not linked to a company",
            code: "COMPANY_NOT_RESOLVED",
          });
        }
        scopedCompanyId = company.id;
      }

      const { data, pagination: meta } = await QuotasDbService.listPlans({
        ...pagination,
        year: base.year,
        tin: base.tin,
        search: pagination.search ?? base.search,
        approvalStatus: base.approvalStatus,
        companyId: scopedCompanyId,
      });
      return res.json(okPaginated(data, meta));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async getSales(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const base = QuotasController.parseParams(req);
      const pagination = parsePagination(req, {
        sortable: QUOTA_SALE_SORTABLE,
        defaultSort: "year",
        defaultOrder: "desc",
      });

      // Company scoping for non-government callers (same rules as getPlans).
      // Government/officer callers may pass ?companyId= for portal-scoped
      // reads during test-mode deployments.
      let scopedCompanyId: number | undefined = req.query.companyId
        ? Number(req.query.companyId)
        : undefined;
      if (scopedCompanyId !== undefined && !Number.isFinite(scopedCompanyId)) {
        scopedCompanyId = undefined;
      }
      if (req.user && !isGovernmentRole(req.user.role)) {
        const company = await resolveCompanyForUser(req.user.id);
        if (!company) {
          return res.status(400).json({
            error: "User is not linked to a company",
            code: "COMPANY_NOT_RESOLVED",
          });
        }
        scopedCompanyId = company.id;
      }

      const { data, pagination: meta } = await QuotasDbService.listSales({
        ...pagination,
        year: base.year,
        tin: base.tin,
        search: pagination.search ?? base.search,
        approvalStatus: base.approvalStatus,
        companyId: scopedCompanyId,
      });
      return res.json(okPaginated(data, meta));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async createPlan(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const payload = await QuotasController.normalizePlanPayload(req.body);
      await QuotasController.validateConcessionForQuota(
        (payload as any).concessionProjectId ??
          (payload as any).concession_project_id,
        (payload as any).mineralType,
      );
      const data = await QuotasDbService.createPlan(payload);
      return res.json({ status: "ok", data });
    } catch (err: any) {
      if (QuotasController.isConcessionGateError(err)) {
        return res.status(409).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err.message });
    }
  }

  static async updatePlan(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const id = QuotasController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
      const existing = await db
        .select()
        .from(quotaPlansTable)
        .where(eq(quotaPlansTable.id, id));
      if (existing.length === 0) {
        return res.status(404).json({ error: "Not found" });
      }
      const payload = await QuotasController.normalizePlanPayload(
        req.body,
        existing[0],
      );
      await QuotasController.validateConcessionForQuota(
        (payload as any).concessionProjectId ??
          (payload as any).concession_project_id,
        (payload as any).mineralType,
      );
      const data = await QuotasDbService.updatePlan(id, payload);
      if (!data) return res.status(404).json({ error: "Not found" });
      return res.json({ status: "ok", data });
    } catch (err: any) {
      if (QuotasController.isConcessionGateError(err)) {
        return res.status(409).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Delete a quota_plans row by id. Cascades the linked quota_sales
   * rows so the foreign-key constraint doesn't bite. Returns the
   * deleted record so the frontend can confirm the action.
   */
  static async deletePlan(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const id = QuotasController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
      const data = await QuotasDbService.deletePlan(id);
      if (!data) return res.status(404).json({ error: "Not found" });
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async createSale(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const payload = await QuotasController.normalizeSalePayload(req.body);

      // Inherit the concession project from the parent quota plan (Phase 4) so
      // the sale carries the same lineage as its plan.
      const parentPlanId =
        (payload as any).quotaPlanId ?? (payload as any).quota_plan_id ?? null;
      if (parentPlanId && !(payload as any).concessionProjectId) {
        try {
          const pr = await pool.query(
            `SELECT concession_project_id FROM quota_plans WHERE id = $1`,
            [parentPlanId],
          );
          if (pr.rows[0]?.concession_project_id != null) {
            (payload as any).concessionProjectId =
              pr.rows[0].concession_project_id;
          }
        } catch {
          /* best-effort lineage inheritance */
        }
      }

      // Validate qty_total ≤ remaining if a parent quota plan is set.
      const qtyTotal =
        Number(payload.qtyTotal) ||
        (Number(payload.qtyExport) || 0) +
        (Number(payload.qtyDomestic) || 0);
      try {
        await QuotasController.validateQuotaCapacity(
          payload.quotaPlanId ?? payload.quota_plan_id ?? null,
          qtyTotal,
        );
      } catch (capErr: any) {
        if (capErr?.code === "QUOTA_OVERFLOW") {
          return res.status(409).json({
            error: capErr.message,
            code: "QUOTA_OVERFLOW",
            remaining: capErr.remaining,
          });
        }
        throw capErr;
      }

      const data = await QuotasDbService.createSale(payload);
      const planId =
        (data as any)?.quotaPlanId ??
        (data as any)?.quota_plan_id ??
        payload.quotaPlanId ??
        null;
      if (planId) {
        await QuotasController.refreshPlanBalance(planId);
        await QuotasController.logQuotaConsumption({
          quotaPlanId: planId,
          quotaSaleId: (data as any)?.id ?? null,
          action: "sale_allocate",
          quantity: qtyTotal,
          note: `Allocated via quota_sales.id=${(data as any)?.id ?? "?"}`,
        });
      }
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async updateSale(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const id = QuotasController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
      const existing = await db
        .select()
        .from(quotaSalesTable)
        .where(eq(quotaSalesTable.id, id));
      if (existing.length === 0) {
        return res.status(404).json({ error: "Not found" });
      }
      const payload = await QuotasController.normalizeSalePayload(
        req.body,
        existing[0],
      );

      // Validate updated qty_total against parent quota plan capacity
      // (excluding the row being updated from "used").
      const qtyTotal =
        Number(payload.qtyTotal) ||
        (Number(payload.qtyExport) || 0) +
        (Number(payload.qtyDomestic) || 0);
      const planId =
        payload.quotaPlanId ??
        (existing[0] as any)?.quotaPlanId ??
        (existing[0] as any)?.quota_plan_id ??
        null;
      try {
        await QuotasController.validateQuotaCapacity(planId, qtyTotal, id);
      } catch (capErr: any) {
        if (capErr?.code === "QUOTA_OVERFLOW") {
          return res.status(409).json({
            error: capErr.message,
            code: "QUOTA_OVERFLOW",
            remaining: capErr.remaining,
          });
        }
        throw capErr;
      }

      const data = await QuotasDbService.updateSale(id, payload);
      if (!data) return res.status(404).json({ error: "Not found" });
      if (planId) {
        await QuotasController.refreshPlanBalance(planId);
        await QuotasController.logQuotaConsumption({
          quotaPlanId: planId,
          quotaSaleId: id,
          action: "manual_adjust",
          quantity: qtyTotal,
          note: `Updated quota_sales.id=${id} qty_total=${qtyTotal}`,
        });
      }
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async deleteSale(req: Request, res: Response) {
    try {
      const id = QuotasController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

      // Capture parent plan id BEFORE delete so we can refresh after.
      const before = await db
        .select()
        .from(quotaSalesTable)
        .where(eq(quotaSalesTable.id, id));

      // A company caller may only delete its OWN quota-sales row — treat a
      // cross-company id as not-found (don't leak existence).
      if (req.user && shouldForceOwnCompany(req.user.role)) {
        const own = await resolveCompanyForUser(req.user.id);
        const rowCompanyId = Number((before[0] as any)?.companyId);
        if (!own || !before.length || rowCompanyId !== own.id) {
          return res.status(404).json({ error: "Not found" });
        }
      }

      const planId = (before[0] as any)?.quotaPlanId ?? null;
      const reverseQty = Number((before[0] as any)?.qtyTotal) || 0;

      const data = await QuotasDbService.deleteSale(id);
      if (!data) return res.status(404).json({ error: "Not found" });

      if (planId) {
        await QuotasController.refreshPlanBalance(planId);
        await QuotasController.logQuotaConsumption({
          quotaPlanId: planId,
          quotaSaleId: null,
          action: "sale_reverse",
          quantity: -reverseQty,
          note: `Deleted quota_sales.id=${id}`,
        });
      }
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /** Legacy /quotas endpoint — now reads from DB (quota_plans joined with quota_sales) */
  static async getQuotas(req: Request, res: Response) {
    try {
      await QuotasController.ensureQuotaCompanySchema();
      const { rows: plans } = await pool.query(`SELECT * FROM quota_plans`);
      const { rows: sales } = await pool.query(`SELECT * FROM quota_sales`);

      // Build a legacy-compatible response from plans + sales
      const result = plans.map((plan) => {
        const planSales = sales.filter(
          (s) =>
            ((plan.company_id && s.company_id === plan.company_id) ||
              (s.tin === plan.tin &&
                s.company_name === plan.company_name)) &&
            s.mineral_type === plan.mineral_type,
        );
        const used = planSales.reduce(
          (sum, s) =>
            sum + (Number(s.qty_export) || 0) + (Number(s.qty_domestic) || 0),
          0,
        );
        return {
          id: `Q${plan.id}`,
          company: plan.company_name,
          companyEn: plan.company_name,
          mineral: plan.mineral_type || "",
          mineralEn: plan.mineral_type || "",
          concession: plan.concession_area || "",
          annual: Number(plan.plan_amount) || 0,
          used,
          transported: 0,
          unit: plan.unit || "ກຼາມ",
          approval: "approved" as const,
        };
      });

      return res.json(result);
    } catch (error: any) {
      console.error("Failed to load quotas from DB:", error);
      return res.status(500).json({ error: "Failed to load quotas" });
    }
  }

  static async deductQuota(req: Request, res: Response) {
    const id = QuotasController.parseStringParam(req.params.id);
    const { qty } = req.body;

    const qtyNumeric = parseFloat(qty);
    if (isNaN(qtyNumeric)) {
      return res.status(400).json({ error: "Invalid quantity provided" });
    }

    try {
      await QuotasController.ensureQuotaCompanySchema();
      // Parse the numeric ID from the legacy format "Q123"
      const numericId = parseInt(id.replace(/^Q/, ""), 10);
      if (isNaN(numericId)) {
        return res.status(400).json({ error: "Invalid quota ID" });
      }

      const { rows: planRows } = await pool.query(
        `SELECT * FROM quota_plans WHERE id = $1 LIMIT 1`,
        [numericId],
      );

      if (planRows.length === 0) {
        return res.status(404).json({ error: "Quota not found" });
      }

      const p = planRows[0];
      await pool.query(
        `INSERT INTO quota_sales
          (company_id, year, tin, seq_no, company_name, concession_area, mineral_type,
           decision_no, decision_date, qty_domestic, qty_total, remark)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          p.company_id || null,
          p.year,
          p.tin,
          p.seq_no,
          p.company_name,
          p.concession_area,
          // Defensive normalize — quota_plans is canonical today but if a
          // future import re-introduces a single-am or non-subscript-ลາ
          // variant, the deduct path keeps quota_sales clean.
          normalizeMineralLabel(p.mineral_type),
          `DEDUCT-${Date.now()}`,
          new Date().toISOString().split("T")[0],
          String(qtyNumeric),
          String(qtyNumeric),
          "Auto-deducted from e-permit",
        ],
      );

      // Return updated quota
      const result = {
        id: `Q${p.id}`,
        company: p.company_name,
        companyEn: p.company_name,
        mineral: p.mineral_type || "",
        mineralEn: p.mineral_type || "",
        concession: p.concession_area || "",
        annual: Number(p.plan_amount) || 0,
        used: qtyNumeric,
        transported: 0,
        unit: p.unit || "ກຼາມ",
        approval: "approved" as const,
      };

      return res.json({ success: true, quota: result });
    } catch (error: any) {
      console.error("Failed to deduct quota:", error);
      return res.status(500).json({ error: "Failed to deduct quota" });
    }
  }
}
