import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import crypto from "node:crypto";
import { z } from "zod";
import { eq, or, desc } from "drizzle-orm";
import { db, pool } from "../db";
import { systemUsersTable } from "../db";
import { rolePermissionsTable } from "../db/schema/admin";
import { companyVerificationsTable } from "../db/schema/portal-company-verifications";
import {
  hashPassword,
  isRefreshTokenRevoked,
  revokeRefreshToken,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyToken,
} from "../lib/auth";
import { resolveCompanyForUser, resolveCompanyIdForToken } from "../lib/resolve-company";
import { requireAuth } from "../middlewares/require-auth";
import { emailService } from "../services/email.service";

/* ─── User-Agent → device label ──────────────────────────────────────
 * Lightweight pattern-matcher that turns a UA string into a short
 * human-readable label used in the user-management table. We avoid
 * pulling in a heavy parser (ua-parser-js) since the label is purely
 * informational — granular accuracy isn't worth the bundle weight.
 * Returns "Unknown device" if the UA is empty or unrecognised. */
function parseUserAgent(ua: string | undefined): string {
  if (!ua) return "Unknown device";
  const browser = (() => {
    if (/Edg\//.test(ua)) return "Edge";
    if (/OPR\//.test(ua) || /Opera/.test(ua)) return "Opera";
    if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) return "Chrome";
    if (/Firefox\//.test(ua)) return "Firefox";
    if (/Safari\//.test(ua) && !/Chrome/.test(ua)) return "Safari";
    return "Browser";
  })();
  const os = (() => {
    if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
    if (/Android/.test(ua)) return "Android";
    if (/Windows NT/.test(ua)) return "Windows";
    if (/Mac OS X/.test(ua)) return "macOS";
    if (/Linux/.test(ua)) return "Linux";
    return "Unknown OS";
  })();
  return `${browser} on ${os}`;
}

const router = Router();

// Parse a jsonwebtoken-style TTL ("7d", "1h", "30m", "3600", 3600) into ms.
// A bare number is interpreted as seconds (the jsonwebtoken convention).
function ttlToMs(ttl: string | number | undefined, fallbackMs: number): number {
  if (ttl == null) return fallbackMs;
  if (typeof ttl === "number") return ttl * 1000;
  const m = /^(\d+)\s*(ms|s|m|h|d|w|y)?$/.exec(ttl.trim());
  if (!m) return fallbackMs;
  const n = Number(m[1]);
  switch (m[2]) {
    case "ms": return n;
    case "s": return n * 1000;
    case "m": return n * 60_000;
    case "h": return n * 3_600_000;
    case "d": return n * 86_400_000;
    case "w": return n * 604_800_000;
    case "y": return n * 31_536_000_000;
    default: return n * 1000; // bare number → seconds
  }
}

// Mirror access_token into an httpOnly cookie so browser clients can
// authenticate without manually attaching `Authorization: Bearer`. Mobile
// clients keep using the Bearer header; both are accepted by requireAuth.
export function setAuthCookie(res: Response, accessToken: string): void {
  // The cookie doubles as mts-portal's session-PRESENCE gate: the Next.js
  // middleware does a presence-only check (no signature verify) to decide
  // whether to render the app shell. Tying the cookie lifetime to the 1h
  // access token meant that a hard reload / deep-link after the access token
  // expired bounced a still-valid session to /login — even though the refresh
  // token lives 7d. So we set the cookie to live as long as the REFRESH token.
  //
  // This is NOT a security downgrade: the access JWT inside is still verified
  // (and rejected when expired) by requireAuth on every API call, which makes
  // the client run its reactive refresh. The cookie only keeps the presence
  // gate "open" long enough for the SPA to load and refresh its token.
  const maxAge = ttlToMs(
    process.env.JWT_REFRESH_EXPIRES_IN,
    7 * 24 * 60 * 60 * 1000,
  );
  res.cookie("mts_jwt", accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge,
  });
}

function clearAuthCookie(res: Response): void {
  res.clearCookie("mts_jwt", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
  });
}

// Cookie Secure flag: defer to COOKIE_SECURE env when set (so HTTP-only VPS
// deployments can opt out), otherwise fall back to NODE_ENV === "production".
function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE !== undefined) {
    return process.env.COOKIE_SECURE === "true";
  }
  return process.env.NODE_ENV === "production";
}

