import { db } from "../db";
import {
  companiesTable,
  laofidaCompanyInfoTable,
  laofidaFilingInfoTable,
  laofidaSmartTaxTable,
  laofidaSyncLogsTable,
  laofidaTaxDetailTable,
} from "../db/schema";
import { eq, isNotNull, isNull, ne, and, inArray, or } from "drizzle-orm";

const BASE_URL =
  process.env["LAOFIDA_API_BASE"] || "http://202.137.155.37:38182/aidc/laofida";
const USERNAME = process.env["LAOFIDA_USERNAME"] || "";
const PASSWORD = process.env["LAOFIDA_PASSWORD"] || "";
if (!USERNAME || !PASSWORD) {
  console.warn(
    "[laofida-sync] LAOFIDA_USERNAME/LAOFIDA_PASSWORD not set — gateway sync will fail to authenticate",
  );
}
const REQUEST_DELAY_MS = 600;

function parsePaymentDate(raw: string | null | undefined): string | null {
  if (!raw || raw.trim() === "") return null;
  const s = raw.trim();
  if (s.length === 8 && /^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  return s;
}

function parsePayAmt(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return isNaN(n) ? null : String(n);
}

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

export async function getToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }
  const res = await fetch(`${BASE_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Login failed: ${res.status}`);
  const json = (await res.json()) as {
    success: boolean;
    data: { token: string };
  };
  if (!json.success || !json.data?.token)
    throw new Error("Login response invalid");
  cachedToken = json.data.token;
  tokenExpiry = Date.now() + 23 * 60 * 60 * 1000;
  console.log("[LaoFIDA] Token refreshed");
  return cachedToken;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

const MINERAL_STAGES = ["ສຳຫຼວດ", "ຂຸດຄົ້ນ", "ກໍ່ສ້າງ", "ຊອກຄົ້ນ", "ວິພາກ"];

async function getAllTins(stages: string[] = []): Promise<string[]> {
  const targetStages = stages.length > 0 ? stages : MINERAL_STAGES;
  const conditions = [
    isNotNull(companiesTable.tin),
    ne(companiesTable.tin, ""),
    or(isNull(companiesTable.deleted), eq(companiesTable.deleted, false)),
    isNotNull(companiesTable.stage),
    ne(companiesTable.stage, ""),
    inArray(companiesTable.stage, targetStages),
  ];
  const rows = await db
    .select({ tin: companiesTable.tin, stage: companiesTable.stage })
    .from(companiesTable)
    .where(and(...conditions));
  console.log(
    `[LaoFIDA] getTins: ${rows.length} mineral companies (stages: ${targetStages.join(",")})`,
  );
  return rows.map((r) => r.tin!).filter(Boolean);
}

