/**
 * ActivitiesMasterTab — master-data tab for ກິດຈະການ.
 *
 * Backed by /api/master-data/activities (mts-api-v3 routes/master-data-ref.ts).
 * Migration 0012 seeds the 5 canonical concession-project lifecycle stages
 * (ຊອກຄົ້ນ, ສຳຫຼວດ, ວິພາກ, ກໍ່ສ້າງ, ຂຸດຄົ້ນ) marked is_canonical=TRUE so the
 * server keeps their Lao name immutable. Officers can add custom stages on
 * top and edit / delete any row.
 *
 * Live count column reads /api/concession-projects so officers can see
 * how many projects currently sit at each stage.
 *
 * Table chrome matches /company-management: search + status filter overlay
 * + create button + bulk checkbox + pagination footer + modals.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  SearchIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  SaveIcon,
  PlusIcon,
  RefreshCwIcon,
  FolderOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  CheckIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { fetchAllPages } from "@/lib/fetchAllPages";
import {
  BulkActionBar,
  BulkCheckbox,
} from "@/components/BulkActionBar";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/utils";

// Same palette concession-project uses for its STAGE_CONFIG chips.
const STAGE_CHIP: Record<
  string,
  { text: string; bg: string; ring: string }
> = {
  ຊອກຄົ້ນ: {
    text: "text-[#0284c7]",
    bg: "bg-[#e0f2fe]",
    ring: "ring-[#bae6fd]",
  },
  ສຳຫຼວດ: {
    text: "text-[#0891b2]",
    bg: "bg-[#cffafe]",
    ring: "ring-[#a5f3fc]",
  },
  ວິພາກ: {
    text: "text-[#7c3aed]",
    bg: "bg-[#ede9fe]",
    ring: "ring-[#ddd6fe]",
  },
  ກໍ່ສ້າງ: {
    text: "text-[#ea580c]",
    bg: "bg-[#fff7ed]",
    ring: "ring-[#fed7aa]",
  },
  ຂຸດຄົ້ນ: {
    text: "text-[#059669]",
    bg: "bg-[#d1fae5]",
    ring: "ring-[#a7f3d0]",
  },
};
const FALLBACK_CHIP = {
  text: "text-[#475569]",
  bg: "bg-[#f1f5f9]",
  ring: "ring-[#cbd5e1]",
};

export interface ActivityRecord {
  id: number;
  code: string;
  nameLao: string;
  nameEn: string;
  category: string;
  description: string;
  displayOrder: number;
  isCanonical: boolean;
  isActive?: boolean;
  status: "active" | "inactive";
}

type ActivityMutationBody = {
  code: string;
  nameLao: string;
  nameEn: string;
  category: string;
  description: string;
  displayOrder: number;
  status: "active" | "inactive";
};

const ITEMS_PER_PAGE = 10;
const QUERY_KEY = ["/api/master-data/activities"] as const;

function normalizeStage(value?: string | null): string {
  const compact = String(value ?? "")
    .replace(/​/g, "")
    .replace(/\s+/g, "")
    .trim();
  if (!compact) return "";
  if (compact === "ຊອກຄົ້ນ") return "ຊອກຄົ້ນ";
  if (compact === "ສຳຫຼວດ" || compact === "ສໍາຫຼວດ") return "ສຳຫຼວດ";
  if (compact === "ວິພາກ") return "ວິພາກ";
  if (compact === "ກໍ່ສ້າງ") return "ກໍ່ສ້າງ";
  if (compact === "ຂຸດຄົ້ນ" || compact === "ຂຸດຄົ້ນ-ປຸງແຕ່ງ") return "ຂຸດຄົ້ນ";
  return compact;
}

async function fetchActivities(): Promise<ActivityRecord[]> {
  const res = await fetch("/api/master-data/activities", {
    credentials: "include",
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const body = await res.json();
  return Array.isArray(body) ? body : (body?.data ?? []);
}

async function postJson(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let msg = text;
    try {
      const j = JSON.parse(text);
      msg = j.error || j.detail || text;
    } catch {
      /* not JSON */
    }
    throw new Error(msg || `${res.status} ${res.statusText}`);
  }
  return res.json().catch(() => ({}));
}

