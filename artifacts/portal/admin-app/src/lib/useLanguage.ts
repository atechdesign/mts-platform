import { useEffect, useCallback } from "react";
import { usePreference } from "@admin/hooks/usePreference";

export type Language = "lo" | "en";

const STORAGE_KEY = "mts_pref_lang";

// One-time migration: move legacy mts_language → mts_pref_lang, then drop it
// allowed: one-time legacy cleanup — migrates mts_language to usePreference cache key
if (typeof window !== "undefined") {
  try {
    const legacy = localStorage.getItem("mts_language"); // allowed: one-time legacy cleanup
    if (legacy && !localStorage.getItem(STORAGE_KEY)) { // allowed: usePreference fast-paint cache
      // usePreference stores values as JSON — wrap the raw string
      localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy)); // allowed: usePreference fast-paint cache
    }
    localStorage.removeItem("mts_language"); // allowed: one-time legacy cleanup
  } catch { /* ignore */ }
}

export function useLanguage() {
  const [language, setLang] = usePreference<Language>("lang", "lo");

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const toggleLanguage = useCallback(
    () => setLang(language === "lo" ? "en" : "lo"),
    [language, setLang],
  );

  return { language, lo: language === "lo", toggleLanguage, setLang };
}
