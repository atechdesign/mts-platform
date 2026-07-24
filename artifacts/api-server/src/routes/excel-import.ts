import { Router } from "express";
import { pool } from "../db";
import ExcelJS from "exceljs";
import crypto from "crypto";
import path from "path";
import fs from "fs";

const router = Router();

const ASSETS_PATH = path.join(process.cwd(), "../../attached_assets");

const ADMIN_ROLES = new Set([
  "Super Admin",
  "Admin",
  "MTS Admin",
  "admin",
  "super_admin",
]);
const TOKEN_TTL_MS = 30 * 60 * 1000;

type AdminToken = {
  token: string;
  email: string;
  role: string;
  expiresAt: number;
};
const adminTokens = new Map<string, AdminToken>();

function pruneExpiredTokens() {
  const now = Date.now();
  for (const [k, v] of adminTokens) {
    if (v.expiresAt < now) adminTokens.delete(k);
  }
}

function verifyAdminToken(req: any, res: any): AdminToken | null {
  pruneExpiredTokens();
  const authHeader = (req.headers["authorization"] as string | undefined) ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res
      .status(401)
      .json({ error: "Authorization header with Bearer token required" });
    return null;
  }
  const token = match[1];
  const entry = adminTokens.get(token);
  if (!entry || entry.expiresAt < Date.now()) {
    adminTokens.delete(token);
    res
      .status(401)
      .json({
        error:
          "Invalid or expired token. Request a new token via POST /api/import/token",
      });
    return null;
  }
  if (!ADMIN_ROLES.has(entry.role)) {
    res
      .status(403)
      .json({ error: "Access denied: Admin or Super Admin role required" });
    return null;
  }
  return entry;
}

type ImportStatus = {
  state: "idle" | "running" | "completed" | "error";
  step: string;
  progress: number;
  totalSteps: number;
  logs: string[];
  rowCounts: Record<string, number>;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
};

let importStatus: ImportStatus = {
  state: "idle",
  step: "",
  progress: 0,
  totalSteps: 8,
  logs: [],
  rowCounts: {},
  error: null,
  startedAt: null,
  finishedAt: null,
};

function log(msg: string) {
  console.log("[Excel Import]", msg);
  importStatus.logs.push(`[${new Date().toTimeString().slice(0, 8)}] ${msg}`);
  if (importStatus.logs.length > 500) importStatus.logs.shift();
}

function parseDecimal(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (isNaN(n)) return null;
  return String(n);
}

function parseTin(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim();
  if (s === "") return null;
  if (/^\d+\.0*$/.test(s)) return String(parseInt(s, 10));
  return s;
}

function parseDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  let s = String(v).trim();
  if (s === "") return null;

  if (typeof v === "number") {
    try {
      const d = excelDateToYMD(v);
      if (d) {
        const mm = String(d.m).padStart(2, "0");
        const dd = String(d.d).padStart(2, "0");
        return `${d.y}-${mm}-${dd}`;
      }
    } catch (err) { console.warn("[Ignored Error]", err); }
  }

  const ddmmyyyy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, "0")}-${ddmmyyyy[1].padStart(2, "0")}`;
  }

  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  return s.slice(0, 20);
}

function parseTimestamp(v: unknown): string | null {
  const d = parseDate(v);
  if (!d) return null;
  if (d.match(/^\d{4}-\d{2}-\d{2}$/)) return `${d}T00:00:00Z`;
  return d;
}

function parseStr(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function isSumRow(row: Record<string, unknown>, keyCol: string): boolean {
  const v = parseStr(row[keyCol]);
  if (!v) return false;
  return (
    v.startsWith("ລວມ") ||
    v.startsWith("Total") ||
    v.startsWith("TOTAL") ||
    v.startsWith("ລວມທັງໝົດ")
  );
}

/**
 * Convert an Excel serial date number to {y, m, d}.
 * Handles the Excel 1900 leap-year bug (serial 60 is the phantom Feb 29, 1900).
 */
function excelDateToYMD(serial: number): { y: number; m: number; d: number } | null {
  if (serial < 1 || serial > 2958465) return null;
  const adj = serial > 59 ? serial - 1 : serial;
  const ms = (adj - 1) * 86400000;
  const d = new Date(Date.UTC(1900, 0, 1) + ms);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

async function readSheet(
  filePath: string,
  sheetName: string,
): Promise<Record<string, unknown>[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const ws = workbook.getWorksheet(sheetName);
  if (!ws)
    throw new Error(
      `Sheet "${sheetName}" not found in ${path.basename(filePath)}`,
    );
  const headers: string[] = [];
  const rows: Record<string, unknown>[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      row.eachCell({ includeEmpty: true }, (cell) => {
        headers.push(String(cell.value ?? ""));
      });
    } else {
      const obj: Record<string, unknown> = {};
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const key = headers[colNumber - 1];
        if (key !== undefined) obj[key] = cell.value ?? null;
      });
      rows.push(obj);
    }
  });
  return rows;
}

function findFile(pattern: string): string {
  const files = fs.readdirSync(ASSETS_PATH);
  const match = files.find((f) => f.startsWith(pattern));
  if (!match)
    throw new Error(`File matching "${pattern}" not found in attached_assets/`);
  return path.join(ASSETS_PATH, match);
}

async function batchInsert(
  client: any,
  table: string,
  columns: string[],
  rows: (string | null)[][],
  batchSize = 300,
) {
  if (rows.length === 0) return 0;
  let inserted = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const params: (string | null)[] = [];
    const placeholders = batch.map((row, ri) => {
      const rowPlaceholders = row.map((_, ci) => `$${params.length + ci + 1}`);
      params.push(...row);
      return `(${rowPlaceholders.join(", ")})`;
    });
    await client.query(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${placeholders.join(", ")}`,
      params,
    );
    inserted += batch.length;
  }
  return inserted;
}

