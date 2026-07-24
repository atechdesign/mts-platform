import { useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import { cn } from "@admin/lib/utils";

interface StepProps {
  onNext: () => void;
  onBack: () => void;
}

export function Step6Equipment({ onNext, onBack }: StepProps) {
  const [internet, setInternet] = useState<"yes" | "no">("yes");
  const [egate, setEgate] = useState<"yes" | "no">("yes");
  const [cctv, setCctv] = useState<"yes" | "no">("yes");
  const [scale, setScale] = useState<"yes" | "no">("yes");

  return (
    <div className="space-y-8">
      {/* Card 1: Internet */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <SectionHeading
          title="ສັນຍານອິນເຕີເນັດ"
          subtitle="ສະຖານະຂອງສັນຍານອິນເຕີເນັດໃນພື້ນທີ່ໂຄງການ"
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <RadioCard
            selected={internet === "yes"}
            onClick={() => setInternet("yes")}
            label="ມີອິນເຕີເນັດ"
          />
          <RadioCard
            selected={internet === "no"}
            onClick={() => setInternet("no")}
            label="ບໍ່ມີອິນເຕີເນັດ"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4">
          <FieldCol>
            <Label className="text-slate-500">
              ບໍລິສັດທີ່ໃຫ້ບໍລິການອິນເຕີເນັດ{" "}
              <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="ຄົ້ນຫາບໍລິສັດ"
                className="rounded-xl border-slate-200 pl-9"
              />
            </div>
          </FieldCol>
          <FieldCol>
            <Label className="text-slate-500">ໝາຍເຫດ</Label>
            <Input
              placeholder="ປ້ອນໝາຍເຫດ"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
        </div>
      </section>

      {/* Card 2: E-gate */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <SectionHeading
          title="ລະບົບປະຕູອິເລັກໂຕມິກ (E-gate)"
          subtitle="ສະຖານະຂອງລະບົບປະຕູອັດຕະໂນມັດ"
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <RadioCard
            selected={egate === "yes"}
            onClick={() => setEgate("yes")}
            label="ມີລະບົບ E-gate"
          />
          <RadioCard
            selected={egate === "no"}
            onClick={() => setEgate("no")}
            label="ບໍ່ມີລະບົບ E-gate"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <FieldCol>
            <Label className="text-slate-500">ຈຳນວນ E-gate</Label>
            <Input
              placeholder="0"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
          <FieldCol>
            <Label className="text-slate-500">ລາຍລະອຽດ</Label>
            <Input
              placeholder="ປ້ອນລາຍລະອຽດ"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
        </div>
      </section>

      {/* Card 3: CCTV */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <SectionHeading
          title="ລະບົບກ້ອງວົງຈອນປິດ (CCTV)"
          subtitle="ສະຖານະຂອງລະບົບກ້ອງວົງຈອນປິດ"
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <RadioCard
            selected={cctv === "yes"}
            onClick={() => setCctv("yes")}
            label="ມີລະບົບກ້ອງວົງຈອນປິດ"
          />
          <RadioCard
            selected={cctv === "no"}
            onClick={() => setCctv("no")}
            label="ບໍ່ມີລະບົບກ້ອງວົງຈອນປິດ"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <FieldCol>
            <Label className="text-slate-500">ຈຳນວນກ້ອງວົງຈອນປິດ</Label>
            <Input
              placeholder="0"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
          <FieldCol>
            <Label className="text-slate-500">ລາຍລະອຽດ</Label>
            <Input
              placeholder="ປ້ອນລາຍລະອຽດ"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
        </div>
      </section>

      {/* Card 4: Scale */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <SectionHeading
          title="ລະບົບຕາຊັ່ງ"
          subtitle="ສະຖານະຂອງລະບົບຕາຊັ່ງ"
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <RadioCard
            selected={scale === "yes"}
            onClick={() => setScale("yes")}
            label="ມີລະບົບຕາຊັ່ງ"
          />
          <RadioCard
            selected={scale === "no"}
            onClick={() => setScale("no")}
            label="ບໍ່ມີລະບົບຕາຊັ່ງ"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <FieldCol>
            <Label className="text-slate-500">ຈຳນວນຕາຊັ່ງ</Label>
            <Input
              placeholder="0"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
          <FieldCol>
            <Label className="text-slate-500">ລາຍລະອຽດ</Label>
            <Input
              placeholder="ປ້ອນລາຍລະອຽດ"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>
        </div>
      </section>

      <div className="flex items-center justify-between border-t pt-5">
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft />
          ກັບຄືນ
        </Button>
        <Button onClick={onNext} className="bg-[#4f46e5] hover:bg-[#4338ca]">
          ດຳເນີນການຕໍ່
          <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-5">
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

function RadioCard({
  selected,
  onClick,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition",
        selected
          ? "border-indigo-500 bg-indigo-50"
          : "border-slate-200 bg-white hover:border-slate-300",
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full border-2",
          selected ? "border-indigo-500" : "border-slate-300",
        )}
      >
        {selected && (
          <span className="size-2.5 rounded-full bg-indigo-500" />
        )}
      </span>
      <span
        className={cn(
          "text-sm font-medium",
          selected ? "text-indigo-900" : "text-slate-700",
        )}
      >
        {label}
      </span>
    </button>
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
