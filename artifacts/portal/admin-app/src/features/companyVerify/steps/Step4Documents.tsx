import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Upload,
  Eye,
  Trash2,
  FileText,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import { Textarea } from "@admin/components/ui/textarea";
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

const SECTION_1_ITEMS = [
  "ເອກະສານທະບຽນວິສາຫະກິດ",
  "ເອກະສານຍຸດທະສາດ",
  "ໃບຢັ້ງຢືນການຮ່ວມມືທຸລະກິດ (ຖ້າຍ່ວນຮ່ວມ)",
  "ບົດບຶນຍ່າວນໂຄງການພັດທະນາ ບໍ່ ແຮ່ນລີງຍຸດ - ຄຸດຄົ້ນ",
  "ໃບຢັ້ງຢືນກອບຮັບຢ່າງປະຈຳປີ",
];

const SECTION_2_ITEMS = [
  "ສັນຍາສຳປະທານເບື້ອງເບີນຂຸດຄົ້ນ - ສຳຫຼວດອອກອອກ",
  "ສັນຍາການຍາຄົມຄົ້ນບໍ່ສຳຫຼວດອອກອອກ",
];

const SECTION_3_ITEMS = [
  "ເອກະສານສຳປະທານຄຸດຄົ້ນ-ນຳໄຊ້",
  "ຂໍ້ມູນພັນທະຍຶດໝັ້ນຕໍ່ການພັດທະນາແຮ່",
  "ເອກະສານປະເມີນເບື້ອງເບີນເບີນ",
  "ເອກະສານປະເມີນຂຸດຄົ້ນຂະຫຍາຍແຫລ່ - ຫາງແຮ່ທາດ ແລະ ສະຄ່ອຂກສິລະບັດ",
  "ບົດໄຫມການຄາດຄະເນ (PSI)",
  "ບົດໄຫມການເບື້ອງເບີນ ຂອງສະຄ່ອມຄ້ອມ ແລະ ສິ່ງແວດລ້ອມ (ESIA)",
];

const OBLIGATION_ROWS = [
  "ຄ່າພາກຫຼວງ",
  "ຄ່າທີ່ດິນສຳປະທານ",
  "ຄ່າທີ່ດິນສຳປະທານສຸນ",
  "ປັ້ນເງິນລາຍວັນ",
  "ປັ້ນຕົ້ມສະບລາ",
  "ປັ້ນໄຖ່ນຸ້ກຕົນເຊີຍມ",
];

export function Step4Documents({ onNext, onBack }: StepProps) {
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({
    1: true,
    2: false,
    3: false,
  });

  const toggle = (n: number) =>
    setOpenSections((prev) => ({ ...prev, [n]: !prev[n] }));

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-slate-900">
            ຂໍ້ມູນເອກະສານ ແລະ ໃບອະນຸຍາດ (ລວມທັງຂໍ້ມູນການປະຕິບັດພັນທະຕິດພັນ)
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            ກະລຸນາອັບໂຫຼດຂໍ້ມູນເອກະສານ ແລະ ຂໍ້ມູນໃບອະນຸຍາດຂອງທ່ານໃຫ້ຄົບຖ້ວນ
          </p>
        </div>

        <div className="space-y-4">
          {/* ───── Section 1 ───── */}
          <CategoryCard
            number={1}
            title="ໝວດທີ 1 — ເອກະສານທະບຽນທຸລະກິດ"
            color="purple"
            open={openSections[1]}
            onToggle={() => toggle(1)}
          >
            <div className="space-y-6">
              {SECTION_1_ITEMS.map((title, idx) => (
                <DocSubItem key={idx} index={idx + 1} title={title} />
              ))}
            </div>
          </CategoryCard>

          {/* ───── Section 2 ───── */}
          <CategoryCard
            number={2}
            title="ໝວດທີ 2 — ສັນຍາສຳປະທານ"
            color="amber"
            open={openSections[2]}
            onToggle={() => toggle(2)}
          >
            <div className="space-y-6">
              {SECTION_2_ITEMS.map((title, idx) => (
                <DocSubItem key={idx} index={idx + 1} title={title} />
              ))}
            </div>
          </CategoryCard>

          {/* ───── Section 3 ───── */}
          <CategoryCard
            number={3}
            title="ໝວດທີ 3 — ເອກະສານຄຸດຄົ້ນ ແລະ ສິ່ງແວດລ້ອມ"
            color="emerald"
            open={openSections[3]}
            onToggle={() => toggle(3)}
          >
            <div className="space-y-6">
              {SECTION_3_ITEMS.map((title, idx) => (
                <div key={idx}>
                  <DocSubItem index={idx + 1} title={title} />
                  {idx === 1 && (
                    <ObligationGrid />
                  )}
                </div>
              ))}
            </div>
          </CategoryCard>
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

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

type CategoryColor = "purple" | "amber" | "emerald";

const COLOR_MAP: Record<
  CategoryColor,
  { header: string; pill: string; pillText: string }
> = {
  purple: {
    header: "bg-purple-100 text-purple-900",
    pill: "bg-purple-200 text-purple-900",
    pillText: "text-purple-900",
  },
  amber: {
    header: "bg-amber-100 text-amber-900",
    pill: "bg-amber-200 text-amber-900",
    pillText: "text-amber-900",
  },
  emerald: {
    header: "bg-emerald-100 text-emerald-900",
    pill: "bg-emerald-200 text-emerald-900",
    pillText: "text-emerald-900",
  },
};

function CategoryCard({
  number,
  title,
  color,
  open,
  onToggle,
  children,
}: {
  number: number;
  title: string;
  color: CategoryColor;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const c = COLOR_MAP[color];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-center justify-between gap-3 px-5 py-4 text-left",
          c.header,
        )}
      >
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "grid size-7 place-items-center rounded-full text-xs font-bold",
              c.pill,
            )}
          >
            #{number}
          </span>
          <span className="text-base font-semibold">{title}</span>
        </div>
        <ChevronDown
          className={cn(
            "size-5 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && <div className="border-t border-slate-100 p-6">{children}</div>}
    </div>
  );
}

