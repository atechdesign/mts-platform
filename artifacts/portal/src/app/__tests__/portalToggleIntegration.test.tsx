/**
 * AI-275 — integration cover for the website ⇄ admin toggle.
 *
 * The suite that shipped with the feature is component-level: it renders the
 * two menus in isolation. This one mounts the real `App` — the mount point the
 * deep-link catch-all uses, i.e. the case where `HomePageClient` is NOT in the
 * tree — plus the real landing, and drives them the way a browser does:
 * pushState, popstate, back and forward.
 *
 * What a component test cannot see, and this one does:
 *
 *   1. Whether the URL the toggle leaves behind still says "public website"
 *      after the rest of the admin tree has reacted to the same history push.
 *      The URL is the single source of truth for the view, so anything that
 *      rewrites it behind the toggle's back breaks refresh and back/forward.
 *   2. Whether repeated back/forward keeps the session, the company scope and
 *      the React Query cache. A document load resets every module-scope
 *      singleton in the bundle, so a cache entry seeded before the round trips
 *      and still readable after them is direct evidence that no document
 *      request happened.
 *   3. Whether a government role gets a working toggle and no company band —
 *      ໂຄງການສຳປະທານຂອງທ່ານ is company-only data.
 */

// Vite-only modules (`import.meta.env`) and ESM-only packages jest cannot
// parse. All are leaf admin pages / map widgets, unrelated to the toggle.
jest.mock("../../../admin-app/src/pages/CreateResourceCalculationPage", () => ({
  CreateResourceCalculationPage: () => null,
}));
jest.mock("../../../admin-app/src/pages/AIKnowledgeManagementPage", () => ({
  AIKnowledgeManagementPage: () => null,
  default: () => null,
}));
jest.mock("../../../admin-app/src/pages/QuotaManagementDetailPage", () => ({
  QuotaManagementDetailPage: () => null,
  default: () => null,
}));
jest.mock("../../../admin-app/src/lib/ocrLlmRefiner", () => ({}));
jest.mock("react-leaflet", () => new Proxy({}, { get: () => () => null }));

import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@admin/App";
import { PortalLanding } from "@admin/pages/PortalLanding";
import { queryClient } from "@admin/lib/queryClient";
import { goToAdminPortal, goToWebsite, isWebsiteView } from "@admin/lib/portalView";

const COMPANY_SESSION = {
  name: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
  role: "company",
  roleKey: "company_user",
  companyId: 42,
  companyName: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
};

const GOV_SESSION = {
  name: "ທ່ານ ສົມສັກ",
  role: "officer",
  roleKey: "mof_officer",
  department: "ກະຊວງການເງິນ",
};

const COMPANY_TIN = "TIN-COMPANY-A";

/** Marker text unique to the public landing. */
const LANDING_MARKER = "ວິທີການເຮັດວຽກ";
/** Heading of the signed-in company's project band. */
const BAND_HEADING = "ໂຄງການສຳປະທານຂອງທ່ານ";

let requested: string[];
let consoleErrors: string[];

function jsonRes(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  };
}

function notFound() {
  return {
    ok: false,
    status: 404,
    json: () => Promise.resolve(null),
    text: () => Promise.resolve(""),
  };
}

beforeAll(() => {
  (HTMLCanvasElement.prototype as any).getContext = () => ({
    setTransform: () => {},
    clearRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    fill: () => {},
    stroke: () => {},
    arc: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    rect: () => {},
    fillRect: () => {},
  });
  (window as any).scrollTo = jest.fn();

  // `App` patches window.fetch at module scope (installPortalAuthFetch), which
  // replaces the jest.setup mock — install one we own, after that import.
  (global as any).fetch = jest.fn((input: any) => {
    const url = String(typeof input === "string" ? input : input?.url ?? input);
    requested.push(url);
    if (url.includes("/api/auth/profile")) {
      return Promise.resolve(
        jsonRes({ data: { companyId: 42, tin: COMPANY_TIN } }),
      );
    }
    if (url.includes(`/api/concession-projects/tin/${COMPANY_TIN}`)) {
      return Promise.resolve(
        jsonRes({
          data: [
            {
              id: 1,
              companyName: "ໂຄງການ ພາສຸກ 1",
              mineralType: "ຄຳ",
              province: "ວຽງຈັນ",
            },
          ],
        }),
      );
    }
    return Promise.resolve(notFound());
  });
});

