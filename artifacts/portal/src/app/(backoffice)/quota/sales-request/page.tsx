"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Sales plan submission was merged into the single quota request flow
// (see /quota/request) which now serves both the annual-plan and
// sales-plan tabs against one shared approval workflow. This route is
// kept as a redirect so old links/bookmarks keep working.
export default function SalesRequestRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/quota/request?type=sales");
  }, [router]);
  return null;
}
