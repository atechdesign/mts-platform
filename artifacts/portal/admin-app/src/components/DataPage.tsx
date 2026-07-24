import { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Inbox, RefreshCcw } from "lucide-react";
import { Card } from "@admin/components/ui/card";

export interface DataColumn<T> {
  key: string;
  label: string;
  /** Optional renderer. Defaults to stringifying the value at row[key]. */
  render?: (row: T) => ReactNode;
  className?: string;
}

interface DataPageProps<T> {
  title: string;
  subtitle?: string;
  /** Breadcrumb tail label shown after "ໜ້າຫຼັກ →". Defaults to `title`. */
  breadcrumb?: string;
  endpoint: string; // e.g. "/api/licenses"
  columns: DataColumn<T>[];
  /** Override the lookup of the row array inside the response. By default the
   *  response is expected to be an array; objects with a `data` key are
   *  unwrapped one level. */
  selectRows?: (resp: unknown) => T[];
  emptyHint?: string;
  /** Optional stat cards rendered above the table. */
  stats?: ReactNode;
  /** Render extra controls (filters, "create new" button) in the toolbar. */
  toolbar?: ReactNode;
}

function defaultSelectRows<T>(resp: unknown): T[] {
  if (Array.isArray(resp)) return resp as T[];
  if (resp && typeof resp === "object") {
    const r = resp as Record<string, unknown>;
    // Common envelopes used across mts-api-v3 endpoints:
    //   { status, data: [...] }                — gov-revenue/*, concession-projects, etc.
    //   { items: [...] }                       — ai-knowledge, audit-logs
    //   { status, count, data: [...] }         — quota-plans, gov-revenue/*
    if (Array.isArray(r.data)) return r.data as T[];
    if (Array.isArray(r.items)) return r.items as T[];
    // Nested data.ROWS shape used by master-data/esignature-approval
    if (r.data && typeof r.data === "object") {
      const inner = (r.data as Record<string, unknown>).ROWS;
      if (Array.isArray(inner)) return inner as T[];
    }
  }
  return [];
}

export function DataPage<T extends Record<string, any>>({
  title,
  subtitle,
  breadcrumb,
  endpoint,
  columns,
  selectRows = defaultSelectRows,
  emptyHint,
  stats,
  toolbar,
}: DataPageProps<T>) {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<unknown>({
    queryKey: [endpoint],
    queryFn: async () => {
      try {
        const res = await fetch(endpoint, { credentials: "include" });
        if (!res.ok) return [];
        return res.json();
      } catch {
        return [];
      }
    },
  });

  const rows = selectRows(data);

  return (
    <div className="min-h-full bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* Sticky header — matches CompanyManagementPage: breadcrumb + title + toolbar */}
      <div className="sticky top-[64px] z-20 border-b border-slate-200/70 dark:border-[#2a2d45] bg-[#f8faff]/85 dark:bg-[#0f111a]/85 backdrop-blur-md shadow-[0_4px_12px_-8px_rgba(15,23,42,0.15)]">
        <div className="w-full px-6 py-4">
          <nav className="mb-3 flex items-center gap-2 text-sm">
            <span className="text-[#4f46e5] dark:text-[#a5b4fc]">ໜ້າຫຼັກ</span>
            <ChevronRight className="size-3.5 text-slate-400" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {breadcrumb ?? title}
            </span>
          </nav>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-[#0f172a] dark:text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {toolbar}
              <button
                onClick={() => refetch()}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:hover:bg-[#1f2436] disabled:opacity-60"
                disabled={isFetching}
              >
                <RefreshCcw
                  className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`}
                />
                ໂຫລດໃໝ່
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable content — full-width to match CompanyManagementPage */}
      <div className="w-full px-6 py-6">
        {stats && <div className="mb-6">{stats}</div>}

        <Card className="overflow-hidden border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e]">
          {isLoading ? (
            <div className="p-12 text-center text-[#64748b] dark:text-[#94a3b8]">
              ກຳລັງໂຫລດ...
            </div>
          ) : isError ? (
            <div className="p-12 text-center text-rose-600 dark:text-rose-400">
              ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ
            </div>
          ) : rows.length === 0 ? (
            <div className="p-16 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-[#eef2ff] dark:bg-[#1e2245] flex items-center justify-center mb-4">
                <Inbox className="w-8 h-8 text-[#4f46e5] dark:text-[#a5b4fc]" />
              </div>
              <h2 className="text-lg font-semibold mb-1 text-[#0f172a] dark:text-white">
                ຍັງບໍ່ມີຂໍ້ມູນ
              </h2>
              {emptyHint && (
                <p className="text-sm text-[#64748b] dark:text-[#94a3b8] max-w-md">
                  {emptyHint}
                </p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#f8fafc] dark:bg-[#0f1320] text-[#64748b] dark:text-[#94a3b8]">
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={`text-left px-4 py-3 font-medium ${col.className ?? ""}`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr
                      key={(row.id as string | number) ?? idx}
                      className="border-t border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc]/60 dark:hover:bg-[#1f2436]/40"
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-3 text-[#0f172a] dark:text-slate-200 ${col.className ?? ""}`}
                        >
                          {col.render
                            ? col.render(row)
                            : row[col.key] != null
                              ? String(row[col.key])
                              : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/** Small KPI tile used inside `stats`. */
export function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
      <div className="text-xs text-[#64748b] dark:text-[#94a3b8] mb-1">
        {label}
      </div>
      <div className="text-xl font-semibold text-[#0f172a] dark:text-white">
        {value}
      </div>
      {hint && (
        <div className="text-xs text-[#94a3b8] dark:text-[#64748b] mt-1">
          {hint}
        </div>
      )}
    </div>
  );
}
