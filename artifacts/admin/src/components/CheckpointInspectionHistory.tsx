import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  PauseCircleIcon,
  SearchIcon,
  XCircleIcon,
} from "lucide-react";
import {
  CHECKPOINT_INSPECTIONS_QUERY_KEY,
  evidenceUrl,
  fetchCheckpointInspections,
  type CheckpointInspection,
  type CheckpointInspectionFilters,
  type CheckpointInspectionResult,
} from "@/lib/checkpointInspections";
import { vehiclePlateTextClassName } from "@/lib/vehiclePlateText";
import { formatNumber } from "@/lib/utils";


type ResultFilter = CheckpointInspectionResult | "all";

const EMPTY_FILTERS: CheckpointInspectionFilters = { limit: 100, offset: 0 };

const RESULT_META: Record<
  CheckpointInspectionResult,
  { lo: string; en: string; cls: string; Icon: typeof CheckCircle2Icon }
> = {
  pass: {
    lo: "ຜ່ານ",
    en: "Pass",
    cls: "bg-[#dcfce7] text-[#15803d] dark:bg-[#0f3d22] dark:text-[#86efac]",
    Icon: CheckCircle2Icon,
  },
  fail: {
    lo: "ບໍ່ຜ່ານ",
    en: "Fail",
    cls: "bg-[#fee2e2] text-[#b91c1c] dark:bg-[#3f1d1d] dark:text-[#fca5a5]",
    Icon: XCircleIcon,
  },
  hold: {
    lo: "ລໍຖ້າ",
    en: "Hold",
    cls: "bg-[#fef9c3] text-[#a16207] dark:bg-[#3f2d05] dark:text-[#fcd34d]",
    Icon: PauseCircleIcon,
  },
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("lo-LA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function weightVariance(declared: string | null, actual: string | null) {
  const d = Number(declared);
  const a = Number(actual);
  if (!Number.isFinite(d) || !Number.isFinite(a) || d === 0) return null;
  return ((a - d) / d) * 100;
}

export function CheckpointInspectionHistory() {
  const { language } = useLanguage();
  const lo = language === "lo";

  const [draftCheckpoint, setDraftCheckpoint] = useState("");
  const [draftOfficer, setDraftOfficer] = useState("");
  const [draftResult, setDraftResult] = useState<ResultFilter>("all");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [applied, setApplied] = useState<CheckpointInspectionFilters>(EMPTY_FILTERS);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const { data, isLoading, error, isFetching } = useQuery({
    queryKey: [...CHECKPOINT_INSPECTIONS_QUERY_KEY, applied],
    queryFn: () => fetchCheckpointInspections(applied),
  });

  const inspections = data?.inspections ?? [];
  const total = data?.total ?? 0;

  const summary = useMemo(() => {
    const counts = { pass: 0, fail: 0, hold: 0 };
    for (const insp of inspections) {
      if (insp.result in counts) counts[insp.result] += 1;
    }
    return counts;
  }, [inspections]);

  const applyFilters = () => {
    setApplied({
      checkpointCode: draftCheckpoint.trim() || undefined,
      officer: draftOfficer.trim() || undefined,
      result: draftResult === "all" ? undefined : draftResult,
      startDate: draftStart || undefined,
      endDate: draftEnd || undefined,
      limit: 100,
      offset: 0,
    });
  };

  const resetFilters = () => {
    setDraftCheckpoint("");
    setDraftOfficer("");
    setDraftResult("all");
    setDraftStart("");
    setDraftEnd("");
    setApplied(EMPTY_FILTERS);
  };

  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isForbidden = error instanceof Error && /403|forbidden/i.test(error.message);

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden mb-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 p-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardListIcon className="size-4 text-[#4f46e5]" />
          <p className="text-sm font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
            {lo ? "ປະຫວັດການກວດຢູ່ດ່ານ" : "Checkpoint Inspection History"}
          </p>
          <span className="text-[10px] font-bold text-white bg-[#4f46e5] rounded-full px-2 py-0.5 tabular-nums">
            {formatNumber(total)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-[#15803d]">
            <CheckCircle2Icon className="size-3.5" /> {summary.pass}
          </span>
          <span className="inline-flex items-center gap-1 text-[#b91c1c]">
            <XCircleIcon className="size-3.5" /> {summary.fail}
          </span>
          <span className="inline-flex items-center gap-1 text-[#a16207]">
            <PauseCircleIcon className="size-3.5" /> {summary.hold}
          </span>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="px-4 py-3 flex items-end gap-3 flex-wrap border-b border-[#e2e8f0] dark:border-[#2d3348]">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#64748b]">
            {lo ? "ດ່ານ" : "Checkpoint"}
          </span>
          <Input
            value={draftCheckpoint}
            onChange={(e) => setDraftCheckpoint(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder="CP-SVK"
            className="h-9 w-[130px] text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#64748b]">
            {lo ? "ເຈົ້າໜ້າທີ່" : "Officer"}
          </span>
          <Input
            value={draftOfficer}
            onChange={(e) => setDraftOfficer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder={lo ? "ຊື່ ຫຼື ID" : "Name or ID"}
            className="h-9 w-[150px] text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#64748b]">
            {lo ? "ຜົນກວດ" : "Result"}
          </span>
          <Select value={draftResult} onValueChange={(v) => setDraftResult(v as ResultFilter)}>
            <SelectTrigger className="h-9 w-[130px] text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
              <span className="truncate">
                {draftResult === "all"
                  ? lo
                    ? "ທັງໝົດ"
                    : "All"
                  : lo
                    ? RESULT_META[draftResult].lo
                    : RESULT_META[draftResult].en}
              </span>
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="all">{lo ? "ທັງໝົດ" : "All"}</SelectItem>
              <SelectItem value="pass">{lo ? "ຜ່ານ" : "Pass"}</SelectItem>
              <SelectItem value="fail">{lo ? "ບໍ່ຜ່ານ" : "Fail"}</SelectItem>
              <SelectItem value="hold">{lo ? "ລໍຖ້າ" : "Hold"}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#64748b]">
            {lo ? "ຈາກວັນທີ" : "From"}
          </span>
          <Input
            type="date"
            value={draftStart}
            onChange={(e) => setDraftStart(e.target.value)}
            className="h-9 w-[150px] text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#64748b]">
            {lo ? "ຫາວັນທີ" : "To"}
          </span>
          <Input
            type="date"
            value={draftEnd}
            onChange={(e) => setDraftEnd(e.target.value)}
            className="h-9 w-[150px] text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
          />
        </label>
        <Button
          type="button"
          size="sm"
          onClick={applyFilters}
          className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs gap-1.5"
        >
          <SearchIcon className="size-3.5" />
          {lo ? "ຄົ້ນຫາ" : "Search"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={resetFilters}
          className="h-9 px-3 rounded-lg text-xs"
        >
          {lo ? "ລ້າງ" : "Reset"}
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-summary-ignore="true">
          <thead className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <tr>
              {[
                "",
                lo ? "ໃບ Manifest" : "Manifest",
                lo ? "ດ່ານ" : "Checkpoint",
                lo ? "ເຈົ້າໜ້າທີ່" : "Officer",
                lo ? "ຜົນກວດ" : "Result",
                lo ? "ທະບຽນ" : "Plate",
                lo ? "ນ້ຳໜັກ (ປະກາດ/ຈິງ)" : "Weight (decl/act)",
                lo ? "ວັນທີກວດ" : "Inspected",
              ].map((h, i) => (
                <th
                  key={i}
                  className="px-3 py-3 text-left text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider whitespace-nowrap font-['Noto_Sans_Lao','Inter',sans-serif]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-[#94a3b8]">
                  {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
                </td>
              </tr>
            ) : isForbidden ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-[#94a3b8]">
                  {lo
                    ? "ບໍ່ມີສິດເບິ່ງປະຫວັດການກວດ"
                    : "You do not have permission to view inspection history"}
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-red-600">
                  {error instanceof Error ? error.message : "Failed to load"}
                </td>
              </tr>
            ) : inspections.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                  {lo ? "ຍັງບໍ່ມີການກວດ" : "No inspections recorded"}
                </td>
              </tr>
            ) : (
              inspections.map((insp) => (
                <InspectionRow
                  key={insp.id}
                  insp={insp}
                  lo={lo}
                  expanded={expanded.has(insp.id)}
                  onToggle={() => toggleExpanded(insp.id)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
      {isFetching && !isLoading && (
        <div className="px-4 py-2 text-[11px] text-[#94a3b8] border-t border-[#e2e8f0] dark:border-[#2d3348]">
          {lo ? "ກຳລັງອັບເດດ..." : "Refreshing..."}
        </div>
      )}
    </div>
  );
}

function InspectionRow({
  insp,
  lo,
  expanded,
  onToggle,
}: {
  insp: CheckpointInspection;
  lo: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  const meta = RESULT_META[insp.result] ?? RESULT_META.hold;
  const failedItems = insp.items.filter((it) => it.result === "fail");
  const variance = weightVariance(insp.declared_weight, insp.actual_weight);
  const evidence = Array.isArray(insp.evidence) ? insp.evidence : [];

  return (
    <>
      <tr
        className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f111a] cursor-pointer"
        onClick={onToggle}
      >
        <td className="px-3 py-3 align-top">
          {expanded ? (
            <ChevronDownIcon className="size-4 text-[#94a3b8]" />
          ) : (
            <ChevronRightIcon className="size-4 text-[#94a3b8]" />
          )}
        </td>
        <td className="px-3 py-3 whitespace-nowrap align-top">
          <span className="font-mono text-[11px] font-bold text-[#4f46e5] dark:text-[#a5b4fc]">
            {insp.manifest_id}
          </span>
        </td>
        <td className="px-3 py-3 text-[12px] text-[#1e293b] dark:text-white align-top font-['Noto_Sans_Lao','Inter',sans-serif]">
          {insp.checkpoint_name || insp.checkpoint_code || "—"}
        </td>
        <td className="px-3 py-3 text-[12px] text-[#64748b] dark:text-[#94a3b8] align-top font-['Noto_Sans_Lao','Inter',sans-serif]">
          {insp.officer_name || "—"}
        </td>
        <td className="px-3 py-3 whitespace-nowrap align-top">
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold ${meta.cls} font-['Noto_Sans_Lao','Inter',sans-serif]`}
          >
            <meta.Icon className="size-3" />
            {lo ? meta.lo : meta.en}
          </span>
          {failedItems.length > 0 && (
            <span className="ml-1 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">
              {failedItems.length} {lo ? "ຂໍ້ຕົກ" : "failed"}
            </span>
          )}
        </td>
        <td
          className={`px-3 py-3 text-[12px] text-[#1e293b] dark:text-white align-top ${vehiclePlateTextClassName}`}
        >
          {insp.plate_seen || insp.plate_expected || "—"}
        </td>
        <td className="px-3 py-3 text-[12px] text-[#0f172a] dark:text-white tabular-nums align-top">
          {insp.declared_weight ?? "—"} / {insp.actual_weight ?? "—"}
          {variance != null && (
            <span
              className={`ml-1 text-[10px] font-semibold ${
                Math.abs(variance) > 3 ? "text-red-600" : "text-[#94a3b8]"
              }`}
            >
              ({variance > 0 ? "+" : ""}
              {variance.toFixed(1)}%)
            </span>
          )}
        </td>
        <td className="px-3 py-3 text-[11px] text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap align-top tabular-nums">
          {formatDateTime(insp.inspected_at)}
        </td>
      </tr>
      {expanded && (
        <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
          <td colSpan={8} className="px-6 py-4">
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Checklist items */}
              <div>
                <p className="text-xs font-bold text-[#1e293b] dark:text-white mb-2 font-['Noto_Sans_Lao','Inter',sans-serif]">
                  {lo ? "ລາຍການກວດ" : "Checklist items"}
                </p>
                <div className="space-y-1.5">
                  {insp.items.length === 0 ? (
                    <p className="text-xs text-[#94a3b8]">—</p>
                  ) : (
                    insp.items.map((it) => (
                      <div
                        key={it.id}
                        className={`flex items-start gap-2 rounded-md px-2 py-1.5 border ${
                          it.result === "fail"
                            ? "border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-950/20"
                            : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#16192a]"
                        }`}
                      >
                        {it.result === "fail" ? (
                          <XCircleIcon className="size-3.5 text-red-600 mt-0.5 shrink-0" />
                        ) : it.result === "pass" ? (
                          <CheckCircle2Icon className="size-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        ) : (
                          <span className="text-[10px] text-[#94a3b8] mt-0.5 shrink-0">
                            N/A
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-[12px] text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {it.label_lao || it.item_key}
                            {it.blocks_clearance_on_fail && (
                              <span className="ml-1 text-[10px] font-semibold text-red-600">
                                • {lo ? "ບລັອກ" : "blocking"}
                              </span>
                            )}
                          </p>
                          {it.notes && (
                            <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                              {it.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Notes + evidence */}
              <div>
                {insp.notes && (
                  <div className="mb-3">
                    <p className="text-xs font-bold text-[#1e293b] dark:text-white mb-1 font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo ? "ໝາຍເຫດ" : "Notes"}
                    </p>
                    <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] whitespace-pre-wrap">
                      {insp.notes}
                    </p>
                  </div>
                )}
                <p className="text-xs font-bold text-[#1e293b] dark:text-white mb-2 font-['Noto_Sans_Lao','Inter',sans-serif]">
                  {lo ? "ຫຼັກຖານ" : "Evidence"}
                </p>
                {evidence.length === 0 ? (
                  <p className="text-xs text-[#94a3b8]">
                    {lo ? "ບໍ່ມີຫຼັກຖານ" : "No evidence attached"}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {evidence.map((ev, i) => {
                      const url = evidenceUrl(ev);
                      if (!url) {
                        return (
                          <Badge key={i} variant="secondary" className="text-[10px]">
                            {typeof ev === "string" ? ev : JSON.stringify(ev)}
                          </Badge>
                        );
                      }
                      const isImage = /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(url);
                      return isImage ? (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="block"
                        >
                          <img
                            src={url}
                            alt={`evidence-${i + 1}`}
                            className="size-16 rounded-md object-cover border border-[#e2e8f0] dark:border-[#2d3348]"
                          />
                        </a>
                      ) : (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[11px] text-[#4f46e5] underline break-all"
                        >
                          {lo ? "ໄຟລ໌" : "File"} {i + 1}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default CheckpointInspectionHistory;
