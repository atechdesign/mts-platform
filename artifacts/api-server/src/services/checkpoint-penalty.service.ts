import type { Pool, PoolClient } from "pg";
import { pool } from "../db";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import {
  TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_CODE,
  TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_NAME,
  TRANSPORT_CHECKPOINT_PENALTY_LAK,
  buildCheckpointPenaltyDetail,
  buildCheckpointPenaltyPaymentRef,
  shouldFineLateArrival,
  shouldFineReschedule,
  type CheckpointPenaltyEventType,
} from "../lib/checkpoint-penalties";
import {
  CHECKPOINT_PENALTY_POLICY_KEY,
  normalizeCheckpointPenaltyPolicy,
} from "../lib/checkpoint-penalty-policy";

type Queryable = Pick<Pool | PoolClient, "query">;

type ManifestLike = {
  id: string;
  company_id?: number | string | null;
  company?: string | null;
  plate?: string | null;
  checkpoint_id?: string | null;
};

type EnsurePenaltyInput = {
  manifest: ManifestLike;
  penaltyEventType: CheckpointPenaltyEventType;
  fromServiceDate?: string | null;
  toServiceDate?: string | null;
  reason?: string | null;
  createdBy?: string | null;
};

export type CheckpointTransportPenalty = {
  id: number;
  paymentRef: string;
  amount: number;
  status: string;
  created: boolean;
};

function serviceYear(...dates: Array<string | null | undefined>): number {
  for (const date of dates) {
    const year = Number(String(date ?? "").slice(0, 4));
    if (Number.isFinite(year) && year > 1900) return year;
  }
  return new Date().getFullYear();
}

async function resolveManifestTin(
  client: Queryable,
  manifest: ManifestLike,
): Promise<string> {
  const companyId = Number(manifest.company_id);
  if (!Number.isFinite(companyId) || companyId <= 0) {
    return `MANIFEST-${manifest.id}`;
  }

  const { rows } = await client.query(
    `SELECT NULLIF(trim(tin), '') AS tin
       FROM companies
      WHERE id = $1
      LIMIT 1`,
    [companyId],
  );
  return rows[0]?.tin || `COMPANY-${companyId}`;
}

function shouldCreatePenalty(input: EnsurePenaltyInput): boolean {
  if (input.penaltyEventType === "no_show") {
    return Boolean(input.fromServiceDate);
  }
  if (input.penaltyEventType === "rescheduled") {
    return shouldFineReschedule(input.fromServiceDate, input.toServiceDate);
  }
  if (input.penaltyEventType === "late_arrival") {
    return shouldFineLateArrival(input.fromServiceDate, input.toServiceDate);
  }
  return false;
}

export async function resolveCheckpointPenaltyAmountLak(
  client: Queryable,
): Promise<number> {
  const { rows } = await client.query(
    `SELECT data
       FROM system_config
      WHERE key = $1
      LIMIT 1`,
    [CHECKPOINT_PENALTY_POLICY_KEY],
  );
  return normalizeCheckpointPenaltyPolicy(rows[0]?.data).amountLak;
}

export async function ensureCheckpointTransportPenalty(
  client: Queryable,
  input: EnsurePenaltyInput,
): Promise<CheckpointTransportPenalty | null> {
  if (!input.manifest?.id || !shouldCreatePenalty(input)) return null;

  const paymentRef = buildCheckpointPenaltyPaymentRef({
    manifestId: input.manifest.id,
    eventType: input.penaltyEventType,
    fromServiceDate: input.fromServiceDate,
    toServiceDate: input.toServiceDate,
  });

  const existing = await client.query(
    `SELECT id, amount, COALESCE(payment_status, 'pending') AS payment_status
       FROM gov_revenue_fines
      WHERE category_code = $1
        AND payment_ref = $2
      LIMIT 1`,
    [TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_CODE, paymentRef],
  );
  if (existing.rows[0]) {
    return {
      id: Number(existing.rows[0].id),
      paymentRef,
      amount: Number(existing.rows[0].amount ?? TRANSPORT_CHECKPOINT_PENALTY_LAK),
      status: String(existing.rows[0].payment_status ?? "pending"),
      created: false,
    };
  }

  const tin = await resolveManifestTin(client, input.manifest);
  const amountLak = await resolveCheckpointPenaltyAmountLak(client);
  const detail = buildCheckpointPenaltyDetail({
    eventType: input.penaltyEventType,
    manifestId: input.manifest.id,
    plate: input.manifest.plate,
    checkpointId: input.manifest.checkpoint_id,
    fromServiceDate: input.fromServiceDate,
    toServiceDate: input.toServiceDate,
    reason: input.reason,
    amountLak,
  });
  const year = serviceYear(input.toServiceDate, input.fromServiceDate);
  const inserted = await client.query(
    `INSERT INTO gov_revenue_fines
       (year, tin, category_code, category_name, amount, payment_date,
        payment_ref, tax_code, detail, source_module, source_ref_id,
        payment_status, created_at)
     VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9, $10, 'pending', NOW())
     RETURNING id, amount, payment_status`,
    [
      year,
      tin,
      TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_CODE,
      TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_NAME,
      amountLak,
      paymentRef,
      "TRANSPORT_CHECKPOINT_PENALTY",
      detail,
      "transport_manifests",
      input.manifest.id,
    ],
  );
  await cache.invalidate([CACHE_TAGS.GOV_REVENUE, CACHE_TAGS.TRANSPORT]);

  return {
    id: Number(inserted.rows[0]?.id),
    paymentRef,
    amount: Number(inserted.rows[0]?.amount ?? amountLak),
    status: String(inserted.rows[0]?.payment_status ?? "pending"),
    created: true,
  };
}

export async function getManifestCheckpointPenaltySummary(
  manifestId: string,
) {
  const { rows } = await pool.query(
    `SELECT
        COALESCE(SUM(amount::numeric), 0)::numeric AS amount,
        COUNT(*)::int AS count,
        ARRAY_REMOVE(ARRAY_AGG(payment_ref ORDER BY created_at), NULL) AS refs,
        CASE
          WHEN COUNT(*) = 0 THEN NULL
          WHEN BOOL_AND(COALESCE(payment_status, 'pending') = 'paid' OR payment_date IS NOT NULL) THEN 'paid'
          ELSE 'pending'
        END AS status
       FROM gov_revenue_fines
      WHERE category_code = $1
        AND source_module = 'transport_manifests'
        AND source_ref_id = $2`,
    [TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_CODE, manifestId],
  );
  return {
    amount: Number(rows[0]?.amount ?? 0),
    count: Number(rows[0]?.count ?? 0),
    refs: Array.isArray(rows[0]?.refs) ? rows[0].refs : [],
    status: rows[0]?.status ?? null,
  };
}
