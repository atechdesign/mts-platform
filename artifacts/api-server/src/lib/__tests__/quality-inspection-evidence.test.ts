import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
  EvidenceValidationError,
  EVIDENCE_ALLOWED_MIME,
  EVIDENCE_KIND,
  normalizeEvidenceGps,
  normalizeCapturedAt,
} from "../quality-inspection-evidence";
import { privateAttachmentStorage, sniffMimeType } from "../private-attachment-storage";

// A real 1x1 transparent PNG (magic bytes intact) — exercises the sniffer.
const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("normalizeEvidenceGps accepts valid lat/lng and optional accuracy", () => {
  assert.deepEqual(normalizeEvidenceGps({ lat: 17.97, lng: 102.6 }), { lat: 17.97, lng: 102.6 });
  assert.deepEqual(normalizeEvidenceGps({ lat: 0, lng: 0, accuracyM: 8 }), { lat: 0, lng: 0, accuracyM: 8 });
  assert.equal(normalizeEvidenceGps(null), null);
  assert.equal(normalizeEvidenceGps(undefined), null);
});

test("normalizeEvidenceGps rejects out-of-range / garbage points", () => {
  assert.throws(() => normalizeEvidenceGps({ lat: 91, lng: 0 }), EvidenceValidationError);
  assert.throws(() => normalizeEvidenceGps({ lat: 0, lng: 181 }), EvidenceValidationError);
  assert.throws(() => normalizeEvidenceGps({ lat: "x", lng: 0 }), EvidenceValidationError);
  assert.throws(() => normalizeEvidenceGps({ lat: 0, lng: 0, accuracyM: -1 }), EvidenceValidationError);
  assert.throws(() => normalizeEvidenceGps([1, 2]), EvidenceValidationError);
});

test("normalizeCapturedAt parses past instants + rejects future/garbage", () => {
  const now = Date.parse("2026-07-12T10:00:00Z");
  assert.equal(normalizeCapturedAt(null, now), null);
  assert.equal(normalizeCapturedAt("", now), null);
  assert.equal(normalizeCapturedAt("2026-07-12T09:00:00Z", now)?.toISOString(), "2026-07-12T09:00:00.000Z");
  // within skew is allowed, well beyond is not
  assert.ok(normalizeCapturedAt(new Date(now + 60_000).toISOString(), now));
  assert.throws(() => normalizeCapturedAt(new Date(now + 3_600_000).toISOString(), now), EvidenceValidationError);
  assert.throws(() => normalizeCapturedAt("not-a-date", now), EvidenceValidationError);
});

test("evidence content-hash + sniff + storage key are content-addressed", () => {
  assert.equal(sniffMimeType(PNG_1x1), "image/png");
  assert.ok((EVIDENCE_ALLOWED_MIME as readonly string[]).includes("image/png"));

  const sha256 = createHash("sha256").update(PNG_1x1).digest("hex");
  assert.match(sha256, /^[a-f0-9]{64}$/);
  const key = privateAttachmentStorage.buildKey({
    resourceType: "quality_inspection",
    resourceId: "00000000-0000-0000-0000-000000000001",
    kind: EVIDENCE_KIND,
    sha256,
    mimeType: "image/png",
  });
  assert.equal(key, `quality_inspection/00000000-0000-0000-0000-000000000001/${EVIDENCE_KIND}/${sha256}.png`);
});

test("buildKey rejects a non-hex sha256 (tamper-resistant addressing)", () => {
  assert.throws(() =>
    privateAttachmentStorage.buildKey({
      resourceType: "quality_inspection",
      resourceId: "x",
      kind: EVIDENCE_KIND,
      sha256: "NOT-A-HASH",
      mimeType: "image/png",
    }),
  );
});
