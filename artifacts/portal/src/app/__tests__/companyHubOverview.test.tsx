/**
 * AI-278 — Company Operations Hub (?module=company) against the stage-4 contract.
 *
 * The bugs this covers all share a shape: the page rendered a number whose LABEL
 * did not match the DATA behind it. None of them is caught by a type check, and
 * the backend reports `ok` for every one of them, so the page's "a 0 is only
 * real when the section is ok and empty" rule does not catch them either. They
 * only show up when the page is actually driven with the payload:
 *
 *   BUG-2  kip rendered under a "USD" label, with a toggle that converted nothing
 *   BUG-3  buyer_type-less rows (41 of 47 on file) dropped from the split, so the
 *          chart undershot its own total and K4 claimed "no exports" for a company
 *          that had sold plenty
 *   BUG-6  grams summed into tonnes for the utilisation % and the table's total row
 *   BUG-7  "MoM" badge comparing two months that are not calendar-adjacent
 *   BUG-5  mineral_types seeds name_en as a copy of name_lao → the Lao name printed
 *          twice, which reads as a broken row
 */

import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { OverviewPage } from "../../../admin-app/src/pages/OverviewPage";

// Recharts measures its container; jsdom reports 0×0, so ResponsiveContainer
// renders nothing and every series assertion would vacuously pass. Give it a
// real box so the bars, legend and donut actually mount.
jest.mock("recharts", () => {
  const actual = jest.requireActual("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <actual.ResponsiveContainer width={800} height={300}>
        {children}
      </actual.ResponsiveContainer>
    ),
  };
});

const YEAR = new Date().getFullYear();

const OK_SECTIONS = {
  quotas: "ok",
  productionVsSales: "ok",
  royaltyTrends: "ok",
  salesByMonth: "ok",
  declarationStats: "ok",
};

/** A month in the new single-currency shape. Callers give the parts; the total is their sum. */
const salesMonth = (
  month: number,
  { exportValue = 0, domesticValue = 0, unknownValue = 0 } = {},
) => ({
  month,
  exportValue,
  domesticValue,
  unknownValue,
  totalValue: exportValue + domesticValue + unknownValue,
});

const twelveMonths = (amounts: Record<number, number> = {}) =>
  Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    amount: amounts[i + 1] ?? 0,
  }));

const dashboard = (overrides: Record<string, unknown> = {}) => ({
  companyName: "ບໍລິສັດ ທົດສອບ",
  companyNameEn: "Test Mining Co",
  year: YEAR,
  currency: "LAK",
  quotas: [],
  productionVsSales: [],
  royaltyTrends: [],
  declarationStats: { pending: 0, approved: 0, rejected: 0 },
  salesByMonth: [],
  sections: { ...OK_SECTIONS },
  ...overrides,
});

/** Serve the dashboard for its own endpoint; everything else (preferences, etc.) 404s. */
function mockDashboard(data: Record<string, unknown>) {
  (global.fetch as jest.Mock).mockImplementation((url: string) => {
    if (String(url).includes("/companies/me/dashboard")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ status: "ok", data }),
      });
    }
    return Promise.resolve({
      ok: false,
      status: 404,
      json: () => Promise.resolve(null),
      text: () => Promise.resolve(""),
    });
  });
}

const renderHub = async (data: Record<string, unknown>) => {
  mockDashboard(data);
  render(<OverviewPage />);
  // The page opens in its loading state; wait for the first real card.
  await screen.findByText(/ໂຄຕ້າຄົງເຫຼືອ|ສົ່ງອອກ|ຕ້ອງດຳເນີນການ/);
};

beforeEach(() => {
  (global.fetch as jest.Mock).mockReset();
  localStorage.clear();
});

// ── BUG-2 · single currency ────────────────────────────────────────────────────

