import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "../db";
import {
  workflowTemplatesTable,
  workflowStepsTable,
  type WorkflowTemplate,
  type WorkflowStep,
} from "../db/schema";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

export interface WorkflowWithSteps extends WorkflowTemplate {
  steps: WorkflowStep[];
}

export interface StepInput {
  stepName: string;
  stepOrder: number;
  assignedRole: string;
  description?: string;
  isTerminal: boolean;
  slaHours?: number | null;
}

export interface TemplateInput {
  moduleId: string;
  nameLao: string;
  nameEn?: string;
  description?: string;
  isActive?: boolean;
  isDefault?: boolean;
  steps: StepInput[];
}

function validateSteps(steps: StepInput[]): void {
  if (!Array.isArray(steps) || steps.length === 0) {
    throw new Error("STEPS_REQUIRED");
  }
  const orders = new Set<number>();
  let terminalSeen = false;
  for (const s of steps) {
    if (!s.stepName?.trim()) throw new Error("STEP_NAME_REQUIRED");
    if (!s.assignedRole?.trim()) throw new Error("STEP_ROLE_REQUIRED");
    if (!Number.isFinite(s.stepOrder) || s.stepOrder < 1) {
      throw new Error("STEP_ORDER_INVALID");
    }
    if (orders.has(s.stepOrder)) {
      throw new Error("STEP_ORDER_DUPLICATE");
    }
    orders.add(s.stepOrder);
    if (s.isTerminal) terminalSeen = true;
  }
  if (!terminalSeen) {
    throw new Error("TERMINAL_STEP_REQUIRED");
  }
}

// Lookup the active default workflow for a module. Cached short — workflow
// changes are rare and invalidated via CACHE_TAGS.WORKFLOWS.
export async function getDefaultForModule(
  moduleId: string,
): Promise<WorkflowWithSteps | null> {
  const key = `mts:workflows:default:${moduleId}`;
  return cache.getOrSet(
    key,
    async () => {
      const [tpl] = await db
        .select()
        .from(workflowTemplatesTable)
        .where(
          and(
            eq(workflowTemplatesTable.moduleId, moduleId),
            eq(workflowTemplatesTable.isActive, true),
            eq(workflowTemplatesTable.isDefault, true),
          ),
        )
        .limit(1);
      if (!tpl) return null;
      const steps = await db
        .select()
        .from(workflowStepsTable)
        .where(eq(workflowStepsTable.workflowId, tpl.id))
        .orderBy(asc(workflowStepsTable.stepOrder));
      return { ...tpl, steps };
    },
    { tags: [CACHE_TAGS.WORKFLOWS], ttl: 300 },
  );
}

export async function listTemplates(
  moduleId?: string,
): Promise<WorkflowWithSteps[]> {
  const tpls = moduleId
    ? await db
        .select()
        .from(workflowTemplatesTable)
        .where(eq(workflowTemplatesTable.moduleId, moduleId))
        .orderBy(asc(workflowTemplatesTable.id))
    : await db
        .select()
        .from(workflowTemplatesTable)
        .orderBy(asc(workflowTemplatesTable.id));

  if (tpls.length === 0) return [];

  const result: WorkflowWithSteps[] = [];
  for (const tpl of tpls) {
    const steps = await db
      .select()
      .from(workflowStepsTable)
      .where(eq(workflowStepsTable.workflowId, tpl.id))
      .orderBy(asc(workflowStepsTable.stepOrder));
    result.push({ ...tpl, steps });
  }
  return result;
}

export async function getById(id: number): Promise<WorkflowWithSteps | null> {
  const [tpl] = await db
    .select()
    .from(workflowTemplatesTable)
    .where(eq(workflowTemplatesTable.id, id))
    .limit(1);
  if (!tpl) return null;
  const steps = await db
    .select()
    .from(workflowStepsTable)
    .where(eq(workflowStepsTable.workflowId, tpl.id))
    .orderBy(asc(workflowStepsTable.stepOrder));
  return { ...tpl, steps };
}

