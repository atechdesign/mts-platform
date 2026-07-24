import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, systemUsersTable, companiesTable } from "../db";
import { hashPassword } from "../lib/auth";
import { requireAuth } from "../middlewares/require-auth";
import { requireCompanyAdmin } from "../middlewares/require-company-admin";

const router = Router();

// Every route here is company-admin only and company-scoped. requireAuth runs
// first so requireCompanyAdmin can read req.user, then guarantees
// req.user.companyId is the caller's own company.
router.use("/company/users", requireAuth, requireCompanyAdmin);

// Roles a company admin is allowed to assign within their own company.
// Anything else (government roles, super_admin, etc.) is rejected so a company
// admin can never escalate a user beyond company scope.
const COMPANY_ASSIGNABLE_ROLES = ["company_user", "operator_admin"] as const;

const createSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  email: z.string().trim().email("valid email is required"),
  phone: z.string().trim().optional(),
  department: z.string().trim().optional(),
  role: z.enum(COMPANY_ASSIGNABLE_ROLES).optional(),
  // Optional — if omitted the server generates a temporary password and
  // returns it once so the admin can hand it to the new user.
  password: z.string().min(8, "password must be at least 8 characters").optional(),
});

// Per-user portal menu access override. Company-scoped access control is
// expressed as a list of { route, canView, canEdit } — the same shape the
// admin app uses for its per-user overrides. The portal renders this as a
// "user × portal-menu" matrix; routes are portal-only (no admin/gov routes).
const menuAccessSchema = z.array(
  z.object({
    route: z.string().min(1),
    canView: z.boolean(),
    canEdit: z.boolean().optional(),
  }),
);

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  phone: z.string().trim().optional(),
  department: z.string().trim().optional(),
  role: z.enum(COMPANY_ASSIGNABLE_ROLES).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  password: z.string().min(8).optional(),
  userMenuAccess: menuAccessSchema.optional(),
});

// Shape returned to the client — never includes passwordHash.
function publicCompanyUser(u: typeof systemUsersTable.$inferSelect) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    phone: u.phone,
    department: u.department,
    companyId: u.companyId,
    lastLogin: u.lastLogin,
    createdAt: u.createdAt,
    userMenuAccess: u.userMenuAccess ?? [],
  };
}

// ─── LIST own-company users ──────────────────────────────────────────────────
router.get("/company/users", async (req, res) => {
  const companyId = req.user!.companyId!;
  try {
    const rows = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.companyId, companyId));
    res.json({ data: rows.map(publicCompanyUser) });
  } catch (e: any) {
    console.error("[company-users] GET failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── CREATE a user inside the caller's company ───────────────────────────────
router.post("/company/users", async (req, res) => {
  const companyId = req.user!.companyId!;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const b = parsed.data;
  const email = b.email.toLowerCase();

  try {
    // Email is globally unique on system_users.
    const existing = await db
      .select({ id: systemUsersTable.id })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, email))
      .limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: "Email already exists" });
      return;
    }

    // Inherit company context from the company record + the caller, so the new
    // user matches the company's category/name. companyId is FORCED to the
    // caller's company — any value in the body is ignored (anti-impersonation).
    const [company] = await db
      .select({ nameLao: companiesTable.nameLao })
      .from(companiesTable)
      .where(eq(companiesTable.id, companyId))
      .limit(1);
    const [caller] = await db
      .select({ category: systemUsersTable.category })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.id, Number(req.user!.id)))
      .limit(1);

    // Use the provided password, or generate a temporary one to return once.
    const tempPassword = b.password ? undefined : crypto.randomBytes(6).toString("base64url");
    const plain = b.password ?? tempPassword!;

    const [created] = await db
      .insert(systemUsersTable)
      .values({
        name: b.name,
        email,
        phone: b.phone ?? "",
        department: b.department ?? "",
        role: b.role ?? "company_user",
        status: "active",
        category: caller?.category ?? "operator",
        approvalStatus: "approved",
        companyId,
        companyName: company?.nameLao ?? "",
        registeredAt: new Date().toISOString().split("T")[0],
        passwordHash: hashPassword(plain),
      })
      .returning();

    res.status(201).json({
      // tempPassword is nested inside `data` so the portal's ApiClient (which
      // returns response.data.data) receives it alongside the created user.
      // Present only when the server generated the password.
      data: {
        ...publicCompanyUser(created),
        ...(tempPassword ? { tempPassword } : {}),
      },
    });
  } catch (e: any) {
    console.error("[company-users] POST failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// Load a target user and confirm it belongs to the caller's company. Returns
// the row, or null if not found / not in the company (caller gets a 404 either
// way so cross-company existence isn't leaked).
async function loadOwnedUser(id: number, companyId: number) {
  const [row] = await db
    .select()
    .from(systemUsersTable)
    .where(and(eq(systemUsersTable.id, id), eq(systemUsersTable.companyId, companyId)))
    .limit(1);
  return row ?? null;
}

// ─── UPDATE a user in the caller's company ───────────────────────────────────
router.patch("/company/users/:id", async (req, res) => {
  const companyId = req.user!.companyId!;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const b = parsed.data;

  try {
    const target = await loadOwnedUser(id, companyId);
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    // Don't let an admin deactivate themselves and lock the company out.
    if (b.status === "inactive" && id === Number(req.user!.id)) {
      res.status(400).json({ error: "You cannot deactivate your own account" });
      return;
    }

    const updateData: Record<string, any> = {};
    if (b.name !== undefined) updateData.name = b.name;
    if (b.phone !== undefined) updateData.phone = b.phone;
    if (b.department !== undefined) updateData.department = b.department;
    if (b.role !== undefined) updateData.role = b.role;
    if (b.status !== undefined) updateData.status = b.status;
    if (b.password !== undefined) updateData.passwordHash = hashPassword(b.password);
    if (b.userMenuAccess !== undefined) updateData.userMenuAccess = b.userMenuAccess;

    if (Object.keys(updateData).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const [updated] = await db
      .update(systemUsersTable)
      .set({ ...updateData, updatedAt: new Date() })
      // companyId is part of the WHERE so a mismatched id can never be updated.
      .where(and(eq(systemUsersTable.id, id), eq(systemUsersTable.companyId, companyId)))
      .returning();

    res.json({ data: publicCompanyUser(updated) });
  } catch (e: any) {
    console.error("[company-users] PATCH failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── DEACTIVATE (soft delete) a user in the caller's company ─────────────────
router.delete("/company/users/:id", async (req, res) => {
  const companyId = req.user!.companyId!;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }
  if (id === Number(req.user!.id)) {
    res.status(400).json({ error: "You cannot deactivate your own account" });
    return;
  }

  try {
    const target = await loadOwnedUser(id, companyId);
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    // Soft delete: deactivate rather than hard-delete so history/audit is kept.
    const [updated] = await db
      .update(systemUsersTable)
      .set({ status: "inactive", updatedAt: new Date() })
      .where(and(eq(systemUsersTable.id, id), eq(systemUsersTable.companyId, companyId)))
      .returning();
    res.json({ data: publicCompanyUser(updated) });
  } catch (e: any) {
    console.error("[company-users] DELETE failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
