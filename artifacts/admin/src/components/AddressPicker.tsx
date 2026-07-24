/**
 * AddressPicker — single-field Smart Address Search.
 *
 * Replaces the previous 3-cascading-dropdown UI (ແຂວງ → ເມືອງ → ບ້ານ)
 * with one combo-box search that resolves to a full
 * village / district / province triple in a single interaction.
 *
 * UX principles:
 *   - Reduce friction: type a village (or district, or province) and pick
 *     from results; no need to step through 3 dropdowns.
 *   - Disambiguate: every result row shows the full address path
 *     (ບ້ານ X, ເມືອງ Y, ແຂວງ Z) so duplicate village names across
 *     districts are unambiguous before commit.
 *   - Editable resolution: once selected, the resolved trio is shown
 *     as a chip with an "ແກ້ໄຂລາຍລະອຽດ" toggle that reveals the same
 *     3 dropdowns inline — for fixing a wrong village without losing
 *     the rest, or for legacy data round-trip.
 *   - Optional formatted-string out: the parent receives a canonical
 *     "ບ້ານ X, ເມືອງ Y, ແຂວງ Z" string alongside the trio. The parent
 *     can auto-fill its long-form address textarea if (and only if)
 *     that field is empty — avoiding overwriting user input.
 *
 * Data source: GET /api/master-data/addresses (~13K rows, cached
 * for 1h since the master data rarely changes). Same endpoint
 * /master-data?tab=provinces edits.
 *
 * Search ranking: village name match > district name > province name,
 * with prefix matches above substring matches.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  SearchIcon,
  MapPinIcon,
  XIcon,
  Pencil,
  ChevronDownIcon,
} from "lucide-react";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { normalizeSearchText } from "@/lib/searchText";

interface AddressRow {
  code: string;
  nameLao: string;
  nameEn: string;
  parentCode: string | null;
  level: "province" | "district" | "village";
}

// One pre-joined leaf row keyed by village code.
// Builds once from the flat address list; every search hits these.
interface AddressLeaf {
  villageCode: string;
  villageName: string;
  districtName: string;
  provinceName: string;
  // Normalized lookup strings — built once, reused across keystrokes.
  vNorm: string;
  dNorm: string;
  pNorm: string;
}

async function fetchAddresses(): Promise<AddressRow[]> {
  try {
    const res = await fetch("/api/master-data/addresses", {
      credentials: "include",
    });
    if (!res.ok) return [];
    const json = await res.json();
    return (Array.isArray(json) ? json : json.data ?? []) as AddressRow[];
  } catch {
    return [];
  }
}

interface AddressPickerProps {
  province: string;
  district: string;
  village: string;
  onChange: (next: {
    province: string;
    district: string;
    village: string;
    /** Canonical "ບ້ານ X, ເມືອງ Y, ແຂວງ Z" — parent may use it to
     *  auto-fill a separate long-form address field IF empty. */
    formatted?: string;
  }) => void;
  /** Tailwind classes applied to inline <label>s. */
  labelClassName?: string;
  testIdPrefix?: string;
}

/** Format a resolved trio into the canonical single-line address. */
function formatAddress(p: string, d: string, v: string): string {
  const parts: string[] = [];
  if (v) parts.push(`ບ້ານ ${v}`);
  if (d) parts.push(`ເມືອງ ${d}`);
  if (p) parts.push(`ແຂວງ ${p}`);
  return parts.join(", ");
}

