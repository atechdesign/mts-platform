import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  CalendarClockIcon,
  DownloadIcon,
  PrinterIcon,
  SearchIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import {
  formatMachineryContractPeriod,
  getMachineryContractBadgeClass,
  getMachineryContractStatusLabel,
  resolveMachineryContractStatus,
  type MachineryContractStatus,
  type MachineryContractView,
} from "@admin/lib/machineryContracts";
import { normalizeSearchText } from "@admin/lib/searchText";

type Lang = "lo" | "en";
type StatusFilter = MachineryContractStatus | "all";

interface MachineryReportApiRow {
  id: number;
  companyId?: number | null;
  company_id?: number | null;
  companyName?: string | null;
  company_name?: string | null;
  concessionProjectId?: number | null;
  concession_project_id?: number | null;
  name?: string | null;
  brand?: string | null;
  model?: string | null;
  serialNo?: string | null;
  serial_no?: string | null;
  registrationNo?: string | null;
  registration_no?: string | null;
  assetType?: string | null;
  asset_type?: string | null;
  currentContract?: MachineryContractView | null;
}

interface MachineryContractReportRow {
  id: number;
  machineCode: string;
  machineName: string;
  companyName: string;
  concessionLabel: string;
  assetType: string;
  serialNo: string;
  currentContract: MachineryContractView | null;
  contractStatus: MachineryContractStatus;
  daysRemaining: number | null;
}

function t(lo: string, en: string, lang: Lang): string {
  return lang === "lo" ? lo : en;
}

function unwrapRows(payload: unknown): MachineryReportApiRow[] {
  if (Array.isArray(payload)) return payload as MachineryReportApiRow[];
  if (payload && typeof payload === "object" && Array.isArray((payload as any).data)) {
    return (payload as any).data as MachineryReportApiRow[];
  }
  return [];
}

async function fetchMachineryContractRows(): Promise<MachineryReportApiRow[]> {
  const res = await fetch("/api/company-machineries", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load company machineries");
  return unwrapRows(await res.json().catch(() => null));
}

function daysUntil(date: string | null | undefined): number | null {
  const endDate = date ? String(date).slice(0, 10) : "";
  if (!endDate) return null;
  const todayMs = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(todayMs) || !Number.isFinite(endMs)) return null;
  return Math.round((endMs - todayMs) / 86_400_000);
}

function normalizeReportRow(row: MachineryReportApiRow): MachineryContractReportRow {
  const currentContract = row.currentContract ?? null;
  const brandModel = [row.brand, row.model].filter(Boolean).join(" ").trim();
  return {
    id: row.id,
    machineCode: `CM-${row.id}`,
    machineName: row.name || brandModel || `CM-${row.id}`,
    companyName:
      row.companyName ||
      row.company_name ||
      (row.companyId ?? row.company_id ? `Company #${row.companyId ?? row.company_id}` : "—"),
    concessionLabel:
      row.concessionProjectId ?? row.concession_project_id
        ? `#${row.concessionProjectId ?? row.concession_project_id}`
        : "—",
    assetType: String(row.assetType ?? row.asset_type ?? "equipment"),
    serialNo: String(row.serialNo ?? row.serial_no ?? row.registrationNo ?? row.registration_no ?? "—"),
    currentContract,
    contractStatus: resolveMachineryContractStatus(currentContract),
    daysRemaining: daysUntil(currentContract?.endDate),
  };
}

