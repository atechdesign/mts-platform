/**
 * IncidentReportPage — "ແຈ້ງເບາະແສ ແລະ ເຫດສຸກເສີນ".
 * ─────────────────────────────────────────────────────────────────
 * Field staff and inspectors file incidents (illegal mining, illegal
 * machinery, field accidents) with GPS, photos, and urgency. Admins
 * triage by changing status (pending → investigating → resolved).
 *
 * Persistence is localStorage for v1 — see useIncidentReports for
 * the swap point when the API arrives. Workspace filter mirrors Org
 * Chart: Super Admin sees everything, others see only their own
 * ministryId.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  SirenIcon,
  PlusIcon,
  XIcon,
  MapPinIcon,
  ImageIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
  Loader2Icon,
  Trash2Icon,
  CheckCheckIcon,
  ChevronDownIcon,
  CheckIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import {
  useIncidentReports,
  type IncidentReport,
  type IncidentStatus,
  type IncidentType,
  type IncidentUrgency,
} from "@/lib/useIncidentReports";
import { playNotificationSound } from "@/lib/notificationSettings";

/* ─── Types & lookups ─────────────────────────────────────────── */

const TYPE_LABELS: Record<IncidentType, { lo: string; en: string }> = {
  illegal_mining: { lo: "ລັກລອບຂຸດຄົ້ນ", en: "Illegal mining" },
  illegal_machinery: { lo: "ກົນຈັກໜັກຜິດກົດໝາຍ", en: "Illegal machinery" },
  field_accident: { lo: "ອຸປະຕິເຫດພາກສະໜາມ", en: "Field accident" },
  other: { lo: "ອື່ນໆ", en: "Other" },
};

const URGENCY_META: Record<
  IncidentUrgency,
  { lo: string; en: string; cls: string; ring: string }
> = {
  normal: {
    lo: "ປົກກະຕິ",
    en: "Normal",
    cls: "bg-slate-50 dark:bg-[#0f111a] text-slate-700 border-slate-200 dark:border-[#2d3348]",
    ring: "ring-slate-300",
  },
  urgent: {
    lo: "ດ່ວນ",
    en: "Urgent",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    ring: "ring-amber-400",
  },
  critical: {
    lo: "ດ່ວນທີ່ສຸດ",
    en: "Critical",
    cls: "bg-red-50 text-red-700 border-red-200",
    ring: "ring-red-500",
  },
};

const STATUS_META: Record<
  IncidentStatus,
  { lo: string; en: string; cls: string }
