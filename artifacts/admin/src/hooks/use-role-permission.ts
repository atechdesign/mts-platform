import { useEffect, useMemo, useState } from "react";
import { EVENT_NAME } from "@/lib/moduleConfig";
import {
  AUTH_SESSION_KEY,
  ROLE_PERMISSIONS_CACHE_KEY,
  hasCurrentRolePermission,
  isRolePermissionCacheReady,
} from "@/lib/rolePermissionKeys";

/** Re-render whenever the role-permission cache is re-synced or another tab writes it. */
function usePermissionRevision(): number {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const bump = () => setRevision((value) => value + 1);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === AUTH_SESSION_KEY || event.key === ROLE_PERMISSIONS_CACHE_KEY) {
        bump();
      }
    };

    window.addEventListener(EVENT_NAME, bump);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, bump);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return revision;
}

/** Reactive read of a Workflow v2 permission key for the logged-in role. */
export function useCurrentRolePermission(permissionKey: string): boolean {
  const revision = usePermissionRevision();
  return useMemo(
    () => hasCurrentRolePermission(permissionKey),
    [permissionKey, revision],
  );
}

/**
 * Same read, but reports whether the answer is knowable yet. `ready` is false
 * until the role matrix cache lands, so callers can avoid rendering a
 * no-permission state during the boot-time sync window.
 */
export function useRolePermissionGate(permissionKey: string): {
  granted: boolean;
  ready: boolean;
} {
  const revision = usePermissionRevision();
  return useMemo(
    () => ({
      granted: hasCurrentRolePermission(permissionKey),
      ready: isRolePermissionCacheReady(),
    }),
    [permissionKey, revision],
  );
}
