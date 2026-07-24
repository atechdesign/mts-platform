import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "../..");

const read = (relativePath) => readFileSync(join(srcRoot, relativePath), "utf8");

assert.equal(existsSync(join(srcRoot, "components/signature/SignatureEnrollment.tsx")), true);
assert.equal(existsSync(join(srcRoot, "components/signature/SignaturePadCanvas.tsx")), true);
assert.equal(existsSync(join(srcRoot, "components/approval/ApprovalOtpDialog.tsx")), true);
assert.equal(existsSync(join(srcRoot, "hooks/useApprovalSignoff.ts")), true);
assert.equal(existsSync(join(srcRoot, "pages/MySignaturePage.tsx")), true);

const appSource = read("App.tsx");
assert.match(appSource, /MySignaturePage/, "portal admin-app must register the my-signature page");
assert.match(appSource, /path="\/my-signature"/, "portal admin-app must expose /my-signature");

const usersSource = read("pages/UserSettingsPage.tsx");
assert.match(usersSource, /SignatureEnrollment/, "portal user settings must embed signature/stamp enrollment");
assert.match(usersSource, /phone/i, "portal user settings must keep phone contact editing for OTP delivery");
assert.match(usersSource, /email/i, "portal user settings must keep email contact editing for OTP delivery");

const otpDialogSource = read("components/approval/ApprovalOtpDialog.tsx");
assert.match(otpDialogSource, /fetch\("\/api\/auth\/me"/, "portal OTP dialog must load full phone/email for the current approver");
assert.match(otpDialogSource, /selectedChannel/, "portal OTP dialog must let approvers choose SMS or email");
assert.match(otpDialogSource, /channel:\s*selectedChannel/, "portal OTP request must send the selected delivery channel");
assert.match(otpDialogSource, /contactDisplay/, "portal OTP dialog must show the full selected destination");
assert.doesNotMatch(otpDialogSource, /requestedRef/, "portal OTP dialog must not auto-send before the approver chooses a channel");
assert.match(otpDialogSource, /data\.message/, "portal OTP dialog must surface server-provided failure messages");
assert.match(otpDialogSource, /taxris_unpaid/, "portal OTP dialog must explain the TaxRIS unpaid permit gate");
assert.match(otpDialogSource, /not_awaiting/, "portal OTP dialog must explain non-awaiting permit state");
assert.match(otpDialogSource, /handleCodeChange[\s\S]*setError\(null\)/, "portal OTP dialog must clear stale errors when a new OTP is typed");

const calcStoreSource = read("lib/calculationStore.ts");
assert.match(calcStoreSource, /createTaxrisQrPaymentSession/, "portal calculation store must expose TaxRIS QR sessions");
assert.match(calcStoreSource, /refreshTaxrisPayment/, "portal calculation store must refresh TaxRIS payment status");

const certificateSource = read("components/certificate/IssueCertificate.tsx");
assert.match(certificateSource, /signatureImage|eSignature/, "portal certificates must render saved e-signatures");
assert.match(certificateSource, /stampImage/, "portal certificates must render saved stamps");
