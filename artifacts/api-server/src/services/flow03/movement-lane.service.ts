import type { Pool, PoolClient } from "pg";
import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";
import {
  isValidLegalTransition,
  isValidFiscalTransition,
  isValidPhysicalTransition,
  canDepart,
  MovementPhysicalStatus,
} from "../../lib/movement-status";

type Queryable = Pick<Pool | PoolClient, "query">;

/**
 * Advance a movement case's legal / fiscal / physical lanes (ADR 0006 E5, Phase
 * 5). Each advance is a validated, version-checked transition that appends an
 * event. The physical `departed` transition additionally passes through
 * {@link canDepart} so an issued E-Permit alone can never move a truck. Additive
 * — operates only on the new movement_cases table; touches no legacy Flow 03
 * behaviour. Downstream Phase-5 tasks call these as the existing flows harden.
 */

const AGG = "movement_case";

export class MovementCaseNotFoundError extends Error {
  code = "NOT_FOUND";
  status = 404;
  constructor() {
    super("Movement case not found");
  }
}
export class MovementTransitionError extends Error {
  code = "BUSINESS_RULE_VIOLATION";
  status = 422;
  constructor(message: string) {
    super(message);
  }
}
export class MovementStaleVersionError extends Error {
  code = "STALE_VERSION";
  status = 409;
  constructor() {
    super("The movement case changed since you loaded it. Refresh and retry.");
  }
}

export interface AdvanceOpts {
  expectedVersion?: number;
  calculationId?: string | null;
  permitId?: string | null;
  obligationCertificateId?: string | null;
  actorUserId?: number | null;
  actorRole?: string;
}

async function loadCase(client: Queryable, id: string): Promise<Record<string, any>> {
  const mc = (await client.query(`SELECT * FROM movement_cases WHERE id=$1 FOR UPDATE`, [id])).rows[0];
  if (!mc) throw new MovementCaseNotFoundError();
  return mc;
}

function assertVersion(mc: Record<string, any>, expectedVersion?: number): void {
  if (expectedVersion !== undefined && mc.version !== expectedVersion) throw new MovementStaleVersionError();
}

export async function advanceLegal(id: string, toStatus: string, opts: AdvanceOpts = {}): Promise<Record<string, any>> {
  return advance(id, "legal_status", toStatus, isValidLegalTransition, opts, (mc) => {
    // Backlink the artifacts as the legal lane progresses.
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (opts.calculationId !== undefined) {
      sets.push(`calculation_id=$${vals.length + 3}`);
      vals.push(opts.calculationId);
    }
    if (opts.permitId !== undefined) {
      sets.push(`permit_id=$${vals.length + 3}`);
      vals.push(opts.permitId);
    }
    if (opts.obligationCertificateId !== undefined) {
      sets.push(`obligation_certificate_id=$${vals.length + 3}`);
      vals.push(opts.obligationCertificateId);
    }
    return { sets, vals };
  });
}

export async function advanceFiscal(id: string, toStatus: string, opts: AdvanceOpts = {}): Promise<Record<string, any>> {
  return advance(id, "fiscal_status", toStatus, isValidFiscalTransition, opts);
}

export async function advancePhysical(id: string, toStatus: string, opts: AdvanceOpts = {}): Promise<Record<string, any>> {
  return advance(id, "physical_status", toStatus, isValidPhysicalTransition, opts, (mc) => {
    if (toStatus === MovementPhysicalStatus.DEPARTED && !canDepart(mc.legal_status, mc.fiscal_status)) {
      throw new MovementTransitionError(
        "Cannot depart: requires an issued E-Permit (legal) and a cleared per-truck tax (fiscal)",
      );
    }
    return { sets: [], vals: [] };
  });
}

async function advance(
  id: string,
  column: "legal_status" | "fiscal_status" | "physical_status",
  toStatus: string,
  validate: (from: string, to: string) => boolean,
  opts: AdvanceOpts,
  extra?: (mc: Record<string, any>) => { sets: string[]; vals: unknown[] },
): Promise<Record<string, any>> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mc = await loadCase(client, id);
    assertVersion(mc, opts.expectedVersion);
    const from = mc[column] as string;
    if (!validate(from, toStatus)) {
      await client.query("ROLLBACK");
      throw new MovementTransitionError(`Invalid ${column} transition ${from} → ${toStatus}`);
    }
    const { sets, vals } = extra ? extra(mc) : { sets: [], vals: [] };
    const extraSql = sets.length ? `, ${sets.join(", ")}` : "";
    await client.query(
      `UPDATE movement_cases SET ${column}=$2, version=version+1, updated_at=now(), updated_by=$${vals.length ? vals.length + 3 : 3}${extraSql}
        WHERE id=$1`,
      vals.length
        ? [id, toStatus, ...vals, actorLabel(opts)]
        : [id, toStatus, actorLabel(opts)],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: id,
        eventType: `${column.replace("_status", "")}_${toStatus}`,
        fromStatus: from,
        toStatus,
        actorType: opts.actorUserId != null ? "user" : "system",
        actorUserId: opts.actorUserId ?? null,
        actorRole: opts.actorRole,
      },
      client,
    );
    const updated = (await client.query(`SELECT * FROM movement_cases WHERE id=$1`, [id])).rows[0];
    await client.query("COMMIT");
    return updated;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function actorLabel(opts: AdvanceOpts): string {
  return opts.actorUserId != null ? `user:${opts.actorUserId}` : opts.actorRole ?? "system";
}
