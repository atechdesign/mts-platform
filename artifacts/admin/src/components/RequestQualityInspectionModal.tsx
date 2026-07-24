/**
 * RequestQualityInspectionModal
 * -----------------------------
 * Company-facing modal (ຂໍກວດຄຸນນະພາບແຮ່ທາດ) opened from the approved
 * Sales Plan detail. It is Step 1 of the 5-step quality-inspection
 * approval workflow (ຂັ້ນຕອນການກວດຄຸນນະພາບແຮ່ທາດ) registered in
 * /approval-workflow: the company files a request + appointment, which is
 * sent to ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່.
 *
 * Fields (per AI-264 spec):
 *   - ເລືອກງວດ (Auto)          period, auto-derived from the plan year
 *   - ເສັ້ນທາງການຂົນສົ່ງ        transport route
 *   - ຂົນສົ່ງດ້ວຍ              vehicle / truck
 *   - ດ່ານສົ່ງອອກ              export border gate
 *   - ຜ່ານ                    transit country(ies)
 *   - ປະເທດປາຍທາງ             destination country
 *   - ບໍລິສັດຮັບຊື້            buying company
 *   - ລາຄາໜ້າບໍ (USD)         pit-head price, default currency USD
 *   - ສັນຍາຊື້-ຂາຍ            multi-file contract upload
 *   - ນັດໝາຍ                  appointment date + time
 *
 * PERSISTENCE (AI-265 wired): option lists load from
 * `GET /api/mineral-quality-control/reference-data` on open (falling back
 * to the representative DEFAULT_* lists if the endpoint is unavailable).
 * On submit the modal validates then hands the assembled payload — including
 * the raw contract files — to the parent via `onSubmit`; the parent uploads
 * the files (`POST /api/upload`) and creates the request
 * (`POST /api/mineral-quality-control/requests`, Step 1).
 */
import { useEffect, useMemo, useState } from "react";
import { UploadCloudIcon, XIcon, FileTextIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePickerField } from "@/components/DatePickerField";
import { useToast } from "@/hooks/use-toast";
import {
  fetchReferenceData,
  type MqcReferenceData,
} from "@/lib/mineralQualityControlApi";

type Lang = "lo" | "en";
const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);

export interface QualityInspectionRequestPayload {
  company: string;
  year: string;
  period: string;
  route: string;
  vehicle: string;
  borderGate: string;
  transitCountry: string;
  destinationCountry: string;
  buyer: string;
  pitPrice: string;
  currency: string;
  appointmentDate: string; // YYYY-MM-DD
  appointmentTime: string; // HH:mm
  contractFiles: File[];
}

export interface QualityInspectionOption {
  value: string;
  lo: string;
  en: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lang: Lang;
  /** Company name of the approved sales plan (prefilled, read-only). */
  company: string;
  /** Plan year — used to auto-derive the period. */
  year: string;
  /** Called with the assembled payload on a valid submit. */
  onSubmit?: (payload: QualityInspectionRequestPayload) => void | Promise<void>;
  // Optional master-data overrides (defaults below are representative).
  routeOptions?: QualityInspectionOption[];
  vehicleOptions?: QualityInspectionOption[];
  borderGateOptions?: QualityInspectionOption[];
  transitCountryOptions?: QualityInspectionOption[];
  destinationCountryOptions?: QualityInspectionOption[];
  buyerOptions?: QualityInspectionOption[];
}

// ── Representative master data (override via props when the real
//    reference-data endpoints are available). ──
const DEFAULT_ROUTES: QualityInspectionOption[] = [
  { value: "r-boten", lo: "ເສັ້ນທາງ ຫຼວງພະບາງ → ດ່ານບໍ່ເຕັນ", en: "Route: Luang Prabang → Boten" },
  { value: "r-thanaleng", lo: "ເສັ້ນທາງ ວຽງຈັນ → ດ່ານທ່ານາແລ້ງ", en: "Route: Vientiane → Thanaleng" },
  { value: "r-dansavanh", lo: "ເສັ້ນທາງ ສະຫວັນນະເຂດ → ດ່ານແດນສະຫວັນ", en: "Route: Savannakhet → Dansavanh" },
  { value: "r-vangtao", lo: "ເສັ້ນທາງ ຈຳປາສັກ → ດ່ານວັງເຕົ່າ", en: "Route: Champasak → Vangtao" },
];