// Rate limiting is enforced in production and skipped in development so local
// testing isn't throttled — see the `skip` callbacks on each limiter below.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  // Enforced in production only; skipped in dev so local testing isn't throttled.
  skip: () => process.env.NODE_ENV !== "production",
  message: { error: "Too many login attempts. Please try again in 15 minutes." },
});

const registerDevLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV !== "production",
  message: { error: "Too many register-dev requests. Try again in 1 hour." },
});

// `identifier` accepts either email or phone — we look the user up by both
// columns. Frontend may still send legacy `email`, so we treat it as an alias.
// (Phone normalization: strip non-digits + optional leading "+856" / "856".)
//
// `app` (added Phase 2.3) declares which frontend the login originated from
// so we can reject cross-app logins — a Company portal user shouldn't be
// able to authenticate against the admin dashboard and vice versa. When
// absent the request is treated as legacy and no app gating is applied
// (backwards-compatible with older clients during rollout).
const loginSchema = z.object({
  email: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  identifier: z.string().min(1).optional(),
  // Reject obviously-too-short passwords early so we don't even attempt the
  // expensive scrypt verify. Real accounts use 6+ chars; anything shorter is
  // a typo or a brute-force probe.
  password: z.string().min(6, "Password must be at least 6 characters"),
  app: z.enum(["admin", "portal", "mobile"]).optional(),
}).refine(
  (d) => Boolean(d.email || d.phone || d.identifier),
  { message: "email, phone, or identifier is required" },
);

/**
 * Which user categories may authenticate against each frontend app.
 *   admin   — mts-admin-v3:   Super Admin + Government only
 *   portal  — mts-portal-v3:  Company users only (mining + transport)
 *   mobile  — mts-app-v3:     Government field staff + Company drivers
 *
 * Returns null if the user's category is compatible with the app.
 * Returns a human-readable error string if the combination is rejected.
 */
const TRANSPORT_ADMIN_ROLES = new Set(["transport_company"]);

function canonicalRole(role: string | null | undefined): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function checkAppCategoryGate(
  app: "admin" | "portal" | "mobile" | undefined,
  category: string | null | undefined,
  role?: string | null,
): string | null {
  if (!app) return null; // legacy client — no gating
  const cat = (category || "").toLowerCase();
  if (app === "admin") {
    // Admin dashboard accepts Super Admin + Government side accounts, plus
    // explicitly whitelisted private transport operators for logistics screens.
    if (cat === "admin" || cat === "government" || cat === "checkpoint")
      return null;
    if (cat === "transport" && TRANSPORT_ADMIN_ROLES.has(canonicalRole(role))) {
      return null;
    }
    return "This account is not authorized to access the admin dashboard";
  }
  if (app === "portal") {
    // Portal accepts company-side accounts only.
    if (cat === "mining" || cat === "transport") return null;
    return "This account is not authorized to access the company portal";
  }
  if (app === "mobile") {
    // Mobile accepts government field officers + company drivers.
    if (
      cat === "government" ||
      cat === "checkpoint" ||
      cat === "mining" ||
      cat === "transport"
    )
      return null;
    return "This account is not authorized to use the mobile app";
  }
  return null;
}

function normalizePhone(s: string): string {
  return s.replace(/\D/g, "").replace(/^856/, "");
}

const refreshSchema = z.object({
  refresh_token: z.string().min(10),
});

function shouldResolveCompanyForPublicUser(
  u: typeof systemUsersTable.$inferSelect,
): boolean {
  const category = canonicalRole(u.category);
  const role = canonicalRole(u.role);
  return (
    u.companyId != null ||
    Boolean(u.companyName) ||
    category === "company" ||
    category === "mining" ||
    category === "transport" ||
    role === "company" ||
    role === "company_user" ||
    role === "company_admin" ||
    role === "operator_admin" ||
    role === "transport_company"
  );
}

