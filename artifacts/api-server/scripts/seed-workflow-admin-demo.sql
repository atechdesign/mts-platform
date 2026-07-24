-- ============================================================================
-- Workflow admin pages DEV/DEMO SEED.
--
-- Fixes local admin pages that are visible in the sidebar but cannot load data
-- because Workflow v2 feature flags are absent, role permission_keys are empty,
-- and the local DB has no workflow demo rows.
--
-- Run ONLY against a local dev DB on port 5432:
--   psql "postgresql://postgres:1234@localhost:5432/mts_prod_db" \
--     -f scripts/seed-workflow-admin-demo.sql
--
-- Idempotent: it only deletes rows with the workflow-admin-demo markers below.
-- After running, restart the API or wait ~30s for flag/permission caches.
-- ============================================================================

\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF current_database() NOT IN ('mts_db', 'mts_prod_db') THEN
    RAISE EXCEPTION 'seed-workflow-admin-demo: refusing database %', current_database();
  END IF;
  IF current_setting('port') <> '5432' THEN
    RAISE EXCEPTION 'seed-workflow-admin-demo: refusing non-local port %', current_setting('port');
  END IF;
END $$;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TEMP TABLE _workflow_admin_demo_users AS
SELECT DISTINCT id::integer AS user_id, role
  FROM system_users
 WHERE COALESCE(status, 'active') = 'active'
   AND (
     role IN ('super_admin', 'admin')
     OR email IN ('admin@mts.test', 'super@mts.com', 'it@mts.test')
   );

CREATE TEMP TABLE _workflow_admin_demo_actor AS
SELECT COALESCE(
  (SELECT user_id FROM _workflow_admin_demo_users u JOIN system_users s ON s.id = u.user_id WHERE s.email = 'admin@mts.test' LIMIT 1),
  (SELECT user_id FROM _workflow_admin_demo_users u JOIN system_users s ON s.id = u.user_id WHERE s.email = 'super@mts.com' LIMIT 1),
  (SELECT user_id FROM _workflow_admin_demo_users WHERE role = 'super_admin' ORDER BY user_id LIMIT 1),
  (SELECT user_id FROM _workflow_admin_demo_users ORDER BY user_id LIMIT 1)
)::integer AS user_id;

DO $$
DECLARE
  uid integer;
BEGIN
  SELECT user_id INTO uid FROM _workflow_admin_demo_actor;
  IF uid IS NULL THEN
    RAISE EXCEPTION 'seed-workflow-admin-demo: no super/admin user found';
  END IF;
END $$;

-- Feature flags: merge into any existing config, never replace unrelated flags.
INSERT INTO system_config (key, data)
VALUES (
  'workflow_feature_flags',
  '{
    "annual_plan_v2_read_enabled": {"enabled": true},
    "annual_plan_v2_write_enabled": {"enabled": true},
    "annual_plan_payment_session_enabled": {"enabled": true},
    "quality_inspection_v2_read_enabled": {"enabled": true},
    "quality_inspection_v2_write_enabled": {"enabled": true},
    "quality_inspection_offline_enabled": {"enabled": true},
    "transport_scenario_v2_read_enabled": {"enabled": true},
    "transport_scenario_v2_write_enabled": {"enabled": true},
    "monitoring_v2_read_enabled": {"enabled": true},
    "monitoring_alert_actions_enabled": {"enabled": true},
    "checkpoint_clearance_v2_read_enabled": {"enabled": true},
    "checkpoint_inspection_v2_write_enabled": {"enabled": true},
    "checkpoint_export_exit_action_enabled": {"enabled": true}
  }'::jsonb
)
ON CONFLICT (key) DO UPDATE
  SET data = system_config.data || EXCLUDED.data,
      updated_at = now();

-- Published annual-plan fee formula required before `/payment-session` can
-- mint a QR order. Dev/demo only; production should replace this through the
-- Formula Management UI with the official fee policy.
INSERT INTO workflow_formula_versions
  (module_key, version, expression, variables, currency, unit, status,
   content_hash, effective_from, effective_to, created_by, updated_by)
