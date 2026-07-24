import { useEffect, useState } from "react";
import type { Language } from "@/lib/useLanguage";

function readHtmlLang(): Language {
  const lang = document.documentElement.lang;
  if (lang === "en" || lang === "lo") return lang;
  try {
    const cached = localStorage.getItem("mts_pref_lang"); // allowed: usePreference fast-paint cache
    if (cached && JSON.parse(cached) === "en") return "en";
  } catch {
    /* ignore */
  }
  return "lo";
}

/**
 * Tracks <html lang> directly so the diagram re-labels live when the navbar
 * toggles language. usePreference instances don't sync within a tab (only the
 * cross-tab `storage` event), but useLanguage() mirrors its state onto
 * document.documentElement.lang — that attribute is the in-tab signal.
 */
export function useHtmlLanguage(): Language {
  const [language, setLanguage] = useState<Language>(readHtmlLang);

  useEffect(() => {
    const observer = new MutationObserver(() => setLanguage(readHtmlLang()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
    return () => observer.disconnect();
  }, []);

  return language;
}
