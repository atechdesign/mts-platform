import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useReadStatus } from "@/lib/useReadStatus";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { Button } from "@/components/ui/button";
import {
  UsersIcon,
  SearchIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  EyeIcon,
  XIcon,
  RefreshCwIcon,
  ChevronDownIcon,
  PhoneIcon,
  MailIcon,
  BuildingIcon,
  BadgeCheckIcon,
  ShieldIcon,
  AlertTriangleIcon,
  CalendarIcon,
  TrendingUpIcon,
  CheckCircleIcon,
  XCircleIcon,
  UserIcon,
  ChevronRightIcon,
  SaveIcon,
  UserXIcon,
  Loader2 as Loader2Icon,
  CheckIcon,
} from "lucide-react";

const font = "";
const API = "/api";

/* ═══════════════════════════════════════════════
   TYPES
═══════════════════════════════════════════════ */
interface OrgEntity {
  id: string;
  nameLao: string;
  nameEn: string;
  code?: string;
  status?: string;
}
interface Ministry extends OrgEntity {}
interface Department extends OrgEntity {
  ministryId?: string;
}
interface Division extends OrgEntity {
  departmentId?: string;
}
interface Section extends OrgEntity {
  divisionId?: string;
}
interface Position extends OrgEntity {
  level?: number;
  /** Tier this position lives at — set in Organization Management. */
  orgScope?: "ministry" | "department" | "division" | "section";
  /** Specific unit at that tier (ministry id / dept id / etc). */
  orgUnitId?: string;
}

interface Staff {
  id: string;
  nameLao: string;
  nameEn: string;
  code: string; // employee / civil-servant ID
  status: string;
  phone: string;
  email: string;
  photo: string;
  positionId: string;
  orgMinistryId: string;
  orgDepartmentId: string;
  orgDivisionId: string;
  orgSectionId: string;
  // legacy fields from old format
  firstName?: string;
  lastName?: string;
  firstNameEn?: string;
  lastNameEn?: string;
  departmentId?: string;
  divisionId?: string;
  sectionId?: string;
}

interface OrgData {
  ministries: Ministry[];
  departments: Department[];
  divisions: Division[];
  sections: Section[];
  positions: Position[];
  staff: Staff[];
}

interface StaffForm {
  nameLao: string;
  nameEn: string;
  code: string;
  phone: string;
  email: string;
  photo: string;
  positionId: string;
  orgMinistryId: string;
  orgDepartmentId: string;
  orgDivisionId: string;
  orgSectionId: string;
  status: string;
}

const EMPTY_FORM: StaffForm = {
  nameLao: "",
  nameEn: "",
  code: "",
  phone: "",
  email: "",
  photo: "",
  positionId: "",
  orgMinistryId: "",
  orgDepartmentId: "",
  orgDivisionId: "",
  orgSectionId: "",
  status: "active",
};

const STATUS_CFG: Record<
  string,
  { lo: string; en: string; cls: string; dot: string }
