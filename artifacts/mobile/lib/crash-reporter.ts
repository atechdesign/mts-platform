// Crash reporting seam. Today this is a no-op stub; when Sentry (or another
// reporter) is wired up, replace the bodies of `init` and `captureException`
// with the real SDK calls. Keeping the seam centralised means callers like
// ErrorBoundary, apiRequest, and global error handlers don't need to know
// which backend is in use.
//
// Suggested wiring (after `expo install @sentry/react-native`):
//
//   import * as Sentry from "@sentry/react-native";
//   export function init() {
//     const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
//     if (!dsn || __DEV__) return;
//     Sentry.init({ dsn, tracesSampleRate: 0.2 });
//   }
//   export function captureException(error: Error, context?: Record<string, unknown>) {
//     if (__DEV__) { console.error("[crash]", error, context); return; }
//     Sentry.captureException(error, { extra: context });
//   }

export function init(): void {
  // no-op until a reporter SDK is wired in.
}

export function captureException(error: Error, context?: Record<string, unknown>): void {
  if (__DEV__) {
    console.error("[crash]", error, context);
  }
}
