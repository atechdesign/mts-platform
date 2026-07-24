import React, { useMemo } from "react";
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { TablePagination } from "./table-pagination";

export type SortOrder = "asc" | "desc";

export interface ColumnDef<T> {
  key: string;
  headerLo: string;
  headerEn: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  sortKey?: string;
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  rowKey: (row: T) => string | number;

  // Legacy props (pre-pagination redesign)
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;

  // Server-side pagination props (used with usePaginatedQuery)
  total?: number;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];

  // Loading / fetching state
  isLoading?: boolean;
  isFetching?: boolean;

  // Search slot
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  onSearchSubmit?: () => void;

  // Sort
  sort?: string;
  order?: SortOrder;
  onSortChange?: (column: string, order: SortOrder) => void;

  emptyMessage?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  page,
  totalPages,
  onPageChange,
  total,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  isLoading = false,
  isFetching = false,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  onSearchSubmit,
  sort,
  order,
  onSortChange,
  emptyMessage,
  className = "",
}: DataTableProps<T>) {
  const { language } = useLanguage();
  const isEn = language === "en";

  const hasSearch = onSearchChange !== undefined;
  const hasServerPagination =
    total !== undefined && pageSize !== undefined && onPageChange !== undefined;
  const hasLegacyPagination =
    !hasServerPagination &&
    totalPages !== undefined &&
    onPageChange !== undefined;

  const legacyTotal = useMemo(
    () =>
      hasLegacyPagination && pageSize ? (totalPages ?? 0) * pageSize : 0,
    [hasLegacyPagination, pageSize, totalPages],
  );

  const handleHeaderClick = (col: ColumnDef<T>) => {
    if (!col.sortable || !onSortChange) return;
    const key = col.sortKey ?? col.key;
    if (sort === key) {
      onSortChange(key, order === "asc" ? "desc" : "asc");
    } else {
      onSortChange(key, "desc");
    }
  };

  return (
    <div
      className={`bg-white dark:bg-[#1a1d2d] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800/50 overflow-hidden ${className}`}
    >
      {hasSearch && (
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          <div className="relative flex-1 max-w-md">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange?.(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSearchSubmit?.();
              }}
              placeholder={
                searchPlaceholder ?? (isEn ? "Search…" : "ຄົ້ນຫາ…")
              }
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              data-testid="data-table-search"
            />
          </div>
          {isFetching && !isLoading && (
            <span className="text-xs text-gray-500" data-testid="data-table-fetching">
              {isEn ? "Updating…" : "ກຳລັງໂຫລດ…"}
            </span>
          )}
        </div>
      )}

      <div className="overflow-x-auto relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white/60 dark:bg-black/40 flex items-center justify-center z-10">
            <span className="text-sm text-gray-500">
              {isEn ? "Loading…" : "ກຳລັງໂຫລດ…"}
            </span>
          </div>
        )}
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-gray-800/50 uppercase border-b border-gray-100 dark:border-gray-800">
            <tr>
              {columns.map((col) => {
                const key = col.sortKey ?? col.key;
                const isSorted = sort === key;
                return (
                  <th
                    key={col.key}
                    className={`px-6 py-4 font-medium whitespace-nowrap ${
                      col.sortable ? "cursor-pointer select-none" : ""
                    }`}
                    onClick={() => handleHeaderClick(col)}
                  >
                    {isEn ? col.headerEn : col.headerLo}
                    {col.sortable && isSorted && (
                      <span className="ml-1">
                        {order === "asc" ? "▲" : "▼"}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className="px-6 py-4 whitespace-nowrap text-gray-700 dark:text-gray-300"
                  >
                    {col.render ? col.render(row) : (row as any)[col.key]}
                  </td>
                ))}
              </tr>
            ))}
            {!isLoading && data.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-6 py-8 text-center text-gray-500 dark:text-gray-400"
                >
                  {emptyMessage ??
                    (isEn ? "No data found" : "ບໍ່ພົບຂໍ້ມູນ")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {hasServerPagination ? (
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-[#1a1d2d]">
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <span>
              {isEn
                ? `${formatNumber(total ?? 0)} total`
                : `ທັງໝົດ ${formatNumber(total ?? 0)} ລາຍການ`}
            </span>
            {onPageSizeChange && (
              <>
                <span>·</span>
                <label className="flex items-center gap-1">
                  <span>{isEn ? "Per page" : "ຕໍ່ໜ້າ"}</span>
                  <select
                    value={pageSize}
                    onChange={(e) =>
                      onPageSizeChange(parseInt(e.target.value, 10))
                    }
                    className="bg-transparent border border-gray-200 dark:border-gray-700 rounded px-1 py-0.5"
                    data-testid="data-table-page-size"
                  >
                    {pageSizeOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>
          <TablePagination
            currentPage={page ?? 1}
            totalItems={total ?? 0}
            pageSize={pageSize}
            onPageChange={onPageChange!}
          />
        </div>
      ) : hasLegacyPagination ? (
        legacyTotal > (pageSize ?? 10) ? (
          <TablePagination
            currentPage={page ?? 1}
            totalItems={legacyTotal}
            pageSize={pageSize}
            onPageChange={onPageChange!}
          />
        ) : (totalPages ?? 1) > 1 ? (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-[#1a1d2d]">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {isEn
                ? `Page ${page} of ${totalPages}`
                : `ໜ້າທີ ${page} ຈາກ ${totalPages}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  onPageChange?.(Math.max(1, (page ?? 1) - 1))
                }
                disabled={(page ?? 1) === 1}
                className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4 text-gray-600 dark:text-gray-300" />
              </button>
              <button
                onClick={() =>
                  onPageChange?.(
                    Math.min(totalPages ?? 1, (page ?? 1) + 1),
                  )
                }
                disabled={(page ?? 1) === (totalPages ?? 1)}
                className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <ChevronRightIcon className="w-4 h-4 text-gray-600 dark:text-gray-300" />
              </button>
            </div>
          </div>
        ) : null
      ) : null}
    </div>
  );
}
