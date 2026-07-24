/**
 * useQuickLogin — DB-backed Quick-Login user list.
 * ───────────────────────────────────────────────────────────────────────────
 * Every piece of state lives in the API:
 *   • Tile metadata + sort order in `quick_login_users` (managed via
 *     /quick-login-management).
 *   • Auto-login password is encrypted at-rest on the same row
 *     (`password_encrypted`) and never leaves the server in plaintext.
 *     The list endpoint exposes only `hasPassword: boolean`.
 *
 * To sign in via a tile, the /login page POSTs to
 * `/api/quick-login/:email/auto-login` — the server decrypts the credential,
 * verifies it still matches the user account, then issues the same JWT +
 * `mts_jwt` cookie that `/api/auth/login` does.
 *
 * Master on/off switch is in `system_config`.
 */
import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface QuickLoginUser {
  id: number | string;
  email: string;
  name: string;
  role: string;
  profileImage?: string | null;
  hasPassword: boolean;
  sortOrder: number;
  // Eager-joined from role_permissions on the API side so the
  // unauthenticated /login page can render a human label without
  // hitting the auth-gated /api/role-permissions endpoint.
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
}

const LIST_QUERY_KEY = ["/api/quick-login"] as const;
const ENABLED_QUERY_KEY = ["/api/quick-login-enabled"] as const;

/** Quick Login is toggled independently per client app. */
export type QuickLoginApp = "admin" | "portal" | "mobile";

interface QuickLoginRow {
  id: number;
  email: string;
  name: string;
  role: string;
  profileImage: string | null;
  hasPassword: boolean;
  sortOrder: number;
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
}

function normalizeEmail(value: string | number): string {
  return String(value).trim().toLowerCase();
}

/* ─── Imperative helpers (used outside React, e.g. event handlers) ───────── */

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function readQuickLoginList(): Promise<QuickLoginUser[]> {
  try {
    const rows = await fetchJson<QuickLoginRow[]>("/api/quick-login");
    return rows.map(toUser);
  } catch {
    return [];
  }
}

function toUser(r: QuickLoginRow): QuickLoginUser {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role,
    profileImage: r.profileImage ?? null,
    hasPassword: Boolean(r.hasPassword),
    sortOrder: r.sortOrder,
    roleDisplayLao: r.roleDisplayLao ?? null,
    roleDisplayEn: r.roleDisplayEn ?? null,
  };
}

export async function isInQuickLogin(emailOrId: string | number): Promise<boolean> {
  const list = await readQuickLoginList();
  const target = normalizeEmail(emailOrId);
  return list.some(
    (u) => normalizeEmail(u.email) === target || String(u.id) === String(emailOrId),
  );
}

export async function readQuickLoginEnabled(): Promise<boolean> {
  try {
    const data = await fetchJson<{ enabled: boolean }>("/api/quick-login-enabled");
    return Boolean(data.enabled);
  } catch {
    return true;
  }
}

/**
 * Server-side auto-login for a Quick-Login tile. The plaintext password is
 * decrypted and verified entirely inside the API process; this call returns
 * the same `{ success, user, access_token, refresh_token }` envelope as
 * /api/auth/login and sets the mts_jwt cookie.
 */
export interface QuickLoginAutoSignInResult {
  success: boolean;
  user: {
    id?: string | number;
    email: string;
    name: string;
    role: string;
    [key: string]: unknown;
  };
  access_token?: string;
  refresh_token?: string;
}

export async function quickLoginAutoSignIn(
  email: string,
  app: QuickLoginApp = "admin",
): Promise<QuickLoginAutoSignInResult> {
  return fetchJson<QuickLoginAutoSignInResult>(
    `/api/quick-login/${encodeURIComponent(normalizeEmail(email))}/auto-login`,
    { method: "POST", body: JSON.stringify({ app }) },
  );
}

/* ─── React hook ─────────────────────────────────────────────────────────── */

interface AddArgs {
  id?: number | string;
  email: string;
  name: string;
  role: string;
  profileImage?: string | null;
}

