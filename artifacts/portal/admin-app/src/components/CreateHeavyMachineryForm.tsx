/**
 * Full-page "Add / Edit Vehicle & Heavy Machinery" form.
 *
 * Design clones CreateSalesDeclarationForm:
 *   - Sticky breadcrumb + toolbar at top
 *   - 2-column body (form left, summary panel right)
 *   - FormSection cards in indigo / emerald / amber / violet tones
 *
 * Field spec from /uploads/ຟອມຂໍ້ມູນລົດ.html:
 *   §1 ບໍລິສັດ + ປະເພດ (truck vs heavy equipment)
 *   §2 ຂໍ້ມູນຫຼັກ (asset_code, brand, model, year, S/N, op status)
 *   §3 ລາຍລະອຽດ — truck OR equipment subform (swaps based on §1)
 *   §4 ເອກະສານ ແລະ ໃບອະນຸຍາດ (repeatable compliance rows)
 *
 * Persistence: extends the existing system_config('heavy_machinery_page')
 * blob — the same store HeavyMachineryPage already uses. New fields land
 * on an optional `extra` sub-object so the existing table columns keep
 * rendering without backend changes.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  SaveIcon,
  TruckIcon,
  WrenchIcon,
  PackageIcon,
  FileTextIcon,
  ClipboardListIcon,
  Trash2Icon,
  PlusIcon,
  InfoIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { isCompanyView } from "@admin/lib/activeRole";
import { useToast } from "@admin/hooks/use-toast";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { fetchSystemConfig, saveSystemConfig } from "@admin/lib/systemConfig";
import { fetchAllPages } from "@admin/lib/fetchAllPages";
import type { HeavyMachine, MachineType } from "@admin/pages/HeavyMachineryPage";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";

const numericInputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";

const textareaCls =
  "w-full min-h-[70px] px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors resize-y";

// 'equipment' = heavy machinery (ກົນຈັກໜັກ), 'truck' = ລົດບັນທຸກ,
// 'tool' = ອຸປະກອນ (support equipment with calibration / inspection
// fields instead of GPS / operating-hours).
type Category = "equipment" | "truck" | "tool";

/* ─── Reference data (from the uploaded HTML) ──────────────────────── */

const BRAND_OPTIONS = [
  "FOTON",
  "HOWO",
  "BEIBEN",
  "CIMC",
  "SHANTUI",
  "HBXG",
  "SANY",
  "XCMG",
];

const TRUCK_TYPE_OPTIONS = [
  { value: "ລົດຫົວລາກ", labelLo: "ລົດຫົວລາກ", labelEn: "Tractor Head" },
  { value: "ຫາງລາກ", labelLo: "ຫາງລາກ", labelEn: "Trailer" },
  { value: "ຫາງຄອກຍົກດ້າມ", labelLo: "ຫາງຄອກຍົກດ້າມ", labelEn: "Tipper Trailer" },
];

const WHEEL_COUNT_OPTIONS = [
  { value: "10", label: "10" },
  { value: "12", label: "12" },
];

const STEERING_OPTIONS = [
  { value: "left", labelLo: "ຊ້າຍ", labelEn: "Left" },
  { value: "right", labelLo: "ຂວາ", labelEn: "Right" },
];

const IMPORT_LOT_OPTIONS = [
  { value: "lot1", labelLo: "ລອ໋ດ 1", labelEn: "Lot 1" },
  { value: "lot2", labelLo: "ລອ໋ດ 2", labelEn: "Lot 2" },
  { value: "lot3", labelLo: "ລອ໋ດ 3", labelEn: "Lot 3" },
  { value: "lot4", labelLo: "ລອ໋ດ 4", labelEn: "Lot 4" },
];

const SPARE_KEY_OPTIONS = [
  { value: "available", labelLo: "ມີ", labelEn: "Available" },
  { value: "lost", labelLo: "ເສຍ", labelEn: "Lost" },
  { value: "none", labelLo: "ບໍ່ມີ", labelEn: "None" },
];

const EQUIPMENT_TYPE_OPTIONS = [
  "Bulldozer",
  "Excavator",
  "Dump Truck",
  "Wheel Loader",
  "Motor Grader",
  "Vibratory Roller",
  "Water truck",
  "Fuel truck",
  "Farm Tractor",
  "Truck crane",
];

const OP_STATUS_OPTIONS = [
  { value: "active", labelLo: "ກຳລັງນຳໃຊ້", labelEn: "Active" },
  { value: "rented", labelLo: "ໃຫ້ເຊົ່າ", labelEn: "Rented Out" },
  { value: "maintenance", labelLo: "ສ້ອມແປງ", labelEn: "Maintenance" },
  { value: "sold", labelLo: "ຂາຍແລ້ວ", labelEn: "Sold" },
  { value: "lost", labelLo: "ເສຍ / ສູນຫາຍ", labelEn: "Lost" },
];

const DOC_TYPES = [
  { value: "insurance", labelLo: "ປະກັນໄພ", labelEn: "Insurance" },
  { value: "registration", labelLo: "ທະບຽນລົດ", labelEn: "Registration" },
  {
    value: "technical_inspection",
    labelLo: "ກວດເຕັກນິກ",
    labelEn: "Technical Inspection",
  },
  { value: "road_fee", labelLo: "ຄ່າທາງ", labelEn: "Road Fee" },
  {
    value: "blue_book",
    labelLo: "ປຶ້ມຟ້າ (ຕິດຕາມການແລ່ນ)",
    labelEn: "Blue Book (Trip Log)",
  },
  {
    value: "running_permit",
    labelLo: "ໃບອະນຸຍາດແລ່ນ (ໃບບົວ)",
    labelEn: "Running Permit",
  },
  {
    value: "passport",
    labelLo: "Passport ລົດ / ຜ່ານແດນ",
    labelEn: "Vehicle Passport",
  },
];

/* ─── Mapping helper: form data → existing HeavyMachine shape ───────── */

function mapEquipmentToMachineType(equipmentType: string): MachineType {
  // EQUIPMENT_TYPE_OPTIONS includes many free-form names; map only the
  // values that line up with the existing enum. Anything else falls
  // through to "Excavator" so the row still renders and the table
  // filters keep working.
  const known: Record<string, MachineType> = {
    Bulldozer: "Bulldozer",
    Excavator: "Excavator",
    "Dump Truck": "Dump Truck",
    "Motor Grader": "Grader",
  };
  return known[equipmentType] || "Excavator";
}

/* ─── Heavy machinery system config shape ──────────────────────────── */

interface HeavyMachineryConfig {
  machines: HeavyMachine[];
  [key: string]: any;
}

/* ─── Form state types ─────────────────────────────────────────────── */

interface ComplianceDoc {
  uid: string;
  doc_type: string;
  doc_number: string;
  valid_from: string;
  valid_to: string;
  cost_kip: string;
}

const newDoc = (): ComplianceDoc => ({
  uid: Math.random().toString(36).slice(2, 9),
  doc_type: "insurance",
  doc_number: "",
  valid_from: "",
  valid_to: "",
  cost_kip: "",
});

/* ─── Component ────────────────────────────────────────────────────── */

