import { usePaginatedQuery } from "@/hooks/usePaginatedQuery";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";

/**
 * Reference example for the new server-paginated list pattern.
 *
 * Migration recipe (apply to other list pages):
 *
 *   const { data, pagination, page, setPage, pageSize, setPageSize,
 *           search, setSearch, sort, order, setSort, setOrder,
 *           isLoading, isFetching } = usePaginatedQuery<Row>({
 *     endpoint: "/api/concession-projects",
 *     defaultPageSize: 20,
 *     defaultSort: "createdAt",
 *     defaultOrder: "desc",
 *     syncToUrl: true,
 *   });
 *
 *   <DataTable
 *     columns={columns}
 *     data={data}
 *     rowKey={(r) => r.id}
 *     total={pagination.total}
 *     page={page}
 *     pageSize={pageSize}
 *     onPageChange={setPage}
 *     onPageSizeChange={setPageSize}
 *     isLoading={isLoading}
 *     isFetching={isFetching}
 *     searchValue={search}
 *     onSearchChange={setSearch}
 *     sort={sort}
 *     order={order}
 *     onSortChange={(c, o) => { setSort(c); setOrder(o); }}
 *   />
 *
 * The backend endpoint must accept the standard pagination query params
 * (page, pageSize, search, sort, order) and respond with
 *   { status: "ok", data: [...], pagination: { ... } }.
 * See `mts-api-v3/src/lib/pagination.ts` for the server-side helper.
 */

type ConcessionProjectRow = {
  id: number;
  tin: string;
  companyName: string;
  province: string | null;
  mineralType: string | null;
  createdAt: string | null;
};

export function PaginationExamplePage() {
  const {
    data,
    pagination,
    page,
    setPage,
    pageSize,
    setPageSize,
    search,
    setSearch,
    sort,
    order,
    setSort,
    setOrder,
    isLoading,
    isFetching,
    isError,
    error,
  } = usePaginatedQuery<ConcessionProjectRow>({
    endpoint: "/api/concession-projects",
    defaultPageSize: 20,
    defaultSort: "createdAt",
    defaultOrder: "desc",
    syncToUrl: true,
  });

  const columns: ColumnDef<ConcessionProjectRow>[] = [
    {
      key: "tin",
      headerLo: "ລະຫັດ TIN",
      headerEn: "TIN",
      sortable: true,
    },
    {
      key: "companyName",
      headerLo: "ຊື່ບໍລິສັດ",
      headerEn: "Company",
      sortable: true,
    },
    {
      key: "province",
      headerLo: "ແຂວງ",
      headerEn: "Province",
      sortable: true,
      render: (r) => r.province ?? "—",
    },
    {
      key: "mineralType",
      headerLo: "ປະເພດແຮ່",
      headerEn: "Mineral type",
      render: (r) => r.mineralType ?? "—",
    },
    {
      key: "createdAt",
      headerLo: "ສ້າງ",
      headerEn: "Created",
      sortable: true,
      render: (r) =>
        r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—",
    },
  ];

  return (
    <div className="px-6 pb-6 pt-[80px] space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Pagination example</h1>
        <p className="text-sm text-gray-500">
          Server-paginated reference page (concession projects). Edit the
          search, change page size, click sortable headers — all roundtrip
          to the API. URL stays in sync.
        </p>
      </div>

      {isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {(error as Error)?.message ?? "Failed to load"}
        </div>
      )}

      <DataTable
        columns={columns}
        data={data}
        rowKey={(r) => r.id}
        total={pagination.total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        isLoading={isLoading}
        isFetching={isFetching}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ຄົ້ນຫາ TIN / ບໍລິສັດ / ແຂວງ…"
        sort={sort}
        order={order}
        onSortChange={(col, ord) => {
          setSort(col);
          setOrder(ord);
        }}
      />
    </div>
  );
}

export default PaginationExamplePage;
