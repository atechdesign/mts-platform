import { Button } from "@admin/components/ui/button";
import { useTheme } from "@admin/lib/useTheme";
import { useLanguage } from "@admin/lib/useLanguage";
import { Moon, Sun } from "lucide-react";

// Light/dark switch for the landing. Reuses the app-wide useTheme() store
// (mts_pref_theme + .dark class), so the choice carries into the portal.
export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggle } = useTheme();
  const { lo } = useLanguage();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      className={className}
      aria-label={
        isDark
          ? lo
            ? "ສະຫຼັບໄປໂໝດສະຫວ່າງ"
            : "Switch to light mode"
          : lo
            ? "ສະຫຼັບໄປໂໝດມືດ"
            : "Switch to dark mode"
      }
    >
      {isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </Button>
  );
}
