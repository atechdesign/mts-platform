import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);

const approvalsRoute = readFileSync(join(routesDir, "approvals.ts"), "utf8");
const approvalsService = readFileSync(
  join(srcDir, "services/approvals.service.ts"),
  "utf8",
);
const authRoute = readFileSync(join(routesDir, "auth.ts"), "utf8");

assert.match(
  authRoute,
  /phone:\s*u\.phone/,
  "GET /api/auth/me should expose the current approver's phone for OTP channel selection",
);

assert.match(
  approvalsService,
  /requestedChannel\?:\s*OtpChannel/,
  "pickChannel should accept an optional requested channel",
);

assert.match(
  approvalsService,
  /requestedChannel === "email"[\s\S]{0,120}return emailChoice\(contact\)/,
  "pickChannel should honor an explicit email OTP request when email is present",
);

assert.match(
  approvalsService,
  /requestedChannel === "sms"[\s\S]{0,120}return smsChoice\(contact\)/,
  "pickChannel should honor an explicit SMS OTP request when phone is present",
);

assert.match(
  approvalsRoute,
  /req\.body\?\.channel/,
  "POST /api/approvals/otp should read the requested OTP channel from the body",
);

assert.match(
  approvalsRoute,
  /pickChannel\(contact,\s*requestedChannel\)/,
  "POST /api/approvals/otp should pass the requested channel into pickChannel",
);

assert.match(
  approvalsRoute,
  /contact:\s*choice\.contact/,
  "POST /api/approvals/otp should return the full chosen destination to the authenticated approver",
);

assert.match(
  approvalsRoute,
  /APPROVAL_OTP_SHOW_DEV_CODE/,
  "POST /api/approvals/otp should support explicit trial-deploy DEV OTP display",
);

assert.match(
  approvalsRoute,
  /function shouldExposeApprovalOtpDevCode/,
  "POST /api/approvals/otp should decide DEV OTP exposure through a helper, not NODE_ENV alone",
);

assert.match(
  approvalsRoute,
  /req\.body\?\.showDevCode/,
  "POST /api/approvals/otp should read the mobile trial request for DEV OTP display",
);

assert.match(
  approvalsRoute,
  /shouldExposeApprovalOtpDevCode\(req/,
  "POST /api/approvals/otp should pass the request into the DEV OTP exposure helper",
);

assert.match(
  approvalsRoute,
  /envFlagDisabled/,
  "POST /api/approvals/otp should allow production to explicitly disable client-requested DEV OTP",
);

assert.doesNotMatch(
  approvalsRoute,
  /\.\.\.\(isProd \? \{\} : \{ devCode: code \}\)/,
  "POST /api/approvals/otp should not hide DEV OTP only because NODE_ENV is production",
);

console.log("Approval OTP channel choice source checks passed");