const DEFAULT_VEHICLES: QualityInspectionOption[] = [
  { value: "v-truck-10", lo: "ລົດບັນທຸກ 10 ລໍ້", en: "Truck (10-wheel)" },
  { value: "v-truck-12", lo: "ລົດບັນທຸກ 12 ລໍ້", en: "Truck (12-wheel)" },
  { value: "v-trailer", lo: "ລົດພ່ວງ (ເທຣເລີ)", en: "Trailer" },
  { value: "v-dump", lo: "ລົດເທດິນ (Dump Truck)", en: "Dump Truck" },
];

const DEFAULT_BORDER_GATES: QualityInspectionOption[] = [
  { value: "g-boten", lo: "ດ່ານສາກົນ ບໍ່ເຕັນ (ຫຼວງນ້ຳທາ)", en: "Boten Int'l Checkpoint (Luang Namtha)" },
  { value: "g-thanaleng", lo: "ດ່ານສາກົນ ທ່ານາແລ້ງ (ວຽງຈັນ)", en: "Thanaleng Int'l Checkpoint (Vientiane)" },
  { value: "g-dansavanh", lo: "ດ່ານສາກົນ ແດນສະຫວັນ (ສະຫວັນນະເຂດ)", en: "Dansavanh Int'l Checkpoint (Savannakhet)" },
  { value: "g-vangtao", lo: "ດ່ານສາກົນ ວັງເຕົ່າ (ຈຳປາສັກ)", en: "Vangtao Int'l Checkpoint (Champasak)" },
  { value: "g-namphao", lo: "ດ່ານສາກົນ ນ້ຳເພົາ (ບໍລິຄຳໄຊ)", en: "Namphao Int'l Checkpoint (Bolikhamxay)" },
];

const DEFAULT_COUNTRIES: QualityInspectionOption[] = [
  { value: "c-cn", lo: "ຈີນ", en: "China" },
  { value: "c-vn", lo: "ຫວຽດນາມ", en: "Vietnam" },
  { value: "c-th", lo: "ໄທ", en: "Thailand" },
  { value: "c-kh", lo: "ກຳປູເຈຍ", en: "Cambodia" },
  { value: "c-mm", lo: "ມຽນມາ", en: "Myanmar" },
];

