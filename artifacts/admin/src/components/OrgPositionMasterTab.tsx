/**
 * OrgPositionMasterTab — MTS standard table chrome for the position
 * tier. Unlike the other four org tiers, a position attaches to ANY
 * tier (ministry / department / division / section) via two fields:
 *
 *   orgScope: "ministry" | "department" | "division" | "section"
 *   orgUnitId: id of the chosen unit at that tier
 *
 * The form shows a tier picker first, then a dependent unit picker
 * that lists units of the selected tier. The table column "ສັງກັດ"
 * resolves the unit name from the org tree the API returned.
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
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  CheckIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { useBulkSelection } from "@/lib/useBulkSelection";
import {
  BulkActionBar,
  BulkCheckbox,
} from "@/components/BulkActionBar";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/utils";

type OrgScope = "ministry" | "department" | "division" | "section";

interface OrgEntity {
  id: string;
  code: string;
  nameLao: string;
  nameEn: string;
  status: "active" | "inactive";
}

interface PositionRecord {
  id: string;
  code?: string;
  nameLao: string;
  nameEn: string;
  status: "active" | "inactive";
  orgScope?: OrgScope;
  orgUnitId?: string;
}

interface OrgPayload {
  ministries: OrgEntity[];
  departments: OrgEntity[];
  divisions: OrgEntity[];
  sections: OrgEntity[];
  positions: PositionRecord[];
}

const ITEMS_PER_PAGE = 10;
const QUERY_KEY = ["/api/organization"] as const;
const SCOPE_LABEL: Record<OrgScope, string> = {
  ministry: "ກະຊວງ",
  department: "ກົມ",
  division: "ພະແນກ",
  section: "ພາກສ່ວນ",
};

async function fetchOrg(): Promise<OrgPayload> {
  const res = await fetch("/api/organization", { credentials: "include" });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const body = await res.json();
  return {
    ministries: body.ministries ?? [],
    departments: body.departments ?? [],
    divisions: body.divisions ?? [],
    sections: body.sections ?? [],
    positions: body.positions ?? [],
  };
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

export function OrgPositionMasterTab(): JSX.Element {
  const qc = useQueryClient();
  const { toast } = useToast();
  const {
    data: orgData,
    isLoading,
    error: loadError,
  } = useQuery<OrgPayload>({
    queryKey: QUERY_KEY,
    queryFn: fetchOrg,
  });
  const rows = orgData?.positions ?? [];
  const unitsByScope = useMemo<Record<OrgScope, OrgEntity[]>>(
    () => ({
      ministry: orgData?.ministries ?? [],
      department: orgData?.departments ?? [],
      division: orgData?.divisions ?? [],
      section: orgData?.sections ?? [],
    }),
    [orgData],
  );
  const unitNameLookup = useMemo(() => {
    const m = new Map<string, string>();
    for (const tier of Object.keys(unitsByScope) as OrgScope[]) {
      for (const u of unitsByScope[tier]) m.set(u.id, u.nameLao || u.code);
    }
    return m;
  }, [unitsByScope]);

  const invalidate = () => qc.invalidateQueries({ queryKey: QUERY_KEY });

  type MutationBody = {
    code?: string;
    nameLao: string;
    nameEn: string;
    status: "active" | "inactive";
    orgScope?: OrgScope;
    orgUnitId?: string;
  };

  const createMutation = useMutation({
    mutationFn: (body: MutationBody) =>
      postJson("/api/organization/positions", "POST", body),
    onSuccess: () => {
      invalidate();
      toast({ variant: "success", title: "ສ້າງຕຳແໜ່ງສຳເລັດ" });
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
    mutationFn: ({ id, body }: { id: string; body: MutationBody }) =>
      postJson(`/api/organization/positions/${id}`, "PATCH", body),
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
    mutationFn: (id: string) =>
      postJson(`/api/organization/positions/${id}`, "DELETE"),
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

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [scopeFilter, setScopeFilter] = useState<"all" | OrgScope>("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(ITEMS_PER_PAGE);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement | null>(null);
  const bulkSel = useBulkSelection<string>();

  const [editing, setEditing] = useState<PositionRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<MutationBody>({
    code: "",
    nameLao: "",
    nameEn: "",
    status: "active",
    orgScope: undefined,
    orgUnitId: "",
  });
  const [pendingDelete, setPendingDelete] = useState<PositionRecord | null>(
    null,
  );
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (scopeFilter !== "all" && r.orgScope !== scopeFilter) return false;
      if (!q) return true;
      return (
        (r.code ?? "").toLowerCase().includes(q) ||
        r.nameLao.toLowerCase().includes(q) ||
        r.nameEn.toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter, scopeFilter]);

  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / Math.max(1, pageSize)));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, scopeFilter]);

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

  const openCreate = () => {
    setCreating(true);
    setEditing(null);
    setForm({
      code: "",
      nameLao: "",
      nameEn: "",
      status: "active",
      orgScope: undefined,
      orgUnitId: "",
    });
  };
  const openEdit = (r: PositionRecord) => {
    setEditing(r);
    setCreating(false);
    setForm({
      code: r.code ?? "",
      nameLao: r.nameLao,
      nameEn: r.nameEn,
      status: r.status,
      orgScope: r.orgScope,
      orgUnitId: r.orgUnitId ?? "",
    });
  };
  const closeModal = () => {
    setEditing(null);
    setCreating(false);
  };
  const handleSave = () => {
    if (!form.nameLao.trim()) return;
    if (!form.orgScope || !form.orgUnitId) return;
    const body: MutationBody = {
      code: form.code?.trim() || undefined,
      nameLao: form.nameLao.trim(),
      nameEn: form.nameEn.trim(),
      status: form.status,
      orgScope: form.orgScope,
      orgUnitId: form.orgUnitId,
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
        postJson(`/api/organization/positions/${id}`, "DELETE"),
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
          description: `${ids.length} ຕຳແໜ່ງ`,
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

  const inputCls =
    "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";
  const labelCls = "text-xs text-[#374151] dark:text-[#94a3b8] mb-1 block";
  const anyFilterActive =
    search.trim() !== "" || statusFilter !== "all" || scopeFilter !== "all";
  const mutating = createMutation.isPending || updateMutation.isPending;
  // Units available for the dependent picker, based on the currently
  // selected tier in the form.
  const unitOptions = form.orgScope ? unitsByScope[form.orgScope] : [];

  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
      {/* Toolbar */}
      <div className="px-3 sm:px-6 py-4">
        {bulkSel.count > 0 ? (
          <BulkActionBar
            count={bulkSel.count}
            itemLabelLao="ຕຳແໜ່ງ"
            itemLabelEn="positions"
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
                  placeholder="ຄົ້ນຫາຕຳແໜ່ງ, code, ຊື່..."
                  className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                />
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
              </div>
              <div className="min-w-[180px]">
                <SearchableDropdown
                  value={scopeFilter}
                  onChange={(v) => setScopeFilter(v as "all" | OrgScope)}
                  searchable={false}
                  options={[
                    { value: "all", label: "ທຸກລະດັບ" },
                    { value: "ministry", label: "ກະຊວງ" },
                    { value: "department", label: "ກົມ" },
                    { value: "division", label: "ພະແນກ" },
                    { value: "section", label: "ພາກສ່ວນ" },
                  ]}
                />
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
                />
              </div>
              {anyFilterActive && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setScopeFilter("all");
                  }}
                  className="flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] text-sm hover:bg-[#fee2e2] shrink-0"
                  title="ລ້າງຕົວກອງ"
                >
                  <XIcon className="size-4 shrink-0" />
                  <span className="text-xs hidden sm:inline">ລ້າງຕົວກອງ</span>
                </button>
              )}
              <span className="text-[11px] text-[#94a3b8] ml-1">
                · {formatNumber(filtered.length)} ຕຳແໜ່ງ
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-semibold hover:bg-[#4338ca] transition-colors"
              >
                <PlusIcon className="size-4" />
                ສ້າງຕຳແໜ່ງ
              </button>
            </div>
          </div>
        )}
      </div>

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
              ? "ບໍ່ພົບຕຳແໜ່ງທີ່ກົງກັບຕົວກອງ"
              : "ຍັງບໍ່ມີຂໍ້ມູນ"}
          </p>
        </div>
      )}

      <div
        className={`hidden md:block w-full overflow-x-auto ${isLoading || filtered.length === 0 ? "!hidden" : ""}`}
      >
        <table
          className="w-full"
          style={{ minWidth: "960px" }}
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
                  ariaLabel="Select all visible"
                />
              </th>
              <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                <span className="font-semibold text-xs text-[#374151]">
                  ລຳດັບ
                </span>
              </th>
              <th
                className="px-3 py-3 text-left whitespace-nowrap"
                style={{ width: "120px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">
                  ລະຫັດ
                </span>
              </th>
              <th className="px-3 py-3 text-left">
                <span className="font-semibold text-xs text-[#374151]">
                  ຊື່ຕຳແໜ່ງ (ລາວ)
                </span>
              </th>
              <th className="px-3 py-3 text-left">
                <span className="font-semibold text-xs text-[#374151]">
                  Name (EN)
                </span>
              </th>
              <th
                className="px-3 py-3 text-left whitespace-nowrap"
                style={{ width: "110px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">
                  ລະດັບ
                </span>
              </th>
              <th className="px-3 py-3 text-left">
                <span className="font-semibold text-xs text-[#374151]">
                  ສັງກັດ
                </span>
              </th>
              <th
                className="px-3 py-3 text-center"
                style={{ width: "120px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">
                  ສະຖານະ
                </span>
              </th>
              <th
                className="px-3 py-3 text-center"
                style={{ width: "100px" }}
              >
                <span className="font-semibold text-xs text-[#374151]">
                  Action
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((r, idx) => {
              const rowIndex = isShowAll
                ? idx + 1
                : (currentPage - 1) * pageSize + idx + 1;
              const isChecked = bulkSel.isSelected(r.id);
              return (
                <tr
                  key={r.id}
                  className={`border-t border-[#f1f5f9] transition-colors ${isChecked ? "bg-[#eef2ff]" : "hover:bg-[#faf5ff]"}`}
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
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#eef2ff] text-[#4f46e5] text-[11.5px] font-mono font-bold tabular-nums">
                      {r.code || "—"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-sm text-[#1e293b] dark:text-white font-medium">
                    {r.nameLao || "—"}
                  </td>
                  <td className="px-3 py-3 text-sm text-[#475569]">
                    {r.nameEn || "—"}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    {r.orgScope ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#f5f3ff] text-[#7c3aed] font-medium">
                        {SCOPE_LABEL[r.orgScope]}
                      </span>
                    ) : (
                      <span className="text-[#94a3b8]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-sm text-[#475569]">
                    {r.orgUnitId
                      ? unitNameLookup.get(r.orgUnitId) ?? r.orgUnitId
                      : "—"}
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
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setPendingDelete(r)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] transition-colors"
                        aria-label="Delete"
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
                      {active && <CheckIcon className="size-3.5 text-[#4f46e5]" />}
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
            {" "}ຈາກ {formatNumber(filtered.length)}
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
              <span key={`dots-${i}`} className="px-1 text-[#94a3b8] text-xs">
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

      {/* Modal */}
      {(editing || creating) && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => !mutating && closeModal()}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#202020]">
                {creating ? "ສ້າງຕຳແໜ່ງໃໝ່" : "ແກ້ໄຂຕຳແໜ່ງ"}
              </h3>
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
                <label className={labelCls}>ລະດັບອົງກອນ *</label>
                <SearchableDropdown
                  value={form.orgScope ?? ""}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      orgScope: (v || undefined) as OrgScope | undefined,
                      orgUnitId: "",
                    }))
                  }
                  searchable={false}
                  placeholder="-- ເລືອກລະດັບ --"
                  options={[
                    { value: "ministry", label: "ກະຊວງ" },
                    { value: "department", label: "ກົມ" },
                    { value: "division", label: "ພະແນກ" },
                    { value: "section", label: "ພາກສ່ວນ" },
                  ]}
                />
              </div>
              {form.orgScope && (
                <div>
                  <label className={labelCls}>
                    {SCOPE_LABEL[form.orgScope]} *
                  </label>
                  <SearchableDropdown
                    value={form.orgUnitId ?? ""}
                    onChange={(v) =>
                      setForm((f) => ({ ...f, orgUnitId: v }))
                    }
                    placeholder={`-- ເລືອກ${SCOPE_LABEL[form.orgScope]} --`}
                    options={unitOptions
                      .filter((u) => u.status === "active")
                      .map((u) => ({
                        value: u.id,
                        label: u.nameLao || u.code,
                      }))}
                  />
                </div>
              )}
              <div>
                <label className={labelCls}>ລະຫັດ</label>
                <input
                  type="text"
                  value={form.code ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, code: e.target.value }))
                  }
                  className={`${inputCls} font-mono`}
                  placeholder="POS001"
                />
              </div>
              <div>
                <label className={labelCls}>ຊື່ຕຳແໜ່ງ (ລາວ) *</label>
                <input
                  type="text"
                  value={form.nameLao}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nameLao: e.target.value }))
                  }
                  className={inputCls}
                />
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
                  !form.nameLao.trim() ||
                  !form.orgScope ||
                  !form.orgUnitId ||
                  mutating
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

      {/* Delete confirm */}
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
                ຢືນຢັນການລຶບຕຳແໜ່ງ
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ
              </p>
              <p className="text-sm text-[#202020] font-bold mb-4 break-words px-3">
                {pendingDelete.code && (
                  <span className="font-mono">{pendingDelete.code} · </span>
                )}
                {pendingDelete.nameLao}
              </p>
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

      {/* Bulk delete confirm */}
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
                {formatNumber(bulkSel.count)} ຕຳແໜ່ງ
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
                  ລຶບ {formatNumber(bulkSel.count)} ຕຳແໜ່ງ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
