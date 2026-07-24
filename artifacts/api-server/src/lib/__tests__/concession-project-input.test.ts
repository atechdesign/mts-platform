import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ConcessionProjectInputError,
  isValidGeoJsonPolygon,
  sanitizeConcessionProjectInput,
} from "../concession-project-input.ts";

const validPolygon = {
  type: "Polygon",
  coordinates: [
    [
      [102.9, 18.9],
      [103.1, 18.9],
      [103.1, 19.1],
      [102.9, 18.9],
    ],
  ],
};

test("accepts closed GeoJSON polygons and strips update-only approval fields", () => {
  const safe = sanitizeConcessionProjectInput(
    {
      companyName: "A",
      approvalStatus: "approved",
      approvedByUserId: 7,
      polygon: validPolygon,
    },
    { allowSubmitterStatus: false },
  );

  assert.equal(safe.companyName, "A");
  assert.equal(safe.approvalStatus, undefined);
  assert.equal(safe.approvedByUserId, undefined);
  assert.deepEqual(safe.polygon, validPolygon);
});

test("allows clearing polygon with null", () => {
  const safe = sanitizeConcessionProjectInput(
    { polygon: null },
    { allowSubmitterStatus: false },
  );
  assert.equal(safe.polygon, null);
});

test("rejects malformed polygon payloads before they reach JSONB", () => {
  assert.equal(isValidGeoJsonPolygon(validPolygon), true);
  assert.equal(
    isValidGeoJsonPolygon({
      type: "Polygon",
      coordinates: [[[102.9, 18.9], [103.1, 18.9], [103.1, 19.1]]],
    }),
    false,
    "GeoJSON polygon ring must be closed",
  );

  assert.throws(
    () =>
      sanitizeConcessionProjectInput(
        {
          polygon: {
            type: "Polygon",
            coordinates: [[[102.9, 18.9], [103.1, 18.9], [103.1, 19.1]]],
          },
        },
        { allowSubmitterStatus: false },
      ),
    (err) =>
      err instanceof ConcessionProjectInputError &&
      err.code === "VALIDATION_ERROR" &&
      /closed GeoJSON Polygon/.test(err.message),
  );
});