VALUES
  (
    'annual_plan_certificate_fee',
    1,
    'total_quantity * 100',
    '[
      {"name":"total_quantity"},
      {"name":"mineral_count"},
      {"name":"allocation_count"},
      {"name":"plan_year"}
    ]'::jsonb,
    'LAK',
    NULL,
    'published',
    encode(digest('total_quantity * 100', 'sha256'), 'hex'),
    now() - interval '1 hour',
    NULL,
    'workflow-admin-demo',
    'workflow-admin-demo'
  )
ON CONFLICT (module_key, version) DO UPDATE
  SET expression = EXCLUDED.expression,
      variables = EXCLUDED.variables,
      currency = EXCLUDED.currency,
      status = 'published',
      content_hash = EXCLUDED.content_hash,
      effective_from = EXCLUDED.effective_from,
      effective_to = NULL,
      updated_at = now(),
      updated_by = 'workflow-admin-demo';

-- Admin roles can see these menu entries in local dev, but backend workflow
-- actions are intentionally explicit. Grant the dev/demo keys without
-- overwriting existing grants.
INSERT INTO role_permissions (role_name, display_name_lao, display_name_en, permission_keys)
VALUES
  (
    'super_admin',
    'ຜູ້ດູແລລະບົບສູງສຸດ',
    'Super Admin',
    '[
      "annual_plan.review",
      "annual_plan.minister_register.read",
      "quality_inspection.review",
      "quality_inspection.execute",
      "transport_movement.review",
      "monitoring.read.own",
      "monitoring.read.national",
      "monitoring.alert.acknowledge",
      "monitoring.alert.resolve",
      "checkpoint.release.execute",
      "checkpoint.template.configure",
      "checkpoint.assignment.configure",
      "workflow.automation.retry"
    ]'::jsonb
  ),
  (
    'admin',
    'ຜູ້ບໍລິຫານ',
    'Admin',
    '[
      "annual_plan.review",
      "annual_plan.minister_register.read",
      "quality_inspection.review",
      "quality_inspection.execute",
      "transport_movement.review",
      "monitoring.read.own",
      "monitoring.read.national",
      "monitoring.alert.acknowledge",
      "monitoring.alert.resolve",
      "checkpoint.release.execute",
      "checkpoint.template.configure",
      "checkpoint.assignment.configure",
      "workflow.automation.retry"
    ]'::jsonb
  )
ON CONFLICT (role_name) DO UPDATE
  SET permission_keys = (
        SELECT jsonb_agg(DISTINCT k)
          FROM jsonb_array_elements_text(COALESCE(role_permissions.permission_keys, '[]'::jsonb) || EXCLUDED.permission_keys) k
      ),
      updated_at = now();

-- Minimal stub is harmless when the real table already exists; it only creates
-- the columns required by Flow 05/06 demo data on self-healed dev DBs.
CREATE TABLE IF NOT EXISTS transport_manifests (
  id text PRIMARY KEY,
  plate text,
  checkpoint_id text,
  declared_weight numeric,
  status text,
  company_id integer
);

-- Clear prior demo rows.
DELETE FROM workflow_events
 WHERE aggregate_id IN (
   SELECT id::text FROM annual_plan_applications WHERE created_by = 'workflow-admin-demo-annual'
   UNION
   SELECT id::text FROM quality_inspection_requests WHERE created_by IN ('workflow-admin-demo-qi-review', 'workflow-admin-demo-qi-execution')
 );
DELETE FROM annual_plan_applications WHERE created_by = 'workflow-admin-demo-annual';
DELETE FROM quality_inspection_requests WHERE created_by IN ('workflow-admin-demo-qi-review', 'workflow-admin-demo-qi-execution');
DELETE FROM sales_plan_reservations
 WHERE transport_movement_request_id IN (
   SELECT id FROM transport_movement_requests WHERE decision_input_hash = 'workflow-admin-demo-flow04'
 );
