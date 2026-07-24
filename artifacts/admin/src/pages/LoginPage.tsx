import React, { useEffect, useState } from "react";
import {
  EyeIcon,
  EyeOffIcon,
  LogInIcon,
  ZapIcon,
  ChevronDownIcon,
} from "lucide-react";
import { GridConstellation } from "@/components/effects/GridConstellation";

// Blueprint-grid tile with a small diamond on the line crossing — rendered
// as a faint sharp base layer (see the background block below) so the page
// always shows the grid structure; GridConstellation then brightens the
// same 44px lattice around the cursor on hover.
const GRID_DIAMOND = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44'><path d='M22 17.5 L26.5 22 L22 26.5 L17.5 22 Z' fill='rgba(167,139,250,0.4)'/></svg>`,
);
import {
  useQuickLogin,
  useQuickLoginEnabled,
  quickLoginAutoSignIn,
  type QuickLoginUser,
} from "@/lib/useQuickLogin";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useDynamicLogo } from "@/lib/useDynamicLogo";
import { saveRolePermissionsCache, ROLE_LABEL_TO_ID } from "@/lib/moduleConfig";
import { scheduleProactiveRefresh } from "@/lib/queryClient";

const POST_LOGIN_REDIRECT_KEY = "mts_post_login_redirect";

