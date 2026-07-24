import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheckIcon,
  ScanSearchIcon,
  DatabaseBackupIcon,
  MergeIcon,
  XCircleIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  Trash2Icon,
  RefreshCwIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FileTextIcon,
  InfoIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/utils";

const lang = localStorage.getItem("lang") || "lo"; // allowed: usePreference fast-paint cache — legacy lang key, same browser tab as useLanguage

interface CompanyRecord {
  id: number;
  nameLao: string;
  tin: string;
  province: string;
  email: string;
  phone: string;
  director: string;
  address: string;
  minerals: string;
  stage: string;
  licenseNo: string;
}

interface TinGroup {
  type: "tin";
  tin: string;
  pairKey: string;
  records: CompanyRecord[];
}

interface FuzzyGroup {
  type: "fuzzy";
  score: number;
  pairKey: string;
  records: CompanyRecord[];
}

interface ScanResult {
  totalCompanies: number;
  tinDuplicates: TinGroup[];
  fuzzyDuplicates: FuzzyGroup[];
  summary: {
    tinGroups: number;
    fuzzyMatches: number;
    totalAffected: number;
  };
}

interface MergeLog {
  at: string;
  action: string;
  keepId: number;
  deleteIds: number[];
  keeperName: string;
}

function FieldRow({ label, a, b }: { label: string; a: string; b: string }) {
  const diff = a !== b && (a || b);
  return (
    <tr className={diff ? "bg-amber-50 dark:bg-amber-950/30" : ""}>
      <td className="py-1 px-2 text-xs text-slate-500 dark:text-slate-400 font-medium w-28 align-top">
        {label}
      </td>
      <td className="py-1 px-2 text-xs text-slate-700 dark:text-slate-200 align-top">
        {a || <span className="text-slate-300 dark:text-slate-600 italic">—</span>}
      </td>
      <td className="py-1 px-2 text-xs text-slate-700 dark:text-slate-200 align-top">
        {b || <span className="text-slate-300 dark:text-slate-600 italic">—</span>}
      </td>
    </tr>
  );
}

