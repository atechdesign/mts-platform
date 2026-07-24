import { Router } from "express";
import { db } from "../db";
import { systemConfigTable } from "../db";
import { eq } from "drizzle-orm";

const router = Router();

// Keys safe to read WITHOUT authentication. These power unauthenticated
// surfaces — primarily the /login page branding + logo (useDynamicLogo reads
// `system_settings`). Everything NOT listed here falls through to the
// auth-gated GET /system-config/:key in routes/config.ts.
//
// ⚠️ SECURITY: only add keys whose blob contains NO secrets/credentials and is
// meant to be world-readable. Audited 2026-06-30: `system_settings` holds only
// branding (logo, org names, public ministry contact, colours, locale). Do NOT
// add keys like `role_permissions` or `business.wallets` here.
const PUBLIC_SAFE_KEYS = new Set<string>([
  "system_settings",
  "quick_login.enabled",
]);

// Public, read-only access to allowlisted system-config blobs. Mounted in
// app.ts BEFORE the auth-gated main router so it stays reachable on the
// anonymous /login page. Without this, the main router chain (quotasRouter ->
// `router.use(requireAuth)`) 401s the request before it reaches configRouter,
// which made the login-page logo silently fall back to the placeholder.
router.get("/system-config/:key", async (req, res, next) => {
  const { key } = req.params;
  // Not on the public allowlist → let the auth-gated handler in routes/config.ts
  // decide (401 for anonymous, data for authenticated callers).
  if (!PUBLIC_SAFE_KEYS.has(key)) {
    next();
    return;
  }
  try {
    const rows = await db
      .select({ data: systemConfigTable.data })
      .from(systemConfigTable)
      .where(eq(systemConfigTable.key, key));

    // Branding rarely changes and the logo is large (~1MB). Let the browser
    // cache it briefly so navigations / reloads don't re-download it. Tagged
    // private-safe (no per-user data) so a shared cache may store it too.
    res.set("Cache-Control", "public, max-age=300");
    // Missing key = "not yet configured" → 200 + null (consumers coerce to
    // defaults), matching routes/config.ts.
    res.json(rows.length > 0 ? rows[0].data : null);
  } catch (e: any) {
    console.error("[public-config] GET /system-config/:key failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
