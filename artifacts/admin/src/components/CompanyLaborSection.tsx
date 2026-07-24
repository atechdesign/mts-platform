// CompanyLaborSection — embedded labor-management view, scoped to one
// company. Mirrors /labor-management chrome (KPI strip + table) and
// reuses EmployeeFormModal for the Add/Edit flow with companyId locked.

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  UsersIcon,
  UserCheckIcon,
  GlobeIcon,
  ClockIcon,
  SearchIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  CheckIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import { EmployeeFormModal } from "@/components/EmployeeFormModal";
import { MTSTableFooter, usePagedSlice } from "@/components/MTSTableFooter";

export interface CompanyLaborSectionProps {
  companyId: number;
  companyName: string;
}

export function CompanyLaborSection({
  companyId,
  companyName,
}: CompanyLaborSectionProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | "lao" | "foreign">("all");
  const [modalEmpId, setModalEmpId] = useState<number | "new" | null>(null);

  /* ── Fetch employees scoped to this company ── */
  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ["/api/hr/employees", { companyId }],
    queryFn: async () => {
      const res = await fetch(
        `/api/hr/employees?companyId=${companyId}`,
        { credentials: "include" },
      );
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled: !!companyId,
  });

  /* ── Mutations ── */
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/hr/employees/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`DELETE failed: ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/hr/employees", { companyId }],
      });
      toast({ variant: "success" as any, title: "ລຶບສຳເລັດ" });
    },
  });
  const verifyMutation = useMutation({
    mutationFn: async (payload: { id: number; verifyStatus: string }) => {
      const res = await fetch(
        `/api/hr/employees/${payload.id}/verify`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ verifyStatus: payload.verifyStatus }),
        },
      );
      if (!res.ok) throw new Error(`Verify failed: ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/hr/employees", { companyId }],
      });
    },
  });

  /* ── Stats + filtered rows ── */
  const stats = useMemo(() => {
    const total = employees.length;
    const lao = employees.filter((e) => e.category === "lao").length;
    const foreign = employees.filter((e) => e.category === "foreign").length;
    const pending = employees.filter(
      (e) => (e.verifyStatus || e.verify_status) === "pending",
    ).length;
    return { total, lao, foreign, pending };
  }, [employees]);

  const filtered = useMemo(() => {
    const needle = normalizeSearchText(search.trim());
    return employees.filter((e) => {
      if (catFilter !== "all" && e.category !== catFilter) return false;
      if (!needle) return true;
      const hay = normalizeSearchText(
        `${e.firstName || ""} ${e.lastName || ""} ${e.empCode || ""} ${e.position || ""}`,
      );
      return hay.includes(needle);
    });
  }, [employees, search, catFilter]);

  // Page-window the filtered employees for the standard footer.
  const {
    sliced: pagedEmployees,
    page: empPage,
    setPage: setEmpPage,
    pageSize: empPageSize,
    setPageSize: setEmpPageSize,
  } = usePagedSlice(filtered, 10);

  return (
    <div className="space-y-4">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">ຈັດການແຮງງານ</h2>
        <button
          onClick={() => setModalEmpId("new")}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
        >
          <PlusIcon className="size-4" />
          ເພີ່ມພະນັກງານ
        </button>
      </div>

      {/* KPI strip — mirrors /labor-management */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPICard label="ທັງໝົດ" value={stats.total} icon={UsersIcon} color="#4f46e5" />
        <KPICard label="ແຮງງານລາວ" value={stats.lao} icon={UserCheckIcon} color="#059669" />
        <KPICard label="ແຮງງານຕ່າງປະເທດ" value={stats.foreign} icon={GlobeIcon} color="#7c3aed" />
        <KPICard label="ລໍຖ້າຢືນຢັນ" value={stats.pending} icon={ClockIcon} color="#f59e0b" />
      </div>

      {/* Filter toolbar */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-[260px]">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ຄົ້ນຫາ ຊື່, ລະຫັດ, ຕຳແໜ່ງ..."
            className="w-full h-8 pl-9 pr-3 rounded-lg bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
          />
        </div>
        <div className="flex items-center gap-1 ml-auto">
          {(
            [
              { key: "all", label: "ທັງໝົດ" },
              { key: "lao", label: "ລາວ" },
              { key: "foreign", label: "ຕ່າງປະເທດ" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setCatFilter(t.key as any)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold ${
                catFilter === t.key
                  ? "bg-[#4f46e5] text-white"
                  : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0]">
                {[
                  "ລະຫັດ",
                  "ຊື່",
                  "ປະເພດ",
                  "ຕຳແໜ່ງ",
                  "ສັນຊາດ",
                  "ສະຖານະ",
                  "ຢືນຢັນ",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2.5 text-left text-xs text-[#374151] font-semibold whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#94a3b8] text-sm">
                    ບໍ່ມີຂໍ້ມູນ — ກົດ "ເພີ່ມພະນັກງານ" ເພື່ອເລີ່ມຕົ້ນ
                  </td>
                </tr>
              ) : (
                pagedEmployees.map((e: any) => {
                  const verified = (e.verifyStatus || e.verify_status) === "verified";
                  return (
                    <tr key={e.id} className="border-t border-[#f1f5f9] divide-x divide-[#f1f5f9] hover:bg-[#fafbff]">
                      <td className="px-3 py-2.5 text-xs font-mono text-[#64748b]">{e.empCode}</td>
                      <td className="px-3 py-2.5 text-sm font-semibold text-[#1e293b] dark:text-white">
                        {e.firstName} {e.lastName}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            e.category === "foreign"
                              ? "bg-violet-50 text-violet-700 border border-violet-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {e.category === "foreign" ? "ຕ່າງປະເທດ" : "ລາວ"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#475569]">{e.position || "—"}</td>
                      <td className="px-3 py-2.5 text-xs text-[#475569]">{e.nationality || "—"}</td>
                      <td className="px-3 py-2.5 text-xs text-[#475569]">{e.status || "—"}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            verified
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {verified ? "ຢືນຢັນແລ້ວ" : "ລໍຖ້າຢືນຢັນ"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setModalEmpId(Number(e.id))}
                            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5]"
                            title="ແກ້ໄຂ"
                          >
                            <PencilIcon className="size-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              verifyMutation.mutate({
                                id: Number(e.id),
                                verifyStatus: verified ? "pending" : "verified",
                              })
                            }
                            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                            title={verified ? "ຍົກເລີກການຢືນຢັນ" : "ຢືນຢັນ"}
                          >
                            <CheckIcon className="size-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (
                                window.confirm(
                                  `ຢືນຢັນລຶບ "${e.firstName} ${e.lastName}"?`,
                                )
                              )
                                deleteMutation.mutate(Number(e.id));
                            }}
                            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                            title="ລຶບ"
                          >
                            <Trash2Icon className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <MTSTableFooter
          total={filtered.length}
          page={empPage}
          pageSize={empPageSize}
          onPageChange={setEmpPage}
          onPageSizeChange={setEmpPageSize}
        />
      </div>

      {/* Modal — companyId locked to this row's company */}
      <EmployeeFormModal
        open={modalEmpId !== null}
        onOpenChange={(v) => !v && setModalEmpId(null)}
        employeeId={modalEmpId === "new" ? null : modalEmpId}
        lockedCompanyId={companyId}
        lockedCompanyName={companyName}
      />
    </div>
  );
}

function KPICard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  icon: any;
  color: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs text-[#64748b]">{label}</p>
        <Icon className="size-4" style={{ color }} />
      </div>
      <p className="text-2xl font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  );
}
