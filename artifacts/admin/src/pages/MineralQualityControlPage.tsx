import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardListIcon,
  ClockIcon,
  EyeIcon,
  FlaskConicalIcon,
  RefreshCwIcon,
  SearchIcon,
  TimerIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { cn } from "@/lib/utils";

type Lang = "lo" | "en";

interface ReviewRow {
  id: string;
  companyId: number;
  concessionProjectId: number | null;
  lotNumber: string | null;
  mineralNormalized: string | null;
  unit: string | null;
  requestedQuantity: string | null;
  route: string | null;
  transportMode: string | null;
  destinationCountry: string | null;
  buyer: string | null;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  lockVersion: number;
  currentRevisionNo: number;
  submittedAt: string | null;
  createdAt: string;
}

interface ExecutionRow extends ReviewRow {
  appointment?: {
    id: string;
    scheduledStart: string | null;
    location: string | null;
    assignedOfficerUserId: number | null;
    status: string;
  };
}

type QueueRow = ReviewRow & {
  queueType: "review" | "execution";
  appointment?: ExecutionRow["appointment"];
};

const labels = {
  title: { lo: "ກວດຄຸນນະພາບແຮ່ທາດ", en: "Mineral Quality Control" },
  subtitle: {
    lo: "ຂັ້ນຕອນ 02 — ລາຍການຄຳຮ້ອງກວດຄຸນນະພາບ ແລະ ສະຖານະການດຳເນີນງານ",
    en: "Step 02 — quality inspection request queue and progress",
  },
  search: { lo: "ຄົ້ນຫາລັອດ, ບໍລິສັດ, ແຮ່, ເສັ້ນທາງ...", en: "Search lot, company, mineral, route..." },
  total: { lo: "ຄຳຮ້ອງທັງໝົດ", en: "Total requests" },
  pendingReview: { lo: "ລໍຖ້າຮັບຄຳຮ້ອງ", en: "Pending review" },
  waitingInspection: { lo: "ລໍຖ້າກວດ", en: "Waiting inspection" },
  inProgress: { lo: "ກຳລັງກວດ", en: "In progress" },
  requestTable: { lo: "ລາຍການຄຳຮ້ອງ", en: "Request queue" },
  companyLot: { lo: "ບໍລິສັດ / ລັອດ", en: "Company / Lot" },
  mineralQty: { lo: "ແຮ່ / ຈຳນວນ", en: "Mineral / Qty" },
  route: { lo: "ເສັ້ນທາງ", en: "Route" },
  destination: { lo: "ປາຍທາງ", en: "Destination" },
  submitted: { lo: "ສົ່ງເມື່ອ", en: "Submitted" },
  status: { lo: "ສະຖານະ", en: "Status" },
  action: { lo: "ຈັດການ", en: "Action" },
  detail: { lo: "ລາຍລະອຽດ", en: "Details" },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  empty: { lo: "ບໍ່ມີຄຳຮ້ອງໃນຄິວຕອນນີ້", en: "No quality requests in the queue" },
  loadFailed: { lo: "ໂຫຼດຄິວບໍ່ໄດ້", en: "Failed to load the queue" },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading..." },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  project: { lo: "ໂຄງການ", en: "Project" },
  unknownStatus: { lo: "ບໍ່ຮູ້ສະຖານະ", en: "Unknown status" },
};

