/**
 * Shared error-classification helpers for Drizzle / node-postgres failures.
 *
 * Used by route handlers that want to degrade gracefully (e.g. return an
 * empty list instead of a 500) when a table isn't migrated yet — so the
 * admin SPA can keep rendering its empty state while the DBA runs
 * `pnpm db:push`.
 */

// Postgres SQLSTATE for "undefined_table" (relation does not exist).
// https://www.postgresql.org/docs/current/errcodes-appendix.html
const UNDEFINED_TABLE = "42P01";

/**
 * Returns true when the thrown error is a Postgres "table does not exist"
 * error. Drizzle wraps the underlying pg error so we check both `.cause` and
 * the top-level shape.
 */
export function isMissingTable(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { cause?: { code?: string }; code?: string };
  return err.cause?.code === UNDEFINED_TABLE || err.code === UNDEFINED_TABLE;
}
