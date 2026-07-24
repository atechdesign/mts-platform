import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Polygon,
  Marker,
  Popup,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatNumber } from "@admin/lib/utils";

interface PolygonDrawMapProps {
  coordinates: [number, number][];
  onChange?: (coords: [number, number][]) => void;
  height?: number;
  center?: [number, number];
  zoom?: number;
  readOnly?: boolean;
  /**
   * Optional reference pin showing the project's saved lat/lng so the user has
   * a visible anchor while drawing the polygon. Not draggable, not part of the
   * polygon vertices.
   */
  projectLocation?: [number, number];
  /** Optional label shown in the popup of the project marker. */
  projectLabel?: string;
}

function createDotIcon(color = "#4f46e5") {
  return L.divIcon({
    className: "",
    html: `<div style="width:14px;height:14px;background:${color};border:2px solid white;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,0.3);cursor:pointer"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

// Distinct red pin for the project's reference location so it doesn't get
// confused with the indigo polygon-vertex dots.
function createProjectPinIcon() {
  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:28px;height:36px;">
        <div style="
          position:absolute;left:50%;top:0;transform:translateX(-50%);
          width:24px;height:24px;border-radius:50%;
          background:#ef4444;border:3px solid white;
          box-shadow:0 2px 6px rgba(0,0,0,0.35);
        "></div>
        <div style="
          position:absolute;left:50%;top:18px;transform:translateX(-50%) rotate(45deg);
          width:10px;height:10px;background:#ef4444;border-right:3px solid white;border-bottom:3px solid white;
          box-shadow:1px 1px 2px rgba(0,0,0,0.25);
        "></div>
        <div style="
          position:absolute;left:50%;top:6px;transform:translateX(-50%);
          width:10px;height:10px;border-radius:50%;background:white;
        "></div>
      </div>
    `,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -32],
  });
}

const dotIcon = createDotIcon();
const projectPinIcon = createProjectPinIcon();

