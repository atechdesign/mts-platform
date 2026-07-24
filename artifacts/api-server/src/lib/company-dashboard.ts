/**
 * Company dashboard aggregation — the data layer behind
 * `GET /api/companies/:id/dashboard` (AI-272, AI-277).
 *
 * Extracted from the route so the aggregation can be driven by a fake
 * `Queryable` in tests without a live Postgres.
 *
 * Contract notes (breaking vs. the pre-AI-272 payload):
 *   - quotas[].remaining  — NEW. `quota_plans.quantity_remaining` is ALREADY a
 *     balance (quotas.controller.ts:1238 keeps it as plan_amount − consumed).
 *     It used to be shipped as `reserved`, and the portal then subtracted it a
 *     second time (allocated − sold − reserved), which is 0 by construction.
 *   - every year-scoped section, quotas INCLUDED, now filters on the selected
 *     year. The quota query had no year predicate at all, so the "2026" badge
 *     was summing every year on record.
 *   - productionVsSales[].month / royaltyTrends[].month are NUMBERS (1-12);
 *     the Lao label moved to `monthLabel`, matching salesByMonth[].
 *   - `sections` reports per-section ok/error, so an empty array from a failed
 *     query is distinguishable from a genuinely empty dataset.
 *
 * AI-277 — a second class of false zero. Every section reported "ok" while the
 * aggregation dropped rows on the floor, so the AI-272 rule ("0 is only
 * allowed on 200 + ok + a genuinely empty dataset") could not catch it: the
 * queries really did succeed.
 *   - declaration status reads `approval_status`, not `status`. The approval
 *     lifecycle lives in `approval_status` (pending_review / approved /
 *     rejected); `status` is the tax/operational lane and only ever holds
 *     `pending_tax` / `confirmed`, neither of which the code matched — so every
 *     count came back 0 and no rejected declaration could ever surface (BUG-1),
 *     and every drawer row rendered as "pending" including approved ones
 *     (BUG-4).
 *   - the fabricated USD figures are GONE (BUG-2). `sales_declarations` has no
 *     currency column; `usd = SUM(volume × price)` and `lak = SUM(total_value)`
 *     were both kip, so the UI rendered ~300M kip as "300,000,000 USD" and the
 *     USD⇄LAK toggle only ever swapped the label. Tech-lead decision: this is a
 *     single-currency system. One set of LAK figures, `currency: "LAK"` at the
 *     root, no conversion, no invented FX rate.
 *   - sales buckets carry `unknownValue` (BUG-3). 41 of 47 rows on record have
 *     an empty `buyer_type`; they were added to the total but to neither
 *     export nor domestic, so stacked bars did not sum to the total and a
 *     company whose rows are all unlabelled showed "no exports yet" despite
 *     having sales. `export + domestic + unknown === total` is now an invariant.
 *   - royaltyTrends always spans 12 months (BUG-7) so month-over-month compares
 *     adjacent months rather than whichever two months happened to have sales.
 *   - quotas[].nameEn is `string | null` (BUG-5) — a real translation from the
 *     `mineral_types` master table, or null when none is on record. It used to
 *     echo the Lao `mineral_type`, so switching to EN printed the Lao name
 *     twice.
 */

export type Queryable = (
  sql: string,
  params?: unknown[],
) => Promise<{ rows: any[] }>;

export type SectionStatus = "ok" | "error";

/**
 * The system is single-currency. `sales_declarations` has no currency column
 * and every monetary figure it holds is kip, so the payload states that once,
 * at the root, instead of shipping per-currency fields it cannot back.
 */
export const CURRENCY = "LAK" as const;
export type Currency = typeof CURRENCY;

export type DashboardSections = {
  quotas: SectionStatus;
  productionVsSales: SectionStatus;
  royaltyTrends: SectionStatus;
  salesByMonth: SectionStatus;
  salesToday: SectionStatus;
  declarationStats: SectionStatus;
};

/** The three approval outcomes the dashboard renders. */
export type ApprovalState = "approved" | "pending" | "rejected";

export type QuotaDeclaration = {
  id: string;
  date: string;
  tons: number;
  /** Folded from `sales_declarations.approval_status` — NOT `status`. */
  status: ApprovalState;
  buyer: string;
};

export type QuotaCard = {
  id: string;
  name: string;
  /** English mineral name, or null when the master table has no translation. */
  nameEn: string | null;
  unit: string;
  allocated: number;
  sold: number;
  /** Balance straight from quota_plans.quantity_remaining — do NOT subtract again. */
  remaining: number;
  color: string;
  declarations: QuotaDeclaration[];
};

