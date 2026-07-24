/**
 * MyWorkspacePage — "Task" personal command center for the logged-in
 * government officer. Route is /tasks (the legacy /my-workspace path
 * stays mounted as a redirect). Visible label is ໜ້າວຽກ / Task,
 * sitting under the Operations Hub sidebar group.
 *
 * Aggregates three widgets into a single dashboard so the officer can see
 * everything that needs attention without hopping between modules:
 *
 *   1. ລາຍການທີ່ຕ້ອງດຳເນີນການ — Pending Actions
 *      Pulls from /api/approval-workflows (review queue) + /api/notifications
 *      (billing-notice follow-ups) and renders a unified action list.
 *
 *   2. ແຈ້ງເຕືອນດ່ວນ — Critical Alerts
 *      Pulls from /api/mineral-ledger?status=flagged. Each row is a
 *      "Quick Audit" entry-point — clicking opens the ledger drill-down for
 *      that transaction.
 *
 *   3. ໂຄງການທີ່ຂ້ອຍດູແລ — My Project Portfolio
 *      Pulls from /api/concession-projects. When the user model gains an
 *      "assigned officer" field, this widget will filter by that field; for
 *      now it shows the most-recently-touched projects.
 *
 * Design language: matches /sales-declaration + /mineral-ledger — sticky
 * header with breadcrumb + title, KPI-style summary chip, 3-column widget
 * grid in white rounded-2xl cards.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  ClipboardCheckIcon,
  ShieldAlertIcon,
  BriefcaseIcon,
  ChevronRightIcon,
  RefreshCwIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  BuildingIcon,
  ExternalLinkIcon,
  PackageIcon,
  FilterIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchableDropdown } from "@/components/SearchableDropdown";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

interface FlaggedLedgerRow {
  transactionId: string;
  companyName: string | null;
  projectName: string | null;
  mineralType: string;
  qtyOut: number;
  flagReason: string | null;
  occurredAt: string;
}

interface ApprovalWorkflowRow {
  id: number;
  name?: string;
  status?: string;
  category?: string;
  module?: string;
  // The shape varies by source — we only read a handful of fields.
  [k: string]: any;
}

export default function MyWorkspacePage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const [, navigate] = useLocation();

  // ── Quick filter: priority of items to show ────────────────────────
  const [priority, setPriority] = useState<"all" | "high" | "medium" | "low">(
    "all",
  );

  // ── Current user (for greeting) ─────────────────────────────────────
  const meQ = useQuery<any>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const r = await fetch("/api/auth/me", { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
  });

  // ── Widget data ─────────────────────────────────────────────────────
  const flaggedQ = useQuery<{ data: FlaggedLedgerRow[] }>({
    queryKey: ["/api/mineral-ledger", "flagged"],
    queryFn: async () => {
      const r = await fetch("/api/mineral-ledger?status=flagged&limit=20", {
        credentials: "include",
      });
      if (!r.ok) return { data: [] };
      return r.json();
    },
  });

  const approvalsQ = useQuery<any>({
    queryKey: ["/api/approval-workflows", "pending"],
    queryFn: async () => {
      const r = await fetch("/api/approval-workflows", {
        credentials: "include",
      });
      if (!r.ok) return { data: [] };
      const json = await r.json();
      return json;
    },
  });

  const projectsQ = useQuery<any>({
    queryKey: ["/api/concession-projects", "my-workspace"],
    queryFn: async () => {
      const r = await fetch("/api/concession-projects?pageSize=20", {
        credentials: "include",
      });
      if (!r.ok) return { data: [] };
      return r.json();
    },
  });

  // ── Derived: counts + filtered lists ───────────────────────────────
  const flagged = useMemo<FlaggedLedgerRow[]>(
    () => (flaggedQ.data?.data ?? []) as FlaggedLedgerRow[],
    [flaggedQ.data],
  );
  const approvals = useMemo<ApprovalWorkflowRow[]>(() => {
    const raw =
      approvalsQ.data?.data ??
      approvalsQ.data?.workflows ??
      (Array.isArray(approvalsQ.data) ? approvalsQ.data : []);
    return Array.isArray(raw) ? raw : [];
  }, [approvalsQ.data]);
  const projects = useMemo<any[]>(() => {
    const raw =
      projectsQ.data?.data ?? (Array.isArray(projectsQ.data) ? projectsQ.data : []);
    return Array.isArray(raw) ? raw.slice(0, 8) : [];
  }, [projectsQ.data]);

  const totalActionable = flagged.length + approvals.length;

  // ── Header greeting ─────────────────────────────────────────────────
  const officerName =
    meQ.data?.name ||
    meQ.data?.fullName ||
    meQ.data?.email?.split("@")[0] ||
    (lang === "lo" ? "ເຈົ້າໜ້າທີ່" : "Officer");

  // ── Helpers ─────────────────────────────────────────────────────────
  const fmt = (n: number) => Number(n || 0).toLocaleString("en-US");

  const refetchAll = () => {
    flaggedQ.refetch();
    approvalsQ.refetch();
    projectsQ.refetch();
  };

  // ── Render ──────────────────────────────────────────────────────────
  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* Sticky breadcrumb + title — matches sales-declaration / mineral-ledger */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>{t("ໜ້າຫຼັກ", "Home", lang)}</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t("ໜ້າວຽກ", "Task", lang)}
          </span>
        </nav>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
              {t(
                `ສະບາຍດີ ${officerName}`,
                `Hello, ${officerName}`,
                lang,
              )}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {totalActionable > 0
                ? t(
                    `ມີ ${fmt(totalActionable)} ລາຍການທີ່ຕ້ອງກວດສອບໃນມື້ນີ້`,
                    `You have ${fmt(totalActionable)} items to review today`,
                    lang,
                  )
                : t(
                    "ບໍ່ມີລາຍການເຮັດຄ້າງ — ດີຫລາຍ ✓",
                    "No pending items — all clear ✓",
                    lang,
                  )}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 px-3 h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
              <FilterIcon className="size-3.5 text-[#64748b]" />
              <span className="text-xs text-[#64748b]">
                {t("ຄວາມສຳຄັນ", "Priority", lang)}
              </span>
              <div className="w-[130px]">
                <SearchableDropdown
                  value={priority}
                  onChange={(v) => setPriority(v as typeof priority)}
                  options={[
                    { value: "all", label: t("ທັງໝົດ", "All", lang) },
                    { value: "high", label: t("ສູງ", "High", lang) },
                    { value: "medium", label: t("ປານກາງ", "Medium", lang) },
                    { value: "low", label: t("ຕ່ຳ", "Low", lang) },
                  ]}
                  searchable={false}
                />
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 rounded-lg text-xs border-[#e2e8f0] dark:border-[#2d3348]"
              onClick={refetchAll}
            >
              <RefreshCwIcon className="size-3.5" />
              {t("ໂຫຼດໃໝ່", "Refresh", lang)}
            </Button>
          </div>
        </div>
      </div>

      {/* 3-column widget grid */}
      <div className="px-6 pb-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ── Widget 1: Pending Action Items ───────────────────────── */}
        <WidgetCard
          icon={ClipboardCheckIcon}
          title={t("ລາຍການທີ່ຕ້ອງດຳເນີນການ", "Pending Actions", lang)}
          subtitle={t(
            "ການອະນຸມັດ ແລະ ການແຈ້ງເຕືອນທີ່ຄ້າງ",
            "Approvals & follow-ups awaiting your action",
            lang,
          )}
          accent="indigo"
          count={approvals.length}
          loading={approvalsQ.isLoading}
          onSeeAll={() => navigate("/approval-management")}
        >
          {approvals.length === 0 ? (
            <EmptyState
              icon={CheckCircle2Icon}
              text={t("ບໍ່ມີລາຍການຄ້າງ", "No pending items", lang)}
              lang={lang}
            />
          ) : (
            <ul className="space-y-2">
              {approvals.slice(0, 6).map((a) => (
                <li
                  key={a.id}
                  className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe] dark:border-[#312e5f] hover:bg-[#f8faff] cursor-pointer transition-colors"
                  onClick={() => navigate("/approval-management")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#1e293b] dark:text-white truncate">
                      {a.name ||
                        a.title ||
                        a.workflowName ||
                        `Workflow #${a.id}`}
                    </span>
                    <StatusChip status={a.status} lang={lang} />
                  </div>
                  {a.category || a.module ? (
                    <p className="text-[11px] text-[#94a3b8] mt-0.5 truncate">
                      {a.category || a.module}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </WidgetCard>

        {/* ── Widget 2: AI Risk Alerts (Critical) ──────────────────── */}
        <WidgetCard
          icon={ShieldAlertIcon}
          title={t("ແຈ້ງເຕືອນດ່ວນ", "Critical Alerts", lang)}
          subtitle={t(
            "AI ກວດພົບ — ປະລິມານອອກເກີນສະຕັອກ ຫລື ໂຄຕາ",
            "AI-flagged — overdraft against stock or quota",
            lang,
          )}
          accent="rose"
          count={flagged.length}
          loading={flaggedQ.isLoading}
          onSeeAll={() => navigate("/mineral-ledger?status=flagged")}
        >
          {flagged.length === 0 ? (
            <EmptyState
              icon={CheckCircle2Icon}
              text={t(
                "ບໍ່ມີລາຍການ Flagged",
                "No flagged transactions",
                lang,
              )}
              lang={lang}
            />
          ) : (
            <ul className="space-y-2">
              {flagged.slice(0, 6).map((row) => (
                <li
                  key={row.transactionId}
                  className="px-3 py-2 rounded-lg border border-[#fecaca] bg-[#fff5f5] hover:bg-[#fee2e2] cursor-pointer transition-colors"
                  onClick={() => navigate("/mineral-ledger?status=flagged")}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#b91c1c] truncate">
                        {row.companyName ||
                          row.projectName ||
                          t("ບໍລິສັດທີ່ບໍ່ລະບຸ", "Unknown company", lang)}
                      </p>
                      <p className="text-[11px] text-[#7f1d1d] truncate">
                        {row.mineralType} ·{" "}
                        {row.qtyOut > 0 ? `−${fmt(row.qtyOut)} t` : ""}
                      </p>
                      {row.flagReason && (
                        <p className="text-[10px] text-[#9f1239] mt-0.5 line-clamp-1">
                          {row.flagReason}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-[#1a1d2e] text-[#dc2626] border border-[#fecaca]">
                      {t("ກວດດ່ວນ", "Quick Audit", lang)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </WidgetCard>

        {/* ── Widget 3: My Project Portfolio ────────────────────────── */}
        <WidgetCard
          icon={BriefcaseIcon}
          title={t("ໂຄງການທີ່ຂ້ອຍດູແລ", "My Project Portfolio", lang)}
          subtitle={t(
            "ໂຄງການສຳປະທານທີ່ຢູ່ໃນຄວາມຮັບຜິດຊອບ",
            "Concession projects in your portfolio",
            lang,
          )}
          accent="emerald"
          count={projects.length}
          loading={projectsQ.isLoading}
          onSeeAll={() => navigate("/concession-project")}
        >
          {projects.length === 0 ? (
            <EmptyState
              icon={PackageIcon}
              text={t("ບໍ່ມີໂຄງການ", "No projects", lang)}
              lang={lang}
            />
          ) : (
            <ul className="space-y-2">
              {projects.map((p) => {
                const code =
                  p.projectNumber ||
                  p.projectCode ||
                  p.estCode ||
                  p.code ||
                  `#${p.id}`;
                const name =
                  p.concessionName ||
                  p.companyName ||
                  p.nameLao ||
                  `Project ${p.id}`;
                return (
                  <li
                    key={p.id}
                    className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#86efac] hover:bg-[#f0fdf4] cursor-pointer transition-colors"
                    onClick={() => navigate(`/concession-project/${p.id}`)}
                  >
                    <div className="flex items-center gap-2">
                      <div className="size-7 rounded-md bg-[#dcfce7] flex items-center justify-center shrink-0">
                        <BuildingIcon className="size-3.5 text-[#16a34a]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#1e293b] dark:text-white truncate">
                          {name}
                        </p>
                        <p className="text-[11px] text-[#94a3b8] truncate">
                          {code}
                          {p.mineralType ? ` · ${p.mineralType}` : ""}
                        </p>
                      </div>
                      {p.projectStatus || p.status ? (
                        <span className="shrink-0 text-[10px] font-medium text-[#059669]">
                          {p.projectStatus || p.status}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </WidgetCard>
      </div>
    </div>
  );
}

// ── Sub-components ───────────────────────────────────────────────────

const ACCENT_MAP: Record<
  string,
  { iconBg: string; iconColor: string; countBg: string; countColor: string }
> = {
  indigo: {
    iconBg: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
    countBg: "bg-[#eef2ff]",
    countColor: "text-[#4f46e5]",
  },
  rose: {
    iconBg: "bg-[#fee2e2]",
    iconColor: "text-[#dc2626]",
    countBg: "bg-[#fee2e2]",
    countColor: "text-[#dc2626]",
  },
  emerald: {
    iconBg: "bg-[#dcfce7]",
    iconColor: "text-[#059669]",
    countBg: "bg-[#dcfce7]",
    countColor: "text-[#059669]",
  },
};

function WidgetCard({
  icon: Icon,
  title,
  subtitle,
  accent,
  count,
  loading,
  onSeeAll,
  children,
}: {
  icon: any;
  title: string;
  subtitle?: string;
  accent: keyof typeof ACCENT_MAP;
  count: number;
  loading?: boolean;
  onSeeAll?: () => void;
  children: React.ReactNode;
}) {
  const a = ACCENT_MAP[accent];
  return (
    <Card className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl flex flex-col">
      <header className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div
            className={`size-9 rounded-xl ${a.iconBg} flex items-center justify-center shrink-0`}
          >
            <Icon className={`size-5 ${a.iconColor}`} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] text-[#94a3b8] truncate">{subtitle}</p>
            )}
          </div>
        </div>
        <span
          className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${a.countBg} ${a.countColor}`}
        >
          {loading ? "…" : count}
        </span>
      </header>
      <div className="flex-1 min-h-[200px]">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-[#f1f5f9] animate-pulse"
              />
            ))}
          </div>
        ) : (
          children
        )}
      </div>
      {onSeeAll && (
        <footer className="mt-3 pt-3 border-t border-[#f1f5f9]">
          <button
            onClick={onSeeAll}
            className="w-full flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs font-medium text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
          >
            <span>{"ເບິ່ງທັງໝົດ / See all"}</span>
            <ExternalLinkIcon className="size-3" />
          </button>
        </footer>
      )}
    </Card>
  );
}

function EmptyState({
  icon: Icon,
  text,
  lang,
}: {
  icon: any;
  text: string;
  lang: Lang;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
      <div className="size-12 rounded-2xl bg-[#f1f5f9] flex items-center justify-center">
        <Icon className="size-6 text-[#94a3b8]" />
      </div>
      <p className="text-xs text-[#94a3b8]">{text}</p>
      <p className="text-[10px] text-[#cbd5e1]">
        {t("ດີຫລາຍ ✓", "All clear ✓", lang)}
      </p>
    </div>
  );
}

function StatusChip({
  status,
  lang,
}: {
  status?: string | null;
  lang: Lang;
}) {
  const s = (status || "").toLowerCase();
  if (
    s.includes("approv") ||
    s.includes("complete") ||
    s.includes("done") ||
    s === "active"
  ) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d]">
        <CheckCircle2Icon className="size-2.5" />
        {t("ສຳເລັດ", "Done", lang)}
      </span>
    );
  }
  if (s.includes("reject") || s.includes("fail") || s.includes("flag")) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#fee2e2] text-[#b91c1c]">
        <AlertTriangleIcon className="size-2.5" />
        {t("ຕີກັບ", "Rejected", lang)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#a16207]">
      <ClockIcon className="size-2.5" />
      {t("ລໍຖ້າ", "Pending", lang)}
    </span>
  );
}
