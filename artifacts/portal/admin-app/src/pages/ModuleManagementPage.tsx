import { useState, useMemo, useCallback, useEffect } from "react";
import { Badge } from "@admin/components/ui/badge";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { useToast } from "@admin/hooks/use-toast";
import {
  ShieldCheckIcon,
  SettingsIcon,
  SearchIcon,
  SaveIcon,
  LayoutGridIcon,
  LayoutDashboardIcon,
  Building2Icon,
  PickaxeIcon,
  GaugeIcon,
  TruckIcon,
  CalculatorIcon,
  BarChart3Icon,
  LinkIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  UsersIcon,
  EyeIcon,
  EyeOffIcon,
  CheckCircleIcon,
  XCircleIcon,
  TargetIcon,
  ReceiptIcon,
  CoinsIcon,
  ClipboardListIcon,
  ScrollTextIcon,
  AlertTriangleIcon,
  LandmarkIcon,
} from "lucide-react";
import {
  STORAGE_KEY,
  MENU_STORAGE_KEY,
  ALL_MENU_ITEMS,
  MODULE_IDS,
  MODULE_DISPLAY_NAMES,
  ROLE_DEFAULT_MODULES,
  forceConfigSync,
  resetConfigSync,
  type ModuleId,
} from "@admin/lib/moduleConfig";
import { useLanguage } from "@admin/lib/useLanguage";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";

interface ModuleRole {
  roleId: string;
  enabled: boolean;
}

interface ModuleConfig {
  id: ModuleId;
  icon: typeof SettingsIcon;
  enabled: boolean;
  roles: ModuleRole[];
}

interface MenuItemState {
  route: string;
  enabled: boolean;
  roles: ModuleRole[];
}

const AVAILABLE_ROLES = [
  { id: "super_admin", label: "Super Admin", labelLo: "ຜູ້ດູແລລະບົບ" },
  { id: "admin", label: "Admin", labelLo: "ຜູ້ບໍລິຫານ" },
  { id: "manager", label: "Manager", labelLo: "ຜູ້ຈັດການ" },
  { id: "officer", label: "Officer", labelLo: "ພະນັກງານ" },
  { id: "viewer", label: "Viewer", labelLo: "ຜູ້ເບິ່ງ" },
  { id: "asset_director", label: "Asset Director", labelLo: "ຫົວໜ້າກົມຊັບສິນ" },
  {
    id: "tax_director",
    label: "Tax Director",
    labelLo: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
  },
  {
    id: "geology_director",
    label: "Geology Director",
    labelLo: "ຫົວໜ້າກົມທໍລະນີສາດ",
  },
  { id: "company_user", label: "Company User", labelLo: "ບໍລິສັດ" },
  { id: "gov", label: "Government", labelLo: "ລັດຖະບານ" },
];

const MODULE_ICONS: Record<ModuleId, typeof SettingsIcon> = {
  dashboard: LayoutDashboardIcon,
  company_concession: Building2Icon,
  quota_permit: GaugeIcon,
  production: PickaxeIcon,
  revenue: CalculatorIcon,
  logistics: TruckIcon,
  internal_admin: UsersIcon,
  analytics: BarChart3Icon,
  data_integration: LinkIcon,
  // ── ລາຍຮັບພາກລັດ sub-modules ──
  rev_tax: ReceiptIcon,
  rev_royalty: CoinsIcon,
  rev_resource: LandmarkIcon,
  rev_fees: ClipboardListIcon,
  rev_concession_fee: ScrollTextIcon,
  rev_fines: AlertTriangleIcon,
};

const SUB_SECTION_LABELS: Record<string, { lo: string; en: string }> = {
  company: { lo: "ຂໍ້ມູນບໍລິສັດ", en: "Company Data" },
  concession: { lo: "ໂຄງການສຳປະທານ", en: "Concession Project" },
  map_labor: { lo: "ແຜນທີ່", en: "Map" },
  vehicle: { lo: "ຍານພາຫະນະ ແລະ ເຄື່ອງຈັກ", en: "Vehicle & Machinery" },
  movement: { lo: "ການເຄື່ອນຍ້າຍ ແລະ ດ່ານກວດ", en: "Movement & Checkpoint" },
  monitoring: { lo: "ການຕິດຕາມ IoT", en: "IoT Monitoring" },
};

function isRoleDefaultEnabled(roleId: string, moduleId: string): boolean {
  const allowed = ROLE_DEFAULT_MODULES[roleId];
  if (!allowed) return true;
  return allowed.includes(moduleId as ModuleId);
}

