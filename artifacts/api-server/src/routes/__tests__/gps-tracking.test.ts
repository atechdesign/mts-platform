import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalGpsPayload } from "../../services/flow03/gps-trip.service";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("canonicalGpsPayload is a stable, order-fixed HMAC surface", () => {
  assert.equal(
    canonicalGpsPayload({ deviceId: "D1", providerEventId: "E1", lat: 19.9, lng: 102.1, recordedAt: "T" }),
    "D1|E1|19.9|102.1|T",
  );
});

test("gps service: HMAC device auth, dedup, trip binding, plausibility, scoped read", () => {
  const svc = read(join(srcDir, "services", "flow03", "gps-trip.service.ts"));
  // Hardware credential: timing-safe HMAC over the canonical payload vs device_secret.
  assert.match(svc, /timingSafeEqual/);
  assert.match(svc, /device_secret.*FROM gps_devices WHERE device_id=\$1/);
  // Provider-event dedup.
  assert.match(svc, /ON CONFLICT \(provider_event_id\) WHERE provider_event_id IS NOT NULL DO NOTHING/);
  // Active trip binding → manifest_id.
  assert.match(svc, /FROM gps_trip_bindings WHERE device_id=\$1 AND active=true/);
  // Plausibility bounds.
  assert.match(svc, /i\.lat < -90 \|\| i\.lat > 90/);
  // Scoped read: own company or national.
  assert.match(svc, /Number\(m\.company_id\) !== Number\(scope\.companyId\)/);
});

test("routes: device-auth ingest (no requireAuth), flag-gated; bind/read gated + mounted", () => {
  const routes = read(join(routesDir, "gps-tracking.ts"));
  // Ingest must NOT be behind requireAuth (a user JWT can't post as hardware).
  assert.match(routes, /router\.post\("\/integrations\/gps\/points", async/);
  assert.match(routes, /WORKFLOW_FLAGS\.MOVEMENT_GPS/);
  // Bind is dispatch-permissioned + ownership-checked; read is scoped.
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.TRANSPORT_DISPATCH\)/);
  assert.match(routes, /ownsManifest/);
  assert.match(routes, /"\/transport-manifests\/:id\/gps"/);
  const index = read(join(routesDir, "index.ts"));
  assert.match(index, /router\.use\(gpsTrackingRouter\)/);
});