DELETE FROM transport_movement_requests WHERE decision_input_hash = 'workflow-admin-demo-flow04';
DELETE FROM transport_scenario_rules WHERE key = 'workflow_admin_demo';
DELETE FROM monitoring_alert_events
 WHERE incident_id IN (
   SELECT id FROM monitoring_alert_incidents WHERE dedupe_key LIKE 'workflow-admin-demo:%'
 );
DELETE FROM monitoring_alert_incidents WHERE dedupe_key LIKE 'workflow-admin-demo:%';
DELETE FROM checkpoint_passage_events WHERE source_event_id LIKE 'workflow-admin-demo:%';
DELETE FROM monitoring_sources WHERE device_id LIKE 'DEMO-%';
DELETE FROM checkpoint_clearance_events
 WHERE clearance_id IN (
   SELECT id FROM checkpoint_clearances WHERE manifest_id = 'TM-DEMO-ADMIN-0601'
 );
DELETE FROM checkpoint_inspections
 WHERE clearance_id IN (
   SELECT id FROM checkpoint_clearances WHERE manifest_id = 'TM-DEMO-ADMIN-0601'
 );
DELETE FROM checkpoint_clearances WHERE manifest_id = 'TM-DEMO-ADMIN-0601';

-- Flow 01: one pending annual plan review row.
WITH actor AS (
  SELECT user_id FROM _workflow_admin_demo_actor
), source_plan AS (
  SELECT id AS sales_plan_id, company_id, concession_project_id, mineral_type, unit
    FROM quota_sales
   WHERE id = 1
), app AS (
  INSERT INTO annual_plan_applications
    (company_id, concession_project_id, plan_year, current_revision_no, lock_version,
     review_status, submitted_at, submitted_by_user_id, created_by, updated_by)
  SELECT company_id, concession_project_id, 2031, 1, 0,
         'pending_review', now() - interval '1 hour', actor.user_id,
         'workflow-admin-demo-annual', 'workflow-admin-demo-annual'
    FROM source_plan, actor
  RETURNING id, company_id, concession_project_id
), draft AS (
  INSERT INTO annual_plan_drafts (application_id, payload)
  SELECT id,
         jsonb_build_object(
           'demoKey', 'workflow-admin-demo-annual',
           'fullPlan', jsonb_build_object('summary', 'Workflow admin demo annual plan'),
           'allocations', jsonb_build_array(jsonb_build_object(
             'mineral', (SELECT mineral_type FROM source_plan),
             'unit', (SELECT unit FROM source_plan),
             'periodId', '2031-H1',
             'requestedQuantity', 1250
           ))
         )
    FROM app
), rev AS (
  INSERT INTO annual_plan_revisions
    (application_id, revision_no, snapshot, change_summary, content_hash, submitted_by_user_id, submitted_at)
  SELECT app.id,
         1,
         jsonb_build_object('demoKey', 'workflow-admin-demo-annual', 'companyId', app.company_id),
         'workflow-admin-demo-annual',
         'workflow-admin-demo-annual-hash',
         actor.user_id,
         now() - interval '1 hour'
    FROM app, actor
), alloc AS (
  INSERT INTO annual_plan_allocations
    (application_id, mineral_normalized, mineral_label, unit, period_id, requested_quantity, active)
  SELECT app.id,
         lower((SELECT mineral_type FROM source_plan)),
         (SELECT mineral_type FROM source_plan),
         (SELECT unit FROM source_plan),
         '2031-H1',
         1250,
         true
    FROM app
)
INSERT INTO workflow_events
  (aggregate_type, aggregate_id, event_type, to_status, actor_type, actor_user_id, actor_role, comment, metadata)
SELECT 'annual_plan_application', app.id::text, 'submitted', 'pending_review',
       'user', actor.user_id, 'super_admin', 'workflow-admin-demo-annual',
       '{"seed":"workflow-admin-demo-annual"}'::jsonb
  FROM app, actor;

