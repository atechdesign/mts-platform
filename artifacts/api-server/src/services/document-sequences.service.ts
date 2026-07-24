import type { Pool, PoolClient } from "pg";
import { pool } from "../db";

type Queryable = Pick<Pool | PoolClient, "query">;

/**
 * Concurrency-safe per-(docType, year) counter allocation (Phase 0 / Task 0.2).
 *
 * Backs sequential official document numbering (annual plan certificate, sales
 * declaration, OBL, E-Permit, …). The upsert-increment is atomic: `ON CONFLICT
 * DO UPDATE` takes a row lock so two concurrent allocations for the same
 * (docType, year) can never return the same counter. Pass `client` to allocate
 * inside the issuing transaction so a rolled-back issuance also rolls back the
 * number (no gaps from failed issuance within the same txn).
 */
export async function allocateDocumentNumber(
  docType: string,
  year: number,
  client?: Queryable,
): Promise<number> {
  const runner: Queryable = client ?? pool;
  const res = await runner.query(
    `INSERT INTO document_sequences (doc_type, year, counter)
     VALUES ($1, $2, 1)
     ON CONFLICT (doc_type, year)
     DO UPDATE SET counter = document_sequences.counter + 1, updated_at = now()
     RETURNING counter`,
    [docType, year],
  );
  return res.rows[0].counter as number;
}
