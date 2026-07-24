/**
 * useQuickLogin — frontend-only Quick-Login user list.
 * ───────────────────────────────────────────────────────────────────────────
 * Stores a small set of "quick login" users (avatar/name/role tile shown on
 * the Login page) in `localStorage` under `mts_quick_login_v1`. No backend
 * or DB changes. The first run starts from the demo role accounts, then every
 * management change persists to local storage. Cross-component sync via a
 * `mts-quick-login-changed` `CustomEvent` and the native `storage` event
 * (cross-tab).
 *
 * PIN code AND password are stored as plain text inside the localStorage
 * blob — this is the simplest way to support one-click auto-login on the
 * Login page without server changes. SECURITY: anything readable from the
 * browser (DevTools, other local users on the same OS account) can lift
 * those credentials. When this graduates to the backend, replace add/read
 * with an API call that issues a device-bound quick-login token gated by
 * the PIN, and stop storing the raw password client-side.
 */
import { useEffect, useMemo, useState, useCallback } from "react";

export interface QuickLoginUser {
  id: number | string; // numeric id when from system_users, fallback to email when synthetic
  email: string;
  name: string;
  role: string;
  profileImage?: string | null;
  pin?: string; // optional 4–6 digit pin
  password?: string; // plaintext password — used by Login page tile to auto-login
  sortOrder: number;
}

// allowed: usePreference fast-paint cache — quick-login tile list; no backend yet (see security note in module header)
const STORAGE_KEY = "mts_quick_login_v1";
const EVENT_NAME = "mts-quick-login-changed";

const DEFAULT_QUICK_LOGIN_USERS: QuickLoginUser[] = [
  {
    id: "admin@mts.com",
    email: "admin@mts.com",
    name: "ATECH Admin",
    role: "super_admin",
    profileImage: null,
    password: "demo123",
    sortOrder: 0,
  },
  {
    id: "minister@mts.com",
    email: "minister@mts.com",
    name: "Minister (Demo)",
    role: "minister",
    profileImage: null,
    password: "demo123",
    sortOrder: 1,
  },
  {
    id: "vice.minister@mts.com",
    email: "vice.minister@mts.com",
    name: "Vice Minister (Demo)",
    role: "vice_minister",
    profileImage: null,
    password: "demo123",
    sortOrder: 2,
  },
  {
    id: "director.general@mts.com",
    email: "director.general@mts.com",
    name: "Director General (Demo)",
    role: "director_general",
    profileImage: null,
    password: "demo123",
    sortOrder: 3,
  },
  {
    id: "deputy.director@mts.com",
    email: "deputy.director@mts.com",
    name: "Deputy Director (Demo)",
    role: "deputy_director",
    profileImage: null,
    password: "demo123",
    sortOrder: 4,
  },
  {
    id: "section.head@mts.com",
    email: "section.head@mts.com",
    name: "Section Head (Demo)",
    role: "section_head",
    profileImage: null,
    password: "demo123",
    sortOrder: 5,
  },
  {
    id: "technical.analyst@mts.com",
    email: "technical.analyst@mts.com",
    name: "Technical Analyst (Demo)",
    role: "technical_analyst",
    profileImage: null,
    password: "demo123",
    sortOrder: 6,
  },
  {
    id: "import.export.head@mts.com",
    email: "import.export.head@mts.com",
    name: "Import / Export Head (Demo)",
    role: "import_export_head",
    profileImage: null,
    password: "demo123",
    sortOrder: 7,
  },
  {
    id: "officer@mts.com",
    email: "officer@mts.com",
    name: "Officer (Demo)",
    role: "officer",
    profileImage: null,
    password: "demo123",
    sortOrder: 8,
  },
  {
    id: "tax.director@mts.com",
    email: "tax.director@mts.com",
    name: "Tax Director (Demo)",
    role: "tax_director",
    profileImage: null,
    password: "demo123",
    sortOrder: 9,
  },
  {
    id: "asset.director@mts.com",
    email: "asset.director@mts.com",
    name: "Asset Director (Demo)",
    role: "asset_director",
    profileImage: null,
    password: "demo123",
    sortOrder: 10,
  },
  {
    id: "geology.director@mts.com",
    email: "geology.director@mts.com",
    name: "Geology Director (Demo)",
    role: "geology_director",
    profileImage: null,
    password: "demo123",
    sortOrder: 11,
  },
  {
    id: "applicant@mts.com",
    email: "applicant@mts.com",
    name: "Applicant (Demo)",
    role: "applicant",
    profileImage: null,
    password: "demo123",
    sortOrder: 12,
  },
  {
    id: "company@mts.com",
    email: "company@mts.com",
    name: "Company User (Demo)",
    role: "company_user",
    profileImage: null,
    password: "demo123",
    sortOrder: 13,
  },
  {
    id: "gov@mts.com",
    email: "gov@mts.com",
    name: "Government (Demo)",
    role: "gov",
    profileImage: null,
    password: "demo123",
    sortOrder: 14,
  },
];

function defaultQuickLoginUsers(): QuickLoginUser[] {
  return DEFAULT_QUICK_LOGIN_USERS.map((user) => ({ ...user }));
}

function normalizeEmail(value: string | number): string {
  return String(value).trim().toLowerCase();
}

function matchesEmailOrId(user: QuickLoginUser, emailOrId: string | number) {
  const target = normalizeEmail(emailOrId);
  return (
    normalizeEmail(user.email) === target ||
    String(user.id) === String(emailOrId)
  );
}

