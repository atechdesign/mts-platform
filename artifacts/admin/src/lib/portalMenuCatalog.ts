// ─── Portal company menu catalog (single source of truth) ────────────────────
// Mirrors mts-portal-v3/admin-app/src/company/companyNav.ts's buildCompanyNav
// groups 1:1 (routes, Lao/English labels and order) — that file is the ONE
// real sidebar every company_user account renders (it no longer forks by
// company type at the list level; per-route visibility, incl. the
// transport-only routes below, is applied dynamically by isMenuItemVisible).
// Keep this in sync whenever companyNav.ts's groups/items change.
//
// Consumed by:
//   - CompanyMenuAccessPanel  → per-company / all-companies menu defaults
//     (system_config portal_company_menu_default + companies.menu_access)
//   - AccessManagementPanel   → the Company-Portal ROLE permission matrix
//     (role_permissions.menu_access, honored server-side by
//      GET /api/portal/my-menu-access → getPortalRoleMenuOverride)
//
// "/" (dashboard/overview) is intentionally omitted — it's the always-exempt
// portal landing route and can't be hidden.

export interface PortalMenuItem {
  route: string;
  lo: string;
  en: string;
}

export interface PortalMenuGroup {
  id: string;
  lo: string;
  en: string;
  items: PortalMenuItem[];
}

export type PortalCompanyType = "mining" | "transport";

export const PORTAL_MENU_CATALOG: PortalMenuGroup[] = [
  {
    id: "company",
    lo: "ບໍລິສັດ ແລະ ສຳປະທານ",
    en: "Company & Concession",
    items: [
      { route: "/company-management", lo: "ຂໍ້ມູນບໍລິສັດ", en: "Company Profile" },
      { route: "/concession-project", lo: "ໂຄງການສຳປະທານ", en: "Concessions" },
      { route: "/field-maps", lo: "ແຜນທີ່ GIS ໂຄງການ", en: "Project GIS Maps" },
      { route: "/labor-management", lo: "ຈັດການແຮງງານ", en: "Labor Management" },
      {
        route: "/heavy-machinery",
        lo: "ການຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ",
        en: "Property and Equipment",
      },
    ],
  },
  {
    id: "production",
    lo: "ການຜະລິດ ແລະ ຄັງແຮ່ທາດ",
    en: "Production & Inventory",
    items: [
      { route: "/mineral-ledger", lo: "ບັນຊີແຮ່ທາດ", en: "Mineral Ledger" },
      { route: "/stockyard", lo: "ລານພັກແຮ່ທາດ", en: "Stockyard" },
    ],
  },
  {
    id: "sales",
    lo: "ການຈຳໜ່າຍ ແລະ ພາສີ",
    en: "Sales & Tax",
    items: [
      { route: "/quota-management", lo: "ໂຄຕ້າ ແລະ ການຈຳໜ່າຍ", en: "Quota & Sales" },
      {
        route: "/mineral-quality-control",
        lo: "ກວດຄຸນນະພາບແຮ່ທາດ",
        en: "Mineral Quality Control",
      },
      {
        route: "/resource-calculation",
        lo: "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ",
        en: "Mineral Movement Tracking",
      },
      {
        route: "/transport-manifest",
        lo: "ຕິດຕາມພາຫະນະຂົນສົ່ງ",
        en: "Transport Manifest (QR)",
      },
    ],
  },
  {
    id: "transport",
    lo: "ການຂົນສົ່ງ ແລະ ໃບອະນຸຍາດ",
    en: "Transport & Permits",
    items: [
      { route: "/transport-queue", lo: "ຈັດຄິວລົດ", en: "Truck Queue" },
      {
        route: "/vehicle-licenses",
        lo: "ຕໍ່ອາຍຸໃບອະນຸຍາດລົດ",
        en: "Vehicle Licenses",
      },
      {
        route: "/transport-usage-report",
        lo: "ລາຍງານການໃຊ້ລົດ",
        en: "Vehicle Usage Report",
      },
    ],
  },
];

// Transport-type companies (company_type='transport') resolve the SAME
// companyNav.ts sidebar as mining/trading companies — the type distinction
// lives in isMenuItemVisible's transport-only route gate, not in a separate
// menu tree. Kept as its own export (rather than collapsing into one constant)
// because the two company types still persist independent "default menu"
// baselines server-side (portal_company_menu_default vs
// portal_transport_menu_default) that an admin configures separately here.
export const TRANSPORT_MENU_CATALOG: PortalMenuGroup[] = PORTAL_MENU_CATALOG;

export function portalCatalogForType(type: PortalCompanyType): PortalMenuGroup[] {
  return type === "transport" ? TRANSPORT_MENU_CATALOG : PORTAL_MENU_CATALOG;
}

export function portalRoutesForCatalog(catalog: PortalMenuGroup[]): string[] {
  return catalog.flatMap((g) => g.items.map((i) => i.route));
}

// ── Union catalog for the Company-Portal ROLE matrix ──
// A role can apply to any company type, so the matrix offers EVERY portal
// company route. Groups are merged by id (first-seen order across mining →
// transport) and items are globally deduped by route so each menu shows once.
function unionCatalogs(...catalogs: PortalMenuGroup[][]): PortalMenuGroup[] {
  const order: string[] = [];
  const byGroup = new Map<string, PortalMenuGroup>();
  const seenRoute = new Set<string>();
  for (const catalog of catalogs) {
    for (const grp of catalog) {
      if (!byGroup.has(grp.id)) {
        byGroup.set(grp.id, { id: grp.id, lo: grp.lo, en: grp.en, items: [] });
        order.push(grp.id);
      }
      const target = byGroup.get(grp.id)!;
      for (const it of grp.items) {
        if (seenRoute.has(it.route)) continue;
        seenRoute.add(it.route);
        target.items.push(it);
      }
    }
  }
  // Drop any group that ended up empty after global dedup.
  return order.map((id) => byGroup.get(id)!).filter((g) => g.items.length > 0);
}

/** Grouped union of all portal company routes — rows for the role matrix. */
export const PORTAL_ROLE_MENU_GROUPS: PortalMenuGroup[] = unionCatalogs(
  PORTAL_MENU_CATALOG,
  TRANSPORT_MENU_CATALOG,
);

/** Flat union of all portal company menu items (for serialization/defaults). */
export const PORTAL_ROLE_MENU_ITEMS: PortalMenuItem[] =
  PORTAL_ROLE_MENU_GROUPS.flatMap((g) => g.items);