-- Flow 02: one pending review row plus one execution row assigned to the demo actor.
WITH actor AS (
  SELECT user_id FROM _workflow_admin_demo_actor
), source_plan AS (
  SELECT id AS sales_plan_id, company_id, concession_project_id, quota_plan_id, mineral_type, unit
    FROM quota_sales
   WHERE id = 1
), review_req AS (
  INSERT INTO quality_inspection_requests
    (sales_plan_id, quota_plan_id, company_id, concession_project_id, lot_number,
     period_id, requested_quantity, unit, mineral_normalized, route, transport_mode,
     checkpoint_id, destination_country, buyer, request_status, result_outcome,
     issuance_status, current_revision_no, lock_version, submitted_at,
     submitted_by_user_id, created_by, updated_by)
  SELECT sales_plan_id, quota_plan_id, company_id, concession_project_id,
         'QI-DEMO-REVIEW-001', '2031-H1', 500, unit, mineral_type,
         'LPB -> SVK', 'truck', 'CKP-EXPORT-01', 'Thailand', 'Demo buyer',
         'pending_review', 'pending', 'not_ready', 1, 0, now() - interval '45 minutes',
         actor.user_id, 'workflow-admin-demo-qi-review', 'workflow-admin-demo-qi-review'
    FROM source_plan, actor
  RETURNING id
), exec_req AS (
  INSERT INTO quality_inspection_requests
    (sales_plan_id, quota_plan_id, company_id, concession_project_id, lot_number,
     period_id, requested_quantity, unit, mineral_normalized, route, transport_mode,
     checkpoint_id, destination_country, buyer, request_status, result_outcome,
     issuance_status, current_revision_no, lock_version, submitted_at,
     submitted_by_user_id, reviewed_at, reviewed_by_user_id, created_by, updated_by)
  SELECT sales_plan_id, quota_plan_id, company_id, concession_project_id,
         'QI-DEMO-EXEC-001', '2031-H1', 300, unit, mineral_type,
         'LPB -> SVK', 'truck', 'CKP-EXPORT-01', 'Thailand', 'Demo buyer',
         'waiting_inspection', 'pending', 'not_ready', 1, 0, now() - interval '40 minutes',
         actor.user_id, now() - interval '20 minutes', actor.user_id,
         'workflow-admin-demo-qi-execution', 'workflow-admin-demo-qi-execution'
    FROM source_plan, actor
  RETURNING id
), review_rev AS (
  INSERT INTO quality_inspection_request_revisions
    (request_id, revision_no, snapshot, change_summary, content_hash, submitted_by_user_id, submitted_at)
  SELECT id, 1, '{"seed":"workflow-admin-demo-qi-review"}'::jsonb,
         'workflow-admin-demo-qi-review', 'workflow-admin-demo-qi-review-hash',
         (SELECT user_id FROM actor), now() - interval '45 minutes'
    FROM review_req
), exec_rev AS (
  INSERT INTO quality_inspection_request_revisions
    (request_id, revision_no, snapshot, change_summary, content_hash, submitted_by_user_id, submitted_at)
  SELECT id, 1, '{"seed":"workflow-admin-demo-qi-execution"}'::jsonb,
         'workflow-admin-demo-qi-execution', 'workflow-admin-demo-qi-execution-hash',
         (SELECT user_id FROM actor), now() - interval '40 minutes'
    FROM exec_req
), appt AS (
  INSERT INTO quality_inspection_appointments
    (request_id, scheduled_start, scheduled_end, location, assigned_officer_user_id, status, created_by)
  SELECT exec_req.id,
         now() + interval '2 hours',
         now() + interval '3 hours',
         'Workflow admin demo lab',
         actor.user_id,
         'confirmed',
         'workflow-admin-demo-qi-execution'
    FROM exec_req, actor
)
INSERT INTO workflow_events
  (aggregate_type, aggregate_id, event_type, to_status, actor_type, actor_user_id, actor_role, comment, metadata)
SELECT 'quality_inspection_request', id::text, 'submitted', 'pending_review',
       'user', (SELECT user_id FROM actor), 'super_admin', 'workflow-admin-demo-qi-review',
       '{"seed":"workflow-admin-demo-qi-review"}'::jsonb
  FROM review_req
