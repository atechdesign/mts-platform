import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = join(__dirname, "../..");

const read = (relativePath) => readFileSync(join(appRoot, relativePath), "utf8");

const helperPath = join(appRoot, "lib/approval-otp.ts");
const sheetPath = join(appRoot, "components/approval/ApprovalOtpSheet.tsx");
const pendingApprovalsPath = join(appRoot, "lib/use-pending-approvals.ts");
const enrollmentPath = join(appRoot, "components/signature/SignatureEnrollmentPanel.tsx");
const screenPath = join(appRoot, "app/my-signature.tsx");
const envPath = join(appRoot, ".env");

assert.equal(existsSync(helperPath), true, "mobile must expose approval OTP API helpers");
assert.equal(existsSync(sheetPath), true, "mobile must have an approval OTP confirmation sheet");
assert.equal(existsSync(pendingApprovalsPath), true, "mobile must have a pending approval list mapper");
assert.equal(existsSync(enrollmentPath), true, "mobile must have a signature/stamp enrollment panel");
assert.equal(existsSync(screenPath), true, "mobile must expose a cross-role my-signature screen");
assert.equal(existsSync(envPath), true, "mobile must have an environment file for API targeting");

const envSource = read(".env");
assert.doesNotMatch(
  envSource,
  /^EXPO_PUBLIC_API_URL=https:\/\/admin\.mts\.mof\.gov\.la$/m,
  "mobile API target must not point at the admin portal host for approval contact data",
);
assert.match(
  envSource,
  /^EXPO_PUBLIC_API_URL=https:\/\/api\.mts\.mof\.gov\.la$/m,
  "mobile production API target should use the API host that exposes auth/me phone",
);

const helperSource = read("lib/approval-otp.ts");
assert.match(helperSource, /\/api\/approvals\/otp/, "approval helper must request OTP through the shared approval API");
assert.match(helperSource, /\/api\/approvals\/approve/, "approval helper must confirm approvals through the shared approval API");
assert.match(helperSource, /\/api\/me\/signature/, "approval helper must read/write the current user's e-signature profile");
assert.match(helperSource, /\/api\/auth\/me/, "approval helper must load full phone/email for OTP channel selection");
assert.match(helperSource, /channel\?:\s*OtpChannel/, "approval OTP request must accept an explicit SMS/email channel");
assert.match(helperSource, /showDevCode\?:\s*boolean/, "approval OTP request must support asking the trial API to return devCode");
assert.match(helperSource, /@react-native-async-storage\/async-storage/, "approval contact helper must import AsyncStorage for cached auth fallback");
assert.match(helperSource, /CURRENT_USER_KEY\s*=\s*"public_work_current_user"/, "approval contact helper must read the same cached user key as AuthProvider");
assert.match(helperSource, /readCachedApprovalContact/, "approval contact helper must have a cached-contact fallback");
assert.match(helperSource, /fallback\.phone/, "approval contact helper must merge API contact with cached phone when the API payload omits phone");
assert.match(helperSource, /\/api\/system-users/, "approval contact helper must fall back to system-users when auth/me omits phone");
assert.match(helperSource, /readSystemUserApprovalContact/, "approval contact helper must resolve the current user's phone from system-users");
assert.match(helperSource, /merged\.phone/, "approval contact helper must only call system-users when phone is still missing");

