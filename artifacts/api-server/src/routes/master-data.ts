import { Router } from "express";
import {
  db,
  laofidaCompanyInfoTable,
  laofidaFilingInfoTable,
  laofidaSmartTaxTable,
  laofidaTaxDetailTable,
} from "../db";
import { eq } from "drizzle-orm";
import { MasterDataController } from "../controllers/master-data.controller";

const router = Router();
export const masterDataRouter = router;

function safeNum(val: unknown): number {
  if (val == null || val === "") return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const normalized = String(val).replace(/,/g, "").trim();
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function extractYear(value: unknown): number | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.getUTCFullYear();
  }
  const text = String(value).trim();
  if (!text) return null;
  const fromIso = new Date(text);
  if (!Number.isNaN(fromIso.getTime())) return fromIso.getUTCFullYear();
  const match = text.match(/\b(20\d{2}|19\d{2})\b/);
  return match ? Number(match[1]) : null;
}

function sortDescByDate(a: unknown, b: unknown): number {
  const left = String(a ?? "");
  const right = String(b ?? "");
  return right.localeCompare(left);
}

async function fetchCompanyRows(tin?: string) {
  const query = db.select().from(laofidaCompanyInfoTable);
  return tin ? await query.where(eq(laofidaCompanyInfoTable.tin, tin)) : await query;
}

async function fetchFilingRows(tin?: string, year?: number) {
  let query: any = db.select().from(laofidaFilingInfoTable);
  if (tin) query = query.where(eq(laofidaFilingInfoTable.tin, tin));
  const rows = await query;
  return year
    ? rows.filter((row: any) => Number(row.year || 0) === year)
    : rows;
}

async function fetchTaxDetailRows(tin?: string, year?: number) {
  let query: any = db.select().from(laofidaTaxDetailTable);
  if (tin) query = query.where(eq(laofidaTaxDetailTable.tin, tin));
  const rows = await query;
  return year
    ? rows.filter((row: any) => Number(row.year || 0) === year)
    : rows;
}

async function fetchCustomsRows(tin?: string, year?: number) {
  let query: any = db.select().from(laofidaSmartTaxTable);
  if (tin) query = query.where(eq(laofidaSmartTaxTable.tin, tin));
  const rows = await query;
  return year
    ? rows.filter(
        (row: any) =>
          extractYear(
            row.ideRegDat || row.fromDate || row.toDate || row.modifiedOn,
          ) === year,
      )
    : rows;
}

function buildCompanyInfoMap(companyRows: any[]) {
  const companyInfoByTin = new Map<string, any>();
  for (const row of companyRows) {
    const existing = companyInfoByTin.get(row.tin);
    if (!existing) {
      companyInfoByTin.set(row.tin, row);
      continue;
    }
    const existingUpdated = existing.updatedAt
      ? new Date(existing.updatedAt).getTime()
      : 0;
    const currentUpdated = row.updatedAt ? new Date(row.updatedAt).getTime() : 0;
    if (currentUpdated >= existingUpdated) {
      companyInfoByTin.set(row.tin, row);
    }
  }
  return companyInfoByTin;
}

