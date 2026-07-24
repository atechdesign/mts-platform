import { Router } from "express";
import { pool } from "../db";
import { readJson } from "../lib/storage";
import {
  syncWorkflowApproverPermissions,
  grantPermissionsToRole,
  WORKFLOW_MODULE_PERMISSIONS,
  type ActionKey,
} from "../lib/workflowPermissions";
import { requireAuth } from "../middlewares/require-auth";
import { clearPermissionCache } from "../middlewares/require-permission";
import { requireRole, canonicalRoleId } from "../middlewares/require-role";
import {
  configurePermissionForFormulaModule,
  normalizeGrantedKeys,
} from "../lib/workflow-permission-keys";

const router = Router();

/**
 * Task 0.5: workflow fee/tax formula modules are now managed through the
 * versioned plane at /api/workflow-formulas (draft → published → retired). The
 * legacy mutable `formulas` rows for these modules are read-only-compatible here;
 * in-place edit / hard-delete is no longer a canonical path for them.
 */
function isVersionedFormulaModule(moduleId: unknown): boolean {
  return (
    typeof moduleId === "string" &&
    configurePermissionForFormulaModule(moduleId) !== null
  );
}
const VERSIONED_FORMULA_REDIRECT = {
  error: "FORMULA_MODULE_VERSIONED",
  message:
    "This formula module is versioned. Use /api/workflow-formulas (draft/publish/retire) — in-place edit and hard-delete are disabled for it.",
};

// Permission-matrix writes are open to admin (ກົມໄອທີ / IT) as well as
// super_admin — the IT department is the day-to-day permission manager and
// the admin UI's self-lockout net assumes it can save. The one hard line:
// only super_admin may touch the super_admin row itself.
const MATRIX_WRITER_ROLES = ["super_admin", "admin"] as const;
function blocksSuperAdminRow(req: { params: { roleName?: string }; user?: { role?: string } }): boolean {
  return (
    req.params.roleName === "super_admin" &&
    canonicalRoleId(req.user?.role) !== "super_admin"
  );
}

