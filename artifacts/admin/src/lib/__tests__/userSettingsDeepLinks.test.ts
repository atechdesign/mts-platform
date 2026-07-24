import assert from "node:assert/strict";
import {
  buildUserSettingsHref,
  normalizeUserSettingsRoleScope,
  normalizeUserSettingsTab,
  normalizeUserSettingsUserGroup,
  setUserSettingsQuery,
} from "../userSettingsDeepLinks";

assert.equal(normalizeUserSettingsTab("permissions"), "permissions");
assert.equal(normalizeUserSettingsTab("unknown"), "users");
assert.equal(normalizeUserSettingsUserGroup("company"), "company");
assert.equal(normalizeUserSettingsUserGroup("all"), "admin");
assert.equal(normalizeUserSettingsRoleScope("portal"), "portal");
assert.equal(normalizeUserSettingsRoleScope("bad"), "internal");

assert.equal(
  buildUserSettingsHref({ tab: "users", group: "government" }),
  "/user-settings?tab=users&group=government",
);

assert.equal(
  buildUserSettingsHref({ tab: "permissions", scope: "portal" }),
  "/user-settings?tab=permissions&scope=portal",
);

assert.equal(
  setUserSettingsQuery(
    new URLSearchParams("tab=permissions&scope=portal"),
    { tab: "users", group: "company" },
  ).toString(),
  "tab=users&group=company",
);

assert.equal(
  setUserSettingsQuery(
    new URLSearchParams("tab=users&group=government"),
    { tab: "permissions" },
  ).toString(),
  "tab=permissions&scope=internal",
);

console.log("User settings deep-link helper tests passed");
