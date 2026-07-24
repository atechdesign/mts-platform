import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const authSource = readFileSync(join(__dirname, "../auth.ts"), "utf8");

assert.match(
  authSource,
  /resolveCompanyForUser/,
  "auth publicUser must resolve a company for legacy company users whose system_users.company_id is null",
);
assert.match(
  authSource,
  /shouldResolveCompanyForPublicUser\(u\)[\s\S]*await resolveCompanyForUser\(u\.id\)/,
  "publicUser must call resolveCompanyForUser(u.id) for company-like users",
);
assert.match(
  authSource,
  /companyId:\s*u\.companyId\s*\?\?\s*resolvedCompany\?\.id\s*\?\?\s*null/,
  "publicUser must return resolved companyId when the user row has no company_id",
);
assert.match(
  authSource,
  /companyName:\s*u\.companyName\s*\|\|\s*resolvedCompany\?\.nameLao\s*\|\|\s*null/,
  "publicUser must return resolved companyName when the user row has no companyName",
);
assert.match(
  authSource,
  /companyTin:\s*resolvedCompany\?\.tin\s*\?\?\s*null/,
  "publicUser must expose resolved companyTin for company profile/session hydration",
);
