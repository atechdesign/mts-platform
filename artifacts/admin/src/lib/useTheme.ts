import { useEffect, useCallback } from "react";
import { usePreference } from "@/hooks/usePreference";

const STORAGE_KEY = "mts_pref_theme";

// One-time migration: move legacy mts_theme → mts_pref_theme, then drop it
if (typeof window !== "undefined") {
  try {
    const legacy = localStorage.getItem("mts_theme"); // allowed: one-time legacy cleanup
    if (legacy && !localStorage.getItem(STORAGE_KEY)) { // allowed: usePreference fast-paint cache
      // usePreference stores values as JSON — wrap the raw string
      localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy)); // allowed: usePreference fast-paint cache
    }
    localStorage.removeItem("mts_theme"); // allowed: one-time legacy cleanup
  } catch { /* ignore */ }
}

function getInitialTheme(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY); // allowed: usePreference fast-paint cache
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed === "dark") return true;
      if (parsed === "light") return false;
    }
  } catch { /* ignore */ }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

// Apply at module load to prevent flash of unstyled content
if (typeof window !== "undefined" && getInitialTheme()) {
  document.documentElement.classList.add("dark");
}

export function useTheme() {
  const initialDark = getInitialTheme();
  const [mode, setMode] = usePreference<"dark" | "light">(
    "theme",
    initialDark ? "dark" : "light",
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", mode === "dark");
  }, [mode]);

  const toggle = useCallback(
    () => setMode(mode === "dark" ? "light" : "dark"),
    [mode, setMode],
  );

  return { isDark: mode === "dark", toggle };
}
