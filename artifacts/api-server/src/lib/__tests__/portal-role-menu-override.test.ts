import test from "node:test";
import assert from "node:assert/strict";

import {
  projectRoleMenuOverride,
  mergeMenuAccess,
} from "../company-menu-access";

test("system (seeded) roles never affect portal resolution", () => {
  // The dirty seeded `company` row is all-false + is_system=true → ignored, so
  // company users on seeded roles keep today's baseline-exemption behavior.
  const dirtyCompanyRow = [
    { route: "/company-management", canView: false },
    { route: "/e-permit", canView: false },
  ];
  assert.equal(projectRoleMenuOverride(dirtyCompanyRow, true), null);
});

test("blank / all-hidden custom role fails open (returns null)", () => {
  // A freshly-created custom role starts all-false; a user assigned to it must
  // NOT be locked out of everything.
  assert.equal(projectRoleMenuOverride([], false), null);
  assert.equal(
    projectRoleMenuOverride(
      [
        { route: "/company-management", canView: false },
        { route: "/e-permit", canView: false },
      ],
      false,
    ),
    null,
  );
});

test("configured custom role projects to {route,canView}, keeps false entries", () => {
  const role = [
    // richer admin-matrix shape — only canView should survive
    { route: "/company-management", canView: true, canEdit: true },
    { route: "/e-permit", canView: false },
    { route: "/reports", canView: true },
  ];
  const out = projectRoleMenuOverride(role, false);
  assert.deepEqual(out, [
    { route: "/company-management", canView: true },
    { route: "/e-permit", canView: false },
    { route: "/reports", canView: true },
  ]);
});

test("never hides the always-exempt landing route '/'", () => {
  const role = [
    { route: "/", canView: false },
    { route: "/reports", canView: true },
  ];
  const out = projectRoleMenuOverride(role, false);
  assert.deepEqual(out, [{ route: "/reports", canView: true }]);
});

test("malformed entries are dropped, later dup wins", () => {
  const role = [
    null,
    "nope",
    { route: "" },
    { route: "no-slash", canView: true },
    { route: "/reports", canView: false },
    { route: "/reports", canView: true }, // dup — last wins
  ];
  const out = projectRoleMenuOverride(role, false);
  assert.deepEqual(out, [{ route: "/reports", canView: true }]);
});

test("resolution precedence: per-company override > role > type default", () => {
  const typeDefault = [
    { route: "/company-management", canView: true },
    { route: "/e-permit", canView: true },
    { route: "/reports", canView: true },
  ];
  const role = projectRoleMenuOverride(
    [
      { route: "/e-permit", canView: false }, // role hides e-permit
      { route: "/reports", canView: true },
    ],
    false,
  );
  const perCompany = [
    { route: "/e-permit", canView: true }, // company override re-grants e-permit
  ];

  const effective = mergeMenuAccess(
    mergeMenuAccess(typeDefault, role),
    perCompany,
  );
  const byRoute = Object.fromEntries(
    (effective ?? []).map((e) => [e.route, e.canView]),
  );

  // role hid it, but the per-company override wins → visible
  assert.equal(byRoute["/e-permit"], true);
  // untouched by role/override → stays from type default
  assert.equal(byRoute["/company-management"], true);
  assert.equal(byRoute["/reports"], true);
});

test("role hides a route the type default granted (no per-company override)", () => {
  const typeDefault = [
    { route: "/company-management", canView: true },
    { route: "/e-permit", canView: true },
  ];
  const role = projectRoleMenuOverride(
    [
      { route: "/company-management", canView: true },
      { route: "/e-permit", canView: false },
    ],
    false,
  );
  const effective = mergeMenuAccess(mergeMenuAccess(typeDefault, role), null);
  const byRoute = Object.fromEntries(
    (effective ?? []).map((e) => [e.route, e.canView]),
  );
  assert.equal(byRoute["/e-permit"], false); // role hides it
  assert.equal(byRoute["/company-management"], true);
});
