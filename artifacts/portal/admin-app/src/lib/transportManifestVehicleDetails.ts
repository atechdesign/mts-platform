import type { TransportManifestView } from "@admin/lib/transportManifests";

export type TransportManifestVehicleLang = "lo" | "en";
export type TransportManifestVehicleType = "internal" | "foreign";
export type TransportManifestVehicleOwnerRef = {
  companyId?: number | null;
  vehicleCompanyId?: number | null;
};

export type TransportManifestVehicleSummary = {
  hasVehicles: boolean;
  count: number;
  plates: string[];
  drivers: string[];
};

export type TaxDeclarationManifestVehicleIndex = {
  byManifestId: Map<string, TransportManifestView>;
  byTaxDeclarationId: Map<string, TransportManifestView>;
  byPermitId: Map<string, TransportManifestView[]>;
};

type TaxDeclarationVehicleRef = {
  id?: string | null;
  manifestId?: string | null;
  permitId?: string | null;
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

export function buildTaxDeclarationManifestVehicleIndex(
  manifests: TransportManifestView[],
): TaxDeclarationManifestVehicleIndex {
  const byManifestId = new Map<string, TransportManifestView>();
  const byTaxDeclarationId = new Map<string, TransportManifestView>();
  const byPermitId = new Map<string, TransportManifestView[]>();

  for (const manifest of manifests) {
    const manifestId = text(manifest.id);
    if (manifestId) {
      byManifestId.set(manifestId, manifest);
    }

    const taxDeclarationId = text(manifest.taxDeclarationId);
    if (taxDeclarationId) {
      byTaxDeclarationId.set(taxDeclarationId, manifest);
    }

    const permitId = text(manifest.ePermitRef);
    if (permitId) {
      const current = byPermitId.get(permitId) ?? [];
      current.push(manifest);
      byPermitId.set(permitId, current);
    }
  }

  return { byManifestId, byTaxDeclarationId, byPermitId };
}

export function getTaxDeclarationManifestVehicles(
  declaration: TaxDeclarationVehicleRef,
  index: TaxDeclarationManifestVehicleIndex,
): TransportManifestView[] {
  const manifestId = text(declaration.manifestId);
  if (manifestId) {
    const exactManifest = index.byManifestId.get(manifestId);
    if (exactManifest) return [exactManifest];
  }

  const taxDeclarationId = text(declaration.id);
  if (taxDeclarationId) {
    const exactManifest = index.byTaxDeclarationId.get(taxDeclarationId);
    if (exactManifest) return [exactManifest];
  }

  const permitId = text(declaration.permitId);
  return permitId ? index.byPermitId.get(permitId) ?? [] : [];
}

export function getTransportManifestVehicleSummary(
  manifests: TransportManifestView[],
): TransportManifestVehicleSummary {
  const rows = manifests.filter(
    (manifest) => hasValue(manifest.plate) || hasValue(manifest.driver),
  );

  return {
    hasVehicles: rows.length > 0,
    count: rows.length,
    plates: unique(rows.map((manifest) => manifest.plate)),
    drivers: unique(rows.map((manifest) => manifest.driver)),
  };
}

export function getTransportManifestVehicleType(
  manifest: TransportManifestVehicleOwnerRef,
): TransportManifestVehicleType {
  if (
    manifest.companyId != null &&
    manifest.vehicleCompanyId != null &&
    manifest.companyId !== manifest.vehicleCompanyId
  ) {
    return "foreign";
  }
  return "internal";
}

export function getTransportManifestVehicleTypeLabel(
  manifest: TransportManifestVehicleOwnerRef,
  lang: TransportManifestVehicleLang,
): string {
  const type = getTransportManifestVehicleType(manifest);
  if (type === "foreign") {
    return lang === "lo" ? "ລົດຕ່າງປະເທດ" : "External vehicle";
  }
  return lang === "lo" ? "ລົດພາຍໃນ" : "Internal vehicle";
}
