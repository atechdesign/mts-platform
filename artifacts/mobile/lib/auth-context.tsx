import React, { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  apiRequest,
  clearStoredTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  setStoredTokens,
  queryClient,
  HttpError,
} from "./query-client";
import { onSessionExpired } from "./auth-events";
import { loginOneSignal, logoutOneSignal } from "./onesignal";

export type UserRole = "superadmin" | "admin" | "citizen" | "company" | "designer" | "officer" | "operator" | "minister";

export type OfficerDepartment = "building_control" | "water_authority" | "waste_management" | "road_dept" | "urban_planning" | "finance" | "transport";

export type WorkflowPosition = "doc_receiver" | "dept_head" | "technician" | "deputy_dept_head" | "director";

export interface User {
  id: string;
  phone?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role: UserRole;
  backendRole?: string;
  roleDisplayLao?: string;
  roleDisplayEn?: string;
  category?: string;
  companyName?: string;
  companyId?: number | string;
  department?: OfficerDepartment | string;
  workflowPosition?: WorkflowPosition;
  address?: string;
  profileImage?: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  signIn: (identifier: string, password: string, mode: "phone" | "email") => Promise<{ success: boolean; error?: string }>;
  signUp: (data: { phone?: string; email?: string; firstName: string; lastName: string; password: string; role?: UserRole; companyName?: string; serviceType?: string; licenseNumber?: string }) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  updateUser: (updates: Partial<Pick<User, "firstName" | "lastName" | "phone" | "email" | "address" | "profileImage">>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const CURRENT_USER_KEY = "public_work_current_user";
const LAST_USER_KEY = "public_work_last_user";

type ApiUser = {
  id: number | string;
  name?: string;
  email?: string;
  phone?: string | null;
  role?: string;
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
  department?: string | null;
  category?: string | null;
  companyName?: string | null;
  companyId?: number | string | null;
  profile_image?: string | null;
  profileImage?: string | null;
  status?: string;
};

function splitName(name?: string): { firstName?: string; lastName?: string } {
  if (!name) return {};
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { firstName: parts[0] };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

// Map mts-api-v3 canonical role strings to mts-app-v3 UserRole union.
// API uses snake_case (e.g. super_admin, company_user). App uses condensed
// forms (superadmin, company). Granular API roles (minister, director_general,
// tax_director, ...) all collapse to "officer" for routing — refine later
// if per-role screens are introduced.
function normalizeRole(apiRole?: string): UserRole {
  if (!apiRole) return "citizen";
  const r = String(apiRole).toLowerCase().trim();
  const direct: Record<string, UserRole> = {
    super_admin: "superadmin",
    superadmin: "superadmin",
    admin: "admin",
    company_user: "company",
    company: "company",
    applicant: "citizen",
    citizen: "citizen",
    designer: "designer",
    operator: "operator",
    checkpoint_officer: "operator",
    officer: "officer",
    minister: "minister",
  };
  if (direct[r]) return direct[r];
  // Any other government/approver role → treat as officer for navigation.
  const approverRoles = [
    "vice_minister", "director_general", "deputy_director", "section_head",
    "technical_analyst", "import_export_head", "tax_director",
    "asset_director", "geology_director", "gov",
  ];
  if (approverRoles.includes(r)) return "officer";
  return (r as UserRole) || "citizen";
}

function apiUserToUser(u: ApiUser): User {
  const { firstName, lastName } = splitName(u.name);
  const backendRole = String(u.role ?? "").trim() || undefined;
  return {
    id: String(u.id),
    email: u.email,
    phone: u.phone ?? undefined,
    firstName,
    lastName,
    role: normalizeRole(u.role),
    backendRole,
    roleDisplayLao: u.roleDisplayLao ?? undefined,
    roleDisplayEn: u.roleDisplayEn ?? undefined,
    category: u.category ?? undefined,
    companyName: u.companyName ?? undefined,
    companyId: u.companyId ?? undefined,
    department: u.department || undefined,
    profileImage: u.profile_image ?? u.profileImage ?? undefined,
  };
}

async function readCachedUser(): Promise<User | null> {
  try {
    const cached = await AsyncStorage.getItem(CURRENT_USER_KEY);
    if (!cached) return null;
    const parsed = JSON.parse(cached) as User;
    return parsed?.id ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    boot();
  }, []);

  // Keep a ref to the latest `signOut` so the once-subscribed session-expired
  // listener always calls the current closure (it captures `user`) without
  // re-subscribing on every render.
  const signOutRef = useRef<() => Promise<void>>(async () => {});

  // Bridge from the non-React data layer: query-client.ts emits a session-
  // expired event after a 401 + failed token refresh. Run the existing
  // sign-out path so `user` becomes null and useProtectedRoute() redirects to
  // login. Idempotent — skip when already signed out so re-emits are no-ops.
  useEffect(() => {
    const unsubscribe = onSessionExpired(() => {
      if (user) signOutRef.current();
    });
    return unsubscribe;
  }, [user]);

  async function boot() {
    try {
      const cachedUser = await readCachedUser();
      const token = await getStoredAccessToken();
      if (!token) {
        // Fallback: cached user from previous session (offline open) — purely cosmetic;
        // first protected call will 401 and trigger sign-in if token is missing.
        if (cachedUser) setUser(cachedUser);
        return;
      }

      // Validate token by fetching /auth/me
      try {
        const res = await apiRequest("GET", "/api/auth/me");
        const json = await res.json();
        const apiUser: ApiUser = json?.data ?? json?.user ?? json;
        if (apiUser?.id) {
          const u = apiUserToUser(apiUser);
          setUser(u);
          await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(u));
          loginOneSignal(u.id, { role: u.role });
        } else {
          await clearStoredTokens();
          await AsyncStorage.removeItem(CURRENT_USER_KEY);
        }
      } catch (e) {
        // Auth failures mean the session is genuinely invalid. Network/server
        // failures should not delete a still-valid token; keep the cached user
        // so the app can recover when connectivity returns.
        if (e instanceof HttpError && e.status >= 400 && e.status < 500) {
          await clearStoredTokens();
          await AsyncStorage.removeItem(CURRENT_USER_KEY);
          return;
        }
        if (cachedUser) {
          setUser(cachedUser);
          loginOneSignal(cachedUser.id, { role: cachedUser.role });
        }
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function signIn(identifier: string, password: string, _mode: "phone" | "email") {
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      return { success: false, error: "fill_all" };
    }
    // mts-api routes by '@' presence: identifier with '@' → email lookup,
    // otherwise → phone lookup. The mode arg is informational only.
    try {
      const res = await apiRequest("POST", "/api/auth/login", {
        email: trimmed,
        password,
      });
      const data = await res.json() as {
        success?: boolean;
        user?: ApiUser;
        access_token?: string;
        refresh_token?: string;
      };
      if (!data.access_token || !data.user) {
        return { success: false, error: "invalid_credentials" };
      }
      await setStoredTokens(data.access_token, data.refresh_token);
      const u = apiUserToUser(data.user);
      setUser(u);
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(u));
      loginOneSignal(u.id, { role: u.role });
      return { success: true };
    } catch (e: unknown) {
      if (e instanceof HttpError) {
        if (e.status === 401) return { success: false, error: "invalid_credentials" };
        if (e.status === 404) return { success: false, error: "not_found" };
      }
      return { success: false, error: "network_error" };
    }
  }

  async function signUp(data: { phone?: string; email?: string; firstName: string; lastName: string; password: string; role?: UserRole; companyName?: string; serviceType?: string; licenseNumber?: string }) {
    const firstName = data.firstName.trim();
    const lastName = data.lastName.trim();
    const email = data.email?.trim();
    const phone = data.phone?.trim();
    if (!firstName || !data.password || (!email && !phone)) {
      return { success: false, error: "fill_all" };
    }
    if (data.password.length < 8) {
      return { success: false, error: "password_length" };
    }
    // Public roles only — admin/officer/minister/superadmin are 403 server-side.
    const role: UserRole = data.role && ["citizen", "company", "designer", "operator"].includes(data.role)
      ? data.role
      : "citizen";

    try {
      const res = await apiRequest("POST", "/api/auth/register", {
        firstName,
        lastName,
        email,
        phone,
        password: data.password,
        role,
        companyName: data.companyName,
        serviceType: data.serviceType,
        licenseNumber: data.licenseNumber,
      });
      const body = await res.json() as { success?: boolean; user?: ApiUser; pending_approval?: boolean };
      if (!body.success || !body.user) {
        return { success: false, error: "network_error" };
      }
      // Citizen → auto-login (server returns approved). Pending roles (company/designer/operator)
      // do NOT auto-login; user must wait for admin approval before signIn works.
      if (!body.pending_approval) {
        const login = await signIn(email || phone || "", data.password, email ? "email" : "phone");
        if (!login.success) {
          // Account created but auto-login failed — caller will still see success.
        }
      }
      return { success: true };
    } catch (e: unknown) {
      if (e instanceof HttpError) {
        if (e.status === 409) return { success: false, error: "account_exists" };
        if (e.status === 400) return { success: false, error: "fill_all" };
        if (e.status === 403) return { success: false, error: "registration_disabled" };
      }
      return { success: false, error: "network_error" };
    }
  }

  async function signOut() {
    if (user) {
      const lastUser = {
        phone: user.phone,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        mode: user.email && !user.phone ? ("email" as const) : ("phone" as const),
        pinEnabled: false,
      };
      try {
        const pinKey = `public_work_pin_${user.phone || user.email}`;
        const pinData = await AsyncStorage.getItem(pinKey);
        if (pinData) lastUser.pinEnabled = !!JSON.parse(pinData).enabled;
      } catch {}
      await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(lastUser));
    }

    // Unbind this device from the user in OneSignal so the next person who logs
    // in on this device isn't targeted with the previous user's pushes.
    logoutOneSignal();

    const refresh = await getStoredRefreshToken();
    try {
      await apiRequest("POST", "/api/auth/logout", refresh ? { refresh_token: refresh } : {});
    } catch {
      // ignore — clearing client state below is sufficient
    }

    await clearStoredTokens();
    await AsyncStorage.removeItem(CURRENT_USER_KEY);
    queryClient.clear();
    setUser(null);
  }

  async function updateUser(updates: Partial<Pick<User, "firstName" | "lastName" | "phone" | "email" | "address" | "profileImage">>) {
    if (!user) return;
    const merged = { ...user, ...updates };
    setUser(merged);
    await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(merged));

    try {
      await apiRequest("PATCH", "/api/auth/me", updates);
    } catch {
      // Server rejected or offline — local state already updated optimistically.
      // Next /auth/me on boot will reconcile.
    }
  }

  // Keep the session-expired listener pointed at the current sign-out closure.
  signOutRef.current = signOut;

  const value = useMemo(
    () => ({ user, isLoading, signIn, signUp, signOut, updateUser }),
    [user, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
