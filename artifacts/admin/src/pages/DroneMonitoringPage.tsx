import { useState, useRef, useEffect, useCallback } from "react";
import {
  MapContainer,
  TileLayer,
  Polygon,
  Polyline,
  Marker,
  Popup,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatNumber } from "@/lib/utils";
import {
  PlaneIcon,
  UploadIcon,
  RulerIcon,
  SquareDashedIcon,
  LayersIcon,
  PlusIcon,
  Trash2Icon,
  InfoIcon,
  WeightIcon,
  ScanIcon,
  XIcon,
  EyeIcon,
  EyeOffIcon,
} from "lucide-react";

type Lang = "lo" | "en";
const fontBase = "font-['Noto_Sans_Lao','Inter',sans-serif]";

type DrawMode = "idle" | "distance" | "area";

interface Stockpile {
  id: string;
  name: string;
  mineralType: string;
  areaSqM: number;
  volumeM3: number;
  estimatedTonnes: number;
  confidence: number;
  color: string;
  coords: [number, number][];
  visible: boolean;
}

interface MeasurementPoint {
  lat: number;
  lng: number;
}

const SAMPLE_STOCKPILES: Stockpile[] = [
  {
    id: "sp1",
    name: "ກອງ A-01",
    mineralType: "ທອງຄຳ (Au)",
    areaSqM: 1240,
    volumeM3: 3720,
    estimatedTonnes: 9300,
    confidence: 91,
    color: "#f59e0b",
    visible: true,
    coords: [
      [18.133, 102.621],
      [18.134, 102.623],
      [18.133, 102.624],
      [18.132, 102.622],
    ],
  },
  {
    id: "sp2",
    name: "ກອງ B-02",
    mineralType: "ທອງແດງ (Cu)",
    areaSqM: 860,
    volumeM3: 2150,
    estimatedTonnes: 19350,
    confidence: 87,
    color: "#ea580c",
    visible: true,
    coords: [
      [18.136, 102.618],
      [18.137, 102.62],
      [18.136, 102.621],
      [18.135, 102.619],
    ],
  },
  {
    id: "sp3",
    name: "ກອງ C-03",
    mineralType: "ບໍກໄຊ",
    areaSqM: 2100,
    volumeM3: 5250,
    estimatedTonnes: 10500,
    confidence: 79,
    color: "#dc2626",
    visible: true,
    coords: [
      [18.13, 102.616],
      [18.131, 102.619],
      [18.13, 102.62],
      [18.129, 102.617],
    ],
  },
  {
    id: "sp4",
    name: "ກອງ D-04",
    mineralType: "ຄ້ອນໄຟ",
    areaSqM: 540,
    volumeM3: 1080,
    estimatedTonnes: 5400,
    confidence: 83,
    color: "#64748b",
    visible: false,
    coords: [
      [18.128, 102.625],
      [18.129, 102.626],
      [18.128, 102.627],
      [18.127, 102.625],
    ],
  },
];

function toRad(deg: number) {
  return deg * (Math.PI / 180);
}

function haversineM(a: MeasurementPoint, b: MeasurementPoint): number {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const sin2 =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(sin2));
}

function polygonAreaM2(pts: MeasurementPoint[]): number {
  if (pts.length < 3) return 0;
  let area = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const xi = pts[i].lng * 111320 * Math.cos(toRad(pts[i].lat));
    const yi = pts[i].lat * 110540;
    const xj = pts[j].lng * 111320 * Math.cos(toRad(pts[j].lat));
    const yj = pts[j].lat * 110540;
    area += xi * yj - xj * yi;
  }
  return Math.abs(area / 2);
}

