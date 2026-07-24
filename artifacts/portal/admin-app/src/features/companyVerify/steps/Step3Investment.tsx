import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Upload,
  Eye,
  Search,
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

interface Stockyard {
  id: string;
  name: string;
}

const INITIAL_STOCKYARDS: Stockyard[] = [
  { id: "sy-1", name: "" },
  { id: "sy-2", name: "" },
];

export function Step3Investment({ onNext, onBack }: StepProps) {
  const [stockyards, setStockyards] = useState<Stockyard[]>(INITIAL_STOCKYARDS);

  const addStockyard = () =>
    setStockyards((prev) => [
      ...prev,
      { id: `sy-${Date.now()}`, name: "" },
    ]);

  const removeStockyard = (id: string) =>
    setStockyards((prev) => prev.filter((s) => s.id !== id));

  return (
    <div className="space-y-8">
      {/* ────────── Card A: Investment Info ────────── */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <SectionHeading
          title="ຂໍ້ມູນການລົງທຶນ"
          subtitle="ຂໍ້ມູນກ່ຽວກັບການລົງທຶນ ແລະ ໃບອະນຸຍາດ"
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FieldCol>
            <Label className="text-slate-500">
              ຮູບການລົງທຶນ <span className="text-red-500">*</span>
            </Label>
            <Select>
              <SelectTrigger className="rounded-xl border-slate-200">
                <SelectValue placeholder="ເລືອກຮູບການລົງທຶນ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mixed">ວິສາຫະກິດປະສົມ</SelectItem>
                <SelectItem value="private">ວິສາຫະກິດເອກະຊົນ</SelectItem>
                <SelectItem value="joint">ວິສາຫະກິດຮ່ວມຮຸນ</SelectItem>
              </SelectContent>
            </Select>
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ທຶມຈັດທະບຽນ <span className="text-red-500">*</span>
            </Label>
            <div className="flex gap-2">
              <Input
                placeholder="0.00"
                className="rounded-xl border-slate-200"
              />
              <Select defaultValue="LAK">
                <SelectTrigger className="w-28 rounded-xl border-slate-200">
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
            <Label className="text-slate-500">
              ປະເພດວິສາຫະກິດ <span className="text-red-500">*</span>
            </Label>
            <Select>
              <SelectTrigger className="rounded-xl border-slate-200">
                <SelectValue placeholder="ເລືອກປະເພດ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="partnership">ຫຸ້ນສ່ວນ</SelectItem>
                <SelectItem value="mixed">ວິສາຫະກິດປະສົມ</SelectItem>
              </SelectContent>
            </Select>
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">ຄູ່ຮ່ວມ/ເປີເຊັນ</Label>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex gap-2">
                <Select defaultValue="LA">
                  <SelectTrigger className="rounded-xl border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LA">ລາວ</SelectItem>
                    <SelectItem value="TH">ໄທ</SelectItem>
                    <SelectItem value="CN">ຈີນ</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="%"
                  className="w-20 rounded-xl border-slate-200"
                />
              </div>
              <div className="flex gap-2">
                <Select defaultValue="CN">
                  <SelectTrigger className="rounded-xl border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LA">ລາວ</SelectItem>
                    <SelectItem value="TH">ໄທ</SelectItem>
                    <SelectItem value="CN">ຈີນ</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="%"
                  className="w-20 rounded-xl border-slate-200"
                />
              </div>
            </div>
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ມູນຄ່າການລົງທຶນ <span className="text-red-500">*</span>
            </Label>
            <div className="flex gap-2">
              <Input
                placeholder="0.00"
                className="rounded-xl border-slate-200"
              />
              <Select defaultValue="LAK">
                <SelectTrigger className="w-28 rounded-xl border-slate-200">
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
            <Label className="text-slate-500">
              ໃບອະນຸຍາດການລົງທຶນ ເລກທີ <span className="text-red-500">*</span>
            </Label>
            <Input
              placeholder="ປ້ອນເລກທີໃບອະນຸຍາດ"
              className="rounded-xl border-slate-200"
            />
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ໃບອະນຸຍາດການລົງທຶນ ລົງວັນທີ <span className="text-red-500">*</span>
            </Label>
            <Input type="date" className="rounded-xl border-slate-200" />
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ຜູ້ໃນໄອຍະ <span className="text-red-500">*</span>
            </Label>
            <Select>
              <SelectTrigger className="rounded-xl border-slate-200">
                <SelectValue placeholder="ເລືອກໄອຍະ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">
                  ກຳລັງດຳເນີນການຍຸດຄິ້ງ - ປຸງແຕ່ງ
                </SelectItem>
              </SelectContent>
            </Select>
          </FieldCol>

          <FieldCol className="md:col-span-2">
            <Label className="text-slate-500">ປະເພດຂອງໂຄງການ</Label>
            <Select>
              <SelectTrigger className="rounded-xl border-slate-200">
                <SelectValue placeholder="ເລືອກປະເພດ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="develop">ພັດທະນາ</SelectItem>
                <SelectItem value="construct">ກໍ່ສ້າງ</SelectItem>
              </SelectContent>
            </Select>
          </FieldCol>
        </div>
      </section>

      {/* ────────── Card B: Concession Project Info ────────── */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <SectionHeading
          title="ຂໍ້ມູນໂຄງການສຳປະທານ"
          subtitle="ຂໍ້ມູນກ່ຽວກັບໂຄງການສຳປະທານ"
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FieldCol>
            <Label className="text-slate-500">
              ເລກທີ່ໂຄງການສຳປະທານ <span className="text-red-500">*</span>
            </Label>
            <Input
              defaultValue="EST00098"
              className="rounded-xl border-slate-200 text-slate-900"
            />
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ຊື່ໂຄງການສຳປະທານ <span className="text-red-500">*</span>
            </Label>
            <Input
              defaultValue="Cardabia Phospate/ Southern"
              className="rounded-xl border-slate-200 text-slate-900"
            />
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ປະເພດແຮ່ທາດ <span className="text-red-500">*</span>
            </Label>
            <Select defaultValue="iron">
              <SelectTrigger className="rounded-xl border-slate-200">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="iron">ແຮ່ເຫຼັກ</SelectItem>
                <SelectItem value="copper">ແຮ່ທອງແດງ</SelectItem>
                <SelectItem value="gold">ແຮ່ຄຳ</SelectItem>
              </SelectContent>
            </Select>
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ເນື້ອທີ່ໂຄງການສຳປະທານ <span className="text-red-500">*</span>
            </Label>
            <Input
              defaultValue="20,250 Hectare"
              className="rounded-xl border-slate-200 text-slate-900"
            />
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ໄລຍະເວລາຂອງໂຄງການ <span className="text-red-500">*</span>
            </Label>
            <Input
              defaultValue="12/02/2020 - 12/02/2030"
              className="rounded-xl border-slate-200 text-slate-900"
            />
          </FieldCol>

          <FieldCol>
            <Label className="text-slate-500">
              ທີ່ຕັ້ງໂຄງການສຳປະທານ <span className="text-red-500">*</span>
            </Label>
            <Input
              defaultValue="Muang Phalan, Champhon, Vientiane Province"
              className="rounded-xl border-slate-200 text-slate-900"
            />
          </FieldCol>

          <FieldCol className="md:col-span-2">
            <Label className="text-slate-500">
              ລາຍລະອຽດຈຸດທີ່ຕັ້ງຂອງເຫຼ່ມ{" "}
              <span className="text-red-500">*</span>
            </Label>
            <Textarea
              rows={4}
              defaultValue="[102.59414382040552, 19.921500421108107], [102.59414382040552, 19.918706223771196], [102.59702508895532, 19.918706223771196], [102.59702508895532, 19.921500421108107], [102.59414382040552, 19.921500421108107],"
              className="rounded-xl border-slate-200 text-slate-900"
            />
          </FieldCol>
        </div>

        {/* Map preview */}
        <div className="mt-4">
          <div className="relative h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <div className="absolute inset-0 grid place-items-center text-sm text-slate-500">
              Map preview
            </div>
            <svg
              viewBox="0 0 400 280"
              className="absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
            >
              <polygon
                points="160,90 240,80 260,160 180,180 140,140"
                fill="rgba(239,68,68,0.25)"
                stroke="#ef4444"
                strokeWidth="2"
              />
            </svg>
            <div className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-slate-700 shadow">
              Mukdahan / Vientiane Province
            </div>
          </div>
        </div>

        {/* File upload */}
        <div className="mt-5">
          <Label className="text-slate-500">
            ເອກະສານທີ່ກ່ຽວຂ້ອງ <span className="text-red-500">*</span>
          </Label>
          <DropZone />
          <UploadedFileRow filename="ເອກະສານໂຄງການສຳປະທານ.pdf" size="422KB" />
        </div>
      </section>

      {/* ────────── Card C: Stockyards (dynamic) ────────── */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              ຂໍ້ມູນລານພັກແຮ່ທາດ
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              ລານພັກສຳລັບເກັບແຮ່ທາດ
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={addStockyard}
            className="rounded-xl border-[#4f46e5]/40 text-[#4f46e5] hover:bg-[#4f46e5]/5"
          >
            <Plus className="size-4" />
            ເພີ່ມລານພັກແຮ່ທາດ
          </Button>
        </div>

        <div className="space-y-4">
          {stockyards.map((sy, idx) => (
            <div
              key={sy.id}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <h4 className="text-base font-semibold text-slate-900">
                  ລານພັກແຮ່ທາດ #{idx + 1}
                </h4>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeStockyard(sy.id)}
                  className="text-red-500 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FieldCol>
                  <Label className="text-slate-500">ຊື່ລານພັກແຮ່ທາດ</Label>
                  <Input
                    placeholder="ປ້ອນຊື່"
                    className="rounded-xl border-slate-200 bg-white"
                  />
                </FieldCol>

                <FieldCol>
                  <Label className="text-slate-500">ປະເພດລານພັກແຮ່ທາດ</Label>
                  <Select>
                    <SelectTrigger className="rounded-xl border-slate-200 bg-white">
                      <SelectValue placeholder="ເລືອກປະເພດ" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">ເປີດ</SelectItem>
                      <SelectItem value="closed">ປິດ</SelectItem>
                    </SelectContent>
                  </Select>
                </FieldCol>

                <FieldCol>
                  <Label className="text-slate-500">ທີ່ຕັ້ງລານພັກແຮ່ທາດ</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      placeholder="ຄົ້ນຫາສະຖານທີ່"
                      className="rounded-xl border-slate-200 bg-white pl-9"
                    />
                  </div>
                </FieldCol>

                <FieldCol>
                  <Label className="text-slate-500">ຕຳແໜ່ງທີ່ຕັ້ງ</Label>
                  <Input
                    placeholder="lat, lng"
                    className="rounded-xl border-slate-200 bg-white"
                  />
                </FieldCol>

                <FieldCol>
                  <Label className="text-slate-500">
                    ເນື້ອທີ່ລານພັກແຮ່ທາດ (HA)
                  </Label>
                  <Input
                    placeholder="0"
                    className="rounded-xl border-slate-200 bg-white"
                  />
                </FieldCol>

                <FieldCol>
                  <Label className="text-slate-500">
                    ປະລິມານແຮ່ທາດທີ່ສາມາດຈັດເກັບໄດ້ (Tons)
                  </Label>
                  <Input
                    placeholder="0"
                    className="rounded-xl border-slate-200 bg-white"
                  />
                </FieldCol>

                <FieldCol className="md:col-span-2">
                  <Label className="text-slate-500">ລັກສະນະການເປັນເຈົ້າຂອງ</Label>
                  <Select defaultValue="rent">
                    <SelectTrigger className="rounded-xl border-slate-200 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="rent">ລານເຊົ່າ</SelectItem>
                      <SelectItem value="own">ລານເຈົ້າຂອງ</SelectItem>
                    </SelectContent>
                  </Select>
                </FieldCol>
              </div>

              <div className="mt-4">
                <DropZone />
                <UploadedFileRow
                  filename="ຂໍ້ມູນລານພັກແຮ່ທາດ.pdf"
                  size="422KB"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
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
// Helpers
// ────────────────────────────────────────────────────────────────────────────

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
    <div className="mt-2 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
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
