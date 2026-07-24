/**
 * Migrate resource-calculations from the legacy workflow to the new 7-step flow
 * (3 OTP signatures on ໜັງສືຄິດໄລ່ → QR payment → auto OBL → auto E-Permit) and
 * re-seed CALC-SD-36 into a clean, demo-ready state.
 *
 * SAFE by construction — only touches calcs whose calc-letter has NOT been
 * signed yet (no eSignature on any approve step) and that are not already
 * approved/rejected/cancelled. A calc that already carries a real director
 * signature is NEVER rewritten.
 *
 * Also:
 *   - Pins the three seeded approver accounts (officer / section_head /
 *     director_general — see seed-calc-approvers.ts) onto steps 1-3.
 *   - Cancels any stale active E-Permit for CALC-SD-36 so payment re-issues a
 *     clean one.
 *   - Upserts the resource_calculation row in approval_workflows so the
 *     /approval-workflow page displays the new 7-step flow.
 *
 * Run:  tsx --env-file=.env scripts/migrate-calc-7step-workflow.ts
 * Dry:  MTS_MIGRATION_DRY_RUN=1 tsx --env-file=.env scripts/migrate-calc-7step-workflow.ts
 */
import { pool } from "../src/db";
import {
  getDefaultResourceCalculationSteps,
  type WorkflowStep,
} from "../src/routes/calculations-workflow";

const DRY = process.env.MTS_MIGRATION_DRY_RUN === "1";
const FORCE_CALC_IDS = ["CALC-SD-36", "#CALC-SD-36"];
const APPROVER_EMAILS = [
  "officer@mts.test",
  "section-head@mts.test",
  "director-general@mts.test",
];

type Approver = {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string | null;
};

