import { useEffect, useState } from "react";
import { hasPortalAuthSession } from "@admin/lib/authFetch";

/**
 * The slice of `mts_auth` the landing header needs to render a signed-in
 * identity. Read straight from localStorage — no request — so the header shows
 * the right state on the first paint after switching over from the admin SPA.
 */
export type LandingAuthUser = {
  name?: string | null;
  role?: string | null;
  roleKey?: string | null;
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
  department?: string | null;
  category?: string | null;
  companyId?: number | string | null;
  companyName?: string | null;
  tin?: string | null;
  avatarUrl?: string | null;
};

function pickAvatarUrl(raw: Record<string, unknown>): string | null {
  for (const key of [
    "avatarUrl",
    "profileImage",      // personal photo uploaded via profile page
    "profileImageUrl",
    "profile_img",
    "logoUrl",
    "companyLogoUrl",
    "companyLogo",
    "logo",
  ]) {
    const value = raw[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/** Personal profile photo from mts_profile_extras — takes priority over company logo. */
function pickExtrasAvatar(): string | null {
  try {
    const raw = localStorage.getItem("mts_profile_extras");
    if (!raw) return null;
    const extras = JSON.parse(raw);
    if (extras && typeof extras.profileImage === "string" && extras.profileImage.trim())
      return extras.profileImage.trim();
  } catch { /* ignore */ }
  return null;
}

/** The signed-in account, or null when there is no usable session. */
export function readLandingAuthUser(): LandingAuthUser | null {
  if (typeof window === "undefined") return null;
  // A stale `mts_auth` without a token is not a session — the admin SPA would
  // bounce it to login, so the landing must not render it as signed-in either.
  if (!hasPortalAuthSession()) return null;
  try {
    const raw = JSON.parse(localStorage.getItem("mts_auth") || "null");
    if (!raw || typeof raw !== "object") return null;
    // Personal photo (mts_profile_extras) wins over company logo in mts_auth.
    const avatarUrl = pickExtrasAvatar() || pickAvatarUrl(raw);
    return { ...(raw as LandingAuthUser), avatarUrl };
  } catch {
    return null;
  }
}

/** `readLandingAuthUser`, kept in sync when another tab logs in or out or the profile photo changes. */
export function useLandingAuthUser(): LandingAuthUser | null {
  const [user, setUser] = useState<LandingAuthUser | null>(readLandingAuthUser);

  useEffect(() => {
    const sync = () => setUser(readLandingAuthUser());
    sync();
    window.addEventListener("storage", sync);
    // Re-read when the sidebar/profile page updates the photo in this tab.
    window.addEventListener("mts-profile-extras-changed", sync);
    window.addEventListener("user-avatar-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("mts-profile-extras-changed", sync);
      window.removeEventListener("user-avatar-changed", sync);
    };
  }, []);

  return user;
}
