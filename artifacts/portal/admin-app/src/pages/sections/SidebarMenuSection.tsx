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
  Building2Icon,
  GlobeIcon,
  CircleUserIcon,
  ArrowRightIcon,
} from "lucide-react";
import { NotificationSettingsModal } from "@admin/components/NotificationSettingsModal";
import { useToast } from "@admin/hooks/use-toast";
import { useTheme } from "@admin/lib/useTheme";
import { useLanguage } from "@admin/lib/useLanguage";
import { useLocation } from "wouter";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@admin/components/ui/avatar";
import { Badge } from "@admin/components/ui/badge";
import { Button } from "@admin/components/ui/button";
import { Separator } from "@admin/components/ui/separator";
import { SmartSearch } from "@admin/components/SmartSearch";
import { NotificationPanel } from "@admin/components/NotificationPanel";
import laoEmblemAsset from "@admin/assets/image_1772624604077.png";
import aidcLogoAsset from "@admin/assets/aidc-logo.svg";
import { assetUrl } from "@admin/lib/assetUrl";
import {
  resolveCurrentUserDisplay,
  systemTitleLabel,
} from "@admin/lib/currentUserDisplay";
import { hasPortalAuthSession } from "@admin/lib/authFetch";
import { goToWebsite } from "@admin/lib/portalView";
import { logoutAndReturnToWebsite } from "@admin/lib/session";

// Next.js webpack returns `{ src, height, width }` for image imports; Vite
// returns a raw URL string. Normalize so `<img src={…}>` never renders
// "[object Object]" under Next.js.
const laoEmblemPath = assetUrl(laoEmblemAsset);
const aidcLogoPath = assetUrl(aidcLogoAsset);

// This is the AIDC Group company portal — the head menu always shows
// the company brand, not the individual user. If the portal expands to
// host multiple companies later, swap these for values pulled from
// authUser.company / authUser.companyLogo.
const COMPANY_DISPLAY_NAME = "AIDC Group";
const COMPANY_ROLE_LABEL = "ບໍລິສັດ";

interface HeaderProps {
  onMenuToggle?: () => void;
  onMinimizeToggle?: () => void;
  minimized?: boolean;
}

