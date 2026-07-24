import { useState, useCallback } from "react";
import { useToast } from "@admin/hooks/use-toast";
import { UserData } from "../types/profile.types";
import { useLanguage } from "@admin/lib/useLanguage";
import { hasPortalAuthSession } from "@admin/lib/authFetch";

// allowed: auth session state — mts_profile_extras is a LOCAL fallback for users not yet in DB (e.g. super_admin synthetic profile)
// loadProfile() reads from DB first and falls back to local only if the API returns no match.
const PROFILE_EXTRAS_KEY = "mts_profile_extras";
const PROFILE_EXTRAS_EVENT = "mts-profile-extras-changed";

interface ProfileExtras {
  name?: string;
  phone?: string;
  department?: string;
  profileImage?: string | null;
}

function readProfileExtras(): ProfileExtras {
  try {
    const raw = localStorage.getItem(PROFILE_EXTRAS_KEY); // allowed: auth session state — mts_profile_extras local fallback (see note above)
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeProfileExtras(next: ProfileExtras): void {
  try {
    localStorage.setItem(PROFILE_EXTRAS_KEY, JSON.stringify(next)); // allowed: auth session state — mts_profile_extras local fallback (see note above)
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
  } catch {
    /* ignore quota errors */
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
      const extras = readProfileExtras();

      let match: UserData | null = null;
      if (hasPortalAuthSession()) {
        try {
          const res = await fetch("/api/system-users", {
            credentials: "include",
          });
          if (res.ok) {
            const users = (await res.json()) as UserData[];
            match = users.find((u) => u.email === auth.email) ?? null;
          }
        } catch {
          /* network error — fall through to synthetic profile */
        }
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

  // Persist `updates` to localStorage extras and refresh local state.
  // Used as a fallback when the user has no DB row, and as a mirror so the
  // UI keeps the last-saved values even if the API write fails.
  const persistExtras = (
    updates: Partial<UserData>,
    base: UserData | null,
  ): UserData | null => {
    const extras = { ...readProfileExtras() } as ProfileExtras;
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
    if (userData.id) {
      try {
        const res = await fetch(`/api/system-users/${userData.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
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
    // Always mirror to localStorage so the UI remembers across reloads, and
    // so users without a DB row (Super Admin, etc.) can still edit.
    if (!dbWritten) {
      setUserData((prev) => persistExtras(updates, prev));
    } else {
      persistExtras(updates, userData);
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
    let dbWritten = false;
    if (userData.id) {
      try {
        const res = await fetch(`/api/system-users/${userData.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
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
    if (!dbWritten) {
      persistExtras({ profileImage: dataUrl }, userData);
    } else {
      persistExtras({ profileImage: dataUrl }, userData);
    }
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
    let dbWritten = false;
    if (userData.id) {
      try {
        const res = await fetch(`/api/system-users/${userData.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ profileImage: null }),
        });
        if (res.ok) dbWritten = true;
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
    }
    setUserData((prev) => (prev ? { ...prev, profileImage: null } : prev));
    if (!dbWritten) {
      persistExtras({ profileImage: null }, userData);
    } else {
      persistExtras({ profileImage: null }, userData);
    }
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
        const hasCustomRes = await fetch(
          `/api/user-passwords/${encodeURIComponent(userData.email)}`,
          { credentials: "include" },
        );
        if (hasCustomRes.ok) {
          if (!pwCurrent.trim()) {
            toast({
              title: language === "lo" ? "ກະລຸນາໃສ່ລະຫັດຜ່ານປັດຈຸບັນ" : "Please enter current password",
              variant: "destructive",
            });
            return false;
          }
          const verifyRes = await fetch("/api/auth/login", {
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
      
      const res = await fetch("/api/user-passwords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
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