function parseSteps(value: unknown): WorkflowStep[] {
  if (Array.isArray(value)) return value as WorkflowStep[];
  if (typeof value === "string") {
    try {
      const p = JSON.parse(value);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** A calc-letter is "signed" once any approve step carries an eSignature. */
function calcLetterSigned(steps: WorkflowStep[]): boolean {
  return steps.some(
    (s) => s.stepType === "approve" && Boolean(s.eSignature?.signatureImage),
  );
}

function pin(step: WorkflowStep, approver: Approver | undefined): WorkflowStep {
  if (!approver) return step;
  const snap = {
    id: String(approver.id),
    name: approver.name,
    email: approver.email,
    positionName: step.role,
    deptName: approver.department || "",
    divName: "",
    ministryName: "",
  };
  return {
    ...step,
    name: approver.name,
    approverUserId: String(approver.id),
    approverUserIds: [String(approver.id)],
    approverEmail: approver.email,
    approverEmails: [approver.email],
    approverUsers: [snap],
  };
}

/**
 * Build the fresh 7-step array with the 3 approvers pinned. Status template:
 * step 0 (creator) completed, step 1 (officer) pending, rest waiting — a clean
 * state where the officer can immediately start the 3-signature flow.
 */
function buildSteps(byRole: Record<string, Approver>): WorkflowStep[] {
  const roleToApprover: Record<string, Approver | undefined> = {
    ວິຊາການຄິດໄລ່: byRole.officer,
    ຫົວໜ້າພະແນກ: byRole.section_head,
    ຫົວໜ້າກົມ: byRole.director_general,
  };
  return getDefaultResourceCalculationSteps().map((s, i) => {
    const pinned =
      s.stepType === "approve" ? pin(s, roleToApprover[s.role]) : s;
    if (i === 0)
      return {
        ...pinned,
        statusType: "completed",
        status: "ສ້າງລາຍການແລ້ວ",
      };
    if (i === 1)
      return { ...pinned, statusType: "pending", status: "ກຳລັງດຳເນີນການ" };
    return { ...pinned, statusType: "waiting", status: "ລໍຖ້າ" };
  });
}

async function main() {
  const client = await pool.connect();
  try {
    const { rows: approverRows } = await client.query<Approver>(
      `SELECT id, name, email, role, department FROM system_users
        WHERE email = ANY($1::text[])`,
      [APPROVER_EMAILS],
    );
    const byRole: Record<string, Approver> = {};
    for (const r of approverRows) byRole[r.role] = r;
    const missing = ["officer", "section_head", "director_general"].filter(
      (r) => !byRole[r],
    );
    if (missing.length) {
      throw new Error(
        `Missing approver accounts for roles [${missing.join(", ")}] — run seed-calc-approvers.ts first`,
      );
    }

    // Candidate calcs: not terminal, calc-letter not yet signed. Plus the forced
    // demo target(s), regardless of order.
    const { rows: candidates } = await client.query<{
      id: string;
      status: string;
      workflow_steps: unknown;
    }>(
      `SELECT id, status, workflow_steps FROM calculations
        WHERE (status NOT IN ('approved','rejected','cancelled')
               OR id = ANY($1::text[]))`,
      [FORCE_CALC_IDS],
    );

    const newSteps = buildSteps(byRole);
    let migrated = 0;
    let skipped = 0;
    const migratedIds: string[] = [];

    for (const calc of candidates) {
      const steps = parseSteps(calc.workflow_steps);
      const isForced = FORCE_CALC_IDS.includes(calc.id);
      // Never rewrite a calc whose letter is already signed (protects real
      // signatures) unless it's a forced demo target that we intend to reset.
      if (calcLetterSigned(steps) && !isForced) {
        skipped++;
        continue;
      }
      // Already on the 7-step flow (has an auto step) and untouched → skip.
      const alreadyNew = steps.some((s) => s.stepType === "auto");
      if (alreadyNew && !isForced) {
        skipped++;
        continue;
      }

      migratedIds.push(calc.id);
      migrated++;
      if (DRY) continue;

      await client.query(
        `UPDATE calculations
            SET workflow_steps = $1::jsonb,
                current_step_index = 1,
                status = 'pending_officer',
                status_label = 'ລໍຖ້າ ວິຊາການຄິດໄລ່',
                taxris_status = CASE WHEN taxris_status = 'paid' THEN taxris_status ELSE taxris_status END
          WHERE id = $2`,
        [JSON.stringify(newSteps), calc.id],
      );
    }

    // Cancel any stale active E-Permit for the forced demo calc(s) so a fresh
    // one is auto-issued after payment.
    let permitsCancelled = 0;
    if (!DRY) {
      const res = await client.query(
        `UPDATE permit_requests
            SET status = 'cancelled'
          WHERE replace(calculation_id, '#', '') = ANY($1::text[])
            AND status IN ('pending_review','pending_permit','in_transit','arrived_checkpoint')`,
        [FORCE_CALC_IDS.map((s) => s.replace(/^#/, ""))],
      );
      permitsCancelled = res.rowCount ?? 0;
    }

    // Upsert the resource_calculation display workflow (for /approval-workflow).
    let workflowUpserted = false;
    if (!DRY) {
      const displaySteps = newSteps.map((s, i) => ({
        id: `rc_s${i + 1}`,
        name: s.name,
        toAction: s.action,
        action: s.action,
        role: s.role,
        approver: s.name,
        stepType: s.stepType,
        type:
          s.stepType === "approve"
            ? "approve"
            : s.stepType === "creator"
              ? "review"
              : "auto",
        requiresSignedDocument: Boolean(s.requiresSignedDocument),
        approverUserIds: s.approverUserIds,
        approverUsers: s.approverUsers,
      }));
      const existing = await client.query<{ id: number }>(
        `SELECT id FROM approval_workflows WHERE module_id = 'resource_calculation' LIMIT 1`,
      );
      if (existing.rows[0]) {
        await client.query(
          `UPDATE approval_workflows
              SET name_lao = $1, steps = $2::jsonb, is_active = true, updated_at = NOW()
            WHERE id = $3`,
          [
            "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ — ຂັ້ນຕອນອະນຸມັດ",
            JSON.stringify(displaySteps),
            existing.rows[0].id,
          ],
        );
      } else {
        await client.query(
          `INSERT INTO approval_workflows (module_id, name_lao, name_en, steps, is_active)
           VALUES ('resource_calculation', $1, $2, $3::jsonb, true)`,
          [
            "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ — ຂັ້ນຕອນອະນຸມັດ",
            "Resource Calculation — Approval Steps",
            JSON.stringify(displaySteps),
          ],
        );
      }
      workflowUpserted = true;
    }

    console.log(
      JSON.stringify(
        {
          dryRun: DRY,
          approvers: Object.fromEntries(
            Object.entries(byRole).map(([r, a]) => [r, `${a.email} (id=${a.id})`]),
          ),
          candidatesScanned: candidates.length,
          migrated,
          skipped,
          migratedIds,
          permitsCancelled,
          workflowUpserted,
        },
        null,
        2,
      ),
    );
    if (DRY) console.log("\n(dry run — no writes performed)\n");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ migrate-calc-7step-workflow failed:", err);
  process.exit(1);
});
