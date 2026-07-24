import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCompanyDashboard,
  buildMineralNameMap,
  mapQuotaRow,
  mineralKey,
  resolveYear,
  toApprovalState,
  COMPANY_NAME_SQL,
  DECLARATION_STATS_SQL,
  MINERAL_NAMES_SQL,
  QUOTA_SQL,
  QUOTA_DECLARATIONS_SQL,
  ROYALTY_SQL,
  SALES_BY_MONTH_SQL,
  SALES_TODAY_SQL,
  type Queryable,
  type SalesBucket,
} from "../company-dashboard";

/**
 * AI-272 — the three P0 dashboard data bugs.
 * AI-277 — the QA round that followed: a second class of false zero, where
 *          every section reported "ok" and the aggregation dropped rows anyway.
 *
 * The fixtures mirror the shape AND the actual numbers of the real tables, so a
 * regression reproduces here the way QA reproduced it against Postgres:
 *   quota_plans        — company 2580 holds an iron allocation of 50,000 with
 *                        30,000 consumed and 20,000 remaining in 2026; company 5
 *                        holds gold spread across 2026 / 2031 / 2032, which is
 *                        exactly what the unfiltered query used to sum together.
 *   sales_declarations — company 2580 / 2026 has 10 declarations: 8
 *                        `pending_review` + 2 `approved` on `approval_status`,
 *                        while `status` only ever holds `pending_tax` /
 *                        `confirmed`. In month 7 the value splits into
 *                        300,000,000 export + 1,913.93 with NO buyer_type.
 */

type QuotaFixture = {
  company_id: number;
  year: number;
  mineral_type: string;
  unit: string;
  plan_amount: number;
  quantity_consumed: number;
  quantity_remaining: number | null;
};

const QUOTA_ROWS: QuotaFixture[] = [
  { company_id: 5, year: 2026, mineral_type: "ຄໍາ", unit: "ກຣາມ", plan_amount: 180000, quantity_consumed: 180000, quantity_remaining: 0 },
  { company_id: 5, year: 2031, mineral_type: "ຄໍາ", unit: "ກຣາມ", plan_amount: 1250, quantity_consumed: 0, quantity_remaining: 1250 },
  { company_id: 5, year: 2032, mineral_type: "ຄໍາ", unit: "ກຣາມ", plan_amount: 1000, quantity_consumed: 0, quantity_remaining: 1000 },
  { company_id: 2580, year: 2026, mineral_type: "ແຮ່ເຫຼັກ", unit: "ໂຕນ", plan_amount: 50000, quantity_consumed: 30000, quantity_remaining: 20000 },
  // Legacy row: the balance column was never backfilled.
  { company_id: 2580, year: 2026, mineral_type: "ຄໍາ", unit: "ກຣາມ", plan_amount: 900, quantity_consumed: 400, quantity_remaining: null },
];

/**
 * `status` is the tax lane and `approval_status` the approval lane — the two
 * disagree on every row, which is the whole of BUG-1 / BUG-4. Reading the wrong
 * column must fail loudly here.
 */
type DeclarationFixture = {
  id: number;
  company_id: number;
  mineral_type: string;
  sale_date: string;
  volume: number;
  buyer_type: string | null;
  buyer_name: string;
  total_value: number;
  status: string;
  approval_status: string;
};

const DECLARATION_ROWS: DeclarationFixture[] = [
  { id: 41, company_id: 2580, mineral_type: "ແຮ່ເຫຼັກ", sale_date: "2026-07-04", volume: 30, buyer_type: "export", buyer_name: "Sino Steel", total_value: 300_000_000, status: "confirmed", approval_status: "approved" },
  { id: 42, company_id: 2580, mineral_type: "ແຮ່ເຫຼັກ", sale_date: "2026-07-11", volume: 2, buyer_type: null, buyer_name: "-", total_value: 1_913.93, status: "pending_tax", approval_status: "pending_review" },
  { id: 43, company_id: 2580, mineral_type: "ແຮ່ເຫຼັກ", sale_date: "2026-03-02", volume: 5, buyer_type: "domestic", buyer_name: "Lao Cement", total_value: 4_200_000_000, status: "confirmed", approval_status: "approved" },
  // Seven more pending_review rows. With SD-42 that makes 8 pending against 2
  // approved — the 10 declarations QA counted for 2580 in 2026.
  ...Array.from({ length: 7 }, (_, i) => ({
    id: 50 + i,
    company_id: 2580,
    mineral_type: "ແຮ່ເຫຼັກ",
    sale_date: `2026-09-0${i + 1}`,
    volume: 1,
    buyer_type: null,
    buyer_name: "-",
    total_value: 1_000,
    status: "pending_tax",
    approval_status: "pending_review",
  })),
];

