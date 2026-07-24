/**
 * Workflow v2 shadow reconciliation CLI (Phase 12 / Task 12.3).
 *
 *   pnpm workflow:v2:reconcile           # checks the app's configured DB (read-only)
 *
 * READ-ONLY: runs the integrity invariants and prints a report. Safe to run against
 * any environment (it never writes). Exit 0 when ready, 1 when a violation exists.
 */
const { runWorkflowV2Reconciliation } = await import("../src/services/workflow-v2-reconciliation.service");

const report = await runWorkflowV2Reconciliation();
console.log(`\nWorkflow v2 reconciliation — ${new Date().toISOString()}\n`);
for (const c of report.checks) {
  const state = c.skipped ? "SKIP" : c.ok ? " OK " : "FAIL";
  const detail = c.ok ? "" : ` — ${c.violations} violation(s)${c.sample.length ? " e.g. " + JSON.stringify(c.sample[0]) : ""}`;
  console.log(`  [${state}] ${c.flow.padEnd(8)} ${c.key}${detail}`);
}
const violated = report.checks.filter((c) => !c.ok);
console.log(`\n${report.ready ? "✅ READY" : `❌ NOT READY — ${violated.length} invariant(s) violated`}\n`);
process.exit(report.ready ? 0 : 1);
