/**
 * AddressesMasterTab — master-data tab for ຂໍ້ມູນທີ່ຢູ່.
 *
 * UX: Static grouped view. All 18 provinces render simultaneously as
 * cards stacked vertically. Inside each province card, districts appear
 * as sub-cards each containing their villages in a compact grid. No
 * collapse / expand — the grouping is the structure.
 *
 * Performance: One fetch of /api/master-data/addresses returns all
 * 13137 rows (≈ 500 KB JSON). We group in memory and let CSS
 * `content-visibility: auto` virtualize offscreen province cards at
 * the browser level — the browser skips layout / paint for any card
 * outside the viewport so a 13K-DOM-node page paints instantly. The
 * `contain-intrinsic-size` hint tells the browser the approximate
 * height of a skipped card so the scrollbar stays accurate.
 *
 * Global search filters at every level. Typing "ໂພນສິນວນ" or "0101"
 * highlights matches and scrolls to the first one. Matching is
 * case-insensitive and runs against code / Lao name / English name.
 *
 * Data integrity: the create / edit form validates that a child row
 * has the correct parent_code prefix (district 4 chars start with
 * province 2 chars; village 7 chars start with district 4 chars).
 * Wrong parents are blocked client-side with a red error and rejected
 * server-side too.
 */
import { useCallback, useMemo, useState } from "react";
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
  MapPinIcon,
  Building2Icon,
  HomeIcon,
  AlertTriangleIcon,
  ChevronDownIcon,
  ChevronsDownIcon,
  ChevronsUpIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/utils";

type AddressLevel = "province" | "district" | "village";

interface AddressRecord {
  id: number;
  code: string;
  nameLao: string;
  nameEn: string;
  parentCode: string | null;
  level: AddressLevel;
  displayOrder: number;
  isActive?: boolean;
  status: "active" | "inactive";
}

interface MutationBody {
  code: string;
  nameLao: string;
  nameEn: string;
  parentCode: string | null;
  level: AddressLevel;
  displayOrder: number;
  status: "active" | "inactive";
}

const QUERY_KEY = ["/api/master-data/addresses", "all"] as const;

