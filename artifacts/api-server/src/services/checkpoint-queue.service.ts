import type { Pool, PoolClient } from "pg";
import { pool } from "../db";
import {
  QUOTA_COUNTING_BOOKING_STATUSES,
  computeRemainingSlots,
} from "../lib/checkpoint-booking";

type Queryable = Pick<Pool | PoolClient, "query">;

export class CheckpointCapacityError extends Error {
  code = "CHECKPOINT_CAPACITY_FULL";
  status = 409;

  constructor(
    public details: {
      checkpointId: string;
      serviceDate: string;
      capacity: number;
      bookedCount: number;
      remainingSlots: number;
      requestedSlots: number;
    },
  ) {
    super(
      `Checkpoint quota is full for ${details.serviceDate} (${details.remainingSlots}/${details.capacity} remaining)`,
    );
  }
}

export function buildCheckpointQueueLockKey(
  checkpointId: string,
  serviceDate: string,
): string {
  return `checkpoint_queue:${checkpointId}:${serviceDate}`;
}

export async function lockCheckpointQueueDate(
  client: Queryable,
  checkpointId: string,
  serviceDate: string,
) {
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
    buildCheckpointQueueLockKey(checkpointId, serviceDate),
  ]);
}

export async function getCheckpointCapacity(
  client: Queryable,
  checkpointId: string,
  serviceDate: string,
): Promise<number> {
  const { rows } = await client.query(
    `SELECT COALESCE(cdc.capacity, tc.daily_capacity, 30) AS capacity
       FROM transport_checkpoints tc
       LEFT JOIN checkpoint_daily_capacities cdc
         ON cdc.checkpoint_id = tc.id
        AND cdc.service_date = $2::date
      WHERE tc.id = $1
      LIMIT 1`,
    [checkpointId, serviceDate],
  );
  return Number(rows[0]?.capacity ?? 30);
}

export async function getCheckpointBookedCount(
  client: Queryable,
  checkpointId: string,
  serviceDate: string,
  excludeManifestIds: string[] = [],
): Promise<number> {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int AS booked_count
       FROM transport_manifests
      WHERE checkpoint_id = $1
        AND checkpoint_booking_date = $2::date
        AND lower(COALESCE(checkpoint_booking_status, 'booked')) = ANY($3::text[])
        AND lower(COALESCE(status, '')) NOT IN ('cancelled', 'rejected', 'flagged')
        AND (cardinality($4::text[]) = 0 OR id <> ALL($4::text[]))`,
    [
      checkpointId,
      serviceDate,
      QUOTA_COUNTING_BOOKING_STATUSES,
      excludeManifestIds,
    ],
  );
  return Number(rows[0]?.booked_count ?? 0);
}

export async function assertCheckpointCapacity(params: {
  client: Queryable;
  checkpointId: string;
  serviceDate: string;
  requestedSlots: number;
  excludeManifestIds?: string[];
}) {
  await lockCheckpointQueueDate(
    params.client,
    params.checkpointId,
    params.serviceDate,
  );
  const capacity = await getCheckpointCapacity(
    params.client,
    params.checkpointId,
    params.serviceDate,
  );
  const bookedCount = await getCheckpointBookedCount(
    params.client,
    params.checkpointId,
    params.serviceDate,
    params.excludeManifestIds ?? [],
  );
  const remainingSlots = computeRemainingSlots({ capacity, bookedCount });

  if (params.requestedSlots > remainingSlots) {
    throw new CheckpointCapacityError({
      checkpointId: params.checkpointId,
      serviceDate: params.serviceDate,
      capacity,
      bookedCount,
      remainingSlots,
      requestedSlots: params.requestedSlots,
    });
  }
}

export async function listCheckpointQueue(params: {
  checkpointId: string;
  serviceDate: string;
}) {
  const capacity = await getCheckpointCapacity(
    pool,
    params.checkpointId,
    params.serviceDate,
  );
  const bookedCount = await getCheckpointBookedCount(
    pool,
    params.checkpointId,
    params.serviceDate,
  );
  const remainingSlots = computeRemainingSlots({ capacity, bookedCount });
  const { rows } = await pool.query(
    `SELECT *
       FROM transport_manifests
      WHERE checkpoint_id = $1
        AND checkpoint_booking_date = $2::date
      ORDER BY expected_checkpoint_at ASC NULLS LAST, created_at ASC NULLS LAST, id ASC`,
    [params.checkpointId, params.serviceDate],
  );

  return {
    checkpointId: params.checkpointId,
    serviceDate: params.serviceDate,
    capacity,
    bookedCount,
    remainingSlots,
    manifests: rows,
  };
}

export async function recordCheckpointQueueEvent(
  client: Queryable,
  input: {
    manifestId: string;
    checkpointId: string;
    companyVehicleId?: number | null;
    eventType: string;
    fromServiceDate?: string | null;
    toServiceDate?: string | null;
    fromExpectedCheckpointAt?: string | null;
    toExpectedCheckpointAt?: string | null;
    reason?: string | null;
    createdBy?: string | null;
  },
) {
  await client.query(
    `INSERT INTO checkpoint_queue_events
       (manifest_id, checkpoint_id, company_vehicle_id, event_type,
        from_service_date, to_service_date,
        from_expected_checkpoint_at, to_expected_checkpoint_at,
        reason, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      input.manifestId,
      input.checkpointId,
      input.companyVehicleId ?? null,
      input.eventType,
      input.fromServiceDate ?? null,
      input.toServiceDate ?? null,
      input.fromExpectedCheckpointAt ?? null,
      input.toExpectedCheckpointAt ?? null,
      input.reason ?? null,
      input.createdBy ?? null,
    ],
  );
}
