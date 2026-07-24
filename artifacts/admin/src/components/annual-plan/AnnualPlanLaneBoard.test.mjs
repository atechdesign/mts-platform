import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const board = readFileSync("src/components/annual-plan/AnnualPlanLaneBoard.tsx", "utf8");
const page = readFileSync("src/pages/AnnualPlanReviewPage.tsx", "utf8");

// ── Three lanes matching the Flow-01 diagram ────────────────────────────────
for (const lane of ["lane-company", "lane-department", "lane-ministry"]) {
  assert.match(board, new RegExp(`testId="${lane}"`), `board must render the ${lane} lane`);
}

// ── On-Click vs Auto legend + per-action mode badge ─────────────────────────
assert.match(board, /On-Click/, "board must label On-Click actions");
assert.match(board, /Auto/, "board must label Auto actions");
assert.match(
  board,
  /action\.mode === "auto"[\s\S]*bg-blue[\s\S]*bg-red/,
  "board must colour Auto (blue) vs On-Click (red) mode badges",
);

// ── 4-step workflow tracker bound to the derived model ──────────────────────
assert.match(board, /data-testid="lane-tracker"/, "board must render the workflow tracker");
assert.match(board, /model\.steps\.map/, "tracker must iterate the derived 4-step model");
assert.match(board, /lane-step-status-\$\{step\.key\}/, "each step must expose its derived status");

// ── Version history + audit trail ───────────────────────────────────────────
assert.match(board, /data-testid="lane-version-history"/, "board must render version history");
assert.match(board, /data-testid="lane-audit-trail"/, "board must render the audit trail");
assert.match(board, /detail\.revisions\.map/, "version history must list plan revisions");
assert.match(board, /detail\.events\.map/, "audit trail must list workflow events");

// ── Pure model is the single source of truth ────────────────────────────────
assert.match(board, /deriveLaneModel\(/, "board must derive its view from deriveLaneModel");
assert.match(
  board,
  /certificateStatus:\s*detail\.certificate\?\.status/,
  "board must feed the certificate axis (step 4) into the model",
);

// ── Wired into the admin review dialog ──────────────────────────────────────
assert.match(
  page,
  /import \{ AnnualPlanLaneBoard \} from "@\/components\/annual-plan\/AnnualPlanLaneBoard"/,
  "review page must import the lane board",
);
assert.match(
  page,
  /<AnnualPlanLaneBoard\s+detail=\{detail\}\s+payment=\{payment\}\s+isLo=\{isLo\}/,
  "review page must render the lane board bound to the open application detail + payment",
);
assert.match(
  page,
  /certificate\?:\s*\{\s*status:\s*string\s*\}\s*\|\s*null/,
  "review page ApplicationDetail must carry the certificate axis for the board",
);

console.log("annual plan lane board guards passed");
