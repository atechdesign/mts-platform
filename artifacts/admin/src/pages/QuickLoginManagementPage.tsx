import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ZapIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  Trash2Icon,
  KeyRoundIcon,
  PlusIcon,
  XIcon,
  UserPlus2Icon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  AlertCircleIcon,
  SearchIcon,
  MonitorIcon,
  Building2Icon,
  SmartphoneIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  useQuickLogin,
  useQuickLoginEnabled,
  type QuickLoginApp,
  type QuickLoginUser,
} from "@/lib/useQuickLogin";

// The three client apps whose Quick Login can be toggled independently.
const QUICK_LOGIN_APP_TABS: {
  app: QuickLoginApp;
  labelLo: string;
  labelEn: string;
  icon: typeof MonitorIcon;
}[] = [
  { app: "admin", labelLo: "ແອັດມິນ", labelEn: "Admin", icon: MonitorIcon },
  { app: "portal", labelLo: "Portal", labelEn: "Portal", icon: Building2Icon },
  { app: "mobile", labelLo: "ມືຖື (Mobile)", labelEn: "Mobile", icon: SmartphoneIcon },
];

interface SystemUser {
  id: number;
  name: string;
  email: string;
  role: string;
  profileImage?: string | null;
  department?: string;
  status?: string;
}

interface RawSystemUser extends Omit<SystemUser, "profileImage"> {
  profileImage?: string | null;
  profile_image?: string | null;
}

interface RolePermissionRow {
  roleName: string;
  displayNameLao?: string;
  displayNameEn?: string;
}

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

function getRoleDisplayName(
  roleValue: string,
  roleRows: RolePermissionRow[],
  lo: boolean,
): string {
  const normalized = roleValue.trim();
  const row = roleRows.find(
    (role) =>
      role.roleName === normalized ||
      role.displayNameLao === normalized ||
      role.displayNameEn === normalized,
  );
  if (!row) return ROLE_LABELS[normalized] || normalized;
  return lo
    ? row.displayNameLao ||
        row.displayNameEn ||
        ROLE_LABELS[row.roleName] ||
        row.roleName
    : row.displayNameEn ||
        row.displayNameLao ||
        ROLE_LABELS[row.roleName] ||
        row.roleName;
}

