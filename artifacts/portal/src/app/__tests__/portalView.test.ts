/**
 * The website ⇄ admin toggle contract (AI-275).
 *
 * The whole point of the feature is what must NOT happen when the user presses
 * ໄປທີ່ໜ້າເວັບໄຊ໌ / ໄປທີ່ໜ້າຈັດການລະບົບ: no document load, no logout, no loss of
 * company scope. Those are the assertions below.
 */
import {
  VIEW_CHANGE_EVENT,
  adminHomeUrl,
  goToAdminPortal,
  goToAdminRoute,
  goToWebsite,
  isWebsiteView,
  subscribeViewChange,
} from "@admin/lib/portalView";

function at(url: string) {
  window.history.replaceState({}, "", url);
}

function signInAs(roleKey: string) {
  localStorage.setItem("auth_token", "test-token");
  localStorage.setItem(
    "mts_auth",
    JSON.stringify({
      name: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
      roleKey,
      companyId: 42,
      companyName: "ບໍລິສັດ ພາສຸກ ມາຍນິ້ງ ຈຳກັດ",
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  at("/");
});

describe("isWebsiteView", () => {
  it("treats the bare root as the public website", () => {
    at("/");
    expect(isWebsiteView()).toBe(true);
  });

  it("treats ?module= at the root as the admin SPA", () => {
    at("/?module=company");
    expect(isWebsiteView()).toBe(false);
  });

  it("treats any deep path as the admin SPA", () => {
    at("/quota-management");
    expect(isWebsiteView()).toBe(false);
  });
});

describe("adminHomeUrl", () => {
  it("sends company roles to the company shell", () => {
    signInAs("company_user");
    expect(adminHomeUrl()).toBe("/?module=company");
  });

  it("sends government roles to the shared overview", () => {
    signInAs("asset_director");
    expect(adminHomeUrl()).toBe("/?module=overview");
  });
});

describe("switching views", () => {
  it("goToWebsite lands on the website without a document load", () => {
    signInAs("company_user");
    at("/quota-management");

    goToWebsite();

    expect(window.location.pathname).toBe("/");
    expect(isWebsiteView()).toBe(true);
  });

  it("keeps the session and the company scope across the round trip", () => {
    signInAs("company_user");
    at("/?module=company");

    goToWebsite();
    goToAdminPortal();

    // Nothing in the toggle path may clear auth — that is the difference
    // between switching views and logging out.
    expect(localStorage.getItem("auth_token")).toBe("test-token");
    expect(JSON.parse(localStorage.getItem("mts_auth")!).companyId).toBe(42);
    // ...and a company user comes back to the company shell, not the gov one.
    expect(window.location.search).toBe("?module=company");
  });

  it("notifies subscribers so the mounted view can re-render in place", () => {
    const seen: boolean[] = [];
    const stop = subscribeViewChange(() => seen.push(isWebsiteView()));

    goToWebsite();
    signInAs("company_user");
    goToAdminPortal();

    stop();
    expect(seen).toEqual([true, false]);
  });

  it("stops notifying after unsubscribe", () => {
    const cb = jest.fn();
    subscribeViewChange(cb)();

    goToWebsite();
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));

    expect(cb).not.toHaveBeenCalled();
  });

  it("routes a landing deep link into the SPA", () => {
    goToAdminRoute("/profile");

    expect(window.location.pathname).toBe("/profile");
    expect(isWebsiteView()).toBe(false);
  });
});
