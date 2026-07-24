// Unified notification core — the ONE choke point for user-facing notifications.
//
// createNotification():
//   1. writes a row into the existing `notifications` table (in-app inbox), and
//   2. fires a OneSignal push to the resolved recipients (best-effort).
//
// Both steps are best-effort and time-bounded so a notification never blocks or
// breaks the parent request/transaction. The legacy quota/sales `notify()` now
// delegates here, so every existing call also pushes.

import { pool } from "../db";
import { canonicalRoleId, APPROVER_ROLES } from "../middlewares/require-role";
import { pushToExternalIds } from "./onesignal";

export interface NotifyArgs {
  type: string;
  titleLo: string;
  titleEn: string;
  messageLo: string;
  messageEn: string;
  /** A canonical role id (e.g. "admin"), or the special value "approver" = all approver roles. */
  recipientRole?: string | null;
  /** Target a specific user by email. */
  recipientEmail?: string | null;
  /** Target specific users directly by MTS user id (skips role/email resolution). */
  recipientUserIds?: Array<string | number>;
  /** Target every active staff user linked to this company id. */
  recipientCompanyId?: number | string | null;
  /** Target a company by its (Lao) name when the id isn't on hand — best-effort. */
  recipientCompanyName?: string | null;
  link?: string;
  actorName?: string;
  entityId?: number | string;
}

interface InboxRecipient {
  recipientEmail: string | null;
  recipientRole: string | null;
}

function normalizeEmail(value: unknown): string | null {
  const email = String(value ?? "").trim().toLowerCase();
  return email.includes("@") ? email : null;
}

function rememberEmail(target: Map<string, string>, value: unknown): void {
  const email = normalizeEmail(value);
  if (email) target.set(email, email);
}

async function resolveInboxRecipients(a: NotifyArgs): Promise<InboxRecipient[]> {
  const emails = new Map<string, string>();
  const role = String(a.recipientRole ?? "").trim() || null;
  const hasSpecificTarget =
    Boolean(normalizeEmail(a.recipientEmail)) ||
    Boolean(role) ||
    Boolean(a.recipientUserIds?.length) ||
    (a.recipientCompanyId != null && String(a.recipientCompanyId).trim().length > 0) ||
    Boolean(String(a.recipientCompanyName ?? "").trim());

  rememberEmail(emails, a.recipientEmail);

  try {
    if (a.recipientUserIds && a.recipientUserIds.length) {
      const ids = Array.from(
        new Set(a.recipientUserIds.map((x) => String(x).trim()).filter(Boolean)),
      );
      if (ids.length) {
        const r = await pool.query(
          `SELECT email
             FROM system_users
            WHERE id::text = ANY($1::text[])
              AND email IS NOT NULL
              AND COALESCE(status, 'active') = 'active'`,
          [ids],
        );
        for (const row of r.rows) rememberEmail(emails, row.email);
      }
    }

    if (a.recipientCompanyId != null && String(a.recipientCompanyId).trim().length) {
      const r = await pool.query(
        `SELECT email
           FROM system_users
          WHERE company_id = $1
            AND email IS NOT NULL
            AND COALESCE(status, 'active') = 'active'`,
        [a.recipientCompanyId],
      );
      for (const row of r.rows) rememberEmail(emails, row.email);
    }

    if (a.recipientCompanyName && String(a.recipientCompanyName).trim()) {
      const r = await pool.query(
        `SELECT u.email
           FROM system_users u
           JOIN companies c ON u.company_id = c.id
          WHERE COALESCE(u.status, 'active') = 'active'
            AND u.email IS NOT NULL
            AND lower(c.name_lao) = lower($1)`,
        [String(a.recipientCompanyName).trim()],
      );
      for (const row of r.rows) rememberEmail(emails, row.email);
    }
  } catch (e) {
    console.warn("[notify] inbox recipient resolve failed:", (e as Error).message);
    if (!role) return [];
  }

  if (emails.size > 0) {
    const keepRoleWithEmail = Boolean(normalizeEmail(a.recipientEmail) && role);
    return Array.from(emails.values()).map((email) => ({
      recipientEmail: email,
      recipientRole: keepRoleWithEmail ? role : null,
    }));
  }

  if (role) return [{ recipientEmail: null, recipientRole: role }];
  return hasSpecificTarget ? [] : [{ recipientEmail: null, recipientRole: null }];
}

