// expo-router deep-link / system-path resolver.
//
// Previously this returned '/' for EVERY incoming path, which silently killed
// all deep links (universal links, custom-scheme links, notification taps).
// We now pass through valid in-app expo-router paths and only fall back to '/'
// for input that is missing, malformed, or points off-app.
export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  try {
    if (typeof path !== "string") return "/";

    let candidate = path.trim();
    if (!candidate) return "/";

    // Some platforms hand us a full URL (scheme://host/route?query) rather than
    // a bare in-app path. Reduce it to its pathname (+ query/hash) so expo-router
    // can resolve it as an internal route.
    if (candidate.includes("://")) {
      try {
        const url = new URL(candidate);
        candidate = `${url.pathname}${url.search}${url.hash}` || "/";
      } catch {
        return "/";
      }
    }

    // Must be an in-app absolute route. Reject protocol-relative ("//evil.com")
    // and anything that doesn't start with a single leading slash.
    if (!candidate.startsWith("/") || candidate.startsWith("//")) return "/";

    // Reject control characters / whitespace that should never appear in a route.
    if (/[\s\\]/.test(candidate)) return "/";

    return candidate;
  } catch {
    return "/";
  }
}