// 8 pending_review + 2 approved = the 10 declarations QA counted for 2580/2026.
const PENDING_2580 = 8;
const APPROVED_2580 = 2;

const MINERAL_TYPE_ROWS = [
  { name_lao: "ຄຳ", name_en: "Gold" },
  { name_lao: "ເຫຼັກ", name_en: "Iron" },
  { name_lao: "ທອງ", name_en: "Copper" },
  // No translation on record — name_en is seeded as a copy of name_lao.
  { name_lao: "ເກືອໂປຕາສ", name_en: "ເກືອໂປຕາສ" },
  { name_lao: "ສັງກະສີ", name_en: "" },
];

const declarationsFor = (companyId: number, year: number) =>
  DECLARATION_ROWS.filter(
    (d) => d.company_id === companyId && Number(d.sale_date.slice(0, 4)) === year,
  );

/**
 * A Queryable that answers each query the way Postgres would — filtering on the
 * bound params and grouping the way the SQL says — so a missing `year`
 * predicate or a read of the wrong column is caught rather than papered over.
 */
function fakeQuery(
  opts: { fail?: string[]; onCall?: (sql: string, params: unknown[]) => void } = {},
): Queryable {
  return async (sql, params = []) => {
    opts.onCall?.(sql, params as unknown[]);
    if (opts.fail?.some((f) => f === sql)) {
      throw new Error("simulated query failure");
    }

    if (sql === QUOTA_SQL) {
      assert.match(sql, /year=\$2/, "quota query must filter by year");
      const [companyId, year] = params as [number, number];
      const grouped = new Map<string, { unit: string; allocated: number; sold: number; remaining: number }>();
      for (const r of QUOTA_ROWS) {
        if (r.company_id !== companyId || r.year !== year) continue;
        const g = grouped.get(r.mineral_type) ?? { unit: r.unit, allocated: 0, sold: 0, remaining: 0 };
        g.allocated += r.plan_amount;
        g.sold += r.quantity_consumed;
        // COALESCE(quantity_remaining, plan_amount - quantity_consumed)
        g.remaining += r.quantity_remaining ?? r.plan_amount - r.quantity_consumed;
        grouped.set(r.mineral_type, g);
      }
      return {
        rows: [...grouped.entries()]
          .map(([mineral_type, g]) => ({ mineral_type, ...g }))
          .sort((a, b) => b.allocated - a.allocated),
      };
    }

    if (sql === QUOTA_DECLARATIONS_SQL) {
      // Postgres would only return the columns the SQL selects. Reading a
      // column the query does not ask for must come back undefined, exactly as
      // it would in production.
      assert.match(sql, /approval_status/, "declarations must select approval_status");
      assert.doesNotMatch(sql, /\bvolume, status\b/, "must not select the tax-lane status");
      const [companyId, minerals] = params as [number, string[]];
      return {
        rows: DECLARATION_ROWS.filter(
          (d) => d.company_id === companyId && minerals.includes(d.mineral_type),
        ).map((d) => ({
          id: d.id,
          sale_date: d.sale_date,
          volume: d.volume,
          approval_status: d.approval_status,
          buyer_name: d.buyer_name,
          mineral_type: d.mineral_type,
        })),
      };
    }

    if (sql === DECLARATION_STATS_SQL) {
      const [companyId, year] = params as [number, number];
      const counts = new Map<string, number>();
      for (const d of declarationsFor(companyId, year)) {
        counts.set(d.approval_status, (counts.get(d.approval_status) ?? 0) + 1);
      }
      return {
        rows: [...counts.entries()].map(([approval_status, c]) => ({ approval_status, c })),
      };
    }

    if (sql === SALES_BY_MONTH_SQL) {
      const [companyId, year] = params as [number, number];
      const grouped = new Map<string, { m: number; bt: string; value: number }>();
      for (const d of declarationsFor(companyId, year)) {
        const m = Number(d.sale_date.slice(5, 7));
        const bt = (d.buyer_type ?? "").toLowerCase();
        const key = `${m}|${bt}`;
        const g = grouped.get(key) ?? { m, bt, value: 0 };
        g.value += d.total_value;
        grouped.set(key, g);
      }
      return { rows: [...grouped.values()] };
    }

    if (sql === ROYALTY_SQL) {
      const [companyId, year] = params as [number, number];
      const byMonth = new Map<number, number>();
      for (const d of declarationsFor(companyId, year)) {
        const m = Number(d.sale_date.slice(5, 7));
        byMonth.set(m, (byMonth.get(m) ?? 0) + d.total_value);
      }
      return {
        rows: [...byMonth.entries()]
          .map(([m, v]) => ({ m, v }))
          .sort((a, b) => a.m - b.m),
      };
    }

    if (sql === MINERAL_NAMES_SQL) {
      return { rows: MINERAL_TYPE_ROWS };
    }

    if (sql === COMPANY_NAME_SQL) {
      return { rows: [{ name_lao: "ບໍລິສັດ ກ", name_english: "Company A" }] };
    }

    return { rows: [] };
  };
}

