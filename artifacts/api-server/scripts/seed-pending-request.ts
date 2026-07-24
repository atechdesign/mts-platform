/**
 * Seed a single pending quota-plan request via the real service path
 * so we can verify the inbox UI shows it.
 *
 * Run: tsx --env-file=.env scripts/seed-pending-request.ts
 */
import { pool } from "../src/db";
import { QuotasDbService } from "../src/services/quotas-db.service";

async function main() {
  const r = await QuotasDbService.submitRequest(
    "quota_plan",
    {
      year: 2027,
      tin: "INBOX-TEST-TIN",
      companyName: "Inbox Demo Co.",
      mineralType: "copper",
      unit: "ກຼາມ",
      planAmount: "12000",
      note: "Browser verification submission",
    },
    { userId: 999, role: "company", name: "Inbox Demo" },
  );
  console.log(
    `seeded plan id=${r.request.id}, status=${(r.request as any).approvalStatus}, workflowId=${(r.request as any).workflowId}`,
  );
}

main()
  .catch((e) => {
    console.error("FAILED", e);
    process.exit(1);
  })
  .finally(async () => await pool.end());
