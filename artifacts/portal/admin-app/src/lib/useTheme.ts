import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "mts_theme";

function getInitialTheme(): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "dark") return true;
    if (stored === "light") return false;
  } catch (err) { console.warn("[Ignored Error]", err); }
  // Default to LIGHT. We intentionally do NOT follow the OS
  // `prefers-color-scheme` so logging in never auto-switches to dark; users can
  // still toggle dark manually (persisted under `mts_theme`).
  return false;
}

const initialDark = getInitialTheme();
if (initialDark) {
  document.documentElement.classList.add("dark");
}

export function useTheme() {
  const [isDark, setIsDark] = useState(initialDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(STORAGE_KEY, isDark ? "dark" : "light");
    } catch (err) { console.warn("[Ignored Error]", err); }
  }, [isDark]);

  const toggle = useCallback(() => setIsDark((prev) => !prev), []);

  return { isDark, toggle };
}
