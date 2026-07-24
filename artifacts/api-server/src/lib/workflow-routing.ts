/**
 * Pure manifest-routing policy (ADR 0005 / D3, Open Decision #4).
 *
 * Kept DB-free and import-light so it can be unit-tested and so the IN/OUT
 * decision + the auto-create default live in exactly one place. The
 * orchestrator (lib/workflow-orchestrator.ts) is the only runtime caller.
 */
import { MovementEndpointType } from "./workflow-status";

export interface StockyardMovementDecision {
  /** Post an IN movement to the destination stockyard. */
  postIn: boolean;
  /** Post an OUT movement from the origin stockyard. */
  postOut: boolean;
  /** True when any stockyard movement should be posted at all. */
  posts: boolean;
  /** Set when nothing posts, for logging/telemetry. */
  reason?: string;
}

/**
 * Decide which physical stockyard movements a manifest implies from its
 * origin/destination endpoint types:
 *   destination = stockyard → IN
 *   origin      = stockyard → OUT
 *   both        = stockyard → OUT (origin) + IN (destination)
 *   neither stockyard        → nothing (e.g. mine→export direct)
 */
export function decideStockyardMovement(
  originType: string | null | undefined,
  destinationType: string | null | undefined,
): StockyardMovementDecision {
  const originIsYard = originType === MovementEndpointType.STOCKYARD;
  const destIsYard = destinationType === MovementEndpointType.STOCKYARD;
  if (!originIsYard && !destIsYard) {
    return {
      postIn: false,
      postOut: false,
      posts: false,
      reason: "no_stockyard_involved",
    };
  }
  return { postIn: destIsYard, postOut: originIsYard, posts: true };
}

/**
 * Default route stamped on an auto-created manifest (on e-permit issue) when
 * the upstream permit/sales-declaration does not carry explicit routing.
 * Minerals originate at the mine/concession, and the dominant movement in this
 * export-tracking system is mine→export direct — which posts NO stockyard
 * movement (ADR D3). Any supplied value wins, so a stockyard route threads
 * through and the arrived/closed hook posts stock automatically.
 */
export function defaultManifestRoute(
  originType?: string | null,
  destinationType?: string | null,
): { originType: string; destinationType: string } {
  return {
    originType: originType ?? MovementEndpointType.MINE,
    destinationType: destinationType ?? MovementEndpointType.EXPORT,
  };
}
