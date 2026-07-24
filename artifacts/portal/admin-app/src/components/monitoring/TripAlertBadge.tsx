import { AlertTriangleIcon, CheckCircle2Icon, Clock3Icon, RadioTowerIcon } from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";

const FRESHNESS_TONES: Record<string, string> = {
  live: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  stale: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  unavailable: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  not_configured: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
};

const FRESHNESS_LABELS: Record<string, { lo: string; en: string }> = {
  live: { lo: "ສົດ", en: "Live" },
  stale: { lo: "ຊ້າ", en: "Stale" },
  unavailable: { lo: "ຂາດສັນຍານ", en: "Unavailable" },
  not_configured: { lo: "ຍັງບໍ່ຕັ້ງຄ່າ", en: "Not configured" },
};

function iconFor(status: string, incidentCount: number) {
  if (incidentCount > 0) return AlertTriangleIcon;
  if (status === "live") return CheckCircle2Icon;
  if (status === "stale") return Clock3Icon;
  return RadioTowerIcon;
}

export function TripAlertBadge({
  status,
  incidentCount,
}: {
  status?: string | null;
  incidentCount?: number | null;
}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const key = String(status ?? "not_configured");
  const count = Number(incidentCount ?? 0);
  const tone = count > 0
    ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
    : FRESHNESS_TONES[key] ?? FRESHNESS_TONES.not_configured;
  const Icon = iconFor(key, count);
  const label = FRESHNESS_LABELS[key]?.[isLo ? "lo" : "en"] ?? key;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${tone}`}>
      <Icon className="h-3.5 w-3.5" />
      {count > 0
        ? isLo
          ? `${label} · ${count} ແຈ້ງເຕືອນ`
          : `${label} · ${count} alert${count === 1 ? "" : "s"}`
        : label}
    </span>
  );
}
