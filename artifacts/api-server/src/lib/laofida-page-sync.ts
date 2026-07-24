/**
 * LaoFIDA -> page-table sync.
 *
 * Feeds the 6 admin revenue/customs pages directly from the LaoFIDA mof.gov.la
 * gateway, keyed by our companies' TINs:
 *   - smarttax  (IM/EX)        -> customs_declarations          (/customs)
 *   - companyinfo filingInfo[].detail[] routed by acc_cd ->
 *        80x/812-815  -> gov_revenue_taxes            (/tax-collection)
 *        816          -> gov_revenue_resources        (/royalty-revenue)
 *        82x / 831    -> gov_revenue_fees             (/fees-services)
 *        833          -> gov_revenue_concession_fees  (/concession-fee)
 *        85x          -> gov_revenue_fines            (/fines-penalties)
 *
 * NOTE: the real /companyinfo response carries a `detail[]` array
 * ({acc_cd, acc_cd_nm, pay_amt}) that the published PDF spec omits. We route
 * on acc_cd (Lao treasury chart-of-accounts prefix), NOT filing_type.
 */
import { db } from "../db";
import { companiesTable } from "../db/schema";
import { and, or, eq, ne, isNull, isNotNull, sql } from "drizzle-orm";

const GW_BASE =
  process.env["LAOFIDA_GW_BASE"] ||
  "https://api-laofida.mof.gov.la/laofidagw/api/v1";
const GW_USER = process.env["LAOFIDA_USERNAME"] || "";
const GW_PW = process.env["LAOFIDA_PASSWORD"] || "";

export type RevenueBucket =
  | "taxes"
  | "resources"
  | "fees"
  | "concession"
  | "fines";

const REV_TABLE: Record<RevenueBucket, string> = {
  taxes: "gov_revenue_taxes",
  resources: "gov_revenue_resources",
  fees: "gov_revenue_fees",
  concession: "gov_revenue_concession_fees",
  fines: "gov_revenue_fines",
};

// Exact acc_cd overrides where a finer rule beats the prefix default.
const ACC_CD_OVERRIDE: Record<string, RevenueBucket> = {
  "83601100": "fees", // sale of government shares
  "83200300": "fines", // confiscated revenue from non-compliant projects
};

/** Route a Lao treasury account code (acc_cd) to a revenue bucket, or null if unmapped. */
export function routeAccCd(accCd: string | null | undefined): RevenueBucket | null {
  if (!accCd) return null;
  const cd = String(accCd).trim();
  if (ACC_CD_OVERRIDE[cd]) return ACC_CD_OVERRIDE[cd]!;
  const p2 = cd.slice(0, 2);
  const p3 = cd.slice(0, 3);
  // taxes: profit/salary/income (80x), VAT/excise/export-duty (812-815), JV dividends (864)
  if (p2 === "80" || ["812", "813", "814", "815", "864"].includes(p3)) return "taxes";
  // resources/royalty: natural-resource fee (816), resource & mineral sales (836),
  //   wood sales (838), royalty-from-minerals (839)
  if (["816", "836", "838", "839"].includes(p3)) return "resources";
  // concession (833)
  if (p3 === "833") return "concession";
  // fines/penalties: penalties (85x), confiscated goods (834)
  if (p2 === "85" || p3 === "834") return "fines";
  // fees/services: registration & service fees (82x), land rent (831), survey/exploration
  //   (832), environment fund (817), technical & other state revenue (837, 873)
  if (p2 === "82" || ["831", "832", "817", "837", "873"].includes(p3)) return "fees";
  return null;
}

// --------------------------------------------------------------------------
// helpers
// --------------------------------------------------------------------------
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
function yearOf(...vals: any[]): number {
  for (const v of vals) {
    const d = v ? new Date(v) : null;
    if (d && !isNaN(d.getTime())) return d.getFullYear();
  }
  return new Date().getFullYear();
}
function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, i: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) break;
      out[i] = await fn(items[i]!, i);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return out;
}