export async function publicUser(u: typeof systemUsersTable.$inferSelect) {
  let roleDisplayLao: string | null = null;
  let roleDisplayEn: string | null = null;
  const resolvedCompany = shouldResolveCompanyForPublicUser(u)
    ? await resolveCompanyForUser(u.id)
    : null;
  if (u.role) {
    const [rp] = await db
      .select({
        lao: rolePermissionsTable.displayNameLao,
        en: rolePermissionsTable.displayNameEn,
      })
      .from(rolePermissionsTable)
      .where(eq(rolePermissionsTable.roleName, u.role))
      .limit(1);
    if (rp) {
      roleDisplayLao = rp.lao;
      roleDisplayEn = rp.en;
    }
  }

  // Fetch company logo from the latest company verification submission.
  // The logo file is stored as /uploads/<filename> inside
  // sections._documents.logo_company[0] (multipart wizard) or
  // companyData.logo_company (legacy JSON payload).
  // We strip the /uploads/ prefix so portal's getImage() helper can
  // construct the correct /api/v1/uploads/<filename> URL.
  let logoUrl: string | null = null;
  const cvCompanyId = u.companyId ?? resolvedCompany?.id ?? null;
  try {
    const [cv] = await db
      .select({
        sections: companyVerificationsTable.sections,
        companyData: companyVerificationsTable.companyData,
      })
      .from(companyVerificationsTable)
      .where(
        cvCompanyId != null
          ? eq(companyVerificationsTable.companyId, cvCompanyId)
          : eq(companyVerificationsTable.userId, u.id),
      )
      .orderBy(desc(companyVerificationsTable.createdAt))
      .limit(1);

    if (cv) {
      const docs = (cv.sections as Record<string, unknown> | null)
        ?._documents as Record<string, unknown> | undefined;
      const logoFiles = docs?.logo_company;
      const rawPath: string | null =
        Array.isArray(logoFiles) && typeof logoFiles[0] === "string"
          ? logoFiles[0]
          : typeof logoFiles === "string"
            ? logoFiles
            : typeof (cv.companyData as Record<string, unknown> | null)
                  ?.logo_company === "string"
              ? ((cv.companyData as Record<string, unknown>).logo_company as string)
              : null;
      if (rawPath) {
        logoUrl = rawPath.replace(/^\/uploads\//, "");
      }
    }
  } catch {
    // Non-fatal: logo is optional UI enhancement.
  }

  // Fallback: if company_verifications had no logo, check company_documents
  // (doc_type = 'logo') — this is where logos uploaded via the admin company
  // detail page are stored.
  if (!logoUrl && cvCompanyId != null) {
    try {
      const { rows: logoDocs } = await pool.query(
        `SELECT file_url FROM company_documents
          WHERE company_id = $1 AND doc_type = 'logo'
          ORDER BY uploaded_at DESC, id DESC LIMIT 1`,
        [cvCompanyId],
      );
      if (logoDocs[0]?.file_url) {
        logoUrl = String(logoDocs[0].file_url).replace(/^\/uploads\//, "");
      }
    } catch {
      // Non-fatal: company_documents may not exist on fresh DB.
    }
  }

  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    name: u.name,
    role: u.role,
    roleDisplayLao,
    roleDisplayEn,
    department: u.department,
    profileImage: u.profileImage,
    category: u.category,
    status: u.status,
    companyName: u.companyName || resolvedCompany?.nameLao || null,
    companyId: u.companyId ?? resolvedCompany?.id ?? null,
    tin: resolvedCompany?.tin ?? null,
    companyTin: resolvedCompany?.tin ?? null,
    // Business type of the user's company ('mining' | 'trading' | 'transport').
    // Drives the portal company-type badge + transport menu variant.
    companyType: resolvedCompany?.companyType ?? "mining",
    approvalStatus: u.approvalStatus,
    logoUrl,
  };
}

// ─── POST /api/auth/login ────────────────────────────────────────────────────

router.post("/login", loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const { email, phone, identifier, password, app } = parsed.data;
  const rawId = (email ?? phone ?? identifier ?? "").trim();
  const looksLikeEmail = rawId.includes("@");
  const normalizedEmail = looksLikeEmail ? rawId.toLowerCase() : rawId.toLowerCase();
  const normalizedPhone = looksLikeEmail ? "" : normalizePhone(rawId);

  try {
    // Look up user by email OR phone — supports both quick-login tiles
    // (phone-mode) and email-mode logins from the same endpoint.
    const [user] = await db
      .select()
      .from(systemUsersTable)
      .where(
        normalizedPhone
          ? or(
              eq(systemUsersTable.email, normalizedEmail),
              eq(systemUsersTable.phone, normalizedPhone),
            )
          : eq(systemUsersTable.email, normalizedEmail),
      )
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }
    if (user.status !== "active") {
      res.status(403).json({ error: "Account is not active" });
      return;
    }
    if (!user.passwordHash) {
      res.status(401).json({ error: "Account has no password set — please contact admin" });
      return;
    }
    if (!verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Phase 2.3 — app/category gate. Reject before issuing tokens so
    // a wrong-app login can't establish a session at all. Generic 403
    // message keeps category structure private from probes.
    const gateError = checkAppCategoryGate(app, user.category, user.role);
    if (gateError) {
      res.status(403).json({ error: gateError });
      return;
    }

    // Company-side accounts often have system_users.company_id = null but map
    // to a company via email/name — resolve so the token carries a usable
    // companyId (otherwise company-scoped writes fail MQC_COMPANY_REQUIRED).
    const tokenCompanyId = await resolveCompanyIdForToken(user.id, user.companyId);

    const access_token = signAccessToken({
      sub: String(user.id),
      email: user.email,
      role: user.role,
      companyId: tokenCompanyId,
    });
    const refresh_token = signRefreshToken({
      sub: String(user.id),
      email: user.email,
      role: user.role,
      companyId: tokenCompanyId,
    });

    // Persist last-login metadata: timestamp + parsed device label.
    // Used by the user-management table to show "where" and "when" each
    // account last connected. UA header is the only signal — IP/geo
    // is out of scope here.
    //
    // Timestamp update via drizzle is critical. Device update runs
    // via raw SQL in a try/catch so a missing `last_login_device`
    // column (migration 0017 not yet applied) silently no-ops.
    await db
      .update(systemUsersTable)
      .set({ lastLogin: new Date().toISOString(), updatedAt: new Date() })
      .where(eq(systemUsersTable.id, user.id));
    try {
      const deviceLabel = parseUserAgent(req.headers["user-agent"]);
      await pool.query(
        "UPDATE system_users SET last_login_device = $1 WHERE id = $2",
        [deviceLabel, user.id],
      );
    } catch (deviceErr: any) {
      // Most likely cause: migration 0017_add_last_login_device.sql
      // hasn't been applied. Log once at warn level and continue.
      console.warn(
        "[auth] last_login_device update skipped:",
        deviceErr.message,
      );
    }

    setAuthCookie(res, access_token);
    res.json({
      success: true,
      user: await publicUser(user),
      access_token,
      refresh_token,
    });
  } catch (e: any) {
    console.error("[auth] POST /login failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
});

// ─── GET /api/auth/me ────────────────────────────────────────────────────────
// mts-portal calls /api/v1/auth/profile via its proxy. We expose both `/me`
// and `/profile` to the same handler so existing portal code keeps working.

async function getCurrentUser(req: any, res: any) {
  try {
    const id = Number(req.user!.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid user id in token" });
      return;
    }
    const [user] = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.id, id))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ success: true, user: await publicUser(user) });
  } catch (e: any) {
    console.error("[auth] GET current user failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
}

router.get("/me", requireAuth, getCurrentUser);
router.get("/profile", requireAuth, getCurrentUser);

// ─── POST /api/auth/refresh ──────────────────────────────────────────────────

router.post("/refresh", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }

  try {
    const claims = verifyToken(parsed.data.refresh_token, "refresh");

    // Reject re-use of an already-revoked refresh token. This catches both
    // post-logout replays and stolen-then-rotated tokens.
    if (claims.jti && (await isRefreshTokenRevoked(claims.jti))) {
      res.status(401).json({ error: "Refresh token has been revoked" });
      return;
    }

    const id = Number(claims.sub);
    const [user] = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.id, id))
      .limit(1);
    if (!user || user.status !== "active") {
      res.status(401).json({ error: "User no longer active" });
      return;
    }

    // Re-resolve on refresh so a later company mapping is picked up and the
    // rotated token stays consistent with the login token.
    const tokenCompanyId = await resolveCompanyIdForToken(user.id, user.companyId);

    const access_token = signAccessToken({
      sub: String(user.id),
      email: user.email,
      role: user.role,
      companyId: tokenCompanyId,
    });
    const refresh_token = signRefreshToken({
      sub: String(user.id),
      email: user.email,
      role: user.role,
      companyId: tokenCompanyId,
    });

    // Refresh-token rotation: revoke the jti we just consumed so a stolen
    // copy of the same token can't be re-used. Best-effort — a transient DB
    // failure shouldn't block the user from being signed in.
    if (claims.jti && claims.exp) {
      try {
        await revokeRefreshToken(
          claims.jti,
          Number(claims.sub),
          new Date(claims.exp * 1000),
        );
      } catch (revokeErr) {
        console.warn("[auth] refresh rotation revoke failed:", revokeErr);
      }
    }

    setAuthCookie(res, access_token);
    res.json({ success: true, access_token, refresh_token });
  } catch (e: any) {
    res.status(401).json({ error: "Invalid refresh token", detail: e?.message });
  }
});

