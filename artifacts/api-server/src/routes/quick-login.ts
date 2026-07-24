import { Router, type Response } from "express";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db, pool, systemUsersTable } from "../db";
import {
  signAccessToken,
  signRefreshToken,
  verifyPassword,
} from "../lib/auth";
import { requireAuth } from "../middlewares/require-auth";
import { requireRole } from "../middlewares/require-role";
import { resolveCompanyIdForToken } from "../lib/resolve-company";

const router = Router();

// Legacy single-flag key. Kept as the fallback source for the `admin` app so
// existing deployments don't lose their current on/off state when the per-app
// flags below are introduced.
const ENABLED_KEY = "quick_login.enabled";

// Quick Login is toggled independently per client app. Each app stores its own
// flag under `quick_login.enabled.<app>`; the quick_login_users list itself is
// shared across apps (same accounts, one management table).
const QUICK_LOGIN_APPS = ["admin", "portal", "mobile"] as const;
type QuickLoginApp = (typeof QUICK_LOGIN_APPS)[number];
function normalizeQuickLoginApp(raw: unknown): QuickLoginApp {
  return QUICK_LOGIN_APPS.includes(raw as QuickLoginApp)
    ? (raw as QuickLoginApp)
    : "admin";
}
function enabledKeyForApp(app: QuickLoginApp): string {
  return `${ENABLED_KEY}.${app}`;
}

const requireQuickLoginAdmin = [requireAuth, requireRole(["super_admin"])];

// 15 demo users matching the previous frontend localStorage defaults so a
// fresh DB still shows the same set of tiles on /login.
const DEFAULT_USERS: Array<{
  email: string;
  name: string;
  role: string;
  sortOrder: number;
}> = [
  { email: "admin@mts.com", name: "ATECH Admin", role: "super_admin", sortOrder: 0 },
  { email: "minister@mts.com", name: "Minister (Demo)", role: "minister", sortOrder: 1 },
  { email: "vice.minister@mts.com", name: "Vice Minister (Demo)", role: "vice_minister", sortOrder: 2 },
  { email: "director.general@mts.com", name: "Director General (Demo)", role: "director_general", sortOrder: 3 },
  { email: "deputy.director@mts.com", name: "Deputy Director (Demo)", role: "deputy_director", sortOrder: 4 },
  { email: "section.head@mts.com", name: "Section Head (Demo)", role: "section_head", sortOrder: 5 },
  { email: "technical.analyst@mts.com", name: "Technical Analyst (Demo)", role: "technical_analyst", sortOrder: 6 },
  { email: "import.export.head@mts.com", name: "Import / Export Head (Demo)", role: "import_export_head", sortOrder: 7 },
  { email: "officer@mts.com", name: "Officer (Demo)", role: "officer", sortOrder: 8 },
  { email: "tax.director@mts.com", name: "Tax Director (Demo)", role: "tax_director", sortOrder: 9 },
  { email: "asset.director@mts.com", name: "Asset Director (Demo)", role: "asset_director", sortOrder: 10 },
  { email: "geology.director@mts.com", name: "Geology Director (Demo)", role: "geology_director", sortOrder: 11 },
  { email: "applicant@mts.com", name: "Applicant (Demo)", role: "applicant", sortOrder: 12 },
  { email: "company@mts.com", name: "Company User (Demo)", role: "company_user", sortOrder: 13 },
  { email: "gov@mts.com", name: "Government (Demo)", role: "gov", sortOrder: 14 },
];

