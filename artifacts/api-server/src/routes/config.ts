import crypto from "crypto";
import { Router } from "express";
import { db } from "../db";
import { systemConfigTable, systemUsersTable } from "../db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";
import { canonicalRoleId } from "../middlewares/require-role";

const router = Router();

function canManageUserPassword(
  user: Express.Request["user"],
  normalizedEmail: string,
): boolean {
  if (!user) return false;
  if (String(user.email).trim().toLowerCase() === normalizedEmail) return true;
  return canonicalRoleId(user.role) === "super_admin";
}

// ─── SYSTEM CONFIG (DB-only) ─────────────────────────────────────────────────

router.get("/system-config/:key", async (req, res) => {
  const { key } = req.params;
  try {
    const rows = await db
      .select({ data: systemConfigTable.data })
      .from(systemConfigTable)
      .where(eq(systemConfigTable.key, key));

    if (rows.length > 0) {
      res.json(rows[0].data);
      return;
    }
    // Missing key = "not yet configured", not an error. Return 200 + null so
    // dev consoles don't fill up with 404s for unseeded config blobs (e.g.
    // alert_system_page, transport_manifest_page polled by useMenuBadgeCounts).
    // All consumers already coerce null/empty to defaults.
    res.json(null);
  } catch (e: any) {
    console.error("[config] GET /system-config/:key failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.put("/system-config/:key", requireAuth, async (req, res) => {
  const key = String(req.params.key);
  const data = req.body;
  try {
    await db
      .insert(systemConfigTable)
      .values({ key, data })
      .onConflictDoUpdate({
        target: systemConfigTable.key,
        set: { data, updatedAt: new Date() },
      });
    res.json({ success: true });
  } catch (e: any) {
    console.error("[config] PUT /system-config/:key failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── USER PASSWORDS (stored in system_users.password_hash) ────────────────────

router.post("/user-passwords", requireAuth, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "email and password required" });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!canManageUserPassword(req.user, normalizedEmail)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  try {
    // Hash the password with scrypt
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    const passwordHash = `${salt}:${hash}`;

    const result = await db
      .update(systemUsersTable)
      .set({ passwordHash })
      .where(eq(systemUsersTable.email, normalizedEmail))
      .returning({ id: systemUsersTable.id });

    if (result.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ success: true });
  } catch (e: any) {
    console.error("[config] POST /user-passwords failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.get("/user-passwords/:email", requireAuth, async (req, res) => {
  const email = decodeURIComponent(String(req.params.email)).trim().toLowerCase();
  if (!canManageUserPassword(req.user, email)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  try {
    const rows = await db
      .select({ passwordHash: systemUsersTable.passwordHash })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, email));

    if (rows.length > 0 && rows[0].passwordHash) {
      res.json({ exists: true });
    } else {
      res.status(404).json({ exists: false });
    }
  } catch (e: any) {
    console.error("[config] GET /user-passwords/:email failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── AUTH LOGIN (DB-only, uses system_users.password_hash) ────────────────────

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "email and password required" });
    return;
  }
  const normalizedEmail = String(email).toLowerCase();

  try {
    const rows = await db
      .select({
        id: systemUsersTable.id,
        name: systemUsersTable.name,
        email: systemUsersTable.email,
        role: systemUsersTable.role,
        passwordHash: systemUsersTable.passwordHash,
      })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, normalizedEmail));

    if (rows.length === 0 || !rows[0].passwordHash) {
      res.status(401).json({ error: "No custom password set" });
      return;
    }

    const stored = rows[0].passwordHash;

    if (stored.includes(":")) {
      // scrypt hash format: salt:hash
      const [salt, key] = stored.split(":");
      const hashedBuffer = crypto.scryptSync(password, salt, 64);
      const keyBuffer = Buffer.from(key, "hex");
      const match = crypto.timingSafeEqual(hashedBuffer, keyBuffer);
      if (match) {
        // Update last_login
        await db
          .update(systemUsersTable)
          .set({ lastLogin: new Date().toISOString() })
          .where(eq(systemUsersTable.id, rows[0].id));
        res.json({
          success: true,
          user: {
            name: rows[0].name,
            role: rows[0].role,
            email: rows[0].email,
          },
        });
      } else {
        res.status(401).json({ error: "Invalid password" });
      }
    } else {
      // Legacy plaintext support for older passwords in dev mode
      if (stored === password) {
        // Auto-upgrade to scrypt hash on next login
        const salt = crypto.randomBytes(16).toString("hex");
        const hash = crypto.scryptSync(password, salt, 64).toString("hex");
        await db
          .update(systemUsersTable)
          .set({
            passwordHash: `${salt}:${hash}`,
            lastLogin: new Date().toISOString(),
          })
          .where(eq(systemUsersTable.id, rows[0].id));
        res.json({
          success: true,
          user: {
            name: rows[0].name,
            role: rows[0].role,
            email: rows[0].email,
          },
        });
      } else {
        res.status(401).json({ error: "Invalid password" });
      }
    }
  } catch (e: any) {
    console.error("[config] POST /auth/login failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