const sheetSource = read("components/approval/ApprovalOtpSheet.tsx");
assert.match(sheetSource, /selectedChannel/, "mobile OTP sheet must let approvers choose SMS or email");
assert.match(sheetSource, /requestApprovalOtp\(\{[\s\S]*channel:\s*selectedChannel/, "mobile OTP sheet must send the selected channel to the API");
assert.match(sheetSource, /requestApprovalOtp\(\{[\s\S]*showDevCode:\s*true/, "mobile OTP sheet must request DEV OTP from the trial API");
assert.match(sheetSource, /contactDisplay/, "mobile OTP sheet must show the full selected phone/email destination");
assert.doesNotMatch(sheetSource, /requestedRef/, "mobile OTP sheet must not auto-send before the approver chooses a channel");
assert.match(sheetSource, /taxris_unpaid/, "mobile OTP sheet must explain the TaxRIS unpaid permit gate");
assert.match(sheetSource, /not_awaiting/, "mobile OTP sheet must explain non-awaiting permit state");
assert.match(sheetSource, /err\.info\.message/, "mobile OTP sheet must surface server-provided failure messages");
assert.match(sheetSource, /handleOtpChange[\s\S]*setError\(null\)/, "mobile OTP sheet must clear stale errors when a new OTP is typed");
assert.match(sheetSource, /OTP_DIGIT_COUNT\s*=\s*6/, "mobile OTP sheet must define six OTP digit slots");
assert.match(sheetSource, /renderOtpSlots/, "mobile OTP sheet must render visible separated OTP slots");
assert.match(sheetSource, /st\.otpSlot/, "mobile OTP sheet must style each OTP digit as an individual slot");
assert.match(sheetSource, /st\.otpHiddenInput/, "mobile OTP sheet must keep a hidden TextInput to drive native keyboard input");
assert.match(sheetSource, /textContentType="oneTimeCode"/, "mobile OTP input should support native one-time-code autofill");
assert.doesNotMatch(sheetSource, /st\.otpInput/, "mobile OTP sheet must not use the old single wide OTP input");
assert.doesNotMatch(
  sheetSource,
  /const enabled = option === "sms" \? Boolean\(contact\.phone\) : Boolean\(contact\.email\)/,
  "mobile OTP sheet must not disable SMS only because contact preload missed phone",
);
assert.doesNotMatch(
  sheetSource,
  /Boolean\(selectedChannel && selectedDestination\)/,
  "mobile OTP send button must allow SMS channel lookup on the server even before a phone is preloaded",
);
assert.match(
  sheetSource,
  /const smsPendingLookupLabel/,
  "mobile OTP sheet must explain that SMS can use the phone from the account when preload is missing",
);
assert.match(
  sheetSource,
  /justifyContent:\s*"center"/,
  "mobile OTP slots should be grouped in the center instead of spread across the whole sheet",
);
assert.match(
  sheetSource,
  /width:\s*52/,
  "mobile OTP slots should have fixed compact width like the web input slots",
);
assert.match(sheetSource, /devCode &&/, "mobile OTP sheet must render a DEV OTP section when the API returns devCode");
assert.match(sheetSource, /DEV OTP:/, "mobile OTP sheet must label the trial OTP code like the web admin dialog");

const pendingApprovalsSource = read("lib/use-pending-approvals.ts");
assert.match(
  pendingApprovalsSource,
  /isCalculationActionableForCurrentUser/,
  "mobile calculation inbox must filter rows to the active human step for the current approver",
);
assert.match(
  pendingApprovalsSource,
  /isAutomaticCalculationStep/,
  "mobile calculation inbox must exclude automatic/API steps such as TaxRIS from approve/reject cards",
);
assert.match(
  pendingApprovalsSource,
  /stepType.*api|api.*stepType/,
  "mobile calculation inbox must explicitly recognize workflow stepType api",
);
assert.match(
  pendingApprovalsSource,
  /isCalculationActionableForCurrentUser\(r,\s*user\)/,
  "usePendingCalculations must apply the current-user actionable filter before mapping rows",
);

const inboxSource = read("components/ApprovalInbox.tsx");
assert.match(inboxSource, /ApprovalOtpSheet/, "approval inbox must use the OTP sheet for e-sign approvals");
assert.match(inboxSource, /requiresOtpApproval/, "approval inbox must gate calculation/permit approvals through OTP");
assert.match(
  inboxSource,
  /pruneApprovalItemFromCachedList/,
  "approval inbox must optimistically remove an OTP-approved item from the visible cached list",
);
assert.match(
  inboxSource,
  /setQueryData/,
  "approval inbox cache pruning must update the TanStack Query list immediately",
);

const calcDetailSource = read("app/calc-detail.tsx");
assert.match(calcDetailSource, /ApprovalOtpSheet/, "calculation detail approve action must use the OTP sheet");
assert.doesNotMatch(
  calcDetailSource,
  /handled on the web admin/i,
  "mobile calculation detail must no longer claim signing is web-admin only",
);

const layoutSource = read("app/_layout.tsx");
assert.match(layoutSource, /"my-signature"/, "my-signature must be protected as a shared route");
assert.match(layoutSource, /name="my-signature"/, "my-signature route must be registered in the root stack");

const accountSettingsSource = read("app/account-settings.tsx");
assert.match(accountSettingsSource, /router\.push\("\/my-signature"/, "account settings must link to signature/stamp setup");
