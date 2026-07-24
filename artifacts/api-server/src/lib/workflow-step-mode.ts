export interface WorkflowStepModeLike {
  stepType?: string | null;
  /** Admin workflow-builder flag ("APPROVE steps — skip the manual approver
   *  click, advance immediately"). Steps like the post-payment certificate
   *  issuance step are saved with stepType="api" (a descriptive category —
   *  "server-side step that calls an external endpoint") PLUS
   *  autoApprove=true (the actual behavioral flag). Only matching on
   *  stepType==="auto" missed these, leaving every request permanently
   *  stuck waiting for a human on a step nobody's role could ever satisfy. */
  autoApprove?: boolean | null;
}

export interface AutoStepAdvanceResult {
  autoStepIndexes: number[];
  finalized: boolean;
  nextStepIndex: number;
  pendingStepIndex: number | null;
}

export function isAutoWorkflowStep(
  step: WorkflowStepModeLike | null | undefined,
): boolean {
  if (!step) return false;
  if (String(step.stepType ?? "").trim().toLowerCase() === "auto") return true;
  return step.autoApprove === true;
}

/**
 * After a human/system decision completes `fromStepIndex`, skip any following
 * `auto` steps and return either the next manual step or final approval.
 * Indexes are 0-based. Pass -1 after submission to handle a leading auto step.
 */
export function advancePastAutoWorkflowSteps(
  steps: readonly WorkflowStepModeLike[] | null | undefined,
  fromStepIndex: number,
): AutoStepAdvanceResult {
  const safeSteps = Array.isArray(steps) ? steps : [];
  if (safeSteps.length === 0) {
    return {
      autoStepIndexes: [],
      finalized: true,
      nextStepIndex: 0,
      pendingStepIndex: null,
    };
  }

  const autoStepIndexes: number[] = [];
  let cursor = Math.max(-1, Number(fromStepIndex) || 0) + 1;
  while (cursor < safeSteps.length && isAutoWorkflowStep(safeSteps[cursor])) {
    autoStepIndexes.push(cursor);
    cursor += 1;
  }

  const finalized = cursor >= safeSteps.length;
  return {
    autoStepIndexes,
    finalized,
    nextStepIndex: finalized ? safeSteps.length - 1 : cursor,
    pendingStepIndex: finalized ? null : cursor,
  };
}
