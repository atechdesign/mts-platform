import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relPath) {
  return readFileSync(resolve(relPath), "utf8");
}

const globalHookSource = read("src/shared/hooks/global.ts");
const globalStyleSource = read("src/shared/styles/globals.css");

const dialogThemeCalls = [
  ...globalHookSource.matchAll(/\.\.\.buildSweetAlertDialogOptions\(resolvedIcon\)/g),
];
const toastThemeCalls = [
  ...globalHookSource.matchAll(/\.\.\.buildSweetAlertToastOptions\(resolvedIcon\)/g),
];

assert.equal(
  dialogThemeCalls.length,
  1,
  "dialogConfirm() should use the shared admin-style compact dialog options",
);

assert.equal(
  toastThemeCalls.length,
  1,
  "notification() should use the shared admin-style toast options",
);

assert.match(
  globalHookSource,
  /const buildSweetAlertCustomClass = \(\s*icon: SweetAlertIcon,\s*surface: "dialog" \| "toast",\s*\)/,
  "SweetAlert helper should build status-aware custom classes for dialog and toast surfaces",
);

assert.match(
  globalHookSource,
  /buttonsStyling:\s*false/,
  "SweetAlert helper should disable default SweetAlert button styling so portal CSS controls the chrome",
);

assert.match(
  globalHookSource,
  /timerProgressBar:\s*true/,
  "Notification toasts should show the themed countdown progress bar",
);

assert.match(
  globalHookSource,
  /toast:\s*true/,
  "Notification alerts should render as SweetAlert toast cards like mts-admin-v3, not centered modals",
);

assert.match(
  globalHookSource,
  /position:\s*"bottom-end"/,
  "Notification toasts should appear in the same bottom-right area as mts-admin-v3 toasts",
);

assert.match(
  globalHookSource,
  /showCloseButton:\s*true/,
  "Notification toasts should expose a close button like mts-admin-v3 toasts",
);

assert.doesNotMatch(
  globalHookSource,
  /confirmButtonColor|cancelButtonColor/,
  "SweetAlert buttons should not use inline colors that bypass the admin-style theme",
);

for (const className of [
  ".swal2-container.mts-swal-container",
  ".swal2-container.mts-swal-toast-container",
  ".swal2-container.mts-swal-dialog-container",
  ".swal2-popup.mts-swal-toast",
  ".swal2-popup.mts-swal-dialog",
  ".mts-swal-toast .swal2-title.mts-swal-title",
  ".mts-swal-dialog .swal2-title.mts-swal-title",
  ".mts-swal-button",
  ".mts-swal-timer-progress",
]) {
  assert.match(
    globalStyleSource,
    new RegExp(className.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `globals.css should define ${className}`,
  );
}

assert.match(
  globalStyleSource,
  /z-index:\s*2147483647/,
  "SweetAlert should layer above portal/admin shell chrome like admin toasts",
);

console.log("Portal SweetAlert theme source checks passed");
