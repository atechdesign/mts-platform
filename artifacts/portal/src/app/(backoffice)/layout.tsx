"use client";
import * as React from "react";
import { CssBaseline, Toolbar, Box } from "@mui/material";
import { useEffect } from "react";
import { useLandingPage } from "@/features/landing/hooks/useLandingPage";
import RouteGuard from "@/shared/components/RouteGuard";
import { useBackoffice } from "@/shared/hooks/useBackoffice";
import BackofficeHeader from "@/shared/components/backoffice/BackofficeHeader";
import BackofficeSidebar from "@/shared/components/backoffice/BackofficeSidebar";
import { usePathname } from "next/navigation";
import { isCompanyRole } from "@/shared/utils/roleLabel";

export default function BackofficeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const {
    open,
    setOpen,
    isMobile,
    handleDrawerClose,
    checkMobile,
    getDataUser,
    dataUserState,
  } = useBackoffice();

  const { onCheckCurrentLocale } = useLandingPage();

  useEffect(() => {
    getDataUser();
    onCheckCurrentLocale();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    checkMobile();
    // Add resize listener
    window.addEventListener("resize", checkMobile);

    // Cleanup listener on unmount
    return () => window.removeEventListener("resize", checkMobile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Company-role users belong in the shadcn CompanyShell SPA (mounted at
  // /?module=…), not this legacy MUI backoffice. Redirect them out of ANY
  // (backoffice) route — except flows that are not fully ported yet:
  // /companyVerify keeps the business-verification wizard, and /quota keeps
  // company quota-request submissions until the shadcn SPA version is complete.
  const pathname = usePathname();
  const isCompanyUser = React.useMemo(() => {
    if (isCompanyRole(dataUserState?.role)) return true;
    if (typeof window === "undefined") return false;
    try {
      const a = JSON.parse(localStorage.getItem("mts_auth") || "{}");
      return isCompanyRole(a?.roleKey) || isCompanyRole(a?.role);
    } catch {
      return false;
    }
  }, [dataUserState?.role]);
  const stayOnMui =
    pathname?.startsWith("/companyVerify") === true ||
    pathname?.startsWith("/quota") === true;
  useEffect(() => {
    if (isCompanyUser && !stayOnMui) {
      window.location.replace("/?module=company");
    }
  }, [isCompanyUser, stayOnMui]);
  if (isCompanyUser && !stayOnMui) return null;

  return (
    <RouteGuard>
      <div className="flex">
        <CssBaseline />
        <BackofficeHeader
          open={open}
          setOpen={setOpen}
          isMobile={isMobile}
          dataUserState={dataUserState}
        />
        <BackofficeSidebar
          open={open}
          setOpen={setOpen}
          isMobile={isMobile}
          handleDrawerClose={handleDrawerClose}
        />
        <Box
          className="bg-[#f8faff] dark:bg-slate-800/50 min-h-screen w-full pt-3"
          onClick={() => setOpen(false)}
        >
          <Toolbar />
          {children}
        </Box>
      </div>
    </RouteGuard>
  );
}
