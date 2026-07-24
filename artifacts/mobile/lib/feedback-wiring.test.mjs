// Guards the web-safe feedback rollout (toast + confirm) so a refactor can't
// silently regress forms back to Alert.alert (a no-op on Expo web).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

// 1. The provider exists and exposes the toast + confirm API.
const provider = read("lib/feedback-context.tsx");
assert.match(provider, /export function FeedbackProvider/, "FeedbackProvider must be exported");
assert.match(provider, /export function useFeedback/, "useFeedback must be exported");
assert.match(provider, /toast:\s*\(message: string/, "toast must be part of the API");
assert.match(provider, /confirm:\s*\(options: ConfirmOptions\)/, "confirm must be part of the API");

// 2. It is mounted once, wrapping the app nav, in the root layout.
const layout = read("app/_layout.tsx");
assert.match(layout, /import \{ FeedbackProvider \} from "@\/lib\/feedback-context"/, "layout must import FeedbackProvider");
assert.match(
  layout,
  /<FeedbackProvider>[\s\S]*<RootLayoutNav \/>[\s\S]*<\/FeedbackProvider>/,
  "FeedbackProvider must wrap RootLayoutNav so its overlays render above every screen",
);

// 3. Every wired form pulls in the hook.
const WIRED = [
  "app/wallet-pending.tsx",
  "app/wallet-transfer.tsx",
  "app/wallet-topup.tsx",
  "app/field-incident.tsx",
  "app/(officer)/requests.tsx",
  "app/mineral-movement.tsx",
  "app/royalty-calc.tsx",
  "app/quota-sales.tsx",
  "app/stockpile.tsx",
  "app/transport-manifest-create.tsx",
];
for (const rel of WIRED) {
  const src = read(rel);
  assert.match(src, /useFeedback\(\)/, `${rel} must call useFeedback()`);
  assert.match(src, /toast\(/, `${rel} must surface feedback via toast()`);
}

// 4. Forms whose EVERY Alert was a notification are fully converted — no
//    Alert.alert may remain (these have no legitimate action-menu use).
const FULLY_CONVERTED = [
  "app/wallet-pending.tsx",
  "app/wallet-transfer.tsx",
  "app/wallet-topup.tsx",
  "app/field-incident.tsx",
  "app/stockpile.tsx",
  "app/transport-manifest-create.tsx",
];
for (const rel of FULLY_CONVERTED) {
  assert.doesNotMatch(read(rel), /Alert\.alert/, `${rel} must not use Alert.alert (web no-op)`);
}

// 5. The multi-bill "Pay All" money action must go through the web-safe confirm
//    dialog (previously an Alert-with-buttons whose callback never fired on web).
assert.match(read("app/wallet-pending.tsx"), /await confirm\(\{/, "Pay All must use the web-safe confirm() dialog");

console.log("feedback-wiring: all assertions passed");
