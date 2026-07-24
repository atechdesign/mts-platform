import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const systemUsersTable = pgTable("system_users", {
  id: serial("id").primaryKey(),
  staffId: text("staff_id"),
  employeeId: integer("employee_id"),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role").notNull().default("ວິຊາການ"),
  department: text("department").default(""),
  phone: text("phone").default(""),
  status: text("status").notNull().default("active"),
  lastLogin: text("last_login").default("-"),
  // Migration 0017 is applied on every environment now, so this is promoted
  // from raw-SQL-only (routes/auth.ts, routes/users.ts) to a drizzle field.
  lastLoginDevice: text("last_login_device"),
  profileImage: text("profile_image"),
  category: text("category").notNull().default("government"),
  approvalStatus: text("approval_status").notNull().default("approved"),
  companyName: text("company_name").default(""),
  // Real relational link to the company a user belongs to. Added 2026-05 to
  // replace the fuzzy companyName/email matching used by resolveCompanyForUser.
  // This is the authoritative scoping key for company-scoped endpoints (e.g.
  // a company admin managing their own company's users). Nullable because
  // government/super-admin users have no company.
  companyId: integer("company_id").references(() => companiesTable.id),
  registeredAt: text("registered_at"),
  userMenuAccess: jsonb("user_menu_access"),
  passwordHash: text("password_hash"),
  // E-signature enrollment (OTP-verified approval feature). Stored as base64
  // data URLs, mirroring `profileImage` — small, frequently-read images kept
  // in-DB rather than on the filesystem. `signatureKind` records how the
  // signature was captured ("draw" on a canvas vs "upload" of an image).
  // `stampImage` is optional (ຕາປະທັບ) — not every approver has an official seal.
  signatureImage: text("signature_image"),
  signatureKind: text("signature_kind"),
  stampImage: text("stamp_image"),
  signatureUpdatedAt: timestamp("signature_updated_at", { withTimezone: true }),
  // Per-user permission overrides layered on top of role_permissions.
  permissionKeys: jsonb("permission_keys").notNull().default([]),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const organizationEntitiesTable = pgTable("organization_entities", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  nameLao: text("name_lao").notNull(),
  nameEn: text("name_en").default(""),
  code: text("code").default(""),
  parentId: text("parent_id"),
  level: integer("level"),
  sortOrder: integer("sort_order").default(0),
  status: text("status").notNull().default("active"),
  data: jsonb("data"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Refresh-token revocation list. Populated on logout and on token rotation
// (the previous refresh_token's jti is invalidated when /api/auth/refresh
// issues a new one). Cleanup cron deletes rows whose expires_at has passed.
export const revokedRefreshTokensTable = pgTable(
  "revoked_refresh_tokens",
  {
    jti: text("jti").primaryKey(),
    userId: integer("user_id").notNull(),
    revokedAt: timestamp("revoked_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (t) => ({
    expiresAtIdx: index("revoked_refresh_tokens_expires_at_idx").on(t.expiresAt),
    userIdIdx: index("revoked_refresh_tokens_user_id_idx").on(t.userId),
  }),
);

export const systemConfigTable = pgTable("system_config", {
  key: text("key").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const approvalWorkflowsTable = pgTable(
  "approval_workflows",
  {
    id: serial("id").primaryKey(),
    moduleId: text("module_id").notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    steps: jsonb("steps").notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
    version: integer("version").notNull().default(1),
    definitionHash: text("definition_hash"),
    workflowState: text("workflow_state").default("published"),
  },
  (t) => [
    // For WorkflowsService.getForModule — lookup by (moduleId, isActive=true).
    index("idx_aw_module_active").on(t.moduleId, t.isActive),
  ],
);

export const formulasTable = pgTable("formulas", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  nameLao: text("name_lao").notNull(),
  nameEn: text("name_en").default(""),
  formula: text("formula").notNull(),
  variables: jsonb("variables").notNull().default([]),
  moduleId: text("module_id").notNull().default("quota_permit"),
  description: text("description").default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const masterDataTable = pgTable("master_data", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(),
  code: text("code").notNull(),
  nameLao: text("name_lao").notNull(),
  nameEn: text("name_en").default(""),
  data: jsonb("data"),
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const quickLoginUsersTable = pgTable("quick_login_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  role: text("role").notNull().default(""),
  profileImage: text("profile_image"),
  passwordEncrypted: text("password_encrypted"),
  pin: text("pin"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const rolePermissionsTable = pgTable("role_permissions", {
  id: serial("id").primaryKey(),
  roleName: text("role_name").notNull().unique(),
  displayNameLao: text("display_name_lao").notNull(),
  displayNameEn: text("display_name_en").default(""),
  moduleAccess: jsonb("module_access").notNull().default([]),
  menuAccess: jsonb("menu_access").notNull().default([]),
  // Additive Workflow v2 granular-permission layer (Task 0.3) — array of
  // granted permission keys; sits ALONGSIDE menu_access (which still drives the
  // sidebar). Also self-healed in lib/workflow-permissions-schema.ts.
  permissionKeys: jsonb("permission_keys").notNull().default([]),
  isSystem: boolean("is_system").notNull().default(false),
  // Hex colour (e.g. "#4f46e5") shown on the role's card and on every user's
  // role chip across Access Control + the Users tab. Null → callers fall back
  // to their own index-based palette color.
  color: text("color"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