function csvEscape(value: unknown): string {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

export function exportMachineryContractCsv(
  rows: MachineryContractReportRow[],
  lang: Lang,
) {
  const headers = [
    "machine_code",
    "company",
    "machine_name",
    "serial_no",
    "asset_type",
    "contract_number",
    "contract_year",
    "contract_period",
    "contract_status",
    "days_remaining",
  ];
  const body = rows.map((row) => [
    row.machineCode,
    row.companyName,
    row.machineName,
    row.serialNo,
    row.assetType,
    row.currentContract?.contractNumber ?? "",
    row.currentContract?.contractYear ?? "",
    formatMachineryContractPeriod(row.currentContract, lang),
    getMachineryContractStatusLabel(row.contractStatus, lang),
    row.daysRemaining ?? "",
  ]);
  const csv = [headers, ...body].map((line) => line.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `machinery-contract-renewal-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function statusFilterLabel(status: StatusFilter, lang: Lang): string {
  if (status === "all") return t("ທຸກສະຖານະ", "All statuses", lang);
  return getMachineryContractStatusLabel(status, lang);
}

export function MachineryContractRenewalReport({
  language,
  onBack,
}: {
  language: Lang;
  onBack: () => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["/api/company-machineries", "machinery-contract-report"],
    queryFn: fetchMachineryContractRows,
    staleTime: 30_000,
  });

  const rows = useMemo(() => data.map(normalizeReportRow), [data]);
  const filteredRows = useMemo(() => {
    const needle = normalizeSearchText(search.trim());
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.contractStatus !== statusFilter) return false;
      if (!needle) return true;
      const hay = normalizeSearchText(
        [
          row.machineCode,
          row.machineName,
          row.companyName,
          row.serialNo,
          row.currentContract?.contractNumber,
          row.currentContract?.contractYear,
          row.currentContract?.startDate,
          row.currentContract?.endDate,
        ].filter(Boolean).join(" "),
      );
      return hay.includes(needle);
    });
  }, [rows, search, statusFilter]);

  const expiringIn60Days = rows.filter(
    (row) => row.daysRemaining !== null && row.daysRemaining >= 0 && row.daysRemaining <= 60,
  ).length;
  const missingOrExpired = rows.filter(
    (row) => row.contractStatus === "missing" || row.contractStatus === "expired",
  ).length;

  return (
    <div
      className="min-h-screen bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]"
      data-testid="machinery-contract-renewal-report"
    >
      <div className="sticky top-[64px] z-10 border-b border-[#e2e8f0] bg-[#f8faff]/95 px-3 py-3 backdrop-blur dark:border-[#2a2d3e] dark:bg-[#0f111a]/95 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="icon" onClick={onBack}>
            <ArrowLeftIcon className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-[#1e293b] dark:text-white">
              {t("ລາຍງານການຕໍ່ສັນຍາເຄື່ອງຈັກ", "Machinery Contract Renewal Report", language)}
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              {t(
                "ດຶງຂໍ້ມູນຈາກ /api/company-machineries ແລະ currentContract",
                "Uses /api/company-machineries and currentContract",
                language,
              )}
            </p>
          </div>
          <Button variant="outline" className="gap-2" onClick={() => exportMachineryContractCsv(filteredRows, language)}>
            <DownloadIcon className="h-4 w-4" />
            CSV
          </Button>
          <Button variant="outline" className="gap-2" onClick={() => window.print()}>
            <PrinterIcon className="h-4 w-4" />
            {t("ພິມ / PDF", "Print / PDF", language)}
          </Button>
        </div>
      </div>

      <main className="space-y-5 px-3 py-5 sm:px-6">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-[#e2e8f0] bg-white p-4 dark:border-[#2a2d3e] dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]">{t("ລາຍການທັງໝົດ", "Total rows", language)}</p>
            <p className="mt-1 text-2xl font-bold text-[#4f46e5]">{rows.length.toLocaleString()}</p>
          </div>
          <div className="rounded-lg border border-[#e2e8f0] bg-white p-4 dark:border-[#2a2d3e] dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]">{t("ໝົດອາຍຸໃນ 60 ວັນ", "Expiring within 60 days", language)}</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{expiringIn60Days.toLocaleString()}</p>
          </div>
          <div className="rounded-lg border border-[#e2e8f0] bg-white p-4 dark:border-[#2a2d3e] dark:bg-[#1a1d2e]">
            <p className="text-xs text-[#64748b]">{t("ໝົດອາຍຸ / ບໍ່ມີສັນຍາ", "Expired or missing", language)}</p>
            <p className="mt-1 text-2xl font-bold text-red-700">{missingOrExpired.toLocaleString()}</p>
          </div>
        </div>

        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:border-[#2a2d3e] dark:bg-[#1a1d2e]">
          <div className="flex flex-col gap-3 border-b border-[#e2e8f0] p-4 dark:border-[#2a2d3e] lg:flex-row lg:items-center">
            <div className="relative max-w-md flex-1">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("ຄົ້ນຫາ ບໍລິສັດ, ລະຫັດ, ເລກສັນຍາ...", "Search company, asset code, contract no...", language)}
                className="h-10 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] pl-9 pr-3 text-sm outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="h-10 rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
            >
              {(["all", "active", "expiring_soon", "expired", "upcoming", "missing"] as StatusFilter[]).map((status) => (
                <option key={status} value={status}>
                  {statusFilterLabel(status, language)}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="bg-[#f8fafc] text-xs text-[#64748b] dark:bg-[#12141f] dark:text-[#94a3b8]">
                <tr>
                  <th className="px-4 py-3">{t("ບໍລິສັດ", "Company", language)}</th>
                  <th className="px-4 py-3">{t("ເຄື່ອງຈັກ", "Machinery", language)}</th>
                  <th className="px-4 py-3">{t("ໄລຍະສັນຍາ", "Contract period", language)}</th>
                  <th className="px-4 py-3">{t("ເລກສັນຍາ", "Contract no.", language)}</th>
                  <th className="px-4 py-3">{t("ສະຖານະ", "Status", language)}</th>
                  <th className="px-4 py-3">{t("ມື້ທີ່ເຫຼືອ", "Days left", language)}</th>
                </tr>
              </thead>
              <tbody>
                {isLoading || isError || filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#64748b]">
                      {isLoading
                        ? t("ກຳລັງໂຫຼດ...", "Loading...", language)
                        : isError
                          ? t("ໂຫຼດລາຍງານບໍ່ສຳເລັດ", "Failed to load report", language)
                          : t("ບໍ່ພົບຂໍ້ມູນ", "No records found", language)}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.id} className="border-t border-[#eef2f7] text-[#1e293b] dark:border-[#263044] dark:text-white">
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.companyName}</div>
                        <div className="text-xs text-[#64748b]">{t("ສຳປະທານ", "Concession", language)} {row.concessionLabel}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.machineName}</div>
                        <div className="text-xs text-[#64748b]">{row.machineCode} · {row.serialNo} · {row.assetType}</div>
                      </td>
                      <td className="px-4 py-3">{formatMachineryContractPeriod(row.currentContract, language)}</td>
                      <td className="px-4 py-3">{row.currentContract?.contractNumber ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${getMachineryContractBadgeClass(row.contractStatus)}`}>
                          {getMachineryContractStatusLabel(row.contractStatus, language)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {row.daysRemaining === null ? "—" : (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClockIcon className="h-3.5 w-3.5 text-[#64748b]" />
                            {row.daysRemaining < 0 ? Math.abs(row.daysRemaining) : row.daysRemaining}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

export default MachineryContractRenewalReport;
