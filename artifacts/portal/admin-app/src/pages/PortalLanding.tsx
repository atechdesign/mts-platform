import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@admin/lib/queryClient";
import { TooltipProvider } from "@admin/components/ui/tooltip";
import { LandingPage } from "@admin/pages/LandingPage";
import "./PortalLanding.css";

/**
 * The admin-app's marketing LandingPage, wrapped in the providers it needs
 * (useLanguage → usePreference → React Query, plus Tooltip), so the portal can
 * mount it at "/" as the public home page without pulling in the whole admin
 * App shell.
 */
export function PortalLanding() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="portal-landing-root">
          <LandingPage />
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