function buildDefaultModules(): ModuleConfig[] {
  return MODULE_IDS.map((id) => ({
    id,
    icon: MODULE_ICONS[id],
    enabled: true,
    roles: AVAILABLE_ROLES.map((r) => ({
      roleId: r.id,
      enabled: isRoleDefaultEnabled(r.id, id),
    })),
  }));
}

function hydrateModuleConfig(parsed: any[]): ModuleConfig[] {
  return buildDefaultModules().map((defaultMod) => {
    const saved = parsed.find((p: any) => p.id === defaultMod.id);
    if (saved) {
      return {
        ...defaultMod,
        enabled: saved.enabled,
        roles: defaultMod.roles.map((r) => {
          const savedRole = saved.roles?.find(
            (sr: any) => sr.roleId === r.roleId,
          );
          return savedRole ? { ...r, enabled: savedRole.enabled } : r;
        }),
      };
    }
    return defaultMod;
  });
}

function defaultMenuItemConfig(): MenuItemState[] {
  return ALL_MENU_ITEMS.map((def) => ({
    route: def.route,
    enabled: true,
    roles: AVAILABLE_ROLES.map((r) => ({
      roleId: r.id,
      enabled: isRoleDefaultEnabled(r.id, def.moduleId),
    })),
  }));
}

function hydrateMenuItemConfig(parsed: any[]): MenuItemState[] {
  return ALL_MENU_ITEMS.map((def) => {
    const saved = parsed.find((p: any) => p.route === def.route);
    if (saved) {
      return {
        route: def.route,
        enabled: saved.enabled,
        roles: AVAILABLE_ROLES.map((r) => {
          const savedRole = saved.roles?.find((sr: any) => sr.roleId === r.id);
          return savedRole
            ? { roleId: r.id, enabled: savedRole.enabled }
            : {
                roleId: r.id,
                enabled: isRoleDefaultEnabled(r.id, def.moduleId),
              };
        }),
      };
    }
    return {
      route: def.route,
      enabled: true,
      roles: AVAILABLE_ROLES.map((r) => ({
        roleId: r.id,
        enabled: isRoleDefaultEnabled(r.id, def.moduleId),
      })),
    };
  });
}

