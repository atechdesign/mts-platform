import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import {
  matchWim,
  mediaUrl,
  detectionImages,
  type WimDetection,
} from "@/lib/wimApi";
import {
  ScaleIcon,
  ImageIcon,
  VideoIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
} from "lucide-react";

/**
 * WIM capture panel — given a vehicle plate, looks up the real WIM weigh-in and
 * shows the photos (multiple angles) + video the WIM scale recorded. Media loads
 * straight from the WIM origin (see mediaUrl). Reusable on any page that has a
 * plate (transport manifests, vehicle tracking, checkpoints).
 */
export function WimCapturePanel({
  plate,
  fallbackDetection = null,
}: {
  plate: string;
  fallbackDetection?: WimDetection | null;
}) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [active, setActive] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["wim", "capture", plate],
    queryFn: () => matchWim(plate),
    enabled: Boolean(plate),
    staleTime: 60_000,
  });

  const det = data?.detection ?? fallbackDetection ?? null;
  const isFallbackDetection = !data?.detection && !!fallbackDetection;
  const images = det ? detectionImages(det) : [];
  const main = images[Math.min(active, Math.max(0, images.length - 1))];
  const over = !!det && det.overWeight > 0;
  const detectCode = det?.detectCode;

  useEffect(() => setActive(0), [detectCode]);

  if (!plate) return null;

  return (
    <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-3">
      <div className="mb-2 flex items-center gap-2">
        <ScaleIcon className="h-4 w-4 text-[#0891b2]" />
        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
          {isFallbackDetection
            ? lo
              ? "ຂໍ້ມູນຕົວຢ່າງ WIM"
              : "Demo WIM capture"
            : lo
              ? "ພາບ / ວິດີໂອ ຈາກດ່ານຊັ່ງ WIM"
              : "WIM Capture (photo / video)"}
        </p>
        {isFallbackDetection && (
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            {lo ? "Demo WIM" : "Demo WIM"}
          </span>
        )}
        {det && (
          <span
            className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              over
                ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
            }`}
          >
            {over ? (
              <>
                <AlertTriangleIcon className="h-3 w-3" />
                {lo ? "ນ້ຳໜັກເກີນ" : "Overloaded"}
              </>
            ) : (
              <>
                <CheckCircle2Icon className="h-3 w-3" />
                {lo ? "ປົກກະຕິ" : "Normal"}
              </>
            )}
          </span>
        )}
      </div>

      {isLoading && !fallbackDetection ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="aspect-video animate-pulse rounded-lg bg-[#e2e8f0] dark:bg-[#1e2235]" />
          <div className="aspect-video animate-pulse rounded-lg bg-[#e2e8f0] dark:bg-[#1e2235]" />
        </div>
      ) : !det ? (
        <div className="flex flex-col items-center justify-center gap-1 py-6 text-center">
          <ImageIcon className="h-6 w-6 text-[#cbd5e1]" />
          <p className="text-[12px] text-[#94a3b8]">
            {lo
              ? `ບໍ່ພົບພາບ WIM ສຳລັບທະບຽນ ${plate}`
              : `No WIM capture for plate ${plate}`}
          </p>
          <p className="text-[10px] text-[#cbd5e1]">
            {lo ? "ລົດຄັນນີ້ຍັງບໍ່ເຄີຍຜ່ານດ່ານຊັ່ງ WIM" : "This vehicle has not crossed a WIM scale"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Photos: main + thumbnails */}
          <div>
            {main ? (
              <a href={mediaUrl(main.path)} target="_blank" rel="noreferrer" className="group relative block">
                <img
                  src={mediaUrl(main.path)}
                  alt={main.labelEn}
                  loading="lazy"
                  className="aspect-video w-full rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] object-cover"
                />
                <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                  <ImageIcon className="h-2.5 w-2.5" />
                  {lo ? main.labelLo : main.labelEn}
                </span>
                <ExternalLinkIcon className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-white/70 opacity-0 transition group-hover:opacity-100" />
              </a>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-lg border bg-[#eef2f7] dark:bg-[#1e2235]">
                <ImageIcon className="h-6 w-6 text-[#cbd5e1]" />
              </div>
            )}
            {images.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {images.map((img, i) => (
                  <button
                    key={img.key}
                    onClick={() => setActive(i)}
                    title={lo ? img.labelLo : img.labelEn}
                    className={`overflow-hidden rounded-md border-2 transition ${
                      i === active
                        ? "border-[#0891b2]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={mediaUrl(img.path)}
                      alt={img.labelEn}
                      loading="lazy"
                      className="h-10 w-14 object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Video + meta */}
          <div className="flex flex-col gap-2">
            {det.videoFile ? (
              <div className="relative">
                <video
                  key={det.videoFile}
                  className="aspect-video w-full rounded-lg border border-[#2d3348] bg-black"
                  poster={main ? mediaUrl(main.path) : undefined}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                >
                  <source src={mediaUrl(det.videoFile)} type="video/mp4" />
                </video>
                <span className="pointer-events-none absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                  <VideoIcon className="h-2.5 w-2.5" />
                  {lo ? "ວິດີໂອ" : "Video"}
                </span>
              </div>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-lg border bg-[#eef2f7] dark:bg-[#1e2235] text-[#cbd5e1]">
                <VideoIcon className="h-6 w-6" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <Meta k={lo ? "ນ້ຳໜັກຊັ່ງ" : "Weighed"} v={`${(det.totalWeight / 1000).toFixed(1)} T`} strong={over} />
              <Meta k={lo ? "ຄວາມໄວ" : "Speed"} v={`${det.speed} ${lo ? "ກມ/ຊມ" : "km/h"}`} />
              <Meta k={lo ? "ເພລາ" : "Axles"} v={String(det.axles)} />
              <Meta k={lo ? "ດ່ານ" : "Station"} v={det.siteName} />
            </div>
            <p className="font-mono text-[10px] text-[#94a3b8]">{det.time}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Meta({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="rounded-md bg-white px-2 py-1 dark:bg-[#1a1d2e]">
      <span className="text-[#94a3b8]">{k}: </span>
      <span className={`font-semibold ${strong ? "text-red-600 dark:text-red-400" : "text-[#1e293b] dark:text-white"}`}>
        {v}
      </span>
    </div>
  );
}
