import crypto from "crypto";
import { Router } from "express";
import { db, pool } from "../db";
import { systemUsersTable, companiesTable } from "../db";
import { eq, isNotNull } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";
import { requireRole } from "../middlewares/require-role";

const router = Router();

// All /system-users and /hr-employees endpoints require authentication.
// Per-route guards below escalate mutations to super_admin only.
router.use(requireAuth);

// ─── GET HR EMPLOYEES (for user-employee linking dropdown) ───────────────────

router.get("/hr-employees", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, emp_code, first_name, last_name, department, position, status
       FROM hr_employees
       ORDER BY first_name, last_name`
    );
    res.json(rows);
  } catch (e: any) {
    console.error("[users] GET /hr-employees failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── GET ALL USERS ───────────────────────────────────────────────────────────

router.get("/system-users", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT su.*,
              oe.name_lao AS staff_name,
              oe.code     AS staff_code,
              he.first_name || ' ' || he.last_name AS employee_name,
              he.emp_code AS employee_code,
              he.department AS employee_department
       FROM system_users su
       LEFT JOIN organization_entities oe ON oe.id = su.staff_id AND oe.type = 'staff'
       LEFT JOIN hr_employees he ON he.id = su.employee_id
       ORDER BY su.created_at DESC NULLS LAST, su.id DESC`
    );
    res.json(rows);
  } catch (e: any) {
    console.error("[users] GET /system-users failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── CREATE USER ─────────────────────────────────────────────────────────────

router.post("/system-users", requireRole(["super_admin"]), async (req, res) => {
  const b = req.body;
  try {
    const normalizedName = String(b.name || "").trim();
    const normalizedEmail = String(b.email || "").trim().toLowerCase();

    if (!normalizedName || !normalizedEmail) {
      res.status(400).json({ error: "name and email are required" });
      return;
    }

    const existingUsers = await db
      .select({ id: systemUsersTable.id })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, normalizedEmail));
    if (existingUsers.length > 0) {
      res.status(409).json({ error: "Email already exists" });
      return;
    }

    // Validate staff_id uniqueness (1 staff = 1 account)
    const staffId = b.staffId ? String(b.staffId) : null;
    if (staffId) {
      const { rows: staffCheck } = await pool.query(
        `SELECT id FROM system_users WHERE staff_id = $1 LIMIT 1`,
        [staffId]
      );
      if (staffCheck.length > 0) {
        res.status(409).json({ error: "ພະນັກງານຄົນນີ້ຖືກຜູກກັບ Account ແລ້ວ (1 ພະນັກງານ = 1 Account)" });
        return;
      }
    }

    // Validate employee_id uniqueness
    const employeeId = b.employeeId ? Number(b.employeeId) : null;
    if (employeeId) {
      const { rows: empCheck } = await pool.query(
        `SELECT id FROM system_users WHERE employee_id = $1 LIMIT 1`,
        [employeeId]
      );
      if (empCheck.length > 0) {
        res.status(409).json({ error: "ພະນັກງານຄົນນີ້ຖືກຜູກກັບ Account ແລ້ວ" });
        return;
      }
    }

    const passwordHash =
      typeof b.password === "string" && b.password.trim()
        ? (() => {
            const salt = crypto.randomBytes(16).toString("hex");
            const hash = crypto
              .scryptSync(b.password.trim(), salt, 64)
              .toString("hex");
            return `${salt}:${hash}`;
          })()
        : null;

    // Resolve the company FK from an explicit companyId, else from the
    // selected company name, so company-scoped endpoints (and the portal's
    // company data scoping) can filter reliably by company_id.
    let resolvedCompanyId: number | null = b.companyId ? Number(b.companyId) : null;
    if (!resolvedCompanyId && b.companyName) {
      const [co] = await db
        .select({ id: companiesTable.id })
        .from(companiesTable)
        .where(eq(companiesTable.nameLao, String(b.companyName)))
        .limit(1);
      resolvedCompanyId = co?.id ?? null;
    }

    const [newUser] = await db
      .insert(systemUsersTable)
      .values({
        staffId: b.staffId || null,
        employeeId,
        name: normalizedName,
        email: normalizedEmail,
        role: b.role || "officer",
        department: b.department || "",
        phone: b.phone || "",
        status: b.status === "inactive" ? "inactive" : "active",
        profileImage: b.profileImage || null,
        category: b.category || "government",
        approvalStatus: b.approvalStatus || "approved",
        companyName: b.companyName || "",
        companyId: resolvedCompanyId,
        registeredAt: new Date().toISOString().split("T")[0],
        userMenuAccess: b.userMenuAccess || null,
        passwordHash,
      })
      .returning();
    res.status(201).json(newUser);
  } catch (e: any) {
    console.error("[users] POST /system-users failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── UPDATE USER ─────────────────────────────────────────────────────────────

router.patch("/system-users/:id", requireRole(["super_admin"]), async (req, res) => {
  const b = req.body;
  const id = Number(req.params.id);

  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid user id — must be numeric" });
    return;
  }

  try {
    const normalizedEmail =
      b.email !== undefined ? String(b.email || "").trim().toLowerCase() : null;
    if (normalizedEmail !== null) {
      if (!normalizedEmail) {
        res.status(400).json({ error: "email is required" });
        return;
      }
      const existingUsers = await db
        .select({ id: systemUsersTable.id })
        .from(systemUsersTable)
        .where(eq(systemUsersTable.email, normalizedEmail));
      const duplicate = existingUsers.find((user) => user.id !== id);
      if (duplicate) {
        res.status(409).json({ error: "Email already exists" });
        return;
      }
    }

    // Validate staff_id uniqueness on update (1 staff = 1 account)
    if (b.staffId !== undefined) {
      const newStaffId = b.staffId ? String(b.staffId) : null;
      if (newStaffId) {
        const { rows: staffCheck } = await pool.query(
          `SELECT id FROM system_users WHERE staff_id = $1 AND id != $2 LIMIT 1`,
          [newStaffId, id]
        );
        if (staffCheck.length > 0) {
          res.status(409).json({ error: "ພະນັກງານຄົນນີ້ຖືກຜູກກັບ Account ແລ້ວ (1 ພະນັກງານ = 1 Account)" });
          return;
        }
      }
    }

    // Validate employee_id uniqueness on update
    if (b.employeeId !== undefined) {
      const newEmpId = b.employeeId ? Number(b.employeeId) : null;
      if (newEmpId) {
        const { rows: empCheck } = await pool.query(
          `SELECT id FROM system_users WHERE employee_id = $1 AND id != $2 LIMIT 1`,
          [newEmpId, id]
        );
        if (empCheck.length > 0) {
          res.status(409).json({ error: "ພະນັກງານຄົນນີ້ຖືກຜູກກັບ Account ແລ້ວ" });
          return;
        }
      }
    }

    // Build update object from provided fields only
    const updateData: Record<string, any> = {};
    if (b.staffId !== undefined) updateData.staffId = b.staffId || null;
    if (b.employeeId !== undefined) updateData.employeeId = b.employeeId ? Number(b.employeeId) : null;
    if (b.name !== undefined) {
      const normalizedName = String(b.name || "").trim();
      if (!normalizedName) {
        res.status(400).json({ error: "name is required" });
        return;
      }
      updateData.name = normalizedName;
    }
    if (b.email !== undefined) updateData.email = normalizedEmail;
    if (b.role !== undefined) updateData.role = b.role;
    if (b.department !== undefined) updateData.department = b.department;
    if (b.phone !== undefined) updateData.phone = b.phone;
    if (b.status !== undefined) updateData.status = b.status;
    if (b.profileImage !== undefined)
      updateData.profileImage = b.profileImage || null;
    if (b.category !== undefined) updateData.category = b.category;
    if (b.approvalStatus !== undefined)
      updateData.approvalStatus = b.approvalStatus;
    if (b.companyName !== undefined) {
      updateData.companyName = b.companyName;
      // Keep the company_id FK in sync with the selected company name.
      if (b.companyName) {
        const [co] = await db
          .select({ id: companiesTable.id })
          .from(companiesTable)
          .where(eq(companiesTable.nameLao, String(b.companyName)))
          .limit(1);
        updateData.companyId = co?.id ?? null;
      } else {
        updateData.companyId = null;
      }
    }
    if (b.companyId !== undefined)
      updateData.companyId = b.companyId ? Number(b.companyId) : null;
    if (b.userMenuAccess !== undefined)
      updateData.userMenuAccess = b.userMenuAccess;
    if (b.lastLogin !== undefined) updateData.lastLogin = b.lastLogin;
    if (typeof b.password === "string" && b.password.trim()) {
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = crypto
        .scryptSync(b.password.trim(), salt, 64)
        .toString("hex");
      updateData.passwordHash = `${salt}:${hash}`;
    }

    if (Object.keys(updateData).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const [updated] = await db
      .update(systemUsersTable)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(systemUsersTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(updated);
  } catch (e: any) {
    console.error("[users] PATCH /system-users/:id failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── DELETE USER ─────────────────────────────────────────────────────────────

router.delete("/system-users/:id", requireRole(["super_admin"]), async (req, res) => {
  const id = Number(req.params.id);

  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid user id — must be numeric" });
    return;
  }

  try {
    const result = await db
      .delete(systemUsersTable)
      .where(eq(systemUsersTable.id, id))
      .returning({ id: systemUsersTable.id });

    if (result.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ success: true });
  } catch (e: any) {
    console.error("[users] DELETE /system-users/:id failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── GET EFFECTIVE PERMISSIONS FOR A USER BY EMAIL ───────────────────────────
// GET /api/system-users/effective-permissions?email=xxx
// Returns the role's menuAccess merged with any user-level overrides

router.get("/system-users/effective-permissions", async (req, res) => {
  const email = String(req.query.email || "").trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: "email query param required" });
    return;
  }
  try {
    const [user] = await db
      .select()
      .from(systemUsersTable)
      .where(eq(systemUsersTable.email, email))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const roleName = String(user.role || "");
    const { rows: roleRows } = await pool.query(
      `SELECT menu_access as "menuAccess", module_access as "moduleAccess"
       FROM role_permissions
       WHERE role_name = $1
       LIMIT 1`,
      [roleName],
    );

    const roleMenuAccess = roleRows[0]?.menuAccess ?? [];
    const userOverrides: any[] = (user.userMenuAccess as any[]) ?? [];

    let effective: any[];
    if (userOverrides.length > 0) {
      const overrideMap = new Map(
        userOverrides.map((o: any) => [o.route, o]),
      );
      effective = roleMenuAccess.map((ra: any) => ({
        ...ra,
        ...(overrideMap.get(ra.route) ?? {}),
      }));
      for (const ov of userOverrides) {
        if (!roleMenuAccess.find((ra: any) => ra.route === ov.route)) {
          effective.push(ov);
        }
      }
    } else {
      effective = roleMenuAccess;
    }

    res.json({
      email: user.email,
      role: user.role,
      moduleAccess: roleRows[0]?.moduleAccess ?? [],
      menuAccess: effective,
    });
  } catch (e: any) {
    console.error("[users] GET /effective-permissions failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
