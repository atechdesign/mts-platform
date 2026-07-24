import type { Pool, PoolClient } from "pg";
import { pool } from "../db";

type Queryable = Pick<Pool | PoolClient, "query">;

/**
 * Effective document signing authority (ADR 0006 E3 / Task 1.4). Resolves the
 * single active signer for a scope at a point in time and enforces
 * non-overlapping effective ranges per scope at the service layer (the
 * PostgreSQL btree_gist EXCLUDE constraint is a later hardening step).
 */

export interface ResolvedSigner {
  signerUserId: number;
  name: string;
  role: string;
  signatureImage: string;
  stampImage: string;
}

export class SigningAuthorityOverlapError extends Error {
  code = "SIGNING_AUTHORITY_OVERLAP";
  status = 409;
  constructor() {
    super("An overlapping active signing authority already exists for this scope");
  }
}

export class SigningAuthorityPreflightError extends Error {
  code: string;
  status = 422;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * The one active signer for `scope` covering `at`. Returns null when there is no
 * authority OR the signer has not enrolled BOTH a signature and a stamp — an
 * unsigned certificate is never issued.
 */
export async function resolveActiveSigner(
  runner: Queryable,
  scope: string,
  at: Date,
): Promise<ResolvedSigner | null> {
  const res = await runner.query(
    `SELECT a.signer_user_id, u.name, u.role, u.signature_image, u.stamp_image
       FROM document_signing_authorities a
       JOIN system_users u ON u.id = a.signer_user_id
      WHERE a.scope = $1 AND a.active = true
        AND a.valid_from <= $2::timestamptz
        AND (a.valid_to IS NULL OR a.valid_to > $2::timestamptz)
      ORDER BY a.valid_from DESC
      LIMIT 1`,
    [scope, at.toISOString()],
  );
  const row = res.rows[0];
  if (!row || !row.signature_image || !row.stamp_image) return null;
  return {
    signerUserId: row.signer_user_id as number,
    name: String(row.name ?? ""),
    role: String(row.role ?? ""),
    signatureImage: String(row.signature_image),
    stampImage: String(row.stamp_image),
  };
}

export interface CreateSigningAuthorityInput {
  scope: string;
  signerUserId: number;
  validFrom: Date;
  validTo?: Date | null;
  createdBy?: string | null;
}

/** Create a signing authority, rejecting any overlap with an existing active one. */
export async function createSigningAuthority(
  input: CreateSigningAuthorityInput,
): Promise<{ id: string }> {
  await assertSigningAuthorityPreflight(input);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const overlap = await client.query(
      `SELECT 1 FROM document_signing_authorities
        WHERE scope=$1 AND active=true
          AND tstzrange(valid_from, valid_to, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
        FOR UPDATE`,
      [
        input.scope,
        input.validFrom.toISOString(),
        input.validTo ? input.validTo.toISOString() : null,
      ],
    );
    if (overlap.rows.length > 0) {
      await client.query("ROLLBACK");
      throw new SigningAuthorityOverlapError();
    }
    const ins = await client.query(
      `INSERT INTO document_signing_authorities
         (scope, signer_user_id, valid_from, valid_to, active, created_by)
       VALUES ($1,$2,$3::timestamptz,$4::timestamptz,true,$5)
       RETURNING id`,
      [
        input.scope,
        input.signerUserId,
        input.validFrom.toISOString(),
        input.validTo ? input.validTo.toISOString() : null,
        input.createdBy ?? null,
      ],
    );
    await client.query("COMMIT");
    return { id: ins.rows[0].id as string };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function assertSigningAuthorityPreflight(
  input: CreateSigningAuthorityInput,
): Promise<void> {
  if (input.scope !== "annual_plan_certificate") return;
  const signer = await pool.query(
    `SELECT role, signature_image, stamp_image
       FROM system_users
      WHERE id = $1
      LIMIT 1`,
    [input.signerUserId],
  );
  const row = signer.rows[0];
  if (!row) {
    throw new SigningAuthorityPreflightError(
      "SIGNING_AUTHORITY_SIGNER_INVALID",
      "Signer user not found",
    );
  }
  if (!String(row.role ?? "").toLowerCase().includes("minister")) {
    throw new SigningAuthorityPreflightError(
      "ANNUAL_PLAN_SIGNER_MUST_BE_MINISTER",
      "Annual Plan certificate signer must be a minister user",
    );
  }
  if (!row.signature_image || !row.stamp_image) {
    throw new SigningAuthorityPreflightError(
      "SIGNING_AUTHORITY_SIGNATURE_STAMP_REQUIRED",
      "Signer must have both signature_image and stamp_image before becoming active",
    );
  }
}

export async function listSigningAuthorities(scope?: string): Promise<
  Array<{ id: string; scope: string; signerUserId: number; validFrom: string; validTo: string | null; active: boolean }>
> {
  const res = scope
    ? await pool.query(
        `SELECT id, scope, signer_user_id, valid_from, valid_to, active
           FROM document_signing_authorities WHERE scope=$1 ORDER BY valid_from DESC`,
        [scope],
      )
    : await pool.query(
        `SELECT id, scope, signer_user_id, valid_from, valid_to, active
           FROM document_signing_authorities ORDER BY scope, valid_from DESC`,
      );
  return res.rows.map((r) => ({
    id: r.id,
    scope: r.scope,
    signerUserId: r.signer_user_id,
    validFrom: r.valid_from,
    validTo: r.valid_to,
    active: r.active,
  }));
}
