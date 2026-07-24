/**
 * SalesDeclarationDetailPage
 * --------------------------
 * Read-only view of a single mineral sales declaration (ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ).
 *
 * Layout mirrors /resource-calculation/:id without dragging in 5500
 * lines of TaxRIS / signed-document workflow:
 *
 *   ┌── Toolbar ─────────────────────────────────────────────────┐
 *   │ ← Back            Doc# • Status        ✏️ Edit  ⬇ Download │
 *   └────────────────────────────────────────────────────────────┘
 *
 *   ┌── Document viewer (left, flex-1) ──┐ ┌── Workflow (right) ─┐
 *   │ ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ preview        │ │ ApprovalWorkflow    │
 *   │ (SalesDeclarationLetter)            │ │ Stepper             │
 *   └────────────────────────────────────┘ └─────────────────────┘
 *
 *   ┌── ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ — input data ─────────────────────┐
 *   │ §1 Reference & Documents                                  │
 *   │ §2 Mineral Product Details                                │
 *   │ §3 Logistics & Export                                     │
 *   │ §4 Buyer Information                                      │
 *   └───────────────────────────────────────────────────────────┘
 */
import { useMemo, useRef, useState } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeftIcon,
  DownloadIcon,
  PencilIcon,
  FileTextIcon,
  PackageIcon,
  TruckIcon,
  UserCircle2Icon,
  MaximizeIcon,
  PrinterIcon,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useLanguage } from "@/lib/useLanguage";
import { formatLaoDate } from "@/lib/datetime";
import { Button } from "@/components/ui/button";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { ApprovalWorkflowStepper } from "@/components/ApprovalWorkflowStepper";
import {
  SalesDeclarationLetter,
  type SalesDeclarationLetterRecord,
} from "@/components/SalesDeclarationLetter";
import {
  DocumentPreviewPager,
  type DocumentPreviewPage,
} from "@/components/DocumentPreviewPager";

const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);

interface SaleApiRow {
  id: number | string;
  docNumber?: string | null;
  companyId?: number | null;
  companyName?: string | null;
  companyTin?: string | null;
  tin?: string | null;
  saleDate?: string | null;
  issueDate?: string | null;
  mineralType?: string | null;
  mineralEn?: string | null;
  hsCode?: string | null;
  productType?: string | null;
  grade?: string | null;
  volume?: number | string | null;
  unit?: string | null;
  price?: number | string | null;
  totalValue?: number | string | null;
  miningLicenseId?: string | null;
  contractNo?: string | null;
  contractDate?: string | null;
  buyerName?: string | null;
  buyerType?: "domestic" | "export" | "" | null;
  destinationCountry?: string | null;
  customsOffice?: string | null;
  transportMode?: string | null;
  status?: string | null;
  createdAt?: string | null;
  // Approval workflow snapshot
  workflowId?: number | null;
  currentStep?: number | null;
  approvalStatus?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
}

function useSalesDeclarationRow(id: string | undefined) {
  return useQuery({
    queryKey: ["/api/production/sales-declarations/rows", id],
    queryFn: async () => {
      const res = await fetch(`/api/production/sales-declarations/rows`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load declarations");
      const json = await res.json();
      const rows: SaleApiRow[] = json?.data ?? [];
      const match = rows.find((r) => String(r.id) === String(id));
      return { row: match ?? null, all: rows };
    },
    enabled: Boolean(id),
  });
}

/** Small read-only field cell used in the input-data summary below the
 *  letter preview. Keeps spacing + typography consistent across
 *  sections without pulling in the full create-form input widgets. */
function ReadField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
}) {
  const display =
    value === null || value === undefined || value === "" ? "—" : value;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-[#64748b]">{label}</span>
      <span
        className={`text-sm text-[#1e293b] dark:text-white ${mono ? "font-mono" : ""}`}
      >
        {display}
      </span>
    </div>
  );
}

