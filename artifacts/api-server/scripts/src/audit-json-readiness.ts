import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type JsonRow = Record<string, unknown>;

type FieldGroup = {
  label: string;
  aliases: string[];
};

type IssueLevel = "info" | "warn" | "error";

type Issue = {
  level: IssueLevel;
  message: string;
  penalty: number;
};

type ExtractedRows = {
  rows: JsonRow[];
  topLevelType: "array" | "object" | "unknown";
  topLevelBuckets: Record<string, number>;
};

type DatasetSpec = {
  file: string;
  domain: string;
  declaredTarget: string;
  extractRows: (data: unknown) => ExtractedRows;
  requiredFields: FieldGroup[];
  optionalFields: FieldGroup[];
  tinAliases?: string[];
  detectBestFitTarget?: (sampleKeys: Set<string>) => string;
  assessIssues?: (ctx: DatasetAssessmentContext) => Issue[];
};

type DatasetAssessmentContext = {
  spec: DatasetSpec;
  rows: JsonRow[];
  sampleKeys: Set<string>;
  declaredTarget: string;
  bestFitTarget: string;
  topLevelBuckets: Record<string, number>;
  tinCoveragePct: number | null;
  tinRowMatchPct: number | null;
  tinUniqueMatchPct: number | null;
  filenameYear: number | null;
  rowYears: Record<string, number>;
  duplicateFiles: string[];
};

type DatasetReport = {
  file: string;
  declaredTarget: string;
  bestFitTarget: string;
  domain: string;
  rows: number;
  topLevelType: ExtractedRows["topLevelType"];
  topLevelBuckets: Record<string, number>;
  rowYears: Record<string, number>;
  requiredFillPct: number;
  optionalFillPct: number;
  tinCoveragePct: number | null;
  tinRowMatchPct: number | null;
  tinUniqueMatchPct: number | null;
  technicalFitPct: number;
  status: "ready" | "cleanup" | "hold";
  issues: Issue[];
};

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDir, "../..");
const jsonDir = path.join(workspaceRoot, "data/json");
const schemaDir = path.join(workspaceRoot, "src/db/schema");