function MapClickHandler({
  mode,
  onPoint,
}: {
  mode: DrawMode;
  onPoint: (p: MeasurementPoint) => void;
}) {
  useMapEvents({
    click: (e) => {
      if (mode !== "idle") onPoint({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export function DroneMonitoringPage() {
  const [lang, setLang] = useState<Lang>("lo");
  const [drawMode, setDrawMode] = useState<DrawMode>("idle");
  const [measurePts, setMeasurePts] = useState<MeasurementPoint[]>([]);
  const [stockpiles, setStockpiles] = useState<Stockpile[]>(SAMPLE_STOCKPILES);
  const [selectedSp, setSelectedSp] = useState<string | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [showUploadDrop, setShowUploadDrop] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const CENTER: [number, number] = [18.132, 102.621];

  const distanceM = useMemo_dist(measurePts);
  const areaM2 = drawMode === "area" ? polygonAreaM2(measurePts) : 0;

  function useMemo_dist(pts: MeasurementPoint[]) {
    let total = 0;
    for (let i = 1; i < pts.length; i++)
      total += haversineM(pts[i - 1], pts[i]);
    return total;
  }

  function handleModeToggle(mode: DrawMode) {
    setDrawMode((prev) => (prev === mode ? "idle" : mode));
    setMeasurePts([]);
  }

  function handlePoint(p: MeasurementPoint) {
    setMeasurePts((prev) => [...prev, p]);
  }

  function clearMeasure() {
    setMeasurePts([]);
    setDrawMode("idle");
  }

  function toggleVisible(id: string) {
    setStockpiles((prev) =>
      prev.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)),
    );
  }

  function handleImageUpload(file: File) {
    const url = URL.createObjectURL(file);
    setUploadedImage(url);
    setShowUploadDrop(false);
  }

  const selectedSpData = stockpiles.find((s) => s.id === selectedSp);

  const markerIcon = (color: string) =>
    L.divIcon({
      html: `<div style="width:12px;height:12px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,.3)"></div>`,
      className: "",
      iconSize: [12, 12],
      iconAnchor: [6, 6],
    });

  const measureDotIcon = L.divIcon({
    html: `<div style="width:8px;height:8px;border-radius:50%;background:#4f46e5;border:2px solid white"></div>`,
    className: "",
    iconSize: [8, 8],
    iconAnchor: [4, 4],
  });

  return (
    <div
      className={`pt-[82px] pb-6 px-4 sm:px-6 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen ${fontBase}`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0891b2] to-[#4f46e5] flex items-center justify-center shrink-0">
            <PlaneIcon className="size-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0f172a] dark:text-white">
              {lang === "lo"
                ? "ຕິດຕາມການຂຸດຄົ້ນດ້ວຍ Drone"
                : "Drone Monitoring Hub"}
            </h1>
            <p className="text-xs text-[#94a3b8]">
              {lang === "lo"
                ? "ພາບ Orthomosaic · ວັດແທກ · ກອງແຮ່ AI"
                : "Orthomosaic Viewer · Measurement · AI Stockpile"}
            </p>
          </div>
          {/* scope chip — this hub watches the mine area itself */}
          <span className="ml-1 inline-flex items-center gap-1.5 self-center rounded-full bg-[#ecfeff] dark:bg-[#0e7490]/20 border border-[#a5f3fc] dark:border-[#0e7490]/40 px-2.5 py-1 text-[11px] font-semibold text-[#0e7490] dark:text-[#67e8f9]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#06b6d4] animate-pulse" />
            {lang === "lo" ? "ຕິດຕາມບໍລິເວນບໍ່" : "Monitoring the mine area"}
          </span>
        </div>
        <button
          onClick={() => setLang((l) => (l === "lo" ? "en" : "lo"))}
          className="h-8 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#64748b] hover:bg-[#f1f5f9] transition-colors"
        >
          {lang === "lo" ? "EN" : "ລາວ"}
        </button>
      </div>

      <div className="flex gap-4 h-[calc(100vh-180px)] min-h-[540px]">
        {/* Map + Toolbar */}
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Upload Ortho */}
            <button
              onClick={() => setShowUploadDrop((p) => !p)}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#374151] dark:text-[#d1d5db] hover:bg-[#f1f5f9] transition-colors"
            >
              <UploadIcon className="size-3.5" />
              {lang === "lo" ? "ອັບໂຫລດ Orthomosaic" : "Upload Orthomosaic"}
            </button>
            <div className="w-px h-6 bg-[#e2e8f0] dark:bg-[#2d3348]" />
            {/* Measure Distance */}
            <button
              onClick={() => handleModeToggle("distance")}
              className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs transition-colors ${
                drawMode === "distance"
                  ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                  : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#374151] dark:text-[#d1d5db] hover:bg-[#f1f5f9]"
              }`}
            >
              <RulerIcon className="size-3.5" />
              {lang === "lo" ? "ວັດໄລຍະ" : "Measure Distance"}
            </button>
            {/* Measure Area */}
            <button
              onClick={() => handleModeToggle("area")}
              className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs transition-colors ${
                drawMode === "area"
                  ? "bg-[#7c3aed] text-white border-[#7c3aed]"
                  : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#374151] dark:text-[#d1d5db] hover:bg-[#f1f5f9]"
              }`}
            >
              <SquareDashedIcon className="size-3.5" />
              {lang === "lo" ? "ວັດເນື້ອທີ່" : "Measure Area"}
            </button>
            {measurePts.length > 0 && (
              <>
                <div className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#eef2ff] border border-[#c7d2fe] dark:border-[#312e5f] text-xs text-[#4f46e5] font-semibold font-['Inter',sans-serif]">
                  {drawMode === "distance" &&
                    measurePts.length >= 2 &&
                    `${distanceM.toFixed(1)} m`}
                  {drawMode === "area" &&
                    measurePts.length >= 3 &&
                    `${formatNumber(areaM2, { maxDecimals: 0 })} m²`}
                  {((drawMode === "distance" && measurePts.length < 2) ||
                    (drawMode === "area" && measurePts.length < 3)) && (
                    <span className="text-[#94a3b8]">
                      {lang === "lo"
                        ? "ກົດແຜນທີ່ເພື່ອວັດ"
                        : "Click map to measure"}
                    </span>
                  )}
                </div>
                <button
                  onClick={clearMeasure}
                  className="flex items-center gap-1 h-9 px-2.5 rounded-xl border border-red-200 bg-red-50 text-red-500 text-xs hover:bg-red-100 transition-colors"
                >
                  <XIcon className="size-3" />
                  {lang === "lo" ? "ລ້າງ" : "Clear"}
                </button>
              </>
            )}
            {drawMode !== "idle" && measurePts.length === 0 && (
              <span className="text-[10px] text-[#94a3b8] italic">
                {lang === "lo"
                  ? "ກົດໃສ່ແຜນທີ່ເພື່ອເລີ່ມວັດ..."
                  : "Click on the map to start measuring..."}
              </span>
            )}
          </div>

          {/* Upload drop area */}
          {showUploadDrop && (
            <div
              className="bg-white dark:bg-[#1a1d2e] border-2 border-dashed border-[#c7d2fe] dark:border-[#3730a3] rounded-xl p-4 text-center cursor-pointer hover:bg-[#f5f3ff]/50 transition-colors"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) handleImageUpload(f);
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*,.tif,.tiff"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImageUpload(f);
                }}
              />
              <ScanIcon className="size-8 text-[#c7d2fe] mx-auto mb-2" />
              <p className={`text-sm font-medium text-[#4f46e5] ${fontBase}`}>
                {lang === "lo"
                  ? "ອັບໂຫລດພາບ Orthomosaic / GeoTIFF"
                  : "Upload Orthomosaic / GeoTIFF image"}
              </p>
              <p className="text-xs text-[#94a3b8]">
                JPG, PNG, TIF —{" "}
                {lang === "lo" ? "ຄວາມລະອຽດສູງ" : "High resolution"}
              </p>
              {uploadedImage && (
                <p className="text-xs text-[#059669] mt-2 font-semibold">
                  ✓ {lang === "lo" ? "ໂຫລດໄຟລ໌ສຳເລັດ" : "Image loaded"}
                </p>
              )}
            </div>
          )}

          {/* Map */}
          <div
            className={`flex-1 rounded-[20px] overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348] ${drawMode !== "idle" ? "cursor-crosshair" : ""}`}
            style={{ minHeight: 380 }}
          >
            <MapContainer
              center={CENTER}
              zoom={15}
              style={{ height: "100%", width: "100%" }}
              zoomControl
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapClickHandler mode={drawMode} onPoint={handlePoint} />

              {/* Stockpile polygons */}
              {stockpiles
                .filter((s) => s.visible)
                .map((sp) => (
                  <Polygon
                    key={sp.id}
                    positions={sp.coords}
                    pathOptions={{
                      color: sp.color,
                      fillColor: sp.color,
                      fillOpacity: 0.25,
                      weight: 2,
                    }}
                    eventHandlers={{ click: () => setSelectedSp(sp.id) }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <b>{sp.name}</b>
                        <br />
                        {sp.mineralType}
                        <br />~{sp.estimatedTonnes.toLocaleString()} t
                      </div>
                    </Popup>
                  </Polygon>
                ))}

              {/* Stockpile center markers */}
              {stockpiles
                .filter((s) => s.visible)
                .map((sp) => {
                  const avgLat =
                    sp.coords.reduce((a, c) => a + c[0], 0) / sp.coords.length;
                  const avgLng =
                    sp.coords.reduce((a, c) => a + c[1], 0) / sp.coords.length;
                  return (
                    <Marker
                      key={`m-${sp.id}`}
                      position={[avgLat, avgLng]}
                      icon={markerIcon(sp.color)}
                    >
                      <Popup>
                        <div className="text-xs font-semibold">{sp.name}</div>
                      </Popup>
                    </Marker>
                  );
                })}

              {/* Measurement line */}
              {measurePts.length >= 2 && drawMode === "distance" && (
                <Polyline
                  positions={measurePts.map(
                    (p) => [p.lat, p.lng] as [number, number],
                  )}
                  pathOptions={{
                    color: "#4f46e5",
                    weight: 2,
                    dashArray: "6 4",
                  }}
                />
              )}
              {measurePts.length >= 2 && drawMode === "area" && (
                <Polygon
                  positions={measurePts.map(
                    (p) => [p.lat, p.lng] as [number, number],
                  )}
                  pathOptions={{
                    color: "#7c3aed",
                    fillColor: "#7c3aed",
                    fillOpacity: 0.15,
                    weight: 2,
                    dashArray: "6 4",
                  }}
                />
              )}
              {measurePts.map((p, i) => (
                <Marker
                  key={i}
                  position={[p.lat, p.lng]}
                  icon={measureDotIcon}
                />
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Stockpile Sidebar */}
        <div className="w-72 shrink-0 flex flex-col gap-3">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden flex flex-col flex-1">
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <WeightIcon className="size-4 text-[#4f46e5]" />
                  <p
                    className={`text-xs font-semibold text-[#374151] dark:text-[#d1d5db] ${fontBase}`}
                  >
                    {lang === "lo" ? "ກອງແຮ່ (AI)" : "Stockpiles (AI Est.)"}
                  </p>
                </div>
                <span className="text-[10px] px-2 py-0.5 bg-[#4f46e5]/10 text-[#4f46e5] rounded-full font-semibold font-['Inter',sans-serif]">
                  {stockpiles.length}
                </span>
              </div>
              <p className="text-[10px] text-[#94a3b8] mt-1">
                {lang === "lo"
                  ? "ຄ່ານ້ຳໜັກທີ່ AI ຄິດໄລ່ຈາກ Drone"
                  : "AI-estimated weights from drone imagery"}
              </p>
            </div>

            {/* Summary */}
            <div className="px-4 py-2 bg-[#f8faff] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[9px] text-[#94a3b8] uppercase">
                    {lang === "lo" ? "ລວມນ້ຳໜັກ" : "Total Weight"}
                  </p>
                  <p className="text-sm font-bold text-[#0f172a] dark:text-white font-['Inter',sans-serif]">
                    {stockpiles
                      .reduce((a, s) => a + s.estimatedTonnes, 0)
                      .toLocaleString()}{" "}
                    t
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-[#94a3b8] uppercase">
                    {lang === "lo" ? "ລວມເນື້ອທີ່" : "Total Area"}
                  </p>
                  <p className="text-sm font-bold text-[#0f172a] dark:text-white font-['Inter',sans-serif]">
                    {(
                      stockpiles.reduce((a, s) => a + s.areaSqM, 0) / 10000
                    ).toFixed(2)}{" "}
                    ha
                  </p>
                </div>
              </div>
            </div>

            {/* Stockpile List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
              {stockpiles.map((sp) => (
                <div
                  key={sp.id}
                  onClick={() =>
                    setSelectedSp(sp.id === selectedSp ? null : sp.id)
                  }
                  className={`px-4 py-3 cursor-pointer transition-colors ${
                    selectedSp === sp.id
                      ? "bg-[#eef2ff] dark:bg-[#1e1b4b]"
                      : "hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: sp.color }}
                      />
                      <span
                        className={`text-xs font-semibold text-[#0f172a] dark:text-white ${fontBase}`}
                      >
                        {sp.name}
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleVisible(sp.id);
                      }}
                      className="p-0.5 rounded text-[#94a3b8] hover:text-[#374151] transition-colors"
                    >
                      {sp.visible ? (
                        <EyeIcon className="size-3.5" />
                      ) : (
                        <EyeOffIcon className="size-3.5" />
                      )}
                    </button>
                  </div>
                  <p className={`text-[10px] text-[#64748b] mb-2 ${fontBase}`}>
                    {sp.mineralType}
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    <div>
                      <p className="text-[8px] text-[#94a3b8] uppercase">
                        Area
                      </p>
                      <p className="text-[10px] font-semibold text-[#374151] dark:text-[#d1d5db] font-['Inter',sans-serif]">
                        {sp.areaSqM.toLocaleString()} m²
                      </p>
                    </div>
                    <div>
                      <p className="text-[8px] text-[#94a3b8] uppercase">
                        Vol.
                      </p>
                      <p className="text-[10px] font-semibold text-[#374151] dark:text-[#d1d5db] font-['Inter',sans-serif]">
                        {sp.volumeM3.toLocaleString()} m³
                      </p>
                    </div>
                    <div>
                      <p className="text-[8px] text-[#94a3b8] uppercase">
                        Weight
                      </p>
                      <p className="text-[10px] font-bold text-[#4f46e5] font-['Inter',sans-serif]">
                        {sp.estimatedTonnes.toLocaleString()} t
                      </p>
                    </div>
                  </div>
                  {/* Confidence bar */}
                  <div className="mt-2">
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-[8px] text-[#94a3b8]">AI Confidence</p>
                      <p className="text-[8px] font-semibold font-['Inter',sans-serif] text-[#4f46e5]">
                        {sp.confidence}%
                      </p>
                    </div>
                    <div className="h-1 bg-[#e2e8f0] dark:bg-[#334155] rounded-full">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${sp.confidence}%`,
                          backgroundColor:
                            sp.confidence >= 85
                              ? "#059669"
                              : sp.confidence >= 70
                                ? "#f59e0b"
                                : "#ef4444",
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Stockpile button */}
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <button
                className={`w-full flex items-center justify-center gap-2 h-9 rounded-xl border-2 border-dashed border-[#c7d2fe] dark:border-[#312e5f] text-[#4f46e5] text-xs font-semibold hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors ${fontBase}`}
              >
                <PlusIcon className="size-3.5" />
                {lang === "lo" ? "ເພີ່ມກອງແຮ່ໃໝ່" : "Add Stockpile"}
              </button>
            </div>
          </div>

          {/* Selected Stockpile Detail */}
          {selectedSpData && (
            <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#4f46e5]/30 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: selectedSpData.color }}
                  />
                  <p
                    className={`text-xs font-bold text-[#0f172a] dark:text-white ${fontBase}`}
                  >
                    {selectedSpData.name}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedSp(null)}
                  className="text-[#94a3b8] hover:text-[#374151]"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  {
                    label: lang === "lo" ? "ແຮ່ທາດ" : "Mineral",
                    val: selectedSpData.mineralType,
                  },
                  {
                    label: lang === "lo" ? "ເນື້ອທີ່" : "Area",
                    val: `${selectedSpData.areaSqM.toLocaleString()} m²`,
                  },
                  {
                    label: lang === "lo" ? "ປະລິມານ" : "Volume",
                    val: `${selectedSpData.volumeM3.toLocaleString()} m³`,
                  },
                  {
                    label: lang === "lo" ? "ນ້ຳໜັກ AI" : "AI Weight",
                    val: `${selectedSpData.estimatedTonnes.toLocaleString()} t`,
                  },
                ].map(({ label, val }) => (
                  <div
                    key={label}
                    className="bg-[#f8faff] dark:bg-[#12141f] rounded-lg p-2"
                  >
                    <p className="text-[9px] text-[#94a3b8]">{label}</p>
                    <p
                      className={`font-semibold text-[#0f172a] dark:text-white ${fontBase}`}
                    >
                      {val}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DroneMonitoringPage;
