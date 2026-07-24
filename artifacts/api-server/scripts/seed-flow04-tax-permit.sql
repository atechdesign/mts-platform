-- ============================================================================
-- Flow 04 DIRECT-permit tax + E-Permit enablement — DEV/DEMO SEED (Phase 7 UX).
-- Run ONLY against a local dev DB (mts_db :5432). NEVER prod / :5555.
--   /opt/homebrew/opt/postgresql@18/bin/psql \
--     "postgresql://postgres:1234@localhost:5432/mts_db" -f scripts/seed-flow04-tax-permit.sql
-- Idempotent. Enables the company post-acceptance path: gov accept (direct_permit)
-- → assess transport-authorization tax → dev-confirm paid → shared E-Permit issued.
--
-- ⚠️ Also requires MTS_ALLOW_DEV_PAYMENT_CONFIRM=true (+ NODE_ENV != production) in
--    the API env for POST /:id/tax/dev-confirm to be reachable — set that separately.
-- ============================================================================

-- ON_ERROR_STOP makes psql HALT on the guard's RAISE (without it, psql prints the
-- error but keeps running the INSERTs — a false-safe). BEGIN/COMMIT makes the whole
-- seed one transaction, so the guard aborts it before anything is written.
\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF current_database() NOT IN ('mts_db') THEN
    RAISE EXCEPTION 'seed-flow04-tax-permit: refusing to run outside the mts_db dev DB (current=%)', current_database();
  END IF;
END $$;

-- ── Feature flags: read + write (merge-safe; already on from the earlier seed) ──
INSERT INTO system_config (key, data)
VALUES ('workflow_feature_flags',
        '{"transport_scenario_v2_read_enabled":{"enabled":true},"transport_scenario_v2_write_enabled":{"enabled":true}}'::jsonb)
ON CONFLICT (key) DO UPDATE
  SET data = system_config.data || EXCLUDED.data, updated_at = now();

-- ── Published transport_authorization_tax formula (versioned formula plane) ──
-- assessTransportTax resolves the effective published version; without it →
-- 422 CONFIG_MISSING. `quantity * 5` LAK keeps the demo amount legible.
INSERT INTO workflow_formula_versions
  (module_key, version, expression, variables, currency, unit, status, content_hash, effective_from, effective_to)
VALUES
  ('transport_authorization_tax', 1, 'quantity * 5', '[{"name":"quantity"}]'::jsonb,
   'LAK', 'kg', 'published', 'seed-transport-tax-v1', now() - interval '1 hour', NULL)
ON CONFLICT (module_key, version) DO UPDATE
  SET expression = EXCLUDED.expression, variables = EXCLUDED.variables, currency = EXCLUDED.currency,
      status = 'published', effective_from = EXCLUDED.effective_from, effective_to = NULL, updated_at = now();

-- ── movement_epermit signer: a dedicated signer user (with sig+stamp images) + an
--    active signing authority. ensureMovementEPermit refuses to issue unsigned
--    (resolveActiveSigner needs BOTH images non-null), so without this the permit
--    outbox job stays retrying (`no_signer`). Placeholder images are fine in dev.
INSERT INTO system_users
  (name, email, role, status, category, approval_status, permission_keys, signature_image, stamp_image)
VALUES
  ('Movement E-Permit Signer', 'movement-signer@mts.test', 'revenue_director', 'active', 'government', 'approved',
   '[]'::jsonb, 'SIG-PLACEHOLDER', 'STAMP-PLACEHOLDER')
ON CONFLICT (email) DO UPDATE
  SET signature_image = 'SIG-PLACEHOLDER', stamp_image = 'STAMP-PLACEHOLDER',
      status = 'active', approval_status = 'approved', updated_at = now();

-- One active authority for scope movement_epermit (add only if none active yet).
INSERT INTO document_signing_authorities (id, scope, signer_user_id, valid_from, valid_to, active, created_at, updated_at)
SELECT gen_random_uuid(), 'movement_epermit', u.id, now() - interval '1 hour', NULL, true, now(), now()
  FROM system_users u
 WHERE u.email = 'movement-signer@mts.test'
   AND NOT EXISTS (SELECT 1 FROM document_signing_authorities WHERE scope = 'movement_epermit' AND active = true);

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT module_key, version, status, currency, expression FROM workflow_formula_versions
  WHERE module_key = 'transport_authorization_tax';
SELECT a.scope, a.active, u.email,
       (u.signature_image IS NOT NULL) AS has_sig, (u.stamp_image IS NOT NULL) AS has_stamp
  FROM document_signing_authorities a JOIN system_users u ON u.id = a.signer_user_id
 WHERE a.scope = 'movement_epermit';

COMMIT;