// ── B1 — quantity_remaining is a BALANCE, not a reservation ─────────────────

test("B1: remaining is the real balance, not 0", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const iron = d.quotas.find((q) => q.name === "ແຮ່ເຫຼັກ");
  assert.ok(iron, "iron quota card is present");
  assert.equal(iron.allocated, 50000);
  assert.equal(iron.sold, 30000);
  assert.equal(iron.remaining, 20000);
});

test("B1: a legacy row with a NULL balance falls back to allocated − consumed", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const gold = d.quotas.find((q) => q.name === "ຄໍາ");
  assert.ok(gold);
  assert.equal(gold.remaining, 500); // 900 − 400, not 0
});

test("B1: quota SQL selects the balance column and never aliases it as reserved", () => {
  assert.match(QUOTA_SQL, /AS remaining/);
  assert.match(QUOTA_SQL, /quantity_remaining/);
  assert.doesNotMatch(QUOTA_SQL, /AS reserved/);
});

test("B1: the `reserved` compat shim is gone from the payload", async () => {
  // The portal's legacy formula (allocated − sold − reserved) is retired; QA
  // confirmed no consumer reads the field. Shipping it invites the double
  // subtraction back.
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  for (const q of d.quotas) {
    assert.ok(!("reserved" in q), `quota ${q.id} still ships a reserved field`);
  }
});

test("B1: a fully consumed quota still reports 0 — an empty balance is real data", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 5, 2026, null);
  assert.equal(d.quotas.length, 1);
  assert.equal(d.quotas[0].remaining, 0);
  assert.equal(d.sections.quotas, "ok");
});

// ── B2 — the quota query must be scoped to one year ─────────────────────────

test("B2: years do not bleed into each other", async () => {
  const y2026 = await buildCompanyDashboard(fakeQuery(), 5, 2026, null);
  const y2031 = await buildCompanyDashboard(fakeQuery(), 5, 2031, null);

  // Company 5 holds gold in 2026 (180,000 fully consumed) and in 2031 (1,250
  // untouched). Unfiltered, both land in one GROUP BY mineral_type bucket and
  // the 2026 badge reports a 2,250 balance it does not have.
  assert.equal(y2026.quotas[0].allocated, 180000);
  assert.equal(y2026.quotas[0].remaining, 0);

  assert.equal(y2031.quotas[0].allocated, 1250);
  assert.equal(y2031.quotas[0].remaining, 1250);

  assert.equal(y2026.year, 2026);
  assert.equal(y2031.year, 2031);
});