export type MonthlyProduction = {
  month: number;
  monthLabel: string;
  produced: number;
  declared: number;
};

export type MonthlyRoyalty = {
  month: number;
  monthLabel: string;
  /** Declared sales value in billions of LAK. */
  amount: number;
};

/**
 * Declared sales value in LAK, split by buyer type.
 *
 * INVARIANT: exportValue + domesticValue + unknownValue === totalValue.
 * `unknownValue` is not a rounding bucket — it is most of the data. Only 6 of
 * the 47 rows on record carry a `buyer_type` at all, and before AI-277 the
 * other 41 were counted in the total and nowhere else, which is what made the
 * stacked bars fall short of their own total.
 */
export type SalesBucket = {
  totalValue: number;
  exportValue: number;
  domesticValue: number;
  /** Sales whose `buyer_type` is empty or unrecognised. */
  unknownValue: number;
};

export type MonthlySales = SalesBucket & { month: number; monthLabel: string };

export type DeclarationStats = {
  pending: number;
  approved: number;
  rejected: number;
};

export type CompanyDashboardData = {
  companyName: string;
  companyNameEn: string;
  year: number;
  /** Always "LAK". Every monetary figure below is kip; nothing is converted. */
  currency: Currency;
  quotas: QuotaCard[];
  productionVsSales: MonthlyProduction[];
  /** [] when the year has no sales at all, otherwise exactly 12 entries (months 1-12). */
  royaltyTrends: MonthlyRoyalty[];
  declarationStats: DeclarationStats;
  /** [] when the year has no sales at all, otherwise exactly 12 entries (months 1-12). */
  salesByMonth: MonthlySales[];
  salesToday: SalesBucket;
  sections: DashboardSections;
};

export const MONTHS_LO = [
  "ມ.ກ.",
  "ກ.ພ.",
  "ມີ.ນ.",
  "ເມ.ສ.",
  "ພ.ພ.",
  "ມິ.ຖ.",
  "ກ.ລ.",
  "ສ.ຫ.",
  "ກ.ຍ.",
  "ຕ.ລ.",
  "ພ.ຈ.",
  "ທ.ວ.",
];

export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;

export function quotaColor(mineral: string): string {
  const m = (mineral || "").toLowerCase();
  if (/(ຄຳ|ຄໍາ|gold|au)/i.test(mineral) || m.includes("gold")) return "#f59e0b";
  if (/(ທອງແດງ|ທອງ|copper|cu)/i.test(mineral) || m.includes("copper"))
    return "#d97706";
  if (/(ເຫຼັກ|iron|fe)/i.test(mineral) || m.includes("iron")) return "#475569";
  if (/(ສັງກະສີ|zinc)/i.test(mineral)) return "#0891b2";
  return "#4f46e5";
}

/**
 * `?year=` → a usable calendar year. Anything non-numeric, fractional or
 * outside [MIN_YEAR, MAX_YEAR] falls back to `fallbackYear` rather than 400-ing:
 * a junk query string should not take the whole dashboard down.
 */
export function resolveYear(raw: unknown, fallbackYear: number): number {
  if (raw === undefined || raw === null || raw === "") return fallbackYear;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < MIN_YEAR || n > MAX_YEAR) return fallbackYear;
  return n;
}

export function emptySections(): DashboardSections {
  return {
    quotas: "ok",
    productionVsSales: "ok",
    royaltyTrends: "ok",
    salesByMonth: "ok",
    salesToday: "ok",
    declarationStats: "ok",
  };
}

export function emptyBucket(): SalesBucket {
  return { totalValue: 0, exportValue: 0, domesticValue: 0, unknownValue: 0 };
}

/**
 * Every row lands in exactly one of export / domestic / unknown, so the three
 * always add back up to `totalValue`. Silently dropping the unlabelled rows
 * from the split — while still counting them in the total — is BUG-3.
 */
function addToBucket(b: SalesBucket, buyerType: string, value: number) {
  b.totalValue += value;
  const bt = buyerType.trim().toLowerCase();
  if (bt === "export") b.exportValue += value;
  else if (bt === "domestic") b.domesticValue += value;
  else b.unknownValue += value;
}

const num = (v: unknown): number => Number(v) || 0;

/**
 * `sales_declarations.approval_status` → the three states the dashboard shows.
 *
 * `draft` and `revision_requested` both sit with the company, so from the
 * company hub's "what do I have to act on" framing they are pending. Only
 * `approved` and `rejected` are terminal.
 */
