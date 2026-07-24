import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { Badge } from "@/components/ui/badge";
import {
  LinkIcon,
  PlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  KeyIcon,
  GlobeIcon,
  CheckCircle2Icon,
  XCircleIcon,
  AlertTriangleIcon,
  CopyIcon,
  SaveIcon,
  WifiIcon,
  RefreshCwIcon,
  PlayCircleIcon,
  PowerIcon,
  DatabaseIcon,
  ClockIcon,
  ShieldCheckIcon,
  Settings2Icon,
  CalendarIcon,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type JobStatus = {
  running: boolean;
  autoEnabled: boolean;
  schedule: string;
  scheduleHour: number;
  scheduleMinute: number;
  years: number[];
  stages: string[];
};

type ConcessionStage = { stage: string; count: number; withTin: number };

async function fetchConcessionStages(): Promise<ConcessionStage[]> {
  const res = await fetch(`${BASE}/api/laofida/concession-stages`, { credentials: "include" });
  if (!res.ok) return [];
  const data = (await res.json()) as { stages: ConcessionStage[] };
  return data.stages;
}

async function fetchLaofidaStatus() {
  const res = await fetch(`${BASE}/api/laofida/status`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch LaoFIDA status");
  return res.json() as Promise<{
    jobs: { taxPayInfo: JobStatus; smartTax: JobStatus };
    records: { companyInfo: number; filingInfo: number; smarttax: number };
    recentLogs: Array<{
      jobType: string;
      status: string;
      processedTins: number;
      totalTins: number;
      successCount: number;
      errorCount: number;
      startedAt: string;
      finishedAt: string | null;
    }>;
  }>;
}

const ALL_YEARS = [2021, 2022, 2023, 2024, 2025, 2026];
const MINUTE_OPTIONS = [0, 15, 30, 45];

function LaoFidaSyncPanel() {
  const { toast } = useToast();
  const qc = useQueryClient();

  // Which job has settings panel open
  const [expandedSettings, setExpandedSettings] = useState<
    null | "tax-pay-info" | "smarttax"
  >(null);

  // Draft settings state per job
  const [draftHour, setDraftHour] = useState<Record<string, number>>({
    "tax-pay-info": 2,
    smarttax: 3,
  });
  const [draftMinute, setDraftMinute] = useState<Record<string, number>>({
    "tax-pay-info": 0,
    smarttax: 0,
  });
  const [draftYears, setDraftYears] = useState<Record<string, number[]>>({
    "tax-pay-info": [2024, 2025, 2026],
    smarttax: [2024, 2025, 2026],
  });
  const [draftStages, setDraftStages] = useState<Record<string, string[]>>({
    "tax-pay-info": [],
    smarttax: [],
  });

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["laofida-status"],
    queryFn: fetchLaofidaStatus,
    refetchInterval: 8000,
  });

  const { data: availableStages = [] } = useQuery({
    queryKey: ["laofida-concession-stages"],
    queryFn: fetchConcessionStages,
    staleTime: 5 * 60 * 1000,
  });

  // Sync draft state from server when data loads (but don't override if user is editing)
  useEffect(() => {
    if (!data) return;
    if (expandedSettings === null) {
      setDraftHour({
        "tax-pay-info": data.jobs.taxPayInfo.scheduleHour ?? 2,
        smarttax: data.jobs.smartTax.scheduleHour ?? 3,
      });
      setDraftMinute({
        "tax-pay-info": data.jobs.taxPayInfo.scheduleMinute ?? 0,
        smarttax: data.jobs.smartTax.scheduleMinute ?? 0,
      });
      setDraftYears({
        "tax-pay-info": data.jobs.taxPayInfo.years ?? [2024, 2025, 2026],
        smarttax: data.jobs.smartTax.years ?? [2024, 2025, 2026],
      });
      setDraftStages({
        "tax-pay-info": data.jobs.taxPayInfo.stages ?? [],
        smarttax: data.jobs.smartTax.stages ?? [],
      });
    }
  }, [data, expandedSettings]);

  const toggleAutoSync = useMutation({
    mutationFn: async ({ job, enabled }: { job: string; enabled: boolean }) => {
      const res = await fetch(`${BASE}/api/laofida/auto-sync`, { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job, enabled }),
      });
      if (!res.ok) throw new Error("Failed to toggle auto-sync");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["laofida-status"] }),
    onError: () => toast({ title: "ເກີດຂໍ້ຜິດພາດ", variant: "destructive" }),
  });

  const manualSync = useMutation({
    mutationFn: async (job: "tax-pay-info" | "smarttax") => {
      const res = await fetch(`${BASE}/api/laofida/sync/${job}`, { credentials: "include",
        method: "POST",
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      return d;
    },
    onSuccess: (_, job) => {
      toast({
        title: `ເລີ່ມດຶງຂໍ້ມູນ ${job} ແລ້ວ`,
        description: "ກຳລັງດຳເນີນໃນ background...",
      });
      setTimeout(
        () => qc.invalidateQueries({ queryKey: ["laofida-status"] }),
        2000,
      );
    },
    onError: (err: Error) =>
      toast({ title: err.message, variant: "destructive" }),
  });

  const saveSettings = useMutation({
    mutationFn: async ({ job }: { job: "tax-pay-info" | "smarttax" }) => {
      const res = await fetch(`${BASE}/api/laofida/settings`, { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job,
          hour: draftHour[job],
          minute: draftMinute[job],
          years: draftYears[job],
          stages: draftStages[job],
        }),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      return res.json();
    },
    onSuccess: (_, { job }) => {
      toast({
        variant: "success",
        title: "ບັນທຶກສຳເລັດ",
        description: `ຕັ້ງຄ່າ ${job} ໄດ້ຮັບການອັບເດດແລ້ວ`,
      });
      setExpandedSettings(null);
      qc.invalidateQueries({ queryKey: ["laofida-status"] });
    },
    onError: () => toast({ title: "ບັນທຶກບໍ່ສຳເລັດ", variant: "destructive" }),
  });

  const toggleYear = (job: string, yr: number) => {
    setDraftYears((prev) => {
      const cur = prev[job] ?? [];
      const next = cur.includes(yr)
        ? cur.filter((y) => y !== yr)
        : [...cur, yr].sort((a, b) => a - b);
      return { ...prev, [job]: next.length === 0 ? cur : next };
    });
  };

  const toggleStage = (job: string, stage: string) => {
    setDraftStages((prev) => {
      const cur = prev[job] ?? [];
      const next = cur.includes(stage)
        ? cur.filter((s) => s !== stage)
        : [...cur, stage];
      return { ...prev, [job]: next };
    });
  };

  const jobs = data?.jobs;
  const records = data?.records;
  const recentLogs = data?.recentLogs ?? [];

  const getLastLog = (jobType: string) =>
    recentLogs.filter((l) => l.jobType === jobType)[0] ?? null;

  const fmtDate = (d: string | null) => {
    if (!d) return "—";
    return new Date(d).toLocaleString("lo-LA");
  };

  const jobCards = [
    {
      key: "tax-pay-info" as const,
      label: "Tax Pay Info",
      desc: "ຂໍ້ມູນອາກອນຕາມ TIN",
      schedule: jobs?.taxPayInfo.schedule ?? "ທຸກຄືນ 02:00",
      running: jobs?.taxPayInfo.running ?? false,
      autoEnabled: jobs?.taxPayInfo.autoEnabled ?? true,
      years: jobs?.taxPayInfo.years ?? [2024, 2025, 2026],
      stages: jobs?.taxPayInfo.stages ?? [],
      recordCount: records?.filingInfo ?? 0,
    },
    {
      key: "smarttax" as const,
      label: "SmartTax ພາສີ",
      desc: "ຂໍ້ມູນນຳເຂົ້າ/ສົ່ງອອກ",
      schedule: jobs?.smartTax.schedule ?? "ທຸກຄືນ 03:00",
      running: jobs?.smartTax.running ?? false,
      autoEnabled: jobs?.smartTax.autoEnabled ?? true,
      years: jobs?.smartTax.years ?? [2024, 2025, 2026],
      stages: jobs?.smartTax.stages ?? [],
      recordCount: records?.smarttax ?? 0,
    },
  ];

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#1e2235]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#eef2ff] flex items-center justify-center">
            <DatabaseIcon className="w-4 h-4 text-[#4f46e5]" />
          </div>
          <div>
            <p className="font-semibold text-[#1e293b] dark:text-white text-sm ">
              LaoFIDA Gateway — ຕັ້ງຄ່າ Sync
            </p>
            <p className="text-[11px] text-[#94a3b8] ">
              ຄວບຄຸມການດຶງຂໍ້ມູນ, ເວລາ ແລ້ວ ຂອບເຂດປີ
            </p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 text-xs text-[#64748b] hover:text-[#4f46e5] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 transition-colors"
        >
          <RefreshCwIcon
            className={`w-3 h-3 ${isFetching ? "animate-spin" : ""}`}
          />
          ໂຫຼດໃໝ່
        </button>
      </div>

      {/* Job cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
        {jobCards.map((job) => {
          const lastLog = getLastLog(job.key);
          const isSyncing =
            job.running ||
            (manualSync.isPending && manualSync.variables === job.key);
          const isTogglingThis =
            toggleAutoSync.isPending &&
            (toggleAutoSync.variables as any)?.job === job.key;
          const isSettingsOpen = expandedSettings === job.key;
          const isSavingThis =
            saveSettings.isPending &&
            (saveSettings.variables as any)?.job === job.key;

          return (
            <div
              key={job.key}
              className={`rounded-xl border ${job.autoEnabled ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#f5f3ff]/50" : "border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]"} dark:border-[#2d3348] dark:bg-[#1e2235] flex flex-col gap-0 transition-all overflow-hidden`}
            >
              <div className="p-4 flex flex-col gap-3">
                {/* Top row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${job.autoEnabled ? "bg-[#eef2ff]" : "bg-[#f1f5f9]"}`}
                    >
                      <DatabaseIcon
                        className={`w-4 h-4 ${job.autoEnabled ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-[#1e293b] dark:text-white text-sm">
                        {job.label}
                      </p>
                      <p className="text-[11px] text-[#94a3b8] ">{job.desc}</p>
                    </div>
                  </div>
                  {isSyncing ? (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] font-semibold animate-pulse">
                      <RefreshCwIcon className="w-2.5 h-2.5 animate-spin" />
                      ກຳລັງດຶງ...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#64748b]">
                      <ShieldCheckIcon className="w-2.5 h-2.5" />
                      ພ້ອມ
                    </span>
                  )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white dark:bg-[#0f111a] rounded-lg px-3 py-2">
                    <p className="text-[10px] text-[#94a3b8] ">ລາຍການທັງໝົດ</p>
                    <p className="text-base font-bold text-[#4f46e5]">
                      {isLoading ? "—" : job.recordCount.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-[#0f111a] rounded-lg px-3 py-2">
                    <p className="text-[10px] text-[#94a3b8] ">ດຶງລ່າສຸດ</p>
                    <p className="text-[11px] font-medium text-[#1e293b] dark:text-white truncate">
                      {isLoading ? "—" : fmtDate(lastLog?.startedAt ?? null)}
                    </p>
                  </div>
                </div>

                {/* Schedule + years + stages summary */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748b]">
                  <span className="inline-flex items-center gap-1">
                    <ClockIcon className="w-3 h-3 shrink-0" />
                    <span className="">{job.schedule}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    <CalendarIcon className="w-3 h-3 shrink-0" />
                    {job.years.map((y) => (
                      <span
                        key={y}
                        className="px-1.5 py-0.5 rounded bg-[#eef2ff] text-[#4f46e5] text-[10px] font-medium"
                      >
                        {y}
                      </span>
                    ))}
                  </span>
                  {job.stages.length > 0 && (
                    <span className="inline-flex items-center gap-1 flex-wrap">
                      <DatabaseIcon className="w-3 h-3 shrink-0 text-[#16a34a]" />
                      {job.stages.map((s) => (
                        <span
                          key={s}
                          className="px-1.5 py-0.5 rounded bg-[#dcfce7] text-[#16a34a] text-[10px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </span>
                  )}
                  {job.stages.length === 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#94a3b8]">
                      <DatabaseIcon className="w-3 h-3 shrink-0" />
                      ທຸກຂັ້ນຕອນ
                    </span>
                  )}
                </div>

                {/* Last sync result */}
                {lastLog && (
                  <div className="text-[11px] text-[#94a3b8] bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg px-3 py-2 ">
                    ສຳເລັດ {formatNumber(lastLog.successCount)}/{formatNumber(lastLog.totalTins)} ·{" "}
                    {lastLog.errorCount > 0 && (
                      <span className="text-[#ef4444]">
                        Error {formatNumber(lastLog.errorCount)} ·{" "}
                      </span>
                    )}
                    <span
                      className={
                        lastLog.status === "completed"
                          ? "text-[#16a34a]"
                          : lastLog.status === "running"
                            ? "text-[#d97706]"
                            : "text-[#ef4444]"
                      }
                    >
                      {lastLog.status === "completed"
                        ? "ສຳເລັດ"
                        : lastLog.status === "running"
                          ? "ກຳລັງດຳເນີນ"
                          : lastLog.status}
                    </span>
                  </div>
                )}

                {/* Controls row */}
                <div className="flex items-center gap-2 pt-1 border-t border-[#f1f5f9] dark:border-[#2d3348]">
                  {/* Auto-sync toggle */}
                  <button
                    disabled={isTogglingThis}
                    onClick={() =>
                      toggleAutoSync.mutate({
                        job: job.key,
                        enabled: !job.autoEnabled,
                      })
                    }
                    className={`flex items-center gap-2 flex-1 rounded-lg px-3 py-2 text-xs  transition-all border ${
                      job.autoEnabled
                        ? "bg-[#eef2ff] border-[#c7d2fe] dark:border-[#312e5f] text-[#4f46e5] hover:bg-[#e0e7ff]"
                        : "bg-[#f1f5f9] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#e2e8f0]"
                    }`}
                  >
                    <PowerIcon className="w-3.5 h-3.5" />
                    <span className="font-semibold">
                      {job.autoEnabled ? "ອັດຕະໂນມັດ: ເປີດ" : "ອັດຕະໂນມັດ: ປິດ"}
                    </span>
                    <div
                      className={`ml-auto w-8 h-4 rounded-full flex items-center px-0.5 transition-colors ${job.autoEnabled ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"}`}
                    >
                      <div
                        className={`w-3 h-3 bg-white dark:bg-[#1a1d2e] rounded-full transition-transform ${job.autoEnabled ? "translate-x-4" : "translate-x-0"}`}
                      />
                    </div>
                  </button>

                  {/* Settings toggle */}
                  <button
                    onClick={() =>
                      setExpandedSettings(isSettingsOpen ? null : job.key)
                    }
                    className={`h-9 w-9 flex items-center justify-center rounded-lg border transition-colors ${
                      isSettingsOpen
                        ? "bg-[#4f46e5] border-[#4f46e5] text-white"
                        : "bg-white dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:text-[#4f46e5] hover:border-[#c7d2fe] dark:border-[#312e5f]"
                    }`}
                  >
                    <Settings2Icon className="w-4 h-4" />
                  </button>

                  {/* Manual sync button */}
                  <Button
                    size="sm"
                    disabled={isSyncing}
                    onClick={() => manualSync.mutate(job.key)}
                    className="h-9 gap-1.5 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs  shrink-0"
                  >
                    <PlayCircleIcon
                      className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
                    />
                    ດຶງດ້ວຍຕົນເອງ
                  </Button>
                </div>
              </div>

              {/* Expandable settings panel */}
              {isSettingsOpen && (
                <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-4 flex flex-col gap-4">
                  <p className="text-xs font-semibold text-[#1e293b] dark:text-white  flex items-center gap-1.5">
                    <Settings2Icon className="w-3.5 h-3.5 text-[#4f46e5]" />
                    ຕັ້ງຄ່າການດຶງຂໍ້ມູນ
                  </p>

                  {/* Time picker */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium text-[#64748b]  flex items-center gap-1">
                      <ClockIcon className="w-3 h-3" />
                      ເວລາດຶງອັດຕະໂນມັດ
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-3 py-2 flex-1">
                        <ClockIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                        <select
                          value={draftHour[job.key]}
                          onChange={(e) =>
                            setDraftHour((prev) => ({
                              ...prev,
                              [job.key]: Number(e.target.value),
                            }))
                          }
                          className="bg-transparent text-sm font-medium text-[#1e293b] dark:text-white outline-none cursor-pointer"
                        >
                          {Array.from({ length: 24 }, (_, i) => (
                            <option key={i} value={i}>
                              {String(i).padStart(2, "0")}
                            </option>
                          ))}
                        </select>
                        <span className="text-[#94a3b8] font-medium">:</span>
                        <select
                          value={draftMinute[job.key]}
                          onChange={(e) =>
                            setDraftMinute((prev) => ({
                              ...prev,
                              [job.key]: Number(e.target.value),
                            }))
                          }
                          className="bg-transparent text-sm font-medium text-[#1e293b] dark:text-white outline-none cursor-pointer"
                        >
                          {MINUTE_OPTIONS.map((m) => (
                            <option key={m} value={m}>
                              {String(m).padStart(2, "0")}
                            </option>
                          ))}
                        </select>
                        <span className="text-[11px] text-[#94a3b8] ml-1">
                          ໂມງ
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Year selection */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium text-[#64748b]  flex items-center gap-1">
                      <CalendarIcon className="w-3 h-3" />
                      ເລືອກປີທີ່ຕ້ອງການດຶງ
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {ALL_YEARS.map((yr) => {
                        const selected = (draftYears[job.key] ?? []).includes(
                          yr,
                        );
                        return (
                          <button
                            key={yr}
                            onClick={() => toggleYear(job.key, yr)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                              selected
                                ? "bg-[#4f46e5] border-[#4f46e5] text-white"
                                : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#c7d2fe] dark:border-[#312e5f] hover:text-[#4f46e5]"
                            }`}
                          >
                            {yr}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-[#94a3b8] ">
                      ເລືອກໝາຍ {draftYears[job.key]?.length ?? 0} ປີ
                    </p>
                  </div>

                  {/* Stage / concession filter */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium text-[#64748b]  flex items-center gap-1">
                      <DatabaseIcon className="w-3 h-3" />
                      ຕົວກອງຂັ້ນຕອນສຳປະທານ
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {availableStages.map((s) => {
                        const selectedStages = draftStages[job.key] ?? [];
                        const isAll = selectedStages.length === 0;
                        const isSelected = selectedStages.includes(s.stage);
                        return (
                          <button
                            key={s.stage}
                            onClick={() => toggleStage(job.key, s.stage)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                              isSelected
                                ? "bg-[#16a34a] border-[#16a34a] text-white"
                                : isAll
                                  ? "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] opacity-60 hover:opacity-100 hover:border-[#86efac] hover:text-[#16a34a]"
                                  : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#86efac] hover:text-[#16a34a]"
                            }`}
                          >
                            <span>{s.stage}</span>
                            <span
                              className={`text-[10px] px-1 rounded ${isSelected ? "bg-white/20" : "bg-[#f1f5f9]"}`}
                            >
                              {formatNumber(s.withTin)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-[#94a3b8] ">
                      {(draftStages[job.key] ?? []).length === 0
                        ? "ດຶງທຸກຂັ້ນຕອນ (ບໍ່ filter)"
                        : `filter ສະເພາະ ${(draftStages[job.key] ?? []).join(", ")} — ${formatNumber(availableStages.filter((s) => (draftStages[job.key] ?? []).includes(s.stage)).reduce((a, s) => a + s.withTin, 0))} ບໍລິສັດ`}
                    </p>
                  </div>

                  {/* Save / Cancel */}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={isSavingThis}
                      onClick={() => saveSettings.mutate({ job: job.key })}
                      className="flex-1 h-9 gap-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs "
                    >
                      <SaveIcon className="w-3.5 h-3.5" />
                      {isSavingThis ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກການຕັ້ງຄ່າ"}
                    </Button>
                    <button
                      onClick={() => setExpandedSettings(null)}
                      className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] transition-colors "
                    >
                      ຍົກເລີກ
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const lb = {
  pageTitle: { lo: "ເຊື່ອມຕໍ່ລະບົບອື່ນໆ", en: "System Integration" },
  pageDesc: {
    lo: "ຈັດການການເຊື່ອມຕໍ່ API ກັບລະບົບພາຍນອກ",
    en: "Manage API connections to external systems",
  },
  addConn: { lo: "ເພີ່ມການເຊື່ອມຕໍ່", en: "Add Connection" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  col_no: { lo: "ລຳດັບ", en: "#" },
  col_name: { lo: "ຊື່ການເຊື່ອມຕໍ່", en: "Connection Name" },
  col_endpoint: { lo: "Endpoint URL", en: "Endpoint URL" },
  col_method: { lo: "Method", en: "Method" },
  col_authType: { lo: "ການພິສູດ", en: "Auth Type" },
  col_status: { lo: "ສະຖານະ", en: "Status" },
  col_actions: { lo: "ຈັດການ", en: "Actions" },
  status_active: { lo: "ໃຊ້ງານຢູ່", en: "Active" },
  status_inactive: { lo: "ປິດໃຊ້", en: "Inactive" },
  status_error: { lo: "ຜິດພາດ", en: "Error" },
  dlgAddTitle: {
    lo: "ເພີ່ມການເຊື່ອມຕໍ່ API ໃໝ່",
    en: "Add New API Connection",
  },
  dlgEditTitle: { lo: "ແກ້ໄຂການເຊື່ອມຕໍ່", en: "Edit Connection" },
  dlgViewTitle: { lo: "ລາຍລະອຽດການເຊື່ອມຕໍ່", en: "Connection Details" },
  fldName: { lo: "ຊື່ການເຊື່ອມຕໍ່ *", en: "Connection Name *" },
  fldNamePh: {
    lo: "ເຊັ່ນ: ລະບົບພາສີ NSWo, ລາວ-NET...",
    en: "e.g. NSWo Customs, Lao-NET...",
  },
  fldEndpoint: { lo: "Endpoint URL *", en: "Endpoint URL *" },
  fldEndpointPh: {
    lo: "https://api.example.com/v1",
    en: "https://api.example.com/v1",
  },
  fldApiKey: { lo: "API Key", en: "API Key" },
  fldApiKeyPh: { lo: "ໃສ່ API Key ຖ້າຈຳເປັນ", en: "Enter API Key if required" },
  fldMethod: { lo: "HTTP Method", en: "HTTP Method" },
  fldAuthType: { lo: "ປະເພດການພິສູດ", en: "Authentication Type" },
  fldDescription: { lo: "ຄຳອະທິບາຍ", en: "Description" },
  fldDescPh: {
    lo: "ອະທິບາຍຈຸດປະສົງຂອງການເຊື່ອມຕໍ່ນີ້...",
    en: "Describe the purpose of this connection...",
  },
  fldStatus: { lo: "ສະຖານະ", en: "Status" },
  fldTimeout: { lo: "Timeout (ວິນາທີ)", en: "Timeout (seconds)" },
  fldHeaders: { lo: "Headers (JSON)", en: "Headers (JSON)" },
  fldHeadersPh: {
    lo: '{"Content-Type": "application/json"}',
    en: '{"Content-Type": "application/json"}',
  },
  btnSave: { lo: "ບັນທຶກ", en: "Save" },
  btnCancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  btnDelete: { lo: "ລຶບ", en: "Delete" },
  btnEdit: { lo: "ແກ້ໄຂ", en: "Edit" },
  btnView: { lo: "ເບິ່ງ", en: "View" },
  btnCopy: { lo: "ສຳເນົາ", en: "Copy" },
  confirmDelete: {
    lo: "ທ່ານແນ່ໃຈບໍ່ວ່າຈະລຶບການເຊື່ອມຕໍ່ນີ້?",
    en: "Are you sure you want to delete this connection?",
  },
  toastAdded: {
    lo: "ເພີ່ມການເຊື່ອມຕໍ່ສຳເລັດ",
    en: "Connection added successfully",
  },
  toastUpdated: {
    lo: "ອັບເດດການເຊື່ອມຕໍ່ສຳເລັດ",
    en: "Connection updated successfully",
  },
  toastDeleted: {
    lo: "ລຶບການເຊື່ອມຕໍ່ສຳເລັດ",
    en: "Connection deleted successfully",
  },
  toastCopied: { lo: "ສຳເນົາ API Key ແລ້ວ", en: "API Key copied" },
  showX: { lo: "ສະແດງ", en: "Showing" },
  ofX: { lo: "ຈາກ", en: "of" },
  items: { lo: "ລາຍການ", en: "items" },
  noData: { lo: "ຍັງບໍ່ມີການເຊື່ອມຕໍ່", en: "No connections yet" },
  required: {
    lo: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນ",
    en: "Please fill in required fields",
  },
  totalConn: { lo: "ທັງໝົດ", en: "Total" },
  activeConn: { lo: "ໃຊ້ງານ", en: "Active" },
  errorConn: { lo: "ຜິດພາດ", en: "Error" },
};

const t = (e: { lo: string; en: string }, lang: "lo" | "en") => e[lang];

const STORAGE_KEY = "mts_system_integrations";
const PAGE_SIZE = 8;

interface ApiConnection {
  id: string;
  name: string;
  endpoint: string;
  apiKey: string;
  method: string;
  authType: string;
  status: "active" | "inactive" | "error";
  description: string;
  timeout: number;
  headers: string;
  createdAt: string;
}

const defaultForm: Omit<ApiConnection, "id" | "createdAt"> = {
  name: "",
  endpoint: "",
  apiKey: "",
  method: "POST",
  authType: "API Key",
  status: "active",
  description: "",
  timeout: 30,
  headers: '{"Content-Type": "application/json"}',
};

const DEFAULT_CONNECTIONS: ApiConnection[] = [
  {
    id: "conn_bcel_exchange_rate",
    name: "BCEL - ອັດຕາແລກປ່ຽນ",
    endpoint: "https://www.bcel.com.la/bcel/home.html",
    apiKey: "",
    method: "GET",
    authType: "None",
    status: "active",
    description:
      "ດຶງ ຂໍ້ ມູນ ອັດຕາ ແລກ ປ່ຽນ USD/LAK ແບບ Realtime ຈາກ ທະນາຄານ ການ ຄ້າ ຕ່າງ ປະ ເທດ ລາວ (BCEL). ຂໍ້ ມູນ cache ທຸກ 15 ນາ ທີ.",
    timeout: 10,
    headers: '{"User-Agent": "Mozilla/5.0 (compatible; MTS/1.0)"}',
    createdAt: new Date().toISOString(),
  },
  {
    id: "conn_laofida_tax",
    name: "LaoFIDA - ຂໍ້ ມູນ ອາກອນ",
    endpoint:
      "http://202.137.155.37:38182/aidc/laofida/tax-pay-info-using-tin-per-year",
    apiKey: "",
    method: "POST",
    authType: "Bearer Token",
    status: "active",
    description:
      "ດຶງ ຂໍ້ ມູນ ການ ຊຳ ລະ ອາກອນ ຕາມ TIN ແລະ ປີ (2024-2026) ຈາກ ລະ ບົບ LaoFIDA Gateway. ທຳ ງານ ທຸກ ວັນ 02:00 AM.",
    timeout: 15,
    headers: '{"Content-Type": "application/json"}',
    createdAt: new Date().toISOString(),
  },
  {
    id: "conn_laofida_smarttax",
    name: "LaoFIDA - SmartTax ພາສີ",
    endpoint: "http://202.137.155.37:38182/aidc/laofida/smarttax",
    apiKey: "",
    method: "POST",
    authType: "Bearer Token",
    status: "active",
    description:
      "ດຶງ ຂໍ້ ມູນ ພາສີ ນຳ ເຂົ້າ/ສົ່ງ ອອກ (IM/EX) ຈາກ SmartTax ຕາມ TIN. ທຳ ງານ ທຸກ ວັນ 03:00 AM.",
    timeout: 15,
    headers: '{"Content-Type": "application/json"}',
    createdAt: new Date().toISOString(),
  },
];

function loadConnections(): ApiConnection[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY); // allowed: usePreference fast-paint cache (system integration configs — no API yet)
    if (raw) {
      const saved: ApiConnection[] = JSON.parse(raw);
      // Merge default connections if not already present
      const ids = new Set(saved.map((c) => c.id));
      const missing = DEFAULT_CONNECTIONS.filter((d) => !ids.has(d.id));
      if (missing.length > 0) {
        const merged = [...missing, ...saved];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); // allowed: usePreference fast-paint cache
        return merged;
      }
      return saved;
    }
  } catch (err) { console.warn("[Ignored Error]", err); }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CONNECTIONS)); // allowed: usePreference fast-paint cache
  return DEFAULT_CONNECTIONS;
}

function saveConnections(conns: ApiConnection[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conns)); // allowed: usePreference fast-paint cache
}

function genId() {
  return "conn_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
}

const STATUS_COLORS = {
  active: "bg-[#dcfce7] text-[#16a34a]",
  inactive: "bg-[#f1f5f9] text-[#64748b]",
  error: "bg-[#fef2f2] text-[#ef4444]",
};

const STATUS_ICONS = {
  active: CheckCircle2Icon,
  inactive: XCircleIcon,
  error: AlertTriangleIcon,
};

export function SystemIntegrationPage() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const isAdmin = useMemo(() => getIsAdmin(), []);

  const [connections, setConnections] = useState<ApiConnection[]>(() =>
    loadConnections(),
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [showColDrop, setShowColDrop] = useState(false);
  const colDropRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (colDropRef.current && !colDropRef.current.contains(e.target as Node))
        setShowColDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const [colVis, setColVis] = useState({
    endpoint: true,
    method: true,
    authType: true,
    status: true,
  });

  const [dlg, setDlg] = useState<"none" | "add" | "edit" | "view" | "delete">(
    "none",
  );
  const [selected, setSelected] = useState<ApiConnection | null>(null);
  const [form, setForm] =
    useState<Omit<ApiConnection, "id" | "createdAt">>(defaultForm);
  const [formErr, setFormErr] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);

  const filtered = connections.filter(
    (c) =>
      normalizeSearchText(c.name).includes(normalizeSearchText(search)) ||
      normalizeSearchText(c.endpoint).includes(normalizeSearchText(search)) ||
      normalizeSearchText(c.description).includes(normalizeSearchText(search)),
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => {
    setForm(defaultForm);
    setFormErr("");
    setShowApiKey(false);
    setDlg("add");
  };

  const openEdit = (c: ApiConnection) => {
    setSelected(c);
    setForm({
      name: c.name,
      endpoint: c.endpoint,
      apiKey: c.apiKey,
      method: c.method,
      authType: c.authType,
      status: c.status,
      description: c.description,
      timeout: c.timeout,
      headers: c.headers,
    });
    setFormErr("");
    setShowApiKey(false);
    setDlg("edit");
  };

  const openView = (c: ApiConnection) => {
    setSelected(c);
    setShowApiKey(false);
    setDlg("view");
  };

  const openDelete = (c: ApiConnection) => {
    setSelected(c);
    setDlg("delete");
  };

  const closeDlg = () => {
    setDlg("none");
    setSelected(null);
    setFormErr("");
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.endpoint.trim()) {
      setFormErr(t(lb.required, language));
      return;
    }
    if (dlg === "add") {
      const newConn: ApiConnection = {
        ...form,
        id: genId(),
        createdAt: new Date().toLocaleDateString("lo-LA"),
      };
      const updated = [newConn, ...connections];
      setConnections(updated);
      saveConnections(updated);
      toast({ variant: "success", title: t(lb.toastAdded, language) });
    } else if (dlg === "edit" && selected) {
      const updated = connections.map((c) =>
        c.id === selected.id ? { ...c, ...form } : c,
      );
      setConnections(updated);
      saveConnections(updated);
      toast({ variant: "success", title: t(lb.toastUpdated, language) });
    }
    closeDlg();
  };

  const handleDelete = () => {
    if (!selected) return;
    const updated = connections.filter((c) => c.id !== selected.id);
    setConnections(updated);
    saveConnections(updated);
    toast({ variant: "error", title: t(lb.toastDeleted, language) });
    closeDlg();
  };

  const copyApiKey = (key: string) => {
    navigator.clipboard.writeText(key).catch((err) => console.error("Failed to copy", err));
    toast({ title: t(lb.toastCopied, language) });
  };

  const totalCount = connections.length;
  const activeCount = connections.filter((c) => c.status === "active").length;
  const errorCount = connections.filter((c) => c.status === "error").length;

  const startIdx = (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(page * PAGE_SIZE, filtered.length);

  return (
    <div className="flex flex-col gap-5 p-5 pt-[72px] min-h-screen bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <LinkIcon className="w-5 h-5 text-[#4f46e5]" />
          <h1 className="font-bold text-[#1e293b] dark:text-white text-xl ">
            {t(lb.pageTitle, language)}
          </h1>
        </div>
        <p className="text-sm text-[#64748b] dark:text-[#94a3b8] ">
          {t(lb.pageDesc, language)}
        </p>
      </div>

      {/* LaoFIDA sync control panel */}
      <LaoFidaSyncPanel />

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: t(lb.totalConn, language),
            value: totalCount,
            color: "text-[#4f46e5]",
            bg: "bg-[#eef2ff]",
            icon: WifiIcon,
          },
          {
            label: t(lb.activeConn, language),
            value: activeCount,
            color: "text-[#16a34a]",
            bg: "bg-[#dcfce7]",
            icon: CheckCircle2Icon,
          },
          {
            label: t(lb.errorConn, language),
            value: errorCount,
            color: "text-[#ef4444]",
            bg: "bg-[#fef2f2]",
            icon: AlertTriangleIcon,
          },
        ].map((w, i) => (
          <div
            key={i}
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4 flex items-center gap-3"
          >
            <div
              className={`w-10 h-10 ${w.bg} rounded-xl flex items-center justify-center`}
            >
              <w.icon className={`w-5 h-5 ${w.color}`} />
            </div>
            <div>
              <p className={`text-2xl font-bold ${w.color}`}>{w.value}</p>
              <p className="text-xs text-[#64748b] ">{w.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table container */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex-wrap">
          <div className="flex items-center gap-2">
            <LinkIcon className="w-4 h-4 text-[#4f46e5]" />
            <span className="font-semibold text-[#1e293b] dark:text-white text-sm ">
              {t(lb.pageTitle, language)}
            </span>
            <span className="text-xs text-[#94a3b8] bg-[#f1f5f9] dark:bg-[#2d3348] px-2 py-0.5 rounded-full">
              {filtered.length}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
              <input
                className="pl-8 pr-3 h-8 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] w-52 "
                placeholder={t(lb.search, language)}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="relative" ref={colDropRef}>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] text-xs"
                onClick={() => setShowColDrop((p) => !p)}
              >
                <SlidersHorizontalIcon className="w-3.5 h-3.5" />
                <span className="">ຖັນ</span>
              </Button>
              {showColDrop && (
                <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(["endpoint", "method", "authType", "status"] as const).map(
                    (key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVis((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              endpoint: "Endpoint",
                              method: "Method",
                              authType: "ການພິສູດ",
                              status: "ສະຖານະ",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVis[key] && (
                            <span className="text-white text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
            <Button
              size="sm"
              className="h-8 gap-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs "
              onClick={openAdd}
            >
              <PlusIcon className="w-3.5 h-3.5" />
              {t(lb.addConn, language)}
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs w-10">
                  {t(lb.col_no, language)}
                </th>
                <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs">
                  {t(lb.col_name, language)}
                </th>
                {colVis.endpoint && (
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs">
                    {t(lb.col_endpoint, language)}
                  </th>
                )}
                {colVis.method && (
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs">
                    {t(lb.col_method, language)}
                  </th>
                )}
                {colVis.authType && (
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs">
                    {t(lb.col_authType, language)}
                  </th>
                )}
                {colVis.status && (
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs">
                    {t(lb.col_status, language)}
                  </th>
                )}
                <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold text-xs">
                  {t(lb.col_actions, language)}
                </th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#94a3b8] ">
                    <div className="flex flex-col items-center gap-3">
                      <LinkIcon className="w-10 h-10 text-[#cbd5e1]" />
                      <p>{t(lb.noData, language)}</p>
                      <Button
                        size="sm"
                        className="bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs rounded-lg "
                        onClick={openAdd}
                      >
                        <PlusIcon className="w-3.5 h-3.5 mr-1" />
                        {t(lb.addConn, language)}
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((c, i) => {
                  const StatusIcon = STATUS_ICONS[c.status];
                  return (
                    <tr
                      key={c.id}
                      className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    >
                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                        {(page - 1) * PAGE_SIZE + i + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#eef2ff] flex items-center justify-center">
                            <GlobeIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                          </div>
                          <div>
                            <p className="font-semibold text-[#1e293b] dark:text-white text-sm ">
                              {c.name}
                            </p>
                            {c.description && (
                              <p className="text-xs text-[#94a3b8] truncate max-w-[180px] ">
                                {c.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      {colVis.endpoint && (
                        <td className="py-2.5 px-3">
                          <span className="text-xs text-[#4f46e5] font-mono truncate block max-w-[200px]">
                            {c.endpoint}
                          </span>
                        </td>
                      )}
                      {colVis.method && (
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${c.method === "GET" ? "bg-[#dcfce7] text-[#16a34a]" : c.method === "POST" ? "bg-[#eef2ff] text-[#4f46e5]" : c.method === "PUT" ? "bg-[#fef9c3] text-[#ca8a04]" : "bg-[#fef2f2] text-[#ef4444]"}`}
                          >
                            {c.method}
                          </span>
                        </td>
                      )}
                      {colVis.authType && (
                        <td className="py-2.5 px-3 text-xs text-[#64748b] ">
                          {c.authType}
                        </td>
                      )}
                      {colVis.status && (
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full  ${STATUS_COLORS[c.status]}`}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {
                              {
                                active: t(lb.status_active, language),
                                inactive: t(lb.status_inactive, language),
                                error: t(lb.status_error, language),
                              }[c.status]
                            }
                          </span>
                        </td>
                      )}
                      <td className="py-2 px-3">
                        <div className="flex items-center justify-center">
                          <RowActionsMenu
                            onView={() => openView(c)}
                            onEdit={() => openEdit(c)}
                            onDelete={() => {
                              const updated = connections.filter(
                                (x) => x.id !== c.id,
                              );
                              setConnections(updated);
                              saveConnections(updated);
                              toast({ variant: "error", title: t(lb.toastDeleted, language) });
                            }}
                            isAdmin={isAdmin}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex-wrap gap-2">
          <span className="text-xs text-[#94a3b8] ">
            {filtered.length > 0
              ? `${t(lb.showX, language)} ${startIdx}–${endIdx} ${t(lb.ofX, language)} ${filtered.length} ${t(lb.items, language)}`
              : `0 ${t(lb.items, language)}`}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeftIcon className="w-4 h-4" />
            </Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <Button
                key={pg}
                variant={pg === page ? "default" : "outline"}
                size="icon"
                className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white border-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                onClick={() => setPage(pg)}
              >
                {pg}
              </Button>
            ))}
            <Button
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
              disabled={page === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRightIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      {(dlg === "add" || dlg === "edit") && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-[#4f46e5]" />
                <h2 className="font-bold text-[#1e293b] dark:text-white text-base ">
                  {dlg === "add"
                    ? t(lb.dlgAddTitle, language)
                    : t(lb.dlgEditTitle, language)}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 rounded-lg text-[#64748b]"
                onClick={closeDlg}
              >
                <XIcon className="w-4 h-4" />
              </Button>
            </div>
            <div className="px-5 py-4 flex flex-col gap-3 max-h-[65vh] overflow-y-auto">
              {formErr && (
                <div className="bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3 py-2 text-xs text-[#ef4444] ">
                  {formErr}
                </div>
              )}
              {/* Connection Name */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                  {t(lb.fldName, language)}
                </label>
                <input
                  className="h-9 px-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                  placeholder={t(lb.fldNamePh, language)}
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>
              {/* Endpoint URL */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                  {t(lb.fldEndpoint, language)}
                </label>
                <input
                  className="h-9 px-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] font-mono"
                  placeholder={t(lb.fldEndpointPh, language)}
                  value={form.endpoint}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, endpoint: e.target.value }))
                  }
                />
              </div>
              {/* API Key */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                  {t(lb.fldApiKey, language)}
                </label>
                <div className="relative">
                  <KeyIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
                  <input
                    type={showApiKey ? "text" : "password"}
                    className="w-full h-9 pl-8 pr-16 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] font-mono"
                    placeholder={t(lb.fldApiKeyPh, language)}
                    value={form.apiKey}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, apiKey: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#4f46e5] "
                    onClick={() => setShowApiKey((p) => !p)}
                  >
                    {showApiKey ? "ເຊື່ອງ" : "ສະແດງ"}
                  </button>
                </div>
              </div>
              {/* Method + Auth Type row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                    {t(lb.fldMethod, language)}
                  </label>
                  <select
                    className="h-9 px-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    value={form.method}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, method: e.target.value }))
                    }
                  >
                    {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                    {t(lb.fldAuthType, language)}
                  </label>
                  <select
                    className="h-9 px-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                    value={form.authType}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, authType: e.target.value }))
                    }
                  >
                    {[
                      "API Key",
                      "Bearer Token",
                      "Basic Auth",
                      "OAuth 2.0",
                      "No Auth",
                    ].map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {/* Status + Timeout row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                    {t(lb.fldStatus, language)}
                  </label>
                  <select
                    className="h-9 px-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as any }))
                    }
                  >
                    <option value="active">
                      {t(lb.status_active, language)}
                    </option>
                    <option value="inactive">
                      {t(lb.status_inactive, language)}
                    </option>
                    <option value="error">
                      {t(lb.status_error, language)}
                    </option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                    {t(lb.fldTimeout, language)}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    className="h-9 px-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                    value={form.timeout}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        timeout: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>
              {/* Headers */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                  {t(lb.fldHeaders, language)}
                </label>
                <textarea
                  className="h-16 px-3 py-2 text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] font-mono resize-none"
                  placeholder={t(lb.fldHeadersPh, language)}
                  value={form.headers}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, headers: e.target.value }))
                  }
                />
              </div>
              {/* Description */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] ">
                  {t(lb.fldDescription, language)}
                </label>
                <textarea
                  className="h-16 px-3 py-2 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] resize-none "
                  placeholder={t(lb.fldDescPh, language)}
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <Button
                variant="outline"
                className="h-8 px-4 text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348] "
                onClick={closeDlg}
              >
                {t(lb.btnCancel, language)}
              </Button>
              <Button
                className="h-8 px-4 text-sm rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white  gap-1.5"
                onClick={handleSave}
              >
                <SaveIcon className="w-3.5 h-3.5" />
                {t(lb.btnSave, language)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View Dialog */}
      {dlg === "view" && selected && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-2">
                <EyeIcon className="w-4 h-4 text-[#4f46e5]" />
                <h2 className="font-bold text-[#1e293b] dark:text-white text-base ">
                  {t(lb.dlgViewTitle, language)}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 rounded-lg text-[#64748b]"
                onClick={closeDlg}
              >
                <XIcon className="w-4 h-4" />
              </Button>
            </div>
            <div className="px-5 py-4 flex flex-col gap-3">
              {[
                { label: t(lb.col_name, language), value: selected.name },
                {
                  label: t(lb.col_endpoint, language),
                  value: selected.endpoint,
                  mono: true,
                },
                {
                  label: t(lb.col_method, language),
                  value: selected.method,
                  mono: true,
                },
                {
                  label: t(lb.col_authType, language),
                  value: selected.authType,
                },
                {
                  label: t(lb.fldTimeout, language),
                  value: `${selected.timeout}s`,
                },
                {
                  label: t(lb.fldDescription, language),
                  value: selected.description || "—",
                },
              ].map((row, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 py-2 border-b border-[#f1f5f9] dark:border-[#2d3348] last:border-0"
                >
                  <span className="text-xs text-[#64748b] w-32 shrink-0 ">
                    {row.label}
                  </span>
                  <span
                    className={`text-sm text-[#1e293b] dark:text-white break-all  ${row.mono ? "font-mono" : ""}`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
              {/* API Key row with show/copy */}
              <div className="flex items-center gap-3 py-2 border-b border-[#f1f5f9] dark:border-[#2d3348]">
                <span className="text-xs text-[#64748b] w-32 shrink-0">
                  API Key
                </span>
                <div className="flex items-center gap-2 flex-1">
                  <span className="text-sm font-mono text-[#1e293b] dark:text-white">
                    {showApiKey
                      ? selected.apiKey || "—"
                      : selected.apiKey
                        ? "••••••••••••••••"
                        : "—"}
                  </span>
                  {selected.apiKey && (
                    <>
                      <button
                        className="text-xs text-[#4f46e5] "
                        onClick={() => setShowApiKey((p) => !p)}
                      >
                        {showApiKey ? "ເຊື່ອງ" : "ສະແດງ"}
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-6 rounded text-[#64748b]"
                        onClick={() => copyApiKey(selected.apiKey)}
                      >
                        <CopyIcon className="w-3 h-3" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {/* Status */}
              <div className="flex items-center gap-3 py-2">
                <span className="text-xs text-[#64748b] w-32 shrink-0 ">
                  {t(lb.col_status, language)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full  ${STATUS_COLORS[selected.status]}`}
                >
                  {(() => {
                    const Icon = STATUS_ICONS[selected.status];
                    return <Icon className="w-3 h-3" />;
                  })()}
                  {
                    {
                      active: t(lb.status_active, language),
                      inactive: t(lb.status_inactive, language),
                      error: t(lb.status_error, language),
                    }[selected.status]
                  }
                </span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <Button
                variant="outline"
                className="h-8 px-4 text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348] "
                onClick={closeDlg}
              >
                {t(lb.btnCancel, language)}
              </Button>
              <Button
                className="h-8 px-4 text-sm rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white  gap-1.5"
                onClick={() => {
                  closeDlg();
                  openEdit(selected);
                }}
              >
                <PencilIcon className="w-3.5 h-3.5" />
                {t(lb.btnEdit, language)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Dialog */}
      {dlg === "delete" && selected && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
            <div className="px-5 py-5 flex flex-col items-center gap-3 text-center">
              <div className="w-12 h-12 bg-[#fef2f2] rounded-full flex items-center justify-center">
                <Trash2Icon className="w-6 h-6 text-[#ef4444]" />
              </div>
              <h2 className="font-bold text-[#1e293b] dark:text-white text-base ">
                {t(lb.btnDelete, language)}
              </h2>
              <p className="text-sm text-[#64748b] ">
                {t(lb.confirmDelete, language)}
              </p>
              <p className="text-sm font-semibold text-[#1e293b] dark:text-white ">
                "{selected.name}"
              </p>
            </div>
            <div className="flex items-center gap-2 px-5 pb-5">
              <Button
                variant="outline"
                className="flex-1 h-9 text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348] "
                onClick={closeDlg}
              >
                {t(lb.btnCancel, language)}
              </Button>
              <Button
                className="flex-1 h-9 text-sm rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-white "
                onClick={handleDelete}
              >
                {t(lb.btnDelete, language)}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
