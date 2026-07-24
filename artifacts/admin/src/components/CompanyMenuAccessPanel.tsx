import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Building2,
  Building,
  Save,
  RotateCcw,
  Loader2,
  Eye,
  EyeOff,
  Info,
  Globe2,
  Truck,
  Boxes,
  FileText,
  Route as RouteIcon,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Layers,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import {
  PORTAL_MENU_CATALOG,
  TRANSPORT_MENU_CATALOG,
  portalCatalogForType as catalogForType,
  portalRoutesForCatalog as routesForCatalog,
  type PortalMenuGroup as MenuCatalogGroup,
  type PortalCompanyType as CompanyType,
} from "@/lib/portalMenuCatalog";
import { formatNumber } from "@/lib/utils";


interface MenuAccessEntry {
  route: string;
  canView: boolean;
}

interface CompanyLite {
  id: number;
  nameLao: string;
  nameEn?: string;
  tin?: string;
  concessionName?: string;
  matchedEmail?: string;
  companyType?: string;
}

// system_config key holding the "default for all companies" list. Must match
// COMPANY_MENU_DEFAULT_KEY in mts-api-v3/src/lib/company-menu-access.ts.
const COMPANY_MENU_DEFAULT_KEY = "portal_company_menu_default";
const TRANSPORT_MENU_DEFAULT_KEY = "portal_transport_menu_default";

function defaultKeyForType(type: CompanyType): string {
  return type === "transport"
    ? TRANSPORT_MENU_DEFAULT_KEY
    : COMPANY_MENU_DEFAULT_KEY;
}

/** Build the default access map (every menu in the catalog visible = baseline). */
function defaultAccessMap(routes: string[]): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const route of routes) map[route] = true;
  return map;
}

/** Apply a stored {route,canView} list onto a fresh baseline map. */
function applyEntries(
  list: MenuAccessEntry[],
  routes: string[],
): {
  map: Record<string, boolean>;
  customized: boolean;
} {
  const map = defaultAccessMap(routes);
  let customized = false;
  for (const entry of list) {
    if (entry && typeof entry.route === "string" && entry.route in map) {
      map[entry.route] = entry.canView === true;
      customized = true;
    }
  }
  return { map, customized };
}

// ─── Visual metadata ─────────────────────────────────────────────────────────
// Company-type accent + icon, echoing the mining/transport pills used elsewhere.
const TYPE_META: Record<
  CompanyType,
  { color: string; lo: string; en: string; Icon: typeof Boxes }
> = {
  mining: {
    color: "#059669",
    lo: "ຂຸດຄົ້ນ / ການຄ້າ",
    en: "Mining / Trading",
    Icon: Boxes,
  },
  transport: {
    color: "#d97706",
    lo: "ຂົນສົ່ງ",
    en: "Transport",
    Icon: Truck,
  },
};

const COMPANY_ACCENT = "#4f46e5";

// Per-group accent + icon so the right-hand matrix reads like the internal
// AccessManagementPanel's colorful group headers.
const GROUP_STYLE: Record<string, { color: string; Icon: typeof Layers }> = {
  company: { color: "#2563eb", Icon: Building2 },
  production: { color: "#7c3aed", Icon: Boxes },
  sales: { color: "#059669", Icon: FileText },
  transport: { color: "#0891b2", Icon: RouteIcon },
};
function groupStyle(id: string) {
  return GROUP_STYLE[id] ?? { color: COMPANY_ACCENT, Icon: Layers };
}

// The active edit target — either the all-companies default for a company type,
// or one specific company. Replaces the old mode/defaultType/selected trio so
// the left list can present both kinds of target in a single selectable column.
type Target =
  | { kind: "default"; type: CompanyType }
  | { kind: "company"; company: CompanyLite };

function targetKey(t: Target): string {
  return t.kind === "default" ? `default:${t.type}` : `company:${t.company.id}`;
}