function calcPolygonArea(coords: [number, number][]): number {
  if (coords.length < 3) return 0;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  let area = 0;
  for (let i = 0; i < coords.length; i++) {
    const j = (i + 1) % coords.length;
    const [lat1, lng1] = coords[i];
    const [lat2, lng2] = coords[j];
    area += toRad(lng2 - lng1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((area * R * R) / 2);
}

function fmtArea(val: number): string {
  if (val >= 1e6) return formatNumber(val / 1e6, { maxDecimals: 2 });
  if (val >= 1e4) return formatNumber(val, { maxDecimals: 0 });
  return formatNumber(val, { maxDecimals: 2 });
}

function ClickHandler({
  isDrawing,
  onAdd,
}: {
  isDrawing: boolean;
  onAdd: (latlng: [number, number]) => void;
}) {
  useMapEvents({
    click(e) {
      if (isDrawing) onAdd([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export function PolygonDrawMap({
  coordinates,
  onChange,
  height = 400,
  center = [18.0, 103.5],
  zoom = 7,
  readOnly = false,
  projectLocation,
  projectLabel,
}: PolygonDrawMapProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const mapRef = useRef<L.Map | null>(null);

  const handleAddPoint = useCallback(
    (latlng: [number, number]) => {
      onChange?.([...coordinates, latlng]);
    },
    [coordinates, onChange],
  );

  const handleMarkerDrag = useCallback(
    (index: number, latlng: L.LatLng) => {
      const updated = [...coordinates];
      updated[index] = [latlng.lat, latlng.lng];
      onChange?.(updated);
    },
    [coordinates, onChange],
  );

  const handleUndo = useCallback(() => {
    if (coordinates.length > 0) {
      onChange?.(coordinates.slice(0, -1));
    }
  }, [coordinates, onChange]);

  const handleClear = useCallback(() => {
    onChange?.([]);
    setIsDrawing(false);
  }, [onChange]);

  const areaData = useMemo(() => {
    if (coordinates.length < 3) return null;
    const sqm = calcPolygonArea(coordinates);
    return {
      sqMeters: sqm,
      hectares: sqm / 10000,
      sqKm: sqm / 1e6,
    };
  }, [coordinates]);

  // Fit map to polygon bounds when coordinates load
  useEffect(() => {
    if (mapRef.current && coordinates.length >= 3) {
      const bounds = L.latLngBounds(coordinates.map(([lat, lng]) => [lat, lng]));
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [coordinates.length >= 3 ? "fit" : "nofit"]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-[#e2e8f0]" style={{ height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: "100%", width: "100%" }}
        ref={mapRef}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org">OSM</a>'
        />
        <ClickHandler isDrawing={isDrawing} onAdd={handleAddPoint} />

        {/* Reference pin for the project's saved lat/lng. Not draggable, not part
            of polygon vertices — purely a visual anchor for the user. */}
        {projectLocation && (
          <Marker position={projectLocation} icon={projectPinIcon}>
            <Popup>
              <div style={{ minWidth: 160 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>
                  {projectLabel || "ຈຸດທີ່ຕັ້ງໂຄງການ"}
                </div>
                <div style={{ fontSize: 11, color: "#475569" }}>
                  Lat: {projectLocation[0].toFixed(6)}
                </div>
                <div style={{ fontSize: 11, color: "#475569" }}>
                  Lng: {projectLocation[1].toFixed(6)}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {coordinates.length >= 3 && (
          <Polygon
            positions={coordinates}
            pathOptions={{
              color: "#4f46e5",
              fillColor: "#4f46e5",
              fillOpacity: 0.2,
              weight: 2,
            }}
          />
        )}

        {!readOnly &&
          coordinates.map((pos, i) => (
            <Marker
              key={`${i}-${pos[0]}-${pos[1]}`}
              position={pos}
              icon={dotIcon}
              draggable
              eventHandlers={{
                dragend: (e) => handleMarkerDrag(i, e.target.getLatLng()),
              }}
            />
          ))}
      </MapContainer>

      {/* Controls overlay */}
      {!readOnly && (
        <div className="absolute top-3 left-3 z-[1000] flex gap-2">
          <button
            type="button"
            onClick={() => setIsDrawing(!isDrawing)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium shadow-md transition-all ${
              isDrawing
                ? "bg-green-600 text-white hover:bg-green-700"
                : "bg-[#4f46e5] text-white hover:bg-[#4338ca]"
            }`}
          >
            {isDrawing ? "ຢຸດວາດ" : "ເລີ່ມວາດ Polygon"}
          </button>
          {coordinates.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#1a1d2e] text-[#475569] shadow-md hover:bg-[#f1f5f9] border border-[#e2e8f0]"
              >
                ↩ ຍ້ອນກັບ
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#1a1d2e] text-red-600 shadow-md hover:bg-red-50 border border-[#e2e8f0]"
              >
                ລ້າງ
              </button>
            </>
          )}
        </div>
      )}

      {/* Drawing hint */}
      {isDrawing && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[1000] bg-black/70 text-white text-xs px-4 py-2 rounded-full">
          ກົດເທິງແຜນທີ່ເພື່ອເພີ່ມຈຸດ ({coordinates.length} ຈຸດ)
        </div>
      )}

      {/* Area display */}
      {areaData && (
        <div className="absolute bottom-3 right-3 z-[1000] bg-white/80 backdrop-blur-md rounded-xl p-3 shadow-lg border border-[#e2e8f0] min-w-[180px]">
          <p className="text-[10px] text-[#94a3b8] uppercase font-semibold mb-2">ເນື້ອທີ່ Polygon</p>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#64748b]">ຕາແມັດ</span>
              <span className="text-xs font-semibold text-[#4f46e5]">{fmtArea(areaData.sqMeters)} m²</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#64748b]">ເຮັກຕາ</span>
              <span className="text-xs font-semibold text-[#7c3aed]">{fmtArea(areaData.hectares)} ha</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#64748b]">ຕາກິໂລແມັດ</span>
              <span className="text-xs font-semibold text-[#9333ea]">{fmtArea(areaData.sqKm)} km²</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
