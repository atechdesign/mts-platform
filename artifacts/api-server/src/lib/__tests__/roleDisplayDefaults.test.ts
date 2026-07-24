import test from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_ROLE_DISPLAY_LABELS } from "../roleDisplayDefaults";

test("DEFAULT_ROLE_DISPLAY_LABELS includes company and operator login roles that may be missing from role_permissions", () => {
  const labelsByRole = new Map(
    DEFAULT_ROLE_DISPLAY_LABELS.map((label) => [label.roleName, label]),
  );

  for (const roleName of [
    "company",
    "company_admin",
    "operator_admin",
    "wim_officer",
  ]) {
    const label = labelsByRole.get(roleName);
    assert.ok(label, `${roleName} should have a default display label`);
    assert.ok(label.displayNameLao.trim(), `${roleName} should have Lao text`);
    assert.ok(
      label.displayNameEn.trim(),
      `${roleName} should have English text`,
    );
  }
});

test("DEFAULT_ROLE_DISPLAY_LABELS has one unique row per role", () => {
  const roleNames = DEFAULT_ROLE_DISPLAY_LABELS.map((label) => label.roleName);
  assert.deepEqual(roleNames, Array.from(new Set(roleNames)));
});
