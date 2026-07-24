import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(
  join(__dirname, "../../../scripts/seed-role-quick-login.ts"),
  "utf8",
);

const requestedEmails = [
  "it@mts.test",
  "minister@mts.com",
  "asset@mts.test",
  "tax@mts.test",
  "customs@mts.test",
  "checkpoint.officer@mts.gov.la",
  "mining@mts.test",
  "wim@mts.test",
  "company-aidc@mts.test",
  "transport@mts.test",
];

test("role quick-login seed includes every requested role account", () => {
  for (const email of requestedEmails) {
    assert.match(source, new RegExp(`email:\\s*"${email.replace(".", "\\.")}"`));
  }
  assert.match(source, /QUICK_LOGIN_ENABLED_KEY/);
  assert.match(source, /password_encrypted = EXCLUDED\.password_encrypted/);
  assert.match(source, /verifyPassword\(item\.password, user\.password_hash\)/);
});

test("role quick-login seed has no duplicate requested email literals", () => {
  const matches = [...source.matchAll(/email:\s*"([^"]+)"/g)].map(
    (match) => match[1],
  );
  const requestedMatches = matches.filter((email) =>
    requestedEmails.includes(email),
  );
  assert.deepEqual(requestedMatches, requestedEmails);
  assert.deepEqual(requestedMatches, Array.from(new Set(requestedMatches)));
});
