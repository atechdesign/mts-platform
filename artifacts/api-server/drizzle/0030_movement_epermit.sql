-- 0030_movement_epermit.sql
-- Flow 03 — Phase 5 / Task 5.4 (shared 5.4/6.4 issuer): the movement E-Permit
-- target table. Additive; mirrors the boot self-heal in src/lib/flow03-schema.ts.
-- Issuance sets the movement case's legal lane `epermit_issued` and NEVER the
-- physical lane `in_transit` (issued ≠ departed). One permit per movement case.

CREATE TABLE IF NOT EXISTS movement_epermits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_case_id uuid NOT NULL UNIQUE,
  document_number text UNIQUE,
  status text NOT NULL DEFAULT 'issued',      -- issued | revoked | suspended | expired
  signer_user_id integer,
  signer_name text,
  signer_role text,
  signature_image text,
  stamp_image text,
  payload jsonb,
  document_hash text,
  verification_token_hash text,
  issued_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text
);

CREATE INDEX IF NOT EXISTS idx_mep_status ON movement_epermits (status);
