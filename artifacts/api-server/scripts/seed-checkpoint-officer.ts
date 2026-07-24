import crypto from "node:crypto";
import { pool } from "../src/db";
import { hashPassword } from "../src/lib/auth";
import { ensureCheckpointInspectionSchema } from "../src/lib/checkpoint-inspection-schema";
import {
  CHECKPOINT_OFFICER_ROLE,
  DEFAULT_CHECKPOINT_TEMPLATE,
} from "../src/lib/checkpoint-inspection";

const DEFAULT_EMAIL = "checkpoint.officer@mts.gov.la";
const DEFAULT_CHECKPOINT_CODE =
  process.env.MTS_DEFAULT_CHECKPOINT_CODE?.trim() || "R2C50";
const MENU_ACCESS = [
  "/checkpoint-duties",
  "/transport-manifest",
  "/notifications",
  "/profile",
];
const MODULE_ACCESS = [
  "checkpoint",
  "transport_manifest_read",
  "checkpoint_inspection_submit",
  "notifications",
  "profile",
];

function resolvePassword(): { password: string; generated: boolean } {
  const configured = process.env.MTS_DEFAULT_CHECKPOINT_PASSWORD?.trim();
  if (configured) return { password: configured, generated: false };
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MTS_DEFAULT_CHECKPOINT_PASSWORD is required in production",
    );
  }
  return {
    password: crypto.randomBytes(18).toString("base64url"),
    generated: true,
  };
}

async function main() {
  await ensureCheckpointInspectionSchema();
  const { password, generated } = resolvePassword();
  const passwordHash = hashPassword(password);
  const shouldOverwritePassword = !generated;

  await pool.query(
    `INSERT INTO role_permissions
       (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system)
     VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,true)
     ON CONFLICT (role_name) DO UPDATE SET
       display_name_lao = EXCLUDED.display_name_lao,
       display_name_en = EXCLUDED.display_name_en,
       module_access = EXCLUDED.module_access,
       menu_access = EXCLUDED.menu_access,
       is_system = true,
       updated_at = NOW()`,
    [
      CHECKPOINT_OFFICER_ROLE,
      "ເຈົ້າໜ້າທີ່ດ່ານ",
      "Checkpoint Officer",
      JSON.stringify(MODULE_ACCESS),
      JSON.stringify(MENU_ACCESS),
    ],
  );

  await pool.query(
    `INSERT INTO system_users
       (name, email, role, department, category, status, approval_status,
        user_menu_access, password_hash, registered_at, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,NOW(),NOW())
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       role = EXCLUDED.role,
       department = EXCLUDED.department,
       category = EXCLUDED.category,
       status = 'active',
       approval_status = 'approved',
       user_menu_access = EXCLUDED.user_menu_access,
       password_hash = CASE
         WHEN $11::boolean THEN EXCLUDED.password_hash
         ELSE COALESCE(system_users.password_hash, EXCLUDED.password_hash)
       END,
       updated_at = NOW()`,
    [
      "Default Checkpoint Officer",
      DEFAULT_EMAIL,
      CHECKPOINT_OFFICER_ROLE,
      DEFAULT_CHECKPOINT_CODE,
      "checkpoint",
      "active",
      "approved",
      JSON.stringify(MENU_ACCESS),
      passwordHash,
      new Date().toISOString().slice(0, 10),
      shouldOverwritePassword,
    ],
  );

  await pool.query(
    `INSERT INTO checkpoint_checklist_templates
       (id, name_lao, name_en, version, checkpoint_code, is_active, is_default, items)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
     ON CONFLICT (id) DO UPDATE SET
       name_lao = EXCLUDED.name_lao,
       name_en = EXCLUDED.name_en,
       is_active = true,
       is_default = true,
       updated_at = NOW()`,
    [
      DEFAULT_CHECKPOINT_TEMPLATE.id,
      DEFAULT_CHECKPOINT_TEMPLATE.nameLao,
      DEFAULT_CHECKPOINT_TEMPLATE.nameEn,
      DEFAULT_CHECKPOINT_TEMPLATE.version,
      DEFAULT_CHECKPOINT_TEMPLATE.checkpointCode,
      DEFAULT_CHECKPOINT_TEMPLATE.isActive,
      DEFAULT_CHECKPOINT_TEMPLATE.isDefault,
      JSON.stringify(DEFAULT_CHECKPOINT_TEMPLATE.items),
    ],
  );

  console.log("Checkpoint officer seed complete");
  console.log(`Role: ${CHECKPOINT_OFFICER_ROLE}`);
  console.log(`User: ${DEFAULT_EMAIL}`);
  console.log(`Checkpoint code: ${DEFAULT_CHECKPOINT_CODE}`);
  if (generated) {
    console.log(`Generated dev password: ${password}`);
  } else {
    console.log("Password source: MTS_DEFAULT_CHECKPOINT_PASSWORD");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