test("B2: the selected year is bound to the quota query", async () => {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  await buildCompanyDashboard(
    fakeQuery({ onCall: (sql, params) => calls.push({ sql, params }) }),
    2580,
    2031,
    null,
  );
  const quotaCall = calls.find((c) => c.sql.includes("FROM quota_plans"));
  assert.ok(quotaCall);
  // params: [companyId, year, tin]
  assert.equal(quotaCall.params[0], 2580);
  assert.equal(quotaCall.params[1], 2031);
});

test("B2: ?year= falls back to the current year when absent or unusable", () => {
  assert.equal(resolveYear(undefined, 2026), 2026);
  assert.equal(resolveYear("", 2026), 2026);
  assert.equal(resolveYear("2031", 2026), 2031);
  assert.equal(resolveYear(2031, 2026), 2031);
  assert.equal(resolveYear("abc", 2026), 2026);
  assert.equal(resolveYear("2026.5", 2026), 2026);
  assert.equal(resolveYear("1999", 2026), 2026); // below MIN_YEAR
  assert.equal(resolveYear("2101", 2026), 2026); // above MAX_YEAR
  assert.equal(resolveYear("'; DROP TABLE quota_plans; --", 2026), 2026);
});

// ── B3 — a failed section must be distinguishable from an empty one ─────────

test("B3: every section reports ok on a healthy build", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  assert.deepEqual(d.sections, {
    quotas: "ok",
    productionVsSales: "ok",
    royaltyTrends: "ok",
    salesByMonth: "ok",
    salesToday: "ok",
    declarationStats: "ok",
  });
});

test("B3: a failed quota query reports error, not an innocent empty array", async () => {
  const seen: string[] = [];
  const d = await buildCompanyDashboard(
    fakeQuery({ fail: [QUOTA_SQL] }),
    2580,
    2026,
    null,
    (section) => seen.push(section),
  );
  assert.equal(d.sections.quotas, "error");
  assert.deepEqual(d.quotas, []);
  assert.deepEqual(seen, ["quotas"]);
  // One bad section must not take the others down.
  assert.equal(d.sections.royaltyTrends, "ok");
  assert.equal(d.sections.salesByMonth, "ok");
});

test("B3: a failed declarations query fails the whole quota section", async () => {
  // Quota numbers alone would render a card that claims "no sales" — that is
  // the exact ambiguity B3 exists to remove.
  const d = await buildCompanyDashboard(
    fakeQuery({ fail: [QUOTA_DECLARATIONS_SQL] }),
    2580,
    2026,
    null,
  );
  assert.equal(d.sections.quotas, "error");
});

test("B3: sections degrade independently", async () => {
  const d = await buildCompanyDashboard(
    fakeQuery({ fail: [ROYALTY_SQL, SALES_BY_MONTH_SQL, SALES_TODAY_SQL] }),
    2580,
    2026,
    null,
  );
  assert.equal(d.sections.royaltyTrends, "error");
  assert.equal(d.sections.salesByMonth, "error");
  assert.equal(d.sections.salesToday, "error");
  assert.equal(d.sections.quotas, "ok");
  assert.equal(d.quotas.length, 2);
});

// ── B4 — month must be a number so the client can localise the axis ─────────

test("B4: royaltyTrends carries a numeric month plus the Lao label", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const march = d.royaltyTrends.find((r) => r.month === 3);
  assert.ok(march);
  assert.equal(march.monthLabel, "ມີ.ນ.");
  assert.equal(march.amount, 4.2); // 4,200,000,000 kip → 4.2 billion
});

test("B4: salesByMonth spans all 12 months with numeric months", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  assert.deepEqual(
    d.salesByMonth.map((s) => s.month),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
});

// ═══ AI-277 ═════════════════════════════════════════════════════════════════
// Every bug below shipped with `sections[x] === "ok"`. The query succeeded; the
// aggregation threw the rows away. The AI-272 rule ("0 is only allowed on 200 +
// ok + a genuinely empty dataset") cannot catch that, so these assert the
// numbers themselves.