// ─── Quick-Login credential encryption (AES-256-GCM) ──────────────────────────
// The per-tile password is encrypted at-rest and never returned to the client
// (the list endpoint exposes only `hasPassword: boolean`). The /login tile
// click POSTs to /quick-login/:email/auto-login, where the server decrypts the
// credential, verifies it against the user's account, then issues the same JWT
// + mts_jwt cookie as /api/auth/login.
function encKey(): Buffer {
  // 32-byte key derived from a stable server secret. Prefer a dedicated
  // QUICK_LOGIN_SECRET; fall back to JWT_SECRET so it works out-of-the-box.
  const secret = process.env.QUICK_LOGIN_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "quick-login encryption requires QUICK_LOGIN_SECRET or JWT_SECRET to be set",
    );
  }
  return crypto.createHash("sha256").update(secret).digest();
}
function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}
function decryptSecret(stored: string): string | null {
  try {
    const [ivh, tagh, dh] = String(stored).split(":");
    if (!ivh || !tagh || !dh) return null;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      encKey(),
      Buffer.from(ivh, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagh, "hex"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dh, "hex")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

// ─── Cookie helpers (mirror /api/auth/login so a tile login behaves the same) ─
function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE !== undefined) {
    return process.env.COOKIE_SECURE === "true";
  }
  return process.env.NODE_ENV === "production";
}
function setAuthCookie(res: Response, accessToken: string): void {
  const decoded = jwt.decode(accessToken) as { exp?: number } | null;
  const maxAge = decoded?.exp
    ? Math.max(0, decoded.exp * 1000 - Date.now())
    : 60 * 60 * 1000;
  res.cookie("mts_jwt", accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge,
  });
}

let schemaReady: Promise<void> | null = null;
async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS quick_login_users (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL DEFAULT '',
          role TEXT NOT NULL DEFAULT '',
          profile_image TEXT,
          pin TEXT,
          password_encrypted TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      // Older DBs created before later quick-login fields need to self-heal
      // in place; otherwise the /login page can fail on SELECT/ORDER BY.
      await pool.query(`
        ALTER TABLE quick_login_users
          ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS profile_image TEXT,
          ADD COLUMN IF NOT EXISTS pin TEXT,
          ADD COLUMN IF NOT EXISTS password_encrypted TEXT,
          ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
          ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
      `);
      // Per-app scoping: each client app (admin/portal/mobile) keeps its own
      // independent Quick Login tile list. Existing rows predate this column
      // and belong to the original consumer — the admin app. The old
      // email-only UNIQUE is replaced by a composite (app, email) so the same
      // account can be a tile in more than one app.
      await pool.query(
        `ALTER TABLE quick_login_users ADD COLUMN IF NOT EXISTS app TEXT NOT NULL DEFAULT 'admin'`,
      );
      await pool.query(
        `ALTER TABLE quick_login_users DROP CONSTRAINT IF EXISTS quick_login_users_email_key`,
      );
      await pool.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS quick_login_users_app_email_uidx ON quick_login_users (app, email)`,
      );
      await pool.query(`
        CREATE TABLE IF NOT EXISTS system_config (
          key TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await pool.query(`
        ALTER TABLE system_config
          ADD COLUMN IF NOT EXISTS key TEXT,
          ADD COLUMN IF NOT EXISTS data JSONB NOT NULL DEFAULT '{}'::jsonb,
          ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
      `);
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;

  // Seed-if-empty runs OUTSIDE the cached schemaReady promise so the table
  // self-heals after a TRUNCATE / fresh DB / partial delete. The empty-check
  // is a cheap `LIMIT 1` and the insert is idempotent (`ON CONFLICT DO
  // NOTHING`), so the steady-state cost is one extra SELECT per request once
  // the table has rows.
  // Only the admin app auto-seeds the demo tiles; portal/mobile start empty
  // so each app owns its own list. The demo accounts are admin/gov roles.
  const { rows: existing } = await pool.query(
    `SELECT 1 FROM quick_login_users WHERE app = 'admin' LIMIT 1`,
  );
  if (existing.length === 0) {
    await seedDefaultsIdempotent("admin");
  }
}

// Idempotent re-seed used by the explicit "Reset to defaults" button on the
// management page. Re-inserts the 15 demo users; existing rows are preserved
// (ON CONFLICT DO NOTHING). Does NOT clear stored passwords.
async function seedDefaultsIdempotent(
  app: QuickLoginApp = "admin",
): Promise<number> {
  let inserted = 0;
  for (const u of DEFAULT_USERS) {
    const result = await pool.query(
      `INSERT INTO quick_login_users (app, email, name, role, sort_order)
       SELECT $1, $2, $3, $4, $5
       WHERE NOT EXISTS (
         SELECT 1 FROM quick_login_users WHERE app = $1 AND email = $2
       )`,
      [app, u.email, u.name, u.role, u.sortOrder],
    );
    if (result.rowCount && result.rowCount > 0) inserted += 1;
  }
  return inserted;
}

// The list endpoint never returns the encrypted credential — only whether one
// is present (`hasPassword`). `roleDisplayLao/En` are best-effort labels for
// the unauthenticated /login page; null is a safe fallback (the client maps
// the canonical role id to a label itself).
function mapRow(row: any) {
  return {
    id: Number(row.id),
    email: String(row.email),
    name: String(row.name ?? ""),
    role: String(row.role ?? ""),
    profileImage: row.profile_image ?? null,
    hasPassword: Boolean(row.password_encrypted),
    sortOrder: Number(row.sort_order ?? 0),
    roleDisplayLao: row.role_display_lao ?? null,
    roleDisplayEn: row.role_display_en ?? null,
  };
}

function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function publicUserFromRow(
  u: any,
  roleLabels?: { roleDisplayLao?: string | null; roleDisplayEn?: string | null },
) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    // Human role label from the roles system (role_permissions). Kept in sync
    // with /api/v1/auth/profile so the portal role chip shows the real role
    // name (e.g. company → "ບໍລິສັດ/ໂຄງການສຳປະທານ") on quick-login sessions too.
    roleDisplayLao: roleLabels?.roleDisplayLao ?? u.role_display_lao ?? null,
    roleDisplayEn: roleLabels?.roleDisplayEn ?? u.role_display_en ?? null,
    department: u.department,
    profileImage: u.profile_image,
    category: u.category,
    status: u.status,
    companyName: u.company_name,
    companyId: u.company_id,
    approvalStatus: u.approval_status,
  };
}

