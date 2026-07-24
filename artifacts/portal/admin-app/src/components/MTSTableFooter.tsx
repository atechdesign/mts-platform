// MTSTableFooter — canonical pagination footer used by every embedded
// table on the company-detail wallet/concessions/contracts/stockpiles/
// machinery/labor tabs. Mirrors the toolbar that ships on the parent
// /company-management list page so the data-grid surface feels uniform
// across the whole admin app.
//
// Layout:
//   ┌──────────────────────────────────────────────────────────────┐
//   │ [Rows per page ▾]   ສະແດງ X-Y ຈາກ Z   [<] [1] [2] [3] [>]   │
//   └──────────────────────────────────────────────────────────────┘
//
// Behaviour:
//   • Page size dropdown — 10 / 30 / 50 / All (0)
//   • If totalRows ≤ pageSize the prev/next cluster is still rendered
//     but disabled, so the footer height stays consistent.
//   • Page numbers collapse to "1 … 4 5 6 … 12" when there are more
//     than 7 pages so the cluster never wraps.

import { useEffect, useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { formatNumber } from "@admin/lib/utils";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";

export interface MTSTableFooterProps {
  total: number;
  page: number; // 1-based
  pageSize: number;
  /** Allowed page sizes. 0 means "show all". */
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Label override for the visible-range sentence. Default: Lao. */
  showingLabel?: (from: number, to: number, total: number) => string;
}

const DEFAULT_OPTIONS = [10, 30, 50, 0];

export function MTSTableFooter({
  total,
  page,
  pageSize,
  pageSizeOptions = DEFAULT_OPTIONS,
  onPageChange,
  onPageSizeChange,
  showingLabel,
}: MTSTableFooterProps) {
  const effectiveSize = pageSize === 0 ? Math.max(total, 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effectiveSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * effectiveSize + 1;
  const to = Math.min(safePage * effectiveSize, total);

  const pages = useMemo(
    () => buildPageList(safePage, totalPages),
    [safePage, totalPages],
  );

  const formatRange =
    showingLabel ??
    ((f: number, t: number, tot: number) =>
      `ສະແດງ ${formatNumber(f)}-${formatNumber(t)} ຈາກ ${formatNumber(tot)} ລາຍການ`);

  return (
    <div className="px-3 sm:px-6 py-3 border-t border-[#e2e8f0] bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
      {/* Left: rows per page + showing */}
      <div className="flex items-center gap-3 text-xs text-[#64748b]">
        <div className="flex items-center gap-1.5">
          <span>ສະແດງ</span>
          <div className="w-28">
            <SearchableDropdown
              options={pageSizeOptions.map((o) => ({
                value: String(o),
                label: o === 0 ? "ທັງໝົດ" : `${o} ລາຍການ`,
              }))}
              value={String(pageSize)}
              onChange={(v) => onPageSizeChange(Number(v))}
              searchable={false}
              portal
              data-testid="mts-footer-page-size"
            />
          </div>
        </div>
        <span className="hidden sm:inline-block w-px h-4 bg-[#e2e8f0]" />
        <span>{formatRange(from, to, total)}</span>
      </div>

      {/* Right: prev / page numbers / next */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="size-8 rounded-lg border border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
          aria-label="ກ່ອນໜ້າ"
        >
          <ChevronLeftIcon className="size-3.5" />
        </button>
        {pages.map((p, i) =>
          p === "…" ? (
            <span
              key={`gap-${i}`}
              className="px-1.5 text-xs text-[#94a3b8] select-none"
            >
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              className={`size-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
                p === safePage
                  ? "bg-indigo-600 text-white"
                  : "border border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]"
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="size-8 rounded-lg border border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
          aria-label="ໜ້າຕໍ່ໄປ"
        >
          <ChevronRightIcon className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Build the page-number list. Collapses to "1 … x-1 x x+1 … last" for
 *  long page sets so the row never wraps and feels consistent. */
function buildPageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  if (current > 3) out.push("…");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) out.push(p);
  if (current < total - 2) out.push("…");
  out.push(total);
  return out;
}

/** Reusable hook so each table doesn't reimplement the same slice logic.
 *  Returns a stable page-window slice + accessors. Page resets to 1
 *  whenever totalRows shrinks past the current window. */
export function usePagedSlice<T>(rows: T[], initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  useEffect(() => {
    const effective = pageSize === 0 ? Math.max(rows.length, 1) : pageSize;
    const maxPage = Math.max(1, Math.ceil(rows.length / effective));
    if (page > maxPage) setPage(1);
  }, [rows.length, pageSize, page]);

  const sliced = useMemo(() => {
    if (pageSize === 0) return rows;
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  return { sliced, page, setPage, pageSize, setPageSize };
}