function DocSubItem({ index, title }: { index: number; title: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-5">
      <h5 className="mb-4 text-base font-semibold text-slate-900">
        {index}. {title}
      </h5>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FieldCol className="md:col-span-2">
          <Label className="text-slate-500">ເລກທີ່ເອກະສານ</Label>
          <Input
            placeholder="ປ້ອນເລກທີ່ເອກະສານ"
            className="rounded-xl border-slate-200 bg-white"
          />
        </FieldCol>

        <FieldCol>
          <Label className="text-slate-500">ວັນທີ່ອອກເອກະສານ</Label>
          <Input
            type="date"
            className="rounded-xl border-slate-200 bg-white"
          />
        </FieldCol>

        <FieldCol>
          <Label className="text-slate-500">ວັນທີ່ໝົດອາຍຸ</Label>
          <Input
            type="date"
            className="rounded-xl border-slate-200 bg-white"
          />
        </FieldCol>

        <FieldCol className="md:col-span-2">
          <Label className="text-slate-500">ເຫດຜົນທີ່ກ່ຽວຂ້ອງ</Label>
          <Textarea
            rows={3}
            placeholder="ປ້ອນເຫດຜົນ"
            className="rounded-xl border-slate-200 bg-white"
          />
        </FieldCol>
      </div>

      <div className="mt-4">
        <DropZone />
        <UploadedFileRow filename={`${title}.pdf`} size="422KB" />
      </div>
    </div>
  );
}

function ObligationGrid() {
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
      <h6 className="mb-4 text-sm font-semibold text-slate-900">
        ຂໍ້ມູນພັນທະການຈ່າຍ
      </h6>
      <div className="space-y-4">
        {OBLIGATION_ROWS.map((row) => (
          <div key={row} className="rounded-lg border border-slate-100 p-4">
            <p className="mb-3 text-sm font-medium text-slate-900">{row}</p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <FieldCol>
                <Label className="text-xs text-slate-500">ຍອດເງິນ</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="0.00"
                    className="rounded-xl border-slate-200"
                  />
                  <Select defaultValue="LAK">
                    <SelectTrigger className="w-24 rounded-xl border-slate-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LAK">LAK</SelectItem>
                      <SelectItem value="USD">USD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </FieldCol>
              <FieldCol>
                <Label className="text-xs text-slate-500">
                  ປີ່ນເທື່ອການຈ່າຍ
                </Label>
                <Select>
                  <SelectTrigger className="rounded-xl border-slate-200">
                    <SelectValue placeholder="ເລືອກ" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">ລາຍເດືອນ</SelectItem>
                    <SelectItem value="quarterly">ລາຍສາມເດືອນ</SelectItem>
                    <SelectItem value="yearly">ລາຍປີ</SelectItem>
                  </SelectContent>
                </Select>
              </FieldCol>
              <FieldCol>
                <Label className="text-xs text-slate-500">
                  ກຳນົດທີ່ກ່ຽວເລັງ
                </Label>
                <Input
                  type="date"
                  className="rounded-xl border-slate-200"
                />
              </FieldCol>
            </div>
          </div>
        ))}
      </div>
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

function DropZone() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
      <div className="grid size-10 place-items-center rounded-full bg-[#4f46e5]/10">
        <Upload className="size-5 text-[#4f46e5]" />
      </div>
      <p className="text-sm text-slate-700">
        <span className="font-semibold text-[#4f46e5]">ກົດເພື່ອອັບໂຫຼດ</span>{" "}
        ຫຼື ລາກໄຟລ໌ມາວາງທີ່ນີ້
      </p>
      <p className="text-xs text-slate-400">PDF, JPG, PNG (ສູງສຸດ 10MB)</p>
    </div>
  );
}

function UploadedFileRow({
  filename,
  size,
}: {
  filename: string;
  size: string;
}) {
  return (
    <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="grid size-9 place-items-center rounded-lg bg-red-50 text-red-500">
          <FileText className="size-4" />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-900">{filename}</p>
          <p className="text-xs text-slate-400">{size}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-slate-500"
        >
          <Eye className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-red-500 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  );
}