// ── BUG-1 / BUG-4 — the approval lane is `approval_status`, not `status` ────

test("BUG-1: 2580/2026 reports pending 8 / approved 2 — not the {0,0,0} QA saw", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  assert.equal(d.sections.declarationStats, "ok");
  assert.deepEqual(d.declarationStats, {
    pending: PENDING_2580,
    approved: APPROVED_2580,
    rejected: 0,
  });
});

test("BUG-1: stats read approval_status; `status` holds pending_tax/confirmed and matches nothing", () => {
  assert.match(DECLARATION_STATS_SQL, /approval_status/);
  // The old query was `SELECT LOWER(status) AS status`. If that ever comes
  // back, every count silently returns to 0.
  assert.doesNotMatch(DECLARATION_STATS_SQL, /LOWER\(status\)/);
});

test("BUG-1: every declaration lands in a bucket — the three counts sum to the row count", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const { pending, approved, rejected } = d.declarationStats;
  assert.equal(
    pending + approved + rejected,
    declarationsFor(2580, 2026).length,
    "a declaration dropped from all three buckets is a false zero on the action card",
  );
});

test("BUG-1: a rejected declaration actually surfaces", async () => {
  // The card exists to answer "what must I act on". Under the old query a
  // rejection could never appear on it, in any company, in any year.
  const q = fakeQuery();
  const withRejection: Queryable = async (sql, params) => {
    if (sql === DECLARATION_STATS_SQL) {
      return { rows: [{ approval_status: "rejected", c: 3 }] };
    }
    return q(sql, params);
  };
  const d = await buildCompanyDashboard(withRejection, 2580, 2026, null);
  assert.equal(d.declarationStats.rejected, 3);
});

test("BUG-4: an approved declaration renders approved, not 'pending'", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const iron = d.quotas.find((q) => q.name === "ແຮ່ເຫຼັກ");
  assert.ok(iron);

  const sd41 = iron.declarations.find((x) => x.id === "SD-41");
  assert.ok(sd41, "SD-41 is in the drawer");
  // approval_status=approved, status=confirmed. Reading `status` forced this to
  // "pending" and the chip rendered yellow on an approved declaration.
  assert.equal(sd41.status, "approved");

  const sd42 = iron.declarations.find((x) => x.id === "SD-42");
  assert.ok(sd42);
  assert.equal(sd42.status, "pending"); // pending_review → pending
});

test("BUG-4: the approval vocabulary folds to the three states the UI renders", () => {
  assert.equal(toApprovalState("approved"), "approved");
  assert.equal(toApprovalState("rejected"), "rejected");
  assert.equal(toApprovalState("pending_review"), "pending");
  assert.equal(toApprovalState("revision_requested"), "pending");
  assert.equal(toApprovalState("draft"), "pending");
  assert.equal(toApprovalState("APPROVED"), "approved");
  // The tax-lane values must NOT resolve — they are not approval states.
  assert.equal(toApprovalState("pending_tax"), null);
  assert.equal(toApprovalState("confirmed"), null);
  assert.equal(toApprovalState(null), null);
  assert.equal(toApprovalState(""), null);
});

// ── BUG-2 — the USD figures were kip all along ──────────────────────────────

test("BUG-2: not one *Usd / *Lak field survives anywhere in the payload", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const json = JSON.stringify(d);
  // `usd = SUM(volume × price)` and `lak = SUM(total_value)` were both kip, so
  // the UI rendered ~300M kip as "300,000,000 USD" and the toggle only swapped
  // the label. There is no currency column to back either field.
  assert.doesNotMatch(json, /Usd"/, "a USD field is back in the payload");
  assert.doesNotMatch(json, /Lak"/, "a per-currency LAK field is back in the payload");
});

test("BUG-2: the payload declares LAK once, at the root", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  assert.equal(d.currency, "LAK");
});

test("BUG-2: no query fabricates a currency from volume × price", () => {
  for (const sql of [SALES_BY_MONTH_SQL, SALES_TODAY_SQL]) {
    assert.doesNotMatch(sql, /price/, "value must come from total_value alone");
    assert.match(sql, /total_value/);
  }
});

