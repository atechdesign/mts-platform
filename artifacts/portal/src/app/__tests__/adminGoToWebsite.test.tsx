/**
 * The admin half of the profile toggle (AI-275).
 *
 * The admin topbar's ໄປທີ່ໜ້າເວັບໄຊ໌ used to be `window.location.href = "/"` —
 * a full document load. This drives the real menu and asserts it now moves
 * in-document, with the session left intact.
 */
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TooltipProvider } from "@admin/components/ui/tooltip";
import { SidebarMenuSection } from "@admin/pages/sections/SidebarMenuSection";
import { isWebsiteView, VIEW_CHANGE_EVENT } from "@admin/lib/portalView";

// These suites render the real admin tree, which is heavy enough to blow the
// 5s default when jest saturates the CPU on a full-suite run. The work is the
// same either way — only the wall-clock budget changes.
jest.setTimeout(30000);


const COMPANY_SESSION = {
  name: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
  role: "company_user",
  roleKey: "company_user",
  email: "company@example.com",
  companyId: 42,
  companyName: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
};

let pushState: jest.SpyInstance;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem("mts_auth", JSON.stringify(COMPANY_SESSION));
  // Start where a company user actually is: a deep admin page. This is the
  // mount point that has no HomePageClient above it, so it is the one the
  // toggle used to be unable to handle without a reload.
  window.history.replaceState({}, "", "/quota-management");
  pushState = jest.spyOn(window.history, "pushState");
});

afterEach(() => pushState.mockRestore());

function renderTopbar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <SidebarMenuSection onMenuToggle={() => {}} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

it("ໄປທີ່ໜ້າເວັບໄຊ໌ switches to the website without reloading or logging out", async () => {
  const viewChanges = jest.fn();
  window.addEventListener(VIEW_CHANGE_EVENT, viewChanges);
  renderTopbar();

  await userEvent.click(screen.getByTestId("button-profile"));
  await userEvent.click(screen.getByTestId("button-go-to-website"));

  expect(window.location.pathname).toBe("/");
  expect(isWebsiteView()).toBe(true);
  expect(pushState).toHaveBeenCalledWith({}, "", "/");
  expect(viewChanges).toHaveBeenCalledTimes(1);
  // Still signed in, still scoped to the same company — that is the whole point.
  expect(localStorage.getItem("auth_token")).toBe("test-token");
  expect(JSON.parse(localStorage.getItem("mts_auth")!).companyId).toBe(42);

  window.removeEventListener(VIEW_CHANGE_EVENT, viewChanges);
});
