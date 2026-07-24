/**
 * notificationSettings — persisted user preferences for notification sound.
 * ───────────────────────────────────────────────────────────────────────────
 * Backed by `user_preferences[notification]` (DB) with `localStorage` cache
 * under key `mts_pref_notification` (managed by usePreference hook).
 * Exposes:
 *   - SOUND_OPTIONS — predefined sound presets (id, label, file path)
 *   - useNotificationSettings() — React hook (read + setters + cross-tab sync)
 *   - readNotificationSettings() — imperative read for non-React callers
 *   - playNotificationSound() — fire the currently-selected sound at the
 *     configured volume. Becomes a no-op when muted.
 *   - playSpecificSound(soundId, volume?) — preview a specific sound at a
 *     specific volume (used by the Modal's "Play preview" button).
 */
import { useCallback } from "react";
import { usePreference } from "@admin/hooks/usePreference";

export interface SoundOption {
  id: string;
  label: { lo: string; en: string };
  file: string; // path relative to public/, e.g. "/sounds/notify-1.wav"
}

/* ─── Sound presets ───────────────────────────────────────────────────────
   The mp3 files should be placed in `apps/web/public/sounds/`. If a file
   is missing the audio playback errors silently — the app keeps working.
─────────────────────────────────────────────────────────────────────────── */
export const SOUND_OPTIONS: SoundOption[] = [
  {
    id: "standard",
    label: { lo: "ມາດຕະຖານ", en: "Standard" },
    file: "/sounds/notify-1.wav",
  },
  {
    id: "modern",
    label: { lo: "ສະໄໝໃໝ່", en: "Modern" },
    file: "/sounds/notify-2.wav",
  },
  {
    id: "bell",
    label: { lo: "ກະດິ່ງ", en: "Bell" },
    file: "/sounds/notify-3.wav",
  },
  {
    id: "electronic",
    label: { lo: "ດິຈິຕໍ", en: "Electronic" },
    file: "/sounds/notify-4.wav",
  },
];

export interface NotificationSettings {
  selected_sound: string; // id from SOUND_OPTIONS
  volume: number; // 0–100
  is_muted: boolean;
}

// New cache key (used by usePreference)
const PREF_CACHE_KEY = "mts_pref_notification";

// One-time migration: move legacy key → new namespace, then drop it
// allowed: one-time legacy cleanup — migrates mts_notification_settings_v1 to usePreference cache key
if (typeof window !== "undefined") {
  try {
    const legacy = localStorage.getItem("mts_notification_settings_v1"); // allowed: one-time legacy cleanup
    if (legacy && !localStorage.getItem(PREF_CACHE_KEY)) { // allowed: usePreference fast-paint cache
      localStorage.setItem(PREF_CACHE_KEY, legacy); // allowed: usePreference fast-paint cache
    }
    localStorage.removeItem("mts_notification_settings_v1"); // allowed: one-time legacy cleanup
  } catch {
    /* ignore */
  }
}

const DEFAULT_SETTINGS: NotificationSettings = {
  selected_sound: "standard",
  volume: 70,
  is_muted: false,
};

/**
 * Imperative read — used by audio helpers (non-React).
 * Reads the localStorage cache that usePreference keeps in sync.
 */
export function readNotificationSettings(): NotificationSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(PREF_CACHE_KEY); // allowed: usePreference fast-paint cache
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      selected_sound:
        typeof parsed?.selected_sound === "string"
          ? parsed.selected_sound
          : DEFAULT_SETTINGS.selected_sound,
      volume:
        typeof parsed?.volume === "number"
          ? Math.max(0, Math.min(100, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      is_muted: !!parsed?.is_muted,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/* ─── Audio helpers ─────────────────────────────────────────────────────── */

let lastAudio: HTMLAudioElement | null = null;
function loadAudio(file: string, volumePct: number): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  try {
    const audio = new Audio(file);
    audio.volume = Math.max(0, Math.min(1, volumePct / 100));
    return audio;
  } catch {
    return null;
  }
}

/** Fires the currently-saved sound at the saved volume. No-op when muted. */
export function playNotificationSound(): void {
  const settings = readNotificationSettings();
  if (settings.is_muted) return;
  const sound = SOUND_OPTIONS.find((s) => s.id === settings.selected_sound);
  if (!sound) return;
  // Stop any currently-playing preview to avoid overlap
  if (lastAudio) {
    try {
      lastAudio.pause();
    } catch {
      /* ignore */
    }
  }
  const audio = loadAudio(sound.file, settings.volume);
  if (!audio) return;
  lastAudio = audio;
  // Browsers block playback before any user gesture — we swallow the rejection.
  audio.play().catch(() => {});
}

/** Preview a specific sound (used by the modal's play button). */
export function playSpecificSound(soundId: string, volumePct?: number): void {
  const sound = SOUND_OPTIONS.find((s) => s.id === soundId);
  if (!sound) return;
  if (lastAudio) {
    try {
      lastAudio.pause();
    } catch {
      /* ignore */
    }
  }
  const settings = readNotificationSettings();
  const vol = typeof volumePct === "number" ? volumePct : settings.volume;
  const audio = loadAudio(sound.file, vol);
  if (!audio) return;
  lastAudio = audio;
  audio.play().catch(() => {});
}

/* ─── React hook ────────────────────────────────────────────────────────── */

export interface UseNotificationSettingsReturn {
  settings: NotificationSettings;
  setSelectedSound: (id: string) => void;
  setVolume: (v: number) => void;
  setMuted: (m: boolean) => void;
}

export function useNotificationSettings(): UseNotificationSettingsReturn {
  const [settings, setSettings] = usePreference<NotificationSettings>(
    "notification",
    DEFAULT_SETTINGS,
  );

  const setSelectedSound = useCallback(
    (id: string) => {
      setSettings({ ...settings, selected_sound: id });
    },
    [settings, setSettings],
  );

  const setVolume = useCallback(
    (v: number) => {
      setSettings({
        ...settings,
        volume: Math.max(0, Math.min(100, Math.round(v))),
      });
    },
    [settings, setSettings],
  );

  const setMuted = useCallback(
    (m: boolean) => {
      setSettings({ ...settings, is_muted: !!m });
    },
    [settings, setSettings],
  );

  return { settings, setSelectedSound, setVolume, setMuted };
}