// ─── POST /api/auth/logout ───────────────────────────────────────────────────
// Best-effort revocation: if the client sends its refresh_token in the body,
// we decode it and insert its jti into `revoked_refresh_tokens` so the same
// token cannot be used to mint a new access token. Cookie is cleared either
// way so the access token immediately stops authenticating on this client.
//
// Deliberately NOT behind `requireAuth`. Logout must never fail closed: the
// `mts_jwt` cookie outlives the access token inside it (setAuthCookie ties the
// cookie's maxAge to the REFRESH ttl), so an idle tab whose access token has
// expired would get a 401 here — and `clearAuthCookie` would never run, leaving
// a session cookie in the browser that the client cannot delete itself
// (httpOnly). The user looks logged out while the cookie still authenticates
// on `requireAuth`, which is exactly the shared-device leak we're closing.
//
// There is no privilege to protect here: the refresh token in the body is
// signature-verified before anything is revoked, and clearing the cookie only
// ever affects the caller's own browser.

const logoutSchema = z.object({
  refresh_token: z.string().min(10).optional(),
});

// Unauthenticated + does a DB write on the revoke path, so cap it. On 429 we
// still clear the cookie and answer 200 — throttling the revoke write must not
// resurrect the "logout didn't clear the cookie" bug above.
const logoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV !== "production",
  handler: (_req, res) => {
    clearAuthCookie(res);
    res.json({ success: true, revoked: false });
  },
});

