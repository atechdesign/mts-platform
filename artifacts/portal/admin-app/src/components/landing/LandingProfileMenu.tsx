import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  LayoutDashboard,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@admin/lib/utils";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  resolveCurrentUserDisplay,
  type CurrentAuthUser,
} from "@admin/lib/currentUserDisplay";
import { goToAdminPortal, goToAdminRoute } from "@admin/lib/portalView";
import { logoutAndReturnToWebsite } from "@admin/lib/session";
import type { LandingAuthUser } from "./landingAuth";

/**
 * The signed-in counterpart of the landing header's "ເຂົ້າສູ່ລະບົບ" button.
 *
 * It is the other half of the profile toggle: the admin topbar offers
 * ໄປທີ່ໜ້າເວັບໄຊ໌ (→ here), this one offers ໄປທີ່ໜ້າຈັດການລະບົບ (→ back). Both
 * switch views through `portalView`, so the session and the company scope
 * survive the trip in either direction.
 */
export function LandingProfileMenu({
  user,
  scrolled,
}: {
  user: LandingAuthUser;
  scrolled: boolean;
}) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const display = resolveCurrentUserDisplay(user as CurrentAuthUser, language);
  const initials =
    display.profileName
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  const avatar = (size: string) =>
    user.avatarUrl ? (
      <img
        src={user.avatarUrl}
        alt=""
        className={cn(size, "rounded-full object-cover")}
      />
    ) : (
      <span
        className={cn(
          size,
          "flex items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 font-semibold text-white",
        )}
        aria-hidden
      >
        {initials}
      </span>
    );

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={lo ? "ເມນູຜູ້ໃຊ້" : "Account menu"}
        data-testid="landing-profile-trigger"
        className={cn(
          "ml-1 flex items-center gap-2 rounded-full py-1 pl-1 pr-1 transition-colors lg:pr-3",
          scrolled
            ? "hover:bg-slate-100 dark:hover:bg-white/10"
            : "hover:bg-white/10",
        )}
      >
        {avatar("size-9 text-[13px]")}
        <span className="hidden flex-col items-start leading-tight lg:flex">
          <span
            className={cn(
              "max-w-[150px] truncate text-[13px] font-semibold",
              scrolled ? "text-slate-900 dark:text-white" : "text-white",
            )}
          >
            {display.profileName}
          </span>
          <span
            className={cn(
              "text-[11px]",
              scrolled ? "text-slate-500 dark:text-white/60" : "text-white/70",
            )}
          >
            {display.roleLabel}
          </span>
        </span>
      </button>

      {open && (
        <div
          role="menu"
          data-testid="landing-profile-menu"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-[320px] overflow-hidden rounded-2xl border border-[#deddff] bg-white shadow-2xl shadow-indigo-950/20 dark:border-[#1e2040] dark:bg-[#12142e]"
        >
          {/* Header band — same identity card as the admin topbar menu */}
          <div className="relative flex flex-col items-center bg-gradient-to-br from-indigo-500 to-violet-600 px-4 pb-5 pt-6">
            <div className="rounded-full border-[3px] border-white/70 p-0.5">
              {avatar("size-[72px] text-xl")}
            </div>
            <h3 className="z-10 mt-3 text-center text-[15px] font-bold leading-snug text-white">
              {display.profileName}
            </h3>
            <span className="z-10 mt-1.5 rounded-full border border-white/30 bg-white/20 px-3 py-0.5 text-[11px] tracking-wide text-white/90">
              {display.roleLabel}
            </span>
            {user.companyName && (
              <span className="z-10 mt-1.5 max-w-full truncate text-[11px] text-white/80">
                {user.companyName}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-0.5 px-3 pb-1 pt-3">
            <p className="mb-1 px-2 text-[10.5px] font-semibold uppercase tracking-widest text-[#a0aec0] dark:text-[#4a5280]">
              {lo ? "ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ" : "Personal & Company"}
            </p>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                goToAdminRoute("/profile");
              }}
              data-testid="landing-profile-my-profile"
              className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35]"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] transition-colors group-hover:bg-[#ddd6fe] dark:bg-[#1e2245] dark:group-hover:bg-[#2e2b6e]">
                <UserIcon className="size-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
              </span>
              <span className="flex-1 text-left text-[13px] text-[#202020] dark:text-[#e2e8f0]">
                {lo ? "ຂໍ້ມູນສ່ວນຕົວ" : "My Profile"}
              </span>
            </button>

            <p className="mb-1 mt-3 px-2 text-[10.5px] font-semibold uppercase tracking-widest text-[#a0aec0] dark:text-[#4a5280]">
              {lo ? "ການຈັດການລະບົບ" : "System"}
            </p>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                goToAdminPortal();
              }}
              data-testid="landing-profile-go-to-admin"
              className="group flex w-full items-center gap-3 rounded-xl bg-[#4f46e5] px-3 py-2.5 transition-colors hover:bg-[#4338ca]"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <LayoutDashboard className="size-4 text-white" />
              </span>
              <span className="flex-1 text-left text-[13px] font-medium text-white">
                {lo ? "ໄປທີ່ໜ້າຈັດການລະບົບ" : "Go to Admin Portal"}
              </span>
              <ArrowRight className="size-4 shrink-0 text-white/90" />
            </button>
          </div>

          <div className="px-3 pb-3 pt-1">
            <div className="mb-2 h-px bg-[#eef2ff] dark:bg-[#1e2040]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void logoutAndReturnToWebsite();
              }}
              data-testid="landing-profile-logout"
              className="group flex w-full items-center gap-3 rounded-xl border border-[#fecaca] px-3 py-2.5 transition-colors hover:bg-[#fef2f2] dark:border-[#7f1d1d]/60 dark:hover:bg-[#3b0f0f]/30"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#fef2f2] transition-colors group-hover:bg-[#fee2e2] dark:bg-[#3b1010]/50">
                <LogOut className="size-4 text-[#dc2626] dark:text-[#fca5a5]" />
              </span>
              <span className="flex-1 text-left text-[13px] font-medium text-[#dc2626] dark:text-[#fca5a5]">
                {lo ? "ອອກຈາກລະບົບ" : "Log out"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
