import React, { useEffect, useState } from "react";
import {
  EyeIcon,
  EyeOffIcon,
  LogInIcon,
  ZapIcon,
  KeyRoundIcon,
  XIcon,
  ChevronDownIcon,
} from "lucide-react";
import { useQuickLogin, type QuickLoginUser } from "@admin/lib/useQuickLogin";
import { Button } from "@admin/components/ui/button";
import { useToast } from "@admin/hooks/use-toast";
import { useDynamicLogo } from "@admin/lib/useDynamicLogo";
import { saveRolePermissionsCache, ROLE_LABEL_TO_ID } from "@admin/lib/moduleConfig";
import { readPortalAuthToken } from "@admin/lib/authFetch";

const POST_LOGIN_REDIRECT_KEY = "mts_post_login_redirect";

function clearPermissionCaches() {
  localStorage.removeItem("mts_gov_menu_access");
  localStorage.removeItem("mts_role_permissions_cache");
  localStorage.removeItem("mts_user_permissions_cache");
  localStorage.removeItem("mts_module_config");
  localStorage.removeItem("mts_menu_config");
  localStorage.removeItem("mts_config_sync_ts");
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

type BackendLoginUser = {
  id?: string | number | null;
  name?: string | null;
  role?: string | null;
  email?: string | null;
  companyId?: string | number | null;
  companyName?: string | null;
  tin?: string | null;
  companyTin?: string | null;
};

type LoginPayload = {
  success?: boolean;
  user?: BackendLoginUser;
  access_token?: string;
  accessToken?: string;
  token?: string;
  refresh_token?: string;
  refreshToken?: string;
};

type AuthUser = {
  id?: string;
  name: string;
  role: string;
  roleKey: string;
  email: string;
  token?: string;
  companyId?: number | null;
  companyName?: string | null;
  tin?: string | null;
  companyTin?: string | null;
};

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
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
  // Known alias/label → canonical id BEFORE matching the fetched rows —
  // same order as resolveRoleKey in @admin/lib/moduleConfig. The rows can
  // contain a placeholder role literally named "company" (all
  // canView:false), and matching it here used to mint sessions whose
  // roleKey pointed at that dead row, locking every company menu.
  const mapped = ROLE_LABEL_TO_ID[normalized];
  if (mapped) return mapped;
  const row = findRoleRow(normalized, roleRows);
  if (row?.roleName) return row.roleName;
  return normalized;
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

function readLoginToken(payload: LoginPayload): string {
  return (
    payload.access_token ||
    payload.accessToken ||
    payload.token ||
    ""
  ).trim();
}

function persistRawAuthTokens(payload: LoginPayload): string {
  const token = readLoginToken(payload);
  const refresh = (payload.refresh_token || payload.refreshToken || "").trim();
  if (token) localStorage.setItem("auth_token", token);
  if (refresh) localStorage.setItem("refresh_token", refresh);
  return token;
}

function normalizeCompanyId(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function persistLoginSession(payload: LoginPayload, auth: AuthUser): AuthUser {
  const token = persistRawAuthTokens(payload);
  const user = payload.user ?? {};
  const session: AuthUser = {
    ...auth,
    id: user.id != null ? String(user.id) : auth.id,
    token: token || auth.token,
    companyId: normalizeCompanyId(user.companyId),
    companyName: user.companyName || auth.companyName || null,
    tin: user.tin || user.companyTin || auth.tin || null,
    companyTin: user.companyTin || user.tin || auth.companyTin || null,
  };
  localStorage.setItem("mts_auth", JSON.stringify(session));
  return session;
}

async function buildAuthUser(user: BackendLoginUser): Promise<AuthUser> {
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

  const rawRole = user.role || "";
  const roleKey = resolveRoleId(rawRole, roleRows);
  return {
    id: user.id != null ? String(user.id) : undefined,
    name: user.name || user.email || "",
    role: getRoleDisplayName(rawRole, roleRows),
    roleKey,
    email: user.email || "",
    companyId: normalizeCompanyId(user.companyId),
    companyName: user.companyName || null,
    tin: user.tin || user.companyTin || null,
    companyTin: user.companyTin || user.tin || null,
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
  const { list: quickLoginList } = useQuickLogin();
  const hasConfiguredQuickLogin = quickLoginList.length > 0;
  const [pinUser, setPinUser] = useState<QuickLoginUser | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Quick Login expanded/collapsed — persisted across reloads via
  // localStorage so the user's preference sticks. Default expanded
  // when nothing is stored yet.
  const [quickExpanded, setQuickExpanded] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem("mts_quick_login_expanded");
      return v === null ? true : v === "1";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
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
    if (!readPortalAuthToken()) {
      return () => {
        cancelled = true;
      };
    }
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

  // Auto-login helper used by quick-login tiles. If the stored entry has a
  // password, POST it to /api/auth/login and complete the flow. Otherwise
  // fall back to email-autofill so the user types their password manually.
  const performQuickLogin = async (u: QuickLoginUser) => {
    if (!u.password) {
      setEmail(u.email);
      toast({
        title: "ກະລຸນາປ້ອນລະຫັດຜ່ານ",
        description: u.email,
      });
      return;
    }
    setAutoLoginId(u.email);
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: u.email, password: u.password }),
      });
      if (res.ok) {
        const data = (await res.json()) as LoginPayload;
        if (data.success && data.user) {
          clearPermissionCaches();
          persistRawAuthTokens(data);
          const auth = await buildAuthUser(data.user);
          const session = persistLoginSession(data, auth);
          // Default to LIGHT mode on login (no auto/OS-following). Users can
          // still toggle dark manually afterwards (persisted under mts_theme).
          try {
            localStorage.setItem("mts_theme", "light");
            document.documentElement.classList.remove("dark");
          } catch (err) {
            console.warn("[Ignored Error]", err);
          }
          markPostLoginRedirect();
          onLogin(session);
          return;
        }
      }
      // Stored password no longer works — likely changed server-side.
      // Surface a clear error and let the user re-enter manually.
      setEmail(u.email);
      toast({
        title: "ລະຫັດຜ່ານທີ່ບັນທຶກໄວ້ໃຊ້ບໍ່ໄດ້",
        description: "ກະລຸນາປ້ອນລະຫັດຜ່ານໃໝ່ ແລະ ປັບປຸງ Quick Login",
        variant: "destructive",
      });
    } catch {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: "ກະລຸນາລອງໃໝ່ອີກຄັ້ງ",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setAutoLoginId(null);
    }
  };

  const handleQuickPick = (u: QuickLoginUser) => {
    if (u.pin) {
      setPinUser(u);
      setPinInput("");
      setPinError(null);
    } else {
      void performQuickLogin(u);
    }
  };

  const handlePinSubmit = () => {
    if (!pinUser) return;
    if (pinInput !== pinUser.pin) {
      setPinError("PIN ບໍ່ຖືກຕ້ອງ");
      return;
    }
    const u = pinUser;
    setPinUser(null);
    setPinInput("");
    setPinError(null);
    void performQuickLogin(u);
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
      });

      if (res.ok) {
        const data = (await res.json()) as LoginPayload;
        if (data.success && data.user) {
          clearPermissionCaches();
          persistRawAuthTokens(data);
          const auth = await buildAuthUser(data.user);
          const session = persistLoginSession(data, auth);
          // Default to LIGHT mode on login (no auto/OS-following). Users can
          // still toggle dark manually afterwards (persisted under mts_theme).
          try {
            localStorage.setItem("mts_theme", "light");
            document.documentElement.classList.remove("dark");
          } catch (err) {
            console.warn("[Ignored Error]", err);
          }
          markPostLoginRedirect();
          onLogin(session);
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1e1b4b] via-[#272463] to-[#312e81] p-4">
      <div className="w-full max-w-[960px] flex flex-col gap-4">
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
                className="w-full h-11 px-4 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] placeholder:text-[#94a3b8] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-colors"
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
                  className="w-full h-11 px-4 pr-11 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] placeholder:text-[#94a3b8] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-colors"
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
            button. Body (tiles) shown only when `quickExpanded`. */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 overflow-hidden">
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
              {hasConfiguredQuickLogin ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {quickLoginList.map((u, idx) => (
                    <button
                      key={u.email}
                      onClick={() => handleQuickPick(u)}
                      disabled={!!autoLoginId || isLoading}
                      className="group relative flex flex-col items-center gap-2 p-4 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 active:scale-95 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                      data-testid={`quick-login-${idx}`}
                    >
                      {u.pin && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 text-[9px] font-semibold text-yellow-200 bg-yellow-500/20 border border-yellow-300/30 rounded-full px-1.5 py-0.5">
                          <KeyRoundIcon className="w-2.5 h-2.5" />
                          PIN
                        </span>
                      )}
                      <div className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg shrink-0 overflow-hidden bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] transition-transform group-hover:scale-105 ring-2 ring-white/20">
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
                      <div className="text-center w-full flex flex-col items-center gap-0.5">
                        <p className="text-[12px] font-semibold text-white leading-tight line-clamp-1">
                          {u.name || u.email}
                        </p>
                        <p className="text-[10px] text-white/60 leading-tight line-clamp-1 break-all">
                          {u.email}
                        </p>
                        <div className="text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block mt-1 bg-white/20 text-white line-clamp-1">
                          {getRoleDisplayName(u.role, rolePermRows)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-white">
                    ຍັງບໍ່ມີ Quick Login
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/60">
                    ເພີ່ມຜູ້ໃຊ້ຈາກໜ້າຈັດການ Quick Login ແລ້ວລາຍການຈະສະແດງທີ່ນີ້
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {pinUser && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-[9998]"
            onClick={() => setPinUser(null)}
          />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] bg-white rounded-2xl w-[92vw] max-w-[380px] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <KeyRoundIcon className="w-5 h-5 text-[#4f46e5]" />
                <h3 className="text-[16px] font-bold text-[#1e293b]">
                  ປ້ອນ PIN
                </h3>
              </div>
              <button
                onClick={() => setPinUser(null)}
                className="text-[#94a3b8] hover:text-[#64748b] p-1 rounded-lg"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center gap-3 mb-4 p-3 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shrink-0">
                {pinUser.profileImage ? (
                  <img
                    src={pinUser.profileImage}
                    alt={pinUser.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-white text-sm font-bold">
                    {pinUser.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#1e293b] truncate">
                  {pinUser.name}
                </p>
                <p className="text-[11px] text-[#64748b] truncate">
                  {pinUser.email}
                </p>
              </div>
            </div>
            <input
              type="password"
              autoFocus
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6));
                setPinError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handlePinSubmit();
              }}
              placeholder="••••"
              className="w-full h-12 px-4 rounded-xl border border-[#e2e8f0] bg-white text-center text-lg font-mono tracking-[0.4em] text-[#1e293b] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
              data-testid="input-quick-login-pin"
            />
            {pinError && (
              <p className="text-[12px] text-[#dc2626] mt-2">{pinError}</p>
            )}
            <div className="flex gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => setPinUser(null)}
                className="flex-1 h-10 rounded-xl"
              >
                ຍົກເລີກ
              </Button>
              <Button
                onClick={handlePinSubmit}
                disabled={pinInput.length < 4}
                className="flex-1 h-10 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl"
                data-testid="btn-pin-confirm"
              >
                ຢືນຢັນ
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