router.post("/logout", logoutLimiter, async (req, res) => {
  let revoked = false;
  const parsed = logoutSchema.safeParse(req.body ?? {});
  if (parsed.success && parsed.data.refresh_token) {
    try {
      const claims = verifyToken(parsed.data.refresh_token, "refresh");
      if (claims.jti && claims.exp && claims.sub) {
        await revokeRefreshToken(
          claims.jti,
          Number(claims.sub),
          new Date(claims.exp * 1000),
        );
        revoked = true;
      }
    } catch (e: any) {
      // Bad / expired refresh token at logout time — nothing to revoke; just
      // continue with cookie clearing. We don't surface this as an error
      // because the user-facing intent is "log me out", not "validate token".
      console.warn("[auth] logout refresh_token revoke skipped:", e?.message);
    }
  }
  clearAuthCookie(res);
  res.json({ success: true, revoked });
});

// ─── POST /api/auth/register-dev ─────────────────────────────────────────────
// Dev-only helper: creates a system_user with a hashed password. Restricted to
// NODE_ENV=development so production users go through /api/system-users.

router.post("/register-dev", registerDevLimiter, async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    res.status(403).json({ error: "Not available in production" });
    return;
  }
  const schema = z.object({
    email: z.string().email(),
    name: z.string().min(1),
    password: z.string().min(6),
    role: z.string().min(1).default("officer"),
    phone: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const { email, name, password, role, phone } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone ? normalizePhone(phone) : "";
  try {
    const passwordHash = hashPassword(password);
    const existing = await db
      .select({ id: systemUsersTable.id })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, normalizedEmail))
      .limit(1);

    let user: typeof systemUsersTable.$inferSelect;
    if (existing.length > 0) {
      const [updated] = await db
        .update(systemUsersTable)
        .set({
          passwordHash,
          role,
          name,
          status: "active",
          phone: normalizedPhone || undefined,
          updatedAt: new Date(),
        })
        .where(eq(systemUsersTable.email, normalizedEmail))
        .returning();
      user = updated;
    } else {
      const [created] = await db
        .insert(systemUsersTable)
        .values({
          email: normalizedEmail,
          name,
          role,
          status: "active",
          category: "government",
          approvalStatus: "approved",
          phone: normalizedPhone,
          passwordHash,
        })
        .returning();
      user = created;
    }
    res.status(201).json({ success: true, user: await publicUser(user) });
  } catch (e: any) {
    console.error("[auth] POST /register-dev failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
});