const APPROVAL_STATES: Record<string, ApprovalState> = {
  approved: "approved",
  rejected: "rejected",
  pending_review: "pending",
  revision_requested: "pending",
  draft: "pending",
  pending: "pending",
};

/** null for a value outside the known vocabulary — callers decide the fallback. */
export function toApprovalState(raw: unknown): ApprovalState | null {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase();
  return APPROVAL_STATES[s] ?? null;
}

/**
 * Lao writes the "am" vowel two ways — precomposed ຳ (U+0EB3) and decomposed
 * ◌ໍ + າ (U+0ECD U+0EB2) — and Unicode gives them no canonical equivalence, so
 * NFC will not fold them. `quota_plans` stores gold as `ຄໍາ` while
 * `mineral_types` stores it as `ຄຳ`: same word, different bytes, no join.
 * The quota rows also carry the `ແຮ່` ("ore") prefix that the master table
 * drops (`ແຮ່ເຫຼັກ` vs `ເຫຼັກ`). Fold both so the lookup actually hits.
 */
export function mineralKey(name: unknown): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/ໍາ/g, "ຳ")
    .replace(/^ແຮ່/, "");
}

const ASCII_ONLY = /^[\x20-\x7E]+$/;

/**
 * `mineral_types.name_en` is seeded as a COPY of `name_lao` wherever nobody has
 * supplied a translation. Echoing that back as English is what printed the Lao
 * name on both lines of the quota card, so a copy is treated as the data gap it
 * is and mapped to null rather than to itself.
 */
export function buildMineralNameMap(rows: any[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of rows) {
    const lao = String(r?.name_lao ?? "").trim();
    const en = String(r?.name_en ?? "").trim();
    if (!lao || !en || en === lao) continue;
    map.set(mineralKey(lao), en);
  }
  return map;
}

/** null = no English name on record; the client must not fall back to the Lao one. */
export function resolveMineralNameEn(
  mineral: unknown,
  names: Map<string, string>,
): string | null {
  const raw = String(mineral ?? "").trim();
  if (!raw) return null;
  const hit = names.get(mineralKey(raw));
  if (hit) return hit;
  // A handful of quota rows are already keyed in English ("Copper").
  return ASCII_ONLY.test(raw) ? raw : null;
}

export function mapDeclarationRow(d: any): QuotaDeclaration {
  return {
    id: `SD-${d.id}`,
    date: d.sale_date ? new Date(d.sale_date).toISOString().slice(0, 10) : "",
    tons: num(d.volume),
    // Unknown vocabulary is "not yet approved" — never silently "approved".
    status: toApprovalState(d.approval_status) ?? "pending",
    buyer: d.buyer_name || "-",
  };
}

export function mapQuotaRow(
  q: any,
  index: number,
  declarations: QuotaDeclaration[] = [],
  names: Map<string, string> = new Map(),
): QuotaCard {
  const mineral = String(q.mineral_type || "");
  return {
    id: String(q.mineral_type || `M${index}`).toUpperCase(),
    name: q.mineral_type || "-",
    nameEn: resolveMineralNameEn(mineral, names),
    unit: q.unit || "",
    allocated: num(q.allocated),
    sold: num(q.sold),
    remaining: num(q.remaining),
    color: quotaColor(mineral),
    declarations,
  };
}

/**
 * The zero payload. Both month series are `[]`, NOT 12 zeroed months: an empty
 * array is how the client tells "this company sold nothing this year" apart
 * from "it sold nothing in March". Twelve zero bars would read as real data.
 */
export function emptyDashboardData(year: number): CompanyDashboardData {
  return {
    companyName: "",
    companyNameEn: "",
    year,
    currency: CURRENCY,
    quotas: [],
    productionVsSales: [],
    royaltyTrends: [],
    declarationStats: { pending: 0, approved: 0, rejected: 0 },
    salesByMonth: [],
    salesToday: emptyBucket(),
    sections: emptySections(),
  };
}

// ── SQL ─────────────────────────────────────────────────────────────────────
// Kept as named constants so the tests can assert the year predicate and the
// balance column directly, and so the fake Queryable can route on them.

/**
 * `quantity_remaining` is the maintained balance. The COALESCE fallback covers
 * legacy rows written before the balance column existed (see the backfill at
 * quotas.controller.ts:885) — without it those rows would report 0 remaining
 * even with an untouched allocation.
 */
