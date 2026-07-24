import {
  ArrowRightIcon,
  CalculatorIcon,
  FileCheck2Icon,
  PencilIcon,
  ReceiptTextIcon,
  StampIcon,
  TruckIcon,
} from "lucide-react";

/**
 * ຂັ້ນຕອນການຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ — read-only reference visualization of the
 * 5-step resource-calculation movement flow (AI-266/AI-268). It documents, for
 * each step, the internal status, the acting position + owning department (ກົມ),
 * and the official document(s) produced. It is intentionally NOT a live tracker
 * for a single record — the per-record timeline lives on the detail page
 * (/resource-calculation/:id). This panel gives admins the canonical map of the
 * cross-department signing chain the requester locked.
 *
 * Status keys mirror the backend contract set (resource-movement-workflow.ts):
 *   awaiting_calculation → pending_dept_head → pending_director →
 *   pending_payment → pending_issuance → issued
 *
 * Department binding (locked, AI-266 requester confirmation 2026-07-14):
 *   ຜູ້ຄິດໄລ່ (asset) → ຫົວໜ້າພະແນກ (tax) → ຫົວໜ້າກົມ (tax);
 *   ໃບຢັ້ງຢືນມອບພັນທະ signed by ຫົວໜ້າກົມ ກົມສ່ວຍສາອາກອນ (tax);
 *   ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍ signed by ຫົວໜ້າກົມ ກົມຄຸ້ມຄອງຊັບສິນ (asset).
 */

type Dept = "asset" | "tax" | "company" | "system";

interface MovementStep {
  step: number;
  status: string;
  titleLo: string;
  titleEn: string;
  actorLo: string;
  actorEn: string;
  dept: Dept;
  Icon: typeof CalculatorIcon;
  docsLo: string[];
  docsEn: string[];
}

/** Canonical, spec-locked 5-step movement chain. Exported for reuse/tests. */
export const RESOURCE_MOVEMENT_OVERVIEW_STEPS: MovementStep[] = [
  {
    step: 1,
    status: "awaiting_calculation",
    titleLo: "ຄິດໄລ່ ແລະ ເຊັນ ໜັງສືຄິດໄລ່",
    titleEn: "Calculate & sign the calculation letter",
    actorLo: "ຜູ້ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    actorEn: "Resource-fee calculator",
    dept: "asset",
    Icon: CalculatorIcon,
    docsLo: ["ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ (ເຊັນ 1/3)"],
    docsEn: ["Resource-fee calculation letter (signature 1/3)"],
  },
  {
    step: 2,
    status: "pending_dept_head",
    titleLo: "ຫົວໜ້າພະແນກ ກວດສອບ ແລະ ເຊັນ OTP",
    titleEn: "Section head reviews & OTP-signs",
    actorLo: "ຫົວໜ້າພະແນກ",
    actorEn: "Section head",
    dept: "tax",
    Icon: FileCheck2Icon,
    docsLo: ["ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ (ເຊັນ 2/3)"],
    docsEn: ["Resource-fee calculation letter (signature 2/3)"],
  },
  {
    step: 3,
    status: "pending_director",
    titleLo: "ຫົວໜ້າກົມ ອອກໜັງສືຄິດໄລ່ → ອອກ QR TaxRIS",
    titleEn: "Director issues the letter → generate TaxRIS QR",
    actorLo: "ຫົວໜ້າກົມ",
    actorEn: "Director general",
    dept: "tax",
    Icon: StampIcon,
    docsLo: ["ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ (ເຊັນ 3/3)"],
    docsEn: ["Resource-fee calculation letter (signature 3/3)"],
  },
  {
    step: 4,
    status: "pending_payment",
    titleLo: "ບໍລິສັດ ສະແກນຈ່າຍ QR (TaxRIS)",
    titleEn: "Company scans & pays the QR (TaxRIS)",
    actorLo: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
    actorEn: "Company (applicant)",
    dept: "company",
    Icon: ReceiptTextIcon,
    docsLo: [
      "ຫຼັກຖານຊຳລະ TaxRIS (ອັດຕະໂນມັດ)",
      "ໃບຢັ້ງຢືນການມອບພັນທະ (ຫົວໜ້າກົມ ກົມສ່ວຍສາອາກອນ)",
    ],
    docsEn: [
      "TaxRIS payment receipt (auto)",
      "Commitment certificate (Tax dept. director)",
    ],
  },
  {
    step: 5,
    status: "issued",
    titleLo: "ອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ",
    titleEn: "Issue the mineral-movement certificate",
    actorLo: "ຫົວໜ້າກົມ ກົມຄຸ້ມຄອງຊັບສິນ (ອັດຕະໂນມັດ)",
    actorEn: "State-assets dept. director (auto)",
    dept: "asset",
    Icon: TruckIcon,
    docsLo: ["ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ"],
    docsEn: ["Mineral-movement certificate"],
  },
];

