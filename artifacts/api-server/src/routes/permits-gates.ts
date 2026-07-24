/**
 * Pure gate helpers extracted from permits.ts so they can be unit-tested
 * without pulling in the DB pool / express. The route file imports + re-
 * exports them for backward compat.
 *
 * REGRESSION GUARD: The auto_from_calculation branch in `canSubmitPermit`
 * is intentional — when the commitment step is the LAST step of the
 * resource-calculation workflow (because E-Permit is filtered out),
 * advancing it sets calc.status to "approved", not "pending_permit".
 * Without that branch every auto-create would 409 (Bug 5).
 */

export interface CanSubmitPermitArgs {
  calcStatus: string;
  source?: string;
}

export function canSubmitPermit(args: CanSubmitPermitArgs): boolean {
  if (args.calcStatus === "pending_permit") return true;
  if (
    args.source === "auto_from_calculation" &&
    args.calcStatus === "approved"
  ) {
    return true;
  }
  return false;
}
