// Deterministic grid layout: x from `step`, y from swimlane + `laneOffset`.
// No auto-layout lib on purpose — positions must stay pixel-stable across
// the lo/en toggle (label widths differ) and live-badge refetches.

import type { FlowActor, FlowDefinition } from "./types";

export const NODE_W = 230;
export const NODE_H = 92;
const COL_GAP = 90;
const ROW_GAP = 28;
const LANE_PAD_Y = 36;
const LANE_GAP = 16;
const LANE_LABEL_W = 56;

export interface LaneRect {
  actor: FlowActor;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function layoutFlow(flow: FlowDefinition): {
  positions: Map<string, { x: number; y: number }>;
  lanes: LaneRect[];
} {
  const positions = new Map<string, { x: number; y: number }>();
  const maxStep = Math.max(0, ...flow.nodes.map((n) => n.step));

  if (!flow.lanes?.length) {
    // No swimlanes (state-machine views): laneOffset alone picks the row.
    for (const n of flow.nodes) {
      positions.set(n.id, {
        x: n.step * (NODE_W + COL_GAP),
        y: (n.laneOffset ?? 0) * (NODE_H + ROW_GAP),
      });
    }
    return { positions, lanes: [] };
  }

  const laneWidth = LANE_LABEL_W + (maxStep + 1) * (NODE_W + COL_GAP);
  const lanes: LaneRect[] = [];
  let yCursor = 0;

  for (const actor of flow.lanes) {
    const laneNodes = flow.nodes.filter((n) => (n.lane ?? n.actor) === actor);
    const rows =
      Math.max(0, ...laneNodes.map((n) => n.laneOffset ?? 0)) + 1;
    const height =
      rows * NODE_H + (rows - 1) * ROW_GAP + 2 * LANE_PAD_Y;

    for (const n of laneNodes) {
      positions.set(n.id, {
        x: LANE_LABEL_W + n.step * (NODE_W + COL_GAP),
        y: yCursor + LANE_PAD_Y + (n.laneOffset ?? 0) * (NODE_H + ROW_GAP),
      });
    }

    lanes.push({ actor, x: 0, y: yCursor, width: laneWidth, height });
    yCursor += height + LANE_GAP;
  }

  // Nodes whose lane isn't in flow.lanes would be invisible — surface loudly
  // during development instead of silently dropping them.
  for (const n of flow.nodes) {
    if (!positions.has(n.id)) {
      console.warn(
        `[system-flow] node "${n.id}" has lane "${n.lane ?? n.actor}" not in flow.lanes of "${flow.id}"`,
      );
      positions.set(n.id, { x: LANE_LABEL_W + n.step * (NODE_W + COL_GAP), y: yCursor });
    }
  }

  return { positions, lanes };
}
