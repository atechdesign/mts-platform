// Run with: pnpm exec tsx --env-file=.env scripts/verify-user-prefs.ts
const API = process.env.MTS_API_BASE || "http://localhost:5001";

async function login(): Promise<string> {
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@mts.test", password: "admin123" }),
  });
  const json = await res.json();
  if (!json.access_token) throw new Error("login failed");
  return json.access_token;
}

async function main() {
  const token = await login();
  const h = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  // 1. PUT
  let r = await fetch(`${API}/api/user-preferences/test_key`, {
    method: "PUT", headers: h, body: JSON.stringify({ data: { mode: "dark" } }),
  });
  if (!r.ok) throw new Error(`PUT failed: ${r.status} ${await r.text()}`);

  // 2. GET single
  r = await fetch(`${API}/api/user-preferences/test_key`, { headers: h });
  const got = await r.json();
  if (got.data?.mode !== "dark") throw new Error(`GET single wrong: ${JSON.stringify(got)}`);

  // 3. GET all
  r = await fetch(`${API}/api/user-preferences`, { headers: h });
  const all = await r.json();
  if (!all.test_key || all.test_key.mode !== "dark") throw new Error(`GET all wrong: ${JSON.stringify(all)}`);

  // 4. PUT update (re-upsert with different data)
  r = await fetch(`${API}/api/user-preferences/test_key`, {
    method: "PUT", headers: h, body: JSON.stringify({ data: { mode: "light" } }),
  });
  if (!r.ok) throw new Error(`PUT update failed: ${r.status}`);
  r = await fetch(`${API}/api/user-preferences/test_key`, { headers: h });
  const updated = await r.json();
  if (updated.data?.mode !== "light") throw new Error(`update wrong: ${JSON.stringify(updated)}`);

  // 5. DELETE
  r = await fetch(`${API}/api/user-preferences/test_key`, { method: "DELETE", headers: h });
  if (!r.ok) throw new Error(`DELETE failed: ${r.status}`);

  // 6. Verify gone
  r = await fetch(`${API}/api/user-preferences/test_key`, { headers: h });
  const after = await r.json();
  if (after.data !== null && after.data !== undefined) throw new Error(`Still exists: ${JSON.stringify(after)}`);

  console.log("✅ user-preferences endpoint passes all 6 checks");
}

main().catch((e) => { console.error("❌", e); process.exit(1); });
