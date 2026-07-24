/**
 * Pure-logic tests for the manifest-routing policy (ADR 0005 / D3).
 *
 * Run from mts-api-v3:
 *   node --import tsx --test src/lib/__tests__/workflow-routing.test.ts
 *
 * No DB or network — exercises the exported decision + default helpers that the
 * orchestrator relies on for stockyard posting.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  decideStockyardMovement,
  defaultManifestRoute,
} from "../workflow-routing.ts";
import { MovementEndpointType } from "../workflow-status.ts";

const { MINE, STOCKYARD, EXPORT, BUYER } = MovementEndpointType;

test("mine→export direct posts nothing (the common case)", () => {
  const d = decideStockyardMovement(MINE, EXPORT);
  assert.equal(d.posts, false);
  assert.equal(d.postIn, false);
  assert.equal(d.postOut, false);
  assert.equal(d.reason, "no_stockyard_involved");
});

test("destination = stockyard → IN only", () => {
  const d = decideStockyardMovement(MINE, STOCKYARD);
  assert.equal(d.posts, true);
  assert.equal(d.postIn, true);
  assert.equal(d.postOut, false);
});

test("origin = stockyard → OUT only", () => {
  const d = decideStockyardMovement(STOCKYARD, BUYER);
  assert.equal(d.posts, true);
  assert.equal(d.postIn, false);
  assert.equal(d.postOut, true);
});

test("stockyard → stockyard → both OUT and IN", () => {
  const d = decideStockyardMovement(STOCKYARD, STOCKYARD);
  assert.equal(d.posts, true);
  assert.equal(d.postIn, true);
  assert.equal(d.postOut, true);
});

test("null/undefined routing posts nothing (never guess a yard)", () => {
  for (const args of [
    [null, null],
    [undefined, undefined],
    [MINE, null],
  ] as const) {
    const d = decideStockyardMovement(args[0], args[1]);
    assert.equal(d.posts, false, `expected no post for ${JSON.stringify(args)}`);
  }
});

test("defaultManifestRoute falls back to mine→export", () => {
  const r = defaultManifestRoute();
  assert.equal(r.originType, MINE);
  assert.equal(r.destinationType, EXPORT);
});

test("defaultManifestRoute honours supplied routing (stockyard threads through)", () => {
  const r = defaultManifestRoute(STOCKYARD, STOCKYARD);
  assert.equal(r.originType, STOCKYARD);
  assert.equal(r.destinationType, STOCKYARD);
  // And that supplied route then drives a real movement decision:
  const d = decideStockyardMovement(r.originType, r.destinationType);
  assert.equal(d.posts, true);
});