export function AddressPicker({
  province,
  district,
  village,
  onChange,
  labelClassName = "text-xs font-medium text-[#475569] dark:text-[#cbd5e1] mb-1.5 block",
  testIdPrefix = "address",
}: AddressPickerProps) {
  const { data: addresses = [] } = useQuery<AddressRow[]>({
    queryKey: ["/api/master-data/addresses"],
    queryFn: fetchAddresses,
    staleTime: 60 * 60 * 1000,
  });

  // ── Build derived structures once per addresses payload ──────────
  //   leaves        : (village, district, province) join — for search
  //   provinces     : top-level options (for fallback dropdowns)
  //   districtsByP  : district list per province code
  //   villagesByD   : village list per district code
  const { leaves, provinces, districtsByParent, villagesByParent } =
    useMemo(() => {
      const pv: AddressRow[] = [];
      const dByP = new Map<string, AddressRow[]>();
      const vByP = new Map<string, AddressRow[]>();
      const byCode = new Map<string, AddressRow>();
      for (const r of addresses) {
        byCode.set(r.code, r);
        if (r.level === "province") pv.push(r);
        else if (r.level === "district" && r.parentCode) {
          const list = dByP.get(r.parentCode) ?? [];
          list.push(r);
          dByP.set(r.parentCode, list);
        } else if (r.level === "village" && r.parentCode) {
          const list = vByP.get(r.parentCode) ?? [];
          list.push(r);
          vByP.set(r.parentCode, list);
        }
      }
      // Join up village → district → province for instant lookup.
      const lvs: AddressLeaf[] = [];
      for (const r of addresses) {
        if (r.level !== "village" || !r.parentCode) continue;
        const districtRow = byCode.get(r.parentCode);
        if (!districtRow || !districtRow.parentCode) continue;
        const provinceRow = byCode.get(districtRow.parentCode);
        if (!provinceRow) continue;
        lvs.push({
          villageCode: r.code,
          villageName: r.nameLao,
          districtName: districtRow.nameLao,
          provinceName: provinceRow.nameLao,
          vNorm: normalizeSearchText(r.nameLao),
          dNorm: normalizeSearchText(districtRow.nameLao),
          pNorm: normalizeSearchText(provinceRow.nameLao),
        });
      }
      return {
        leaves: lvs,
        provinces: pv,
        districtsByParent: dByP,
        villagesByParent: vByP,
      };
    }, [addresses]);

  // ── Search state ─────────────────────────────────────────────────
  const [query, setQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [showFallback, setShowFallback] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Click-outside closes the results popover.
  useEffect(() => {
    if (!showResults) return;
    const handler = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showResults]);

  // Compute results once per keystroke (cheap — ~13K leaves, single pass).
  // Ranking:
  //   0 = village exact match
  //   1 = village prefix match
  //   2 = village substring
  //   3 = district substring
  //   4 = province substring
  const results: { leaf: AddressLeaf; rank: number }[] = useMemo(() => {
    const q = normalizeSearchText(query);
    if (!q || q.length < 1) return [];
    const hits: { leaf: AddressLeaf; rank: number }[] = [];
    for (const leaf of leaves) {
      let rank = -1;
      if (leaf.vNorm === q) rank = 0;
      else if (leaf.vNorm.startsWith(q)) rank = 1;
      else if (leaf.vNorm.includes(q)) rank = 2;
      else if (leaf.dNorm.includes(q)) rank = 3;
      else if (leaf.pNorm.includes(q)) rank = 4;
      if (rank >= 0) hits.push({ leaf, rank });
      // Cap at 200 candidates before sort, then slice to 30 for render.
      if (hits.length >= 200) break;
    }
    hits.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      // tie-break alphabetically
      return a.leaf.villageName.localeCompare(b.leaf.villageName, "lo");
    });
    return hits.slice(0, 30);
  }, [leaves, query]);

  // ── A resolved trio is in form state. Show a chip until cleared. ─
  const hasSelection = !!(province || district || village);

  function handleSelectLeaf(leaf: AddressLeaf) {
    const formatted = formatAddress(
      leaf.provinceName,
      leaf.districtName,
      leaf.villageName,
    );
    onChange({
      province: leaf.provinceName,
      district: leaf.districtName,
      village: leaf.villageName,
      formatted,
    });
    setQuery("");
    setShowResults(false);
    setShowFallback(false);
  }

  function handleClear() {
    onChange({ province: "", district: "", village: "", formatted: "" });
    setQuery("");
    setShowFallback(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  // ── Fallback cascade options (only built when fallback is visible) ─
  const provinceRow = useMemo(
    () => provinces.find((p) => p.nameLao === province),
    [provinces, province],
  );
  const fallbackDistricts = useMemo(
    () => (provinceRow ? districtsByParent.get(provinceRow.code) ?? [] : []),
    [provinceRow, districtsByParent],
  );
  const districtRow = useMemo(
    () => fallbackDistricts.find((d) => d.nameLao === district),
    [fallbackDistricts, district],
  );
  const fallbackVillages = useMemo(
    () => (districtRow ? villagesByParent.get(districtRow.code) ?? [] : []),
    [districtRow, villagesByParent],
  );

  const provinceOptions = useMemo(() => {
    const base = provinces.map((p) => ({
      value: p.nameLao,
      label: p.nameLao,
    }));
    if (province && !base.some((o) => o.value === province)) {
      base.unshift({ value: province, label: `${province} (legacy)` });
    }
    return base;
  }, [provinces, province]);

  const districtOptions = useMemo(() => {
    const base = fallbackDistricts.map((d) => ({
      value: d.nameLao,
      label: d.nameLao,
    }));
    if (district && !base.some((o) => o.value === district)) {
      base.unshift({ value: district, label: `${district} (legacy)` });
    }
    return base;
  }, [fallbackDistricts, district]);

  const villageOptions = useMemo(() => {
    const base = fallbackVillages.map((v) => ({
      value: v.nameLao,
      label: v.nameLao,
    }));
    if (village && !base.some((o) => o.value === village)) {
      base.unshift({ value: village, label: `${village} (legacy)` });
    }
    return base;
  }, [fallbackVillages, village]);

  // Helper: highlight matched substring inside a result row.
  function highlight(text: string, q: string) {
    if (!q) return text;
    const tNorm = normalizeSearchText(text);
    const idx = tNorm.indexOf(q);
    if (idx < 0) return text;
    return (
      <>
        {text.slice(0, idx)}
        <span className="bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 font-semibold rounded px-0.5">
          {text.slice(idx, idx + q.length)}
        </span>
        {text.slice(idx + q.length)}
      </>
    );
  }
  const qNorm = normalizeSearchText(query);

  return (
    <div ref={containerRef} className="space-y-3">
      {/* ── Selected chip — visible once a trio is resolved ─────── */}
      {hasSelection && !showFallback && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#eef2ff] dark:bg-[#1e1b4b]/30 border border-[#c7d2fe] dark:border-[#3730a3]/40">
          <MapPinIcon className="size-4 text-[#4f46e5] shrink-0" />
          <div className="flex-1 min-w-0 text-sm text-[#1e293b] dark:text-[#e2e8f0]">
            <span className="truncate">
              {formatAddress(province, district, village)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowFallback(true)}
            className="inline-flex items-center gap-1 text-xs text-[#4f46e5] hover:text-[#4338ca] font-medium px-2 py-1 rounded hover:bg-white/60 dark:bg-[#12141f]/60 dark:hover:bg-white/5"
            data-testid={`${testIdPrefix}-edit-detail`}
            title="ແກ້ໄຂລາຍລະອຽດ"
          >
            <Pencil className="size-3" />
            ແກ້ໄຂລາຍລະອຽດ
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center justify-center size-6 rounded text-[#64748b] hover:bg-white/60 dark:bg-[#12141f]/60 dark:hover:bg-white/5 hover:text-[#dc2626]"
            data-testid={`${testIdPrefix}-clear`}
            title="ລົບ"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      )}

      {/* ── Search box — hidden once selection exists (unless cleared) ─ */}
      {!hasSelection && (
        <div>
          <label className={labelClassName}>
            ຄົ້ນຫາທີ່ຢູ່ (ບ້ານ, ເມືອງ, ຫຼື ແຂວງ)
          </label>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8] pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowResults(true);
              }}
              onFocus={() => setShowResults(true)}
              placeholder="ພິມຊື່ບ້ານ, ເມືອງ, ຫຼື ແຂວງ..."
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-white dark:bg-[#0f1117] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-all"
              data-testid={`${testIdPrefix}-search`}
              autoComplete="off"
            />

            {/* ── Results popover ── */}
            {showResults && query.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg max-h-80 overflow-y-auto">
                {results.length === 0 ? (
                  <div className="px-4 py-6 text-center text-sm text-[#94a3b8]">
                    ບໍ່ພົບຜົນການຄົ້ນຫາ
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowFallback(true);
                          setShowResults(false);
                        }}
                        className="text-xs text-[#4f46e5] hover:text-[#4338ca] font-medium underline"
                      >
                        ປ້ອນຂໍ້ມູນດ້ວຍຕົນເອງ
                      </button>
                    </div>
                  </div>
                ) : (
                  <ul className="py-1">
                    {results.map(({ leaf }) => (
                      <li key={leaf.villageCode}>
                        <button
                          type="button"
                          onClick={() => handleSelectLeaf(leaf)}
                          className="w-full text-left px-4 py-2.5 hover:bg-[#f5f3ff] dark:hover:bg-[#1e1b4b]/30 transition-colors flex items-start gap-3"
                          data-testid={`${testIdPrefix}-result-${leaf.villageCode}`}
                        >
                          <MapPinIcon className="size-4 text-[#4f46e5] mt-0.5 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-[#1e293b] dark:text-[#e2e8f0] truncate">
                              ບ້ານ {highlight(leaf.villageName, qNorm)}
                            </div>
                            <div className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate mt-0.5">
                              ເມືອງ {highlight(leaf.districtName, qNorm)}
                              {" • "}
                              ແຂວງ {highlight(leaf.provinceName, qNorm)}
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Inline manual entry — always-rendered collapsible ──────
          Persistent header with chevron toggle. Closed by default;
          opens when user clicks the header, the "ປ້ອນຂໍ້ມູນດ້ວຍຕົນເອງ"
          link from the empty-results popover, or the pencil on the
          selection chip. This is the "fallback for unmapped
          addresses" path plus the "fine-tune a wrong village"
          path, unified into one disclosure. */}
      <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowFallback((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-[#f8fafc] dark:bg-[#0f1117] hover:bg-[#f1f5f9] dark:hover:bg-[#151828] transition-colors"
          data-testid={`${testIdPrefix}-manual-toggle`}
          aria-expanded={showFallback}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Pencil className="size-3.5 text-[#4f46e5] shrink-0" />
            <span className="text-xs font-semibold text-[#475569] dark:text-[#cbd5e1]">
              ປ້ອນຂໍ້ມູນດ້ວຍຕົນເອງ
            </span>
            <span className="text-[11px] text-[#94a3b8] truncate hidden sm:inline">
              · ສຳລັບທີ່ຢູ່ທີ່ບໍ່ມີໃນລະບົບ ຫຼື ຕ້ອງການແກ້ໄຂລາຍລະອຽດ
            </span>
          </div>
          <ChevronDownIcon
            className={`size-4 text-[#64748b] shrink-0 transition-transform duration-150 ${
              showFallback ? "rotate-180" : ""
            }`}
          />
        </button>
        {showFallback && (
          <div className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
            <div>
              <label className={labelClassName}>ແຂວງ</label>
              <SearchableDropdown
                value={province}
                onChange={(v) =>
                  onChange({
                    province: v,
                    district: "",
                    village: "",
                    formatted: formatAddress(v, "", ""),
                  })
                }
                options={provinceOptions}
                placeholder="-- ເລືອກແຂວງ --"
                clearable
                data-testid={`${testIdPrefix}-province`}
              />
            </div>
            <div>
              <label className={labelClassName}>ເມືອງ</label>
              <SearchableDropdown
                value={district}
                onChange={(v) =>
                  onChange({
                    province,
                    district: v,
                    village: "",
                    formatted: formatAddress(province, v, ""),
                  })
                }
                options={districtOptions}
                placeholder={
                  province ? "-- ເລືອກເມືອງ --" : "ກະລຸນາເລືອກແຂວງກ່ອນ"
                }
                disabled={!province}
                clearable
                data-testid={`${testIdPrefix}-district`}
              />
            </div>
            <div>
              <label className={labelClassName}>ບ້ານ</label>
              <SearchableDropdown
                value={village}
                onChange={(v) =>
                  onChange({
                    province,
                    district,
                    village: v,
                    formatted: formatAddress(province, district, v),
                  })
                }
                options={villageOptions}
                placeholder={
                  district ? "-- ເລືອກບ້ານ --" : "ກະລຸນາເລືອກເມືອງກ່ອນ"
                }
                disabled={!district}
                clearable
                data-testid={`${testIdPrefix}-village`}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
