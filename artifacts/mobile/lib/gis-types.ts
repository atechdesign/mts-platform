export type ParcelStatus = "approved" | "in_progress" | "alert" | "vacant";

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface Parcel {
  id: string;
  landTitleNo: string;
  permitNo: string | null;
  coordinates: LatLng[];
  centroid: LatLng;
  status: ParcelStatus;
  area: number;
  landType: string;
  village: string;
  district: string;
  applicant: string | null;
  fee: number;
  fine: number;
  progressPercent: number | null;
  expiryDate: string | null;
  aiSummary: string;
  complianceScore: number | null;
}

export const PARCEL_STATUS_COLORS: Record<
  ParcelStatus,
  { fill: string; stroke: string; chipBg: string; label: string }
> = {
  approved: {
    fill: "rgba(34,197,94,0.30)",
    stroke: "#22c55e",
    chipBg: "#22c55e",
    label: "ອະນຸມັດແລ້ວ",
  },
  in_progress: {
    fill: "rgba(245,158,11,0.30)",
    stroke: "#f59e0b",
    chipBg: "#f59e0b",
    label: "ລໍຖ້າອະນຸມັດ",
  },
  alert: {
    fill: "rgba(239,68,68,0.30)",
    stroke: "#ef4444",
    chipBg: "#ef4444",
    label: "ກໍ່ສ້າງຜິດກົດ",
  },
  vacant: {
    fill: "rgba(0,53,189,0.06)",
    stroke: "#0035BD",
    chipBg: "#0035BD",
    label: "ທີ່ດິນຈົດທະບຽນ",
  },
};
