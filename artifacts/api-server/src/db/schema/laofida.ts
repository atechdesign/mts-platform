import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  numeric,
  date,
  index,
  foreignKey,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

export const laofidaCompanyInfoTable = pgTable(
  "laofida_company_info",
  {
    id: serial("id").primaryKey(),
    tin: text("tin").notNull(),
    coNm: text("co_nm"),
    hpNo: text("hp_no"),
    natTp: text("nat_tp"),
    roadNm: text("road_nm"),
    taxrFamNm: text("taxr_fam_nm"),
    taxrGvNm: text("taxr_gv_nm"),
    telNo: text("tel_no"),
    unitNo: text("unit_no"),
    busnOprStatTp: text("busn_opr_stat_tp"),
    sourceApi: text("source_api").notNull(),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("idx_laofida_company_tin").on(t.tin)],
);

export const laofidaFilingInfoTable = pgTable(
  "laofida_filing_info",
  {
    id: serial("id").primaryKey(),
    tin: text("tin").notNull(),
    year: integer("year"),
    barcd: text("barcd"),
    filingType: text("filing_type"),
    payAmt: numeric("pay_amt"),
    paymentDate: date("payment_date"),
    paymentRef: text("payment_ref"),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_laofida_filing_tin").on(t.tin),
    index("idx_laofida_filing_year").on(t.year),
  ],
);

export const laofidaSmartTaxTable = pgTable(
  "laofida_smarttax",
  {
    id: serial("id").primaryKey(),
    tin: text("tin").notNull(),
    type: text("type").notNull(),
    fromDate: date("from_date").notNull(),
    toDate: date("to_date").notNull(),
    instanceId: text("instance_id"),
    ideCuoCod: text("ide_cuo_cod"),
    ideCuoNam: text("ide_cuo_nam"),
    ideTypSad: text("ide_typ_sad"),
    ideRegNbr: text("ide_reg_nbr"),
    ideRegDat: timestamp("ide_reg_dat"),
    ideRcpNbr: text("ide_rcp_nbr"),
    ideRcpDat: timestamp("ide_rcp_dat"),
    ideAstNbr: text("ide_ast_nbr"),
    ideAstDat: timestamp("ide_ast_dat"),
    cmpConCod: text("cmp_con_cod"),
    cmpNam: text("cmp_nam"),
    decCod: text("dec_cod"),
    tarHsc: text("tar_hsc"),
    gdsDscV: text("gds_dsc_v"),
    tarSupQty: numeric("tar_sup_qty"),
    tarSupCod: text("tar_sup_cod"),
    vitWgtGrs: numeric("vit_wgt_grs"),
    vitWgtNet: numeric("vit_wgt_net"),
    genCtyEptCod: text("gen_cty_ept_cod"),
    genCtyDesCod: text("gen_cty_des_cod"),
    gdsOrgCty: text("gds_org_cty"),
    cdrat: numeric("cdrat"),
    cd: numeric("cd"),
    excrat: numeric("excrat"),
    exc: numeric("exc"),
    vatrat: numeric("vatrat"),
    vat: numeric("vat"),
    btrat: numeric("btrat"),
    bt: numeric("bt"),
    totaltax: numeric("totaltax"),
    total: numeric("total"),
    vitInvAmtFcx: numeric("vit_inv_amt_fcx"),
    vitInvAmtNmu: numeric("vit_inv_amt_nmu"),
    vgsInvCurCod: text("vgs_inv_cur_cod"),
    vgsInvCurRat: numeric("vgs_inv_cur_rat"),
    status: text("status"),
    ideMan: text("ide_man"),
    modifiedOn: timestamp("modified_on"),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_stax_tin").on(t.tin),
    index("idx_stax_type").on(t.type),
    index("idx_stax_cuo").on(t.ideCuoCod),
  ],
);

export const laofidaSyncLogsTable = pgTable("laofida_sync_logs", {
  id: serial("id").primaryKey(),
  jobType: text("job_type").notNull(),
  status: text("status").notNull().default("running"),
  totalTins: integer("total_tins").default(0),
  processedTins: integer("processed_tins").default(0),
  successCount: integer("success_count").default(0),
  errorCount: integer("error_count").default(0),
  errorDetails: text("error_details"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
  triggeredBy: text("triggered_by").default("scheduler"),
});

export const laofidaTaxDetailTable = pgTable(
  "laofida_tax_detail",
  {
    id: serial("id").primaryKey(),
    filingId: integer("filing_id"),
    tin: text("tin").notNull(),
    barcd: text("barcd"),
    year: integer("year"),
    taxTypeCode: text("tax_type_code"),
    taxTypeName: text("tax_type_name"),
    periodFrom: date("period_from"),
    periodTo: date("period_to"),
    baseAmount: numeric("base_amount"),
    taxRate: numeric("tax_rate"),
    taxAmount: numeric("tax_amount"),
    penaltyAmount: numeric("penalty_amount"),
    interestAmount: numeric("interest_amount"),
    totalAmount: numeric("total_amount"),
    currency: text("currency").default("LAK"),
    dueDate: date("due_date"),
    paidDate: date("paid_date"),
    status: text("status"),
    refNo: text("ref_no"),
    rawData: text("raw_data"),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.filingId],
      foreignColumns: [laofidaFilingInfoTable.id],
    }).onDelete("cascade"),
    index("idx_tax_detail_filing_id").on(t.filingId),
    index("idx_tax_detail_tin").on(t.tin),
    index("idx_tax_detail_barcd").on(t.barcd),
    index("idx_tax_detail_year").on(t.year),
  ],
);

// Persistent storage for LaoFIDA scheduler config (1 row per job).
// Without this table, scheduler settings live only in memory and are lost
// when the API server restarts.
export const laofidaSchedulerConfigTable = pgTable(
  "laofida_scheduler_config",
  {
    jobType: text("job_type").primaryKey(), // "tax-pay-info" | "smarttax"
    autoEnabled: boolean("auto_enabled").notNull().default(true),
    scheduleHour: integer("schedule_hour").notNull().default(2),
    scheduleMinute: integer("schedule_minute").notNull().default(0),
    years: jsonb("years")
      .$type<number[]>()
      .notNull()
      .default([2024, 2025, 2026]),
    stages: jsonb("stages").$type<string[]>().notNull().default([]),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
);