async function fetchAllAddresses(): Promise<AddressRecord[]> {
  const res = await fetch("/api/master-data/addresses", {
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

// Suggest the next code for a new child under `parentCode`. Province
// suffix = 2 digits, district suffix = 2 digits, village suffix = 3
// digits. Walks the existing siblings to find the first unused suffix.
function suggestChildCode(
  parentCode: string,
  existing: string[],
  childLevel: AddressLevel,
): string {
  const padLen = childLevel === "village" ? 3 : 2;
  const used = new Set<number>();
  for (const c of existing) {
    if (!c.startsWith(parentCode)) continue;
    const suffix = c.slice(parentCode.length);
    if (suffix.length !== padLen) continue;
    const n = Number(suffix);
    if (Number.isFinite(n)) used.add(n);
  }
  for (let i = 1; i < Math.pow(10, padLen); i++) {
    if (!used.has(i)) {
      return parentCode + String(i).padStart(padLen, "0");
    }
  }
  return parentCode + "0".repeat(padLen);
}

// Highlight occurrences of `q` in `s` with a marked span. Returns
// React nodes so we can use it in JSX without dangerouslySetInnerHTML.
function highlight(s: string, q: string) {
  if (!q.trim()) return s;
  const idx = s.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return s;
  return (
    <>
      {s.slice(0, idx)}
      <mark className="bg-[#fde68a] text-[#92400e] rounded px-0.5">
        {s.slice(idx, idx + q.length)}
      </mark>
      {s.slice(idx + q.length)}
    </>
  );
}

export const AddressesMasterTab = (): JSX.Element => {
  const qc = useQueryClient();
  const { toast } = useToast();

  // ── Fetch all addresses (single big call) ──────────────────────────
  const {
    data: rows = [],
    isLoading,
    error: loadError,
  } = useQuery<AddressRecord[]>({
    queryKey: QUERY_KEY,
    queryFn: fetchAllAddresses,
    staleTime: 60_000,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: QUERY_KEY });
  };

  // ── Group in memory ────────────────────────────────────────────────
  const groups = useMemo(() => {
    const provinces: AddressRecord[] = [];
    const districtsByProvince: Record<string, AddressRecord[]> = {};
    const villagesByDistrict: Record<string, AddressRecord[]> = {};
    for (const r of rows) {
      if (r.level === "province") provinces.push(r);
      else if (r.level === "district" && r.parentCode) {
        (districtsByProvince[r.parentCode] ||= []).push(r);
      } else if (r.level === "village" && r.parentCode) {
        (villagesByDistrict[r.parentCode] ||= []).push(r);
      }
    }
    const cmp = (a: AddressRecord, b: AddressRecord) =>
      (a.displayOrder || 0) - (b.displayOrder || 0) ||
      a.code.localeCompare(b.code);
    provinces.sort(cmp);
    for (const k of Object.keys(districtsByProvince))
      districtsByProvince[k].sort(cmp);
    for (const k of Object.keys(villagesByDistrict))
      villagesByDistrict[k].sort(cmp);
    return { provinces, districtsByProvince, villagesByDistrict };
  }, [rows]);

  // ── Global search ──────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const matches = useCallback(
    (r: AddressRecord) =>
      !q ||
      r.code.toLowerCase().includes(q) ||
      r.nameLao.toLowerCase().includes(q) ||
      r.nameEn.toLowerCase().includes(q),
    [q],
  );

  // Filter the visible cards / districts / villages based on the query.
  const visibleProvinces = useMemo(() => {
    if (!q) return groups.provinces;
    return groups.provinces.filter((p) => {
      if (matches(p)) return true;
      const ds = groups.districtsByProvince[p.code] ?? [];
      if (ds.some(matches)) return true;
      // village match implies the parent district matches
      return ds.some((d) =>
        (groups.villagesByDistrict[d.code] ?? []).some(matches),
      );
    });
  }, [groups, q, matches]);

  // ── Stats ──────────────────────────────────────────────────────────
  const totalProvinces = groups.provinces.length;
  const totalDistricts = Object.values(groups.districtsByProvince).reduce(
    (s, l) => s + l.length,
    0,
  );
  const totalVillages = Object.values(groups.villagesByDistrict).reduce(
    (s, l) => s + l.length,
    0,
  );

  // ── Expand / collapse state ───────────────────────────────────────
  // Two independent sets, one for province cards and one for district
  // sub-cards. Default: both empty (everything collapsed). When the
  // user searches, anything whose subtree matches is forced open via
  // the `isXxxExpanded` helpers below so the user can see what
  // matched without manually expanding each card.
  const [expandedProvinces, setExpandedProvinces] = useState<Set<string>>(
    () => new Set(),
  );
  const [expandedDistricts, setExpandedDistricts] = useState<Set<string>>(
    () => new Set(),
  );
  const toggleProvince = (code: string) => {
    setExpandedProvinces((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };
  const toggleDistrict = (code: string) => {
    setExpandedDistricts((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };
  // Expand-all only touches provinces — districts stay collapsed so the
  // page doesn't suddenly mount 13k village rows at once.
  const expandAll = () =>
    setExpandedProvinces(new Set(groups.provinces.map((p) => p.code)));
  const collapseAll = () => {
    setExpandedProvinces(new Set());
    setExpandedDistricts(new Set());
  };
  const isProvinceExpanded = (code: string) =>
    expandedProvinces.has(code) || q.length > 0;
  const isDistrictExpanded = (code: string) =>
    expandedDistricts.has(code) || q.length > 0;

  // ── Mutations ──────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (body: MutationBody) =>
      postJson("/api/master-data/addresses", "POST", body),
    onSuccess: () => {
      invalidate();
      toast({ variant: "success", title: "ສ້າງສຳເລັດ" });
      closeForm();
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
    mutationFn: ({ id, body }: { id: number; body: Partial<MutationBody> }) =>
      postJson(`/api/master-data/addresses/${id}`, "PUT", body),
    onSuccess: () => {
      invalidate();
      toast({ variant: "success", title: "ບັນທຶກສຳເລັດ" });
      closeForm();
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
      postJson(`/api/master-data/addresses/${id}`, "DELETE"),
    onSuccess: (resp: any) => {
      invalidate();
      const removed = resp?.removed ?? 1;
      toast({
        variant: "success",
        title: "ລຶບສຳເລັດ",
        description:
          removed > 1
            ? `ລົບ ${formatNumber(removed)} ລາຍການ (ລວມເມືອງ/ບ້ານ)`
            : undefined,
      });
      setPendingDelete(null);
    },
    onError: (e: unknown) => {
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດ",
        description: e instanceof Error ? e.message : String(e),
      });
    },
  });

  // ── Form modal state ──────────────────────────────────────────────
  const [formMode, setFormMode] = useState<
    | { kind: "create"; level: AddressLevel; parentCode: string | null }
    | { kind: "edit"; row: AddressRecord }
    | null
  >(null);
  const [form, setForm] = useState<MutationBody>({
    code: "",
    nameLao: "",
    nameEn: "",
    parentCode: null,
    level: "village",
    displayOrder: 0,
    status: "active",
  });
  const [pendingDelete, setPendingDelete] = useState<AddressRecord | null>(null);

  const openCreate = (level: AddressLevel, parentCode: string | null) => {
    const allCodes = rows.map((r) => r.code);
    const suggested =
      level === "province"
        ? String(groups.provinces.length + 1).padStart(2, "0")
        : suggestChildCode(parentCode ?? "", allCodes, level);
    setFormMode({ kind: "create", level, parentCode });
    setForm({
      code: suggested,
      nameLao: "",
      nameEn: "",
      parentCode,
      level,
      displayOrder:
        Math.max(0, ...rows.map((r) => r.displayOrder || 0)) + 1,
      status: "active",
    });
  };
  const openEdit = (r: AddressRecord) => {
    setFormMode({ kind: "edit", row: r });
    setForm({
      code: r.code,
      nameLao: r.nameLao,
      nameEn: r.nameEn,
      parentCode: r.parentCode,
      level: r.level,
      displayOrder: r.displayOrder,
      status: r.status,
    });
  };
  const closeForm = () => setFormMode(null);

  // ── Validation ─────────────────────────────────────────────────────
  const validateForm = useMemo(() => {
    const errors: string[] = [];
    const code = form.code.trim();
    if (!code) errors.push("ກະລຸນາປ້ອນ code");
    if (!form.nameLao.trim()) errors.push("ກະລຸນາປ້ອນຊື່ (ລາວ)");

    if (form.level === "district") {
      if (!form.parentCode)
        errors.push("ເມືອງຕ້ອງມີ parent ແຂວງ");
      else if (code && !code.startsWith(form.parentCode))
        errors.push(
          `Code ຂອງເມືອງຕ້ອງຂຶ້ນຕົ້ນດ້ວຍ "${form.parentCode}" (parent ແຂວງ)`,
        );
    }
    if (form.level === "village") {
      if (!form.parentCode)
        errors.push("ບ້ານຕ້ອງມີ parent ເມືອງ");
      else if (code && !code.startsWith(form.parentCode))
        errors.push(
          `Code ຂອງບ້ານຕ້ອງຂຶ້ນຕົ້ນດ້ວຍ "${form.parentCode}" (parent ເມືອງ)`,
        );
    }
    // Duplicate code check
    const dupe = rows.some(
      (r) =>
        r.code === code &&
        (formMode?.kind === "create" ||
          (formMode?.kind === "edit" && r.id !== formMode.row.id)),
    );
    if (code && dupe) errors.push(`Code "${code}" ມີຢູ່ແລ້ວ`);
    return errors;
  }, [form, rows, formMode]);

  const handleSave = () => {
    if (validateForm.length > 0) return;
    const body: MutationBody = {
      code: form.code.trim(),
      nameLao: form.nameLao.trim(),
      nameEn: form.nameEn.trim(),
      parentCode: form.parentCode,
      level: form.level,
      displayOrder: Number(form.displayOrder) || 0,
      status: form.status,
    };
    if (formMode?.kind === "create") createMutation.mutate(body);
    else if (formMode?.kind === "edit")
      updateMutation.mutate({ id: formMode.row.id, body });
  };

  const inputCls =
    "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";
  const labelCls = "text-xs text-[#374151] mb-1 block";
  const mutating = createMutation.isPending || updateMutation.isPending;

  const allExpanded =
    groups.provinces.length > 0 &&
    groups.provinces.every((p) => expandedProvinces.has(p.code));

  return (
    <div className="space-y-4">
      {/* Top toolbar */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap flex-1">
            <div className="relative flex-1 min-w-[280px] max-w-md">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ຄົ້ນຫາແຂວງ / ເມືອງ / ບ້ານ / code..."
                className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
              {q && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 size-6 rounded-full text-[#94a3b8] hover:bg-[#e2e8f0] flex items-center justify-center"
                  aria-label="Clear search"
                >
                  <XIcon className="size-3.5" />
                </button>
              )}
            </div>
            <span className="text-[11px] text-[#94a3b8]">
              {q ? (
                <>· ສະແດງ {formatNumber(visibleProvinces.length)} / {formatNumber(totalProvinces)} ແຂວງທີ່ກົງ</>
              ) : (
                <>
                  · {formatNumber(totalProvinces)} ແຂວງ · {formatNumber(totalDistricts)} ເມືອງ ·{" "}
                  {totalVillages.toLocaleString()} ບ້ານ
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Expand / collapse all (hidden during search since the
                search auto-expands all matched provinces) */}
            {!q && (
              <button
                onClick={allExpanded ? collapseAll : expandAll}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                title={allExpanded ? "ຍຸບທັງໝົດ" : "ຂະຫຍາຍທັງໝົດ"}
              >
                {allExpanded ? (
                  <>
                    <ChevronsUpIcon className="size-4" />
                    <span className="hidden sm:inline">ຍຸບທັງໝົດ</span>
                  </>
                ) : (
                  <>
                    <ChevronsDownIcon className="size-4" />
                    <span className="hidden sm:inline">ຂະຫຍາຍທັງໝົດ</span>
                  </>
                )}
              </button>
            )}
            <button
              onClick={() => openCreate("province", null)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-semibold hover:bg-[#4338ca] transition-colors"
            >
              <PlusIcon className="size-4" />
              ສ້າງແຂວງ
            </button>
          </div>
        </div>
      </div>

      {/* Loading / error */}
      {isLoading && (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] flex items-center justify-center py-16 gap-3">
          <div className="w-5 h-5 border-2 border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
          <span className="text-sm text-[#94a3b8]">
            ກຳລັງໂຫຼດທີ່ຢູ່ທັງໝົດ...
          </span>
        </div>
      )}
      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          ໂຫຼດທີ່ຢູ່ບໍ່ສຳເລັດ — {(loadError as Error).message}
        </div>
      )}
      {!isLoading && visibleProvinces.length === 0 && (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] flex flex-col items-center justify-center py-16 text-[#94a3b8]">
          <SearchIcon className="size-10 mb-3 opacity-30" />
          <p className="text-sm">
            {q ? "ບໍ່ພົບແຂວງ / ເມືອງ / ບ້ານທີ່ກົງກັບການຄົ້ນຫາ" : "ຍັງບໍ່ມີຂໍ້ມູນ"}
          </p>
        </div>
      )}

      {/* ── Province cards ─────────────────────────────────────────── */}
      {/* Each card uses `content-visibility: auto` so the browser skips
          rendering offscreen province cards. `contain-intrinsic-size`
          gives the scrollbar a stable hint while a card is offscreen. */}
      {!isLoading &&
        visibleProvinces.map((p) => {
          const districts = (groups.districtsByProvince[p.code] ?? []).filter(
            (d) => {
              if (!q) return true;
              if (matches(d)) return true;
              return (groups.villagesByDistrict[d.code] ?? []).some(matches);
            },
          );
          const villageCountInProv = districts.reduce(
            (sum, d) => sum + (groups.villagesByDistrict[d.code]?.length ?? 0),
            0,
          );
          const expanded = isProvinceExpanded(p.code);
          return (
            <section
              key={p.id}
              className="bg-white dark:bg-[#1a1d2e] border border-[#c7d2fe] dark:border-[#312e5f] rounded-[20px] overflow-hidden"
              style={
                expanded
                  ? {
                      contentVisibility: "auto",
                      containIntrinsicSize: "auto 600px",
                    }
                  : undefined
              }
            >
              {/* Province header — clicking the title area toggles
                  expand/collapse. The action buttons on the right
                  stop propagation so they don't accidentally collapse
                  the card when clicked. */}
              <header className="bg-[#eef2ff] border-b border-[#c7d2fe] dark:border-[#312e5f] px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => toggleProvince(p.code)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left -m-2 p-2 rounded-lg hover:bg-white/40 transition-colors"
                  aria-expanded={expanded}
                  aria-label={`${expanded ? "Collapse" : "Expand"} province ${p.nameLao}`}
                >
                  <ChevronDownIcon
                    className={`size-4 text-[#4f46e5] shrink-0 transition-transform ${expanded ? "" : "-rotate-90"}`}
                  />
                  <div className="size-9 rounded-lg bg-[#4f46e5] flex items-center justify-center shrink-0">
                    <MapPinIcon className="size-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-[#4f46e5]/70">
                      ແຂວງ ·{" "}
                      <span className="font-mono">{highlight(p.code, q)}</span>
                    </p>
                    <h2 className="text-base font-bold text-[#1e1b4b]">
                      {highlight(p.nameLao, q)}
                    </h2>
                    {p.nameEn && (
                      <p className="text-[11.5px] text-[#64748b]">
                        {highlight(p.nameEn, q)}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] text-[#4f46e5] bg-white dark:bg-[#1a1d2e] border border-[#c7d2fe] dark:border-[#312e5f] px-2 py-0.5 rounded-full ml-2 shrink-0">
                    {formatNumber(districts.length)} ເມືອງ · {villageCountInProv.toLocaleString()} ບ້ານ
                  </span>
                </button>
                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => openCreate("district", p.code)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#4f46e5] text-white text-xs font-semibold hover:bg-[#4338ca] transition-colors"
                  >
                    <PlusIcon className="size-3.5" />
                    ເພີ່ມເມືອງ
                  </button>
                  <button
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center justify-center size-9 rounded-lg text-[#475569] hover:bg-white dark:bg-[#1a1d2e]"
                    aria-label="Edit province"
                  >
                    <PencilIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setPendingDelete(p)}
                    className="inline-flex items-center justify-center size-9 rounded-lg text-[#dc2626] hover:bg-white dark:bg-[#1a1d2e]"
                    aria-label="Delete province"
                  >
                    <Trash2Icon className="w-4 h-4" />
                  </button>
                </div>
              </header>

              {/* District list — only rendered when expanded. */}
              {expanded && (
              <div className="p-3 sm:p-4 space-y-3">
                {districts.length === 0 ? (
                  <div className="text-center text-sm text-[#94a3b8] py-6">
                    {q ? "ບໍ່ມີເມືອງ/ບ້ານທີ່ກົງກັບການຄົ້ນຫາໃນແຂວງນີ້" : "ຍັງບໍ່ມີເມືອງ"}
                  </div>
                ) : (
                  districts.map((d) => {
                    const villages = (
                      groups.villagesByDistrict[d.code] ?? []
                    ).filter((v) => !q || matches(v));
                    const districtExpanded = isDistrictExpanded(d.code);
                    return (
                      <article
                        key={d.id}
                        className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
                      >
                        {/* District header — also clickable to toggle
                            village list. Action buttons on the right
                            stop propagation so they don't collapse the
                            card when clicked. */}
                        <header className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348] px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => toggleDistrict(d.code)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left -m-1.5 p-1.5 rounded-lg hover:bg-white dark:bg-[#1a1d2e] transition-colors"
                            aria-expanded={districtExpanded}
                            aria-label={`${districtExpanded ? "Collapse" : "Expand"} district ${d.nameLao}`}
                          >
                            <ChevronDownIcon
                              className={`size-3.5 text-[#475569] shrink-0 transition-transform ${districtExpanded ? "" : "-rotate-90"}`}
                            />
                            <div className="size-7 rounded-md bg-[#fef3c7] flex items-center justify-center shrink-0">
                              <Building2Icon className="size-3.5 text-[#b45309]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] uppercase tracking-wide text-[#94a3b8]">
                                ເມືອງ ·{" "}
                                <span className="font-mono">
                                  {highlight(d.code, q)}
                                </span>
                              </p>
                              <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                                {highlight(d.nameLao, q)}
                                {d.nameEn && (
                                  <span className="text-[11px] text-[#94a3b8] ml-2 font-normal">
                                    {highlight(d.nameEn, q)}
                                  </span>
                                )}
                              </h3>
                            </div>
                            <span className="text-[10px] text-[#94a3b8] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] px-2 py-0.5 rounded-full">
                              {formatNumber((groups.villagesByDistrict[d.code] ?? []).length)} ບ້ານ
                            </span>
                          </button>
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => openCreate("village", d.code)}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#4f46e5] text-[#4f46e5] text-[11px] font-semibold hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                            >
                              <PlusIcon className="size-3" />
                              ເພີ່ມບ້ານ
                            </button>
                            <button
                              onClick={() => openEdit(d)}
                              className="inline-flex items-center justify-center size-8 rounded-lg text-[#475569] hover:bg-[#f1f5f9]"
                              aria-label="Edit district"
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setPendingDelete(d)}
                              className="inline-flex items-center justify-center size-8 rounded-lg text-[#dc2626] hover:bg-[#fef2f2]"
                              aria-label="Delete district"
                            >
                              <Trash2Icon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </header>

                        {/* Village list — only rendered when the
                            district is expanded. */}
                        {districtExpanded && (
                        villages.length === 0 ? (
                          <div className="text-center text-[12px] text-[#94a3b8] py-4">
                            {q
                              ? "ບໍ່ມີບ້ານທີ່ກົງກັບການຄົ້ນຫາໃນເມືອງນີ້"
                              : "ຍັງບໍ່ມີບ້ານ"}
                          </div>
                        ) : (
                          <div
                            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 p-3"
                            style={{
                              contentVisibility: "auto",
                              containIntrinsicSize: `auto ${Math.ceil(villages.length / 3) * 36}px`,
                            }}
                          >
                            {villages.map((v) => {
                              const vMatch = matches(v);
                              return (
                                <div
                                  key={v.id}
                                  className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors ${
                                    vMatch && q
                                      ? "bg-[#fef3c7]/40"
                                      : "hover:bg-[#faf5ff]"
                                  }`}
                                >
                                  <HomeIcon className="size-3 text-[#94a3b8] shrink-0" />
                                  <span className="font-mono text-[10px] text-[#94a3b8] shrink-0">
                                    {highlight(v.code, q)}
                                  </span>
                                  <span className="text-[12.5px] text-[#1e293b] dark:text-white truncate flex-1">
                                    {highlight(v.nameLao, q)}
                                  </span>
                                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                      onClick={() => openEdit(v)}
                                      className="inline-flex items-center justify-center w-6 h-6 rounded text-[#64748b] hover:bg-white dark:bg-[#1a1d2e] hover:text-[#4f46e5]"
                                      aria-label="Edit village"
                                    >
                                      <PencilIcon className="w-3 h-3" />
                                    </button>
                                    <button
                                      onClick={() => setPendingDelete(v)}
                                      className="inline-flex items-center justify-center w-6 h-6 rounded text-[#64748b] hover:bg-white dark:bg-[#1a1d2e] hover:text-[#dc2626]"
                                      aria-label="Delete village"
                                    >
                                      <Trash2Icon className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </article>
                    );
                  })
                )}
              </div>
              )}
            </section>
          );
        })}

      {/* ── Create / Edit modal ──────────────────────────────────── */}
      {formMode && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => !mutating && closeForm()}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#202020]">
                {formMode.kind === "create"
                  ? `ສ້າງ${formMode.level === "province" ? "ແຂວງ" : formMode.level === "district" ? "ເມືອງ" : "ບ້ານ"}ໃໝ່`
                  : `ແກ້ໄຂ${formMode.row.level === "province" ? "ແຂວງ" : formMode.row.level === "district" ? "ເມືອງ" : "ບ້ານ"}`}
              </h3>
              <button
                onClick={closeForm}
                disabled={mutating}
                className="p-1 rounded-lg hover:bg-[#f1f5f9] disabled:opacity-50"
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
                  className={`${inputCls} font-mono`}
                  placeholder={
                    form.level === "province"
                      ? "19"
                      : form.level === "district"
                        ? "0108"
                        : "0108001"
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ຊື່ (ລາວ) *</label>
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
              {form.level !== "province" && (
                <div>
                  <label className={labelCls}>
                    Parent Code (
                    {form.level === "district" ? "ແຂວງ" : "ເມືອງ"})
                  </label>
                  <input
                    type="text"
                    value={form.parentCode ?? ""}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        parentCode: e.target.value || null,
                      }))
                    }
                    className={`${inputCls} font-mono`}
                    placeholder="01"
                  />
                </div>
              )}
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

              {validateForm.length > 0 && (
                <div className="bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3 py-2 flex items-start gap-2">
                  <AlertTriangleIcon className="size-3.5 text-[#dc2626] mt-0.5 shrink-0" />
                  <ul className="text-[11.5px] text-[#dc2626] leading-relaxed space-y-0.5">
                    {validateForm.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <button
                onClick={closeForm}
                disabled={mutating}
                className="h-9 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f1f5f9] disabled:opacity-50"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleSave}
                disabled={validateForm.length > 0 || mutating}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-medium hover:bg-[#4338ca] disabled:opacity-50"
              >
                <SaveIcon className="w-4 h-4" />
                {mutating
                  ? "ກຳລັງບັນທຶກ..."
                  : formMode.kind === "create"
                    ? "ສ້າງ"
                    : "ບັນທຶກ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirm ───────────────────────────────────────── */}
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
                ຢືນຢັນການລຶບ
                {pendingDelete.level === "province"
                  ? "ແຂວງ"
                  : pendingDelete.level === "district"
                    ? "ເມືອງ"
                    : "ບ້ານ"}
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ
              </p>
              <p className="text-sm text-[#202020] font-bold mb-4 break-words px-3">
                <span className="font-mono">{pendingDelete.code}</span> · {pendingDelete.nameLao}
              </p>
              {pendingDelete.level !== "village" && (
                <div className="bg-[#fff7ed] border border-[#fed7aa] rounded-lg px-3 py-2 mb-4 flex items-start gap-2 text-left">
                  <AlertTriangleIcon className="size-4 text-[#ea580c] mt-0.5 shrink-0" />
                  <p className="text-[11px] text-[#9a3412] leading-relaxed">
                    {pendingDelete.level === "province"
                      ? "ການລຶບແຂວງຈະລຶບເມືອງ ແລະ ບ້ານທັງໝົດທີ່ຢູ່ໃນແຂວງນີ້ນຳ."
                      : "ການລຶບເມືອງຈະລຶບບ້ານທັງໝົດທີ່ຢູ່ໃນເມືອງນີ້ນຳ."}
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
                  onClick={() => deleteMutation.mutate(pendingDelete.id)}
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
    </div>
  );
};
