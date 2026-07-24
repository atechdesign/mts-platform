import { useState, useEffect, useRef, useCallback } from "react";
import {
  SearchIcon,
  MenuIcon,
  UserIcon,
  LogOutIcon,
  XIcon,
  SunIcon,
  MoonIcon,
  CameraIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  Loader2Icon,
  Trash2Icon,
  LanguagesIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  CheckIcon,
  AlertCircleIcon,
  CommandIcon,
  BellIcon,
  PenLineIcon,
} from "lucide-react";
import { NotificationSettingsModal } from "@/components/NotificationSettingsModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/lib/useTheme";
import { useLanguage } from "@/lib/useLanguage";
import { cancelProactiveRefresh } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SmartSearch } from "@/components/SmartSearch";
import { NotificationPanel } from "@/components/NotificationPanel";
import laoEmblemPath from "@assets/image_1772624604077.png";
import { useDynamicLogo } from "@/lib/useDynamicLogo";
import {
  resolveCurrentUserDisplay,
  systemTitleLabel,
} from "@/lib/currentUserDisplay";
import { getCurrentUserRoleColor } from "@/lib/moduleConfig";

interface HeaderProps {
  onMenuToggle?: () => void;
  onMinimizeToggle?: () => void;
  minimized?: boolean;
}

