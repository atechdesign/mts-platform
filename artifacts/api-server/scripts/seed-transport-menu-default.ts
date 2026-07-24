/**
 * Seed the LOGISTICS-ONLY portal menu default for TRANSPORT-type companies.
 *
 * Upserts system_config[`portal_transport_menu_default`] = a {route,canView}[]
 * blob where transport/logistics routes are visible and mining/trading routes
 * are hidden. `GET /api/portal/my-menu-access` picks this blob for any company
 * whose `company_type='transport'` (see getMenuDefaultForType), then merges the
 * per-company override on top.
 *
 * Idempotent. Run: npx tsx --env-file=.env scripts/seed-transport-menu-default.ts
 */
import { db } from "../src/db";
import { systemConfigTable } from "../src/db/schema/admin";
import { TRANSPORT_MENU_DEFAULT_KEY } from "../src/lib/company-menu-access";

// Logistics routes a transport company SHOULD see (existing + the 3 new ones
// built in Phase 2). Keep in sync with the transport catalog in
// mts-admin-v3/src/components/CompanyMenuAccessPanel.tsx and buildCompanyNav.
const VISIBLE = [
  "/company-management",
  "/field-maps",
  "/licenses",
  "/machinery-tracking",
  "/heavy-machinery",
  "/transport-manifest",
  "/transport-queue", // new (Phase 2)
  "/vehicle-licenses", // new (Phase 2)
  "/transport-usage-report", // new (Phase 2)
  "/company-wallet",
  "/reports",
];

// Mining / trading routes hidden for transport companies.
const HIDDEN = [
  "/concession-project",
  "/quota-management",
  "/resource-calculation",
  "/production-monitoring",
  "/mineral-quality",
  "/mineral-ledger",
  "/sales-declaration",
  "/stockyard",
  "/e-permit",
  "/tax-declaration",
];

async function main() {
  const blob = [
    ...VISIBLE.map((route) => ({ route, canView: true })),
    ...HIDDEN.map((route) => ({ route, canView: false })),
  ];
  await db
    .insert(systemConfigTable)
    .values({ key: TRANSPORT_MENU_DEFAULT_KEY, data: blob })
    .onConflictDoUpdate({
      target: systemConfigTable.key,
      set: { data: blob, updatedAt: new Date() },
    });
  console.log(
    `Seeded ${TRANSPORT_MENU_DEFAULT_KEY}: ${VISIBLE.length} visible, ${HIDDEN.length} hidden`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("seed-transport-menu-default failed:", err);
  process.exit(1);
});
