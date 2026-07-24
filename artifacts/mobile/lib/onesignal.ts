// OneSignal push client (mobile).
//
// Native-only. `react-native-onesignal` has no web build, so the module is
// loaded via a guarded lazy require — on web (dev) every function is a no-op
// and nothing throws. Disabled too when EXPO_PUBLIC_ONESIGNAL_APP_ID is unset.
//
// Targeting model: on sign-in we call OneSignal.login(<mts user id>) so the
// device's external_user_id == the MTS user id. The API (mts-api-v3) targets
// users by that id via include_external_user_ids — no token registration needed.

import { Platform } from "react-native";

const APP_ID = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || "";

let mod: any = null;
let loadAttempted = false;
let initialized = false;

export function isOneSignalEnabled(): boolean {
  return Boolean(APP_ID) && Platform.OS !== "web";
}

// Lazy, crash-proof module load. Metro includes the package in the web bundle
// but its NativeModules-backed code throws on web — we swallow that here.
function getOneSignal(): any {
  if (!isOneSignalEnabled()) return null;
  if (loadAttempted) return mod;
  loadAttempted = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pkg = require("react-native-onesignal");
    mod = pkg?.OneSignal ?? pkg?.default ?? null;
  } catch (e) {
    console.warn("[onesignal] module load failed:", (e as Error).message);
    mod = null;
  }
  return mod;
}

/** Initialize the SDK once. Safe to call on every app start. */
export function initOneSignal(): void {
  if (initialized) return;
  const OneSignal = getOneSignal();
  if (!OneSignal) return;
  initialized = true;
  try {
    OneSignal.initialize(APP_ID);
  } catch (e) {
    console.warn("[onesignal] init failed:", (e as Error).message);
  }
}

/** Prompt for push permission (no-op / no second prompt if already decided). */
export async function requestPushPermission(): Promise<void> {
  const OneSignal = getOneSignal();
  if (!OneSignal) return;
  try {
    await OneSignal.Notifications.requestPermission(true);
  } catch (e) {
    console.warn("[onesignal] requestPermission failed:", (e as Error).message);
  }
}

/** Bind this device to the MTS user (external_user_id) + tag role/company. */
export function loginOneSignal(userId: string, tags?: Record<string, string>): void {
  const OneSignal = getOneSignal();
  if (!OneSignal || !userId) return;
  try {
    OneSignal.login(String(userId));
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(tags ?? {})) {
      if (v != null && String(v).length) clean[k] = String(v);
    }
    if (Object.keys(clean).length) OneSignal.User.addTags(clean);
  } catch (e) {
    console.warn("[onesignal] login failed:", (e as Error).message);
  }
}

/** Unbind on sign-out so the next user on this device isn't targeted. */
export function logoutOneSignal(): void {
  const OneSignal = getOneSignal();
  if (!OneSignal) return;
  try {
    OneSignal.logout();
  } catch (e) {
    console.warn("[onesignal] logout failed:", (e as Error).message);
  }
}

/**
 * Register foreground + click listeners. `onChanged` is invoked whenever a push
 * arrives or is tapped so the caller can refresh the in-app notification list.
 * Returns a cleanup function.
 */
export function addOneSignalListeners(onChanged: () => void): () => void {
  const OneSignal = getOneSignal();
  if (!OneSignal) return () => {};
  const fg = () => {
    try { onChanged(); } catch {}
  };
  const click = () => {
    try { onChanged(); } catch {}
  };
  try {
    OneSignal.Notifications.addEventListener("foregroundWillDisplay", fg);
    OneSignal.Notifications.addEventListener("click", click);
  } catch (e) {
    console.warn("[onesignal] addListeners failed:", (e as Error).message);
  }
  return () => {
    try {
      OneSignal.Notifications.removeEventListener("foregroundWillDisplay", fg);
      OneSignal.Notifications.removeEventListener("click", click);
    } catch {}
  };
}
