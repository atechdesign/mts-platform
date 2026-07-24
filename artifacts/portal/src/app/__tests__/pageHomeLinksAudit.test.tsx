/**
 * AI-275 — the ໜ້າຫຼັກ controls on the three pages `inShellHomeLinks` does not
 * cover (OrgChartPage, OrganizationManagementPage, MasterDataPage).
 *
 * Two properties per page, both regressions this issue created:
 *
 *   1. The URL keeps its ?module= marker. A bare "/" means the public website,
 *      so a marker-less in-shell Home leaves the admin on screen with a website
 *      URL, and the next refresh drops the user out of the portal.
 *   2. The click does not load a document. MasterDataPage's control is a raw
 *      <a href>, not a Wouter <Link>, so unlike every other Home control it
 *      hands the navigation to the browser: a full page load that throws away
 *      the React Query cache and re-bootstraps the SPA. jsdom cannot navigate,
 *      so it reports the attempt as "Not implemented: navigation" — that report
 *      is the detector.
 */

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
import { isWebsiteView } from "@admin/lib/portalView";

// Super Admin: RoutePermissionGuard lets this role open every route, so the
// pages under test actually render instead of UnauthorizedPage.
const ADMIN_SESSION = {
  name: "ຜູ້ດູແລລະບົບ",
  role: "Super Admin",
  roleKey: "super_admin",
};

let consoleErrors: string[];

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
  consoleErrors = [];
  localStorage.clear();
  queryClient.clear();
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem("mts_auth", JSON.stringify(ADMIN_SESSION));
  jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    consoleErrors.push(args.map(String).join(" "));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function expectNoDocumentLoad() {
  expect(
    consoleErrors.filter((m) => /Not implemented: navigation/i.test(m)),
  ).toHaveLength(0);
}

/** The page's own Home control — proven not to be the sidebar's before clicking. */
async function clickPageHome(find: () => HTMLElement) {
  const el = await waitFor(find);
  expect(el.closest("aside")).toBeNull();
  await userEvent.click(el);
}

async function expectStaysInPortal() {
  await waitFor(() => expect(window.location.pathname).toBe("/"));
  expect(window.location.search).toBe("?module=overview");
  expect(isWebsiteView()).toBe(false);
}

describe("ໜ້າຫຼັກ on pages outside the existing test net", () => {
  it("[OrgChartPage] breadcrumb keeps the marker and does not reload", async () => {
    window.history.replaceState({}, "", "/org-chart");
    render(<App />);

    // This breadcrumb carries no test id — target it by text, then prove it is
    // the page's control and not the sidebar's identically-labelled item.
    await clickPageHome(
      () =>
        screen
          .getAllByText("ໜ້າຫຼັກ")
          .filter((el) => !el.closest("aside"))[0] as HTMLElement,
    );

    await expectStaysInPortal();
    expectNoDocumentLoad();
  }, 60000);

  it("[OrganizationManagementPage] breadcrumb keeps the marker and does not reload", async () => {
    window.history.replaceState({}, "", "/organization");
    render(<App />);

    await clickPageHome(() => screen.getByTestId("link-home"));

    await expectStaysInPortal();
    expectNoDocumentLoad();
  }, 60000);

  it("[MasterDataPage] breadcrumb keeps the marker and does not reload", async () => {
    window.history.replaceState({}, "", "/master-data");
    render(<App />);

    await clickPageHome(() => screen.getByTestId("link-home"));

    // Raw <a href> → the browser owns this navigation. jsdom reports the
    // attempt instead of performing it, which is why the URL never moves here.
    expectNoDocumentLoad();
    await expectStaysInPortal();
  }, 60000);
});
