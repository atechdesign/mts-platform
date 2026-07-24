// Local persistence helpers for wizard draft data. In a real backend, these
// would be replaced by API calls to companyVerifyService.
//
// Keeping draft state in localStorage means the user can close the tab and
// resume the wizard later without losing progress — a baseline UX requirement
// for any 8-step form. Per-step keys keep payload sizes manageable.
// allowed: ephemeral cross-page bridge — wizard draft survives tab close/refresh; no API for in-progress drafts yet

const KEY_PREFIX = "mts_company_verify:step_";

export function readDraft<T>(stepId: number): T | null {
  try {
    const raw = localStorage.getItem(`${KEY_PREFIX}${stepId}`); // allowed: ephemeral cross-page bridge — wizard draft for company verify steps
    if (raw) return JSON.parse(raw) as T;
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return null;
}

export function writeDraft<T>(stepId: number, data: T): void {
  try {
    localStorage.setItem(`${KEY_PREFIX}${stepId}`, JSON.stringify(data)); // allowed: ephemeral cross-page bridge — wizard draft for company verify steps
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

export function clearAllDrafts(): void {
  try {
    for (let i = 1; i <= 8; i++) {
      localStorage.removeItem(`${KEY_PREFIX}${i}`); // allowed: ephemeral cross-page bridge — clears wizard draft on submit/cancel
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}