function syncModuleConfigToLocalStorage(modules: ModuleConfig[]) {
  const data = modules.map((m) => ({
    id: m.id,
    enabled: m.enabled,
    roles: m.roles.map((r) => ({ roleId: r.roleId, enabled: r.enabled })),
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); // allowed: module/menu config — write-through cache synced from /api/system-config
  window.dispatchEvent(new CustomEvent("mts_module_config_changed"));
}

async function readErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return fallback;
}

export const ModuleManagementPage = (): JSX.Element => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [modules, setModules] = useState<ModuleConfig[]>(buildDefaultModules);
  const [menuItems, setMenuItems] = useState<MenuItemState[]>(
    defaultMenuItemConfig,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    new Set(),
  );
  const [selectedRole, setSelectedRole] = useState<string>("all");

  useEffect(() => {
    fetch("/api/system-config/module_config", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data) && data.length > 0) {
          const hydrated = hydrateModuleConfig(data);
          setModules(hydrated);
          syncModuleConfigToLocalStorage(hydrated);
        }
      })
      .catch((err) => { console.error("Failed to fetch module_config", err); });
    fetch("/api/system-config/menu_config", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data) && data.length > 0) {
          setMenuItems(hydrateMenuItemConfig(data));
          localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(data)); // allowed: module/menu config — write-through cache synced from /api/system-config
          window.dispatchEvent(new CustomEvent("mts_module_config_changed"));
        }
      })
      .catch((err) => { console.error("Failed to fetch menu_config", err); });
  }, []);

  const filteredModules = useMemo(() => {
    if (!searchQuery.trim()) return modules;
    const q = normalizeSearchText(searchQuery);
    return modules.filter((m) => {
      const dn = MODULE_DISPLAY_NAMES[m.id];
      if (normalizeSearchText(dn.lo).includes(q) || normalizeSearchText(dn.en).includes(q))
        return true;
      return ALL_MENU_ITEMS.filter((mi) => mi.moduleId === m.id).some(
        (mi) =>
          normalizeSearchText(mi.nameLao).includes(q) ||
          normalizeSearchText(mi.nameEn).includes(q),
      );
    });
  }, [modules, searchQuery]);

  const toggleModuleEnabled = useCallback((moduleId: ModuleId) => {
    setModules((prev) => {
      const updated = prev.map((m) =>
        m.id === moduleId ? { ...m, enabled: !m.enabled } : m,
      );
      const data = updated.map((m) => ({
        id: m.id,
        enabled: m.enabled,
        roles: m.roles.map((r) => ({ roleId: r.roleId, enabled: r.enabled })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); // allowed: module/menu config — write-through cache synced from /api/system-config
      return updated;
    });
    setTimeout(
      () => window.dispatchEvent(new CustomEvent("mts_module_config_changed")),
      0,
    );
    setHasChanges(true);
  }, []);

  const toggleRoleAccess = useCallback((moduleId: ModuleId, roleId: string) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? {
              ...m,
              roles: m.roles.map((r) =>
                r.roleId === roleId ? { ...r, enabled: !r.enabled } : r,
              ),
            }
          : m,
      ),
    );
    setHasChanges(true);
  }, []);

  const toggleMenuItemEnabled = useCallback((route: string) => {
    setMenuItems((prev) => {
      const updated = prev.map((mi) =>
        mi.route === route ? { ...mi, enabled: !mi.enabled } : mi,
      );
      const data = updated.map((mi) => ({
        route: mi.route,
        enabled: mi.enabled,
        roles: mi.roles.map((r) => ({ roleId: r.roleId, enabled: r.enabled })),
      }));
      localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(data)); // allowed: module/menu config — write-through cache synced from /api/system-config
      return updated;
    });
    setTimeout(
      () => window.dispatchEvent(new CustomEvent("mts_module_config_changed")),
      0,
    );
    setHasChanges(true);
  }, []);

  const toggleMenuItemRole = useCallback((route: string, roleId: string) => {
    setMenuItems((prev) =>
      prev.map((mi) =>
        mi.route === route
          ? {
              ...mi,
              roles: mi.roles.map((r) =>
                r.roleId === roleId ? { ...r, enabled: !r.enabled } : r,
              ),
            }
          : mi,
      ),
    );
    setHasChanges(true);
  }, []);

  const toggleAllMenuItemsInModule = useCallback(
    (moduleId: string, enable: boolean) => {
      const routes = ALL_MENU_ITEMS.filter(
        (mi) => mi.moduleId === moduleId,
      ).map((mi) => mi.route);
      setMenuItems((prev) =>
        prev.map((mi) =>
          routes.includes(mi.route) ? { ...mi, enabled: enable } : mi,
        ),
      );
      setHasChanges(true);
    },
    [],
  );

  const toggleAllMenuRolesInModule = useCallback(
    (moduleId: string, roleId: string, enable: boolean) => {
      const routes = ALL_MENU_ITEMS.filter(
        (mi) => mi.moduleId === moduleId,
      ).map((mi) => mi.route);
      setMenuItems((prev) =>
        prev.map((mi) =>
          routes.includes(mi.route)
            ? {
                ...mi,
                roles: mi.roles.map((r) =>
                  r.roleId === roleId ? { ...r, enabled: enable } : r,
                ),
              }
            : mi,
        ),
      );
      setHasChanges(true);
    },
    [],
  );

  const toggleExpanded = useCallback((moduleId: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    setExpandedModules(new Set(modules.map((m) => m.id)));
  }, [modules]);

  const collapseAll = useCallback(() => {
    setExpandedModules(new Set());
  }, []);

  const handleSave = useCallback(async () => {
    const moduleData = modules.map((m) => ({
      id: m.id,
      enabled: m.enabled,
      roles: m.roles.map((r) => ({ roleId: r.roleId, enabled: r.enabled })),
    }));
    const menuData = menuItems.map((mi) => ({
      route: mi.route,
      enabled: mi.enabled,
      roles: mi.roles.map((r) => ({ roleId: r.roleId, enabled: r.enabled })),
    }));

    try {
      const [moduleRes, menuRes] = await Promise.all([
        fetch("/api/system-config/module_config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(moduleData),
          credentials: "include",
        }),
        fetch("/api/system-config/menu_config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(menuData),
          credentials: "include",
        }),
      ]);

      if (!moduleRes.ok) {
        throw new Error(
          await readErrorMessage(moduleRes, "Failed to save module config"),
        );
      }
      if (!menuRes.ok) {
        throw new Error(
          await readErrorMessage(menuRes, "Failed to save menu config"),
        );
      }

      syncModuleConfigToLocalStorage(modules);
      localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(menuData)); // allowed: module/menu config — write-through cache synced from /api/system-config
      window.dispatchEvent(new CustomEvent("mts_module_config_changed"));

      resetConfigSync();
      const syncOk = await forceConfigSync();
      setHasChanges(false);
      setSaveSuccess(syncOk);
      if (syncOk) {
        setTimeout(() => setSaveSuccess(false), 3000);
        return;
      }

      toast({
        title:
          language === "lo"
            ? "ບັນທຶກສຳເລັດ ແຕ່ sync ຂໍ້ມູນຄືນບໍ່ສຳເລັດ"
            : "Saved, but refresh sync failed",
        variant: "destructive",
      });
    } catch (err) {
      console.error("Failed to save module settings", err);
      setSaveSuccess(false);
      setHasChanges(true);
      toast({
        title: language === "lo" ? "ບັນທຶກບໍ່ສຳເລັດ" : "Failed to save",
        description:
          err instanceof Error
            ? err.message
            : language === "lo"
              ? "ກະລຸນາລອງອີກຄັ້ງ"
              : "Please try again",
        variant: "destructive",
      });
    }
  }, [language, menuItems, modules, toast]);

  const enabledCount = useMemo(
    () => modules.filter((m) => m.enabled).length,
    [modules],
  );
  const disabledCount = useMemo(
    () => modules.filter((m) => !m.enabled).length,
    [modules],
  );
  const totalMenuItems = ALL_MENU_ITEMS.length;
  const enabledMenuItems = useMemo(
    () => menuItems.filter((mi) => mi.enabled).length,
    [menuItems],
  );

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1.5 w-full">
          {/* Breadcrumb — MTS standard. Previously used a custom
              "Super Admin / Module Management" pattern with `/`
              separator and 16px font that did not match any other
              page. Aligned to text-sm text-[#64748b] with the standard
              `>` separator and violet font-medium active crumb. */}
          <nav className="flex items-center gap-2 text-sm text-[#64748b] mb-2">
            <span>{language === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span className="text-[#4f46e5] font-medium">
              {language === "lo" ? "ຈັດການໂມດູນ" : "Module Management"}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <div className="flex-1 min-w-0">
              <h1
                className="font-semibold text-[#202020] text-lg sm:text-[24px] leading-[1.334]"
                data-testid="text-page-title"
              >
                {language === "lo"
                  ? "ຈັດການໂມດູນ ແລະ ເມນູ Sidebar"
                  : "Module & Sidebar Menu Management"}
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5 ">
                {language === "lo"
                  ? "ຕັ້ງຄ່າໂມດູນ, ເມນູ ແລະ ລຳດັບ Sidebar ໃນລະບົບ MTS"
                  : "Configure modules, menus and sidebar order for the MTS system"}
              </p>
            </div>
            <Badge
              className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-3 py-1 rounded-full text-xs font-normal"
              data-testid="badge-module-count"
            >
              {formatNumber(modules.length)}{" "}
              {language === "lo" ? "ໂມດູນ" : "Modules"} /{" "}
              {formatNumber(totalMenuItems)}{" "}
              {language === "lo" ? "ເມນູ" : "Menus"}
            </Badge>
            <div className="flex gap-2 ml-auto items-center">
              {saveSuccess && (
                <span className="flex items-center gap-1.5 text-[#16a34a] text-xs bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg px-3 py-1.5">
                  <CheckCircleIcon className="size-4" />
                  {language === "lo"
                    ? "ບັນທຶກ ແລະ Apply ສຳເລັດ"
                    : "Saved & Applied"}
                </span>
              )}
              {hasChanges && (
                <Button
                  className="gap-2 rounded-lg bg-[#4f46e5] text-white text-xs sm:text-sm shadow-[#4f46e5]/30"
                  onClick={handleSave}
                  data-testid="button-save-config"
                >
                  <SaveIcon className="size-4" />
                  <span className="">
                    {language === "lo" ? "ບັນທຶກ & Apply ສິດ" : "Save & Apply"}
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 w-full">
          <Card
            className="border border-[#deddff] rounded-xl p-3 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-summary-total"
          >
            <div className="flex gap-3 items-center">
              <div className="bg-[rgba(241,240,255,0.99)] flex items-center justify-center rounded-xl size-10">
                <LayoutGridIcon className="size-5 text-[#4f46e5]" />
              </div>
              <div>
                <p className="text-xs text-[#616161]">
                  {language === "lo" ? "ໂມດູນທັງໝົດ" : "Total Modules"}
                </p>
                <p className="font-bold text-[#4f46e5] text-xl">
                  {formatNumber(modules.length)}
                </p>
              </div>
            </div>
          </Card>
          <Card
            className="border border-[#deddff] rounded-xl p-3 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-summary-enabled"
          >
            <div className="flex gap-3 items-center">
              <div className="bg-[#eefff5] flex items-center justify-center rounded-xl size-10">
                <ShieldCheckIcon className="size-5 text-[#16a34a]" />
              </div>
              <div>
                <p className="text-xs text-[#616161]">
                  {language === "lo" ? "ເປີດໃຊ້ງານ" : "Enabled"}
                </p>
                <p className="font-bold text-[#16a34a] text-xl">
                  {formatNumber(enabledCount)}
                </p>
              </div>
            </div>
          </Card>
          <Card
            className="border border-[#deddff] rounded-xl p-3 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-summary-disabled"
          >
            <div className="flex gap-3 items-center">
              <div className="bg-[#fef2f2] flex items-center justify-center rounded-xl size-10">
                <SettingsIcon className="size-5 text-[#dc2626]" />
              </div>
              <div>
                <p className="text-xs text-[#616161]">
                  {language === "lo" ? "ປິດໃຊ້ງານ" : "Disabled"}
                </p>
                <p className="font-bold text-[#dc2626] text-xl">
                  {formatNumber(disabledCount)}
                </p>
              </div>
            </div>
          </Card>
          <Card
            className="border border-[#deddff] rounded-xl p-3 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-summary-menus"
          >
            <div className="flex gap-3 items-center">
              <div className="bg-[#eff6ff] flex items-center justify-center rounded-xl size-10">
                <ToggleRightIcon className="size-5 text-[#2563eb]" />
              </div>
              <div>
                <p className="text-xs text-[#616161]">
                  {language === "lo" ? "ເມນູເປີດ" : "Menus Active"}
                </p>
                <p className="font-bold text-[#2563eb] text-xl">
                  {formatNumber(enabledMenuItems)}/{formatNumber(totalMenuItems)}
                </p>
              </div>
            </div>
          </Card>
          <Card
            className="border border-[#deddff] rounded-xl p-3 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-summary-roles"
          >
            <div className="flex gap-3 items-center">
              <div className="bg-[#fff7ed] flex items-center justify-center rounded-xl size-10">
                <UsersIcon className="size-5 text-[#d97706]" />
              </div>
              <div>
                <p className="text-xs text-[#616161]">
                  {language === "lo" ? "ບົດບາດ" : "Roles"}
                </p>
                <p className="font-bold text-[#d97706] text-xl">
                  {formatNumber(AVAILABLE_ROLES.length)}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === "lo"
                  ? "ຄົ້ນຫາໂມດູນ ຫຼື ເມນູ..."
                  : "Search module or menu..."
              }
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-white border border-[#e2e8f0] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] dark:bg-[#1a1d2e] dark:border-[#2d3348] dark:text-white"
              data-testid="input-search-module"
            />
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
          </div>

          <div className="flex gap-2 flex-wrap">
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="h-10 px-3 rounded-lg bg-white border border-[#e2e8f0] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 dark:bg-[#1a1d2e] dark:border-[#2d3348] dark:text-white"
              data-testid="select-role-filter"
            >
              <option value="all">
                {language === "lo" ? "ທຸກບົດບາດ" : "All Roles"}
              </option>
              {AVAILABLE_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {language === "lo" ? r.labelLo : r.label}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              className="h-10 text-xs gap-1.5 rounded-lg border-[#e2e8f0]"
              onClick={expandAll}
              data-testid="button-expand-all"
            >
              <ChevronDownIcon className="size-3.5" />
              <span className="">
                {language === "lo" ? "ເປີດທັງໝົດ" : "Expand All"}
              </span>
            </Button>
            <Button
              variant="outline"
              className="h-10 text-xs gap-1.5 rounded-lg border-[#e2e8f0]"
              onClick={collapseAll}
              data-testid="button-collapse-all"
            >
              <ChevronRightIcon className="size-3.5" />
              <span className="">
                {language === "lo" ? "ປິດທັງໝົດ" : "Collapse All"}
              </span>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {filteredModules.map((mod, modIndex) => {
            const IconComp = mod.icon;
            const isExpanded = expandedModules.has(mod.id);
            const dn = MODULE_DISPLAY_NAMES[mod.id];
            const moduleMenuItems = ALL_MENU_ITEMS.filter(
              (mi) => mi.moduleId === mod.id,
            );
            const moduleMenuStates = menuItems.filter((mi) =>
              moduleMenuItems.some((def) => def.route === mi.route),
            );
            const enabledMenuCount = moduleMenuStates.filter(
              (mi) => mi.enabled,
            ).length;
            const subSections = [
              ...new Set(
                moduleMenuItems.map((mi) => mi.subSection).filter(Boolean),
              ),
            ] as string[];
            const hasSubSections = subSections.length > 0;

            const roleColumns =
              selectedRole === "all"
                ? AVAILABLE_ROLES
                : AVAILABLE_ROLES.filter((r) => r.id === selectedRole);

            return (
              <Card
                key={mod.id}
                className={`border rounded-xl overflow-visible shadow-none ${mod.enabled ? "border-[#e2e8f0] bg-white dark:bg-[#1a1d2e]" : "border-[#fecaca] bg-[#fefefe] dark:bg-[#1a1d2e]/60"}`}
                data-testid={`card-module-${mod.id}`}
              >
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div
                        className={`${mod.enabled ? "bg-[#eef2ff]" : "bg-[#f1f5f9]"} rounded-xl p-2.5 shrink-0`}
                      >
                        <IconComp
                          className={`size-5 ${mod.enabled ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[#94a3b8] text-xs font-medium">
                            {String(modIndex + 1).padStart(2, "0")}
                          </span>
                          <h3
                            className="font-semibold text-[#202020] dark:text-white text-base"
                            data-testid={`text-module-name-${mod.id}`}
                          >
                            {language === "lo" ? dn.lo : dn.en}
                          </h3>
                          <Badge className="bg-[#f1f5f9] hover:bg-[#f1f5f9] text-[#64748b] text-[10px] font-normal px-1.5 py-0 rounded dark:bg-[#2d3348]">
                            {formatNumber(enabledMenuCount)}/
                            {formatNumber(moduleMenuItems.length)}{" "}
                            {language === "lo" ? "ເມນູ" : "menus"}
                          </Badge>
                        </div>
                        <p
                          className="text-xs text-[#64748b]"
                          data-testid={`text-module-name-en-${mod.id}`}
                        >
                          {language === "lo" ? dn.en : dn.lo}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => toggleModuleEnabled(mod.id)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 ${
                          mod.enabled ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"
                        }`}
                        data-testid={`toggle-module-${mod.id}`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white dark:bg-[#1a1d2e] transition-transform ${mod.enabled ? "translate-x-6" : "translate-x-1"}`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-3 mb-3">
                    <p className="text-xs text-[#475569] font-medium mb-2">
                      {language === "lo"
                        ? "ບົດບາດທີ່ເຂົ້າເຖິງໂມດູນ:"
                        : "Module access by role:"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {AVAILABLE_ROLES.map((role) => {
                        const roleConfig = mod.roles.find(
                          (r) => r.roleId === role.id,
                        );
                        const isEnabled = roleConfig?.enabled ?? false;
                        return (
                          <label
                            key={role.id}
                            className="flex items-center gap-1.5 cursor-pointer select-none"
                            data-testid={`checkbox-role-${mod.id}-${role.id}`}
                          >
                            <input
                              type="checkbox"
                              checked={isEnabled}
                              onChange={() => toggleRoleAccess(mod.id, role.id)}
                              disabled={!mod.enabled}
                              className="size-3.5 rounded border-[#cbd5e1] text-[#4f46e5] focus:ring-[#4f46e5]/20 disabled:opacity-40"
                            />
                            <span
                              className={` text-xs ${mod.enabled ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
                            >
                              {language === "lo" ? role.labelLo : role.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge
                      className={`text-xs font-normal px-2 py-0.5 rounded ${
                        mod.enabled
                          ? "bg-[#dcfce7] text-[#16a34a]"
                          : "bg-[#fef2f2] text-[#dc2626]"
                      }`}
                      data-testid={`badge-status-${mod.id}`}
                    >
                      {mod.enabled
                        ? language === "lo"
                          ? "ເປີດໃຊ້ງານ"
                          : "Enabled"
                        : language === "lo"
                          ? "ປິດໃຊ້ງານ"
                          : "Disabled"}
                    </Badge>

                    {mod.enabled && (
                      <>
                        <Button
                          variant="ghost"
                          className="h-7 px-2 text-xs text-[#4f46e5] gap-1 rounded-lg"
                          onClick={() => toggleExpanded(mod.id)}
                          data-testid={`button-expand-${mod.id}`}
                        >
                          {isExpanded ? (
                            <ChevronDownIcon className="size-3.5" />
                          ) : (
                            <ChevronRightIcon className="size-3.5" />
                          )}
                          <span className="">
                            {isExpanded
                              ? language === "lo"
                                ? "ซ่ອນເມນູ"
                                : "Hide menus"
                              : language === "lo"
                                ? "ຈັດການເມນູ"
                                : "Manage menus"}
                          </span>
                        </Button>

                        {isExpanded && (
                          <div className="flex gap-1 ml-auto">
                            <Button
                              variant="ghost"
                              className="h-6 px-2 text-[10px] text-[#16a34a] gap-1 rounded"
                              onClick={() =>
                                toggleAllMenuItemsInModule(mod.id, true)
                              }
                              data-testid={`button-enable-all-${mod.id}`}
                            >
                              <ToggleRightIcon className="size-3" />
                              <span className="">
                                {language === "lo"
                                  ? "ເປີດທັງໝົດ"
                                  : "Enable all"}
                              </span>
                            </Button>
                            <Button
                              variant="ghost"
                              className="h-6 px-2 text-[10px] text-[#dc2626] gap-1 rounded"
                              onClick={() =>
                                toggleAllMenuItemsInModule(mod.id, false)
                              }
                              data-testid={`button-disable-all-${mod.id}`}
                            >
                              <ToggleLeftIcon className="size-3" />
                              <span className="">
                                {language === "lo"
                                  ? "ປິດທັງໝົດ"
                                  : "Disable all"}
                              </span>
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {mod.enabled && isExpanded && (
                    <div className="mt-3 border-t border-[#e2e8f0] dark:border-[#2d3348] pt-3">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-xs text-[#475569] font-medium">
                          {language === "lo"
                            ? "ເມນູ Sidebar ໃນໂມດູນນີ້:"
                            : "Sidebar menus in this module:"}
                        </p>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                              <th className="text-left py-2 px-2 font-medium text-[#475569] min-w-[200px]">
                                {language === "lo" ? "ເມນູ" : "Menu Item"}
                              </th>
                              <th className="text-center py-2 px-2 font-medium text-[#475569] w-16">
                                {language === "lo" ? "ສະຖານະ" : "Status"}
                              </th>
                              {roleColumns.map((role) => (
                                <th
                                  key={role.id}
                                  className="text-center py-2 px-1 font-medium text-[#475569] min-w-[70px]"
                                >
                                  <div className="flex flex-col items-center gap-0.5">
                                    <span className="text-[10px]">
                                      {language === "lo"
                                        ? role.labelLo
                                        : role.label}
                                    </span>
                                    <div className="flex gap-0.5">
                                      <button
                                        onClick={() =>
                                          toggleAllMenuRolesInModule(
                                            mod.id,
                                            role.id,
                                            true,
                                          )
                                        }
                                        className="text-[8px] text-[#16a34a] hover:underline"
                                        title={
                                          language === "lo"
                                            ? "ເປີດທັງໝົດ"
                                            : "Enable all"
                                        }
                                        data-testid={`btn-enable-role-${mod.id}-${role.id}`}
                                      >
                                        <CheckCircleIcon className="size-3" />
                                      </button>
                                      <button
                                        onClick={() =>
                                          toggleAllMenuRolesInModule(
                                            mod.id,
                                            role.id,
                                            false,
                                          )
                                        }
                                        className="text-[8px] text-[#dc2626] hover:underline"
                                        title={
                                          language === "lo"
                                            ? "ປິດທັງໝົດ"
                                            : "Disable all"
                                        }
                                        data-testid={`btn-disable-role-${mod.id}-${role.id}`}
                                      >
                                        <XCircleIcon className="size-3" />
                                      </button>
                                    </div>
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {hasSubSections ? (
                              <>
                                {moduleMenuItems
                                  .filter((mi) => !mi.subSection)
                                  .map((def) => {
                                    const state = menuItems.find(
                                      (mi) => mi.route === def.route,
                                    );
                                    return (
                                      <MenuTableRow
                                        key={def.route}
                                        def={def}
                                        state={state}
                                        roleColumns={roleColumns}
                                        language={language}
                                        onToggle={() =>
                                          toggleMenuItemEnabled(def.route)
                                        }
                                        onToggleRole={(roleId) =>
                                          toggleMenuItemRole(def.route, roleId)
                                        }
                                      />
                                    );
                                  })}
                                {subSections.map((sub) => {
                                  const subLabel = SUB_SECTION_LABELS[sub];
                                  const subMenuDefs = moduleMenuItems.filter(
                                    (mi) => mi.subSection === sub,
                                  );
                                  return [
                                    <tr key={`sub-header-${sub}`}>
                                      <td
                                        colSpan={2 + roleColumns.length}
                                        className="pt-3 pb-1 px-2"
                                      >
                                        <span className="text-[11px] font-semibold text-[#4f46e5] uppercase tracking-wider">
                                          {subLabel
                                            ? language === "lo"
                                              ? subLabel.lo
                                              : subLabel.en
                                            : sub}
                                        </span>
                                      </td>
                                    </tr>,
                                    ...subMenuDefs.map((def) => {
                                      const state = menuItems.find(
                                        (mi) => mi.route === def.route,
                                      );
                                      return (
                                        <MenuTableRow
                                          key={def.route}
                                          def={def}
                                          state={state}
                                          roleColumns={roleColumns}
                                          language={language}
                                          onToggle={() =>
                                            toggleMenuItemEnabled(def.route)
                                          }
                                          onToggleRole={(roleId) =>
                                            toggleMenuItemRole(
                                              def.route,
                                              roleId,
                                            )
                                          }
                                          indent
                                        />
                                      );
                                    }),
                                  ];
                                })}
                              </>
                            ) : (
                              moduleMenuItems.map((def) => {
                                const state = menuItems.find(
                                  (mi) => mi.route === def.route,
                                );
                                return (
                                  <MenuTableRow
                                    key={def.route}
                                    def={def}
                                    state={state}
                                    roleColumns={roleColumns}
                                    language={language}
                                    onToggle={() =>
                                      toggleMenuItemEnabled(def.route)
                                    }
                                    onToggleRole={(roleId) =>
                                      toggleMenuItemRole(def.route, roleId)
                                    }
                                  />
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};

function MenuTableRow({
  def,
  state,
  roleColumns,
  language,
  onToggle,
  onToggleRole,
  indent,
}: {
  def: { route: string; nameLao: string; nameEn: string };
  state: MenuItemState | undefined;
  roleColumns: typeof AVAILABLE_ROLES;
  language: string;
  onToggle: () => void;
  onToggleRole: (roleId: string) => void;
  indent?: boolean;
}) {
  const isEnabled = state?.enabled ?? true;
  const routeKey = def.route.replace(/\//g, "").replace(/-/g, "_") || "home";

  return (
    <tr
      className={`border-b border-[#f1f5f9] dark:border-[#2d3348]/50 hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors ${!isEnabled ? "opacity-60" : ""}`}
      data-testid={`menu-row-${routeKey}`}
    >
      <td className={`py-2 ${indent ? "pl-5" : "pl-2"} pr-2`}>
        <div className="flex flex-col">
          <span
            className={` text-xs ${isEnabled ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}`}
          >
            {language === "lo" ? def.nameLao : def.nameEn}
          </span>
          <span
            className={` text-[10px] ${isEnabled ? "text-[#94a3b8]" : "text-[#cbd5e1]"}`}
          >
            {language === "lo" ? def.nameEn : def.nameLao}{" "}
            <span className="text-[#cbd5e1]">{def.route}</span>
          </span>
        </div>
      </td>
      <td className="py-2 px-2 text-center">
        <button
          onClick={onToggle}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 ${isEnabled ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"}`}
          data-testid={`toggle-menu-${routeKey}`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#1a1d2e] transition-transform ${isEnabled ? "translate-x-[18px]" : "translate-x-[3px]"}`}
          />
        </button>
      </td>
      {roleColumns.map((role) => {
        const roleConfig = state?.roles.find((r) => r.roleId === role.id);
        const roleEnabled = roleConfig?.enabled ?? true;
        return (
          <td key={role.id} className="py-2 px-1 text-center">
            <button
              onClick={() => onToggleRole(role.id)}
              disabled={!isEnabled}
              className="mx-auto flex items-center justify-center"
              data-testid={`role-toggle-${routeKey}-${role.id}`}
            >
              {roleEnabled && isEnabled ? (
                <EyeIcon className="size-4 text-[#4f46e5]" />
              ) : (
                <EyeOffIcon className="size-4 text-[#cbd5e1]" />
              )}
            </button>
          </td>
        );
      })}
    </tr>
  );
}