export async function create(
  input: TemplateInput,
): Promise<WorkflowWithSteps> {
  validateSteps(input.steps);
  return await db.transaction(async (tx) => {
    if (input.isDefault) {
      // Only one default per moduleId — unset others first.
      await tx
        .update(workflowTemplatesTable)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(workflowTemplatesTable.moduleId, input.moduleId));
    }
    const [tpl] = await tx
      .insert(workflowTemplatesTable)
      .values({
        moduleId: input.moduleId,
        nameLao: input.nameLao,
        nameEn: input.nameEn ?? "",
        description: input.description ?? "",
        isActive: input.isActive ?? true,
        isDefault: input.isDefault ?? false,
      })
      .returning();
    const steps = await tx
      .insert(workflowStepsTable)
      .values(
        input.steps.map((s) => ({
          workflowId: tpl.id,
          stepName: s.stepName,
          stepOrder: s.stepOrder,
          assignedRole: s.assignedRole,
          description: s.description ?? "",
          isTerminal: s.isTerminal,
          slaHours: s.slaHours ?? null,
        })),
      )
      .returning();
    return { ...tpl, steps: steps.sort((a, b) => a.stepOrder - b.stepOrder) };
  }).then(async (r) => {
    await cache.invalidate(CACHE_TAGS.WORKFLOWS).catch(() => {});
    return r;
  });
}

export async function update(
  id: number,
  input: Partial<TemplateInput>,
): Promise<WorkflowWithSteps | null> {
  if (input.steps) validateSteps(input.steps);
  const result = await db.transaction(async (tx) => {
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (input.moduleId !== undefined) updates.moduleId = input.moduleId;
    if (input.nameLao !== undefined) updates.nameLao = input.nameLao;
    if (input.nameEn !== undefined) updates.nameEn = input.nameEn;
    if (input.description !== undefined) updates.description = input.description;
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    const [tpl] = await tx
      .update(workflowTemplatesTable)
      .set(updates)
      .where(eq(workflowTemplatesTable.id, id))
      .returning();
    if (!tpl) return null;

    if (input.steps) {
      // Replace step set atomically.
      await tx
        .delete(workflowStepsTable)
        .where(eq(workflowStepsTable.workflowId, id));
      await tx.insert(workflowStepsTable).values(
        input.steps.map((s) => ({
          workflowId: id,
          stepName: s.stepName,
          stepOrder: s.stepOrder,
          assignedRole: s.assignedRole,
          description: s.description ?? "",
          isTerminal: s.isTerminal,
          slaHours: s.slaHours ?? null,
        })),
      );
    }

    if (input.isDefault) {
      await tx
        .update(workflowTemplatesTable)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(
          and(
            eq(workflowTemplatesTable.moduleId, tpl.moduleId),
            ne(workflowTemplatesTable.id, id),
          ),
        );
      await tx
        .update(workflowTemplatesTable)
        .set({ isDefault: true, updatedAt: new Date() })
        .where(eq(workflowTemplatesTable.id, id));
    }

    const steps = await tx
      .select()
      .from(workflowStepsTable)
      .where(eq(workflowStepsTable.workflowId, id))
      .orderBy(asc(workflowStepsTable.stepOrder));
    return { ...tpl, steps };
  });
  if (result) {
    await cache.invalidate(CACHE_TAGS.WORKFLOWS).catch(() => {});
  }
  return result;
}

export async function setDefault(
  id: number,
): Promise<WorkflowWithSteps | null> {
  const result = await db.transaction(async (tx) => {
    const [tpl] = await tx
      .select()
      .from(workflowTemplatesTable)
      .where(eq(workflowTemplatesTable.id, id))
      .limit(1);
    if (!tpl) return null;
    await tx
      .update(workflowTemplatesTable)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(
        and(
          eq(workflowTemplatesTable.moduleId, tpl.moduleId),
          ne(workflowTemplatesTable.id, id),
        ),
      );
    const [updated] = await tx
      .update(workflowTemplatesTable)
      .set({ isDefault: true, isActive: true, updatedAt: new Date() })
      .where(eq(workflowTemplatesTable.id, id))
      .returning();
    const steps = await tx
      .select()
      .from(workflowStepsTable)
      .where(eq(workflowStepsTable.workflowId, id))
      .orderBy(asc(workflowStepsTable.stepOrder));
    return { ...updated, steps };
  });
  if (result) await cache.invalidate(CACHE_TAGS.WORKFLOWS).catch(() => {});
  return result;
}

export async function remove(id: number): Promise<boolean> {
  const [removed] = await db
    .delete(workflowTemplatesTable)
    .where(eq(workflowTemplatesTable.id, id))
    .returning({ id: workflowTemplatesTable.id });
  if (removed) await cache.invalidate(CACHE_TAGS.WORKFLOWS).catch(() => {});
  return !!removed;
}

export const workflowTemplateService = {
  getDefaultForModule,
  listTemplates,
  getById,
  create,
  update,
  setDefault,
  remove,
};