> = {
  pending: {
    lo: "ລໍຖ້າ",
    en: "Pending",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  investigating: {
    lo: "ກຳລັງສືບສວນ",
    en: "Investigating",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  resolved: {
    lo: "ແກ້ໄຂແລ້ວ",
    en: "Resolved",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

/* ─── Logged-in user helper ──────────────────────────────────── */
function useLoggedInUser() {
  return useMemo(() => {
    try {
      const raw = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (raw)
        return JSON.parse(raw) as {
          name: string;
          role: string;
          email: string;
          ministryId?: string;
        };
    } catch {
      /* ignore */
    }
    return null;
  }, []);
}

/* ─── Page ────────────────────────────────────────────────────── */

export default function IncidentReportPage(): JSX.Element {
  const { toast } = useToast();
  const user = useLoggedInUser();
  const isSuperAdmin = user?.role === "Super Admin";
  const reports = useIncidentReports();

  // Form modal state.
  const [showForm, setShowForm] = useState(false);

  // Filters.
  const [filterStatus, setFilterStatus] = useState<"all" | IncidentStatus>(
    "all",
  );
  const [filterUrgency, setFilterUrgency] = useState<
    "all" | IncidentUrgency
  >("all");

  /* Companies + concession projects for the form's pickers. */
  const [companies, setCompanies] = useState<
    { id: number; nameLao: string; tin?: string }[]
  >([]);
  const [projects, setProjects] = useState<
    { id: string; name: string; companyId?: number }[]
  >([]);
  useEffect(() => {
    fetch("/api/companies", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows)) {
          setCompanies(
            rows.map((c: any) => ({
              id: Number(c.id),
              nameLao: String(c.nameLao || c.companyName || c.name || ""),
              tin: c.tin || undefined,
            })),
          );
        }
      })
      .catch(() => {});
    fetch("/api/concession-projects", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows)) {
          setProjects(
            rows.map((p: any) => ({
              id: String(p.id),
              name: String(p.projectName || p.name || p.nameLao || ""),
              companyId:
                p.companyId !== undefined ? Number(p.companyId) : undefined,
            })),
          );
        }
      })
      .catch(() => {});
  }, []);

  /* Workspace filter — non-Super-Admin sees only their ministry. */
  const visibleReports = useMemo(() => {
    if (isSuperAdmin) return reports.list;
    if (!user?.ministryId) return reports.list;
    return reports.list.filter(
      (r) => !r.ministryId || r.ministryId === user.ministryId,
    );
  }, [reports.list, isSuperAdmin, user?.ministryId]);

  const filteredReports = useMemo(() => {
    return visibleReports.filter((r) => {
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      if (filterUrgency !== "all" && r.urgency !== filterUrgency)
        return false;
      return true;
    });
  }, [visibleReports, filterStatus, filterUrgency]);

  /* Dashboard counts. */
  const counts = useMemo(() => {
    const total = visibleReports.length;
    const pending = visibleReports.filter(
      (r) => r.status === "pending",
    ).length;
    const investigating = visibleReports.filter(
      (r) => r.status === "investigating",
    ).length;
    const resolved = visibleReports.filter(
      (r) => r.status === "resolved",
    ).length;
    const critical = visibleReports.filter(
      (r) => r.urgency === "critical" && r.status !== "resolved",
    ).length;
    return { total, pending, investigating, resolved, critical };
  }, [visibleReports]);

  /* Bulk-action selection state. */
  const bulkSel = useBulkSelection<string>();
  const visibleIds = useMemo(
    () => filteredReports.map((r) => r.id),
    [filteredReports],
  );
  const allSelected = bulkSel.allSelectedAmong(visibleIds);
  const someSelected = bulkSel.someSelectedAmong(visibleIds);

  const onBulkMarkRead = () => {
    if (!user?.email) return;
    const ids = Array.from(bulkSel.selected);
    reports.markManyRead(ids, user.email);
    bulkSel.clear();
    toast({
      variant: "success",
      title: "ໝາຍວ່າອ່ານແລ້ວ",
      description: `${ids.length} ລາຍງານ`,
    });
  };

  const onBulkDelete = () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    reports.removeMany(ids);
    bulkSel.clear();
    toast({
      variant: "error",
      title: "ລຶບສຳເລັດ",
      description: `${ids.length} ລາຍງານ`,
    });
  };

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      {/* ── Header ── */}
      <div className="mb-5 flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          <div className="size-11 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
            <SirenIcon className="size-5 text-red-600" />
          </div>
          <div>
            <h1 className="font-bold text-[20px] text-[#0f172a] dark:text-white">
              ແຈ້ງເບາະແສ ແລະ ເຫດສຸກເສີນ
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5 max-w-[640px]">
              ລາຍງານການລັກລອບຂຸດຄົ້ນ, ກົນຈັກໜັກຜິດກົດໝາຍ ຫຼື
              ອຸປະຕິເຫດພາກສະໜາມ. ລະບົບຈະແຈ້ງເຕືອນຜູ້ກ່ຽວຂ້ອງທັນທີ.
            </p>
          </div>
        </div>
        <Button
          onClick={() => setShowForm(true)}
          className="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold flex items-center gap-2 shadow-md shadow-red-500/30"
        >
          <SirenIcon className="size-4" />
          ແຈ້ງເຫດໃໝ່
        </Button>
      </div>

      {/* ── Dashboard chips (Company Management style) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        <StatChip
          accentColor="#4f46e5"
          border="border-[#c7d2fe] dark:border-[#312e5f]"
          iconBg="bg-[#eef2ff]"
          iconColor="text-[#4f46e5]"
          icon={ImageIcon}
          label="ລາຍງານທັງໝົດ"
          value={counts.total}
          sub="ລາຍການ"
        />
        <StatChip
          accentColor="#d97706"
          border="border-[#fde68a]"
          iconBg="bg-[#fffbeb]"
          iconColor="text-[#d97706]"
          icon={ClockIcon}
          label="ລໍຖ້າ"
          value={counts.pending}
          sub="ຍັງບໍ່ດຳເນີນການ"
        />
        <StatChip
          accentColor="#2563eb"
          border="border-[#bfdbfe]"
          iconBg="bg-[#eff6ff]"
          iconColor="text-[#2563eb]"
          icon={Loader2Icon}
          label="ກຳລັງສືບສວນ"
          value={counts.investigating}
          sub="ກຳລັງດຳເນີນການ"
        />
        <StatChip
          accentColor="#059669"
          border="border-[#bbf7d0]"
          iconBg="bg-[#f0fdf4]"
          iconColor="text-[#059669]"
          icon={CheckCircleIcon}
          label="ແກ້ໄຂແລ້ວ"
          value={counts.resolved}
          sub="ປິດເຄສ"
        />
        <StatChip
          accentColor="#dc2626"
          border="border-[#fecaca]"
          iconBg="bg-[#fef2f2]"
          iconColor="text-[#dc2626]"
          icon={AlertTriangleIcon}
          label="ດ່ວນທີ່ສຸດ ຍັງເປີດ"
          value={counts.critical}
          sub="ຕ້ອງດຳເນີນການ"
        />
      </div>

      {/* ── List card ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        {/* Header bar — bulk action bar swap mirrors Company list. */}
        <div className="px-3 sm:px-5 py-3 border-b border-[#f1f5f9]">
          {bulkSel.count > 0 ? (
            <BulkActionBar
              count={bulkSel.count}
              itemLabelLao="ລາຍງານ"
              itemLabelEn="reports"
              onCancel={() => bulkSel.clear()}
              onMarkRead={onBulkMarkRead}
              onDelete={onBulkDelete}
            />
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Status filter */}
              <FilterPill
                value={filterStatus}
                onChange={(v) => setFilterStatus(v as "all" | IncidentStatus)}
                options={[
                  { value: "all", label: "ສະຖານະທັງໝົດ" },
                  { value: "pending", label: "ລໍຖ້າ" },
                  { value: "investigating", label: "ກຳລັງສືບສວນ" },
                  { value: "resolved", label: "ແກ້ໄຂແລ້ວ" },
                ]}
              />
              <FilterPill
                value={filterUrgency}
                onChange={(v) => setFilterUrgency(v as "all" | IncidentUrgency)}
                options={[
                  { value: "all", label: "ດ່ວນທັງໝົດ" },
                  { value: "normal", label: "ປົກກະຕິ" },
                  { value: "urgent", label: "ດ່ວນ" },
                  { value: "critical", label: "ດ່ວນທີ່ສຸດ" },
                ]}
              />
              <span className="ml-auto text-xs text-[#94a3b8]">
                {filteredReports.length} / {visibleReports.length} ລາຍງານ
              </span>
            </div>
          )}
        </div>

        {/* Table */}
        {filteredReports.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <SirenIcon className="size-10 text-[#cbd5e1] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#475569]">
              ຍັງບໍ່ມີລາຍງານໃນຂອບເຂດທີ່ເລືອກ
            </p>
            <p className="text-xs text-[#94a3b8] mt-1">
              ກົດ "ແຈ້ງເຫດໃໝ່" ເພື່ອສ້າງລາຍງານ
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#16192a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="py-3 px-3 w-[44px]">
                    <BulkCheckbox
                      checked={allSelected}
                      indeterminate={someSelected}
                      onChange={(c) =>
                        c
                          ? bulkSel.selectMany(visibleIds)
                          : bulkSel.deselectMany(visibleIds)
                      }
                      ariaLabel="ເລືອກລາຍງານທັງໝົດທີ່ສະແດງ"
                      stopRowPropagation={false}
                    />
                  </th>
                  <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                    ປະເພດ
                  </th>
                  <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                    ດ່ວນ
                  </th>
                  <th className="text-left py-3 px-3 font-semibold text-[#64748b] hidden md:table-cell">
                    ບໍລິສັດ / ໂຄງການ
                  </th>
                  <th className="text-left py-3 px-3 font-semibold text-[#64748b] hidden lg:table-cell">
                    ພິກັດ
                  </th>
                  <th className="text-left py-3 px-3 font-semibold text-[#64748b] hidden md:table-cell">
                    ຜູ້ແຈ້ງ
                  </th>
                  <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                    ສະຖານະ
                  </th>
                  <th className="py-3 px-3 font-semibold text-[#64748b] text-right">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((r) => {
                  const isSelected = bulkSel.isSelected(r.id);
                  const unread =
                    user?.email &&
                    !(r.readBy && r.readBy[user.email]);
                  return (
                    <tr
                      key={r.id}
                      className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${
                        isSelected
                          ? "bg-[#eef2ff]/60"
                          : unread
                            ? "bg-red-50/40"
                            : "hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      }`}
                    >
                      <td className="py-3 px-3">
                        <BulkCheckbox
                          checked={isSelected}
                          onChange={() => bulkSel.toggle(r.id)}
                          ariaLabel="ເລືອກລາຍງານ"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#1e293b] dark:text-white">
                          {TYPE_LABELS[r.type].lo}
                        </p>
                        <p className="text-[10.5px] text-[#94a3b8] line-clamp-2 max-w-[260px]">
                          {r.description}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${URGENCY_META[r.urgency].cls}`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              r.urgency === "critical"
                                ? "bg-red-500 animate-pulse"
                                : r.urgency === "urgent"
                                  ? "bg-amber-500"
                                  : "bg-slate-400"
                            }`}
                          />
                          {URGENCY_META[r.urgency].lo}
                        </span>
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-[12px] text-[#475569]">
                        <div className="flex flex-col gap-0.5">
                          {r.companyName && <span>{r.companyName}</span>}
                          {r.projectName && (
                            <span className="text-[10.5px] text-[#94a3b8]">
                              {r.projectName}
                            </span>
                          )}
                          {!r.companyName && !r.projectName && (
                            <span className="text-[#cbd5e1]">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden lg:table-cell text-[11.5px] text-[#475569] tabular-nums">
                        {r.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPinIcon className="size-3 text-[#4f46e5]" />
                            {r.location.lat.toFixed(4)},{" "}
                            {r.location.lng.toFixed(4)}
                          </span>
                        ) : r.locationLabel ? (
                          r.locationLabel
                        ) : (
                          <span className="text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-[12px] text-[#475569]">
                        <div className="flex flex-col gap-0.5">
                          <span>{r.reportedBy}</span>
                          <span className="text-[10.5px] text-[#94a3b8]">
                            {new Date(r.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <StatusPicker
                          value={r.status}
                          onChange={(next) => {
                            reports.updateStatus(r.id, next);
                            toast({
                              variant: "success",
                              title: "ປ່ຽນສະຖານະແລ້ວ",
                              description: STATUS_META[next].lo,
                            });
                          }}
                        />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {user?.email && unread && (
                            <button
                              type="button"
                              onClick={() => reports.markRead(r.id, user.email)}
                              className="size-7 inline-flex items-center justify-center rounded-md text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                              title="ໝາຍວ່າອ່ານແລ້ວ"
                            >
                              <CheckCheckIcon className="size-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => reports.remove(r.id)}
                            className="size-7 inline-flex items-center justify-center rounded-md text-red-500 hover:bg-red-50"
                            title="ລຶບ"
                          >
                            <Trash2Icon className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <ReportFormModal
          companies={companies}
          projects={projects}
          onClose={() => setShowForm(false)}
          onSubmit={async (input) => {
            const created = await reports.add({
              ...input,
              reportedBy: user?.name || "ບໍ່ລະບຸ",
              reportedByEmail: user?.email,
              ministryId: user?.ministryId,
            });
            // Floating alert + sound — red emergency-grade.
            toast({
              variant: "error",
              title: "ມີລາຍງານເຫດສຸກເສີນໃໝ່",
              description: `${TYPE_LABELS[created.type].lo} · ${URGENCY_META[created.urgency].lo}`,
            });
            playNotificationSound();
            setShowForm(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * Stat chip — Company Management visual contract:
 *   white surface, 2px coloured border, icon in a tinted square,
 *   small label, large bold value, tiny sub-label.
 */
function StatChip({
  accentColor,
  border,
  iconBg,
  iconColor,
  icon: Icon,
  label,
  value,
  sub,
}: {
  accentColor: string;
  border: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  sub?: string;
}) {
  return (
    <div
      className={`relative bg-white dark:bg-[#1a1d2e] rounded-2xl border-2 ${border} overflow-hidden`}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className={`${iconBg} rounded-xl p-2`}>
            <Icon className={`size-5 ${iconColor}`} />
          </div>
        </div>
        <p className="text-xs text-[#64748b]">{label}</p>
        <p
          className="font-extrabold text-3xl mt-0.5 leading-none tabular-nums"
          style={{ color: accentColor }}
        >
          {value.toLocaleString()}
        </p>
        {sub && <p className="text-[10px] text-[#94a3b8] mt-1">{sub}</p>}
      </div>
    </div>
  );
}

/* ─── Filter pill ────────────────────────────────────────────── */
function FilterPill({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:border-[#4f46e5]"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/* ─── Status picker ───────────────────────────────────────────── */
function StatusPicker({
  value,
  onChange,
}: {
  value: IncidentStatus;
  onChange: (v: IncidentStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  const meta = STATUS_META[value];
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${meta.cls}`}
      >
        {meta.lo}
        <ChevronDownIcon className="size-3" />
      </button>
      {open && (
        <div className="absolute z-30 right-0 mt-1 min-w-[160px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl py-1">
          {(["pending", "investigating", "resolved"] as const).map((s) => {
            const active = s === value;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  onChange(s);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
              >
                <span>{STATUS_META[s].lo}</span>
                {active && <CheckIcon className="size-3.5 text-[#4f46e5]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─── Report Form Modal ──────────────────────────────────────── */
function ReportFormModal({
  companies,
  projects,
  onClose,
  onSubmit,
}: {
  companies: { id: number; nameLao: string }[];
  projects: { id: string; name: string; companyId?: number }[];
  onClose: () => void;
  onSubmit: (
    input: Omit<
      IncidentReport,
      "id" | "createdAt" | "status" | "readBy" | "reportedBy" | "reportedByEmail" | "ministryId"
    >,
  ) => void | Promise<void>;
}) {
  const { toast } = useToast();
  const [type, setType] = useState<IncidentType>("illegal_mining");
  const [urgency, setUrgency] = useState<IncidentUrgency>("urgent");
  const [description, setDescription] = useState("");
  const [companyId, setCompanyId] = useState<string>("");
  const [projectId, setProjectId] = useState<string>("");
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);
  const [locationLabel, setLocationLabel] = useState("");
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const projectsForCompany = useMemo(
    () =>
      companyId
        ? projects.filter((p) => String(p.companyId) === companyId)
        : projects,
    [projects, companyId],
  );

  const requestGps = () => {
    if (!("geolocation" in navigator)) {
      toast({
        variant: "error",
        title: "ບໍ່ສາມາດຮັບ GPS",
        description: "Browser ບໍ່ຮອງຮັບ Geolocation",
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        toast({
          variant: "error",
          title: "ຮັບ GPS ບໍ່ສຳເລັດ",
          description: err.message,
        });
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoError(null);
    const slots = 5 - photoUrls.length;
    if (slots <= 0) {
      setPhotoError("ອັບໂຫຼດໄດ້ບໍ່ເກີນ 5 ຮູບ");
      return;
    }
    const picks = Array.from(files).slice(0, slots);
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      picks.forEach((f) => fd.append("files", f));
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { urls?: string[] };
      const urls = json.urls ?? [];
      setPhotoUrls((prev) => [...prev, ...urls]);
    } catch (e: any) {
      setPhotoError(e?.message || "ອັບໂຫຼດບໍ່ສຳເລັດ");
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = () => {
    if (!description.trim()) {
      toast({
        variant: "error",
        title: "ກະລຸນາໃສ່ລາຍລະອຽດ",
      });
      return;
    }
    const company = companies.find((c) => String(c.id) === companyId);
    const project = projects.find((p) => p.id === projectId);
    onSubmit({
      type,
      urgency,
      description: description.trim(),
      location: location ?? undefined,
      locationLabel: locationLabel.trim() || undefined,
      companyId: company?.id,
      companyName: company?.nameLao,
      projectId: project?.id,
      projectName: project?.name,
      photoUrls: photoUrls.length ? photoUrls : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <SirenIcon className="size-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <h2 className="font-bold text-[#1e293b] dark:text-[#e2e8f0] text-base">
                ແຈ້ງເຫດໃໝ່
              </h2>
              <p className="text-[11px] text-[#94a3b8]">
                ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບຖ້ວນ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="size-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center"
          >
            <XIcon className="size-4 text-[#64748b]" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {/* Type */}
          <Field label="ປະເພດເຫດການ *">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TYPE_LABELS) as IncidentType[]).map((t) => {
                const active = t === type;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`text-left rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors ${
                      active
                        ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5] ring-1 ring-[#4f46e5]/30"
                        : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:border-[#c7d2fe] dark:border-[#312e5f]"
                    }`}
                  >
                    {TYPE_LABELS[t].lo}
                  </button>
                );
              })}
            </div>
          </Field>

          {/* Urgency */}
          <Field label="ລະດັບຄວາມດ່ວນ *">
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(URGENCY_META) as IncidentUrgency[]).map((u) => {
                const active = u === urgency;
                const m = URGENCY_META[u];
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUrgency(u)}
                    className={`rounded-lg border px-3 py-2 text-[12px] font-semibold transition-all ${
                      active
                        ? `${m.cls} ring-2 ${m.ring}`
                        : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#94a3b8] hover:border-[#c7d2fe] dark:border-[#312e5f]"
                    }`}
                  >
                    {m.lo}
                  </button>
                );
              })}
            </div>
          </Field>

          {/* Company / Project */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="ບໍລິສັດ (ທາງເລືອກ)">
              <select
                value={companyId}
                onChange={(e) => {
                  setCompanyId(e.target.value);
                  setProjectId("");
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:border-[#4f46e5]"
              >
                <option value="">— ບໍ່ລະບຸ —</option>
                {companies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nameLao}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="ໂຄງການສຳປະທານ (ທາງເລືອກ)">
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                disabled={projectsForCompany.length === 0}
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:border-[#4f46e5] disabled:opacity-50"
              >
                <option value="">— ບໍ່ລະບຸ —</option>
                {projectsForCompany.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {/* Location */}
          <Field label="ສະຖານທີ່">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={requestGps}
                  className="h-9 px-3 rounded-lg border border-[#4f46e5]/40 text-[12px] font-medium text-[#4f46e5] dark:text-[#a5b4fc] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] inline-flex items-center gap-1.5"
                >
                  <MapPinIcon className="size-4" />
                  ດຶງ GPS
                </button>
                {location && (
                  <span className="text-[11px] text-[#475569] tabular-nums">
                    {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                    {location.accuracy ? ` ±${Math.round(location.accuracy)}m` : ""}
                  </span>
                )}
              </div>
              <input
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="ບ້ານ / ເມືອງ / ແຂວງ (ຖ້າມີ)"
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:border-[#4f46e5]"
              />
            </div>
          </Field>

          {/* Photos */}
          <Field label="ຮູບພາບ / ຫຼັກຖານ (ສູງສຸດ 5 ຮູບ)">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {photoUrls.map((u) => (
                  <div
                    key={u}
                    className="relative size-16 rounded-lg overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]"
                  >
                    <img
                      src={u}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoUrls((prev) => prev.filter((p) => p !== u))
                      }
                      className="absolute top-0 right-0 size-5 bg-black/60 text-white text-[10px] flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {photoUrls.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={photoBusy}
                    className="size-16 rounded-lg border-2 border-dashed border-[#c7d2fe] dark:border-[#312e5f] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] inline-flex items-center justify-center disabled:opacity-50"
                  >
                    {photoBusy ? (
                      <Loader2Icon className="size-5 animate-spin" />
                    ) : (
                      <PlusIcon className="size-5" />
                    )}
                  </button>
                )}
              </div>
              {photoError && (
                <p className="text-[11px] text-[#dc2626]">{photoError}</p>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(e.target.files);
                  if (e.target) e.target.value = "";
                }}
              />
            </div>
          </Field>

          {/* Description */}
          <Field label="ລາຍລະອຽດ *">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="ບອກລາຍລະອຽດເຫດການ — ສິ່ງທີ່ເຫັນ, ເວລາ, ຜູ້ກ່ຽວຂ້ອງ..."
              className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-[#e2e8f0] focus:outline-none focus:border-[#4f46e5] resize-none"
            />
          </Field>
        </div>

        <div className="flex justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-sm"
          >
            ຍົກເລີກ
          </button>
          <button
            type="button"
            onClick={submit}
            className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-md shadow-red-500/30"
          >
            <SirenIcon className="size-4" />
            ສົ່ງລາຍງານ
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wide">
        {label}
      </label>
      {children}
    </div>
  );
}