interface UseQuickLoginReturn {
  list: QuickLoginUser[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
  resetDefaults: () => Promise<{ inserted: number }>;
  /**
   * Add a tile. Returns a Promise so callers can await the round-trip and
   * report errors — fire-and-forget was hiding failures behind an
   * optimistic success toast.
   */
  add: (user: AddArgs) => Promise<QuickLoginUser>;
  remove: (emailOrId: string | number) => Promise<void>;
  setPassword: (emailOrId: string | number, password: string | undefined) => Promise<void>;
  isMember: (emailOrId: string | number) => boolean;
  /** Returns a Promise so callers can report API errors. */
  moveUp: (emailOrId: string | number) => Promise<void>;
  /** Returns a Promise so callers can report API errors. */
  moveDown: (emailOrId: string | number) => Promise<void>;
}

export function useQuickLogin(
  app: QuickLoginApp = "admin",
): UseQuickLoginReturn {
  const qc = useQueryClient();
  const listKey = [...LIST_QUERY_KEY, app] as const;
  const appQ = `?app=${encodeURIComponent(app)}`;

  const {
    data: rawList = [],
    isLoading,
    error,
    refetch: refetchQuery,
  } = useQuery<QuickLoginRow[]>({
    queryKey: listKey,
    queryFn: () => fetchJson<QuickLoginRow[]>(`/api/quick-login${appQ}`),
    // Always refetch on mount so the /login page picks up tiles added
    // from /quick-login-management in the same or another tab. Previously
    // the 30s staleTime caused the login page to render an empty/stale
    // list right after an admin enabled or seeded users.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const list = useMemo<QuickLoginUser[]>(
    () => rawList.map(toUser),
    [rawList],
  );

  const invalidate = useCallback(() => {
    qc.invalidateQueries({ queryKey: listKey });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, app]);

  const addMutation = useMutation({
    mutationFn: async (user: AddArgs) => {
      return fetchJson<QuickLoginRow>("/api/quick-login", {
        method: "POST",
        body: JSON.stringify({
          app,
          email: user.email,
          name: user.name,
          role: user.role,
          profileImage: user.profileImage ?? null,
        }),
      });
    },
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: async (emailOrId: string | number) => {
      const target = list.find(
        (u) =>
          normalizeEmail(u.email) === normalizeEmail(emailOrId) ||
          String(u.id) === String(emailOrId),
      );
      const email = target ? target.email : String(emailOrId);
      const res = await fetch(
        `/api/quick-login/${encodeURIComponent(normalizeEmail(email))}${appQ}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        let detail = body;
        try {
          const j = JSON.parse(body);
          detail = j.error || j.detail || body;
        } catch {
          // body wasn't JSON — keep raw text
        }
        throw new Error(`${res.status} ${detail || res.statusText}`);
      }
    },
    onSuccess: invalidate,
  });

  const setPasswordMutation = useMutation({
    mutationFn: async (args: { emailOrId: string | number; password: string | undefined }) => {
      const target = list.find(
        (u) =>
          normalizeEmail(u.email) === normalizeEmail(args.emailOrId) ||
          String(u.id) === String(args.emailOrId),
      );
      const email = target ? target.email : String(args.emailOrId);
      return fetchJson<QuickLoginRow>(
        `/api/quick-login/${encodeURIComponent(normalizeEmail(email))}/password`,
        {
          method: "PUT",
          body: JSON.stringify({ app, password: args.password ?? null }),
        },
      );
    },
    onSuccess: invalidate,
  });

  const resetDefaultsMutation = useMutation({
    mutationFn: async () => {
      return fetchJson<{ success: boolean; inserted: number; list: QuickLoginRow[] }>(
        "/api/quick-login/reset-defaults",
        { method: "POST", body: JSON.stringify({ app }) },
      );
    },
    onSuccess: invalidate,
  });

  const moveMutation = useMutation({
    mutationFn: async (args: { emailOrId: string | number; direction: -1 | 1 }) => {
      const target = list.find(
        (u) =>
          normalizeEmail(u.email) === normalizeEmail(args.emailOrId) ||
          String(u.id) === String(args.emailOrId),
      );
      const email = target ? target.email : String(args.emailOrId);
      return fetchJson<QuickLoginRow[]>("/api/quick-login/move", {
        method: "POST",
        body: JSON.stringify({
          app,
          email: normalizeEmail(email),
          direction: args.direction,
        }),
      });
    },
    onSuccess: invalidate,
  });

  const add = useCallback(
    async (user: AddArgs): Promise<QuickLoginUser> => {
      const row = await addMutation.mutateAsync(user);
      return toUser(row);
    },
    [addMutation],
  );
  const remove = useCallback(
    async (emailOrId: string | number) => {
      await removeMutation.mutateAsync(emailOrId);
    },
    [removeMutation],
  );
  const setPassword = useCallback(
    async (emailOrId: string | number, password: string | undefined) => {
      await setPasswordMutation.mutateAsync({ emailOrId, password });
    },
    [setPasswordMutation],
  );
  const isMember = useCallback(
    (emailOrId: string | number) => {
      const target = normalizeEmail(emailOrId);
      return list.some(
        (u) =>
          normalizeEmail(u.email) === target ||
          String(u.id) === String(emailOrId),
      );
    },
    [list],
  );
  const moveUp = useCallback(
    async (emailOrId: string | number) => {
      await moveMutation.mutateAsync({ emailOrId, direction: -1 });
    },
    [moveMutation],
  );
  const moveDown = useCallback(
    async (emailOrId: string | number) => {
      await moveMutation.mutateAsync({ emailOrId, direction: 1 });
    },
    [moveMutation],
  );

  const refetch = useCallback(() => {
    refetchQuery();
  }, [refetchQuery]);

  const resetDefaults = useCallback(async () => {
    const res = await resetDefaultsMutation.mutateAsync();
    return { inserted: res.inserted };
  }, [resetDefaultsMutation]);

  return {
    list,
    isLoading,
    error: (error as Error | null) ?? null,
    refetch,
    resetDefaults,
    add,
    remove,
    setPassword,
    isMember,
    moveUp,
    moveDown,
  };
}

interface UseQuickLoginEnabledReturn {
  enabled: boolean;
  /** True while the first /api/quick-login-enabled response is in-flight. */
  isLoading: boolean;
  /** Non-null when the fetch failed — surface this so /login can show
   *  diagnostics instead of silently hiding the Quick Login card. */
  error: Error | null;
  /**
   * Returns a Promise resolving to the server's authoritative value, so
   * callers can show an error toast on failure (instead of the previous
   * console-only logging).
   */
  setEnabled: (next: boolean) => Promise<boolean>;
}

export function useQuickLoginEnabled(
  app: QuickLoginApp = "admin",
): UseQuickLoginEnabledReturn {
  const qc = useQueryClient();
  const enabledKey = [...ENABLED_QUERY_KEY, app] as const;
  const { data, isLoading, error } = useQuery<{ enabled: boolean }>({
    queryKey: enabledKey,
    queryFn: () =>
      fetchJson<{ enabled: boolean }>(
        `/api/quick-login-enabled?app=${encodeURIComponent(app)}`,
      ),
    // Same rationale as the list query above — refetch on every mount and
    // focus so the /login page sees the master switch flip immediately
    // after an admin toggled it on /quick-login-management.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  // Optimistic toggle:
  //   • snapshot current cache before firing the PUT
  //   • flip the cached value immediately so the Switch responds instantly
  //   • on success, replace cache with the server's authoritative value
  //     (uses the mutation response — avoids a second round-trip)
  //   • on error, roll back to the snapshot AND log to console so the
  //     failure isn't silent (previous version swallowed it, which is
  //     why the toggle "did nothing" when the API was unreachable).
  const enabledMutation = useMutation({
    mutationFn: (next: boolean) =>
      fetchJson<{ enabled: boolean }>("/api/quick-login-enabled", {
        method: "PUT",
        body: JSON.stringify({ enabled: next, app }),
      }),
    onMutate: async (next: boolean) => {
      await qc.cancelQueries({ queryKey: enabledKey });
      const prev = qc.getQueryData<{ enabled: boolean }>(enabledKey);
      qc.setQueryData<{ enabled: boolean }>(enabledKey, {
        enabled: next,
      });
      return { prev };
    },
    onError: (err, _next, ctx) => {
      console.error("[quick-login] enabled toggle failed", err);
      if (ctx?.prev !== undefined) {
        qc.setQueryData(enabledKey, ctx.prev);
      }
    },
    onSuccess: (server) => {
      qc.setQueryData<{ enabled: boolean }>(enabledKey, server);
    },
  });

  const setEnabled = useCallback(
    async (next: boolean): Promise<boolean> => {
      const res = await enabledMutation.mutateAsync(next);
      return res.enabled;
    },
    [enabledMutation],
  );

  // Default `false` (not `true`) while the API hasn't responded yet so a
  // disabled toggle doesn't flash the Quick Login card to anonymous users
  // on /login during the first paint. Once the GET resolves, the actual
  // enabled value takes over. `isLoading` lets /login render a "loading"
  // state instead of silently hiding the card during bootstrap.
  return {
    enabled: data?.enabled ?? false,
    isLoading,
    error: (error as Error | null) ?? null,
    setEnabled,
  };
}
