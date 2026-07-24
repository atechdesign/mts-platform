import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

interface TablePaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function TablePagination({
  currentPage,
  totalItems,
  pageSize = 10,
  onPageChange,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(currentPage, totalPages));

  const getPages = (): (number | "...")[] => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push("...");
      const s = Math.max(2, safePage - 1);
      const e = Math.min(totalPages - 1, safePage + 1);
      for (let i = s; i <= e; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  const btnBase =
    "w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors";
  const btnActive = "bg-[#4f46e5] text-white";
  const btnInactive = "text-[#64748b] dark:text-[#94a3b8]";
  const btnNav = "text-[#64748b] dark:text-[#94a3b8] disabled:opacity-30";

  return (
    <div
      className="flex items-center justify-end px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348]"
      data-testid="table-pagination"
    >
      <div className="flex items-center gap-1">
        <button
          className={`${btnBase} ${btnNav}`}
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          data-testid="pagination-prev"
        >
          <ChevronLeftIcon className="w-4 h-4" />
        </button>
        {getPages().map((p, i) =>
          p === "..." ? (
            <span
              key={`dots-${i}`}
              className="w-8 h-8 flex items-center justify-center text-sm text-[#94a3b8]"
            >
              ...
            </span>
          ) : (
            <button
              key={p}
              className={`${btnBase} ${p === safePage ? btnActive : btnInactive}`}
              onClick={() => onPageChange(p)}
              data-testid={`pagination-page-${p}`}
            >
              {p}
            </button>
          ),
        )}
        <button
          className={`${btnBase} ${btnNav}`}
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          data-testid="pagination-next"
        >
          <ChevronRightIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function useTablePagination(totalItems: number, pageSize = 10) {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = startIdx + pageSize;

  const safeSetPage = (p: number) => {
    if (p >= 1 && p <= totalPages) setCurrentPage(p);
  };

  const resetPage = () => setCurrentPage(1);

  return {
    currentPage,
    setCurrentPage: safeSetPage,
    startIdx,
    endIdx,
    totalPages,
    resetPage,
  };
}