function CompanyCompareCard({
  group,
  onMerge,
  onIgnore,
  isMerging,
  isIgnoring,
}: {
  group: TinGroup | FuzzyGroup;
  onMerge: (keepId: number, deleteIds: number[]) => void;
  onIgnore: (pairKey: string) => void;
  isMerging: boolean;
  isIgnoring: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [keepIdx, setKeepIdx] = useState(0);

  const isTin = group.type === "tin";
  const primaryRec = group.records[keepIdx];
  const deleteIds = group.records
    .filter((_, i) => i !== keepIdx)
    .map((r) => r.id);

  return (
    <div
      className={`rounded-xl border ${isTin ? "border-red-200 bg-red-50/30" : "border-amber-200 bg-amber-50/30"} overflow-hidden`}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-white/40 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isTin ? (
            <span className="flex-shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 uppercase tracking-wide">
              TIN ກົງ 100%
            </span>
          ) : (
            <span className="flex-shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 uppercase tracking-wide">
              ຄ້າຍຄືກັນ {(group as FuzzyGroup).score}%
            </span>
          )}
          <span className=" text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
            {group.records[0].nameLao}
          </span>
          <span className="text-slate-400 dark:text-slate-500 text-xs flex-shrink-0">
            {formatNumber(group.records.length)} ລາຍການ
          </span>
        </div>
        <div className="flex items-center gap-2 ml-2">
          {isTin && (
            <Button
              size="sm"
              disabled={isMerging || isIgnoring}
              onClick={(e) => {
                e.stopPropagation();
                onMerge(primaryRec.id, deleteIds);
              }}
              className="bg-red-600 hover:bg-red-700 text-white text-xs h-7 px-3 flex-shrink-0"
            >
              {isMerging ? (
                <RefreshCwIcon className="w-3 h-3 animate-spin mr-1" />
              ) : (
                <MergeIcon className="w-3 h-3 mr-1" />
              )}
              Merge &amp; ລົບ
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={isMerging || isIgnoring}
            onClick={(e) => {
              e.stopPropagation();
              onIgnore(group.pairKey);
            }}
            className="border-slate-300 text-slate-600 text-xs h-7 px-3 flex-shrink-0"
          >
            {isIgnoring ? (
              <RefreshCwIcon className="w-3 h-3 animate-spin mr-1" />
            ) : (
              <XCircleIcon className="w-3 h-3 mr-1" />
            )}
            ຂ້າມ
          </Button>
          {expanded ? (
            <ChevronUpIcon className="w-4 h-4 text-slate-400 flex-shrink-0" />
          ) : (
            <ChevronDownIcon className="w-4 h-4 text-slate-400 flex-shrink-0" />
          )}
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-white/5 p-4">
          {/* TIN info */}
          {isTin && (
            <div className="flex items-center gap-2 mb-3 text-xs text-slate-500 dark:text-slate-400">
              <InfoIcon className="w-3.5 h-3.5" />
              TIN:{" "}
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {group.tin}
              </span>
              <span className="text-slate-400 dark:text-slate-500">
                — ກົດ ຊື່ ເພື່ອ ເລືອກ Record ທີ່ຈະຮັກສາໄວ້
              </span>
            </div>
          )}

          {/* Record selector for TIN groups with 2+ records */}
          {isTin && group.records.length > 2 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {group.records.map((r, i) => (
                <button
                  key={r.id}
                  onClick={() => setKeepIdx(i)}
                  className={`text-xs px-3 py-1 rounded-full border transition-colors ${keepIdx === i ? "border-green-500 bg-green-50 text-green-700 font-semibold" : "border-slate-300 text-slate-500 hover:border-slate-400"}`}
                >
                  {keepIdx === i ? "✓ ຮັກສາ" : "ຮັກສາ?"} ID:{r.id}
                </button>
              ))}
            </div>
          )}

          {/* Comparison table (show first 2 for readability) */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <th className="text-left py-1.5 px-2 font-medium w-28">
                    Field
                  </th>
                  {group.records.slice(0, 2).map((r, i) => (
                    <th
                      key={r.id}
                      className="text-left py-1.5 px-2 font-medium"
                    >
                      <span
                        className={`inline-flex items-center gap-1 ${i === keepIdx ? "text-green-700" : "text-red-500"}`}
                      >
                        {i === keepIdx ? (
                          <CheckCircle2Icon className="w-3 h-3" />
                        ) : (
                          <Trash2Icon className="w-3 h-3" />
                        )}
                        ID:{r.id} {i === keepIdx ? "(ຮັກສາ)" : "(ລົບ)"}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <FieldRow
                  label="ຊື່ Lao"
                  a={group.records[0]?.nameLao}
                  b={group.records[1]?.nameLao}
                />
                <FieldRow
                  label="TIN"
                  a={group.records[0]?.tin}
                  b={group.records[1]?.tin}
                />
                <FieldRow
                  label="ແຂວງ"
                  a={group.records[0]?.province}
                  b={group.records[1]?.province}
                />
                <FieldRow
                  label="ຜູ້ອໍານວຍການ"
                  a={group.records[0]?.director}
                  b={group.records[1]?.director}
                />
                <FieldRow
                  label="ເບີໂທ"
                  a={group.records[0]?.phone}
                  b={group.records[1]?.phone}
                />
                <FieldRow
                  label="ອີເມວ"
                  a={group.records[0]?.email}
                  b={group.records[1]?.email}
                />
                <FieldRow
                  label="ທີ່ຢູ່"
                  a={group.records[0]?.address}
                  b={group.records[1]?.address}
                />
                <FieldRow
                  label="ແຮ່ທາດ"
                  a={group.records[0]?.minerals}
                  b={group.records[1]?.minerals}
                />
                <FieldRow
                  label="ໃບອະນຸຍາດ"
                  a={group.records[0]?.licenseNo}
                  b={group.records[1]?.licenseNo}
                />
                <FieldRow
                  label="Stage"
                  a={group.records[0]?.stage}
                  b={group.records[1]?.stage}
                />
              </tbody>
            </table>
          </div>

          {!isTin && (
            <div className="mt-3 flex justify-end">
              <Button
                size="sm"
                disabled={isMerging || isIgnoring}
                onClick={() => onMerge(primaryRec.id, deleteIds)}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-7 px-4"
              >
                {isMerging ? (
                  <RefreshCwIcon className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <MergeIcon className="w-3 h-3 mr-1" />
                )}
                Merge ລາຍການນີ້
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DeduplicationPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<"tin" | "fuzzy" | "log">("tin");
  const [mergingKey, setMergingKey] = useState<string | null>(null);
  const [ignoringKey, setIgnoringKey] = useState<string | null>(null);
  const [hasBacked, setHasBacked] = useState(false);

  const {
    data: scan,
    isLoading,
    refetch,
  } = useQuery<ScanResult>({
    queryKey: ["/api/dedup/scan"],
    retry: false,
  });

  const { data: mergeLog = [] } = useQuery<MergeLog[]>({
    queryKey: ["/api/dedup/log"],
  });

  const backupMut = useMutation({
    mutationFn: () => apiRequest("POST", "/api/dedup/backup"),
    onSuccess: (d: any) => {
      setHasBacked(true);
      toast({
        variant: "success",
        title: "Backup ສຳເລັດ",
        description: `ບັນທຶກ ${formatNumber(d.count)} ລາຍການ → backup_companies.json`,
      });
    },
    onError: () => toast({ title: "Backup ລົ້ມເຫລວ", variant: "destructive" }),
  });

  const mergeMut = useMutation({
    mutationFn: ({
      keepId,
      deleteIds,
    }: {
      keepId: number;
      deleteIds: number[];
    }) => apiRequest("POST", "/api/dedup/merge", { keepId, deleteIds }),
    onSuccess: (d: any) => {
      toast({
        variant: "success",
        title: "Merge ສຳເລັດ",
        description: d.message,
      });
      setMergingKey(null);
      qc.invalidateQueries({ queryKey: ["/api/dedup/scan"] });
      qc.invalidateQueries({ queryKey: ["/api/dedup/log"] });
      qc.invalidateQueries({ queryKey: ["/api/companies"] });
    },
    onError: (e: any) => {
      toast({
        title: "Merge ລົ້ມເຫລວ",
        description: e.message,
        variant: "destructive",
      });
      setMergingKey(null);
    },
  });

  const ignoreMut = useMutation({
    mutationFn: (pairKey: string) =>
      apiRequest("POST", "/api/dedup/ignore", { pairKey }),
    onSuccess: () => {
      setIgnoringKey(null);
      qc.invalidateQueries({ queryKey: ["/api/dedup/scan"] });
    },
    onError: () => setIgnoringKey(null),
  });

  const handleMerge = (
    pairKey: string,
    keepId: number,
    deleteIds: number[],
  ) => {
    if (!hasBacked) {
      toast({
        title: "ກະລຸນາ Backup ກ່ອນ",
        description: "ກົດ 'Backup ຂໍ້ມູນ' ກ່ອນທີ່ຈະລຶບ",
        variant: "destructive",
      });
      return;
    }
    setMergingKey(pairKey);
    mergeMut.mutate({ keepId, deleteIds });
  };

  const handleIgnore = (pairKey: string) => {
    setIgnoringKey(pairKey);
    ignoreMut.mutate(pairKey);
  };

  const tinCount = scan?.tinDuplicates?.length ?? 0;
  const fuzzyCount = scan?.fuzzyDuplicates?.length ?? 0;

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f111a]">
      {/* Sticky toolbar */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center flex-shrink-0">
              <ScanSearchIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className=" font-bold text-[#202020] dark:text-[#e2e8f0] text-lg leading-tight">
                Company Deduplication
              </h1>
              <p className=" text-xs text-slate-500 dark:text-slate-400">
                ທຳຄວາມສະອາດຂໍ້ມູນ ບໍລິສັດທີ່ຊ້ຳຊ້ອນ
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => backupMut.mutate()}
              disabled={backupMut.isPending}
              className={`border text-xs h-9 px-3 ${hasBacked ? "border-green-500 text-green-700 bg-green-50" : "border-slate-300"}`}
            >
              {backupMut.isPending ? (
                <RefreshCwIcon className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : hasBacked ? (
                <CheckCircle2Icon className="w-3.5 h-3.5 mr-1" />
              ) : (
                <DatabaseBackupIcon className="w-3.5 h-3.5 mr-1" />
              )}
              {hasBacked ? "Backed up ແລ້ວ" : "Backup ຂໍ້ມູນ"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading}
              className="border-slate-300 text-xs h-9 px-3"
            >
              <RefreshCwIcon
                className={`w-3.5 h-3.5 mr-1 ${isLoading ? "animate-spin" : ""}`}
              />
              Scan ໃໝ່
            </Button>
          </div>
        </div>

        {/* Summary KPI cards */}
        {scan && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-slate-200 dark:border-[#2d3348] px-4 py-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">ທັງໝົດ</div>
              <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                {formatNumber(scan.totalCompanies)}
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">ບໍລິສັດໃນ DB</div>
            </div>
            <div className="bg-red-50 rounded-xl border border-red-200 px-4 py-3">
              <div className="text-xs text-red-600 ">TIN ຊ້ຳ</div>
              <div className="text-2xl font-bold text-red-700">
                {formatNumber(scan.summary.tinGroups)}
              </div>
              <div className="text-[10px] text-red-400">ກຸ່ມ TIN ດຽວກັນ</div>
            </div>
            <div className="bg-amber-50 rounded-xl border border-amber-200 px-4 py-3">
              <div className="text-xs text-amber-600 ">ຊື່ຄ້າຍຄືກັນ</div>
              <div className="text-2xl font-bold text-amber-700">
                {formatNumber(scan.summary.fuzzyMatches)}
              </div>
              <div className="text-[10px] text-amber-400">ຄ້າຍ &gt;85%</div>
            </div>
            <div className="bg-indigo-50 rounded-xl border border-indigo-200 px-4 py-3">
              <div className="text-xs text-indigo-600 ">Log Merges</div>
              <div className="text-2xl font-bold text-indigo-700">
                {mergeLog.length}
              </div>
              <div className="text-[10px] text-indigo-400">
                ການ merge ທີ່ຜ່ານມາ
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 sm:px-6 pt-4 pb-12">
        {/* Safety notice */}
        {!hasBacked && (
          <div className="mb-4 flex items-start gap-3 p-4 rounded-xl border border-amber-200 bg-amber-50">
            <AlertTriangleIcon className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className=" text-sm text-amber-800">
              <strong>ກ່ອນ Merge:</strong> ກະລຸນາ ກົດ "Backup ຂໍ້ມູນ" ກ່ອນ —
              ລະບົບຈະ backup ທຸກ records ໄວ້ໃນ{" "}
              <code>backup_companies.json</code> ເພື່ອຄວາມປອດໄພ.
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-4 border-b border-slate-200 dark:border-[#2d3348]">
          {(
            [
              {
                key: "tin",
                label: `TIN ຊ້ຳ (${tinCount})`,
                icon: <ShieldCheckIcon className="w-4 h-4" />,
                color: "text-red-600 border-red-600",
              },
              {
                key: "fuzzy",
                label: `ຊື່ຄ້າຍຄືກັນ (${fuzzyCount})`,
                icon: <ScanSearchIcon className="w-4 h-4" />,
                color: "text-amber-600 border-amber-600",
              },
              {
                key: "log",
                label: `ປະຫວັດ Merge (${mergeLog.length})`,
                icon: <FileTextIcon className="w-4 h-4" />,
                color: "text-indigo-600 border-indigo-600",
              },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key as any)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm  font-medium border-b-2 transition-colors ${activeTab === t.key ? t.color : "text-slate-500 border-transparent hover:text-slate-700"}`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="flex flex-col items-center gap-3 py-16">
            <div className="w-10 h-10 border-3 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
            <p className=" text-slate-500">ກຳລັງ scan ຖານຂໍ້ມູນ...</p>
          </div>
        )}

        {/* TIN Duplicates tab */}
        {!isLoading && activeTab === "tin" && (
          <div className="flex flex-col gap-3">
            {tinCount === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16">
                <CheckCircle2Icon className="w-12 h-12 text-green-400" />
                <p className=" text-slate-500">ບໍ່ພົບ TIN ຊ້ຳ</p>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-500 ">
                  ພົບ <strong>{tinCount}</strong> ກຸ່ມ ທີ່ TIN ກົງກັນ — ຄລິກ
                  "Merge &amp; ລົບ" ເພື່ອ ລວມ ແລ້ວ ຮັກສາ 1 ລາຍການ.
                </p>
                {scan?.tinDuplicates.map((group) => (
                  <CompanyCompareCard
                    key={group.pairKey}
                    group={group}
                    isMerging={mergingKey === group.pairKey}
                    isIgnoring={ignoringKey === group.pairKey}
                    onMerge={(keepId, deleteIds) =>
                      handleMerge(group.pairKey, keepId, deleteIds)
                    }
                    onIgnore={handleIgnore}
                  />
                ))}
              </>
            )}
          </div>
        )}

        {/* Fuzzy Duplicates tab */}
        {!isLoading && activeTab === "fuzzy" && (
          <div className="flex flex-col gap-3">
            {fuzzyCount === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16">
                <CheckCircle2Icon className="w-12 h-12 text-green-400" />
                <p className=" text-slate-500">ບໍ່ພົບ ຊື່ຄ້າຍຄືກັນ</p>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-500 ">
                  ພົບ <strong>{formatNumber(fuzzyCount)}</strong> ຄູ່ ທີ່ຄ້າຍຄືກັນ &gt;85% —
                  ກວດສອບ ກ່ອນ Merge.
                </p>
                {scan?.fuzzyDuplicates.map((group) => (
                  <CompanyCompareCard
                    key={group.pairKey}
                    group={group}
                    isMerging={mergingKey === group.pairKey}
                    isIgnoring={ignoringKey === group.pairKey}
                    onMerge={(keepId, deleteIds) =>
                      handleMerge(group.pairKey, keepId, deleteIds)
                    }
                    onIgnore={handleIgnore}
                  />
                ))}
              </>
            )}
          </div>
        )}

        {/* Merge log tab */}
        {!isLoading && activeTab === "log" && (
          <div className="flex flex-col gap-2">
            {mergeLog.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16">
                <FileTextIcon className="w-12 h-12 text-slate-300" />
                <p className=" text-slate-400">ຍັງບໍ່ມີ Merge ໃດ</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-slate-200 dark:border-[#2d3348] overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-[#2d3348] text-slate-500 dark:text-slate-300">
                      <th className="text-left py-2.5 px-4 font-medium">
                        ເວລາ
                      </th>
                      <th className="text-left py-2.5 px-4 font-medium">
                        ຮັກສາ (ID)
                      </th>
                      <th className="text-left py-2.5 px-4 font-medium">
                        ລົບ (IDs)
                      </th>
                      <th className="text-left py-2.5 px-4 font-medium">
                        ຊື່ບໍລິສັດ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mergeLog.map((log, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:bg-[#0f111a] dark:hover:bg-slate-800/50">
                        <td className="py-2 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {new Date(log.at).toLocaleString("lo-LA")}
                        </td>
                        <td className="py-2 px-4">
                          <Badge
                            variant="outline"
                            className="border-green-300 text-green-700 bg-green-50 font-mono text-[10px]"
                          >
                            #{log.keepId}
                          </Badge>
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex flex-wrap gap-1">
                            {log.deleteIds.map((id) => (
                              <Badge
                                key={id}
                                variant="outline"
                                className="border-red-300 text-red-600 bg-red-50 font-mono text-[10px]"
                              >
                                #{id}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-4  text-slate-700 dark:text-slate-200 max-w-xs truncate">
                          {log.keeperName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