async function runImport() {
  const client = await pool.connect();
  try {
    importStatus.state = "running";
    importStatus.step = "ກຳລັງ Truncate ຕາຕະລາງ...";
    importStatus.progress = 0;
    importStatus.logs = [];
    importStatus.rowCounts = {};
    importStatus.error = null;
    importStatus.startedAt = new Date().toISOString();
    importStatus.finishedAt = null;

    await client.query("BEGIN");

    // ─── Step 1: TRUNCATE all tables ───────────────────────────────────────────
    log("Step 1: TRUNCATE all tables...");
    importStatus.step = "Step 1: TRUNCATE tables";
    importStatus.progress = 1;

    await client.query("TRUNCATE TABLE laofida_tax_detail CASCADE");
    await client.query("TRUNCATE TABLE laofida_filing_info CASCADE");
    await client.query("TRUNCATE TABLE laofida_smarttax CASCADE");
    await client.query("TRUNCATE TABLE concession_fees CASCADE");
    await client.query("TRUNCATE TABLE laofida_company_info CASCADE");
    await client.query("TRUNCATE TABLE companies CASCADE");

    const sequences = [
      "laofida_tax_detail_id_seq",
      "laofida_filing_info_id_seq",
      "laofida_smarttax_id_seq",
      "concession_fees_id_seq",
      "laofida_company_info_id_seq",
      "companies_id_seq",
    ];
    for (const seq of sequences) {
      try {
        await client.query(`ALTER SEQUENCE ${seq} RESTART WITH 1`);
      } catch (e: any) {
        log(`  Warning: could not reset sequence ${seq}: ${e.message}`);
      }
    }
    log("  TRUNCATE done.");

    // ─── Step 2: companies + laofida_company_info ───────────────────────────────
    log("Step 2: Import 01_companies.xlsx → companies + laofida_company_info");
    importStatus.step = "Step 2: Import companies";
    importStatus.progress = 2;

    const companiesFile = findFile("01_companies");
    const companiesRows = await readSheet(companiesFile, "companies");
    log(`  companies sheet: ${companiesRows.length} rows`);

    const companyInserts: (string | null)[][] = [];
    for (const r of companiesRows) {
      if (isSumRow(r, "name_lao")) continue;
      const nameLao = parseStr(r["name_lao"]);
      if (!nameLao) continue;
      companyInserts.push([
        parseStr(r["id"]),
        parseTin(r["tin"]),
        parseStr(r["concession_name"]),
        nameLao,
        parseStr(r["invest_country"]),
        parseStr(r["invest_ratio"]),
        parseStr(r["license_no"]),
        parseStr(r["license_date"]),
        parseStr(r["capital_kip"]),
        parseStr(r["capital_usd"]),
        parseStr(r["currency"]),
        parseDecimal(r["rent_rate"]),
        parseDecimal(r["project_value"]),
        parseStr(r["website"]),
        parseStr(r["email"]),
        parseStr(r["director"]),
        parseStr(r["phone"]),
        parseStr(r["stage"]),
        parseStr(r["minerals"]),
        parseDecimal(r["area"]),
        parseStr(r["village"]),
        parseStr(r["district"]),
        parseStr(r["province"]),
        parseStr(r["latitude"]),
        parseStr(r["longitude"]),
        parseStr(r["contract_date"]),
        parseStr(r["contract_expiry"]),
        parseStr(r["status"]) ?? "active",
        parseStr(r["status_type"]),
        parseStr(r["lifecycle_stage"]),
        parseStr(r["business_reg_no"]),
        parseStr(r["business_reg_date"]),
        parseStr(r["business_reg_expiry"]),
        parseStr(r["land_lease_no"]),
        parseStr(r["land_lease_date"]),
        parseStr(r["land_lease_expiry"]),
        parseDecimal(r["land_lease_rate_lak"]),
      ]);
    }

    const companyCols = [
      "id",
      "tin",
      "concession_name",
      "name_lao",
      "invest_country",
      "invest_ratio",
      "license_no",
      "license_date",
      "capital_kip",
      "capital_usd",
      "currency",
      "rent_rate",
      "project_value",
      "website",
      "email",
      "director",
      "phone",
      "stage",
      "minerals",
      "area",
      "village",
      "district",
      "province",
      "latitude",
      "longitude",
      "contract_date",
      "contract_expiry",
      "status",
      "status_type",
      "lifecycle_stage",
      "business_reg_no",
      "business_reg_date",
      "business_reg_expiry",
      "land_lease_no",
      "land_lease_date",
      "land_lease_expiry",
      "land_lease_rate_lak",
    ];
    const companiesInserted = await batchInsert(
      client,
      "companies",
      companyCols,
      companyInserts,
    );
    log(`  Inserted ${companiesInserted} companies`);

    const companyInfoRows = await readSheet(companiesFile, "company_info");
    log(`  company_info sheet: ${companyInfoRows.length} rows`);

    const companyInfoInserts: (string | null)[][] = [];
    for (const r of companyInfoRows) {
      const tin = parseTin(r["tin"]);
      if (!tin) continue;
      companyInfoInserts.push([
        parseStr(r["id"]),
        tin,
        parseStr(r["co_nm"]),
        parseStr(r["hp_no"]),
        parseStr(r["nat_tp"]),
        parseStr(r["road_nm"]),
        parseStr(r["taxr_fam_nm"]),
        parseStr(r["taxr_gv_nm"]),
        parseStr(r["tel_no"]),
        parseStr(r["busn_opr_stat_tp"]),
        parseStr(r["source_api"]) ?? "excel_import",
        parseTimestamp(r["fetched_at"]) ?? new Date().toISOString(),
      ]);
    }

    const companyInfoCols = [
      "id",
      "tin",
      "co_nm",
      "hp_no",
      "nat_tp",
      "road_nm",
      "taxr_fam_nm",
      "taxr_gv_nm",
      "tel_no",
      "busn_opr_stat_tp",
      "source_api",
      "fetched_at",
    ];
    const companyInfoInserted = await batchInsert(
      client,
      "laofida_company_info",
      companyInfoCols,
      companyInfoInserts,
    );
    log(`  Inserted ${companyInfoInserted} laofida_company_info`);

    // ─── Step 3: concession_fees ─────────────────────────────────────────────────
    log("Step 3: Import 03_concession_fees.xlsx → concession_fees");
    importStatus.step = "Step 3: Import concession_fees";
    importStatus.progress = 3;

    const feesFile = findFile("03_concession_fees");
    const feesRows = await readSheet(feesFile, "concession_fees");
    log(`  concession_fees sheet: ${feesRows.length} rows`);

    const feesInserts: (string | null)[][] = [];
    for (const r of feesRows) {
      if (isSumRow(r, "company_name")) continue;
      const tin = parseTin(r["tin"]);
      if (!tin && !parseStr(r["company_name"])) continue;
      feesInserts.push([
        parseStr(r["id"]),
        parseStr(r["row_no"]),
        tin,
        parseStr(r["company_name"]),
        parseStr(r["payment_period"]),
        parseDecimal(r["contract_usd"]),
        parseDecimal(r["exchange_rate"]),
        parseDecimal(r["contract_lak"]),
        parseDecimal(r["central_usd"]),
        parseDecimal(r["central_lak"]),
        parseDecimal(r["central_total_lak"]),
        parseStr(r["province"]),
        parseDecimal(r["provincial_usd"]),
        parseDecimal(r["provincial_lak"]),
        parseDecimal(r["provincial_total_lak"]),
        parseStr(r["note"]),
        parseStr(r["month_group"]),
      ]);
    }

    const feesCols = [
      "id",
      "row_no",
      "tin",
      "company_name",
      "payment_period",
      "contract_usd",
      "exchange_rate",
      "contract_lak",
      "central_usd",
      "central_lak",
      "central_total_lak",
      "province",
      "provincial_usd",
      "provincial_lak",
      "provincial_total_lak",
      "note",
      "month_group",
    ];
    const feesInserted = await batchInsert(
      client,
      "concession_fees",
      feesCols,
      feesInserts,
    );
    log(`  Inserted ${feesInserted} concession_fees`);

    // ─── Step 4-6: laofida_filing_info + laofida_tax_detail from 3 files ────────
    const taxFiles = [
      { file: "04_taxes", sheet: "ອາກອນທັງໝົດ", label: "04_taxes.xlsx" },
      {
        file: "06_fees_services",
        sheet: "ຄ່າທຳນຽມ ແລະ ຄ່າບໍລິການ",
        label: "06_fees_services.xlsx",
      },
      { file: "07_penalties", sheet: "ຄ່າປັບໄໝ", label: "07_penalties.xlsx" },
    ];

    for (let fi = 0; fi < taxFiles.length; fi++) {
      const { file, sheet, label } = taxFiles[fi];
      const stepNum = 4 + fi;
      log(
        `Step ${stepNum}: Import ${label} → laofida_filing_info + laofida_tax_detail`,
      );
      importStatus.step = `Step ${stepNum}: Import ${label}`;
      importStatus.progress = stepNum;

      const taxFile = findFile(file);
      const taxRows = await readSheet(taxFile, sheet);
      log(`  Sheet "${sheet}": ${taxRows.length} rows`);

      const filingInserts: (string | null)[][] = [];
      const detailInserts: (string | null)[][] = [];

      for (const r of taxRows) {
        const taxTypeCode = parseStr(r["tax_type_code"]);
        if (
          taxTypeCode &&
          (taxTypeCode.startsWith("ລວມ") ||
            taxTypeCode.startsWith("Total") ||
            taxTypeCode.startsWith("TOTAL"))
        ) {
          continue;
        }

        const tin = parseTin(r["tin"]);
        if (!tin) continue;

        filingInserts.push([
          tin,
          parseStr(r["year"]),
          parseStr(r["barcd"]),
          taxTypeCode,
          parseDecimal(r["total_amount"]),
          parseDate(r["paid_date"]),
          parseStr(r["ref_no"]),
        ]);

        detailInserts.push([
          parseStr(r["id"]),
          tin,
          parseStr(r["barcd"]),
          parseStr(r["year"]),
          taxTypeCode,
          parseStr(r["tax_type_name"]),
          parseDate(r["period_from"]),
          parseDate(r["period_to"]),
          parseDecimal(r["base_amount"]),
          parseDecimal(r["tax_rate"]),
          parseDecimal(r["tax_amount"]),
          parseDecimal(r["penalty_amount"]),
          parseDecimal(r["interest_amount"]),
          parseDecimal(r["total_amount"]),
          parseStr(r["currency"]) ?? "LAK",
          parseDate(r["paid_date"]),
          parseStr(r["status"]) ?? "paid",
          parseStr(r["ref_no"]),
        ]);
      }

      const filingCols = [
        "tin",
        "year",
        "barcd",
        "filing_type",
        "pay_amt",
        "payment_date",
        "payment_ref",
      ];
      const detailCols = [
        "id",
        "tin",
        "barcd",
        "year",
        "tax_type_code",
        "tax_type_name",
        "period_from",
        "period_to",
        "base_amount",
        "tax_rate",
        "tax_amount",
        "penalty_amount",
        "interest_amount",
        "total_amount",
        "currency",
        "paid_date",
        "status",
        "ref_no",
      ];

      for (let i = 0; i < filingInserts.length; i += 300) {
        const batchFiling = filingInserts.slice(i, i + 300);
        const batchDetail = detailInserts.slice(i, i + 300);
        const params: (string | null)[] = [];
        const placeholders = batchFiling.map((row) => {
          const rowPlaceholders = row.map(
            (_, ci) => `$${params.length + ci + 1}`,
          );
          params.push(...row);
          return `(${rowPlaceholders.join(", ")})`;
        });
        const filingResult = await client.query(
          `INSERT INTO laofida_filing_info (${filingCols.join(", ")}) VALUES ${placeholders.join(", ")} RETURNING id`,
          params,
        );
        const filingIds = filingResult.rows.map((r: any) => r.id);

        const detailWithFiling: (string | null)[][] = batchDetail.map(
          (row, idx) => [...row, String(filingIds[idx])],
        );
        const detailColsWithFiling = [...detailCols, "filing_id"];
        await batchInsert(
          client,
          "laofida_tax_detail",
          detailColsWithFiling,
          detailWithFiling,
          300,
        );
      }
      log(
        `  Inserted ${filingInserts.length} filing + detail rows from ${label}`,
      );
    }

    // ─── Step 7: laofida_smarttax ────────────────────────────────────────────────
    log("Step 7: Import 05_duties.xlsx → laofida_smarttax");
    importStatus.step = "Step 7: Import laofida_smarttax";
    importStatus.progress = 7;

    const dutiesFile = findFile("05_duties");
    const dutiesRows = await readSheet(dutiesFile, "ພາສີທັງໝົດ");
    log(`  Sheet "ພາສີທັງໝົດ": ${dutiesRows.length} rows`);

    const smarttaxInserts: (string | null)[][] = [];
    for (const r of dutiesRows) {
      if (isSumRow(r, "type")) continue;
      const tin = parseTin(r["tin"]);
      if (!tin) continue;

      const type = parseStr(r["type"]);
      if (!type) continue;

      smarttaxInserts.push([
        parseStr(r["id"]),
        tin,
        type,
        parseStr(r["instance_id"]),
        parseStr(r["ide_cuo_cod"]),
        parseStr(r["ide_cuo_nam"]),
        parseStr(r["ide_reg_nbr"]),
        parseTimestamp(r["ide_reg_dat"]),
        parseStr(r["dec_cod"]),
        parseStr(r["tar_hsc"]),
        parseStr(r["gds_dsc_v"]),
        parseDecimal(r["tar_sup_qty"]),
        parseStr(r["tar_sup_cod"]),
        parseDecimal(r["vit_wgt_net"]),
        parseStr(r["gen_cty_ept_cod"]),
        parseStr(r["gen_cty_des_cod"]),
        parseStr(r["gds_org_cty"]),
        parseDecimal(r["cdrat"]),
        parseDecimal(r["cd"]),
        parseDecimal(r["excrat"]),
        parseDecimal(r["exc"]),
        parseDecimal(r["vatrat"]),
        parseDecimal(r["vat"]),
        parseDecimal(r["btrat"]),
        parseDecimal(r["bt"]),
        parseDecimal(r["totaltax"]),
        parseDecimal(r["total"]),
        parseDecimal(r["vit_inv_amt_fcx"]),
        parseStr(r["vgs_inv_cur_cod"]),
        parseDecimal(r["vgs_inv_cur_rat"]),
        parseStr(r["status"]),
        "2020-01-01",
        "2026-12-31",
      ]);
    }

    const smarttaxCols = [
      "id",
      "tin",
      "type",
      "instance_id",
      "ide_cuo_cod",
      "ide_cuo_nam",
      "ide_reg_nbr",
      "ide_reg_dat",
      "dec_cod",
      "tar_hsc",
      "gds_dsc_v",
      "tar_sup_qty",
      "tar_sup_cod",
      "vit_wgt_net",
      "gen_cty_ept_cod",
      "gen_cty_des_cod",
      "gds_org_cty",
      "cdrat",
      "cd",
      "excrat",
      "exc",
      "vatrat",
      "vat",
      "btrat",
      "bt",
      "totaltax",
      "total",
      "vit_inv_amt_fcx",
      "vgs_inv_cur_cod",
      "vgs_inv_cur_rat",
      "status",
      "from_date",
      "to_date",
    ];
    const smarttaxInserted = await batchInsert(
      client,
      "laofida_smarttax",
      smarttaxCols,
      smarttaxInserts,
    );
    log(`  Inserted ${smarttaxInserted} laofida_smarttax`);

    // ─── Fix sequences before COMMIT: advance to MAX(id) for all tables with explicit IDs ─
    log("Fixing sequences after explicit-id inserts...");
    const seqTablePairs: Array<[string, string]> = [
      ["companies_id_seq", "companies"],
      ["laofida_company_info_id_seq", "laofida_company_info"],
      ["concession_fees_id_seq", "concession_fees"],
      ["laofida_filing_info_id_seq", "laofida_filing_info"],
      ["laofida_tax_detail_id_seq", "laofida_tax_detail"],
      ["laofida_smarttax_id_seq", "laofida_smarttax"],
    ];
    for (const [seq, tbl] of seqTablePairs) {
      try {
        await client.query(
          `SELECT setval('${seq}', COALESCE((SELECT MAX(id) FROM ${tbl}), 1), true)`,
        );
      } catch (e: any) {
        log(`  Warning: could not setval ${seq}: ${e.message}`);
      }
    }
    log("  Sequences updated.");

    await client.query("COMMIT");

    // ─── Step 8: Count rows ───────────────────────────────────────────────────────
    log("Step 8: Verifying row counts...");
    importStatus.step = "Step 8: Verifying";
    importStatus.progress = 8;

    const tables = [
      "companies",
      "laofida_company_info",
      "concession_fees",
      "laofida_filing_info",
      "laofida_tax_detail",
      "laofida_smarttax",
    ];
    const rowCounts: Record<string, number> = {};
    for (const t of tables) {
      const { rows } = await pool.query(
        `SELECT COUNT(*)::int as cnt FROM ${t}`,
      );
      rowCounts[t] = rows[0].cnt;
    }
    importStatus.rowCounts = rowCounts;
    log("  Row counts: " + JSON.stringify(rowCounts));

    importStatus.state = "completed";
    importStatus.step = "ສຳເລັດ";
    importStatus.finishedAt = new Date().toISOString();
    log("✅ Import completed successfully!");
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch (err) { console.warn("[Ignored Error]", err); }
    importStatus.state = "error";
    importStatus.error = err.message;
    importStatus.finishedAt = new Date().toISOString();
    log(`❌ Import failed: ${err.message}`);
    console.error("[Excel Import] Fatal error:", err);
  } finally {
    client.release();
  }
}