export function QuickLoginManagementPage() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const lo = language === "lo";
  // Which app's Quick Login is being managed. Each app (admin/portal/mobile)
  // has its OWN independent tile list AND on/off flag — the tabs below switch
  // between them, nothing is shared.
  const [activeApp, setActiveApp] = useState<QuickLoginApp>("admin");
  const {
    list,
    isLoading,
    error: listError,
    refetch,
    resetDefaults,
    add,
    remove,
    setPassword,
    isMember,
    moveUp,
    moveDown,
  } = useQuickLogin(activeApp);
  const { enabled, setEnabled } = useQuickLoginEnabled(activeApp);
  const activeAppLabel = (() => {
    const t = QUICK_LOGIN_APP_TABS.find((x) => x.app === activeApp);
    return t ? (lo ? t.labelLo : t.labelEn) : activeApp;
  })();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  // Manual entry — for accounts that exist in auth but not in
  // /api/system-users (e.g. demo tiles like gov@mts.com), which the
  // candidate picker below can never offer.
  const [manualOpen, setManualOpen] = useState(false);
  const [manualEmail, setManualEmail] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualRole, setManualRole] = useState("");
  const [manualSaving, setManualSaving] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState<QuickLoginUser | null>(
    null,
  );
  const [passwordDraft, setPasswordDraft] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleRemoveUser(u: QuickLoginUser) {
    if (
      !window.confirm(
        lo
          ? `ຢືນຢັນລຶບ ${u.name || u.email} ອອກຈາກ Quick Login?`
          : `Remove ${u.name || u.email} from Quick Login?`,
      )
    )
      return;
    try {
      await remove(u.email);
      toast({
        variant: "success",
        title: lo
          ? `ລຶບ ${u.name || u.email} ອອກແລ້ວ`
          : `Removed ${u.name || u.email}`,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast({
        variant: "destructive",
        title: lo ? "ລຶບບໍ່ສຳເລັດ" : "Could not delete",
        description: msg,
      });
    }
  }

  async function handleResetDefaults() {
    if (
      !window.confirm(
        lo
          ? "ຈະຄືນຄ່າຜູ້ໃຊ້ Quick Login ກັບຄ່າເລີ່ມຕົ້ນ (15 ຄົນ). ຜູ້ໃຊ້ທີ່ມີຢູ່ແລ້ວຈະບໍ່ຖືກປ່ຽນ. ດຳເນີນການຕໍ່?"
          : "Restore the 15 default Quick Login users? Existing entries will be kept.",
      )
    )
      return;
    setResetting(true);
    try {
      const { inserted } = await resetDefaults();
      toast({
        variant: "success",
        title: lo
          ? `ຄືນຄ່າສຳເລັດ — ເພີ່ມ ${formatNumber(inserted)} ລາຍການ`
          : `Restored — added ${inserted} record(s)`,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast({
        variant: "destructive",
        title: lo ? "ຄືນຄ່າບໍ່ສຳເລັດ" : "Reset failed",
        description: msg,
      });
    } finally {
      setResetting(false);
    }
  }

  const { data: rawSystemUsers = [] } = useQuery<RawSystemUser[]>({
    queryKey: ["/api/system-users"],
    queryFn: async () => {
      const res = await fetch("/api/system-users", { credentials: "include" });
      if (!res.ok) return [];
      return (await res.json()) as RawSystemUser[];
    },
  });

  const { data: roleRows = [] } = useQuery<RolePermissionRow[]>({
    queryKey: ["/api/role-permissions"],
    queryFn: async () => {
      const res = await fetch("/api/role-permissions", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? (data as RolePermissionRow[]) : [];
    },
  });

  const systemUsers = useMemo<SystemUser[]>(
    () =>
      rawSystemUsers.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage ?? user.profile_image ?? null,
        department: user.department,
        status: user.status,
      })),
    [rawSystemUsers],
  );

  const candidatePool = useMemo(
    () => systemUsers.filter((u) => !isMember(u.email)),
    [systemUsers, isMember],
  );

  const visibleCandidates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return candidatePool;
    return candidatePool.filter(
      (u) =>
        (u.name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q),
    );
  }, [candidatePool, pickerSearch]);

  function closePicker() {
    setPickerOpen(false);
    setPickerSearch("");
    setManualOpen(false);
    setManualEmail("");
    setManualName("");
    setManualRole("");
    setManualSaving(false);
  }

  async function handleManualAdd() {
    const email = manualEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast({
        variant: "destructive",
        title: lo ? "ອີເມວບໍ່ຖືກຕ້ອງ" : "Invalid email",
      });
      return;
    }
    if (isMember(email)) {
      toast({
        variant: "destructive",
        title: lo ? "ຜູ້ໃຊ້ນີ້ຢູ່ໃນ Quick Login ແລ້ວ" : "Already in Quick Login",
      });
      return;
    }
    setManualSaving(true);
    try {
      const added = await add({
        email,
        name: manualName.trim() || email,
        role: manualRole.trim() || "user",
      });
      toast({
        variant: "success",
        title: lo
          ? `ເພີ່ມ ${added.name || added.email} ສຳເລັດ — ຍັງຕ້ອງຕັ້ງລະຫັດເພື່ອໃຊ້ auto-login`
          : `Added ${added.name || added.email} — set a password to enable auto-login`,
      });
      closePicker();
      setPasswordTarget(added);
      setPasswordDraft("");
      setShowPassword(false);
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: lo ? "ເພີ່ມບໍ່ສຳເລັດ" : "Add failed",
        description: e?.message ?? String(e),
      });
    } finally {
      setManualSaving(false);
    }
  }

  function closePasswordDialog() {
    setPasswordTarget(null);
    setPasswordDraft("");
    setShowPassword(false);
    setSaving(false);
  }

  async function handleSavePassword(clear: boolean) {
    if (!passwordTarget) return;
    if (!clear && passwordDraft.length < 1) {
      toast({
        title: lo ? "ກະລຸນາປ້ອນລະຫັດຜ່ານ" : "Enter a password",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      await setPassword(
        passwordTarget.email,
        clear ? undefined : passwordDraft,
      );
      toast({
        variant: "success",
        title: clear
          ? lo
            ? "ລຶບລະຫັດອອກແລ້ວ"
            : "Password cleared"
          : lo
            ? "ບັນທຶກລະຫັດສຳເລັດ"
            : "Password saved",
      });
      closePasswordDialog();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      const detail = (() => {
        const m = msg.match(/\{.*\}$/);
        if (m) {
          try {
            const j = JSON.parse(m[0]);
            return j.error || j.detail || msg;
          } catch {
            return msg;
          }
        }
        return msg;
      })();
      toast({
        title: lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Could not save",
        description: detail,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
      <div className="px-3 sm:px-6 pt-4 pb-3">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-[#eef2ff] flex items-center justify-center">
              <ZapIcon className="size-5 text-[#4f46e5]" />
            </div>
            <div>
              <h1 className="font-bold text-[20px] text-[#0f172a] dark:text-white">
                {lo ? "ຈັດການ Quick Login" : "Quick Login Management"}
              </h1>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                {lo
                  ? "ກຳນົດຜູ້ໃຊ້ທີ່ສະແດງເປັນປຸ່ມ Quick Login ໃນໜ້າເຂົ້າສູ່ລະບົບ ແລະ ຕັ້ງລະຫັດເຂົ້າລະບົບສຳລັບແຕ່ລະຄົນ"
                  : "Configure which users appear as Quick Login tiles on the sign-in page, and set an auto-login password per user"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => refetch()}
              variant="outline"
              className="h-9 px-3 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold flex items-center gap-2"
              data-testid="btn-refresh-quick-login"
              title={lo ? "ໂຫຼດໃໝ່" : "Reload"}
            >
              <RefreshCwIcon className="size-4" />
              <span className="hidden sm:inline">
                {lo ? "ໂຫຼດໃໝ່" : "Reload"}
              </span>
            </Button>
            <Button
              onClick={handleResetDefaults}
              disabled={resetting}
              variant="outline"
              className="h-9 px-3 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold flex items-center gap-2 disabled:opacity-60"
              data-testid="btn-reset-quick-login"
              title={lo ? "ຄືນຄ່າເລີ່ມຕົ້ນ" : "Reset to defaults"}
            >
              <RotateCcwIcon className="size-4" />
              <span className="hidden sm:inline">
                {resetting
                  ? lo
                    ? "ກຳລັງຄືນຄ່າ..."
                    : "Resetting..."
                  : lo
                    ? "ຄືນຄ່າເລີ່ມຕົ້ນ"
                    : "Reset to defaults"}
              </span>
            </Button>
            <Button
              onClick={() => setPickerOpen(true)}
              className="h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold flex items-center gap-2"
              data-testid="btn-add-quick-login"
            >
              <UserPlus2Icon className="size-4" />
              {lo ? "ເພີ່ມຜູ້ໃຊ້" : "Add user"}
            </Button>
          </div>
        </div>

        {/* Error banner — visible when /api/quick-login fails so the user
            knows it's not a "no data" case but an API problem they can act on
            (reload / reset / check auth). */}
        {listError && (
          <div
            className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-4 py-3 mb-4 flex items-start gap-3"
            data-testid="quick-login-error"
          >
            <AlertCircleIcon className="size-5 text-red-600 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                {lo
                  ? "ໂຫຼດລາຍຊື່ Quick Login ບໍ່ສຳເລັດ"
                  : "Could not load the Quick Login list"}
              </p>
              <p className="text-xs text-red-600 dark:text-red-400 mt-0.5 break-words">
                {listError.message}
              </p>
            </div>
            <Button
              onClick={() => refetch()}
              variant="outline"
              className="h-8 px-3 rounded-lg border-red-200 text-red-700 hover:bg-red-100 text-xs"
            >
              {lo ? "ລອງໃໝ່" : "Retry"}
            </Button>
          </div>
        )}

        {/* App tabs — each client app toggles its own Quick Login flag. */}
        <div className="flex items-center gap-1.5 mb-3 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-1.5 overflow-x-auto">
          {QUICK_LOGIN_APP_TABS.map((t) => {
            const active = activeApp === t.app;
            const TabIcon = t.icon;
            return (
              <button
                key={t.app}
                type="button"
                onClick={() => setActiveApp(t.app)}
                data-testid={`tab-quick-login-${t.app}`}
                className={`flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[#4f46e5] text-white shadow-sm"
                    : "text-[#475569] dark:text-[#94a3b8] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                }`}
              >
                <TabIcon className="size-4 shrink-0" />
                {lo ? t.labelLo : t.labelEn}
              </button>
            );
          })}
        </div>

        {/* Master on/off — controls visibility of the Quick Login card on the
            selected app's /login page (per-app flag). */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4 flex items-center gap-3 mb-4">
          <div className="size-10 rounded-xl bg-[#eef2ff] flex items-center justify-center shrink-0">
            <ZapIcon className="size-5 text-[#4f46e5]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#0f172a] dark:text-white">
              {lo
                ? `ສະແດງ Quick Login ໃນ ${activeAppLabel}`
                : `Show Quick Login on ${activeAppLabel}`}
            </p>
            <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {lo
                ? `ປິດເພື່ອເຊື່ອງ ເຂົ້າລະບົບດ່ວນ ໃນໜ້າ login ຂອງ ${activeAppLabel}`
                : `Turn off to hide the Quick Login card on ${activeAppLabel}'s sign-in page`}
            </p>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={async (next) => {
              try {
                // Await the round-trip — the optimistic toast was firing
                // before the API call, so failures were invisible to the
                // user. Now the toast is the API's authoritative result.
                const actual = await setEnabled(next);

                // When the ADMIN master switch is turned ON and its list is
                // empty, auto-seed the default Quick Login users so /login has
                // tiles to show. Portal/mobile are intentionally NOT seeded —
                // each is an independent list the admin fills themselves.
                if (actual && list.length === 0 && activeApp === "admin") {
                  try {
                    const { inserted } = await resetDefaults();
                    toast({
                      variant: "success",
                      title: lo
                        ? `ເປີດ Quick Login ແລ້ວ — ເພີ່ມຜູ້ໃຊ້ເລີ່ມຕົ້ນ ${formatNumber(inserted)} ຄົນ`
                        : `Quick Login enabled — seeded ${inserted} default user(s)`,
                      description: lo
                        ? "ໃຫ້ຕັ້ງລະຫັດສຳລັບແຕ່ລະຄົນເພື່ອໃຊ້ auto-login"
                        : "Set a password for each tile to enable auto-login",
                    });
                    return;
                  } catch (seedErr: any) {
                    // Seeding failed but the toggle itself succeeded —
                    // tell the user both bits.
                    toast({
                      variant: "destructive",
                      title: lo
                        ? "ເປີດແລ້ວ ແຕ່ ເພີ່ມຜູ້ໃຊ້ເລີ່ມຕົ້ນບໍ່ສຳເລັດ"
                        : "Enabled but failed to seed default users",
                      description:
                        (seedErr?.message ?? String(seedErr)) +
                        (lo
                          ? ` — ກົດປຸ່ມ "${"Reset to defaults"}" ດ້ານເທິງເພື່ອລອງໃໝ່`
                          : ' — click "Reset to defaults" to retry'),
                    });
                    return;
                  }
                }

                toast({
                  variant: "success",
                  title: actual
                    ? lo
                      ? "ເປີດ Quick Login ແລ້ວ"
                      : "Quick Login enabled"
                    : lo
                      ? "ປິດ Quick Login ແລ້ວ"
                      : "Quick Login disabled",
                });
              } catch (e: any) {
                toast({
                  variant: "destructive",
                  title: lo ? "ປ່ຽນສະຖານະບໍ່ສຳເລັດ" : "Toggle failed",
                  description: e?.message ?? String(e),
                });
              }
            }}
            data-testid="switch-quick-login-enabled"
          />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <StatChip
            color="bg-[#4f46e5]"
            label={lo ? "ຜູ້ໃຊ້ Quick Login" : "Quick Login users"}
            value={formatNumber(list.length)}
            sub={lo ? "ລາຍການ" : "records"}
          />
          <StatChip
            color="bg-emerald-600"
            label={lo ? "ມີລະຫັດແລ້ວ" : "With password"}
            value={formatNumber(list.filter((u) => u.hasPassword).length)}
            sub={lo ? "ລາຍການ" : "records"}
          />
          <StatChip
            color="bg-amber-500"
            label={lo ? "ຍັງບໍ່ມີລະຫັດ" : "Without password"}
            value={formatNumber(list.filter((u) => !u.hasPassword).length)}
            sub={lo ? "ລາຍການ" : "records"}
          />
          <StatChip
            color="bg-[#7c3aed]"
            label={lo ? "ຜູ້ໃຊ້ໃນລະບົບ" : "Total system users"}
            value={formatNumber(systemUsers.length)}
            sub={lo ? "ລາຍການ" : "records"}
          />
        </div>

        {/* Table */}
        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
          data-testid="table-quick-login"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#12141f] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left px-4 py-3 text-[12px] font-semibold text-[#475569] w-[60px]">
                    #
                  </th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold text-[#475569]">
                    {lo ? "ຜູ້ໃຊ້" : "User"}
                  </th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold text-[#475569]">
                    {lo ? "ບົດບາດ" : "Role"}
                  </th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold text-[#475569]">
                    {lo ? "ລະຫັດເຂົ້າລະບົບ" : "Password"}
                  </th>
                  <th className="text-center px-4 py-3 text-[12px] font-semibold text-[#475569] w-[140px]">
                    {lo ? "ຈັດລຳດັບ" : "Order"}
                  </th>
                  <th className="text-center px-4 py-3 text-[12px] font-semibold text-[#475569] w-[200px]">
                    {lo ? "ຈັດການ" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-sm text-[#94a3b8]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <RefreshCwIcon className="size-4 animate-spin" />
                        {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
                      </span>
                    </td>
                  </tr>
                ) : list.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-sm text-[#94a3b8]"
                    >
                      {lo
                        ? 'ຍັງບໍ່ມີຜູ້ໃຊ້ Quick Login — ກົດ "ຄືນຄ່າເລີ່ມຕົ້ນ" ເພື່ອໂຫຼດຄ່າເລີ່ມຕົ້ນ ຫຼື "ເພີ່ມຜູ້ໃຊ້" ເພື່ອເລີ່ມ'
                        : 'No Quick Login users yet — click "Reset to defaults" to load the demo set, or "Add user" to start'}
                    </td>
                  </tr>
                ) : (
                  list.map((u, idx) => (
                    <tr
                      key={u.email}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235] last:border-0 hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                      data-testid={`row-quick-login-${u.email}`}
                    >
                      <td className="px-4 py-3 text-xs text-[#94a3b8]">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="size-9 rounded-full overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f1f5f9] flex items-center justify-center shrink-0">
                            {u.profileImage ? (
                              <img
                                src={u.profileImage}
                                alt={u.name}
                                className="size-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-bold text-[#4f46e5]">
                                {(u.name || u.email).slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0f172a] dark:text-white truncate">
                              {u.name || "—"}
                            </p>
                            <p className="text-[11px] text-[#64748b] truncate">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] border-0 px-2 py-0.5 text-[11px] font-medium">
                          {u.role
                            ? getRoleDisplayName(u.role, roleRows, lo)
                            : "—"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {u.hasPassword ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#059669] text-[11px] font-medium">
                            <CheckCircle2Icon className="size-3" />
                            {lo ? "ມີລະຫັດ" : "Set"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#b45309] text-[11px] font-medium">
                            <KeyRoundIcon className="size-3" />
                            {lo ? "ຍັງບໍ່ມີ" : "Not set"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={async () => {
                              try {
                                await moveUp(u.email);
                              } catch (e: any) {
                                toast({
                                  variant: "destructive",
                                  title: lo ? "ຍ້າຍຂຶ້ນບໍ່ສຳເລັດ" : "Move up failed",
                                  description: e?.message ?? String(e),
                                });
                              }
                            }}
                            disabled={idx === 0}
                            className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                            title={lo ? "ຍ້າຍຂຶ້ນ" : "Move up"}
                          >
                            <ChevronUpIcon className="size-3.5 text-[#475569]" />
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                await moveDown(u.email);
                              } catch (e: any) {
                                toast({
                                  variant: "destructive",
                                  title: lo ? "ຍ້າຍລົງບໍ່ສຳເລັດ" : "Move down failed",
                                  description: e?.message ?? String(e),
                                });
                              }
                            }}
                            disabled={idx === list.length - 1}
                            className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                            title={lo ? "ຍ້າຍລົງ" : "Move down"}
                          >
                            <ChevronDownIcon className="size-3.5 text-[#475569]" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setPasswordTarget(u);
                              setPasswordDraft("");
                              setShowPassword(false);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs font-medium hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5] hover:border-[#4f46e5]"
                            data-testid={`btn-set-password-${u.email}`}
                          >
                            <LockIcon className="size-3" />
                            {u.hasPassword
                              ? lo
                                ? "ປ່ຽນລະຫັດ"
                                : "Change password"
                              : lo
                                ? "ຕັ້ງລະຫັດ"
                                : "Set password"}
                          </button>
                          <button
                            onClick={() => handleRemoveUser(u)}
                            className="inline-flex items-center justify-center size-8 rounded-lg border border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2]"
                            title={lo ? "ລຶບ" : "Remove"}
                            data-testid={`btn-remove-${u.email}`}
                          >
                            <Trash2Icon className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add-user picker modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => closePicker()}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-[#eef2ff] rounded-xl p-2.5">
                  <PlusIcon className="size-5 text-[#4f46e5]" />
                </div>
                <h3 className="font-bold text-[#202020] text-lg">
                  {lo
                    ? "ເລືອກຜູ້ໃຊ້ເພີ່ມໃນ Quick Login"
                    : "Add user to Quick Login"}
                </h3>
              </div>
              <button
                onClick={() => closePicker()}
                className="p-2 rounded-xl hover:bg-[#f1f5f9]"
              >
                <XIcon className="size-5 text-[#64748b]" />
              </button>
            </div>
            <div className="p-3 pb-0 shrink-0 space-y-2">
              {/* Search within candidates */}
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <input
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder={lo ? "ຄົ້ນຫາຜູ້ໃຊ້..." : "Search users..."}
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm outline-none focus:border-[#4f46e5]"
                  data-testid="input-picker-search"
                />
              </div>
              {/* Manual entry — add any account by email */}
              <div className="rounded-xl border border-dashed border-[#c7d2fe] dark:border-[#312e5f] bg-[#f8faff]">
                <button
                  onClick={() => setManualOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-left"
                  data-testid="btn-manual-add-toggle"
                >
                  <span className="text-xs font-semibold text-[#4f46e5] flex items-center gap-1.5">
                    <PlusIcon className="size-3.5" />
                    {lo
                      ? "ເພີ່ມດ້ວຍອີເມວເອງ (ບໍ່ຢູ່ໃນລາຍຊື່)"
                      : "Add by email (not in the list)"}
                  </span>
                  <ChevronDownIcon
                    className={`size-4 text-[#4f46e5] transition-transform ${manualOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {manualOpen && (
                  <div className="px-3 pb-3 space-y-2">
                    <input
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="email@example.com *"
                      className="w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm outline-none focus:border-[#4f46e5]"
                      data-testid="input-manual-email"
                    />
                    <div className="flex gap-2">
                      <input
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                        placeholder={lo ? "ຊື່ສະແດງ" : "Display name"}
                        className="flex-1 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm outline-none focus:border-[#4f46e5]"
                        data-testid="input-manual-name"
                      />
                      <input
                        value={manualRole}
                        onChange={(e) => setManualRole(e.target.value)}
                        placeholder={lo ? "ບົດບາດ (ເຊັ່ນ gov)" : "Role (e.g. gov)"}
                        className="w-32 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm outline-none focus:border-[#4f46e5]"
                        data-testid="input-manual-role"
                      />
                    </div>
                    <Button
                      onClick={handleManualAdd}
                      disabled={manualSaving || !manualEmail.trim()}
                      className="w-full h-9 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold disabled:opacity-50"
                      data-testid="btn-manual-add-submit"
                    >
                      {manualSaving
                        ? lo
                          ? "ກຳລັງເພີ່ມ..."
                          : "Adding..."
                        : lo
                          ? "ເພີ່ມໃນ Quick Login"
                          : "Add to Quick Login"}
                    </Button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              {visibleCandidates.length === 0 ? (
                <p className="text-center text-sm text-[#94a3b8] py-8">
                  {pickerSearch.trim()
                    ? lo
                      ? "ບໍ່ພົບຜູ້ໃຊ້ທີ່ຄົ້ນຫາ"
                      : "No users match your search"
                    : lo
                      ? "ຜູ້ໃຊ້ທັງໝົດໃນລະບົບຖືກເພີ່ມແລ້ວ"
                      : "All system users are already added"}
                </p>
              ) : (
                <div className="flex flex-col gap-1">
                  {visibleCandidates.map((u) => (
                    <button
                      key={u.id}
                      onClick={async () => {
                        // Await the round-trip so the toast reflects the
                        // actual API result. The previous fire-and-forget
                        // version reported success before the POST landed —
                        // failures (duplicate email, missing column, etc.)
                        // closed the picker silently.
                        try {
                          const added = await add({
                            id: u.id,
                            email: u.email,
                            name: u.name,
                            role: u.role,
                            profileImage: u.profileImage ?? null,
                          });
                          toast({
                            variant: "success",
                            title: lo
                              ? `ເພີ່ມ ${added.name || added.email} ສຳເລັດ — ຍັງຕ້ອງຕັ້ງລະຫັດເພື່ອໃຊ້ auto-login`
                              : `Added ${added.name || added.email} — set a password to enable auto-login`,
                          });
                          closePicker();
                          // Open the password modal for the newly added tile
                          // so the gov officer doesn't have to hunt for it.
                          setPasswordTarget(added);
                          setPasswordDraft("");
                          setShowPassword(false);
                        } catch (e: any) {
                          toast({
                            variant: "destructive",
                            title: lo ? "ເພີ່ມບໍ່ສຳເລັດ" : "Add failed",
                            description: e?.message ?? String(e),
                          });
                        }
                      }}
                      className="flex items-center gap-3 w-full px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors text-left"
                    >
                      <div className="size-9 rounded-full overflow-hidden bg-[#f1f5f9] flex items-center justify-center shrink-0">
                        {u.profileImage ? (
                          <img
                            src={u.profileImage}
                            alt={u.name}
                            className="size-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-[#4f46e5]">
                            {(u.name || u.email).slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#0f172a] dark:text-white truncate">
                          {u.name || u.email}
                        </p>
                        <p className="text-[11px] text-[#64748b] truncate">
                          {u.email} · {getRoleDisplayName(u.role, roleRows, lo)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Password modal */}
      {passwordTarget && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !saving && closePasswordDialog()}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-sm shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-3">
                <div className="bg-[#eef2ff] rounded-xl p-2.5">
                  <LockIcon className="size-5 text-[#4f46e5]" />
                </div>
                <h3 className="font-bold text-[#202020] text-lg">
                  {passwordTarget.hasPassword
                    ? lo
                      ? "ປ່ຽນລະຫັດເຂົ້າລະບົບດ່ວນ"
                      : "Change Quick Login password"
                    : lo
                      ? "ຕັ້ງລະຫັດເຂົ້າລະບົບດ່ວນ"
                      : "Set Quick Login password"}
                </h3>
              </div>
              <button
                onClick={closePasswordDialog}
                disabled={saving}
                className="p-2 rounded-xl hover:bg-[#f1f5f9] disabled:opacity-50"
              >
                <XIcon className="size-5 text-[#64748b]" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <p className="text-sm text-[#475569]">
                  {passwordTarget.name || passwordTarget.email}
                </p>
                <p className="text-[11px] text-[#94a3b8]">
                  {passwordTarget.email}
                </p>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={passwordDraft}
                  onChange={(e) => setPasswordDraft(e.target.value)}
                  placeholder={
                    lo
                      ? "ຕັ້ງລະຫັດສຳລັບ Quick Login (ຫຍັງກໍໄດ້)"
                      : "Pick any password for Quick Login"
                  }
                  className="w-full h-11 pl-3 pr-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm outline-none focus:border-[#4f46e5]"
                  data-testid="input-password"
                  autoFocus
                  disabled={saving}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !saving) {
                      e.preventDefault();
                      handleSavePassword(false);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded hover:bg-[#f1f5f9]"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOffIcon className="size-4 text-[#64748b]" />
                  ) : (
                    <EyeIcon className="size-4 text-[#64748b]" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#94a3b8] leading-relaxed">
                {lo
                  ? "ໃສ່ລະຫັດບັນຊີຈິງຂອງຜູ້ໃຊ້ຄົນນີ້ — ການກົດປຸ່ມ Quick Login ຈະກວດລະຫັດນີ້ກັບບັນຊີ ແລ້ວເຂົ້າລະບົບໃຫ້ອັດຕະໂນມັດ. ເກັບເຂົ້າລະຫັດໃນຖານຂໍ້ມູນ (AES-256-GCM) ແລະ ບໍ່ສົ່ງກັບໄປເຄື່ອງລູກຄ້າ."
                  : "Enter this user's real account password — clicking the Quick Login tile verifies it against the account and signs in automatically. Stored encrypted in the database (AES-256-GCM); never sent back to the client."}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              {passwordTarget.hasPassword ? (
                <Button
                  variant="outline"
                  onClick={() => handleSavePassword(true)}
                  disabled={saving}
                  className="h-9 px-3 rounded-lg border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2] text-xs"
                  data-testid="btn-clear-password"
                >
                  <Trash2Icon className="size-3.5 mr-1" />
                  {lo ? "ລຶບລະຫັດ" : "Clear password"}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={closePasswordDialog}
                  disabled={saving}
                  className="h-9 px-4 rounded-lg"
                >
                  {lo ? "ຍົກເລີກ" : "Cancel"}
                </Button>
                <Button
                  onClick={() => handleSavePassword(false)}
                  disabled={saving || passwordDraft.length < 1}
                  className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                  data-testid="btn-save-password"
                >
                  {saving ? (lo ? "ກຳລັງບັນທຶກ..." : "Saving...") : (lo ? "ບັນທຶກ" : "Save")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatChip({
  color,
  label,
  value,
  sub,
}: {
  color: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4 flex items-center gap-3">
      <div
        className={`size-10 rounded-xl ${color} flex items-center justify-center shrink-0`}
      >
        <ZapIcon className="size-5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#94a3b8] mb-0.5">{label}</p>
        <p className="text-xl font-bold text-[#0f172a] dark:text-white tabular-nums leading-none">
          {value}
        </p>
        <p className="text-[10px] text-[#94a3b8] mt-1">{sub}</p>
      </div>
    </div>
  );
}