const DEPT_STYLE: Record<
  Dept,
  { lo: string; en: string; badge: string; ring: string; icon: string }
> = {
  asset: {
    lo: "ກົມຄຸ້ມຄອງຊັບສິນ",
    en: "State Assets Dept.",
    badge: "bg-[#eef2ff] text-[#4f46e5]",
    ring: "border-[#c7d2fe] dark:border-[#312e5f]",
    icon: "bg-[#eef2ff] text-[#4f46e5]",
  },
  tax: {
    lo: "ກົມສ່ວຍສາອາກອນ",
    en: "Tax / Revenue Dept.",
    badge: "bg-[#fef3c7] text-[#b45309]",
    ring: "border-[#fde68a]",
    icon: "bg-[#fef3c7] text-[#b45309]",
  },
  company: {
    lo: "ບໍລິສັດ",
    en: "Company",
    badge: "bg-[#dcfce7] text-[#15803d]",
    ring: "border-[#bbf7d0]",
    icon: "bg-[#dcfce7] text-[#15803d]",
  },
  system: {
    lo: "ລະບົບ MTS",
    en: "MTS System",
    badge: "bg-[#f1f5f9] text-[#475569]",
    ring: "border-[#e2e8f0] dark:border-[#2d3348]",
    icon: "bg-[#f1f5f9] text-[#475569]",
  },
};

/** Minimal slice of the ApprovalWorkflowPage `Workflow` shape we consume. */
interface EditableWorkflowLike {
  id: string;
  name: string;
  steps: Array<{
    name?: string;
    approver?: string;
    role?: string;
    approverUsers?: Array<{ name?: string }>;
  }>;
}