UNION ALL
SELECT 'quality_inspection_request', id::text, 'accepted', 'waiting_inspection',
       'user', (SELECT user_id FROM actor), 'super_admin', 'workflow-admin-demo-qi-execution',
       '{"seed":"workflow-admin-demo-qi-execution"}'::jsonb
  FROM exec_req;

-- Add one execution inbox row for each other active local admin/super-admin
-- user. The execution inbox is officer-scoped, so this keeps Quick Login admin
-- tiles useful without weakening route authorization.
WITH source_plan AS (
  SELECT id AS sales_plan_id, company_id, concession_project_id, quota_plan_id, mineral_type, unit
    FROM quota_sales
   WHERE id = 1
), demo_users AS (
  SELECT user_id, role
    FROM _workflow_admin_demo_users
   WHERE user_id <> (SELECT user_id FROM _workflow_admin_demo_actor)
), exec_req AS (
  INSERT INTO quality_inspection_requests
    (sales_plan_id, quota_plan_id, company_id, concession_project_id, lot_number,
     period_id, requested_quantity, unit, mineral_normalized, route, transport_mode,
     checkpoint_id, destination_country, buyer, request_status, result_outcome,
     issuance_status, current_revision_no, lock_version, submitted_at,
     submitted_by_user_id, reviewed_at, reviewed_by_user_id, created_by, updated_by)
  SELECT sales_plan_id, quota_plan_id, company_id, concession_project_id,
         'QI-DEMO-EXEC-' || demo_users.user_id::text, '2031-H1', 300, unit, mineral_type,
         'LPB -> SVK', 'truck', 'CKP-EXPORT-01', 'Thailand', 'Demo buyer',
         'waiting_inspection', 'pending', 'not_ready', 1, 0, now() - interval '40 minutes',
         demo_users.user_id, now() - interval '20 minutes', demo_users.user_id,
         'workflow-admin-demo-qi-execution', 'workflow-admin-demo-qi-execution'
    FROM source_plan, demo_users
  RETURNING id, submitted_by_user_id
), exec_rev AS (
  INSERT INTO quality_inspection_request_revisions
    (request_id, revision_no, snapshot, change_summary, content_hash, submitted_by_user_id, submitted_at)
  SELECT id, 1, jsonb_build_object('seed', 'workflow-admin-demo-qi-execution', 'userId', submitted_by_user_id),
         'workflow-admin-demo-qi-execution',
         'workflow-admin-demo-qi-execution-' || submitted_by_user_id::text,
         submitted_by_user_id,
         now() - interval '40 minutes'
    FROM exec_req
), appt AS (
  INSERT INTO quality_inspection_appointments
    (request_id, scheduled_start, scheduled_end, location, assigned_officer_user_id, status, created_by)
  SELECT id,
         now() + interval '2 hours',
         now() + interval '3 hours',
         'Workflow admin demo lab',
         submitted_by_user_id,
         'confirmed',
         'workflow-admin-demo-qi-execution'
    FROM exec_req
)
INSERT INTO workflow_events
  (aggregate_type, aggregate_id, event_type, to_status, actor_type, actor_user_id, actor_role, comment, metadata)
SELECT 'quality_inspection_request', id::text, 'accepted', 'waiting_inspection',
       'user', submitted_by_user_id, 'admin', 'workflow-admin-demo-qi-execution',
       jsonb_build_object('seed', 'workflow-admin-demo-qi-execution', 'userId', submitted_by_user_id)
  FROM exec_req;

-- Flow 04: submitted movement request for the gov review inbox.
INSERT INTO transport_scenario_rules
  (key, version, priority, condition, outcome, status, effective_from, published_by_user_id, definition_hash)
SELECT 'workflow_admin_demo', 1, 10,
       '{"route":["__workflow_admin_demo_sentinel__"]}'::jsonb,
       'direct_permit', 'published', now(), user_id, 'workflow-admin-demo-flow04-hash'
  FROM _workflow_admin_demo_actor
ON CONFLICT DO NOTHING;

