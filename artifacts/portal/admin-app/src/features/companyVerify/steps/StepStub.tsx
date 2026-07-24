import { ArrowLeft, ArrowRight, Hammer } from "lucide-react";
import { Button } from "@admin/components/ui/button";

interface StepStubProps {
  stepNumber: number;
  totalSteps: number;
  title: string;
  description: string;
  whatItWillContain: string[];
  sourceReference: string;
  onNext: () => void;
  onBack: () => void;
  isLastStep?: boolean;
}

/**
 * Placeholder shown for steps 3–7 that haven't been ported from
 * src/features/companyVerify (Next.js + MUI) to admin-app (shadcn/ui) yet.
 *
 * Showing what's coming + a clear stub is better UX than EmptyModuleStub
 * because the user can still navigate forward (it auto-advances on submit)
 * without losing the wizard flow context, and they understand what data
 * they will be asked for when this step is implemented.
 */
export function StepStub({
  stepNumber,
  totalSteps,
  title,
  description,
  whatItWillContain,
  sourceReference,
  onNext,
  onBack,
  isLastStep = false,
}: StepStubProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="flex items-start gap-4 rounded-xl border border-amber-200 bg-amber-50/60 p-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-100">
          <Hammer className="size-5 text-amber-700" />
        </div>
        <div className="space-y-3">
          <div>
            <div className="font-semibold text-amber-900">
              ຂັ້ນທີ {stepNumber} — ກຳລັງພັດທະນາ
            </div>
            <div className="text-sm text-amber-800/80">
              ຟອມຂັ້ນນີ້ກຳລັງຖືກ port ມາຈາກ {sourceReference}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-900/70">
              ຂໍ້ມູນທີ່ຈະຖືກເກັບ:
            </div>
            <ul className="mt-2 space-y-1 text-sm text-amber-900/90">
              {whatItWillContain.map((item, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-amber-600">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t pt-5">
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft />
          ກັບຂັ້ນທີ {stepNumber - 1}
        </Button>
        <Button type="button" onClick={onNext}>
          {isLastStep ? "ສຳເລັດ ແລະ ສົ່ງເພື່ອທົບທວນ" : `ຂ້າມໄປຂັ້ນທີ ${stepNumber + 1}`}
          <ArrowRight />
        </Button>
      </div>

      <div className="text-center text-[11px] text-muted-foreground">
        ຂັ້ນທີ {stepNumber} ຈາກ {totalSteps}
      </div>
    </div>
  );
}
