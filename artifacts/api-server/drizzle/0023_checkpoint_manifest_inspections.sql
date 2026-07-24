-- Migration 0023 — checkpoint officers inspect transport manifests.
-- Adds editable checklist templates plus immutable inspection submissions.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS checkpoint_checklist_templates (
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
);

CREATE TABLE IF NOT EXISTS checkpoint_inspections (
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
);

CREATE TABLE IF NOT EXISTS checkpoint_inspection_items (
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
);

CREATE INDEX IF NOT EXISTS idx_checkpoint_templates_active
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
  ON checkpoint_inspection_items(inspection_id, display_order);

INSERT INTO checkpoint_checklist_templates
  (id, name_lao, name_en, version, checkpoint_code, is_active, is_default, items)
VALUES (
  'transport_manifest_checkpoint_v1',
  'ແບບກວດໃບກຳກັບການຂົນສົ່ງ',
  'Transport Manifest Checkpoint Inspection',
  1,
  NULL,
  true,
  true,
  '[
    {"key":"qr_valid","labelLao":"QR ຖືກຕ້ອງ ແລະ ເປີດ Manifest ໄດ້","labelEn":"QR is valid and opens the manifest","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
    {"key":"manifest_approved","labelLao":"Manifest ຢູ່ສະຖານະອະນຸມັດ","labelEn":"Manifest is approved","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
    {"key":"plate_matches","labelLao":"ເລກທະບຽນລົດກົງກັບ Manifest","labelEn":"Vehicle plate matches the manifest","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
    {"key":"driver_matches","labelLao":"ຄົນຂັບກົງກັບເອກະສານ","labelEn":"Driver matches the document","inputType":"pass_fail","required":true,"blocksClearanceOnFail":false},
    {"key":"cargo_matches","labelLao":"ຊະນິດແຮ່ ແລະ ສິນຄ້າກົງກັນ","labelEn":"Mineral/cargo matches the manifest","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
    {"key":"weight_within_tolerance","labelLao":"ນ້ຳໜັກຢູ່ໃນຄ່າຍອມຮັບ","labelEn":"Weight is within tolerance","inputType":"number","required":true,"blocksClearanceOnFail":true,"metadata":{"tolerancePercent":3}},
    {"key":"checkpoint_route_matches","labelLao":"ເສັ້ນທາງ ຫຼື ດ່ານກວດກົງກັບ Manifest","labelEn":"Checkpoint/route matches the manifest","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
    {"key":"movement_certificate_present","labelLao":"ມີໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍທີ່ລົງນາມແລ້ວ","labelEn":"Signed movement certificate is present","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
    {"key":"tax_document_present","labelLao":"ມີເອກະສານພາສີ ຫຼື TaxRIS ທີ່ກ່ຽວຂ້ອງ","labelEn":"Related tax/TaxRIS document is present","inputType":"pass_fail","required":false,"blocksClearanceOnFail":false},
    {"key":"failure_evidence","labelLao":"ຖ້າບໍ່ຜ່ານ ຕ້ອງມີບັນທຶກ ຫຼື ຫຼັກຖານ","labelEn":"Failure requires notes or evidence","inputType":"photo","required":false,"blocksClearanceOnFail":false,"conditional":{"requiredWhenAnyFail":true}}
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  name_lao = EXCLUDED.name_lao,
  name_en = EXCLUDED.name_en,
  is_active = true,
  is_default = true,
  updated_at = now();
