import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Upload,
  Eye,
  Camera,
  ArrowUpToLine,
  FileText,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import { cn } from "@admin/lib/utils";

interface StepProps {
  onNext: () => void;
  onBack: () => void;
}

interface Machinery {
  id: string;
}

const INITIAL: Machinery[] = [{ id: "m-1" }, { id: "m-2" }];

export function Step5Machinery({ onNext, onBack }: StepProps) {
  const [machines, setMachines] = useState<Machinery[]>(INITIAL);

  const add = () =>
    setMachines((prev) => [...prev, { id: `m-${Date.now()}` }]);
  const remove = (id: string) =>
    setMachines((prev) => prev.filter((m) => m.id !== id));

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              ຂໍ້ມູນເຄື່ອງຈັກຂຸດຄົ້ນ
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              ລາຍການເຄື່ອງຈັກທີ່ໃຊ້ໃນໂຄງການ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={add}
              className="rounded-xl border-[#4f46e5]/40 text-[#4f46e5] hover:bg-[#4f46e5]/5"
            >
              <Plus className="size-4" />
              ເພີ່ມເຄື່ອງຈັກ
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl border-slate-200 text-slate-700"
            >
              <ArrowUpToLine className="size-4" />
              ນຳເຂົ້າລາຍການເຄື່ອງຈັກ
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {machines.map((m, idx) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <h4 className="text-base font-semibold text-slate-900">
                  ເຄື່ອງຈັກ #{idx + 1}
                </h4>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(m.id)}
                  className="text-red-500 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>

              <div className="flex items-start gap-5">
                {/* Image upload square */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="grid size-24 place-items-center rounded-xl border-2 border-dashed border-slate-300 bg-white">
                    <Camera className="size-6 text-slate-400" />
                  </div>
                  <span className="text-xs text-slate-500">ອັບໂຫຼດຮູບ</span>
                </div>

                <div className="flex-1">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <FieldCol>
                      <Label className="text-slate-500">ຊື່ເຄື່ອງຈັກ</Label>
                      <Input
                        placeholder="ປ້ອນຊື່ເຄື່ອງຈັກ"
                        className="rounded-xl border-slate-200 bg-white"
                      />
                    </FieldCol>
                    <FieldCol>
                      <Label className="text-slate-500">ຍີ່ຫໍ້ເຄື່ອງຈັກ</Label>
                      <Input
                        placeholder="ຍີ່ຫໍ້"
                        className="rounded-xl border-slate-200 bg-white"
                      />
                    </FieldCol>
                    <FieldCol>
                      <Label className="text-slate-500">ລຸ້ນ</Label>
                      <Input
                        placeholder="ລຸ້ນ"
                        className="rounded-xl border-slate-200 bg-white"
                      />
                    </FieldCol>
                    <FieldCol>
                      <Label className="text-slate-500">ປີທີ່ຜະລິດ</Label>
                      <Input
                        placeholder="YYYY"
                        className="rounded-xl border-slate-200 bg-white"
                      />
                    </FieldCol>
                    <FieldCol className="md:col-span-2">
                      <Label className="text-slate-500">ໝາຍເລກເຄື່ອງຈັກ</Label>
                      <Input
                        placeholder="ໝາຍເລກເຄື່ອງຈັກ"
                        className="rounded-xl border-slate-200 bg-white"
                      />
                    </FieldCol>
                  </div>

                  <div className="mt-4">
                    <DropZone />
                    <UploadedFileRow
                      filename="ຂໍ້ມູນເຄື່ອງຈັກ.pdf"
                      size="422KB"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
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
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-white p-8 text-center">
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