function buildCompaniesPayload(
  companyRows: any[],
  filingRows: any[],
  taxDetailRows: any[],
  search?: string,
) {
  const filingsByTin = new Map<string, any[]>();
  const detailsByTin = new Map<string, any[]>();
  const yearsByTin = new Map<string, Set<number>>();

  for (const filing of filingRows) {
    if (!filingsByTin.has(filing.tin)) filingsByTin.set(filing.tin, []);
    filingsByTin.get(filing.tin)!.push(filing);
    if (!yearsByTin.has(filing.tin)) yearsByTin.set(filing.tin, new Set());
    if (filing.year) yearsByTin.get(filing.tin)!.add(Number(filing.year));
  }

  for (const detail of taxDetailRows) {
    if (!detailsByTin.has(detail.tin)) detailsByTin.set(detail.tin, []);
    detailsByTin.get(detail.tin)!.push(detail);
    if (!yearsByTin.has(detail.tin)) yearsByTin.set(detail.tin, new Set());
    if (detail.year) yearsByTin.get(detail.tin)!.add(Number(detail.year));
  }

  const infoByTin = buildCompanyInfoMap(companyRows);
  const allTins = new Set<string>([
    ...infoByTin.keys(),
    ...filingsByTin.keys(),
    ...detailsByTin.keys(),
  ]);

  let companies = Array.from(allTins).map((tin) => {
    const info = infoByTin.get(tin);
    const filings = filingsByTin.get(tin) || [];
    const details = detailsByTin.get(tin) || [];
    const categoryMap = new Map<
      string,
      { code: string; name: string; total: number; count: number }
    >();

    for (const detail of details) {
      const code = detail.taxTypeCode || "unknown";
      const name = detail.taxTypeName || "Unknown";
      const total = safeNum(detail.totalAmount || detail.taxAmount);
      const existing = categoryMap.get(code) || { code, name, total: 0, count: 0 };
      existing.total += total;
      existing.count += 1;
      categoryMap.set(code, existing);
    }

    return {
      tin,
      co_nm: info?.coNm || "",
      hp_no: info?.hpNo || "",
      nat_tp: info?.natTp || "",
      road_nm: info?.roadNm || "",
      taxr_fam_nm: info?.taxrFamNm || "",
      taxr_gv_nm: info?.taxrGvNm || "",
      busn_opr_stat_tp: info?.busnOprStatTp || "",
      business_type: "",
      years: Array.from(yearsByTin.get(tin) || []).sort(),
      total_paid: filings.reduce((sum, filing) => sum + safeNum(filing.payAmt), 0),
      filing_count: filings.length,
      category_summary: Array.from(categoryMap.values()).sort(
        (a, b) => b.total - a.total,
      ),
    };
  });

  if (search) {
    const query = search.toLowerCase();
    companies = companies.filter(
      (company) =>
        company.tin.toLowerCase().includes(query) ||
        company.co_nm.toLowerCase().includes(query) ||
        company.road_nm.toLowerCase().includes(query),
    );
  }

  return companies.sort((a, b) => b.total_paid - a.total_paid);
}

router.get("/", MasterDataController.getAll);
router.get("/esignature-approval", MasterDataController.getEsignatureApproval);

