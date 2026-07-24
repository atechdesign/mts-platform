import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export type ImportTarget =
  | "companies"
  | "concession_projects"
  | "quota_plans"
  | "quota_sales"
  | "gov_revenue_taxes"
  | "gov_revenue_concession_fees"
  | "gov_revenue_resources"
  | "gov_revenue_fees"
  | "gov_revenue_fines"
  | "customs_declarations";

export type PreparedImportJob = {
  target: ImportTarget;
  sourceFile: string;
  rows: Record<string, unknown>[];
  skippedRows: number;
  warnings: string[];
  blocked: boolean;
};

export type PreparedImportPlan = {
  jobs: PreparedImportJob[];
  warnings: string[];
};

type JsonRow = Record<string, unknown>;

type CompanySeedRow = {
  tin?: string;
  nameLao?: string;
  businessRegNo?: string;
  investCountry?: string;
  investCompany?: string;
  investRatio?: string;
  address?: string;
  director?: string;
  phone?: string;
  village?: string;
  district?: string;
  province?: string;
  latitude?: string;
  longitude?: string;
  businessRegDate?: string;
  note?: string;
};

const revenueTargets: Array<{ file: string; target: ImportTarget }> = [
  { file: "ອາກອນ.json", target: "gov_revenue_taxes" },
  { file: "ຄ່າສໍາປະທານ.json", target: "gov_revenue_concession_fees" },
  { file: "ຄ່າຊັບພະຍາກອນ.json", target: "gov_revenue_resources" },
  { file: "ຄ່າທໍານຽມ ແລະ ຄ່າບໍລິການ.json", target: "gov_revenue_fees" },
  { file: "ຄ່າປັບໃໜ ແລະ ລາຍຮັບອື່ນໆ.json", target: "gov_revenue_fines" },
];

function readJsonFile(dataDir: string, file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8")) as unknown;
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  return true;
}

function asRow(value: unknown): JsonRow | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as JsonRow;
  }

  return null;
}

function getString(value: unknown): string | undefined {
  if (!hasValue(value)) return undefined;
  return String(value).trim();
}

function getNumericString(value: unknown): string | undefined {
  if (!hasValue(value)) return undefined;
  if (typeof value === "number") return String(value);
  const raw = String(value).trim();
  if (raw === "") return undefined;
  return raw;
}

