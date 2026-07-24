import type { TransportManifestView } from "@admin/lib/transportManifests";

export type EPermitManifestVehicleType = "internal" | "foreign";
export type EPermitManifestTaxPaymentState = "paid" | "pending" | "unpaid";
export type EPermitManifestLang = "lo" | "en";

export type EPermitVehicleSummary = {
  hasManifestVehicles: boolean;
  count: number;
  plates: string[];
  drivers: string[];
};

type FallbackPermitVehicle = {
  plate?: string | null;
  driver?: string | null;
};

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function hasValue(value: unknown): boolean {
  const normalized = text(value);
  return normalized.length > 0 && normalized !== "-" && normalized !== "—";
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(hasValue)));
}

export function buildEPermitManifestVehicleIndex(
  manifests: TransportManifestView[],
): Map<string, TransportManifestView[]> {
  const index = new Map<string, TransportManifestView[]>();
  for (const manifest of manifests) {
    const permitId = text(manifest.ePermitRef);
    if (!permitId) continue;
    const current = index.get(permitId) ?? [];
    current.push(manifest);
    index.set(permitId, current);
  }
  return index;
}

export function getEPermitVehicleSummary(
  permit: FallbackPermitVehicle,
  manifests: TransportManifestView[],
): EPermitVehicleSummary {
  const manifestVehicles = manifests.filter(
    (manifest) => hasValue(manifest.plate) || hasValue(manifest.driver),
  );
  if (manifestVehicles.length > 0) {
    return {
      hasManifestVehicles: true,
      count: manifestVehicles.length,
      plates: unique(manifestVehicles.map((manifest) => manifest.plate)),
      drivers: unique(manifestVehicles.map((manifest) => manifest.driver)),
    };
  }

  const plates = hasValue(permit.plate) ? [text(permit.plate)] : [];
  const drivers = hasValue(permit.driver) ? [text(permit.driver)] : [];
  return {
    hasManifestVehicles: false,
    count: Math.max(plates.length, drivers.length),
    plates,
    drivers,
  };
}

export function getEPermitManifestVehicleType(
  manifest: TransportManifestView,
): EPermitManifestVehicleType {
  if (
    manifest.companyId != null &&
    manifest.vehicleCompanyId != null &&
    manifest.companyId !== manifest.vehicleCompanyId
  ) {
    return "foreign";
  }
  return "internal";
}

export function getEPermitManifestVehicleTypeLabel(
  manifest: TransportManifestView,
  lang: EPermitManifestLang,
): string {
  const type = getEPermitManifestVehicleType(manifest);
  if (type === "foreign") {
    return lang === "lo" ? "ລົດຕ່າງປະເທດ" : "External vehicle";
  }
  return lang === "lo" ? "ລົດພາຍໃນ" : "Internal vehicle";
}

export function getEPermitManifestTaxPaymentState(
  manifest: TransportManifestView,
): EPermitManifestTaxPaymentState {
  const status = text(manifest.taxPaymentStatus).toLowerCase();
  if (status === "paid" || hasValue(manifest.taxPaidAt)) return "paid";
  if (
    hasValue(manifest.taxDeclarationId) ||
    hasValue(manifest.taxRisRef) ||
    hasValue(manifest.customsRef)
  ) {
    return "pending";
  }
  return "unpaid";
}

export function getEPermitManifestTaxPaymentLabel(
  manifest: TransportManifestView,
  lang: EPermitManifestLang,
): string {
  const state = getEPermitManifestTaxPaymentState(manifest);
  if (state === "paid") {
    return lang === "lo" ? "ຊຳລະພາສີແລ້ວ" : "Tax paid";
  }
  if (state === "pending") {
    return lang === "lo" ? "ລໍຖ້າຊຳລະພາສີ" : "Tax pending";
  }
  return lang === "lo" ? "ຍັງບໍ່ທັນຊຳລະພາສີ" : "Tax not paid";
}

const MANIFEST_STATUS_LABELS: Record<string, Record<EPermitManifestLang, string>> = {
  draft: { lo: "ແບບຮ່າງ", en: "Draft" },
  pending_review: { lo: "ລໍຖ້າກວດສອບ", en: "Pending review" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  active: { lo: "ກຳລັງຂົນສົ່ງ", en: "In transit" },
  in_transit: { lo: "ກຳລັງຂົນສົ່ງ", en: "In transit" },
  at_wim: { lo: "ຊັ່ງນ້ຳໜັກ", en: "At WIM" },
  checkpoint: { lo: "ຮອດດ່ານແລ້ວ", en: "At checkpoint" },
  arrived: { lo: "ຮອດແລ້ວ", en: "Arrived" },
  completed: { lo: "ຂົນສົ່ງສຳເລັດແລ້ວ", en: "Completed" },
  closed: { lo: "ປິດລາຍການ", en: "Closed" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled" },
  pending_stockyard_assignment: { lo: "ລໍຖ້າກຳນົດສາງ", en: "Needs stockyard" },
  flagged: { lo: "ຕ້ອງກວດສອບ", en: "Flagged" },
};

export function getEPermitManifestStatusLabel(
  manifest: TransportManifestView,
  lang: EPermitManifestLang,
): string {
  const status = text(manifest.rawStatus || manifest.status).toLowerCase();
  const fallbackStatus = text(manifest.rawStatus || manifest.status);
  return MANIFEST_STATUS_LABELS[status]?.[lang] ?? (fallbackStatus || "-");
}
