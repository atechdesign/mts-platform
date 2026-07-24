-- Task 5.4 — durable resource-payment→OBL issuer.
-- Additive signer-snapshot columns on the Task 5.1 obligation_certificates table
-- so the OBL certificate carries the same immutable signer snapshot as
-- movement_epermits (signer_role) and a public verification token hash. Idempotent.
-- NOTE: 0031 here is the OBL slice of Task 5.4; the Phase 6 transport_movement
-- migration shifts to the next free number accordingly.
ALTER TABLE obligation_certificates
  ADD COLUMN IF NOT EXISTS signer_role text,
  ADD COLUMN IF NOT EXISTS verification_token_hash text;
