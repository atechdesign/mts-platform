import React, { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLanguage } from "@/lib/useLanguage";
import type { ColumnDef } from "./DataTable";

interface VirtualDataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  /** Estimated row height in pixels. Default 48. */
  rowHeight?: number;
  /** Viewport height. Default 600. */
  height?: number;
  /** Number of rows to overscan above/below viewport. Default 8. */
  overscan?: number;
  emptyMessage?: string;
  className?: string;
}

/**
 * Drop-in virtual-scroll variant of DataTable for rendering large lists
 * (1000+ rows) without paginating server-side. Use only when you must
 * show everything at once (e.g. an export preview); for normal admin
 * tables prefer DataTable + usePaginatedQuery.
 */
export function VirtualDataTable<T>({
  columns,
  data,
  rowKey,
  rowHeight = 48,
  height = 600,
  overscan = 8,
  emptyMessage,
  className = "",
}: VirtualDataTableProps<T>) {
  const { language } = useLanguage();
  const isEn = language === "en";
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });

  const totalSize = virtualizer.getTotalSize();
  const items = virtualizer.getVirtualItems();

  return (
    <div
      className={`bg-white dark:bg-[#1a1d2d] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800/50 overflow-hidden ${className}`}
    >
      {/* Sticky header */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-gray-800/50 uppercase border-b border-gray-100 dark:border-gray-800">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-6 py-4 font-medium whitespace-nowrap text-left"
                >
                  {isEn ? col.headerEn : col.headerLo}
                </th>
              ))}
            </tr>
          </thead>
        </table>
      </div>

      {/* Virtual scroll body */}
      <div
        ref={parentRef}
        style={{ height, overflow: "auto" }}
        data-testid="virtual-data-table-scroll"
      >
        {data.length === 0 ? (
          <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
            {emptyMessage ?? (isEn ? "No data found" : "ບໍ່ພົບຂໍ້ມູນ")}
          </div>
        ) : (
          <div
            style={{ height: totalSize, width: "100%", position: "relative" }}
          >
            {items.map((virtualRow) => {
              const row = data[virtualRow.index];
              return (
                <div
                  key={rowKey(row)}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors"
                >
                  <table className="w-full text-sm">
                    <tbody>
                      <tr>
                        {columns.map((col) => (
                          <td
                            key={col.key}
                            className="px-6 py-4 whitespace-nowrap text-gray-700 dark:text-gray-300"
                          >
                            {col.render
                              ? col.render(row)
                              : (row as any)[col.key]}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
