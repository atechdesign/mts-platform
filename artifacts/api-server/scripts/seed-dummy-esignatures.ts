/**
 * Seed local dummy signatures/stamps and OTP contacts for workflow approvers.
 *
 * Scope:
 * - Active approved government/admin approvers only.
 * - Preserves real uploaded signatures.
 * - Replaces missing/tiny placeholder signatures.
 * - Adds missing stamps with a clearly marked dummy seal.
 * - Ensures the displayed approver names on MTS-63570 exist as system_users.
 * - Repairs MTS-63570 signed snapshots so the current page renders visible
 *   dummy signature/stamp assets immediately.
 *
 * Run: tsx --env-file=.env scripts/seed-dummy-esignatures.ts
 */
import { pool } from "../src/db";
import { hashPassword } from "../src/lib/auth";
import {
  buildDummySignatureDataUrl,
  buildDummyStampDataUrl,
  isMissingOrPlaceholderSignature,
  isMissingOrPlaceholderStamp,
  normalizeOtpContactPatch,
  shouldSeedDummyESignatureForUser,
} from "../src/lib/dummy-esignature-assets";

type UserRow = {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string | null;
  phone: string | null;
  status: string;
  category: string;
  approval_status: string;
  signature_image: string | null;
  signature_kind: string | null;
  stamp_image: string | null;
};

type CalcRow = {
  id: string;
  workflow_steps: unknown;
};

type WorkflowStep = Record<string, any>;

const TARGET_CALC_IDS = ["#MTS-63570", "MTS-63570"];
const NEW_DUMMY_PASSWORD = "dummy123";

function parseJsonArray(value: unknown): WorkflowStep[] {
  if (Array.isArray(value)) return value as WorkflowStep[];
  if (typeof value === "string") {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  }
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function userSnapshot(user: UserRow, step: WorkflowStep) {
  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    positionName: text(step.role) || user.role,
    deptName: user.department || "",
    divName: "",
    ministryName: "",
  };
}

async function getUserById(client: any, id: unknown): Promise<UserRow | null> {
  const numericId = Number(id);
  if (!Number.isFinite(numericId) || numericId <= 0) return null;
  const result = await client.query<UserRow>(
    `SELECT id, name, email, role, department, phone, status, category,
            approval_status, signature_image, signature_kind, stamp_image
       FROM system_users
      WHERE id = $1
      LIMIT 1`,
    [numericId],
  );
  return result.rows[0] ?? null;
}

async function getUserByName(client: any, name: string): Promise<UserRow | null> {
  const result = await client.query<UserRow>(
    `SELECT id, name, email, role, department, phone, status, category,
            approval_status, signature_image, signature_kind, stamp_image
       FROM system_users
      WHERE LOWER(name) = LOWER($1)
      ORDER BY id
      LIMIT 1`,
    [name],
  );
  return result.rows[0] ?? null;
}

async function reloadUser(client: any, id: number): Promise<UserRow> {
  const user = await getUserById(client, id);
  if (!user) throw new Error(`Failed to reload system_user id=${id}`);
  return user;
}

async function updateUserPatch(
  client: any,
  user: UserRow,
  patch: Record<string, unknown>,
): Promise<UserRow> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;
  for (const [key, value] of Object.entries(patch)) {
    fields.push(`${key} = $${idx}`);
    values.push(value);
    idx += 1;
  }
  if (fields.length === 0) return user;
  fields.push(`updated_at = NOW()`);
  values.push(user.id);
  await client.query(
    `UPDATE system_users
        SET ${fields.join(", ")}
      WHERE id = $${idx}`,
    values,
  );
  return reloadUser(client, user.id);
}

async function ensureDisplayedApproverUsers(client: any, calc: CalcRow) {
  const steps = parseJsonArray(calc.workflow_steps);
  const ensured = new Map<string, UserRow>();
  let inserted = 0;

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    const name = text(step.name);
    if (!name || step.stepType !== "approve") continue;

    const existing = await getUserByName(client, name);
    if (existing) {
      ensured.set(name, existing);
      continue;
    }

    const assigned =
      (await getUserById(client, step.approverUserId)) ??
      (Array.isArray(step.approverUserIds)
        ? await getUserById(client, step.approverUserIds[0])
        : null);
    const email = `dummy-approver-${calc.id.replace(/[^a-z0-9]+/gi, "").toLowerCase()}-${i}@mts.local`;
    const result = await client.query<UserRow>(
      `INSERT INTO system_users
         (name, email, role, department, phone, status, category,
          approval_status, password_hash, registered_at)
       VALUES ($1, $2, $3, $4, '', 'active', 'government',
               'approved', $5, CURRENT_DATE::text)
       ON CONFLICT (email) DO UPDATE SET
          name = EXCLUDED.name,
          role = EXCLUDED.role,
          department = EXCLUDED.department,
          status = 'active',
          category = 'government',
          approval_status = 'approved',
          updated_at = NOW()
       RETURNING id, name, email, role, department, phone, status, category,
                 approval_status, signature_image, signature_kind, stamp_image`,
      [
        name,
        email,
        assigned?.role || "tax_director",
        assigned?.department || "",
        hashPassword(NEW_DUMMY_PASSWORD),
      ],
    );
    let user = result.rows[0];
    user = await updateUserPatch(client, user, normalizeOtpContactPatch(user));
    ensured.set(name, user);
    inserted += 1;
    console.log(`[dummy-esign] inserted displayed approver ${user.id} ${user.email}`);
  }

  return { ensured, inserted };
}

