// Catalog of PORTAL-ONLY modules that a company admin can grant/deny to their
// own company users. These mirror the backoffice sidebar routes — deliberately
// no admin/government routes, so a company can never grant access outside the
// portal. Used to render the per-user permission matrix.

export interface PortalModuleDef {
  route: string;
  labelLo: string;
  group: string;
}

export const PORTAL_PERMISSION_MODULES: PortalModuleDef[] = [
  // ── ໜ້າຫຼັກ / Main ──────────────────────────────────────────────
  { route: "/admin/dashboard", labelLo: "ພາບລວມລະບົບ", group: "ໜ້າຫຼັກ" },
  { route: "/admin/company", labelLo: "ຂໍ້ມູນບໍລິສັດ", group: "ໜ້າຫຼັກ" },
  { route: "/admin/digitalMap", labelLo: "Digital Map", group: "ໜ້າຫຼັກ" },
  { route: "/admin/mapPolygon", labelLo: "Map Polygon", group: "ໜ້າຫຼັກ" },
  { route: "/admin/quota", labelLo: "ໂຄຕ້າ", group: "ໜ້າຫຼັກ" },
  { route: "/admin/report", labelLo: "ການລາຍງານ", group: "ໜ້າຫຼັກ" },

  // ── ການຕັ້ງຄ່າ / Settings ───────────────────────────────────────
  { route: "/admin/company-users", labelLo: "ຈັດການຜູ້ໃຊ້", group: "ການຕັ້ງຄ່າ" },
  {
    route: "/admin/access-permissions",
    labelLo: "ຈັດການສິດເຂົ້າໃຊ້ງານ",
    group: "ການຕັ້ງຄ່າ",
  },
  { route: "/admin/account", labelLo: "ບັນຊີ", group: "ການຕັ້ງຄ່າ" },
  { route: "/admin/change-password", labelLo: "ປ່ຽນລະຫັດຜ່ານ", group: "ການຕັ້ງຄ່າ" },
];

// Stable group order for rendering.
export const PORTAL_PERMISSION_GROUPS = ["ໜ້າຫຼັກ", "ການຕັ້ງຄ່າ"] as const;
