import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { UserData } from "../types/profile.types";
import { useLanguage } from "@/lib/useLanguage";

const PROFILE_EXTRAS_PREF_KEY = "profile_extras";
const PROFILE_EXTRAS_EVENT = "mts-profile-extras-changed";

// One-time cleanup of legacy localStorage key
if (typeof window !== "undefined") {
  try { localStorage.removeItem("mts_profile_extras"); } catch { /* ignore */ } // allowed: one-time legacy cleanup
}

interface ProfileExtras {
  name?: string;
  phone?: string;
  department?: string;
  profileImage?: string | null;
}

async function readProfileExtras(): Promise<ProfileExtras> {
  try {
    const res = await fetch(`/api/user-preferences/${PROFILE_EXTRAS_PREF_KEY}`, {
      credentials: "include",
    });
    if (!res.ok) return {};
    const json = await res.json();
    const val = json?.value;
    return val && typeof val === "object" ? (val as ProfileExtras) : {};
  } catch {
    return {};
  }
}

function writeProfileExtras(next: ProfileExtras): void {
  // Persist to user_preferences (fire-and-forget)
  fetch(`/api/user-preferences/${PROFILE_EXTRAS_PREF_KEY}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value: next }),
  }).catch(() => { /* ignore network errors */ });

  window.dispatchEvent(new CustomEvent(PROFILE_EXTRAS_EVENT));
  // Also fire the legacy `user-avatar-changed` event the sidebar / header
  // already listen for, so the avatar updates everywhere instantly.
  try {
    const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
    window.dispatchEvent(
      new CustomEvent("user-avatar-changed", {
        detail: {
          email: auth?.email,
          profileImage: next.profileImage ?? null,
          name: next.name,
        },
      }),
    );
  } catch {
    /* ignore */
  }
}

export function useProfile() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const { toast } = useToast();
  const { language } = useLanguage();

  const loadProfile = useCallback(async () => {
    try {
      const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
      if (!auth.email) {
        setLoading(false);
        return;
      }
      const extras = await readProfileExtras();

      let match: UserData | null = null;
      try {
        const res = await fetch("/api/system-users", { credentials: "include" });
        if (res.ok) {
          const users = (await res.json()) as UserData[];
          match = users.find((u) => u.email === auth.email) ?? null;
        }
      } catch {
        /* network error — fall through to synthetic profile */
      }

      if (match) {
        // Layer locally-saved edits on top of the DB record so the UI shows
        // the most recent values even if the API write didn't succeed.
        setUserData({
          ...match,
          name: extras.name ?? match.name,
          phone: extras.phone ?? match.phone,
          department: extras.department ?? match.department,
          profileImage:
            extras.profileImage !== undefined
              ? extras.profileImage
              : match.profileImage,
        });
        setLoading(false);
        return;
      }

      // No DB match (e.g. Super Admin, freshly-logged-in user not yet
      // in system_users). Build a synthetic profile from the auth blob
      // and any locally-saved extras instead of logging the user out.
      setUserData({
        id: 0,
        name: extras.name || auth.name || "",
        email: auth.email,
        role: auth.role || "",
        phone: extras.phone || "",
        department: extras.department || "",
        profileImage: extras.profileImage ?? null,
        category: "",
        status: "active",
      });
    } catch (err) {
      console.warn("[Ignored Error]", err);
      toast({
        title:
          language === "lo"
            ? "ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ"
            : "Failed to load profile",
        variant: "destructive",
      });
    }
    setLoading(false);
  }, [language, toast]);

  // Persist `updates` to user_preferences extras and refresh local state.
  // Used as a fallback when the user has no DB row, and as a mirror so the
  // UI keeps the last-saved values even if the API write fails.
  // extrasSnapshot is the current extras read at the start of the operation —
  // this avoids a second async read here.
  const persistExtras = (
    updates: Partial<UserData>,
    base: UserData | null,
    extrasSnapshot: ProfileExtras = {},
  ): UserData | null => {
    const extras: ProfileExtras = { ...extrasSnapshot };
    if (updates.name !== undefined) extras.name = updates.name;
    if (updates.phone !== undefined) extras.phone = updates.phone;
    if (updates.department !== undefined) extras.department = updates.department;
    if (updates.profileImage !== undefined)
      extras.profileImage = updates.profileImage;
    writeProfileExtras(extras);
    if (!base) return null;
    return {
      ...base,
      ...(updates.name !== undefined ? { name: updates.name } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.department !== undefined
        ? { department: updates.department }
        : {}),
      ...(updates.profileImage !== undefined
        ? { profileImage: updates.profileImage }
        : {}),
    };
  };

  const updateProfile = async (updates: Partial<UserData>) => {
    if (!userData) return false;
    setSaving(true);
    let dbWritten = false;
    const extrasSnapshot = await readProfileExtras();
    if (userData.id) {
      try {
        const res = await fetch(`/api/system-users/${userData.id}`, { credentials: "include",
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          const updated = (await res.json()) as UserData;
          setUserData(updated);
          dbWritten = true;
        }
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
    }
    // Always mirror to user_preferences so the UI remembers across reloads, and
    // so users without a DB row (Super Admin, etc.) can still edit.
    if (!dbWritten) {
      setUserData((prev) => persistExtras(updates, prev, extrasSnapshot));
    } else {
      persistExtras(updates, userData, extrasSnapshot);
    }
    try {
      if (updates.name) {
        const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
        localStorage.setItem( // allowed: auth session state — must be local
          "mts_auth",
          JSON.stringify({ ...auth, name: updates.name }),
        );
      }
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    toast({ variant: "success", title: language === "lo" ? "ບັນທຶກສຳເລັດ" : "Saved successfully" });
    setSaving(false);
    return true;
  };

  const uploadProfileImage = async (dataUrl: string) => {
    if (!userData) return false;
    setUploadingImage(true);
    const extrasSnapshot = await readProfileExtras();
    let dbWritten = false;
    if (userData.id) {
      try {
        const res = await fetch(`/api/system-users/${userData.id}`, { credentials: "include",
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profileImage: dataUrl }),
        });
        if (res.ok) {
          dbWritten = true;
        }
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
    }
    setUserData((prev) =>
      prev ? { ...prev, profileImage: dataUrl } : prev,
    );
    persistExtras({ profileImage: dataUrl }, userData, extrasSnapshot);
    if (dbWritten) { /* no-op — both paths call persistExtras */ }
    toast({
      variant: "success",
      title: language === "lo" ? "ອັບເດດຮູບສຳເລັດ" : "Profile image updated",
    });
    setUploadingImage(false);
    return true;
  };

  const removeProfileImage = async () => {
    if (!userData) return false;
    setUploadingImage(true);
    const extrasSnapshot = await readProfileExtras();
    let dbWritten = false;
    if (userData.id) {
      try {
        const res = await fetch(`/api/system-users/${userData.id}`, { credentials: "include",
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profileImage: null }),
        });
        if (res.ok) dbWritten = true;
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
    }
    setUserData((prev) => (prev ? { ...prev, profileImage: null } : prev));
    persistExtras({ profileImage: null }, userData, extrasSnapshot);
    if (dbWritten) { /* no-op — both paths call persistExtras */ }
    toast({
      variant: "error",
      title: language === "lo" ? "ລຶບຮູບສຳເລັດ" : "Profile image removed",
    });
    setUploadingImage(false);
    return true;
  };

  const changePassword = async (pwCurrent: string, pwNew: string) => {
    if (!userData?.email) return false;
    try {
      if (userData.id) {
        // For actual DB users
        const hasCustomRes = await fetch(`/api/user-passwords/${encodeURIComponent(userData.email)}`, { credentials: "include" });
        if (hasCustomRes.ok) {
          if (!pwCurrent.trim()) {
            toast({
              title: language === "lo" ? "ກະລຸນາໃສ່ລະຫັດຜ່ານປັດຈຸບັນ" : "Please enter current password",
              variant: "destructive",
            });
            return false;
          }
          const verifyRes = await fetch("/api/auth/login", { credentials: "include",
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: userData.email, password: pwCurrent }),
          });
          if (!verifyRes.ok) {
            toast({
              title: language === "lo" ? "ລະຫັດຜ່ານປັດຈຸບັນບໍ່ຖືກຕ້ອງ" : "Current password is incorrect",
              variant: "destructive",
            });
            return false;
          }
        }
      }
      
      const res = await fetch("/api/user-passwords", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: userData.email, password: pwNew }),
      });
      
      if (res.ok) {
        toast({ variant: "success", title: language === "lo" ? "ປ່ຽນລະຫັດຜ່ານສຳເລັດ" : "Password changed successfully" });
        return true;
      } else {
        throw new Error("Failed");
      }
    } catch {
      toast({
        title: language === "lo" ? "ຜິດພາດ" : "Error",
        description: language === "lo" ? "ບໍ່ສາມາດປ່ຽນລະຫັດຜ່ານໄດ້" : "Could not change password",
        variant: "destructive",
      });
      return false;
    }
  };

  return {
    userData,
    loading,
    saving,
    uploadingImage,
    loadProfile,
    updateProfile,
    uploadProfileImage,
    removeProfileImage,
    changePassword
  };
}
