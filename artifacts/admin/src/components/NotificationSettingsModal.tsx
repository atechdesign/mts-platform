import {
  BellIcon,
  PlayIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { Button } from "@/components/ui/button";
import {
  SOUND_OPTIONS,
  useNotificationSettings,
  playSpecificSound,
} from "@/lib/notificationSettings";

interface NotificationSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationSettingsModal({
  open,
  onClose,
}: NotificationSettingsModalProps) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const { settings, setSelectedSound, setVolume, setMuted } =
    useNotificationSettings();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-settings-title"
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <div className="flex items-center gap-3">
            <div className="bg-[#eef2ff] dark:bg-[#1e1b4b]/40 rounded-xl p-2.5">
              <BellIcon className="size-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
            </div>
            <div>
              <h3
                id="notif-settings-title"
                className="font-bold text-[#202020] dark:text-white text-lg"
              >
                {lo ? "ຕັ້ງຄ່າການແຈ້ງເຕືອນ" : "Notification Settings"}
              </h3>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                {lo
                  ? "ປັບແຕ່ງສຽງ ແລະ ການແຈ້ງເຕືອນ"
                  : "Customize notification sound and behaviour"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors"
            data-testid="btn-close-notif-settings"
          >
            <XIcon className="size-5 text-[#64748b]" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6">
          {/* Master toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#202020] dark:text-white">
                {lo ? "ເປີດ/ປິດ ສຽງແຈ້ງເຕືອນ" : "Notification sound"}
              </p>
              <p className="text-[11px] text-[#94a3b8] mt-0.5">
                {lo
                  ? "ຫາກປິດ ລະບົບຈະບໍ່ມີສຽງເມື່ອມີລາຍການໃໝ່"
                  : "When off, no sound plays for new items"}
              </p>
            </div>
            <button
              onClick={() => setMuted(!settings.is_muted)}
              className={`relative w-11 h-6 rounded-full flex items-center px-0.5 transition-colors shrink-0 ${
                settings.is_muted ? "bg-[#cbd5e1] dark:bg-[#3a3f55]" : "bg-[#4f46e5]"
              }`}
              data-testid="btn-master-toggle"
              aria-pressed={!settings.is_muted}
            >
              <span
                className={`w-5 h-5 bg-white dark:bg-[#1a1d2e] rounded-full shadow transform transition-transform ${
                  settings.is_muted ? "translate-x-0" : "translate-x-5"
                }`}
              />
            </button>
          </div>

          {/* Sound selector + preview */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-[#202020] dark:text-white">
              {lo ? "ປະເພດສຽງ" : "Sound"}
            </label>
            <div className="flex items-center gap-2">
              <select
                value={settings.selected_sound}
                onChange={(e) => setSelectedSound(e.target.value)}
                disabled={settings.is_muted}
                className="flex-1 h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-white outline-none focus:border-[#4f46e5] disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="select-sound"
              >
                {SOUND_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lo ? s.label.lo : s.label.en}
                  </option>
                ))}
              </select>
              <Button
                onClick={() =>
                  playSpecificSound(settings.selected_sound, settings.volume)
                }
                disabled={settings.is_muted}
                className="h-10 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="btn-preview-sound"
                title={lo ? "ທົດລອງຟັງ" : "Preview"}
              >
                <PlayIcon className="size-4" />
                <span className="text-xs hidden sm:inline">
                  {lo ? "ທົດລອງ" : "Play"}
                </span>
              </Button>
            </div>
          </div>

          {/* Volume slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#202020] dark:text-white">
                {lo ? "ລະດັບສຽງ" : "Volume"}
              </label>
              <span className="text-xs text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                {settings.volume}%
              </span>
            </div>
            <div className="flex items-center gap-3">
              {settings.is_muted || settings.volume === 0 ? (
                <VolumeXIcon className="size-4 text-[#94a3b8] shrink-0" />
              ) : (
                <Volume2Icon className="size-4 text-[#4f46e5] shrink-0" />
              )}
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                disabled={settings.is_muted}
                className="flex-1 accent-[#4f46e5] disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="slider-volume"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-5 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <Button
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm"
            data-testid="btn-done-notif-settings"
          >
            {lo ? "ສຳເລັດ" : "Done"}
          </Button>
        </div>
      </div>
    </div>
  );
}
