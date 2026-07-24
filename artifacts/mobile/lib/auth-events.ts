// Tiny event bridge between the non-React data layer (query-client.ts) and the
// React AuthProvider. query-client.ts is imported widely and must NOT import the
// auth context directly (import cycle), so when a 401 occurs and the token
// refresh fails it emits "session expired" through here. AuthProvider subscribes
// and runs its existing sign-out path, which flips `user` to null and lets the
// route guard redirect to the login screen.

type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();

/**
 * Subscribe to "session expired" events. Returns an unsubscribe function so
 * callers (e.g. an effect in AuthProvider) can clean up on unmount.
 */
export function onSessionExpired(cb: SessionExpiredListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Fire a "session expired" event. Called from query-client.ts after a 401 +
 * failed refresh, once the stored tokens have been cleared. Listeners must be
 * idempotent — emitting when already signed out should be a no-op.
 */
export function emitSessionExpired(): void {
  for (const cb of listeners) {
    try {
      cb();
    } catch {
      // A misbehaving listener must not block the others.
    }
  }
}
