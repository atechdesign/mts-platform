import { ArrowRight, FileClock } from "lucide-react";
import { Button } from "@admin/components/ui/button";

interface StepProps {
  onDone: () => void;
}

export function Step8Success({ onDone }: StepProps) {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-12">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="grid size-32 place-items-center rounded-2xl bg-amber-100">
            <FileClock className="size-16 text-amber-600" />
          </div>

          <h2 className="mt-6 text-2xl font-bold text-slate-900">
            ສົ່ງຂໍ້ມູນສຳເລັດແລ້ວ
          </h2>

          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500">
            ພວກເຮົາກຳລັງກວດສອບຂໍ້ມູນຂອງທ່ານ ລະບົບຈະແຈ້ງເຕືອນ
            ເມື່ອມີການຍຶນຍັນເອກະສານສຳເລັດ
          </p>

          <Button
            onClick={onDone}
            className="mt-8 bg-[#4f46e5] text-white hover:bg-[#4338ca]"
          >
            ເບິ່ງຂໍ້ມູນບໍລິສັດ
            <ArrowRight />
          </Button>
        </div>
      </section>
    </div>
  );
}
