import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDaysIcon,
  DownloadIcon,
  FileCheck2Icon,
  HashIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/lib/useLanguage";
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";

type WorkflowEmbedPageProps = { embedded?: boolean };

type RegisterStatus = "all" | "issued" | "failed" | "revoked" | "generating" | "not_ready";

interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

interface CertificateRegisterRow {
  id: string;
  applicationId: string;
  certificateNumber: string | null;
  status: string;
  issuedAt: string | null;
  revokedAt: string | null;
  documentHash: string | null;
  signerName: string | null;
  signerRole: string | null;
  application: {
    companyId: number;
    concessionProjectId: number;
    planYear: number;
    reviewStatus: string;
    submittedAt: string | null;
    reviewedAt: string | null;
  };
  company: {
    tin: string | null;
    nameLao: string | null;
    nameEnglish: string | null;
  };
  concession: {
    companyName: string | null;
    mineralType: string | null;
    province: string | null;
    district: string | null;
    village: string | null;
  };
  payment: {
    orderId: string | null;
    status: string | null;
  };
  allocations: Array<{
    mineral: string;
    label: string | null;
    unit: string | null;
    requestedQuantity: string | null;
    approvedQuantity: string | null;
    periodId: string | null;
  }>;
}

interface RegisterResponse {
  status: "ok";
  data: CertificateRegisterRow[];
  pagination: PaginationMeta;
}

const EMPTY_ANNUAL_CERTIFICATE_REGISTER_ROWS: CertificateRegisterRow[] = [];

const STATUS_OPTIONS: Array<{ value: RegisterStatus; lo: string; en: string }> = [
  { value: "all", lo: "ທັງໝົດ", en: "All statuses" },
  { value: "issued", lo: "ອອກແລ້ວ", en: "Issued" },
  { value: "generating", lo: "ກຳລັງອອກ", en: "Generating" },
  { value: "not_ready", lo: "ຍັງບໍ່ພ້ອມ", en: "Not ready" },
  { value: "failed", lo: "ລົ້ມເຫຼວ", en: "Failed" },
  { value: "revoked", lo: "ຖອນຄືນ", en: "Revoked" },
];

const STATUS_BADGES: Record<string, string> = {
  issued: "bg-emerald-600 text-white hover:bg-emerald-600",
  generating: "bg-sky-600 text-white hover:bg-sky-600",
  not_ready: "bg-slate-50 dark:bg-[#0f111a]0 text-white hover:bg-slate-50 dark:bg-[#0f111a]0",
  failed: "bg-red-600 text-white hover:bg-red-600",
  revoked: "bg-zinc-700 text-white hover:bg-zinc-700",
};

const T = {
  title: { lo: "ທະບຽນໃບຢັ້ງຢືນແຜນປະຈຳປີ", en: "Annual Plan Certificate Register" },
  subtitle: {
    lo: "ລາຍຊື່ໃບຢັ້ງຢືນ Flow 01 ສຳລັບການກວດອ່ານຂອງລະດັບລັດຖະມົນຕີ",
    en: "Flow 01 certificate register for minister-level read-only review",
  },
  search: { lo: "ຄົ້ນຫາເລກໃບຢັ້ງຢືນ, ບໍລິສັດ, TIN, ແຮ່", en: "Search certificate, company, TIN, mineral" },
  year: { lo: "ປີ", en: "Year" },
  allYears: { lo: "ທຸກປີ", en: "All years" },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  total: { lo: "ລາຍການທັງໝົດ", en: "Total rows" },
  issued: { lo: "ອອກແລ້ວໃນໜ້ານີ້", en: "Issued on this page" },
  signed: { lo: "ມີຜູ້ລົງນາມ", en: "Signer recorded" },
  hash: { lo: "ມີ hash ເອກະສານ", en: "Document hash" },
  certificate: { lo: "ໃບຢັ້ງຢືນ", en: "Certificate" },
  company: { lo: "ບໍລິສັດ / ສຳປະທານ", en: "Company / Concession" },
  planYear: { lo: "ປີແຜນ", en: "Plan year" },
  minerals: { lo: "ແຮ່ທາດ", en: "Minerals" },
  payment: { lo: "ການຊຳລະ", en: "Payment" },
  signer: { lo: "ຜູ້ລົງນາມ", en: "Signer" },
  status: { lo: "ສະຖານະ", en: "Status" },
  issuedAt: { lo: "ວັນທີອອກ", en: "Issued at" },
  document: { lo: "ເອກະສານ", en: "Document" },
  download: { lo: "ດາວໂຫຼດ", en: "Download" },
  empty: { lo: "ບໍ່ພົບໃບຢັ້ງຢືນ", en: "No certificates found" },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading..." },
  error: {
    lo: "ໂຫຼດທະບຽນບໍ່ໄດ້ (ຕ້ອງມີສິດ annual_plan.minister_register.read)",
    en: "Failed to load register (requires annual_plan.minister_register.read)",
  },
  previous: { lo: "ກ່ອນໜ້າ", en: "Previous" },
  next: { lo: "ຕໍ່ໄປ", en: "Next" },
  page: { lo: "ໜ້າ", en: "Page" },
} as const;

