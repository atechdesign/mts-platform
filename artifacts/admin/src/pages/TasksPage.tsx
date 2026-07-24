/**
 * TasksPage — task management dashboard for the logged-in officer.
 *
 * Mirrors the uploaded /uploads/MTS-Task-Management.html design with
 * four interchangeable views (List / Board / Table / Calendar), a
 * scope toggle (mine / all), and a per-task CRUD modal. Tasks are
 * persisted through /api/tasks so manual work survives reloads.
 *
 * Design language: MTS theme — indigo primary, white panels with
 * #e2e8f0 borders + rounded-2xl, soft tinted backgrounds for status
 * and priority chips.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  ChevronRightIcon,
  PlusIcon,
  SearchIcon,
  ListIcon,
  LayoutGridIcon,
  TableIcon,
  CalendarIcon,
  FilterIcon,
  AlertTriangleIcon,
  ClipboardListIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  XIcon,
  Trash2Icon,
  ExternalLinkIcon,
  SparklesIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/utils";
import {
  fetchSystemConfig,
  saveSystemConfig,
} from "@/lib/systemConfig";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { MTSTableFooter, usePagedSlice } from "@/components/MTSTableFooter";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) =>
  lang === "lo" ? lo : en;

/* ─── Constants ──────────────────────────────────────────────────── */

type Status = "todo" | "doing" | "review" | "done";
type Priority = "urgent" | "high" | "medium" | "low";
type ViewMode = "list" | "board" | "table" | "calendar";
type Scope = "mine" | "all";
type GroupBy = "status" | "priority" | "assignee";
// Task source:
//   - manual: officer created via the + Add button (default)
//   - system:approval: auto-created by an approval workflow event
//     (e.g. sales-declaration submitted → "review SD-26-1308")
//   - system:alert: auto-created from an alarm-dashboard event that
//     needs a human (e.g. quota at 88% → "review allocation")
// System-generated tasks render a small badge + a deep-link button
// to the source record; manual tasks behave like the original
// design.
type Source = "manual" | "system:approval" | "system:alert";
type SourceFilter = "all" | Source;

interface Task {
  // number = a real /api/tasks row (manual, editable). string = a
  // synthetic "sys:<domain>:<id>" inbox card derived from a live
  // pending approval (read-only — clicking deep-links to its tab).
  id: number | string;
  title: string;
  status: Status;
  priority: Priority;
  assignee: string;
  project: string;
  due: string; // YYYY-MM-DD
  mine: boolean;
  tags: string[];
  // Optional fields used only by inbox-style auto tasks. Manual
  // tasks omit them; rendering branches on `source === "manual"`.
  source?: Source;
  targetUrl?: string;
  targetLabel?: string;
}

const STATUS_DEFS: {
  k: Status;
  lo: string;
  en: string;
  color: string;
  soft: string;
}[] = [
  { k: "todo", lo: "ລໍຖ້າ", en: "To Do", color: "#f59e0b", soft: "#fef3c7" },
  {
    k: "doing",
    lo: "ກຳລັງເຮັດ",
    en: "In Progress",
    color: "#3b82f6",
    soft: "#dbeafe",
  },
  {
    k: "review",
    lo: "ກວດສອບ",
    en: "Review",
    color: "#8b5cf6",
    soft: "#ede9fe",
  },
  {
    k: "done",
    lo: "ສຳເລັດ",
    en: "Done",
    color: "#10b981",
    soft: "#d1fae5",
  },
];
const STATUS_MAP = Object.fromEntries(
  STATUS_DEFS.map((s) => [s.k, s]),
) as Record<Status, (typeof STATUS_DEFS)[number]>;

const PRIORITY_DEFS: {
  k: Priority;
  lo: string;
  en: string;
  color: string;
  soft: string;
}[] = [
  {
    k: "urgent",
    lo: "ດ່ວນ",
    en: "Urgent",
    color: "#ef4444",
    soft: "#fee2e2",
  },
  {
    k: "high",
    lo: "ສູງ",
    en: "High",
    color: "#f97316",
    soft: "#ffedd5",
  },
  {
    k: "medium",
    lo: "ກາງ",
    en: "Medium",
    color: "#eab308",
    soft: "#fef9c3",
  },
  {
    k: "low",
    lo: "ຕ່ຳ",
    en: "Low",
    color: "#64748b",
    soft: "#f1f5f9",
  },
];
const PRIORITY_MAP = Object.fromEntries(
  PRIORITY_DEFS.map((p) => [p.k, p]),
) as Record<Priority, (typeof PRIORITY_DEFS)[number]>;

const PEOPLE = ["ສົມຊາຍ", "ຈັນດີ", "ວິໄລ", "ພອນ", "Super Admin"];
const AVATAR_COLORS = ["#6366f1", "#06b6d4", "#f59e0b", "#ec4899", "#10b981"];
const ME = "Super Admin";

const avatarColor = (name: string) => {
  const idx = PEOPLE.indexOf(name);
  return idx >= 0 ? AVATAR_COLORS[idx % AVATAR_COLORS.length] : "#94a3b8";
};
const avatarInitials = (name: string) =>
  name === "Super Admin" ? "SA" : name.slice(0, 2);

/* ─── Live approval inbox → tasks ──────────────────────────────────
   The board ships no demo seeds. Instead, real pending approvals from
   every domain the /approval-management inbox handles are surfaced
   here as read-only "system:approval" cards, deep-linked to the tab
   that acts on them. Manual tasks (from /api/tasks) live alongside. */

interface ApprovalSources {
  registration: any[];
  verification: any[];
  quotaPlan: any[];
  quotaSale: any[];
  salesDeclaration: any[];
  resourceCalculation: any[];
}

const RESOURCE_CALC_PENDING_STATUSES = new Set([
  "pending",
  "pending_director",
  "pending_payment",
  "pending_commitment_approval",
  "pending_permit",
]);

function isResourceCalculationPending(row: any): boolean {
  return RESOURCE_CALC_PENDING_STATUSES.has(
    String(row?.status ?? "").toLowerCase(),
  );
}