describe("currency (BUG-2)", () => {
  it("never prints USD, and labels money as kip", async () => {
    await renderHub(
      dashboard({
        salesByMonth: [salesMonth(7, { exportValue: 300_000_000 })],
        royaltyTrends: twelveMonths({ 7: 300 }),
      }),
    );

    expect(document.body.textContent).not.toMatch(/USD/);
    expect(screen.getAllByText("ກີບ").length).toBeGreaterThan(0);
  });

  it("offers no currency toggle to press", async () => {
    await renderHub(
      dashboard({ salesByMonth: [salesMonth(7, { exportValue: 300_000_000 })] }),
    );

    expect(
      screen.queryByRole("button", { name: /USD|LAK/ }),
    ).not.toBeInTheDocument();
  });
});

// ── BUG-3 · the unspecified bucket ────────────────────────────────────────────

describe("unspecified buyer_type (BUG-3)", () => {
  it("does not claim 'no sales' when every row is unspecified", async () => {
    // The shape that actually sits in the DB: sales exist, buyer_type does not.
    // Keying K4's empty state on `exportValue` made this company look like it had
    // never sold anything.
    await renderHub(
      dashboard({
        salesByMonth: [salesMonth(7, { unknownValue: 1_500_000 })],
      }),
    );

    expect(
      screen.queryByText(/ຍັງບໍ່ມີການແຈ້ງຈຳໜ່າຍໃນປີນີ້/),
    ).not.toBeInTheDocument();
    // The 1.5M is on screen, attributed to the unspecified bucket rather than hidden.
    expect(screen.getAllByText(/ບໍ່ລະບຸ/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1,500,000/).length).toBeGreaterThan(0);
  });

  it("still shows an empty state when there are genuinely no sales", async () => {
    await renderHub(dashboard({ salesByMonth: [] }));

    expect(
      screen.getAllByText(/ຍັງບໍ່ມີການແຈ້ງຈຳໜ່າຍໃນປີນີ້/).length,
    ).toBeGreaterThan(0);
  });

  it("charts three series that add back up to the month's total", async () => {
    await renderHub(
      dashboard({
        salesByMonth: [
          salesMonth(7, {
            exportValue: 300_000_000,
            domesticValue: 0,
            unknownValue: 20_144,
          }),
        ],
      }),
    );

    // All three legends present — export, domestic AND unspecified.
    expect(screen.getAllByText("ສົ່ງອອກ").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ພາຍໃນ").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ບໍ່ລະບຸ").length).toBeGreaterThan(0);

    // The donut spells its own denominator out, so export+domestic+unknown can be
    // checked against it: 300,000,000 + 0 + 20,144 = 300,020,144.
    expect(screen.getAllByText(/300,020,144/).length).toBeGreaterThan(0);
  });

  it("states the base the export share is computed from", async () => {
    await renderHub(
      dashboard({
        salesByMonth: [
          salesMonth(7, { exportValue: 300_000_000, unknownValue: 20_144 }),
        ],
      }),
    );

    expect(screen.getAllByText(/ລວມ ‘ບໍ່ລະບຸ’/).length).toBeGreaterThan(0);
  });
});

// ── BUG-6 · no cross-unit arithmetic ──────────────────────────────────────────