function clearPermissionCaches() {
  localStorage.removeItem("mts_gov_menu_access"); // allowed: one-time legacy cleanup — clears stale caches on logout/session-switch
  localStorage.removeItem("mts_role_permissions_cache"); // allowed: write-through permission caches — cleared on session change
  localStorage.removeItem("mts_user_permissions_cache"); // allowed: write-through permission caches — cleared on session change
  localStorage.removeItem("mts_module_config"); // allowed: module/menu config — write-through cache synced from /api/system-config
  localStorage.removeItem("mts_menu_config"); // allowed: module/menu config — write-through cache synced from /api/system-config
  localStorage.removeItem("mts_config_sync_ts"); // allowed: module/menu config — write-through cache synced from /api/system-config
  try {
    sessionStorage.removeItem("mts_config_sync_ts");
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

function markPostLoginRedirect() {
  try {
    sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, "1");
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

interface LoginPageProps {
  onLogin: (user: { name: string; role: string; email: string }) => void;
}

type RolePermissionRow = {
  roleName: string;
  displayNameLao?: string;
  displayNameEn?: string;
  menuAccess?: unknown[];
  moduleAccess?: unknown[];
  isSystem?: boolean;
};

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin ຜູ້ບໍລິຫານ",
  manager: "Manager ຜູ້ຈັດການ",
  officer: "Officer ພະນັກງານ",
  viewer: "Viewer ຜູ້ເບິ່ງ",
  minister: "ລັດຖະມົນຕີ",
  vice_minister: "ຮອງລັດຖະມົນຕີ",
  director_general: "ຫົວໜ້າກົມ",
  deputy_director: "ຮອງຫົວໜ້າກົມ",
  section_head: "ຫົວໜ້າພະແນກ",
  technical_analyst: "ວິຊາການຄິດໄລ່",
  import_export_head: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ",
  asset_director: "ຫົວໜ້າກົມຊັບສິນ",
  tax_director: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
  geology_director: "ຫົວໜ້າກົມທໍລະນີສາດ",
  applicant: "ຜູ້ຍື່ນຄຳຮ້ອງ",
  company_user: "ຜູ້ໃຊ້ຂອງບໍລິສັດ",
  gov: "ລັດຖະບານ",
};

function findRoleRow(
  roleValue: string,
  roleRows: RolePermissionRow[],
): RolePermissionRow | null {
  const normalized = roleValue.trim();
  return (
    roleRows.find(
      (row) =>
        row.roleName === normalized ||
        row.displayNameLao === normalized ||
        row.displayNameEn === normalized,
    ) ?? null
  );
}

function resolveRoleId(
  roleValue: string,
  roleRows: RolePermissionRow[],
): string {
  const normalized = roleValue.trim();
  const row = findRoleRow(normalized, roleRows);
  if (row?.roleName) return row.roleName;
  return ROLE_LABEL_TO_ID[normalized] || normalized;
}

function getRoleDisplayName(
  roleValue: string,
  roleRows: RolePermissionRow[],
): string {
  const normalized = roleValue.trim();
  const row = findRoleRow(normalized, roleRows);
  if (row) {
    return (
      row.displayNameLao ||
      row.displayNameEn ||
      ROLE_LABELS[row.roleName] ||
      row.roleName
    );
  }
  const roleId = ROLE_LABEL_TO_ID[normalized] || normalized;
  return ROLE_LABELS[roleId] || normalized;
}

async function buildAuthUser(user: {
  id?: string | number;
  name: string;
  role: string;
  email: string;
}): Promise<{
  id?: string;
  name: string;
  role: string;
  roleKey: string;
  email: string;
}> {
  let roleRows: RolePermissionRow[] = [];
  try {
    const roleRes = await fetch("/api/role-permissions", {
      credentials: "include",
    });
    if (roleRes.ok) {
      const data = await roleRes.json();
      if (Array.isArray(data)) {
        roleRows = data;
        saveRolePermissionsCache(data);
      }
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }

  const roleKey = resolveRoleId(user.role, roleRows);
  return {
    id: user.id != null ? String(user.id) : undefined,
    name: user.name,
    role: getRoleDisplayName(user.role, roleRows),
    roleKey,
    email: user.email,
  };
}

export const LoginPage = ({ onLogin }: LoginPageProps): JSX.Element => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const dynamicLogo = useDynamicLogo();
  const [autoLoginId, setAutoLoginId] = useState<string | null>(null);
  const {
    list: quickLoginList,
    isLoading: quickLoginLoading,
    resetDefaults: seedQuickLoginDefaults,
    refetch: refetchQuickLoginList,
  } = useQuickLogin();
  const {
    enabled: quickLoginEnabled,
    isLoading: quickLoginEnabledLoading,
    error: quickLoginEnabledError,
  } = useQuickLoginEnabled();
  const hasConfiguredQuickLogin = quickLoginList.length > 0;
  // Show the card while the master toggle is in-flight too, so the user
  // sees a loading state instead of a silently-hidden card. Without
  // this, a slow API + browser without a cached cookie value lets the
  // page paint as "no Quick Login" even though the flag is ON server-side.
  const shouldShowQuickLoginCard =
    quickLoginEnabled || quickLoginEnabledLoading || !!quickLoginEnabledError;
  // Console diagnostics — surface the resolved state of both queries so
  // we can spot a 401 / network error / wrong proxy without leaning on
  // browser DevTools. Logs only when state changes.
  useEffect(() => {
    console.info("[LoginPage] quick-login state", {
      enabled: quickLoginEnabled,
      enabledLoading: quickLoginEnabledLoading,
      enabledError: quickLoginEnabledError?.message,
      listLength: quickLoginList.length,
      listLoading: quickLoginLoading,
    });
  }, [
    quickLoginEnabled,
    quickLoginEnabledLoading,
    quickLoginEnabledError,
    quickLoginList.length,
    quickLoginLoading,
  ]);
  // Track in-flight seed so the recovery CTA can show a spinner and not
  // double-fire if the user taps twice.
  const [seedingDefaults, setSeedingDefaults] = useState(false);
  // Self-heal: when the master flag is ON but the list comes back empty,
  // attempt a one-time backend seed automatically. Idempotent — backend
  // ON CONFLICT DO NOTHING — so a race with the management-page toggle
  // is harmless. Guarded by `seedingDefaults` so a slow API doesn't
  // re-fire the seed on every re-render.
  const autoSeededRef = React.useRef(false);
  useEffect(() => {
    if (
      quickLoginEnabled &&
      !quickLoginLoading &&
      quickLoginList.length === 0 &&
      !autoSeededRef.current &&
      !seedingDefaults
    ) {
      autoSeededRef.current = true;
      (async () => {
        try {
          setSeedingDefaults(true);
          await seedQuickLoginDefaults();
          refetchQuickLoginList();
        } catch (err) {
          console.warn("[LoginPage] auto-seed quick-login failed", err);
        } finally {
          setSeedingDefaults(false);
        }
      })();
    }
  }, [
    quickLoginEnabled,
    quickLoginLoading,
    quickLoginList.length,
    seedingDefaults,
    seedQuickLoginDefaults,
    refetchQuickLoginList,
  ]);

  // Quick Login expanded/collapsed — persisted across reloads via
  // localStorage so the user's preference sticks. Default expanded
  // when nothing is stored yet.
  const [quickExpanded, setQuickExpanded] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem("mts_quick_login_expanded"); // allowed: usePreference fast-paint cache (UI state)
      return v === null ? true : v === "1";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem( // allowed: usePreference fast-paint cache — UI state for quick-login expansion
        "mts_quick_login_expanded",
        quickExpanded ? "1" : "0",
      );
    } catch {
      // ignore — private mode etc.
    }
  }, [quickExpanded]);

  // Cache of /api/role-permissions rows so the Quick Login tiles can
  // display the human-readable role label (e.g. "ATECH Admin") instead
  // of the raw role id (e.g. "custom_macky_mob2fji6"). Best-effort —
  // if the fetch fails, getRoleDisplayName falls back to the id.
  const [rolePermRows, setRolePermRows] = useState<RolePermissionRow[]>([]);
  // Live profile images keyed by lower-cased email. Quick Login tiles
  // overlay this so a tile reflects the user's CURRENT photo (e.g.
  // after the admin updated it in /user-settings) instead of whatever
  // was captured at the time the tile was added.
  const [livePhotoByEmail, setLivePhotoByEmail] = useState<
    Record<string, string>
  >({});
  useEffect(() => {
    let cancelled = false;
    fetch("/api/role-permissions", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setRolePermRows(data);
      })
      .catch(() => {});
    fetch("/api/system-users", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (cancelled || !Array.isArray(rows)) return;
        const map: Record<string, string> = {};
        for (const u of rows) {
          const email = String(u?.email || "")
            .trim()
            .toLowerCase();
          const photo = String(u?.profileImage || u?.profile_image || "");
          if (email && photo) map[email] = photo;
        }
        setLivePhotoByEmail(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Quick-login tile click. The /api/quick-login/:email/auto-login endpoint
  // decrypts the stored credential server-side and returns the same JWT
  // envelope as /api/auth/login. If no password is set on the tile the
  // endpoint responds 404+NO_PASSWORD — fall back to email-prefill so the
  // user can type their password manually.
  const handleQuickPick = async (u: QuickLoginUser) => {
    if (!u.hasPassword) {
      setEmail(u.email);
      toast({
        title: "ກະລຸນາປ້ອນລະຫັດຜ່ານ",
        description:
          "ບໍ່ມີລະຫັດເຂົ້າລະບົບດ່ວນສຳລັບ tile ນີ້ — ໃຫ້ admin ຕັ້ງລະຫັດໃນໜ້າ Quick Login Management",
      });
      return;
    }
    setAutoLoginId(u.email);
    setIsLoading(true);
    try {
      const data = await quickLoginAutoSignIn(u.email);
      if (data.success && data.user) {
        clearPermissionCaches();
        const auth = await buildAuthUser({
          ...data.user,
          id:
            typeof data.user.id === "number" || typeof data.user.id === "string"
              ? data.user.id
              : undefined,
        });
        localStorage.setItem("mts_auth", JSON.stringify(auth)); // allowed: auth session state — must be local
        if (data.refresh_token) {
          try {
            localStorage.setItem("mts_refresh_token", data.refresh_token); // allowed: auth session state — must be local
          } catch {
            /* ignore */
          }
        }
        if (data.access_token) {
          scheduleProactiveRefresh(data.access_token);
        }
        markPostLoginRedirect();
        onLogin(auth);
        return;
      }
      throw new Error("Unexpected response");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      // Stored credential drifted (server already purged it). Prefill the
      // email and ask the user to log in manually.
      setEmail(u.email);
      toast({
        title: "ເຂົ້າລະບົບດ່ວນບໍ່ສຳເລັດ",
        description: msg.includes("STALE_PASSWORD")
          ? "ລະຫັດທີ່ບັນທຶກໃຊ້ບໍ່ໄດ້ແລ້ວ — ໃຫ້ admin ປັບປຸງ"
          : "ກະລຸນາລອງໃໝ່ ຫຼື ປ້ອນລະຫັດດ້ວຍຕົນເອງ",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setAutoLoginId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      toast({
        title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
        description: "ກະລຸນາປ້ອນອີເມວ ແລະ ລະຫັດຜ່ານ",
        variant: "destructive",
      });
      return;
    }
    setIsLoading(true);
    try {
      const trimmed = email.trim().toLowerCase();

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, password }),
        credentials: "include",
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          clearPermissionCaches();
          const auth = await buildAuthUser(data.user);
          localStorage.setItem("mts_auth", JSON.stringify(auth)); // allowed: auth session state — must be local
          if (data.refresh_token) {
            try {
              localStorage.setItem("mts_refresh_token", data.refresh_token); // allowed: auth session state — must be local
            } catch {
              /* ignore */
            }
          }
          if (data.access_token) {
            scheduleProactiveRefresh(data.access_token);
          }
          markPostLoginRedirect();
          onLogin(auth);
        } else {
          toast({
            title: "ເຂົ້າສູ່ລະບົບບໍ່ສຳເລັດ",
            description: "ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
            variant: "destructive",
          });
          setIsLoading(false);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "ເຂົ້າສູ່ລະບົບບໍ່ສຳເລັດ",
          description: err.error || "ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
          variant: "destructive",
        });
        setIsLoading(false);
      }
    } catch {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: "ກະລຸນາລອງໃໝ່ອີກຄັ້ງ",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0a0a1f] via-[#141235] to-[#1e1b4b] p-4">
      {/* ── Landing-clone background: soft orbs + a faint SHARP base grid
          (always visible at low opacity) + the connection-grid canvas that
          brightens the same 44px lattice around the cursor on hover. ── */}
      <div className="orb-float-a pointer-events-none absolute -left-[10%] -top-[10%] size-[420px] rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="orb-float-b pointer-events-none absolute -right-[8%] top-[10%] size-[380px] rounded-full bg-violet-600/25 blur-3xl" />
      <div className="orb-float-c pointer-events-none absolute bottom-[-20%] left-[30%] size-[420px] rounded-full bg-sky-500/15 blur-3xl" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: `url("data:image/svg+xml,${GRID_DIAMOND}"), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)`,
          backgroundSize: "44px 44px, 44px 44px, 44px 44px",
          backgroundPosition: "22px 22px, 0 0, 0 0",
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 z-0">
        <GridConstellation ambient={false} className="absolute inset-0 h-full w-full" />
      </div>
      <div className="relative z-10 w-full max-w-[960px] flex flex-col gap-4">
        {/* Main Login Card */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl p-8 sm:p-10 shadow-2xl max-w-[480px] w-full mx-auto">
          <div className="flex flex-col items-center mb-8">
            <div className="w-[72px] h-[72px] mb-4">
              <img
                src={dynamicLogo}
                alt="MTS Logo"
                className="w-full h-full rounded-2xl"
              />
            </div>
            <h1 className="font-bold text-[#202020] text-lg">
              Mineral Tracking System
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5">ລະບົບຕິດຕາມແຮ່ທາດ</p>
            <h2 className="font-bold text-[#202020] text-2xl mt-4">
              ເຂົ້າສູ່ລະບົບ
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="text-sm text-[#374151] mb-1.5 block">
                ອີເມວ/ເບີໂທລະສັບ
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ກະລຸນາປ້ອນອີເມວ/ເບີໂທລະສັບ"
                className="w-full h-11 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] placeholder:text-[#94a3b8] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-colors"
                data-testid="input-email"
              />
            </div>
            <div>
              <label className="text-sm text-[#374151] mb-1.5 block">
                ລະຫັດຜ່ານ
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="ກະລຸນາປ້ອນລະຫັດຜ່ານ"
                  className="w-full h-11 px-4 pr-11 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] placeholder:text-[#94a3b8] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-colors"
                  data-testid="input-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#64748b] transition-colors"
                  data-testid="button-toggle-password"
                >
                  {showPassword ? (
                    <EyeOffIcon className="w-5 h-5" />
                  ) : (
                    <EyeIcon className="w-5 h-5" />
                  )}
                </button>
              </div>
              <div className="flex justify-end mt-1">
                <button
                  type="button"
                  onClick={() =>
                    toast({
                      title: "ຕິດຕໍ່ຜູ້ດູແລລະບົບ",
                      description: "ກະລຸນາຕິດຕໍ່ Admin ເພື່ອຣີເຊັດລະຫັດຜ່ານ",
                    })
                  }
                  className="text-xs text-[#4f46e5] hover:text-[#4338ca] hover:underline"
                  data-testid="button-forgot-password"
                >
                  ລຶມລະຫັດຜ່ານ ?
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 mt-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg font-bold text-base"
              data-testid="button-login"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <LogInIcon className="w-5 h-5 mr-2" />
                  ເຂົ້າສູ່ລະບົບ
                </>
              )}
            </Button>
          </form>
          <p className="text-xs text-[#94a3b8] text-center mt-6">
            Version 1.0.0
          </p>
        </div>

        {/* Quick Login Card — header is a clickable expand/collapse
            button. Body (tiles) shown only when `quickExpanded`.
            Card visibility: shown when the master flag is ON, while
            the flag is still loading, or when the fetch errored (so
            the user can see what went wrong instead of a missing
            section). The body adapts via the loading / error / empty
            CTA branches inside. */}
        {shouldShowQuickLoginCard && (
        <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 overflow-hidden w-full max-w-[480px] mx-auto">
          <button
            type="button"
            onClick={() => setQuickExpanded((v) => !v)}
            aria-expanded={quickExpanded}
            className="w-full flex items-center justify-between gap-2 px-5 py-4 hover:bg-white/5 transition-colors"
          >
            <span className="flex items-center gap-2">
              <ZapIcon className="w-4 h-4 text-yellow-300" />
              <span className="text-sm font-semibold text-white">
                ເຂົ້າລະບົບດ່ວນ
              </span>
              {hasConfiguredQuickLogin && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-white/80 font-medium tabular-nums">
                  {quickLoginList.length}
                </span>
              )}
            </span>
            <ChevronDownIcon
              className={`w-4 h-4 text-white/70 transition-transform duration-200 ${
                quickExpanded ? "rotate-180" : ""
              }`}
            />
          </button>

          {quickExpanded && (
            <div className="px-5 pb-5">
              {quickLoginEnabledError ? (
                <div className="rounded-xl border border-amber-300/40 bg-amber-500/10 px-4 py-4 text-left">
                  <p className="text-sm font-semibold text-amber-100">
                    Quick Login API ບໍ່ສາມາດເຂົ້າເຖິງໄດ້
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-100/80 font-mono break-all">
                    {quickLoginEnabledError.message}
                  </p>
                  <p className="mt-2 text-[11px] text-amber-100/60">
                    ກວດເບິ່ງ API server (port 5001) ແລະ proxy ໃນ vite.config
                    ວ່າເຮັດວຽກຢູ່ບໍ່
                  </p>
                </div>
              ) : quickLoginEnabledLoading ? (
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-white inline-flex items-center gap-2 justify-center">
                    <span className="w-3.5 h-3.5 border-[2px] border-white/30 border-t-white rounded-full animate-spin" />
                    ກຳລັງກວດສະຖານະ Quick Login...
                  </p>
                </div>
              ) : !quickLoginEnabled ? (
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-white">
                    Quick Login ປິດຢູ່
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/60">
                    ໃຫ້ admin ເປີດໃນໜ້າ /quick-login-management
                  </p>
                </div>
              ) : hasConfiguredQuickLogin ? (
                <div className="flex flex-col gap-2">
                  {quickLoginList.map((u, idx) => (
                    <button
                      key={u.email}
                      onClick={() => {
                        void handleQuickPick(u);
                      }}
                      disabled={!!autoLoginId || isLoading}
                      className="group relative w-full flex flex-row items-center gap-3 p-3 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 active:scale-[0.99] transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                      data-testid={`quick-login-${idx}`}
                    >
                      <div className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg shrink-0 overflow-hidden bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] transition-transform group-hover:scale-105 ring-2 ring-white/20">
                        {(() => {
                          const livePhoto =
                            livePhotoByEmail[(u.email || "").toLowerCase()];
                          const photo = livePhoto || u.profileImage;
                          return photo ? (
                            <img
                              src={photo}
                              alt={u.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-white text-lg font-bold">
                              {(u.name || u.email).charAt(0).toUpperCase()}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex-1 min-w-0 text-left flex flex-col gap-0.5">
                        <p className="text-[13px] font-semibold text-white leading-tight line-clamp-1">
                          {u.name || u.email}
                        </p>
                        <p className="text-[11px] text-white/60 leading-tight line-clamp-1 break-all">
                          {u.email}
                        </p>
                        {!u.hasPassword && (
                          <span className="mt-0.5 self-start inline-flex items-center gap-0.5 text-[9px] font-semibold text-amber-200 bg-amber-500/20 border border-amber-300/30 rounded-full px-1.5 py-0.5">
                            ຕັ້ງລະຫັດ
                          </span>
                        )}
                      </div>
                      <div className="shrink-0 max-w-[45%] text-[10px] font-semibold px-2.5 py-1 rounded-full bg-white/20 text-white line-clamp-1">
                        {u.roleDisplayLao ||
                          u.roleDisplayEn ||
                          getRoleDisplayName(u.role, rolePermRows)}
                      </div>
                    </button>
                  ))}
                </div>
              ) : quickLoginLoading || seedingDefaults ? (
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-white inline-flex items-center gap-2 justify-center">
                    <span className="w-3.5 h-3.5 border-[2px] border-white/30 border-t-white rounded-full animate-spin" />
                    {seedingDefaults
                      ? "ກຳລັງໂຫຼດຄ່າເລີ່ມຕົ້ນ..."
                      : "ກຳລັງໂຫຼດ Quick Login..."}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-white">
                    ຍັງບໍ່ມີ Quick Login
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/60">
                    ກົດປຸ່ມລຸ່ມເພື່ອໂຫຼດຄ່າເລີ່ມຕົ້ນ
                    ຫຼື ໄປໜ້າຈັດການ Quick Login ເພື່ອເພີ່ມເອງ
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      if (seedingDefaults) return;
                      try {
                        setSeedingDefaults(true);
                        await seedQuickLoginDefaults();
                        refetchQuickLoginList();
                        toast({
                          variant: "success",
                          title: "ໂຫຼດຄ່າເລີ່ມຕົ້ນສຳເລັດ",
                        });
                      } catch (err: any) {
                        toast({
                          variant: "destructive",
                          title: "ໂຫຼດບໍ່ສຳເລັດ",
                          description: err?.message || String(err),
                        });
                      } finally {
                        setSeedingDefaults(false);
                      }
                    }}
                    disabled={seedingDefaults}
                    className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors disabled:opacity-60"
                  >
                    <ZapIcon className="w-3.5 h-3.5 text-yellow-300" />
                    ໂຫຼດຄ່າເລີ່ມຕົ້ນ Quick Login
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        )}
      </div>

    </div>
  );
};
