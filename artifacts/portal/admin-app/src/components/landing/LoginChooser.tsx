import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@admin/components/ui/dialog";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { useLanguage } from "@admin/lib/useLanguage";
import { SLOTS, tx } from "./landingContent";
import { Landmark, Building2, Smartphone, ArrowRight } from "lucide-react";

export type LoginSurface = "admin" | "portal" | "mobile";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Optional surface to visually emphasise (e.g. opened from a role card).
  preselect?: LoginSurface | null;
};

// The header/hero/CTA "Sign in" button opens this chooser rather than a single
// link, because MTS has three distinct surfaces (PM decision on AI-258):
//   state → admin SPA · company → portal (separate app) · field → mobile app.
// Users who reach this page already know who they are, so the chooser is pure
// routing, not an upsell.
export function LoginChooser({ open, onOpenChange, preselect }: Props) {
  const { lo } = useLanguage();

  // On the portal, every "Sign in" surface routes to the portal's own login
  // page (real navigation — the Next.js /login route, not an SPA route).
  const goAdmin = () => {
    onOpenChange(false);
    window.location.href = SLOTS.domains.admin;
  };
  const goPortal = () => {
    window.location.href = SLOTS.domains.portal;
  };

  const mobileReady = Boolean(
    SLOTS.domains.mobileAppStore || SLOTS.domains.mobilePlayStore,
  );

  const cardBase =
    "flex flex-col rounded-lg border bg-card p-5 text-left transition-colors";
  const highlight = (s: LoginSurface) =>
    preselect === s ? " border-primary ring-1 ring-primary" : " border-border";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {tx({ lo: "ເຂົ້າສູ່ລະບົບ MTS", en: "Sign in to MTS" }, lo)}
          </DialogTitle>
          <DialogDescription>
            {tx(
              { lo: "ເລືອກຊ່ອງທາງຂອງທ່ານ", en: "Choose your channel" },
              lo,
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-3">
          {/* State / regulator → admin */}
          <div className={cardBase + highlight("admin")}>
            <Landmark className="mb-3 size-8 text-primary" aria-hidden />
            <h3 className="font-semibold">
              {tx({ lo: "ໜ່ວຍງານລັດ", en: "Government" }, lo)}
            </h3>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              {tx({ lo: "ຜູ້ກຳກັບດູແລ", en: "Regulators" }, lo)}
            </p>
            <Button className="mt-auto w-full" onClick={goAdmin}>
              {tx({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" }, lo)}
              <ArrowRight aria-hidden />
            </Button>
          </div>

          {/* Company → portal */}
          <div className={cardBase + highlight("portal")}>
            <Building2 className="mb-3 size-8 text-primary" aria-hidden />
            <h3 className="font-semibold">
              {tx({ lo: "ບໍລິສັດ", en: "Company" }, lo)}
            </h3>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              {tx({ lo: "ເໝືອງ / ຂົນສົ່ງ", en: "Mining / transport" }, lo)}
            </p>
            <Button
              variant="outline"
              className="mt-auto w-full"
              onClick={goPortal}
            >
              {tx({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" }, lo)}
              <ArrowRight aria-hidden />
            </Button>
            <button
              type="button"
              onClick={goPortal}
              className="mt-2 text-xs text-primary underline-offset-4 hover:underline"
            >
              {tx(
                { lo: "ຍັງບໍ່ມີສິດ? ຂໍສິດເຂົ້າໃຊ້", en: "No access? Request it" },
                lo,
              )}
            </button>
          </div>

          {/* Field officer → mobile app (store links, not a web URL) */}
          <div className={cardBase + highlight("mobile")}>
            <Smartphone className="mb-3 size-8 text-primary" aria-hidden />
            <h3 className="font-semibold">
              {tx({ lo: "ແອັບພາກສະໜາມ", en: "Field app" }, lo)}
            </h3>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              {tx({ lo: "ເຈົ້າໜ້າທີ່", en: "Officers" }, lo)}
            </p>
            {mobileReady ? (
              <div className="mt-auto flex flex-col gap-2">
                {SLOTS.domains.mobileAppStore && (
                  <Button variant="outline" className="w-full" asChild>
                    <a href={SLOTS.domains.mobileAppStore}>App Store</a>
                  </Button>
                )}
                {SLOTS.domains.mobilePlayStore && (
                  <Button variant="outline" className="w-full" asChild>
                    <a href={SLOTS.domains.mobilePlayStore}>Google Play</a>
                  </Button>
                )}
              </div>
            ) : (
              <Badge
                variant="outline"
                className="mt-auto justify-center border-amber-400 py-1.5 text-amber-600"
              >
                {tx(
                  { lo: "ແອັບເຜີຍແຜ່ໄວໆນີ້", en: "App coming soon" },
                  lo,
                )}
              </Badge>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