export const SidebarMenuSection = ({
  onMenuToggle,
  onMinimizeToggle,
  minimized,
}: HeaderProps): JSX.Element => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifSettingsOpen, setNotifSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [userDetails, setUserDetails] = useState<{
    email?: string;
    phone?: string;
    department?: string;
  } | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const profileBtnRef = useRef<HTMLDivElement>(null);
  const { language, toggleLanguage } = useLanguage();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const dynamicLogo = useDynamicLogo();



  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", handleGlobalKey);
    return () => document.removeEventListener("keydown", handleGlobalKey);
  }, []);

  const authUser = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored)
        return JSON.parse(stored) as {
          name: string;
          role: string;
          email: string;
          category?: string | null;
          department?: string | null;
          companyName?: string | null;
          companyId?: number | string | null;
          roleDisplayLao?: string | null;
          roleDisplayEn?: string | null;
        };
    } catch (err) { console.warn("[Ignored Error]", err); }
    return null;
  })();

  const currentUserDisplay = resolveCurrentUserDisplay(authUser, language);
  const systemTitle = systemTitleLabel(language);
  const roleLabel = currentUserDisplay.roleLabel;
  const roleChipColor = getCurrentUserRoleColor();

  const readProfileExtras = async (): Promise<{
    profileImage?: string | null;
    phone?: string;
    department?: string;
  }> => {
    try {
      const res = await fetch("/api/user-preferences/profile_extras", {
        credentials: "include",
      });
      if (!res.ok) return {};
      const json = await res.json();
      const val = json?.value;
      return val && typeof val === "object" ? val : {};
    } catch {
      return {};
    }
  };

  const loadProfileData = async () => {
    if (!authUser?.email) return;
    const extras = await readProfileExtras();
    try {
      const res = await fetch("/api/system-users", { credentials: "include" });
      if (res.ok) {
        const users = (await res.json()) as {
          id: number;
          email: string;
          profileImage?: string;
          profile_image?: string;
          phone?: string;
          department?: string;
        }[];
        const match = users.find((u) => u.email === authUser.email);
        if (match) {
          // DB value wins — the profile photo is persisted to
          // system_users.profile_image (self-service PATCH /api/auth/
          // profile-image), so it is the single source of truth everywhere.
          // Locally-saved extras only fill in when the DB has no photo.
          setProfileImageUrl(
            match.profileImage || match.profile_image || extras.profileImage || null,
          );
          setUserId(match.id);
          setUserDetails({
            email: authUser.email,
            phone: extras.phone ?? match.phone,
            department: extras.department ?? match.department,
          });
          return;
        }
      }
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    // No DB match (Super Admin / synthetic profile) — surface whatever
    // the user saved locally so the avatar still reflects their choice.
    setProfileImageUrl(extras.profileImage ?? null);
    setUserDetails({
      email: authUser.email,
      phone: extras.phone,
      department: extras.department,
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    if (!file.type.startsWith("image/")) return;
    if (file.size > 5 * 1024 * 1024) return;

    setUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement("canvas");
          const maxSize = 300;
          let w = img.width;
          let h = img.height;
          if (w > maxSize || h > maxSize) {
            if (w > h) {
              h = Math.round((h * maxSize) / w);
              w = maxSize;
            } else {
              w = Math.round((w * maxSize) / h);
              h = maxSize;
            }
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          // JPEG has no alpha channel — without this fill, transparent PNG
          // logos get flattened onto BLACK (the "dark box" avatar bug).
          if (ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
          }
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          try {
            // Self-service endpoint — any signed-in user can update their own
            // avatar (PATCH /api/system-users/:id is super_admin-only).
            const res = await fetch(`/api/auth/profile-image`, { credentials: "include",
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ profileImage: dataUrl }),
            });
            if (res.ok) {
              setProfileImageUrl(dataUrl);
            }
          } catch (err) { console.warn("[Ignored Error]", err); }
          setUploadingImage(false);
        };
        img.onerror = () => setUploadingImage(false);
        img.src = reader.result as string;
      };
      reader.onerror = () => setUploadingImage(false);
      reader.readAsDataURL(file);
    } catch {
      setUploadingImage(false);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemoveImage = async () => {
    if (!userId) return;
    setUploadingImage(true);
    try {
      const res = await fetch(`/api/auth/profile-image`, { credentials: "include",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileImage: null }),
      });
      if (res.ok) {
        setProfileImageUrl(null);
      }
    } catch (err) { console.warn("[Ignored Error]", err); }
    setUploadingImage(false);
  };

  useEffect(() => {
    loadProfileData();
  }, [profileOpen]);

  useEffect(() => {
    loadProfileData();
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const { email, profileImage } = (e as CustomEvent).detail || {};
      if (authUser?.email && email === authUser.email) {
        setProfileImageUrl(profileImage || null);
      }
    };
    // Re-pull from user_preferences when the profile page mutates extras.
    const extrasHandler = () => {
      loadProfileData();
    };
    window.addEventListener("user-avatar-changed", handler);
    window.addEventListener("mts-profile-extras-changed", extrasHandler);
    return () => {
      window.removeEventListener("user-avatar-changed", handler);
      window.removeEventListener("mts-profile-extras-changed", extrasHandler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { isDark, toggle: toggleTheme } = useTheme();



  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    setProfileOpen(false);
    setLogoutConfirmOpen(true);
  };

  const confirmLogout = async () => {
    // Invalidate the server-side session (clears httpOnly mts_jwt cookie +
    // revokes the refresh token's jti so it can't be re-used to mint another
    // access token). Don't throw on failure — if the server is unreachable
    // we still want to clear local state and bounce the user back to /.
    setLoggingOut(true);
    const refreshTokenBody = (() => {
      try { return localStorage.getItem("mts_refresh_token"); } catch { return null; } // allowed: auth session state — must be local
    })();
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refreshTokenBody ? { refresh_token: refreshTokenBody } : {}),
        credentials: "include",
      });
    } catch (err) {
      console.warn("[logout] server call failed, clearing local state anyway", err);
    }

    cancelProactiveRefresh();
    localStorage.removeItem("mts_auth"); // allowed: auth session state — must be local
    localStorage.removeItem("mts_refresh_token"); // allowed: auth session state — must be local
    localStorage.removeItem("mts_gov_menu_access"); // allowed: one-time legacy cleanup
    localStorage.removeItem("mts_role_permissions_cache"); // allowed: one-time legacy cleanup
    localStorage.removeItem("mts_user_permissions_cache"); // allowed: one-time legacy cleanup
    localStorage.removeItem("mts_module_config"); // allowed: one-time legacy cleanup
    localStorage.removeItem("mts_menu_config"); // allowed: one-time legacy cleanup
    localStorage.removeItem("mts_config_sync_ts"); // allowed: one-time legacy cleanup
    window.location.href = "/";
  };

  useEffect(() => {
    if (!profileOpen) return;
    const handleClick = (e: MouseEvent) => {
      const insidePanel = panelRef.current?.contains(e.target as Node);
      const insideBtn = profileBtnRef.current?.contains(e.target as Node);
      if (!insidePanel && !insideBtn) {
        setProfileOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [profileOpen]);

  return (
    <>
      <header className="flex w-full items-center justify-between gap-2 sm:gap-3 px-2 sm:px-3 h-[64px] bg-mtsbackgroundbackground-01 border-b border-[#dedcff] dark:border-[#1e2235]">
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden w-10 h-10 shrink-0 rounded-[14px] bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)]"
            onClick={onMenuToggle}
            aria-label="Toggle menu"
          >
            <MenuIcon className="w-5 h-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
          </Button>

          <button
            onClick={onMinimizeToggle}
            className="hidden lg:flex w-10 h-10 items-center justify-center shrink-0 rounded-[14px] bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] transition-all duration-200 cursor-pointer border border-[rgba(79,70,229,0.15)] dark:border-[rgba(165,180,252,0.2)] outline-none active:scale-90"
            aria-label={minimized ? "Expand sidebar" : "Minimize sidebar"}
            data-state={minimized ? "collapsed" : "expanded"}
            data-testid="sidebar-minimize-toggle"
          >
            {/* collapsed → arrow points OUT (expand); expanded → arrow points IN */}
            {minimized ? (
              <PanelLeftOpenIcon className="w-[22px] h-[22px] text-[#4f46e5] dark:text-[#a5b4fc] transition-transform duration-300" />
            ) : (
              <PanelLeftCloseIcon className="w-[22px] h-[22px] text-[#4f46e5] dark:text-[#a5b4fc] transition-transform duration-300" />
            )}
          </button>

          <div className="flex flex-col justify-center min-w-0">
            <h1 className="text-mtsneutralblack text-[length:var(--english-body1-16px-semibold-font-size)] leading-[var(--english-body1-16px-semibold-line-height)] font-english-body1-16px-semibold font-[number:var(--english-body1-16px-semibold-font-weight)] tracking-[var(--english-body1-16px-semibold-letter-spacing)] [font-style:var(--english-body1-16px-semibold-font-style)] truncate">
              {systemTitle}
            </h1>
            <p className="text-mtsprimaryprimary-01 font-english-subtitle1-16px-regular font-[number:var(--english-subtitle1-16px-regular-font-weight)] tracking-[var(--english-subtitle1-16px-regular-letter-spacing)] [font-style:var(--english-subtitle1-16px-regular-font-style)] truncate hidden sm:block mt-[-4px] mb-[-4px] text-[14px]">
              {currentUserDisplay.organizationLabel}
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1 sm:gap-3">
          <button
            onClick={() => setSearchOpen(true)}
            data-testid="button-smart-search"
            className="flex items-center gap-2 h-10 pl-3 pr-2 rounded-[14px] bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] transition-colors"
          >
            <SearchIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc] shrink-0" />
            <span className="hidden sm:block text-[13px] text-[#94a3b8] dark:text-[#64748b]  whitespace-nowrap">
              ຄົ້ນຫາ...
            </span>
            <kbd className="hidden sm:flex items-center gap-0.5 ml-1 px-1.5 py-0.5 rounded-md bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[11px] text-[#64748b] dark:text-[#94a3b8]  shrink-0">
              <CommandIcon className="w-3 h-3" />K
            </kbd>
          </button>

          <Button
            variant="ghost"
            className="h-10 rounded-[14px] gap-1.5 px-3 bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] transition-colors hidden sm:flex"
            onClick={toggleLanguage}
            data-testid="button-toggle-language"
          >
            <LanguagesIcon className="w-5 h-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
            <span className="font-english-body2-14px-regular font-[number:var(--english-body2-14px-regular-font-weight)] text-mtsprimaryprimary-01 text-[length:var(--english-body2-14px-regular-font-size)] tracking-[var(--english-body2-14px-regular-letter-spacing)] leading-[var(--english-body2-14px-regular-line-height)] [font-style:var(--english-body2-14px-regular-font-style)]">
              {language === "lo" ? "EN" : "ລາວ"}
            </span>
          </Button>

          <NotificationPanel userEmail={authUser?.email || ""} />

          <Button
            variant="ghost"
            size="icon"
            className="w-10 h-10 rounded-[14px] bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] transition-colors"
            onClick={toggleTheme}
            data-testid="button-toggle-theme"
          >
            {isDark ? (
              <SunIcon className="w-5 h-5 text-[#f59e0b]" />
            ) : (
              <MoonIcon className="w-5 h-5 text-[#4f46e5]" />
            )}
          </Button>

          <Separator
            orientation="vertical"
            className="h-10 hidden sm:block dark:border-[#312e5f]"
          />

          <div className="relative" ref={profileBtnRef}>
            <Button
              variant="ghost"
              className="h-auto rounded-xl gap-[10.07px] px-2 sm:px-3 hover:bg-transparent"
              onClick={() => setProfileOpen(!profileOpen)}
              data-testid="button-profile"
            >
              <Avatar className="w-8 h-8 border-[0.79px] border-[#dedcff]">
                <AvatarImage
                  src={profileImageUrl || "/figmaAssets/image-37.png"}
                  alt="User avatar"
                />
                <AvatarFallback className="bg-gradient-to-br from-[#6366f1] to-[#7c3aed] text-white  text-xs font-bold">
                  {authUser?.name?.charAt(0) || "ໄ"}
                </AvatarFallback>
              </Avatar>
              <div className="hidden sm:flex flex-col items-start gap-0.5">
                <span className="font-english-body2-14px-semibold font-[number:var(--english-body2-14px-semibold-font-weight)] text-mtsneutralblack text-[length:var(--english-body2-14px-semibold-font-size)] tracking-[var(--english-body2-14px-semibold-letter-spacing)] leading-[var(--english-body2-14px-semibold-line-height)] [font-style:var(--english-body2-14px-semibold-font-style)]">
                  {authUser?.name || "ຄຳສະຫວັນ"}
                </span>
                <Badge
                  className={`h-4 px-1.5 py-0 rounded ${roleChipColor ? "" : "bg-mtsprimaryprimary-03 hover:bg-mtsprimaryprimary-03"}`}
                  style={
                    roleChipColor
                      ? { backgroundColor: `${roleChipColor}22`, color: roleChipColor }
                      : undefined
                  }
                >
                  <span
                    className={`font-english-small-10px-regular font-[number:var(--english-small-10px-regular-font-weight)] text-[length:var(--english-small-10px-regular-font-size)] tracking-[var(--english-small-10px-regular-letter-spacing)] leading-[var(--english-small-10px-regular-line-height)] [font-style:var(--english-small-10px-regular-font-style)] ${roleChipColor ? "" : "text-mtsprimaryprimary-01"}`}
                  >
                    {roleLabel}
                  </span>
                </Badge>
              </div>
            </Button>

            {profileOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileOpen(false)}
                  data-testid="profile-overlay"
                />
                <div
                  ref={panelRef}
                  className="absolute right-0 top-[calc(100%+8px)] w-[290px] max-w-[92vw] bg-white dark:bg-[#0f111a] rounded-2xl border border-[#deddff] dark:border-[#2a2d45] z-50 overflow-hidden shadow-[0_8px_32px_rgba(79,70,229,0.15)] animate-in fade-in slide-in-from-top-2 duration-200"
                  data-testid="panel-profile"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleImageUpload}
                    data-testid="input-profile-image"
                  />

                  {/* Profile header — clean card with ringed avatar + role chip */}
                  <div className="relative flex flex-col items-center px-5 pt-6 pb-4">
                    <div className="relative mb-3 group z-10">
                      {/* indigo ring around avatar */}
                      <div className="w-[88px] h-[88px] rounded-full p-[3px] bg-gradient-to-br from-[#c7d2fe] via-[#a5b4fc] to-[#818cf8] shadow-[0_6px_18px_rgba(79,70,229,0.22)]">
                        <div className="relative w-full h-full rounded-full overflow-hidden border-2 border-white dark:border-[#1a1d2e] bg-[#eef2ff] dark:bg-[#1e2245]">
                          {profileImageUrl ? (
                            <img
                              src={profileImageUrl}
                              alt={authUser?.name || "User"}
                              className="w-full h-full object-cover"
                              data-testid="img-sidebar-profile"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-2.5">
                              <img
                                src={laoEmblemPath}
                                alt="ກາໝາຍແຫ່ງຊາດ"
                                className="w-full h-full object-contain opacity-90"
                              />
                            </div>
                          )}
                          {uploadingImage && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-full">
                              <Loader2Icon className="w-5 h-5 text-white animate-spin" />
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingImage}
                        className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white flex items-center justify-center border-2 border-white dark:border-[#1a1d2e] shadow-md transition-colors disabled:opacity-50"
                        data-testid="button-change-profile-image"
                      >
                        <CameraIcon className="w-3.5 h-3.5" />
                      </button>
                      {profileImageUrl && (
                        <button
                          onClick={handleRemoveImage}
                          disabled={uploadingImage}
                          className="absolute top-0 right-0 w-5 h-5 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center border border-white shadow transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                          data-testid="button-remove-profile-image"
                        >
                          <Trash2Icon className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>

                    <h3 className="font-bold text-[#1e293b] dark:text-white text-[17px] text-center leading-snug z-10">
                      {authUser?.name || "ບຸນມີ ດວງດີ"}
                    </h3>
                    {/* role chip below the avatar */}
                    <span
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${roleChipColor ? "" : "bg-[#eef2ff] dark:bg-[#1e2245] text-[#4f46e5] dark:text-[#a5b4fc]"}`}
                      style={
                        roleChipColor
                          ? { backgroundColor: `${roleChipColor}1a`, color: roleChipColor }
                          : undefined
                      }
                    >
                      <UserIcon className="w-3.5 h-3.5" />
                      {roleLabel}
                    </span>
                  </div>

                  <div className="mx-5 h-px bg-[#eef2ff] dark:bg-[#1e2040]" />

                  {/* Body — account actions */}
                  <div className="px-3 pt-3 pb-1 flex flex-col gap-0.5">
                    <p className=" text-[10.5px] font-semibold text-[#a0aec0] dark:text-[#4a5280] uppercase tracking-widest px-2 mb-1">
                      {language === "lo" ? "ຈັດການບັນຊີ" : "Account"}
                    </p>

                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/profile");
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] transition-colors group"
                      data-testid="button-view-profile"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center shrink-0 group-hover:bg-[#ddd6fe] dark:group-hover:bg-[#2e2b6e] transition-colors">
                        <UserIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                      </div>
                      <span className=" text-[13px] text-[#202020] dark:text-[#e2e8f0] flex-1 text-left">
                        {language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "My Profile"}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/my-signature");
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] transition-colors group"
                      data-testid="button-my-signature"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center shrink-0 group-hover:bg-[#ddd6fe] dark:group-hover:bg-[#2e2b6e] transition-colors">
                        <PenLineIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                      </div>
                      <span className=" text-[13px] text-[#202020] dark:text-[#e2e8f0] flex-1 text-left">
                        {language === "lo"
                          ? "ລາຍເຊັນ & ຕາປະທັບ"
                          : "Signature & Stamp"}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/change-password");
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] transition-colors group"
                      data-testid="button-change-password"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center shrink-0 group-hover:bg-[#ddd6fe] dark:group-hover:bg-[#2e2b6e] transition-colors">
                        <LockIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                      </div>
                      <span className=" text-[13px] text-[#202020] dark:text-[#e2e8f0] flex-1 text-left">
                        {language === "lo"
                          ? "ປ່ຽນລະຫັດຜ່ານ"
                          : "Change Password"}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        setNotifSettingsOpen(true);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] transition-colors group"
                      data-testid="button-notification-settings"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center shrink-0 group-hover:bg-[#ddd6fe] dark:group-hover:bg-[#2e2b6e] transition-colors">
                        <BellIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                      </div>
                      <span className=" text-[13px] text-[#202020] dark:text-[#e2e8f0] flex-1 text-left">
                        {language === "lo"
                          ? "ຕັ້ງຄ່າການແຈ້ງເຕືອນ"
                          : "Notification Settings"}
                      </span>
                    </button>
                  </div>

                  {/* Footer — logout */}
                  <div className="px-3 pb-3 pt-1">
                    <div className="h-px bg-[#eef2ff] dark:bg-[#1e2040] mb-2" />
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#fef2f2] dark:hover:bg-[#3b0f0f]/30 transition-colors group"
                      data-testid="button-logout"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#fef2f2] dark:bg-[#3b1010]/50 flex items-center justify-center shrink-0 group-hover:bg-[#fee2e2] transition-colors">
                        <LogOutIcon className="w-4 h-4 text-[#dc2626] dark:text-[#fca5a5]" />
                      </div>
                      <span className=" text-[13px] text-[#dc2626] dark:text-[#fca5a5] font-medium flex-1 text-left">
                        {language === "lo" ? "ອອກຈາກລະບົບ" : "Log out"}
                      </span>
                    </button>
                    <p className=" text-[10px] text-[#c4c9d4] dark:text-[#343860] text-center mt-2.5">
                      MTS v1.0.0
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </nav>
      </header>

      <SmartSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <NotificationSettingsModal
        open={notifSettingsOpen}
        onClose={() => setNotifSettingsOpen(false)}
      />

      <AlertDialog
        open={logoutConfirmOpen}
        onOpenChange={(open) => {
          if (!loggingOut) setLogoutConfirmOpen(open);
        }}
      >
        <AlertDialogContent className="max-w-[400px] rounded-2xl border-[#e2e8f0] dark:border-[#2d3348]">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-full bg-[#fef2f2] dark:bg-red-950/40 flex items-center justify-center shrink-0">
                <LogOutIcon className="size-5 text-[#dc2626]" />
              </div>
              <div className="min-w-0">
                <AlertDialogTitle className="text-[16px] font-bold text-[#0f172a] dark:text-white">
                  {language === "lo" ? "ອອກຈາກລະບົບ?" : "Log out?"}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[13px] text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {language === "lo"
                    ? "ທ່ານຈະຕ້ອງເຂົ້າສູ່ລະບົບໃໝ່ໃນຄັ້ງຕໍ່ໄປ"
                    : "You'll need to sign in again next time"}
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2">
            <AlertDialogCancel
              disabled={loggingOut}
              className="rounded-xl"
              data-testid="btn-logout-cancel"
            >
              {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmLogout();
              }}
              disabled={loggingOut}
              className="rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white"
              data-testid="btn-logout-confirm"
            >
              {loggingOut ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2Icon className="size-4 animate-spin" />
                  {language === "lo" ? "ກຳລັງອອກ..." : "Signing out..."}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <LogOutIcon className="size-4" />
                  {language === "lo" ? "ອອກຈາກລະບົບ" : "Log out"}
                </span>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
