import test from "node:test";
import assert from "node:assert/strict";

import {
  resolveCurrentUserDisplay,
  roleDisplayLabel,
  systemTitleLabel,
} from "../currentUserDisplay.ts";

test("resolveCurrentUserDisplay uses companyName as the organization label for company-scoped users", () => {
  const display = resolveCurrentUserDisplay(
    {
      name: "Operator Admin",
      role: "operator_admin",
      category: "operator",
      companyName: "ບໍລິສັດ ຂົນສົ່ງລາວ ຈຳກັດ",
      department: "ຝ່າຍຂົນສົ່ງ",
      roleDisplayLao: null,
      roleDisplayEn: null,
    },
    "lo",
  );

  assert.equal(display.profileName, "Operator Admin");
  assert.equal(display.organizationLabel, "ບໍລິສັດ ຂົນສົ່ງລາວ ຈຳກັດ");
  assert.equal(display.roleLabel, "ຜູ້ດູແລຜູ້ປະກອບການ");
});

test("resolveCurrentUserDisplay uses department for government department users", () => {
  const display = resolveCurrentUserDisplay(
    {
      name: "Tax Director",
      role: "tax_director",
      category: "government",
      department: "ກົມສ່ວຍສາອາກອນ",
      roleDisplayLao: "ກົມສ່ວຍສາອາກອນ",
      roleDisplayEn: "Tax Department",
    },
    "lo",
  );

  assert.equal(display.organizationLabel, "ກົມສ່ວຍສາອາກອນ");
  assert.equal(display.roleLabel, "ກົມສ່ວຍສາອາກອນ");
});

test("resolveCurrentUserDisplay falls back to backend roleDisplay and then a prettified role", () => {
  assert.equal(
    resolveCurrentUserDisplay(
      {
        name: "Company User",
        role: "company_user",
        category: "government",
        department: "",
        roleDisplayLao: "ບໍລິສັດສຳປະທານ",
        roleDisplayEn: "Concession Company",
      },
      "lo",
    ).organizationLabel,
    "ບໍລິສັດສຳປະທານ",
  );

  assert.equal(
    resolveCurrentUserDisplay(
      {
        name: "Custom Role",
        role: "custom_macky_mob2fji6",
        category: "admin",
      },
      "en",
    ).organizationLabel,
    "Macky",
  );
});

test("roleDisplayLabel prefers backend role display labels but maps missing built-in roles", () => {
  assert.equal(
    roleDisplayLabel(
      {
        role: "company_admin",
        roleDisplayLao: null,
        roleDisplayEn: null,
      },
      "lo",
    ),
    "ຜູ້ດູແລບໍລິສັດ",
  );

  assert.equal(
    roleDisplayLabel(
      {
        role: "wim_officer",
        roleDisplayLao: null,
        roleDisplayEn: null,
      },
      "lo",
    ),
    "ພະນັກງານ WIM",
  );

  assert.equal(
    roleDisplayLabel(
      {
        role: "custom_team_abc123",
        roleDisplayLao: null,
        roleDisplayEn: null,
      },
      "en",
    ),
    "Team",
  );
});

test("systemTitleLabel follows the active UI language", () => {
  assert.equal(systemTitleLabel("lo"), "ລະບົບຕິດຕາມແຮ່ທາດ");
  assert.equal(systemTitleLabel("en"), "Mineral Tracking System");
  assert.equal(systemTitleLabel("th"), "ລະບົບຕິດຕາມແຮ່ທາດ");
});
