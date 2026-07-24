import { pool } from "../../db";

/**
 * Flow 05 (Task 8.3) — durable, scoped orange/red alert incidents.
 *
 * Repeated observations of the SAME condition collapse into ONE incident by its
 * deterministic dedupe key (see incidentDedupeKey) rather than spamming new rows;
 * every observation is still recorded as an append-only event. Raising an
 * incident NEVER auto-issues a legal hold — it is evidence for authorized review.
 * Lifecycle transitions (acknowledge/resolve/dismiss) are optimistically locked.
 */

export type IncidentSeverity = "orange" | "red";
export type IncidentAction = "acknowledge" | "resolve" | "dismiss";

const ACTION_TARGET: Record<IncidentAction, string> = {
  acknowledge: "acknowledged",
  resolve: "resolved",
  dismiss: "dismissed",
};
const OPEN_STATES = new Set(["open", "acknowledged"]);

export class IncidentError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface RaiseIncidentInput {
  dedupeKey: string;
  severity: IncidentSeverity;
  ruleKey?: string | null;
  ruleVersion?: number | null;
  companyId?: number | null;
  concessionProjectId?: number | null;
  manifestId?: string | null;
  observedAt?: Date | string | null;
  evidence?: Record<string, unknown>;
}

export interface RaiseIncidentResult {
  incidentId: string;
  status: string;
  created: boolean;
}

async function appendEvent(
  incidentId: string,
  eventType: string,
  actor: { id?: number | null; role?: string | null },
  payload?: Record<string, unknown>,
): Promise<void> {
  await pool.query(
    `INSERT INTO monitoring_alert_events (incident_id, event_type, actor_user_id, actor_role, payload)
     VALUES ($1,$2,$3,$4,$5::jsonb)`,
    [incidentId, eventType, actor.id ?? null, actor.role ?? null, payload ? JSON.stringify(payload) : null],
  );
}

/**
 * Raise (or fold into) an incident. First observation creates it + an 'opened'
 * event; a repeat observation of a still-open incident bumps last_observed_at and
 * appends an 'observed' event WITHOUT creating a new incident. A dedupe key whose
 * incident was already resolved/dismissed opens a FRESH incident (the condition
 * recurred) — handled by only reviving open states.
 */
export async function raiseIncident(input: RaiseIncidentInput): Promise<RaiseIncidentResult> {
  if (!input.dedupeKey) throw new IncidentError(422, "VALIDATION_ERROR", "dedupeKey required");
  const observedAt = input.observedAt ? new Date(input.observedAt).toISOString() : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Is there a still-open incident for this key?
    const openRes = await client.query(
      `SELECT id, status FROM monitoring_alert_incidents
        WHERE dedupe_key=$1 AND status IN ('open','acknowledged')
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [input.dedupeKey],
    );
    if (openRes.rows[0]) {
      const id = String(openRes.rows[0].id);
      await client.query(
        `UPDATE monitoring_alert_incidents
            SET last_observed_at=GREATEST(COALESCE(last_observed_at, $2::timestamptz), COALESCE($2::timestamptz, last_observed_at)),
                version=version+1, updated_at=now()
          WHERE id=$1`,
        [id, observedAt],
      );
      await appendEvent(id, "observed", { role: "system" }, input.evidence);
      await client.query("COMMIT");
      return { incidentId: id, status: String(openRes.rows[0].status), created: false };
    }

    // No open incident — open a fresh one under the stable base key. The partial
    // unique (one OPEN per dedupe_key) guards a concurrent open; a recurrence AFTER
    // resolve/dismiss is allowed because those rows left the open set.
    const ins = await client.query(
      `INSERT INTO monitoring_alert_incidents
         (dedupe_key, rule_key, rule_version, severity, company_id, concession_project_id,
          manifest_id, status, first_observed_at, last_observed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'open',$8::timestamptz,$8::timestamptz)
       ON CONFLICT (dedupe_key) WHERE status IN ('open','acknowledged') DO NOTHING
       RETURNING id`,
      [
        input.dedupeKey,
        input.ruleKey ?? null,
        input.ruleVersion ?? null,
        input.severity,
        input.companyId ?? null,
        input.concessionProjectId ?? null,
        input.manifestId ?? null,
        observedAt,
      ],
    );
    if (!ins.rows[0]) {
      // Raced with another writer on the same fresh key — fold into theirs.
      await client.query("ROLLBACK");
      return raiseIncident(input);
    }
    const id = String(ins.rows[0].id);
    await appendEvent(id, "opened", { role: "system" }, input.evidence);
    await client.query("COMMIT");
    return { incidentId: id, status: "open", created: true };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Acknowledge / resolve / dismiss — optimistic-locked, append-only history. */
export async function transitionIncident(
  incidentId: string,
  action: IncidentAction,
  actor: { id?: number | null; role?: string | null },
  expectedVersion?: number,
): Promise<{ incidentId: string; status: string }> {
  const target = ACTION_TARGET[action];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query(
      `SELECT id, status, version FROM monitoring_alert_incidents WHERE id=$1 FOR UPDATE`,
      [incidentId],
    );
    const inc = res.rows[0];
    if (!inc) throw new IncidentError(404, "INCIDENT_NOT_FOUND", "incident not found");
    if (!OPEN_STATES.has(String(inc.status))) {
      throw new IncidentError(409, "INCIDENT_TERMINAL", `cannot ${action} from '${inc.status}'`);
    }
    if (expectedVersion != null && Number(inc.version) !== Number(expectedVersion)) {
      throw new IncidentError(409, "STALE_VERSION", "incident was modified");
    }
    // acknowledge only from open; resolve/dismiss from open or acknowledged.
    if (action === "acknowledge" && inc.status !== "open") {
      throw new IncidentError(409, "INCIDENT_TERMINAL", "already acknowledged");
    }
    await client.query(
      `UPDATE monitoring_alert_incidents SET status=$2, version=version+1, updated_at=now() WHERE id=$1`,
      [incidentId, target],
    );
    await appendEvent(incidentId, action, actor);
    await client.query("COMMIT");
    return { incidentId, status: target };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