router.post("/import/token", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "email and password required" });
    return;
  }
  try {
    const { rows } = await pool.query(
      `SELECT id, email, role, status FROM system_users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    const user = rows[0];
    if (!user || user.status === "inactive") {
      res
        .status(401)
        .json({ error: "Invalid credentials or inactive account" });
      return;
    }
    if (!ADMIN_ROLES.has(user.role)) {
      res
        .status(403)
        .json({ error: "Access denied: Admin or Super Admin role required" });
      return;
    }
    const pwRes = await fetch(
      `http://127.0.0.1:${process.env["PORT"] ?? 4000}/api/auth/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
    );
    if (!pwRes.ok) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    const token = crypto.randomBytes(32).toString("hex");
    adminTokens.set(token, {
      token,
      email: user.email,
      role: user.role,
      expiresAt: Date.now() + TOKEN_TTL_MS,
    });
    res.json({ token, role: user.role, expiresIn: TOKEN_TTL_MS / 1000 });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/import/excel", async (req, res) => {
  if (!verifyAdminToken(req, res)) return;
  if (importStatus.state === "running") {
    res.status(409).json({ error: "Import is already running" });
    return;
  }

  importStatus = {
    state: "running",
    step: "ກຳລັງເລີ່ມ...",
    progress: 0,
    totalSteps: 8,
    logs: [],
    rowCounts: {},
    error: null,
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };

  runImport().catch(console.error);

  res.json({ message: "Import started", status: importStatus });
});

router.get("/import/status", (req, res) => {
  if (!verifyAdminToken(req, res)) return;
  res.json(importStatus);
});

export default router;