/**
 * Match quota plans by company_id OR tin (fallback).
 * `quota_plans.company_id` is nullable — rows submitted before the relational
 * link was wired carry a NULL company_id but always have a non-null tin.
 * $1=companyId (int), $2=year, $3=tin (text|null).
 */
export const QUOTA_SQL = `SELECT mineral_type, MAX(unit) AS unit,
              COALESCE(SUM(plan_amount::numeric),0) AS allocated,
              COALESCE(SUM(quantity_consumed::numeric),0) AS sold,
              COALESCE(SUM(COALESCE(
                quantity_remaining::numeric,
                plan_amount::numeric - COALESCE(quantity_consumed::numeric,0)
              )),0) AS remaining
         FROM quota_plans
        WHERE (company_id=$1 OR ($3::text IS NOT NULL AND tin=$3))
          AND year=$2
        GROUP BY mineral_type
        ORDER BY allocated DESC`;

/**
 * Recent declarations for every mineral in one round-trip (was an N+1).
 *
 * Selects `approval_status`, NOT `status`. `status` is the tax lane
 * (`pending_tax` / `confirmed`) and matches none of the states this card
 * renders, so reading it stamped every row "pending" — approved ones included.
 *
 * $1=companyId, $2=minerals array, $3=tin (text|null).
 * Falls back to TIN when company_id is null on legacy rows.
 */
export const QUOTA_DECLARATIONS_SQL = `SELECT id, sale_date, volume, approval_status, buyer_name, mineral_type
         FROM (
           SELECT id, sale_date, volume, approval_status, buyer_name, mineral_type,
                  ROW_NUMBER() OVER (
                    PARTITION BY mineral_type
                    ORDER BY sale_date DESC NULLS LAST, id DESC
                  ) AS rn
             FROM sales_declarations
            WHERE (company_id=$1 OR ($3::text IS NOT NULL AND company_id IN (
                    SELECT id FROM companies WHERE tin=$3 LIMIT 1
                  )))
              AND mineral_type = ANY($2::text[])
         ) ranked
        WHERE rn <= 5
        ORDER BY mineral_type, rn`;

/** Lao→English mineral names. Tiny, active rows only; joined in JS (see mineralKey). */
export const MINERAL_NAMES_SQL = `SELECT name_lao, name_en
         FROM mineral_types
        WHERE is_active`;

export const DECLARED_VOLUME_SQL = `SELECT EXTRACT(MONTH FROM sale_date)::int AS m,
              COALESCE(SUM(volume::numeric),0) AS v
         FROM sales_declarations
        WHERE company_id=$1 AND sale_date IS NOT NULL
          AND EXTRACT(YEAR FROM sale_date)=$2
        GROUP BY 1`;

export const PRODUCED_VOLUME_SQL = `SELECT pa.month::int AS m,
              COALESCE(SUM(pa.actual_volume::numeric),0) AS v
         FROM production_actuals pa
         JOIN production_plans pp ON pa.plan_id = pp.id
        WHERE pp.company_id=$1 AND pp.year=$2
        GROUP BY 1`;

export const ROYALTY_SQL = `SELECT EXTRACT(MONTH FROM sale_date)::int AS m,
              COALESCE(SUM(total_value::numeric),0) AS v
         FROM sales_declarations
        WHERE company_id=$1 AND sale_date IS NOT NULL
          AND EXTRACT(YEAR FROM sale_date)=$2
        GROUP BY 1 ORDER BY 1`;

/**
 * Counts the APPROVAL lifecycle (`approval_status`), not the tax lane
 * (`status`). Reading `status` here is BUG-1: it holds `pending_tax` /
 * `confirmed`, the code matched `pending|approved|rejected`, nothing matched,
 * and the card reported {0,0,0} on every company in every year — so a rejected
 * declaration could never appear on the one card whose job is to surface it.
 */
export const DECLARATION_STATS_SQL = `SELECT LOWER(COALESCE(approval_status,'')) AS approval_status,
              COUNT(*)::int AS c
         FROM sales_declarations
        WHERE company_id=$1 AND sale_date IS NOT NULL
          AND EXTRACT(YEAR FROM sale_date)=$2
        GROUP BY 1`;

/**
 * Declared value in LAK. `total_value` is the only monetary column on record;
 * the old `SUM(volume × price)` "usd" figure was kip too (BUG-2), so it is gone
 * rather than relabelled. Of the 47 rows on record only 2 have a NULL
 * `total_value`, and neither has volume+price to recompute from — so nothing
 * recoverable is being dropped by sourcing the value from this column alone.
 */
