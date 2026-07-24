import { Button } from "@admin/components/ui/button";
import { useLanguage } from "@admin/lib/useLanguage";
import { Languages } from "lucide-react";

// Compact Lao/EN switch for the landing header and footer. Uses the same
// usePreference-backed language store as the authenticated app so the choice
// persists straight into the portal after sign-in.
export function LanguageToggle({ className }: { className?: string }) {
  const { lo, toggleLanguage } = useLanguage();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={toggleLanguage}
      className={className}
      aria-label={lo ? "ປ່ຽນເປັນພາສາອັງກິດ" : "Switch to Lao"}
    >
      <Languages aria-hidden />
      <span className="font-medium">{lo ? "ລາວ" : "EN"}</span>
    </Button>
  );
}
