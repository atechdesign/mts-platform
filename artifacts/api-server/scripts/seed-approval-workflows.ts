/**
 * Seed default workflow templates for the registration + company-verification
 * modules. Idempotent — running it twice is a no-op.
 *
 * Phase 1 ships single-step workflows; Phase 3 admin UI can add more steps.
 *
 *   pnpm tsx scripts/seed-approval-workflows.ts
 */
import { and, eq } from "drizzle-orm";
import { db } from "../src/db";
import {
  workflowTemplatesTable,
  workflowStepsTable,
  MODULE_IDS,
} from "../src/db/schema";

interface SeedSpec {
  moduleId: string;
  nameLao: string;
  nameEn: string;
  description: string;
  steps: Array<{
    stepName: string;
    stepOrder: number;
    assignedRole: string;
    description?: string;
    isTerminal: boolean;
  }>;
}

const SEEDS: SeedSpec[] = [
  {
    moduleId: MODULE_IDS.REGISTRATION,
    nameLao: "ການອະນຸມັດການລົງທະບຽນບໍລິສັດ",
    nameEn: "Company Registration Approval",
    description:
      "Default single-step approval for new company registration requests",
    steps: [
      {
        stepName: "Initial Admin Approval",
        stepOrder: 1,
        assignedRole: "admin",
        description: "Admin reviews business documents and approves/rejects",
        isTerminal: true,
      },
    ],
  },
  {
    moduleId: MODULE_IDS.COMPANY_VERIFICATION,
    nameLao: "ການກວດສອບຂໍ້ມູນບໍລິສັດ",
    nameEn: "Company Data Verification",
    description:
      "Default single-step approval for company verification packets",
    steps: [
      {
        stepName: "Admin Verification",
        stepOrder: 1,
        assignedRole: "admin",
        description:
          "Admin verifies each section of submitted company data",
        isTerminal: true,
      },
    ],
  },
];

async function seedOne(spec: SeedSpec) {
  // Look for an existing default for this module.
  const [existing] = await db
    .select()
    .from(workflowTemplatesTable)
    .where(
      and(
        eq(workflowTemplatesTable.moduleId, spec.moduleId),
        eq(workflowTemplatesTable.isDefault, true),
      ),
    )
    .limit(1);

  if (existing) {
    console.log(
      `[seed] module=${spec.moduleId} default already exists (id=${existing.id}) — skipping`,
    );
    return existing.id;
  }

  const [tpl] = await db
    .insert(workflowTemplatesTable)
    .values({
      moduleId: spec.moduleId,
      nameLao: spec.nameLao,
      nameEn: spec.nameEn,
      description: spec.description,
      isActive: true,
      isDefault: true,
    })
    .returning();

  await db.insert(workflowStepsTable).values(
    spec.steps.map((s) => ({
      workflowId: tpl.id,
      stepName: s.stepName,
      stepOrder: s.stepOrder,
      assignedRole: s.assignedRole,
      description: s.description ?? "",
      isTerminal: s.isTerminal,
    })),
  );

  console.log(
    `[seed] module=${spec.moduleId} created template id=${tpl.id} with ${spec.steps.length} step(s)`,
  );
  return tpl.id;
}

async function main() {
  console.log("[seed] Starting approval-workflow seed...");
  for (const spec of SEEDS) {
    await seedOne(spec);
  }
  console.log("[seed] Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
