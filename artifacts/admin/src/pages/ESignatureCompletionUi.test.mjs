import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const epermitPage = readFileSync(join(__dirname, "EPermitPage.tsx"), "utf8");
const calculationDocumentPage = readFileSync(
  join(__dirname, "CalculationDocumentPage.tsx"),
  "utf8",
);
const resourceCalcPage = readFileSync(
  join(__dirname, "ResourceCalculationDetailPage.tsx"),
  "utf8",
);
const calculationWorkflow = readFileSync(
  join(__dirname, "../lib/calculation-workflow.ts"),
  "utf8",
);
const movementCertificate = readFileSync(
  join(__dirname, "../components/MovementCertificate.tsx"),
  "utf8",
);
const commitmentNoticeViewer = readFileSync(
  join(__dirname, "../components/CommitmentNoticeViewer.tsx"),
  "utf8",
);
const transferCertificate = readFileSync(
  join(__dirname, "../components/certificate/transfer/TransferCertificate.tsx"),
  "utf8",
);
const otpDialog = readFileSync(
  join(__dirname, "../components/approval/ApprovalOtpDialog.tsx"),
  "utf8",
);

assert.match(
  epermitPage,
  /eSignature\?:\s*ESignatureSnapshot/,
  "EPermitPage movement records should carry the permit eSignature snapshot",
);

assert.match(
  epermitPage,
  /eSignature:\s*permit\.eSignature/,
  "mapPermitToMovementRequest should preserve eSignature for certificate rendering",
);

assert.match(
  movementCertificate,
  /eSignature\?:\s*ESignatureSnapshot/,
  "MovementCertificate permit data should accept an eSignature snapshot",
);

assert.match(
  transferCertificate,
  /eSignature\?:\s*ESignatureSnapshot/,
  "TransferCertificate permit data should accept an eSignature snapshot",
);

assert.match(
  transferCertificate,
  /resolvedPermit\.eSignature\?\.stampImage/,
  "Movement certificate should render the stored stamp image when present",
);

assert.match(
  transferCertificate,
  /resolvedPermit\.eSignature\?\.signatureImage/,
  "Movement certificate should render the stored signature image when present",
);

assert.doesNotMatch(
  resourceCalcPage,
  /mode === "signed"[\s\S]{0,260}Scan\/ຖ່າຍຮູບ[\s\S]{0,120}ອັບໂຫຼດກັບເຂົ້າ/,
  "Signed CAL/OBL mode should not describe the old scan/upload approval flow",
);

assert.doesNotMatch(
  resourceCalcPage,
  /CommitmentNoticeSection/,
  "TaxRIS approval panel should not render the old commitment notice upload dropzone",
);

assert.doesNotMatch(
  resourceCalcPage,
  /mode === "commitment"|"commitment" \| "signed"|needsCommitmentNotice\s*&&\s*!hasCommitmentNotice/,
  "TaxRIS approval panel should not switch into an upload-required commitment mode",
);

assert.match(
  resourceCalcPage,
  /mode === "taxris"/,
  "TaxRIS step should render a no-upload payment confirmation mode",
);

assert.doesNotMatch(
  calculationWorkflow,
  /requiresCommitmentNotice:\s*true/,
  "Default resource calculation workflow should not require TaxRIS notice uploads",
);

assert.match(
  calculationWorkflow,
  /export function stepRequiresCommitmentNotice[\s\S]*return false;/,
  "Legacy commitment notice flags should no longer block active approval flow",
);

assert.match(
  otpDialog,
  /const RESEND_COOLDOWN = 60;/,
  "OTP dialog resend cooldown should match the backend 60 second cooldown",
);

assert.match(
  otpDialog,
  /fetch\("\/api\/auth\/me"/,
  "OTP dialog should load the current approver's full phone/email before sending",
);

assert.match(
  otpDialog,
  /selectedChannel/,
  "OTP dialog should let the approver choose SMS or email before requesting OTP",
);

assert.match(
  otpDialog,
  /channel:\s*selectedChannel/,
  "OTP request should send the selected delivery channel to the API",
);

assert.match(
  otpDialog,
  /contactDisplay/,
  "OTP dialog should render the full selected phone/email destination, not only a masked contact",
);

assert.match(
  otpDialog,
  /data\.message/,
  "OTP dialog should surface server-provided failure messages instead of falling back to a generic approval error",
);

assert.match(
  otpDialog,
  /taxris_unpaid/,
  "OTP dialog should translate the permit TaxRIS unpaid gate into a clear user-facing error",
);

assert.match(
  otpDialog,
  /not_awaiting/,
  "OTP dialog should translate the permit not-awaiting state into a clear user-facing error",
);

assert.match(
  otpDialog,
  /handleCodeChange[\s\S]*setError\(null\)/,
  "OTP dialog should clear stale approval errors when the user enters a new OTP code",
);

assert.match(
  epermitPage,
  /ຫຼັກຖານຊຳລະ TaxRIS|TaxRIS Payment Proof/,
  "E-Permit supporting documents should label the TaxRIS row as payment proof, not an upload notice",
);

assert.match(
  calculationDocumentPage,
  /ຫຼັກຖານຊຳລະ TaxRIS|TaxRIS Payment Proof/,
  "Calculation document TaxRIS tab should describe payment proof",
);

assert.doesNotMatch(
  commitmentNoticeViewer,
  /requiresCommitmentNotice|ຍັງບໍ່ມີໃບແຈ້ງມອບ|ຈະອັບໂຫຼດ/,
  "TaxRIS document viewer should not tell users to upload a commitment notice",
);

assert.match(
  commitmentNoticeViewer,
  /taxrisPaymentRef[\s\S]*taxrisBarcode[\s\S]*taxrisTrackingNumber|taxrisTrackingNumber[\s\S]*taxrisBarcode[\s\S]*taxrisPaymentRef/,
  "TaxRIS document viewer should render paid/ref evidence from the calculation",
);

console.log("E-signature completion UI source checks passed");