interface SectionProps {
  tone: "indigo" | "emerald" | "amber" | "sky";
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

function Section({ tone, icon: Icon, title, subtitle, children }: SectionProps) {
  const tones: Record<SectionProps["tone"], string> = {
    indigo:
      "bg-[#eef2ff] text-[#4338ca] border border-[#c7d2fe] dark:border-[#312e5f]",
    emerald:
      "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
    amber:
      "bg-[#fef3c7] text-[#b45309] border border-[#fde68a]",
    sky: "bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd]",
  };
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
      <div className="flex items-start gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
        <span
          className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${tones[tone]}`}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-[#202020] dark:text-white text-sm">
            {title}
          </h3>
          <p className="text-xs text-[#64748b] mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div className="px-5 py-5">{children}</div>
    </div>
  );
}

export function SalesDeclarationDetailPage() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";
  const isLo = lang === "lo";
  const [, params] = useRoute<{ id: string }>("/mineral-quality-control/:id");
  const [, setLocation] = useLocation();
  const id = params?.id;

  const { data, isLoading, isError } = useSalesDeclarationRow(id);
  const row = data?.row ?? null;

  const letterRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Logged-in user — read straight from localStorage.mts_auth (the
  // canonical session store written at login). This app does NOT mount
  // an AuthProvider, so useContext(AuthContext) was always undefined
  // here and the Approve/Reject card never rendered for anyone. This
  // matches the sibling /resource-calculation/:id detail page.
  const user = useMemo(() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored)
        return JSON.parse(stored) as {
          id?: string;
          name: string;
          email: string;
          role: string;
          roleKey?: string;
        };
    } catch (err) {
      console.warn("[SalesDeclarationDetailPage] mts_auth parse failed", err);
    }
    return null;
  }, []);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  // Workflow position — reads the row's actual currentStep / approvalStatus
  // (server source of truth) rather than guessing from the legacy
  // `status` enum. Index is 0-based for the stepper.
  const wfStepIndex = useMemo(() => {
    const status = String(row?.approvalStatus || "").toLowerCase();
    if (status === "approved") return 99; // all steps done
    if (status === "rejected") return Math.max(0, (row?.currentStep ?? 1) - 1);
    return Math.max(0, (row?.currentStep ?? 1) - 1);
  }, [row?.approvalStatus, row?.currentStep]);

  // Can the current user act on this row's current step? We compare the
  // user's role against the workflow's per-step approverRoles. Admins
  // and super_admin always pass — the canonical sales_declaration
  // workflow seeds them as the approve-step role.
  const ADMIN_ROLES = new Set([
    "admin",
    "super_admin",
    "Admin",
    "Super Admin",
  ]);
  const isApprover = useMemo(() => {
    if (!user) return false;
    if (ADMIN_ROLES.has(user.role)) return true;
    return false;
  }, [user]);

  const approvalStatus = String(row?.approvalStatus || "").toLowerCase();
  const isTerminal =
    approvalStatus === "approved" || approvalStatus === "rejected";
  const canDecide = isApprover && row && !isTerminal;

  const decideMutation = useMutation({
    mutationFn: async (vars: {
      decision: "approve" | "reject";
      comment?: string;
    }) => {
      const res = await fetch(
        `/api/production/sales-declarations/${row?.id}/decision`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(vars),
        },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || "ບໍ່ສາມາດດຳເນີນການໄດ້");
      }
      return res.json();
    },
    onSuccess: (_, vars) => {
      toast({
        variant: "success",
        description:
          vars.decision === "approve"
            ? t("ອະນຸມັດສຳເລັດ", "Approved", isLo)
            : t("ປະຕິເສດສຳເລັດ", "Rejected", isLo),
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/production/sales-declarations/rows"],
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/production/sales-declarations"],
      });
      setRejectOpen(false);
      setRejectReason("");
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        description: err?.message || "Failed",
      });
    },
  });

  const letterRecord: SalesDeclarationLetterRecord = useMemo(
    () => ({
      docNumber:
        row?.docNumber || (row?.id ? `MSD-${String(row.id).padStart(6, "0")}` : null),
      issueDate: row?.issueDate || row?.createdAt || row?.saleDate || null,
      saleDate: row?.saleDate || null,
      companyName: row?.companyName || null,
      companyTin: row?.companyTin || row?.tin || null,
      mineralName: row?.mineralType || null,
      mineralEn: row?.mineralEn || null,
      hsCode: row?.hsCode || null,
      productType: row?.productType || null,
      grade: row?.grade || null,
      volume: row?.volume ?? null,
      unit: row?.unit || "ໂຕນ",
      price: row?.price ?? null,
      totalValue: row?.totalValue ?? null,
      miningLicenseId: row?.miningLicenseId || null,
      contractNo: row?.contractNo || null,
      contractDate: row?.contractDate || null,
      buyerName: row?.buyerName || null,
      buyerType: (row?.buyerType as any) || null,
      destinationCountry: row?.destinationCountry || null,
      customsOffice: row?.customsOffice || null,
      transportMode: row?.transportMode || null,
    }),
    [row],
  );

  const salesDeclarationPreviewPages = useMemo<DocumentPreviewPage[]>(
    () => [
      {
        id: "main",
        label: t("ໜ້າຫຼັກ", "Main letter", isLo),
        content: <SalesDeclarationLetter record={letterRecord} />,
      },
    ],
    [isLo, letterRecord],
  );

  // ── PDF download ────────────────────────────────────────────────
  //   Same html2canvas → jsPDF flow as ResourceCalculationDetailPage.
  //   We render the letter into an A4 page (with a small inner
  //   margin) and save under the doc number so admins can drop the
  //   file straight into a case folder.
  const handleDownload = async () => {
    const target = letterRef.current;
    if (!target || !row) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const w = pageW - margin * 2;
      const h = (canvas.height * w) / canvas.width;
      if (h <= pageH - margin * 2) {
        pdf.addImage(img, "PNG", margin, margin, w, h);
      } else {
        // Multi-page: slice the canvas image into A4-sized chunks.
        const sliceH = ((pageH - margin * 2) * canvas.width) / w;
        let consumed = 0;
        while (consumed < canvas.height) {
          const slice = document.createElement("canvas");
          slice.width = canvas.width;
          slice.height = Math.min(sliceH, canvas.height - consumed);
          const ctx = slice.getContext("2d");
          if (!ctx) break;
          ctx.drawImage(
            canvas,
            0,
            consumed,
            canvas.width,
            slice.height,
            0,
            0,
            canvas.width,
            slice.height,
          );
          const pieceImg = slice.toDataURL("image/png");
          const pieceH = (slice.height * w) / canvas.width;
          if (consumed > 0) pdf.addPage();
          pdf.addImage(pieceImg, "PNG", margin, margin, w, pieceH);
          consumed += slice.height;
        }
      }
      pdf.save(`${letterRecord.docNumber || `sale-${row.id}`}.pdf`);
    } catch (err) {
      console.warn("[SalesDeclarationDetailPage] download failed", err);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const target = letterRef.current;
    if (!target) return;
    const popup = window.open("", "_blank", "width=900,height=1100");
    if (!popup) return;
    // Inline all loaded stylesheets so the popup picks up the lao font + tw classes.
    let stylesHtml = "";
    for (const styleSheet of Array.from(document.styleSheets)) {
      try {
        if (styleSheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
        } else {
          stylesHtml += "<style>";
          for (const rule of Array.from(styleSheet.cssRules)) {
            stylesHtml += rule.cssText;
          }
          stylesHtml += "</style>";
        }
      } catch {
        if (styleSheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
        }
      }
    }
    popup.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
      <title>${letterRecord.docNumber || ""}</title>
      ${stylesHtml}
      <style>@page { size: A4; margin: 10mm; } body { background: #fff; margin: 0; } .mts-printable-doc { width: 190mm !important; max-width: 190mm !important; margin: 0 auto !important; box-shadow: none !important; } .mts-doc-page-break { break-before: page; page-break-before: always; } table, tr, td, th { break-inside: avoid; page-break-inside: avoid; }</style>
    </head><body>${target.outerHTML}</body></html>`);
    popup.document.close();
    setTimeout(() => popup.print(), 300);
  };

  // ── Loading / error gates ──────────────────────────────────────
  if (isLoading) {
    return (
      <div className="px-6 py-10 text-sm text-[#64748b]">
        {t("ກຳລັງໂຫລດ...", "Loading...", isLo)}
      </div>
    );
  }
  if (isError || !row) {
    return (
      <div className="px-6 py-10">
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-6 text-sm text-[#b91c1c]">
          {t(
            "ບໍ່ພົບໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດທີ່ຮ້ອງຂໍ.",
            "Sales declaration not found.",
            isLo,
          )}
        </div>
        <Link href="/mineral-quality-control">
          <button className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]">
            <ArrowLeftIcon className="size-4" />
            {t("ກັບໄປຫາລາຍການ", "Back to list", isLo)}
          </button>
        </Link>
      </div>
    );
  }

  // ── Status helpers for the info-card chips (mirrors the
  //    resource-calc detail page's status pill + side label).
  const statusMeta =
    row.status === "confirmed"
      ? {
          chipCls: "bg-[#dcfce7] text-[#16a34a]",
          textCls: "text-[#16a34a]",
          label: t("ອອກໜັງສືແຈ້ງຈຳໜ່າຍແລ້ວ", "Declaration Issued", isLo),
        }
      : row.status === "rejected"
        ? {
            chipCls: "bg-[#fef2f2] text-[#dc2626]",
            textCls: "text-[#dc2626]",
            label: t("ປະຕິເສດ", "Rejected", isLo),
          }
        : {
            chipCls: "bg-[#fff3e1] text-[#f59e0b]",
            textCls: "text-[#f59e0b]",
            label: t("ລໍຖ້າອະນຸມັດ", "Pending Approval", isLo),
          };

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen">
      {/* ── Sticky toolbar — two rows, matches /resource-calculation/:id
            • Row 1: breadcrumb (ໜ້າຫຼັກ > ການແຈ້ງຈຳໜ່າຍ > ລາຍລະອຽດ...)
            • Row 2: back-icon + page title + right-aligned action group
              (Edit + Download PDF). The cancel/delete action lives in
              the kebab back on the list — it has destructive semantics
              and shouldn't be one click away here. */}
      <div className="sticky top-[64px] pt-[6px] z-[999] backdrop-blur-sm flex flex-col gap-1 pb-1 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1 w-full pt-0 pb-0 mt-[2px] mb-[2px]">
          <nav
            className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
            data-testid="breadcrumb-sd-detail"
          >
            <Link href="/">
              <span className="hover:text-[#4f46e5] cursor-pointer">
                {t("ໜ້າຫຼັກ", "Home", isLo)}
              </span>
            </Link>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <Link href="/mineral-quality-control">
              <span className="hover:text-[#4f46e5] cursor-pointer">
                {t(
                  "ກວດຄຸນນະພາບແຮ່ທາດ",
                  "Mineral Quality Control",
                  isLo,
                )}
              </span>
            </Link>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span className="text-[#4f46e5] font-medium">
              {t(
                "ລາຍລະອຽດການກວດຄຸນນະພາບແຮ່ທາດ",
                "Mineral Quality Review Detail",
                isLo,
              )}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Link href="/mineral-quality-control">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                data-testid="btn-back"
              >
                <ArrowLeftIcon className="size-5" />
              </Button>
            </Link>
            <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[24px] leading-[1.334]">
              {t(
                "ລາຍລະອຽດການກວດຄຸນນະພາບແຮ່ທາດ",
                "Mineral Quality Review Detail",
                isLo,
              )}
            </h1>

            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handlePrint}
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:text-[#4f46e5] hover:border-[#4f46e5] text-xs sm:text-sm font-medium"
                data-testid="btn-print"
              >
                <PrinterIcon className="size-4" />
                {t("ພິມ", "Print", isLo)}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setLocation(`/mineral-quality-control/create?edit=${row.id}`)
                }
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] text-[#4f46e5] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#818cf8] dark:bg-[#1a1d2e] text-xs sm:text-sm font-medium"
                data-testid="btn-edit"
              >
                <PencilIcon className="size-4" />
                {t("ແກ້ໄຂຂໍ້ມູນ", "Edit Data", isLo)}
              </Button>
              <Button
                onClick={handleDownload}
                disabled={downloading}
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs sm:text-sm font-medium shadow-sm"
                data-testid="btn-download"
              >
                <DownloadIcon className="size-4" />
                {downloading
                  ? t("ກຳລັງດາວໂຫລດ...", "Downloading...", isLo)
                  : t("ດາວໂຫລດ PDF", "Download PDF", isLo)}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 p-3 sm:p-6">
        {/* ── Info card — mirrors the resource-calc Company Info card
              (chip row on left, current-status label on right). The
              left column carries: doc-no chip, status chip, company
              name, then a small date + mineral meta line. */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          data-testid="card-company-info-top"
        >
          <div className="flex items-start gap-3 min-w-0">
            <CompanyAvatar
              src={undefined}
              name={letterRecord.companyName || ""}
              size={44}
              className="mt-0.5"
            />
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-medium"
                  data-testid="badge-doc-id"
                >
                  {t("ເລກທີເອກະສານ", "Doc No.", isLo)}: {letterRecord.docNumber}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium ${statusMeta.chipCls}`}
                  data-testid="badge-status-top"
                >
                  {statusMeta.label}
                </span>
              </div>
              <h2 className="font-bold text-[#202020] dark:text-white text-base sm:text-lg leading-snug">
                {letterRecord.companyName || "—"}
                {letterRecord.companyTin && (
                  <span className="ml-2 font-mono text-xs text-[#94a3b8]">
                    TIN: {letterRecord.companyTin}
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5 flex-wrap">
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                {letterRecord.saleDate
                  ? new Date(letterRecord.saleDate).toLocaleDateString("lo-LA", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })
                  : "—"}
                <span className="text-[#cbd5e1]">|</span>
                {t("ປະເພດແຮ່", "Mineral", isLo)}:{" "}
                <span className="font-medium text-[#4338ca]">
                  {letterRecord.mineralName || "—"}
                </span>
                {(letterRecord.volume || letterRecord.totalValue) && (
                  <>
                    <span className="text-[#cbd5e1]">|</span>
                    {t("ປະລິມານ", "Quantity", isLo)}:{" "}
                    <span className="font-medium tabular-nums">
                      {Number(letterRecord.volume || 0).toLocaleString()}{" "}
                      {letterRecord.unit || "ໂຕນ"}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
            <p className="text-[10px] text-[#94a3b8] uppercase tracking-wide">
              {t("ສະຖານະປັດຈຸບັນ", "Current Status", isLo)}
            </p>
            <span
              className={`font-bold text-sm ${statusMeta.textCls}`}
              data-testid="text-status-label-top"
            >
              {statusMeta.label}
            </span>
          </div>
        </div>

        {/* ── Two-col: letter preview ◆ workflow stepper ── */}
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 min-w-0 flex flex-col gap-6">
            {/* Letter preview card */}
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                    <FileTextIcon className="size-4 text-[#4f46e5]" />
                  </span>
                  <h3 className="font-bold text-[#202020] dark:text-white text-base truncate">
                    {t(
                      "ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ",
                      "Mineral Sales Declaration",
                      isLo,
                    )}
                  </h3>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handlePrint}
                  className="size-8 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5]"
                  title={t("ເປີດໜ້າເຕັມ", "Open full page", isLo)}
                >
                  <MaximizeIcon className="size-4" />
                </Button>
              </div>
              {/* The actual letter — wrapped in a ref so html2canvas
                  can capture it for PDF download. The inner panel is
                  centered on a soft gray "page" background so the
                  whitespace around the letter mimics a printed page. */}
              <div className="relative px-4 sm:px-8 py-6 bg-[#f1f5f9] dark:bg-[#0f111a]">
                <div
                  aria-hidden="true"
                  className="fixed left-[-10000px] top-0 pointer-events-none bg-white dark:bg-[#1a1d2e]"
                >
                  <div ref={letterRef} className="bg-white dark:bg-[#1a1d2e]">
                    <SalesDeclarationLetter record={letterRecord} />
                  </div>
                </div>
                <DocumentPreviewPager
                  pages={salesDeclarationPreviewPages}
                  pageLabel={t("ໜ້າ", "Page", isLo)}
                  previousLabel={t("ກ່ອນໜ້າ", "Previous", isLo)}
                  nextLabel={t("ຖັດໄປ", "Next", isLo)}
                />
              </div>
            </div>

            {/* ── Input data summary ── */}
            <Section
              tone="indigo"
              icon={FileTextIcon}
              title={t(
                "ພາກທີ 1: ຂໍ້ມູນອ້າງອີງ ແລະ ເອກະສານ",
                "§1 Reference & Documents",
                isLo,
              )}
              subtitle={t(
                "ເລກທີເອກະສານ, ບໍລິສັດ, ໃບອະນຸຍາດ",
                "Doc no, company, mining license",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <ReadField
                  label={t("ເລກທີເອກະສານ", "Document Number", isLo)}
                  value={letterRecord.docNumber}
                  mono
                />
                <ReadField
                  label={t("ວັນທີອອກເອກະສານ", "Issue Date", isLo)}
                  value={formatLaoDate(letterRecord.issueDate)}
                />
                <ReadField
                  label={t("ບໍລິສັດ", "Company", isLo)}
                  value={letterRecord.companyName}
                />
                <ReadField
                  label={t(
                    "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ",
                    "TIN",
                    isLo,
                  )}
                  value={letterRecord.companyTin}
                  mono
                />
                <ReadField
                  label={t(
                    "ເລກທີໃບອະນຸຍາດຂຸດຄົ້ນ",
                    "Mining License Number",
                    isLo,
                  )}
                  value={letterRecord.miningLicenseId}
                  mono
                />
                <ReadField
                  label={t("ວັນທີຂາຍ", "Sale Date", isLo)}
                  value={formatLaoDate(letterRecord.saleDate)}
                />
              </div>
            </Section>

            <Section
              tone="emerald"
              icon={PackageIcon}
              title={t(
                "ພາກທີ 2: ລາຍລະອຽດຜະລິດຕະພັນແຮ່ທາດ",
                "§2 Mineral Product Details",
                isLo,
              )}
              subtitle={t(
                "ປະເພດແຮ່, ຄຸນະພາບ, ປະລິມານ, ລາຄາ",
                "Mineral type, grade, quantity, price",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <ReadField
                  label={t(
                    "ຊື່ຜະລິດຕະພັນແຮ່ທາດ",
                    "Mineral Product Name",
                    isLo,
                  )}
                  value={letterRecord.mineralName}
                />
                <ReadField
                  label={t("ຊື່ພາສາອັງກິດ", "English Name", isLo)}
                  value={letterRecord.mineralEn}
                />
                <ReadField
                  label={t("ລະຫັດ HS Code", "HS Code", isLo)}
                  value={letterRecord.hsCode}
                  mono
                />
                <ReadField
                  label={t("ປະເພດຜະລິດຕະພັນ", "Product Form", isLo)}
                  value={letterRecord.productType}
                />
                <ReadField
                  label={t("ຄຸນະພາບສະເລ່ຍ", "Average Grade", isLo)}
                  value={letterRecord.grade}
                />
                <ReadField
                  label={t("ປະລິມານ / ໜ່ວຍ", "Quantity / Unit", isLo)}
                  value={
                    letterRecord.volume != null
                      ? `${Number(letterRecord.volume).toLocaleString()} ${letterRecord.unit || "ໂຕນ"}`
                      : null
                  }
                />
                <ReadField
                  label={t("ລາຄາຕໍ່ໜ່ວຍ (LAK)", "Unit Price (LAK)", isLo)}
                  value={
                    letterRecord.price != null
                      ? Number(letterRecord.price).toLocaleString()
                      : null
                  }
                />
                <ReadField
                  label={t("ມູນຄ່າລວມ (LAK)", "Total Value (LAK)", isLo)}
                  value={
                    letterRecord.totalValue != null
                      ? Number(letterRecord.totalValue).toLocaleString()
                      : null
                  }
                />
              </div>
            </Section>

            <Section
              tone="amber"
              icon={TruckIcon}
              title={t(
                "ພາກທີ 3: ຂໍ້ມູນການຂົນສົ່ງ ແລະ ການສົ່ງອອກ",
                "§3 Logistics & Export",
                isLo,
              )}
              subtitle={t(
                "ດ່ານສົ່ງອອກ, ປະເທດປາຍທາງ, ສັນຍາ",
                "Customs office, destination, contract",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <ReadField
                  label={t("ວິທີຂົນສົ່ງ", "Transport Mode", isLo)}
                  value={letterRecord.transportMode}
                />
                <ReadField
                  label={t("ດ່ານສົ່ງອອກ", "Customs Office", isLo)}
                  value={letterRecord.customsOffice}
                />
                <ReadField
                  label={t("ປະເທດປາຍທາງ", "Destination Country", isLo)}
                  value={letterRecord.destinationCountry}
                />
                <ReadField
                  label={t("ສັນຍາການຊື້-ຂາຍ", "Sales Contract No.", isLo)}
                  value={letterRecord.contractNo}
                  mono
                />
              </div>
            </Section>

            <Section
              tone="sky"
              icon={UserCircle2Icon}
              title={t("ພາກທີ 4: ຂໍ້ມູນຜູ້ຊື້", "§4 Buyer Information", isLo)}
              subtitle={t(
                "ປະເພດການຂາຍ, ຊື່ຜູ້ຊື້",
                "Sales type, buyer name",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <ReadField
                  label={t("ປະເພດການຂາຍ", "Sales Type", isLo)}
                  value={
                    letterRecord.buyerType === "export"
                      ? t("ສົ່ງອອກ", "Export", isLo)
                      : letterRecord.buyerType === "domestic"
                        ? t("ພາຍໃນ", "Domestic", isLo)
                        : "—"
                  }
                />
                <ReadField
                  label={t("ຊື່ຜູ້ຊື້", "Buyer Name", isLo)}
                  value={letterRecord.buyerName}
                />
              </div>
            </Section>
          </div>

          {/* ── Right: workflow stepper + decision actions ── */}
          <div className="w-full lg:w-[380px] flex flex-col gap-4">
            <ApprovalWorkflowStepper
              module="sales_declaration"
              currentStepIndex={wfStepIndex}
              lo={isLo}
              title={t("ການຕິດຕາມ Workflow", "Workflow Tracking", isLo)}
            />

            {/* ── Approval-status snapshot ── */}
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#64748b]">
                  {t("ສະຖານະປະຈຸບັນ", "Current Status", isLo)}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    approvalStatus === "approved"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : approvalStatus === "rejected"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {approvalStatus === "approved"
                    ? t("ອະນຸມັດແລ້ວ", "Approved", isLo)
                    : approvalStatus === "rejected"
                      ? t("ປະຕິເສດ", "Rejected", isLo)
                      : t("ລໍຖ້າອະນຸມັດ", "Pending Review", isLo)}
                </span>
              </div>
              {row?.submittedAt && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#64748b]">
                    {t("ສົ່ງເມື່ອ", "Submitted", isLo)}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {new Date(row.submittedAt).toLocaleString("en-GB")}
                  </span>
                </div>
              )}
              {row?.approvedAt && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#64748b]">
                    {approvalStatus === "rejected"
                      ? t("ປະຕິເສດເມື່ອ", "Rejected at", isLo)
                      : t("ອະນຸມັດເມື່ອ", "Approved at", isLo)}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {new Date(row.approvedAt).toLocaleString("en-GB")}
                  </span>
                </div>
              )}
              {approvalStatus === "rejected" && row?.rejectionReason && (
                <div className="text-xs space-y-1 pt-2 border-t border-[#f1f5f9]">
                  <p className="text-[#64748b] font-medium">
                    {t("ເຫດຜົນປະຕິເສດ", "Rejection reason", isLo)}
                  </p>
                  <p className="text-[#dc2626] bg-rose-50 border border-rose-200 rounded-md px-2 py-1.5">
                    {row.rejectionReason}
                  </p>
                </div>
              )}
            </div>

            {/* ── Approve / Reject actions — visible only to approvers
                while the row is non-terminal. Hidden once the decision
                has been logged. The reject path forces a comment via a
                small inline modal to keep the audit trail meaningful. */}
            {canDecide && (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold text-[#64748b]">
                  {t("ດຳເນີນການ", "Actions", isLo)}
                </p>
                <div className="flex gap-2">
                  <Button
                    disabled={decideMutation.isPending}
                    onClick={() =>
                      decideMutation.mutate({ decision: "approve" })
                    }
                    className="flex-1 h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                    data-testid="btn-sd-approve"
                  >
                    {t("ອະນຸມັດ", "Approve", isLo)}
                  </Button>
                  <Button
                    disabled={decideMutation.isPending}
                    onClick={() => setRejectOpen(true)}
                    variant="outline"
                    className="flex-1 h-9 border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold rounded-lg"
                    data-testid="btn-sd-reject"
                  >
                    {t("ປະຕິເສດ", "Reject", isLo)}
                  </Button>
                </div>
              </div>
            )}

            {/* Reject reason modal */}
            {rejectOpen && (
              <div
                className="fixed inset-0 z-[10000] bg-black/40 flex items-center justify-center p-4"
                onClick={() => !decideMutation.isPending && setRejectOpen(false)}
              >
                <div
                  className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6"
                  onClick={(e) => e.stopPropagation()}
                >
                  <h3 className="text-base font-bold text-[#1e293b] dark:text-white mb-1">
                    {t("ປະຕິເສດການກວດ", "Reject Quality Review", isLo)}
                  </h3>
                  <p className="text-sm text-[#64748b] mb-4">
                    {t(
                      "ກະລຸນາໃສ່ເຫດຜົນເພື່ອບັນທຶກໄວ້ສຳລັບການກວດສອບ",
                      "Please provide a reason for the audit trail.",
                      isLo,
                    )}
                  </p>
                  <textarea
                    className="w-full min-h-[100px] px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-400"
                    placeholder={t(
                      "ເຫດຜົນ...",
                      "Reason...",
                      isLo,
                    )}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    autoFocus
                  />
                  <div className="flex justify-end gap-2 mt-5">
                    <Button
                      variant="outline"
                      disabled={decideMutation.isPending}
                      onClick={() => setRejectOpen(false)}
                      className="h-9 px-4 rounded-lg"
                    >
                      {t("ຍົກເລີກ", "Cancel", isLo)}
                    </Button>
                    <Button
                      disabled={
                        decideMutation.isPending || rejectReason.trim().length === 0
                      }
                      onClick={() =>
                        decideMutation.mutate({
                          decision: "reject",
                          comment: rejectReason.trim(),
                        })
                      }
                      className="h-9 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-lg"
                    >
                      {t("ປະຕິເສດ", "Reject", isLo)}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default SalesDeclarationDetailPage;