export function ResourceMovementWorkflowOverview({
  lo = true,
  workflow,
  onEdit,
}: {
  lo?: boolean;
  /** DB-backed workflow (module `resource_movement`). When present its step
   *  names/approvers REPLACE the hardcoded canonical text, so edits made via
   *  the standard workflow editor show up here immediately. */
  workflow?: EditableWorkflowLike;
  onEdit?: (wf: EditableWorkflowLike) => void;
}) {
  // Merge: DB step (name/approver) wins; canonical entry keeps supplying the
  // icon, department color and issued-documents metadata by position.
  const steps = RESOURCE_MOVEMENT_OVERVIEW_STEPS.map((canon, i) => {
    const db = workflow?.steps?.[i];
    const dbActor =
      db?.approverUsers?.[0]?.name || db?.approver || db?.role || "";
    return {
      ...canon,
      titleLo: db?.name || canon.titleLo,
      titleEn: db?.name || canon.titleEn,
      actorLo: dbActor || canon.actorLo,
      actorEn: dbActor || canon.actorEn,
    };
  });
  // Extra steps added in the editor beyond the canonical five still render
  // (with a neutral style) so the overview never hides configured steps.
  const extras = (workflow?.steps ?? []).slice(
    RESOURCE_MOVEMENT_OVERVIEW_STEPS.length,
  );

  return (
    <section
      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5 mb-6"
      aria-label={lo ? "ຂັ້ນຕອນການຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral movement tracking steps"}
    >
      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <TruckIcon className="w-5 h-5 text-[#4f46e5]" />
            <h2 className="text-[16px] font-bold text-[#1e293b] dark:text-white">
              {lo
                ? "ຂັ້ນຕອນການຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ"
                : "Mineral Movement Tracking — 5 steps"}
            </h2>
          </div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
            {lo
              ? "ຂັ້ນຕອນ 5 ບາດກ້າວ ຈາກ ໜັງສືຄິດໄລ່ ຫາ ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ (ຂ້າມ 2 ກົມ)"
              : "5-step chain from the calculation letter to the movement certificate (across 2 departments)"}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DeptLegend lo={lo} />
          {workflow && onEdit && (
            <button
              onClick={() => onEdit(workflow)}
              data-testid="edit-resource-movement-workflow"
              className="h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs flex items-center gap-1 transition-colors"
            >
              <PencilIcon className="w-3.5 h-3.5" />
              {lo ? "ແກ້ໄຂ" : "Edit"}
            </button>
          )}
        </div>
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {steps.map((s, idx) => {
          const dept = DEPT_STYLE[s.dept];
          const StepIcon = s.Icon;
          return (
            <li key={s.status} className="relative">
              <div
                className={`h-full flex flex-col rounded-xl border ${dept.ring} bg-[#fafbff] dark:bg-[#141726] p-3`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#4f46e5] text-white text-xs font-bold shrink-0">
                    {s.step}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-lg ${dept.icon}`}
                  >
                    <StepIcon className="w-4 h-4" />
                  </span>
                  <code className="text-[10px] text-[#94a3b8] break-all">
                    {s.status}
                  </code>
                </div>

                <p className="text-[13px] font-semibold text-[#1e293b] dark:text-white leading-snug">
                  {lo ? s.titleLo : s.titleEn}
                </p>

                <p className="text-[12px] text-[#475569] dark:text-[#cbd5e1] mt-1">
                  {lo ? s.actorLo : s.actorEn}
                </p>

                <span
                  className={`inline-flex items-center self-start px-2 py-0.5 rounded-md text-[11px] font-medium mt-1.5 ${dept.badge}`}
                >
                  {lo ? dept.lo : dept.en}
                </span>

                <div className="mt-2.5 pt-2.5 border-t border-dashed border-[#e2e8f0] dark:border-[#2d3348]">
                  <p className="text-[10px] uppercase tracking-wide text-[#94a3b8] mb-1">
                    {lo ? "ເອກສານທີ່ອອກ" : "Documents issued"}
                  </p>
                  <ul className="space-y-1">
                    {(lo ? s.docsLo : s.docsEn).map((d) => (
                      <li
                        key={d}
                        className="flex items-start gap-1.5 text-[11px] text-[#334155] dark:text-[#e2e8f0]"
                      >
                        <FileCheck2Icon className="w-3 h-3 mt-[2px] text-[#16a34a] shrink-0" />
                        <span className="leading-snug">{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {idx < steps.length - 1 && (
                <ArrowRightIcon className="hidden xl:block absolute top-6 -right-[11px] w-4 h-4 text-[#cbd5e1] z-10" />
              )}
            </li>
          );
        })}
      </ol>

      {extras.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {extras.map((s, i) => (
            <span
              key={`extra-${i}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#fafbff] dark:bg-[#141726] text-[12px] text-[#334155] dark:text-[#e2e8f0]"
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#4f46e5] text-white text-[10px] font-bold">
                {RESOURCE_MOVEMENT_OVERVIEW_STEPS.length + i + 1}
              </span>
              {s.name || "—"}
              {(s.approverUsers?.[0]?.name || s.approver) && (
                <span className="text-[#94a3b8]">
                  · {s.approverUsers?.[0]?.name || s.approver}
                </span>
              )}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function DeptLegend({ lo }: { lo: boolean }) {
  const entries: Dept[] = ["asset", "tax", "company"];
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {entries.map((d) => (
        <span
          key={d}
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium ${DEPT_STYLE[d].badge}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          {lo ? DEPT_STYLE[d].lo : DEPT_STYLE[d].en}
        </span>
      ))}
    </div>
  );
}

export default ResourceMovementWorkflowOverview;
