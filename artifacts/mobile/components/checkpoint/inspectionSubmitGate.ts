// Pure, side-effect-free gate for the checkpoint inspection submit button.
// Extracted from app/checkpoint-duties.tsx so the "can this be submitted yet?"
// rules are unit-testable without React/react-native. The screen disables the
// submit button and renders an inline hint from this result instead of relying
// on Alert.alert, which does not render on Expo web.
import type {
  CheckpointChecklistTemplate,
  InspectionChecklistAnswer,
  InspectionResult,
} from "@/lib/checkpoint-inspection";

export type InspectionSubmitGate = {
  /** Labels of required items still left on N/A (language-aware). */
  missingRequired: string[];
  /** A fail result was chosen but no overall note was written. */
  needsFailNote: boolean;
  /** All blocking preconditions satisfied — safe to POST the inspection. */
  canSubmit: boolean;
};

export function evaluateInspectionSubmitGate(params: {
  template: CheckpointChecklistTemplate | null;
  answers: Record<string, InspectionChecklistAnswer>;
  finalResult: InspectionResult;
  notes: string;
  lo: boolean;
}): InspectionSubmitGate {
  const { template, answers, finalResult, notes, lo } = params;

  const missingRequired = !template
    ? []
    : template.items
        .filter((item) => item.required && answers[item.key]?.result === "na")
        .map(
          (item) =>
            (lo ? item.labelLao : item.labelEn || item.labelLao) || item.key,
        );

  const needsFailNote = finalResult === "fail" && notes.trim().length === 0;

  const canSubmit =
    !!template && missingRequired.length === 0 && !needsFailNote;

  return { missingRequired, needsFailNote, canSubmit };
}
