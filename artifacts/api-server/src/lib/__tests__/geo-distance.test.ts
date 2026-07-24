import test from "node:test";
import assert from "node:assert/strict";

import { haversineMeters, pointToPolylineMeters } from "../geo-distance";

const near = (actual: number, expected: number, tolM: number, msg: string) =>
  assert.ok(Math.abs(actual - expected) <= tolM, `${msg}: ${actual} vs ${expected} (±${tolM})`);

test("haversine: one degree of longitude at the equator is ~111.2 km", () => {
  near(haversineMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }), 111195, 300, "1° lng @ equator");
  near(haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }), 111195, 300, "1° lat");
  assert.equal(haversineMeters({ lat: 5, lng: 5 }, { lat: 5, lng: 5 }), 0);
});

// Corridor along the equator from lng 0 to lng 1.
const CORRIDOR: [number, number][] = [
  [0, 0],
  [1, 0],
];

test("a point on the corridor has ~zero deviation", () => {
  assert.ok(pointToPolylineMeters({ lat: 0, lng: 0.5 }, CORRIDOR) < 1, "on-line point ≈ 0m");
});

test("a perpendicular offset equals the offset distance", () => {
  // 0.01° of latitude ≈ 1113 m north of the corridor.
  near(pointToPolylineMeters({ lat: 0.01, lng: 0.5 }, CORRIDOR), 1113, 20, "perpendicular offset");
});

test("a point beyond the segment clamps to the nearest endpoint", () => {
  // lng 1.5 is 0.5° east of the corridor's end [1,0] → ~55.6 km.
  near(pointToPolylineMeters({ lat: 0, lng: 1.5 }, CORRIDOR), 55597, 300, "clamped to endpoint");
});

test("nearest segment of a multi-vertex corridor wins", () => {
  const L: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
  ];
  // Near the vertical leg (lng≈1), a small east offset is the deviation.
  near(pointToPolylineMeters({ lat: 0.5, lng: 1.01 }, L), 1113, 30, "nearest-segment pick");
});

test("degenerate polylines are handled", () => {
  assert.equal(pointToPolylineMeters({ lat: 0, lng: 0 }, []), Infinity);
  assert.ok(pointToPolylineMeters({ lat: 0, lng: 0 }, [[0, 0]]) < 1); // single vertex → point distance
});
