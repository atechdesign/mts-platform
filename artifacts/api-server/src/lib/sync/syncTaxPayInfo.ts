import { db } from "../../db";
import {
  companiesTable,
  laofidaCompanyInfoTable,
  laofidaFilingInfoTable,
  laofidaSyncLogsTable,
  laofidaTaxDetailTable,
} from "../../db/schema";
import { eq, isNotNull, isNull, ne, and, inArray, or, sql } from "drizzle-orm";
import { apiCall } from "./tokenManager.js";

const REQUEST_DELAY_MS = 500;
const MINERAL_STAGES = ["ສຳຫຼວດ", "ຂຸດຄົ້ນ", "ກໍ່ສ້າງ", "ຊອກຄົ້ນ", "ວິພາກ"];

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function parsePaymentDate(raw: string | null | undefined): string | null {
  if (!raw || raw.trim() === "") return null;
  const s = raw.trim();
  if (s.length === 8 && /^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  return s;
}

function parsePayAmt(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return isNaN(n) ? null : String(n);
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

export async function syncTaxPayInfo(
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

  if (mode === "full") {
    console.log("[SyncTaxPayInfo] Full refresh: truncating tables");
    await db.execute(
      sql`TRUNCATE laofida_tax_detail, laofida_filing_info, laofida_company_info RESTART IDENTITY CASCADE`,
    );
  }

  const [log] = await db
    .insert(laofidaSyncLogsTable)
    .values({
      jobType: "tax-pay-info",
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
  const errorList: string[] = [];

  console.log(
    `[SyncTaxPayInfo] Started: ${tins.length} TINs × ${years.length} years (mode=${mode})`,
  );

  try {
    for (const tin of tins) {
      try {
        for (const year of years) {
          const data = (await apiCall("/tax-pay-info-using-tin-per-year", {
            TIN: tin,
            YEAR: year,
          })) as { companyInfo?: any[]; filingInfo?: any[] };

          if (data.companyInfo?.length) {
            const ci = data.companyInfo[0];
            const [existing] = await db
              .select({ id: laofidaCompanyInfoTable.id })
              .from(laofidaCompanyInfoTable)
              .where(eq(laofidaCompanyInfoTable.tin, tin))
              .limit(1);

            if (existing) {
              await db
                .update(laofidaCompanyInfoTable)
                .set({
                  coNm: ci.co_nm ?? null,
                  hpNo: ci.hp_no ?? null,
                  natTp: ci.nat_tp ?? null,
                  roadNm: ci.road_nm ?? null,
                  taxrFamNm: ci.taxr_fam_nm ?? null,
                  taxrGvNm: ci.taxr_gv_nm ?? null,
                  telNo: ci.tel_no ?? null,
                  busnOprStatTp: ci.busn_opr_stat_tp ?? null,
                  updatedAt: new Date(),
                })
                .where(eq(laofidaCompanyInfoTable.id, existing.id));
            } else {
              await db.insert(laofidaCompanyInfoTable).values({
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
              });
            }
          }

          if (data.filingInfo?.length) {
            for (const fi of data.filingInfo) {
              const barcd = fi.barcd ?? null;

              const inserted = await db
                .insert(laofidaFilingInfoTable)
                .values({
                  tin,
                  year,
                  barcd,
                  filingType: fi.tax_type_code ?? fi.filing_type ?? null,
                  payAmt: parsePayAmt(fi.total_amount ?? fi.pay_amt),
                  paymentDate: parsePaymentDate(
                    fi.paid_date ?? fi.payment_date,
                  ),
                  paymentRef: fi.ref_no ?? fi.payment_ref ?? null,
                })
                .onConflictDoNothing({
                  target: [
                    laofidaFilingInfoTable.tin,
                    laofidaFilingInfoTable.barcd,
                  ],
                })
                .returning({ id: laofidaFilingInfoTable.id });

              let filingId = inserted[0]?.id ?? null;
              if (filingId === null && barcd) {
                const [existing] = await db
                  .select({ id: laofidaFilingInfoTable.id })
                  .from(laofidaFilingInfoTable)
                  .where(
                    and(
                      eq(laofidaFilingInfoTable.tin, tin),
                      eq(laofidaFilingInfoTable.barcd, barcd),
                    ),
                  )
                  .limit(1);
                filingId = existing?.id ?? null;
              }

              if (filingId !== null) {
                await db
                  .insert(laofidaTaxDetailTable)
                  .values({
                    filingId,
                    tin,
                    barcd,
                    year,
                    taxTypeCode: fi.tax_type_code ?? null,
                    taxTypeName: fi.tax_type_name ?? null,
                    periodFrom: fi.period_from ?? null,
                    periodTo: fi.period_to ?? null,
                    baseAmount: parsePayAmt(fi.base_amount),
                    taxRate: parsePayAmt(fi.tax_rate),
                    taxAmount: parsePayAmt(fi.tax_amount),
                    penaltyAmount: parsePayAmt(fi.penalty_amount),
                    interestAmount: parsePayAmt(fi.interest_amount),
                    totalAmount: parsePayAmt(fi.total_amount),
                    currency: fi.currency ?? "LAK",
                    paidDate: parsePaymentDate(fi.paid_date ?? fi.payment_date),
                    status: fi.status ?? "paid",
                    refNo: fi.ref_no ?? null,
                    rawData: JSON.stringify(fi),
                  })
                  .onConflictDoNothing({
                    target: [laofidaTaxDetailTable.filingId],
                  });
              }
            }
          }
        }
        success++;
      } catch (err: any) {
        errors++;
        errorList.push(`${tin}: ${err.message}`);
        console.error(`[SyncTaxPayInfo] Error for TIN ${tin}:`, err.message);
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

  console.log(`[SyncTaxPayInfo] Done: ${success} ok, ${errors} errors`);
  return {
    success: success > 0 || errors < processed,
    processed,
    errors,
    logId,
  };
}
