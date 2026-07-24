/**
 * AI-275 — the company shell's root nav item carries ?module=company itself.
 *
 * CompanyShell used to replaceState the marker back into the URL whenever it
 * sat at the root, and SidebarItem used to re-stamp it on a setTimeout after a
 * Dashboard click. Both were removed: they made the URL have two writers, and
 * the passive one raced the website toggle (which pushes a bare "/" on purpose)
 * and rewrote it straight back to the admin.
 *
 * That means the Dashboard link is now solely responsible for keeping a company
 * user in the hub across a refresh. These tests cover exactly the two paths the
 * deleted code existed to handle.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CompanySidebar } from "@admin/company/CompanySidebar";
import { companyNavHref } from "@admin/company/sidebarPrimitives";
import { isWebsiteView } from "@admin/lib/portalView";

// These suites render the real admin tree, which is heavy enough to blow the
// 5s default when jest saturates the CPU on a full-suite run. The work is the
// same either way — only the wall-clock budget changes.
jest.setTimeout(30000);


function renderSidebar(minimized = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CompanySidebar minimized={minimized} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem(
    "mts_auth",
    JSON.stringify({ roleKey: "company_user", companyId: 42 }),
  );
});

describe("companyNavHref", () => {
  it("stamps the company marker on the root route only", () => {
    expect(companyNavHref("/")).toBe("/?module=company");
    expect(companyNavHref("/concession-project")).toBe("/concession-project");
  });
});

describe("company Dashboard link", () => {
  it("navigates to /?module=company from a deep route, so a refresh stays in the hub", async () => {
    window.history.replaceState({}, "", "/quota-management");
    renderSidebar();

    await userEvent.click(screen.getByTestId("company-sidebar-home"));

    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("?module=company");
    // A bare "/" would mean "public website" — the refresh would drop the user
    // out of the portal, which is what the deleted re-stamp was papering over.
    expect(isWebsiteView()).toBe(false);
  });

  it("keeps the marker when Dashboard is re-clicked while already at the root", async () => {
    window.history.replaceState({}, "", "/?module=company");
    renderSidebar();

    await userEvent.click(screen.getByTestId("company-sidebar-home"));

    // Wouter's location does not change here (still "/"), so nothing reactive
    // could re-stamp the marker after the fact. The href has to carry it.
    expect(window.location.search).toBe("?module=company");
    expect(isWebsiteView()).toBe(false);
  });

  it("carries the marker in the collapsed sidebar too", async () => {
    window.history.replaceState({}, "", "/quota-management");
    renderSidebar(true);

    await userEvent.click(
      screen.getByTestId("company-sidebar-collapsed-home"),
    );

    expect(window.location.search).toBe("?module=company");
  });
});