function toNumericId(raw: unknown): number | null {
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function isRenderableImageSrc(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const src = raw.trim();
  if (!src) return false;
  return (
    src.startsWith("/") ||
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("data:image/")
  );
}

function pickLogoUrl(
  raw: Record<string, unknown> | null | undefined,
): string | null {
  if (!raw) return null;
  const candidates = [
    raw.logoUrl,
    raw.companyLogoUrl,
    raw.company_logo_url,
    raw.companyLogo,
    raw.logo,
  ];
  for (const candidate of candidates) {
    if (isRenderableImageSrc(candidate)) return candidate.trim();
  }
  return null;
}

function isCompanyAccount(
  authUser: {
    role?: string | null;
    roleKey?: string | null;
    companyId?: number | string | null;
  } | null,
): boolean {
  if (!authUser) return false;
  if (toNumericId(authUser.companyId) != null) return true;

  const roleKey = (authUser.roleKey || "").trim();
  if (["company_user", "company_admin", "operator_admin"].includes(roleKey)) {
    return true;
  }

  const role = (authUser.role || "").trim();
  return (
    ["company_user", "company_admin", "operator_admin"].includes(role) ||
    /company\s+(admin|user)/i.test(role) ||
    role.includes("ບໍລິສັດ")
  );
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
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null);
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
      const stored = localStorage.getItem("mts_auth");
      if (stored)
        return JSON.parse(stored) as {
          name: string;
          role: string;
          roleKey?: string;
          email: string;
          category?: string | null;
          department?: string | null;
          companyId?: number | string | null;
          companyName?: string | null;
          roleDisplayLao?: string | null;
          roleDisplayEn?: string | null;
          logoUrl?: string | null;
          companyLogoUrl?: string | null;
          companyLogo?: string | null;
          logo?: string | null;
        };
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    return null;
  })();

  const companyAccount = isCompanyAccount(authUser);
  const storedCompanyId = toNumericId(authUser?.companyId);
  const storedCompanyLogoUrl = pickLogoUrl(authUser ?? null);
  const currentUserDisplay = resolveCurrentUserDisplay(authUser, language);
  const systemTitle = systemTitleLabel(language);

  // Show the logged-in user's real identity so the head matches the public
  // landing navbar (which renders the same backend profile). Falls back to the
  // company brand only when there is no authenticated user in localStorage.
  const displayName = authUser
    ? currentUserDisplay.profileName
    : COMPANY_DISPLAY_NAME;
  const displayRole = authUser ? currentUserDisplay.roleLabel : COMPANY_ROLE_LABEL;
  // Only REAL images (user photo or the company's own uploaded logo) render
  // in the avatar. No generic-logo fallback: the AIDC layers mark is a dark
  // rounded-square asset that filled the circle with a black box — and it is
  // the wrong brand for every non-AIDC company. With no image we fall back
  // to clean initials on the MTS gradient instead.
  const displayAvatarSrc =
    profileImageUrl || companyLogoUrl || storedCompanyLogoUrl || null;
  // Always fill the avatar circle edge-to-edge — object-contain + padding
  // letterboxed logos/photos and exposed their background as dark bars.
  const displayAvatarObjectClass = "object-cover";
  const displayInitials =
    displayName
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  const readProfileExtras = (): {
    profileImage?: string | null;
    phone?: string;
    department?: string;
  } => {
    try {
      const raw = localStorage.getItem("mts_profile_extras");
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  };

  const loadProfileData = async () => {
    if (!authUser?.email) return;
    const extras = readProfileExtras();
    try {
      if (!hasPortalAuthSession()) {
        setProfileImageUrl(extras.profileImage ?? null);
        setUserDetails({
          email: authUser.email,
          phone: extras.phone,
          department: extras.department,
        });
        return;
      }
      const res = await fetch("/api/system-users", {
        credentials: "include",
      });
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
          // DB value wins — system_users.profile_image is the single source
          // of truth; local extras only fill in when the DB has no photo.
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

  const loadCompanyLogo = async () => {
    if (!companyAccount) {
      setCompanyLogoUrl(null);
      return;
    }

    let companyId = storedCompanyId;

    if (!companyId && hasPortalAuthSession()) {
      try {
        const profileRes = await fetch("/api/v1/auth/profile", {
          credentials: "include",
        });
        if (profileRes.ok) {
          const profileJson = await profileRes.json();
          const profile = profileJson?.user ?? profileJson?.data ?? profileJson;
          companyId = toNumericId(profile?.companyId ?? profile?.company_id);
        }
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
    }

    if (!companyId) {
      setCompanyLogoUrl(storedCompanyLogoUrl);
      return;
    }

    try {
      const res = await fetch(`/api/companies/${companyId}`, {
        credentials: "include",
      });
      if (!res.ok) {
        setCompanyLogoUrl(storedCompanyLogoUrl);
        return;
      }
      const json = await res.json();
      const company = (json?.data ?? json) as Record<string, unknown>;
      setCompanyLogoUrl(pickLogoUrl(company) || storedCompanyLogoUrl);
    } catch (err) {
      console.warn("[Ignored Error]", err);
      setCompanyLogoUrl(storedCompanyLogoUrl);
    }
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
            const res = await fetch(`/api/system-users/${userId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ profileImage: dataUrl }),
            });
            if (res.ok) {
              setProfileImageUrl(dataUrl);
              // Persist to localStorage so the photo survives page reloads and
              // propagates to the landing header, login tiles, and other tabs.
              try {
                const rawExtras = localStorage.getItem("mts_profile_extras"); // allowed: auth session state
                const extras = rawExtras ? JSON.parse(rawExtras) : {};
                extras.profileImage = dataUrl;
                localStorage.setItem("mts_profile_extras", JSON.stringify(extras)); // allowed: auth session state
                const rawAuth = localStorage.getItem("mts_auth"); // allowed: auth session state
                if (rawAuth) {
                  const auth = JSON.parse(rawAuth);
                  auth.profileImage = dataUrl;
                  localStorage.setItem("mts_auth", JSON.stringify(auth)); // allowed: auth session state
                }
                window.dispatchEvent(new Event("mts-profile-extras-changed"));
                window.dispatchEvent(
                  new CustomEvent("user-avatar-changed", {
                    detail: { email: authUser?.email, profileImage: dataUrl },
                  }),
                );
              } catch { /* ignore localStorage errors */ }
            }
          } catch (err) {
            console.warn("[Ignored Error]", err);
          }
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
      const res = await fetch(`/api/system-users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ profileImage: null }),
      });
      if (res.ok) {
        setProfileImageUrl(null);
        // Remove from localStorage so all components clear the avatar.
        try {
          const rawExtras = localStorage.getItem("mts_profile_extras"); // allowed: auth session state
          if (rawExtras) {
            const extras = JSON.parse(rawExtras);
            extras.profileImage = null;
            localStorage.setItem("mts_profile_extras", JSON.stringify(extras)); // allowed: auth session state
          }
          const rawAuth = localStorage.getItem("mts_auth"); // allowed: auth session state
          if (rawAuth) {
            const auth = JSON.parse(rawAuth);
            delete auth.profileImage;
            localStorage.setItem("mts_auth", JSON.stringify(auth)); // allowed: auth session state
          }
          window.dispatchEvent(new Event("mts-profile-extras-changed"));
          window.dispatchEvent(
            new CustomEvent("user-avatar-changed", {
              detail: { email: authUser?.email, profileImage: null },
            }),
          );
        } catch { /* ignore localStorage errors */ }
      }
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    setUploadingImage(false);
  };

  useEffect(() => {
    loadProfileData();
  }, [profileOpen]);

  useEffect(() => {
    loadProfileData();
  }, []);

  useEffect(() => {
    loadCompanyLogo();
  }, [profileOpen, companyAccount, storedCompanyId, storedCompanyLogoUrl]);

  useEffect(() => {
    const handler = (e: Event) => {
      const { email, profileImage } = (e as CustomEvent).detail || {};
      if (authUser?.email && email === authUser.email) {
        setProfileImageUrl(profileImage || null);
      }
    };
    // Re-pull from localStorage when the profile page mutates extras.
    const extrasHandler = () => {
      loadProfileData();
    };
    // Cross-tab sync — `storage` fires on tabs OTHER than the writer.
    const storageHandler = (e: StorageEvent) => {
      if (e.key === "mts_profile_extras") loadProfileData();
    };
    window.addEventListener("user-avatar-changed", handler);
    window.addEventListener("mts-profile-extras-changed", extrasHandler);
    window.addEventListener("storage", storageHandler);
    return () => {
      window.removeEventListener("user-avatar-changed", handler);
      window.removeEventListener("mts-profile-extras-changed", extrasHandler);
      window.removeEventListener("storage", storageHandler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { isDark, toggle: toggleTheme } = useTheme();

  const handleLogout = () => {
    void logoutAndReturnToWebsite();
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
              {authUser
                ? currentUserDisplay.organizationLabel
                : "ລະບົບຕິດຕາມແຮ່ທາດ"}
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
              <Avatar className="w-8 h-8 border-[0.79px] border-[#dedcff] bg-white">
                <AvatarImage
                  src={displayAvatarSrc || undefined}
                  alt={displayName}
                  className={displayAvatarObjectClass}
                />
                <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-[10px] font-bold">
                  {displayInitials}
                </AvatarFallback>
              </Avatar>
              <div className="hidden sm:flex flex-col items-start gap-0.5">
                <span className="font-english-body2-14px-semibold font-[number:var(--english-body2-14px-semibold-font-weight)] text-mtsneutralblack text-[length:var(--english-body2-14px-semibold-font-size)] tracking-[var(--english-body2-14px-semibold-letter-spacing)] leading-[var(--english-body2-14px-semibold-line-height)] [font-style:var(--english-body2-14px-semibold-font-style)]">
                  {displayName}
                </span>
                <Badge className="h-4 px-1.5 py-0 bg-mtsprimaryprimary-03 hover:bg-mtsprimaryprimary-03 rounded">
                  <span className="font-english-small-10px-regular font-[number:var(--english-small-10px-regular-font-weight)] text-mtsprimaryprimary-01 text-[length:var(--english-small-10px-regular-font-size)] tracking-[var(--english-small-10px-regular-letter-spacing)] leading-[var(--english-small-10px-regular-line-height)] [font-style:var(--english-small-10px-regular-font-style)]">
                    {displayRole}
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

                  {/* MTS indigo gradient header */}
                  <div className="relative flex flex-col items-center pt-5 pb-5 px-5 bg-gradient-to-br from-[#4f46e5] via-[#5b52e8] to-[#6d63eb] overflow-hidden">
                    <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />
                    <div className="absolute -bottom-5 -left-5 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />
                    <div className="absolute top-2 left-2 w-10 h-10 rounded-full bg-white/5 pointer-events-none" />

                    <div className="relative mb-3 group z-10">
                      <div className="w-[80px] h-[80px] rounded-full overflow-hidden border-[3px] border-white/40 bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.12)]">
                        {displayAvatarSrc ? (
                          <img
                            src={displayAvatarSrc}
                            alt={displayName}
                            className="w-full h-full object-cover"
                            data-testid="img-sidebar-profile"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-2xl font-bold"
                            data-testid="avatar-initials-fallback"
                          >
                            {displayInitials}
                          </div>
                        )}
                        {uploadingImage && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-full">
                            <Loader2Icon className="w-5 h-5 text-white animate-spin" />
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingImage}
                        className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center border border-[#4f46e5]/20 shadow transition-colors disabled:opacity-50"
                        data-testid="button-change-profile-image"
                      >
                        <CameraIcon className="w-3 h-3" />
                      </button>
                      {profileImageUrl && (
                        <button
                          onClick={handleRemoveImage}
                          disabled={uploadingImage}
                          className="absolute top-0 right-0 w-5 h-5 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center border border-white/60 shadow transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                          data-testid="button-remove-profile-image"
                        >
                          <Trash2Icon className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>

                    <h3 className=" font-bold text-white text-[15px] text-center leading-snug z-10 drop-shadow-sm">
                      {displayName}
                    </h3>
                    <span className="mt-1.5 px-3 py-0.5 rounded-full bg-white/20 border border-white/30  text-[11px] text-white/90 z-10 tracking-wide">
                      {displayRole}
                    </span>
                  </div>

                  {/* Body — sectioned account / company / settings actions */}
                  <div className="px-3 pt-3 pb-1 flex flex-col gap-0.5">
                    {/* Section: personal & company info */}
                    <p className=" text-[10.5px] font-semibold text-[#a0aec0] dark:text-[#4a5280] uppercase tracking-widest px-2 mb-1">
                      {language === "lo"
                        ? "ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ"
                        : "Personal & Company"}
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
                        navigate("/company-management");
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] transition-colors group"
                      data-testid="button-company-info"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center shrink-0 group-hover:bg-[#ddd6fe] dark:group-hover:bg-[#2e2b6e] transition-colors">
                        <Building2Icon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                      </div>
                      <span className=" text-[13px] text-[#202020] dark:text-[#e2e8f0] flex-1 text-left">
                        {language === "lo" ? "ຂໍ້ມູນບໍລິສັດ" : "Company Info"}
                      </span>
                    </button>

                    {/* Section: system management — go to public website */}
                    <p className=" text-[10.5px] font-semibold text-[#a0aec0] dark:text-[#4a5280] uppercase tracking-widest px-2 mb-1 mt-3">
                      {language === "lo" ? "ການຈັດການລະບົບ" : "System"}
                    </p>

                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        // Client-side switch — no document load, so the session
                        // and the company scope survive into the landing page.
                        goToWebsite();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] transition-colors group"
                      data-testid="button-go-to-website"
                    >
                      <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                        <GlobeIcon className="w-4 h-4 text-white" />
                      </div>
                      <span className=" text-[13px] text-white font-medium flex-1 text-left">
                        {language === "lo"
                          ? "ໄປທີ່ໜ້າເວັບໄຊ໌"
                          : "Go to Website"}
                      </span>
                      <ArrowRightIcon className="w-4 h-4 text-white/90 shrink-0" />
                    </button>

                    {/* Section: settings */}
                    <p className=" text-[10.5px] font-semibold text-[#a0aec0] dark:text-[#4a5280] uppercase tracking-widest px-2 mb-1 mt-3">
                      {language === "lo" ? "ຕັ້ງຄ່າ" : "Settings"}
                    </p>

                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/user-settings");
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] transition-colors group"
                      data-testid="button-account"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center shrink-0 group-hover:bg-[#ddd6fe] dark:group-hover:bg-[#2e2b6e] transition-colors">
                        <CircleUserIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                      </div>
                      <span className=" text-[13px] text-[#202020] dark:text-[#e2e8f0] flex-1 text-left">
                        {language === "lo" ? "ບັນຊີ" : "Account"}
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
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border border-[#fecaca] dark:border-[#7f1d1d]/60 hover:bg-[#fef2f2] dark:hover:bg-[#3b0f0f]/30 transition-colors group"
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
                      Version 1.0.0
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
    </>
  );
};
