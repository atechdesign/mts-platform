import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { INITIAL_ENHANCED_MODULES, type EnhancedModule } from "@/components/ModuleManagementView";

const PERMS_KEY = "public_work_role_permissions";

export interface ModulePermission {
  moduleId: string;
  canView: boolean;
  canManage: boolean;
}

export interface MenuPermission {
  menuId: string;
  enabled: boolean;
}

export interface TabPermission {
  tabId: string;
  enabled: boolean;
}

export interface RolePermissionData {
  id: string;
  name: { lo: string; en: string };
  color: string;
  icon: string;
  isSystem: boolean;
  modulePermissions: ModulePermission[];
  menuPermissions: MenuPermission[];
  tabPermissions: TabPermission[];
}

export const USER_TABS = [
  { id: "tab_home", name: { lo: "ໜ້າຫຼັກ", en: "Home" }, icon: "home", color: "#6366f1" },
  { id: "tab_requests", name: { lo: "ຄຳຮ້ອງ", en: "Requests" }, icon: "document-text", color: "#3b82f6" },
  { id: "tab_services", name: { lo: "ບໍລິການ", en: "Services" }, icon: "grid", color: "#8b5cf6" },
  { id: "tab_payments", name: { lo: "ຊຳລະເງິນ", en: "Payments" }, icon: "card", color: "#10b981" },
  { id: "tab_profile", name: { lo: "ໂປຣໄຟລ", en: "Profile" }, icon: "person", color: "#f59e0b" },
];

export const ADMIN_MENUS = [
  { id: "dashboard", name: { lo: "ໜ້າຫຼັກ", en: "Dashboard" }, icon: "grid", color: "#6366f1" },
  { id: "orgs", name: { lo: "ຈັດການອົງກອນ", en: "Organizations" }, icon: "business", color: "#3b82f6" },
  { id: "modules", name: { lo: "ຈັດການໂມດູນ", en: "Modules" }, icon: "apps", color: "#8b5cf6" },
  { id: "users", name: { lo: "ຈັດການຜູ້ໃຊ້", en: "Users" }, icon: "people", color: "#6366f1" },
  { id: "registrants", name: { lo: "ຜູ້ລົງທະບຽນ", en: "Registrants" }, icon: "person-add", color: "#f59e0b" },
  { id: "permissions", name: { lo: "ຈັດການສິດ", en: "Permissions" }, icon: "shield-checkmark", color: "#10b981" },
  { id: "officers", name: { lo: "ພະນັກງານ", en: "Officers" }, icon: "id-card", color: "#0891b2" },
  { id: "banners", name: { lo: "ແບນເນີ", en: "Banners" }, icon: "images", color: "#ec4899" },
  { id: "quick_actions", name: { lo: "Quick Actions", en: "Quick Actions" }, icon: "flash", color: "#f59e0b" },
  { id: "approvals", name: { lo: "ອະນຸມັດ", en: "Approvals" }, icon: "checkmark-done-circle", color: "#10b981" },
  { id: "reports", name: { lo: "ລາຍງານ", en: "Reports" }, icon: "bar-chart", color: "#ef4444" },
  { id: "payments", name: { lo: "ການຊຳລະ", en: "Payments" }, icon: "wallet", color: "#10b981" },
  { id: "permits", name: { lo: "ໃບອະນຸຍາດ", en: "Permits" }, icon: "document-text", color: "#f59e0b" },
];

const createDefaultModulePerms = (modules: EnhancedModule[], allView: boolean, allManage: boolean): ModulePermission[] =>
  modules.map(m => ({ moduleId: m.id, canView: allView, canManage: allManage }));

const createDefaultMenuPerms = (allEnabled: boolean): MenuPermission[] =>
  ADMIN_MENUS.map(m => ({ menuId: m.id, enabled: allEnabled }));

const createDefaultTabPerms = (allEnabled: boolean): TabPermission[] =>
  USER_TABS.map(t => ({ tabId: t.id, enabled: allEnabled }));