// Age → priority. The longer an item has waited, the louder it gets.
function priorityFromDate(received: string | null): Priority {
  if (!received) return "medium";
  const days = (Date.now() - new Date(received).getTime()) / 86_400_000;
  if (Number.isNaN(days)) return "medium";
  if (days >= 7) return "urgent";
  if (days >= 3) return "high";
  return "medium";
}

// received + 5 days → a soft SLA target driving the due/overdue chip.
function slaDue(received: string | null): string {
  if (!received) return "";
  const d = new Date(received);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + 5);
  return d.toISOString().slice(0, 10);
}

function buildApprovalTasks(src: ApprovalSources, lang: Lang): Task[] {
  const out: Task[] = [];
  const push = (
    domain: string,
    rawId: number | string,
    received: string | null,
    title: string,
    tag: string,
    project: string,
    tab: string,
  ) => {
    out.push({
      id: `sys:${domain}:${rawId}`,
      title,
      status: "todo",
      priority: priorityFromDate(received),
      assignee: ME,
      project: project || "—",
      due: slaDue(received),
      mine: true,
      tags: [tag],
      source: "system:approval",
      targetUrl: `/approval-management?tab=${tab}`,
      targetLabel: t("ໄປໜ້າອະນຸມັດ", "Open approval", lang),
    });
  };

  for (const r of src.registration) {
    const ref = r.trackId || r.businessId || `#${r.id}`;
    push(
      "registration",
      r.id,
      r.createdAt ?? null,
      t(`ກວດສອບການລົງທະບຽນ ${ref}`, `Review registration ${ref}`, lang),
      t("ລົງທະບຽນ", "Registration", lang),
      r.businessId || r.contactEmail || "",
      "registration",
    );
  }
  for (const r of src.verification) {
    const ref = r.tin || `#${r.id}`;
    push(
      "verification",
      r.id,
      r.submittedAt ?? r.createdAt ?? null,
      t(`ກວດສອບຂໍ້ມູນບໍລິສັດ ${ref}`, `Verify company ${ref}`, lang),
      t("ກວດສອບ", "Verification", lang),
      r.tin || "",
      "company_verification",
    );
  }
  for (const r of src.quotaPlan) {
    const ref = r.companyName || `#${r.id}`;
    push(
      "quota_plan",
      r.id,
      r.submittedAt ?? r.createdAt ?? null,
      t(`ອະນຸມັດແຜນໂຄຕ້າ ${ref}`, `Approve quota plan ${ref}`, lang),
      t("ໂຄຕ້າ", "Quota", lang),
      r.companyName || "",
      "quota_plan",
    );
  }
  for (const r of src.quotaSale) {
    const ref = r.companyName || `#${r.id}`;
    push(
      "quota_sale",
      r.id,
      r.submittedAt ?? r.createdAt ?? null,
      t(`ອະນຸມັດແຜນຈຳໜ່າຍ ${ref}`, `Approve sales plan ${ref}`, lang),
      t("ຈຳໜ່າຍ", "Sales plan", lang),
      r.companyName || "",
      "quota_sale",
    );
  }
  for (const r of src.salesDeclaration) {
    const ref = r.companyName || `#${r.id}`;
    push(
      "sale_declaration",
      r.id,
      r.submittedAt ?? r.createdAt ?? null,
      t(`ກວດສອບແຈ້ງຈຳໜ່າຍ ${ref}`, `Review sales declaration ${ref}`, lang),
      t("ແຈ້ງຈຳໜ່າຍ", "Declaration", lang),
      r.companyName || "",
      "sale_declaration",
    );
  }
  for (const r of src.resourceCalculation) {
    const ref = r.documentNumber || r.id || "";
    push(
      "resource_calculation",
      r.id || ref,
      r.createdAt ?? null,
      t(
        `ກວດສອບການຄິດໄລ່ ${ref}`,
        `Review resource calculation ${ref}`,
        lang,
      ),
      t("ຄິດໄລ່", "Calculation", lang),
      [r.company, r.mineral].filter(Boolean).join(" · "),
      "resource_calculation",
    );
  }
  return out;
}

/* ─── API helpers ───────────────────────────────────────────────── */

// Normalize an API row into the page's local Task shape. The API
// returns `due` as an ISO timestamp; the UI calendar uses YYYY-MM-DD.
function apiRowToTask(r: any): Task {
  const dueIso: string | null = r.due || null;
  return {
    id: r.id,
    title: r.title || "",
    status: (r.status as Status) || "todo",
    priority: (r.priority as Priority) || "medium",
    assignee: r.assignee || "",
    project: r.project || "",
    due: dueIso ? dueIso.slice(0, 10) : "",
    mine: (r.ownerEmail || "").toLowerCase()
      ? (r.assignee === ME)
      : (r.assignee === ME),
    tags: Array.isArray(r.tags) ? r.tags : [],
    source: (r.source as Source) || "manual",
    targetUrl: r.targetUrl || undefined,
    targetLabel: r.targetLabel || undefined,
  };
}

interface TasksApiResponse {
  status: string;
  data: any[];
}

const todayISO = () => new Date().toISOString().slice(0, 10);
const isOverdue = (task: Task) =>
  task.status !== "done" && !!task.due && task.due < todayISO();

/* ─── Page ───────────────────────────────────────────────────────── */

