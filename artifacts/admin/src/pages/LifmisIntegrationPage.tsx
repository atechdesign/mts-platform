/**
 * LifmisIntegrationPage — "ເຊື່ອມລະບົບ LIFMIS (Financial Management)".
 * ─────────────────────────────────────────────────────────────────
 * Tracks disbursement requests submitted to LIFMIS and reconciles
 * the responses against MTS's own document references. The view
 * surfaces six KPIs, an AI/OCR action pair in the header, and a
 * disbursement table with side-by-side MTS Ref ↔ LIFMIS Ref columns.
 *
 * v1 uses inline mock rows — backend wiring is a follow-up.
 */
import { useMemo, useState } from "react";
import {
  WalletIcon,
  ScanLineIcon,
  SparklesIcon,
  CheckCircle2Icon,
  ClockIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  CoinsIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";

/* ─── Types ───────────────────────────────────────────────────── */

type LifmisStatus =
  | "disbursed"
  | "pending"
  | "matched"
  | "rejected"
  | "returned";

interface LifmisRequest {
  id: string;
  ministryId: string;
  mtsRef: string;
  lifmisRef: string | null;
  beneficiary: string;
  purpose: string;
  amountLak: number;
  status: LifmisStatus;
  submittedAt: string;
}

const MOCK_REQUESTS: LifmisRequest[] = [
  {
    id: "DSB-2026-0001",
    ministryId: "min_finance",
    mtsRef: "MTS-CALC-97330",
    lifmisRef: "LFM-2026-001234",
    beneficiary: "ກົມການເງິນ — ກະຊວງການເງິນ",
    purpose: "ຄ່າຊັບພະຍາກອນ — ບໍລິສັດ ລາວ ພັດທະນາ",
    amountLak: 1_240_000_000,
    status: "matched",
    submittedAt: "2026-04-12",
  },
  {
    id: "DSB-2026-0002",
    ministryId: "min_finance",
    mtsRef: "MTS-CALC-97331",
    lifmisRef: "LFM-2026-001235",
    beneficiary: "ກົມການເງິນ — ກະຊວງການເງິນ",
    purpose: "ຄ່າສຳປະທານ Q1/2026",
    amountLak: 480_000_000,
    status: "disbursed",
    submittedAt: "2026-04-14",
  },
  {
    id: "DSB-2026-0003",
    ministryId: "min_finance",
    mtsRef: "MTS-CALC-97332",
    lifmisRef: null,
    beneficiary: "ກົມການເງິນ",
    purpose: "ຄ່າປັບໃໝການລະເມີດ",
    amountLak: 95_000_000,
    status: "pending",
    submittedAt: "2026-04-15",
  },
  {
    id: "DSB-2026-0004",
    ministryId: "min_finance",
    mtsRef: "MTS-CALC-97333",
    lifmisRef: "LFM-2026-001237",
    beneficiary: "ກົມການເງິນ",
    purpose: "ຄ່າຊັບພະຍາກອນ ບາຣາຍ",
    amountLak: 720_000_000,
    status: "rejected",
    submittedAt: "2026-04-18",
  },
  {
    id: "DSB-2026-0005",
    ministryId: "min_finance",
    mtsRef: "MTS-CALC-97334",
    lifmisRef: "LFM-2026-001238",
    beneficiary: "ກົມການເງິນ",
    purpose: "Royalty ທອງ — Q2/2026",
    amountLak: 2_150_000_000,
    status: "matched",
    submittedAt: "2026-04-20",
  },
  {
    id: "DSB-2026-0006",
    ministryId: "min_finance",
    mtsRef: "MTS-CALC-97335",
    lifmisRef: "LFM-2026-001240",
    beneficiary: "ກົມການເງິນ",
    purpose: "ສົ່ງຄືນເງິນເກີນຊຳລະ",
    amountLak: 35_000_000,
    status: "returned",
    submittedAt: "2026-04-22",
  },
];

const STATUS_META: Record<
  LifmisStatus,
  { lo: string; en: string; cls: string; icon: React.ReactNode }
> = {
  disbursed: {
    lo: "ເບີກແລ້ວ",
    en: "Disbursed",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <CheckCircle2Icon className="size-3" />,
  },
  pending: {
    lo: "ລໍຖ້າ",
    en: "Pending",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    icon: <ClockIcon className="size-3" />,
  },
  matched: {
    lo: "Matched",
    en: "Matched",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
    icon: <RefreshCwIcon className="size-3" />,
  },
  rejected: {
    lo: "ປະຕິເສດ",
    en: "Rejected",
    cls: "bg-red-50 text-red-700 border-red-200",
    icon: <AlertTriangleIcon className="size-3" />,
  },
  returned: {
    lo: "ສົ່ງຄືນ",
    en: "Returned",
    cls: "bg-slate-50 dark:bg-[#0f111a] text-slate-700 border-slate-200 dark:border-[#2d3348]",
    icon: <ArrowUpFromLineIcon className="size-3" />,
  },
};

const fmtLak = (n: number) =>
  new Intl.NumberFormat("lo-LA").format(n) + " ກີບ";

const fmtCount = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString("en-US") : "—";
};