beforeEach(() => {
  requested = [];
  consoleErrors = [];
  localStorage.clear();
  sessionStorage.clear();
  queryClient.clear();
  window.history.replaceState({}, "", "/");
  // jsdom cannot perform a document load, so it reports every attempt
  // (`location.href = …`, `location.assign/replace/reload`) as a
  // "Not implemented: navigation" error. That report is the detector for the
  // regression this feature exists to prevent: a full page load on toggle.
  jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    consoleErrors.push(args.map(String).join(" "));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function signIn(session: Record<string, unknown>) {
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem("refresh_token", "test-refresh");
  localStorage.setItem("mts_auth", JSON.stringify(session));
}

/** No document request happened — see the console.error spy above. */
function expectNoDocumentLoad() {
  expect(
    consoleErrors.filter((m) => /Not implemented: navigation/i.test(m)),
  ).toHaveLength(0);
}

const currentUrl = () => window.location.pathname + window.location.search;

describe("toggle out of a deep admin route", () => {
  // AI-275's own test plan opens with "go to a deep page first, e.g.
  // /quota-management — this is the case that matters". This is that case.
  it("[company] leaves the URL on the public website", async () => {
    signIn(COMPANY_SESSION);
    window.history.replaceState({}, "", "/quota-management");

    const { container, unmount } = render(<App />);
    await waitFor(() => expect(container.textContent).not.toBe(""));

    await act(async () => {
      goToWebsite();
    });
    await waitFor(() =>
      expect(container.textContent).toContain(LANDING_MARKER),
    );
    // Let every effect in the unmounting admin tree settle.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // The landing is on screen; the URL must agree. If something re-stamps
    // ?module=… here, the view and the URL disagree: a refresh (F5) reads the
    // URL and boots the admin instead of the website, and the landing's own
    // history entry is gone, so back/forward can never return to it.
    expect(currentUrl()).toBe("/");
    expect(isWebsiteView()).toBe(true);
    expect(container.textContent).toContain(LANDING_MARKER);
    expectNoDocumentLoad();

    // F5 on the landing: a fresh mount at the URL the toggle left behind must
    // come back up on the website, still signed in — not bounced to the admin.
    unmount();
    const reloaded = render(<App />);
    await waitFor(() =>
      expect(reloaded.container.textContent).toContain(LANDING_MARKER),
    );
    expect(currentUrl()).toBe("/");
    expect(localStorage.getItem("auth_token")).toBe("test-token");
  }, 60000);

  it("[gov] leaves the URL on the public website", async () => {
    signIn(GOV_SESSION);
    window.history.replaceState({}, "", "/quota-management");

    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).not.toBe(""));

    await act(async () => {
      goToWebsite();
    });
    await waitFor(() =>
      expect(container.textContent).toContain(LANDING_MARKER),
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(currentUrl()).toBe("/");
    expect(isWebsiteView()).toBe(true);
    // A government role never gets the company band, on any surface.
    expect(container.textContent).not.toContain(BAND_HEADING);
    expectNoDocumentLoad();
  }, 60000);
});

describe("company session — repeated back/forward", () => {
  it("keeps the session, the company scope and the query cache, with no document load", async () => {
    signIn(COMPANY_SESSION);
    window.history.replaceState({}, "", "/?module=company");

    // Anything cached before the round trips must still be there after them:
    // the cache lives in module scope, so a document load would wipe it.
    const scopedKey = ["/api/concession-projects/tin", COMPANY_TIN];
    queryClient.setQueryData(scopedKey, [{ id: 1, tin: COMPANY_TIN }]);

    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).not.toBe(""));
    expect(container.textContent).not.toContain(LANDING_MARKER);

    // ໄປທີ່ໜ້າເວັບໄຊ໌ → ໄປທີ່ໜ້າຈັດການລະບົບ, three times over.
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        goToWebsite();
      });
      await waitFor(() =>
        expect(container.textContent).toContain(LANDING_MARKER),
      );
      expect(currentUrl()).toBe("/");

      await act(async () => {
        goToAdminPortal();
      });
      await waitFor(() =>
        expect(container.textContent).not.toContain(LANDING_MARKER),
      );
      // A company role returns to the company shell, not the gov overview.
      expect(currentUrl()).toBe("/?module=company");
    }

    // Now the browser's own back/forward, hammered.
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        window.history.back();
        await new Promise((r) => setTimeout(r, 0));
      });
      await waitFor(() =>
        expect(container.textContent).toContain(LANDING_MARKER),
      );
      expect(isWebsiteView()).toBe(true);

      await act(async () => {
        window.history.forward();
        await new Promise((r) => setTimeout(r, 0));
      });
      await waitFor(() =>
        expect(container.textContent).not.toContain(LANDING_MARKER),
      );
      expect(isWebsiteView()).toBe(false);
    }

    expectNoDocumentLoad();
    // Session and company scope untouched by any of it.
    expect(localStorage.getItem("auth_token")).toBe("test-token");
    expect(JSON.parse(localStorage.getItem("mts_auth")!).companyId).toBe(42);
    // The cache entry seeded before the first toggle survived every trip.
    expect(queryClient.getQueryData(scopedKey)).toEqual([
      { id: 1, tin: COMPANY_TIN },
    ]);
  }, 60000);
});