export const ActivitiesMasterTab = (): JSX.Element => {
  const qc = useQueryClient();
  const { toast } = useToast();

  // ── Server state ───────────────────────────────────────────────────
  const {
    data: rows = [],
    isLoading,
    error: loadError,
  } = useQuery<ActivityRecord[]>({
    queryKey: QUERY_KEY,
    queryFn: fetchActivities,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: QUERY_KEY });
  };

  const createMutation = useMutation({
    mutationFn: (body: ActivityMutationBody) =>
      postJson("/api/master-data/activities", "POST", body),
    onSuccess: () => {
      invalidate();
      toast({ variant: "success", title: "ສ້າງກິດຈະການສຳເລັດ" });
      closeModal();
    },
    onError: (e: unknown) => {
      toast({
        variant: "destructive",
        title: "ສ້າງບໍ່ສຳເລັດ",
        description: e instanceof Error ? e.message : String(e),
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: ActivityMutationBody }) =>
      postJson(`/api/master-data/activities/${id}`, "PUT", body),
    onSuccess: () => {
      invalidate();
      toast({ variant: "success", title: "ບັນທຶກສຳເລັດ" });
      closeModal();
    },
    onError: (e: unknown) => {
      toast({
        variant: "destructive",
        title: "ບັນທຶກບໍ່ສຳເລັດ",
        description: e instanceof Error ? e.message : String(e),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      postJson(`/api/master-data/activities/${id}`, "DELETE"),
    onSuccess: () => {
      invalidate();
      toast({ variant: "success", title: "ລຶບສຳເລັດ" });
    },
    onError: (e: unknown) => {
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດ",
        description: e instanceof Error ? e.message : String(e),
      });
    },
  });

  // ── Toolbar state ──────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // ── Pagination + bulk select ───────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(ITEMS_PER_PAGE);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement | null>(null);
  const bulkSel = useBulkSelection<number>();

  // ── Modal state ────────────────────────────────────────────────────
  const [editing, setEditing] = useState<ActivityRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<ActivityMutationBody>({
    code: "",
    nameLao: "",
    nameEn: "",
    category: "",
    description: "",
    displayOrder: 0,
    status: "active",
  });
  const [pendingDelete, setPendingDelete] = useState<ActivityRecord | null>(null);
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);

  // ── Live concession-project count per stage ────────────────────────
  const {
    data: projectsResp,
    isLoading: projectsLoading,
    refetch: refetchProjects,
  } = useQuery<{ data?: any[] } | any[]>({
    queryKey: ["/api/concession-projects", "activities-tab"],
    // Fetch every page in parallel — a single `?pageSize=500` fetch is
    // clamped to 100 by the API and silently drops most projects.
    queryFn: () => fetchAllPages<any>("/api/concession-projects"),
  });
  const projectList: any[] = useMemo(() => {
    if (Array.isArray(projectsResp)) return projectsResp;
    if (Array.isArray((projectsResp as any)?.data))
      return (projectsResp as any).data;
    if (Array.isArray((projectsResp as any)?.items))
      return (projectsResp as any).items;
    if (Array.isArray((projectsResp as any)?.rows))
      return (projectsResp as any).rows;
    return [];
  }, [projectsResp]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of projectList) {
      let raw = p?.activity || p?.stage || p?.projectStage || "";
      try {
        const overrides = JSON.parse(
          localStorage.getItem("mts_project_stages") || "{}", // allowed: shared override
        );
        const override = overrides[String(p.id)];
        if (override) raw = override;
      } catch {
        /* ignore */
      }
      const norm = normalizeStage(raw);
      if (!norm) continue;
      counts[norm] = (counts[norm] || 0) + 1;
    }
    return counts;
  }, [projectList]);

  const totalProjects = projectList.length;

  // ── Filtered + paginated rows ──────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.nameLao.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.nameEn.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter]);

  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / Math.max(1, pageSize)));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const paginated = isShowAll
    ? filtered
    : filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const paginatedIds = useMemo(() => paginated.map((r) => r.id), [paginated]);
  const allVisibleSelected =
    paginatedIds.length > 0 && bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected =
    paginatedIds.length > 0 && bulkSel.someSelectedAmong(paginatedIds);

  const pageNumbers = useMemo<(number | string)[]>(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      )
        pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  // ── Create / Edit / Delete handlers ────────────────────────────────
  const openCreate = () => {
    setCreating(true);
    setEditing(null);
    setForm({
      code: "",
      nameLao: "",
      nameEn: "",
      category: "",
      description: "",
      displayOrder:
        rows.length === 0
          ? 1
          : Math.max(...rows.map((r) => r.displayOrder || 0)) + 1,
      status: "active",
    });
  };
  const openEdit = (r: ActivityRecord) => {
    setEditing(r);
    setCreating(false);
    setForm({
      code: r.code,
      nameLao: r.nameLao,
      nameEn: r.nameEn,
      category: r.category,
      description: r.description,
      displayOrder: r.displayOrder,
      status: r.status,
    });
  };
  const closeModal = () => {
    setEditing(null);
    setCreating(false);
  };
  const handleSave = () => {
    if (!form.nameLao.trim() || !form.code.trim()) return;
    const body: ActivityMutationBody = {
      code: form.code.trim(),
      nameLao: form.nameLao.trim(),
      nameEn: form.nameEn.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      displayOrder: Number(form.displayOrder) || 0,
      status: form.status,
    };
    if (creating) createMutation.mutate(body);
    else if (editing) updateMutation.mutate({ id: editing.id, body });
  };
  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteMutation.mutate(pendingDelete.id, {
      onSuccess: () => {
        bulkSel.deselectMany([pendingDelete.id]);
        setPendingDelete(null);
      },
    });
  };
  const handleBulkDelete = () => {
    const ids = Array.from(bulkSel.selected);
    Promise.allSettled(
      ids.map((id) =>
        postJson(`/api/master-data/activities/${id}`, "DELETE"),
      ),
    ).then((results) => {
      const fail = results.filter((r) => r.status === "rejected").length;
      invalidate();
      bulkSel.clear();
      setPendingBulkDelete(false);
      if (fail === 0) {
        toast({
          variant: "success",
          title: "ລຶບສຳເລັດ",
          description: `${ids.length} ກິດຈະການ`,
        });
      } else {
        toast({
          variant: "destructive",
          title: "ລຶບບໍ່ສຳເລັດບາງລາຍການ",
          description: `ສຳເລັດ ${ids.length - fail} / ລົ້ມເຫລວ ${fail}`,
        });
      }
    });
  };

  // ── Styling ────────────────────────────────────────────────────────
  const inputCls =
    "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";
  const labelCls = "text-xs text-[#374151] dark:text-[#94a3b8] mb-1 block";

  const anyFilterActive = search.trim() !== "" || statusFilter !== "all";

  const mutating =
    createMutation.isPending || updateMutation.isPending;

  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
      {/* Header / toolbar */}
      <div className="px-3 sm:px-6 py-4">
        {bulkSel.count > 0 ? (
          <BulkActionBar
            count={bulkSel.count}
            itemLabelLao="ກິດຈະການ"
            itemLabelEn="activities"
            onCancel={() => bulkSel.clear()}
            onDelete={() => setPendingBulkDelete(true)}
          />
        ) : (
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap flex-1">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ຄົ້ນຫາກິດຈະການ, code, ໝວດໝູ່..."
                  className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                  data-testid="input-search-activities"
                />
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
              </div>
              <div className="min-w-[180px]">
                <SearchableDropdown
                  value={statusFilter}
                  onChange={(v) =>
                    setStatusFilter(v as "all" | "active" | "inactive")
                  }
                  searchable={false}
                  options={[
                    { value: "all", label: "ສະຖານະທັງໝົດ" },
                    { value: "active", label: "ໃຊ້ງານ" },
                    { value: "inactive", label: "ປິດໃຊ້ງານ" },
                  ]}
                  data-testid="select-status-filter"
                />
              </div>
              {anyFilterActive && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                  className="flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] text-sm hover:bg-[#fee2e2] shrink-0"
                  title="ລ້າງຕົວກອງ"
                >
                  <XIcon className="size-4 shrink-0" />
                  <span className="text-xs hidden sm:inline">ລ້າງຕົວກອງ</span>
                </button>
              )}
              <span className="text-[11px] text-[#94a3b8] ml-1">
                · {formatNumber(filtered.length)} ກິດຈະການ · {formatNumber(totalProjects)} ໂຄງການ
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
                onClick={() => refetchProjects()}
                title="ໂຫຼດຈຳນວນໂຄງການໃໝ່"
              >
                <RefreshCwIcon
                  className={`size-4 text-[#4f46e5] ${projectsLoading ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">ໂຫຼດໃໝ່</span>
              </Button>
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-semibold hover:bg-[#4338ca] transition-colors"
                data-testid="btn-create-activity"
              >
                <PlusIcon className="size-4" />
                ສ້າງກິດຈະການ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Loading / error / empty */}
      {isLoading && (
        <div className="flex items-center justify-center py-12 gap-3">
          <div className="w-5 h-5 border-2 border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
          <span className="text-sm text-[#94a3b8]">ກຳລັງໂຫຼດ...</span>
        </div>
      )}
      {loadError && (
        <div className="mx-4 sm:mx-6 mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ — {(loadError as Error).message}
        </div>
      )}
      {!isLoading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-[#94a3b8]">
          <SearchIcon className="size-10 mb-3 opacity-30" />
          <p className="text-sm">
            {anyFilterActive
              ? "ບໍ່ພົບກິດຈະການທີ່ກົງກັບຕົວກອງ"
              : "ຍັງບໍ່ມີຂໍ້ມູນ"}
          </p>
        </div>
      )}
      <div
        className={`hidden md:block w-full overflow-x-auto ${isLoading || filtered.length === 0 ? "!hidden" : ""}`}
      >
        <table
          className="w-full"
          style={{ minWidth: "900px" }}
          data-summary-ignore="true"
        >
          <thead>
            <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
              <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                <BulkCheckbox
                  checked={allVisibleSelected}
                  indeterminate={someVisibleSelected}
                  onChange={(checked) => {
                    if (checked) bulkSel.selectMany(paginatedIds);
                    else bulkSel.deselectMany(paginatedIds);
                  }}
                  ariaLabel="Select all visible activities"
                />
              </th>
              <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                <span className="font-semibold text-xs text-[#374151]">ລຳດັບ</span>
              </th>
              <th
                className="px-3 py-3 text-left whitespace-nowrap"
                style={{ width: "110px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">Code</span>
              </th>
              <th className="px-3 py-3 text-left">
                <span className="font-semibold text-xs text-[#374151]">
                  ກິດຈະການ (ລາວ)
                </span>
              </th>
              <th className="px-3 py-3 text-left">
                <span className="font-semibold text-xs text-[#374151]">Name (EN)</span>
              </th>
              <th
                className="px-3 py-3 text-left whitespace-nowrap"
                style={{ width: "130px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">ໝວດໝູ່</span>
              </th>
              <th
                className="px-3 py-3 text-center whitespace-nowrap"
                style={{ width: "150px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">
                  ໂຄງການທີ່ໃຊ້ງານ
                </span>
              </th>
              <th
                className="px-3 py-3 text-center"
                style={{ width: "120px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">ສະຖານະ</span>
              </th>
              <th
                className="px-3 py-3 text-center"
                style={{ width: "100px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((r, idx) => {
              const rowIndex = isShowAll
                ? idx + 1
                : (currentPage - 1) * pageSize + idx + 1;
              const chip = STAGE_CHIP[r.nameLao] ?? FALLBACK_CHIP;
              const count = stageCounts[r.nameLao] ?? 0;
              const isChecked = bulkSel.isSelected(r.id);
              return (
                <tr
                  key={r.id}
                  className={`border-t border-[#f1f5f9] transition-colors ${isChecked ? "bg-[#eef2ff]" : "hover:bg-[#faf5ff]"}`}
                  data-testid={`row-activity-${r.id}`}
                >
                  <td className="px-3 py-3">
                    <BulkCheckbox
                      checked={isChecked}
                      onChange={() => bulkSel.toggle(r.id)}
                      ariaLabel={`Select ${r.nameLao}`}
                    />
                  </td>
                  <td className="px-3 py-3 text-xs text-[#94a3b8] tabular-nums">
                    {rowIndex}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#4f46e5] font-semibold whitespace-nowrap">
                    {r.code || "—"}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ring-1 ${chip.bg} ${chip.text} ${chip.ring}`}
                      >
                        {r.nameLao}
                      </span>
                      {r.isCanonical && (
                        <span className="text-[9.5px] uppercase tracking-wide text-[#4f46e5] bg-[#eef2ff] px-1.5 py-0.5 rounded">
                          ຫຼັກ
                        </span>
                      )}
                    </div>
                    {r.description && (
                      <p className="text-[10.5px] text-[#94a3b8] mt-1 truncate max-w-[260px]">
                        {r.description}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3 text-sm text-[#1e293b] dark:text-white">
                    {r.nameEn || "—"}
                  </td>
                  <td className="px-3 py-3 text-xs text-[#475569]">
                    {r.category || "—"}
                  </td>
                  <td className="px-3 py-3 text-center">
                    {projectsLoading ? (
                      <span className="text-[11px] text-[#94a3b8]">…</span>
                    ) : count > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-semibold tabular-nums">
                        <FolderOpenIcon className="size-3" />
                        {formatNumber(count)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#94a3b8]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${
                        r.status === "active"
                          ? "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]"
                          : "bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]"
                      }`}
                    >
                      {r.status === "active" ? "ໃຊ້ງານ" : "ປິດໃຊ້ງານ"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => openEdit(r)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#4f46e5] transition-colors"
                        aria-label="Edit"
                        data-testid={`btn-edit-activity-${r.id}`}
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setPendingDelete(r)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] transition-colors"
                        aria-label="Delete"
                        data-testid={`btn-delete-activity-${r.id}`}
                      >
                        <Trash2Icon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div ref={pageSizeRef} className="relative">
            <button
              type="button"
              onClick={() => setShowPageSizeMenu((v) => !v)}
              className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
              aria-haspopup="listbox"
              aria-expanded={showPageSizeMenu}
            >
              <span>{pageSize === 0 ? "ທັງໝົດ" : `${formatNumber(pageSize)} ລາຍການ`}</span>
              <ChevronDownIcon
                className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
              />
            </button>
            <AnchoredDropdown
              open={showPageSizeMenu}
              anchorRef={pageSizeRef}
              onClose={() => setShowPageSizeMenu(false)}
              placement="up"
              width={148}
            >
              <div
                className="w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                role="listbox"
              >
                {[10, 30, 50, 0].map((size) => {
                  const label = size === 0 ? "ທັງໝົດ" : `${formatNumber(size)} ລາຍການ`;
                  const active = pageSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setPageSize(size);
                        setCurrentPage(1);
                        setShowPageSizeMenu(false);
                      }}
                      className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#202020] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                    >
                      <span>{label}</span>
                      {active && (
                        <CheckIcon className="size-3.5 text-[#4f46e5]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </AnchoredDropdown>
          </div>
          <span className="text-sm text-[#64748b]">
            ສະແດງ{" "}
            {filtered.length === 0
              ? 0
              : isShowAll
                ? 1
                : (currentPage - 1) * pageSize + 1}
            {" - "}
            {isShowAll
              ? filtered.length
              : Math.min(currentPage * pageSize, filtered.length)}
            {" "}ຈາກ {filtered.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            aria-label="Previous page"
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          {pageNumbers.map((page, i) =>
            typeof page === "string" ? (
              <span
                key={`dots-${i}`}
                className="px-1 text-[#94a3b8] text-xs"
              >
                ...
              </span>
            ) : (
              <Button
                key={page}
                variant={page === currentPage ? "default" : "outline"}
                size="icon"
                className={`size-8 rounded-lg text-xs ${page === currentPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                onClick={() => handlePageChange(page)}
              >
                {page}
              </Button>
            ),
          )}
          <Button
            variant="outline"
            size="icon"
            className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages || totalPages === 0}
            aria-label="Next page"
          >
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>

      {/* ── Create / Edit modal ──────────────────────────────────── */}
      {(editing || creating) && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => !mutating && closeModal()}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#16192a] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-bold text-[#202020]">
                  {creating ? "ສ້າງກິດຈະການໃໝ່" : "ແກ້ໄຂກິດຈະການ"}
                </h3>
                {editing && (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ${(STAGE_CHIP[editing.nameLao] ?? FALLBACK_CHIP).bg} ${(STAGE_CHIP[editing.nameLao] ?? FALLBACK_CHIP).text} ${(STAGE_CHIP[editing.nameLao] ?? FALLBACK_CHIP).ring}`}
                  >
                    {editing.nameLao}
                  </span>
                )}
              </div>
              <button
                onClick={closeModal}
                disabled={mutating}
                className="p-1 rounded-lg hover:bg-[#f1f5f9] disabled:opacity-50"
                aria-label="Close"
              >
                <XIcon className="w-4 h-4 text-[#64748b]" />
              </button>
            </div>
            <div className="p-4 flex flex-col gap-3">
              <div>
                <label className={labelCls}>Code *</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, code: e.target.value }))
                  }
                  className={inputCls}
                  placeholder="ACT006"
                />
              </div>
              <div>
                <label className={labelCls}>
                  ກິດຈະການ (ລາວ) *
                  {editing?.isCanonical && " — read-only"}
                </label>
                <input
                  type="text"
                  value={form.nameLao}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nameLao: e.target.value }))
                  }
                  disabled={!!editing?.isCanonical}
                  className={`${inputCls} ${editing?.isCanonical ? "bg-[#f8fafc] dark:bg-[#0f111a] cursor-not-allowed" : ""}`}
                  placeholder="ຊື່ກິດຈະການ"
                />
                {editing?.isCanonical && (
                  <p className="text-[10.5px] text-[#94a3b8] mt-1">
                    ກິດຈະການຫຼັກ — ຊື່ລາວເປັນຄີຫຼັກທີ່ໂມດູນໂຄງການສຳປະທານໃຊ້, ບໍ່ສາມາດແກ້ໄຂໄດ້.
                  </p>
                )}
              </div>
              <div>
                <label className={labelCls}>Name (EN)</label>
                <input
                  type="text"
                  value={form.nameEn}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nameEn: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>ໝວດໝູ່</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value }))
                  }
                  className={inputCls}
                  placeholder="ໄລຍະທີ 1, 2, …"
                />
              </div>
              <div>
                <label className={labelCls}>ຄຳອະທິບາຍ</label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  rows={2}
                  className={`${inputCls} h-auto py-2 resize-none`}
                />
              </div>
              <div>
                <label className={labelCls}>ການສະແດງ (ລຳດັບ)</label>
                <input
                  type="number"
                  value={form.displayOrder}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      displayOrder: Number(e.target.value),
                    }))
                  }
                  className={`${inputCls} tabular-nums`}
                  min={0}
                />
              </div>
              <div>
                <label className={labelCls}>ສະຖານະ</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      status: e.target.value as "active" | "inactive",
                    }))
                  }
                  className={inputCls}
                >
                  <option value="active">ໃຊ້ງານ</option>
                  <option value="inactive">ປິດໃຊ້ງານ</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <button
                onClick={closeModal}
                disabled={mutating}
                className="h-9 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f1f5f9] disabled:opacity-50"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleSave}
                disabled={
                  !form.nameLao.trim() || !form.code.trim() || mutating
                }
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-medium hover:bg-[#4338ca] disabled:opacity-50"
              >
                <SaveIcon className="w-4 h-4" />
                {mutating ? "ກຳລັງບັນທຶກ..." : creating ? "ສ້າງ" : "ບັນທຶກ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Single-row delete confirm ───────────────────────────────── */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() =>
            !deleteMutation.isPending && setPendingDelete(null)
          }
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className="font-bold text-[#202020] text-lg mb-2">
                ຢືນຢັນການລຶບກິດຈະການ
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ
              </p>
              <p className="text-sm text-[#202020] font-bold mb-4 break-words px-3">
                {pendingDelete.nameLao}
              </p>
              {pendingDelete.isCanonical && (
                <div className="bg-[#fff7ed] border border-[#fed7aa] rounded-lg px-3 py-2 mb-4 flex items-start gap-2 text-left">
                  <AlertTriangleIcon className="size-4 text-[#ea580c] mt-0.5 shrink-0" />
                  <p className="text-[11px] text-[#9a3412] leading-relaxed">
                    ກິດຈະການຫຼັກນີ້ໃຊ້ໂດຍໂມດູນໂຄງການສຳປະທານ. ການລຶບອາດເຮັດໃຫ້ໂຄງການທີ່ໃຊ້ກິດຈະການນີ້ສະແດງຜົນຜິດປົກກະຕິ.
                  </p>
                </div>
              )}
              <p className="text-[12px] text-[#94a3b8] mb-5">
                ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  onClick={() => setPendingDelete(null)}
                  disabled={deleteMutation.isPending}
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                >
                  ຍົກເລີກ
                </Button>
                <button
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                  className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-60"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                >
                  <Trash2Icon className="size-4" />
                  {deleteMutation.isPending ? "ກຳລັງລຶບ..." : "ລຶບ"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Bulk delete confirm ─────────────────────────────────────── */}
      {pendingBulkDelete && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setPendingBulkDelete(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className="font-bold text-[#202020] text-lg mb-2">
                ຢືນຢັນການລຶບແບບກຸ່ມ
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ
              </p>
              <p className="text-sm text-[#202020] font-bold mb-4">
                {formatNumber(bulkSel.count)} ກິດຈະການ
              </p>
              <p className="text-[12px] text-[#94a3b8] mb-5">
                ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  onClick={() => setPendingBulkDelete(false)}
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                >
                  ຍົກເລີກ
                </Button>
                <button
                  onClick={handleBulkDelete}
                  className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                >
                  <Trash2Icon className="size-4" />
                  ລຶບ {formatNumber(bulkSel.count)} ກິດຈະການ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
