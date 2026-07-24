import { pool } from "../db";

let transportQueueSchemaReady = false;

export async function ensureTransportQueueSchema() {
  if (transportQueueSchemaReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_vehicle_documents (
      id SERIAL PRIMARY KEY,
      company_vehicle_id INTEGER NOT NULL REFERENCES company_vehicles(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL,
      document_number TEXT,
      issued_date DATE,
      expiry_date DATE,
      file_url TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_company_vehicle_documents_vehicle
      ON company_vehicle_documents(company_vehicle_id);

    CREATE INDEX IF NOT EXISTS idx_company_vehicle_documents_expiry
      ON company_vehicle_documents(expiry_date);
  `);

  await pool.query(`
    ALTER TABLE transport_checkpoints
      ADD COLUMN IF NOT EXISTS daily_capacity INTEGER NOT NULL DEFAULT 30;

    CREATE TABLE IF NOT EXISTS checkpoint_daily_capacities (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      checkpoint_id VARCHAR(50) NOT NULL REFERENCES transport_checkpoints(id) ON DELETE CASCADE,
      service_date DATE NOT NULL,
      capacity INTEGER NOT NULL,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by TEXT,
      updated_by TEXT,
      UNIQUE(checkpoint_id, service_date)
    );

    CREATE INDEX IF NOT EXISTS idx_checkpoint_daily_capacities_checkpoint_date
      ON checkpoint_daily_capacities(checkpoint_id, service_date);
  `);

  await pool.query(`
    ALTER TABLE transport_manifests
      ADD COLUMN IF NOT EXISTS manifest_group_id TEXT,
      ADD COLUMN IF NOT EXISTS company_vehicle_id INTEGER REFERENCES company_vehicles(id),
      ADD COLUMN IF NOT EXISTS shipment_round_weight NUMERIC(15,2),
      ADD COLUMN IF NOT EXISTS vehicle_max_weight_ton NUMERIC(10,2),
      ADD COLUMN IF NOT EXISTS vehicle_documents_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS scheduled_departure_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS expected_checkpoint_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS checkpoint_booking_date DATE,
      ADD COLUMN IF NOT EXISTS checkpoint_booking_status TEXT NOT NULL DEFAULT 'booked',
      ADD COLUMN IF NOT EXISTS checkpoint_booking_updated_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS rescheduled_from_date DATE,
      ADD COLUMN IF NOT EXISTS no_show_marked_at TIMESTAMPTZ;

    CREATE INDEX IF NOT EXISTS idx_transport_manifests_checkpoint_booking
      ON transport_manifests(checkpoint_id, checkpoint_booking_date, checkpoint_booking_status);

    CREATE INDEX IF NOT EXISTS idx_transport_manifests_company_vehicle
      ON transport_manifests(company_vehicle_id);

    CREATE INDEX IF NOT EXISTS idx_transport_manifests_group
      ON transport_manifests(manifest_group_id);
  `);

  await pool.query(`
    ALTER TABLE gov_revenue_fines
      ADD COLUMN IF NOT EXISTS source_module TEXT,
      ADD COLUMN IF NOT EXISTS source_ref_id TEXT,
      ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending';

    CREATE INDEX IF NOT EXISTS idx_gov_revenue_fines_source
      ON gov_revenue_fines(source_module, source_ref_id);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_gov_revenue_fines_transport_penalty_ref
      ON gov_revenue_fines(payment_ref)
      WHERE category_code = 'TRANSPORT_CHECKPOINT_SCHEDULE'
        AND payment_ref IS NOT NULL;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS checkpoint_queue_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      manifest_id TEXT NOT NULL REFERENCES transport_manifests(id) ON DELETE CASCADE,
      checkpoint_id VARCHAR(50) NOT NULL REFERENCES transport_checkpoints(id),
      company_vehicle_id INTEGER REFERENCES company_vehicles(id),
      event_type TEXT NOT NULL,
      from_service_date DATE,
      to_service_date DATE,
      from_expected_checkpoint_at TIMESTAMPTZ,
      to_expected_checkpoint_at TIMESTAMPTZ,
      reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_checkpoint_queue_events_checkpoint_date
      ON checkpoint_queue_events(checkpoint_id, to_service_date);

    CREATE INDEX IF NOT EXISTS idx_checkpoint_queue_events_manifest
      ON checkpoint_queue_events(manifest_id);
  `);

  transportQueueSchemaReady = true;
}