describe("landing surface", () => {
  it("[company] shows the band, scoped to the TIN the server reports", async () => {
    signIn(COMPANY_SESSION);
    render(<PortalLanding />);

    expect(await screen.findByTestId("landing-company-projects")).toBeVisible();
    expect(screen.getByText(BAND_HEADING)).toBeVisible();

    // The TIN comes from /api/auth/profile, never from localStorage, and the
    // read goes to the server-scoped endpoint — no cross-company list read.
    expect(requested).toContain("/api/auth/profile");
    expect(
      requested.some((u) =>
        u.includes(`/api/concession-projects/tin/${COMPANY_TIN}`),
      ),
    ).toBe(true);
    expect(
      requested.some(
        (u) => u.includes("/api/concession-projects") && !u.includes("/tin/"),
      ),
    ).toBe(false);
    expectNoDocumentLoad();
  }, 30000);

  it("[gov] can toggle back to the admin portal but never sees the company band", async () => {
    signIn(GOV_SESSION);
    render(<PortalLanding />);

    const trigger = await screen.findByTestId("landing-profile-trigger");

    // The band is company-only: not rendered, and not even requested.
    expect(screen.queryByTestId("landing-company-projects")).toBeNull();
    expect(screen.queryByText(BAND_HEADING)).toBeNull();
    await waitFor(() =>
      expect(requested.some((u) => u.includes("/api/concession-projects"))).toBe(
        false,
      ),
    );

    await userEvent.click(trigger);
    const menu = await screen.findByTestId("landing-profile-menu");
    await userEvent.click(
      within(menu).getByTestId("landing-profile-go-to-admin"),
    );

    // Government roles land on the shared overview shell, not the company one.
    expect(currentUrl()).toBe("/?module=overview");
    expectNoDocumentLoad();
    expect(localStorage.getItem("auth_token")).toBe("test-token");
  }, 30000);

  it("[guest] gets no profile menu, no company band and no authenticated reads", async () => {
    render(<PortalLanding />);

    await waitFor(() =>
      expect(screen.getAllByText(/ເຂົ້າສູ່ລະບົບ/).length).toBeGreaterThan(0),
    );
    expect(screen.queryByTestId("landing-profile-trigger")).toBeNull();
    expect(screen.queryByTestId("landing-company-projects")).toBeNull();
    expect(
      requested.some(
        (u) =>
          u.includes("/api/concession-projects") ||
          u.includes("/api/auth/profile"),
      ),
    ).toBe(false);
  }, 30000);
});