// Best-effort insert into the notifications inbox table (raw SQL — the table is
// not Drizzle-managed). Races a 3s timeout so a stalled DB never stalls callers.
async function insertNotificationRow(a: NotifyArgs): Promise<void> {
  try {
    const recipients = await resolveInboxRecipients(a);
    if (recipients.length === 0) return;
    const insert = Promise.all(
      recipients.map((recipient) =>
        pool.query(
          `INSERT INTO notifications
            (type, title_lo, title_en, message_lo, message_en,
             recipient_email, recipient_role, link, actor_name, entity_id, is_read, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, false, NOW())`,
          [
            a.type,
            a.titleLo,
            a.titleEn,
            a.messageLo,
            a.messageEn,
            recipient.recipientEmail,
            recipient.recipientRole,
            a.link ?? null,
            a.actorName ?? null,
            a.entityId != null ? String(a.entityId) : null,
          ],
        ),
      ),
    );
    await Promise.race([
      insert,
      new Promise((_, rej) => setTimeout(() => rej(new Error("notify timeout")), 3000)),
    ]);
  } catch (e) {
    console.warn("[notify] inbox write failed:", (e as Error).message);
  }
}

// Resolve the push audience to a list of MTS user ids (= OneSignal external ids).
// Priority: explicit ids → email lookup → role broadcast.
async function resolveExternalIds(a: NotifyArgs): Promise<string[]> {
  if (a.recipientUserIds && a.recipientUserIds.length) {
    return Array.from(new Set(a.recipientUserIds.map((x) => String(x))));
  }
  const ids: string[] = [];
  try {
    if (a.recipientEmail) {
      const r = await pool.query(
        "SELECT id FROM system_users WHERE lower(email) = lower($1) LIMIT 1",
        [a.recipientEmail],
      );
      if (r.rows[0]?.id != null) ids.push(String(r.rows[0].id));
    }
    if (a.recipientCompanyId != null && String(a.recipientCompanyId).length) {
      const r = await pool.query(
        "SELECT id FROM system_users WHERE company_id = $1 AND COALESCE(status, 'active') = 'active'",
        [a.recipientCompanyId],
      );
      for (const row of r.rows) if (row.id != null) ids.push(String(row.id));
    }
    if (a.recipientCompanyName && String(a.recipientCompanyName).trim()) {
      // Best-effort: map a company name → its staff users via the companies table.
      const r = await pool.query(
        `SELECT u.id
           FROM system_users u
           JOIN companies c ON u.company_id = c.id
          WHERE COALESCE(u.status, 'active') = 'active'
            AND lower(c.name_lao) = lower($1)`,
        [String(a.recipientCompanyName).trim()],
      );
      for (const row of r.rows) if (row.id != null) ids.push(String(row.id));
    }
    if (a.recipientRole) {
      const want = String(a.recipientRole).toLowerCase().trim();
      const wantCanonical = canonicalRoleId(a.recipientRole);
      // system_users is the staff table (tens of rows) — fetch active staff and
      // match in JS because roles are stored as labels OR canonical ids.
      const r = await pool.query(
        "SELECT id, role FROM system_users WHERE COALESCE(status, 'active') = 'active'",
      );
      for (const row of r.rows) {
        const cr = canonicalRoleId(row.role);
        const match = want === "approver" ? APPROVER_ROLES.has(cr) : cr === wantCanonical;
        if (match && row.id != null) ids.push(String(row.id));
      }
    }
  } catch (e) {
    console.warn("[notify] recipient resolve failed:", (e as Error).message);
  }
  return Array.from(new Set(ids));
}

/** Write the in-app notification + fire the OneSignal push. Never throws. */
export async function createNotification(a: NotifyArgs): Promise<void> {
  await insertNotificationRow(a);
  try {
    const ids = await resolveExternalIds(a);
    await pushToExternalIds(ids, {
      titleEn: a.titleEn,
      titleLo: a.titleLo,
      messageEn: a.messageEn,
      messageLo: a.messageLo,
      url: a.link,
      data: {
        type: a.type,
        entityId: a.entityId != null ? String(a.entityId) : null,
        link: a.link ?? null,
      },
    });
  } catch (e) {
    console.warn("[notify] push step failed:", (e as Error).message);
  }
}

/** Notify all approver-role staff (registration/verification/plan/sales/movement queues). */
export function notifyApprovers(a: Omit<NotifyArgs, "recipientRole">): Promise<void> {
  return createNotification({ ...a, recipientRole: "approver" });
}

/** Notify a single user by email (e.g. the submitter/company on a decision). */
export function notifyUserByEmail(
  email: string | null | undefined,
  a: Omit<NotifyArgs, "recipientEmail" | "recipientRole">,
): Promise<void> {
  if (!email) return Promise.resolve();
  return createNotification({ ...a, recipientEmail: email });
}
