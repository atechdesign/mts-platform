// TypeScript-facing module shim. Metro picks the platform-specific file
// (`GisMapView.native.tsx` or `GisMapView.web.tsx`) at bundle time; this
// re-export exists only so `tsc --noEmit` can resolve the import.
export { default } from "./GisMapView.web";
export type { Parcel, ParcelStatus } from "@/lib/gis-types";