export const SALES_BY_MONTH_SQL = `SELECT EXTRACT(MONTH FROM sale_date)::int AS m,
              LOWER(COALESCE(buyer_type,'')) AS bt,
              COALESCE(SUM(total_value::numeric),0) AS value
         FROM sales_declarations
        WHERE company_id=$1 AND sale_date IS NOT NULL
          AND EXTRACT(YEAR FROM sale_date)=$2
        GROUP BY 1,2`;

export const SALES_TODAY_SQL = `SELECT LOWER(COALESCE(buyer_type,'')) AS bt,
              COALESCE(SUM(total_value::numeric),0) AS value
         FROM sales_declarations
        WHERE company_id=$1 AND sale_date::date = CURRENT_DATE
        GROUP BY 1`;

export const COMPANY_NAME_SQL =
  "SELECT name_lao, name_english FROM companies WHERE id=$1 LIMIT 1";

// ── Sections ────────────────────────────────────────────────────────────────

/**
 * Quota cards for `year`, each with its 5 most recent declarations.
 * The whole section fails as a unit: shipping quota numbers with a silently
 * empty declarations list would render as "no sales" instead of "load failed".
 *
 * `tin` is used as a fallback when quota_plans.company_id is null (legacy rows
 * were stored by TIN only). Pass null when the company has no TIN on record.
 */
async function loadQuotas(
  query: Queryable,
  companyId: number,
  year: number,
  tin: string | null = null,
): Promise<QuotaCard[]> {
  const qr = await query(QUOTA_SQL, [companyId, year, tin]);
  const minerals = qr.rows
    .map((q: any) => q.mineral_type)
    .filter((m: unknown): m is string => typeof m === "string" && m !== "");

  const byMineral = new Map<string, QuotaDeclaration[]>();
  if (minerals.length > 0) {
    const dr = await query(QUOTA_DECLARATIONS_SQL, [companyId, minerals, tin]);
    dr.rows.forEach((d: any) => {
      const key = String(d.mineral_type);
      const list = byMineral.get(key) ?? [];
      list.push(mapDeclarationRow(d));
      byMineral.set(key, list);
    });
  }

  // A missing English name is cosmetic — it must not take the real quota
  // numbers down with it, so unlike the declarations query this one degrades to
  // `nameEn: null` instead of failing the section.
  let names = new Map<string, string>();
  try {
    const nr = await query(MINERAL_NAMES_SQL, []);
    names = buildMineralNameMap(nr.rows);
  } catch {
    /* nameEn falls back to null */
  }

  return qr.rows.map((q: any, i: number) =>
    mapQuotaRow(q, i, byMineral.get(String(q.mineral_type)) ?? [], names),
  );
}

async function loadProductionVsSales(
  query: Queryable,
  companyId: number,
  year: number,
): Promise<MonthlyProduction[]> {
  const pvs: Record<number, { produced: number; declared: number }> = {};
  for (let m = 1; m <= 12; m++) pvs[m] = { produced: 0, declared: 0 };

  const [sr, prr] = await Promise.all([
    query(DECLARED_VOLUME_SQL, [companyId, year]),
    query(PRODUCED_VOLUME_SQL, [companyId, year]),
  ]);
  sr.rows.forEach((r: any) => {
    const m = Number(r.m);
    if (pvs[m]) pvs[m].declared = num(r.v);
  });
  prr.rows.forEach((r: any) => {
    const m = Number(r.m);
    if (pvs[m]) pvs[m].produced = num(r.v);
  });

  return Object.keys(pvs)
    .map((k) => {
      const m = Number(k);
      return {
        month: m,
        monthLabel: MONTHS_LO[m - 1],
        produced: pvs[m].produced,
        declared: pvs[m].declared,
      };
    })
    .filter((x) => x.produced > 0 || x.declared > 0);
}

/**
 * Every month of the year, or nothing at all.
 *
 * The old version returned only the months that had sales, so a company that
 * sold in January and June produced a two-point series and the client's "MoM"
 * badge compared January against June (BUG-7). Padding to 12 makes the last two
 * entries genuinely adjacent months. An empty result still returns `[]` — the
 * client reads that as "no sales this year", and twelve zero bars would claim
 * otherwise.
 */