describe("mixed units (BUG-6)", () => {
  // The company QA was told to inject: grams and tonnes in the SAME year. The old
  // code did 2,000 + 50,000 and printed the result as one number with one unit.
  const mixed = dashboard({
    quotas: [
      {
        id: "IRON",
        name: "ແຮ່ເຫຼັກ",
        nameEn: "Iron",
        unit: "ໂຕນ",
        allocated: 50_000,
        sold: 30_000,
        remaining: 20_000,
        color: "#4f46e5",
        declarations: [],
      },
      {
        id: "GOLD",
        name: "ຄຳ",
        nameEn: "Gold",
        unit: "ກຣາມ",
        allocated: 2_000,
        sold: 500,
        remaining: 1_500,
        color: "#f59e0b",
        declarations: [],
      },
    ],
  });

  it("never adds grams to tonnes", async () => {
    await renderHub(mixed);

    // 50,000 + 2,000 = 52,000 · 30,000 + 500 = 30,500 · 20,000 + 1,500 = 21,500.
    // None of these quantities exists in the real world.
    expect(screen.queryByText(/52,000/)).not.toBeInTheDocument();
    expect(screen.queryByText(/30,500/)).not.toBeInTheDocument();
    expect(screen.queryByText(/21,500/)).not.toBeInTheDocument();
  });

  it("gives each unit its own utilisation ratio, and flags the mix", async () => {
    await renderHub(mixed);

    // 30,000/50,000 = 60.0% (tonnes) and 500/2,000 = 25.0% (grams), never the
    // cross-unit 30,500/52,000 = 58.7%.
    expect(screen.getAllByText(/60\.0%/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/25\.0%/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/58\.7%/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/ຫຼາຍໜ່ວຍ/).length).toBeGreaterThan(0);
  });

  it("gives the quota table one totals row per unit", async () => {
    await renderHub(mixed);

    const totalRows = screen.getAllByText(/ລວມທັງໝົດ/);
    expect(totalRows.length).toBe(2);
  });

  it("keeps a single-unit company on one totals row with a real percentage", async () => {
    await renderHub(
      dashboard({
        quotas: [
          {
            id: "IRON",
            name: "ແຮ່ເຫຼັກ",
            nameEn: "Iron",
            unit: "ໂຕນ",
            allocated: 50_000,
            sold: 30_000,
            remaining: 20_000,
            color: "#4f46e5",
            declarations: [],
          },
        ],
      }),
    );

    expect(screen.getAllByText(/ລວມທັງໝົດ/).length).toBe(1);
    expect(screen.queryByText(/ຫຼາຍໜ່ວຍ/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/20,000/).length).toBeGreaterThan(0);
  });
});

// ── BUG-7 · month-over-month ──────────────────────────────────────────────────

describe("MoM badge (BUG-7)", () => {
  it("compares two adjacent calendar months", async () => {
    // May 10 → June 20. The series still runs to December, so the naive "last two
    // entries" read would have compared Nov (0) with Dec (0).
    await renderHub(dashboard({ royaltyTrends: twelveMonths({ 5: 10, 6: 20 }) }));

    expect(screen.getByText(/\+100\.0%/)).toBeInTheDocument();
    // ...and says out loud which two months those were.
    expect(screen.getByText(/ມິ\.ຖ\. ທຽບກັບ ພ\.ພ\./)).toBeInTheDocument();
  });

  it("hides the badge when the preceding month has nothing to compare against", async () => {
    // Jan, then a gap, then June: no adjacent pair exists, so there is no honest
    // month-over-month number to show.
    await renderHub(dashboard({ royaltyTrends: twelveMonths({ 1: 10, 6: 20 }) }));

    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});

// ── BUG-5 · mineral names ─────────────────────────────────────────────────────

describe("mineral names (BUG-5)", () => {
  it("does not print the Lao name twice when there is no EN translation", async () => {
    await renderHub(
      dashboard({
        quotas: [
          {
            id: "IRON",
            name: "ແຮ່ເຫຼັກ",
            nameEn: null, // the data gap, reported honestly by the backend
            unit: "ໂຕນ",
            allocated: 50_000,
            sold: 30_000,
            remaining: 20_000,
            color: "#4f46e5",
            declarations: [],
          },
        ],
      }),
    );

    const table = screen.getByRole("table");
    // Once in the row's primary name — not again on the line beneath it.
    expect(within(table).getAllByText("ແຮ່ເຫຼັກ")).toHaveLength(1);
  });
});

// ── K3 · declaration stats now come from approval_status (BUG-1/BUG-4) ────────

describe("action required (BUG-1)", () => {
  it("shows real counts instead of a permanent empty state", async () => {
    await renderHub(
      dashboard({ declarationStats: { pending: 8, approved: 2, rejected: 1 } }),
    );

    expect(
      screen.queryByText(/ບໍ່ມີລາຍການທີ່ຕ້ອງດຳເນີນການ/),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/ຖືກປະຕິເສດ/)).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });
});
