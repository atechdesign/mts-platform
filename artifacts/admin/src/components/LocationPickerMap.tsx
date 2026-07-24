/**
 * LocationPickerMap — small leaflet map that lets the user pin a single
 * point (lat / lng). Click on the map to drop / move the pin, drag the
 * pin to fine-tune, type values into the parent inputs and the pin
 * follows. Designed for the concession-project create/edit form's
 * "mark the project on the map" requirement.
 *
 * Centers on Vientiane (17.9757, 102.6331) when no value is set.
 *
 * UX affordances:
 *   • Crosshair cursor on the map body so the user knows it's clickable
 *   • Header chip displays the current lat / lng (or "ຍັງບໍ່ໄດ້ໝາຍ")
 *   • "ໃຊ້ຕຳແໜ່ງປັດຈຸບັນ" button (browser Geolocation API)
 *   • "ລ້າງໝຸດ" button — clears the pin
 *   • Hint line below explaining "click to drop, drag to adjust"
 */
import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CrosshairIcon, LocateIcon, Trash2Icon } from "lucide-react";

interface LocationPickerMapProps {
  lat: string;
  lng: string;
  onChange: (next: { lat: string; lng: string }) => void;
  height?: number;
  /** Disable click + drag. The map still pans / zooms. */
  readOnly?: boolean;
}

function createPinIcon() {
  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:28px;height:36px;">
        <div style="
          position:absolute;left:50%;top:0;transform:translateX(-50%);
          width:24px;height:24px;border-radius:50%;
          background:#4f46e5;border:3px solid white;
          box-shadow:0 2px 6px rgba(0,0,0,0.35);
        "></div>
        <div style="
          position:absolute;left:50%;top:18px;transform:translateX(-50%) rotate(45deg);
          width:10px;height:10px;background:#4f46e5;border-right:3px solid white;border-bottom:3px solid white;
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
  });
}

const DEFAULT_CENTER: [number, number] = [17.9757, 102.6331]; // Vientiane

/** Parse a lat/lng pair from string inputs. Returns null when EITHER
 *  value is blank or out of range. Critical: `Number("")` is 0, which
 *  is technically finite — so a naive Number() check would render the
 *  pin at (0, 0) Atlantic Ocean when the parent is just initialized. */
function parseLatLng(lat: string, lng: string): [number, number] | null {
  if (!lat?.trim() || !lng?.trim()) return null;
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) > 90 || Math.abs(b) > 180) return null;
  return [a, b];
}

/** Re-center the map when the parent typed a new lat/lng. */
function RecenterOnChange({ position }: { position: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.setView(position, Math.max(map.getZoom(), 11));
    }
  }, [position, map]);
  return null;
}

/** Click-to-drop pin. */
function ClickHandler({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function fmt(v: string): string {
  if (!v?.trim()) return "—";
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(6) : v;
}

export function LocationPickerMap({
  lat,
  lng,
  onChange,
  height = 360,
  readOnly = false,
}: LocationPickerMapProps) {
  const position = parseLatLng(lat, lng);
  const icon = useMemo(() => createPinIcon(), []);
  const [locating, setLocating] = useState(false);

  const center: [number, number] = position ?? DEFAULT_CENTER;
  const zoom = position ? 12 : 7;

  const setLatLng = (la: number, ln: number) => {
    onChange({
      lat: la.toFixed(6),
      lng: ln.toFixed(6),
    });
  };

  const handleClear = () => {
    if (readOnly) return;
    onChange({ lat: "", lng: "" });
  };

  const handleUseCurrentLocation = () => {
    if (readOnly) return;
    if (!navigator.geolocation) {
      window.alert(
        "ບຣາວເຊີຂອງທ່ານບໍ່ຮອງຮັບການໃຊ້ຕຳແໜ່ງ — Geolocation API not available",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatLng(pos.coords.latitude, pos.coords.longitude);
        setLocating(false);
      },
      (err) => {
        console.warn("[LocationPickerMap] geolocation error", err);
        window.alert("ບໍ່ສາມາດເຂົ້າຫາຕຳແໜ່ງປັດຈຸບັນໄດ້ — " + err.message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Header — current readout + action buttons */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#eef2ff] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f]">
            <CrosshairIcon className="size-3" />
            Lat: {fmt(lat)}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#eef2ff] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f]">
            <CrosshairIcon className="size-3" />
            Lng: {fmt(lng)}
          </span>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] hover:text-[#4f46e5] hover:border-[#4f46e5] text-xs font-medium transition-colors disabled:opacity-60"
            >
              <LocateIcon className="size-3.5" />
              {locating ? "ກຳລັງຫາ..." : "ໃຊ້ຕຳແໜ່ງປັດຈຸບັນ"}
            </button>
            {position && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#fecaca] bg-white dark:bg-[#1a1d2e] text-[#dc2626] hover:bg-[#fef2f2] text-xs font-medium transition-colors"
              >
                <Trash2Icon className="size-3.5" />
                ລ້າງໝຸດ
              </button>
            )}
          </div>
        )}
      </div>

      {/* Map */}
      <div
        className="rounded-xl overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348]"
        style={{ height }}
      >
        <MapContainer
          center={center}
          zoom={zoom}
          style={{
            height: "100%",
            width: "100%",
            cursor: readOnly ? "default" : "crosshair",
          }}
          attributionControl={false}
          scrollWheelZoom
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <RecenterOnChange position={position} />
          {!readOnly && <ClickHandler onPick={setLatLng} />}
          {position && (
            <Marker
              position={position}
              icon={icon}
              draggable={!readOnly}
              eventHandlers={{
                dragend(e) {
                  if (readOnly) return;
                  const ll = (e.target as L.Marker).getLatLng();
                  setLatLng(ll.lat, ll.lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      {/* Hint */}
      {!readOnly && (
        <p className="text-[11px] text-[#94a3b8] leading-relaxed">
          ກົດຕຳແໜ່ງເທິງແຜນທີ່ເພື່ອວາງໝຸດ — ດຶງໝຸດເພື່ອປັບແບບລະອຽດ
          ຫຼື ໃຊ້ປຸ່ມ <span className="font-semibold">ໃຊ້ຕຳແໜ່ງປັດຈຸບັນ</span>
          {" "}ດ້ານເທິງ
        </p>
      )}
    </div>
  );
}

export default LocationPickerMap;