WITH actor AS (
  SELECT user_id FROM _workflow_admin_demo_actor
), source_plan AS (
  SELECT id AS sales_plan_id, company_id, mineral_type, unit
    FROM quota_sales
   WHERE id = 1
), ins AS (
  INSERT INTO transport_movement_requests
    (company_id, sales_plan_id, mineral, quantity, unit, origin, destination,
     destination_type, checkpoint_id, route, transport_mode, movement_date,
     status, scenario_rule_key, scenario_rule_version, scenario_outcome,
     decision_input_hash, decision_at, lock_version, created_by_user_id)
  SELECT company_id, sales_plan_id, mineral_type, 250, unit,
         'Workflow demo origin', 'Workflow demo export checkpoint',
         'export_checkpoint', 'CKP-EXPORT-01', 'DEMO-ROUTE-04', 'truck',
         now() + interval '1 day', 'submitted', 'workflow_admin_demo', 1,
         'direct_permit', 'workflow-admin-demo-flow04', now(), 0, actor.user_id
    FROM source_plan, actor
  RETURNING id, sales_plan_id
)
INSERT INTO sales_plan_reservations
  (sales_plan_id, transport_movement_request_id, quantity, status, source_type, held_at)
SELECT sales_plan_id, id, 250, 'held', 'transport_scenario', now()
  FROM ins;

-- Flow 05: monitoring source health + alert rows.
INSERT INTO monitoring_sources
  (source_type, company_id, concession_project_id, checkpoint_id, device_id, location,
   fresh_window_ms, stale_ceiling_ms, enabled, last_observed_at)
VALUES
  ('gps', 5, 5, NULL, 'DEMO-GPS-01', 'Workflow demo route', 300000, 3600000, true, now() - interval '30 seconds'),
  ('drone', 5, 5, NULL, 'DEMO-DRONE-A1', 'Workflow demo mine area', 300000, 3600000, true, now() - interval '2 minutes'),
  ('wim', 5, 5, 'CKP-EXPORT-01', 'DEMO-WIM-01', 'Workflow demo checkpoint', 300000, 3600000, true, now() - interval '20 minutes'),
  ('cctv', 5, 5, NULL, 'DEMO-CCTV-B2', 'Workflow demo CCTV', 300000, 3600000, true, NULL),
  ('production_feed', 5, 5, NULL, 'DEMO-PROD-C3', 'Workflow demo production feed', NULL, NULL, false, now());

INSERT INTO monitoring_alert_incidents
  (dedupe_key, rule_key, rule_version, severity, company_id, concession_project_id,
   manifest_id, status, first_observed_at, last_observed_at)
VALUES
  ('workflow-admin-demo:overweight_soft|CKP-EXPORT-01', 'overweight_soft', 1, 'orange', 5, 5, NULL, 'open', now() - interval '15 minutes', now() - interval '3 minutes'),
  ('workflow-admin-demo:overweight_hard|CKP-EXPORT-01', 'overweight_hard', 1, 'red', 5, 5, NULL, 'open', now() - interval '10 minutes', now() - interval '1 minute'),
  ('workflow-admin-demo:route_deviation|TM-DEMO-ADMIN-0601', 'route_deviation', 1, 'red', 5, 5, 'TM-DEMO-ADMIN-0601', 'open', now() - interval '25 minutes', now() - interval '5 minutes');

INSERT INTO monitoring_alert_events (incident_id, event_type, actor_role, payload)
SELECT id, 'opened', 'system', jsonb_build_object('seed', 'workflow-admin-demo')
  FROM monitoring_alert_incidents
 WHERE dedupe_key LIKE 'workflow-admin-demo:%';

INSERT INTO checkpoint_passage_events
  (manifest_id, checkpoint_id, device_id, plate, observed_weight_kg,
   correlation_status, source_event_id, observed_at)
VALUES
  ('TM-DEMO-ADMIN-0601', 'CKP-EXPORT-01', 'DEMO-WIM-01', 'ກຂ 1234', 42000, 'matched', 'workflow-admin-demo:evt-1', now() - interval '20 minutes'),
  (NULL, 'CKP-EXPORT-01', 'DEMO-WIM-01', 'ກຂ 5678', 51000, 'unmatched', 'workflow-admin-demo:evt-2', now() - interval '18 minutes');

