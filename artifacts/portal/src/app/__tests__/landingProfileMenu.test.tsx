/**
 * The landing half of the profile toggle (AI-275).
 *
 * Clicks the real menu, in a real React tree, and asserts the two things the
 * feature is actually about: the user gets back to the admin portal on the
 * shell their company belongs to, and nothing about that trip resembles a page
 * load or a logout.
 */
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LandingProfileMenu } from "@admin/components/landing/LandingProfileMenu";
import { readLandingAuthUser } from "@admin/components/landing/landingAuth";
import { VIEW_CHANGE_EVENT } from "@admin/lib/portalView";

function renderMenu() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const user = readLandingAuthUser()!;
  return render(
    <QueryClientProvider client={client}>
      <LandingProfileMenu user={user} scrolled={false} />
    </QueryClientProvider>,
  );
}

const COMPANY_SESSION = {
  name: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
  roleKey: "company_user",
  companyId: 42,
  companyName: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
};

// jsdom cannot observe a real page load, so we assert on the mechanism instead:
// the toggle must move the URL with history.pushState. The regression this
// guards against is the old `window.location.href = "/"`, which would leave
// pushState untouched and take the browser through a full document load.
let pushState: jest.SpyInstance;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem("mts_auth", JSON.stringify(COMPANY_SESSION));
  window.history.replaceState({}, "", "/");
  pushState = jest.spyOn(window.history, "pushState");
});

afterEach(() => {
  pushState.mockRestore();
});

describe("readLandingAuthUser", () => {
  it("reads the signed-in company from the session", () => {
    expect(readLandingAuthUser()).toMatchObject({
      roleKey: "company_user",
      companyId: 42,
    });
  });

  it("refuses to render a session with no token as signed-in", () => {
    localStorage.removeItem("auth_token");
    expect(readLandingAuthUser()).toBeNull();
  });
});

describe("LandingProfileMenu", () => {
  it("offers ໄປທີ່ໜ້າຈັດການລະບົບ — the return half of the admin's ໄປທີ່ໜ້າເວັບໄຊ໌", async () => {
    renderMenu();

    await userEvent.click(screen.getByTestId("landing-profile-trigger"));

    expect(screen.getByTestId("landing-profile-go-to-admin")).toHaveTextContent(
      "ໄປທີ່ໜ້າຈັດການລະບົບ",
    );
  });

  it("returns a company user to the company shell without reloading or logging out", async () => {
    const viewChanges = jest.fn();
    window.addEventListener(VIEW_CHANGE_EVENT, viewChanges);
    renderMenu();

    await userEvent.click(screen.getByTestId("landing-profile-trigger"));
    await userEvent.click(screen.getByTestId("landing-profile-go-to-admin"));

    expect(window.location.search).toBe("?module=company");
    // Moved in-document, not through a new page load...
    expect(pushState).toHaveBeenCalledWith({}, "", "/?module=company");
    // ...and the mounted view is told to swap in place.
    expect(viewChanges).toHaveBeenCalledTimes(1);
    // The session that scopes the portal to this company is untouched.
    expect(localStorage.getItem("auth_token")).toBe("test-token");
    expect(JSON.parse(localStorage.getItem("mts_auth")!).companyId).toBe(42);

    window.removeEventListener(VIEW_CHANGE_EVENT, viewChanges);
  });

  it("opens a profile deep link inside the SPA, still without a reload", async () => {
    renderMenu();

    await userEvent.click(screen.getByTestId("landing-profile-trigger"));
    await userEvent.click(screen.getByTestId("landing-profile-my-profile"));

    expect(window.location.pathname).toBe("/profile");
    expect(pushState).toHaveBeenCalledWith({}, "", "/profile");
  });
});