// --------------------------------------------------------------------------
// auth
// --------------------------------------------------------------------------
let cachedToken: string | null = null;
let tokenExpiry = 0;
export async function getGwToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const res = await fetch(`${GW_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username: GW_USER, password: GW_PW }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`LaoFIDA login failed: HTTP ${res.status}`);
  const j: any = await res.json();
  const tok = j?.data?.token;
  if (!j?.success || !tok) throw new Error("LaoFIDA login response invalid");
  cachedToken = tok;
  tokenExpiry = Date.now() + 23 * 60 * 60 * 1000;
  return tok!;
}

async function gwPost(
  path: string,
  body: any,
  token: string,
  timeoutMs = 40000,
): Promise<any> {
  const res = await fetch(`${GW_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** gwPost with retry+backoff for transient gateway timeouts / 5xx. */
async function gwPostRetry(
  path: string,
  body: any,
  token: string,
  timeoutMs: number,
  retries = 2,
): Promise<any> {
  let lastErr: any;
  for (let i = 0; i <= retries; i++) {
    try {
      return await gwPost(path, body, token, timeoutMs);
    } catch (e) {
      lastErr = e;
      if (i < retries)
        await delay(800 * (i + 1) + Math.floor(Math.random() * 400));
    }
  }
  throw lastErr;
}

// --------------------------------------------------------------------------
// our company TINs (NO stage filter — 0/2530 have stage now)
// --------------------------------------------------------------------------
export async function getOurTins(): Promise<Set<string>> {
  const rows = await db
    .select({ tin: companiesTable.tin })
    .from(companiesTable)
    .where(
      and(
        isNotNull(companiesTable.tin),
        ne(companiesTable.tin, ""),
        or(isNull(companiesTable.deleted), eq(companiesTable.deleted, false)),
      ),
    );
  return new Set(rows.map((r) => (r.tin || "").trim()).filter(Boolean));
}

// --------------------------------------------------------------------------
// schema prep (run once, on empty tables, before backfill)
// --------------------------------------------------------------------------
export async function ensurePageIndexes(): Promise<void> {
  // customs: dedup line by (instance_id, key_itm_nbr)
  await db.execute(
    sql`ALTER TABLE customs_declarations ADD COLUMN IF NOT EXISTS key_itm_nbr text`,
  );
  await db.execute(
    sql`CREATE UNIQUE INDEX IF NOT EXISTS ux_customs_instance_item ON customs_declarations (instance_id, key_itm_nbr)`,
  );
  // revenue: dedup detail line by (tin, barcode, category_code=acc_cd)
  for (const t of Object.values(REV_TABLE)) {
    await db.execute(
      sql`CREATE UNIQUE INDEX IF NOT EXISTS ${sql.raw(`ux_${t}_tin_barcd_acc`)} ON ${sql.raw(t)} (tin, barcode, category_code)`,
    );
  }
}

export async function truncatePageTables(
  which: ("customs" | RevenueBucket)[],
): Promise<void> {
  for (const w of which) {
    const tbl = w === "customs" ? "customs_declarations" : REV_TABLE[w];
    await db.execute(sql`TRUNCATE TABLE ${sql.raw(tbl)} RESTART IDENTITY`);
  }
}

// --------------------------------------------------------------------------
// revenue upsert (raw SQL so all 5 structurally-similar tables share one path)
// --------------------------------------------------------------------------
async function upsertRevenue(
  bucket: RevenueBucket,
  r: {
    year: number;
    tin: string;
    barcd: string | null;
    accCd: string | null;
    accCdNm: string | null;
    amount: string | null;
    paymentDate: string | null;
    paymentRef: string | null;
    filingType: string | null;
  },
): Promise<void> {
  const t = REV_TABLE[bucket];
  const hasFilingType = bucket === "taxes" || bucket === "concession";
  const hasTaxDetail = hasFilingType || bucket === "resources";

  const cols = [
    "year",
    "tin",
    "barcode",
    "category_code",
    "category_name",
    "amount",
    "payment_date",
    "payment_ref",
    "tax_code",
    "detail",
  ];
  const vals: any[] = [
    r.year,
    r.tin,
    r.barcd,
    r.accCd,
    r.accCdNm,
    r.amount,
    r.paymentDate,
    r.paymentRef,
    r.accCd,
    r.filingType,
  ];
  if (hasFilingType) {
    cols.push("filing_type");
    vals.push(r.filingType);
  }
  if (hasTaxDetail) {
    cols.push("tax_detail");
    vals.push(r.accCdNm);
  }

  const updateCols = cols.filter(
    (c) => c !== "tin" && c !== "barcode" && c !== "category_code",
  );
  await db.execute(sql`
    INSERT INTO ${sql.raw(t)} (${sql.raw(cols.join(", "))})
    VALUES (${sql.join(vals.map((v) => sql`${v}`), sql`, `)})
    ON CONFLICT (tin, barcode, category_code) DO UPDATE SET
      ${sql.raw(updateCols.map((c) => `${c} = EXCLUDED.${c}`).join(", "))}
  `);
}

export interface SyncSummary {
  perBucket: Record<string, { rows: number; amount: number }>;
  unmapped: Record<string, { name: string; rows: number; amount: number }>;
  tinsProcessed: number;
  filings: number;
  detailLines: number;
  errors: number;
}

function emptySummary(): SyncSummary {
  return {
    perBucket: {
      taxes: { rows: 0, amount: 0 },
      resources: { rows: 0, amount: 0 },
      fees: { rows: 0, amount: 0 },
      concession: { rows: 0, amount: 0 },
      fines: { rows: 0, amount: 0 },
    },
    unmapped: {},
    tinsProcessed: 0,
    filings: 0,
    detailLines: 0,
    errors: 0,
  };
}

/**
 * Sync revenue page tables from /companyinfo for given TINs x years.
 * onlyBuckets restricts which buckets get written (default all 5).
 */
export async function syncRevenue(opts: {
  years: number[];
  tins?: string[];
  onlyBuckets?: RevenueBucket[];
  dryRun?: boolean;
  concurrency?: number;
  onProgress?: (done: number, total: number, s: SyncSummary) => void;
}): Promise<SyncSummary> {
  const token = await getGwToken();
  const tins = opts.tins ?? Array.from(await getOurTins());
  const allow = new Set(
    opts.onlyBuckets ?? (["taxes", "resources", "fees", "concession", "fines"] as RevenueBucket[]),
  );
  const s = emptySummary();
  const total = tins.length * opts.years.length;
  let done = 0;

  await mapPool(tins, opts.concurrency ?? 5, async (tin) => {
    for (const year of opts.years) {
      try {
        const j = await gwPost("/companyinfo", { TIN: tin, YEAR: year }, token, 25000);
        const filings: any[] = j?.filingInfo ?? [];
        for (const f of filings) {
          s.filings++;
          const details: any[] = f?.detail ?? [];
          for (const d of details) {
            s.detailLines++;
            const accCd = d?.acc_cd ?? null;
            const accCdNm = d?.acc_cd_nm ?? null;
            const amtStr = parseNum(d?.pay_amt);
            const bucket = routeAccCd(accCd);
            if (!bucket) {
              const key = accCd || "(null)";
              const u = (s.unmapped[key] ??= {
                name: accCdNm || "",
                rows: 0,
                amount: 0,
              });
              u.rows++;
              u.amount += Number(amtStr || 0);
              continue;
            }
            s.perBucket[bucket]!.rows++;
            s.perBucket[bucket]!.amount += Number(amtStr || 0);
            if (!opts.dryRun && allow.has(bucket)) {
              await upsertRevenue(bucket, {
                year,
                tin,
                barcd: f?.barcd ?? null,
                accCd,
                accCdNm,
                amount: amtStr,
                paymentDate: parsePaymentDate(f?.payment_date),
                paymentRef: f?.payment_ref ?? null,
                filingType: f?.filing_type ?? null,
              });
            }
          }
        }
      } catch (err: any) {
        if (err?.name === "TimeoutError" || /abort|timeout/i.test(err?.message || "")) {
          // TIN not in system / slow — treat as no data
        } else {
          s.errors++;
        }
      }
      done++;
      opts.onProgress?.(done, total, s);
      await delay(50);
    }
    s.tinsProcessed++;
  });
  return s;
}

function parsePaymentDate(raw: any): string | null {
  if (!raw || String(raw).trim() === "") return null;
  const str = String(raw).trim();
  if (/^\d{8}$/.test(str)) return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)}`;
  return str;
}

// --------------------------------------------------------------------------
// customs upsert from smarttax (blank-tin per-day, filtered to our TINs)
// --------------------------------------------------------------------------
function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(from + "T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  while (d <= end) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export interface CustomsSummary {
  days: number;
  rowsSeen: number;
  rowsKept: number;
  rowsWritten: number;
  errors: number;
}

async function upsertCustomsRow(tin: string, type: string, r: any): Promise<void> {
  await db.execute(sql`
    INSERT INTO customs_declarations (
      year, tin, instance_id, key_itm_nbr, customs_office, declaration_type,
      reg_number, reg_date, company_name, origin_country, destination_country,
      goods_description, gross_weight, net_weight, hs_code, hs_ext, quantity,
      quantity_unit, cd_rate, cd_amount, exc_rate, exc_amount, vat_rate, vat_amount,
      bt_rate, bt_amount, exd_rate, exd_amount, edr_rate, edr_amount, total_tax,
      invoice_amount_fcx, invoice_amount_nmu, currency_code, currency_rate, status,
      receipt_number, receipt_date, assessment_number, assessment_date,
      exporter_code, exporter_name, raw_data
    ) VALUES (
      ${yearOf(r.ide_rcp_dat, r.ide_reg_dat, r.ide_ast_dat)}, ${tin},
      ${r.instanceid ?? null}, ${r.key_itm_nbr ?? null}, ${r.ide_cuo_nam ?? null},
      ${r.ide_typ_sad ?? type}, ${r.ide_reg_nbr ?? null}, ${parseTs(r.ide_reg_dat)},
      ${r.cmp_nam ?? null}, ${r.gds_org_cty ?? null}, ${r.gen_cty_des_cod ?? null},
      ${r.gds_dsc_v ?? null}, ${parseNum(r.vit_wgt_grs)}, ${parseNum(r.vit_wgt_net)},
      ${r.tar_hsc_nb1 ?? null}, ${r.tar_hsc_nb2 ?? null}, ${parseNum(r.tar_sup_qty)},
      ${r.tar_sup_cod ?? null}, ${parseNum(r.cdrat)}, ${parseNum(r.cd)},
      ${parseNum(r.excrat)}, ${parseNum(r.exc)}, ${parseNum(r.vatrat)}, ${parseNum(r.vat)},
      ${parseNum(r.btrat)}, ${parseNum(r.bt)}, ${parseNum(r.exdrat)}, ${parseNum(r.exd)},
      ${parseNum(r.edrrat)}, ${parseNum(r.edr)}, ${parseNum(r.totaltax)},
      ${parseNum(r.vit_inv_amt_fcx)}, ${parseNum(r.vit_inv_amt_nmu)},
      ${r.vgs_inv_cur_cod ?? null}, ${parseNum(r.vgs_inv_cur_rat)}, ${r.status ?? null},
      ${r.ide_rcp_nbr ?? null}, ${parseTs(r.ide_rcp_dat)}, ${r.ide_ast_nbr ?? null},
      ${parseTs(r.ide_ast_dat)}, ${r.cmp_exp_cod ?? null}, ${r.cmp_exp_nam ?? null},
      ${JSON.stringify(r)}::jsonb
    )
    ON CONFLICT (instance_id, key_itm_nbr) DO UPDATE SET
      year = EXCLUDED.year, tin = EXCLUDED.tin, total_tax = EXCLUDED.total_tax,
      vat_amount = EXCLUDED.vat_amount, status = EXCLUDED.status,
      raw_data = EXCLUDED.raw_data
  `);
}

export async function syncCustoms(opts: {
  fromDate: string; // YYYY-MM-DD
  toDate: string;
  dryRun?: boolean;
  concurrency?: number;
  onProgress?: (done: number, total: number, s: CustomsSummary) => void;
}): Promise<CustomsSummary> {
  const token = await getGwToken();
  const ours = await getOurTins();
  const days = dateRange(opts.fromDate, opts.toDate);
  const types = ["IM", "EX"] as const;
  const s: CustomsSummary = {
    days: days.length,
    rowsSeen: 0,
    rowsKept: 0,
    rowsWritten: 0,
    errors: 0,
  };
  const total = days.length * types.length;
  let done = 0;

  await mapPool(days, opts.concurrency ?? 4, async (day) => {
    for (const type of types) {
      try {
        const j = await gwPostRetry(
          "/smarttax",
          { from_date: day, to_date: day, tin: "", type },
          token,
          150000, // blank-tin IM responses are large + the gateway can be slow (~90s)
          2,
        );
        const rows: any[] = j?.data ?? [];
        s.rowsSeen += rows.length;
        for (const r of rows) {
          const con = (r.cmp_con_cod || "").trim();
          const exp = (r.cmp_exp_cod || "").trim();
          const tin = ours.has(con) ? con : ours.has(exp) ? exp : null;
          if (!tin) continue;
          s.rowsKept++;
          if (!opts.dryRun) {
            await upsertCustomsRow(tin, type, r);
            s.rowsWritten++;
          }
        }
      } catch (err: any) {
        s.errors++;
      }
      done++;
      opts.onProgress?.(done, total, s);
    }
  });
  return s;
}

/**
 * Per-TIN customs sync — for backfill when blank-tin per-day is too slow.
 * Queries smarttax for each of our TINs (one call per type returns that TIN's
 * full history in the date range). TINs with no customs activity make the
 * gateway hang, so we use a short timeout and treat aborts as "no data".
 * Idempotent (ON CONFLICT instance_id,key_itm_nbr) — safe to layer over an
 * existing partial customs load.
 */
export async function syncCustomsByTin(opts: {
  fromDate: string;
  toDate: string;
  tins?: string[];
  dryRun?: boolean;
  concurrency?: number;
  timeoutMs?: number;
  onProgress?: (done: number, total: number, s: CustomsSummary & { noData: number }) => void;
}): Promise<CustomsSummary & { noData: number }> {
  const token = await getGwToken();
  const tins = opts.tins ?? Array.from(await getOurTins());
  const types = ["IM", "EX"] as const;
  const timeoutMs = opts.timeoutMs ?? 15000;
  const s = { days: 0, rowsSeen: 0, rowsKept: 0, rowsWritten: 0, errors: 0, noData: 0 };
  const total = tins.length * types.length;
  let done = 0;

  await mapPool(tins, opts.concurrency ?? 6, async (tin) => {
    for (const type of types) {
      try {
        const j = await gwPost(
          "/smarttax",
          { from_date: opts.fromDate, to_date: opts.toDate, tin, type },
          token,
          timeoutMs,
        );
        const rows: any[] = j?.data ?? [];
        s.rowsSeen += rows.length;
        if (rows.length === 0) s.noData++;
        for (const r of rows) {
          s.rowsKept++;
          if (!opts.dryRun) {
            await upsertCustomsRow(tin, type, r);
            s.rowsWritten++;
          }
        }
      } catch (err: any) {
        if (err?.name === "TimeoutError" || /abort|timeout/i.test(err?.message || "")) {
          s.noData++; // TIN not in SmartTax system → gateway hangs → no data
        } else {
          s.errors++;
        }
      }
      done++;
      opts.onProgress?.(done, total, s);
    }
  });
  return s;
}

// --------------------------------------------------------------------------
// daily incremental (cron @ 23:57): today's customs + current-year revenue.
// All upserts are idempotent (ON CONFLICT), so re-runs never duplicate.
// --------------------------------------------------------------------------
export async function runDailyPageSync(): Promise<{
  customs: CustomsSummary;
  revenue: SyncSummary;
}> {
  await ensurePageIndexes();
  const today = new Date().toISOString().slice(0, 10);
  const year = new Date().getFullYear();
  const customs = await syncCustoms({ fromDate: today, toDate: today });
  const revenue = await syncRevenue({ years: [year] });
  return { customs, revenue };
}

// --------------------------------------------------------------------------
// live connection health-check for both LaoFIDA APIs (for the monitor page)
// --------------------------------------------------------------------------
export interface ApiHealth {
  ok: boolean;
  latencyMs: number;
  sample?: number;
  error?: string;
}

export async function checkGatewayHealth(): Promise<{
  base: string;
  checkedAt: string;
  gateway: ApiHealth;
  companyinfo: ApiHealth;
  smarttax: ApiHealth;
}> {
  const checkedAt = new Date().toISOString();
  const tg = Date.now();
  let token: string | null = null;
  let gateway: ApiHealth;
  try {
    token = await getGwToken();
    gateway = { ok: true, latencyMs: Date.now() - tg };
  } catch (e: any) {
    gateway = { ok: false, latencyMs: Date.now() - tg, error: String(e?.message || e) };
  }
  const noToken: ApiHealth = { ok: false, latencyMs: 0, error: "no token (login failed)" };
  if (!token)
    return { base: GW_BASE, checkedAt, gateway, companyinfo: noToken, smarttax: noToken };

  const year = new Date().getFullYear();
  const probe = async (fn: () => Promise<any>, count: (j: any) => number): Promise<ApiHealth> => {
    const t = Date.now();
    try {
      const j = await fn();
      return { ok: true, latencyMs: Date.now() - t, sample: count(j) };
    } catch (e: any) {
      return { ok: false, latencyMs: Date.now() - t, error: String(e?.message || e) };
    }
  };
  // companyinfo (revenue API) — known TIN, current year
  const companyinfo = await probe(
    () => gwPost("/companyinfo", { TIN: "103218216900", YEAR: year }, token!, 15000),
    (j) => j?.filingInfo?.length ?? 0,
  );
  // smarttax (customs API) — known active TIN, narrow recent range
  const smarttax = await probe(
    () =>
      gwPost(
        "/smarttax",
        { from_date: `${year}-01-01`, to_date: `${year}-01-15`, tin: "455303449900", type: "EX" },
        token!,
        20000,
      ),
    (j) => j?.data?.length ?? 0,
  );
  return { base: GW_BASE, checkedAt, gateway, companyinfo, smarttax };
}
