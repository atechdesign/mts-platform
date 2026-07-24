/**
 * Flow 05 (Task 8.1) — PURE source-freshness classification.
 *
 * Every monitoring projection reports whether its evidence is trustworthy right
 * now. A source is classified from its configuration + the age of its most
 * recent observation, NEVER from a hardcoded "online" flag:
 *
 *   not_configured — no source configured / disabled (nothing to trust)
 *   unavailable    — configured but never reported, or reported so long ago it is
 *                    past the hard staleness ceiling (treat as offline)
 *   stale          — reporting, but the newest observation is older than the
 *                    freshness window (show it, but flag it as not-live)
 *   live           — a fresh observation within the freshness window
 *
 * Times are epoch-millis so this stays pure + deterministic (no `new Date()`).
 */

export type FreshnessStatus = "live" | "stale" | "unavailable" | "not_configured";

export interface FreshnessPolicy {
  /** Newer than this (ms) → live. */
  freshWindowMs: number;
  /** Older than this (ms) → unavailable (offline). Between the two → stale. */
  staleCeilingMs: number;
}

export interface FreshnessInput {
  /** Is a source configured AND enabled? */
  configured: boolean;
  /** Epoch-ms of the most recent observation, or null if none ever received. */
  lastObservedAtMs: number | null;
  /** Epoch-ms "now" (caller supplies — keeps this pure). */
  nowMs: number;
  policy: FreshnessPolicy;
}

export interface FreshnessResult {
  status: FreshnessStatus;
  ageMs: number | null;
}

export function classifyFreshness(input: FreshnessInput): FreshnessResult {
  const { configured, lastObservedAtMs, nowMs, policy } = input;
  if (!configured) return { status: "not_configured", ageMs: null };
  if (lastObservedAtMs == null) return { status: "unavailable", ageMs: null };

  // A future timestamp (clock skew / spoofed device) is not evidence of
  // liveness — clamp negative age to 0 so it cannot masquerade as fresher.
  const ageMs = Math.max(0, nowMs - lastObservedAtMs);
  if (ageMs > policy.staleCeilingMs) return { status: "unavailable", ageMs };
  if (ageMs > policy.freshWindowMs) return { status: "stale", ageMs };
  return { status: "live", ageMs };
}

/** Default policy when a source declares none: 5-min fresh, 1-hour offline. */
export const DEFAULT_FRESHNESS_POLICY: FreshnessPolicy = {
  freshWindowMs: 5 * 60 * 1000,
  staleCeilingMs: 60 * 60 * 1000,
};

/** Worst status across sources — a projection is only as live as its weakest input. */
const RANK: Record<FreshnessStatus, number> = {
  live: 0,
  stale: 1,
  unavailable: 2,
  not_configured: 3,
};

export function worstFreshness(statuses: FreshnessStatus[]): FreshnessStatus {
  if (statuses.length === 0) return "not_configured";
  return statuses.reduce((worst, s) => (RANK[s] > RANK[worst] ? s : worst), "live");
}