export async function syncTaxPayInfo(
  triggeredBy = "scheduler",
  years: number[] = [2024, 2025, 2026],
  stages: string[] = [],
): Promise<{
  success: boolean;
  processed: number;
  errors: number;
  logId: number;
}> {
  const tins = await getAllTins(stages);

  const [log] = await db
    .insert(laofidaSyncLogsTable)
    .values({
      jobType: "tax-pay-info",
      status: "running",
      totalTins: tins.length * years.length,
      processedTins: 0,
      successCount: 0,
      errorCount: 0,
      triggeredBy,
    })
    .returning({ id: laofidaSyncLogsTable.id });

  const logId = log!.id;
  let processed = 0;
  let success = 0;
  let errors = 0;
  const errorList: string[] = [];

  console.log(
    `[LaoFIDA] tax-pay-info sync started: ${tins.length} TINs × ${years.length} years`,
  );
  try {
    const token = await getToken();

    for (const tin of tins) {
      for (const year of years) {
        try {
          const res = await fetch(
            `${BASE_URL}/tax-pay-info-using-tin-per-year`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ TIN: tin, YEAR: year }),
              signal: AbortSignal.timeout(15000),
            },
          );

          if (!res.ok) {
            errors++;
            errorList.push(`${tin}/${year}: HTTP ${res.status}`);
          } else {
            const data = (await res.json()) as {
              companyInfo?: any[];
              filingInfo?: any[];
            };

            if (data.companyInfo?.length) {
              const ci = data.companyInfo[0];
              await db
                .insert(laofidaCompanyInfoTable)
                .values({
                  tin,
                  coNm: ci.co_nm ?? null,
                  hpNo: ci.hp_no ?? null,
                  natTp: ci.nat_tp ?? null,
                  roadNm: ci.road_nm ?? null,
                  taxrFamNm: ci.taxr_fam_nm ?? null,
                  taxrGvNm: ci.taxr_gv_nm ?? null,
                  telNo: ci.tel_no ?? null,
                  unitNo: ci.unit_no ?? null,
                  busnOprStatTp: ci.busn_opr_stat_tp ?? null,
                  sourceApi: "tax-pay-info",
                  updatedAt: new Date(),
                })
                .onConflictDoNothing();
            }

            if (data.filingInfo?.length) {
              for (const fi of data.filingInfo) {
                const barcd = fi.barcd ?? null;
                const filingValues = {
                  tin,
                  year,
                  barcd,
                  filingType: fi.filing_type ?? null,
                  payAmt: parsePayAmt(fi.pay_amt),
                  paymentDate: parsePaymentDate(fi.payment_date),
                  paymentRef: fi.payment_ref ?? null,
                };

                const inserted = await db
                  .insert(laofidaFilingInfoTable)
                  .values(filingValues)
                  .onConflictDoNothing({
                    target: [
                      laofidaFilingInfoTable.tin,
                      laofidaFilingInfoTable.barcd,
                    ],
                  })
                  .returning({ id: laofidaFilingInfoTable.id });

                let filingId: number | null = inserted[0]?.id ?? null;
                if (filingId === null) {
                  const [existing] = await db
                    .select({ id: laofidaFilingInfoTable.id })
                    .from(laofidaFilingInfoTable)
                    .where(
                      and(
                        eq(laofidaFilingInfoTable.tin, tin),
                        eq(laofidaFilingInfoTable.barcd, barcd ?? ""),
                      ),
                    )
                    .limit(1);
                  filingId = existing?.id ?? null;
                }

                if (filingId !== null) {
                  const paidAmt = parsePayAmt(fi.pay_amt);
                  await db
                    .insert(laofidaTaxDetailTable)
                    .values({
                      filingId,
                      tin,
                      barcd,
                      year,
                      taxTypeCode: fi.filing_type ?? null,
                      taxTypeName: fi.filing_type ?? null,
                      taxAmount: paidAmt,
                      totalAmount: paidAmt,
                      paidDate: parsePaymentDate(fi.payment_date),
                      refNo: fi.payment_ref ?? null,
                      status: paidAmt ? "paid" : "pending",
                      rawData: JSON.stringify(fi),
                    })
                    .onConflictDoNothing({
                      target: [laofidaTaxDetailTable.filingId],
                    });
                }
              }
            }
            success++;
          }
        } catch (err: any) {
          errors++;
          errorList.push(`${tin}/${year}: ${err.message}`);
        }

        processed++;
        if (processed % 30 === 0) {
          await db
            .update(laofidaSyncLogsTable)
            .set({
              processedTins: processed,
              successCount: success,
              errorCount: errors,
            })
            .where(eq(laofidaSyncLogsTable.id, logId));
          console.log(
            `[LaoFIDA] tax-pay-info progress: ${processed}/${tins.length * years.length}`,
          );
        }

        await delay(REQUEST_DELAY_MS);
      }
    }
  } catch (err: any) {
    errorList.push(`Fatal: ${err.message}`);
    errors++;
  }

  await db
    .update(laofidaSyncLogsTable)
    .set({
      status:
        errors === 0
          ? "completed"
          : errors < processed
            ? "completed_with_errors"
            : "failed",
      processedTins: processed,
      successCount: success,
      errorCount: errors,
      errorDetails: errorList.slice(0, 50).join("\n") || null,
      finishedAt: new Date(),
    })
    .where(eq(laofidaSyncLogsTable.id, logId));

  console.log(
    `[LaoFIDA] tax-pay-info sync done: ${success} ok, ${errors} errors`,
  );
  return {
    success: errors < processed || success > 0,
    processed,
    errors,
    logId,
  };
}

function parseNum(v: any): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : String(n);
}