export function CompanyMenuAccessPanel() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();

  const [target, setTarget] = useState<Target>({
    kind: "default",
    type: "mining",
  });

  // Company search + browse state (right-hand company picker in the left rail).
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CompanyLite[]>([]);
  const [searching, setSearching] = useState(false);
  const [browseList, setBrowseList] = useState<CompanyLite[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);

  // Toggle state for whichever target is loaded, plus the last-saved baseline
  // so we can show an accurate dirty/unsaved indicator.
  const [access, setAccess] = useState<Record<string, boolean>>(() =>
    defaultAccessMap(routesForCatalog(PORTAL_MENU_CATALOG)),
  );
  const [baseline, setBaseline] = useState<Record<string, boolean>>(() =>
    defaultAccessMap(routesForCatalog(PORTAL_MENU_CATALOG)),
  );
  const [customized, setCustomized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The company TYPE whose catalog is active (drives which menus are shown).
  const menuType: CompanyType =
    target.kind === "default"
      ? target.type
      : (target.company.companyType as CompanyType) === "transport"
        ? "transport"
        : "mining";
  const catalog = catalogForType(menuType);
  const catalogRoutes = useMemo(() => routesForCatalog(catalog), [catalog]);

  // ── Load the access map for the active target ──
  const loadTarget = useCallback(async (t: Target) => {
    setLoading(true);
    try {
      if (t.kind === "default") {
        const routes = routesForCatalog(catalogForType(t.type));
        const res = await fetch(
          `/api/system-config/${defaultKeyForType(t.type)}`,
          { credentials: "include" },
        );
        const body = res.ok ? await res.json() : null;
        const list: MenuAccessEntry[] = Array.isArray(body) ? body : [];
        const { map, customized } = applyEntries(list, routes);
        setAccess(map);
        setBaseline(map);
        setCustomized(customized);
      } else {
        const company = t.company;
        const routes = routesForCatalog(
          catalogForType(
            company.companyType === "transport" ? "transport" : "mining",
          ),
        );
        const res = await fetch(`/api/companies/${company.id}/menu-access`, {
          credentials: "include",
        });
        const body = res.ok ? await res.json() : null;
        const list: MenuAccessEntry[] = Array.isArray(body?.menuAccess)
          ? body.menuAccess
          : [];
        const { map, customized } = applyEntries(list, routes);
        setAccess(map);
        setBaseline(map);
        setCustomized(customized);
      }
    } catch {
      const routes =
        t.kind === "default"
          ? routesForCatalog(catalogForType(t.type))
          : routesForCatalog(PORTAL_MENU_CATALOG);
      const map = defaultAccessMap(routes);
      setAccess(map);
      setBaseline(map);
      setCustomized(false);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever the target identity changes.
  const tKey = targetKey(target);
  useEffect(() => {
    loadTarget(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tKey]);

  // Load the list of companies that have a portal user account (shown in the
  // left rail's company picker when nothing is searched).
  useEffect(() => {
    let alive = true;
    setBrowseLoading(true);
    fetch(`/api/portal/companies-by-user`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (!alive) return;
        setBrowseList(Array.isArray(body?.companies) ? body.companies : []);
      })
      .catch(() => alive && setBrowseList([]))
      .finally(() => alive && setBrowseLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  // Debounced company search (name / TIN / login email).
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const [byCompany, byUser] = await Promise.all([
          fetch(`/api/companies?search=${encodeURIComponent(q)}&pageSize=15`, {
            credentials: "include",
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          fetch(`/api/portal/companies-by-user?q=${encodeURIComponent(q)}`, {
            credentials: "include",
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);
        const companyRows: CompanyLite[] = Array.isArray(byCompany?.data)
          ? byCompany.data
          : Array.isArray(byCompany)
            ? byCompany
            : [];
        const userRows: CompanyLite[] = Array.isArray(byUser?.companies)
          ? byUser.companies
          : [];
        // Login matches first (they carry the searched email hint), then
        // name/TIN matches not already included.
        const merged: CompanyLite[] = [];
        const seen = new Set<number>();
        for (const c of [...userRows, ...companyRows]) {
          if (c && typeof c.id === "number" && !seen.has(c.id)) {
            seen.add(c.id);
            merged.push(c);
          }
        }
        setResults(merged.slice(0, 15));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const selectCompany = (company: CompanyLite) => {
    setQuery("");
    setResults([]);
    setTarget({ kind: "company", company });
  };

  const visibleCount = catalogRoutes.filter((r) => access[r] !== false).length;

  const dirty = useMemo(
    () =>
      catalogRoutes.some(
        (r) => (access[r] !== false) !== (baseline[r] !== false),
      ),
    [access, baseline, catalogRoutes],
  );

  const toggle = (route: string) =>
    setAccess((prev) => ({ ...prev, [route]: prev[route] === false }));

  const setAll = (val: boolean) => {
    const map: Record<string, boolean> = { ...access };
    for (const route of catalogRoutes) map[route] = val;
    setAccess(map);
  };

  const toggleGroupAll = (group: MenuCatalogGroup) => {
    const allOn = group.items.every((it) => access[it.route] !== false);
    setAccess((prev) => {
      const n = { ...prev };
      for (const it of group.items) n[it.route] = !allOn;
      return n;
    });
  };

  const groupOnCount = (group: MenuCatalogGroup) =>
    group.items.filter((it) => access[it.route] !== false).length;

  const targetName =
    target.kind === "default"
      ? isLo
        ? "ທຸກບໍລິສັດ"
        : "all companies"
      : (target.company.nameLao ?? target.company.concessionName ?? "");

  const buildList = (): MenuAccessEntry[] =>
    catalogRoutes.map((route) => ({
      route,
      canView: access[route] !== false,
    }));

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const list = buildList();
      let res: Response;
      if (target.kind === "default") {
        res = await fetch(
          `/api/system-config/${defaultKeyForType(target.type)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(list),
          },
        );
      } else {
        res = await fetch(`/api/companies/${target.company.id}/menu-access`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ menuAccess: list }),
        });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const saved = defaultAccessMap(catalogRoutes);
      for (const route of catalogRoutes) saved[route] = access[route] !== false;
      setBaseline(saved);
      setCustomized(true);
      toast({
        title: isLo ? "ບັນທຶກສຳເລັດ" : "Saved",
        description: isLo
          ? `ອັບເດດເມນູຂອງ ${targetName} ແລ້ວ — ຈະມີຜົນເມື່ອຜູ້ໃຊ້ໂຫຼດ Portal ຄັ້ງຕໍ່ໄປ`
          : `Menu access for ${targetName} updated — applies on next portal load.`,
      });
    } catch (err) {
      toast({
        title: isLo ? "ບັນທຶກລົ້ມເຫຼວ" : "Save failed",
        description: String(err),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, access, catalogRoutes, isLo, targetName, toast]);

  const resetToDefault = useCallback(async () => {
    setSaving(true);
    try {
      let res: Response;
      if (target.kind === "default") {
        // Clear this type's default (empty list normalizes to "unset").
        res = await fetch(
          `/api/system-config/${defaultKeyForType(target.type)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify([]),
          },
        );
      } else {
        res = await fetch(`/api/companies/${target.company.id}/menu-access`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ menuAccess: null }),
        });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const map = defaultAccessMap(catalogRoutes);
      setAccess(map);
      setBaseline(map);
      setCustomized(false);
      toast({
        title: isLo ? "ຣີເຊັດແລ້ວ" : "Reset",
        description:
          target.kind === "default"
            ? isLo
              ? "ລຶບຄ່າເລີ່ມຕົ້ນທຸກບໍລິສັດແລ້ວ (ເຫັນທຸກເມນູ)"
              : "Cleared the all-companies default (all menus visible)."
            : isLo
              ? `${targetName} ກັບໄປໃຊ້ຄ່າເລີ່ມຕົ້ນທຸກບໍລິສັດ`
              : `${targetName} reverted to the all-companies default.`,
      });
    } catch (err) {
      toast({
        title: isLo ? "ຣີເຊັດລົ້ມເຫຼວ" : "Reset failed",
        description: String(err),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, catalogRoutes, isLo, targetName, toast]);

  // ── Active-target banner metadata ──
  const activeColor =
    target.kind === "default" ? TYPE_META[target.type].color : COMPANY_ACCENT;
  const ActiveIcon = target.kind === "default" ? Globe2 : Building2;
  const activeName =
    target.kind === "default"
      ? isLo
        ? "ທຸກບໍລິສັດ"
        : "All companies"
      : target.company.nameLao ||
        target.company.concessionName ||
        `#${target.company.id}`;
  const activeSub =
    target.kind === "default"
      ? isLo
        ? TYPE_META[target.type].lo
        : TYPE_META[target.type].en
      : target.company.tin
        ? `TIN ${target.company.tin}`
        : `ID ${target.company.id}`;

  const companyList = query.trim().length >= 2 ? results : browseList;

  return (
    <div className="flex flex-col gap-3 min-h-0">
      <div className="flex gap-3 min-h-0">
        {/* ─── Left: target list ─── */}
        <div className="w-[224px] shrink-0 flex flex-col gap-2">
          {/* Defaults */}
          <p className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wide px-0.5">
            {isLo ? "ຄ່າເລີ່ມຕົ້ນ (ທຸກບໍລິສັດ)" : "Defaults (all companies)"}
          </p>
          <div className="flex flex-col gap-1">
            {(["mining", "transport"] as CompanyType[]).map((type) => {
              const meta = TYPE_META[type];
              const isSelected =
                target.kind === "default" && target.type === type;
              return (
                <button
                  key={type}
                  onClick={() => setTarget({ kind: "default", type })}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all duration-150
                    ${isSelected ? "border-current shadow-sm" : "border-transparent hover:border-[#e2e8f0] dark:border-[#2d3348] dark:hover:border-[#2d3348] hover:bg-white dark:bg-[#1a1d2e] dark:hover:bg-[#131629]"}`}
                  style={
                    isSelected
                      ? { background: `${meta.color}14`, borderColor: meta.color }
                      : {}
                  }
                >
                  <div
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors"
                    style={{
                      background: isSelected ? meta.color : `${meta.color}20`,
                    }}
                  >
                    <Globe2
                      className="w-3.5 h-3.5"
                      style={{ color: isSelected ? "white" : meta.color }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-[11px] font-semibold truncate ${isSelected ? "text-[#1e293b] dark:text-white" : "text-[#475569] dark:text-[#94a3b8]"}`}
                    >
                      {isLo ? meta.lo : meta.en}
                    </p>
                    <span className="text-[9px] text-[#94a3b8]">
                      {isLo ? "ຄ່າເລີ່ມຕົ້ນ" : "Default baseline"}
                    </span>
                  </div>
                  {isSelected && (
                    <ChevronRight
                      className="w-3 h-3 shrink-0"
                      style={{ color: meta.color }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Specific company */}
          <p className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wide px-0.5 mt-1">
            {isLo ? "ລາຍບໍລິສັດ" : "Specific company"}
          </p>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isLo ? "ຄົ້ນຫາ ຊື່ / TIN / email" : "Search name / TIN / email"
              }
              className="w-full h-8 pl-8 pr-7 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#0f1120] text-[11px] text-[#0f172a] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all"
            />
            {searching && (
              <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] animate-spin" />
            )}
          </div>

          <div
            className="flex flex-col gap-1 overflow-y-auto"
            style={{ maxHeight: "calc(100vh - 420px)" }}
          >
            {browseLoading && companyList.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-[#94a3b8]">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : companyList.length === 0 ? (
              <div className="flex items-start gap-1.5 text-[10px] text-[#94a3b8] px-1.5 py-4">
                <Info className="w-3.5 h-3.5 shrink-0 mt-px" />
                {query.trim().length >= 2
                  ? isLo
                    ? "ບໍ່ພົບບໍລິສັດ"
                    : "No companies found"
                  : isLo
                    ? "ຍັງບໍ່ມີຜູ້ໃຊ້ບໍລິສັດ"
                    : "No company users yet"}
              </div>
            ) : (
              companyList.map((c) => {
                const isSelected =
                  target.kind === "company" && target.company.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => selectCompany(c)}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all duration-150
                      ${isSelected ? "border-current shadow-sm" : "border-transparent hover:border-[#e2e8f0] dark:border-[#2d3348] dark:hover:border-[#2d3348] hover:bg-white dark:bg-[#1a1d2e] dark:hover:bg-[#131629]"}`}
                    style={
                      isSelected
                        ? {
                            background: `${COMPANY_ACCENT}14`,
                            borderColor: COMPANY_ACCENT,
                          }
                        : {}
                    }
                  >
                    <div
                      className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        background: isSelected
                          ? COMPANY_ACCENT
                          : `${COMPANY_ACCENT}20`,
                      }}
                    >
                      <Building
                        className="w-3.5 h-3.5"
                        style={{ color: isSelected ? "white" : COMPANY_ACCENT }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-[11px] font-semibold truncate ${isSelected ? "text-[#1e293b] dark:text-white" : "text-[#475569] dark:text-[#94a3b8]"}`}
                      >
                        {c.nameLao || c.concessionName || `#${c.id}`}
                      </p>
                      <span className="text-[9px] text-[#94a3b8] truncate block">
                        {c.tin ? `TIN ${c.tin}` : `ID ${c.id}`}
                        {c.matchedEmail ? ` · ${c.matchedEmail}` : ""}
                      </span>
                    </div>
                    {isSelected && (
                      <ChevronRight
                        className="w-3 h-3 shrink-0"
                        style={{ color: COMPANY_ACCENT }}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ─── Right: detail ─── */}
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          {/* Target banner */}
          <div
            className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 rounded-xl border shadow-sm"
            style={{
              background: `${activeColor}12`,
              borderColor: `${activeColor}40`,
            }}
          >
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: activeColor }}
            >
              <ActiveIcon className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold text-[#1e293b] dark:text-white truncate">
                {activeName}
              </p>
              <p className="text-[10px] text-[#64748b] truncate">
                {activeSub}
                <span className="mx-1.5 text-[#cbd5e1]">·</span>
                {isLo ? "ເຫັນ" : "Visible"} {visibleCount}/
                {catalogRoutes.length}
                {customized ? (
                  <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] bg-indigo-100 text-indigo-600 font-semibold">
                    {isLo ? "ກຳນົດເອງ" : "Customized"}
                  </span>
                ) : (
                  <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b] font-semibold">
                    {target.kind === "default"
                      ? isLo
                        ? "ຄ່າມາດຕະຖານ"
                        : "Default"
                      : isLo
                        ? "ຕາມຄ່າເລີ່ມຕົ້ນ"
                        : "Follows default"}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setAll(true)}
                disabled={loading}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#16a34a] border border-[#bbf7d0] bg-white/60 dark:bg-[#12141f]/60 hover:bg-white dark:bg-[#1a1d2e] transition-all disabled:opacity-50"
              >
                <Eye className="w-3 h-3" />
                {isLo ? "ເປີດໝົດ" : "All on"}
              </button>
              <button
                onClick={() => setAll(false)}
                disabled={loading}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#64748b] border border-[#e2e8f0] dark:border-[#2d3348] bg-white/60 dark:bg-[#12141f]/60 hover:bg-white dark:bg-[#1a1d2e] transition-all disabled:opacity-50"
              >
                <EyeOff className="w-3 h-3" />
                {isLo ? "ປິດໝົດ" : "All off"}
              </button>
              <button
                onClick={resetToDefault}
                disabled={saving || loading || !customized}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#64748b] border border-[#e2e8f0] dark:border-[#2d3348] bg-white/60 dark:bg-[#12141f]/60 hover:bg-white dark:bg-[#1a1d2e] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3 h-3" />
                {target.kind === "default"
                  ? isLo
                    ? "ລຶບຄ່າເລີ່ມຕົ້ນ"
                    : "Clear default"
                  : isLo
                    ? "ໃຊ້ຄ່າເລີ່ມຕົ້ນ"
                    : "Use default"}
              </button>
              <button
                onClick={save}
                disabled={saving || loading || !dirty}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all
                  ${saving || loading || !dirty ? "bg-[#e2e8f0] text-[#94a3b8] cursor-not-allowed" : "bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca] cursor-pointer shadow-sm"}`}
              >
                {saving ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Save className="w-3 h-3" />
                )}
                {saving
                  ? isLo
                    ? "ກຳລັງ Sync..."
                    : "Syncing..."
                  : isLo
                    ? "ບັນທຶກ"
                    : "Save"}
              </button>
            </div>
          </div>

          {/* Context hint — mirrors the internal panel's contextual banner */}
          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-[#eff6ff] dark:bg-[#0f1830] border border-[#bfdbfe] dark:border-[#1e3a5f]">
            <Info className="w-3.5 h-3.5 text-[#2563eb] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#1e40af] dark:text-[#93c5fd] leading-4">
              {target.kind === "default"
                ? isLo
                  ? "ນີ້ຄືຄ່າເລີ່ມຕົ້ນທີ່ທຸກບໍລິສັດປະເພດນີ້ໄດ້ຮັບ ຖ້າບໍ່ໄດ້ກຳນົດເປັນລາຍບໍລິສັດ"
                  : "Baseline every company of this type inherits unless overridden per-company."
                : customized
                  ? isLo
                    ? "ບໍລິສັດນີ້ກຳນົດເມນູເອງ — ທັບຄ່າເລີ່ມຕົ້ນ"
                    : "This company has its own menu override (overrides the default)."
                  : isLo
                    ? "ຕາມຄ່າເລີ່ມຕົ້ນ — ການປັບຈະສ້າງການກຳນົດສະເພາະບໍລິສັດ"
                    : "Following the all-companies default — toggling creates a per-company override."}
            </p>
          </div>

          {/* Menu matrix */}
          {loading ? (
            <div className="flex items-center justify-center py-14 text-[#94a3b8]">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : (
            <div
              className="flex flex-col gap-2 overflow-y-auto"
              style={{ maxHeight: "calc(100vh - 440px)", minHeight: 200 }}
            >
              {catalog.map((group) => {
                const { color, Icon } = groupStyle(group.id);
                const isOpen = openGroups[group.id] ?? true;
                const onCount = groupOnCount(group);
                const allOn = onCount === group.items.length;
                return (
                  <div
                    key={group.id}
                    className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden shadow-sm"
                  >
                    {/* Group header */}
                    <div
                      className="flex items-center gap-2 px-3 py-2.5 cursor-pointer select-none"
                      style={{
                        background: `${color}12`,
                        borderBottom: isOpen ? `1px solid ${color}33` : "none",
                      }}
                      onClick={() =>
                        setOpenGroups((p) => ({
                          ...p,
                          [group.id]: !isOpen,
                        }))
                      }
                    >
                      <div
                        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          background: "white",
                          border: `1.5px solid ${color}55`,
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" style={{ color }} />
                      </div>
                      <div className="flex-1 min-w-0 flex items-center gap-1.5">
                        <span
                          className="text-[11px] font-bold truncate"
                          style={{ color }}
                        >
                          {isLo ? group.lo : group.en}
                        </span>
                        <span
                          className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold shrink-0"
                          style={{ background: `${color}22`, color }}
                        >
                          {formatNumber(onCount)}/{group.items.length}
                        </span>
                      </div>
                      {/* Group-level all toggle */}
                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          className="text-[9px] hidden sm:inline"
                          style={{ color: `${color}cc` }}
                        >
                          {isLo ? "ທັງໝົດ" : "All"}
                        </span>
                        <Switch
                          checked={allOn}
                          onCheckedChange={() => toggleGroupAll(group)}
                        />
                      </div>
                      {isOpen ? (
                        <ChevronUp
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: `${color}99` }}
                        />
                      ) : (
                        <ChevronDown
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: `${color}99` }}
                        />
                      )}
                    </div>

                    {/* Group items */}
                    {isOpen && (
                      <div className="bg-white dark:bg-[#131629]">
                        {group.items.map((item, idx) => {
                          const on = access[item.route] !== false;
                          return (
                            <div
                              key={item.route}
                              onClick={() => toggle(item.route)}
                              className={`flex items-center justify-between gap-3 px-3 py-2 border-t cursor-pointer transition-colors
                                ${idx % 2 === 0 ? "bg-white dark:bg-[#131629]" : "bg-[#f8fafc] dark:bg-[#0f111a]"}
                                hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35] border-[#e2e8f0] dark:border-[#2d3348]`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                {on ? (
                                  <Eye className="w-3.5 h-3.5 text-[#16a34a] shrink-0" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5 text-[#cbd5e1] shrink-0" />
                                )}
                                <span className="min-w-0">
                                  <p
                                    className={`text-[11px] font-semibold truncate ${on ? "text-[#334155] dark:text-[#e2e8f0]" : "text-[#94a3b8] line-through"}`}
                                  >
                                    {isLo ? item.lo : item.en}
                                  </p>
                                  <p className="text-[9px] text-[#94a3b8] truncate">
                                    {item.route}
                                  </p>
                                </span>
                              </span>
                              <span className="pointer-events-none shrink-0">
                                <Switch checked={on} />
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Unsaved changes banner */}
          {dirty && !loading && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1e293b] border border-[#2d3348] shadow-md">
              <div className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-[11px] text-white">
                  {isLo ? "ມີການປ່ຽນທີ່ຍັງບໍ່ໄດ້ບັນທຶກ" : "Unsaved changes"}
                </span>
              </div>
              <button
                onClick={save}
                disabled={saving}
                className="flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-semibold bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca]"
              >
                {saving ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Save className="w-3 h-3" />
                )}
                {saving
                  ? isLo
                    ? "ກຳລັງ Sync..."
                    : "Syncing..."
                  : isLo
                    ? "ບັນທຶກ"
                    : "Save Now"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