> = {
  active: {
    lo: "ຢູ່ໃນຕຳແໜ່ງ",
    en: "Active",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  leave: {
    lo: "ລາພັກ",
    en: "On Leave",
    cls: "bg-amber-100  text-amber-700  dark:bg-amber-950/40  dark:text-amber-400",
    dot: "bg-amber-500",
  },
  inactive: {
    lo: "ອອກຈາກງານ",
    en: "Inactive",
    cls: "bg-red-100    text-red-700    dark:bg-red-950/40    dark:text-red-400",
    dot: "bg-red-500",
  },
};

/* ═══════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════ */
function staffDisplayName(s: Staff, lo: boolean) {
  if (lo) return s.nameLao || `${s.firstName ?? ""} ${s.lastName ?? ""}`.trim();
  return (
    s.nameEn ||
    `${s.firstNameEn ?? ""} ${s.lastNameEn ?? ""}`.trim() ||
    s.nameLao
  );
}
function staffInitials(s: Staff) {
  const n = s.nameLao || s.firstName || "?";
  return n[0]?.toUpperCase() ?? "?";
}
function staffDeptId(s: Staff) {
  return s.orgDepartmentId || s.departmentId || "";
}
function staffDivId(s: Staff) {
  return s.orgDivisionId || s.divisionId || "";
}
function staffMinId(s: Staff) {
  return s.orgMinistryId || "";
}

const AVATAR_COLORS = [
  "from-[#4f46e5] to-[#7c3aed]",
  "from-[#0ea5e9] to-[#2563eb]",
  "from-[#059669] to-[#10b981]",
  "from-[#d97706] to-[#f59e0b]",
  "from-[#dc2626] to-[#f97316]",
];
function avatarColor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/* ═══════════════════════════════════════════════
   DELETE CONFIRM MODAL
═══════════════════════════════════════════════ */
function DeleteModal({
  name,
  onConfirm,
  onDeactivate,
  onCancel,
  lo,
}: {
  name: string;
  onConfirm: () => void;
  onDeactivate: () => void;
  onCancel: () => void;
  lo: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div
        className={`bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-sm p-6 ${font}`}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/40 flex items-center justify-center">
            <AlertTriangleIcon className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h3 className="font-bold text-[#1e293b] dark:text-white text-[15px]">
              {lo ? "ລຶບ / ປ່ຽນສະຖານະ" : "Delete / Deactivate"}
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">{name}</p>
          </div>
        </div>
        <p
          className={`text-sm text-[#475569] dark:text-[#94a3b8] mb-5 ${font}`}
        >
          {lo
            ? "ທ່ານຕ້ອງການ ລຶບຖາວອນ ຫຼື ປ່ຽນເປັນ 'ອອກຈາກງານ' ເພື່ອເກັບປະຫວັດ?"
            : "Permanently delete or set as Inactive to keep the record?"}
        </p>
        <div className="flex flex-col gap-2">
          <button
            onClick={onDeactivate}
            className={`w-full h-10 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-700 dark:bg-amber-950/40 dark:hover:bg-amber-900/40 dark:text-amber-400 text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${font}`}
          >
            <UserXIcon className="w-4 h-4" />
            {lo ? "ປ່ຽນເປັນ 'ອອກຈາກງານ'" : "Set as Inactive"}
          </button>
          <button
            onClick={onConfirm}
            className={`w-full h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${font}`}
          >
            <Trash2Icon className="w-4 h-4" />
            {lo ? "ລຶບຖາວອນ" : "Delete Permanently"}
          </button>
          <button
            onClick={onCancel}
            className={`w-full h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors ${font}`}
          >
            {lo ? "ຍົກເລີກ" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   DETAIL MODAL
═══════════════════════════════════════════════ */
function DetailModal({
  staff,
  org,
  onClose,
  onEdit,
  lo,
}: {
  staff: Staff;
  org: OrgData;
  onClose: () => void;
  onEdit: () => void;
  lo: boolean;
}) {
  const pos = org.positions.find((p) => p.id === staff.positionId);
  const dep = org.departments.find((d) => d.id === staffDeptId(staff));
  const div = org.divisions.find((d) => d.id === staffDivId(staff));
  const min = org.ministries.find((m) => m.id === staffMinId(staff));
  const status = STATUS_CFG[staff.status] ?? STATUS_CFG.active;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-lg max-h-[90vh] overflow-y-auto ${font}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#f1f5f9] dark:border-[#1e2235]">
          <div className="flex items-center gap-3">
            {staff.photo ? (
              <img
                src={staff.photo}
                alt=""
                className="w-12 h-12 rounded-2xl object-cover"
              />
            ) : (
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${avatarColor(staff.id)} flex items-center justify-center text-white font-bold text-lg`}
              >
                {staffInitials(staff)}
              </div>
            )}
            <div>
              <h3 className="font-bold text-[#1e293b] dark:text-white text-[15px]">
                {staffDisplayName(staff, lo)}
              </h3>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] font-mono mt-0.5">
                {staff.code || staff.id}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onEdit}
              className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[12px] font-semibold hover:bg-[#e0e7ff] transition-colors"
            >
              <PencilIcon className="w-3.5 h-3.5" />
              {lo ? "ແກ້ໄຂ" : "Edit"}
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#232640]"
            >
              <XIcon className="w-4 h-4 text-[#64748b]" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Status */}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${status.cls}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
            {lo ? status.lo : status.en}
          </span>

          {/* Info grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              {
                label: lo ? "ກະຊວງ" : "Ministry",
                val: min ? (lo ? min.nameLao : min.nameEn) : "—",
                icon: BuildingIcon,
              },
              {
                label: lo ? "ກົມ" : "Department",
                val: dep ? (lo ? dep.nameLao : dep.nameEn) : "—",
                icon: BuildingIcon,
              },
              {
                label: lo ? "ພະແນກ" : "Division",
                val: div ? (lo ? div.nameLao : div.nameEn) : "—",
                icon: BuildingIcon,
              },
              {
                label: lo ? "ຕຳແໜ່ງ" : "Position",
                val: pos ? (lo ? pos.nameLao : pos.nameEn) : "—",
                icon: BadgeCheckIcon,
              },
              {
                label: lo ? "ເບີໂທ" : "Phone",
                val: staff.phone || "—",
                icon: PhoneIcon,
              },
              {
                label: lo ? "ອີເມວ" : "Email",
                val: staff.email || "—",
                icon: MailIcon,
              },
            ].map((item, i) => (
              <div
                key={i}
                className="bg-[#f8f9fc] dark:bg-[#16192a] rounded-xl p-3"
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <item.icon className="w-3.5 h-3.5 text-[#4f46e5]" />
                  <span className="text-[10px] font-semibold text-[#64748b] dark:text-[#94a3b8]">
                    {item.label}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#1e293b] dark:text-white break-all">
                  {item.val}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   ADD / EDIT MODAL
═══════════════════════════════════════════════ */
/* ─── SearchablePicker ─────────────────────────────────────────────
 * Drop-in replacement for the native <select> used in the Add Staff
 * modal. Renders a button-trigger; on click an overlay popover with a
 * search field + scrollable option list mounts immediately below.
 *
 * Behaviour:
 *   - Click outside to close.
 *   - Esc to close.
 *   - Type to filter — searches `label` AND optional `sub` (e.g. unit
 *     code, English name) so the user can find a row by either Lao or
 *     English text without changing language.
 *   - Disabled state: trigger is dimmed and not clickable, and a hint
 *     can be shown via the `disabledHint` prop (rendered inside the
 *     trigger when there's no value).
 *
 * Pure-presentational; the parent owns `value` and the `onChange`
 * callback. */
type PickerOption = {
  value: string;
  label: string;
  sub?: string;
};

function SearchablePicker({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  disabledHint,
  searchPlaceholder,
  emptyText,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  options: PickerOption[];
  placeholder: string;
  disabled?: boolean;
  disabledHint?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) || null;
  const filtered = !query.trim()
    ? options
    : options.filter((o) => {
        const q = normalizeSearchText(query);
        return (
          normalizeSearchText(o.label).includes(q) ||
          (o.sub ? normalizeSearchText(o.sub).includes(q) : false)
        );
      });

  return (
    <div ref={ref} className={`relative w-full ${className ?? ""}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((o) => !o);
          setQuery("");
        }}
        className={`w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-xl border bg-white dark:bg-[#16192a] text-sm focus:outline-none transition-colors ${
          disabled
            ? "opacity-50 cursor-not-allowed border-[#e2e8f0] dark:border-[#2d3348] text-[#94a3b8]"
            : open
              ? "border-[#4f46e5] ring-1 ring-[#4f46e5]/20 text-[#1e293b] dark:text-white"
              : "border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe] dark:border-[#312e5f] text-[#1e293b] dark:text-white"
        }`}
      >
        <span className="truncate flex-1 min-w-0">
          {selected ? (
            selected.label
          ) : (
            <span className="text-[#94a3b8]">
              {disabled && disabledHint ? disabledHint : placeholder}
            </span>
          )}
        </span>
        <ChevronDownIcon
          className={`shrink-0 w-3.5 h-3.5 text-[#94a3b8] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && !disabled && (
        <div className="absolute z-50 mt-1.5 left-0 right-0 bg-white dark:bg-[#0f111a] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] shadow-xl shadow-[#4f46e5]/10 overflow-hidden">
          <div className="p-2 border-b border-[#f1f5f9] dark:border-[#1e2235]">
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder ?? "ຄົ້ນຫາ..."}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5]"
              />
            </div>
          </div>
          <div className="max-h-[240px] overflow-y-auto py-1">
            {/* Clear option — lets the user un-pick. */}
            {value !== "" && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                  setQuery("");
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left text-[#94a3b8] italic hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
              >
                — ຍົກເລີກການເລືອກ —
              </button>
            )}
            {filtered.length === 0 ? (
              <p className="text-xs text-[#94a3b8] text-center py-4">
                {emptyText ?? "ບໍ່ພົບຂໍ້ມູນ"}
              </p>
            ) : (
              filtered.map((o) => {
                const active = o.value === value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${
                      active
                        ? "bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]"
                        : "text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                    }`}
                  >
                    <span className="flex flex-col leading-tight flex-1 min-w-0">
                      <span className="truncate font-medium">{o.label}</span>
                      {o.sub && (
                        <span className="truncate text-[10.5px] text-[#94a3b8]">
                          {o.sub}
                        </span>
                      )}
                    </span>
                    {active && (
                      <CheckIcon className="size-3.5 shrink-0 text-[#4f46e5]" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StaffFormModal({
  initial,
  org,
  onSave,
  onClose,
  lo,
  saving,
}: {
  initial: StaffForm & { id?: string };
  org: OrgData;
  onSave: (form: StaffForm & { id?: string }) => void;
  onClose: () => void;
  lo: boolean;
  saving: boolean;
}) {
  const [form, setForm] = useState<StaffForm & { id?: string }>(initial);
  const isEdit = !!initial.id;
  // Photo upload state — busy flag drives the spinner; errorMsg shown
  // inline under the avatar when the upload call fails.
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const set = (k: keyof StaffForm, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  /**
   * Upload a picked image file to the existing /api/upload endpoint
   * (multer-backed; returns `{ urls: [...] }`). On success we stash
   * the first URL into `form.photo` so the avatar updates and the
   * staff record persists with a real URL on save. Any failure is
   * surfaced inline — we don't auto-retry.
   */
  const handlePhotoFile = async (file: File | null | undefined) => {
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith("image/")) {
      setPhotoError(lo ? "ກະລຸນາເລືອກໄຟລ໌ຮູບພາບ" : "Pick an image file");
      return;
    }
    // Soft cap — multer enforces its own limit too.
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(
        lo ? "ໄຟລ໌ໃຫຍ່ກວ່າ 5MB ບໍ່ສາມາດອັບໂຫຼດໄດ້" : "File exceeds 5MB",
      );
      return;
    }
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      fd.append("files", file);
      const res = await fetch(`${API}/upload`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { urls?: string[] };
      const url = json.urls?.[0];
      if (!url) throw new Error("Empty response");
      set("photo", url);
    } catch (e: any) {
      setPhotoError(
        e?.message || (lo ? "ອັບໂຫຼດບໍ່ສຳເລັດ" : "Upload failed"),
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  /**
   * derivePositionHierarchy — given a position id, walk the org tree
   * upwards from the position's anchor (orgScope + orgUnitId) and
   * return the four hierarchy ids the staff record needs.
   *
   * - position.orgScope === "ministry"   → orgUnitId = ministry id
   * - position.orgScope === "department" → orgUnitId = department id
   *                                         → ministry inferred from dept.ministryId
   * - position.orgScope === "division"   → orgUnitId = division id
   *                                         → dept   from div.departmentId
   *                                         → ministry from dept.ministryId
   * - position.orgScope === "section"    → orgUnitId = section id
   *                                         → cascade up through div/dept/ministry
   *
   * Anything missing (orphaned position, scope undefined) returns
   * empty strings so the existing form behaviour still applies.
   */
  const derivePositionHierarchy = (
    positionId: string,
  ): {
    orgMinistryId: string;
    orgDepartmentId: string;
    orgDivisionId: string;
    orgSectionId: string;
  } => {
    const empty = {
      orgMinistryId: "",
      orgDepartmentId: "",
      orgDivisionId: "",
      orgSectionId: "",
    };
    const pos = org.positions.find((p) => p.id === positionId);
    if (!pos || !pos.orgScope || !pos.orgUnitId) return empty;
    const out = { ...empty };
    if (pos.orgScope === "ministry") {
      out.orgMinistryId = pos.orgUnitId;
      return out;
    }
    if (pos.orgScope === "department") {
      out.orgDepartmentId = pos.orgUnitId;
      const d = org.departments.find((x) => x.id === pos.orgUnitId);
      out.orgMinistryId = d?.ministryId ?? "";
      return out;
    }
    if (pos.orgScope === "division") {
      out.orgDivisionId = pos.orgUnitId;
      const div = org.divisions.find((x) => x.id === pos.orgUnitId);
      out.orgDepartmentId = div?.departmentId ?? "";
      const d = out.orgDepartmentId
        ? org.departments.find((x) => x.id === out.orgDepartmentId)
        : null;
      out.orgMinistryId = d?.ministryId ?? "";
      return out;
    }
    if (pos.orgScope === "section") {
      out.orgSectionId = pos.orgUnitId;
      const sec = (org.sections ?? []).find((x) => x.id === pos.orgUnitId);
      out.orgDivisionId = sec?.divisionId ?? "";
      const div = out.orgDivisionId
        ? org.divisions.find((x) => x.id === out.orgDivisionId)
        : null;
      out.orgDepartmentId = div?.departmentId ?? "";
      const d = out.orgDepartmentId
        ? org.departments.find((x) => x.id === out.orgDepartmentId)
        : null;
      out.orgMinistryId = d?.ministryId ?? "";
      return out;
    }
    return empty;
  };

  /** Read-only display of the picked position's hierarchy chain. */
  const derivedHierarchy = useMemo(() => {
    if (!form.positionId) return null;
    const h = derivePositionHierarchy(form.positionId);
    const min = h.orgMinistryId
      ? org.ministries.find((m) => m.id === h.orgMinistryId)
      : null;
    const dep = h.orgDepartmentId
      ? org.departments.find((d) => d.id === h.orgDepartmentId)
      : null;
    const div = h.orgDivisionId
      ? org.divisions.find((d) => d.id === h.orgDivisionId)
      : null;
    const sec = h.orgSectionId
      ? (org.sections ?? []).find((s) => s.id === h.orgSectionId)
      : null;
    const chain = [
      min ? (lo ? min.nameLao : min.nameEn) : null,
      dep ? (lo ? dep.nameLao : dep.nameEn) : null,
      div ? (lo ? div.nameLao : div.nameEn) : null,
      sec ? (lo ? sec.nameLao : sec.nameEn) : null,
    ].filter(Boolean) as string[];
    return chain;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.positionId, org]);

  const inputCls = `w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] focus:ring-1 focus:ring-[#4f46e5]/20 ${font}`;
  const labelCls = `block text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] mb-1 ${font}`;
  const selectCls = `${inputCls} appearance-none cursor-pointer`;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center p-4 pt-[80px] bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div
        className={`bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-2xl ${font}`}
      >
        {/* Modal header */}
        <div className="flex items-center justify-between p-5 border-b border-[#f1f5f9] dark:border-[#1e2235]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center">
              <UserIcon className="w-5 h-5 text-[#4f46e5]" />
            </div>
            <div>
              <h2 className="font-bold text-[#1e293b] dark:text-white text-[15px]">
                {isEdit
                  ? lo
                    ? "ແກ້ໄຂຂໍ້ມູນພະນັກງານ"
                    : "Edit Staff"
                  : lo
                    ? "ເພີ່ມພະນັກງານໃໝ່"
                    : "Add New Staff"}
              </h2>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                {lo
                  ? "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບຖ້ວນ"
                  : "Please fill in all required fields"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#232640]"
          >
            <XIcon className="w-4 h-4 text-[#64748b]" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Section: ຂໍ້ມູນສ່ວນຕົວ */}
          <div>
            <p className="text-[11px] font-bold text-[#4f46e5] uppercase tracking-wider mb-3">
              {lo ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Info"}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className={labelCls}>
                  {lo ? "ຊື່ ແລະ ນາມສະກຸນ (ລາວ) *" : "Full Name (Lao) *"}
                </label>
                <input
                  value={form.nameLao}
                  onChange={(e) => set("nameLao", e.target.value)}
                  placeholder="ທອງໄຊ ສີວິໄລ"
                  className={inputCls}
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className={labelCls}>
                  {lo ? "ຊື່ ແລະ ນາມສະກຸນ (ອັງກິດ)" : "Full Name (English)"}
                </label>
                <input
                  value={form.nameEn}
                  onChange={(e) => set("nameEn", e.target.value)}
                  placeholder="Thongxai Sivilai"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  {lo ? "ເລກບັດລັດຖະກອນ *" : "Employee ID *"}
                </label>
                <input
                  value={form.code}
                  onChange={(e) => set("code", e.target.value)}
                  placeholder="MEM-2024-001"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>{lo ? "ສະຖານະ" : "Status"}</label>
                <select
                  value={form.status}
                  onChange={(e) => set("status", e.target.value)}
                  className={selectCls}
                >
                  <option value="active">
                    {lo ? "ຢູ່ໃນຕຳແໜ່ງ" : "Active"}
                  </option>
                  <option value="leave">{lo ? "ລາພັກ" : "On Leave"}</option>
                  <option value="inactive">
                    {lo ? "ອອກຈາກງານ" : "Inactive"}
                  </option>
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  {lo ? "ເບີໂທລະສັບ" : "Phone"}
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  placeholder="020 xxxx xxxx"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="name@ministry.gov.la"
                  className={inputCls}
                />
              </div>
              <div className="col-span-2">
                <label className={labelCls}>
                  {lo ? "ຮູບພາບ (ທາງເລືອກ)" : "Photo (optional)"}
                </label>
                <div className="flex items-center gap-3">
                  {/* Avatar preview — falls back to initials chip when
                      no photo is set. Click anywhere on the chip to
                      open the file picker. */}
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoBusy}
                    className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-dashed border-[#c7d2fe] dark:border-[#3f3b7a] bg-[#f8fafc] dark:bg-[#16192a] flex items-center justify-center text-[#94a3b8] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                    title={lo ? "ກົດເພື່ອອັບໂຫຼດ" : "Click to upload"}
                  >
                    {form.photo ? (
                      <img
                        src={form.photo}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon className="w-7 h-7" />
                    )}
                    {photoBusy && (
                      <div className="absolute inset-0 bg-white/70 dark:bg-black/40 flex items-center justify-center">
                        <Loader2Icon className="w-5 h-5 animate-spin text-[#4f46e5]" />
                      </div>
                    )}
                  </button>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={photoBusy}
                        className="h-8 px-3 rounded-lg border border-[#4f46e5]/40 text-[12px] font-medium text-[#4f46e5] dark:text-[#a5b4fc] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5"
                      >
                        <PencilIcon className="w-3.5 h-3.5" />
                        {form.photo
                          ? lo
                            ? "ປ່ຽນຮູບ"
                            : "Change"
                          : lo
                            ? "ອັບໂຫຼດຮູບ"
                            : "Upload"}
                      </button>
                      {form.photo && (
                        <button
                          type="button"
                          onClick={() => set("photo", "")}
                          disabled={photoBusy}
                          className="h-8 px-3 rounded-lg border border-[#fecaca] text-[12px] font-medium text-[#dc2626] bg-white dark:bg-[#1a1d2e] hover:bg-[#fef2f2] dark:hover:bg-[#3b1414] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5"
                        >
                          <Trash2Icon className="w-3.5 h-3.5" />
                          {lo ? "ລຶບ" : "Remove"}
                        </button>
                      )}
                    </div>
                    <p className="text-[10.5px] text-[#94a3b8]">
                      {lo
                        ? "JPG / PNG · ບໍ່ເກີນ 5MB"
                        : "JPG / PNG · up to 5MB"}
                    </p>
                    {photoError && (
                      <p className="text-[11px] text-[#dc2626]">{photoError}</p>
                    )}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handlePhotoFile(e.target.files?.[0]);
                      // Reset input so picking the same file twice still fires.
                      if (e.target) e.target.value = "";
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#f1f5f9] dark:border-[#1e2235]" />

          {/* Section: ຕຳແໜ່ງ ແລະ ສັງກັດ — pick a position; the org
              hierarchy is derived automatically from the position's
              orgScope/orgUnitId (set in the Organization Management
              module). Manual ministry/department/division/section
              pickers are no longer required. */}
          <div>
            <p className="text-[11px] font-bold text-[#4f46e5] uppercase tracking-wider mb-3">
              {lo ? "ຕຳແໜ່ງ" : "Position / Role"}
            </p>
            <div>
              <label className={labelCls}>
                {lo ? "ຕຳແໜ່ງ (Role) *" : "Position / Role *"}
              </label>
              <SearchablePicker
                value={form.positionId}
                onChange={(v) => {
                  // Picking a position cascades the hierarchy. Clearing
                  // it (passing "") wipes the hierarchy too — feels
                  // right since the user explicitly removed the
                  // anchor.
                  const h = v
                    ? derivePositionHierarchy(v)
                    : {
                        orgMinistryId: "",
                        orgDepartmentId: "",
                        orgDivisionId: "",
                        orgSectionId: "",
                      };
                  setForm((f) => ({ ...f, ...h, positionId: v }));
                }}
                options={org.positions.map((p) => ({
                  value: p.id,
                  label: lo ? p.nameLao : p.nameEn,
                  sub: lo ? p.nameEn : p.nameLao,
                }))}
                placeholder={
                  lo ? "-- ເລືອກຕຳແໜ່ງ --" : "-- Select Position --"
                }
                searchPlaceholder={
                  lo ? "ຄົ້ນຫາຕຳແໜ່ງ..." : "Search position..."
                }
              />
              {/* Derived hierarchy readout — shows where the picked
                  position sits in the org tree so the user can verify
                  before saving. Empty when the position has no
                  orgScope/orgUnitId set yet (legacy data). */}
              {derivedHierarchy && derivedHierarchy.length > 0 && (
                <div className="mt-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#16192a] px-3 py-2">
                  <p className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide mb-1">
                    {lo ? "ສັງກັດອັດຕະໂນມັດ" : "Auto-detected hierarchy"}
                  </p>
                  <div className="flex items-center flex-wrap gap-1.5">
                    {derivedHierarchy.map((label, i) => (
                      <span
                        key={`${label}-${i}`}
                        className="inline-flex items-center gap-1.5 text-[12px] text-[#1e293b] dark:text-white"
                      >
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            i === 0
                              ? "bg-[#eef2ff] text-[#4f46e5]"
                              : i === 1
                                ? "bg-[#dbeafe] text-[#1d4ed8]"
                                : i === 2
                                  ? "bg-[#dcfce7] text-[#15803d]"
                                  : "bg-[#fef3c7] text-[#a16207]"
                          }`}
                        >
                          {label}
                        </span>
                        {i < derivedHierarchy.length - 1 && (
                          <ChevronRightIcon className="w-3 h-3 text-[#94a3b8]" />
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {form.positionId &&
                (!derivedHierarchy || derivedHierarchy.length === 0) && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-2">
                    {lo
                      ? "ຕຳແໜ່ງນີ້ຍັງບໍ່ໄດ້ກຳນົດສັງກັດ — ກະລຸນາແກ້ໄຂໃນໂມດູນຈັດການອົງກອນ"
                      : "This position has no org unit set — please configure it in Organization Management"}
                  </p>
                )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-[#f1f5f9] dark:border-[#1e2235]">
          <button
            onClick={onClose}
            disabled={saving}
            className={`h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors ${font}`}
          >
            {lo ? "ຍົກເລີກ" : "Cancel"}
          </button>
          <button
            onClick={() => onSave(form)}
            disabled={
              saving ||
              !form.nameLao ||
              !form.code ||
              // Hierarchy is auto-derived from the position; we only
              // need the position pick itself + a ministry anchor
              // (every valid position resolves at least to a ministry).
              !form.positionId ||
              !form.orgMinistryId
            }
            className={`h-9 px-5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center gap-2 ${font}`}
          >
            {saving ? (
              <RefreshCwIcon className="w-4 h-4 animate-spin" />
            ) : (
              <SaveIcon className="w-4 h-4" />
            )}
            {isEdit
              ? lo
                ? "ບັນທຶກການແກ້ໄຂ"
                : "Save Changes"
              : lo
                ? "ເພີ່ມພະນັກງານ"
                : "Add Staff"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   MAIN PAGE
═══════════════════════════════════════════════ */

export function StaffManagementPage() {
  const { language } = useLanguage();
  const lo = language === "lo";

  const [org, setOrg] = useState<OrgData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [fMinistry, setFMinistry] = useState("all");
  const [fDept, setFDept] = useState("all");
  const [fDiv, setFDiv] = useState("all");

  /* ─── Pre-fill filters from URL params ────────────────────────
   * Org Management's "View Staff" buttons navigate here with
   * `?ministry=X` / `?department=Y` / `?division=Z`. Read those once
   * on mount so the filter matches the unit the user clicked. */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const min = sp.get("ministry");
    const dep = sp.get("department");
    const div = sp.get("division");
    if (min) setFMinistry(min);
    if (dep) setFDept(dep);
    if (div) setFDiv(div);
  }, []);
  const [fStatus, setFStatus] = useState("all");
  const [page, setPage] = useState(1);
  // Page-size selector — 0 ≡ ສະແດງທັງໝົດ. Mirrors Company / Concession.
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showPageSizeMenu) return;
    const onClick = (e: MouseEvent) => {
      if (
        pageSizeRef.current &&
        !pageSizeRef.current.contains(e.target as Node)
      ) {
        setShowPageSizeMenu(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [showPageSizeMenu]);

  // Modals
  const [viewStaff, setViewStaff] = useState<Staff | null>(null);
  const [editStaff, setEditStaff] = useState<
    (StaffForm & { id?: string }) | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<Staff | null>(null);

  // Bulk-action state — mirrors Company Management. Selection lives for
  // the session only; reload clears it.
  const { toast } = useToast();
  const bulkSel = useBulkSelection<string>();
  const staffReadStatus = useReadStatus("staff");
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);

  /* ── Load org data ── */
  const loadOrg = () => {
    setLoading(true);
    fetch(`${API}/organization`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setOrg(d);
      })
      .finally(() => setLoading(false));
  };
  useEffect(loadOrg, []);

  /* ── Cascading filter options ── */
  const deptOptions = useMemo(
    () =>
      org?.departments.filter(
        (d) => fMinistry === "all" || d.ministryId === fMinistry,
      ) ?? [],
    [org, fMinistry],
  );
  const divOptions = useMemo(
    () =>
      org?.divisions.filter(
        (d) => fDept === "all" || d.departmentId === fDept,
      ) ?? [],
    [org, fDept],
  );

  /* ── Filtered staff ── */
  const filtered = useMemo(() => {
    if (!org) return [];
    let list = org.staff;
    if (search.trim()) {
      const q = normalizeSearchText(search.trim());
      list = list.filter(
        (s) =>
          normalizeSearchText(staffDisplayName(s, true)).includes(q) ||
          normalizeSearchText(staffDisplayName(s, false)).includes(q) ||
          normalizeSearchText((s.code || "")).includes(q) ||
          normalizeSearchText((s.email || "")).includes(q),
      );
    }
    if (fMinistry !== "all")
      list = list.filter(
        (s) =>
          staffMinId(s) === fMinistry ||
          org.departments.find((d) => d.id === staffDeptId(s))?.ministryId ===
            fMinistry,
      );
    if (fDept !== "all") list = list.filter((s) => staffDeptId(s) === fDept);
    if (fDiv !== "all") list = list.filter((s) => staffDivId(s) === fDiv);
    if (fStatus !== "all") list = list.filter((s) => s.status === fStatus);
    return list;
  }, [org, search, fMinistry, fDept, fDiv, fStatus]);

  // pageSize === 0 → ສະແດງທັງໝົດ. Clamp page to range when filters shrink.
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const paginated = isShowAll
    ? filtered
    : filtered.slice((page - 1) * pageSize, page * pageSize);
  // IDs for the visible page — drives the header tri-state checkbox.
  const paginatedIds = useMemo(() => paginated.map((s) => s.id), [paginated]);
  const allVisibleSelected = bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(paginatedIds);

  /* ─── Bulk-action handlers ───────────────────────────────────────
   * Each one reads bulkSel.selected, performs its work, then clears
   * the selection so the toolbar swaps back to the search row. */
  const handleBulkMarkRead = useCallback(() => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!staffReadStatus.isRead(id)) {
        staffReadStatus.markRead(id);
        n += 1;
      }
    }
    bulkSel.clear();
    toast({
      variant: "success",
      title: lo ? "ໝາຍວ່າອ່ານແລ້ວ" : "Marked as read",
      description: lo ? `${formatNumber(n)} / ${formatNumber(ids.length)} ຄົນ` : `${n} / ${ids.length} staff`,
    });
  }, [bulkSel, staffReadStatus, toast, lo]);

  const handleBulkDownload = useCallback(() => {
    const ids = bulkSel.selected;
    const rows = (org?.staff ?? []).filter((s) => ids.has(s.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ຊື່ (ລາວ)",
      "Name (EN)",
      "ເລກລັດຖະກອນ",
      "ໂທລະສັບ",
      "ອີເມວ",
      "ກະຊວງ",
      "ກົມ",
      "ພະແນກ",
      "ຕຳແໜ່ງ",
      "ສະຖານະ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((s) => {
          const min = org?.ministries.find((m) => m.id === s.orgMinistryId);
          const dep = org?.departments.find(
            (d) => d.id === (s.orgDepartmentId || s.departmentId),
          );
          const div = org?.divisions.find(
            (d) => d.id === (s.orgDivisionId || s.divisionId),
          );
          const pos = org?.positions.find((p) => p.id === s.positionId);
          return [
            `"${(s.nameLao || "").replace(/"/g, '""')}"`,
            `"${(s.nameEn || "").replace(/"/g, '""')}"`,
            s.code || "",
            s.phone || "",
            s.email || "",
            `"${(min?.nameLao ?? "").replace(/"/g, '""')}"`,
            `"${(dep?.nameLao ?? "").replace(/"/g, '""')}"`,
            `"${(div?.nameLao ?? "").replace(/"/g, '""')}"`,
            `"${(pos?.nameLao ?? "").replace(/"/g, '""')}"`,
            s.status || "",
          ].join(",");
        }),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `staff_selected_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: lo ? "ດາວໂຫຼດສຳເລັດ" : "Downloaded",
      description: lo ? `${formatNumber(rows.length)} ຄົນ` : `${rows.length} staff`,
    });
  }, [bulkSel.selected, org, toast, lo]);

  const handleBulkDeleteConfirmed = useCallback(async () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) {
      setShowBulkDeleteConfirm(false);
      return;
    }
    setBulkDeleteBusy(true);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        const r = await fetch(`${API}/organization/staff/${id}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (r.ok || r.status === 404) ok += 1;
        else fail += 1;
      } catch {
        fail += 1;
      }
    }
    setBulkDeleteBusy(false);
    setShowBulkDeleteConfirm(false);
    bulkSel.clear();
    loadOrg();
    if (fail === 0) {
      toast({
        variant: "error",
        title: lo ? "ລຶບສຳເລັດ" : "Deleted",
        description: lo ? `${formatNumber(ok)} ຄົນ` : `${ok} staff`,
      });
    } else {
      toast({
        variant: "error",
        title: lo ? "ລຶບບໍ່ສຳເລັດບາງລາຍການ" : "Some deletes failed",
        description: lo
          ? `ສຳເລັດ ${ok} / ລົ້ມເຫລວ ${fail}`
          : `ok ${ok} / failed ${fail}`,
      });
    }
  }, [bulkSel, toast, lo]);

  /* ── Stats ── */
  const stats = useMemo(
    () => ({
      total: org?.staff.length ?? 0,
      active: org?.staff.filter((s) => s.status === "active").length ?? 0,
      leave: org?.staff.filter((s) => s.status === "leave").length ?? 0,
      inactive: org?.staff.filter((s) => s.status === "inactive").length ?? 0,
    }),
    [org],
  );

  /* ── Helpers ── */
  const getPos = (id: string) => org?.positions.find((p) => p.id === id);
  const getDep = (id: string) => org?.departments.find((d) => d.id === id);
  const getDiv = (id: string) => org?.divisions.find((d) => d.id === id);

  const clearFilters = () => {
    setSearch("");
    setFMinistry("all");
    setFDept("all");
    setFDiv("all");
    setFStatus("all");
    setPage(1);
  };
  const hasFilter =
    search ||
    fMinistry !== "all" ||
    fDept !== "all" ||
    fDiv !== "all" ||
    fStatus !== "all";

  /* ── CRUD ── */
  const handleSave = async (form: StaffForm & { id?: string }) => {
    setSaving(true);
    /**
     * Pick the most-specific NON-EMPTY parent so ministry-anchored
     * positions (only orgMinistryId set) still produce a valid
     * parentId server-side. Order: section > division > department >
     * ministry. Empty strings are skipped — only one of these fields
     * is sent in the body so the API's `parentId = ministryId ||
     * departmentId || divisionId` chain resolves correctly.
     */
    const parentSpread: Record<string, string> = (() => {
      if (form.orgSectionId) return { sectionId: form.orgSectionId };
      if (form.orgDivisionId) return { divisionId: form.orgDivisionId };
      if (form.orgDepartmentId) return { departmentId: form.orgDepartmentId };
      if (form.orgMinistryId) return { ministryId: form.orgMinistryId };
      return {} as Record<string, string>;
    })();
    const body = {
      nameLao: form.nameLao,
      nameEn: form.nameEn,
      code: form.code,
      status: form.status,
      ...parentSpread,
      // Extra fields → JSONB data
      phone: form.phone,
      email: form.email,
      photo: form.photo,
      positionId: form.positionId,
      orgMinistryId: form.orgMinistryId,
      orgDepartmentId: form.orgDepartmentId,
      orgDivisionId: form.orgDivisionId,
      orgSectionId: form.orgSectionId,
    };
    try {
      const res = await fetch(
        form.id
          ? `${API}/organization/staff/${form.id}`
          : `${API}/organization/staff`,
        {
          method: form.id ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${res.status}`);
      }
      setEditStaff(null);
      loadOrg();
      toast({
        variant: "success",
        title: lo
          ? form.id
            ? "ບັນທຶກສຳເລັດ"
            : "ເພີ່ມພະນັກງານສຳເລັດ"
          : form.id
            ? "Saved"
            : "Staff added",
      });
    } catch (e: any) {
      toast({
        variant: "error",
        title: lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: e?.message || (lo ? "ກວດສອບການເຊື່ອມຕໍ່" : "Check connection"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: Staff) => {
    await fetch(`${API}/organization/staff/${s.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    setDeleteTarget(null);
    loadOrg();
  };

  const handleDeactivate = async (s: Staff) => {
    await fetch(`${API}/organization/staff/${s.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "inactive" }),
    });
    setDeleteTarget(null);
    loadOrg();
  };

  const openEdit = (s: Staff) => {
    setViewStaff(null);
    setEditStaff({
      id: s.id,
      nameLao: s.nameLao || `${s.firstName ?? ""} ${s.lastName ?? ""}`.trim(),
      nameEn: s.nameEn || `${s.firstNameEn ?? ""} ${s.lastNameEn ?? ""}`.trim(),
      code: s.code || s.id,
      phone: s.phone || "",
      email: s.email || "",
      photo: s.photo || "",
      positionId: s.positionId || "",
      orgMinistryId: staffMinId(s),
      orgDepartmentId: staffDeptId(s),
      orgDivisionId: staffDivId(s),
      orgSectionId: s.orgSectionId || s.sectionId || "",
      status: s.status || "active",
    });
  };

  return (
    <div
      className={`min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}
    >
      {/* ══ Modals ══ */}
      {editStaff && org && (
        <StaffFormModal
          initial={editStaff}
          org={org}
          saving={saving}
          lo={lo}
          onSave={handleSave}
          onClose={() => setEditStaff(null)}
        />
      )}
      {viewStaff && org && (
        <DetailModal
          staff={viewStaff}
          org={org}
          lo={lo}
          onClose={() => setViewStaff(null)}
          onEdit={() => openEdit(viewStaff)}
        />
      )}
      {deleteTarget && (
        <DeleteModal
          name={staffDisplayName(deleteTarget, lo)}
          lo={lo}
          onConfirm={() => handleDelete(deleteTarget)}
          onDeactivate={() => handleDeactivate(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {/* ── Bulk delete confirm — shown when the user fires the bulk
          Delete from the BulkActionBar. Mirrors Company Management's
          confirm dialog. */}
      {showBulkDeleteConfirm && (
        <div
          className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#1e2235] w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="size-10 shrink-0 rounded-full bg-[#fef2f2] flex items-center justify-center">
                <Trash2Icon className="size-5 text-[#dc2626]" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold text-[#1e293b] dark:text-white text-base">
                  {lo ? "ຢືນຢັນການລຶບ" : "Confirm bulk delete"}
                </h2>
                <p className="text-sm text-[#64748b] mt-1">
                  {lo
                    ? `ກຳລັງຈະລຶບ ${formatNumber(bulkSel.count)} ຄົນ. ການລຶບນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.`
                    : `About to delete ${bulkSel.count} staff. This cannot be undone.`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <Button
                variant="outline"
                onClick={() => setShowBulkDeleteConfirm(false)}
                disabled={bulkDeleteBusy}
                className="h-9 px-4 rounded-lg"
              >
                {lo ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                onClick={() => void handleBulkDeleteConfirmed()}
                disabled={bulkDeleteBusy}
                className="h-9 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white gap-1.5"
              >
                {bulkDeleteBusy ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <Trash2Icon className="size-4" />
                )}
                <span>
                  {bulkDeleteBusy
                    ? lo
                      ? "ກຳລັງລຶບ..."
                      : "Deleting..."
                    : lo
                      ? `ລຶບ ${formatNumber(bulkSel.count)} ຄົນ`
                      : `Delete ${bulkSel.count}`}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Sticky Header — same translucent backdrop as Company Management ══ */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-mtsbackgroundbackground-02">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
            {lo ? "ໜ້າຫຼັກ" : "Home"}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {lo ? "ຈັດການຂໍ້ມູນພະນັກງານ" : "Staff Management"}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-[#1e293b] dark:text-white text-2xl leading-tight">
                {lo ? "ຈັດການຂໍ້ມູນພະນັກງານ" : "Staff Data Management"}
              </h1>
              <span className="bg-[#eeedff] text-[#4f46e5] px-3 py-1 rounded-full text-xs font-normal">
                {formatNumber(filtered.length)} {lo ? "ຄົນ" : "staff"}
              </span>
            </div>
            <p className="text-sm text-[#64748b] mt-0.5">
              {lo
                ? "ຄຸ້ມຄອງລາຍຊື່ພະນັກງານພາຍໃນອົງກອນ ແລະ ຂໍ້ມູນສັງກັດ ກະຊວງ/ກົມ/ພະແນກ ແລະ ສະຖານະການເຮັດວຽກ"
                : "Manage staff directory across ministries, departments, divisions, and employment status"}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={loadOrg}
              className="h-9 w-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors"
              title={lo ? "ໂຫຼດໃໝ່" : "Refresh"}
            >
              <RefreshCwIcon
                className={`w-4 h-4 text-[#64748b] ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              onClick={() => setEditStaff({ ...EMPTY_FORM })}
              className={`flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] active:bg-[#3730a3] text-white text-sm font-semibold transition-colors shadow-sm ${font}`}
            >
              <PlusIcon className="w-4 h-4" />
              <span>{lo ? "ເພີ່ມພະນັກງານ" : "Add Staff"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ══ Content ══ */}
      <div className="flex flex-col gap-3 p-3 sm:p-6">
        {/* ── 4 Smart KPI Cards — same layout & shadow profile as Company ── */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 w-full">
          {[
            {
              label: { lo: "ທັງໝົດ", en: "Total" },
              sub: { lo: "ພະນັກງານ", en: "Staff" },
              val: stats.total,
              accentColor: "#4f46e5",
              iconBg: "bg-[#eef2ff]",
              iconColor: "text-[#4f46e5]",
              border: "border-[#c7d2fe] dark:border-[#312e5f]",
              icon: UsersIcon,
            },
            {
              label: { lo: "ຢູ່ໃນຕຳແໜ່ງ", en: "Active" },
              sub: { lo: "ກຳລັງເຮັດວຽກ", en: "On duty" },
              val: stats.active,
              accentColor: "#059669",
              iconBg: "bg-[#f0fdf4]",
              iconColor: "text-[#059669]",
              border: "border-[#bbf7d0]",
              icon: CheckCircleIcon,
            },
            {
              label: { lo: "ລາພັກ", en: "On Leave" },
              sub: { lo: "ຊົ່ວຄາວ", en: "Temporary" },
              val: stats.leave,
              accentColor: "#d97706",
              iconBg: "bg-[#fffbeb]",
              iconColor: "text-[#d97706]",
              border: "border-[#fde68a]",
              icon: CalendarIcon,
            },
            {
              label: { lo: "ອອກຈາກງານ", en: "Inactive" },
              sub: { lo: "ບໍ່ໃຊ້ງານ", en: "Inactive" },
              val: stats.inactive,
              accentColor: "#dc2626",
              iconBg: "bg-[#fef2f2]",
              iconColor: "text-[#dc2626]",
              border: "border-[#fecaca]",
              icon: UserXIcon,
            },
          ].map((s, i) => {
            const CardIcon = s.icon;
            return (
              <div
                key={i}
                className={`relative bg-white dark:bg-[#1a1d2e] rounded-2xl border-2 ${s.border} overflow-hidden`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`${s.iconBg} rounded-xl p-2`}>
                      <CardIcon className={`size-5 ${s.iconColor}`} />
                    </div>
                  </div>
                  <p className="text-xs text-[#64748b]">
                    {lo ? s.label.lo : s.label.en}
                  </p>
                  <p
                    className="font-extrabold text-3xl mt-0.5 leading-none"
                    style={{ color: s.accentColor }}
                  >
                    {s.val.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-[#94a3b8] mt-1">
                    {lo ? s.sub.lo : s.sub.en}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Table — same chrome as Company Management */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
          <div className="px-3 sm:px-6 py-4">
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ຄົນ"
                itemLabelEn="staff"
                onCancel={() => bulkSel.clear()}
                onMarkRead={handleBulkMarkRead}
                onDownload={handleBulkDownload}
                onDelete={() => setShowBulkDeleteConfirm(true)}
                busyDelete={bulkDeleteBusy}
              />
            ) : (
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap flex-1">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={
                      lo
                        ? "ຄົ້ນຫາຊື່, ເລກບັດ, ອີເມວ..."
                        : "Search name, ID, email..."
                    }
                    className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                  />
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
                </div>
                <select
                  value={fMinistry}
                  onChange={(e) => {
                    setFMinistry(e.target.value);
                    setFDept("all");
                    setFDiv("all");
                    setPage(1);
                  }}
                  className="h-10 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer"
                >
                  <option value="all">
                    {lo ? "ທຸກກະຊວງ" : "All Ministries"}
                  </option>
                  {org?.ministries.map((m) => (
                    <option key={m.id} value={m.id}>
                      {lo ? m.nameLao : m.nameEn}
                    </option>
                  ))}
                </select>
                <select
                  value={fDept}
                  onChange={(e) => {
                    setFDept(e.target.value);
                    setFDiv("all");
                    setPage(1);
                  }}
                  className="h-10 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer"
                >
                  <option value="all">{lo ? "ທຸກກົມ" : "All Depts"}</option>
                  {deptOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {lo ? d.nameLao : d.nameEn}
                    </option>
                  ))}
                </select>
                {divOptions.length > 0 && (
                  <select
                    value={fDiv}
                    onChange={(e) => {
                      setFDiv(e.target.value);
                      setPage(1);
                    }}
                    className="h-10 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer"
                  >
                    <option value="all">
                      {lo ? "ທຸກພະແນກ" : "All Divisions"}
                    </option>
                    {divOptions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {lo ? d.nameLao : d.nameEn}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  value={fStatus}
                  onChange={(e) => {
                    setFStatus(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer"
                >
                  <option value="all">
                    {lo ? "ທຸກສະຖານະ" : "All Status"}
                  </option>
                  <option value="active">
                    {lo ? "ຢູ່ໃນຕຳແໜ່ງ" : "Active"}
                  </option>
                  <option value="leave">{lo ? "ລາພັກ" : "On Leave"}</option>
                  <option value="inactive">
                    {lo ? "ອອກຈາກງານ" : "Inactive"}
                  </option>
                </select>
              </div>
              {hasFilter && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-1 h-9 px-3 rounded-lg border border-[#dc2626]/40 bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#fef2f2] hover:border-[#dc2626] text-xs transition-colors"
                >
                  <XCircleIcon className="size-4 text-[#dc2626]" />
                  <span>{lo ? "ລ້າງ" : "Clear"}</span>
                </button>
              )}
            </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 gap-3">
              <div className="w-5 h-5 border-2 border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
              <span className="text-sm text-[#94a3b8]">
                {lo ? "ກຳລັງໂຫຼດຂໍ້ມູນ..." : "Loading..."}
              </span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#94a3b8]">
              <SearchIcon className="size-10 mb-3 opacity-30" />
              <p className="text-sm">
                {lo ? "ບໍ່ພົບຂໍ້ມູນພະນັກງານ" : "No staff found"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className={`w-full text-[12.5px] ${font}`} data-summary-ignore="true">
                <thead>
                  <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#16192a] dark:border-[#2d3348]">
                    {/* Bulk-select header — tri-state checkbox covers all
                        visible rows on the current page. */}
                    <th
                      className="py-3 px-3"
                      style={{ width: "44px" }}
                    >
                      <BulkCheckbox
                        checked={allVisibleSelected}
                        indeterminate={someVisibleSelected}
                        onChange={(c) =>
                          c
                            ? bulkSel.selectMany(paginatedIds)
                            : bulkSel.deselectMany(paginatedIds)
                        }
                        ariaLabel={
                          lo
                            ? "ເລືອກທຸກຄົນທີ່ສະແດງ"
                            : "Select all visible staff"
                        }
                        stopRowPropagation={false}
                      />
                    </th>
                    <th
                      className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]"
                      style={{ width: "60px" }}
                    >
                      {lo ? "ລຳດັບ" : "#"}
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      {lo ? "ຊື່ - ນາມສະກຸນ" : "Full Name"}
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                      {lo ? "ເລກລັດຖະກອນ" : "Employee ID"}
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden md:table-cell">
                      {lo ? "ສັງກັດ (ກົມ/ພະແນກ)" : "Dept / Division"}
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden lg:table-cell">
                      {lo ? "ຕຳແໜ່ງ" : "Position"}
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      {lo ? "ສະຖານະ" : "Status"}
                    </th>
                    <th className="py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] text-right">
                      {lo ? "ການກະທຳ" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((s, idx) => {
                    const pos = getPos(s.positionId);
                    const dep = getDep(staffDeptId(s));
                    const div = getDiv(staffDivId(s));
                    const status = STATUS_CFG[s.status] ?? STATUS_CFG.active;
                    const isRowSelected = bulkSel.isSelected(s.id);
                    return (
                      <tr
                        key={s.id}
                        className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${
                          isRowSelected
                            ? "bg-[#eef2ff]/60 dark:bg-[#312e5f]/40"
                            : "hover:bg-[#fafbff] dark:hover:bg-[#1e2235]"
                        }`}
                      >
                        {/* Bulk-select cell */}
                        <td className="py-3 px-3 align-middle">
                          <BulkCheckbox
                            checked={isRowSelected}
                            onChange={() => bulkSel.toggle(s.id)}
                            ariaLabel={
                              lo ? "ເລືອກລາຍການນີ້" : "Select this row"
                            }
                          />
                        </td>
                        {/* Row number — page-aware so it tracks the global
                            position within the filtered list. */}
                        <td className="py-3 px-4 text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                          {isShowAll ? idx + 1 : (page - 1) * pageSize + idx + 1}
                        </td>
                        {/* Name + avatar */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            {s.photo ? (
                              <img
                                src={s.photo}
                                alt=""
                                className="w-8 h-8 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div
                                className={`w-8 h-8 rounded-full bg-gradient-to-br ${avatarColor(s.id)} flex items-center justify-center text-white text-xs font-bold shrink-0`}
                              >
                                {staffInitials(s)}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-[#1e293b] dark:text-white">
                                {staffDisplayName(s, lo)}
                              </p>
                              <p className="text-[10px] text-[#94a3b8] sm:hidden font-mono">
                                {s.code || s.id}
                              </p>
                            </div>
                          </div>
                        </td>
                        {/* Employee ID */}
                        <td className="py-3 px-4 hidden sm:table-cell">
                          <span className="font-mono text-[#4f46e5] dark:text-[#818cf8] text-[11px] bg-[#eef2ff] dark:bg-[#312e5f] px-2 py-0.5 rounded-lg">
                            {s.code || s.id}
                          </span>
                        </td>
                        {/* Dept / Division */}
                        <td className="py-3 px-4 hidden md:table-cell">
                          <div className="flex flex-col gap-0.5">
                            {dep && (
                              <span className="text-[#1e293b] dark:text-white font-medium">
                                {lo ? dep.nameLao : dep.nameEn}
                              </span>
                            )}
                            {div && (
                              <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                                {lo ? div.nameLao : div.nameEn}
                              </span>
                            )}
                            {!dep && !div && (
                              <span className="text-[#94a3b8]">—</span>
                            )}
                          </div>
                        </td>
                        {/* Position */}
                        <td className="py-3 px-4 hidden lg:table-cell">
                          {pos ? (
                            <span className="flex items-center gap-1.5">
                              <ShieldIcon className="w-3 h-3 text-[#4f46e5]" />
                              <span className="text-[#1e293b] dark:text-white">
                                {lo ? pos.nameLao : pos.nameEn}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[#94a3b8]">—</span>
                          )}
                        </td>
                        {/* Status */}
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${status.cls}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${status.dot}`}
                            />
                            {lo ? status.lo : status.en}
                          </span>
                        </td>
                        {/* Actions */}
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setViewStaff(s)}
                              className="w-7 h-7 rounded-lg bg-[#f1f5f9] dark:bg-[#232640] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] flex items-center justify-center transition-colors"
                              title={lo ? "ລາຍລະອຽດ" : "View"}
                            >
                              <EyeIcon className="w-3.5 h-3.5 text-[#64748b] dark:text-[#94a3b8]" />
                            </button>
                            <button
                              onClick={() => openEdit(s)}
                              className="w-7 h-7 rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] hover:bg-[#e0e7ff] dark:hover:bg-[#3d3878] flex items-center justify-center transition-colors"
                              title={lo ? "ແກ້ໄຂ" : "Edit"}
                            >
                              <PencilIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(s)}
                              className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 flex items-center justify-center transition-colors"
                              title={lo ? "ລຶບ" : "Delete"}
                            >
                              <Trash2Icon className="w-3.5 h-3.5 text-red-500" />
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

          {/* Footer — page-size dropdown (left) + range text + page chrome
              (right). Mirrors Company / Concession layout. Always visible
              when there's at least one row so the page-size selector is
              reachable even when the list fits in a single page. */}
          {filtered.length > 0 && (
            <div className="px-3 sm:px-6 py-4 border-t border-[#f1f5f9] dark:border-[#1e2235] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div ref={pageSizeRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowPageSizeMenu((v) => !v)}
                    className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#16192a] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                    aria-haspopup="listbox"
                    aria-expanded={showPageSizeMenu}
                  >
                    <span>
                      {pageSize === 0
                        ? lo
                          ? "ທັງໝົດ"
                          : "All"
                        : `${pageSize} ${lo ? "ລາຍການ" : "rows"}`}
                    </span>
                    <ChevronDownIcon
                      className={`size-3.5 text-[#94a3b8] transition-transform ${
                        showPageSizeMenu ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {showPageSizeMenu && (
                    <div
                      className="absolute left-0 bottom-full mb-2 w-[148px] bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg z-30 py-1 animate-in fade-in slide-in-from-bottom-1 duration-150"
                      role="listbox"
                    >
                      {[10, 30, 50, 0].map((size) => {
                        const label =
                          size === 0
                            ? lo
                              ? "ທັງໝົດ"
                              : "All"
                            : `${size} ${lo ? "ລາຍການ" : "rows"}`;
                        const active = pageSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setPageSize(size);
                              setPage(1);
                              setShowPageSizeMenu(false);
                            }}
                            className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${
                              active
                                ? "bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] font-semibold"
                                : "text-[#202020] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1e2235]"
                            }`}
                          >
                            <span>{label}</span>
                            {active && (
                              <CheckIcon className="size-3.5 text-[#4f46e5]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {lo
                    ? `ສະແດງ ${
                        isShowAll ? 1 : (page - 1) * pageSize + 1
                      } - ${
                        isShowAll
                          ? filtered.length
                          : Math.min(page * pageSize, filtered.length)
                      } ຈາກ ${filtered.length}`
                    : `Showing ${
                        isShowAll ? 1 : (page - 1) * pageSize + 1
                      } - ${
                        isShowAll
                          ? filtered.length
                          : Math.min(page * pageSize, filtered.length)
                      } of ${filtered.length}`}
                </span>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#232640] disabled:opacity-30 transition-colors"
                  >
                    <ChevronDownIcon className="w-4 h-4 text-[#64748b] rotate-90" />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pg =
                      Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
                    return (
                      <button
                        key={pg}
                        onClick={() => setPage(pg)}
                        className={`w-8 h-8 rounded-lg border text-xs font-semibold transition-colors ${pg === page ? "bg-[#4f46e5] border-[#4f46e5] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640]"}`}
                      >
                        {pg}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#232640] disabled:opacity-30 transition-colors"
                  >
                    <ChevronDownIcon className="w-4 h-4 text-[#64748b] -rotate-90" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