export default function CreateHeavyMachineryForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();

  // ── Edit mode: /heavy-machinery/edit/:assetCode ────────────────────
  const [matchEdit, editParams] = useRoute("/heavy-machinery/edit/:id");
  const editAssetCode = matchEdit ? editParams?.id ?? null : null;
  const isEdit = !!editAssetCode;

  // ── Load companies for the §1 dropdown ─────────────────────────────
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", { for: "create-heavy-machinery" }],
    queryFn: async () => {
      try {
        // No pagination params → full company list as a bare array (cached).
        // `?pageSize=500` would be clamped to 100 and drop most companies.
        const res = await fetch("/api/companies", {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return (Array.isArray(json) ? json : (json.data ?? [])) as any[];
      } catch {
        return [];
      }
    },
  });

  // ── Load existing system_config so we can append + so we can
  //    pre-fill in edit mode. ─────────────────────────────────────────
  const { data: pageConfig } = useQuery<HeavyMachineryConfig | null>({
    queryKey: ["/api/system-config", "heavy_machinery_page"],
    queryFn: () =>
      fetchSystemConfig<HeavyMachineryConfig>("heavy_machinery_page"),
    staleTime: 60_000,
  });

  // ── Form state ─────────────────────────────────────────────────────
  // §1 Company + Category
  const [companyId, setCompanyId] = useState<number | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [concessionProjectId, setConcessionProjectId] = useState<number | null>(
    null,
  );
  const [category, setCategory] = useState<Category | "">("");

  const { data: approvedConcessions = [] } = useQuery<any[]>({
    queryKey: ["/api/concession-projects", { companyId, approvalStatus: "approved" }],
    queryFn: async () => {
      if (!companyId) return [];
      try {
        // Fetch every page in parallel — a single `?pageSize=500` fetch is
        // clamped to 100 by the API and would drop most projects.
        const rows = await fetchAllPages<any>("/api/concession-projects");
        return rows.filter(
          (c: any) =>
            Number(c.companyId ?? c.company_id) === companyId &&
            String(c.approvalStatus ?? c.approval_status ?? "approved") ===
              "approved",
        );
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
  });

  // §2 Master info (shared)
  const [assetCode, setAssetCode] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [yearProduced, setYearProduced] = useState("");
  const [snEngine, setSnEngine] = useState("");
  const [snChassis, setSnChassis] = useState("");
  const [opStatus, setOpStatus] = useState("active");

  // §3a Truck-specific
  const [truckType, setTruckType] = useState("");
  const [wheelCount, setWheelCount] = useState("");
  const [color, setColor] = useState("");
  const [steering, setSteering] = useState("");
  const [valueKip, setValueKip] = useState("");
  const [importLot, setImportLot] = useState("");
  const [fleetAssignment, setFleetAssignment] = useState("");
  const [keysWithVehicle, setKeysWithVehicle] = useState("");
  const [keysSpareStatus, setKeysSpareStatus] = useState("available");
  const [dateSold, setDateSold] = useState("");
  const [notes, setNotes] = useState("");

  // §3b Equipment-specific
  const [equipmentType, setEquipmentType] = useState("");
  const [sourceFrom, setSourceFrom] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [sizeText, setSizeText] = useState("");
  const [project, setProject] = useState("");
  const [buyer, setBuyer] = useState("");
  const [renter, setRenter] = useState("");
  const [dateArrived, setDateArrived] = useState("");
  const [dateSoldRent, setDateSoldRent] = useState("");
  const [releaseNumber, setReleaseNumber] = useState("");

  // §3c Tool / Support-Equipment specific — drives the conditional §3
  // block when category === "tool" (ອຸປະກອນ). Calibration / inspection
  // dates feed the auto-reminder system the same way truck registration
  // and equipment certs do.
  const [calibrationDueDate, setCalibrationDueDate] = useState("");
  const [lastInspectionDate, setLastInspectionDate] = useState("");
  // §3a Machinery-specific GPS + hours (used when category === "equipment")
  const [gpsImei, setGpsImei] = useState("");
  const [operatingHours, setOperatingHours] = useState("");

  // §4 Compliance docs (repeatable)
  const [docs, setDocs] = useState<ComplianceDoc[]>([newDoc()]);

  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // ── Pre-fill when edit target arrives ──────────────────────────────
  useEffect(() => {
    if (!isEdit || !pageConfig) return;
    const row = (pageConfig.machines ?? []).find(
      (m) => m.machine_id === editAssetCode,
    );
    if (!row) return;
    const extra = (row as any).extra || {};
    setCompanyName(row.owner_company || extra.companyName || "");
    setCompanyId(
      typeof extra.companyId === "number" ? extra.companyId : null,
    );
    setConcessionProjectId(
      typeof extra.concessionProjectId === "number"
        ? extra.concessionProjectId
        : null,
    );
    // Asset category lives in either `extra.category` (legacy) or the
    // top-level `assetType` column (post-migration). Either source wins.
    setCategory(
      ((row as any).assetType ||
        extra.assetType ||
        extra.category ||
        "equipment") as Category,
    );
    // tool / machinery-specific edit hydration
    setCalibrationDueDate(extra.calibrationDueDate || "");
    setLastInspectionDate(extra.lastInspectionDate || "");
    setGpsImei(extra.gpsImei || "");
    setOperatingHours(
      typeof extra.operatingHours === "number"
        ? String(extra.operatingHours)
        : "",
    );
    setAssetCode(row.machine_id);
    setBrand(row.brand || "");
    setModel(row.model || "");
    setYearProduced(extra.yearProduced ? String(extra.yearProduced) : "");
    setSnEngine(extra.snEngine || "");
    setSnChassis(row.serial_number || extra.snChassis || "");
    setOpStatus(extra.opStatus || "active");
    setTruckType(extra.truckType || "");
    setWheelCount(extra.wheelCount || "");
    setColor(extra.color || "");
    setSteering(extra.steering || "");
    setValueKip(extra.valueKip ? String(extra.valueKip) : "");
    setImportLot(extra.importLot || "");
    setFleetAssignment(extra.fleetAssignment || "");
    setKeysWithVehicle(
      extra.keysWithVehicle != null ? String(extra.keysWithVehicle) : "",
    );
    setKeysSpareStatus(extra.keysSpareStatus || "available");
    setDateSold(extra.dateSold || "");
    setNotes(extra.notes || "");
    setEquipmentType(extra.equipmentType || row.type || "");
    setSourceFrom(extra.sourceFrom || "");
    setPoNumber(extra.poNumber || "");
    setLicensePlate(extra.licensePlate || "");
    setSizeText(extra.sizeText || "");
    setProject(extra.project || "");
    setBuyer(extra.buyer || "");
    setRenter(extra.renter || "");
    setDateArrived(extra.dateArrived || "");
    setDateSoldRent(extra.dateSoldRent || "");
    setReleaseNumber(extra.releaseNumber || "");
    if (Array.isArray(extra.compliance) && extra.compliance.length > 0) {
      setDocs(
        extra.compliance.map((d: any) => ({
          uid: Math.random().toString(36).slice(2, 9),
          doc_type: d.doc_type || "insurance",
          doc_number: d.doc_number || "",
          valid_from: d.valid_from || "",
          valid_to: d.valid_to || "",
          cost_kip: d.cost_kip != null ? String(d.cost_kip) : "",
        })),
      );
    }
  }, [isEdit, pageConfig, editAssetCode]);

  // ── Derived ────────────────────────────────────────────────────────
  const companyOptions = useMemo(
    () =>
      companies.map((c: any) => ({
        value: String(c.id),
        label: c.nameLao || c.companyName || c.nameEn || `Company #${c.id}`,
      })),
    [companies],
  );
  const concessionOptions = useMemo(
    () =>
      approvedConcessions.map((c: any) => ({
        value: String(c.id),
        label: `#${c.id} · ${c.mineralType || c.mineral_type || "—"} · ${
          c.province || c.companyName || c.company_name || "—"
        }`,
      })),
    [approvedConcessions],
  );

  // Company portal: the owner company is ALWAYS the logged-in company —
  // auto-fill it and lock the picker so records can't be filed under
  // someone else's licence.
  const myCompany = useMyCompany();
  const companyLocked = isCompanyView() && myCompany.companyId != null;
  useEffect(() => {
    if (!companyLocked) return;
    if (companyId === myCompany.companyId) return;
    setCompanyId(myCompany.companyId);
    const c = companies.find(
      (item: any) => Number(item.id) === Number(myCompany.companyId),
    );
    setCompanyName(
      c?.nameLao || c?.companyName || c?.nameEn || myCompany.companyName || "",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyLocked, myCompany.companyId, companies]);

  const back = () => setLoc("/heavy-machinery");

  // ── Validate ────────────────────────────────────────────────────────
  // Mirrors the HTML form's validation rules: company + category +
  // category-specific required fields, year range, date order.
  const validate = (): string | null => {
    if (!companyName.trim() && !companyId) {
      return t("ກະລຸນາເລືອກບໍລິສັດ", "Please select a company", lang);
    }
    if (!category) {
      return t(
        "ກະລຸນາເລືອກປະເພດ (ລົດບັນທຸກ ຫຼື ກົນຈັກໜັກ)",
        "Please choose a category (truck or heavy equipment)",
        lang,
      );
    }
    if (!concessionProjectId) {
      return t(
        "ກະລຸນາເລືອກໂຄງການສຳປະທານທີ່ອະນຸມັດແລ້ວ",
        "Please select an approved concession project",
        lang,
      );
    }
    if (!assetCode.trim()) {
      return t("ກະລຸນາໃສ່ລະຫັດລົດ", "Please enter the asset code", lang);
    }
    if (!brand.trim()) {
      return t("ກະລຸນາເລືອກຍີ່ຫໍ້", "Please select a brand", lang);
    }
    if (yearProduced) {
      const y = Number(yearProduced);
      if (!Number.isFinite(y) || y < 1980 || y > 2027) {
        return t(
          "ປີຜະລິດຕ້ອງຢູ່ລະຫວ່າງ 1980 ຫາ 2027",
          "Year produced must be between 1980 and 2027",
          lang,
        );
      }
    }
    if (category === "truck") {
      if (!truckType)
        return t("ກະລຸນາເລືອກປະເພດລົດ", "Please select truck type", lang);
      if (!wheelCount)
        return t("ກະລຸນາເລືອກຈຳນວນລໍ້", "Please select wheel count", lang);
      if (!steering)
        return t("ກະລຸນາເລືອກພວງມະໄລ", "Please select steering", lang);
    } else if (category === "tool") {
      // Tool / support equipment — calibration + inspection dates are
      // recommended but not required. Just sanity-check date ordering.
      if (
        calibrationDueDate &&
        lastInspectionDate &&
        calibrationDueDate < lastInspectionDate
      ) {
        return t(
          "ວັນທີສອບເທຍບຄັ້ງຕໍ່ໄປຕ້ອງມາຫຼັງວັນກວດສອບລ່າສຸດ",
          "Calibration due date must be after last inspection date",
          lang,
        );
      }
    } else {
      if (!equipmentType)
        return t(
          "ກະລຸນາເລືອກປະເພດກົນຈັກ",
          "Please select equipment type",
          lang,
        );
      if (dateArrived && dateSoldRent && dateSoldRent < dateArrived) {
        return t(
          "ວັນຂາຍ/ເຊົ່າຕ້ອງຫຼັງວັນທີ່ມາຮອດ",
          "Sale/rent date must be after arrival date",
          lang,
        );
      }
    }
    for (const d of docs) {
      if (d.valid_from && d.valid_to && d.valid_to < d.valid_from) {
        return t(
          "ວັນສິ້ນສຸດເອກະສານຕ້ອງຫຼັງວັນເລີ່ມ",
          "Document expiry must be after start date",
          lang,
        );
      }
    }
    return null;
  };

  // ── Build the HeavyMachine row + rich extras for persistence ───────
  // The visible columns on HeavyMachineryPage come from the typed
  // HeavyMachine fields; everything else goes onto `.extra` so the
  // form is round-trippable without backend changes.
  const buildMachineRow = (): HeavyMachine => {
    const isTruck = category === "truck";
    const type: MachineType = isTruck
      ? "Dump Truck"
      : mapEquipmentToMachineType(equipmentType);
    return {
      machine_id: assetCode.trim(),
      serial_number: snChassis.trim() || snEngine.trim() || assetCode.trim(),
      type,
      brand: brand.trim(),
      model: model.trim() || (isTruck ? truckType : equipmentType || ""),
      owner_company: companyName.trim(),
      site: project.trim() || "—",
      siteEn: project.trim() || "—",
      cert_file_url: "",
      cert_expiry_date:
        docs.find((d) => d.doc_type === "registration")?.valid_to ||
        docs[0]?.valid_to ||
        "",
      gps_status: "Offline",
      last_coordinates: "—",
      last_seen: "—",
      engine_hours: 0,
      engine_hours_today: 0,
      fuel_level: 0,
      status: opStatus === "active" ? "Active" : "Idle",
      assigned_operator: renter.trim() || buyer.trim() || "—",
      lat: 0,
      lng: 0,
      // Stash the full payload so edit-mode can round-trip.
      // assetType — canonical category column (mirrors `extra.category`
      // for legacy readers). HeavyMachineryPage resolves rows by either
      // column, so both fields stay in sync.
      assetType: category,
      ...({
        extra: {
          companyId,
          companyName,
          concessionProjectId,
          category,
          assetType: category,
          yearProduced: yearProduced ? Number(yearProduced) : null,
          snEngine: snEngine.trim() || null,
          snChassis: snChassis.trim() || null,
          opStatus,
          // tool-specific
          calibrationDueDate: isTool ? calibrationDueDate || null : null,
          lastInspectionDate: isTool ? lastInspectionDate || null : null,
          // machinery-specific
          gpsImei: isEquipment ? gpsImei.trim() || null : null,
          operatingHours:
            isEquipment && operatingHours ? Number(operatingHours) : null,
          // truck-specific
          truckType: isTruck ? truckType : null,
          wheelCount: isTruck ? wheelCount : null,
          color: isTruck ? color.trim() || null : null,
          steering: isTruck ? steering : null,
          valueKip: isTruck && valueKip ? Number(valueKip) : null,
          importLot: isTruck ? importLot : null,
          fleetAssignment: isTruck ? fleetAssignment.trim() || null : null,
          keysWithVehicle:
            isTruck && keysWithVehicle ? Number(keysWithVehicle) : null,
          keysSpareStatus: isTruck ? keysSpareStatus : null,
          dateSold: isTruck ? dateSold || null : null,
          notes: isTruck ? notes.trim() || null : null,
          // equipment-specific
          equipmentType: !isTruck ? equipmentType : null,
          sourceFrom: !isTruck ? sourceFrom.trim() || null : null,
          poNumber: !isTruck ? poNumber.trim() || null : null,
          licensePlate: !isTruck ? licensePlate.trim() || null : null,
          sizeText: !isTruck ? sizeText.trim() || null : null,
          project: !isTruck ? project.trim() || null : null,
          buyer: !isTruck ? buyer.trim() || null : null,
          renter: !isTruck ? renter.trim() || null : null,
          dateArrived: !isTruck ? dateArrived || null : null,
          dateSoldRent: !isTruck ? dateSoldRent || null : null,
          releaseNumber: !isTruck ? releaseNumber.trim() || null : null,
          // compliance
          compliance: docs
            .filter(
              (d) =>
                d.doc_number.trim() ||
                d.valid_from ||
                d.valid_to ||
                d.cost_kip,
            )
            .map((d) => ({
              doc_type: d.doc_type,
              doc_number: d.doc_number.trim() || null,
              valid_from: d.valid_from || null,
              valid_to: d.valid_to || null,
              cost_kip: d.cost_kip ? Number(d.cost_kip) : null,
            })),
        },
      } as any),
    };
  };

  // ── Submit ──────────────────────────────────────────────────────────
  const submit = async (asDraft: boolean) => {
    if (!asDraft) {
      const err = validate();
      if (err) {
        toast({
          title: t("ຂໍ້ມູນບໍ່ຄົບ", "Missing fields", lang),
          description: err,
          variant: "destructive" as any,
        });
        return;
      }
    } else {
      // Drafts only require a company + asset code so the row is
      // findable; everything else can be filled in later.
      if (!companyName.trim() && !companyId) {
        toast({
          title: t("ຂໍ້ມູນບໍ່ຄົບ", "Missing fields", lang),
          description: t(
            "ກະລຸນາເລືອກບໍລິສັດກ່ອນບັນທຶກສະບັບຮ່າງ",
            "Please select a company before saving a draft",
            lang,
          ),
          variant: "destructive" as any,
        });
        return;
      }
      if (!assetCode.trim()) {
        toast({
          title: t("ຂໍ້ມູນບໍ່ຄົບ", "Missing fields", lang),
          description: t(
            "ກະລຸນາໃສ່ລະຫັດລົດກ່ອນບັນທຶກສະບັບຮ່າງ",
            "Please enter an asset code before saving a draft",
            lang,
          ),
          variant: "destructive" as any,
        });
        return;
      }
    }
    if (asDraft) setSavingDraft(true);
    else setSaving(true);
    try {
      if (!asDraft && !isEdit) {
        const row = buildMachineRow();
        const extra = (row as any).extra || {};
        const payload = {
          companyId,
          concessionProjectId,
          name:
            [brand.trim(), model.trim()].filter(Boolean).join(" ") ||
            assetCode.trim(),
          brand: brand.trim() || null,
          model: model.trim() || null,
          year: yearProduced ? Number(yearProduced) : null,
          serialNo: row.serial_number,
          status:
            opStatus === "active"
              ? "ຢືນຢັນແລ້ວ"
              : "ລໍຖ້າຢືນຢັນຂໍ້ມູນ",
          assetType: category,
          registrationNo: licensePlate.trim() || null,
          gpsImei: extra.gpsImei ?? null,
          operatingHours: extra.operatingHours ?? null,
          calibrationDueDate: extra.calibrationDueDate ?? null,
          lastInspectionDate: extra.lastInspectionDate ?? null,
        };
        const res = await fetch("/api/company-machineries", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || body?.message || `HTTP ${res.status}`);
        }
        await qc.invalidateQueries({
          queryKey: ["/api/company-machineries", "heavy-machinery-page"],
        });
        toast({
          title: t("ເພີ່ມກົນຈັກໜັກສຳເລັດ", "Machine added", lang),
          variant: "success" as any,
        });
        back();
        return;
      }

      const existing = pageConfig ?? {
        machines: [],
        aiAlerts: [],
        workflowSteps: [],
        tasks: [],
        issues: [],
      };
      const row = buildMachineRow();
      // Mark drafts via extra.opStatus so we can surface them in a
      // follow-up — for now the existing table renders them as Idle.
      if (asDraft) {
        (row as any).extra = {
          ...((row as any).extra || {}),
          isDraft: true,
        };
      }
      const machines = existing.machines ?? [];
      const idx = isEdit
        ? machines.findIndex((m) => m.machine_id === editAssetCode)
        : -1;
      const nextMachines =
        idx >= 0
          ? machines.map((m, i) => (i === idx ? row : m))
          : [...machines, row];
      const next: HeavyMachineryConfig = {
        ...existing,
        machines: nextMachines,
      };
      await saveSystemConfig("heavy_machinery_page", next);
      await qc.invalidateQueries({
        queryKey: ["/api/system-config", "heavy_machinery_page"],
      });
      toast({
        title: asDraft
          ? t("ບັນທຶກສະບັບຮ່າງສຳເລັດ", "Draft saved", lang)
          : isEdit
            ? t("ບັນທຶກສຳເລັດ", "Updated", lang)
            : t("ເພີ່ມກົນຈັກໜັກສຳເລັດ", "Machine added", lang),
        variant: "success" as any,
      });
      if (!asDraft) back();
    } catch (e: any) {
      toast({
        title: t("ບັນທຶກບໍ່ສຳເລັດ", "Save failed", lang),
        description: e?.message || String(e),
        variant: "destructive" as any,
      });
    } finally {
      setSaving(false);
      setSavingDraft(false);
    }
  };

  /* ─── Compliance row helpers ─────────────────────────────────────── */
  const updateDoc = (uid: string, patch: Partial<ComplianceDoc>) =>
    setDocs((prev) => prev.map((d) => (d.uid === uid ? { ...d, ...patch } : d)));
  const removeDoc = (uid: string) =>
    setDocs((prev) => (prev.length > 1 ? prev.filter((d) => d.uid !== uid) : prev));

  /* ─── Render ─────────────────────────────────────────────────────── */
  const isTruck = category === "truck";
  const isTool = category === "tool";
  const isEquipment = category === "equipment";

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Sticky header — breadcrumb + back + title + actions */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ໜ້າຫຼັກ", "Home", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t(
              "ການຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ",
              "Asset & Fleet Management",
              lang,
            )}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {isEdit
              ? t("ແກ້ໄຂຂໍ້ມູນລົດ", "Edit Vehicle", lang)
              : t("ເພີ່ມກົນຈັກໜັກ / ລົດ", "Add Vehicle / Machine", lang)}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={back}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] flex items-center justify-center transition-colors"
            aria-label="Back"
          >
            <ChevronLeftIcon className="size-5 text-[#4f46e5]" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold text-[#202020] dark:text-white text-base sm:text-[22px] leading-tight">
              {isEdit
                ? t(
                    "ແກ້ໄຂຂໍ້ມູນລົດບັນທຸກ / ກົນຈັກໜັກ",
                    "Edit Vehicle / Heavy Machinery",
                    lang,
                  )
                : t(
                    "ເພີ່ມຂໍ້ມູນລົດບັນທຸກ ແລະ ກົນຈັກໜັກ",
                    "Add Vehicle / Heavy Machinery",
                    lang,
                  )}
            </h1>
            <p className="text-[11px] text-[#94a3b8] mt-0.5">
              {t(
                "ກອກຂໍ້ມູນ 4 ພາກໃຫ້ຄົບ ແລ້ວບັນທຶກເຂົ້າທະບຽນຊັບສິນ",
                "Complete the 4-section form, then save to the asset registry",
                lang,
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => submit(true)}
              disabled={savingDraft || saving}
              className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-sm font-semibold text-[#334155] flex items-center justify-center transition-colors disabled:opacity-60"
              data-testid="btn-save-draft"
            >
              <SaveIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {savingDraft
                  ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                  : t("ບັນທຶກສະບັບຮ່າງ", "Save Draft", lang)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => submit(false)}
              disabled={saving || savingDraft}
              className="h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity disabled:opacity-60"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="btn-submit-machine"
            >
              <CheckCircleIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {saving
                  ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                  : isEdit
                    ? t("ບັນທຶກການແກ້ໄຂ", "Save Changes", lang)
                    : t("ບັນທຶກຂໍ້ມູນທັງໝົດ", "Save Asset", lang)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Body — 2-column grid */}
      <div className="px-6 py-6 w-full">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── Left: form sections ─────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col gap-6">
            {/* §1 Company + Category */}
            <FormSection
              tone="indigo"
              icon={ClipboardListIcon}
              title={t(
                "ພາກທີ 1: ບໍລິສັດ ແລະ ປະເພດຊັບສິນ",
                "§1 Company & Asset Category",
                lang,
              )}
              subtitle={t(
                "ເລືອກບໍລິສັດເຈົ້າຂອງ ແລະ ປະເພດທີ່ຈະປ້ອນຂໍ້ມູນ",
                "Pick the owner company and the category to fill in",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label={t("ບໍລິສັດເຈົ້າຂອງ", "Owner Company", lang)}
                  required
                  hint={t(
                    "ດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນບໍລິສັດ",
                    "Sourced from companies registry",
                    lang,
                  )}
                >
                  {companyLocked ? (
                    <div
                      className="flex items-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-sm text-[#334155]"
                      data-testid="locked-owner-company"
                    >
                      {companyName ||
                        myCompany.companyName ||
                        `Company #${myCompany.companyId}`}
                    </div>
                  ) : (
                    <SearchableDropdown
                      value={companyId !== null ? String(companyId) : ""}
                      onChange={(v) => {
                        const id = Number(v);
                        setCompanyId(Number.isFinite(id) ? id : null);
                        setConcessionProjectId(null);
                        const c = companies.find((c: any) => String(c.id) === v);
                        setCompanyName(
                          c?.nameLao || c?.companyName || c?.nameEn || "",
                        );
                      }}
                      options={companyOptions}
                      placeholder={t(
                        "-- ເລືອກບໍລິສັດ --",
                        "-- Select company --",
                        lang,
                      )}
                    />
                  )}
                </Field>
                <Field
                  label={t(
                    "ໂຄງການສຳປະທານ",
                    "Concession Project",
                    lang,
                  )}
                  required
                  hint={t(
                    "ສະແດງສະເພາະໂຄງການທີ່ອະນຸມັດແລ້ວ",
                    "Only approved projects are shown",
                    lang,
                  )}
                >
                  <SearchableDropdown
                    value={
                      concessionProjectId !== null
                        ? String(concessionProjectId)
                        : ""
                    }
                    onChange={(v) => {
                      const id = Number(v);
                      setConcessionProjectId(
                        Number.isFinite(id) && id > 0 ? id : null,
                      );
                      const c = approvedConcessions.find(
                        (item: any) => String(item.id) === v,
                      );
                      if (c) {
                        setProject(
                          `#${c.id} · ${
                            c.mineralType || c.mineral_type || "—"
                          } · ${c.province || "—"}`,
                        );
                      }
                    }}
                    options={concessionOptions}
                    placeholder={
                      companyId
                        ? t(
                            "-- ເລືອກໂຄງການສຳປະທານ --",
                            "-- Select concession project --",
                            lang,
                          )
                        : t(
                            "ເລືອກບໍລິສັດກ່ອນ",
                            "Select company first",
                            lang,
                          )
                    }
                  />
                </Field>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold text-[#64748b] mb-2">
                  {t(
                    "ປະເພດທີ່ຕ້ອງການເພີ່ມ",
                    "Category to add",
                    lang,
                  )}
                  <span className="text-[#dc2626] ml-1">*</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <CategoryCard
                    active={category === "equipment"}
                    icon={WrenchIcon}
                    title={t("ກົນຈັກໜັກ", "Machinery", lang)}
                    subtitle="Bulldozer, Excavator ..."
                    onClick={() => setCategory("equipment")}
                  />
                  <CategoryCard
                    active={category === "truck"}
                    icon={TruckIcon}
                    title={t("ລົດບັນທຸກ", "Truck", lang)}
                    subtitle={t(
                      "ຫົວລາກ / ຫາງລາກ",
                      "Tractor head / trailer",
                      lang,
                    )}
                    onClick={() => setCategory("truck")}
                  />
                  <CategoryCard
                    active={category === "tool"}
                    icon={PackageIcon}
                    title={t("ອຸປະກອນ", "Equipment", lang)}
                    subtitle={t(
                      "ເຄື່ອງຊັ່ງ, ຫ້ອງແລັບ, ເຄື່ອງມືສອບເທຍບ",
                      "Scales, lab, calibration tools",
                      lang,
                    )}
                    onClick={() => setCategory("tool")}
                  />
                </div>
              </div>
            </FormSection>

            {category === "" ? (
              <div className="rounded-2xl border border-dashed border-[#c7d2fe] bg-[#eef2ff]/40 px-6 py-10 text-center text-sm text-[#6366f1]">
                <InfoIcon className="size-5 mx-auto mb-2 text-[#6366f1]" />
                {t(
                  "ກະລຸນາເລືອກປະເພດຂ້າງເທິງ ເພື່ອເລີ່ມປ້ອນຂໍ້ມູນ",
                  "Choose a category above to start filling in details",
                  lang,
                )}
              </div>
            ) : (
              <>
                {/* §2 Master info */}
                <FormSection
                  tone="emerald"
                  icon={ClipboardListIcon}
                  title={t("ພາກທີ 2: ຂໍ້ມູນຫຼັກ", "§2 Master Information", lang)}
                  subtitle={t(
                    "ລະຫັດ, ຍີ່ຫໍ້, ລຸ້ນ, ປີຜະລິດ ແລະ ສະຖານະການນຳໃຊ້",
                    "Code, brand, model, year and operational status",
                    lang,
                  )}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field
                      label={t("ລະຫັດລົດ", "Asset Code", lang)}
                      required
                      hint={isTruck ? "ຕ.ຢ. AL-001" : "ຕ.ຢ. BD-03"}
                    >
                      <input
                        className={inputCls}
                        value={assetCode}
                        onChange={(e) => setAssetCode(e.target.value)}
                        placeholder={isTruck ? "AL-001" : "BD-03"}
                      />
                    </Field>
                    <Field label={t("ຍີ່ຫໍ້", "Brand", lang)} required>
                      <SearchableDropdown
                        value={brand}
                        onChange={setBrand}
                        options={BRAND_OPTIONS.map((b) => ({
                          value: b,
                          label: b,
                        }))}
                        placeholder={t(
                          "-- ເລືອກຍີ່ຫໍ້ --",
                          "-- Select brand --",
                          lang,
                        )}
                      />
                    </Field>
                    <Field label={t("ລຸ້ນ", "Model", lang)}>
                      <input
                        className={inputCls}
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder="SD16, SD22 ..."
                      />
                    </Field>
                    <Field label={t("ປີຜະລິດ", "Year Produced", lang)}>
                      <input
                        type="number"
                        min={1980}
                        max={2027}
                        className={numericInputCls}
                        value={yearProduced}
                        onChange={(e) => setYearProduced(e.target.value)}
                        placeholder="2020"
                      />
                    </Field>
                    <Field
                      label={t("ເລກຈັກ (S/N Engine)", "Engine S/N", lang)}
                    >
                      <input
                        className={inputCls}
                        value={snEngine}
                        onChange={(e) => setSnEngine(e.target.value)}
                        placeholder="76738816"
                      />
                    </Field>
                    <Field
                      label={t(
                        "ເລກຖັງ / ຮ່າງ (S/N Chassis)",
                        "Chassis S/N",
                        lang,
                      )}
                    >
                      <input
                        className={inputCls}
                        value={snChassis}
                        onChange={(e) => setSnChassis(e.target.value)}
                        placeholder="LVBS6PEB4LR057296"
                      />
                    </Field>
                    <Field
                      label={t(
                        "ສະຖານະການນຳໃຊ້",
                        "Operational Status",
                        lang,
                      )}
                      required
                    >
                      <SearchableDropdown
                        value={opStatus}
                        onChange={setOpStatus}
                        options={OP_STATUS_OPTIONS.map((o) => ({
                          value: o.value,
                          label: isLo ? o.labelLo : o.labelEn,
                        }))}
                      />
                    </Field>
                  </div>
                </FormSection>

                {/* §3 Category-specific details */}
                <FormSection
                  tone="amber"
                  icon={isTruck ? TruckIcon : isTool ? PackageIcon : WrenchIcon}
                  title={
                    isTruck
                      ? t(
                          "ພາກທີ 3: ລາຍລະອຽດລົດບັນທຸກ",
                          "§3 Truck Details",
                          lang,
                        )
                      : isTool
                        ? t(
                            "ພາກທີ 3: ລາຍລະອຽດອຸປະກອນ",
                            "§3 Equipment Details",
                            lang,
                          )
                        : t(
                            "ພາກທີ 3: ລາຍລະອຽດກົນຈັກໜັກ",
                            "§3 Machinery Details",
                            lang,
                          )
                  }
                  subtitle={
                    isTruck
                      ? t(
                          "ປະເພດລົດ, ລໍ້, ມູນຄ່າ, ກະແຈ ແລະ ໝາຍເຫດ",
                          "Truck type, wheels, value, keys and notes",
                          lang,
                        )
                      : isTool
                        ? t(
                            "ວັນທີສອບເທຍບ, ກວດສອບຄຸນນະພາບ ແລະ ສະຖານທີ່ຕັ້ງ",
                            "Calibration, quality inspection and location",
                            lang,
                          )
                        : t(
                            "ປະເພດກົນຈັກໜັກ, GPS, ຊົ່ວໂມງເຮັດວຽກ ແລະ ໂຄງການທີ່ນຳໃຊ້",
                            "Machine type, GPS, operating hours and assigned project",
                            lang,
                          )
                  }
                >
                  {isTruck ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={t("ປະເພດລົດ", "Truck Type", lang)} required>
                        <SearchableDropdown
                          value={truckType}
                          onChange={setTruckType}
                          options={TRUCK_TYPE_OPTIONS.map((o) => ({
                            value: o.value,
                            label: isLo ? o.labelLo : o.labelEn,
                          }))}
                          placeholder={t(
                            "-- ເລືອກປະເພດ --",
                            "-- Select type --",
                            lang,
                          )}
                        />
                      </Field>
                      <Field
                        label={t("ລໍ້ (WHEEL)", "Wheels", lang)}
                        required
                      >
                        <SearchableDropdown
                          value={wheelCount}
                          onChange={setWheelCount}
                          options={WHEEL_COUNT_OPTIONS}
                          placeholder={t(
                            "-- ເລືອກ --",
                            "-- Select --",
                            lang,
                          )}
                        />
                      </Field>
                      <Field label={t("ສີລົດ", "Color", lang)}>
                        <input
                          className={inputCls}
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          placeholder={t("ຟ້າ, ຂາວ ...", "Blue, white ...", lang)}
                        />
                      </Field>
                      <Field
                        label={t("ພວງມະໄລ", "Steering", lang)}
                        required
                      >
                        <SearchableDropdown
                          value={steering}
                          onChange={setSteering}
                          options={STEERING_OPTIONS.map((o) => ({
                            value: o.value,
                            label: isLo ? o.labelLo : o.labelEn,
                          }))}
                          placeholder={t(
                            "-- ເລືອກ --",
                            "-- Select --",
                            lang,
                          )}
                        />
                      </Field>
                      <Field
                        label={t("ມູນຄ່າລົດ (ກີບ)", "Vehicle Value (LAK)", lang)}
                      >
                        <input
                          type="number"
                          min={0}
                          className={numericInputCls}
                          value={valueKip}
                          onChange={(e) => setValueKip(e.target.value)}
                          placeholder="50,954,000"
                        />
                      </Field>
                      <Field label={t("ລອ໋ດນຳເຂົ້າ", "Import Lot", lang)}>
                        <SearchableDropdown
                          value={importLot}
                          onChange={setImportLot}
                          options={IMPORT_LOT_OPTIONS.map((o) => ({
                            value: o.value,
                            label: isLo ? o.labelLo : o.labelEn,
                          }))}
                          placeholder={t(
                            "-- ເລືອກ --",
                            "-- Select --",
                            lang,
                          )}
                        />
                      </Field>
                      <Field
                        label={t("ປະຈຳຢູ່ຟຼີດ", "Fleet Assignment", lang)}
                      >
                        <input
                          className={inputCls}
                          value={fleetAssignment}
                          onChange={(e) => setFleetAssignment(e.target.value)}
                        />
                      </Field>
                      <Field
                        label={t("ກະແຈຕິດລົດ", "Keys With Vehicle", lang)}
                        hint={t("(ຈຳນວນ)", "(count)", lang)}
                      >
                        <input
                          type="number"
                          min={0}
                          className={numericInputCls}
                          value={keysWithVehicle}
                          onChange={(e) => setKeysWithVehicle(e.target.value)}
                          placeholder="1"
                        />
                      </Field>
                      <Field
                        label={t("ກະແຈສຳຮອງ", "Spare Key Status", lang)}
                      >
                        <SearchableDropdown
                          value={keysSpareStatus}
                          onChange={setKeysSpareStatus}
                          options={SPARE_KEY_OPTIONS.map((o) => ({
                            value: o.value,
                            label: isLo ? o.labelLo : o.labelEn,
                          }))}
                        />
                      </Field>
                      <Field
                        label={t("ວັນຂາຍອອກ", "Date Sold Out", lang)}
                        hint={t(
                          "(ວ່າງ = ຍັງຖືຄອງຢູ່)",
                          "(blank = still owned)",
                          lang,
                        )}
                      >
                        <input
                          type="date"
                          className={inputCls}
                          value={dateSold}
                          onChange={(e) => setDateSold(e.target.value)}
                        />
                      </Field>
                      <div className="sm:col-span-2">
                        <Field label={t("ໝາຍເຫດ", "Notes", lang)}>
                          <textarea
                            className={textareaCls}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  ) : isTool ? (
                    /* ── §3-tool: ອຸປະກອນ ─────────────────────────────
                       Support-equipment specific fields. Serial lives
                       in §2 (snEngine). Here we surface the dates the
                       auto-reminder system needs to flag overdue cali­
                       brations / quality inspections in the Inbox. */
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field
                        label={t(
                          "ວັນທີສອບເທຍບຄັ້ງຕໍ່ໄປ",
                          "Calibration Due Date",
                          lang,
                        )}
                        hint={t(
                          "ລະບົບຈະແຈ້ງເຕືອນ 30 ວັນກ່ອນຮອດກຳນົດ",
                          "Auto-alert 30 days before due",
                          lang,
                        )}
                      >
                        <input
                          type="date"
                          className={inputCls}
                          value={calibrationDueDate}
                          onChange={(e) =>
                            setCalibrationDueDate(e.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={t(
                          "ວັນທີກວດສອບຄຸນນະພາບລ່າສຸດ",
                          "Last Quality Inspection",
                          lang,
                        )}
                      >
                        <input
                          type="date"
                          className={inputCls}
                          value={lastInspectionDate}
                          onChange={(e) =>
                            setLastInspectionDate(e.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={t(
                          "ສະຖານທີ່ຕັ້ງ (ລານພັກ / ສະຖານີ)",
                          "Location (Yard / Station)",
                          lang,
                        )}
                      >
                        <input
                          className={inputCls}
                          value={licensePlate}
                          onChange={(e) => setLicensePlate(e.target.value)}
                          placeholder={t(
                            "ລານພັກ 01, ສະຖານີຊັ່ງນ້ຳໜັກ ...",
                            "Yard 01, weighbridge station ...",
                            lang,
                          )}
                        />
                      </Field>
                      <Field
                        label={t(
                          "ໂຄງການທີ່ນຳໃຊ້",
                          "Assigned Project",
                          lang,
                        )}
                      >
                        <input
                          className={inputCls}
                          value={project}
                          onChange={(e) => setProject(e.target.value)}
                        />
                      </Field>
                      <Field
                        label={t(
                          "ໝາຍເຫດ",
                          "Notes",
                          lang,
                        )}
                      >
                        <textarea
                          className={textareaCls}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          rows={3}
                        />
                      </Field>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* GPS imei + operating hours surface here for
                          ກົນຈັກໜັກ (machinery). They live alongside the
                          existing equipment-type / source / project fields
                          so the Fleet view can resolve a row by either
                          attribute. */}
                      <Field
                        label={t("GPS IMEI", "GPS IMEI", lang)}
                        hint={t(
                          "ລະຫັດອຸປະກອນຕິດຕາມ GPS",
                          "GPS tracker device ID",
                          lang,
                        )}
                      >
                        <input
                          className={inputCls}
                          value={gpsImei}
                          onChange={(e) => setGpsImei(e.target.value)}
                          placeholder="868xxxxxxxxxxx"
                        />
                      </Field>
                      <Field
                        label={t(
                          "ຊົ່ວໂມງເຮັດວຽກສະສົມ",
                          "Total Operating Hours",
                          lang,
                        )}
                      >
                        <input
                          type="number"
                          inputMode="decimal"
                          className={numericInputCls}
                          value={operatingHours}
                          onChange={(e) => setOperatingHours(e.target.value)}
                          placeholder="0"
                        />
                      </Field>
                      <Field
                        label={t(
                          "ປະເພດກົນຈັກ",
                          "Equipment Type",
                          lang,
                        )}
                        required
                      >
                        <SearchableDropdown
                          value={equipmentType}
                          onChange={setEquipmentType}
                          options={EQUIPMENT_TYPE_OPTIONS.map((o) => ({
                            value: o,
                            label: o,
                          }))}
                          placeholder={t(
                            "-- ເລືອກ --",
                            "-- Select --",
                            lang,
                          )}
                        />
                      </Field>
                      <Field
                        label={t("ແຫຼ່ງນຳເຂົ້າ", "Source From", lang)}
                      >
                        <input
                          className={inputCls}
                          value={sourceFrom}
                          onChange={(e) => setSourceFrom(e.target.value)}
                          placeholder="China"
                        />
                      </Field>
                      <Field label={t("ເລກ PO", "PO Number", lang)}>
                        <input
                          className={inputCls}
                          value={poNumber}
                          onChange={(e) => setPoNumber(e.target.value)}
                          placeholder="200025"
                        />
                      </Field>
                      <Field
                        label={t("ປ້າຍທະບຽນ", "License Plate", lang)}
                      >
                        <input
                          className={inputCls}
                          value={licensePlate}
                          onChange={(e) => setLicensePlate(e.target.value)}
                        />
                      </Field>
                      <Field
                        label={t("ຂະໜາດ", "Size", lang)}
                        hint={t(
                          "10ft ຫຼື 6990×3725×3400",
                          "10ft or 6990×3725×3400",
                          lang,
                        )}
                      >
                        <input
                          className={inputCls}
                          value={sizeText}
                          onChange={(e) => setSizeText(e.target.value)}
                        />
                      </Field>
                      <Field label={t("ໂຄງການ", "Project", lang)}>
                        <input
                          className={inputCls}
                          value={project}
                          onChange={(e) => setProject(e.target.value)}
                          placeholder="Kao Liao ..."
                        />
                      </Field>
                      <Field label={t("ຜູ້ຊື້", "Buyer", lang)}>
                        <input
                          className={inputCls}
                          value={buyer}
                          onChange={(e) => setBuyer(e.target.value)}
                        />
                      </Field>
                      <Field label={t("ຜູ້ເຊົ່າ", "Renter", lang)}>
                        <input
                          className={inputCls}
                          value={renter}
                          onChange={(e) => setRenter(e.target.value)}
                        />
                      </Field>
                      <Field
                        label={t("ວັນທີ່ມາຮອດ", "Date Arrived", lang)}
                      >
                        <input
                          type="date"
                          className={inputCls}
                          value={dateArrived}
                          onChange={(e) => setDateArrived(e.target.value)}
                        />
                      </Field>
                      <Field
                        label={t("ວັນຂາຍ / ເຊົ່າ", "Date Sold / Rented", lang)}
                        hint={t(
                          "ຕ້ອງຫຼັງວັນທີ່ມາຮອດ",
                          "Must be after arrival date",
                          lang,
                        )}
                      >
                        <input
                          type="date"
                          className={inputCls}
                          value={dateSoldRent}
                          onChange={(e) => setDateSoldRent(e.target.value)}
                        />
                      </Field>
                      <Field
                        label={t(
                          "ເລກທີ່ປ່ອຍລົດ",
                          "Release Number",
                          lang,
                        )}
                      >
                        <input
                          className={inputCls}
                          value={releaseNumber}
                          onChange={(e) => setReleaseNumber(e.target.value)}
                        />
                      </Field>
                    </div>
                  )}
                </FormSection>

                {/* §4 Compliance docs */}
                <FormSection
                  tone="violet"
                  icon={FileTextIcon}
                  title={t(
                    "ພາກທີ 4: ເອກະສານ ແລະ ໃບອະນຸຍາດ",
                    "§4 Documents & Permits",
                    lang,
                  )}
                  subtitle={t(
                    "ປະກັນໄພ, ທະບຽນ, ກວດເຕັກນິກ, ຄ່າທາງ ... ລະບົບຈະເຕືອນເມື່ອໃກ້ໝົດອາຍຸ",
                    "Insurance, registration, inspection, road fee ... auto-alerts before expiry",
                    lang,
                  )}
                >
                  <div className="space-y-3">
                    {docs.map((d, idx) => (
                      <div
                        key={d.uid}
                        className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 relative"
                      >
                        <div className="absolute top-3 right-3 flex items-center gap-2">
                          <span className="text-[10px] font-mono text-[#94a3b8]">
                            #{idx + 1}
                          </span>
                          {docs.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeDoc(d.uid)}
                              className="size-7 rounded-md border border-transparent text-[#dc2626] hover:bg-red-50 flex items-center justify-center transition-colors"
                              title={t("ລຶບ", "Remove", lang)}
                            >
                              <Trash2Icon className="size-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field
                            label={t("ປະເພດເອກະສານ", "Document Type", lang)}
                          >
                            <SearchableDropdown
                              value={d.doc_type}
                              onChange={(v) =>
                                updateDoc(d.uid, { doc_type: v })
                              }
                              options={DOC_TYPES.map((o) => ({
                                value: o.value,
                                label: isLo ? o.labelLo : o.labelEn,
                              }))}
                            />
                          </Field>
                          <Field label={t("ເລກທີ", "Number", lang)}>
                            <input
                              className={inputCls}
                              value={d.doc_number}
                              onChange={(e) =>
                                updateDoc(d.uid, { doc_number: e.target.value })
                              }
                            />
                          </Field>
                          <div className="grid grid-cols-2 gap-3">
                            <Field
                              label={t("ໄລຍະຄຸ້ມຄອງ — ເລີ່ມ", "Valid From", lang)}
                            >
                              <input
                                type="date"
                                className={inputCls}
                                value={d.valid_from}
                                onChange={(e) =>
                                  updateDoc(d.uid, {
                                    valid_from: e.target.value,
                                  })
                                }
                              />
                            </Field>
                            <Field
                              label={t("ຫາ", "Valid To", lang)}
                            >
                              <input
                                type="date"
                                className={inputCls}
                                value={d.valid_to}
                                onChange={(e) =>
                                  updateDoc(d.uid, { valid_to: e.target.value })
                                }
                              />
                            </Field>
                          </div>
                          <Field
                            label={t("ຄ່າໃຊ້ຈ່າຍ (ກີບ)", "Cost (LAK)", lang)}
                          >
                            <input
                              type="number"
                              min={0}
                              className={numericInputCls}
                              value={d.cost_kip}
                              onChange={(e) =>
                                updateDoc(d.uid, { cost_kip: e.target.value })
                              }
                            />
                          </Field>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDocs((prev) => [...prev, newDoc()])}
                      className="w-full h-11 rounded-xl border border-dashed border-[#c4b5fd] bg-[#f5f3ff] hover:bg-[#ede9fe] text-sm font-semibold text-[#7c3aed] flex items-center justify-center gap-2 transition-colors"
                    >
                      <PlusIcon className="size-4" />
                      {t("ເພີ່ມເອກະສານ", "Add Document", lang)}
                    </button>
                  </div>
                </FormSection>
              </>
            )}
          </div>

          {/* ── Right: live summary panel ──────────────────────────── */}
          <div className="w-full lg:w-[340px] shrink-0">
            <div className="lg:sticky lg:top-[180px] space-y-4">
              <SummaryCard
                lang={lang}
                companyName={companyName}
                category={category}
                assetCode={assetCode}
                brand={brand}
                model={model}
                yearProduced={yearProduced}
                opStatus={opStatus}
                docCount={
                  docs.filter(
                    (d) =>
                      d.doc_number.trim() ||
                      d.valid_from ||
                      d.valid_to ||
                      d.cost_kip,
                  ).length
                }
              />
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
                <h3 className="text-xs font-semibold text-[#64748b] mb-2 uppercase tracking-wide">
                  {t("ຄຳແນະນຳ", "Tips", lang)}
                </h3>
                <ul className="space-y-2 text-[12px] text-[#475569] leading-relaxed">
                  <li>
                    {t(
                      "• ລະຫັດລົດຄວນບໍ່ຊ້ຳກັນ — ໃຊ້ AL-001, BD-03 ແບບລຳດັບ",
                      "• Asset codes should be unique — use AL-001, BD-03 style",
                      lang,
                    )}
                  </li>
                  <li>
                    {t(
                      "• ການປ່ຽນປະເພດຈະບໍ່ລ້າງຂໍ້ມູນທີ່ປ້ອນແລ້ວ",
                      "• Switching category won't clear data you've entered",
                      lang,
                    )}
                  </li>
                  <li>
                    {t(
                      "• ເພີ່ມເອກະສານໄດ້ຫຼາຍລາຍການ — ລະບົບເຕືອນເມື່ອໃກ້ໝົດອາຍຸ",
                      "• Add multiple docs — alerts fire as expiry approaches",
                      lang,
                    )}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── FormSection card (same shape as CreateSalesDeclarationForm) ── */

interface FormSectionProps {
  icon: any;
  title: string;
  subtitle?: string;
  tone?: "indigo" | "emerald" | "amber" | "violet";
  children: React.ReactNode;
}

const SECTION_TONES: Record<
  NonNullable<FormSectionProps["tone"]>,
  { bg: string; border: string; icon: string }
> = {
  indigo: { bg: "bg-[#eef2ff]", border: "border-[#deddff]", icon: "text-[#4f46e5]" },
  emerald: { bg: "bg-[#ecfdf5]", border: "border-[#a7f3d0]", icon: "text-[#059669]" },
  amber: { bg: "bg-[#fffbeb]", border: "border-[#fde68a]", icon: "text-[#d97706]" },
  violet: { bg: "bg-[#f5f3ff]", border: "border-[#ddd6fe]", icon: "text-[#7c3aed]" },
};

function FormSection({
  icon: Icon,
  title,
  subtitle,
  tone = "indigo",
  children,
}: FormSectionProps) {
  const palette = SECTION_TONES[tone];
  return (
    <section
      className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border ${palette.border} p-5 sm:p-6`}
    >
      <header className="flex items-start gap-3 mb-4">
        <div
          className={`size-9 rounded-xl ${palette.bg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${palette.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-[#94a3b8] mt-0.5">{subtitle}</p>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
        {label}
        {required && <span className="text-[#dc2626] ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="text-[10px] text-[#94a3b8] mt-1">{hint}</p>}
    </div>
  );
}

/* ─── Category radio card (truck vs equipment) ─────────────────── */

function CategoryCard({
  active,
  icon: Icon,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  icon: any;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-xl border-2 px-4 py-3 flex items-center gap-3 transition-colors ${
        active
          ? "border-[#4f46e5] bg-[#eef2ff]"
          : "border-[#e2e8f0] bg-white hover:border-[#a5b4fc]"
      }`}
    >
      <div
        className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
          active ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] text-[#475569]"
        }`}
      >
        <Icon className="size-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[#1e293b]">{title}</p>
        <p className="text-[11px] text-[#94a3b8]">{subtitle}</p>
      </div>
    </button>
  );
}

/* ─── Right-side summary card ──────────────────────────────────── */

function SummaryCard({
  lang,
  companyName,
  category,
  assetCode,
  brand,
  model,
  yearProduced,
  opStatus,
  docCount,
}: {
  lang: Lang;
  companyName: string;
  category: Category | "";
  assetCode: string;
  brand: string;
  model: string;
  yearProduced: string;
  opStatus: string;
  docCount: number;
}) {
  const isLo = lang === "lo";
  const catLabel =
    category === "truck"
      ? isLo
        ? "ລົດບັນທຸກ"
        : "Truck"
      : category === "equipment"
        ? isLo
          ? "ກົນຈັກໜັກ"
          : "Heavy Equipment"
        : "—";
  const op = OP_STATUS_OPTIONS.find((o) => o.value === opStatus);
  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="size-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
          <ClipboardListIcon className="size-4 text-[#4f46e5]" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-[#1e293b]">
            {isLo ? "ສະຫຼຸບຂໍ້ມູນ" : "Asset Summary"}
          </h3>
          <p className="text-[10px] text-[#94a3b8]">
            {isLo ? "ປ່ຽນແປງເລື້ອຍໆຕາມການປ້ອນ" : "Updates live as you type"}
          </p>
        </div>
      </div>
      <dl className="space-y-2 text-[12px]">
        <Row label={isLo ? "ບໍລິສັດ" : "Company"} value={companyName || "—"} />
        <Row label={isLo ? "ປະເພດ" : "Category"} value={catLabel} />
        <Row label={isLo ? "ລະຫັດ" : "Code"} value={assetCode || "—"} />
        <Row
          label={isLo ? "ຍີ່ຫໍ້ / ລຸ້ນ" : "Brand / Model"}
          value={
            [brand, model].filter(Boolean).join(" / ") || "—"
          }
        />
        <Row
          label={isLo ? "ປີຜະລິດ" : "Year"}
          value={yearProduced || "—"}
        />
        <Row
          label={isLo ? "ສະຖານະ" : "Status"}
          value={op ? (isLo ? op.labelLo : op.labelEn) : "—"}
        />
        <Row
          label={isLo ? "ເອກະສານ" : "Documents"}
          value={
            docCount > 0
              ? `${docCount} ${isLo ? "ລາຍການ" : "items"}`
              : "—"
          }
        />
      </dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#f1f5f9] pb-1.5 last:border-0 last:pb-0">
      <dt className="text-[#94a3b8]">{label}</dt>
      <dd className="text-right font-medium text-[#1e293b] truncate max-w-[180px]">
        {value}
      </dd>
    </div>
  );
}