async function loadRoyaltyTrends(
  query: Queryable,
  companyId: number,
  year: number,
): Promise<MonthlyRoyalty[]> {
  const rr = await query(ROYALTY_SQL, [companyId, year]);
  if (rr.rows.length === 0) return [];

  const byMonth = new Array<number>(12).fill(0);
  rr.rows.forEach((r: any) => {
    const m = Number(r.m);
    if (m >= 1 && m <= 12) byMonth[m - 1] = num(r.v);
  });

  return byMonth.map((v, i) => ({
    month: i + 1,
    monthLabel: MONTHS_LO[i],
    amount: Math.round((v / 1e9) * 100) / 100,
  }));
}

/**
 * Every declaration in the year lands in exactly one bucket, so
 * pending + approved + rejected === the number of declarations. Anything
 * outside the known vocabulary counts as pending rather than vanishing — a
 * dropped row here is a false zero on the "what must I act on" card.
 */
async function loadDeclarationStats(
  query: Queryable,
  companyId: number,
  year: number,
): Promise<DeclarationStats> {
  const stats: DeclarationStats = { pending: 0, approved: 0, rejected: 0 };
  const ds = await query(DECLARATION_STATS_SQL, [companyId, year]);
  ds.rows.forEach((r: any) => {
    const state = toApprovalState(r.approval_status) ?? "pending";
    stats[state] += num(r.c);
  });
  return stats;
}

async function loadSalesByMonth(
  query: Queryable,
  companyId: number,
  year: number,
): Promise<MonthlySales[]> {
  const mr = await query(SALES_BY_MONTH_SQL, [companyId, year]);
  if (mr.rows.length === 0) return [];

  const monthAgg = MONTHS_LO.map(() => emptyBucket());
  mr.rows.forEach((r: any) => {
    const m = Number(r.m);
    if (m < 1 || m > 12) return;
    addToBucket(monthAgg[m - 1], String(r.bt ?? ""), num(r.value));
  });

  return monthAgg.map((bucket, i) => ({
    month: i + 1,
    monthLabel: MONTHS_LO[i],
    ...bucket,
  }));
}

async function loadSalesToday(
  query: Queryable,
  companyId: number,
): Promise<SalesBucket> {
  const bucket = emptyBucket();
  const tr = await query(SALES_TODAY_SQL, [companyId]);
  tr.rows.forEach((r: any) => {
    addToBucket(bucket, String(r.bt ?? ""), num(r.value));
  });
  return bucket;
}

async function loadCompanyName(
  query: Queryable,
  companyId: number,
): Promise<{ companyName: string; companyNameEn: string }> {
  try {
    const r = await query(COMPANY_NAME_SQL, [companyId]);
    const row = r.rows[0];
    return {
      companyName: row?.name_lao || row?.name_english || "",
      companyNameEn: row?.name_english || row?.name_lao || "",
    };
  } catch {
    return { companyName: "", companyNameEn: "" };
  }
}

/**
 * Builds the whole payload. Each section still degrades independently instead
 * of 500-ing the dashboard, but a degraded section is now REPORTED in
 * `sections` rather than being indistinguishable from an empty one.
 *
 * `tin` is forwarded to quota queries so that plans stored by TIN (nullable
 * company_id) are not silently dropped from the dashboard.
 */
export async function buildCompanyDashboard(
  query: Queryable,
  companyId: number,
  year: number,
  tin: string | null,
  onSectionError?: (section: keyof DashboardSections, err: unknown) => void,
): Promise<CompanyDashboardData> {
  const sections = emptySections();
  const data = emptyDashboardData(year);

  const section = async <K extends keyof DashboardSections>(
    key: K,
    load: () => Promise<void>,
  ) => {
    try {
      await load();
    } catch (err) {
      sections[key] = "error";
      onSectionError?.(key, err);
    }
  };

  const names = await loadCompanyName(query, companyId);

  await Promise.all([
    section("quotas", async () => {
      data.quotas = await loadQuotas(query, companyId, year, tin);
    }),
    section("productionVsSales", async () => {
      data.productionVsSales = await loadProductionVsSales(
        query,
        companyId,
        year,
      );
    }),
    section("royaltyTrends", async () => {
      data.royaltyTrends = await loadRoyaltyTrends(query, companyId, year);
    }),
    section("declarationStats", async () => {
      data.declarationStats = await loadDeclarationStats(
        query,
        companyId,
        year,
      );
    }),
    section("salesByMonth", async () => {
      data.salesByMonth = await loadSalesByMonth(query, companyId, year);
    }),
    section("salesToday", async () => {
      data.salesToday = await loadSalesToday(query, companyId);
    }),
  ]);

  return {
    ...data,
    ...names,
    sections,
  };
}