// ── BUG-3 — the unlabelled rows must not vanish from the split ──────────────

const sums = (b: SalesBucket) => b.exportValue + b.domesticValue + b.unknownValue;

test("BUG-3: export + domestic + unknown === total, every month", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  for (const m of d.salesByMonth) {
    assert.equal(
      sums(m),
      m.totalValue,
      `month ${m.month}: the split does not add up to its own total`,
    );
  }
});

test("BUG-3: the unlabelled 1,913.93 in month 7 is kept, not dropped", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const july = d.salesByMonth.find((m) => m.month === 7);
  assert.ok(july);
  assert.equal(july.exportValue, 300_000_000);
  assert.equal(july.domesticValue, 0);
  // Before the fix this row was counted in the total and nowhere else, so the
  // stacked bar came up 1,913.93 short of the total it was drawn against.
  assert.equal(july.unknownValue, 1_913.93);
  assert.equal(july.totalValue, 300_001_913.93);
});

test("BUG-3: a company whose rows are ALL unlabelled still reports its sales", async () => {
  // This is the case that rendered "ຍັງບໍ່ມີການສົ່ງອອກ" and a donut reading 0%
  // for a company that had sold 1.5M.
  const q = fakeQuery();
  const allUnlabelled: Queryable = async (sql, params) => {
    if (sql === SALES_BY_MONTH_SQL) {
      return { rows: [{ m: 5, bt: "", value: 1_500_000 }] };
    }
    return q(sql, params);
  };
  const d = await buildCompanyDashboard(allUnlabelled, 2580, 2026, null);
  const may = d.salesByMonth.find((m) => m.month === 5);
  assert.ok(may);
  assert.equal(may.totalValue, 1_500_000);
  assert.equal(may.unknownValue, 1_500_000);
  assert.equal(sums(may), may.totalValue);
});

test("BUG-3: an unrecognised buyer_type is bucketed as unknown, never discarded", async () => {
  const q = fakeQuery();
  const junk: Queryable = async (sql, params) => {
    if (sql === SALES_TODAY_SQL) {
      return {
        rows: [
          { bt: "export", value: 100 },
          { bt: "re-export", value: 40 }, // not in the vocabulary
          { bt: "", value: 7 },
        ],
      };
    }
    return q(sql, params);
  };
  const d = await buildCompanyDashboard(junk, 2580, 2026, null);
  assert.equal(d.salesToday.exportValue, 100);
  assert.equal(d.salesToday.unknownValue, 47);
  assert.equal(d.salesToday.totalValue, 147);
  assert.equal(sums(d.salesToday), d.salesToday.totalValue);
});

// ── BUG-7 — MoM must compare adjacent months ────────────────────────────────

test("BUG-7: royaltyTrends pads to all 12 months so MoM compares neighbours", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  assert.equal(d.royaltyTrends.length, 12);
  assert.deepEqual(
    d.royaltyTrends.map((r) => r.month),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  // 2580 sold in March, July and September. The old payload returned exactly
  // those three points, so the "month-over-month" badge compared July to
  // September — two months apart.
  assert.equal(d.royaltyTrends[2].amount, 4.2); // March: 4.2bn kip
  assert.equal(d.royaltyTrends[3].amount, 0); // April — a real, reported zero
  assert.equal(d.royaltyTrends[6].amount, 0.3); // July: 300,001,913.93 kip → 0.3bn
});

test("BUG-7: a year with no sales stays [] — 12 zero bars would fake a dataset", async () => {
  // The client reads `length === 0` as "nothing sold this year". Padding an
  // empty result to 12 zeros would replace the empty state with a chart, which
  // is a false zero pointing the other way.
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2029, null);
  assert.deepEqual(d.royaltyTrends, []);
  assert.deepEqual(d.salesByMonth, []);
  assert.equal(d.sections.royaltyTrends, "ok");
  assert.equal(d.sections.salesByMonth, "ok");
});

// ── BUG-5 — nameEn must be English, or honestly absent ──────────────────────

