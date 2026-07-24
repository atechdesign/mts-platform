import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  isMenuItemVisible,
  EVENT_NAME,
  syncConfigFromApi,
  forceConfigSync,
  refreshAuthRoleKey,
} from "@/lib/moduleConfig";
import { UnauthorizedPage } from "@/pages/UnauthorizedPage";

const EXEMPT_ROUTES = new Set([
  "/",
  "/login",
  "/profile",
  "/change-password",
  "/demo-certificate",
  "/state-asset-dept",
  "/design-system",
]);

const ADMIN_ROUTES = new Set(["/audit-trail"]);
const SUPER_ADMIN_ROUTES = new Set(["/quick-login-management"]);
// Routes an `admin` (ກົມໄອທີ / IT) can always reach by direct URL even when
// their own role matrix hides them — the self-lockout safety net. Without this,
// an admin who unticks "/user-settings" for their role would lose the only
// screen that can re-grant it (recoverable otherwise only via super_admin).
// This is a URL-level net only; the sidebar still obeys the matrix.
const ADMIN_SELF_SERVICE_ROUTES = new Set(["/user-settings"]);
const REMOVED_ROUTES = new Set([
  "/exec-dashboard",
  "/excel-import",
  "/export-duty",
  "/import-duty",
  "/mineral-movement-check",
  "/iot-infrastructure",
  "/pre-paid-tax",
  // Company wallet module removed (2026-07).
  "/company-wallet",
  // Monitoring & inspection module removed (2026-07).
  "/monitoring-inspection",
]);

function isSuperAdmin(): boolean {
  try {
    const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (stored) {
      const parsed = JSON.parse(stored);
      const role: string = parsed.role || "";
      const roleKey: string = parsed.roleKey || "";
      return (
        roleKey === "super_admin" ||
        role === "Super Admin" ||
        role === "super_admin"
      );
    }
  } catch {}
  return false;
}

function isAdmin(): boolean {
  try {
    const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (stored) {
      const parsed = JSON.parse(stored);
      const roleKey: string = parsed.roleKey || "";
      return roleKey === "admin" || roleKey === "super_admin";
    }
  } catch {}
  return false;
}

function stripPathParams(path: string): string {
  return path
    .replace(/\/[0-9]+$/, "")
    .replace(/\/[0-9]+\//, "/")
    .replace(/\/create$/, "")
    .replace(/\/document$/, "")
    .replace(/\/detail$/, "");
}

interface RoutePermissionGuardProps {
  children: React.ReactNode;
}

export function RoutePermissionGuard({ children }: RoutePermissionGuardProps) {
  const [location] = useLocation();
  const [, setTick] = useState(0);

  useEffect(() => {
    // Local config-changed event (same tab). Refresh role key against the
    // current cache and re-render so a freshly applied permission change
    // surfaces without a manual reload.
    const localHandler = () => {
      refreshAuthRoleKey();
      setTick((v) => v + 1);
    };
    // Cross-tab storage events. Pull the latest config from the server first
    // so we're not deciding visibility off a stale snapshot, then re-resolve
    // the auth role key, then re-render.
    const storageHandler = (e: StorageEvent) => {
      if (
        e.key &&
        ![
          "mts_auth",
          "mts_role_permissions_cache",
          "mts_module_config",
        ].includes(e.key)
      ) {
        // Ignore unrelated localStorage writes (theme, language, etc.).
        return;
      }
      forceConfigSync()
        .catch((err) =>
          console.warn("[RoutePermissionGuard] sync failed:", err),
        )
        .finally(() => {
          refreshAuthRoleKey();
          setTick((v) => v + 1);
        });
    };
    window.addEventListener(EVENT_NAME, localHandler);
    window.addEventListener("storage", storageHandler);
    return () => {
      window.removeEventListener(EVENT_NAME, localHandler);
      window.removeEventListener("storage", storageHandler);
    };
  }, []);

  useEffect(() => {
    syncConfigFromApi();
  }, [location]);

  const path = location.split("?")[0];
  const basePath = stripPathParams(path);

  if (REMOVED_ROUTES.has(path) || REMOVED_ROUTES.has(basePath)) {
    return <UnauthorizedPage />;
  }

  if (EXEMPT_ROUTES.has(path) || EXEMPT_ROUTES.has(basePath)) {
    return <>{children}</>;
  }

  // super_admin keeps the blanket pass — it is the ultimate recovery role and
  // must work even before the role-permissions cache has loaded.
  if (isSuperAdmin()) {
    return <>{children}</>;
  }

  // admin (ກົມໄອທີ / IT) is now matrix-driven like every other role, EXCEPT it
  // keeps guaranteed direct-URL access to the permission-management page so it
  // can never lock itself out of re-granting its own menus. The sidebar still
  // respects the matrix — this is a safety net, not a forced menu entry.
  if (
    isAdmin() &&
    (ADMIN_SELF_SERVICE_ROUTES.has(basePath) ||
      ADMIN_SELF_SERVICE_ROUTES.has(path))
  ) {
    return <>{children}</>;
  }

  if (SUPER_ADMIN_ROUTES.has(basePath) || SUPER_ADMIN_ROUTES.has(path)) {
    return <UnauthorizedPage />;
  }

  if (ADMIN_ROUTES.has(basePath) || ADMIN_ROUTES.has(path)) {
    if (!isAdmin()) {
      return <UnauthorizedPage />;
    }
    return <>{children}</>;
  }

  const visible = isMenuItemVisible(path) || isMenuItemVisible(basePath);
  if (!visible) {
    return <UnauthorizedPage />;
  }

  return <>{children}</>;
}
