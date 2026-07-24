import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import { cn } from "@admin/lib/utils";

interface StepProps {
  onNext: () => void;
  onBack: () => void;
}

const CATEGORIES = [
  "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ",
  "ພະນັກງານອາຊີບ ແລະ ພະນັກງານວິຊາການ",
  "ກຳມະກອນ",
  "ກຳມະກອນລາຍວັນ",
];

export function Step7Labor({ onNext, onBack }: StepProps) {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-slate-900">
            ແຜນການໃຊ້ແຮງງານ
          </h3>
          <p className="mt-0.5 text-sm text-slate-500">
            ຈຳນວນພະນັກງານ ແລະ ການຈ່າຍເງິນເດືອນຕາມປະເພດ
          </p>
        </div>

        <div className="space-y-8">
          {CATEGORIES.map((title, idx) => (
            <CategorySection key={idx} number={idx + 1} title={title} />
          ))}
        </div>
      </section>

      <div className="flex items-center justify-between border-t pt-5">
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft />
          ກັບຄືນ
        </Button>
        <Button
          onClick={onNext}
          className="bg-[#4f46e5] text-white hover:bg-[#4338ca]"
        >
          ສົ່ງຂໍ້ມູນຍຶນຍັນບໍລິສັດ
          <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

function CategorySection({
  number,
  title,
}: {
  number: number;
  title: string;
}) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid size-7 place-items-center rounded-full bg-[#4f46e5] text-xs font-bold text-white">
          {number}
        </span>
        <h4 className="text-base font-bold text-slate-900">{title}</h4>
      </div>

      <div className="space-y-4 pl-10">
        {/* Lao staff card */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
          <h5 className="mb-4 text-sm font-semibold text-slate-900">ຄົນລາວ</h5>

          <div className="space-y-5">
            <SubRow
              title="ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)"
              required
            />
            <SubRow title="ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງອື່ນໆ)" />

            <PaymentRow />
          </div>
        </div>

        {/* Foreign staff card */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
          <h5 className="mb-4 text-sm font-semibold text-slate-900">
            ຄົນຕ່າງປະເທດ
          </h5>

          <div className="space-y-5">
            <SubRow title="ຄົນຕ່າງປະເທດ" required />
            <PaymentRow />
          </div>
        </div>
      </div>
    </div>
  );
}

function SubRow({
  title,
  required,
}: {
  title: string;
  required?: boolean;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-slate-700">{title}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FieldCol>
          <Label className="text-slate-500">
            ຈຳນວນຜູ້ຍິງ {required && <span className="text-red-500">*</span>}
          </Label>
          <Input
            placeholder="0"
            className="rounded-xl border-slate-200 bg-white"
          />
        </FieldCol>
        <FieldCol>
          <Label className="text-slate-500">
            ຈຳນວນຜູ້ຊາຍ {required && <span className="text-red-500">*</span>}
          </Label>
          <Input
            placeholder="0"
            className="rounded-xl border-slate-200 bg-white"
          />
        </FieldCol>
      </div>
    </div>
  );
}

function PaymentRow() {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-slate-700">ການຈ່າຍເງິນເດືອນ</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <FieldCol>
          <Label className="text-slate-500">ປັ້ນເງິນຕ່ຳສຸດ</Label>
          <CurrencyInput />
        </FieldCol>
        <FieldCol>
          <Label className="text-slate-500">ປັ້ນເງິນສູງສຸດ</Label>
          <CurrencyInput />
        </FieldCol>
        <FieldCol>
          <Label className="text-slate-500">ປັ້ນເງິນສະເລ່ຍ</Label>
          <CurrencyInput />
        </FieldCol>
      </div>
    </div>
  );
}

function CurrencyInput() {
  return (
    <div className="flex gap-2">
      <Input
        placeholder="0.00"
        className="rounded-xl border-slate-200 bg-white"
      />
      <Select defaultValue="LAK">
        <SelectTrigger className="w-24 rounded-xl border-slate-200 bg-white">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="LAK">LAK</SelectItem>
          <SelectItem value="USD">USD</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function FieldCol({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("space-y-1.5", className)}>{children}</div>;
}