// ─── LIST ────────────────────────────────────────────────────────────────────

router.get("/quick-login", async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.query.app);
    // LEFT JOIN role_permissions so the response carries the human label
    // for each user's role. role_permissions may not exist on a fresh DB
    // (or the role row may be missing for legacy users) — LEFT JOIN keeps
    // the tile visible with null label rather than dropping it. The
    // pg_class probe avoids a hard error when the role_permissions table
    // hasn't been created yet by db-admin endpoints.
    const { rows: hasRolePerms } = await pool.query(
      `SELECT 1 FROM pg_class WHERE relname = 'role_permissions' AND relkind = 'r' LIMIT 1`,
    );
    const sql = hasRolePerms.length
      ? `SELECT ql.*, rp.display_name_lao, rp.display_name_en
         FROM quick_login_users ql
         LEFT JOIN role_permissions rp ON rp.role_name = ql.role
         WHERE ql.app = $1
         ORDER BY ql.sort_order ASC, ql.id ASC`
      : `SELECT * FROM quick_login_users WHERE app = $1 ORDER BY sort_order ASC, id ASC`;
    const { rows } = await pool.query(sql, [app]);
    res.json(rows.map(mapRow));
  } catch (e: any) {
    console.error("[quick-login] GET failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── RESET TO DEFAULTS ───────────────────────────────────────────────────────
// Re-seeds the 15 demo tiles without clearing anything that's already there.
// Use this when the table has been partially deleted and the management page
// shows fewer tiles than expected.
router.post("/quick-login/reset-defaults", ...requireQuickLoginAdmin, async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.body?.app);
    const inserted = await seedDefaultsIdempotent(app);
    const { rows } = await pool.query(
      `SELECT * FROM quick_login_users WHERE app = $1 ORDER BY sort_order ASC, id ASC`,
      [app],
    );
    res.json({ success: true, inserted, list: rows.map(mapRow) });
  } catch (e: any) {
    console.error("[quick-login] POST /reset-defaults failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── ADD ─────────────────────────────────────────────────────────────────────

router.post("/quick-login", ...requireQuickLoginAdmin, async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.body?.app);
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: "email is required" });
      return;
    }
    const name = String(req.body?.name ?? "").trim();
    const role = String(req.body?.role ?? "").trim();
    const profileImage = req.body?.profileImage ?? null;

    const { rows: existing } = await pool.query(
      `SELECT id FROM quick_login_users WHERE app = $1 AND email = $2`,
      [app, email],
    );
    if (existing.length > 0) {
      const { rows } = await pool.query(
        `SELECT * FROM quick_login_users WHERE app = $1 AND email = $2`,
        [app, email],
      );
      res.json(mapRow(rows[0]));
      return;
    }

    const { rows: maxRow } = await pool.query(
      `SELECT COALESCE(MAX(sort_order), -1) AS max FROM quick_login_users WHERE app = $1`,
      [app],
    );
    const nextSort = Number(maxRow[0]?.max ?? -1) + 1;

    const { rows } = await pool.query(
      `INSERT INTO quick_login_users (app, email, name, role, profile_image, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [app, email, name, role, profileImage, nextSort],
    );
    res.status(201).json(mapRow(rows[0]));
  } catch (e: any) {
    console.error("[quick-login] POST failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── REMOVE ──────────────────────────────────────────────────────────────────

router.delete("/quick-login/:email", ...requireQuickLoginAdmin, async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.query.app);
    const email = normalizeEmail(req.params.email);
    const result = await pool.query(
      `DELETE FROM quick_login_users WHERE app = $1 AND email = $2`,
      [app, email],
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ success: true });
  } catch (e: any) {
    console.error("[quick-login] DELETE failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── SET / CLEAR PASSWORD ──────────────────────────────────────────────────────
// Stores the per-tile auto-login credential, encrypted at-rest. Send
// `{ password: "<value>" }` to set, or `{ password: null }` (or "") to clear.
// The plaintext is never persisted and never returned.
router.put("/quick-login/:email/password", ...requireQuickLoginAdmin, async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.body?.app);
    const email = normalizeEmail(req.params.email);
    const raw = req.body?.password;

    // Sanity check — the tile's email must correspond to an active system
    // user. Saving a credential for a missing/deactivated account would
    // leave a broken tile that errors on click.
    const [systemUser] = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, email))
      .limit(1);
    if (!systemUser) {
      res.status(404).json({
        error: "No matching system user — create the user first under /system-users",
      });
      return;
    }
    if (systemUser.status !== "active") {
      res.status(409).json({
        error: "System user is not active — re-activate the account first",
      });
      return;
    }

    // Encrypt the new password (null/empty → clears the stored credential).
    let encrypted: string | null = null;
    if (typeof raw === "string" && raw.length > 0) {
      try {
        encrypted = encryptSecret(raw);
      } catch (e: any) {
        console.error("[quick-login] encrypt failed:", e.message);
        res.status(500).json({
          error: "Encryption misconfigured",
          detail: e.message,
        });
        return;
      }
    }

    const result = await pool.query(
      `UPDATE quick_login_users
          SET password_encrypted = $1, updated_at = NOW()
        WHERE app = $2 AND email = $3
        RETURNING *`,
      [encrypted, app, email],
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: "Quick-login tile not found" });
      return;
    }
    res.json(mapRow(result.rows[0]));
  } catch (e: any) {
    console.error("[quick-login] PUT password failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── AUTO-LOGIN (tile click) ───────────────────────────────────────────────────
// Decrypts the stored credential, verifies it against the user's REAL account
// (system_users.password_hash), and on success issues the same JWT envelope +
// mts_jwt cookie as /api/auth/login. The tile sends only the email — the
// credential lives server-side. Because verification is against the account,
// the stored Quick-Login password must equal the user's account password.
router.post("/quick-login/:email/auto-login", async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.body?.app ?? req.query.app);
    const email = normalizeEmail(req.params.email);

    // Respect this app's master on/off switch (defense-in-depth; /login also
    // hides the card when disabled). Admin falls back to the legacy key.
    const { rows: cfg } = await pool.query(
      `SELECT data FROM system_config WHERE key = $1`,
      [enabledKeyForApp(app)],
    );
    let enabledVal = cfg[0]?.data?.value;
    if (typeof enabledVal !== "boolean" && app === "admin") {
      const { rows: legacy } = await pool.query(
        `SELECT data FROM system_config WHERE key = $1`,
        [ENABLED_KEY],
      );
      enabledVal = legacy[0]?.data?.value;
    }
    if (enabledVal === false) {
      res.status(403).json({ error: "Quick Login is disabled", code: "DISABLED" });
      return;
    }

    const { rows: tileRows } = await pool.query(
      `SELECT * FROM quick_login_users WHERE app = $1 AND email = $2`,
      [app, email],
    );
    const tile = tileRows[0];
    if (!tile) {
      res.status(404).json({ error: "Quick Login tile not found" });
      return;
    }
    if (!tile.password_encrypted) {
      res
        .status(404)
        .json({ error: "No password set for this tile", code: "NO_PASSWORD" });
      return;
    }

    const plaintext = decryptSecret(tile.password_encrypted);
    if (plaintext == null) {
      res.status(500).json({
        error: "Stored credential could not be decrypted",
        code: "DECRYPT_FAILED",
      });
      return;
    }

    const { rows: userRows } = await pool.query(
      `SELECT * FROM system_users WHERE LOWER(email) = $1 LIMIT 1`,
      [email],
    );
    const user = userRows[0];
    if (!user) {
      res.status(404).json({ error: "Account not found" });
      return;
    }
    if (user.status && user.status !== "active") {
      res.status(403).json({ error: "Account is not active" });
      return;
    }
    if (!verifyPassword(plaintext, user.password_hash)) {
      // The account password changed since the tile was configured.
      res.status(401).json({
        error:
          "Quick Login password no longer matches the account — re-set it in Quick Login Management",
        code: "PASSWORD_MISMATCH",
      });
      return;
    }

    // Resolve the effective company (company-side accounts frequently have
    // system_users.company_id = null but map to a company via email/name), so
    // the token carries a usable companyId instead of the raw null.
    const tokenCompanyId = await resolveCompanyIdForToken(user.id, user.company_id);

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

    // last_login is a TEXT column (see schema) — store an ISO string, not NOW().
    await pool.query(
      `UPDATE system_users SET last_login = $1, updated_at = NOW() WHERE id = $2`,
      [new Date().toISOString(), user.id],
    );

    // Best-effort role label so the portal chip shows the real role name.
    // Non-fatal: role_permissions may be absent on a fresh DB.
    let roleDisplayLao: string | null = null;
    let roleDisplayEn: string | null = null;
    try {
      const { rows: rp } = await pool.query(
        `SELECT display_name_lao, display_name_en FROM role_permissions WHERE role_name = $1 LIMIT 1`,
        [user.role],
      );
      if (rp[0]) {
        roleDisplayLao = rp[0].display_name_lao ?? null;
        roleDisplayEn = rp[0].display_name_en ?? null;
      }
    } catch {
      // role_permissions is optional — leave labels null.
    }

    setAuthCookie(res, access_token);
    res.json({
      success: true,
      user: publicUserFromRow(user, { roleDisplayLao, roleDisplayEn }),
      access_token,
      refresh_token,
    });
  } catch (e: any) {
    console.error("[quick-login] POST auto-login failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── REORDER (move up / down) ────────────────────────────────────────────────

router.post("/quick-login/move", ...requireQuickLoginAdmin, async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.body?.app);
    const email = normalizeEmail(req.body?.email);
    const direction = Number(req.body?.direction);
    if (!email || (direction !== -1 && direction !== 1)) {
      res.status(400).json({ error: "email and direction (-1|1) required" });
      return;
    }

    const { rows: list } = await pool.query(
      `SELECT email FROM quick_login_users WHERE app = $1 ORDER BY sort_order ASC, id ASC`,
      [app],
    );
    const idx = list.findIndex((r: any) => normalizeEmail(r.email) === email);
    if (idx === -1) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const swap = idx + direction;
    if (swap < 0 || swap >= list.length) {
      const { rows } = await pool.query(
        `SELECT * FROM quick_login_users WHERE app = $1 ORDER BY sort_order ASC, id ASC`,
        [app],
      );
      res.json(rows.map(mapRow));
      return;
    }
    const arr = list.slice();
    [arr[idx], arr[swap]] = [arr[swap], arr[idx]];

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (let i = 0; i < arr.length; i++) {
        await client.query(
          `UPDATE quick_login_users SET sort_order = $1, updated_at = NOW() WHERE app = $2 AND email = $3`,
          [i, app, normalizeEmail((arr[i] as any).email)],
        );
      }
      await client.query("COMMIT");
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }

    const { rows } = await pool.query(
      `SELECT * FROM quick_login_users WHERE app = $1 ORDER BY sort_order ASC, id ASC`,
      [app],
    );
    res.json(rows.map(mapRow));
  } catch (e: any) {
    console.error("[quick-login] POST /move failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── ENABLED FLAG (master on/off) ────────────────────────────────────────────

router.get("/quick-login-enabled", async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.query.app);
    const { rows } = await pool.query(
      `SELECT data FROM system_config WHERE key = $1`,
      [enabledKeyForApp(app)],
    );
    let enabled = rows[0]?.data?.value;
    // Back-compat: an admin app with no per-app flag yet inherits the legacy
    // single-key value so its current on/off state is preserved.
    if (typeof enabled !== "boolean" && app === "admin") {
      const legacy = await pool.query(
        `SELECT data FROM system_config WHERE key = $1`,
        [ENABLED_KEY],
      );
      enabled = legacy.rows[0]?.data?.value;
    }
    res.json({ app, enabled: typeof enabled === "boolean" ? enabled : true });
  } catch (e: any) {
    console.error("[quick-login] GET enabled failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.put("/quick-login-enabled", ...requireQuickLoginAdmin, async (req, res) => {
  try {
    await ensureSchema();
    const app = normalizeQuickLoginApp(req.body?.app);
    const enabled = Boolean(req.body?.enabled);
    const key = enabledKeyForApp(app);
    const configPayload = JSON.stringify({ value: enabled });
    const updated = await pool.query(
      `UPDATE system_config
          SET data = $2::jsonb, updated_at = NOW()
        WHERE key = $1`,
      [key, configPayload],
    );
    if (updated.rowCount === 0) {
      await pool.query(
        `INSERT INTO system_config (key, data, updated_at)
         SELECT $1, $2::jsonb, NOW()
         WHERE NOT EXISTS (
           SELECT 1 FROM system_config WHERE key = $1
         )`,
        [key, configPayload],
      );
    }

    // Server-side guarantee: when the ADMIN master flag is flipped ON and its
    // list is empty (admin deleted all rows, or a fresh DB whose ensureSchema
    // seed lost the race), seed the demo defaults so /login isn't left with
    // the "ຍັງບໍ່ມີ Quick Login" empty state. Portal/mobile are NOT auto-seeded
    // — each starts empty and is populated intentionally by the admin.
    // Idempotent — never overwrites existing rows or stored passwords.
    let seeded = 0;
    if (enabled && app === "admin") {
      const { rows: existing } = await pool.query(
        `SELECT 1 FROM quick_login_users WHERE app = 'admin' LIMIT 1`,
      );
      if (existing.length === 0) {
        seeded = await seedDefaultsIdempotent("admin");
      }
    }

    res.json({ app, enabled, seeded });
  } catch (e: any) {
    console.error("[quick-login] PUT enabled failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
