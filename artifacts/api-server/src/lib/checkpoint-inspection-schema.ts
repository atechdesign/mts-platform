import { hasDatabase, pool } from "../db";
import { DEFAULT_CHECKPOINT_TEMPLATE } from "./checkpoint-inspection";
import { logger } from "./logger";

let ready: Promise<void> | null = null;

async function run(label: string, sql: string, params: unknown[] = []) {
  try {
    await pool.query(sql, params);
  } catch (err) {
    logger.warn({ err }, `[checkpoint-inspection-schema] ${label} failed`);
  }
}

export function ensureCheckpointInspectionSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    await run("pgcrypto extension", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await run(
      "templates table",
      `CREATE TABLE IF NOT EXISTS checkpoint_checklist_templates (
         id text PRIMARY KEY,
         name_lao text NOT NULL,
         name_en text DEFAULT '',
         version integer NOT NULL DEFAULT 1,
         checkpoint_code text,
         is_active boolean NOT NULL DEFAULT true,
         is_default boolean NOT NULL DEFAULT false,
         items jsonb NOT NULL DEFAULT '[]'::jsonb,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now(),
         deleted_at timestamptz,
         created_by_user_id integer,
         updated_by_user_id integer
       )`,
    );

    await run(
      "inspections table",
      `CREATE TABLE IF NOT EXISTS checkpoint_inspections (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         manifest_id text NOT NULL,
         checklist_template_id text,
         checklist_template_version integer,
         checkpoint_code text,
         checkpoint_name text,
         officer_user_id integer,
         officer_name text,
         plate_expected text,
         plate_seen text,
         declared_weight numeric,
         actual_weight numeric,
         result text NOT NULL,
         notes text,
         evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
         manifest_snapshot jsonb NOT NULL,
         document_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
         inspected_at timestamptz NOT NULL DEFAULT now(),
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
    );

    await run(
      "inspection items table",
      `CREATE TABLE IF NOT EXISTS checkpoint_inspection_items (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         inspection_id uuid NOT NULL REFERENCES checkpoint_inspections(id) ON DELETE CASCADE,
         item_key text NOT NULL,
         label_lao text NOT NULL,
         label_en text,
         input_type text NOT NULL,
         result text NOT NULL,
         value jsonb,
         notes text,
         blocks_clearance_on_fail boolean NOT NULL DEFAULT false,
         display_order integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
    );

    await run(
      "indexes",
      `CREATE INDEX IF NOT EXISTS idx_checkpoint_templates_active
         ON checkpoint_checklist_templates(is_active, is_default, version)
         WHERE deleted_at IS NULL;
       CREATE INDEX IF NOT EXISTS idx_checkpoint_templates_checkpoint
         ON checkpoint_checklist_templates(checkpoint_code)
         WHERE deleted_at IS NULL;
       CREATE INDEX IF NOT EXISTS idx_checkpoint_inspections_manifest
         ON checkpoint_inspections(manifest_id, inspected_at DESC);
       CREATE INDEX IF NOT EXISTS idx_checkpoint_inspections_checkpoint
         ON checkpoint_inspections(checkpoint_code, inspected_at DESC);
       CREATE INDEX IF NOT EXISTS idx_checkpoint_inspection_items_inspection
         ON checkpoint_inspection_items(inspection_id, display_order);`,
    );

    await run(
      "default template",
      `INSERT INTO checkpoint_checklist_templates
         (id, name_lao, name_en, version, checkpoint_code, is_active, is_default, items)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         name_lao = EXCLUDED.name_lao,
         name_en = EXCLUDED.name_en,
         version = GREATEST(checkpoint_checklist_templates.version, EXCLUDED.version),
         is_active = true,
         is_default = true,
         items = CASE
           WHEN jsonb_array_length(COALESCE(checkpoint_checklist_templates.items, '[]'::jsonb)) = 0
             THEN EXCLUDED.items
           ELSE checkpoint_checklist_templates.items
         END,
         updated_at = now()`,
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

    logger.info("[checkpoint-inspection-schema] schema ensured");
  })().catch((err) => {
    ready = null;
    logger.warn(
      { err },
      "[checkpoint-inspection-schema] ensureCheckpointInspectionSchema failed",
    );
  });
  return ready;
}