-- Flow 06: checkpoint assignment + clearance queue row.
INSERT INTO transport_manifests
  (id, company_id, plate, checkpoint_id, declared_weight, status)
VALUES
  ('TM-DEMO-ADMIN-0601', 5, 'ກຂ 1234', 'CKP-EXPORT-01', 42000, 'in_transit')
ON CONFLICT (id) DO UPDATE
  SET company_id = EXCLUDED.company_id,
      plate = EXCLUDED.plate,
      checkpoint_id = EXCLUDED.checkpoint_id,
      declared_weight = EXCLUDED.declared_weight,
      status = EXCLUDED.status;

INSERT INTO checkpoint_checklist_templates
  (id, name_lao, name_en, version, checkpoint_code, is_active, is_default, items, created_by_user_id, updated_by_user_id)
SELECT 'tpl_workflow_admin_demo',
       'Workflow admin demo',
       'Workflow admin demo',
       1,
       'CKP-EXPORT-01',
       true,
       false,
       '[
         {"key":"qr_valid","labelLao":"QR","labelEn":"QR valid","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true},
         {"key":"weight_ok","labelLao":"ນ້ຳໜັກ","labelEn":"Weight OK","inputType":"pass_fail","required":true,"blocksClearanceOnFail":true}
       ]'::jsonb,
       user_id,
       user_id
  FROM _workflow_admin_demo_actor
ON CONFLICT (id) DO UPDATE
  SET is_active = true,
      checkpoint_code = EXCLUDED.checkpoint_code,
      items = EXCLUDED.items,
      updated_at = now();

INSERT INTO checkpoint_officer_assignments
  (officer_user_id, checkpoint_id, active, capability, assigned_by_user_id, reason)
SELECT users.user_id, 'CKP-EXPORT-01', true, 'inspect', actor.user_id, 'workflow-admin-demo-flow06'
  FROM _workflow_admin_demo_users users
 CROSS JOIN _workflow_admin_demo_actor actor
WHERE NOT EXISTS (
  SELECT 1
    FROM checkpoint_officer_assignments a
   WHERE a.officer_user_id = users.user_id
     AND a.checkpoint_id = 'CKP-EXPORT-01'
     AND a.active = true
);

INSERT INTO checkpoint_clearances
  (manifest_id, checkpoint_id, status, lock_version)
VALUES
  ('TM-DEMO-ADMIN-0601', 'CKP-EXPORT-01', 'awaiting_vehicle', 0);

-- Verify.
SELECT data
  FROM system_config
 WHERE key = 'workflow_feature_flags';
SELECT role_name, permission_keys
  FROM role_permissions
 WHERE role_name IN ('super_admin', 'admin')
 ORDER BY role_name;
SELECT 'annual_pending' AS metric, COUNT(*)::text AS value
  FROM annual_plan_applications
 WHERE created_by = 'workflow-admin-demo-annual'
UNION ALL
SELECT 'qi_review_pending', COUNT(*)::text
  FROM quality_inspection_requests
 WHERE created_by = 'workflow-admin-demo-qi-review'
UNION ALL
SELECT 'qi_execution_waiting', COUNT(*)::text
  FROM quality_inspection_requests
 WHERE created_by = 'workflow-admin-demo-qi-execution'
UNION ALL
SELECT 'flow04_submitted', COUNT(*)::text
  FROM transport_movement_requests
 WHERE decision_input_hash = 'workflow-admin-demo-flow04'
UNION ALL
SELECT 'flow05_sources', COUNT(*)::text
  FROM monitoring_sources
 WHERE device_id LIKE 'DEMO-%'
UNION ALL
SELECT 'flow06_clearance', COUNT(*)::text
  FROM checkpoint_clearances
 WHERE manifest_id = 'TM-DEMO-ADMIN-0601'
UNION ALL
SELECT 'flow06_assignments', COUNT(*)::text
  FROM checkpoint_officer_assignments
 WHERE checkpoint_id = 'CKP-EXPORT-01'
   AND active = true
   AND reason = 'workflow-admin-demo-flow06';

COMMIT;