async function seedEligibleUsers(client: any) {
  const result = await client.query<UserRow>(
    `SELECT id, name, email, role, department, phone, status, category,
            approval_status, signature_image, signature_kind, stamp_image
       FROM system_users
      ORDER BY id`,
  );

  const stats = {
    eligible: 0,
    signaturesUpdated: 0,
    signaturesPreserved: 0,
    stampsUpdated: 0,
    phonesFilled: 0,
    emailsFilled: 0,
  };

  for (const row of result.rows) {
    if (!shouldSeedDummyESignatureForUser(row)) continue;
    stats.eligible += 1;

    const patch: Record<string, unknown> = {};
    const contact = normalizeOtpContactPatch(row);
    if (contact.email) {
      patch.email = contact.email;
      stats.emailsFilled += 1;
    }
    if (contact.phone) {
      patch.phone = contact.phone;
      stats.phonesFilled += 1;
    }

    if (isMissingOrPlaceholderSignature(row.signature_image)) {
      const nextSignature = buildDummySignatureDataUrl(row);
      if (row.signature_image !== nextSignature) {
        patch.signature_image = nextSignature;
        patch.signature_kind = "upload";
        patch.signature_updated_at = new Date();
        stats.signaturesUpdated += 1;
      }
    } else {
      stats.signaturesPreserved += 1;
    }

    if (isMissingOrPlaceholderStamp(row.stamp_image)) {
      const nextStamp = buildDummyStampDataUrl(row);
      if (row.stamp_image !== nextStamp) {
        patch.stamp_image = nextStamp;
        patch.signature_updated_at = new Date();
        stats.stampsUpdated += 1;
      }
    }

    await updateUserPatch(client, row, patch);
  }

  return stats;
}

async function repairTargetCalculation(client: any, calc: CalcRow) {
  const steps = parseJsonArray(calc.workflow_steps);
  const nameToUser = new Map<string, UserRow>();
  const users = await client.query<UserRow>(
    `SELECT id, name, email, role, department, phone, status, category,
            approval_status, signature_image, signature_kind, stamp_image
       FROM system_users`,
  );
  for (const user of users.rows) nameToUser.set(user.name, user);

  const stats = {
    relinkedSteps: 0,
    snapshotsRepaired: 0,
  };

  for (const step of steps) {
    const name = text(step.name);
    if (!name || step.stepType !== "approve") continue;
    const user = nameToUser.get(name);
    if (!user) continue;

    const snap = userSnapshot(user, step);
    step.approver = user.name;
    step.approverEmail = user.email;
    step.approverEmails = [user.email];
    step.approverUserId = String(user.id);
    step.approverUserIds = [String(user.id)];
    step.approverUser = snap;
    step.approverUsers = [snap];
    stats.relinkedSteps += 1;

    if (step.eSignature) {
      const nextSignature = isMissingOrPlaceholderSignature(
        step.eSignature.signatureImage,
      )
        ? user.signature_image
        : step.eSignature.signatureImage;
      const nextStamp = isMissingOrPlaceholderStamp(step.eSignature.stampImage)
        ? user.stamp_image
        : step.eSignature.stampImage;
      step.eSignature = {
        ...step.eSignature,
        approverUserId: String(user.id),
        approverName: user.name,
        approverRole: user.role,
        signatureImage: nextSignature,
        ...(nextStamp ? { stampImage: nextStamp } : {}),
      };
      stats.snapshotsRepaired += 1;
    }
  }

  await client.query(
    `UPDATE calculations
        SET workflow_steps = $1::jsonb
      WHERE id = $2`,
    [JSON.stringify(steps), calc.id],
  );

  return stats;
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const calcResult = await client.query<CalcRow>(
      `SELECT id, workflow_steps
         FROM calculations
        WHERE id = ANY($1::text[])
        LIMIT 1`,
      [TARGET_CALC_IDS],
    );
    const calc = calcResult.rows[0] ?? null;

    const displayed = calc
      ? await ensureDisplayedApproverUsers(client, calc)
      : { ensured: new Map<string, UserRow>(), inserted: 0 };
    const userStats = await seedEligibleUsers(client);
    const calcStats = calc
      ? await repairTargetCalculation(client, calc)
      : { relinkedSteps: 0, snapshotsRepaired: 0 };

    await client.query("COMMIT");

    console.log("[dummy-esign] OK");
    console.log(
      JSON.stringify(
        {
          displayedApproversInserted: displayed.inserted,
          displayedApproversEnsured: displayed.ensured.size,
          ...userStats,
          ...calcStats,
          targetCalculation: calc?.id ?? null,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[dummy-esign] FAILED", error);
  process.exit(1);
});