function readListSafe(): QuickLoginUser[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY); // allowed: usePreference fast-paint cache — quick-login tile list
    if (!raw) return defaultQuickLoginUsers();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x === "object" && x.email)
      .map((x, i) => ({
        id: x.id ?? x.email,
        email: String(x.email),
        name: String(x.name ?? ""),
        role: String(x.role ?? ""),
        profileImage: x.profileImage ?? null,
        pin: typeof x.pin === "string" ? x.pin : undefined,
        password: typeof x.password === "string" ? x.password : undefined,
        sortOrder:
          typeof x.sortOrder === "number" && Number.isFinite(x.sortOrder)
            ? x.sortOrder
            : i,
      }));
  } catch {
    return [];
  }
}

function writeList(next: QuickLoginUser[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); // allowed: usePreference fast-paint cache — quick-login tile list
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    /* ignore quota errors */
  }
}

/* ─── Imperative helpers (usable outside React) ──────────────────────────── */

export function readQuickLoginList(): QuickLoginUser[] {
  return readListSafe().sort((a, b) => a.sortOrder - b.sortOrder);
}

export function isInQuickLogin(emailOrId: string | number): boolean {
  const list = readListSafe();
  return list.some((u) => matchesEmailOrId(u, emailOrId));
}

export function addToQuickLogin(
  user: Omit<QuickLoginUser, "sortOrder">,
): QuickLoginUser[] {
  const current = readListSafe();
  if (
    current.some((u) => normalizeEmail(u.email) === normalizeEmail(user.email))
  ) {
    return current;
  }
  const next = [
    ...current,
    {
      ...user,
      sortOrder: current.length
        ? Math.max(...current.map((u) => u.sortOrder)) + 1
        : 0,
    },
  ];
  writeList(next);
  return next;
}

export function removeFromQuickLogin(
  emailOrId: string | number,
): QuickLoginUser[] {
  const next = readListSafe().filter((u) => !matchesEmailOrId(u, emailOrId));
  writeList(next);
  return next;
}

export function setQuickLoginPin(
  emailOrId: string | number,
  pin: string | undefined,
): QuickLoginUser[] {
  const next = readListSafe().map((u) =>
    matchesEmailOrId(u, emailOrId) ? { ...u, pin: pin || undefined } : u,
  );
  writeList(next);
  return next;
}

export function reorderQuickLogin(orderedEmails: string[]): QuickLoginUser[] {
  const list = readListSafe();
  const ordered = orderedEmails.map((email) => normalizeEmail(email));
  const next = list.map((u) => {
    const idx = ordered.indexOf(normalizeEmail(u.email));
    return { ...u, sortOrder: idx === -1 ? u.sortOrder : idx };
  });
  writeList(next);
  return next;
}

export function moveQuickLogin(
  emailOrId: string | number,
  direction: -1 | 1,
): void {
  const list = readListSafe().sort((a, b) => a.sortOrder - b.sortOrder);
  const idx = list.findIndex((u) => matchesEmailOrId(u, emailOrId));
  if (idx === -1) return;
  const swap = idx + direction;
  if (swap < 0 || swap >= list.length) return;
  const arr = [...list];
  [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
  arr.forEach((u, i) => (u.sortOrder = i));
  writeList(arr);
}

/* ─── React hook ─────────────────────────────────────────────────────────── */

interface UseQuickLoginReturn {
  list: QuickLoginUser[];
  add: (user: Omit<QuickLoginUser, "sortOrder">) => void;
  remove: (emailOrId: string | number) => void;
  setPin: (emailOrId: string | number, pin: string | undefined) => void;
  // No-op shim: this (localStorage) fork doesn't manage quick-login passwords
  // server-side. Present so the cloned UserSettingsPage compiles/runs; the
  // company portal doesn't use quick-login password management.
  setPassword: (
    emailOrId: string | number,
    password: string | undefined,
  ) => Promise<void>;
  isMember: (emailOrId: string | number) => boolean;
  moveUp: (emailOrId: string | number) => void;
  moveDown: (emailOrId: string | number) => void;
}

export function useQuickLogin(): UseQuickLoginReturn {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const handler = () => setTick((t) => t + 1);
    window.addEventListener(EVENT_NAME, handler);
    const storageHandler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) handler();
    };
    window.addEventListener("storage", storageHandler);
    return () => {
      window.removeEventListener(EVENT_NAME, handler);
      window.removeEventListener("storage", storageHandler);
    };
  }, []);

  const list = useMemo(() => {
    void tick;
    return readQuickLoginList();
  }, [tick]);

  const add = useCallback((user: Omit<QuickLoginUser, "sortOrder">) => {
    addToQuickLogin(user);
  }, []);
  const remove = useCallback((emailOrId: string | number) => {
    removeFromQuickLogin(emailOrId);
  }, []);
  const setPin = useCallback(
    (emailOrId: string | number, pin: string | undefined) => {
      setQuickLoginPin(emailOrId, pin);
    },
    [],
  );
  const isMember = useCallback(
    (emailOrId: string | number) => isInQuickLogin(emailOrId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick],
  );
  const moveUp = useCallback((emailOrId: string | number) => {
    moveQuickLogin(emailOrId, -1);
  }, []);
  const moveDown = useCallback((emailOrId: string | number) => {
    moveQuickLogin(emailOrId, 1);
  }, []);
  // No-op: quick-login password persistence is not wired in this fork.
  const setPassword = useCallback(
    async (_emailOrId: string | number, _password: string | undefined) => {},
    [],
  );

  return { list, add, remove, setPin, setPassword, isMember, moveUp, moveDown };
}
