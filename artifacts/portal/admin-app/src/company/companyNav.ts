// Company-first navigation IA. Desktop translation of the mobile app's 5
// company tabs (Overview / Company / Operations / Transport / Finance) plus a
// Reports group. Only routes that already have a <Route> in App.tsx are listed
// here so nothing dead-links — later waves (transport tracking,
// production-vs-plan, mineral-transport-permit) add their items as the pages
// land.
//
// Every route here must stay inside the company_user module allow-list in
// moduleConfig.ts (dashboard, company_concession, quota_permit, production,
// logistics, analytics) or RoutePermissionGuard will bounce it to Unauthorized.

import {
  LayoutDashboardIcon,
  Building2Icon,
  CalendarIcon,
  LayersIcon,
  UsersIcon,
  LayoutGridIcon,
  PackageIcon,
  ReceiptIcon,
  CalculatorIcon,
  WarehouseIcon,
  SettingsIcon,
  ListOrderedIcon,
  IdCardIcon,
  GaugeIcon,
  FlaskConicalIcon,
  QrCodeIcon,
} from "lucide-react";

export interface CompanyNavItem {
  to: string;
  labelLo: string;
  labelEn: string;
  icon: React.ElementType;
}

export interface CompanyNavGroup {
  titleLo: string;
  titleEn: string;
  items: CompanyNavItem[];
}

export function buildMinimizedCompanyNavItems(
  groups: CompanyNavGroup[],
): CompanyNavItem[] {
  return groups.flatMap((group) => group.items);
}

/**
 * Build the company nav. `companyId` points the "Company Profile" item at the
 * user's OWN 360 page (`/company-management/:id`) — never the multi-company
 * list. While it resolves we fall back to `/company-management`, which itself
 * redirects a company_user to their own detail.
 */
export function buildCompanyNav(companyId: number | null): CompanyNavGroup[] {
  const company360 =
    companyId != null ? `/company-management/${companyId}` : "/company-management";

  return [
    {
      titleLo: "ພາບລວມ",
      titleEn: "Overview",
      items: [
        { to: "/", labelLo: "ໜ້າຫຼັກ", labelEn: "Dashboard", icon: LayoutDashboardIcon },
      ],
    },
    {
      titleLo: "ບໍລິສັດ ແລະ ສຳປະທານ",
      titleEn: "Company & Concession",
      items: [
        { to: company360, labelLo: "ຂໍ້ມູນບໍລິສັດ", labelEn: "Company Profile", icon: Building2Icon },
        { to: "/concession-project", labelLo: "ໂຄງການສຳປະທານ", labelEn: "Concessions", icon: CalendarIcon },
        { to: "/field-maps", labelLo: "ແຜນທີ່ GIS ໂຄງການ", labelEn: "Project GIS Maps", icon: LayersIcon },
        { to: "/labor-management", labelLo: "ຈັດການແຮງງານ", labelEn: "Labor Management", icon: UsersIcon },
        // Cloned from the web admin's Property & Equipment module — sits
        // right below Labor Management, mirroring the admin sidebar.
        { to: "/heavy-machinery", labelLo: "ການຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ", labelEn: "Property and Equipment", icon: SettingsIcon },
      ],
    },
    {
      titleLo: "ການຜະລິດ ແລະ ຄັງແຮ່ທາດ",
      titleEn: "Production & Inventory",
      items: [
        { to: "/mineral-ledger", labelLo: "ບັນຊີແຮ່ທາດ", labelEn: "Mineral Ledger", icon: PackageIcon },
        { to: "/stockyard", labelLo: "ລານພັກແຮ່ທາດ", labelEn: "Stockyard", icon: WarehouseIcon },
      ],
    },
    {
      titleLo: "ການຈຳໜ່າຍ ແລະ ພາສີ",
      titleEn: "Sales & Tax",
      items: [
        { to: "/quota-management", labelLo: "ໂຄຕ້າ ແລະ ການຈຳໜ່າຍ", labelEn: "Quota & Sales", icon: LayoutGridIcon },
        { to: "/mineral-quality-control", labelLo: "ກວດຄຸນນະພາບແຮ່ທາດ", labelEn: "Mineral Quality Control", icon: FlaskConicalIcon },
        { to: "/resource-calculation", labelLo: "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ", labelEn: "Mineral Movement Tracking", icon: CalculatorIcon },
        { to: "/transport-manifest", labelLo: "ຕິດຕາມພາຫະນະຂົນສົ່ງ", labelEn: "Transport Manifest (QR)", icon: QrCodeIcon },
      ],
    },
    {
      titleLo: "ການຂົນສົ່ງ ແລະ ໃບອະນຸຍາດ",
      titleEn: "Transport & Permits",
      items: [
        { to: "/transport-queue", labelLo: "ຈັດຄິວລົດ", labelEn: "Truck Queue", icon: ListOrderedIcon },
        { to: "/vehicle-licenses", labelLo: "ຕໍ່ອາຍຸໃບອະນຸຍາດລົດ", labelEn: "Vehicle Licenses", icon: IdCardIcon },
        { to: "/transport-usage-report", labelLo: "ລາຍງານການໃຊ້ລົດ", labelEn: "Vehicle Usage Report", icon: GaugeIcon },
      ],
    },
  ];
}
