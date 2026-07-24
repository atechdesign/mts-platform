import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import type { AddressInfo } from "node:net";

/**
 * Logout must never fail closed.
 *
 * The `mts_jwt` cookie is httpOnly, so the browser cannot delete it — POST
 * /api/auth/logout is the ONLY thing that can end the server-side session. It
 * used to sit behind `requireAuth`, which meant an expired access token (the
 * cookie's maxAge is tied to the REFRESH ttl, so it long outlives the access
 * token inside it) got a 401 and the cookie was never cleared: the UI looked
 * logged out while the cookie still authenticated every API call on a shared
 * machine.
 *
 * These drive the real router over HTTP — no DB is touched on any path here,
 * because revocation only runs when a signature-valid refresh_token is posted.
 */

process.env.JWT_SECRET ??= "test-secret-for-logout-route";
process.env.NODE_ENV = "test"; // rate limiter is production-only

const { default: authRouter } = await import("../auth");

const app = express();
app.use(cookieParser());
app.use(express.json());
app.use("/api/auth", authRouter);

const server = app.listen(0);
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const post = (body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}/api/auth/logout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

/** The Set-Cookie that tells the browser to drop mts_jwt. */
function clearsAuthCookie(res: Response): boolean {
  const raw = res.headers.get("set-cookie") ?? "";
  return /mts_jwt=;/.test(raw) || /mts_jwt=;?\s*Expires=Thu, 01 Jan 1970/i.test(raw);
}

test("expired access token still clears the cookie (the shared-device leak)", async () => {
  const expired = jwt.sign(
    { sub: "1", email: "a@b.co", role: "company_user", type: "access" },
    process.env.JWT_SECRET as string,
    { expiresIn: "-1h" },
  );
  const res = await post({}, { Authorization: `Bearer ${expired}` });
  assert.equal(res.status, 200, "logout must not 401 on an expired token");
  assert.ok(clearsAuthCookie(res), "mts_jwt must be cleared");
});

test("no token at all still clears the cookie and answers 200", async () => {
  const res = await post({});
  assert.equal(res.status, 200);
  assert.ok(clearsAuthCookie(res));
});

test("a garbage refresh_token is ignored, not a 500 — logout still succeeds", async () => {
  const res = await post({ refresh_token: "not-a-real-jwt-at-all" });
  assert.equal(res.status, 200);
  assert.ok(clearsAuthCookie(res));
  assert.equal((await res.json()).revoked, false);
});

test("an expired cookie (no Authorization header) still clears", async () => {
  const expired = jwt.sign(
    { sub: "1", email: "a@b.co", role: "company_user", type: "access" },
    process.env.JWT_SECRET as string,
    { expiresIn: "-1h" },
  );
  const res = await post({}, { Cookie: `mts_jwt=${expired}` });
  assert.equal(res.status, 200);
  assert.ok(clearsAuthCookie(res));
});

test.after(() => server.close());
