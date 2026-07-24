"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * The standalone /login page was removed — signing in now happens INLINE on
 * the landing page ("/" renders the login card in-body when ເຂົ້າສູ່ລະບົບ is
 * pressed). next.config.ts also redirects /login → / at the routing layer;
 * this client-side fallback covers a dev server that predates that config
 * without throwing the NEXT_REDIRECT dev-overlay error a redirect() stub does.
 */
export default function Login() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}
