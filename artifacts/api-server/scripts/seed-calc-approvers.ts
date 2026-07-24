/**
 * Seed the THREE resource-calculation approver accounts used by the 3-signature
 * ໜັງສືຄິດໄລ່ OTP flow. Each is a REAL login that works on BOTH mts-admin-v3 and
 * mts-app-v3 (category "government" passes both app gates), and is enrolled with
 * a dummy-but-visible signature + stamp + OTP contact (phone/email) so it can
 * OTP-approve its own workflow step end-to-end.
 *
 * Role → signature column on the calc letter:
 *   officer          (ວິຊາການຄິດໄລ່) → creator column (RIGHT)
 *   section_head     (ຫົວໜ້າພະແນກ)   → section column (MIDDLE)
 *   director_general (ຫົວໜ້າກົມ)      → director column (LEFT)  [+ stamp]
 *
 * The director's enrolled signature is what settleCalculationAfterPayment
 * auto-applies to the OBL certificate + E-Permit movement letter after payment.
 *
 * Idempotent. Run: tsx --env-file=.env scripts/seed-calc-approvers.ts
 */
import { pool } from "../src/db";
import { hashPassword } from "../src/lib/auth";
import {
  buildDummySignatureDataUrl,
  buildDummyStampDataUrl,
} from "../src/lib/dummy-esignature-assets";

const APPROVERS = [
  {
    email: "officer@mts.test",
    name: "ວິຊາການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    role: "officer",
    pw: "officer123",
    phone: "0205551001",
    dept: "ພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  },
  {
    email: "section-head@mts.test",
    name: "ຫົວໜ້າພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    role: "section_head",
    pw: "section123",
    phone: "0205551002",
    dept: "ພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  },
  {
    email: "director-general@mts.test",
    name: "ຫົວໜ້າກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    role: "director_general",
    pw: "director123",
    phone: "0205551003",
    dept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
  },
];

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const a of APPROVERS) {
      // 1) Upsert the login (government category → admin + mobile both accept it).
      const res = await client.query<{ id: number }>(
        `INSERT INTO system_users
           (name, email, role, department, phone, category, status,
            approval_status, password_hash, registered_at)
         VALUES ($1,$2,$3,$4,$5,'government','active','approved',$6,CURRENT_DATE::text)
         ON CONFLICT (email) DO UPDATE SET
           name          = EXCLUDED.name,
           role          = EXCLUDED.role,
           department    = EXCLUDED.department,
           phone         = COALESCE(NULLIF(system_users.phone, ''), EXCLUDED.phone),
           category      = 'government',
           status        = 'active',
           approval_status = 'approved',
           password_hash = EXCLUDED.password_hash,
           updated_at    = NOW()
         RETURNING id`,
        [a.name, a.email, a.role, a.dept, a.phone, hashPassword(a.pw)],
      );
      const id = res.rows[0]!.id;

      // 2) Enroll a visible dummy signature + stamp so the OTP-approve flow can
      //    snapshot them onto the document at signing time.
      const input = { id, name: a.name, email: a.email, role: a.role };
      const signature = buildDummySignatureDataUrl(input);
      const stamp = buildDummyStampDataUrl(input);
      await client.query(
        `UPDATE system_users
            SET signature_image = $1,
                signature_kind = 'upload',
                stamp_image = $2,
                signature_updated_at = NOW(),
                updated_at = NOW()
          WHERE id = $3`,
        [signature, stamp, id],
      );
      console.log(
        `  👤 ${a.email.padEnd(26)} pw=${a.pw.padEnd(12)} role=${a.role.padEnd(16)} id=${id} (signature+stamp enrolled)`,
      );
    }
    await client.query("COMMIT");
    console.log(
      "\n✨ 3 calc approvers seeded — login works on mts-admin-v3 + mts-app-v3.\n",
    );
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ seed-calc-approvers failed:", err);
  process.exit(1);
});
