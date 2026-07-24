import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/**
 * OTP challenges for the e-signature approval flow.
 *
 * When an approver clicks "ອະນຸມັດ ແລະ ເຊັນ / Approve & Sign", a one-time code
 * is sent to their registered phone (Telbiz SMS) or email (SMTP) and stored
 * here — hashed, never plaintext — bound to the exact (approver, document,
 * step) it authorizes. The approve call re-derives the hash and consumes the
 * challenge atomically. This gates every approval on a fresh identity proof,
 * because approvals carry legal/tax weight.
 *
 * Self-healed on boot by ensureESignatureSchema() (src/lib/esignature-schema.ts)
 * so a cold DB migrates itself, matching the repo's hand-written-SQL idiom.
 */
export const approvalOtpChallengesTable = pgTable(
  "approval_otp_challenges",
  {
    id: serial("id").primaryKey(),
    // system_users.id of the approver the OTP was issued to.
    approverUserId: integer("approver_user_id").notNull(),
    // 'calc' (resource-calculation CAL/OBL) or 'permit' (E-Permit movement cert).
    docType: text("doc_type").notNull(),
    // The document's id — TEXT because calc ids look like "CALC-SD-36" and
    // permit ids like "MM-2026-001".
    entityId: text("entity_id").notNull(),
    // Workflow step index for calc; a sentinel 0 for permit (no per-step model).
    stepIndex: integer("step_index").notNull().default(0),
    // Delivery channel actually used.
    channel: text("channel").notNull(),
    // Masked destination stored for display/audit (e.g. "20****1234").
    contact: text("contact").notNull(),
    // sha256(code) hex — the plaintext code never touches the DB.
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    // Set once, atomically, when the code is accepted — enforces single-use.
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    // Task 5.3 hash-binding (columns healed by flow03-schema): the calc's stable
    // step key, input-version and frozen input hash captured at OTP issue. At
    // verify time these must still match the calc, so a code can't sign a calc
    // that was edited/amended after the code was sent. Null on legacy challenges
    // (and permits) → not enforced (backward compatible).
    stepKey: text("step_key"),
    expectedEntityVersion: integer("expected_entity_version"),
    inputHash: text("input_hash"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_aoc_binding").on(
      t.approverUserId,
      t.docType,
      t.entityId,
      t.stepIndex,
    ),
  ],
);