router.get("/companies", async (req, res) => {
  try {
    const { year, tin, search } = req.query as Record<string, string>;
    const parsedYear = year ? Number(year) : undefined;
    const [companyRows, filingRows, taxDetailRows] = await Promise.all([
      fetchCompanyRows(tin),
      fetchFilingRows(tin, parsedYear),
      fetchTaxDetailRows(tin, parsedYear),
    ]);

    const companies = buildCompaniesPayload(
      companyRows,
      filingRows,
      taxDetailRows,
      search,
    );

    res.json({ success: true, total: companies.length, data: companies });
  } catch (err) {
    console.error("[master-data] /companies error:", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to load company data" });
  }
});

router.get("/companies/:tin", async (req, res) => {
  try {
    const { tin } = req.params;
    const [companyRows, filingRows, taxDetailRows, customsRows] = await Promise.all([
      fetchCompanyRows(tin),
      fetchFilingRows(tin),
      fetchTaxDetailRows(tin),
      fetchCustomsRows(tin),
    ]);

    const company = buildCompaniesPayload(companyRows, filingRows, taxDetailRows)[0];
    if (!company) {
      res.status(404).json({ success: false, error: "Company not found" });
      return;
    }

    const filingsByYear = filingRows.reduce(
      (acc: Record<number, any[]>, filing: any) => {
        const key = Number(filing.year || 0);
        if (!acc[key]) acc[key] = [];
        acc[key].push({
          id: filing.id,
          barcd: filing.barcd,
          filing_type: filing.filingType,
          pay_amt: filing.payAmt,
          payment_date: filing.paymentDate,
          payment_ref: filing.paymentRef,
        });
        return acc;
      },
      {},
    );

    res.json({
      success: true,
      data: {
        ...company,
        filings_by_year: filingsByYear,
        customs_count: customsRows.length,
      },
    });
  } catch (err) {
    console.error("[master-data] /companies/:tin error:", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to load company data" });
  }
});

router.get("/filings", async (req, res) => {
  try {
    const {
      year,
      tax_category_code,
      tin,
      filing_type,
      page,
      limit: limitStr,
    } = req.query as Record<string, string>;
    const parsedYear = year ? Number(year) : undefined;

    const [companyRows, filingRows, taxDetailRows] = await Promise.all([
      fetchCompanyRows(tin),
      fetchFilingRows(tin, parsedYear),
      fetchTaxDetailRows(tin, parsedYear),
    ]);

    const companyInfoByTin = buildCompanyInfoMap(companyRows);
    const filingById = new Map<number, any>();
    for (const filing of filingRows) {
      filingById.set(Number(filing.id), filing);
    }

    let filings = taxDetailRows.map((detail: any) => {
      const filing = detail.filingId ? filingById.get(Number(detail.filingId)) : null;
      const company = companyInfoByTin.get(detail.tin);
      return {
        id: detail.id,
        tin: detail.tin,
        co_nm: company?.coNm || "",
        year: detail.year,
        filing_type: filing?.filingType || "",
        payment_date: filing?.paymentDate || detail.paidDate || detail.createdAt,
        payment_ref: filing?.paymentRef || detail.refNo || "",
        barcd: detail.barcd || filing?.barcd || "",
        tax_category_code: detail.taxTypeCode || "",
        tax_category_name: detail.taxTypeName || "",
        pay_amt: detail.totalAmount || detail.taxAmount || filing?.payAmt || 0,
        total_amount: detail.totalAmount || detail.taxAmount || 0,
        due_date: detail.dueDate,
        paid_date: detail.paidDate,
        status: detail.status || "",
      };
    });

    if (tax_category_code) {
      filings = filings.filter(
        (filing: any) => filing.tax_category_code === tax_category_code,
      );
    }
    if (filing_type) {
      filings = filings.filter((filing: any) => filing.filing_type === filing_type);
    }

    filings.sort((a: any, b: any) => sortDescByDate(a.payment_date, b.payment_date));

    const pageNum = Math.max(1, parseInt(page || "1", 10));
    const pageSize = Math.min(500, Math.max(1, parseInt(limitStr || "100", 10)));
    const total = filings.length;
    const start = (pageNum - 1) * pageSize;
    const paged = filings.slice(start, start + pageSize);

    res.json({
      success: true,
      total,
      page: pageNum,
      limit: pageSize,
      pages: Math.ceil(total / pageSize),
      data: paged,
    });
  } catch (err) {
    console.error("[master-data] /filings error:", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to load filing data" });
  }
});

router.get("/customs", async (req, res) => {
  try {
    const { year, tin, type, page, limit: limitStr } = req.query as Record<
      string,
      string
    >;
    const parsedYear = year ? Number(year) : undefined;
    const [companyRows, customsRows] = await Promise.all([
      fetchCompanyRows(tin),
      fetchCustomsRows(tin, parsedYear),
    ]);
    const companyInfoByTin = buildCompanyInfoMap(companyRows);

    let customs = customsRows.map((entry: any) => ({
      id: entry.id,
      tin: entry.tin,
      co_nm: companyInfoByTin.get(entry.tin)?.coNm || entry.cmpNam || "",
      year:
        extractYear(
          entry.ideRegDat || entry.fromDate || entry.toDate || entry.modifiedOn,
        ) || null,
      ide_typ_sad: entry.ideTypSad,
      ide_reg_nbr: entry.ideRegNbr,
      ide_reg_dat: entry.ideRegDat,
      ide_cuo_cod: entry.ideCuoCod,
      ide_cuo_nam: entry.ideCuoNam,
      gds_dsc_v: entry.gdsDscV,
      tar_sup_qty: entry.tarSupQty,
      vit_wgt_net: entry.vitWgtNet,
      totaltax: entry.totaltax,
      total: entry.total,
      status: entry.status,
      raw: entry,
    }));

    if (type) {
      const upper = type.toUpperCase();
      customs = customs.filter(
        (entry: any) => String(entry.ide_typ_sad || "").toUpperCase() === upper,
      );
    }

    customs.sort((a: any, b: any) => sortDescByDate(a.ide_reg_dat, b.ide_reg_dat));

    const pageNum = Math.max(1, parseInt(page || "1", 10));
    const pageSize = Math.min(500, Math.max(1, parseInt(limitStr || "100", 10)));
    const total = customs.length;
    const start = (pageNum - 1) * pageSize;
    const paged = customs.slice(start, start + pageSize);

    res.json({
      success: true,
      total,
      page: pageNum,
      limit: pageSize,
      pages: Math.ceil(total / pageSize),
      data: paged,
    });
  } catch (err) {
    console.error("[master-data] /customs error:", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to load customs data" });
  }
});

router.get("/summary", async (req, res) => {
  try {
    const { year } = req.query as Record<string, string>;
    const parsedYear = year ? Number(year) : undefined;
    const [companyRows, filingRows, taxDetailRows, customsRows] = await Promise.all([
      fetchCompanyRows(),
      fetchFilingRows(undefined, parsedYear),
      fetchTaxDetailRows(undefined, parsedYear),
      fetchCustomsRows(undefined, parsedYear),
    ]);

    const companies = buildCompaniesPayload(companyRows, filingRows, taxDetailRows);
    const categoryMap = new Map<
      string,
      { code: string; name: string; total: number; count: number }
    >();
    const yearMap = new Map<
      number,
      { year: number; total: number; filing_count: number; company_count: Set<string> }
    >();

    for (const detail of taxDetailRows) {
      const code = detail.taxTypeCode || "unknown";
      const name = detail.taxTypeName || "Unknown";
      const total = safeNum(detail.totalAmount || detail.taxAmount);
      const current = categoryMap.get(code) || { code, name, total: 0, count: 0 };
      current.total += total;
      current.count += 1;
      categoryMap.set(code, current);
    }

    for (const filing of filingRows) {
      const y = Number(filing.year || 0);
      if (!yearMap.has(y)) {
        yearMap.set(y, {
          year: y,
          total: 0,
          filing_count: 0,
          company_count: new Set<string>(),
        });
      }
      const current = yearMap.get(y)!;
      current.total += safeNum(filing.payAmt);
      current.filing_count += 1;
      if (filing.tin) current.company_count.add(filing.tin);
    }

    const topCompanies = companies.slice(0, 10).map((company) => ({
      tin: company.tin,
      co_nm: company.co_nm,
      total_paid: company.total_paid,
      filing_count: company.filing_count,
    }));

    res.json({
      success: true,
      data: {
        total_paid: filingRows.reduce(
          (sum: number, filing: any) => sum + safeNum(filing.payAmt),
          0,
        ),
        total_companies: companies.length,
        total_filings: filingRows.length,
        total_customs: customsRows.length,
        by_category: Array.from(categoryMap.values()).sort(
          (a, b) => b.total - a.total,
        ),
        by_year: Array.from(yearMap.values())
          .map((entry) => ({
            year: entry.year,
            total: entry.total,
            filing_count: entry.filing_count,
            company_count: entry.company_count.size,
          }))
          .sort((a, b) => a.year - b.year),
        top_companies: topCompanies,
      },
    });
  } catch (err) {
    console.error("[master-data] /summary error:", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to build master-data summary" });
  }
});

export default router;
