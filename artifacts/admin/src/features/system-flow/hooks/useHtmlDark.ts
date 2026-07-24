import { useEffect, useState } from "react";

/**
 * Tracks the `.dark` class on <html> directly. The app's useTheme() state
 * only syncs across hook instances via the cross-tab `storage` event, so a
 * navbar toggle would never reach a second useTheme() in the same tab —
 * the DOM class is the single in-tab source of truth (Tailwind keys off it).
 * React Flow needs it as state for its `colorMode` prop.
 */
export function useHtmlDark(): boolean {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  return isDark;
}