function getDateValue(value: unknown): Date | undefined {
  const raw = getString(value);
  if (!raw) return undefined;

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

function isFormulaLike(value: string | undefined): boolean {
  return Boolean(value && value.trim().startsWith("="));
}

function getFileHash(dataDir: string, file: string): string {
  return crypto
    .createHash("md5")
    .update(fs.readFileSync(path.join(dataDir, file)))
    .digest("hex");
}

function getFileYear(file: string): number | undefined {
  const match = file.match(/\d{4}/);
  if (!match) return undefined;
  return Number.parseInt(match[0], 10);
}

function normalizeNameKey(value: string): string {
  return value.replace(/\u200b/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

function parseCoordinates(raw: string | undefined): { latitude?: string; longitude?: string } {
  if (!raw) return {};
  const matches = raw.match(/-?\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 2) return {};

  return {
    latitude: matches[0],
    longitude: matches[1],
  };
}

function compactObject(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => hasValue(value) && value !== 0),
  );
}

function getCompanySourceRows(dataDir: string): JsonRow[] {
  const parsed = readJsonFile(dataDir, "ຂໍ້ມູນບໍລິສັດ.json");
  const root = asRow(parsed);
  if (!root) return [];
  const companies = root.companies;
  if (!Array.isArray(companies)) return [];
  return companies
    .map(asRow)
    .filter((row): row is JsonRow => row !== null);
}

function mapCompanyRow(source: JsonRow): CompanySeedRow | null {
  const nameLao = getString(source.nameLao);
  if (!nameLao) return null;

  const street = getString(source.street);
  const village = getString(source.village);
  const district = getString(source.district);
  const province = getString(source.province);
  const locationParts = [street, village, district, province].filter(Boolean);
  const coordinates = parseCoordinates(getString(source.coordinates));

  const note = compactObject({
    enterpriseId: getString(source.enterpriseId),
    legalStructure: getString(source.legalStructure),
    investorType: getString(source.investorType),
    investmentAmount: getNumericString(source.investmentAmount),
    cancellationDate: getString(source.cancellationDate),
    lastUpdated: getString(source.lastUpdated),
    repGender: getString(source.repGender),
    repNationality: getString(source.repNationality),
    repIdCard: getString(source.repIdCard),
    repCardType: getString(source.repCardType),
    repPosition: getString(source.repPosition),
    taxStatus: getString(source.taxStatus),
    filingStatus: getString(source.filingStatus),
    paidStatus: getString(source.paidStatus),
    taxRegDate: getString(source.taxRegDate),
    investorCardNo: getString(source.investorCardNo),
    investorPhone: getString(source.investorPhone),
    investorProvince: getString(source.investorProvince),
    investorDistrict: getString(source.investorDistrict),
    investorVillage: getString(source.investorVillage),
    investorCoordinates: getString(source.investorCoordinates),
  });

  return compactObject({
    tin: getString(source.tin),
    nameLao,
    businessRegNo: getString(source.registrationNo),
    investCountry: getString(source.investorNationality),
    investCompany: getString(source.investorName),
    investRatio: getString(source.ownershipPct),
    address: locationParts.length > 0 ? locationParts.join(", ") : undefined,
    director: getString(source.repName),
    phone: getString(source.repPhone),
    village,
    district,
    province,
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    businessRegDate: getString(source.registrationDate),
    note: Object.keys(note).length > 0 ? JSON.stringify(note) : undefined,
  });
}

function prepareCompaniesJob(dataDir: string): PreparedImportJob {
  const sourceRows = getCompanySourceRows(dataDir);
  const rows = sourceRows
    .map(mapCompanyRow)
    .filter((row): row is CompanySeedRow => row !== null);

  return {
    target: "companies",
    sourceFile: "ຂໍ້ມູນບໍລິສັດ.json",
    rows,
    skippedRows: sourceRows.length - rows.length,
    warnings: [],
    blocked: false,
  };
}

function buildExactNameToTinMap(companyRows: Record<string, unknown>[]): Map<string, string> {
  const grouped = new Map<string, Set<string>>();

  for (const row of companyRows) {
    const name = getString(row.nameLao);
    const tin = getString(row.tin);
    if (!name || !tin) continue;
    const key = normalizeNameKey(name);
    const existing = grouped.get(key) ?? new Set<string>();
    existing.add(tin);
    grouped.set(key, existing);
  }

  const exactNameToTin = new Map<string, string>();

  for (const [nameKey, tins] of grouped.entries()) {
    if (tins.size === 1) {
      exactNameToTin.set(nameKey, Array.from(tins)[0]);
    }
  }

  return exactNameToTin;
}

function isNumericLike(value: string | undefined): boolean {
  return Boolean(value && /^\d+(?:\.\d+)?$/.test(value));
}

function isConcessionSummaryRow(row: JsonRow): boolean {
  const tin = getString(row.tin);
  const companyName = getString(row.companyName) ?? getString(row.company);
  const businessType = getString(row.businessType);
  const activity = getString(row.activity);
  const hasProjectShape =
    hasValue(row.concessionArea) ||
    hasValue(row.rentRatePerHa) ||
    hasValue(row.projectValue) ||
    hasValue(row.signDate) ||
    hasValue(row.endDate) ||
    hasValue(row.province) ||
    hasValue(row.district) ||
    hasValue(row.village) ||
    hasValue(row.mineralType);

  if (hasProjectShape) {
    return false;
  }

  if (businessType === "ທັງຫມົດ") {
    return true;
  }

  return (
    (isNumericLike(tin) && (tin?.length ?? 0) <= 4) ||
    isNumericLike(companyName) ||
    isNumericLike(activity) ||
    businessType === "ສຳຫຼວດ" ||
    businessType === "ຂຸດຄົ້ນ" ||
    businessType === "ກໍ່ສ້າງ" ||
    businessType === "ວິພາກ" ||
    businessType === "ຊອກຄົ້ນ"
  );
}

function prepareConcessionJob(dataDir: string): PreparedImportJob {
  const parsed = readJsonFile(dataDir, "ໂຄງການສໍາປະທານ.json");
  const sourceRows = Array.isArray(parsed)
    ? parsed.map(asRow).filter((row): row is JsonRow => row !== null)
    : [];
  const rows: Record<string, unknown>[] = [];
  let skippedRows = 0;
  let forwardFilledTinRows = 0;
  let forwardFilledCompanyRows = 0;
  let summaryRows = 0;
  let blankActivityRows = 0;
  let lastTin: string | undefined;
  let lastCompanyName: string | undefined;

  for (const row of sourceRows) {
    if (isConcessionSummaryRow(row)) {
      skippedRows += 1;
      summaryRows += 1;
      continue;
    }

    const activity = getString(row.activity);
    if (!activity) {
      skippedRows += 1;
      blankActivityRows += 1;
      continue;
    }

    let tin = getString(row.tin);
    let companyName = getString(row.companyName) ?? getString(row.company);

    if (!tin && lastTin) {
      tin = lastTin;
      forwardFilledTinRows += 1;
    }

    if (!companyName && lastCompanyName) {
      companyName = lastCompanyName;
      forwardFilledCompanyRows += 1;
    }

    if (!tin || !companyName || isFormulaLike(tin) || isFormulaLike(companyName)) {
      skippedRows += 1;
      continue;
    }

    lastTin = tin;
    lastCompanyName = companyName;

    rows.push(
      compactObject({
        tin,
        companyName,
        businessType: getString(row.businessType),
        activity,
        mineralType: getString(row.mineralType),
        concessionArea: getNumericString(row.concessionArea),
        rentRatePerHa: getNumericString(row.rentRatePerHa),
        projectValue: getNumericString(row.projectValue),
        currency: getString(row.currency) ?? "ໂດລາ",
        province: getString(row.province),
        district: getString(row.district),
        village: getString(row.village),
        latitude: getNumericString(row.latitude),
        longitude: getNumericString(row.longitude),
        signDate: getString(row.signDate),
        endDate: getString(row.endDate),
        transferToProvince: getString(row.transferToProvince),
        description: getString(row.description) ?? getString(row.remark),
        polygon: row.polygon,
      }),
    );
  }

  return {
    target: "concession_projects",
    sourceFile: "ໂຄງການສໍາປະທານ.json",
    rows,
    skippedRows,
    warnings: [
      `Forward-filled TIN for ${forwardFilledTinRows} row(s).`,
      `Forward-filled company name for ${forwardFilledCompanyRows} row(s).`,
      `Skipped ${summaryRows} summary row(s) and ${blankActivityRows} blank-activity row(s).`,
    ],
    blocked: false,
  };
}

function detectQuotaTarget(rows: JsonRow[]): ImportTarget {
  const sampleKeys = new Set(rows.flatMap((row) => Object.keys(row)));
  if (sampleKeys.has("PlanAmount")) return "quota_plans";
  if (
    sampleKeys.has("qtaTotal") ||
    sampleKeys.has("qtaExport") ||
    sampleKeys.has("qtaDomestic")
  ) {
    return "quota_sales";
  }

  return "quota_sales";
}

function resolveQuotaTin(row: JsonRow, exactNameToTin: Map<string, string>): string | undefined {
  const directTin = getString(row.tin) ?? getString(row.TIN);
  if (directTin) return directTin;

  const companyName = getString(row.companyName) ?? getString(row.Company);
  if (!companyName) return undefined;

  return exactNameToTin.get(normalizeNameKey(companyName));
}

function prepareQuotaJobs(
  dataDir: string,
  companyRows: Record<string, unknown>[],
): PreparedImportJob[] {
  const exactNameToTin = buildExactNameToTinMap(companyRows);
  const files = [
    "ການຈໍາໜ່າຍ2025.json",
    "ການຈຳໜ່າຍ2026.json",
    "ແຜນການຈຳໜ່າຍ2025.json",
    "ແຜນການຈຳໜ່າຍ2026.json",
  ];

  return files.map((file) => {
    const parsed = readJsonFile(dataDir, file);
    const rows = Array.isArray(parsed)
      ? parsed.map(asRow).filter((row): row is JsonRow => row !== null)
      : [];
    const detectedTarget = detectQuotaTarget(rows);
    const fileYear = getFileYear(file);
    const warnings: string[] = [];

    if (file.startsWith("ການ") && detectedTarget !== "quota_sales") {
      warnings.push(`Detected ${detectedTarget} by keys; file name suggests quota_sales.`);
    }

    if (file.startsWith("ແຜນ") && detectedTarget !== "quota_plans") {
      warnings.push(`Detected ${detectedTarget} by keys; file name suggests quota_plans.`);
    }

    let skippedRows = 0;
    let backfilledTinRows = 0;

    const mappedRows = rows.flatMap((row) => {
      const year =
        typeof row.year === "number"
          ? row.year
          : Number.parseInt(getString(row.year) ?? "", 10) || fileYear;
      const tin = resolveQuotaTin(row, exactNameToTin);

      if (!year) {
        skippedRows += 1;
        return [];
      }

      if (!tin) {
        skippedRows += 1;
        return [];
      }

      const directTin = getString(row.tin) ?? getString(row.TIN);
      if (!directTin) backfilledTinRows += 1;

      if (detectedTarget === "quota_plans") {
        return [
          compactObject({
            year,
            tin,
            seqNo: getString(row.No) ?? getString(row.no),
            companyName: getString(row.Company) ?? getString(row.companyName),
            concessionArea: getString(row.Concession) ?? getString(row.concessionArea),
            mineralType: getString(row.Mineral) ?? getString(row.mineralType),
            agreementNo: getString(row.AgreementNo) ?? getString(row.decisionNo),
            agreementDate: getString(row.AgreementDate) ?? getString(row.decisionDate),
            certNo: getString(row.CertNo) ?? getString(row.certNo),
            certDate: getString(row.CertDate) ?? getString(row.certDate),
            unit: getString(row.Unit) ?? getString(row.unit) ?? "ກຼາມ",
            planAmount: getNumericString(row.PlanAmount),
            note: getString(row.Note) ?? getString(row.remark),
          }),
        ];
      }

      return [
        compactObject({
          year,
          tin,
          seqNo: getString(row.no) ?? getString(row.No),
          companyName: getString(row.companyName) ?? getString(row.Company),
          concessionArea: getString(row.concessionArea) ?? getString(row.Concession),
          mineralType: getString(row.mineralType) ?? getString(row.Mineral),
          decisionNo: getString(row.decisionNo) ?? getString(row.AgreementNo),
          decisionDate: getString(row.decisionDate) ?? getString(row.AgreementDate),
          certNo: getString(row.certNo) ?? getString(row.CertNo),
          certDate: getString(row.certDate) ?? getString(row.CertDate),
          unit: getString(row.unit) ?? getString(row.Unit) ?? "ກຼາມ",
          qtyExport: getNumericString(row.qtaExport),
          qtyDomestic: getNumericString(row.qtaDomestic),
          qtyTotal: getNumericString(row.qtaTotal),
          remark: getString(row.remark) ?? getString(row.Note),
        }),
      ];
    });

    if (backfilledTinRows > 0) {
      warnings.push(`Backfilled TIN from exact company name for ${backfilledTinRows} row(s).`);
    }

    return {
      target: detectedTarget,
      sourceFile: file,
      rows: mappedRows,
      skippedRows,
      warnings,
      blocked: false,
    };
  });
}

function extractKeyedRows(data: unknown): Array<{ bucket: string; row: JsonRow }> {
  const root = asRow(data);
  if (!root) return [];

  const result: Array<{ bucket: string; row: JsonRow }> = [];

  for (const [bucket, value] of Object.entries(root)) {
    if (!Array.isArray(value)) continue;
    for (const item of value) {
      const row = asRow(item);
      if (row) result.push({ bucket, row });
    }
  }

  return result;
}

function getBucketYear(bucket: string): number | undefined {
  const match = bucket.match(/\d{4}/);
  if (!match) return undefined;
  return Number.parseInt(match[0], 10);
}

function prepareRevenueJobs(dataDir: string): PreparedImportJob[] {
  const jobs = revenueTargets.map(({ file, target }) => {
    const rows = extractKeyedRows(readJsonFile(dataDir, file));

    return {
      target,
      sourceFile: file,
      rows: rows.flatMap(({ bucket, row }) => {
        const year = getBucketYear(bucket);
        if (!year) return [];

        const base = compactObject({
          year,
          tin: getString(row["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"]),
          barcode: getString(row["ບາໂຄດ"]),
          categoryCode: getString(row["ລະຫັດໝວດໝູ່ (Category Code)"]),
          categoryName: getString(row["ຊື່ໝວດໝູ່ (Category Name)"]),
          amount: getNumericString(row["ຈຳນວນເງິນຈ່າຍ"]) ?? "0",
          paymentDate: getString(row["ວັນທີຈ່າຍອາກອນ"]),
          paymentRef: getString(row["ເລກອ້າງອີງການຈ່າຍ"]),
          taxCode: getString(row["ລະຫັດອາກອນ"]),
          detail: hasValue(row.detail) ? JSON.stringify(row.detail) : undefined,
        });

        switch (target) {
          case "gov_revenue_taxes":
          case "gov_revenue_concession_fees":
            return [
              {
                ...base,
                filingType: getString(row["ປະເພດການຍື່ນອາກອນ"]),
                taxDetail: getString(row["ລາຍການອາກອນ (Detail)"]),
              },
            ];
          case "gov_revenue_resources":
            return [
              {
                ...base,
                taxDetail: getString(row["ລາຍການອາກອນ (Detail)"]),
              },
            ];
          case "gov_revenue_fees":
          case "gov_revenue_fines":
            return [base];
          default:
            return [];
        }
      }),
      skippedRows: 0,
      warnings: [],
      blocked: false,
    } satisfies PreparedImportJob;
  });

  const groupedByHash = new Map<string, PreparedImportJob[]>();

  for (const job of jobs) {
    const hash = getFileHash(dataDir, job.sourceFile);
    const existing = groupedByHash.get(hash) ?? [];
    existing.push(job);
    groupedByHash.set(hash, existing);
  }

  for (const duplicatedJobs of groupedByHash.values()) {
    if (duplicatedJobs.length < 2) continue;

    const duplicateTargets = new Set(duplicatedJobs.map((job) => job.target));
    const allowDuplicateImport =
      duplicateTargets.size === 2 &&
      duplicateTargets.has("gov_revenue_taxes") &&
      duplicateTargets.has("gov_revenue_concession_fees");
    const blockedByDefault = process.env.MTS_IMPORT_INCLUDE_DUPLICATE_REVENUE !== "1";
    const duplicateNames = duplicatedJobs.map((job) => job.sourceFile).join(", ");

    duplicatedJobs.forEach((job, index) => {
      job.warnings.push(`Source file is identical to: ${duplicateNames}`);
      if (allowDuplicateImport) {
        job.warnings.push(
          "Import allowed because taxes and concession fees use separate tables in the system.",
        );
        return;
      }

      if (blockedByDefault && index > 0) {
        job.blocked = true;
        job.warnings.push(
          "Import blocked by default because a duplicate revenue source was detected. Set MTS_IMPORT_INCLUDE_DUPLICATE_REVENUE=1 to override.",
        );
      }
    });
  }

  return jobs;
}

function prepareCustomsJob(dataDir: string): PreparedImportJob {
  const rows = extractKeyedRows(readJsonFile(dataDir, "ພາສີ.json"));

  return {
    target: "customs_declarations",
    sourceFile: "ພາສີ.json",
    rows: rows.flatMap(({ bucket, row }) => {
      const year = getBucketYear(bucket);
      if (!year) return [];

      return [
        compactObject({
          year,
          tin:
            getString(row["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"]) ?? getString(row.cmp_exp_cod),
          instanceId: getString(row["ລະຫັດ Instance"]) ?? getString(row.instance_id),
          customsOffice: getString(row["ຊື່ດ່ານພາສີ"]) ?? getString(row.ide_cuo_nam),
          declarationType: getString(row["ປະເພດ (ເຊັ່ນ IM)"]) ?? getString(row.ide_typ_sad),
          regNumber: getString(row["ເລກທີລົງທະບຽນ"]) ?? getString(row.ide_reg_nbr),
          regDate: getDateValue(row["ວັນທີລົງທະບຽນ"]) ?? getDateValue(row.ide_reg_dat),
          companyName: getString(row.cmp_nam),
          importerName: getString(row["ຊື່ບໍລິສັດນຳເຂົ້າ"]),
          locationInfo: getString(row["ສະຖານທີ່ / ໃບອະນຸຍາດ"]),
          vehicleType: getString(row["ປະເພດລົດ"]),
          vehiclePlate: getString(row["ທະບຽນລົດ"]),
          originCountry: getString(row["ປະເທດຕົ້ນທາງ"]) ?? getString(row.gds_org_cty),
          destinationCountry: getString(row.gen_cty_des_cod),
          goodsDescription: getString(row["ລາຍລະອຽດສິນຄ້າ"]) ?? getString(row.gds_dsc_v),
          grossWeight:
            getNumericString(row["ນ້ຳໜັກລວມ (Gross Weight)"]) ?? getNumericString(row.vit_wgt_grs),
          netWeight:
            getNumericString(row["ນ້ຳໜັກສຸດທິ (Net Weight)"]) ?? getNumericString(row.vit_wgt_net),
          hsCode: getString(row.tar_hsc_nb1) ?? getString(row.tar_hsc),
          hsExt: getString(row.tar_hsc_nb2),
          quantity: getNumericString(row.tar_sup_qty),
          quantityUnit: getString(row.tar_sup_cod),
          cdRate: getNumericString(row.cdrat),
          cdAmount: getNumericString(row.cd),
          excRate: getNumericString(row.excrat),
          excAmount: getNumericString(row.exc),
          vatRate: getNumericString(row.vatrat),
          vatAmount: getNumericString(row.vat),
          btRate: getNumericString(row.btrat),
          btAmount: getNumericString(row.bt),
          exdRate: getNumericString(row.exdrat),
          exdAmount: getNumericString(row.exd),
          edrRate: getNumericString(row.edrrat),
          edrAmount: getNumericString(row.edr),
          totalTax:
            getNumericString(row["ລວມອາກອນທັງໝົດ"]) ??
            getNumericString(row.totaltax) ??
            getNumericString(row.total),
          invoiceAmountFcx: getNumericString(row.vit_inv_amt_fcx),
          invoiceAmountNmu: getNumericString(row.vit_inv_amt_nmu),
          currencyCode: getString(row.vgs_inv_cur_cod),
          currencyRate: getNumericString(row.vgs_inv_cur_rat),
          status: getString(row["ສະຖານະ"]) ?? getString(row.status),
          receiptNumber: getString(row.ide_rcp_nbr),
          receiptDate: getDateValue(row.ide_rcp_dat),
          assessmentNumber: getString(row.ide_ast_nbr),
          assessmentDate: getDateValue(row.ide_ast_dat),
          exporterCode: getString(row.cmp_exp_cod),
          exporterName: getString(row.cmp_exp_nam),
          rawData: row,
        }),
      ];
    }),
    skippedRows: 0,
    warnings: [],
    blocked: false,
  };
}

export function prepareRealJsonImport(dataDir: string): PreparedImportPlan {
  const companiesJob = prepareCompaniesJob(dataDir);
  const jobs: PreparedImportJob[] = [
    companiesJob,
    prepareConcessionJob(dataDir),
    ...prepareQuotaJobs(dataDir, companiesJob.rows),
    ...prepareRevenueJobs(dataDir),
    prepareCustomsJob(dataDir),
  ];

  const warnings = jobs.flatMap((job) =>
    job.warnings.map((warning) => `[${job.sourceFile}] ${warning}`),
  );

  return { jobs, warnings };
}