// ─── Password management: change / forgot / reset ────────────────────────────
// Backs the portal "ປ່ຽນລະຫັດຜ່ານ" (first-login) + "ລືມລະຫັດຜ່ານ" flows, which
// previously had no backend endpoint at all.

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).optional(),
    current_password: z.string().min(1).optional(),
    newPassword: z.string().min(6).optional(),
    new_password: z.string().min(6).optional(),
  })
  .refine(
    (d) =>
      Boolean(d.currentPassword || d.current_password) &&
      Boolean(d.newPassword || d.new_password),
    { message: "currentPassword and newPassword are required" },
  );

router.post("/change-password", requireAuth, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const currentPassword = (parsed.data.currentPassword ??
    parsed.data.current_password)!;
  const newPassword = (parsed.data.newPassword ?? parsed.data.new_password)!;
  try {
    const id = Number(req.user!.id);
    const [user] = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.id, id))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (!user.passwordHash || !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({ error: "Current password is incorrect" });
      return;
    }
    await db
      .update(systemUsersTable)
      .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() })
      .where(eq(systemUsersTable.id, id));
    res.json({ success: true });
  } catch (e: any) {
    console.error("[auth] POST /change-password failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
});

// ── Self-service profile image ───────────────────────────────────────────
// Any authenticated user may change (or clear) THEIR OWN avatar/logo.
// PATCH /api/system-users/:id stays super_admin-only for editing others;
// this endpoint scopes the write to req.user.id so it needs no role check.
router.patch("/profile-image", requireAuth, async (req, res) => {
  const raw = (req.body ?? {}) as { profileImage?: unknown };
  const img = raw.profileImage;
  const isNull = img === null || img === "";
  const isDataUrl =
    typeof img === "string" && /^data:image\/(png|jpe?g|webp);base64,/.test(img);
  if (!isNull && !isDataUrl) {
    res.status(400).json({
      error: "profileImage must be a data:image/... URL or null",
    });
    return;
  }
  // Resized client-side to ≤300px, but cap the payload anyway (~2MB base64).
  if (isDataUrl && (img as string).length > 2_000_000) {
    res.status(413).json({ error: "Image too large" });
    return;
  }
  try {
    const id = Number(req.user!.id);
    const [updated] = await db
      .update(systemUsersTable)
      .set({ profileImage: isNull ? null : (img as string), updatedAt: new Date() })
      .where(eq(systemUsersTable.id, id))
      .returning({ id: systemUsersTable.id });
    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ success: true, profileImage: isNull ? null : (img as string) });
  } catch (e: any) {
    console.error("[auth] PATCH /profile-image failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
});

