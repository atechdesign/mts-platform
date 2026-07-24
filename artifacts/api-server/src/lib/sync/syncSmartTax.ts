import { db } from "../../db";
import {
  companiesTable,
  laofidaSmartTaxTable,
  laofidaSyncLogsTable,
} from "../../db/schema";
import { eq, isNotNull, isNull, ne, and, inArray, or, sql } from "drizzle-orm";
import { getToken } from "./tokenManager.js";

const REQUEST_DELAY_MS = 1_000;
const SMARTTAX_TIMEOUT_MS = 12_000;
const MINERAL_STAGES = ["ສຳຫຼວດ", "ຂຸດຄົ້ນ", "ກໍ່ສ້າງ", "ຊອກຄົ້ນ", "ວິພາກ"];

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseNum(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : String(n);
}

function parseTs(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(v as string);
  return isNaN(d.getTime()) ? null : d;
}

async function getAllTins(stages: string[] = []): Promise<string[]> {
  const targetStages = stages.length > 0 ? stages : MINERAL_STAGES;
  const rows = await db
    .select({ tin: companiesTable.tin })
    .from(companiesTable)
    .where(
      and(
        isNotNull(companiesTable.tin),
        ne(companiesTable.tin, ""),
        or(isNull(companiesTable.deleted), eq(companiesTable.deleted, false)),
        isNotNull(companiesTable.stage),
        ne(companiesTable.stage, ""),
        inArray(companiesTable.stage, targetStages),
      ),
    );
  return rows.map((r) => r.tin!).filter(Boolean);
}

async function getIncrementalFromDate(): Promise<string> {
  const result = await db.execute(
    sql`SELECT MAX(ide_reg_dat) as last_date FROM laofida_smarttax`,
  );
  const lastDate = (result.rows[0] as any)?.last_date;
  if (lastDate) {
    const d = new Date(lastDate);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return "2024-01-01";
}

export async function syncSmartTax(
  triggeredBy = "manual",
  years: number[] = [2024, 2025, 2026],
  stages: string[] = [],
  mode: "incremental" | "full" = "incremental",
): Promise<{
  success: boolean;
  processed: number;
  errors: number;
  logId: number;
}> {
  const tins = await getAllTins(stages);
  const types = ["EX", "IM"] as const;

  if (mode === "full") {
    console.log("[SyncSmartTax] Full refresh: truncating laofida_smarttax");
    await db.execute(sql`TRUNCATE laofida_smarttax RESTART IDENTITY`);
  }

  const minYear = Math.min(...years);
  const fromDate =
    mode === "incremental"
      ? await getIncrementalFromDate()
      : `${minYear}-01-01`;
  const toDate = new Date().toISOString().slice(0, 10);

  const [log] = await db
    .insert(laofidaSyncLogsTable)
    .values({
      jobType: "smarttax",
      status: "running",
      totalTins: tins.length,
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
    `[SyncSmartTax] Started: ${tins.length} TINs × 2 types (mode=${mode}, from=${fromDate})`,
  );

  try {
    for (const tin of tins) {
      try {
        for (const type of types) {
          const controller = new AbortController();
          const timer = setTimeout(
            () => controller.abort(),
            SMARTTAX_TIMEOUT_MS,
          );

          let res: Response;
          try {
            const token = await getToken();
            const apiBase =
              process.env["LAOFIDA_API_BASE"] ||
              "http://202.137.155.37:38182/aidc/laofida";
            res = await fetch(`${apiBase}/smarttax`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                tin,
                from_date: fromDate,
                to_date: toDate,
                type,
              }),
              signal: controller.signal,
            });
          } finally {
            clearTimeout(timer);
          }

          if (!res!.ok) {
            errors++;
            errorList.push(`${tin}/${type}: HTTP ${res!.status}`);
          } else {
            const data = (await res!.json()) as {
              data?: any[];
              filingInfo?: any[];
            };
            const rows = data.data ?? data.filingInfo ?? [];

            if (rows.length > 0) {
              const inserts = rows.map((r: any) => ({
                tin,
                type,
                fromDate,
                toDate,
                instanceId: r.instance_id ?? r.instanceid ?? null,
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
                tarHsc:
                  r.tar_hsc ??
                  (r.tar_hsc_nb1
                    ? `${r.tar_hsc_nb1}${r.tar_hsc_nb2 ?? ""}`
                    : null),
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
        }
      } catch (err: any) {
        if (err.name === "AbortError" || err.message?.includes("abort")) {
          noData++;
        } else {
          errors++;
          errorList.push(`${tin}: ${err.message}`);
          console.error(`[SyncSmartTax] Error for TIN ${tin}:`, err.message);
        }
      }

      processed++;
      await db
        .update(laofidaSyncLogsTable)
        .set({
          processedTins: processed,
          successCount: success,
          errorCount: errors,
        })
        .where(eq(laofidaSyncLogsTable.id, logId));

      await delay(REQUEST_DELAY_MS);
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
    `[SyncSmartTax] Done: ${success} with-data, ${noData} no-data, ${errors} errors`,
  );
  return {
    success: success > 0 || errors < processed,
    processed,
    errors,
    logId,
  };
}