const DEFAULT_BUYERS: QualityInspectionOption[] = [
  { value: "b-1", lo: "ບໍລິສັດ ຮັບຊື້ແຮ່ທາດ ສາກົນ ຈຳກັດ", en: "Global Mineral Trading Co., Ltd" },
  { value: "b-2", lo: "ບໍລິສັດ ອາຊີ ຣີໂຊດ ຈຳກັດ", en: "Asia Resources Co., Ltd" },
  { value: "b-3", lo: "ບໍລິສັດ ນຳເຂົ້າ-ສົ່ງອອກ ແຮ່ທາດ ຈຳກັດ", en: "Mineral Import-Export Co., Ltd" },
];

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";
const labelCls =
  "text-[13px] font-medium text-[#334155] dark:text-[#cbd5e1] mb-1.5 block";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className={labelCls}>
        {label}
        {required && <span className="text-[#dc2626] ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

function OptionSelect({
  value,
  onChange,
  options,
  placeholder,
  isLo,
}: {
  value: string;
  onChange: (v: string) => void;
  options: QualityInspectionOption[];
  placeholder: string;
  isLo: boolean;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={inputCls}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {isLo ? o.lo : o.en}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function RequestQualityInspectionModal({
  open,
  onOpenChange,
  lang,
  company,
  year,
  onSubmit,
  routeOptions = DEFAULT_ROUTES,
  vehicleOptions = DEFAULT_VEHICLES,
  borderGateOptions = DEFAULT_BORDER_GATES,
  transitCountryOptions = DEFAULT_COUNTRIES,
  destinationCountryOptions = DEFAULT_COUNTRIES,
  buyerOptions = DEFAULT_BUYERS,
}: Props) {
  const isLo = lang === "lo";
  const { toast } = useToast();

  // Live master data from the backend (falls back to the representative
  // DEFAULT_* / prop lists if the endpoint is unavailable). Shapes match.
  const [ref, setRef] = useState<MqcReferenceData | null>(null);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchReferenceData()
      .then((data) => {
        if (!cancelled) setRef(data);
      })
      .catch(() => {
        /* keep prop/DEFAULT_* fallbacks */
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const routes = ref?.routes?.length ? ref.routes : routeOptions;
  const vehicles = ref?.vehicles?.length ? ref.vehicles : vehicleOptions;
  const borderGates = ref?.borderGates?.length
    ? ref.borderGates
    : borderGateOptions;
  const transitCountries = ref?.transitCountries?.length
    ? ref.transitCountries
    : transitCountryOptions;
  const destinationCountries = ref?.destinationCountries?.length
    ? ref.destinationCountries
    : destinationCountryOptions;
  const buyers = ref?.buyers?.length ? ref.buyers : buyerOptions;

  // Period is auto-derived from the plan year (quarterly periods).
  const periodOptions = useMemo<QualityInspectionOption[]>(() => {
    const y = year || "----";
    return [
      { value: `${y}-Q1`, lo: `ງວດ 1/${y}`, en: `Period 1/${y}` },
      { value: `${y}-Q2`, lo: `ງວດ 2/${y}`, en: `Period 2/${y}` },
      { value: `${y}-Q3`, lo: `ງວດ 3/${y}`, en: `Period 3/${y}` },
      { value: `${y}-Q4`, lo: `ງວດ 4/${y}`, en: `Period 4/${y}` },
    ];
  }, [year]);

  const [period, setPeriod] = useState("");
  const [route, setRoute] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [borderGate, setBorderGate] = useState("");
  const [transitCountry, setTransitCountry] = useState("");
  const [destinationCountry, setDestinationCountry] = useState("");
  const [buyer, setBuyer] = useState("");
  const [pitPrice, setPitPrice] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [contractFiles, setContractFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Auto-select the current period whenever the modal opens for a plan year.
  useEffect(() => {
    if (open) {
      setPeriod((prev) => prev || periodOptions[0]?.value || "");
    }
  }, [open, periodOptions]);

  const reset = () => {
    setPeriod("");
    setRoute("");
    setVehicle("");
    setBorderGate("");
    setTransitCountry("");
    setDestinationCountry("");
    setBuyer("");
    setPitPrice("");
    setAppointmentDate("");
    setAppointmentTime("");
    setContractFiles([]);
  };

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    setContractFiles((prev) => [...prev, ...Array.from(files)]);
  };
  const removeFile = (idx: number) =>
    setContractFiles((prev) => prev.filter((_, i) => i !== idx));

  const canSubmit =
    !!period &&
    !!route &&
    !!vehicle &&
    !!borderGate &&
    !!destinationCountry &&
    !!buyer &&
    !!pitPrice &&
    !!appointmentDate &&
    !!appointmentTime &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) {
      toast({
        title: t("ຂໍ້ມູນບໍ່ຄົບ", "Missing information", isLo),
        description: t(
          "ກະລຸນາຕື່ມຂໍ້ມູນທີ່ຈຳເປັນໃຫ້ຄົບ (*)",
          "Please complete all required fields (*)",
          isLo,
        ),
        variant: "destructive",
      });
      return;
    }
    const payload: QualityInspectionRequestPayload = {
      company,
      year,
      period,
      route,
      vehicle,
      borderGate,
      transitCountry,
      destinationCountry,
      buyer,
      pitPrice,
      currency: "USD",
      appointmentDate,
      appointmentTime,
      contractFiles,
    };
    setSubmitting(true);
    try {
      await onSubmit?.(payload);
      toast({
        title: t("ສົ່ງຄຳຂໍສຳເລັດ", "Request submitted", isLo),
        description: t(
          "ສົ່ງຄຳຂໍກວດຄຸນນະພາບໄປຫາ ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່ ແລ້ວ — ລໍຖ້າຕອບຮັບການນັດໝາຍ",
          "Request sent to the Dept. of Geology & Mines — awaiting appointment confirmation",
          isLo,
        ),
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      toast({
        title: t("ຜິດພາດ", "Error", isLo),
        description: String((err as Error)?.message ?? err),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[640px] max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[#0f172a] dark:text-white">
            {t("ຂໍກວດຄຸນນະພາບແຮ່ທາດ", "Request Mineral Quality Inspection", isLo)}
          </DialogTitle>
          <DialogDescription>
            {company
              ? `${company}${year ? ` · ${year}` : ""}`
              : t("ຕື່ມຂໍ້ມູນຄຳຂໍກວດຄຸນນະພາບ", "Fill in the inspection request", isLo)}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 py-2">
          <Field label={t("ເລືອກງວດ (Auto)", "Period (Auto)", isLo)} required>
            <OptionSelect
              value={period}
              onChange={setPeriod}
              options={periodOptions}
              placeholder={t("ເລືອກງວດ", "Select period", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ເສັ້ນທາງການຂົນສົ່ງ", "Transport route", isLo)} required>
            <OptionSelect
              value={route}
              onChange={setRoute}
              options={routes}
              placeholder={t("ເລືອກເສັ້ນທາງ", "Select route", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ຂົນສົ່ງດ້ວຍ", "Transported by", isLo)} required>
            <OptionSelect
              value={vehicle}
              onChange={setVehicle}
              options={vehicles}
              placeholder={t("ເລືອກລົດບັນທຸກ", "Select vehicle", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ດ່ານສົ່ງອອກ", "Export border gate", isLo)} required>
            <OptionSelect
              value={borderGate}
              onChange={setBorderGate}
              options={borderGates}
              placeholder={t("ເລືອກດ່ານສົ່ງອອກ", "Select border gate", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ຜ່ານ (ປະເທດຜ່ານ)", "Transit country", isLo)}>
            <OptionSelect
              value={transitCountry}
              onChange={setTransitCountry}
              options={transitCountries}
              placeholder={t("ເລືອກປະເທດຜ່ານ", "Select transit country", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ປະເທດປາຍທາງ", "Destination country", isLo)} required>
            <OptionSelect
              value={destinationCountry}
              onChange={setDestinationCountry}
              options={destinationCountries}
              placeholder={t("ເລືອກປະເທດປາຍທາງ", "Select destination", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ບໍລິສັດຮັບຊື້", "Buying company", isLo)} required>
            <OptionSelect
              value={buyer}
              onChange={setBuyer}
              options={buyers}
              placeholder={t("ເລືອກບໍລິສັດຮັບຊື້", "Select buyer", isLo)}
              isLo={isLo}
            />
          </Field>

          <Field label={t("ລາຄາໜ້າບໍ (USD)", "Pit-head price (USD)", isLo)} required>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={pitPrice}
                onChange={(e) => setPitPrice(e.target.value)}
                placeholder="0.00"
                className={`${inputCls} pr-14`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748b]">
                USD
              </span>
            </div>
          </Field>

          <Field label={t("ວັນທີນັດໝາຍ", "Appointment date", isLo)} required>
            <DatePickerField
              value={appointmentDate}
              onChange={setAppointmentDate}
              placeholder={t("ວ/ດ/ປ", "dd/mm/yyyy", isLo)}
            />
          </Field>

          <Field label={t("ເວລານັດໝາຍ", "Appointment time", isLo)} required>
            <input
              type="time"
              value={appointmentTime}
              onChange={(e) => setAppointmentTime(e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>

        {/* Contract upload — full width, multiple files */}
        <div className="pt-1">
          <label className={labelCls}>
            {t("ສັນຍາຊື້-ຂາຍ (ອັບໂຫຼດເອກະສານ)", "Sale contract (upload)", isLo)}
          </label>
          <label className="flex flex-col items-center justify-center gap-1.5 p-4 border-2 border-dashed border-[#cbd5e1] dark:border-[#2d3348] rounded-lg hover:border-[#4f46e5] cursor-pointer transition-colors">
            <input
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <UploadCloudIcon className="w-6 h-6 text-[#94a3b8]" />
            <span className="text-sm text-[#64748b]">
              {t(
                "ຄລິກເພື່ອອັບໂຫຼດ (ຫຼາຍໄຟລ໌ໄດ້)",
                "Click to upload (multiple files)",
                isLo,
              )}
            </span>
            <span className="text-[11px] text-[#94a3b8]">PDF, DOC, JPG, PNG</span>
          </label>

          {contractFiles.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {contractFiles.map((f, i) => (
                <li
                  key={`${f.name}-${i}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#f8faff] dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348]"
                >
                  <FileTextIcon className="size-4 text-[#4f46e5] shrink-0" />
                  <span className="text-sm text-[#334155] dark:text-[#cbd5e1] truncate flex-1">
                    {f.name}
                  </span>
                  <span className="text-[11px] text-[#94a3b8]">
                    {(f.size / 1024).toFixed(0)} KB
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="text-[#94a3b8] hover:text-[#dc2626] transition-colors"
                    aria-label={t("ລົບໄຟລ໌", "Remove file", isLo)}
                  >
                    <XIcon className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="flex gap-2 sm:justify-end pt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 rounded-lg"
          >
            {t("ຍົກເລີກ", "Cancel", isLo)}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white shadow-sm disabled:opacity-50"
          >
            {submitting
              ? t("ກຳລັງສົ່ງ...", "Submitting...", isLo)
              : t("ສົ່ງຄຳຂໍກວດຄຸນນະພາບ", "Submit request", isLo)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RequestQualityInspectionModal;
