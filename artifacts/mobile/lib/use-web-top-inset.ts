import { Platform } from "react-native";

/**
 * Extra top padding for screens that draw their own header bar.
 *
 * - Native (iOS/Android): always 0 — the actual safe-area inset from
 *   useSafeAreaInsets() already covers the status bar.
 * - Web: 0 in a regular browser tab (the browser chrome lives above the
 *   viewport, so adding our own padding here just creates an empty band).
 *   When the app is installed as a PWA in standalone mode there is no
 *   browser chrome, so we add a 24px allowance to mimic a status bar.
 *
 * Centralising this avoids the 47 hardcoded `Platform.OS === "web" ? 67 : 0`
 * sites that previously baked an unconditional ~67px white strip into every
 * screen's header.
 */
export function getWebTopInset(): number {
  if (Platform.OS !== "web") return 0;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    try {
      if (window.matchMedia("(display-mode: standalone)").matches) return 24;
    } catch {
      // ignore — fall through to 0
    }
  }
  return 0;
}

/** Constant form for callsites that don't need to react to display-mode changes. */
export const WEB_TOP_INSET = getWebTopInset();