export default function TasksPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, navigate] = useLocation();

  // ── Persistence (live /api/tasks) ─────────────────────────────────
  // Manual, editable tasks — real DB rows. No demo seeds.
  const { data: apiTasks } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/tasks");
      const json = (await res.json()) as TasksApiResponse;
      return (json.data || []).map(apiRowToTask);
    },
    staleTime: 30_000,
  });

  // ── Live pending approvals across every domain → read-only cards ──
  // Same endpoints the /approval-management inbox uses. Failures per
  // source degrade to an empty list so one broken domain never blanks
  // the whole board.
  const approvals = useQuery<ApprovalSources>({
    queryKey: ["tasks-approval-sources"],
    queryFn: async () => {
      const getJson = async (url: string) => {
        try {
          const res = await apiRequest("GET", url);
          return await res.json();
        } catch {
          return null;
        }
      };
      const [reg, ver, qp, qs, sd, rc] = await Promise.all([
        getJson("/api/admin/regis-requests?page=1&pageSize=50&status=pending"),
        getJson(
          "/api/admin/company-verifications?page=1&pageSize=100&status=all",
        ),
        getJson("/api/quota-requests/inbox?type=quota_plan"),
        getJson("/api/quota-requests/inbox?type=quota_sale"),
        getJson("/api/production/sales-declarations/rows"),
        getJson("/api/calculations"),
      ]);
      const arr = (j: any): any[] => (Array.isArray(j) ? j : (j?.data ?? []));
      const VERIF_TERMINAL = new Set(["approved", "rejected"]);
      return {
        registration: arr(reg),
        verification: arr(ver).filter(
          (r: any) => !VERIF_TERMINAL.has(String(r.status ?? "")),
        ),
        quotaPlan: arr(qp),
        quotaSale: arr(qs),
        salesDeclaration: arr(sd).filter(
          (r: any) => r.approvalStatus === "pending_review",
        ),
        resourceCalculation: arr(rc).filter(isResourceCalculationPending),
      };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const approvalTasks = useMemo(
    () => (approvals.data ? buildApprovalTasks(approvals.data, lang) : []),
    [approvals.data, lang],
  );

  // Synthetic approval cards first (they're the operations overview the
  // page exists for), then the officer's own manual tasks.
  const tasks: Task[] = useMemo(
    () => [...approvalTasks, ...(apiTasks ?? [])],
    [approvalTasks, apiTasks],
  );

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["/api/tasks"] });

  const createTask = async (payload: Omit<Task, "id">) => {
    const res = await apiRequest("POST", "/api/tasks", {
      title: payload.title,
      status: payload.status,
      priority: payload.priority,
      assignee: payload.assignee,
      project: payload.project,
      due: payload.due ? new Date(payload.due).toISOString() : null,
      tags: payload.tags,
      source: payload.source || "manual",
      targetUrl: payload.targetUrl || "",
      targetLabel: payload.targetLabel || "",
    });
    await res.json();
    await invalidate();
  };

  const updateTask = async (id: number, patch: Partial<Task>) => {
    const body: Record<string, unknown> = { ...patch };
    if (patch.due !== undefined) {
      body.due = patch.due ? new Date(patch.due).toISOString() : null;
    }
    delete (body as any).mine;
    const res = await apiRequest("PUT", `/api/tasks/${id}`, body);
    await res.json();
    await invalidate();
  };

  const deleteTask = async (id: number) => {
    const res = await apiRequest("DELETE", `/api/tasks/${id}`);
    await res.json();
    await invalidate();
  };

  // ── View state ────────────────────────────────────────────────────
  const [scope, setScope] = useState<Scope>("mine");
  const [view, setView] = useState<ViewMode>("list");
  const [q, setQ] = useState("");
  const [fPriority, setFPriority] = useState<Priority | "">("");
  const [fSource, setFSource] = useState<SourceFilter>("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("status");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // ── Modal state ───────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [mTitle, setMTitle] = useState("");
  const [mStatus, setMStatus] = useState<Status>("todo");
  const [mPriority, setMPriority] = useState<Priority>("medium");
  const [mAssignee, setMAssignee] = useState<string>(ME);
  const [mDue, setMDue] = useState(todayISO());
  const [mProject, setMProject] = useState("");

  const openCreateModal = (preset?: Status) => {
    setEditing(null);
    setMTitle("");
    setMStatus(preset || "todo");
    setMPriority("medium");
    setMAssignee(ME);
    setMDue(todayISO());
    setMProject("");
    setModalOpen(true);
  };
  const openEditModal = (task: Task) => {
    setEditing(task);
    setMTitle(task.title);
    setMStatus(task.status);
    setMPriority(task.priority);
    setMAssignee(task.assignee);
    setMDue(task.due);
    setMProject(task.project);
    setModalOpen(true);
  };

  // Opening a card: synthetic approval cards are read-only — jump to the
  // tab that acts on them. Manual tasks open the edit modal.
  const openTask = (task: Task) => {
    if (task.source && task.source !== "manual") {
      if (task.targetUrl) navigate(task.targetUrl);
      return;
    }
    openEditModal(task);
  };

  const handleSave = async () => {
    if (!mTitle.trim()) {
      toast({
        variant: "destructive",
        description: t("ກະລຸນາໃສ່ຊື່ງານ", "Please enter a task title", lang),
      });
      return;
    }
    const payload: Omit<Task, "id"> = {
      title: mTitle.trim(),
      status: mStatus,
      priority: mPriority,
      assignee: mAssignee,
      project: mProject.trim() || "—",
      due: mDue,
      mine: mAssignee === ME,
      tags: [],
    };
    try {
      if (editing && typeof editing.id === "number") {
        await updateTask(editing.id, payload);
      } else {
        await createTask(payload);
      }
      setModalOpen(false);
      toast({
        variant: "success",
        description: editing
          ? t("ອັບເດດງານສຳເລັດ", "Task updated", lang)
          : t("ເພີ່ມງານສຳເລັດ", "Task added", lang),
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        description:
          err?.message || t("ບັນທຶກບໍ່ສຳເລັດ", "Save failed", lang),
      });
    }
  };

  const handleDelete = async (id: number | string) => {
    if (typeof id !== "number") {
      setModalOpen(false);
      return;
    }
    if (!window.confirm(t("ຢືນຢັນລຶບງານ?", "Delete this task?", lang)))
      return;
    try {
      await deleteTask(id);
      setModalOpen(false);
    } catch (err: any) {
      toast({
        variant: "destructive",
        description:
          err?.message || t("ລຶບບໍ່ສຳເລັດ", "Delete failed", lang),
      });
    }
  };

  const toggleDone = async (id: number | string) => {
    if (typeof id !== "number") return; // synthetic approval cards are read-only
    const cur = tasks.find((tt) => tt.id === id);
    if (!cur) return;
    const next: Status = cur.status === "done" ? "todo" : "done";
    try {
      await updateTask(id, { status: next });
    } catch (err: any) {
      toast({
        variant: "destructive",
        description: err?.message || "Update failed",
      });
    }
  };

  const moveStatus = async (id: number | string, to: Status) => {
    if (typeof id !== "number") return; // can't move a read-only inbox card
    try {
      await updateTask(id, { status: to });
    } catch (err: any) {
      toast({
        variant: "destructive",
        description: err?.message || "Update failed",
      });
    }
  };

  // ── Filter pipeline ───────────────────────────────────────────────
  const filtered = useMemo(() => {
    return tasks.filter((tt) => {
      if (scope === "mine" && tt.assignee !== ME && !tt.mine) return false;
      if (
        q &&
        !`${tt.title} ${tt.project} ${tt.tags.join(" ")}`
          .toLowerCase()
          .includes(q.toLowerCase())
      )
        return false;
      if (fPriority && tt.priority !== fPriority) return false;
      if (fSource !== "all") {
        // Manual tasks have no source field; treat undefined as manual.
        const src: Source = tt.source || "manual";
        // "system" matches both system:approval and system:alert.
        if (fSource === "manual" && src !== "manual") return false;
        if (fSource === "system:approval" && src !== "system:approval") return false;
        if (fSource === "system:alert" && src !== "system:alert") return false;
      }
      return true;
    });
  }, [tasks, scope, q, fPriority, fSource]);

  // ── Stats ─────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const c = (k: Status) => filtered.filter((tt) => tt.status === k).length;
    return {
      total: filtered.length,
      todo: c("todo"),
      inProgress: c("doing") + c("review"),
      done: c("done"),
      overdue: filtered.filter(isOverdue).length,
    };
  }, [filtered]);

  // ── Groups (for List view) ────────────────────────────────────────
  const groups = useMemo(() => {
    if (groupBy === "status")
      return STATUS_DEFS.map((s) => ({
        key: s.k,
        name: t(s.lo, s.en, lang),
        color: s.color,
        items: filtered.filter((tt) => tt.status === s.k),
      }));
    if (groupBy === "priority")
      return PRIORITY_DEFS.map((p) => ({
        key: p.k,
        name: t(p.lo, p.en, lang),
        color: p.color,
        items: filtered.filter((tt) => tt.priority === p.k),
      }));
    return PEOPLE.map((p) => ({
      key: p,
      name: p,
      color: avatarColor(p),
      items: filtered.filter((tt) => tt.assignee === p),
    })).filter((g) => g.items.length > 0);
  }, [filtered, groupBy, lang]);

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* Sticky header */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>{t("ໜ້າຫຼັກ", "Home", lang)}</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t("ຈັດການໜ້າງານ", "Task Management", lang)}
          </span>
        </nav>
        <div className="flex items-end gap-3 flex-wrap">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-bold text-[#1e293b] dark:text-white">
              {t(
                "ສະບາຍດີ, ເຈົ້າໜ້າທີ່ 👋",
                "Hello, Officer 👋",
                lang,
              )}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5">
              {scope === "mine"
                ? t(
                    `ມີ ${formatNumber(stats.todo)} ລາຍການທີ່ຕ້ອງເລີ່ມ · ${formatNumber(stats.overdue)} ເລີຍກຳນົດ`,
                    `${formatNumber(stats.todo)} to start · ${formatNumber(stats.overdue)} overdue`,
                    lang,
                  )
                : t(
                    `ທີມມີງານທັງໝົດ ${formatNumber(stats.total)} ລາຍການ`,
                    `Team has ${formatNumber(stats.total)} total tasks`,
                    lang,
                  )}
            </p>
          </div>
          {/* Scope toggle */}
          <div className="inline-flex bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-1 shrink-0">
            {(["mine", "all"] as Scope[]).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                  scope === s
                    ? "bg-[#6366f1] text-white"
                    : "text-[#64748b] hover:text-[#1e293b] dark:text-white"
                }`}
                data-testid={`scope-${s}`}
              >
                {s === "mine"
                  ? t("ງານທີ່ຕ້ອງເຮັດ", "My Tasks", lang)
                  : t("ທັງໝົດ", "All Tasks", lang)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-6 py-5 w-full space-y-4">
        {/* ── Stat cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard
            label={t("ງານທັງໝົດ", "Total tasks", lang)}
            value={stats.total}
            bg="bg-[#eef2ff]"
            color="text-[#4f46e5]"
            Icon={ClipboardListIcon}
          />
          <StatCard
            label={t("ລໍຖ້າ", "To Do", lang)}
            value={stats.todo}
            bg="bg-[#fff1e6]"
            color="text-[#d97706]"
            Icon={AlertTriangleIcon}
          />
          <StatCard
            label={t("ກຳລັງດຳເນີນການ", "In progress", lang)}
            value={stats.inProgress}
            bg="bg-[#f1ecfe]"
            color="text-[#7c3aed]"
            Icon={RefreshCwIcon}
          />
          <StatCard
            label={t("ສຳເລັດ", "Done", lang)}
            value={stats.done}
            bg="bg-[#e7f8ef]"
            color="text-[#059669]"
            Icon={CheckCircle2Icon}
          />
          <StatCard
            label={t("ເລີຍກຳນົດ", "Overdue", lang)}
            value={stats.overdue}
            bg="bg-[#fee9e9]"
            color="text-[#dc2626]"
            Icon={AlertTriangleIcon}
          />
        </div>

        {/* ── Unified card: toolbar rows + active view + footer ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
          {/* Row 1: View tabs (left) + Add button (right) */}
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2 flex-wrap">
            <div className="inline-flex bg-[#f8faff] rounded-lg p-1 gap-0.5">
              {(
                [
                  { v: "list", lo: "ລາຍການ", en: "List", Icon: ListIcon },
                  { v: "board", lo: "ບອດ", en: "Board", Icon: LayoutGridIcon },
                  { v: "table", lo: "ຕາຕະລາງ", en: "Table", Icon: TableIcon },
                  {
                    v: "calendar",
                    lo: "ປະຕິທິນ",
                    en: "Calendar",
                    Icon: CalendarIcon,
                  },
                ] as const
              ).map(({ v, lo, en, Icon }) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-semibold transition-colors ${
                    view === v
                      ? "bg-white dark:bg-[#1a1d2e] text-[#4f46e5] shadow-sm"
                      : "text-[#64748b] hover:text-[#1e293b] dark:text-white"
                  }`}
                  data-testid={`view-${v}`}
                >
                  <Icon className="size-4" />
                  {t(lo, en, lang)}
                </button>
              ))}
            </div>

            <div className="ml-auto">
              <Button
                onClick={() => openCreateModal()}
                className="gap-1.5 rounded-xl h-9 px-4 bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                data-testid="btn-add-task"
              >
                <PlusIcon className="size-4" />
                {t("ເພີ່ມງານ", "Add Task", lang)}
              </Button>
            </div>
          </div>

          {/* Row 2: Search + filters (sub-toolbar) */}
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2 flex-wrap bg-[#fafbff]">
            {/* Search */}
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("ຄົ້ນຫາງານ...", "Search tasks...", lang)}
                className="h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] w-[180px]"
                data-testid="task-search"
              />
            </div>

            {/* Priority filter */}
            <div className="min-w-[140px]">
              <SearchableDropdown
                value={fPriority}
                onChange={(v) => setFPriority(v as Priority | "")}
                searchable={false}
                placeholder={t(
                  "ຄວາມສຳຄັນ: ທັງໝົດ",
                  "Priority: All",
                  lang,
                )}
                options={[
                  { value: "", label: t("ທັງໝົດ", "All priorities", lang) },
                  ...PRIORITY_DEFS.map((p) => ({
                    value: p.k,
                    label: t(p.lo, p.en, lang),
                  })),
                ]}
              />
            </div>

            {/* Source filter — separate manual tasks from system-
                generated (inbox-style) tasks. Defaults to "all". */}
            <div className="min-w-[150px]">
              <SearchableDropdown
                value={fSource}
                onChange={(v) => setFSource(v as SourceFilter)}
                searchable={false}
                options={[
                  { value: "all", label: t("ບ່ອນທີ່ມາ: ທັງໝົດ", "Source: All", lang) },
                  { value: "manual", label: t("ຂ້ອຍສ້າງເອງ", "Created by me", lang) },
                  { value: "system:approval", label: t("ລະບົບ — ອະນຸມັດ", "System — Approval", lang) },
                  { value: "system:alert", label: t("ລະບົບ — ສັນຍານເຕືອນ", "System — Alert", lang) },
                ]}
              />
            </div>

            {/* Group by — only relevant to the list view */}
            {view === "list" && (
              <div className="min-w-[140px]">
                <SearchableDropdown
                  value={groupBy}
                  onChange={(v) => setGroupBy(v as GroupBy)}
                  searchable={false}
                  options={[
                    {
                      value: "status",
                      label: t("ຈັດກຸ່ມ: ສະຖານະ", "By status", lang),
                    },
                    {
                      value: "priority",
                      label: t(
                        "ຈັດກຸ່ມ: ຄວາມສຳຄັນ",
                        "By priority",
                        lang,
                      ),
                    },
                    {
                      value: "assignee",
                      label: t(
                        "ຈັດກຸ່ມ: ຜູ້ຮັບຜິດຊອບ",
                        "By assignee",
                        lang,
                      ),
                    },
                  ]}
                />
              </div>
            )}
          </div>

          {/* ── Active view body — no outer card; parent card owns the chrome ── */}
          {view === "list" && (
            <div className="p-3">
              <ListView
                groups={groups}
                collapsed={collapsed}
                setCollapsed={setCollapsed}
                onToggleDone={toggleDone}
                onEdit={openTask}
                navigate={navigate}
                lang={lang}
              />
            </div>
          )}
          {view === "board" && (
            <div className="p-3">
              <BoardView
                tasks={filtered}
                onMove={moveStatus}
                onEdit={openTask}
                onAdd={openCreateModal}
                navigate={navigate}
                lang={lang}
              />
            </div>
          )}
          {view === "table" && (
            <TableView
              tasks={filtered}
              onEdit={openTask}
              navigate={navigate}
              lang={lang}
            />
          )}
          {view === "calendar" && (
            <div className="p-3">
              <CalendarView tasks={filtered} onEdit={openTask} lang={lang} />
            </div>
          )}
        </div>
      </div>

      {/* ── Add / Edit Task modal ── */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t("ແກ້ໄຂງານ", "Edit Task", lang)
                : t("ເພີ່ມງານໃໝ່", "Add New Task", lang)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {/* If this is a system-generated task, show the source
                badge + jump-to-source link at the top of the modal
                so the user can see context before editing. */}
            {editing?.source && editing.source !== "manual" && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-100 flex-wrap">
                <SourceBadge source={editing.source} lang={lang} />
                {editing.targetUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      navigate(editing.targetUrl!);
                    }}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] hover:underline"
                  >
                    {editing.targetLabel ||
                      t("ໄປຫາແຫຼ່ງ", "Open source", lang)}
                    <ExternalLinkIcon className="size-3" />
                  </button>
                )}
              </div>
            )}
            <Field label={t("ຊື່ງານ", "Task title", lang)} required>
              <input
                type="text"
                value={mTitle}
                onChange={(e) => setMTitle(e.target.value)}
                placeholder={t(
                  "ເຊັ່ນ: ກວດສອບໃບອະນຸຍາດ...",
                  "e.g. Review export permit...",
                  lang,
                )}
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:border-[#4f46e5]"
                data-testid="modal-task-title"
                autoFocus
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("ສະຖານະ", "Status", lang)}>
                <SearchableDropdown
                  value={mStatus}
                  onChange={(v) => setMStatus(v as Status)}
                  searchable={false}
                  options={STATUS_DEFS.map((s) => ({
                    value: s.k,
                    label: t(s.lo, s.en, lang),
                  }))}
                />
              </Field>
              <Field label={t("ຄວາມສຳຄັນ", "Priority", lang)}>
                <SearchableDropdown
                  value={mPriority}
                  onChange={(v) => setMPriority(v as Priority)}
                  searchable={false}
                  options={PRIORITY_DEFS.map((p) => ({
                    value: p.k,
                    label: t(p.lo, p.en, lang),
                  }))}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("ຜູ້ຮັບຜິດຊອບ", "Assignee", lang)}>
                <SearchableDropdown
                  value={mAssignee}
                  onChange={setMAssignee}
                  options={PEOPLE.map((p) => ({ value: p, label: p }))}
                />
              </Field>
              <Field label={t("ກຳນົດສົ່ງ", "Due date", lang)}>
                <input
                  type="date"
                  value={mDue}
                  onChange={(e) => setMDue(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:border-[#4f46e5]"
                />
              </Field>
            </div>
            <Field label={t("ໂຄງການ / ບໍລິສັດ", "Project / Company", lang)}>
              <input
                type="text"
                value={mProject}
                onChange={(e) => setMProject(e.target.value)}
                placeholder="AIDC, LANE XANG..."
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:border-[#4f46e5]"
              />
            </Field>
          </div>
          <DialogFooter className="gap-2">
            {editing && (
              <Button
                variant="outline"
                onClick={() => handleDelete(editing.id)}
                className="mr-auto text-[#dc2626] border-red-200 hover:bg-red-50"
              >
                <Trash2Icon className="size-4" />
                {t("ລຶບ", "Delete", lang)}
              </Button>
            )}
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t("ຍົກເລີກ", "Cancel", lang)}
            </Button>
            <Button
              onClick={handleSave}
              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white"
            >
              {t("ບັນທຶກ", "Save", lang)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─── Stat card ────────────────────────────────────────────────────── */

function StatCard({
  label,
  value,
  bg,
  color,
  Icon,
}: {
  label: string;
  value: number;
  bg: string;
  color: string;
  Icon: any;
}) {
  return (
    <div
      className={`relative ${bg} rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden`}
    >
      <div className="absolute top-3 right-3 size-9 rounded-xl bg-white/70 dark:bg-[#12141f]/70 flex items-center justify-center">
        <Icon className={`size-5 ${color}`} />
      </div>
      <div className={`text-[28px] font-bold leading-tight ${color}`}>
        {formatNumber(value)}
      </div>
      <p className="text-[12px] text-[#64748b] mt-0.5">{label}</p>
    </div>
  );
}

/* ─── Field (modal helper) ─────────────────────────────────────────── */

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
        {label}
        {required && <span className="text-[#dc2626] ml-1">*</span>}
      </label>
      {children}
    </div>
  );
}

/* ─── Shared badges ────────────────────────────────────────────────── */

/* Source helpers — visually mark inbox-style auto tasks so users
   can tell at a glance which items were system-generated vs created
   by themselves, and provide a one-click jump to the source record. */

function SourceBadge({ source, lang }: { source: Source; lang: Lang }) {
  if (source === "manual") return null;
  const isAlert = source === "system:alert";
  const palette = isAlert
    ? { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" }
    : { bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200" };
  const label = isAlert
    ? t("ສ້າງໂດຍລະບົບ · ສັນຍານ", "System · Alert", lang)
    : t("ສ້າງໂດຍລະບົບ · ອະນຸມັດ", "System · Approval", lang);
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${palette.bg} ${palette.text} ${palette.border}`}
    >
      <SparklesIcon className="size-2.5" />
      {label}
    </span>
  );
}

function GoToSourceButton({
  task,
  navigate,
  lang,
}: {
  task: Task;
  navigate: (url: string) => void;
  lang: Lang;
}) {
  if (!task.targetUrl) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigate(task.targetUrl!);
      }}
      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4f46e5] hover:text-[#4338ca] hover:underline"
      title={t("ໄປຫາແຫຼ່ງ", "Open source", lang)}
    >
      {task.targetLabel || t("ໄປຫາແຫຼ່ງ", "Open source", lang)}
      <ExternalLinkIcon className="size-3" />
    </button>
  );
}

function StatusBadge({ status, lang }: { status: Status; lang: Lang }) {
  const s = STATUS_MAP[status];
  return (
    <span
      className="inline-flex items-center text-[11px] font-bold px-2.5 py-0.5 rounded-full"
      style={{ background: s.soft, color: s.color }}
    >
      {t(s.lo, s.en, lang)}
    </span>
  );
}

function PriorityBadge({
  priority,
  lang,
}: {
  priority: Priority;
  lang: Lang;
}) {
  const p = PRIORITY_MAP[priority];
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
      style={{ background: p.soft, color: p.color }}
    >
      <span
        className="size-1.5 rounded-full"
        style={{ background: p.color }}
      />
      {t(p.lo, p.en, lang)}
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className="size-6 rounded-full grid place-items-center text-[10px] font-bold text-white shrink-0"
      style={{ background: avatarColor(name) }}
    >
      {avatarInitials(name)}
    </span>
  );
}

function DueText({ task, lang: _lang }: { task: Task; lang: Lang }) {
  const over = isOverdue(task);
  return (
    <span
      className={`text-[12px] inline-flex items-center gap-1 ${
        over ? "text-[#dc2626] font-semibold" : "text-[#475569]"
      }`}
    >
      {over && <AlertTriangleIcon className="size-3" />}
      {task.due.slice(5)}
    </span>
  );
}

/* ─── List view ────────────────────────────────────────────────────── */

function ListView({
  groups,
  collapsed,
  setCollapsed,
  onToggleDone,
  onEdit,
  navigate,
  lang,
}: {
  groups: { key: string; name: string; color: string; items: Task[] }[];
  collapsed: Record<string, boolean>;
  setCollapsed: (next: Record<string, boolean>) => void;
  onToggleDone: (id: number | string) => void;
  onEdit: (task: Task) => void;
  navigate: (url: string) => void;
  lang: Lang;
}) {
  return (
    <div className="space-y-3">
      {groups.map((g) => {
        const isCollapsed = collapsed[g.key];
        return (
          <div
            key={g.key}
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          >
            <button
              type="button"
              onClick={() =>
                setCollapsed({ ...collapsed, [g.key]: !isCollapsed })
              }
              className="w-full flex items-center gap-2 px-4 py-3 border-b border-[#f1f5f9] hover:bg-[#f8faff] transition-colors"
            >
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ background: g.color }}
              />
              <span className="font-bold text-[#1e293b] dark:text-white text-sm">{g.name}</span>
              <span className="text-[11px] font-bold text-[#64748b] bg-[#f1f5f9] rounded-full px-2 py-0.5">
                {g.items.length}
              </span>
              <ChevronDownIcon
                className={`ml-auto size-4 text-[#94a3b8] transition-transform ${
                  isCollapsed ? "-rotate-90" : ""
                }`}
              />
            </button>
            {!isCollapsed && (
              <div>
                {g.items.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-[#94a3b8]">
                    — {t("ບໍ່ມີງານ", "No tasks", lang)} —
                  </div>
                ) : (
                  g.items.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => onEdit(task)}
                      className="grid grid-cols-[28px_1fr_96px_150px_120px_90px] gap-3 items-center px-4 py-3 border-b border-[#f1f5f9] last:border-0 hover:bg-[#fafbff] cursor-pointer"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleDone(task.id);
                        }}
                        className={`size-[18px] rounded-md border-2 flex items-center justify-center transition-colors ${
                          task.status === "done"
                            ? "bg-emerald-500 border-emerald-500"
                            : "border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5]"
                        }`}
                        aria-label="toggle-done"
                      >
                        {task.status === "done" && (
                          <CheckCircle2Icon className="size-3 text-white" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p
                            className={`text-sm font-semibold ${
                              task.status === "done"
                                ? "line-through text-[#94a3b8]"
                                : "text-[#1e293b] dark:text-white"
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.source && task.source !== "manual" && (
                            <SourceBadge source={task.source} lang={lang} />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {task.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] bg-[#f1f5f9] border border-[#e2e8f0] dark:border-[#2d3348] rounded-md px-1.5 py-0.5 text-[#475569]"
                            >
                              {tag}
                            </span>
                          ))}
                          <span className="text-[11px] text-[#94a3b8]">
                            · {task.project}
                          </span>
                          {task.targetUrl && (
                            <GoToSourceButton
                              task={task}
                              navigate={navigate}
                              lang={lang}
                            />
                          )}
                        </div>
                      </div>
                      <PriorityBadge priority={task.priority} lang={lang} />
                      <div className="flex items-center gap-1.5">
                        <Avatar name={task.assignee} />
                        <span className="text-[12px] text-[#475569] truncate">
                          {task.assignee}
                        </span>
                      </div>
                      <StatusBadge status={task.status} lang={lang} />
                      <DueText task={task} lang={lang} />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── Board view (drag & drop) ─────────────────────────────────────── */

function BoardView({
  tasks,
  onMove,
  onEdit,
  onAdd,
  navigate,
  lang,
}: {
  tasks: Task[];
  onMove: (id: number | string, to: Status) => void;
  onEdit: (task: Task) => void;
  onAdd: (preset: Status) => void;
  navigate: (url: string) => void;
  lang: Lang;
}) {
  const [dragId, setDragId] = useState<number | string | null>(null);
  const [dragOver, setDragOver] = useState<Status | null>(null);

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {STATUS_DEFS.map((s) => {
        const items = tasks.filter((tt) => tt.status === s.k);
        return (
          <div
            key={s.k}
            className="flex-none w-[280px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl flex flex-col max-h-[72vh]"
          >
            <div className="flex items-center gap-2 px-3 py-3 border-b border-[#f1f5f9]">
              <span
                className="size-2.5 rounded-full"
                style={{ background: s.color }}
              />
              <span className="font-bold text-sm text-[#1e293b] dark:text-white">
                {t(s.lo, s.en, lang)}
              </span>
              <span className="text-[11px] font-bold text-[#64748b] bg-[#f1f5f9] rounded-full px-2 py-0.5">
                {items.length}
              </span>
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(s.k);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId != null) onMove(dragId, s.k);
                setDragOver(null);
                setDragId(null);
              }}
              className={`flex-1 p-2.5 overflow-y-auto flex flex-col gap-2 min-h-[80px] transition-colors ${
                dragOver === s.k ? "bg-[#eef2ff]" : ""
              }`}
            >
              {items.map((task) => {
                const isManual = !task.source || task.source === "manual";
                return (
                <div
                  key={task.id}
                  draggable={isManual}
                  onDragStart={() => isManual && setDragId(task.id)}
                  onDragEnd={() => setDragId(null)}
                  onClick={() => onEdit(task)}
                  className={`bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3 hover:border-[#c7d2fe] dark:border-[#312e5f] hover:shadow-sm transition-all ${
                    isManual ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                  } ${dragId === task.id ? "opacity-40" : ""}`}
                >
                  {task.source && task.source !== "manual" && (
                    <div className="mb-1.5">
                      <SourceBadge source={task.source} lang={lang} />
                    </div>
                  )}
                  <p className="font-semibold text-sm text-[#1e293b] dark:text-white mb-2 leading-snug">
                    {task.title}
                  </p>
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <PriorityBadge priority={task.priority} lang={lang} />
                    {task.tags.slice(0, 1).map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] bg-[#f1f5f9] border border-[#e2e8f0] dark:border-[#2d3348] rounded-md px-1.5 py-0.5 text-[#475569]"
                      >
                        {tag}
                      </span>
                    ))}
                    {task.targetUrl && (
                      <GoToSourceButton
                        task={task}
                        navigate={navigate}
                        lang={lang}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Avatar name={task.assignee} />
                      <span className="text-[11px] text-[#94a3b8] truncate">
                        {task.project}
                      </span>
                    </div>
                    <DueText task={task} lang={lang} />
                  </div>
                </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onAdd(s.k)}
              className="mx-2.5 mb-2.5 border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg py-2 text-xs text-[#94a3b8] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
            >
              + {t("ເພີ່ມງານ", "Add Task", lang)}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Table view ───────────────────────────────────────────────────── */

function TableView({
  tasks,
  onEdit,
  navigate,
  lang,
}: {
  tasks: Task[];
  onEdit: (task: Task) => void;
  navigate: (url: string) => void;
  lang: Lang;
}) {
  const [sortKey, setSortKey] = useState<keyof Task>("due");
  const [sortDir, setSortDir] = useState<1 | -1>(1);

  const sorted = useMemo(() => {
    const out = [...tasks];
    out.sort((a: any, b: any) => {
      const x = a[sortKey];
      const y = b[sortKey];
      return (x > y ? 1 : x < y ? -1 : 0) * sortDir;
    });
    return out;
  }, [tasks, sortKey, sortDir]);

  const handleSort = (k: keyof Task) => {
    if (k === sortKey) setSortDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortKey(k);
      setSortDir(1);
    }
  };

  const headers: { k: keyof Task; lo: string; en: string }[] = [
    { k: "title", lo: "ຊື່ງານ", en: "Task" },
    { k: "status", lo: "ສະຖານະ", en: "Status" },
    { k: "priority", lo: "ຄວາມສຳຄັນ", en: "Priority" },
    { k: "assignee", lo: "ຜູ້ຮັບຜິດຊອບ", en: "Assignee" },
    { k: "project", lo: "ໂຄງການ", en: "Project" },
    { k: "due", lo: "ກຳນົດສົ່ງ", en: "Due Date" },
  ];

  // Paginate sorted rows using the canonical MTS slice hook so this
  // table feels identical to every other MTS data grid (10 / 30 / 50 /
  // all per page).
  const { sliced, page, setPage, pageSize, setPageSize } = usePagedSlice(
    sorted,
    10,
  );

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] divide-x divide-[#e2e8f0]">
              {/* Leftmost serial column — non-sortable, fixed width. The
                  number is a global page-aware index so users always see
                  a continuous count across pages. */}
              <th className="text-center px-3 py-2.5 text-xs font-semibold text-[#374151] whitespace-nowrap select-none w-[60px]">
                {t("ລ/ດ", "No.", lang)}
              </th>
              {headers.map((h) => (
                <th
                  key={h.k}
                  onClick={() => handleSort(h.k)}
                  className="text-left px-3 py-2.5 text-xs font-semibold text-[#374151] cursor-pointer whitespace-nowrap select-none"
                >
                  {t(h.lo, h.en, lang)}
                  {sortKey === h.k && (
                    <span className="ml-1 text-[#4f46e5]">
                      {sortDir === 1 ? "▲" : "▼"}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sliced.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + 1}
                  className="px-4 py-10 text-center text-[#94a3b8]"
                >
                  {t("ບໍ່ມີງານ", "No tasks", lang)}
                </td>
              </tr>
            ) : (
              sliced.map((task, idx) => (
                <tr
                  key={task.id}
                  onClick={() => onEdit(task)}
                  className="border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] hover:bg-[#f8faff] cursor-pointer"
                >
                  <td className="px-3 py-3 text-xs text-center text-[#94a3b8] tabular-nums">
                    {(page - 1) * (pageSize === 0 ? sliced.length : pageSize) + idx + 1}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#1e293b] dark:text-white">
                        {task.title}
                      </span>
                      {task.source && task.source !== "manual" && (
                        <SourceBadge source={task.source} lang={lang} />
                      )}
                      {task.targetUrl && (
                        <GoToSourceButton
                          task={task}
                          navigate={navigate}
                          lang={lang}
                        />
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <StatusBadge status={task.status} lang={lang} />
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <PriorityBadge priority={task.priority} lang={lang} />
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Avatar name={task.assignee} />
                      <span className="text-xs text-[#475569]">
                        {task.assignee}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-[#475569]">
                    {task.project}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <DueText task={task} lang={lang} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <MTSTableFooter
        total={sorted.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </>
  );
}

/* ─── Calendar view ────────────────────────────────────────────────── */

function CalendarView({
  tasks,
  onEdit,
  lang,
}: {
  tasks: Task[];
  onEdit: (task: Task) => void;
  lang: Lang;
}) {
  const today = new Date();
  const [cursor, setCursor] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });

  const first = new Date(cursor.year, cursor.month, 1);
  const start = first.getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const todayStr = today.toISOString().slice(0, 10);
  const dow = isLao(lang)
    ? ["ອາ", "ຈ", "ອ", "ພ", "ພຫ", "ສຸ", "ສ"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const prevMonth = () =>
    setCursor(
      cursor.month === 0
        ? { year: cursor.year - 1, month: 11 }
        : { year: cursor.year, month: cursor.month - 1 },
    );
  const nextMonth = () =>
    setCursor(
      cursor.month === 11
        ? { year: cursor.year + 1, month: 0 }
        : { year: cursor.year, month: cursor.month + 1 },
    );

  const monthName = new Date(cursor.year, cursor.month).toLocaleString(
    lang === "lo" ? "lo-LA" : "en-US",
    { month: "long" },
  );

  const cells: React.ReactNode[] = [];
  for (let i = 0; i < start; i++) {
    cells.push(
      <div
        key={`pad-${i}`}
        className="min-h-[96px] bg-[#f8faff] border border-[#f1f5f9] rounded-lg"
      />,
    );
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const isToday = dateStr === todayStr;
    const events = tasks.filter((tt) => tt.due === dateStr);
    cells.push(
      <div
        key={`d-${d}`}
        className="min-h-[96px] bg-white dark:bg-[#1a1d2e] border border-[#f1f5f9] rounded-lg p-1.5 flex flex-col"
      >
        <div
          className={`text-[11px] mb-1 ${
            isToday
              ? "size-5 rounded-full bg-[#6366f1] text-white grid place-items-center font-bold"
              : "text-[#94a3b8]"
          }`}
        >
          {d}
        </div>
        <div className="space-y-1 overflow-hidden">
          {events.slice(0, 3).map((task) => {
            const p = PRIORITY_MAP[task.priority];
            return (
              <div
                key={task.id}
                onClick={() => onEdit(task)}
                title={task.title}
                className="text-[10px] rounded px-1.5 py-0.5 text-white truncate cursor-pointer"
                style={{ background: p.color }}
              >
                {task.title}
              </div>
            );
          })}
          {events.length > 3 && (
            <div className="text-[10px] text-[#94a3b8]">
              +{events.length - 3} {t("ເພີ່ມ", "more", lang)}
            </div>
          )}
        </div>
      </div>,
    );
  }

  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
      <div className="flex items-center gap-3 mb-3">
        <CalendarIcon className="size-5 text-[#4f46e5]" />
        <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
          {monthName} {cursor.year}
        </h3>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={prevMonth}
            className="size-8 p-0"
          >
            <ChevronRightIcon className="size-4 rotate-180" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={nextMonth}
            className="size-8 p-0"
          >
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {dow.map((d) => (
          <div
            key={d}
            className="text-center text-[11px] font-bold text-[#94a3b8] py-1"
          >
            {d}
          </div>
        ))}
        {cells}
      </div>
    </div>
  );
}

function isLao(lang: Lang) {
  return lang === "lo";
}