function useLoggedInUser() {
  return useMemo(() => {
    try {
      const raw = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (raw)
        return JSON.parse(raw) as {
          name: string;
          role: string;
          email: string;
          ministryId?: string;
        };
    } catch {
      /* ignore */
    }
    return null;
  }, []);
}

/* ─── Page ────────────────────────────────────────────────────── */
export default function LifmisIntegrationPage(): JSX.Element {
  const { toast } = useToast();
  const user = useLoggedInUser();
  const isSuperAdmin = user?.role === "Super Admin";

  const visible = useMemo(() => {
    if (isSuperAdmin) return MOCK_REQUESTS;
    if (!user?.ministryId) return MOCK_REQUESTS;
    return MOCK_REQUESTS.filter(
      (r) => !r.ministryId || r.ministryId === user.ministryId,
    );
  }, [isSuperAdmin, user?.ministryId]);

  const [filterStatus, setFilterStatus] = useState<"all" | LifmisStatus>(
    "all",
  );

  const filtered = useMemo(
    () =>
      filterStatus === "all"
        ? visible
        : visible.filter((r) => r.status === filterStatus),
    [visible, filterStatus],
  );

  const totals = useMemo(() => {
    const counts = {
      total: visible.length,
      matched: visible.filter((r) => r.status === "matched").length,
      disbursed: visible.filter((r) => r.status === "disbursed").length,
      pending: visible.filter((r) => r.status === "pending").length,
      returned: visible.filter((r) => r.status === "returned").length,
      rejected: visible.filter((r) => r.status === "rejected").length,
    };
    const remainingBalance = visible
      .filter((r) => r.status === "pending" || r.status === "matched")
      .reduce((a, r) => a + r.amountLak, 0);
    return { ...counts, remainingBalance };
  }, [visible]);

  const fireAiCheck = () => {
    const mismatches = visible.filter(
      (r) => !r.lifmisRef || r.status === "rejected",
    ).length;
    toast({
      variant: mismatches > 0 ? "error" : "success",
      title:
        mismatches > 0
          ? `AI ກວດເຫັນ ${fmtCount(mismatches)} ລາຍການຍັງບໍ່ Match`
          : "AI ກວດແລ້ວ — ທຸກລາຍການຕົງກັບ LIFMIS",
      description: "ການກວດສອບອັດຕະໂນມັດໂດຍ MTS AI",
    });
  };

  const fireOcrScan = () => {
    toast({
      variant: "info",
      title: "OCR ກຳລັງສະແກນເອກະສານ",
      description:
        "ຂັ້ນຕອນນີ້ຈະຖືກກວດສອບເມື່ອການເຊື່ອມຕໍ່ Backend ສຳເລັດ",
    });
  };

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-5">
        <div className="flex items-start gap-3">
          <div className="size-11 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
            <WalletIcon className="size-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="font-bold text-[20px] text-[#0f172a] dark:text-white">
              ເຊື່ອມລະບົບ LIFMIS (ການເງິນ)
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5 max-w-[640px]">
              ຕິດຕາມໃບເອກະສານຂໍເບີກຈ່າຍ ແລະ map MTS Ref ກັບ LIFMIS Ref
              ເພື່ອບໍ່ໃຫ້ຕ້ອງເຂົ້າລະບົບຫຼັກທຸກຄັ້ງ.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={fireAiCheck}
            className="h-10 rounded-xl border-[#4f46e5]/40 text-[#4f46e5] gap-1.5"
          >
            <SparklesIcon className="size-4" />
            AI Checker
          </Button>
          <Button
            variant="outline"
            onClick={fireOcrScan}
            className="h-10 rounded-xl border-[#0891b2]/40 text-[#0891b2] gap-1.5"
          >
            <ScanLineIcon className="size-4" />
            OCR Scan
          </Button>
        </div>
      </div>

      {/* KPI cards (Company Management style) */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-5">
        <Kpi
          accentColor="#4f46e5"
          border="border-[#c7d2fe] dark:border-[#312e5f]"
          iconBg="bg-[#eef2ff]"
          iconColor="text-[#4f46e5]"
          icon={WalletIcon}
          label="ໃບຮ້ອງຂໍທັງໝົດ"
          value={fmtCount(totals.total)}
          sub="ລາຍການ"
        />
        <Kpi
          accentColor="#059669"
          border="border-[#bbf7d0]"
          iconBg="bg-[#f0fdf4]"
          iconColor="text-[#059669]"
          icon={CheckCircle2Icon}
          label="ອະນຸມັດແລ້ວ"
          value={fmtCount(totals.disbursed)}
          sub="ເບີກຈ່າຍສຳເລັດ"
        />
        <Kpi
          accentColor="#2563eb"
          border="border-[#bfdbfe]"
          iconBg="bg-[#eff6ff]"
          iconColor="text-[#2563eb]"
          icon={RefreshCwIcon}
          label="Matched"
          value={fmtCount(totals.matched)}
          sub="ຕົງກັບ LIFMIS"
        />
        <Kpi
          accentColor="#0891b2"
          border="border-[#a5f3fc]"
          iconBg="bg-[#ecfeff]"
          iconColor="text-[#0891b2]"
          icon={CoinsIcon}
          label="ຍອດຄົງເຫຼືອ"
          value={fmtLak(totals.remainingBalance)}
          sub="ກີບ"
        />
        <Kpi
          accentColor="#d97706"
          border="border-[#fde68a]"
          iconBg="bg-[#fffbeb]"
          iconColor="text-[#d97706]"
          icon={ArrowDownToLineIcon}
          label="ຮັບແລ້ວ"
          value={fmtCount(totals.disbursed + totals.matched)}
          sub="ລາຍການ"
        />
        <Kpi
          accentColor="#dc2626"
          border="border-[#fecaca]"
          iconBg="bg-[#fef2f2]"
          iconColor="text-[#dc2626]"
          icon={ArrowUpFromLineIcon}
          label="ສົ່ງຄືນ / ປະຕິເສດ"
          value={fmtCount(totals.returned + totals.rejected)}
          sub="ລາຍການ"
        />
      </div>

      {/* Disbursement table */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-[#f1f5f9] flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
              ໃບຂໍເບີກຈ່າຍ — Disbursement Tracking
            </h2>
            <p className="text-[10.5px] text-[#94a3b8] mt-0.5">
              MTS Ref ↔ LIFMIS Ref mapping
            </p>
          </div>
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as "all" | LifmisStatus)
            }
            className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs focus:outline-none focus:border-[#4f46e5]"
          >
            <option value="all">ສະຖານະທັງໝົດ</option>
            <option value="disbursed">ເບີກແລ້ວ</option>
            <option value="matched">Matched</option>
            <option value="pending">ລໍຖ້າ</option>
            <option value="rejected">ປະຕິເສດ</option>
            <option value="returned">ສົ່ງຄືນ</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  ລະຫັດ
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  MTS Ref
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  LIFMIS Ref
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b] hidden md:table-cell">
                  ວັດຖຸປະສົງ
                </th>
                <th className="text-right py-3 px-3 font-semibold text-[#64748b]">
                  ມູນຄ່າ
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  ສະຖານະ
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b] hidden lg:table-cell">
                  ວັນທີ່
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-[#94a3b8]"
                  >
                    ບໍ່ມີໃບຂໍເບີກຈ່າຍໃນຂອບເຂດທີ່ເລືອກ
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const meta = STATUS_META[r.status];
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <td className="py-3 px-3 font-mono text-[#4f46e5]">
                        {r.id}
                      </td>
                      <td className="py-3 px-3 font-mono text-[#475569]">
                        {r.mtsRef}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {r.lifmisRef ? (
                          <span className="inline-flex items-center gap-1.5 text-[#2563eb]">
                            <RefreshCwIcon className="size-3" />
                            {r.lifmisRef}
                          </span>
                        ) : (
                          <span className="text-[#cbd5e1]">— ຍັງບໍ່ Match</span>
                        )}
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-[#475569] truncate max-w-[280px]">
                        {r.purpose}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#1e293b] dark:text-white">
                        {fmtLak(r.amountLak)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.cls}`}
                        >
                          {meta.icon}
                          {meta.lo}
                        </span>
                      </td>
                      <td className="py-3 px-3 hidden lg:table-cell text-[11.5px] text-[#94a3b8]">
                        {new Date(r.submittedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * KPI card — Company Management visual contract:
 *   white surface, 2px coloured border, icon in a tinted square,
 *   small label, large bold value, tiny sub-label.
 */
function Kpi({
  accentColor,
  border,
  iconBg,
  iconColor,
  icon: Icon,
  label,
  value,
  sub,
}: {
  accentColor: string;
  border: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div
      className={`relative bg-white dark:bg-[#1a1d2e] rounded-2xl border-2 ${border} overflow-hidden`}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className={`${iconBg} rounded-xl p-2`}>
            <Icon className={`size-5 ${iconColor}`} />
          </div>
        </div>
        <p className="text-xs text-[#64748b]">{label}</p>
        <p
          className="font-extrabold text-[20px] mt-0.5 leading-none tabular-nums truncate"
          style={{ color: accentColor }}
        >
          {value}
        </p>
        {sub && (
          <p className="text-[10px] text-[#94a3b8] mt-1">{sub}</p>
        )}
      </div>
    </div>
  );
}
