/**
 * AI-275 — "ໜ້າຫຼັກ" controls INSIDE the admin shell keep the ?module= marker.
 *
 * Deleting CompanyShell's re-stamp effect exposed a class of bug the effect had
 * been hiding. `ActiveShell` wraps every SPA page in the shell, so it was not
 * only the sidebar that leaned on the re-stamp — every page-level breadcrumb and
 * empty-state "Home" control navigated to a bare `/` and let the effect put the
 * marker back afterwards.
 *
 * A bare `/` means the public website. So after the effect went away, clicking a
 * breadcrumb left the URL saying "website" while the admin stayed on screen
 * (Wouter's pushState fires no popstate, so nothing re-reads the URL) — and the
 * next refresh dropped the user out of the portal. Same AI-275 bug, other door.
 *
 * SELECTOR DISCIPLINE. The company sidebar's Dashboard item is *also* labelled
 * ໜ້າຫຼັກ and renders before the page in the DOM, so `getAllByText("ໜ້າຫຼັກ")[0]`
 * silently grabs the sidebar — a test written that way passes on the sidebar fix
 * alone and never touches the page control it claims to cover. Every case here
 * therefore targets the page's own test id and asserts the clicked element is
 * outside `<aside>` before clicking it.
 */

// Vite-only modules (`import.meta.env`) and ESM-only packages jest cannot
// parse. All are leaf admin pages / map widgets, unrelated to navigation.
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

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@admin/App";
import { queryClient } from "@admin/lib/queryClient";
import { adminNavHref, isWebsiteView } from "@admin/lib/portalView";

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
};

beforeAll(() => {
  (window as any).scrollTo = jest.fn();
  (global as any).fetch = jest.fn(() =>
    Promise.resolve({
      ok: false,
      status: 404,
      json: () => Promise.resolve(null),
      text: () => Promise.resolve(""),
    }),
  );
});

beforeEach(() => {
  localStorage.clear();
  queryClient.clear();
});

function signIn(session: Record<string, unknown>) {
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem("mts_auth", JSON.stringify(session));
}

/**
 * Click the page's own Home control, having proved it is not the sidebar's.
 * If the page ever loses the test id this throws rather than quietly falling
 * back to some other ໜ້າຫຼັກ on screen.
 */
async function clickPageHome(testId: string) {
  const el = await screen.findByTestId(testId);
  expect(el.closest("aside")).toBeNull();
  await userEvent.click(el);
}

describe("adminNavHref", () => {
  it("marks the root route per role and leaves every other route alone", () => {
    signIn(COMPANY_SESSION);
    expect(adminNavHref("/")).toBe("/?module=company");
    expect(adminNavHref("/transport-manifest")).toBe("/transport-manifest");

    signIn(GOV_SESSION);
    expect(adminNavHref("/")).toBe("/?module=overview");
  });
});

describe("a page's own ໜ້າຫຼັກ control, clicked inside the shell", () => {
  it("[company] breadcrumb keeps the company marker, so a refresh stays in the portal", async () => {
    signIn(COMPANY_SESSION);
    window.history.replaceState({}, "", "/company-management/42");

    render(<App />);

    // CompanyDetailPage's breadcrumb — a page control, not the sidebar.
    await clickPageHome("breadcrumb-home");

    await waitFor(() => expect(window.location.pathname).toBe("/"));
    // A bare "/" here would mean the public website: the admin would still be
    // on screen, but F5 would drop the user out of the portal.
    expect(window.location.search).toBe("?module=company");
    expect(isWebsiteView()).toBe(false);
  }, 60000);

  it("[gov] home button keeps the overview marker — same bug class, other shell", async () => {
    signIn(GOV_SESSION);
    // A route this role may not open renders UnauthorizedPage inside the shell;
    // its ໜ້າຫຼັກ button is an in-shell home nav like any other.
    window.history.replaceState({}, "", "/user-settings");

    render(<App />);

    await clickPageHome("link-home");

    await waitFor(() => expect(window.location.pathname).toBe("/"));
    expect(window.location.search).toBe("?module=overview");
    expect(isWebsiteView()).toBe(false);
  }, 60000);
});
