import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const tz = { withTimezone: true } as const;

/**
 * Flow 04 (Task 6.1) — versioned transport scenario rules. The government
 * publishes rules; a movement request is classified direct_permit / quality_
 * required by the highest-priority PUBLISHED match (see lib/transport-scenario-
 * policy.ts). One published version per key (partial unique index).
 */
export const transportScenarioRulesTable = pgTable(
  "transport_scenario_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    version: integer("version").notNull().default(1),
    priority: integer("priority").notNull().default(100),
    condition: jsonb("condition").notNull(), // typed condition snapshot
    outcome: text("outcome").notNull(), // direct_permit | quality_required
    status: text("status").notNull().default("draft"), // draft | published | retired
    effectiveFrom: timestamp("effective_from", tz),
    effectiveTo: timestamp("effective_to", tz),
    publishedByUserId: integer("published_by_user_id"),
    definitionHash: text("definition_hash"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uniq_scenario_key_version").on(t.key, t.version),
    index("idx_scenario_status").on(t.status, t.priority),
  ],
);

/**
 * Flow 04 (Task 6.1) — a company's single movement request. The API resolves the
 * scenario and snapshots the decision (rule + input hash) so later rule edits
 * never change an in-flight request. Carries all downstream links (adopted case
 * / child quality / SD / movement case / tax / payment / permit).
 */
export const transportMovementRequestsTable = pgTable(
  "transport_movement_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: integer("company_id"),
    concessionProjectId: integer("concession_project_id"),
    annualCertificateId: uuid("annual_certificate_id"),
    annualAllocationId: uuid("annual_allocation_id"),
    quotaPlanId: integer("quota_plan_id"),
    salesPlanId: integer("sales_plan_id"),
    mineral: text("mineral"),
    quantity: numeric("quantity"),
    unit: text("unit"),
    origin: text("origin"),
    destination: text("destination"),
    destinationType: text("destination_type"),
    checkpointId: text("checkpoint_id"),
    route: text("route"),
    transportMode: text("transport_mode"),
    movementDate: timestamp("movement_date", tz),
    // Optional candidate existing standalone SD/case to ADOPT (quality_required).
    candidateExistingSdId: integer("candidate_existing_sd_id"),
    adoptionFactsHash: text("adoption_facts_hash"), // immutable once bound
    status: text("status").notNull().default("draft"),
    // Snapshotted scenario decision.
    scenarioRuleKey: text("scenario_rule_key"),
    scenarioRuleVersion: integer("scenario_rule_version"),
    scenarioOutcome: text("scenario_outcome"),
    decisionInputHash: text("decision_input_hash"),
    decisionAt: timestamp("decision_at", tz),
    // Downstream links.
    adoptedCaseId: uuid("adopted_case_id"),
    childQualityRequestId: uuid("child_quality_request_id"),
    salesDeclarationId: integer("sales_declaration_id"),
    movementCaseId: uuid("movement_case_id"),
    taxDeclarationId: text("tax_declaration_id"),
    paymentOrderId: uuid("payment_order_id"),
    permitId: text("permit_id"),
    lockVersion: integer("lock_version").notNull().default(0),
    createdByUserId: integer("created_by_user_id"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", tz),
  },
  (t) => [
    index("idx_tmr_company").on(t.companyId, t.status),
    index("idx_tmr_sales_plan").on(t.salesPlanId),
  ],
);

/** Immutable request snapshot/diff per revision — (request_id, revision_no) unique. */
export const transportMovementRequestRevisionsTable = pgTable(
  "transport_movement_request_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id").notNull(),
    revisionNo: integer("revision_no").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    diff: jsonb("diff"),
    createdByUserId: integer("created_by_user_id"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_tmr_revision").on(t.requestId, t.revisionNo)],
);

export type TransportScenarioRule = typeof transportScenarioRulesTable.$inferSelect;
export type TransportMovementRequest = typeof transportMovementRequestsTable.$inferSelect;
export type TransportMovementRequestRevision = typeof transportMovementRequestRevisionsTable.$inferSelect;
