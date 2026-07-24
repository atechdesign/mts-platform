import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * Versioned, module-scoped shared formula plane (Workflow v2 — Phase 0 / Task 0.5,
 * ADR 0006 E10).
 *
 * Replaces in-place mutation / hard-delete of the legacy `formulas` table for the
 * workflow fee/tax modules with a draft → published → retired lifecycle:
 *   - one immutable row per (module, version); a superseding change is a NEW row
 *   - at most one *published* version is effective at any timestamp per module
 *     (enforced by a tstzrange exclusion constraint — see workflow-formula-schema.ts)
 *   - a fee/tax service resolves the effective published version at assessment
 *     time and snapshots its UUID/version/expression/hash; missing → 422 CONFIG_MISSING
 *
 * The legacy `formulas` rows stay read-only-compatible; the boot self-heal maps a
 * valid active annual formula into version 1 with provenance and never mutates or
 * deletes its source row.
 *
 * NOTE (this repo's idiom): the authoritative DDL that runs on boot is the
 * idempotent self-heal in src/lib/workflow-formula-schema.ts (mirroring
 * drizzle/0028_workflow_formula_versions.sql). This Drizzle schema drives query
 * types + drizzle-zod and MUST stay column-for-column consistent with that SQL.
 */

const tz = { withTimezone: true, mode: "string" } as const;

export const workflowFormulaVersionsTable = pgTable(
  "workflow_formula_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // e.g. annual_plan_certificate_fee | quality_inspection_fee | transport_authorization_tax
    moduleKey: text("module_key").notNull(),
    version: integer("version").notNull(),
    // Safe arithmetic expression evaluated by src/lib/formula-evaluator.ts (NO eval).
    expression: text("expression").notNull(),
    // Typed/whitelisted variable declarations: [{ name, type: "number", unit?, description? }].
    variables: jsonb("variables").notNull().default(sql`'[]'::jsonb`),
    currency: text("currency"),
    unit: text("unit"),
    status: text("status").notNull().default("draft"), // draft | published | retired
    effectiveFrom: timestamp("effective_from", tz),
    effectiveTo: timestamp("effective_to", tz),
    supersedesId: uuid("supersedes_id"),
    // Deterministic SHA-256 over the canonical (expression + variables + currency + unit).
    contentHash: text("content_hash").notNull(),
    publishedByUserId: integer("published_by_user_id"),
    publishedAt: timestamp("published_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", tz),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    uniqueIndex("uniq_wfv_module_version").on(t.moduleKey, t.version),
    index("idx_wfv_module_status").on(t.moduleKey, t.status),
    index("idx_wfv_effective").on(t.moduleKey, t.effectiveFrom, t.effectiveTo),
  ],
);

export type WorkflowFormulaVersion = typeof workflowFormulaVersionsTable.$inferSelect;
export type NewWorkflowFormulaVersion = typeof workflowFormulaVersionsTable.$inferInsert;
