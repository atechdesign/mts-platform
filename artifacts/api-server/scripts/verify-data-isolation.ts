/**
 * E2E verification: company-role data isolation.
 *
 * Logs in as the seeded company-role user (company-aidc@mts.test) and
 * hits every scoped endpoint to confirm:
 *   - List endpoints return ONLY the user's company data
 *   - Detail endpoints for OTHER companies return 403
 *   - Government-role bypass still works (super_admin sees everything)
 *
 * Run: pnpm exec tsx --env-file=.env scripts/verify-data-isolation.ts
 *
 * Pre-req:
 *   1. mts-api-v3 running on :5001
 *   2. scripts/seed-company-test-user.ts already executed
 *   3. scripts/set-admin-password.ts already executed (admin@mts.test / admin123)
 */
const API = process.env.MTS_API_URL || "http://localhost:5001";

interface LoginRes {
  success: boolean;
  user?: { id: number; email: string; role: string };
  access_token?: string;
  error?: string;
}

async function login(email: string, password: string): Promise<string> {
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const json = (await res.json()) as LoginRes;
  if (!res.ok || !json.access_token) {
    throw new Error(
      `Login failed for ${email}: ${res.status} ${json.error ?? JSON.stringify(json)}`,
    );
  }
  return json.access_token;
}

async function get(token: string, path: string) {
  const res = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body };
}

function assert(condition: any, msg: string) {
  if (!condition) {
    console.error("  ❌ FAIL:", msg);
    process.exitCode = 1;
    return false;
  }
  console.log("  ✅", msg);
  return true;
}

function extractRows(body: any): any[] {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.data?.SALES_HISTORY)) return body.data.SALES_HISTORY;
  return [];
}

async function main() {
  const COMPANY_ID = 5; // SAKAI MINING — see seed-company-test-user.ts
  const COMPANY_TIN = "363118484900";

  console.log(`\n━━━ Pre-flight: API at ${API} ━━━`);
  const ping = await fetch(`${API}/api/auth/login`).catch((e) => null);
  if (!ping) {
    console.error("❌ API not reachable. Is mts-api-v3 running at :5001?");
    process.exit(1);
  }
  console.log("  ✅ API reachable");

  console.log("\n━━━ Login: company-aidc@mts.test (company role) ━━━");
  const companyToken = await login("company-aidc@mts.test", "company123");
  console.log("  ✅ Logged in");

  console.log("\n━━━ Login: admin@mts.test (super_admin role) ━━━");
  const adminToken = await login("admin@mts.test", "admin123");
  console.log("  ✅ Logged in");

  console.log("\n━━━ Test 1: GET /api/companies — should return ONLY 1 row ━━━");
  {
    const r = await get(companyToken, "/api/companies");
    assert(r.status === 200, `status 200 (got ${r.status})`);
    const rows = extractRows(r.body);
    assert(rows.length === 1, `1 row (got ${rows.length})`);
    assert(rows[0]?.id === COMPANY_ID, `row.id = ${COMPANY_ID}`);
  }

  console.log("\n━━━ Test 2: GET /api/companies/5 (own) — should be 200 ━━━");
  {
    const r = await get(companyToken, `/api/companies/${COMPANY_ID}`);
    assert(r.status === 200, `status 200 (got ${r.status})`);
    assert(r.body?.id === COMPANY_ID, `id matches`);
  }

  console.log("\n━━━ Test 3: GET /api/companies/1 (NOT own) — should be 403 ━━━");
  {
    const r = await get(companyToken, "/api/companies/1");
    assert(
      r.status === 403,
      `status 403 (got ${r.status}) body=${JSON.stringify(r.body).slice(0, 200)}`,
    );
    assert(r.body?.code === "FORBIDDEN", "code=FORBIDDEN");
  }

  console.log("\n━━━ Test 4: GET /api/calculations — only own company calcs ━━━");
  {
    const r = await get(companyToken, "/api/calculations");
    assert(r.status === 200, `status 200 (got ${r.status})`);
    const rows = extractRows(r.body);
    console.log(`  → returned ${rows.length} calculations`);
    const foreign = rows.filter(
      (row: any) =>
        row.companyId != null && Number(row.companyId) !== COMPANY_ID,
    );
    assert(
      foreign.length === 0,
      `no foreign-company calculations (found ${foreign.length})`,
    );
  }

  console.log("\n━━━ Test 5: GET /api/permits — only own company permits ━━━");
  {
    const r = await get(companyToken, "/api/permits");
    assert(r.status === 200, `status 200 (got ${r.status})`);
    const rows = extractRows(r.body);
    console.log(`  → returned ${rows.length} permits`);
    const foreign = rows.filter(
      (row: any) =>
        row.companyId != null && Number(row.companyId) !== COMPANY_ID,
    );
    assert(
      foreign.length === 0,
      `no foreign-company permits (found ${foreign.length})`,
    );
  }

  console.log("\n━━━ Test 6: GET /api/quota-summary — only own company rows ━━━");
  {
    const r = await get(companyToken, "/api/quota-summary");
    assert(r.status === 200, `status 200 (got ${r.status})`);
    // quota-summary aggregates many sources; check via company-name uniqueness
    const rows = extractRows(r.body);
    console.log(`  → returned ${rows.length} summary rows`);
    const foreignTins = new Set(
      rows
        .map((row: any) => row.tin)
        .filter((tin: any) => tin && tin !== COMPANY_TIN),
    );
    assert(
      foreignTins.size === 0,
      `no foreign TINs in summary (found: ${[...foreignTins].join(", ") || "none"})`,
    );
  }

  console.log("\n━━━ Test 7: GET /api/production/sales-declarations/rows ━━━");
  {
    const r = await get(
      companyToken,
      "/api/production/sales-declarations/rows",
    );
    assert(r.status === 200, `status 200 (got ${r.status})`);
    const rows = extractRows(r.body);
    console.log(`  → returned ${rows.length} declarations`);
    const foreign = rows.filter(
      (row: any) =>
        row.companyId != null && Number(row.companyId) !== COMPANY_ID,
    );
    assert(
      foreign.length === 0,
      `no foreign-company declarations (found ${foreign.length})`,
    );
  }

  console.log("\n━━━ Test 8: GET /api/concession-projects — own TIN only ━━━");
  {
    const r = await get(companyToken, "/api/concession-projects");
    assert(r.status === 200, `status 200 (got ${r.status})`);
    const rows = extractRows(r.body);
    console.log(`  → returned ${rows.length} projects`);
    const foreign = rows.filter(
      (row: any) => row.tin && row.tin !== COMPANY_TIN,
    );
    assert(
      foreign.length === 0,
      `no foreign-TIN projects (found ${foreign.length})`,
    );
  }

  console.log("\n━━━ Test 9: super_admin sees ALL companies (bypass) ━━━");
  {
    const r = await get(adminToken, "/api/companies");
    assert(r.status === 200, `status 200`);
    const rows = extractRows(r.body);
    assert(
      rows.length > 1,
      `admin sees > 1 company (got ${rows.length}) → bypass works`,
    );
  }

  console.log("\n━━━ Test 10: Unauthenticated → 401 ━━━");
  {
    const r = await fetch(`${API}/api/companies`);
    assert(r.status === 401, `status 401 (got ${r.status})`);
  }

  if (process.exitCode === 1) {
    console.log("\n❌ Some assertions failed.");
  } else {
    console.log("\n✅ All scoping checks passed.");
  }
}

main().catch((e) => {
  console.error("❌ Error:", e);
  process.exit(1);
});