const statusMeta: Record<string, { lo: string; en: string; cls: string }> = {
  pending_review: { lo: "ລໍຖ້າຮັບຄຳຮ້ອງ", en: "Pending review", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  waiting_inspection: { lo: "ລໍຖ້າກວດ", en: "Waiting inspection", cls: "bg-indigo-100 text-indigo-700 border-indigo-200" },
  inspection_in_progress: { lo: "ກຳລັງກວດ", en: "In progress", cls: "bg-violet-100 text-violet-700 border-violet-200" },
  completed: { lo: "ສຳເລັດ", en: "Completed", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  changes_requested: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Changes requested", cls: "bg-sky-100 text-sky-700 border-sky-200" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected", cls: "bg-red-100 text-red-700 border-red-200" },
};

function textFor(value: { lo: string; en: string }, lang: Lang): string {
  return value[lang];
}

function fmtQty(value: string | null, unit: string | null): string {
  if (value == null) return "—";
  const n = Number(value);
  const qty = Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : value;
  return unit ? `${qty} ${unit}` : qty;
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  return String(value).slice(0, 16).replace("T", " ");
}

function searchable(row: QueueRow): string {
  return [
    row.id,
    row.companyId,
    row.concessionProjectId,
    row.lotNumber,
    row.mineralNormalized,
    row.route,
    row.destinationCountry,
    row.buyer,
    row.requestStatus,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

async function safeFetchAllPages<T>(url: string): Promise<T[]> {
  try {
    return await fetchAllPages<T>(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("HTTP 401") || message.includes("HTTP 403")) return [];
    throw err;
  }
}

function mergeRows(reviewRows: ReviewRow[], executionRows: ExecutionRow[]): QueueRow[] {
  const rows = new Map<string, QueueRow>();
  for (const row of reviewRows) rows.set(row.id, { ...row, queueType: "review" });
  for (const row of executionRows) {
    rows.set(row.id, { ...row, queueType: "execution", appointment: row.appointment });
  }
  return Array.from(rows.values()).sort((a, b) => {
    const ta = Date.parse(a.submittedAt || a.createdAt || "") || 0;
    const tb = Date.parse(b.submittedAt || b.createdAt || "") || 0;
    return tb - ta;
  });
}

function StatusBadge({ status, lang }: { status: string; lang: Lang }) {
  const meta = statusMeta[status] ?? {
    lo: labels.unknownStatus.lo,
    en: labels.unknownStatus.en,
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <Badge variant="outline" className={cn("rounded-md border px-2 py-1 text-xs", meta.cls)}>
      {textFor(meta, lang)}
    </Badge>
  );
}

function StatCard({
  title,
  value,
  helper,
  icon: Icon,
  tone,
}: {
  title: string;
  value: number;
  helper: string;
  icon: typeof ClipboardListIcon;
  tone: string;
}) {
  return (
    <Card className="rounded-lg border border-slate-200 bg-white p-4 shadow-none dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">{title}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-white">{value.toLocaleString()}</p>
          <p className="mt-1 truncate text-xs text-slate-500">{helper}</p>
        </div>
        <div className={cn("rounded-md p-2", tone)}>
          <Icon className="size-5" />
        </div>
      </div>
    </Card>
  );
}

export function MineralQualityControlPage() {
  const [, setLocation] = useLocation();
  const lang: Lang = "lo";
  const [search, setSearch] = useState("");

  const allQ = useQuery({
    queryKey: ["/api/quality-inspection-requests", "overview"],
    queryFn: () => safeFetchAllPages<ReviewRow>("/api/quality-inspection-requests"),
    refetchOnWindowFocus: false,
  });
  const reviewQ = useQuery({
    queryKey: ["/api/quality-inspection-requests/inbox", "overview"],
    queryFn: () => safeFetchAllPages<ReviewRow>("/api/quality-inspection-requests/inbox"),
    refetchOnWindowFocus: false,
  });
  const executionQ = useQuery({
    queryKey: ["/api/quality-inspection-requests/execution-inbox", "overview"],
    queryFn: () => safeFetchAllPages<ExecutionRow>("/api/quality-inspection-requests/execution-inbox"),
    refetchOnWindowFocus: false,
  });

  const rows = useMemo(
    () => mergeRows(allQ.data?.length ? allQ.data : (reviewQ.data ?? []), executionQ.data ?? []),
    [allQ.data, reviewQ.data, executionQ.data],
  );
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => searchable(row).includes(q));
  }, [rows, search]);

  const pendingReview = rows.filter((row) => row.requestStatus === "pending_review").length;
  const waitingInspection = rows.filter((row) => row.requestStatus === "waiting_inspection").length;
  const inProgress = rows.filter((row) => row.requestStatus === "inspection_in_progress").length;
  const loading = allQ.isLoading || reviewQ.isLoading || executionQ.isLoading;
  const failed = (allQ.isError && rows.length === 0) || (reviewQ.isError && executionQ.isError);

  const refresh = () => {
    void allQ.refetch();
    void reviewQ.refetch();
    void executionQ.refetch();
  };

  return (
    <WorkflowAdminPageShell
      title={textFor(labels.title, lang)}
      subtitle={textFor(labels.subtitle, lang)}
      toolbar={
        <Button variant="outline" size="sm" className="h-9 gap-2 rounded-md" onClick={refresh}>
          <RefreshCwIcon className="size-4" />
          {textFor(labels.refresh, lang)}
        </Button>
      }
    >
      <div className="flex flex-col gap-4" data-testid="mineral-quality-control-overview">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="mineral-quality-control-stat-grid">
          <StatCard
            title={textFor(labels.total, lang)}
            value={rows.length}
            helper={textFor(labels.requestTable, lang)}
            icon={ClipboardListIcon}
            tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"
          />
          <StatCard
            title={textFor(labels.pendingReview, lang)}
            value={pendingReview}
            helper={textFor(labels.action, lang)}
            icon={ClockIcon}
            tone="bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300"
          />
          <StatCard
            title={textFor(labels.waitingInspection, lang)}
            value={waitingInspection}
            helper={textFor(labels.status, lang)}
            icon={TimerIcon}
            tone="bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-300"
          />
          <StatCard
            title={textFor(labels.inProgress, lang)}
            value={inProgress}
            helper={textFor(labels.status, lang)}
            icon={FlaskConicalIcon}
            tone="bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-300"
          />
        </div>

        <Card className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-none dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                {textFor(labels.requestTable, lang)}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {filteredRows.length.toLocaleString()} / {rows.length.toLocaleString()}
              </p>
            </div>
            <div className="relative w-full sm:max-w-sm">
              <SearchIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={textFor(labels.search, lang)}
                className="h-9 rounded-md pl-9"
              />
            </div>
          </div>

          <div className="overflow-x-auto" data-testid="mineral-quality-control-request-table">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-900">
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="px-4 py-3 text-left font-medium">{textFor(labels.companyLot, lang)}</th>
                  <th className="px-4 py-3 text-left font-medium">{textFor(labels.mineralQty, lang)}</th>
                  <th className="px-4 py-3 text-left font-medium">{textFor(labels.route, lang)}</th>
                  <th className="px-4 py-3 text-left font-medium">{textFor(labels.destination, lang)}</th>
                  <th className="px-4 py-3 text-left font-medium">{textFor(labels.submitted, lang)}</th>
                  <th className="px-4 py-3 text-left font-medium">{textFor(labels.status, lang)}</th>
                  <th className="sticky right-0 bg-slate-50 px-4 py-3 text-right font-medium shadow-[inset_1px_0_0_0_#e2e8f0] dark:bg-slate-900 dark:shadow-[inset_1px_0_0_0_#1e293b]">
                    {textFor(labels.action, lang)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                      {textFor(labels.loading, lang)}
                    </td>
                  </tr>
                )}
                {!loading && failed && rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-red-600">
                      {textFor(labels.loadFailed, lang)}
                    </td>
                  </tr>
                )}
                {!loading && !failed && filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                      {textFor(labels.empty, lang)}
                    </td>
                  </tr>
                )}
                {!loading &&
                  filteredRows.map((row) => (
                    <tr
                      key={row.id}
                      className="cursor-pointer border-b border-slate-100 transition-colors hover:bg-indigo-50/60 dark:border-slate-900 dark:hover:bg-indigo-950/30"
                      onClick={() => setLocation(`/mineral-quality-control/quality/${encodeURIComponent(row.id)}`)}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-950 dark:text-white">
                          {row.concessionProjectId != null
                            ? `${textFor(labels.project, lang)} #${row.concessionProjectId}`
                            : `${textFor(labels.company, lang)} #${row.companyId}`}
                        </div>
                        <div className="text-xs text-slate-500">{row.lotNumber || row.id}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900 dark:text-slate-100">{row.mineralNormalized || "—"}</div>
                        <div className="text-xs text-slate-500">{fmtQty(row.requestedQuantity, row.unit)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.route || "—"}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.destinationCountry || "—"}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{fmtDate(row.submittedAt || row.createdAt)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.requestStatus} lang={lang} />
                      </td>
                      <td className="sticky right-0 bg-white px-4 py-3 text-right shadow-[inset_1px_0_0_0_#e2e8f0] dark:bg-slate-950 dark:shadow-[inset_1px_0_0_0_#1e293b]">
                        <Button
                          size="sm"
                          className="h-8 gap-2 rounded-md"
                          onClick={(event) => {
                            event.stopPropagation();
                            setLocation(`/mineral-quality-control/quality/${encodeURIComponent(row.id)}`);
                          }}
                        >
                          <EyeIcon className="size-4" />
                          {textFor(labels.detail, lang)}
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </WorkflowAdminPageShell>
  );
}

export default MineralQualityControlPage;