function textOf(language: string, key: keyof typeof T): string {
  return language === "lo" ? T[key].lo : T[key].en;
}

function fmtDate(value: string | null): string {
  if (!value) return "-";
  return String(value).slice(0, 16).replace("T", " ");
}

function fmtQty(value: string | null): string {
  if (!value) return "-";
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : value;
}

function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    try {
      const body = JSON.parse(error.body);
      return body?.message || body?.error || error.body;
    } catch {
      return error.body || error.message;
    }
  }
  return error instanceof Error ? error.message : String(error);
}

function mineralSummary(row: CertificateRegisterRow): string {
  if (!row.allocations.length) return "-";
  return row.allocations
    .slice(0, 3)
    .map((item) => {
      const name = item.label || item.mineral;
      const qty = fmtQty(item.approvedQuantity || item.requestedQuantity);
      return `${name} ${qty} ${item.unit || ""}`.trim();
    })
    .join(", ");
}

export function AnnualPlanCertificateRegisterPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const tr = (key: keyof typeof T) => textOf(language, key);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<RegisterStatus>("all");
  const [year, setYear] = useState("all");
  const [page, setPage] = useState(1);

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 7 }, (_, i) => String(current - 3 + i)).reverse();
  }, []);

  const query = useQuery<RegisterResponse>({
    queryKey: ["/api/annual-plan-certificates/register", page, search, status, year],
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "20",
        sort: "issuedAt",
        order: "desc",
      });
      const q = search.trim();
      if (q) qs.set("search", q);
      if (status !== "all") qs.set("status", status);
      if (year !== "all") qs.set("year", year);
      const res = await apiRequest("GET", `/api/annual-plan-certificates/register?${qs.toString()}`);
      return (await res.json()) as RegisterResponse;
    },
  });

  const rows = query.data?.data ?? EMPTY_ANNUAL_CERTIFICATE_REGISTER_ROWS;
  const pagination = query.data?.pagination;
  const issuedCount = rows.filter((row) => row.status === "issued").length;
  const signedCount = rows.filter((row) => Boolean(row.signerName)).length;
  const hashCount = rows.filter((row) => Boolean(row.documentHash)).length;

  const resetPage = (fn: () => void) => {
    setPage(1);
    fn();
  };

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-annual-plan-certificate-register"
      icon={ShieldCheckIcon}
      title={tr("title")}
      subtitle={tr("subtitle")}
      toolbar={
        <Button
          type="button"
          variant="outline"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className="w-full gap-2 sm:w-auto"
        >
          <RefreshCwIcon className={query.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          {tr("refresh")}
        </Button>
      }
      contentClassName={embedded ? undefined : "mx-auto w-full max-w-[1600px]"}
    >
      <div className="flex flex-col gap-4">

        <div className="grid gap-3 md:grid-cols-4">
          <Card className="rounded-lg border bg-background p-4">
            <div className="flex items-center gap-3">
              <FileCheck2Icon className="h-5 w-5 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">{tr("total")}</p>
                <p className="text-xl font-semibold">{pagination?.total ?? 0}</p>
              </div>
            </div>
          </Card>
          <Card className="rounded-lg border bg-background p-4">
            <div className="flex items-center gap-3">
              <CalendarDaysIcon className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-xs text-muted-foreground">{tr("issued")}</p>
                <p className="text-xl font-semibold">{issuedCount}</p>
              </div>
            </div>
          </Card>
          <Card className="rounded-lg border bg-background p-4">
            <div className="flex items-center gap-3">
              <ShieldCheckIcon className="h-5 w-5 text-sky-600" />
              <div>
                <p className="text-xs text-muted-foreground">{tr("signed")}</p>
                <p className="text-xl font-semibold">{signedCount}</p>
              </div>
            </div>
          </Card>
          <Card className="rounded-lg border bg-background p-4">
            <div className="flex items-center gap-3">
              <HashIcon className="h-5 w-5 text-violet-600" />
              <div>
                <p className="text-xs text-muted-foreground">{tr("hash")}</p>
                <p className="text-xl font-semibold">{hashCount}</p>
              </div>
            </div>
          </Card>
        </div>

        <Card className="rounded-lg border bg-background p-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_180px_150px_auto]">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => resetPage(() => setSearch(event.target.value))}
                placeholder={tr("search")}
                className="pl-9"
              />
            </div>
            <Select value={status} onValueChange={(value) => resetPage(() => setStatus(value as RegisterStatus))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {language === "lo" ? item.lo : item.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={year} onValueChange={(value) => resetPage(() => setYear(value))}>
              <SelectTrigger aria-label={tr("year")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("allYears")}</SelectItem>
                {years.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" variant="secondary" onClick={() => query.refetch()} disabled={query.isFetching}>
              <RefreshCwIcon className={query.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            </Button>
          </div>
        </Card>

        <Card className="rounded-lg border bg-background">
          {query.isLoading ? (
            <div className="p-6 text-sm text-muted-foreground">{tr("loading")}</div>
          ) : query.isError ? (
            <div className="p-6">
              <p className="text-sm font-medium text-destructive">{tr("error")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{apiErrorMessage(query.error)}</p>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">{tr("empty")}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr("certificate")}</TableHead>
                  <TableHead>{tr("company")}</TableHead>
                  <TableHead>{tr("planYear")}</TableHead>
                  <TableHead>{tr("minerals")}</TableHead>
                  <TableHead>{tr("payment")}</TableHead>
                  <TableHead>{tr("signer")}</TableHead>
                  <TableHead>{tr("status")}</TableHead>
                  <TableHead>{tr("issuedAt")}</TableHead>
                  <TableHead>{tr("document")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="min-w-[180px]">
                      <div className="font-medium">{row.certificateNumber || "-"}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{row.documentHash?.slice(0, 16) || "-"}</div>
                    </TableCell>
                    <TableCell className="min-w-[240px]">
                      <div className="font-medium">{row.company.nameLao || row.concession.companyName || "-"}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{row.company.tin || "-"}</div>
                    </TableCell>
                    <TableCell>{row.application.planYear}</TableCell>
                    <TableCell className="max-w-[320px] text-sm">{mineralSummary(row)}</TableCell>
                    <TableCell>{row.payment.status || "-"}</TableCell>
                    <TableCell>
                      <div>{row.signerName || "-"}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{row.signerRole || ""}</div>
                    </TableCell>
                    <TableCell>
                      <Badge className={STATUS_BADGES[row.status] ?? "bg-muted text-foreground hover:bg-muted"}>
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{fmtDate(row.issuedAt)}</TableCell>
                    <TableCell>
                      {row.status === "issued" ? (
                        <a
                          href={`/api/annual-plan-certificates/${encodeURIComponent(row.id)}/document?download=1`}
                          target="_blank"
                          rel="noreferrer"
                          data-testid={`annual-certificate-document-${row.id}`}
                          className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/5"
                        >
                          <DownloadIcon className="h-3.5 w-3.5" />
                          {tr("download")}
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <div className="flex flex-col gap-2 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {tr("page")} {pagination?.page ?? page} / {Math.max(1, pagination?.totalPages ?? 1)}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1 || query.isFetching}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              {tr("previous")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!pagination?.hasMore || query.isFetching}
              onClick={() => setPage((value) => value + 1)}
            >
              {tr("next")}
            </Button>
          </div>
        </div>
      </div>
    </WorkflowAdminPageShell>
  );
}

export default AnnualPlanCertificateRegisterPage;