const buildInitialRoles = (modules: EnhancedModule[]): RolePermissionData[] => [
  {
    id: "superadmin", isSystem: true,
    name: { lo: "Super Admin", en: "Super Admin" },
    color: "#ef4444", icon: "shield",
    modulePermissions: createDefaultModulePerms(modules, true, true),
    menuPermissions: createDefaultMenuPerms(true),
    tabPermissions: createDefaultTabPerms(true),
  },
  {
    id: "admin", isSystem: true,
    name: { lo: "Admin", en: "Admin" },
    color: "#3b82f6", icon: "person",
    modulePermissions: createDefaultModulePerms(modules, true, true),
    menuPermissions: createDefaultMenuPerms(true),
    tabPermissions: createDefaultTabPerms(true),
  },
  {
    id: "citizen", isSystem: true,
    name: { lo: "ຜູ້ໃຊ້ທົ່ວໄປ", en: "General User" },
    color: "#10b981", icon: "people",
    modulePermissions: createDefaultModulePerms(modules, true, false),
    menuPermissions: ADMIN_MENUS.map(m => ({ menuId: m.id, enabled: ["dashboard", "permits", "payments"].includes(m.id) })),
    tabPermissions: createDefaultTabPerms(true),
  },
  {
    id: "company", isSystem: true,
    name: { lo: "ບໍລິສັດ", en: "Company" },
    color: "#f59e0b", icon: "business",
    modulePermissions: createDefaultModulePerms(modules, true, false),
    menuPermissions: ADMIN_MENUS.map(m => ({ menuId: m.id, enabled: ["dashboard", "permits", "payments", "reports"].includes(m.id) })),
    tabPermissions: createDefaultTabPerms(true),
  },
  {
    id: "officer", isSystem: true,
    name: { lo: "ພະນັກງານ", en: "Officer" },
    color: "#8b5cf6", icon: "briefcase",
    modulePermissions: createDefaultModulePerms(modules, true, true),
    menuPermissions: ADMIN_MENUS.map(m => ({ menuId: m.id, enabled: ["dashboard", "permits", "payments", "reports", "approvals"].includes(m.id) })),
    tabPermissions: createDefaultTabPerms(true),
  },
];

interface PermissionsContextValue {
  roles: RolePermissionData[];
  setRoles: React.Dispatch<React.SetStateAction<RolePermissionData[]>>;
  isLoaded: boolean;
  getRolePerms: (roleId: string) => RolePermissionData | undefined;
  canViewModule: (roleId: string, moduleId: string) => boolean;
  canManageModule: (roleId: string, moduleId: string) => boolean;
  isMenuEnabled: (roleId: string, menuId: string) => boolean;
  isTabEnabled: (roleId: string, tabId: string) => boolean;
}

const PermissionsContext = createContext<PermissionsContextValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [roles, setRolesState] = useState<RolePermissionData[]>(() => buildInitialRoles(INITIAL_ENHANCED_MODULES));
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(PERMS_KEY);
        if (stored) {
          const parsed: RolePermissionData[] = JSON.parse(stored);
          const defaults = buildInitialRoles(INITIAL_ENHANCED_MODULES);
          const merged = defaults.map(def => {
            const saved = parsed.find(p => p.id === def.id);
            if (saved) {
              return {
                ...def,
                modulePermissions: def.modulePermissions.map(mp => {
                  const sp = saved.modulePermissions.find(s => s.moduleId === mp.moduleId);
                  return sp || mp;
                }),
                menuPermissions: def.menuPermissions.map(mp => {
                  const sp = saved.menuPermissions.find(s => s.menuId === mp.menuId);
                  return sp || mp;
                }),
                tabPermissions: def.tabPermissions.map(tp => {
                  const sp = saved.tabPermissions?.find(s => s.tabId === tp.tabId);
                  return sp || tp;
                }),
              };
            }
            return def;
          });
          const customRoles = parsed.filter(p => !defaults.find(d => d.id === p.id));
          setRolesState([...merged, ...customRoles]);
        }
      } catch {}
      setIsLoaded(true);
    })();
  }, []);

  const setRoles: React.Dispatch<React.SetStateAction<RolePermissionData[]>> = useCallback((action) => {
    setRolesState((prev) => {
      const next = typeof action === "function" ? action(prev) : action;
      AsyncStorage.setItem(PERMS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const getRolePerms = useCallback((roleId: string) => {
    return roles.find(r => r.id === roleId);
  }, [roles]);

  const canViewModule = useCallback((roleId: string, moduleId: string) => {
    const role = roles.find(r => r.id === roleId);
    if (!role) return false;
    return role.modulePermissions.find(mp => mp.moduleId === moduleId)?.canView || false;
  }, [roles]);

  const canManageModule = useCallback((roleId: string, moduleId: string) => {
    const role = roles.find(r => r.id === roleId);
    if (!role) return false;
    return role.modulePermissions.find(mp => mp.moduleId === moduleId)?.canManage || false;
  }, [roles]);

  const isMenuEnabled = useCallback((roleId: string, menuId: string) => {
    if (roleId === "superadmin") return true;
    const role = roles.find(r => r.id === roleId);
    if (!role) return false;
    return role.menuPermissions.find(mp => mp.menuId === menuId)?.enabled || false;
  }, [roles]);

  const isTabEnabled = useCallback((roleId: string, tabId: string) => {
    if (roleId === "superadmin" || roleId === "admin") return true;
    const role = roles.find(r => r.id === roleId);
    if (!role) return true;
    const tp = role.tabPermissions?.find(t => t.tabId === tabId);
    return tp?.enabled !== false;
  }, [roles]);

  const value = useMemo(
    () => ({ roles, setRoles, isLoaded, getRolePerms, canViewModule, canManageModule, isMenuEnabled, isTabEnabled }),
    [roles, setRoles, isLoaded, getRolePerms, canViewModule, canManageModule, isMenuEnabled, isTabEnabled]
  );

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const ctx = useContext(PermissionsContext);
  if (!ctx) throw new Error("usePermissions must be inside PermissionsProvider");
  return ctx;
}