test("BUG-5: nameEn is a real translation, not the Lao name echoed back", async () => {
  const d = await buildCompanyDashboard(fakeQuery(), 2580, 2026, null);
  const iron = d.quotas.find((q) => q.name === "ແຮ່ເຫຼັກ");
  assert.ok(iron);
  // The quota row says "ແຮ່ເຫຼັກ" (iron ORE); the master table lists "ເຫຼັກ".
  assert.equal(iron.nameEn, "Iron");

  const gold = d.quotas.find((q) => q.name === "ຄໍາ");
  assert.ok(gold);
  assert.equal(gold.nameEn, "Gold");
});

test("BUG-5: nameEn is null when no translation exists — the client must not print the Lao name twice", async () => {
  const q = fakeQuery();
  const potash: Queryable = async (sql, params) => {
    if (sql === QUOTA_SQL) {
      return {
        rows: [
          { mineral_type: "ເກືອໂປຕາສ", unit: "ໂຕນ", allocated: 100, sold: 0, remaining: 100 },
        ],
      };
    }
    return q(sql, params);
  };
  const d = await buildCompanyDashboard(potash, 2580, 2026, null);
  // mineral_types stores name_en as a copy of name_lao here — a data gap, not a
  // translation. Echoing it back is what printed "ເກືອໂປຕາສ / ເກືອໂປຕາສ · t".
  assert.equal(d.quotas[0].nameEn, null);
});

test("BUG-5: the Lao 'am' vowel folds so ຄໍາ (quota_plans) matches ຄຳ (mineral_types)", () => {
  // U+0ECD U+0EB2 (decomposed) vs U+0EB3 (precomposed) — Unicode declares them
  // NON-equivalent, so NFC will not fold them and a plain join finds nothing.
  const decomposed = "ຄໍາ";
  const precomposed = "ຄຳ";
  assert.notEqual(decomposed, precomposed, "fixture must use the two real encodings");
  assert.equal(mineralKey(decomposed), mineralKey(precomposed));
});

test("BUG-5: the ແຮ່ ('ore') prefix folds, and English quota rows pass through", () => {
  assert.equal(mineralKey("ແຮ່ເຫຼັກ"), mineralKey("ເຫຼັກ"));

  const names = buildMineralNameMap(MINERAL_TYPE_ROWS);
  // "Copper" is already keyed in English on some quota_plans rows.
  assert.equal(mapQuotaRow({ mineral_type: "Copper" }, 0, [], names).nameEn, "Copper");
});

test("BUG-5: a name_en seeded as a copy of name_lao is treated as absent", () => {
  const names = buildMineralNameMap(MINERAL_TYPE_ROWS);
  assert.equal(names.get(mineralKey("ເກືອໂປຕາສ")), undefined);
  assert.equal(names.get(mineralKey("ສັງກະສີ")), undefined); // empty name_en
  assert.equal(names.get(mineralKey("ຄຳ")), "Gold");
});

test("BUG-5: a failed mineral_types lookup costs the names, not the quota numbers", async () => {
  const d = await buildCompanyDashboard(
    fakeQuery({ fail: [MINERAL_NAMES_SQL] }),
    2580,
    2026,
    null,
  );
  assert.equal(d.sections.quotas, "ok", "a cosmetic lookup must not fail the section");
  const iron = d.quotas.find((q) => q.name === "ແຮ່ເຫຼັກ");
  assert.ok(iron);
  assert.equal(iron.remaining, 20000); // the number that matters still lands
  assert.equal(iron.nameEn, null);
});

// ── mapping guards ──────────────────────────────────────────────────────────

test("mapQuotaRow coerces numeric strings (pg returns numeric as text)", () => {
  const card = mapQuotaRow(
    { mineral_type: "ຄໍາ", unit: "ກຣາມ", allocated: "50000", sold: "30000", remaining: "20000" },
    0,
    [],
    buildMineralNameMap(MINERAL_TYPE_ROWS),
  );
  assert.equal(card.allocated, 50000);
  assert.equal(card.sold, 30000);
  assert.equal(card.remaining, 20000);
  assert.equal(card.nameEn, "Gold");
  assert.equal(card.color, "#f59e0b"); // gold
});