function parseTs(v: any): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export async function syncSmartTax(
  triggeredBy = "scheduler",
  years: number[] = [2024, 2025, 2026],
  stages: string[] = [],
): Promise<{
  success: boolean;
  processed: number;
  errors: number;
  logId: number;
}> {
  const tins = await getAllTins(stages);
  const types = ["IM", "EX"] as const;
  const minYear = Math.min(...years);
  const FROM_DATE = `${minYear}-01-01`;
  const TO_DATE = new Date().toISOString().slice(0, 10);
  // SmartTax API: TINs NOT in the system cause server to hang indefinitely.
  // Use short timeout (12s) and treat AbortError as "no data" (not an error).
  const SMARTTAX_TIMEOUT_MS = 12000;

  const [log] = await db
    .insert(laofidaSyncLogsTable)
    .values({
      jobType: "smarttax",
      status: "running",
      totalTins: tins.length * types.length,
      processedTins: 0,
      successCount: 0,
      errorCount: 0,
      triggeredBy,
    })
    .returning({ id: laofidaSyncLogsTable.id });

  const logId = log!.id;
  let processed = 0;
  let success = 0;
  let errors = 0;
  let noData = 0;
  const errorList: string[] = [];

  console.log(
    `[LaoFIDA] smarttax sync started: ${tins.length} TINs × ${types.length} types`,
  );
  try {
    const token = await getToken();

    for (const tin of tins) {
      for (const type of types) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(
            () => controller.abort(),
            SMARTTAX_TIMEOUT_MS,
          );

          let res: Response;
          try {
            res = await fetch(`${BASE_URL}/smarttax`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                tin,
                from_date: FROM_DATE,
                to_date: TO_DATE,
                type,
              }),
              signal: controller.signal,
            });
          } finally {
            clearTimeout(timer);
          }

          if (!res.ok) {
            errors++;
            errorList.push(`${tin}/${type}: HTTP ${res.status}`);
          } else {
            const data = (await res.json()) as { data?: any[] };
            const rows = data.data ?? [];

            if (rows.length > 0) {
              const inserts = rows.map((r: any) => ({
                tin,
                type,
                fromDate: FROM_DATE,
                toDate: TO_DATE,
                instanceId: r.instanceid ?? null,
                ideCuoCod: r.ide_cuo_cod ?? null,
                ideCuoNam: r.ide_cuo_nam ?? null,
                ideTypSad: r.ide_typ_sad ?? null,
                ideRegNbr: r.ide_reg_nbr ?? null,
                ideRegDat: parseTs(r.ide_reg_dat),
                ideRcpNbr: r.ide_rcp_nbr ?? null,
                ideRcpDat: parseTs(r.ide_rcp_dat),
                ideAstNbr: r.ide_ast_nbr ?? null,
                ideAstDat: parseTs(r.ide_ast_dat),
                cmpConCod: r.cmp_con_cod ?? null,
                cmpNam: r.cmp_nam ?? null,
                decCod: r.dec_cod ?? null,
                tarHsc: r.tar_hsc_nb1
                  ? `${r.tar_hsc_nb1}${r.tar_hsc_nb2 ?? ""}`
                  : null,
                gdsDscV: r.gds_dsc_v ?? null,
                tarSupQty: parseNum(r.tar_sup_qty),
                tarSupCod: r.tar_sup_cod ?? null,
                vitWgtGrs: parseNum(r.vit_wgt_grs),
                vitWgtNet: parseNum(r.vit_wgt_net),
                genCtyEptCod: r.gen_cty_ept_cod ?? null,
                genCtyDesCod: r.gen_cty_des_cod ?? null,
                gdsOrgCty: r.gds_org_cty ?? null,
                cdrat: parseNum(r.cdrat),
                cd: parseNum(r.cd),
                excrat: parseNum(r.excrat),
                exc: parseNum(r.exc),
                vatrat: parseNum(r.vatrat),
                vat: parseNum(r.vat),
                btrat: parseNum(r.btrat),
                bt: parseNum(r.bt),
                totaltax: parseNum(r.totaltax),
                total: parseNum(r.total),
                vitInvAmtFcx: parseNum(r.vit_inv_amt_fcx),
                vitInvAmtNmu: parseNum(r.vit_inv_amt_nmu),
                vgsInvCurCod: r.vgs_inv_cur_cod ?? null,
                vgsInvCurRat: parseNum(r.vgs_inv_cur_rat),
                status: r.status ?? null,
                ideMan: r.ide_man ?? null,
                modifiedOn: parseTs(r.modified_on),
              }));
              await db
                .insert(laofidaSmartTaxTable)
                .values(inserts)
                .onConflictDoNothing();
              success++;
            } else {
              noData++;
            }
          }
        } catch (err: any) {
          if (err.name === "AbortError" || err.message?.includes("abort")) {
            // Timeout = TIN not in SmartTax system → treat as no data
            noData++;
          } else {
            errors++;
            errorList.push(`${tin}/${type}: ${err.message}`);
          }
        }

        processed++;
        if (processed % 20 === 0) {
          await db
            .update(laofidaSyncLogsTable)
            .set({
              processedTins: processed,
              successCount: success,
              errorCount: errors,
            })
            .where(eq(laofidaSyncLogsTable.id, logId));
          console.log(
            `[LaoFIDA] smarttax ${processed}/${tins.length * types.length} | ok:${success} nodata:${noData} err:${errors}`,
          );
        }

        await delay(300);
      }
    }
  } catch (err: any) {
    errorList.push(`Fatal: ${err.message}`);
    errors++;
  }

  await db
    .update(laofidaSyncLogsTable)
    .set({
      status:
        errors === 0
          ? "completed"
          : errors < processed
            ? "completed_with_errors"
            : "failed",
      processedTins: processed,
      successCount: success,
      errorCount: errors,
      errorDetails: errorList.slice(0, 50).join("\n") || null,
      finishedAt: new Date(),
    })
    .where(eq(laofidaSyncLogsTable.id, logId));

  console.log(
    `[LaoFIDA] smarttax sync done: ${success} with-data, ${noData} no-data, ${errors} errors`,
  );
  return {
    success: errors < processed || success > 0,
    processed,
    errors,
    logId,
  };
}
