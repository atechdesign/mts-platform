import { useMemo, useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldIcon,
  CheckIcon,
  XIcon,
  SaveIcon,
  AlertCircleIcon,
  RefreshCwIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ALL_MENU_ITEMS, type MenuItemDef } from "@/lib/moduleConfig";

/**
 * CompanyAccessPanel — government-side UI for setting the per-company
 * "menu ceiling". The matrix lists every module exposed in the system;
 * toggling a row sets `is_enabled` in `company_permissions`. The portal
 * side then refuses to surface a module that's disabled here, even if
 * a Company-Admin has assigned the role to one of their staff.
 *
 * This is the row-level cap that implements "delegated admin under
 * government-set boundaries" — Company-Admins can grant their staff
 * access ONLY to modules the government has enabled for them.
 */

interface PermissionRow {
  module_key: string;
  is_enabled: boolean;
  reason: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

interface Props {
  companyId: number;
  companyName: string;
}

export function CompanyAccessPanel({ companyId, companyName }: Props) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();

  const {
    data: resp,
    isLoading,
    error,
    refetch,
  } = useQuery<{ companyId: number; modules: PermissionRow[] }>({
    queryKey: ["/api/company-permissions", companyId],
    queryFn: async () => {
      const res = await fetch(`/api/company-permissions/${companyId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
  });

  // Local edit buffer keyed by moduleKey → isEnabled. Initialised from the
  // server response; the user toggles freely until they hit Save.
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!resp?.modules) return;
    const next: Record<string, boolean> = {};
    for (const m of resp.modules) {
      next[m.module_key] = Boolean(m.is_enabled);
    }
    setDraft(next);
    setDirty(false);
  }, [resp]);

  // Group modules by sidebar group so the matrix reads like the actual nav.
  // Hidden / sysadmin modules are dropped — they're never user-facing for
  // a company portal.
  const groupedModules = useMemo(() => {
    const out: Record<string, MenuItemDef[]> = {};
    for (const m of ALL_MENU_ITEMS) {
      const gid = m.groupId || "ungrouped";
      if (gid === "sysadmin" || gid === "internal_admin") continue;
      if (!out[gid]) out[gid] = [];
      out[gid].push(m);
    }
    return out;
  }, []);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const modules = Object.entries(draft).map(([moduleKey, isEnabled]) => ({
        moduleKey,
        isEnabled,
      }));
      const res = await fetch(`/api/company-permissions/${companyId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modules }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        let detail = text;
        try {
          const j = JSON.parse(text);
          detail = j.error || j.detail || text;
        } catch {
          // body wasn't JSON
        }
        throw new Error(detail || `${res.status}`);
      }
      return await res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/company-permissions", companyId] });
      toast({
        variant: "success",
        title: lo ? "ບັນທຶກສິດເຂົ້າໃຊ້ສຳເລັດ" : "Permissions saved",
      });
      setDirty(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      toast({
        variant: "destructive",
        title: lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: msg,
      });
    },
  });

  const toggle = (moduleKey: string, value: boolean) => {
    setDraft((p) => ({ ...p, [moduleKey]: value }));
    setDirty(true);
  };

  const enableAll = (groupModules: MenuItemDef[]) => {
    setDraft((p) => {
      const next = { ...p };
      for (const m of groupModules) {
        next[m.route] = true;
      }
      return next;
    });
    setDirty(true);
  };

  const disableAll = (groupModules: MenuItemDef[]) => {
    setDraft((p) => {
      const next = { ...p };
      for (const m of groupModules) {
        next[m.route] = false;
      }
      return next;
    });
    setDirty(true);
  };

  const totalEnabled = Object.values(draft).filter(Boolean).length;
  const totalModules = Object.keys(draft).length || ALL_MENU_ITEMS.length;

  return (
    <div className="space-y-4">
      {/* Header card */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
              <ShieldIcon className="size-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#1e293b] dark:text-white">
                {lo
                  ? "ສິດເຂົ້າໃຊ້ລະບົບຂອງບໍລິສັດ"
                  : "Company System Access"}
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                {lo
                  ? `ກຳນົດເພດານສິດການເຂົ້າເຖິງເມນູຂອງ ${companyName}. Company Admin ຈະສ້າງ role ໃຫ້ພະນັກງານໄດ້ສະເພາະເມນູທີ່ເປີດໄວ້ນີ້ເທົ່ານັ້ນ.`
                  : `Sets the menu ceiling for ${companyName}. The Company Admin can only grant their staff access to modules enabled here.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#94a3b8]">
              {lo
                ? `ເປີດ ${totalEnabled}/${totalModules} ໂມດູນ`
                : `${totalEnabled}/${totalModules} modules enabled`}
            </span>
            <Button
              variant="outline"
              onClick={() => refetch()}
              className="h-9 rounded-xl text-xs"
            >
              <RefreshCwIcon className="size-3.5 mr-1" />
              {lo ? "ໂຫຼດໃໝ່" : "Reload"}
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!dirty || saveMutation.isPending}
              className="h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold"
              data-testid="btn-save-access"
            >
              <SaveIcon className="size-4 mr-1" />
              {saveMutation.isPending
                ? lo
                  ? "ກຳລັງບັນທຶກ..."
                  : "Saving..."
                : lo
                  ? "ບັນທຶກ"
                  : "Save"}
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start gap-3">
          <AlertCircleIcon className="size-5 text-red-600 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-red-700">
              {lo ? "ໂຫຼດສິດເຂົ້າໃຊ້ບໍ່ສຳເລັດ" : "Could not load permissions"}
            </p>
            <p className="text-xs text-red-600 mt-0.5 break-words">
              {(error as Error).message}
            </p>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-8 text-center text-sm text-[#94a3b8]">
          <RefreshCwIcon className="size-4 animate-spin inline mr-2" />
          {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
        </div>
      )}

      {!isLoading &&
        Object.entries(groupedModules).map(([groupId, modules]) => (
          <div
            key={groupId}
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between bg-[#f8fafc] dark:bg-[#0f111a]">
              <h4 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {humanizeGroup(groupId, lo)}{" "}
                <span className="text-xs font-normal text-[#94a3b8]">
                  ({modules.length})
                </span>
              </h4>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => enableAll(modules)}
                  className="text-[11px] text-emerald-600 hover:bg-emerald-50 px-2 py-0.5 rounded-md inline-flex items-center gap-1"
                >
                  <CheckIcon className="size-3" />
                  {lo ? "ເປີດທັງໝົດ" : "Enable all"}
                </button>
                <button
                  onClick={() => disableAll(modules)}
                  className="text-[11px] text-[#dc2626] hover:bg-red-50 px-2 py-0.5 rounded-md inline-flex items-center gap-1"
                >
                  <XIcon className="size-3" />
                  {lo ? "ປິດທັງໝົດ" : "Disable all"}
                </button>
              </div>
            </div>
            <div className="divide-y divide-[#f1f5f9]">
              {modules.map((m) => {
                const isEnabled = draft[m.route] ?? true;
                return (
                  <div
                    key={m.route}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#f8faff]"
                    data-testid={`access-row-${m.route}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#1e293b] dark:text-white">
                        {lo ? m.nameLao : m.nameEn}
                      </p>
                      <p className="text-[11px] text-[#94a3b8] font-mono">
                        {m.route}
                      </p>
                    </div>
                    <Switch
                      checked={isEnabled}
                      onCheckedChange={(v) => toggle(m.route, v)}
                      data-testid={`access-switch-${m.route}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
    </div>
  );
}

function humanizeGroup(groupId: string, lo: boolean): string {
  const map: Record<string, { lo: string; en: string }> = {
    overview: { lo: "ພາບລວມ", en: "Overview" },
    approval: { lo: "ການອະນຸມັດ", en: "Approval" },
    company: { lo: "ບໍລິສັດ ແລະ ສຳປະທານ", en: "Company & Concession" },
    quota: { lo: "ໂຄຕ້າ ແລະ ການຂຸດຄົ້ນ", en: "Quota & Extraction" },
    logistics: { lo: "ການຂົນສົ່ງ", en: "Logistics" },
    field_monitoring: { lo: "ການຕິດຕາມພາກສະໜາມ", en: "Field Monitoring" },
    revenue_integration: {
      lo: "ການເຊື່ອມຂໍ້ມູນລາຍຮັບ",
      en: "Revenue Integration",
    },
    reporting: { lo: "ການລາຍງານ", en: "Reporting" },
    data_integration: { lo: "ການເຊື່ອມຂໍ້ມູນ", en: "Data Integration" },
    website_management: { lo: "ການຈັດການເວັບໄຊ", en: "Website Management" },
    portal_company: { lo: "ບໍລິສັດ (Portal)", en: "Portal — Company" },
    ungrouped: { lo: "ອື່ນໆ", en: "Other" },
  };
  const r = map[groupId];
  if (!r) return groupId;
  return lo ? r.lo : r.en;
}