// Runtime-created token store (mirrors the project's other IF-NOT-EXISTS
// bootstrap tables so dev envs don't need a separate drizzle push).
let passwordResetTableReady: Promise<void> | null = null;
function ensurePasswordResetTable(): Promise<void> {
  if (!passwordResetTableReady) {
    passwordResetTableReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
          id serial PRIMARY KEY,
          user_id integer NOT NULL,
          token text NOT NULL UNIQUE,
          expires_at timestamp NOT NULL,
          used boolean NOT NULL DEFAULT false,
          created_at timestamp NOT NULL DEFAULT NOW()
        )
      `)
      .then(() =>
        pool.query(`
          ALTER TABLE password_reset_tokens
            ADD COLUMN IF NOT EXISTS user_id integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS token text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS expires_at timestamp NOT NULL DEFAULT NOW(),
            ADD COLUMN IF NOT EXISTS used boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT NOW()
        `),
      )
      .then(() => undefined)
      .catch((e) => {
        passwordResetTableReady = null;
        throw e;
      });
  }
  return passwordResetTableReady;
}

const forgotPasswordSchema = z.object({ email: z.string().email() });

router.post("/forgot-password", async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  try {
    await ensurePasswordResetTable();
    const [user] = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, email))
      .limit(1);

    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      await pool.query(
        `INSERT INTO password_reset_tokens (user_id, token, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, token, expiresAt],
      );
      const base = (
        process.env.PORTAL_BASE_URL ??
        process.env.PUBLIC_VERIFY_BASE_URL ??
        ""
      ).replace(/\/+$/, "");
      const resetUrl = `${base}/reset-password?token=${token}`;
      try {
        await emailService.send({
          to: email,
          kind: "password_reset",
          variables: { name: user.name ?? "", resetUrl, minutes: 60 },
        });
      } catch (mailErr: any) {
        console.warn("[auth] password reset email send failed:", mailErr?.message);
      }
      if (process.env.NODE_ENV !== "production") {
        console.info(`[auth] password reset link for ${email}: ${resetUrl}`);
      }
    }
    // Always 200 — never reveal whether the email maps to an account.
    res.json({ success: true });
  } catch (e: any) {
    console.error("[auth] POST /forgot-password failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
});

const resetPasswordSchema = z
  .object({
    token: z.string().min(10),
    password: z.string().min(6).optional(),
    new_password: z.string().min(6).optional(),
  })
  .refine((d) => Boolean(d.password || d.new_password), {
    message: "password is required",
  });

router.post("/reset-password", async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const password = (parsed.data.password ?? parsed.data.new_password)!;
  try {
    await ensurePasswordResetTable();
    const { rows } = await pool.query(
      `SELECT id, user_id FROM password_reset_tokens
       WHERE token = $1 AND used = false AND expires_at > NOW()
       LIMIT 1`,
      [parsed.data.token],
    );
    const row = rows[0];
    if (!row) {
      res.status(400).json({ error: "Invalid or expired reset token" });
      return;
    }
    await db
      .update(systemUsersTable)
      .set({ passwordHash: hashPassword(password), updatedAt: new Date() })
      .where(eq(systemUsersTable.id, Number(row.user_id)));
    await pool.query(`UPDATE password_reset_tokens SET used = true WHERE id = $1`, [
      row.id,
    ]);
    res.json({ success: true });
  } catch (e: any) {
    console.error("[auth] POST /reset-password failed:", e.message);
    res.status(500).json({ error: "Server error", ...(process.env.NODE_ENV !== "production" ? { detail: e.message } : {}) });
  }
});

export default router;
