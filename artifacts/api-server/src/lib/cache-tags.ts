/**
 * Cache tag constants + dependency graph.
 *
 * A "tag" groups together cache keys that share an invalidation
 * lifecycle. When you mutate a resource you invalidate its tag — and
 * every dependent tag listed in TAG_DEPENDENCIES — so all derived
 * caches refresh on the next read.
 *
 * Use the constants below (never raw strings) so renames stay safe.
 */

export const CACHE_TAGS = {
  COMPANIES: "companies",
  COMPANY_MACHINERIES: "company-machineries",
  COMPANY_VERIFICATIONS: "company-verifications",
  CONCESSIONS: "concession-projects",
  QUOTAS: "quotas",
  QUOTA_SALES: "quota-sales",
  QUOTA_FINES: "quota-fines",
  MASTER_DATA: "master-data",
  AI_KNOWLEDGE: "ai-knowledge",
  PRODUCTION: "production",
  TRANSPORT: "transport",
  NOTIFICATIONS: "notifications",
  LAOFIDA: "laofida",
  GOV_REVENUE: "gov-revenue",
  CUSTOMS: "customs",
  CMS: "cms",
  LIFMIS: "lifmis",
  MINERALS: "minerals",
  REGISTRATIONS: "registrations",
  WORKFLOWS: "workflow-templates",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/**
 * Cascading invalidation graph.
 *
 * Reading: when `invalidate(X)` is called, the cache layer also
 * invalidates everything in TAG_DEPENDENCIES[X] (and their dependencies,
 * transitively). The intent is to keep DERIVED caches fresh whenever the
 * SOURCE they denormalize from changes.
 *
 * Editing rules:
 *   - Add a dependency from A → [B, C] when B and C cache values that
 *     reference A's denormalized fields (e.g. quota rows embed
 *     `companyName`, so quotas depend on companies).
 *   - Keep the graph acyclic. Cycles cause unbounded invalidation.
 *   - Err on the side of MORE cascading. We optimize for freshness over
 *     hit ratio (per project requirement).
 */
export const TAG_DEPENDENCIES: Record<string, readonly string[]> = {
  [CACHE_TAGS.COMPANIES]: [
    CACHE_TAGS.CONCESSIONS,
    CACHE_TAGS.QUOTAS,
    CACHE_TAGS.QUOTA_SALES,
    CACHE_TAGS.MASTER_DATA,
    CACHE_TAGS.COMPANY_MACHINERIES,
    CACHE_TAGS.COMPANY_VERIFICATIONS,
    CACHE_TAGS.PRODUCTION,
    CACHE_TAGS.TRANSPORT,
    CACHE_TAGS.GOV_REVENUE,
    CACHE_TAGS.CUSTOMS,
  ],
  [CACHE_TAGS.CONCESSIONS]: [],
  [CACHE_TAGS.GOV_REVENUE]: [],
  [CACHE_TAGS.CUSTOMS]: [],
  [CACHE_TAGS.QUOTAS]: [CACHE_TAGS.QUOTA_SALES, CACHE_TAGS.QUOTA_FINES],
  [CACHE_TAGS.QUOTA_SALES]: [],
  [CACHE_TAGS.QUOTA_FINES]: [],
  [CACHE_TAGS.MASTER_DATA]: [],
  [CACHE_TAGS.COMPANY_MACHINERIES]: [],
  [CACHE_TAGS.COMPANY_VERIFICATIONS]: [],
  [CACHE_TAGS.AI_KNOWLEDGE]: [],
  [CACHE_TAGS.PRODUCTION]: [],
  [CACHE_TAGS.TRANSPORT]: [],
  [CACHE_TAGS.NOTIFICATIONS]: [],
  [CACHE_TAGS.LAOFIDA]: [],
  [CACHE_TAGS.CMS]: [],
  [CACHE_TAGS.LIFMIS]: [],
  [CACHE_TAGS.MINERALS]: [],
  [CACHE_TAGS.REGISTRATIONS]: [],
  [CACHE_TAGS.WORKFLOWS]: [],
};

/**
 * Expand a tag (or list of tags) into the full set including all
 * transitive dependents. Used by `cache.invalidate()` to figure out
 * which tag sets to wipe.
 */
export function expandTags(input: string | string[]): string[] {
  const seed = Array.isArray(input) ? input : [input];
  const seen = new Set<string>();
  const stack = [...seed];
  while (stack.length) {
    const t = stack.pop()!;
    if (seen.has(t)) continue;
    seen.add(t);
    const deps = TAG_DEPENDENCIES[t] ?? [];
    for (const d of deps) if (!seen.has(d)) stack.push(d);
  }
  return Array.from(seen);
}