// Read-only role-permissions list — every authenticated user needs this to
// render their own sidebar menus (the frontend's moduleConfig filters by
// the caller's role). Defined BEFORE the super_admin gate below so it
// stays reachable for non-admin sessions.
router.get("/role-permissions", requireAuth, async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id, role_name as "roleName", display_name_lao as "displayNameLao",
             display_name_en as "displayNameEn", module_access as "moduleAccess",
             menu_access as "menuAccess", permission_keys as "permissionKeys",
             is_system as "isSystem", color,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM role_permissions ORDER BY id
    `);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// All other db-admin routes apply requireAuth + requireRole(["super_admin"])
// inline per-route (NOT via router.use). Inline gating is required because
// this router is mounted without a path prefix in routes/index.ts — a
// router-level gate would 403 unrelated downstream endpoints (e.g.
// /api/ocr-screenshot) that fall through to this point in the chain.

function normalizeRoleAliases(values: unknown[]): string[] {
  return Array.from(
    new Set(
      values
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

async function getRolePermissionConfigAliases(roleName: string) {
  const { rows } = await pool.query(
    `
      SELECT DISTINCT alias
      FROM system_config,
      LATERAL jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(data) = 'array' THEN data
          ELSE '[]'::jsonb
        END
      ) AS role_item(value),
      LATERAL unnest(ARRAY[
        role_item.value->>'roleName',
        role_item.value->>'role_name',
        role_item.value->>'displayNameLao',
        role_item.value->>'display_name_lao',
        role_item.value->>'displayNameEn',
        role_item.value->>'display_name_en'
      ]) AS aliases(alias)
      WHERE key = 'role_permissions'
        AND COALESCE(
          role_item.value->>'roleName',
          role_item.value->>'role_name'
        ) = $1
    `,
    [roleName],
  );
  return normalizeRoleAliases(rows.map((row) => row.alias));
}

async function countAssignedUsersForRole(aliases: string[]) {
  const normalizedAliases = normalizeRoleAliases(aliases);
  if (normalizedAliases.length === 0) return 0;

  const { rows } = await pool.query(
    `
      SELECT COUNT(*)::int AS count
      FROM system_users
      WHERE btrim(role) = ANY($1::text[])
    `,
    [normalizedAliases],
  );
  return Number(rows[0]?.count ?? 0);
}

async function removeRoleFromRolePermissionsConfig(roleName: string) {
  await pool.query(
    `
      UPDATE system_config
      SET data = COALESCE(
            (
              SELECT jsonb_agg(role_item.value)
              FROM jsonb_array_elements(
                CASE
                  WHEN jsonb_typeof(data) = 'array' THEN data
                  ELSE '[]'::jsonb
                END
              ) AS role_item(value)
              WHERE COALESCE(
                role_item.value->>'roleName',
                role_item.value->>'role_name',
                ''
              ) <> $1
            ),
            '[]'::jsonb
          ),
          updated_at = NOW()
      WHERE key = 'role_permissions'
    `,
    [roleName],
  );
}

// ─── APPROVAL WORKFLOWS ───────────────────────────────────────────────────────
//
// NOTE: GET/POST/PUT/DELETE /approval-workflows and
// POST /approval-workflows/:id/sync-permissions are served by
// src/routes/workflows.ts (mounted before this router in src/index.ts).
// They were duplicated here without auth — the workflows.ts versions
// (which require auth + approver role) win.

// ─── WORKFLOW PERMISSION CHECK ────────────────────────────────────────────────

/**
 * Static map: workflow.moduleId → list of routes/actions an approver needs.
 * Useful for the frontend to render warnings before save.
 */
router.get("/approval-workflows/permission-map", requireAuth, requireRole(["super_admin"]), (_req, res) => {
  res.json(WORKFLOW_MODULE_PERMISSIONS);
});

/**
 * Inspect a workflow and report any approver whose role lacks the required
 * permissions. Read-only — does not mutate.
 */
router.get("/approval-workflows/:id/permission-check", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  try {
    const report = await syncWorkflowApproverPermissions(
      Number(req.params.id),
      false,
    );
    res.json(report);
  } catch (e: any) {
    if (/not found/i.test(e.message))
      res.status(404).json({ error: e.message });
    else res.status(500).json({ error: e.message });
  }
});

/**
 * Atomic merge: grant additional menu access to a role without overwriting
 * its other entries. Body: { grants: [{ route, actions[] }] }
 */
router.post("/role-permissions/:roleName/grant", requireAuth, requireRole(MATRIX_WRITER_ROLES), async (req, res) => {
  if (blocksSuperAdminRow(req)) {
    res.status(403).json({ error: "Only super_admin may modify the super_admin role" });
    return;
  }
  const grants = req.body?.grants;
  if (!Array.isArray(grants)) {
    res.status(400).json({ error: "Body must contain { grants: [...] }" });
    return;
  }
  // Validate shape
  const validActions: ActionKey[] = [
    "canView",
    "canCreate",
    "canEdit",
    "canDelete",
    "canApprove",
    "canExport",
  ];
  const cleaned = grants
    .filter((g: any) => g?.route && Array.isArray(g.actions))
    .map((g: any) => ({
      route: String(g.route),
      actions: g.actions.filter((a: any) => validActions.includes(a)),
    }));

  try {
    const roleName = req.params.roleName as string;
    const merged = await grantPermissionsToRole(roleName, cleaned);
    res.json({ roleName, menuAccess: merged });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── FORMULAS ─────────────────────────────────────────────────────────────────

router.get("/formulas", requireAuth, requireRole(["super_admin"]), async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id, code, name_lao as "nameLao", name_en as "nameEn", formula,
             variables, module_id as "moduleId", description,
             is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
      FROM formulas ORDER BY module_id, code
    `);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/formulas", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  const b = req.body;
  if (isVersionedFormulaModule(b?.moduleId)) {
    res.status(409).json(VERSIONED_FORMULA_REDIRECT);
    return;
  }
  try {
    const { rows } = await pool.query(
      `
      INSERT INTO formulas (code, name_lao, name_en, formula, variables, module_id, description, is_active)
      VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)
      RETURNING id, code, name_lao as "nameLao", name_en as "nameEn", formula,
                variables, module_id as "moduleId", description,
                is_active as "isActive", created_at as "createdAt"
    `,
      [
        b.code || "",
        b.nameLao || "",
        b.nameEn || "",
        b.formula || "",
        JSON.stringify(b.variables || []),
        b.moduleId || "quota_permit",
        b.description || "",
        b.isActive !== false,
      ],
    );
    res.status(201).json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.put("/formulas/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  const b = req.body;
  try {
    // Reject in-place edits for versioned modules — target's current module OR a
    // module the edit would move it into.
    const cur = await pool.query(`SELECT module_id FROM formulas WHERE id=$1`, [
      req.params.id,
    ]);
    if (
      isVersionedFormulaModule(cur.rows[0]?.module_id) ||
      isVersionedFormulaModule(b?.moduleId)
    ) {
      res.status(409).json(VERSIONED_FORMULA_REDIRECT);
      return;
    }
    const { rows } = await pool.query(
      `
      UPDATE formulas SET
        code=COALESCE($2,code), name_lao=COALESCE($3,name_lao), name_en=COALESCE($4,name_en),
        formula=COALESCE($5,formula),
        variables=CASE WHEN $6::text IS NOT NULL THEN $6::jsonb ELSE variables END,
        module_id=COALESCE($7,module_id), description=COALESCE($8,description),
        is_active=COALESCE($9,is_active), updated_at=NOW()
      WHERE id=$1
      RETURNING id, code, name_lao as "nameLao", name_en as "nameEn", formula,
                variables, module_id as "moduleId", description,
                is_active as "isActive", updated_at as "updatedAt"
    `,
      [
        req.params.id,
        b.code || null,
        b.nameLao || null,
        b.nameEn || null,
        b.formula || null,
        b.variables ? JSON.stringify(b.variables) : null,
        b.moduleId || null,
        b.description || null,
        b.isActive !== undefined ? b.isActive : null,
      ],
    );
    if (!rows[0]) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/formulas/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  try {
    // Hard-delete is no longer a canonical path for versioned modules — retire a
    // published version through /api/workflow-formulas/:id/retire instead.
    const cur = await pool.query(`SELECT module_id FROM formulas WHERE id=$1`, [
      req.params.id,
    ]);
    if (isVersionedFormulaModule(cur.rows[0]?.module_id)) {
      res.status(409).json(VERSIONED_FORMULA_REDIRECT);
      return;
    }
    await pool.query(`DELETE FROM formulas WHERE id=$1`, [req.params.id]);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── MASTER DATA ──────────────────────────────────────────────────────────────

router.get("/master-data", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  const category = req.query.category as string | undefined;
  try {
    const { rows } = await pool.query(
      category
        ? `SELECT id, category, code, name_lao as "nameLao", name_en as "nameEn",
                  data, sort_order as "sortOrder", is_active as "isActive",
                  created_at as "createdAt"
           FROM master_data WHERE category=$1 ORDER BY sort_order, code`
        : `SELECT id, category, code, name_lao as "nameLao", name_en as "nameEn",
                  data, sort_order as "sortOrder", is_active as "isActive",
                  created_at as "createdAt"
           FROM master_data ORDER BY category, sort_order, code`,
      category ? [category] : [],
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/master-data", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  const b = req.body;
  try {
    const { rows } = await pool.query(
      `
      INSERT INTO master_data (category, code, name_lao, name_en, data, sort_order, is_active)
      VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)
      RETURNING id, category, code, name_lao as "nameLao", name_en as "nameEn",
                data, sort_order as "sortOrder", is_active as "isActive", created_at as "createdAt"
    `,
      [
        b.category || "",
        b.code || "",
        b.nameLao || "",
        b.nameEn || "",
        b.data ? JSON.stringify(b.data) : null,
        b.sortOrder || 0,
        b.isActive !== false,
      ],
    );
    res.status(201).json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.put("/master-data/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  const b = req.body;
  try {
    const { rows } = await pool.query(
      `
      UPDATE master_data SET
        category=COALESCE($2,category), code=COALESCE($3,code),
        name_lao=COALESCE($4,name_lao), name_en=COALESCE($5,name_en),
        data=CASE WHEN $6::text IS NOT NULL THEN $6::jsonb ELSE data END,
        sort_order=COALESCE($7,sort_order), is_active=COALESCE($8,is_active),
        updated_at=NOW()
      WHERE id=$1
      RETURNING id, category, code, name_lao as "nameLao", name_en as "nameEn",
                data, sort_order as "sortOrder", is_active as "isActive", updated_at as "updatedAt"
    `,
      [
        req.params.id,
        b.category || null,
        b.code || null,
        b.nameLao || null,
        b.nameEn || null,
        b.data ? JSON.stringify(b.data) : null,
        b.sortOrder !== undefined ? b.sortOrder : null,
        b.isActive !== undefined ? b.isActive : null,
      ],
    );
    if (!rows[0]) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/master-data/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  try {
    await pool.query(`DELETE FROM master_data WHERE id=$1`, [req.params.id]);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── ROLE PERMISSIONS ─────────────────────────────────────────────────────────
// GET /role-permissions is defined above the super_admin gate so any
// authenticated user can load their sidebar config. Writes stay restricted.

router.put("/role-permissions/:roleName", requireAuth, requireRole(MATRIX_WRITER_ROLES), async (req, res) => {
  if (blocksSuperAdminRow(req)) {
    res.status(403).json({ error: "Only super_admin may modify the super_admin role" });
    return;
  }
  const b = req.body;
  const { roleName } = req.params;
  try {
    // Only touch `color` when the caller actually sent one — COALESCE keeps
    // an existing stored color when a save omits it (e.g. permission-matrix
    // toggles that don't go through the role-color picker).
    const color: string | null =
      typeof b.color === "string" && /^#[0-9a-fA-F]{6}$/.test(b.color)
        ? b.color
        : null;
    const { rows } = await pool.query(
      `
      INSERT INTO role_permissions (role_name, display_name_lao, display_name_en, module_access, menu_access, permission_keys, is_system, color)
      VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7,$8)
      ON CONFLICT (role_name) DO UPDATE SET
        display_name_lao=COALESCE($2,role_permissions.display_name_lao),
        display_name_en=COALESCE($3,role_permissions.display_name_en),
        module_access=$4::jsonb,
        menu_access=$5::jsonb,
        permission_keys=$6::jsonb,
        is_system=COALESCE($7,role_permissions.is_system),
        color=COALESCE($8,role_permissions.color),
        updated_at=NOW()
      RETURNING id, role_name as "roleName", module_access as "moduleAccess",
                menu_access as "menuAccess", permission_keys as "permissionKeys",
                color, updated_at as "updatedAt"
    `,
      [
        roleName,
        b.displayNameLao || roleName,
        b.displayNameEn || "",
        JSON.stringify(b.moduleAccess || []),
        JSON.stringify(b.menuAccess || []),
        JSON.stringify(normalizeGrantedKeys(b.permissionKeys ?? b.permission_keys ?? [])),
        b.isSystem || false,
        color,
      ],
    );
    clearPermissionCache();
    res.json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * Bulk-wipe — deletes every role_permissions row except super_admin in
 * one transaction. Used by the "Wipe All" button on the Access
 * Management panel so the admin can reset the role list to a clean
 * state in one round-trip. Returns the number of rows removed so the
 * client can surface a precise toast.
 *
 * NOTE: this route is registered BEFORE the parametric
 * `/role-permissions/:roleName` route so Express matches it first;
 * otherwise `_wipe` would be captured as a `:roleName` value.
 */
router.delete("/role-permissions/_wipe", requireAuth, requireRole(["super_admin"]), async (_req, res) => {
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM role_permissions WHERE role_name <> 'super_admin'`,
    );
    res.json({ success: true, deleted: rowCount ?? 0 });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/role-permissions/:roleName", requireAuth, requireRole(["super_admin"]), async (req, res) => {
  const { roleName } = req.params as { roleName: string };
  try {
    /**
     * Super Admin is the only role that's permanently protected. We
     * used to also block any row flagged `is_system = true`, but that
     * locked admins out of cleaning up legacy seed rows that were
     * imported with `is_system = true` even though the UI exposes them
     * as "Custom" and shows a delete button. The flag stays on the
     * row for cosmetic purposes — it just no longer gates DELETE.
     */
    if (roleName === "super_admin") {
      res.status(400).json({
        error: "ບໍ່ສາມາດລຶບສິດ Super Admin ໄດ້",
        errorEn:
          "Super Admin role is permanently protected and cannot be deleted",
      });
      return;
    }

    const existing = await pool.query(
      `
        SELECT role_name as "roleName",
               display_name_lao as "displayNameLao",
               display_name_en as "displayNameEn"
        FROM role_permissions
        WHERE role_name = $1
        LIMIT 1
      `,
      [roleName],
    );

    if (existing.rows.length === 0) {
      const configAliases = await getRolePermissionConfigAliases(roleName);
      const assignedUserCount = await countAssignedUsersForRole([
        roleName,
        ...configAliases,
      ]);
      if (assignedUserCount > 0) {
        res.status(409).json({
          error: "Cannot delete role while users are assigned",
          errorLo: "ບໍ່ສາມາດລຶບ Role ໄດ້ ເພາະຍັງມີ User ຢູ່ໃນ Role ນີ້",
          assignedUserCount,
        });
        return;
      }
      await removeRoleFromRolePermissionsConfig(roleName);
      res.status(404).json({ error: "Role not found" });
      return;
    }

    const roleAliases = normalizeRoleAliases([
      roleName,
      existing.rows[0].displayNameLao,
      existing.rows[0].displayNameEn,
    ]);
    const assignedUserCount = await countAssignedUsersForRole(roleAliases);
    if (assignedUserCount > 0) {
      res.status(409).json({
        error: "Cannot delete role while users are assigned",
        errorLo: "ບໍ່ສາມາດລຶບ Role ໄດ້ ເພາະຍັງມີ User ຢູ່ໃນ Role ນີ້",
        assignedUserCount,
      });
      return;
    }

    await pool.query(`DELETE FROM role_permissions WHERE role_name = $1`, [
      roleName,
    ]);
    await removeRoleFromRolePermissionsConfig(roleName);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── JSON → DB MIGRATION ENDPOINT ────────────────────────────────────────────

router.post("/admin/migrate-json-to-db", requireAuth, requireRole(["super_admin"]), async (_req, res) => {
  const results: Record<string, string> = {};
  try {
    const configKeys = [
      "module_config",
      "menu_config",
      "role_permissions",
      "system_settings",
    ];
    for (const key of configKeys) {
      try {
        const data = readJson<any>(`config_${key}.json`, null);
        if (data !== null) {
          await pool.query(
            `
            INSERT INTO system_config (key, data) VALUES ($1, $2::jsonb)
            ON CONFLICT (key) DO UPDATE SET data=$2::jsonb, updated_at=NOW()
          `,
            [key, JSON.stringify(data)],
          );
          results[`config.${key}`] = "migrated";
        } else {
          results[`config.${key}`] = "file not found";
        }
      } catch (e: any) {
        results[`config.${key}`] = `error: ${e.message}`;
      }
    }
    res.json({ success: true, results });
  } catch (e: any) {
    res.status(500).json({ error: e.message, results });
  }
});

export default router;