function isRow(value: unknown): value is JsonRow {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loadJson(file: string): unknown {
  const fullPath = path.join(jsonDir, file);
  return JSON.parse(fs.readFileSync(fullPath, "utf8")) as unknown;
}

function loadJsonFiles(): string[] {
  return fs
    .readdirSync(jsonDir)
    .filter((file) => file.endsWith(".json"))
    .sort((left, right) => left.localeCompare(right));
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  return true;
}

function getFirstValue(row: JsonRow, aliases: string[]): unknown {
  for (const alias of aliases) {
    const value = row[alias];
    if (hasValue(value)) return value;
  }
  return undefined;
}

function percent(value: number, total: number): number {
  if (total === 0) return 0;
  return (value / total) * 100;
}

function average(values: number[]): number {
  if (values.length === 0) return 100;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatPct(value: number | null): string {
  if (value === null) return "n/a";
  return `${round(value).toFixed(1)}%`;
}

function formatBuckets(buckets: Record<string, number>): string {
  const entries = Object.entries(buckets);
  if (entries.length === 0) return "-";
  return entries.map(([key, count]) => `${key}:${count}`).join(", ");
}

function truncate(value: string, length: number): string {
  if (value.length <= length) return value;
  return `${value.slice(0, Math.max(0, length - 1))}…`;
}

function arrayRowsExtractor(data: unknown): ExtractedRows {
  if (!Array.isArray(data)) {
    return { rows: [], topLevelType: "unknown", topLevelBuckets: {} };
  }

  return {
    rows: data.filter(isRow),
    topLevelType: "array",
    topLevelBuckets: {},
  };
}

function objectArrayPropertyExtractor(property: string): (data: unknown) => ExtractedRows {
  return (data: unknown) => {
    if (!isRow(data)) {
      return { rows: [], topLevelType: "unknown", topLevelBuckets: {} };
    }

    const propertyValue = data[property];
    if (!Array.isArray(propertyValue)) {
      return { rows: [], topLevelType: "object", topLevelBuckets: {} };
    }

    return {
      rows: propertyValue.filter(isRow),
      topLevelType: "object",
      topLevelBuckets: { [property]: propertyValue.length },
    };
  };
}

function keyedArrayObjectExtractor(data: unknown): ExtractedRows {
  if (!isRow(data)) {
    return { rows: [], topLevelType: "unknown", topLevelBuckets: {} };
  }

  const topLevelBuckets: Record<string, number> = {};
  const rows: JsonRow[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (!Array.isArray(value)) continue;
    topLevelBuckets[key] = value.length;
    rows.push(...value.filter(isRow));
  }

  return {
    rows,
    topLevelType: "object",
    topLevelBuckets,
  };
}

function collectSampleKeys(rows: JsonRow[]): Set<string> {
  const sampleKeys = new Set<string>();

  for (const row of rows.slice(0, 10)) {
    for (const key of Object.keys(row)) {
      sampleKeys.add(key);
    }
  }

  return sampleKeys;
}

function getRequiredFillPct(rows: JsonRow[], fieldGroups: FieldGroup[]): number {
  return round(
    average(
      fieldGroups.map((fieldGroup) =>
        percent(
          rows.filter((row) => hasValue(getFirstValue(row, fieldGroup.aliases))).length,
          rows.length,
        ),
      ),
    ),
  );
}

function normalizeTin(value: unknown): string {
  if (!hasValue(value)) return "";
  return String(value).trim();
}

function getFileHash(file: string): string {
  const buffer = fs.readFileSync(path.join(jsonDir, file));
  return crypto.createHash("md5").update(buffer).digest("hex");
}

function getFilenameYear(file: string): number | null {
  const match = file.match(/\d{4}/);
  if (!match) return null;
  return Number.parseInt(match[0], 10);
}

function getRowYears(rows: JsonRow[]): Record<string, number> {
  const buckets: Record<string, number> = {};

  for (const row of rows) {
    if (!hasValue(row.year)) continue;
    const year = String(row.year).trim();
    buckets[year] = (buckets[year] ?? 0) + 1;
  }

  return buckets;
}

function detectQuotaBestFitTarget(sampleKeys: Set<string>): string {
  if (sampleKeys.has("PlanAmount")) return "quota_plans";
  if (
    sampleKeys.has("qtaTotal") ||
    sampleKeys.has("qtaExport") ||
    sampleKeys.has("qtaDomestic")
  ) {
    return "quota_sales";
  }
  return "unknown";
}

function assessCompanies(ctx: DatasetAssessmentContext): Issue[] {
  const issues: Issue[] = [];
  const tinSet = new Map<string, number>();
  const richnessFields: FieldGroup[] = [
    { label: "registrationNo", aliases: ["registrationNo"] },
    { label: "province", aliases: ["province"] },
    { label: "district", aliases: ["district"] },
    { label: "village", aliases: ["village"] },
    { label: "repPhone", aliases: ["repPhone"] },
    { label: "investorName", aliases: ["investorName"] },
  ];

  for (const row of ctx.rows) {
    const tin = normalizeTin(row.tin);
    if (!tin) continue;
    tinSet.set(tin, (tinSet.get(tin) ?? 0) + 1);
  }

  const duplicateTinCount = Array.from(tinSet.values()).filter((count) => count > 1).length;
  const richnessPct = getRequiredFillPct(ctx.rows, richnessFields);

  if ((ctx.tinCoveragePct ?? 0) < 80) {
    issues.push({
      level: "warn",
      message: `TIN coverage is only ${formatPct(ctx.tinCoveragePct)}.`,
      penalty: 15,
    });
  }

  if (duplicateTinCount > 0) {
    issues.push({
      level: "warn",
      message: `Found ${duplicateTinCount} duplicate TIN values in company master.`,
      penalty: 15,
    });
  }

  if (richnessPct < 10) {
    issues.push({
      level: "error",
      message: "Company master is very sparse on business profile fields.",
      penalty: 25,
    });
  }

  return issues;
}

function assessQuota(ctx: DatasetAssessmentContext): Issue[] {
  const issues: Issue[] = [];

  if (ctx.bestFitTarget !== "unknown" && ctx.bestFitTarget !== ctx.declaredTarget) {
    issues.push({
      level: "error",
      message: `Filename/import target says ${ctx.declaredTarget}, but keys fit ${ctx.bestFitTarget}.`,
      penalty: 35,
    });
  }

  if ((ctx.tinCoveragePct ?? 0) === 0) {
    issues.push({
      level: "error",
      message: "TIN is missing in every row.",
      penalty: 35,
    });
  } else if ((ctx.tinCoveragePct ?? 0) < 80) {
    issues.push({
      level: "warn",
      message: `TIN coverage is only ${formatPct(ctx.tinCoveragePct)}.`,
      penalty: 15,
    });
  }

  if (ctx.filenameYear !== null && Object.keys(ctx.rowYears).length > 0) {
    const mismatchedRows = Object.entries(ctx.rowYears)
      .filter(([year]) => year !== String(ctx.filenameYear))
      .reduce((sum, [, count]) => sum + count, 0);

    if (mismatchedRows > 0) {
      issues.push({
        level: "warn",
        message: `${mismatchedRows}/${ctx.rows.length} rows do not match the year in the filename.`,
        penalty: 20,
      });
    }
  }

  return issues;
}

function assessRevenue(ctx: DatasetAssessmentContext): Issue[] {
  const issues: Issue[] = [];

  if (ctx.duplicateFiles.length > 1) {
    issues.push({
      level: "error",
      message: `File content is identical to ${ctx.duplicateFiles.filter((file) => file !== ctx.spec.file).join(", ")}.`,
      penalty: 30,
    });
  }

  if (ctx.rows.length < 10) {
    issues.push({
      level: "warn",
      message: `Dataset is very small (${ctx.rows.length} rows).`,
      penalty: 10,
    });
  }

  return issues;
}

function assessCustoms(ctx: DatasetAssessmentContext): Issue[] {
  const issues: Issue[] = [];

  if (ctx.rows.length === 0) {
    issues.push({
      level: "error",
      message: "No customs rows were found.",
      penalty: 50,
    });
  }

  return issues;
}

const datasetSpecs: DatasetSpec[] = [
  {
    file: "ຂໍ້ມູນບໍລິສັດ.json",
    domain: "companies",
    declaredTarget: "companies",
    extractRows: objectArrayPropertyExtractor("companies"),
    requiredFields: [
      { label: "nameLao", aliases: ["nameLao"] },
    ],
    optionalFields: [
      { label: "tin", aliases: ["tin"] },
      { label: "registrationNo", aliases: ["registrationNo"] },
      { label: "province", aliases: ["province"] },
      { label: "district", aliases: ["district"] },
      { label: "village", aliases: ["village"] },
      { label: "repPhone", aliases: ["repPhone"] },
      { label: "investorName", aliases: ["investorName"] },
    ],
    tinAliases: ["tin"],
    assessIssues: assessCompanies,
  },
  {
    file: "ໂຄງການສໍາປະທານ.json",
    domain: "concessions",
    declaredTarget: "concession_projects",
    extractRows: arrayRowsExtractor,
    requiredFields: [
      { label: "tin", aliases: ["tin"] },
      { label: "companyName", aliases: ["companyName"] },
    ],
    optionalFields: [
      { label: "businessType", aliases: ["businessType"] },
      { label: "activity", aliases: ["activity"] },
      { label: "mineralType", aliases: ["mineralType"] },
      { label: "province", aliases: ["province"] },
      { label: "district", aliases: ["district"] },
      { label: "latitude", aliases: ["latitude"] },
      { label: "longitude", aliases: ["longitude"] },
      { label: "signDate", aliases: ["signDate"] },
      { label: "endDate", aliases: ["endDate"] },
    ],
    tinAliases: ["tin"],
  },
  {
    file: "ການຈໍາໜ່າຍ2025.json",
    domain: "quotas",
    declaredTarget: "quota_sales",
    extractRows: arrayRowsExtractor,
    requiredFields: [
      { label: "companyName", aliases: ["companyName", "Company"] },
      { label: "sequence", aliases: ["no", "No"] },
      { label: "quantity", aliases: ["qtaTotal", "PlanAmount"] },
      { label: "unit", aliases: ["unit", "Unit"] },
    ],
    optionalFields: [
      { label: "tin", aliases: ["tin", "TIN"] },
      { label: "mineralType", aliases: ["mineralType", "Mineral"] },
      { label: "decisionOrAgreementNo", aliases: ["decisionNo", "AgreementNo"] },
      { label: "decisionOrAgreementDate", aliases: ["decisionDate", "AgreementDate"] },
    ],
    tinAliases: ["tin", "TIN"],
    detectBestFitTarget: detectQuotaBestFitTarget,
    assessIssues: assessQuota,
  },
  {
    file: "ການຈຳໜ່າຍ2026.json",
    domain: "quotas",
    declaredTarget: "quota_sales",
    extractRows: arrayRowsExtractor,
    requiredFields: [
      { label: "companyName", aliases: ["companyName", "Company"] },
      { label: "sequence", aliases: ["no", "No"] },
      { label: "quantity", aliases: ["qtaTotal", "PlanAmount"] },
      { label: "unit", aliases: ["unit", "Unit"] },
    ],
    optionalFields: [
      { label: "tin", aliases: ["tin", "TIN"] },
      { label: "mineralType", aliases: ["mineralType", "Mineral"] },
      { label: "decisionOrAgreementNo", aliases: ["decisionNo", "AgreementNo"] },
      { label: "decisionOrAgreementDate", aliases: ["decisionDate", "AgreementDate"] },
    ],
    tinAliases: ["tin", "TIN"],
    detectBestFitTarget: detectQuotaBestFitTarget,
    assessIssues: assessQuota,
  },
  {
    file: "ແຜນການຈຳໜ່າຍ2025.json",
    domain: "quotas",
    declaredTarget: "quota_plans",
    extractRows: arrayRowsExtractor,
    requiredFields: [
      { label: "companyName", aliases: ["companyName", "Company"] },
      { label: "sequence", aliases: ["no", "No"] },
      { label: "quantity", aliases: ["PlanAmount", "qtaTotal"] },
      { label: "unit", aliases: ["unit", "Unit"] },
    ],
    optionalFields: [
      { label: "tin", aliases: ["tin", "TIN"] },
      { label: "mineralType", aliases: ["mineralType", "Mineral"] },
      { label: "agreementOrDecisionNo", aliases: ["AgreementNo", "decisionNo"] },
      { label: "agreementOrDecisionDate", aliases: ["AgreementDate", "decisionDate"] },
    ],
    tinAliases: ["tin", "TIN"],
    detectBestFitTarget: detectQuotaBestFitTarget,
    assessIssues: assessQuota,
  },
  {
    file: "ແຜນການຈຳໜ່າຍ2026.json",
    domain: "quotas",
    declaredTarget: "quota_plans",
    extractRows: arrayRowsExtractor,
    requiredFields: [
      { label: "companyName", aliases: ["companyName", "Company"] },
      { label: "sequence", aliases: ["no", "No"] },
      { label: "quantity", aliases: ["PlanAmount", "qtaTotal"] },
      { label: "unit", aliases: ["unit", "Unit"] },
    ],
    optionalFields: [
      { label: "tin", aliases: ["tin", "TIN"] },
      { label: "mineralType", aliases: ["mineralType", "Mineral"] },
      { label: "agreementOrDecisionNo", aliases: ["AgreementNo", "decisionNo"] },
      { label: "agreementOrDecisionDate", aliases: ["AgreementDate", "decisionDate"] },
    ],
    tinAliases: ["tin", "TIN"],
    detectBestFitTarget: detectQuotaBestFitTarget,
    assessIssues: assessQuota,
  },
  {
    file: "ອາກອນ.json",
    domain: "revenue",
    declaredTarget: "gov_revenue_taxes",
    extractRows: keyedArrayObjectExtractor,
    requiredFields: [
      { label: "tin", aliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"] },
      { label: "amount", aliases: ["ຈຳນວນເງິນຈ່າຍ"] },
      { label: "categoryName", aliases: ["ຊື່ໝວດໝູ່ (Category Name)"] },
    ],
    optionalFields: [
      { label: "barcode", aliases: ["ບາໂຄດ"] },
      { label: "filingType", aliases: ["ປະເພດການຍື່ນອາກອນ"] },
      { label: "paymentDate", aliases: ["ວັນທີຈ່າຍອາກອນ"] },
      { label: "paymentRef", aliases: ["ເລກອ້າງອີງການຈ່າຍ"] },
      { label: "taxCode", aliases: ["ລະຫັດອາກອນ"] },
    ],
    tinAliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"],
    assessIssues: assessRevenue,
  },
  {
    file: "ຄ່າສໍາປະທານ.json",
    domain: "revenue",
    declaredTarget: "gov_revenue_concession_fees",
    extractRows: keyedArrayObjectExtractor,
    requiredFields: [
      { label: "tin", aliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"] },
      { label: "amount", aliases: ["ຈຳນວນເງິນຈ່າຍ"] },
      { label: "categoryName", aliases: ["ຊື່ໝວດໝູ່ (Category Name)"] },
    ],
    optionalFields: [
      { label: "barcode", aliases: ["ບາໂຄດ"] },
      { label: "filingType", aliases: ["ປະເພດການຍື່ນອາກອນ"] },
      { label: "paymentDate", aliases: ["ວັນທີຈ່າຍອາກອນ"] },
      { label: "paymentRef", aliases: ["ເລກອ້າງອີງການຈ່າຍ"] },
      { label: "taxCode", aliases: ["ລະຫັດອາກອນ"] },
    ],
    tinAliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"],
    assessIssues: assessRevenue,
  },
  {
    file: "ຄ່າຊັບພະຍາກອນ.json",
    domain: "revenue",
    declaredTarget: "gov_revenue_resources",
    extractRows: keyedArrayObjectExtractor,
    requiredFields: [
      { label: "tin", aliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"] },
      { label: "amount", aliases: ["ຈຳນວນເງິນຈ່າຍ"] },
      { label: "categoryName", aliases: ["ຊື່ໝວດໝູ່ (Category Name)"] },
    ],
    optionalFields: [
      { label: "barcode", aliases: ["ບາໂຄດ"] },
      { label: "paymentDate", aliases: ["ວັນທີຈ່າຍອາກອນ"] },
      { label: "paymentRef", aliases: ["ເລກອ້າງອີງການຈ່າຍ"] },
      { label: "taxCode", aliases: ["ລະຫັດອາກອນ"] },
    ],
    tinAliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"],
    assessIssues: assessRevenue,
  },
  {
    file: "ຄ່າປັບໃໜ ແລະ ລາຍຮັບອື່ນໆ.json",
    domain: "revenue",
    declaredTarget: "gov_revenue_fines",
    extractRows: keyedArrayObjectExtractor,
    requiredFields: [
      { label: "tin", aliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"] },
      { label: "amount", aliases: ["ຈຳນວນເງິນຈ່າຍ"] },
      { label: "categoryName", aliases: ["ຊື່ໝວດໝູ່ (Category Name)"] },
    ],
    optionalFields: [
      { label: "barcode", aliases: ["ບາໂຄດ"] },
      { label: "paymentDate", aliases: ["ວັນທີຈ່າຍອາກອນ"] },
      { label: "paymentRef", aliases: ["ເລກອ້າງອີງການຈ່າຍ"] },
      { label: "taxCode", aliases: ["ລະຫັດອາກອນ"] },
    ],
    tinAliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"],
    assessIssues: assessRevenue,
  },
  {
    file: "ຄ່າທໍານຽມ ແລະ ຄ່າບໍລິການ.json",
    domain: "revenue",
    declaredTarget: "gov_revenue_fees",
    extractRows: keyedArrayObjectExtractor,
    requiredFields: [
      { label: "tin", aliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"] },
      { label: "amount", aliases: ["ຈຳນວນເງິນຈ່າຍ"] },
    ],
    optionalFields: [
      { label: "categoryName", aliases: ["ຊື່ໝວດໝູ່ (Category Name)"] },
      { label: "barcode", aliases: ["ບາໂຄດ"] },
      { label: "paymentDate", aliases: ["ວັນທີຈ່າຍອາກອນ"] },
      { label: "paymentRef", aliases: ["ເລກອ້າງອີງການຈ່າຍ"] },
    ],
    tinAliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"],
    assessIssues: assessRevenue,
  },
  {
    file: "ພາສີ.json",
    domain: "customs",
    declaredTarget: "customs_declarations",
    extractRows: keyedArrayObjectExtractor,
    requiredFields: [
      { label: "tin", aliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)", "cmp_exp_cod"] },
      { label: "instanceId", aliases: ["ລະຫັດ Instance", "instance_id"] },
      { label: "customsOffice", aliases: ["ຊື່ດ່ານພາສີ", "ide_cuo_nam"] },
      { label: "totalTax", aliases: ["ລວມອາກອນທັງໝົດ", "totaltax", "total"] },
    ],
    optionalFields: [
      { label: "regNumber", aliases: ["ເລກທີລົງທະບຽນ", "ide_reg_nbr"] },
      { label: "regDate", aliases: ["ວັນທີລົງທະບຽນ", "ide_reg_dat"] },
      { label: "goodsDescription", aliases: ["ລາຍລະອຽດສິນຄ້າ", "gds_dsc_v"] },
      { label: "grossWeight", aliases: ["ນ້ຳໜັກລວມ (Gross Weight)", "vit_wgt_grs"] },
      { label: "netWeight", aliases: ["ນ້ຳໜັກສຸດທິ (Net Weight)", "vit_wgt_net"] },
    ],
    tinAliases: ["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)", "cmp_exp_cod"],
    assessIssues: assessCustoms,
  },
];

function countSchemaTables(): number {
  return fs
    .readdirSync(schemaDir)
    .filter((file) => file.endsWith(".ts") && file !== "index.ts")
    .reduce((total, file) => {
      const content = fs.readFileSync(path.join(schemaDir, file), "utf8");
      const matches = content.match(/pgTable\(/g);
      return total + (matches?.length ?? 0);
    }, 0);
}

function countSchemaDomains(): number {
  return fs
    .readdirSync(schemaDir)
    .filter((file) => file.endsWith(".ts") && file !== "index.ts").length;
}

function computeTinStats(
  rows: JsonRow[],
  tinAliases: string[] | undefined,
  companyTinSet: Set<string>,
): Pick<DatasetReport, "tinCoveragePct" | "tinRowMatchPct" | "tinUniqueMatchPct"> {
  if (!tinAliases || tinAliases.length === 0) {
    return {
      tinCoveragePct: null,
      tinRowMatchPct: null,
      tinUniqueMatchPct: null,
    };
  }

  const tins = rows.map((row) => normalizeTin(getFirstValue(row, tinAliases)));
  const nonEmptyTins = tins.filter((tin) => tin !== "");
  const uniqueNonEmptyTins = Array.from(new Set(nonEmptyTins));
  const matchedRows = nonEmptyTins.filter((tin) => companyTinSet.has(tin)).length;
  const matchedUniqueTins = uniqueNonEmptyTins.filter((tin) => companyTinSet.has(tin)).length;

  return {
    tinCoveragePct: round(percent(nonEmptyTins.length, rows.length)),
    tinRowMatchPct: nonEmptyTins.length === 0 ? null : round(percent(matchedRows, nonEmptyTins.length)),
    tinUniqueMatchPct:
      uniqueNonEmptyTins.length === 0 ? null : round(percent(matchedUniqueTins, uniqueNonEmptyTins.length)),
  };
}

function computeTechnicalFitPct(
  requiredFillPct: number,
  optionalFillPct: number,
  tinCoveragePct: number | null,
  tinRowMatchPct: number | null,
  issues: Issue[],
): number {
  const tinCoverageScore = tinCoveragePct ?? 100;
  const tinMatchScore = tinRowMatchPct ?? 100;
  const penalty = issues.reduce((sum, issue) => sum + issue.penalty, 0);
  const semanticScore = Math.max(0, 100 - penalty);

  const score =
    requiredFillPct * 0.35 +
    optionalFillPct * 0.20 +
    tinCoverageScore * 0.15 +
    tinMatchScore * 0.10 +
    semanticScore * 0.20;

  return round(Math.max(0, Math.min(100, score)));
}

function getStatus(score: number, issues: Issue[]): DatasetReport["status"] {
  const hasError = issues.some((issue) => issue.level === "error");
  if (!hasError && score >= 85) return "ready";
  if (score >= 60) return "cleanup";
  return "hold";
}

function printSection(title: string): void {
  console.log(`\n${title}`);
  console.log("-".repeat(title.length));
}

function printSummary(reportItems: DatasetReport[], totalTables: number, totalDomains: number): void {
  const backedTables = new Set(reportItems.map((item) => item.bestFitTarget !== "unknown" ? item.bestFitTarget : item.declaredTarget));
  const backedDomains = new Set(reportItems.map((item) => item.domain));
  const readyItems = reportItems.filter((item) => item.status === "ready");
  const cleanupItems = reportItems.filter((item) => item.status === "cleanup");
  const holdItems = reportItems.filter((item) => item.status === "hold");
  const averageTechnicalFit = round(average(reportItems.map((item) => item.technicalFitPct)));

  printSection("Summary");
  console.log(`Files analyzed: ${reportItems.length}`);
  console.log(`Average technical fit: ${formatPct(averageTechnicalFit)}`);
  console.log(
    `Real-data-backed tables: ${backedTables.size}/${totalTables} (${formatPct(percent(backedTables.size, totalTables))})`,
  );
  console.log(
    `Real-data-backed domains: ${backedDomains.size}/${totalDomains} (${formatPct(percent(backedDomains.size, totalDomains))})`,
  );
  console.log(`Status counts: ready=${readyItems.length}, cleanup=${cleanupItems.length}, hold=${holdItems.length}`);
}

function printDatasetTable(reportItems: DatasetReport[]): void {
  printSection("Datasets");
  console.log(
    [
      "file".padEnd(38),
      "rows".padStart(7),
      "target".padEnd(28),
      "best-fit".padEnd(28),
      "fit".padStart(8),
      "tin".padStart(8),
      "tin-match".padStart(11),
      "status".padEnd(8),
    ].join(" | "),
  );
  console.log("-".repeat(154));

  for (const item of reportItems) {
    console.log(
      [
        truncate(item.file, 38).padEnd(38),
        String(item.rows).padStart(7),
        truncate(item.declaredTarget, 28).padEnd(28),
        truncate(item.bestFitTarget, 28).padEnd(28),
        formatPct(item.technicalFitPct).padStart(8),
        formatPct(item.tinCoveragePct).padStart(8),
        formatPct(item.tinRowMatchPct).padStart(11),
        item.status.padEnd(8),
      ].join(" | "),
    );
  }
}

function printDatasetDetails(reportItems: DatasetReport[]): void {
  printSection("Details");

  for (const item of reportItems) {
    console.log(`- ${item.file}`);
    console.log(`  target: ${item.declaredTarget}`);
    console.log(`  best-fit: ${item.bestFitTarget}`);
    console.log(`  rows: ${item.rows}`);
    console.log(`  top-level: ${item.topLevelType}; buckets: ${formatBuckets(item.topLevelBuckets)}`);
    console.log(`  row years: ${formatBuckets(item.rowYears)}`);
    console.log(
      `  fill: required=${formatPct(item.requiredFillPct)}, optional=${formatPct(item.optionalFillPct)}, tin=${formatPct(item.tinCoveragePct)}, tin-match=${formatPct(item.tinUniqueMatchPct)}`,
    );
    if (item.issues.length === 0) {
      console.log("  issues: none");
      continue;
    }
    console.log("  issues:");
    for (const issue of item.issues) {
      console.log(`    - [${issue.level}] ${issue.message}`);
    }
  }
}

function main(): void {
  const jsonFiles = loadJsonFiles();
  const hashGroups = new Map<string, string[]>();

  for (const file of jsonFiles) {
    const hash = getFileHash(file);
    const existing = hashGroups.get(hash) ?? [];
    existing.push(file);
    hashGroups.set(hash, existing);
  }

  const companiesData = loadJson("ຂໍ້ມູນບໍລິສັດ.json");
  const companyRows = objectArrayPropertyExtractor("companies")(companiesData).rows;
  const companyTinSet = new Set(
    companyRows
      .map((row) => normalizeTin(row.tin))
      .filter((tin) => tin !== ""),
  );

  const reportItems: DatasetReport[] = datasetSpecs.map((spec) => {
    const jsonData = loadJson(spec.file);
    const extracted = spec.extractRows(jsonData);
    const sampleKeys = collectSampleKeys(extracted.rows);
    const bestFitTarget = spec.detectBestFitTarget?.(sampleKeys) ?? spec.declaredTarget;
    const requiredFillPct = getRequiredFillPct(extracted.rows, spec.requiredFields);
    const optionalFillPct = getRequiredFillPct(extracted.rows, spec.optionalFields);
    const tinStats = computeTinStats(extracted.rows, spec.tinAliases, companyTinSet);
    const duplicateFiles = hashGroups.get(getFileHash(spec.file)) ?? [];
    const assessmentContext: DatasetAssessmentContext = {
      spec,
      rows: extracted.rows,
      sampleKeys,
      declaredTarget: spec.declaredTarget,
      bestFitTarget,
      topLevelBuckets: extracted.topLevelBuckets,
      tinCoveragePct: tinStats.tinCoveragePct,
      tinRowMatchPct: tinStats.tinRowMatchPct,
      tinUniqueMatchPct: tinStats.tinUniqueMatchPct,
      filenameYear: getFilenameYear(spec.file),
      rowYears: getRowYears(extracted.rows),
      duplicateFiles,
    };
    const issues = spec.assessIssues?.(assessmentContext) ?? [];
    const technicalFitPct = computeTechnicalFitPct(
      requiredFillPct,
      optionalFillPct,
      tinStats.tinCoveragePct,
      tinStats.tinRowMatchPct,
      issues,
    );

    return {
      file: spec.file,
      declaredTarget: spec.declaredTarget,
      bestFitTarget,
      domain: spec.domain,
      rows: extracted.rows.length,
      topLevelType: extracted.topLevelType,
      topLevelBuckets: extracted.topLevelBuckets,
      rowYears: assessmentContext.rowYears,
      requiredFillPct,
      optionalFillPct,
      tinCoveragePct: tinStats.tinCoveragePct,
      tinRowMatchPct: tinStats.tinRowMatchPct,
      tinUniqueMatchPct: tinStats.tinUniqueMatchPct,
      technicalFitPct,
      status: getStatus(technicalFitPct, issues),
      issues,
    };
  });

  const totalTables = countSchemaTables();
  const totalDomains = countSchemaDomains();

  printSummary(reportItems, totalTables, totalDomains);
  printDatasetTable(reportItems);
  printDatasetDetails(reportItems);
}

main();
